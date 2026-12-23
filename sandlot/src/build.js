// Creates the tables, fills them, and connects them to each other.
import { TABLES, createTableSQL, foreignKeySQL, indexSQL } from './schema.js';
import { generate, estimateRows, SIZES } from './generate.js';
import { FriendlyError } from './db.js';

const NAMES = TABLES.map((t) => t.name);
const META = 'sandlot_meta';

export async function readMeta(db) {
  const { rows } = await db.query(`select to_regclass('public.${META}') is not null as found`);
  if (!rows[0].found) return null;
  return (await db.query(`select status, size, rows, counts, built_at from public.${META} limit 1`)).rows[0] || null;
}

/** False when the database was built before the tables last changed. */
export async function isCurrent(db) {
  const { rows } = await db.query('select table_name, column_name from information_schema.columns where table_schema = $1 and table_name = any($2)', ['public', NAMES]);
  const have = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
  return TABLES.every((t) => t.columns.every((c) => have.has(`${t.name}.${c.name}`)));
}

/** Never touch tables that Sandlot did not make. */
export async function checkForConflicts(db) {
  if (await readMeta(db)) return;
  const { rows } = await db.query('select table_name from information_schema.tables where table_schema = $1 and table_name = any($2)', ['public', NAMES]);
  if (rows.length) {
    throw new FriendlyError(`This database already has its own ${rows.slice(0, 3).map((r) => r.table_name).join(', ')} table${rows.length > 1 ? 's' : ''}.`, 'Sandlot will not overwrite them. Make a new, empty project and use that instead.', 'not_empty');
  }
}

export async function removeEverything(db) {
  if (!(await readMeta(db))) return;
  await db.exec(`drop table if exists ${[...NAMES, META].map((n) => `public.${n}`).join(', ')} cascade`);
}

/** progress(step, detail, fraction) is called often while this runs. */
export async function build(db, { size, progress = () => {}, now = new Date() }) {
  if (!SIZES[size]) throw new FriendlyError('Unknown size.', `Pick one of: ${Object.keys(SIZES).join(', ')}.`);
  if (db.kind === 'cloud' && size === 'massive') throw new FriendlyError('Massive is too large for a free cloud database.', 'Pick Big, or build Massive on this computer.', 'too_big');
  await checkForConflicts(db);
  await removeEverything(db);

  progress('tables', `Creating ${TABLES.length} empty tables`, 0.02);
  await db.exec(`create table public.${META} (status text not null, size text not null, rows integer not null default 0, counts jsonb, built_at timestamptz not null default now()); alter table public.${META} enable row level security; insert into public.${META} (status, size) values ('building', '${size}');`);
  await db.exec(TABLES.map((t) => createTableSQL(t).replace('create table ', 'create table public.')).join(';\n'));

  const expected = estimateRows(size);
  let done = 0;
  const tables = {};
  const columns = Object.fromEntries(TABLES.map((t) => [t.name, t.columns.map((c) => c.name)]));
  const counts = await generate({
    size, now,
    write: async (name, text, rows) => {
      await db.copy(`public.${name}`, columns[name], text);
      done += rows;
      tables[name] = (tables[name] || 0) + rows;
      progress('rows', name, 0.04 + 0.72 * Math.min(1, done / expected), done, tables);
      await new Promise((r) => setImmediate(r)); // let the progress bar update
    },
  });

  const step = async (label, list, from, to) => {
    for (let i = 0; i < list.length; i++) { progress('links', label, from + ((to - from) * i) / list.length, done); await db.exec(list[i]); await new Promise((r) => setImmediate(r)); }
  };
  await step('Giving every row its own ID', TABLES.map((t) => `alter table public.${t.name} add primary key (id); select setval(pg_get_serial_sequence('public.${t.name}', 'id'), ${counts[t.name]})`), 0.76, 0.84);
  await step('Adding indexes, so searches are quick', TABLES.flatMap(indexSQL), 0.84, 0.92);
  await step('Linking the tables together', TABLES.map(foreignKeySQL).filter(Boolean), 0.92, 0.98);

  progress('finish', 'Checking everything', 0.98, done);
  if (db.kind === 'cloud') await openForReading(db);
  await db.exec('analyze');
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  await db.query(`update public.${META} set status = 'ready', rows = $1, counts = $2::jsonb`, [total, JSON.stringify(counts)]);
  progress('done', 'Ready', 1, total);
  return { counts, total };
}

/**
 * On Supabase, let the project's own API read (never change) the practice data.
 * Row level security stays on, with one rule per table: anyone may read.
 */
async function openForReading(db) {
  const { rows } = await db.query("select rolname from pg_roles where rolname in ('anon', 'authenticated')");
  const roles = rows.map((r) => r.rolname);
  await db.exec(TABLES.map((t) => {
    const name = `public.${t.name}`;
    let sql = `alter table ${name} enable row level security;`;
    if (roles.length) sql += ` revoke all on ${name} from ${roles.join(', ')}; grant select on ${name} to ${roles.join(', ')}; create policy "Practice data: anyone can read" on ${name} for select to ${roles.join(', ')} using (true);`;
    return sql;
  }).join('\n') + (roles.length ? ` revoke all on public.${META} from ${roles.join(', ')};` : ''));
}

export async function databaseSize(db) {
  return (await db.query('select pg_database_size(current_database()) as bytes')).rows[0].bytes;
}
