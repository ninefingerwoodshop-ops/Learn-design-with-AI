import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createEngine } from '../src/engine.js';
import { createServer } from '../src/server.js';
import { parseConnection, openCloud } from '../src/db.js';
import { generate } from '../src/generate.js';
import { TABLES } from '../src/schema.js';

const CLOUD = process.env.TEST_DATABASE_URL; // an empty Postgres; its Sandlot tables get replaced
const dirs = [];
async function boot(options) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sandlot-')); dirs.push(dataDir);
  const engine = createEngine({ dataDir });
  await engine.build(options); await engine.done;
  assert.equal(engine.job.state, 'done', JSON.stringify(engine.job.error));
  const server = createServer(engine);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (p, init) => { const r = await fetch(base + p, init); return { status: r.status, headers: r.headers, body: await r.json() }; };
  const send = (method, p, body) => call(p, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { engine, server, base, call, send, dataDir, close: async () => { server.closeAllConnections(); server.close(); await engine.stop(); } };
}

let s;
before(async () => { s = await boot({ where: 'local', size: 'small' }); });
after(async () => { await s.close(); for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

test('every table has rows and can be listed', async () => {
  for (const t of TABLES) {
    const { status, body } = await s.call(`/api/${t.name}?per_page=3`);
    assert.equal(status, 200, t.name);
    assert.ok(body.total > 0, t.name);
    assert.deepEqual(Object.keys(body.data[0]), t.columns.map((c) => c.name));
  }
});

test('the numbers add up', async () => {
  const one = async (sql) => Number((await s.engine.db.query(sql)).rows[0].n);
  assert.equal(await one('select count(*) n from orders o where abs(subtotal - (select sum(line_total) from order_items where order_id = o.id)) > 0.01'), 0);
  assert.equal(await one('select count(*) n from orders where abs(total - (subtotal - discount + shipping_fee + tax)) > 0.011'), 0);
  assert.equal(await one('select count(*) n from orders o where items_count <> (select sum(quantity) from order_items where order_id = o.id)'), 0);
  assert.equal(await one('select count(*) n from customers c where orders_count <> (select count(*) from orders where customer_id = c.id)'), 0);
  assert.equal(await one("select count(*) n from products p where reviews_count <> (select count(*) from reviews where product_id = p.id and status = 'published')"), 0);
  assert.equal(await one('select count(*) n from promo_codes p where times_used <> (select count(*) from orders where promo_code_id = p.id)'), 0);
  assert.equal(await one('select count(*) n from orders o join customers c on c.id = o.customer_id where o.created_at < c.created_at'), 0);
  assert.equal(await one('select count(*) n from shipments where delivered_at < shipped_at'), 0);
  assert.equal(await one('select count(*) n from orders where created_at > now()'), 0);
});

test('orders tell a believable story', async () => {
  const one = async (sql) => Number((await s.engine.db.query(sql)).rows[0].n);
  const open = "status in ('pending', 'processing', 'hold')";
  const late = await one(`select count(*) n from orders where due_on < current_date and ${open}`);
  assert.ok(late > 5 && late < 100, `late: ${late}`);
  assert.ok(await one(`select count(*) n from orders where due_on >= current_date and ${open}`) > 10);
  assert.equal(await one("select count(*) n from orders where (status = 'hold') <> (hold_reason is not null)"), 0);
  assert.equal(await one('select count(*) n from orders where (warehouse_id is null) = (location_id is null)'), 0);
  assert.equal(await one("select count(*) n from orders o join locations l on l.id = o.warehouse_id where l.kind <> 'warehouse'"), 0);
  assert.equal(await one('select count(*) n from orders o join shipments p on p.order_id = o.id where p.from_location_id <> o.warehouse_id'), 0);
  assert.equal(await one("select count(*) n from locations where kind = 'warehouse'"), 3);
  assert.ok(await one('select max(length(company)) n from customers') > 70);
});

test('every lesson and brief points at things that exist', async () => {
  const { LESSONS, BRIEFS } = await import('../public/content.js');
  const names = new Set(TABLES.map((t) => t.name));
  for (const b of BRIEFS) for (const t of b.tables) assert.ok(names.has(t), `${b.id}: ${t}`);
  for (const l of LESSONS) for (const [, p] of l.ask.matchAll(/\{origin\}(\/api\/[^\s]+)/g)) assert.equal((await s.call(p)).status, 200, p);
});

test('a database from an older version asks to be rebuilt', async () => {
  const old = await boot({ where: 'local', size: 'small' });
  await old.engine.db.exec('alter table orders drop column due_on');
  await old.engine.reconnect();
  assert.equal(old.engine.db, null);
  assert.match(old.engine.problem.message, /older version/);
  await old.engine.build({ where: 'local', size: 'small' }); await old.engine.done;
  assert.equal((await old.call('/api/orders?per_page=1&sort=due_on')).status, 200);
  await old.close();
});

test('the same seed makes the same company', async () => {
  const run = async () => { let text = ''; await generate({ size: 'small', now: new Date('2026-05-05T12:00:00Z'), write: (n, t) => { text += t; } }); return text; };
  assert.equal(await run(), await run());
});

test('paging, sorting and filters', async () => {
  const a = (await s.call('/api/orders?status=shipped,delivered&total_min=200&sort=-total&per_page=10')).body;
  assert.ok(a.data.every((o, i) => o.total >= 200 && ['shipped', 'delivered'].includes(o.status) && (!i || o.total <= a.data[i - 1].total)));
  const b = (await s.call(a.next)).body;
  assert.equal(b.page, 2);
  assert.ok(b.data[0].total <= a.data[9].total);
  assert.ok((await s.call('/api/customers?phone=null&per_page=5')).body.data.every((c) => c.phone === null));
  assert.ok((await s.call('/api/customers?phone_not=null&per_page=5')).body.data.every((c) => c.phone));
  assert.ok((await s.call('/api/customers?q=chen&per_page=50')).body.data.every((c) => /chen/i.test(JSON.stringify(c))));
  assert.equal((await s.call('/api/customers?q=100%25_')).body.total, 0);
});

test('related rows', async () => {
  const { body } = await s.call('/api/orders?per_page=5&expand=customer,order_items,shipments');
  for (const o of body.data) { assert.equal(o.customer.id, o.customer_id); assert.ok(o.order_items.length && o.order_items.every((i) => i.order_id === o.id)); }
  assert.equal((await s.call('/api/employees/1?expand=manager,employees')).body.manager, null);
});

test('warehouses and branches both list their orders', async () => {
  for (const [kind, column] of [['warehouse', 'warehouse_id'], ['branch', 'location_id']]) {
    const { body } = await s.call(`/api/locations?kind=${kind}&per_page=3&expand=orders`);
    for (const l of body.data) assert.ok(l.orders.length && l.orders.every((o) => o[column] === l.id && !('_parent' in o)), l.name);
  }
});

test('stats', async () => {
  const { body } = await s.call('/api/stats/orders?group_by=status');
  assert.equal(body.data.reduce((a, b) => a + b.value, 0), (await s.call('/api/orders')).body.total);
  assert.match((await s.call('/api/stats/orders?group_by=created_at:month&metric=sum:total')).body.data[0].group, /^\d{4}-\d\d-01$/);
});

test('adding, changing and deleting', async () => {
  const made = await s.send('POST', '/api/campaigns', { name: "Robert'); drop table orders;--", channel: 'email', status: 'running', budget: 10, starts_on: '2026-01-01', ends_on: '2026-02-01', owner_id: 1 });
  assert.equal(made.status, 201);
  assert.equal((await s.send('PATCH', `/api/campaigns/${made.body.id}`, { budget: 99.5 })).body.budget, 99.5);
  assert.equal((await s.call(`/api/campaigns/${made.body.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await s.call(`/api/campaigns/${made.body.id}`)).status, 404);
  assert.equal((await s.send('PATCH', '/api/orders/1', { customer_id: 99999999 })).status, 400);
  assert.equal((await s.send('PATCH', '/api/orders/1', { status: 'nope' })).status, 400);
});

test('mistakes get a helpful answer', async () => {
  assert.match((await s.call('/api/custmers')).body.hint, /customers/);
  assert.match((await s.call('/api/orders?totl=3')).body.hint, /total/);
  for (const bad of ['page=0', 'page=x', 'per_page=9999', 'sort=nope', 'total_min=abc', 'created_at_min=soon', 'expand=nothing', 'id=99999999999', 'constructor=1']) assert.equal((await s.call(`/api/orders?${bad}`)).status, 400, bad);
  assert.equal((await s.call('/api/constructor')).status, 404);
  assert.equal((await s.call('/api/stats/orders?metric=sum:status')).status, 400);
  assert.equal((await s.call("/api/orders?sort=id;drop table orders")).status, 400);
});

test('practice conditions', async () => {
  assert.equal((await s.call('/api/orders?_fail=503')).status, 503);
  assert.deepEqual((await s.call('/api/orders?_empty=true')).body.data, []);
  const set = (mode) => fetch(`${s.base}/_sandlot/conditions`, { method: 'POST', headers: { 'x-sandlot': '1', 'content-type': 'application/json' }, body: JSON.stringify({ mode }) });
  await set('broken');
  assert.equal((await s.call('/api/orders')).status, 500);
  assert.equal((await s.call('/api/orders', { headers: { 'x-sandlot': '1' } })).status, 200);
  await set('normal');
});

test('other websites are kept out', async () => {
  const evil = { origin: 'https://example.org' };
  assert.equal((await s.call('/api/orders', { headers: evil })).headers.get('access-control-allow-origin'), null);
  assert.equal((await s.call('/api/orders/3', { method: 'DELETE', headers: evil })).status, 403);
  assert.equal((await s.call('/_sandlot/build', { method: 'POST', headers: { ...evil, 'x-sandlot': '1' } })).status, 403);
  assert.equal((await s.call('/_sandlot/state')).status, 403);
  assert.equal((await s.call('/api/orders?per_page=1', { headers: { origin: 'http://localhost:5173' } })).headers.get('access-control-allow-origin'), 'http://localhost:5173');
});

test('reads whatever connection string people paste', () => {
  const p = parseConnection('postgresql://postgres.abc:p@ss#w/rd@aws-1-us-east-1.pooler.supabase.com:6543/postgres');
  assert.deepEqual([p.user, p.password, p.port, p.provider], ['postgres.abc', 'p@ss#w/rd', 5432, 'supabase']);
  assert.equal(parseConnection('postgresql://u:[YOUR-PASSWORD]@db.x.supabase.co:5432/postgres', 'secret').password, 'secret');
  const n = parseConnection("psql 'postgresql://u:pw%21@ep-x.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'");
  assert.deepEqual([n.password, n.database, n.ssl.rejectUnauthorized], ['pw!', 'neondb', true]);
  assert.throws(() => parseConnection('postgresql://u:[YOUR-PASSWORD]@h/db'), /password/);
  assert.throws(() => parseConnection('https://abc.supabase.co'), /connection string/);
});

test('cloud: build, read-only roles, and never overwrite other tables', { skip: !CLOUD && 'set TEST_DATABASE_URL to run' }, async () => {
  const c = await boot({ where: 'cloud', size: 'small', connection: CLOUD });
  assert.equal((await c.call('/api/orders?expand=customer')).status, 200);
  assert.ok(fs.statSync(path.join(c.dataDir, 'settings.json')).mode.toString(8).endsWith('600'));
  await assert.rejects(c.engine.db.exec('set role anon; delete from orders'), /permission denied/); await c.close();
  const db = await openCloud(parseConnection(CLOUD));
  const { rows } = await db.query("select count(*)::int as n from pg_policies where schemaname = 'public'");
  assert.equal(rows[0].n, TABLES.length);
  await db.exec('drop table sandlot_meta'); await db.close();
  const engine = createEngine({ dataDir: c.dataDir });
  await engine.build({ where: 'cloud', size: 'small', connection: CLOUD }); await engine.done;
  assert.equal(engine.job.error.code, 'not_empty');
});

test('DATA.md matches the schema', async () => {
  const { text } = await import('../scripts/docs.js');
  // Windows checkouts turn LF into CRLF, so compare the words, not the line endings.
  const onDisk = fs.readFileSync(new URL('../DATA.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(onDisk, text(), 'run: npm run docs');
});
