// Two kinds of database behind one small interface:
//   local: PGlite, a real Postgres that runs inside this program
//   cloud: any Postgres you have a connection string for (Supabase, Neon...)
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export class FriendlyError extends Error {
  constructor(message, hint, code) { super(message); this.hint = hint; this.code = code; }
}

// Postgres type numbers -> plain JavaScript values
const iso = (v) => new Date(v).toISOString();
const PARSERS = { 20: Number, 1700: Number, 1082: (v) => v, 1184: iso };

export async function openLocal(dir) {
  const { PGlite } = await import('@electric-sql/pglite');
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const pg = await PGlite.create({ dataDir: dir, relaxedDurability: true, parsers: PARSERS });
  return {
    kind: 'local',
    query: async (sql, params = []) => ({ rows: (await pg.query(sql, params)).rows }),
    exec: (sql) => pg.exec(sql),
    copy: (table, columns, text) => pg.query(`copy ${table} (${columns.join(', ')}) from '/dev/blob'`, [], { blob: new Blob([text]) }),
    close: () => pg.close(),
  };
}

/** Reads what a person pasted and turns it into connection settings. */
export function parseConnection(input, password) {
  let text = String(input || '').trim().replace(/^psql\s+/, '').replace(/^['"]|['"]$/g, '');
  const m = text.match(/^postgres(?:ql)?:\/\/(.+)$/i);
  if (!m) throw new FriendlyError('That does not look like a connection string.', 'It should start with postgresql:// . In Supabase, press Connect at the top of your project and copy the Session pooler string.', 'bad_string');
  // Split at the last @, so passwords with @ or # in them still work.
  const at = m[1].lastIndexOf('@');
  const who = at < 0 ? '' : m[1].slice(0, at);
  const where = (at < 0 ? m[1] : m[1].slice(at + 1)).match(/^([^:/?]+)(?::(\d+))?(?:\/([^?]*))?/);
  if (!who || !where) throw new FriendlyError('Part of the connection string is missing.', 'Copy the whole line, from postgresql:// to the end.', 'bad_string');
  const colon = who.indexOf(':');
  const decode = (v) => { try { return decodeURIComponent(v); } catch { return v; } };
  const user = decode(colon < 0 ? who : who.slice(0, colon));
  let pass = colon < 0 ? '' : decode(who.slice(colon + 1));
  if (!pass || /^\[.*\]$/.test(pass)) pass = password || '';
  if (!pass) throw new FriendlyError('Your database password is missing.', 'Type it in the password box. It is the one you chose when you made the project, not your account password.', 'no_password');
  const host = where[1].toLowerCase();
  let port = Number(where[2] || 5432);
  const provider = /supabase\.(co|com)$/.test(host) ? 'supabase' : /neon\.(tech|build)$/.test(host) ? 'neon' : 'postgres';
  // Supabase's 6543 port is for short-lived connections. Loading data needs 5432.
  if (provider === 'supabase' && port === 6543) port = 5432;
  const isLocalHost = ['localhost', '127.0.0.1'].includes(host);
  return {
    provider, user, password: pass, host, port, database: decode(where[3] || 'postgres'),
    // Always encrypted. Supabase signs with its own certificate, which computers
    // do not know about, so for Supabase the certificate itself is not checked.
    ssl: isLocalHost ? false : { rejectUnauthorized: provider !== 'supabase' },
  };
}

export function explainConnectError(error, config) {
  const text = `${error.code || ''} ${error.message}`;
  if (error instanceof FriendlyError) return error;
  if (/28P01|password authentication|SASL|28000/i.test(text)) return new FriendlyError('The database said the password is wrong.', 'In Supabase you can set a new one under Database settings, then try again here.', 'wrong_password');
  if (/ENOTFOUND|ENETUNREACH|EHOSTUNREACH|EAI_AGAIN/.test(text)) {
    if (/^db\..*\.supabase\.co$/.test(config.host)) return new FriendlyError('Your network cannot reach that Supabase address.', 'You copied the Direct connection string, which many home networks cannot use. In Supabase, press Connect and copy the Session pooler string instead.', 'use_pooler');
    return new FriendlyError('Could not find that database.', 'Check that you are online and that you copied the whole string.', 'not_found');
  }
  if (/tenant.*not found|ENOTFOUND tenant|project.*paused/i.test(text)) return new FriendlyError('Supabase could not find that project.', 'Free projects go to sleep after a week without use. Open the project on supabase.com and press Restore, then try again.', 'paused');
  if (/ETIMEDOUT|timeout|ECONNREFUSED/i.test(text)) return new FriendlyError('The database did not answer.', 'If the project is new, wait two minutes. If it is old, it may be paused: open it in your browser first.', 'no_answer');
  return new FriendlyError('Could not connect to the database.', error.message, 'other');
}

export async function openCloud(config) {
  const pg = (await import('pg')).default;
  const { from: copyFrom } = await import('pg-copy-streams');
  const types = { getTypeParser: (oid, format) => PARSERS[oid] || pg.types.getTypeParser(oid, format) };
  const pool = new pg.Pool({ user: config.user, password: config.password, host: config.host, port: config.port, database: config.database, ssl: config.ssl, max: 4, connectionTimeoutMillis: 15000, idleTimeoutMillis: 20000, keepAlive: true, types });
  pool.on('error', () => {}); // an idle connection was closed; the pool opens a new one
  try { await pool.query('select 1'); } catch (e) { await pool.end().catch(() => {}); throw explainConnectError(e, config); }
  return {
    kind: 'cloud', provider: config.provider,
    query: async (sql, params = []) => ({ rows: (await pool.query(sql, params)).rows }),
    exec: (sql) => pool.query(sql),
    copy: async (table, columns, text) => {
      const client = await pool.connect();
      let broken;
      try { await pipeline(Readable.from([Buffer.from(text)]), client.query(copyFrom(`copy ${table} (${columns.join(', ')}) from stdin`))); }
      catch (e) { broken = e; throw e; }
      finally { client.release(broken); }
    },
    close: () => pool.end(),
  };
}
