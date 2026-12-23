// Remembers which database is in use, opens it, and runs setup.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openLocal, openCloud, parseConnection, explainConnectError, FriendlyError } from './db.js';
import { build, readMeta, isCurrent, databaseSize, checkForConflicts } from './build.js';
import { SIZES, expectedRows } from './generate.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createEngine({ dataDir = path.join(ROOT, 'data') } = {}) {
  const localDir = path.join(dataDir, 'local-database');
  const settingsFile = path.join(dataDir, 'settings.json');
  const engine = { db: null, settings: null, meta: null, job: null, problem: null, changes: 0 };

  const save = (settings) => {
    fs.mkdirSync(dataDir, { recursive: true });
    // Holds the database password, so only this user account may read it.
    fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2), { mode: 0o600 });
    engine.settings = settings;
  };
  const closeDb = async () => { const db = engine.db; engine.db = null; engine.meta = null; if (db) await db.close().catch(() => {}); };

  engine.start = async () => {
    try { engine.settings = JSON.parse(fs.readFileSync(settingsFile, 'utf8')); } catch { return; }
    await engine.reconnect();
  };
  engine.reconnect = async () => {
    engine.problem = null;
    await closeDb();
    const s = engine.settings;
    if (!s) return;
    try {
      if (s.where === 'local' && !fs.existsSync(localDir)) return;
      const db = s.where === 'local' ? await openLocal(localDir) : await openCloud(s.connection);
      const meta = await readMeta(db);
      if (meta?.status === 'ready' && await isCurrent(db)) { engine.db = db; engine.meta = meta; } else if (meta?.status === 'ready') {
        await db.close();
        engine.problem = { message: 'Your database is from an older version of Sandlot.', hint: 'Build it again to get the new company, Northfield. This replaces the old practice data.' };
      } else {
        await db.close();
        engine.problem = { message: 'The last setup did not finish.', hint: 'Build it again. It starts fresh.' };
      }
    } catch (e) {
      engine.problem = { message: e instanceof FriendlyError ? e.message : 'The database could not be opened.', hint: e.hint || 'Build it again to start fresh. Technical detail: ' + e.message };
    }
  };

  engine.info = () => ({
    ready: Boolean(engine.db), where: engine.settings?.where || null, provider: engine.settings?.connection?.provider || null,
    host: engine.settings?.connection?.host || null, size: engine.meta?.size || null, rows: engine.meta?.rows || 0, counts: engine.meta?.counts || {},
    built_at: engine.meta?.built_at || null, job: engine.job, problem: engine.problem,
    sizes: Object.entries(SIZES).map(([id, s]) => ({ id, ...s })),
  });

  engine.bytes = () => (engine.db ? databaseSize(engine.db) : 0);

  /** Starts a build and returns straight away. Follow engine.job for progress. */
  engine.build = async ({ where = 'local', size = 'big', connection, password }) => {
    if (engine.job?.state === 'running') throw new FriendlyError('A setup is already running.', 'Wait for it to finish.', 'busy');
    if (!['local', 'cloud'].includes(where)) throw new FriendlyError('Pick local or cloud.', '');
    if (!Object.hasOwn(SIZES, size)) throw new FriendlyError('Unknown size.', `Pick one of: ${Object.keys(SIZES).join(', ')}.`);
    let config = null;
    if (where === 'cloud') config = connection ? parseConnection(connection, password) : engine.settings?.connection;
    if (where === 'cloud' && !config) throw new FriendlyError('Paste your connection string first.', '', 'bad_string');
    engine.job = { state: 'running', where, step: 'connect', detail: where === 'local' ? 'Starting a database on this computer' : 'Connecting to your database', fraction: 0.01, rows: 0, tables: {}, expected: expectedRows(size), started: Date.now() };
    engine.done = run({ where, size, config });
    return engine.job;
  };

  async function run({ where, size, config }) {
    let db;
    try {
      if (where === 'cloud') {
        // Check the new database before letting go of the old one.
        db = await openCloud(config);
        await checkForConflicts(db);
        await closeDb();
      } else {
        await closeDb();
        fs.rmSync(localDir, { recursive: true, force: true });
        db = await openLocal(localDir);
      }
      save({ where, connection: config });
      engine.problem = null;
      await build(db, { size, progress: (step, detail, fraction, rows = 0, tables = engine.job.tables) => Object.assign(engine.job, { step, detail, fraction, rows, tables }) });
      engine.db = db;
      engine.meta = await readMeta(db);
      engine.changes++;
      if (where === 'cloud') fs.rmSync(localDir, { recursive: true, force: true });
      Object.assign(engine.job, { state: 'done', seconds: Math.round((Date.now() - engine.job.started) / 1000) });
    } catch (e) {
      if (db) await db.close().catch(() => {});
      const nice = e instanceof FriendlyError ? e : where === 'cloud' ? explainConnectError(e, config) : new FriendlyError('Setup stopped before it finished.', e.message);
      Object.assign(engine.job, { state: 'failed', error: { message: nice.message, hint: nice.hint, code: nice.code } });
      if (!engine.db) await engine.reconnect();
    }
  }

  engine.stop = closeDb;
  return engine;
}
