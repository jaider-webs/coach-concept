/* Booking rules for the Ostrel demo. Everything stays in this browser.
   Same logic as a real table system: smallest free table that fits, 10-minute hold, cancel frees the table. */
const Ostrel = (() => {
  const KEY = 'ostrel-bookings', STAY = 105, HOLD = 10 * 60e3, MAX = 6;
  const TABLES = [
    ...[1, 2, 3, 4].map(n => ({ id: 'T' + n, seats: 2 })),
    ...[5, 6, 7, 8].map(n => ({ id: 'T' + n, seats: 4 })),
    ...[9, 10].map(n => ({ id: 'T' + n, seats: 6 }))
  ];
  const LUNCH = ['12:30', '13:00', '13:30', '14:00'], DINNER = ['19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];
  const NAMES = ['Amel', 'Tom', 'Priya', 'Lucas', 'Nadia', 'Grace', 'Yusuf', 'Elena', 'Sam', 'Marta', 'Omar', 'Chloe'];
  let memory = null;

  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const time = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + pad(m) + '\u00a0' + (h < 12 ? 'am' : 'pm'); };
  const day = (s, o) => toDate(s).toLocaleDateString('en', o || { weekday: 'long', month: 'long', day: 'numeric' });

  function load() {
    if (memory) return memory;
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { memory = list; }
  }
  const live = () => load().filter(b => b.status !== 'hold' || b.until > Date.now());

  /* Next ten open days, starting tomorrow. Closed on Mondays. */
  function days() {
    const out = [], d = new Date(); d.setHours(12, 0, 0, 0);
    while (out.length < 10) { d.setDate(d.getDate() + 1); if (d.getDay() !== 1) out.push(iso(d)); }
    return out;
  }
  /* Sample bookings: the same date always gives the same list. */
  function samples(date) {
    let s = [...date].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const out = [];
    for (const t of TABLES) for (const set of [LUNCH, DINNER]) {
      if (rnd() < (set === LUNCH ? .7 : .95)) out.push({
        id: 's' + t.id + set[0], date, table: t.id, time: set[Math.floor(rnd() * set.length)],
        party: Math.max(t.seats - 1, 2) + Math.floor(rnd() * (t.seats > 2 ? 2 : 1)), name: NAMES[Math.floor(rnd() * NAMES.length)], status: 'booked', sample: true
      });
    }
    return out;
  }
  const onDay = date => [...samples(date), ...live().filter(b => b.date === date)];
  function freeTable(date, t, party) {
    const taken = new Set(onDay(date).filter(b => Math.abs(mins(b.time) - mins(t)) < STAY).map(b => b.table));
    return TABLES.find(x => x.seats >= party && !taken.has(x.id));
  }
  function hold(date, t, party) {
    const table = freeTable(date, t, party);
    if (!table) return null;
    const b = { id: 'b' + Date.now(), date, time: t, party, table: table.id, status: 'hold', until: Date.now() + HOLD };
    save([...live(), b]);
    return b;
  }
  function update(id, patch) {
    const list = load(), b = list.find(x => x.id === id);
    if (!b) return null;
    Object.assign(b, patch); save(list); return b;
  }
  const remove = id => save(load().filter(b => b.id !== id));
  function confirm(id, details) {
    const b = load().find(x => x.id === id);
    if (!b || b.until < Date.now()) { remove(id); return null; }
    const code = 'OS-' + Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
    return update(id, { ...details, code, status: 'booked' });
  }
  const mine = () => load().filter(b => b.status !== 'hold' && b.date >= iso(new Date())).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const releaseHolds = () => save(load().filter(b => b.status !== 'hold'));

  return { TABLES, LUNCH, DINNER, MAX, days, day, time, onDay, freeTable, hold, confirm, remove, update, mine, releaseHolds };
})();
/* Builds an element. Text always goes in as text, never as markup. */
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null)); return e;
}
