// Writes the 2,000 orders Studio uses. Run: npm run studio
// They come from the same made-up company at size Big, so customer 120 here is
// customer 120 in Sandlot. The date is fixed, so every designer gets the same day.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.js';
import { TABLE } from '../src/schema.js';

const TODAY = '2026-12-01';
const KEEP = ['orders', 'customers', 'employees', 'locations'];

export async function studioOrders() {
  const text = Object.fromEntries(KEEP.map((k) => [k, '']));
  await generate({ size: 'big', now: new Date(`${TODAY}T20:00:00Z`), write: (name, rows) => { if (name in text) text[name] += rows; } });
  const read = (name) => text[name].trimEnd().split('\n').map((line) => {
    const values = line.split('\t');
    return Object.fromEntries(TABLE[name].columns.map((c, i) => [c.name, values[i] === '\\N' ? null : values[i]]));
  });
  const byId = (name) => new Map(read(name).map((row) => [row.id, row]));
  const customers = byId('customers'); const people = byId('employees'); const places = byId('locations');
  return read('orders').filter((o) => o.warehouse_id).slice(-2000).reverse().map((o) => {
    const c = customers.get(o.customer_id);
    return [o.order_number, +c.id, c.company, c.kind, c.full_name, c.email, c.phone, o.created_at.slice(0, 10), o.due_on, o.status, o.hold_reason,
      places.get(o.warehouse_id).city, o.coordinator_id && people.get(o.coordinator_id).full_name, +o.items_count, Math.round(o.total * 100)];
  });
}

export const file = (rows) => `// 2,000 orders from Northfield, a made-up company. Made by sandlot/scripts/studio.js.
// README.md describes the fields. Don't read this whole file into an AI chat.
(() => {
  const rows = [
${rows.map((r) => JSON.stringify(r)).join(',\n')}
  ];
  globalThis.TODAY = '${TODAY}';
  globalThis.ORDERS = rows.map(([id, customerId, company, kind, name, email, phone, placedAt, dueAt, status, holdReason, warehouse, owner, itemCount, totalCents]) => ({
    id, customer: { id: customerId, company, kind, name, email, phone }, placedAt, dueAt, status, holdReason, warehouse, owner, itemCount, totalCents, currency: 'USD',
  }));
})();
`;
if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(new URL('../../studio/data/orders.js', import.meta.url), file(await studioOrders()));
