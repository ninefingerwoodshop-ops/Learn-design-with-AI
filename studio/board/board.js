(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const WIDTHS = { Desktop: 1440, Tablet: 834, Phone: 390 };
  const KIND = { keep: 'Keep', change: 'Change', discuss: 'Discuss' };
  let directions = [];
  let board = { round: 1, chosen: null, notes: [] };
  let view = null; // a direction's id, or 'all'
  let width = 1440;
  let annotating = false;
  let draft = null;
  let ready = false;

  const status = (text, bad = false) => { $('#status').textContent = text; $('#status').className = bad ? 'bad' : ''; };
  const nameOf = (id) => directions.find((d) => d.id === id)?.name ?? `Direction ${id}`;

  async function post(path, data) {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data ?? {}) });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }
  async function save() {
    try { await post('/api/notes', board); status('Saved. Tell your AI: “Read my notes.”'); }
    catch { status('Your notes aren’t saved. Check that the review board is still running, then add or edit a note to try again.', true); }
  }

  // ---- Designs ----
  function drawTabs() {
    const tabs = [...directions.map((d) => [d.id, d.name]), ...(directions.length > 1 ? [['all', 'Compare all']] : [])];
    $('#tabs').innerHTML = tabs.map(([id, name]) => `<button type="button" data-view="${esc(id)}" aria-current="${id === view}">${esc(name)}</button>`).join('');
    $('#tools').hidden = !directions.length;
    $('#widths').innerHTML = Object.entries(WIDTHS).map(([name, w]) => `<button type="button" data-width="${w}" aria-pressed="${w === width}">${name}</button>`).join('');
    $('#annotate').setAttribute('aria-pressed', annotating);
    $('#annotate').textContent = annotating ? 'Done adding notes' : 'Add notes';
    $('#frozen').hidden = !annotating;
  }
  function drawCanvas() {
    if (!directions.length) {
      $('#canvas').innerHTML = '<div class="empty"><h2>Your designs will appear here</h2><p>In your AI coding tool, type <code>Start module 1</code>. This page updates by itself when AI finishes a direction.</p></div>';
      return;
    }
    const shown = view === 'all' ? directions : directions.filter((d) => d.id === view);
    $('#canvas').innerHTML = shown.map((d) => `<div class="frame">${view === 'all' ? `<button type="button" data-view="${esc(d.id)}">${esc(d.name)}</button>` : ''}
      <div class="fit"><iframe data-id="${esc(d.id)}" title="${esc(d.name)}" src="/directions/${esc(d.id)}/"></iframe></div></div>`).join('');
    document.querySelectorAll('iframe').forEach((f) => f.addEventListener('load', () => listen(f)));
    fit();
  }
  function fit() {
    document.querySelectorAll('.fit').forEach((box) => {
      const f = box.firstElementChild;
      const scale = Math.min(1, box.clientWidth / width);
      f.style.width = `${width}px`;
      f.style.height = `${box.clientHeight / scale}px`;
      f.style.transform = `scale(${scale})`;
      f.style.left = `${Math.max(0, (box.clientWidth - width * scale) / 2)}px`;
    });
  }

  // ---- Pointing at things ----
  function selectorFor(el) {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n.tagName !== 'BODY' && parts.length < 5; n = n.parentElement) {
      if (n.id) { parts.unshift(`#${n.id}`); break; }
      const cls = [...n.classList].slice(0, 2).map((c) => `.${c}`).join('');
      const same = n.parentElement ? [...n.parentElement.children].filter((c) => c.tagName === n.tagName) : [];
      parts.unshift(n.tagName.toLowerCase() + cls + (same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : ''));
    }
    return parts.join(' > ') || 'body';
  }
  function listen(frame) {
    const doc = frame.contentDocument;
    if (!doc?.head) return;
    const style = doc.createElement('style');
    style.textContent = '.review-hover{outline:3px solid #d3245e!important;outline-offset:-1px!important;cursor:crosshair!important}';
    doc.head.append(style);
    let hovered = null;
    const clear = () => { hovered?.classList.remove('review-hover'); hovered = null; };
    doc.addEventListener('mouseover', (e) => { clear(); if (annotating && e.target.classList) { hovered = e.target; hovered.classList.add('review-hover'); } }, true);
    doc.addEventListener('mouseleave', clear, true);
    for (const type of ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'click']) {
      doc.addEventListener(type, (e) => {
        if (!annotating) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (type !== 'click') return;
        clear();
        openEditor({ direction: frame.dataset.id, selector: selectorFor(e.target), snippet: (e.target.innerText || e.target.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 80), width });
      }, true);
    }
  }

  // ---- Notes ----
  function openEditor(note) {
    draft = { kind: 'change', text: '', ...note };
    $('#target').textContent = draft.snippet ? `On “${draft.snippet}”` : draft.selector ? `On ${draft.selector}` : 'On the whole design';
    $(`[name=kind][value=${draft.kind}]`).checked = true;
    $('#text').value = draft.text;
    $('#editor').returnValue = '';
    $('#editor').showModal();
    $('#text').focus();
  }
  $('#editor').addEventListener('close', () => {
    const text = $('#text').value.trim();
    if ($('#editor').returnValue !== 'save' || !text || !draft) return;
    const note = { ...draft, id: draft.id ?? crypto.randomUUID(), kind: $('[name=kind]:checked').value, text };
    board.notes = board.notes.some((n) => n.id === note.id) ? board.notes.map((n) => (n.id === note.id ? note : n)) : [...board.notes, note];
    drawNotes(); save();
  });
  function drawNotes() {
    const d = directions.find((x) => x.id === view);
    $('#about').innerHTML = d ? `<h2>${esc(d.name)}</h2><p>${esc(d.idea)}</p>${board.chosen === d.id ? '<p class="chosen">This is your chosen direction</p>' : '<button type="button" id="choose">Choose this direction</button>'}`
      : directions.length > 1 ? `<p class="none">Open a direction by its own tab to choose it.${board.chosen ? ` You chose ${esc(nameOf(board.chosen))}.` : ''}</p>` : '';
    $('#choose')?.addEventListener('click', () => { board.chosen = d.id; drawNotes(); save(); });
    $('#round').textContent = `Round ${board.round} notes`;
    $('#next-round').disabled = !board.notes.length;
    const shown = board.notes.filter((n) => view === 'all' || !d || n.direction === view);
    $('#notes').innerHTML = shown.length ? shown.map((n) => `<div class="note" data-kind="${n.kind}"><p><strong>${KIND[n.kind]}</strong> ${esc(n.text)}</p>
      <small>${view === 'all' || !d ? `${esc(nameOf(n.direction))}. ` : ''}${n.snippet ? `On “${esc(n.snippet)}”` : n.selector ? `On ${esc(n.selector)}` : 'On the whole design'}</small>
      <button type="button" data-edit="${esc(n.id)}">Edit</button><button type="button" data-remove="${esc(n.id)}">Remove</button></div>`).join('')
      : `<p class="none">${directions.length ? 'No notes yet. Select “Add notes,” then click anything in the design.' : 'Notes will go here.'}</p>`;
    $('#overall').hidden = !d;
  }

  // ---- Controls ----
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) { view = b.dataset.view; drawTabs(); drawCanvas(); drawNotes(); }
    if (b.dataset.width) { width = Number(b.dataset.width); drawTabs(); fit(); }
    if (b.dataset.edit) openEditor(board.notes.find((n) => n.id === b.dataset.edit));
    if (b.dataset.remove) { board.notes = board.notes.filter((n) => n.id !== b.dataset.remove); drawNotes(); save(); }
  });
  $('#annotate').addEventListener('click', () => { annotating = !annotating; drawTabs(); });
  $('#overall').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('#overall-text').value.trim();
    if (!text) return;
    board.notes.push({ id: crypto.randomUUID(), direction: view, kind: 'change', text, selector: '', snippet: '', width: null });
    $('#overall-text').value = ''; drawNotes(); save();
  });
  $('#next-round').addEventListener('click', async () => {
    try { const old = board.round; board = await post('/api/round'); drawNotes(); status(`Round ${old} is saved in the notes folder.`); }
    catch { status('Couldn’t start a new round. Check that the review board is still running.', true); }
  });
  window.addEventListener('resize', fit);

  // ---- Keep up with what AI is building ----
  async function refresh() {
    try {
      const data = await fetch('/api/board').then((r) => { if (!r.ok) throw new Error(); return r.json(); });
      const before = directions;
      directions = data.directions;
      if (!ready) { board = data.board; view = directions[0]?.id ?? null; }
      if (view !== 'all' && !directions.some((d) => d.id === view)) view = directions[0]?.id ?? null;
      if (view === 'all' && directions.length < 2) view = directions[0]?.id ?? null;
      const list = (ds) => JSON.stringify(ds.map(({ version, ...d }) => d));
      if (!ready || list(before) !== list(directions)) { drawTabs(); drawCanvas(); drawNotes(); }
      else for (const d of directions) if (d.version !== before.find((x) => x.id === d.id).version) document.querySelector(`iframe[data-id="${d.id}"]`)?.contentWindow.location.reload();
      ready = true;
    } catch { if (!ready) status('Can’t reach the review board. Is it still running?', true); }
  }
  refresh();
  setInterval(refresh, 1500);
})();
