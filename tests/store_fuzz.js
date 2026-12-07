// 小舖長時間亂玩：檢查錢、背包、貨架、帳本不會出現負數、NaN、東西憑空增減
const path = require('path'); const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'store.js', 'state.js']) require(path.join(EXT, f));
const S = WEBPET_STATE, SR = WEBPET_STORE, WD = WEBPET_WORLD, ITEMS = WEBPET_ITEMS;
let bad = 0; const fail = (m) => { if (bad++ < 15) console.log('✗', m); };
const goods = ['cheese', 'pudding', 'omurice', 'jam', 'scarf', 'egg', 'milk', 'teaegg', 'milktea', 'feltdoll'];
const count = (s, k) => (s.inv[k] || 0) + [...s.store.shelf, ...s.store.case].filter((x) => x && x.k === k).reduce((t, x) => t + x.n, 0) + s.store.q.reduce((t, c) => t + c.items.filter((x) => x.k === k).length, 0);
for (let run = 0; run < 40; run++) {
  const s = S.fresh(); for (const id of ['cat_grey', 'shiba', 'cow']) s.owned[id] = S.newPet(id, 'adult'); s.active = 'cat_grey';
  s.coins = 300 + Math.floor(Math.random() * 3000); s.market = { rep: Math.floor(Math.random() * 400) }; WD.ensure(s); SR.ensure(s);
  for (const k of goods) { const n = Math.floor(Math.random() * 25); if (n) s.inv[k] = n; }
  let t = Date.now(); s.store.last = t;
  const sold = {}; const inBag = {}; for (const k of goods) inBag[k] = count(s, k);
  for (let step = 0; step < 300; step++) {
    const r = Math.random();
    if (r < 0.25) { const k = goods[Math.floor(Math.random() * goods.length)], i = Math.floor(Math.random() * s.store.shelf.length); SR.stock(s, 'shelf', i, k, 1 + Math.floor(Math.random() * 5)); }
    else if (r < 0.3) SR.unstock(s, 'shelf', Math.floor(Math.random() * s.store.shelf.length));
    else if (r < 0.38) { const i = Math.floor(Math.random() * s.store.shelf.length), sl = s.store.shelf[i]; if (sl) SR.setPrice(s, 'shelf', i, sl.price * (0.4 + Math.random() * 1.8)); }
    else if (r < 0.45) SR.setOpen(s, Math.random() < 0.8);
    else if (r < 0.48) SR.setStaff(s, ['shiba', 'cow', null][Math.floor(Math.random() * 3)]);
    else if (r < 0.5) SR.upgrade(s, ['shelf', 'case', 'sign'][Math.floor(Math.random() * 3)]);
    else if (r < 0.52 && s.store.order) { s.inv[s.store.order.k] = (s.inv[s.store.order.k] || 0) + s.store.order.n; inBag[s.store.order.k] = (inBag[s.store.order.k] || 0) + s.store.order.n; SR.fillOrder(s); }
    else if (r < 0.7) { for (const c of s.store.q) for (const x of c.items) sold[x.k] = (sold[x.k] || 0) + 1; SR.checkoutAll(s); }
    t += Math.floor(Math.random() * 3 * 3600e3);
    const before = {}; for (const k of goods) before[k] = count(s, k);
    const sp = s.store.book ? s.store.book.spoil : 0;
    const o = SR.tick(s, t);
    if (s.coins < 0 || !Number.isFinite(s.coins)) fail(`錢變成 ${s.coins}`);
    for (const [k, v] of Object.entries(s.inv)) if (!(v > 0) || !Number.isInteger(v)) fail(`背包 ${k}=${v}`);
    for (const sl of [...s.store.shelf, ...s.store.case]) if (sl && (!(sl.n > 0) || sl.n > SR.SLOT_MAX || !Number.isFinite(sl.price) || !Number.isFinite(sl.cost))) fail(`貨架格子壞了 ${JSON.stringify(sl)}`);
    const b = SR.book(s, t); for (const k of ['rev', 'cogs', 'rent', 'wage', 'spoil']) if (!Number.isFinite(b[k]) || b[k] < 0) fail(`帳本 ${k}=${b[k]}`);
    if (!(s.store.rep >= 0 && s.store.rep <= 100)) fail(`口碑 ${s.store.rep}`);
    if (s.store.q.length > SR.QUEUE_MAX) fail(`排隊 ${s.store.q.length}`);
    // tick 只會讓東西變少（賣出去在結帳時才算）或壞掉；不會變多
    const made = { lay: 'egg', milk: 'milk', wool: 'wool', fleece: 'fleece' }[SR.talent(s)?.k];   // 生產型店員會做出東西
    for (const k of goods) if (k !== made && count(s, k) > before[k]) fail(`${k} tick 後變多 ${before[k]}→${count(s, k)}`);
    if (o.spoiled === 0 && s.store.book.spoil < sp && s.store.book.day === b.day) fail('壞掉金額變少');
  }
}
console.log('PROBLEMS', bad);
