// Setup without the dashboard, for AI assistants and people who like terminals.
//   npm run setup -- --where local --size big
//   DATABASE_URL="postgresql://..." npm run setup -- --where cloud --size big
import { parseArgs } from 'node:util';
import { createEngine } from './engine.js';
import { findRunning } from './server.js';

const { values: v } = parseArgs({ options: { where: { type: 'string', default: 'local' }, size: { type: 'string', default: 'big' } } });
const ask = { where: v.where, size: v.size, connection: process.env.DATABASE_URL, password: process.env.DATABASE_PASSWORD };
const port = await findRunning(Number(process.env.PORT) || 4321);
const fail = (e) => { console.error(`\n${e.message || e.error}\n${e.hint || ''}`); process.exit(1); };
let last = '';
const show = (j) => { const line = `${Math.round(j.fraction * 100)}%  ${j.step === 'rows' ? 'Adding rows' : j.detail}`; if (line !== last) console.log(line); last = line; };

let job;
if (port) {
  // Sandlot is open, so ask it to do the work. Only one program can use the local database at a time.
  const call = async (method, path, body) => { const r = await fetch(`http://127.0.0.1:${port}/_sandlot/${path}`, { method, headers: { 'x-sandlot': '1', 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); const j = await r.json(); if (!r.ok) fail(j); return j; };
  await call('POST', 'build', ask);
  do { await new Promise((r) => setTimeout(r, 400)); ({ job } = await call('GET', 'state')); show(job); } while (job.state === 'running');
} else {
  const engine = createEngine();
  await engine.start();
  try { await engine.build(ask); } catch (e) { fail(e); }
  const timer = setInterval(() => show(engine.job), 400);
  await engine.done;
  clearInterval(timer);
  job = engine.job;
  await engine.stop();
}
if (job.state === 'failed') fail(job.error);
console.log(`\nDone. ${job.rows.toLocaleString('en-US')} rows in ${job.seconds} seconds.${port ? ` Open http://localhost:${port}` : ' Now run: npm start'}`);
process.exit(0);
