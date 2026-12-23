// Writes DATA.md from src/schema.js. Run: npm run docs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SECTIONS, TABLES, COMPANY } from '../src/schema.js';

const kind = { int: 'whole number', money: 'US dollars', number: 'number', bool: 'true or false', time: 'date and time', date: 'date', text: 'text' };
export const text = () => `# The data\n\n${COMPANY.name}: ${COMPANY.blurb}\n\nThis file is made from \`src/schema.js\` by \`npm run docs\`.\n` + SECTIONS.map((s) => `\n## ${s.name}\n\n${s.blurb}\n` + TABLES.filter((t) => t.section === s.id).map((t) => `\n### ${t.name}\n\n${t.desc}\n\n| Field | Type | What it is |\n| --- | --- | --- |\n${t.columns.map((c) => `| ${c.name} | ${c.ref ? `id from ${c.ref}` : kind[c.type]} | ${c.desc}${c.values ? `: ${c.values.join(', ')}` : ''} |`).join('\n')}\n`).join('')).join('');
if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(new URL('../DATA.md', import.meta.url), text());
