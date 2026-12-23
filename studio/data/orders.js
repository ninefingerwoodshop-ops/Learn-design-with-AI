// 2,000 fake orders, identical on every load. Emails use example.com, which is reserved for examples.
(() => {
  const TODAY = '2026-12-01';
  let seed = 20261201;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  const first = ['Marisol', 'Teodor', 'Aiyana', 'Kofi', 'Juniper', 'Bram', 'Sunita', 'Ines', 'Dmitri', 'Leilani', 'Owen', 'Farah', 'Mateus', 'Noor', 'Siobhan', 'Hiro', 'Wanjiru', 'Pavel', 'Celeste', 'Anders'];
  const last = ['Vance', 'Lindqvist', 'Brooks', 'Mensah', 'Okafor', 'de Wit', 'Rao', 'Carvalho', 'Petrov', 'Kahale', 'Fitzgerald', 'Haddad', 'Nakagawa', 'Kamau', 'Novak', 'Moreau', 'Solberg', 'Whitlock', 'Ibarra', 'Zhou'];
  const place = ['Harbor', 'Copper', 'Juniper', 'Lantern', 'Saltgrass', 'Ninth Street', 'Old Mill', 'Bluebird', 'Prairie', 'Union', 'Marrow', 'Tidewater', 'Fox & Fig', 'Granite', 'Sunday'];
  const kind = ['Kitchen', 'Hotel', 'Provisions', 'Market', 'Café', 'Supply Co.', 'Tavern', 'Bakery', 'Inn', 'Grocers'];
  const long = ['The Greater Puget Sound Independent Restaurant Purchasing Cooperative', 'Saltgrass Hospitality Group (Airport, Convention Center & Riverfront)', 'St. Bartholomew’s Regional Medical Center Food & Nutrition Services'];
  const companies = [...place.flatMap((p) => kind.map((k) => `${p} ${k}`)), ...long, ...long, ...long];
  const reasons = ['Credit limit', 'Address problem', 'Out of stock', 'Waiting on customer'];

  // Older orders are mostly finished. Recent ones are still moving.
  const statusFor = (due) => {
    const r = rand();
    if (due < TODAY) return r < 0.012 ? 'pending' : r < 0.022 ? 'hold' : r < 0.07 ? 'cancelled' : r < 0.2 ? 'shipped' : 'delivered';
    return r < 0.58 ? 'pending' : r < 0.64 ? 'hold' : r < 0.67 ? 'cancelled' : 'shipped';
  };

  const orders = Array.from({ length: 2000 }, (_, i) => {
    const placedAt = addDays(TODAY, -Math.floor((i / 2000) * 60));
    const dueAt = addDays(placedAt, 2 + Math.floor(rand() * 6));
    const status = statusFor(dueAt);
    const a = pick(first); const b = pick(last);
    const itemCount = rand() < 0.05 ? 100 + Math.floor(rand() * 900) : 1 + Math.floor(rand() ** 2 * 60);
    return {
      id: `ORD-${12000 - i}`,
      customer: {
        name: `${a} ${b}`, company: pick(companies),
        email: rand() < 0.06 ? null : `${a}.${b}`.toLowerCase().replace(/\s/g, '') + '@example.com',
      },
      placedAt, dueAt, status,
      holdReason: status === 'hold' ? pick(reasons) : null,
      warehouse: pick(['Tacoma', 'Memphis', 'Newark']),
      owner: rand() < 0.08 ? null : pick(['Dana', 'Luis', 'Priya', 'Marcus', 'Yuki']),
      itemCount,
      totalCents: rand() < 0.01 ? 0 : itemCount * (900 + Math.floor(rand() * 14000)),
      currency: 'USD',
    };
  });
  globalThis.TODAY = TODAY;
  globalThis.ORDERS = orders;
})();
