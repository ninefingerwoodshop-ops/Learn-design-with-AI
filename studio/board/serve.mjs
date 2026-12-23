// The review board's local server. No dependencies. It only listens on this computer.
import { createServer } from 'node:http';
import { readFile, writeFile, readdir, mkdir, rename, access, stat } from 'node:fs/promises';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.md': 'text/plain' };
const KINDS = { keep: 'Keep', change: 'Change', discuss: 'Discuss' };
const EMPTY = { round: 1, chosen: null, notes: [] };
const oneLine = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function cleanBoard(input) {
  if (!input || !Array.isArray(input.notes)) throw new Error('Expected notes');
  return {
    round: Math.max(1, Math.floor(Number(input.round)) || 1),
    chosen: input.chosen ? oneLine(input.chosen, 60) : null,
    notes: input.notes.slice(0, 500).map((n) => ({
      id: oneLine(n.id, 60), direction: oneLine(n.direction, 60), kind: KINDS[n.kind] ? n.kind : 'change',
      text: oneLine(n.text, 2000), selector: oneLine(n.selector, 400), snippet: oneLine(n.snippet, 120), width: Number(n.width) || null,
    })).filter((n) => n.text),
  };
}

export function toMarkdown(board, names = {}) {
  const title = (id) => (names[id] ? `${names[id]} (directions/${id})` : `directions/${id}`);
  const out = [`# Designer's notes, round ${board.round}`, '', 'Written by the review board. Don’t edit this file.', ''];
  if (board.chosen) out.push(`**Chosen direction:** ${title(board.chosen)}`, '');
  if (!board.notes.length) out.push('No notes yet.', '');
  for (const id of [...new Set(board.notes.map((n) => n.direction))]) {
    out.push(`## ${title(id)}`, '');
    for (const n of board.notes.filter((x) => x.direction === id)) {
      out.push(`- **${KINDS[n.kind]}:** ${n.text}`);
      if (n.selector) out.push(`  - Element: \`${n.selector.replace(/`/g, "'")}\`${n.snippet ? `, showing “${n.snippet}”` : ''}${n.width ? `, seen at ${n.width}px wide` : ''}`);
    }
    out.push('');
  }
  return out.join('\n');
}

const exists = (p) => access(p).then(() => true, () => false);

export function createBoard(rootDir) {
  const root = resolve(rootDir);
  const notesDir = join(root, 'notes');
  const jsonPath = join(notesDir, 'notes.json');
  const mdPath = join(notesDir, 'NOTES.md');

  async function directions() {
    const entries = await readdir(join(root, 'directions'), { withFileTypes: true }).catch(() => []);
    const found = [];
    for (const e of entries.filter((x) => x.isDirectory() && /^[\w-]+$/.test(x.name)).sort((a, b) => a.name.localeCompare(b.name))) {
      const dir = join(root, 'directions', e.name);
      if (!(await exists(join(dir, 'index.html')))) continue;
      let info = {};
      try { info = JSON.parse(await readFile(join(dir, 'direction.json'), 'utf8')) ?? {}; } catch { /* the name is optional */ }
      let version = 0;
      for (const f of await readdir(dir, { recursive: true })) version = Math.max(version, (await stat(join(dir, f)).catch(() => ({ mtimeMs: 0 }))).mtimeMs);
      found.push({ id: e.name, name: oneLine(info.name, 60) || `Direction ${e.name.toUpperCase()}`, idea: oneLine(info.idea, 300), version });
    }
    return found;
  }
  async function load() {
    if (!(await exists(jsonPath))) return EMPTY;
    return cleanBoard(JSON.parse(await readFile(jsonPath, 'utf8')));
  }
  async function store(board) {
    await mkdir(notesDir, { recursive: true });
    const names = Object.fromEntries((await directions()).map((d) => [d.id, d.name]));
    await writeFile(jsonPath, JSON.stringify(board, null, 2) + '\n');
    await writeFile(mdPath, toMarkdown(board, names));
    return board;
  }
  async function nextRound() {
    const board = await load();
    await store(board);
    let name = `round-${board.round}`;
    for (let i = 2; await exists(join(notesDir, `${name}.md`)); i += 1) name = `round-${board.round}-${i}`;
    await rename(mdPath, join(notesDir, `${name}.md`));
    return store({ ...board, round: board.round + 1, notes: [] });
  }
  async function body(req) {
    let text = '';
    for await (const chunk of req) { text += chunk; if (text.length > 1e6) throw new Error('Too large'); }
    return JSON.parse(text);
  }

  let queue = Promise.resolve(); // One write at a time, so quick edits can't overlap.
  const inOrder = (job) => { const run = queue.then(job); queue = run.catch(() => {}); return run; };

  return createServer(async (req, res) => {
    const send = (code, type, data) => { res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(data); };
    const json = (data) => send(200, 'application/json', JSON.stringify(data));
    try {
      // Ignore anything that didn't come from a page on this computer.
      const host = req.headers.host ?? '';
      if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host)) return send(403, 'text/plain', 'Not allowed');
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (req.method === 'POST') {
        if (req.headers.origin !== `http://${host}`) return send(403, 'text/plain', 'Not allowed');
        if (path === '/api/notes') { const board = cleanBoard(await body(req)); return json(await inOrder(() => store(board))); }
        if (path === '/api/round') return json(await inOrder(nextRound));
        return send(404, 'text/plain', 'Not found');
      }
      if (path === '/api/board') return json({ directions: await directions(), board: await inOrder(load) });
      if (path === '/') return send(200, 'text/html', await readFile(join(root, 'board', 'index.html')));
      let file = resolve(root, `.${path}`);
      if (!file.startsWith(root + sep) || path.split('/').some((p) => p.startsWith('.'))) return send(403, 'text/plain', 'Not allowed');
      if ((await stat(file).catch(() => null))?.isDirectory()) {
        if (!path.endsWith('/')) { res.writeHead(302, { location: `${encodeURI(path)}/` }); return res.end(); }
        file = join(file, 'index.html');
      }
      const data = await readFile(file).catch(() => null);
      return data ? send(200, TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', data) : send(404, 'text/plain', 'Not found');
    } catch (error) {
      return send(400, 'text/plain', error.message);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createBoard(fileURLToPath(new URL('..', import.meta.url)));
  let port = Number(process.env.PORT) || 4310;
  server.on('error', (e) => {
    if (e.code !== 'EADDRINUSE') throw e;
    port += 1; server.listen(port, '127.0.0.1');
  });
  server.on('listening', () => console.log(`Review board: http://localhost:${port}`));
  server.listen(port, '127.0.0.1');
}
