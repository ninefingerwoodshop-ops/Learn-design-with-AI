// Makes the practice data. The same seed always gives the same company, so
// everyone sees the same customers. Dates are counted back from today, so the
// data always looks current.
import { TABLES, TABLE } from './schema.js';
import * as W from './words.js';

const DAY = 86400000;
export const SIZES = {
  // `time` is what the picker promises. Measured on a mid-range Windows laptop,
  // rounded up, and deliberately vague: a fast Mac halves these, and the first
  // build of the day is slower while Postgres starts for the first time.
  small: { name: 'Small', customers: 4000, rows: 'About 120,000 rows', disk: '75 MB', time: 'About 15 seconds', blurb: 'Good for a slow computer or a quick try.' },
  big: { name: 'Big', customers: 40000, rows: 'About 1 million rows', disk: '330 MB', time: 'About half a minute', blurb: 'Feels like a real company. Fits in a free online database.' },
  massive: { name: 'Massive', customers: 160000, rows: 'About 4 million rows', disk: '1.2 GB', time: 'A minute or two', blurb: 'For stress tests. Only on this computer.' },
};

function random(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (list) => list[Math.floor(r() * list.length)];
  r.chance = (p) => r() < p;
  // weighted({ a: 3, b: 1 }) picks "a" three times out of four
  r.weighted = (o) => { let sum = 0; for (const k in o) sum += o[k]; let x = r() * sum; for (const k in o) { x -= o[k]; if (x < 0) return k; } return Object.keys(o)[0]; };
  return r;
}
const money = (n) => Math.round(n * 100) / 100;
const pad = (n, w) => String(n).padStart(w, '0');
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const nice = (n) => (n < 100 ? Math.max(4, Math.round(n)) - 0.05 : Math.round(n / 5) * 5);

/**
 * Generates every row and hands them to `write(tableName, text, rowCount)` in
 * batches, in Postgres COPY text format.
 */
export async function generate({ size = 'big', seed = 7, now = new Date(), write }) {
  const C = (SIZES[size] || SIZES.big).customers;
  const NOW = now.getTime();
  const START = NOW - 730 * DAY;
  const counts = {};
  const buffers = {};
  for (const t of TABLES) { counts[t.name] = 0; buffers[t.name] = []; }

  const esc = (v) => {
    if (v === null || v === undefined || v === '') return '\\N';
    if (v === true) return 't';
    if (v === false) return 'f';
    if (typeof v === 'number') return String(v);
    return /[\\\n\r\t]/.test(v) ? v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t') : v;
  };
  const time = (ms) => new Date(Math.min(ms, NOW)).toISOString();
  const future = (ms) => new Date(ms).toISOString();
  const date = (ms) => new Date(ms).toISOString().slice(0, 10);
  const pastDate = (ms) => date(Math.min(ms, NOW));

  // Values are given in the same order as the columns in schema.js, without the id.
  const add = (table, ...values) => {
    const id = ++counts[table];
    if (values.length !== TABLE[table].columns.length - 1) throw new Error(`${table}: wrong number of values`);
    let line = String(id);
    for (const v of values) line += '\t' + esc(v);
    buffers[table].push(line);
    return id;
  };
  const flush = async (min = 1) => {
    for (const name in buffers) {
      if (buffers[name].length >= min) {
        const rows = buffers[name];
        buffers[name] = [];
        await write(name, rows.join('\n') + '\n', rows.length);
      }
    }
  };

  // ------------------------------------------------------- people and places
  let r = random(seed);
  const cityList = W.CITIES;
  // Northfield is American, with some customers abroad
  const cityWeight = Object.fromEntries(cityList.map((c, i) => [i, c[6] * (c[2] === 'United States' ? 3 : 1)]));
  const city = () => cityList[+r.weighted(cityWeight)];
  const name = () => (r.chance(0.004) ? r.pick(W.TRICKY_NAMES) : `${r.pick(W.FIRST)} ${r.pick(W.LAST)}`);
  const pattern = (p) => p && p.replace(/[#@]/g, (c) => (c === '#' ? r.int(0, 9) : 'ABCDEFGHJKLMNPRSTUVWXY'[r.int(0, 21)]));

  const scale = Math.sqrt(C / 40000);
  const locations = { office: [], branch: [], warehouse: [] };
  const place = (kind, c, status = 'open') => {
    const label = { office: 'Office', branch: `${r.pick(W.STREETS)} ${r.pick(['Street', 'Yard', 'Park', 'Road'])}`, warehouse: 'Distribution Center' }[kind];
    const id = add('locations', kind === 'branch' ? `${c[0]}, ${label}` : `${c[0]} ${label}`, kind, c[0], c[2], c[5], date(NOW - r.int(800, 7000) * DAY), status);
    locations[kind].push({ id, city: c[0] });
  };
  for (const n of ['Tacoma', 'Chicago', 'London']) place('office', cityList.find((c) => c[0] === n));
  for (const n of ['Tacoma', 'Memphis', 'Newark']) place('warehouse', cityList.find((c) => c[0] === n));
  for (let i = 0; i < Math.round(120 * scale); i++) place('branch', city(), r.weighted({ open: 90, renovating: 6, closed: 4 }));

  const people = [];
  const byDepartment = {};
  W.DEPARTMENTS.forEach(([n, code, hex]) => { byDepartment[add('departments', n, code, hex)] = []; });
  const headcount = Math.round(2400 * scale);
  const totalShare = W.DEPARTMENTS.reduce((a, d) => a + d[3], 0);
  W.DEPARTMENTS.forEach(([dept, , , share, title, pay], i) => {
    const dep = i + 1;
    const size = Math.max(2, Math.round((headcount * share) / totalShare));
    const firstId = people.length + 1;
    for (let j = 0; j < size; j++) {
      const id = people.length + 1;
      const leadCount = Math.max(1, Math.ceil(size / 11));
      const boss = id === 1 ? null : j === 0 ? 1 : j <= leadCount ? firstId : firstId + 1 + ((j - 1) % leadCount);
      const level = id === 1 ? 'Chief Executive Officer' : j === 0 ? `Head of ${dept}` : j <= leadCount ? `${dept} Team Lead` : r.weighted({ [title]: 6, [`Senior ${title}`]: 2, [`Junior ${title}`]: 2 });
      const bump = id === 1 ? 1.9 : j === 0 ? 1.8 : j <= leadCount ? 1.35 : level.startsWith('Senior') ? 1.2 : level.startsWith('Junior') ? 0.82 : 1;
      const hired = NOW - r.int(20, 3400) * DAY;
      const status = j <= leadCount ? 'active' : r.weighted({ active: 90, on_leave: 3, left: 7 });
      const loc = dept === 'Branches' ? r.pick(locations.branch) : dept === 'Warehouse' ? r.pick(locations.warehouse) : r.pick(locations.office);
      const full = name();
      const left = status === 'left' ? hired + r() * (NOW - hired) : null;
      add('employees', dep, loc.id, boss === id ? 1 : boss, full, `${slug(full) || 'staff'}.${id}@example.com`, level, j <= leadCount ? 'full_time' : r.weighted({ full_time: 74, part_time: 20, contractor: 6 }), status, Math.round((pay * bump * (0.9 + r() * 0.25)) / 100) * 100, date(hired), left && date(left));
      const p = { id, dep, status };
      people.push(p);
      if (status !== 'left') byDepartment[dep].push(p);
      for (let k = r.int(0, 7); k > 0; k--) {
        const from = left ? hired + r() * (left - hired) : NOW - r.int(-90, 720) * DAY;
        if (from < hired) continue;
        const kind = r.weighted({ vacation: 65, sick: 28, parental: 2, unpaid: 5 });
        const days = { vacation: r.int(1, 14), sick: r.int(1, 4), parental: r.int(40, 120), unpaid: r.int(1, 10) }[kind];
        add('time_off', id, kind, date(from), date(from + (days - 1) * DAY), days, from > NOW ? r.weighted({ requested: 6, approved: 4 }) : r.weighted({ approved: 95, declined: 5 }));
      }
    }
  });
  const working = people.filter((p) => p.status === 'active');
  const agents = byDepartment[4].filter((p) => p.status === 'active');
  const marketers = byDepartment[7];
  // a small team shares every order
  const coordinators = byDepartment[11].filter((p) => p.status === 'active').slice(-8);

  // ----------------------------------------------------------------- catalog
  const subs = [];
  Object.entries(W.CATALOG).forEach(([top, children], i) => {
    const parent = add('categories', null, top, slug(top), i + 1);
    Object.entries(children).forEach(([sub, [nouns, lo, hi, sizes, materials]], j) => {
      subs.push({ id: add('categories', parent, sub, `${slug(top)}/${slug(sub)}`, j + 1), nouns: nouns.split(','), lo, hi, sizes: sizes ? sizes.split(',') : null, materials: materials.split(',') });
    });
  });
  const supplierCount = Math.round(180 * scale);
  for (let i = 0; i < supplierCount; i++) {
    const c = city();
    const n = name();
    add('suppliers', `${r.pick(W.SUPPLIER_WORDS[0])} ${r.pick(W.SUPPLIER_WORDS[1])} ${r.pick(W.SUPPLIER_WORDS[2])}`, n, `orders.${i + 1}@example.com`, c[0], c[2], r.int(4, 75), r.chance(0.12) ? null : money(2.4 + r() * 2.6), r.weighted({ active: 84, on_hold: 9, ended: 7 }));
  }
  const productCount = Math.round(C / 10);
  const products = [];
  const variants = [];
  for (let i = 0; i < productCount; i++) {
    const sub = r.pick(subs);
    const id = i + 1;
    const [colorName, hex] = r.pick(W.COLORS);
    const noun = r.pick(sub.nouns);
    const material = r.pick(sub.materials);
    const title = i % 1500 === 77 ? W.LONG_PRODUCT : r.chance(0.75) ? `${r.pick(W.STYLES)} ${material} ${noun}` : `${r.pick(W.STYLES)} ${noun}`;
    const price = nice(sub.lo * Math.pow(sub.hi / sub.lo, r()));
    const status = r.weighted({ active: 88, draft: 5, archived: 7 });
    const p = {
      id, sub, title, price, hex, status, supplier: r.int(1, supplierCount), variants: [], sold: 0, reviews: 0, stars: 0,
      // a few products are hits, most sell a little
      pull: Math.pow(r(), 5), created: START - r.int(0, 900) * DAY + (r.chance(0.3) ? r.int(0, 1600) * DAY : 0),
      was: r.chance(0.14) ? nice(price * (1.15 + r() * 0.4)) : null,
      desc: r.chance(0.06) ? null : `${material} ${noun.toLowerCase()} in ${colorName.toLowerCase()}. ${r.pick(['Made for busy kitchens.', 'Built for everyday use.', 'A quiet classic that goes with everything.', 'Designed to be repaired, not replaced.', 'Easy to reorder and match later.'])} ${r.pick(['Easy to clean.', 'Arrives ready to use.', 'Priced per item or case.', 'Ships in recycled packaging.'])}`,
    };
    p.created = Math.min(p.created, NOW - DAY);
    products.push(p);
    const colors = [colorName, ...(r.chance(0.6) ? [r.pick(W.COLORS)[0]] : [])].filter((x, k, a) => a.indexOf(x) === k);
    const sizes = sub.sizes ? sub.sizes.slice(0, r.int(2, Math.min(6, sub.sizes.length))) : [null];
    const weight = r.int(80, 9000);
    for (const color of colors) for (const s of sizes) {
      const vp = s && r.chance(0.2) ? nice(price * 1.12) : price;
      const vid = add('product_variants', id, `${noun.replace(/[^A-Z]/gi, '').slice(0, 3).toUpperCase()}-${pad(id, 5)}-${color.slice(0, 2).toUpperCase()}${s ? '-' + s.replace(/[^0-9A-Z]/gi, '') : ''}`, color, s, vp, weight, '50' + pad(r.int(0, 99999999999), 11));
      const v = { id: vid, price: vp, p };
      p.variants.push(v); variants.push(v);
      for (let w = r.int(1, 3), at = r.int(0, 2); w > 0; w--, at++) {
        const point = r.int(5, 40);
        const onHand = r.chance(0.08) ? 0 : r.chance(0.12) ? r.int(1, point) : r.int(point, 600);
        add('inventory_levels', vid, locations.warehouse[at % 3].id, onHand, r.int(0, Math.min(onHand, 25)), point, time(NOW - r() * 20 * DAY));
      }
    }
  }
  // A short list to draw from, where popular products appear more often.
  const forSale = [];
  for (const p of products) if (p.status !== 'draft') for (let k = 1 + Math.floor(p.pull * 60); k > 0; k--) forSale.push(p);
  await flush();

  // --------------------------------------------------------------- marketing
  r = random(seed + 1);
  const campaignCount = Math.round(160 * scale);
  const campaigns = [];
  for (let i = 0; i < campaignCount; i++) {
    const from = START + ((i + r()) / campaignCount) * 750 * DAY;
    const days = r.int(7, 75);
    const to = from + days * DAY;
    const channel = r.weighted({ email: 3, search: 3, social: 4, display: 2, influencer: 1 });
    const status = from > NOW ? 'scheduled' : to < NOW ? 'finished' : r.chance(0.12) ? 'paused' : 'running';
    const budget = r.int(4, 240) * 500;
    const month = new Date(from).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
    const cname = `${month} ${r.pick(['Restock', 'Clearance', 'New Arrivals', 'Catalog', 'Free Freight Week', 'Account Bonus', 'Patio Season', 'Back in Stock'])} ${r.pick(['A', 'B', 'US', 'EU', 'Global', 'Retargeting'])}`;
    const id = add('campaigns', cname, channel, status, budget, date(from), date(to), r.pick(marketers).id);
    campaigns.push({ id, from, to });
    const perDay = budget / days;
    for (let d = from; d <= Math.min(to, NOW); d += DAY) {
      const spend = money(perDay * (0.5 + r()));
      const impressions = Math.round(spend * r.int(60, 190));
      const clicks = Math.round(impressions * (0.004 + r() * 0.035));
      const conversions = Math.round(clicks * (0.008 + r() * 0.05));
      add('campaign_days', id, date(d), impressions, clicks, conversions, spend, money(conversions * (300 + r() * 900)));
    }
  }
  const promos = [];
  for (let i = 0; i < Math.round(120 * scale); i++) {
    const c = r.chance(0.8) ? r.pick(campaigns) : null;
    const off = r.pick([5, 10, 10, 15, 20, 20, 25, 30, 50]);
    promos.push({ c, off, code: `${r.pick(['HELLO', 'BULK', 'OPENING', 'SPRING', 'PARTNER', 'THANKS', 'SAVE', 'FREIGHT'])}${off}-${pad(i + 1, 3)}`, used: 0, from: c ? c.from : START, to: c ? c.to : null });
  }

  // --------------------------------------------------------------- customers
  r = random(seed + 2);
  const customers = new Array(C);
  for (let i = 0; i < C; i++) {
    // more sign-ups over time
    customers[i] = { created: START - 365 * DAY + Math.pow((i + r()) / C, 0.62) * 1095 * DAY, count: 0, spent: 0, last: 0, city: city(), language: null };
    customers[i].created = Math.min(customers[i].created, NOW - 60000);
  }
  const signedUpBy = (ms) => { let lo = 0; let hi = C; while (lo < hi) { const m = (lo + hi) >> 1; if (customers[m].created <= ms) lo = m + 1; else hi = m; } return lo; };

  // ----------------------------------------------- orders and all that follows
  r = random(seed + 3);
  const orderCount = C * 2;
  const weights = [];
  let weightSum = 0;
  for (let d = 0; d < 730; d++) {
    const at = new Date(START + (d + 1) * DAY);
    const season = [0.85, 0.8, 0.9, 0.95, 1, 1, 0.95, 0.95, 1, 1.1, 1.75, 1.9][at.getUTCMonth()];
    const weekday = [1.25, 0.95, 0.9, 0.9, 0.95, 1.05, 1.3][at.getUTCDay()];
    const w = (0.55 + (d / 730) * 0.9) * season * weekday * (0.88 + r() * 0.24);
    weights.push(w); weightSum += w;
  }
  const recentOrders = [];
  const reviewWanted = [];
  let orderId = 0;
  let carry = 0;
  for (let d = 0; d < 730; d++) {
    carry += (weights[d] / weightSum) * orderCount;
    const today = Math.floor(carry); carry -= today;
    for (let i = 0; i < today; i++) {
      const at = START + d * DAY + ((i + r()) / today) * DAY;
      const age = (NOW - at) / DAY;
      const known = signedUpBy(at) || 1;
      // most orders come from a core of regulars
      const cid = r.chance(0.75) ? Math.min(known, Math.floor((r() * known) / 14) * 14 + 1) : r.int(1, known);
      const who = customers[cid - 1];
      const channel = r.weighted({ web: 58, app: 18, branch: 10, phone: 14 });
      const inStore = channel === 'branch';
      const dueDays = inStore ? 0 : r.int(2, 7);
      const due = at + dueDays * DAY;
      const overdue = date(due) < date(NOW);
      const outcome = r();
      let status;
      if (inStore) status = outcome < 0.03 ? 'returned' : 'delivered';
      else if (outcome < 0.035) status = 'cancelled';
      else if (!overdue) status = r.chance(0.04) ? 'hold' : age > 0.8 && r.chance((age / dueDays) * 0.9) ? 'shipped' : r.chance(0.55) ? 'pending' : 'processing';
      // the ones in trouble: past due and still here
      else if (age < 45 && outcome > 0.965) status = r.weighted({ pending: 4, processing: 3, hold: 3 });
      else if (age < dueDays + 4) status = r.chance((age - dueDays) / 4) ? 'delivered' : 'shipped';
      else if (outcome < 0.08 && age > 14) status = 'returned';
      else if (outcome > 0.997) status = 'shipped';
      else status = 'delivered';

      const from = inStore ? null : r.pick(locations.warehouse);
      const sample = r.chance(0.006); // free samples, so some orders total $0

      orderId++;
      const lines = r.weighted({ 1: 46, 2: 26, 3: 14, 4: 7, 5: 4, 8: 2.4, 24: 0.06 });
      let subtotal = 0; let units = 0;
      const bought = [];
      const seen = new Set();
      for (let k = 0; k < +lines; k++) {
        const p = r.pick(forSale);
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        const v = r.pick(p.variants);
        const q = +r.weighted({ 1: 18, 2: 20, 4: 20, 6: 16, 12: 14, 24: 8, 48: 3, 100: 0.6 });
        const each = sample ? 0 : v.price;
        const total = money(q * each);
        add('order_items', orderId, p.id, v.id, q, each, total);
        subtotal += total; units += q;
        if (status !== 'cancelled') p.sold += q;
        bought.push(p);
      }
      subtotal = money(subtotal);
      let promo = null;
      if (!inStore && r.chance(0.13)) { const k = r.int(0, promos.length - 1); const x = promos[k]; if (x.from <= at && (!x.to || x.to >= at)) { promo = k + 1; x.used++; } }
      const discount = promo ? money((subtotal * promos[promo - 1].off) / 100) : 0;
      const shipFee = inStore || sample || subtotal - discount > 500 ? 0 : 45;
      const tax = money((subtotal - discount) * 0.08);
      const total = money(subtotal - discount + shipFee + tax);
      const note = r.chance(0.035) ? r.pick(W.ORDER_NOTES) : null;
      add('orders', `ORD-${100000 + orderId}`, cid, from && from.id, inStore ? r.pick(locations.branch).id : null, inStore || r.chance(0.08) ? null : r.pick(coordinators).id, promo, channel, status, status === 'hold' ? r.weighted({ credit_limit: 3, address_problem: 2, out_of_stock: 4, waiting_on_customer: 3 }) : null, date(due), units, subtotal, discount, shipFee, tax, total, note, time(at));
      if (status !== 'cancelled') who.spent += total;
      who.count++; who.last = at;

      // payment, sometimes after a failed first try
      const method = inStore ? r.weighted({ card: 62, cash: 14, check: 8, on_account: 16 }) : r.weighted({ card: 34, bank_transfer: 22, on_account: 38, check: 6 });
      const last4 = method === 'card' ? pad(r.int(0, 9999), 4) : null;
      const ref = () => `pay_${Math.floor(r() * 2 ** 48).toString(36).padStart(10, '0')}`;
      if (r.chance(0.045)) add('payments', orderId, method, 'failed', total, ref(), last4, time(at - 90000));
      add('payments', orderId, method, status === 'pending' || status === 'hold' ? 'pending' : status === 'cancelled' || status === 'returned' ? 'refunded' : method === 'on_account' && age < 30 ? 'pending' : 'paid', total, ref(), last4, time(at + 5000));
      if (status === 'cancelled' || status === 'returned') {
        const asked = at + (status === 'cancelled' ? r() * DAY : (6 + r() * 8) * DAY);
        const old = NOW - asked > 12 * DAY;
        add('refunds', orderId, total, status === 'cancelled' ? 'cancelled' : r.weighted({ damaged: 3, wrong_item: 2, changed_mind: 4, late_delivery: 1 }), old ? 'paid' : r.weighted({ requested: 4, approved: 4, paid: 2 }), time(asked));
      }

      // parcel and its scans
      const boxed = !inStore && status === 'processing' && r.chance(0.5); // packed, not collected yet
      if (boxed || (!inStore && ['shipped', 'delivered', 'returned'].includes(status))) {
        const promised = due + r.int(1, 3) * DAY;
        const shipped = boxed ? NOW + DAY / 4 : at + (0.3 + r() * 1.2) * Math.min(DAY, (NOW - at) / 2);
        const done = !boxed && status !== 'shipped';
        const stuck = !done && age > 12;
        const arrive = Math.min(shipped + (0.8 + Math.pow(r(), 2) * 7) * DAY, done ? NOW - 60000 : Infinity);
        const sid = counts.shipments + 1;
        const scan = [['label_created', from.city, at + (Math.min(shipped, NOW) - at) * 0.5], ['picked_up', from.city, shipped]];
        if (r.chance(0.7)) scan.push(['in_transit', r.pick(cityList)[0], shipped + (arrive - shipped) * 0.4]);
        if (stuck || r.chance(0.05)) scan.push(['delayed', r.pick(cityList)[0], shipped + (arrive - shipped) * 0.6]);
        if (!stuck) scan.push(['out_for_delivery', who.city[0], shipped + (arrive - shipped) * 0.9]);
        if (done) scan.push(['delivered', who.city[0], arrive]);
        let latest = 'label_created';
        for (const [e, c, t] of scan) if (t <= NOW) { add('shipment_events', sid, e, c, time(t)); latest = e; }
        if (latest === 'picked_up') latest = 'in_transit';
        add('shipments', orderId, from.id, r.pick(TABLE.shipments.columns.find((c) => c.name === 'carrier').values), `${r.pick(['SP', 'BB', 'PH', 'OL'])}${pad(r.int(0, 9999999999), 10)}`, latest, shipped <= NOW ? time(shipped) : null, future(promised), done ? time(arrive) : null);
      }
      if ((status === 'delivered' || status === 'returned') && age > 9 && r.chance(0.36)) reviewWanted.push([r.pick(bought), cid, at + (8 + r() * 25) * DAY, status]);
      if (r.chance(0.16)) recentOrders.push([orderId, cid, at, status]);
    }
    await flush(8000);
  }

  // ----------------------------------------------------------------- reviews
  r = random(seed + 4);
  for (const [p, cid, at, status] of reviewWanted) {
    if (at > NOW) continue;
    const rating = status === 'returned' ? r.int(1, 3) : +r.weighted({ 5: 56, 4: 24, 3: 10, 2: 4, 1: 6 });
    const [t, b] = r.pick(W.REVIEWS[rating >= 4 ? 'good' : rating === 3 ? 'ok' : 'bad']);
    const starsOnly = r.chance(0.22);
    const state = NOW - at < 3 * DAY ? 'pending' : r.weighted({ published: 97, rejected: 3 });
    add('reviews', p.id, cid, rating, starsOnly ? null : t, starsOnly ? null : r.chance(0.01) && rating >= 4 ? W.LONG_TEXT : b, state, Math.floor(Math.pow(r(), 6) * 140), time(at));
    if (state === 'published') { p.reviews++; p.stars += rating; }
  }
  await flush(8000);

  // ----------------------------------------------------------------- support
  r = random(seed + 5);
  const openTicket = (cid, order, at) => {
    const topic = order ? r.weighted({ delivery: 45, damaged: 18, returns: 22, billing: 15 }) : r.weighted({ product_question: 60, account: 40 });
    const [subject, first] = r.pick(W.TICKETS[topic]);
    const age = (NOW - at) / DAY;
    const status = age > 14 ? r.weighted({ solved: 97, open: 1, waiting_on_customer: 2 }) : age < 0.4 ? r.weighted({ new: 7, open: 3 }) : r.weighted({ solved: 50, open: 28, waiting_on_customer: 15, new: 7 });
    const agent = status === 'new' ? null : r.pick(agents).id;
    const tid = counts.tickets + 1;
    let t = at;
    const say = (type, body) => { add('ticket_messages', tid, type, type === 'customer' ? null : agent, body, time(t)); };
    say('customer', first);
    if (agent) {
      const replies = r.chance(0.01) ? r.int(14, 30) : r.int(1, 4);
      const step = Math.min(0.6 * DAY, (NOW - at) / (replies + 2));
      for (let k = 0; k < replies; k++) {
        t += step * (0.3 + r() * 0.7);
        if (r.chance(0.12)) say('internal_note', r.pick(W.INTERNAL_NOTES));
        if (k % 2 === 0) say('agent', r.pick(W.AGENT_REPLIES)); else say('customer', r.pick(W.CUSTOMER_REPLIES));
      }
    }
    add('tickets', cid, order, agent, subject, topic, r.weighted({ low: 20, normal: 58, high: 17, urgent: 5 }), status, r.weighted({ email: 50, chat: 32, phone: 12, social: 6 }), status === 'solved' && r.chance(0.4) ? +r.weighted({ 5: 50, 4: 24, 3: 12, 2: 6, 1: 8 }) : null, time(at), status === 'solved' ? time(t + 3600000 * r()) : null);
  };
  let k = 0;
  for (const [oid, cid, at] of recentOrders) {
    openTicket(cid, oid, Math.min(at + r() * 9 * DAY, at + (NOW - at) * r()));
    if (r.chance(0.22)) { const c = r.int(1, C); openTicket(c, null, customers[c - 1].created + r() * (NOW - customers[c - 1].created)); }
    if (++k % 3000 === 0) await flush(8000);
  }
  await flush(8000);

  // ------------------------------------------- customers, products, promo codes
  r = random(seed + 6);
  const biz = random(seed + 9);
  for (let i = 0; i < C; i++) {
    const c = customers[i];
    // every size of company gets each of the tricky names
    const full = i % 1000 >= 500 && (i % 1000) % 7 === 0 && W.TRICKY_NAMES[(i % 1000 - 504) / 7] || name();
    const tier = c.spent > 40000 ? 'platinum' : c.spent > 10000 ? 'gold' : c.spent > 1500 ? 'silver' : 'standard';
    const [cName, region, country, zip, lang] = c.city;
    const idle = NOW - (c.last || c.created) > 400 * DAY;
    let kind = biz.weighted({ restaurant: 55, shop: 28, hotel: 17 });
    const word = biz.pick(W.BUSINESSES[kind]);
    let company = biz.chance(0.25) ? `${biz.pick(W.LAST)}’s ${word}` : biz.chance(0.2) ? `${biz.pick(W.PLACES)} & ${biz.pick(W.LAST)} ${word}` : `${biz.pick(W.PLACES)} ${word}`;
    if (i % 250 === 120) [company, kind] = W.LONG_COMPANIES[Math.floor(i / 250) % W.LONG_COMPANIES.length];
    add('customers', company, kind, full, biz.chance(0.06) ? null : `${slug(full) || 'customer'}.${i + 1}@example.com`, r.chance(0.35) ? null : `+1 ${r.int(201, 989)}-555-01${pad(r.int(0, 99), 2)}`, tier, r.chance(0.006) ? 'blocked' : idle ? 'inactive' : 'active', cName, country, lang, r.chance(0.58), c.count, money(c.spent), c.last ? time(c.last) : null, r.chance(0.03) ? r.pick([...W.CUSTOMER_NOTES, W.LONG_TEXT]) : null, time(c.created));
    const homes = +r.weighted({ 1: 76, 2: 18, 3: 5, 6: 1 });
    for (let h = 0; h < homes; h++) add('customer_addresses', i + 1, h === 0 ? 'Main' : r.pick(['Kitchen entrance', 'Loading dock', 'Storage', 'Other']), `${r.int(1, 980)} ${r.pick(W.STREETS)} ${r.pick(W.STREET_KINDS)}`, r.chance(0.28) ? `${r.pick(['Suite', 'Building', 'Floor', 'Unit'])} ${r.int(1, 40)}` : null, cName, region, pattern(zip), country, h === 0);
    if (i % 8000 === 0) await flush(8000);
  }
  for (const p of products) add('products', p.sub.id, p.supplier, p.title, p.desc, p.price, p.was, p.status, p.hex, `/images/products/${p.id}.svg`, p.reviews ? money(p.stars / p.reviews) : null, p.reviews, p.sold, time(p.created));
  for (const x of promos) add('promo_codes', x.c && x.c.id, x.code, x.off, x.used, x.to && date(x.to));

  // --------------------------------------------------- purchasing and finance
  r = random(seed + 7);
  for (let i = 0; i < Math.round(3000 * scale); i++) {
    const at = START + ((i + r()) / Math.round(3000 * scale)) * 730 * DAY;
    const age = (NOW - at) / DAY;
    const status = r.chance(0.03) ? 'cancelled' : age > 80 ? 'received' : age < 3 ? r.weighted({ draft: 5, sent: 5 }) : r.weighted({ sent: 5, partly_received: 2, received: 3 });
    const supplier = r.int(1, supplierCount);
    let total = 0;
    for (let n = r.int(1, 9); n > 0; n--) {
      const v = r.pick(variants); const q = r.int(2, 60) * 10; const cost = money(v.price * (0.3 + r() * 0.2));
      total += q * cost;
      add('purchase_order_items', i + 1, v.id, q, status === 'received' ? q : status === 'partly_received' ? Math.floor(q * r()) : 0, cost);
    }
    add('purchase_orders', `PO-${pad(i + 1, 5)}`, supplier, r.pick(locations.warehouse).id, status, money(total), time(at), date(at + r.int(8, 75) * DAY));
    if (status !== 'draft' && status !== 'cancelled') {
      const issued = at + r() * Math.min(4 * DAY, NOW - at); const due = issued + 30 * DAY;
      const state = r.chance(0.02) ? 'disputed' : due < NOW ? (r.chance(0.95) ? 'paid' : 'overdue') : r.chance(0.35) ? 'paid' : 'unpaid';
      add('supplier_invoices', `INV-${pad(r.int(0, 999999), 6)}-${i + 1}`, supplier, i + 1, money(total), state, date(issued), date(due), state === 'paid' ? pastDate(issued + r.int(3, 29) * DAY) : null);
    }
  }
  for (let i = 0; i < Math.round(12000 * scale); i++) {
    const at = NOW - Math.pow(r(), 1.3) * 730 * DAY;
    const cat = r.weighted({ travel: 26, meals: 34, software: 14, equipment: 12, training: 6, other: 8 });
    const [lo, hi] = { travel: [40, 2400], meals: [6, 320], software: [9, 900], equipment: [20, 3200], training: [60, 1800], other: [5, 260] }[cat];
    add('expenses', r.pick(working).id, cat, r.pick(W.MERCHANTS), money(lo * Math.pow(hi / lo, r())), NOW - at < 20 * DAY ? r.weighted({ submitted: 6, approved: 3, rejected: 1 }) : r.weighted({ reimbursed: 94, rejected: 6 }), r.chance(0.4) ? r.pick(['Client visit', 'Team lunch', 'New starter kit', 'Conference', 'Replacement for a broken one']) : null, date(at));
  }
  for (let m = 23; m >= 0; m--) {
    const first = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1);
    const part = m === 0 ? now.getUTCDate() / 31 : 1;
    W.DEPARTMENTS.forEach((d, i) => { const planned = Math.round(((d[3] + 4) * 9000 * scale * (1 + (23 - m) * 0.012)) / 1000) * 1000; add('budgets', i + 1, date(first), planned, money(planned * (0.8 + r() * 0.36) * part)); });
  }
  await flush(1);

  // -------------------------------------------------------- website activity
  r = random(seed + 8);
  const visits = Math.round(C * 0.62);
  for (let i = 0; i < visits; i++) {
    // the last 60 days of visits, oldest first
    let t = NOW - 60 * DAY + ((i + r()) / visits) * 60 * DAY;
    const sid = `s_${Math.floor(r() * 2 ** 40).toString(36).padStart(8, '0')}${i.toString(36)}`;
    const cid = r.chance(0.4) ? r.int(1, signedUpBy(t) || 1) : null;
    const device = r.weighted({ phone: 61, desktop: 32, tablet: 7 });
    const source = r.weighted({ direct: 28, search: 34, social: 18, email: 13, referral: 7 });
    const log = (event, path, product = null, term = null) => { add('web_events', sid, cid, event, product, path, term, device, source, time(t)); t += r.int(4, 160) * 1000; };
    log('page_view', r.pick(['/', '/', '/reorder', '/new', '/branches']));
    if (r.chance(0.3)) { const q = r.pick(W.SEARCHES); log('search', '/search', null, q); }
    let p = null;
    for (let n = r.int(0, 4); n > 0; n--) { p = r.pick(forSale); log('product_view', `/products/${p.id}`, p.id); }
    if (p && r.chance(0.24)) { log('add_to_cart', `/products/${p.id}`, p.id); if (r.chance(0.5)) { log('checkout', '/checkout'); if (r.chance(0.62)) log('purchase', '/checkout/done'); } }
    if (i % 4000 === 0) await flush(8000);
  }
  await flush(1);
  return counts;
}

// Rows per table at size Big, so the progress picture knows how far there is to go.
export const BIG = { customers: 40000, customer_addresses: 53300, reviews: 26000, categories: 39, suppliers: 180, products: 4000, product_variants: 9400, orders: 80000, order_items: 167900, payments: 83600, refunds: 5900, shipments: 68650, shipment_events: 323900, inventory_levels: 18700, purchase_orders: 3000, purchase_order_items: 14900, tickets: 15600, ticket_messages: 62650, locations: 126, departments: 12, employees: 2400, time_off: 7750, campaigns: 160, campaign_days: 6370, promo_codes: 120, supplier_invoices: 2880, expenses: 12000, budgets: 288, web_events: 91000 };
export const expectedRows = (size) => Object.fromEntries(Object.entries(BIG).map(([k, n]) => [k, Math.max(1, Math.round((n * SIZES[size].customers) / 40000))]));
export const estimateRows = (size) => Math.round((SIZES[size] || SIZES.big).customers * 27);
