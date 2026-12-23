// Serves the dashboard, the practice API and the designer's own app.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createEngine, ROOT } from './engine.js';
import { BIG } from './generate.js';
import { createApi } from './api.js';
import { SECTIONS, TABLES, COMPANY, childrenOf, relationName } from './schema.js';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain', '.md': 'text/plain' };
const isLocal = (h) => ['localhost', '127.0.0.1', '[::1]'].includes(h);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createServer(engine, { root = ROOT } = {}) {
  const api = createApi(engine);
  const conditions = { mode: 'normal' }; // normal | slow | empty | broken
  const log = []; let logId = 0;

  const send = (res, status, body, headers = {}) => {
    const text = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
    res.end(res.req.method === 'HEAD' ? undefined : text);
  };
  const readBody = (req) => new Promise((resolve, reject) => {
    let s = ''; req.setEncoding('utf8');
    req.on('data', (d) => { s += d; if (s.length > 1e6) { reject(Object.assign(new Error('That is too much data for one request.'), { status: 413 })); req.destroy(); } });
    req.on('end', () => { if (!s) return resolve(null); try { resolve(JSON.parse(s)); } catch { reject(Object.assign(new Error('The body is not valid JSON.'), { status: 400, hint: 'Check for a missing quote or comma.' })); } });
    req.on('error', reject);
  });

  function file(res, folder, rel) {
    const base = path.join(root, folder);
    let target = path.normalize(path.join(base, rel));
    if (target !== base && !target.startsWith(base + path.sep)) return send(res, 403, { error: 'Not allowed.' });
    try { if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html'); } catch { /* handled below */ }
    fs.readFile(target, (err, data) => {
      if (err) return send(res, 404, `<!doctype html><meta charset=utf-8><title>Not found</title><body style="font:16px system-ui;padding:40px">There is no file at ${folder}/${rel.replace(/[<&>]/g, '')}. <a href="/">Back to Sandlot</a>`, { 'content-type': 'text/html; charset=utf-8' });
      res.writeHead(200, { 'content-type': `${TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store' });
      res.end(res.req.method === 'HEAD' ? undefined : data);
    });
  }

  async function picture(res, kind, id) {
    const table = kind === 'products' ? 'products' : kind === 'employees' ? 'employees' : 'customers';
    const row = engine.db && (await engine.db.query(`select * from public.${table} where id = $1`, [id])).rows[0];
    if (!row) return send(res, 404, { error: 'No such picture.' });
    let svg;
    if (kind === 'products') {
      const c = /^#[0-9a-f]{6}$/i.test(row.color_hex) ? row.color_hex : '#cccccc';
      const shapes = ['<circle cx="200" cy="205" r="105"/>', '<rect x="95" y="120" width="210" height="170" rx="14"/>', '<path d="M120 300 145 120h110l25 180z"/>', '<path d="M100 170h200c0 90-40 130-100 130S100 260 100 170z"/>', '<rect x="150" y="80" width="100" height="240" rx="50"/>', '<path d="M200 90 310 300H90z"/>'];
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#f1f0ed"/><ellipse cx="200" cy="318" rx="130" ry="12" fill="#00000018"/><g fill="${c}">${shapes[id % 6]}</g></svg>`;
    } else {
      const chars = row.full_name.split(' ').filter(Boolean).map((w) => [...w][0]);
      const initials = (chars.length > 1 ? chars[0] + chars[chars.length - 1] : chars[0]).toUpperCase().replace(/[<&>"]/g, '');
      const hue = (id * 47) % 360;
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="hsl(${hue} 45% 82%)"/><text x="40" y="41" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="30" font-weight="600" fill="hsl(${hue} 45% 24%)">${initials}</text></svg>`;
    }
    return send(res, 200, svg, { 'content-type': 'image/svg+xml', 'cache-control': 'max-age=60', 'access-control-allow-origin': '*' });
  }

  // ------------------------------------------------- the dashboard's own calls
  async function control(req, res, url, sameOrigin) {
    // The custom header cannot be sent by another website without permission.
    if (!sameOrigin || req.headers['x-sandlot'] !== '1') return send(res, 403, { error: 'Only the Sandlot dashboard can do this.' });
    const what = `${req.method} ${url.pathname.slice('/_sandlot/'.length)}`;
    if (what === 'GET state') return send(res, 200, { ...engine.info(), conditions, folder: root });
    if (what === 'GET size') return send(res, 200, { bytes: await engine.bytes() });
    if (what === 'GET schema') return send(res, 200, { company: COMPANY, shape: BIG, sections: SECTIONS, tables: TABLES.map((t) => ({ ...t, relations: [...t.columns.filter((c) => c.ref).map((c) => ({ name: relationName(c.name), table: c.ref, via: c.name, many: false })), ...childrenOf(t.name).filter((c, i, all) => all.findIndex((x) => x.table === c.table) === i).map((c) => ({ name: c.table, table: c.table, via: c.column, many: true }))] })) });
    if (what === 'GET log') { const after = +url.searchParams.get('after') || 0; return send(res, 200, { entries: log.filter((e) => e.id > after) }); }
    if (what === 'POST build') { const b = (await readBody(req)) || {}; return send(res, 202, { job: await engine.build(b) }); }
    if (what === 'POST reconnect') { if (engine.job?.state !== 'running') await engine.reconnect(); return send(res, 200, engine.info()); }
    if (what === 'POST conditions') { const b = await readBody(req); if (!['normal', 'slow', 'empty', 'broken'].includes(b?.mode)) return send(res, 400, { error: 'Unknown setting.' }); conditions.mode = b.mode; return send(res, 200, conditions); }
    return send(res, 404, { error: 'Unknown request.' });
  }

  async function practiceApi(req, res, url, origin, sameOrigin) {
    const started = performance.now();
    const fromDashboard = req.headers['x-sandlot'] === '1' && sameOrigin;
    const cors = {};
    let host = null; try { host = origin && origin !== 'null' ? new URL(origin).hostname : null; } catch { /* not a web address */ }
    const read = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    // Pages on this computer may use the API. Other websites may not.
    if (origin && (isLocal(host) || (origin === 'null' && read))) Object.assign(cors, { 'access-control-allow-origin': origin, vary: 'origin' });
    if (req.method === 'OPTIONS') return send(res, 204, '', { ...cors, 'access-control-allow-methods': origin === 'null' ? 'GET' : 'GET, POST, PATCH, PUT, DELETE', 'access-control-allow-headers': 'content-type, accept, authorization, apikey', 'access-control-max-age': '600' });
    let status; let body;
    try {
      if (!read && origin && !isLocal(host)) throw Object.assign(new Error('Only pages on this computer can change the data.'), { status: 403 });
      if (!read && req.method !== 'DELETE' && !/^application\/json/i.test(req.headers['content-type'] || '')) throw Object.assign(new Error('Send JSON.'), { status: 415, hint: 'Add the header content-type: application/json' });
      if (!fromDashboard && engine.db) {
        if (conditions.mode === 'slow') await wait(3000);
        if (conditions.mode === 'broken') url.searchParams.set('_fail', '500');
        if (conditions.mode === 'empty') url.searchParams.set('_empty', 'true');
      }
      const ms = Math.min(15000, +url.searchParams.get('_wait') || 0);
      if (ms > 0) await wait(ms);
      ({ status, body } = await api(req.method, url, read || req.method === 'DELETE' ? null : await readBody(req)));
    } catch (e) {
      status = e.status || 500;
      if (!e.status) console.error(e.message);
      body = { error: e.status ? e.message : 'Something went wrong while reading the database.', hint: e.hint || (e.status ? undefined : e.message), status };
    }
    send(res, status, body, cors);
    if (!fromDashboard) {
      log.push({ id: ++logId, method: req.method, path: decodeURIComponent(req.url.replace(/%(?![0-9a-f]{2})/gi, '%25')), status, ms: Math.round(performance.now() - started), rows: Array.isArray(body?.data) ? body.data.length : null, at: Date.now() });
      if (log.length > 200) log.shift();
    }
  }

  return http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || '';
      if (!isLocal(host.replace(/:\d+$/, ''))) return send(res, 403, { error: 'Open Sandlot at localhost.' });
      const url = new URL(req.url, `http://${host}`);
      const origin = req.headers.origin;
      const sameOrigin = origin ? origin === url.origin : !['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']);
      const p = url.pathname;
      if (p === '/api' || p.startsWith('/api/')) return await practiceApi(req, res, url, origin, sameOrigin);
      if (p === '/_sandlot/hello') return send(res, 200, { app: 'sandlot', folder: root });
      if (p.startsWith('/_sandlot/')) return await control(req, res, url, sameOrigin);
      if (!['GET', 'HEAD'].includes(req.method)) return send(res, 405, { error: 'Not allowed.' });
      const pic = p.match(/^\/images\/(products|customers|employees)\/(\d{1,9})\.svg$/);
      if (pic) return await picture(res, pic[1], +pic[2]);
      const rel = decodeURIComponent(p === '/favicon.ico' ? '/icon.svg' : p);
      for (const folder of ['my-app', 'starter']) {
        if (rel === `/${folder}`) { res.writeHead(302, { location: `/${folder}/` }); return res.end(); }
        if (rel.startsWith(`/${folder}/`)) return file(res, folder, rel.slice(folder.length + 2));
      }
      return file(res, 'public', rel.slice(1));
    } catch (e) {
      if (!res.headersSent) send(res, e.status || (e.hint !== undefined ? 400 : 500), { error: e.message, hint: e.hint, code: e.code });
      else res.end();
    }
  });
}

const listen = (server, port) => new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', () => { server.off('error', reject); resolve(server.address().port); }); });
const hello = async (port) => { try { return await (await fetch(`http://127.0.0.1:${port}/_sandlot/hello`, { signal: AbortSignal.timeout(1500) })).json(); } catch { return null; } };

export async function findRunning(first = 4321) {
  for (let port = first; port < first + 10; port++) { const h = await hello(port); if (h?.app === 'sandlot' && h.folder === ROOT) return port; }
  return null;
}
function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const first = Number(process.env.PORT) || 4321;
  const show = (port) => { const url = `http://localhost:${port}`; if (process.argv.includes('--open')) openBrowser(url); return url; };
  const running = await findRunning(first);
  if (running) { console.log(`\n  Sandlot is already running at ${show(running)}\n`); process.exit(0); }
  const engine = createEngine();
  await engine.start();
  const server = createServer(engine);
  let port;
  for (let p = first; !port; p++) { try { port = await listen(server, p); } catch (e) { if (e.code !== 'EADDRINUSE' || p > first + 9) throw e; } }
  console.log(`\n  Sandlot is running at ${show(port)}\n\n  Keep this window open while you work.\n  To stop, close it or press Control and C.\n`);
  let stopping = false;
  const stop = async () => { if (stopping) return; stopping = true; await engine.stop(); process.exit(0); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, stop);
}
