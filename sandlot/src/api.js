// The practice API. One set of rules covers every table in schema.js.
import { TABLES, TABLE, SECTIONS, COMPANY, childrenOf, relationName } from './schema.js';

export class ApiError extends Error {
  constructor(status, message, hint) { super(message); this.status = status; this.hint = hint; }
}
const CONTROL = new Set(['page', 'per_page', 'sort', 'q', 'expand', 'fields', '_wait', '_fail', '_empty']);
const MAX_PER_PAGE = 200;

const column = (t, name) => t.columns.find((c) => c.name === name);
const closest = (word, list) => {
  const far = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const n = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = n; } } return d[b.length]; };
  const best = list.map((x) => [far(word, x), x]).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.max(2, word.length / 3) ? best[1] : null;
};
export function findTable(name) {
  if (Object.hasOwn(TABLE, name)) return TABLE[name];
  const guess = closest(name, TABLES.map((t) => t.name));
  throw new ApiError(404, `There is no table called "${name}".`, guess ? `Did you mean /api/${guess}?` : 'Open /api to see every table.');
}
function findColumn(t, name) {
  const c = column(t, name);
  if (c) return c;
  const guess = closest(name, t.columns.map((x) => x.name));
  throw new ApiError(400, `${t.name} has no field called "${name}".`, guess ? `Did you mean "${guess}"?` : `Fields: ${t.columns.map((x) => x.name).join(', ')}.`);
}
function toValue(c, raw) {
  const bad = (what) => { throw new ApiError(400, `"${raw}" does not work for ${c.name}.`, `Use ${what}.`); };
  if (c.type === 'int') { if (!/^-?\d+$/.test(raw) || Math.abs(+raw) > 2147483647) bad('a whole number'); return +raw; }
  if (c.type === 'money' || c.type === 'number') { if (String(raw).trim() === '' || !Number.isFinite(+raw)) bad('a number'); return +raw; }
  if (c.type === 'bool') { if (!/^(true|false)$/.test(raw)) bad('true or false'); return String(raw) === 'true'; }
  if (c.type === 'time' || c.type === 'date') { if (!/^\d{4}-\d\d-\d\d/.test(raw) || Number.isNaN(Date.parse(raw))) bad('a date like 2026-01-31'); return String(raw); }
  if (c.values && !c.values.includes(raw)) bad(`one of: ${c.values.join(', ')}`);
  return String(raw);
}
const CAST = { int: 'integer', money: 'numeric', number: 'numeric', bool: 'boolean', time: 'timestamptz', date: 'date', text: 'text' };

function filters(t, query) {
  const where = []; const params = [];
  const put = (v, cast) => { params.push(v); return `$${params.length}::${cast}`; };
  for (const [key, raw] of query) {
    if (CONTROL.has(key) || key === 'group_by' || key === 'metric') continue;
    const m = !column(t, key) && key.match(/^(.+)_(min|max|not)$/);
    const c = findColumn(t, m ? m[1] : key);
    if (raw === 'null') { where.push(`${c.name} is ${m?.[2] === 'not' ? 'not ' : ''}null`); continue; }
    if (m && m[2] !== 'not') { where.push(`${c.name} ${m[2] === 'min' ? '>=' : '<='} ${put(toValue(c, raw), CAST[c.type])}`); continue; }
    const list = (c.type === 'text' && !c.values ? [raw] : raw.split(',')).map((v) => put(toValue(c, v), CAST[c.type]));
    where.push(`${c.name} ${m ? 'not in' : 'in'} (${list.join(', ')})`);
  }
  const q = query.get('q')?.trim();
  if (q) {
    const searchable = t.columns.filter((c) => c.search).map((c) => c.name);
    if (!searchable.length) throw new ApiError(400, `${t.name} has no text to search.`, 'Use a filter instead.');
    const p = put(`%${q.replace(/[\\%_]/g, '\\$&')}%`, 'text');
    where.push(`(${searchable.map((n) => `${n} ilike ${p}`).join(' or ')})`);
  }
  return { where: where.length ? ` where ${where.join(' and ')}` : '', params };
}
const wholeNumber = (query, key, fallback, max) => {
  const raw = query.get(key);
  if (raw === null) return fallback;
  if (!/^\d+$/.test(raw) || +raw < 1 || +raw > max) throw new ApiError(400, `${key} must be a number from 1 to ${max}.`);
  return +raw;
};

async function expand(db, t, rows, names) {
  for (const name of names) {
    const up = t.columns.find((c) => c.ref && relationName(c.name) === name);
    if (up) {
      const ids = [...new Set(rows.map((r) => r[up.name]).filter((v) => v != null))];
      const found = ids.length ? (await db.query(`select * from public.${up.ref} where id = any($1::int[])`, [ids])).rows : [];
      const map = new Map(found.map((r) => [r.id, r]));
      for (const r of rows) r[name] = map.get(r[up.name]) || null;
      continue;
    }
    // A table can point here more than once: orders link to a warehouse and to a branch.
    const down = childrenOf(t.name).filter((c) => c.table === name).map((c) => c.column);
    if (!down.length) {
      const options = [...t.columns.filter((c) => c.ref).map((c) => relationName(c.name)), ...childrenOf(t.name).map((c) => c.table)];
      throw new ApiError(400, `${t.name} cannot expand "${name}".`, options.length ? `Try: ${[...new Set(options)].join(', ')}.` : 'This table has no links.');
    }
    // up to 50 related rows for each parent
    const ids = rows.map((r) => r.id);
    const kids = ids.length ? (await db.query(`select p.id as _parent, k.* from unnest($1::int[]) as p(id) cross join lateral (select * from public.${name} where ${down.map((c) => `${c} = p.id`).join(' or ')} order by id limit 50) k`, [ids])).rows : [];
    const map = new Map(ids.map((id) => [id, []]));
    for (const { _parent, ...k } of kids) map.get(_parent).push(k);
    for (const r of rows) r[name] = map.get(r.id);
  }
}

const list = (query, key) => (query.get(key) || '').split(',').map((s) => s.trim()).filter(Boolean);

export function createApi(engine) {
  let counts = {}; let version = -1;
  const total = async (t, f) => {
    if (version !== engine.changes) { counts = {}; version = engine.changes; }
    if (!f.where && counts[t.name] != null) return counts[t.name];
    const n = Number((await engine.db.query(`select count(*) as n from public.${t.name}${f.where}`, f.params)).rows[0].n);
    if (!f.where) counts[t.name] = n;
    return n;
  };

  async function readList(t, url) {
    const query = url.searchParams;
    const page = wholeNumber(query, 'page', 1, 10000000);
    const per = wholeNumber(query, 'per_page', 25, MAX_PER_PAGE);
    const f = filters(t, query);
    const sort = query.get('sort') || t.sort;
    const c = findColumn(t, sort.replace(/^-/, ''));
    const dir = sort.startsWith('-') ? 'desc' : 'asc';
    const fields = list(query, 'fields').map((n) => findColumn(t, n).name);
    if (fields.length && !fields.includes('id')) fields.unshift('id');
    const relations = list(query, 'expand');
    const empty = query.get('_empty') === 'true';
    const n = empty ? 0 : await total(t, f);
    const rows = empty ? [] : (await engine.db.query(`select * from public.${t.name}${f.where} order by ${c.name} ${dir} nulls last${c.name === 'id' ? '' : `, id ${dir}`} limit ${per} offset ${(page - 1) * per}`, f.params)).rows;
    await expand(engine.db, t, rows, relations);
    const pages = Math.max(1, Math.ceil(n / per));
    const link = (p) => { const u = new URL(url); u.searchParams.set('page', p); return u.pathname + u.search; };
    return {
      data: fields.length ? rows.map((r) => Object.fromEntries([...fields, ...relations].map((k) => [k, r[k]]))) : rows,
      page, per_page: per, total: n, total_pages: pages,
      next: page < pages ? link(page + 1) : null, previous: page > 1 ? link(page - 1) : null,
    };
  }

  async function readOne(t, id, query) {
    const row = (await engine.db.query(`select * from public.${t.name} where id = $1`, [id])).rows[0];
    if (!row) throw new ApiError(404, `There is no row ${id} in ${t.name}.`, `Open /api/${t.name} to see the ones that exist.`);
    await expand(engine.db, t, [row], list(query, 'expand'));
    return row;
  }

  // /api/stats/orders?group_by=status&metric=sum:total
  async function stats(t, query) {
    const [how, field] = (query.get('metric') || 'count').split(':');
    if (!['count', 'sum', 'avg', 'min', 'max'].includes(how)) throw new ApiError(400, `Unknown metric "${how}".`, 'Use count, sum:field, avg:field, min:field or max:field.');
    let value = 'count(*)';
    if (how !== 'count') {
      if (!field) throw new ApiError(400, `Say which field to ${how}.`, `For example metric=${how}:${t.columns.find((c) => c.type === 'money')?.name || 'id'}`);
      const c = findColumn(t, field);
      if (!['int', 'money', 'number'].includes(c.type)) throw new ApiError(400, `${field} is not a number.`, 'Pick a number field.');
      value = how === 'avg' ? `round(avg(${c.name}), 2)` : `${how}(${c.name})`;
    }
    const f = filters(t, query);
    const group = query.get('group_by');
    if (!group) return { data: [{ value: Number((await engine.db.query(`select ${value} as value from public.${t.name}${f.where}`, f.params)).rows[0].value) }] };
    const [name, unit] = group.split(':');
    const c = findColumn(t, name);
    const isTime = c.type === 'time' || c.type === 'date';
    if (unit && !(isTime && ['day', 'week', 'month', 'year'].includes(unit))) throw new ApiError(400, `Cannot group ${name} by "${unit}".`, 'Date fields can use :day, :week, :month or :year.');
    const g = isTime ? `to_char(date_trunc('${unit || 'month'}', ${c.name}${c.type === 'time' ? " at time zone 'UTC'" : ''}), 'YYYY-MM-DD')` : c.name;
    const { rows } = await engine.db.query(`select ${g} as "group", ${value} as value from public.${t.name}${f.where} group by 1 order by ${isTime ? '1' : '2 desc nulls last, 1'} limit 800`, f.params);
    return { group_by: group, metric: query.get('metric') || 'count', data: rows.map((r) => ({ group: r.group, value: r.value === null ? null : Number(r.value) })) };
  }

  function checkBody(t, body, isNew) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'Send one object of fields.', 'For example { "status": "active" }');
    const out = {};
    for (const [k, v] of Object.entries(body)) {
      const c = findColumn(t, k);
      if (k === 'id') throw new ApiError(400, 'The id is chosen for you.', 'Leave it out.');
      if (v === null || v === '') { if (c.req) throw new ApiError(400, `${k} cannot be empty.`); out[k] = null; } else if (typeof v === 'object') throw new ApiError(400, `${k} must be a single value.`);
      else out[k] = toValue(c, String(v));
    }
    if (isNew) {
      if (column(t, 'created_at') && !out.created_at) out.created_at = new Date().toISOString();
      const missing = t.columns.filter((c) => c.req && c.name !== 'id' && !(c.name in out)).map((c) => c.name);
      if (missing.length) throw new ApiError(400, `Missing: ${missing.join(', ')}.`, `${t.name} needs these fields for a new row.`);
    }
    if (!Object.keys(out).length) throw new ApiError(400, 'Nothing to change.', 'Send at least one field.');
    return out;
  }
  const write = async (sql, params) => {
    try { const r = await engine.db.query(sql, params); counts = {}; return r.rows[0]; } catch (e) {
      if (e.code === '23503') throw new ApiError(400, 'That points at a row that does not exist.', e.detail);
      if (/^2[23]/.test(e.code || '')) throw new ApiError(400, 'The database did not accept that value.', e.message);
      throw e;
    }
  };

  /** Returns { status, body } or throws ApiError. */
  return async function handle(method, url, body) {
    const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const read = method === 'GET' || method === 'HEAD';
    if (!parts.length) return { status: 200, body: describe(url.origin) };
    if (parts[0] === 'openapi.json') return { status: 200, body: openapi(url.origin) };
    if (!engine.db) throw new ApiError(503, engine.job?.state === 'running' ? 'The database is still being built.' : 'There is no database yet.', `Open ${url.origin} to set it up.`);
    const fail = url.searchParams.get('_fail');
    if (fail) throw new ApiError(Math.min(599, Math.max(400, +fail || 500)), 'This is a practice error.', 'You asked for it with _fail. Design what people see now.');
    if (parts[0] === 'stats') {
      if (!parts[1]) throw new ApiError(400, 'Say which table to add up.', 'For example /api/stats/orders?group_by=status');
      if (!read) throw new ApiError(405, 'Stats can only be read.');
      return { status: 200, body: await stats(findTable(parts[1]), url.searchParams) };
    }
    const t = findTable(parts[0]);
    if (parts.length > 2) throw new ApiError(404, 'That address is too long.', `Try /api/${t.name} or /api/${t.name}/1`);
    if (parts.length === 1) {
      if (read) return { status: 200, body: await readList(t, url) };
      if (method === 'POST') {
        const v = checkBody(t, body, true); const k = Object.keys(v);
        return { status: 201, body: await write(`insert into public.${t.name} (${k.join(', ')}) values (${k.map((n, i) => `$${i + 1}::${CAST[column(t, n).type]}`).join(', ')}) returning *`, Object.values(v)) };
      }
      throw new ApiError(405, `${method} needs a row number.`, `For example ${method} /api/${t.name}/1`);
    }
    if (!/^\d{1,9}$/.test(parts[1])) throw new ApiError(400, `"${parts[1]}" is not a row number.`, `For example /api/${t.name}/1`);
    const id = +parts[1];
    if (read) return { status: 200, body: await readOne(t, id, url.searchParams) };
    if (method === 'PATCH' || method === 'PUT') {
      const v = checkBody(t, body, false); const k = Object.keys(v);
      const row = await write(`update public.${t.name} set ${k.map((n, i) => `${n} = $${i + 1}::${CAST[column(t, n).type]}`).join(', ')} where id = $${k.length + 1} returning *`, [...Object.values(v), id]);
      if (!row) throw new ApiError(404, `There is no row ${id} in ${t.name}.`);
      return { status: 200, body: row };
    }
    if (method === 'DELETE') {
      const row = await write(`delete from public.${t.name} where id = $1 returning id`, [id]);
      if (!row) throw new ApiError(404, `There is no row ${id} in ${t.name}.`);
      counts = {};
      return { status: 200, body: { deleted: id } };
    }
    throw new ApiError(405, `${method} is not something this API does.`, 'Use GET, POST, PATCH or DELETE.');
  };
}

export function describe(origin) {
  return {
    company: COMPANY.name, about: COMPANY.blurb,
    try: [`${origin}/api/orders?status=shipped&sort=-created_at`, `${origin}/api/customers/1?expand=orders`, `${origin}/api/stats/orders?group_by=created_at:month&metric=sum:total`],
    sections: SECTIONS.map((s) => ({ name: s.name, about: s.blurb, tables: TABLES.filter((t) => t.section === s.id).map((t) => ({ name: t.name, about: t.desc, url: `${origin}/api/${t.name}` })) })),
  };
}

export function openapi(origin) {
  const type = (c) => ({ ...({ int: { type: 'integer' }, money: { type: 'number' }, number: { type: 'number' }, bool: { type: 'boolean' }, time: { type: 'string', format: 'date-time' }, date: { type: 'string', format: 'date' }, text: { type: 'string' } }[c.type]), description: c.desc, ...(c.values ? { enum: c.values } : {}), ...(c.req ? {} : { nullable: true }) });
  const paths = {}; const schemas = {};
  const q = (name, description, t = 'string') => ({ name, in: 'query', description, schema: { type: t } });
  for (const t of TABLES) {
    const ref = { $ref: `#/components/schemas/${t.name}` };
    const content = (schema) => ({ content: { 'application/json': { schema } } });
    const id = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
    schemas[t.name] = { type: 'object', description: t.desc, properties: Object.fromEntries(t.columns.map((c) => [c.name, type(c)])), required: t.columns.filter((c) => c.req).map((c) => c.name) };
    paths[`/api/${t.name}`] = {
      get: { tags: [t.section], summary: `List ${t.name}`, parameters: [q('page', 'Page number', 'integer'), q('per_page', 'Rows per page, up to 200', 'integer'), q('sort', 'Field to sort by. Put - first for high to low'), q('q', 'Search text'), q('expand', 'Related rows to include'), ...t.columns.map((c) => q(c.name, `Only rows where ${c.name} is this`))], responses: { 200: { description: 'One page of rows', ...content({ type: 'object', properties: { data: { type: 'array', items: ref }, page: { type: 'integer' }, per_page: { type: 'integer' }, total: { type: 'integer' }, total_pages: { type: 'integer' }, next: { type: 'string', nullable: true }, previous: { type: 'string', nullable: true } } }) } } },
      post: { tags: [t.section], summary: `Add one to ${t.name}`, requestBody: content(ref), responses: { 201: { description: 'The new row', ...content(ref) } } },
    };
    paths[`/api/${t.name}/{id}`] = {
      get: { tags: [t.section], summary: `Read one from ${t.name}`, parameters: [id, q('expand', 'Related rows to include')], responses: { 200: { description: 'One row', ...content(ref) } } },
      patch: { tags: [t.section], summary: `Change one in ${t.name}`, parameters: [id], requestBody: content(ref), responses: { 200: { description: 'The changed row', ...content(ref) } } },
      delete: { tags: [t.section], summary: `Delete one from ${t.name}`, parameters: [id], responses: { 200: { description: 'Deleted' } } },
    };
  }
  return { openapi: '3.0.3', info: { title: `${COMPANY.name} practice API`, version: '1.0.0', description: COMPANY.blurb }, servers: [{ url: origin }], paths, components: { schemas } };
}
