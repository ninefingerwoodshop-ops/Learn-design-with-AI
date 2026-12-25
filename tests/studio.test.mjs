import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import '../studio/data/orders.js';
import { createBoard } from '../studio/board/serve.mjs';
import { studioOrders, file } from '../sandlot/scripts/studio.js';

test('the data matches the brief', () => {
  const late = ORDERS.filter((o) => o.dueAt < TODAY && ['pending', 'processing', 'hold'].includes(o.status));
  const dueToday = ORDERS.filter((o) => o.dueAt === TODAY && o.status === 'pending');
  assert.equal(ORDERS.length, 2000);
  assert.equal(new Set(ORDERS.map((o) => o.id)).size, 2000);
  assert.ok(late.length > 15 && late.length < 80);
  assert.ok(dueToday.length > 5);
  assert.ok(ORDERS.some((o) => !o.customer.email) && ORDERS.some((o) => !o.owner) && ORDERS.some((o) => o.totalCents === 0));
  assert.ok(ORDERS.some((o) => o.customer.company.length > 60) && ORDERS.some((o) => o.totalCents > 6e6));
  assert.ok(ORDERS.every((o) => (o.status === 'hold') === Boolean(o.holdReason) && (!o.customer.email || /^[\w.-]+@example\.com$/.test(o.customer.email))));
});

test('the board lists designs, saves notes for AI, archives rounds and stays private', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'studio-'));
  await mkdir(join(root, 'directions/a'), { recursive: true });
  await writeFile(join(root, 'directions/a/index.html'), 'hello');
  await writeFile(join(root, 'directions/a/direction.json'), '{"name":"Night desk","idea":"Trouble first."}');
  await writeFile(join(root, '.secret'), 'no');
  const server = createBoard(root);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const post = (path, data, origin = base) => fetch(base + path, { method: 'POST', headers: { origin }, body: JSON.stringify(data) });
  const raw = (path, host) => new Promise((r) => request({ port, host: '127.0.0.1', path, headers: { host } }, (res) => { res.resume(); r(res.statusCode); }).end());

  const first = await (await fetch(`${base}/api/board`)).json();
  assert.equal(first.directions[0].name, 'Night desk');
  assert.equal(await (await fetch(`${base}/directions/a`)).text(), 'hello');

  const note = { id: '1', direction: 'a', kind: 'keep', text: 'Late orders\nwin', selector: 'li.late', snippet: 'ORD-1', width: 1440 };
  assert.equal((await post('/api/notes', { round: 1, chosen: 'a', notes: [note] })).status, 200);
  const md = await readFile(join(root, 'notes/NOTES.md'), 'utf8');
  assert.match(md, /Chosen direction:\*\* Night desk \(directions\/a\)/);
  assert.match(md, /\*\*Keep:\*\* Late orders win/);

  const next = await (await post('/api/round')).json();
  assert.deepEqual([next.round, next.chosen, next.notes.length], [2, 'a', 0]);
  assert.ok((await readdir(join(root, 'notes'))).includes('round-1.md'));

  assert.equal((await post('/api/notes', { notes: [] }, 'https://evil.example')).status, 403);
  assert.equal((await post('/api/notes', { nope: 1 })).status, 400);
  assert.equal(await raw('/.secret', `localhost:${port}`), 403);
  assert.equal(await raw('/..%2f..%2fetc%2fpasswd', `localhost:${port}`), 403);
  assert.equal(await raw('/api/board', 'evil.example'), 403);
});

test('the orders still match Sandlot', async () => {
  // Windows checkouts turn LF into CRLF, so compare the orders, not the line endings.
  const saved = (await readFile(new URL('../studio/data/orders.js', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  assert.ok(saved === file(await studioOrders()), 'run npm run studio in the sandlot folder');
});
