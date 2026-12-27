import { LESSONS, BRIEFS } from './content.js';

// ---------------------------------------------------------------- small tools
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n || 0).toLocaleString('en-US');
const usd = (n) => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const words = (t) => String(t).replace(/_/g, ' ');
const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('sandlot.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('sandlot.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const origin = location.origin;
const head = { 'x-sandlot': '1' };

async function call(path, options = {}) {
  const r = await fetch(path, { ...options, headers: { ...head, ...(options.body ? { 'content-type': 'application/json' } : {}) } });
  const body = await r.json();
  if (!r.ok) throw Object.assign(new Error(body.error), body);
  return body;
}
const post = (path, body) => call('/_sandlot/' + path, { method: 'POST', body: JSON.stringify(body || {}) });
let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }
async function copy(text, message = 'Copied') {
  try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast(message);
}
const json = (value) => esc(JSON.stringify(value, null, 2)).replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?\b)/g, (m, str, colon, word, n) => (str ? (colon ? `<span class="k">${str}</span>${colon}` : `<span class="s">${str}</span>`) : word ? `<span class="z">${word}</span>` : `<span class="n">${n}</span>`));

let state; let schema; let tables = {};
const loadState = async () => { state = await call('/_sandlot/state'); return state; };
const placeName = () => (state.where === 'local' ? 'on this computer' : state.provider === 'supabase' ? 'on Supabase' : state.provider === 'neon' ? 'on Neon' : 'in your online database');

// one value from the database, shown the way a person would write it
function show(c, v, full) {
  if (v === null || v === undefined) return '<span class="none">empty</span>';
  if (c.name === 'color_hex') return `<span class="swatch" style="background:${/^#[0-9a-f]{3,8}$/i.test(v) ? v : 'none'}"></span>${esc(v)}`;
  if (c.type === 'money') return usd(v);
  if (c.type === 'bool') return v ? 'yes' : 'no';
  if (c.type === 'time') return esc(new Date(v).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }));
  if (c.type === 'date') return esc(new Date(v + 'T12:00').toLocaleDateString('en-US', { dateStyle: 'medium' }));
  if (c.values) return `<span class="tag">${esc(words(v))}</span>`;
  if (c.type === 'int' && !c.ref && c.name !== 'id') return num(v);
  const s = String(v);
  return esc(full || s.length < 70 ? s : s.slice(0, 68) + '…');
}

// ------------------------------------------------------------- the table map
function tableMap({ link, counts = {}, fill = {}, now } = {}) {
  return `<div class="map">${schema.sections.map((s) => `<div class="sec"><span>${esc(s.name)}</span><div class="tiles">${schema.tables.filter((t) => t.section === s.id).map((t) => {
    const w = Math.max(3, Math.pow(counts[t.name] || 1, 0.32)).toFixed(1);
    const f = fill[t.name] || 0;
    const tag = link ? 'a' : 'span';
    return `<${tag} class="tile ${f >= 1 ? 'full' : f > 0.55 ? 'half' : ''} ${now === t.name ? 'now' : ''}" data-tile="${t.name}" ${link ? `href="#/data/${t.name}"` : ''} title="${esc(words(t.name))}${counts[t.name] ? ', ' + num(counts[t.name]) + ' rows' : ''}" style="--w:${w};--fill:${f}"><i></i><em>${esc(words(t.name))}</em></${tag}>`;
  }).join('')}</div></div>`).join('')}</div>`;
}

// -------------------------------------------------------------------- setup
const form = { where: 'local', size: 'big', connection: '', password: '', provider: 'supabase' };
const PLACES = [
  { id: 'local', name: 'On this computer', right: 'No account', text: 'The simplest way. Works without internet once it is built.' },
  { id: 'supabase', name: 'Supabase', right: 'Free account', text: 'Keeps the data online and off your computer. You also get a real online API.' },
  { id: 'other', name: 'Another free database', right: 'Free account', text: 'Neon, or anywhere else that gives you a Postgres connection string.' },
];
const GUIDE = {
  supabase: `<ol class="steps">
    <li><a href="https://supabase.com/dashboard/new" target="_blank" rel="noopener">Make a new Supabase project</a>. Choose a database password and keep it somewhere safe. Letters and numbers only is easiest.</li>
    <li>Wait about two minutes for it to start. Then press <b>Connect</b> at the top.</li>
    <li>Choose <b>Session pooler</b> and copy the line that starts with <code>postgresql://</code></li>
    <li>Paste it below.</li></ol>
    <p class="small soft">Free projects hold 500 MB and go to sleep after a week without use. You can wake them on supabase.com.</p>`,
  other: `<ol class="steps">
    <li>Make a free project at <a href="https://console.neon.tech" target="_blank" rel="noopener">Neon</a>, or use any empty Postgres database you have.</li>
    <li>Press <b>Connect</b> and copy the line that starts with <code>postgresql://</code></li>
    <li>Paste it below.</li></ol>
    <p class="small soft">Neon’s free projects hold 1 GB.</p>`,
};
function setupPage() {
  const again = state.ready;
  const place = form.where === 'local' ? 'local' : form.provider;
  const job = state.job;
  const running = job?.state === 'running';
  const problem = job?.state === 'failed' ? job.error : !again && state.problem;
  document.title = 'Set up Sandlot';
  $('#app').innerHTML = `<div class="setup">
    <main id="main" tabindex="-1" class="form stack" style="--gap:22px">
      <div class="stack" style="--gap:12px"><h1>${again ? 'Build a new database' : 'Get a company’s worth of data to design with'}</h1>
      <p class="lead">${again ? 'This replaces your practice data. Changes you made to it are lost. Your app files stay as they are.' : 'A made-up wholesale distributor with customers, orders, stock, staff and support tickets, plus an API your AI tool can build on.'}</p></div>
      ${problem ? `<div class="note bad" role="alert"><b>${esc(problem.message)}</b><br>${esc(problem.hint)}</div>` : ''}
      ${!again && state.problem && state.where === 'cloud' ? '<button class="btn" data-do="reconnect">Try the old connection again</button>' : ''}
      <form id="setup" class="stack" style="--gap:22px" ${running ? 'inert' : ''}>
        <fieldset class="pick"><legend><h2>Where should it live?</h2></legend>${PLACES.map((p) => `<label><input type="radio" name="place" value="${p.id}" ${place === p.id ? 'checked' : ''}><b>${p.name}</b><span class="r">${p.right}</span><span class="d">${p.text}</span></label>`).join('')}</fieldset>
        ${place === 'local' ? '' : `<div class="stack">${GUIDE[place]}
          <label class="f">Connection string<input id="connection" autocomplete="off" spellcheck="false" placeholder="postgresql://…" value="${esc(form.connection)}"></label>
          <label class="f">Database password, if the line says [YOUR-PASSWORD]<input id="password" type="password" autocomplete="off" value="${esc(form.password)}"></label>
          <p class="small soft">Both stay on this computer, in this folder. Do not share the folder’s <code>data</code> files.</p></div>`}
        <fieldset class="pick sizes"><legend><h2>How big?</h2></legend>${state.sizes.map((s) => { const off = s.id === 'massive' && place !== 'local'; return `<label><input type="radio" name="size" value="${s.id}" ${form.size === s.id ? 'checked' : ''} ${off ? 'disabled' : ''}><b>${s.name}</b><span class="r">${s.rows}</span><span class="d">${s.blurb}</span><span class="spec">${place === 'local' ? `${s.disk} <i>·</i> ` : ''}${esc(s.time)}</span></label>`; }).join('')}<p class="small soft">The first build is slower, while the database starts for the first time.</p></fieldset>
        <div class="row go"><button class="btn main big">${running ? 'Building…' : 'Build my database'}</button>${again ? '<a class="btn big" href="#/">Cancel</a>' : ''}</div>
      </form>
    </main>
    <aside class="pitch" aria-label="Progress">${pitch(job)}</aside></div>`;
}
const EXPLAIN = {
  connect: 'A database is a program that stores information and finds it again quickly.',
  tables: 'Each block is a table. A table is like a sheet in a spreadsheet, with named columns.',
  rows: 'Each row is one thing: one customer, one order, one scan of a parcel.',
  links: 'Tables point at each other by ID. An order holds a customer’s ID, not a copy of their name.',
  finish: 'Almost there. Counting everything once more.',
};
function pitch(job) {
  const live = job && job.state === 'running';
  const fill = {};
  if (live) for (const t of schema.tables) fill[t.name] = ['links', 'finish'].includes(job.step) ? 1 : Math.min(1, (job.tables?.[t.name] || 0) / (job.expected?.[t.name] || 1));
  const size = state.sizes.find((s) => s.id === form.size);
  const counts = job?.expected || Object.fromEntries(schema.tables.map((t) => [t.name, schema.shape[t.name] || 1000]));
  return `${live
    ? `<div><div class="count" id="rows">${num(job.rows)}</div><p id="step" style="font-size:18px;font-weight:650;margin-top:6px">${stepText(job)}</p></div><div class="bar" role="progressbar" aria-label="Building" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(job.fraction * 100)}"><i style="width:${job.fraction * 100}%"></i></div>`
    : `<div><div class="count">${schema.tables.length} tables</div><p style="font-size:18px;font-weight:650;margin-top:6px">in ${schema.sections.length} sections, all connected. ${esc(size.rows)}.</p></div>`}
    ${tableMap({ counts, fill, now: live && job.step === 'rows' ? job.detail : null })}
    <p id="explain" style="min-height:3em">${live ? EXPLAIN[job.step] || '' : 'Wider blocks hold more rows. They fill in as your database is built.'}</p>`;
}
const stepText = (j) => (j.step === 'rows' ? `rows so far. Now adding ${esc(words(j.detail))}` : esc(j.detail));

let watching = false;
async function follow() {
  if (watching) return; watching = true;
  try {
    while (true) {
      await loadState();
      const j = state.job;
      if (j?.state !== 'running') break;
      const side = $('.pitch');
      if (side) {
        if (!$('#rows')) side.innerHTML = pitch(j);
        $('#rows').textContent = num(j.rows); $('#step').innerHTML = stepText(j); $('#explain').textContent = EXPLAIN[j.step] || '';
        $('.bar i').style.width = j.fraction * 100 + '%'; $('.bar').setAttribute('aria-valuenow', Math.round(j.fraction * 100));
        for (const el of side.querySelectorAll('[data-tile]')) {
          const n = el.dataset.tile; const f = ['links', 'finish'].includes(j.step) ? 1 : Math.min(1, (j.tables?.[n] || 0) / (j.expected?.[n] || 1));
          el.style.setProperty('--fill', f); el.classList.toggle('full', f >= 1); el.classList.toggle('half', f > 0.55); el.classList.toggle('now', j.step === 'rows' && j.detail === n);
        }
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  } catch { toast('Sandlot stopped. Start it again.'); } finally { watching = false; }
  if (state.job?.state === 'done') { form.password = ''; form.connection = ''; location.hash = '#/'; toast(`Built in ${plural(state.job.seconds, 'second')}`); }
  route();
}

// -------------------------------------------------------------------- shell
const NAV = [['', 'Home'], ['data', 'Explore the data'], ['learn', 'Lessons'], ['try', 'Try the API'], ['briefs', 'Design briefs'], ['app', 'My app'], ['database', 'Database']];
function page(section, title, html) {
  document.title = title + ' – Sandlot';
  $('#app').innerHTML = `<div class="shell"><header class="side"><a class="brand" href="#/"><img src="icon.svg" alt="">Sandlot</a><nav aria-label="Main">${NAV.map(([id, n]) => `<a href="#/${id}" ${id === section ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div class="foot"><b>${num(state.rows)}</b>rows ${placeName()}</div></header><main id="main" tabindex="-1">${html}</main></div>`;
}
const wire = (path, note = '') => `<div class="wire"><span class="verb">GET</span><code>${esc(path)}</code>${note}<button class="btn slim" data-copy="${esc(origin + path)}">Copy</button><a class="btn slim" href="${esc(path)}" target="_blank" rel="noopener">Open</a></div>`;
const failBox = (e) => `<div class="note bad" role="alert"><b>${esc(e.message)}</b><br>${esc(e.hint || '')}</div>`;

function homePage() {
  const done = store.get('done', []);
  const nextLesson = LESSONS.find((l) => !done.includes(l.id));
  page('', 'Home', `<section class="hero"><div class="stack"><h1>${esc(schema.company.name)} is ready</h1><p style="font-size:18px">${num(state.rows)} rows about a made-up wholesale distributor, ${placeName()}. Pick a block to look inside.</p><a class="btn" href="#/data/orders">Look at the orders</a></div>${tableMap({ link: true, counts: state.counts, fill: Object.fromEntries(schema.tables.map((t) => [t.name, 1])) })}</section>
  <section class="next">
    <div><h2>Design with data and AI</h2><p class="soft">Seven short lessons with live data. ${done.length ? `You have finished ${done.length}.` : 'About 28 minutes in all.'}</p><a class="btn main" href="#/learn/${(nextLesson || LESSONS[0]).id}">${done.length && nextLesson ? 'Next lesson' : done.length ? 'Go over it again' : 'Start the first lesson'}</a></div>
    <div><h2>See a finished page</h2><p class="soft">A small customer list made with one HTML file. Read the notes in its code, then change it.</p><a class="btn" href="/starter/" target="_blank" rel="noopener">Open the example</a></div>
    <div><h2>Take on a brief</h2><p class="soft">Eleven briefs with real problems. Each gives you a prompt that tells an AI everything about the data.</p><a class="btn" href="#/briefs">Pick a brief</a></div>
  </section>`);
}

// ------------------------------------------------------------ explore the data
let view = { table: null };
const freshView = (table) => ({ table, page: 1, sort: '', q: '', filter: {} });
function viewPath() {
  const p = new URLSearchParams();
  if (view.q) p.set('q', view.q);
  for (const [k, v] of Object.entries(view.filter)) if (v) p.set(k, v);
  if (view.sort) p.set('sort', view.sort);
  if (view.page > 1) p.set('page', view.page);
  const s = p.toString();
  return `/api/${view.table}${s ? '?' + s : ''}`;
}
function dataPage(name) {
  const t = tables[name] || tables.orders;
  if (view.table !== t.name) view = freshView(t.name);
  const choices = t.columns.filter((c) => c.values || c.type === 'bool');
  page('data', words(t.name), `<h1>${esc(words(t.name).replace(/^./, (c) => c.toUpperCase()))}</h1><p class="lead" style="margin-top:8px">${esc(t.desc)}</p>
  <div class="browse"><nav class="tables" aria-label="Tables">${schema.sections.map((s) => `<h3>${esc(s.name)}</h3>${schema.tables.filter((x) => x.section === s.id).map((x) => `<a href="#/data/${x.name}" ${x === t ? 'aria-current="page"' : ''}>${esc(words(x.name))}</a>`).join('')}`).join('')}</nav>
  <div class="stack"><label class="f tables-pick">Table<select id="table-pick">${schema.sections.map((s) => `<optgroup label="${esc(s.name)}">${schema.tables.filter((x) => x.section === s.id).map((x) => `<option value="${x.name}" ${x === t ? 'selected' : ''}>${esc(words(x.name))}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="row" style="align-items:flex-end">${t.columns.some((c) => c.search) ? `<label class="f grow" style="flex-basis:200px">Search<input id="q" type="search" value="${esc(view.q)}" placeholder="${esc(t.columns.filter((c) => c.search).slice(0, 3).map((c) => words(c.name)).join(', '))}"></label>` : ''}
    ${choices.slice(0, 3).map((c) => `<label class="f">${esc(words(c.name))}<select data-filter="${c.name}"><option value="">any</option>${(c.values || ['true', 'false']).map((v) => `<option ${view.filter[c.name] === v ? 'selected' : ''} value="${v}">${c.values ? esc(words(v)) : v === 'true' ? 'yes' : 'no'}</option>`).join('')}</select></label>`).join('')}</div>
    <div id="wire"></div><div id="rows-here"></div></div></div>`);
  $('.tables [aria-current]')?.scrollIntoView({ block: 'nearest' });
  fillRows();
}
let ticket = 0;
async function fillRows() {
  const mine = ++ticket; const t = tables[view.table]; const path = viewPath();
  $('#wire').innerHTML = `<p class="small soft" style="margin-bottom:6px">This is the question the page is asking the API:</p>${wire(path)}`;
  let r;
  try { r = await call(path); } catch (e) { if (mine === ticket && $('#rows-here')) $('#rows-here').innerHTML = failBox(e); return; }
  if (mine !== ticket || !$('#rows-here')) return;
  const [by, down] = [view.sort.replace('-', ''), view.sort.startsWith('-')];
  const number = (c) => ['int', 'money', 'number'].includes(c.type) && !c.ref && c.name !== 'id';
  $('#rows-here').innerHTML = `<div class="row" style="margin-bottom:10px;justify-content:space-between"><b>${plural(r.total, 'row')}</b><div class="row"><span class="small soft">Page ${num(r.page)} of ${num(r.total_pages)}</span><button class="btn slim" data-page="${r.page - 1}" ${r.previous ? '' : 'disabled'}>Previous</button><button class="btn slim" data-page="${r.page + 1}" ${r.next ? '' : 'disabled'}>Next</button></div></div>
  ${r.data.length ? `<div class="scroll"><table class="grid"><thead><tr>${t.columns.map((c) => `<th class="${number(c) ? 'num' : ''}" ${by === c.name ? `aria-sort="${down ? 'descending' : 'ascending'}"` : ''}><button data-sort="${c.name}" title="${esc(c.desc)}">${esc(words(c.name))}${by === c.name ? (down ? ' ↓' : ' ↑') : ''}</button></th>`).join('')}</tr></thead><tbody>${r.data.map((row) => `<tr tabindex="0" data-row="${row.id}">${t.columns.map((c) => `<td class="${number(c) ? 'num' : ''}">${show(c, row[c.name])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="note"><b>Nothing matches.</b> Try a shorter search or fewer filters. <button class="btn slim" data-do="clear">Clear them all</button></div>`}`;
}
async function openRow(name, id) {
  const t = tables[name];
  let d = $('dialog'); if (!d) { d = document.createElement('dialog'); document.body.append(d); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); }
  const rel = t.relations;
  const path = `/api/${name}/${id}${rel.length ? '?expand=' + [...new Set(rel.map((r) => r.name))].join(',') : ''}`;
  let row; try { row = await call(path); } catch (e) { toast(e.message); return; }
  const link = (r, x) => `<a href="#/data/${r.table}" data-open="${r.table}/${x.id}">${esc(tables[r.table].label === 'id' ? `${words(r.table)} ${x.id}` : String(x[tables[r.table].label] ?? `row ${x.id}`).slice(0, 80))}</a>`;
  const many = rel.filter((r) => r.many && row[r.name]?.length);
  d.setAttribute('aria-label', `${words(name)} ${id}`);
  d.innerHTML = `<div class="in stack" style="--gap:20px"><div class="row" style="justify-content:space-between"><h2 class="grow">${esc(t.label === 'id' ? `${words(name)} ${id}` : row[t.label] ?? `Row ${id}`)}</h2><button class="btn slim" data-do="close">Close</button></div>
  ${wire(path)}<dl class="facts">${t.columns.map((c) => { const r = rel.find((x) => x.via === c.name && !x.many); return `<dt title="${esc(c.desc)}">${esc(words(c.name))}</dt><dd>${r && row[r.name] ? link(r, row[r.name]) : show(c, row[c.name], true)}</dd>`; }).join('')}</dl>
  ${many.map((r) => `<div><h3>${esc(words(r.name))} <span class="soft">${row[r.name].length === 50 ? 'first 50' : row[r.name].length}</span></h3><ul style="padding-left:20px;margin-top:6px">${row[r.name].slice(0, 8).map((x) => `<li>${link(r, x)}</li>`).join('')}</ul>${row[r.name].length > 8 ? `<p class="small soft">and ${row[r.name].length - 8} more in the JSON</p>` : ''}</div>`).join('')}
  <details><summary>See the JSON</summary><pre style="margin-top:10px;max-height:420px">${json(row)}</pre></details></div>`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
}

// ------------------------------------------------------------------- lessons
const fillIn = (text) => text.replaceAll('{origin}', origin).replaceAll('{orders}', num(state.counts.orders));
function learnPage(id) {
  const list = LESSONS.map((x) => ({ ...x, title: fillIn(x.title), say: x.say.map(fillIn) })); const at = Math.max(0, list.findIndex((l) => l.id === id)); const l = list[at]; const done = store.get('done', []);
  page('learn', l.title, `<h1>${esc(l.title)}</h1><ol class="lessons">${list.map((x) => `<li><a href="#/learn/${x.id}" class="${done.includes(x.id) ? 'done' : ''}" ${x === l ? 'aria-current="page"' : ''}>${esc(x.title)}</a></li>`).join('')}</ol>
  <div class="lesson"><div class="stack say">${l.say.map((p) => `<p>${p}</p>`).join('')}
    <div class="ask stack" style="--gap:10px;margin-top:26px"><h3>Go further with your AI</h3><p class="small">${esc(fillIn(l.ask))}</p><button class="btn slim" data-copy="${esc(fillIn(l.ask))}">Copy this question</button></div>
    <button class="btn main" data-finish="${l.id}" style="margin-top:24px">${list[at + 1] ? `Done. Next: ${esc(list[at + 1].title)}` : 'Done. Pick a design brief'}</button></div>
  <div class="play" id="play"></div></div>`);
  PLAY[l.id]($('#play'));
}
const seg = (name, options, value) => `<div class="seg" role="group">${options.map(([v, t]) => `<button type="button" data-seg="${name}" data-v="${v}" aria-pressed="${v === value}">${t}</button>`).join('')}</div>`;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const productCard = (p) => `<div class="pcard"><img src="/images/products/${+p.id}.svg" alt="" width="400" height="400"><h4>${esc(p.name)}</h4><div>${usd(p.price)}${p.compare_at_price ? ` <s class="soft small">${usd(p.compare_at_price)}</s>` : ''}</div><div class="small soft">${p.reviews_count ? `${p.rating_avg.toFixed(1)} of 5, ${plural(p.reviews_count, 'review')}` : 'No reviews yet'}</div></div>`;
const personCard = (c) => `<div class="person"><img src="/images/customers/${+c.id}.svg" alt=""><div class="grow"><h4>${esc(c.company)}</h4><div class="small" dir="auto">${esc(c.full_name)}</div><div class="small soft">${esc(c.city)}, ${esc(c.country)}</div><div class="small">${c.phone ? esc(c.phone) : '<span class="soft">No phone number</span>'}</div>${c.notes ? `<p class="small" style="margin-top:6px">${esc(c.notes.length > 120 ? c.notes.slice(0, 118) + '…' : c.notes)}</p>` : ''}</div><b>${usd(c.lifetime_value)}</b></div>`;

const PLAY = {
  api(el) {
    const path = '/api/customers?per_page=3&fields=company,full_name,city';
    el.innerHTML = `<div class="top row"><button class="btn main" id="go">Ask for three customers</button><span class="small soft" id="says">Nothing asked yet</span></div><div class="body stack"><div class="trip"><div id="t1">Page<small>needs data to show</small></div><div id="t2">API<small>takes the question</small></div><div id="t3">Database<small>${num(state.rows)} rows</small></div></div><div id="out"></div></div>`;
    $('#go').onclick = async () => {
      const on = (n, text) => { for (const i of [1, 2, 3]) $('#t' + i)?.classList.toggle('on', i === n); if ($('#says')) $('#says').textContent = text; };
      $('#go').disabled = true; $('#out').innerHTML = `<p class="small soft">The question</p>${wire(path)}`;
      on(1, 'The page sends a question'); await pause(900); on(2, 'The API reads it and checks it makes sense'); await pause(900); on(3, 'The database finds three rows'); await pause(900); on(2, 'The API packs them up as JSON'); await pause(900);
      const r = await call(path); if (!$('#out')) return;
      on(1, 'The page gets the answer and can draw it');
      $('#out').innerHTML += `<p class="small soft" style="margin-top:14px">The answer, exactly as it arrives</p><pre style="max-height:300px">${json(r)}</pre><p class="small soft" style="margin-top:14px">What the page does with it</p><div class="row">${r.data.map((c) => `<span class="tag" style="font-size:15px;padding:6px 14px">${esc(c.company)}, ${esc(c.city)}</span>`).join('')}</div>`;
      $('#go').disabled = false; $('#go').textContent = 'Ask again';
    };
  },
  questions(el) {
    const s = { status: '', min: '', sort: '-created_at', channel: '' };
    const draw = async () => {
      const p = new URLSearchParams(); if (s.status) p.set('status', s.status); if (s.channel) p.set('channel', s.channel); if (s.min) p.set('total_min', s.min); p.set('sort', s.sort); p.set('per_page', 5);
      const path = '/api/orders?' + p; $('#q-wire').innerHTML = wire(path);
      const r = await call(path); if (!$('#q-out') || path !== '/api/orders?' + new URLSearchParams([...p])) return;
      $('#q-out').innerHTML = `<div style="font-size:40px;font-weight:800;letter-spacing:-.02em;line-height:1.1">${num(r.total)}</div><p class="soft">of ${num(state.counts.orders)} orders match. The first five:</p><table style="margin-top:8px">${r.data.map((o) => `<tr><td>${esc(o.order_number)}</td><td><span class="tag">${esc(o.status)}</span></td><td>${esc(new Date(o.created_at).toLocaleDateString('en-US', { dateStyle: 'medium' }))}</td><td style="text-align:right">${usd(o.total)}</td></tr>`).join('')}</table>`;
    };
    const ui = () => { $('#q-ui').innerHTML = [['Status', 'status', [['', 'Any'], ['pending', 'Pending'], ['hold', 'On hold'], ['shipped', 'Shipped']]], ['Placed', 'channel', [['', 'Anywhere'], ['app', 'In the app'], ['branch', 'At a branch']]], ['Total', 'min', [['', 'Any'], ['5000', 'Over $5,000'], ['50000', 'Over $50,000']]], ['Order', 'sort', [['-created_at', 'Newest'], ['created_at', 'Oldest'], ['due_on', 'Due first'], ['-total', 'Largest']]]].map(([n, k, o]) => `<div class="row"><b style="width:64px">${n}</b>${seg(k, o, s[k])}</div>`).join(''); };
    el.innerHTML = '<div class="top stack" id="q-ui" style="--gap:10px"></div><div class="body stack"><div id="q-wire"></div><div id="q-out" aria-live="polite" style="min-height:280px"></div></div>';
    el.onclick = (e) => { const b = e.target.closest('[data-seg]'); if (!b) return; s[b.dataset.seg] = b.dataset.v; ui(); el.querySelector(`[data-seg="${b.dataset.seg}"][data-v="${b.dataset.v}"]`).focus(); draw(); };
    ui(); draw();
  },
  async shape(el) {
    const path = '/api/products?status=active&reviews_count_min=1&per_page=6&sort=-units_sold';
    const { data } = await call(path); let mode = 'json';
    const cols = ['name', 'price', 'color_hex', 'rating_avg', 'reviews_count'].map((n) => tables.products.columns.find((c) => c.name === n));
    const draw = () => { el.innerHTML = `<div class="top">${seg('shape', [['json', 'JSON'], ['table', 'Table'], ['cards', 'Cards']], mode)}</div><div class="body stack">${wire(path)}${mode === 'json' ? `<pre style="max-height:520px">${json(data)}</pre>` : mode === 'table' ? `<div class="scroll"><table><thead><tr>${cols.map((c) => `<th>${words(c.name)}</th>`).join('')}</tr></thead>${data.map((p) => `<tr>${cols.map((c) => `<td>${show(c, p[c.name])}</td>`).join('')}</tr>`).join('')}</table></div>` : `<div class="cards">${data.map(productCard).join('')}</div>`}</div>`; };
    el.onclick = (e) => { const b = e.target.closest('[data-seg]'); if (b) { mode = b.dataset.v; draw(); el.querySelector(`[data-v="${mode}"]`).focus(); } };
    draw();
  },
  scale(el) {
    const total = state.counts.orders; const rowPx = 48;
    el.innerHTML = `<div class="top"><label class="f">Rows on each page: <output id="per" style="display:inline;font-size:18px;font-weight:800"></output><input type="range" id="per-in" min="5" max="200" step="5" value="25"></label></div><div class="body stack"><div class="two"><div><div style="font-size:38px;font-weight:800;letter-spacing:-.02em" id="pages"></div><p class="soft">pages to see every order</p></div><div><div style="font-size:38px;font-weight:800;letter-spacing:-.02em" id="screens"></div><p class="soft">screens to scroll on each page</p></div></div><p>If all ${num(total)} orders were on one page, with rows ${rowPx} pixels tall, you would scroll through <b>${num(Math.round((total * rowPx) / 900))} laptop screens</b>.</p><p>Here is a smaller answer to the same data. One question to <code>/api/stats</code> turns every order into six numbers:</p><div id="sum"></div></div>`;
    const draw = () => { const n = +$('#per-in').value; $('#per').textContent = n; $('#pages').textContent = num(Math.ceil(total / n)); $('#screens').textContent = ((n * rowPx) / 900).toFixed(1); };
    $('#per-in').oninput = draw; draw();
    const path = '/api/stats/orders?group_by=status';
    call(path).then((r) => { const max = Math.max(...r.data.map((d) => d.value)); if ($('#sum')) $('#sum').innerHTML = `${wire(path)}<table style="margin-top:12px">${r.data.map((d) => `<tr><td style="width:110px">${esc(d.group)}</td><td><div style="height:16px;border-radius:3px;background:var(--field);width:${Math.max(0.5, (d.value / max) * 100)}%"></div></td><td style="text-align:right;width:90px">${num(d.value)}</td></tr>`).join('')}</table>`; });
  },
  states(el) {
    let mode = 'slow'; let run = 0;
    const draw = async () => {
      const me = ++run;
      const path = { slow: '/api/customers?per_page=3&_wait=3000', empty: '/api/customers?per_page=3&_empty=true', broken: '/api/customers?per_page=3&_fail=500', fine: '/api/customers?per_page=3' }[mode];
      el.innerHTML = `<div class="top">${seg('mode', [['slow', 'Slow'], ['empty', 'Empty'], ['broken', 'Broken'], ['fine', 'All good']], mode)}</div><div class="body stack">${wire(path)}<div class="two"><div><h3 style="margin-bottom:8px">If you don’t ask</h3><div class="box" id="a"></div></div><div><h3 style="margin-bottom:8px">If you do</h3><div class="box" id="b" aria-live="polite"><div class="stack"><div class="sk" style="width:70%"></div><div class="sk"></div><div class="sk" style="width:85%"></div><p class="small soft">Loading customers…</p></div></div></div></div><p class="small soft">${{ slow: 'The answer takes three seconds. Press Slow again to replay it.', empty: 'The question worked, but there is nothing to show.', broken: 'The API answered with error 500, which means something went wrong on its side.', fine: 'The day AI designs for by default.' }[mode]}</p></div>`;
      let r; let err; try { r = await call(path); } catch (e) { err = e; }
      if (me !== run || !$('#a')) return;
      const list = r?.data.length ? `<ul style="padding-left:18px">${r.data.map((c) => `<li>${esc(c.company)}</li>`).join('')}</ul>` : '';
      $('#a').innerHTML = err ? 'undefined' : list;
      $('#b').innerHTML = err ? '<b>We could not load your customers</b><p class="soft" style="margin:6px 0 12px">The problem is on our side. Your data is safe.</p><button class="btn slim" data-again>Try again</button>' : list || '<b>No customers yet</b><p class="soft" style="margin:6px 0 12px">They will show up here after the first order.</p><button class="btn slim" type="button">Add one yourself</button>';
    };
    el.onclick = (e) => { const b = e.target.closest('[data-seg]'); if (b) { mode = b.dataset.v; draw(); el.querySelector(`[data-v="${mode}"]`).focus(); } else if (e.target.closest('[data-again]')) draw(); };
    draw();
  },
  async messy(el) {
    let mode = 'long'; let run = 0;
    const kinds = { long: ['Long names', '/api/customers?q=Puget+Sound&per_page=3'], scripts: ['Other alphabets', null], empty: ['Empty fields', '/api/customers?phone=null&orders_count=0&per_page=3'], notes: ['Long notes', '/api/customers?q=first+impressions&per_page=3'], money: ['Huge numbers', '/api/customers?sort=-lifetime_value&per_page=3'] };
    const draw = async () => {
      const me = ++run; const path = kinds[mode][1];
      const data = path ? (await call(path)).data : (await Promise.all(['山田', 'محمد', 'Þórdís', 'Αλέξανδρος'].map((q) => call('/api/customers?per_page=1&q=' + encodeURIComponent(q))))).flatMap((r) => r.data);
      if (me !== run || !el.isConnected) return;
      el.innerHTML = `<div class="top">${seg('mode', Object.entries(kinds).map(([k, v]) => [k, v[0]]), mode)}</div><div class="body stack">${path ? wire(path) : ''}<div class="two"><div class="stack" style="--gap:10px"><h3>One line, cut off</h3>${data.map((c) => `<div class="person" style="align-items:center"><div class="grow" style="white-space:nowrap;overflow:hidden">${esc(c.company)}, ${esc(c.full_name)}<div class="small" style="white-space:nowrap;overflow:hidden">${esc(c.phone === null ? 'null' : c.phone)} ${esc(c.notes || '')}</div></div><div style="width:60px;overflow:hidden">${esc(c.lifetime_value)}</div></div>`).join('')}</div><div class="stack" style="--gap:10px"><h3>Room to grow</h3>${data.map(personCard).join('')}</div></div>${data.length ? '' : '<p>None in this size of database. Try another one.</p>'}</div>`;
    };
    el.onclick = async (e) => { const b = e.target.closest('[data-seg]'); if (b) { mode = b.dataset.v; await draw(); el.querySelector(`[data-v="${mode}"]`)?.focus(); } };
    draw();
  },
  ai(el) {
    const parts = [['Who it is for', 'An operations coordinator, interrupted constantly.'], ['What they need to do', 'Find the orders in trouble before the 3 p.m. truck, and act on them.'], ['Where the data is', `${origin}/api . Late orders are /api/orders?status=pending,processing,hold&sort=due_on . One page at a time.`], ['Your point of view', 'A dispatcher’s desk, not a report. Healthy orders almost disappear. Blunt, not friendly.'], ['How to work with me', 'Describe two directions that disagree before you write code. Then build one in my-app, with loading, empty and error states.']];
    const off = new Set();
    const guess = ['It will design for everyone, which means no one.', 'It will build whatever is easiest to build.', 'It will invent fake data.', 'It will give you the average of every website.', 'It will build the first idea it has.'];
    const draw = () => { el.innerHTML = `<div class="top small soft">Turn a part off to see what the AI has to guess.</div><div class="body stack">${parts.map(([n, t], i) => `<label class="row" style="flex-wrap:nowrap;align-items:flex-start;gap:14px;cursor:pointer"><input type="checkbox" data-part="${i}" ${off.has(i) ? '' : 'checked'} style="width:20px;height:20px;min-height:0;margin-top:3px;flex:none;accent-color:#0c6b46"><span><b>${n}</b><br>${off.has(i) ? `<span style="color:var(--bad)">${guess[i]}</span>` : esc(t)}</span></label>`).join('')}<div class="row"><button class="btn main" data-copy="${esc(parts.filter((_, i) => !off.has(i)).map(([n, t]) => `${n}: ${t}`).join('\n'))}">Copy this prompt</button></div></div>`; };
    el.onchange = (e) => { const i = +e.target.dataset.part; if (off.has(i)) off.delete(i); else off.add(i); draw(); el.querySelector(`[data-part="${i}"]`).focus(); };
    draw();
  },
};

// --------------------------------------------------------------- try the API
const ask = { table: 'orders', filters: [{ field: 'status', op: '', value: 'shipped' }], sort: '-created_at', q: '', expand: '', per: 5 };
const OPS = { '': 'is', _not: 'is not', _min: 'is at least', _max: 'is at most' };
function askPath() {
  const p = new URLSearchParams();
  if (ask.q) p.set('q', ask.q);
  for (const f of ask.filters) if (f.field && f.value !== '') p.set(f.field + f.op, f.value);
  if (ask.sort) p.set('sort', ask.sort); if (ask.expand) p.set('expand', ask.expand); p.set('per_page', ask.per);
  return `/api/${ask.table}?${p}`;
}
function askSentence() {
  const bits = ask.filters.filter((f) => f.field && f.value !== '').map((f) => `${words(f.field)} ${OPS[f.op]} ${words(f.value)}`);
  const s = ask.sort.replace('-', '');
  const isDate = ['time', 'date'].includes(tables[ask.table].columns.find((c) => c.name === s)?.type);
  const [high, low] = isDate ? ['newest', 'oldest'] : ['highest', 'lowest'];
  return `Give me ${ask.per} ${words(ask.table)}${bits.length ? ' where ' + bits.join(' and ') : ''}${ask.q ? ` that mention “${ask.q}”` : ''}${s ? `, sorted by ${words(s)}, ${ask.sort.startsWith('-') ? high + ' first' : low + ' first'}` : ''}${ask.expand ? `, and include the ${words(ask.expand)}` : ''}.`;
}
function tryPage() {
  const t = tables[ask.table];
  const opt = (list, v) => list.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const fields = t.columns.map((c) => [c.name, words(c.name)]);
  page('try', 'Try the API', `<h1>Try the API</h1><p class="lead" style="margin-top:8px">Build a question from parts, send it, and see what a frontend would get back.</p>
  <div class="split"><form id="ask" class="stack"><label class="f">What do you want?<select name="table">${opt(schema.tables.map((x) => [x.name, words(x.name)]), ask.table)}</select></label>
  <fieldset style="border:0;padding:0;margin:20px 0 0" class="stack"><legend style="font-weight:650;font-size:14px">Only the ones where</legend>${ask.filters.map((f, i) => { const c = t.columns.find((x) => x.name === f.field); return `<div class="cond" style="margin-top:6px"><select aria-label="Field" name="field" data-i="${i}">${opt([['', 'choose a field'], ...fields], f.field)}</select><select aria-label="Test" name="op" data-i="${i}">${opt(Object.entries(OPS).filter(([k]) => ['', '_not'].includes(k) || !c || !['text', 'bool'].includes(c.type)), f.op)}</select>${c?.values || c?.type === 'bool' ? `<select aria-label="Value" name="value" data-i="${i}">${opt([['', 'choose'], ...(c.values || ['true', 'false']).map((v) => [v, words(v)])], f.value)}</select>` : `<input aria-label="Value" name="value" data-i="${i}" value="${esc(f.value)}" placeholder="${c && ['time', 'date'].includes(c.type) ? '2026-01-31' : 'value'}">`}<button type="button" class="btn" style="padding:0" data-do="drop" data-i="${i}" aria-label="Remove this filter">×</button></div>`; }).join('')}<button type="button" class="btn slim" data-do="more">Add a filter</button></fieldset>
  <div class="two"><label class="f">Sort by<select name="sort">${opt([['', 'nothing'], ...t.columns.flatMap((c) => [['-' + c.name, words(c.name) + ', high to low'], [c.name, words(c.name) + ', low to high']])], ask.sort)}</select></label><label class="f">How many<select name="per">${opt([['1', '1'], ['5', '5'], ['25', '25'], ['100', '100']], String(ask.per))}</select></label></div>
  ${t.relations.length ? `<label class="f">Also include<select name="expand">${opt([['', 'nothing else'], ...[...new Set(t.relations.map((r) => r.name))].map((n) => [n, words(n)])], ask.expand)}</select></label>` : ''}
  ${t.columns.some((c) => c.search) ? `<label class="f">Search for<input name="q" value="${esc(ask.q)}" placeholder="any word"></label>` : ''}
  <button class="btn main">Send the question</button></form>
  <div class="stack"><p id="sentence" style="font-size:20px;font-weight:650;line-height:1.35"></p><div id="ask-wire"></div><div id="answer"></div></div></div>`);
  drawAsk(); sendAsk();
}
function drawAsk() { $('#sentence').textContent = askSentence(); $('#ask-wire').innerHTML = wire(askPath()); }
let askTab = 'json'; let lastAnswer;
async function sendAsk() {
  const path = askPath(); const start = performance.now();
  try { const body = await call(path); lastAnswer = { ok: true, body, ms: performance.now() - start, path }; } catch (e) { lastAnswer = { ok: false, body: { error: e.message, hint: e.hint, status: e.status }, ms: performance.now() - start, path }; }
  if ($('#answer')) drawAnswer();
}
function drawAnswer() {
  const a = lastAnswer;
  const code = `// Ask the API a question\nconst response = await fetch("${origin}${a.path}");\n\n// If something went wrong, stop and tell the person\nif (!response.ok) throw new Error("Could not load ${words(ask.table)}");\n\n// Turn the answer from text into data\nconst result = await response.json();\n\nconsole.log(result.total);   // how many match\nconsole.log(result.data);    // the rows on this page`;
  $('#answer').innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px">${seg('tab', [['json', 'Answer'], ['code', 'Code for this']], askTab)}<span class="small"><span class="${a.ok ? 'ok' : 'err'}">${a.ok ? '200 OK' : `${a.body.status} error`}</span> <span class="soft">in ${Math.round(a.ms)} ms${a.ok ? `, ${num(a.body.total)} match` : ''}</span></span></div><pre style="max-height:560px">${askTab === 'json' ? json(a.body) : esc(code)}</pre>${askTab === 'code' ? `<div style="margin-top:10px"><button class="btn slim" data-copy="${esc(code)}">Copy the code</button></div>` : ''}`;
}

// ------------------------------------------------------------- design briefs
function briefsPage(id) {
  const b = BRIEFS.find((x) => x.id === id);
  if (b) return briefPage(b);
  page('briefs', 'Design briefs', `<h1>Design briefs</h1><p class="lead" style="margin-top:8px">Pick a problem and decide what you believe about it. Then direct AI to build it with the real data.</p><ul class="briefs">${BRIEFS.map((x) => `<li><div><div class="level">${esc(x.level)}</div><h2>${esc(x.title)}</h2></div><div><b>${esc(x.who)}.</b> ${esc(x.why)}</div><a class="btn" href="#/briefs/${x.id}" aria-label="Open the brief: ${esc(x.title)}">Open</a></li>`).join('')}</ul>`);
}
function prompt(b, idea) {
  const col = (c) => `${c.name} (${{ int: c.ref ? `id from ${c.ref}` : 'whole number', money: 'US dollars', number: 'number', bool: 'true or false', time: 'date and time', date: 'date', text: 'text' }[c.type]}${c.req ? '' : ', can be empty'})${c.values ? ': ' + c.values.join(', ') : ''}`;
  return `I am a product designer. I make the design decisions, and you bring range, speed and craft in code. Do not explain design basics to me.

THE BRIEF
${b.title}. For: ${b.who}. ${b.why}
${b.task}

MY POINT OF VIEW
${idea.trim() || '(I have not given one yet. Ask me for it before you write any code. I can also share references.)'}

WHERE TO BUILD IT
Folder: ${state.folder}/my-app
Start with one file, index.html, using plain HTML, CSS and JavaScript. No build tools.
I look at it at ${origin}/my-app/ and refresh after each change.
If you cannot edit files on my computer, give me the whole file to paste.

THE DATA
A practice API is running at ${origin}/api . All of the data is made up.
${b.tables.map((n) => `- /api/${n}: ${num(state.counts[n])} rows. ${tables[n].desc}\n    ${tables[n].columns.map(col).join('\n    ')}`).join('\n')}

HOW THE API WORKS
- A list answers with { data, page, per_page, total, total_pages, next }. per_page can be up to 200.
- /api/orders/1 gives one row.
- Late orders: ?status=pending,processing,hold&due_on_max= and yesterday's date, as 2026-01-31.
- Filter: ?status=shipped or ?status=shipped,delivered . Also field_min, field_max and field_not. Empty fields: ?phone=null
- Sort: ?sort=name or ?sort=-created_at for newest first.
- Search text: ?q=word looks only in that table's own text. To find orders by customer name, ask /api/customers?q=name first, then /api/orders?customer_id=1,2,3 with the ids you got.
- Include linked rows: ?expand=customer or ?expand=order_items . From these tables you can expand: ${b.tables.map((n) => `${n}: ${[...new Set(tables[n].relations.map((r) => r.name))].join(', ')}`).join('; ')}.
- Add things up: /api/stats/orders?group_by=status or ?group_by=created_at:month&metric=sum:total
- Change data: POST /api/orders, PATCH /api/orders/1 or DELETE /api/orders/1, with JSON.
- Pictures: ${origin}/images/products/1.svg, /images/customers/1.svg, /images/employees/1.svg
- For testing: add _wait=3000, _empty=true or _fail=500 to any address.

HOW TO WORK WITH ME
1. Never load a whole table. Ask for one page at a time and let the API do the filtering, sorting and adding up.
2. Show something sensible while loading, when nothing matches, and when the API fails.
3. Put text from the API on the page as text, never as HTML.
4. Expect long names, empty fields and very large numbers.
5. Make it accessible and work at every screen size without being asked.
6. Before you write code, tell me the predictable version of this screen, then describe two directions that avoid it and disagree with each other. Wait for my choice.
7. When I critique it, fix the cause, and tell me if you disagree.

IT IS DONE WHEN
${b.checks.map((c) => `- ${c}`).join('\n')}`;
}
function briefPage(b) {
  const ideas = store.get('ideas', {}); const ticks = store.get('ticks', {})[b.id] || [];
  page('briefs', b.title, `<p><a href="#/briefs">All briefs</a></p><h1 style="margin-top:8px">${esc(b.title)}</h1><p class="lead" style="margin-top:8px"><b>${esc(b.who)}.</b> ${esc(b.why)}</p>
  <div class="brief"><div class="stack" style="--gap:22px"><p style="font-size:19px;line-height:1.45">${esc(b.task)}</p>
    <div><h2>The data you will need</h2><ul style="padding-left:20px;margin-top:8px">${b.tables.map((n) => `<li><a href="#/data/${n}">${esc(words(n))}</a> <span class="soft">${plural(state.counts[n], 'row')}. ${esc(tables[n].desc)}</span></li>`).join('')}</ul></div>
    <div><h2>Check your own work</h2><ul class="checks" style="margin-top:6px">${b.checks.map((c, i) => `<li><label><input type="checkbox" data-tick="${b.id}/${i}" ${ticks.includes(i) ? 'checked' : ''}><span>${esc(c)}</span></label></li>`).join('')}</ul></div></div>
  <div class="play"><div class="body stack"><h2>Build it with AI</h2><ol class="steps"><li>Look at the data and decide what matters.</li><li>Write your point of view here. If nobody could disagree with it, it’s too safe.</li></ol>
    <label class="f" for="idea">Your point of view<textarea id="idea" data-idea="${b.id}" rows="6" placeholder="This should feel like a dispatcher’s desk, not a report. Healthy orders should almost disappear…">${esc(ideas[b.id] || '')}</textarea></label>
    <ol class="steps" start="3"><li>Copy the prompt and paste it into your AI tool. It works best in one that can edit files, such as Claude Code or Cursor, opened on this folder.</li><li>Watch your page at <a href="/my-app/" target="_blank" rel="noopener">${esc(location.host)}/my-app</a></li></ol>
    <div class="row"><button class="btn main" data-do="prompt" data-id="${b.id}">Copy the prompt</button><a class="btn" href="#/app">Open My app</a></div>
    <details><summary>Read the prompt first</summary><pre id="prompt-text" style="white-space:pre-wrap;margin-top:10px;max-height:420px">${esc(prompt(b, ideas[b.id] || ''))}</pre></details></div></div></div>`);
}

// -------------------------------------------------------------------- my app
const MODES = [['normal', 'Normal'], ['slow', 'Slow'], ['empty', 'Empty'], ['broken', 'Broken']];
const MODE_TEXT = { normal: 'Your app gets normal answers.', slow: 'Every answer takes three extra seconds. What do people see while they wait?', empty: 'Every list comes back with nothing in it. Does your page explain itself?', broken: 'Every question fails with error 500. Can people recover?' };
let logTimer; let seenLog = 0; let entries = [];
function appPage() {
  page('app', 'My app', `<h1>My app</h1><p class="lead" style="margin-top:8px">Your page lives in this folder: <code>${esc(state.folder)}/my-app</code></p>
  <div class="row" style="margin-top:16px"><a class="btn main" href="/my-app/" target="_blank" rel="noopener">Open my app</a><button class="btn" data-copy="${esc(state.folder + '/my-app')}">Copy the folder path</button></div>
  <div class="split"><div class="stack"><h2>Give it a bad day</h2><p>Change how the API behaves and refresh your app. Your code stays the same.</p><div id="modes"></div><p id="mode-text" class="note"></p></div>
  <div class="stack"><h2>What your app is asking for</h2><p>Each line is one question from your app or the example page. Leave this open next to it and click around.</p><div id="log"></div></div></div>`);
  drawModes(); drawLog(); clearInterval(logTimer); pollLog(); logTimer = setInterval(pollLog, 1200);
}
function drawModes() { $('#modes').innerHTML = seg('cond', MODES, state.conditions.mode); $('#mode-text').textContent = MODE_TEXT[state.conditions.mode]; }
async function pollLog() {
  if (!$('#log')) return clearInterval(logTimer);
  try { const r = await call('/_sandlot/log?after=' + seenLog); if (r.entries.length) { seenLog = r.entries.at(-1).id; entries = [...entries, ...r.entries].slice(-60); if ($('#log')) drawLog(); } } catch { /* the server is restarting */ }
}
function drawLog() { $('#log').innerHTML = entries.length ? `<div class="scroll" style="max-height:480px"><table class="log">${[...entries].reverse().map((e) => `<tr><td class="${e.status < 400 ? 'ok' : 'err'}">${e.status}</td><td style="max-width:none">${esc(e.method)} ${esc(e.path)}</td><td class="soft" style="text-align:right;white-space:nowrap">${e.rows === null ? '' : plural(e.rows, 'row')} ${num(e.ms)} ms</td></tr>`).join('')}</table></div>` : '<div class="note">Nothing yet. <a href="/starter/" target="_blank" rel="noopener">Open the example page</a> and come back.</div>'; }

// ------------------------------------------------------------------ database
async function databasePage() {
  const size = state.sizes.find((s) => s.id === state.size);
  const snippet = `import { createClient } from "https://esm.sh/@supabase/supabase-js@2";\n\n// Find both under Settings, API keys in your Supabase project.\n// Use the publishable key. Never put the secret key in a web page.\nconst supabase = createClient("https://YOUR-PROJECT.supabase.co", "YOUR-PUBLISHABLE-KEY");\n\nconst { data, error, count } = await supabase\n  .from("orders")\n  .select("order_number, status, total, customers(company)", { count: "exact" })\n  .eq("status", "shipped")\n  .order("created_at", { ascending: false })\n  .range(0, 24);`;
  page('database', 'Database', `<h1>Your database</h1><p class="lead" style="margin-top:8px">${num(state.rows)} rows in ${schema.tables.length} tables, ${placeName()}.</p>
  <div class="split"><div class="stack"><dl class="facts"><dt>Size</dt><dd>${esc(size.name)}</dd><dt>Space used</dt><dd id="bytes">Checking…</dd><dt>Built</dt><dd>${esc(new Date(state.built_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }))}</dd>${state.where === 'cloud' ? `<dt>Server</dt><dd style="overflow-wrap:anywhere">${esc(state.host)}</dd>` : ''}<dt>API</dt><dd><a href="/api" target="_blank" rel="noopener">${esc(origin)}/api</a></dd><dt>For developer tools</dt><dd><a href="/api/openapi.json" target="_blank" rel="noopener">OpenAPI file</a></dd></dl>
    <h2 style="margin-top:28px">Start fresh or move it</h2><p>Make the data new again, pick another size, or move it to or from an online database.</p><a class="btn" href="#/setup">Build a new database</a></div>
  <div class="stack">${state.provider === 'supabase' ? `<h2>Use Supabase’s own API</h2><p>Your project has an API of its own, so an app you publish can use this data too. Sandlot has set it to read only.</p><pre>${esc(snippet)}</pre><button class="btn" data-copy="${esc(snippet)}">Copy the code</button>` : state.where === 'local' ? '<h2>What is running</h2><p>Sandlot runs a real Postgres database inside the window you started it from. Postgres is what Supabase and many large companies use.</p><p>Only this computer can reach it. Close the window and it stops. Your data is still there next time.</p>' : '<h2>What is running</h2><p>Your data lives online. The API runs on this computer, takes your app’s questions and passes them on to the database.</p>'}</div></div>`);
  try { const { bytes } = await call('/_sandlot/size'); if ($('#bytes')) $('#bytes').textContent = `${num(Math.round(bytes / 1e6))} MB of tables`; } catch { if ($('#bytes')) $('#bytes').textContent = 'Not known'; }
}

// -------------------------------------------------------------------- routes
let lastPath;
function route() {
  const [section = '', id] = location.hash.replace(/^#\/?/, '').split('/');
  $('dialog')?.open && $('dialog').close();
  if (state.job?.state === 'running') { setupPage(); follow(); } else if (!state.ready || section === 'setup') setupPage();
  else ({ '': homePage, data: () => dataPage(id || 'orders'), learn: () => learnPage(id), try: tryPage, briefs: () => briefsPage(id), app: appPage, database: databasePage }[section] || homePage)();
  if (lastPath !== undefined && lastPath !== location.hash) { window.scrollTo(0, 0); $('#main')?.focus({ preventScroll: true }); }
  lastPath = location.hash;
}
addEventListener('hashchange', route);

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-copy],[data-do],[data-page],[data-sort],[data-row],[data-open],[data-finish],[data-seg]');
  if (!el) return;
  const d = el.dataset;
  if (d.copy !== undefined) return copy(d.copy);
  if (d.open) { e.preventDefault(); const [t, id] = d.open.split('/'); return openRow(t, id); }
  if (d.page) { view.page = +d.page; return fillRows(); }
  if (d.sort) { view.sort = view.sort === '-' + d.sort ? d.sort : view.sort === d.sort ? '' : '-' + d.sort; view.page = 1; await fillRows(); return $(`[data-sort="${d.sort}"]`)?.focus(); }
  if (d.row) return openRow(view.table, d.row);
  if (d.finish) { const done = new Set(store.get('done', [])); done.add(d.finish); store.set('done', [...done]); const next = LESSONS[LESSONS.findIndex((l) => l.id === d.finish) + 1]; location.hash = next ? '#/learn/' + next.id : '#/briefs'; return; }
  if (d.seg === 'tab') { askTab = d.v; drawAnswer(); return $(`[data-seg=tab][data-v=${d.v}]`).focus(); }
  if (d.seg === 'cond') { state.conditions = await post('conditions', { mode: d.v }); drawModes(); return $(`[data-seg=cond][data-v=${d.v}]`).focus(); }
  if (d.do === 'close') return $('dialog').close();
  if (d.do === 'clear') { view = freshView(view.table); return dataPage(view.table); }
  if (d.do === 'more') { ask.filters.push({ field: '', op: '', value: '' }); return tryPage(); }
  if (d.do === 'drop') { ask.filters.splice(+d.i, 1); return tryPage(); }
  if (d.do === 'prompt') return copy(prompt(BRIEFS.find((b) => b.id === d.id), $('#idea').value), 'Copied. Paste it into your AI tool');
  if (d.do === 'reconnect') { el.disabled = true; el.textContent = 'Trying…'; await post('reconnect'); await loadState(); if (state.ready) toast('Connected'); route(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('tr[data-row]')) openRow(view.table, e.target.dataset.row); });

let typing;
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') { clearTimeout(typing); typing = setTimeout(() => { view.q = t.value; view.page = 1; if ($('#rows-here')) fillRows(); }, 250); }
  if (t.id === 'connection') form.connection = t.value;
  if (t.id === 'password') form.password = t.value;
  if (t.dataset.idea) { store.set('ideas', { ...store.get('ideas', {}), [t.dataset.idea]: t.value }); $('#prompt-text').textContent = prompt(BRIEFS.find((b) => b.id === t.dataset.idea), t.value); }
  if (t.form?.id === 'ask' && t.tagName === 'INPUT') { if (t.name === 'q') ask.q = t.value; if (t.name === 'value') ask.filters[+t.dataset.i].value = t.value; drawAsk(); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.name === 'place') { form.where = t.value === 'local' ? 'local' : 'cloud'; if (t.value !== 'local') { form.provider = t.value; if (form.size === 'massive') form.size = 'big'; } if (state.job?.state === 'failed') state.job = null; setupPage(); $(`[name=place][value=${t.value}]`).focus(); }
  if (t.name === 'size') { form.size = t.value; $('.pitch').innerHTML = pitch(null); }
  if (t.id === 'table-pick') location.hash = '#/data/' + t.value;
  if (t.dataset.filter) { view.filter[t.dataset.filter] = t.value; view.page = 1; fillRows(); }
  if (t.dataset.tick) { const [b, i] = t.dataset.tick.split('/'); const all = store.get('ticks', {}); const s = new Set(all[b] || []); if (t.checked) s.add(+i); else s.delete(+i); store.set('ticks', { ...all, [b]: [...s] }); }
  if (t.form?.id === 'ask' && t.tagName === 'SELECT') {
    const f = ask.filters[+t.dataset.i];
    if (t.name === 'table') Object.assign(ask, { table: t.value, filters: [], sort: '', expand: '', q: '' });
    if (t.name === 'field') Object.assign(f, { field: t.value, op: '', value: '' });
    if (t.name === 'op') f.op = t.value; if (t.name === 'value') f.value = t.value; if (t.name === 'sort') ask.sort = t.value; if (t.name === 'per') ask.per = +t.value; if (t.name === 'expand') ask.expand = t.value;
    if (['table', 'field'].includes(t.name)) { const again = `[name=${t.name}]${t.dataset.i ? `[data-i="${t.dataset.i}"]` : ''}`; tryPage(); $(again)?.focus(); } else drawAsk();
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id === 'ask') { await sendAsk(); return; }
  if (e.target.id === 'setup') {
    try { await post('build', { where: form.where, size: form.size, connection: form.connection, password: form.password }); await loadState(); route(); } catch (err) { state.job = { state: 'failed', error: { message: err.message, hint: err.hint || '' } }; setupPage(); $('[role=alert]')?.scrollIntoView({ block: 'center' }); }
  }
});

try {
  [state, schema] = await Promise.all([loadState(), call('/_sandlot/schema')]);
  tables = Object.fromEntries(schema.tables.map((t) => [t.name, t]));
  route();
} catch (e) { $('#app').innerHTML = `<main id="main"><h1>Sandlot is not running</h1><p class="lead" style="margin-top:8px">Start it again from the folder, then refresh this page.</p><p class="small soft">${esc(e.message)}</p></main>`; }
