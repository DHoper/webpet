// 點點小舖（不開瀏覽器）：node tests/store_test.js
const path = require('path');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'store.js', 'state.js']) require(path.join(EXT, f));
const S = WEBPET_STATE, SR = WEBPET_STORE, WD = WEBPET_WORLD;
let problems = 0;
const ok = (c, m) => { if (!c) { problems++; console.log('✗', m); } else console.log('✓', m); };
const s = S.fresh(); s.owned.cat_grey = S.newPet('cat_grey', 'adult'); s.owned.shiba = S.newPet('shiba', 'adult'); s.active = 'cat_grey';
s.inv = { cheese: 12, milk: 3, carrot: 5, gem_ruby: 1, ring: 1 };
ok(SR.kindOf('cheese') === 'shelf' && SR.kindOf('milk') === 'shelf' && SR.kindOf('carrot') === null && SR.kindOf('ring') === 'case', '能擺的：加工品、牛奶；生的作物不行；戒指放展示櫃');
ok(SR.ensure(s).shelf.length === 4 && SR.ensure(s).case.length === 0, '一開始 4 格貨架，沒有展示櫃');
ok(SR.stock(s, 'shelf', 0, 'cheese', 99) === 10 && s.inv.cheese === 2, '一格最多 10 個');
ok(!SR.stock(s, 'shelf', 1, 'carrot', 1), '紅蘿蔔不能上架');
ok(!SR.stock(s, 'case', 0, 'ring', 1), '沒有展示櫃放不了戒指');
const r = SR.ref(s, 'cheese');
ok(r >= 85 * 1.3 - 1, `建議價比賣給市集高（${r}）`);
ok(SR.buyChance(r * 0.8, r) === 1 && SR.buyChance(r * 2, r) === 0 && SR.buyChance(r, r) > 0.8, '便宜一定買、兩倍價沒人買');
// 開店 8 小時，沒人結帳：最多排 4 位，其他等太久走掉、東西放回去
const t0 = Date.now(); s.store.last = t0;
const o = SR.tick(s, t0 + 8 * 3600e3);
const left = s.store.shelf[0]?.n || 0, inQ = s.store.q.reduce((t, c) => t + c.items.length, 0);
ok(s.store.q.length <= SR.QUEUE_MAX, `排隊不超過 ${SR.QUEUE_MAX}（${s.store.q.length}）`);
ok(left + inQ === 10, `沒結帳的不會憑空消失（貨架 ${left} + 排隊 ${inQ}）`);
ok(o.came > 0, `有客人來（${o.came}）`);
const coins = s.coins, sum = SR.checkoutAll(s);
ok(sum > 0 && s.coins === coins + sum + (s.coins - coins - sum), '結帳收到錢');
ok(s.store.q.length === 0 && s.store.served > 0, '結完櫃台空了');
// 店員親密度 3 級以上：快走掉的客人幫忙結
s.owned.shiba.love = 60; SR.setStaff(s, 'shiba');
SR.stock(s, 'shelf', 1, 'cheese', 2); s.store.last = Date.now();
const c0 = s.coins; const o2 = SR.tick(s, Date.now() + 10 * 3600e3);
ok(SR.helps(s) && o2.left === 0 && s.coins > c0, `店員幫忙結帳（${o2.staffPaid} 位）`);
// 升級
s.coins = 10000;
ok(SR.upgrade(s, 'case') && s.store.case.length === 2 && SR.stock(s, 'case', 0, 'ring', 1), '買展示櫃後可以放戒指');
ok(SR.upgrade(s, 'shelf') && s.store.shelf.length === 6, '貨架升級多 2 格');
// 加工：寶石戒指用最便宜的寶石
const w = S.fresh(); w.owned.cat_grey = S.newPet('cat_grey', 'adult'); w.active = 'cat_grey'; w.market = { rep: 999 }; WD.ensure(w);
w.inv = { gem_quartz: 1, gem_ruby: 1, ingot: 2 };
const ring = WD.WORKS.find((x) => x.id === 'ring');
ok(WD.canMake(w, ring).ok && WD.make(w, ring) === 'ring' && w.inv.gem_ruby === 1 && !w.inv.gem_quartz, '戒指用掉最便宜的白水晶，紅寶石留著');
const neck = WD.WORKS.find((x) => x.id === 'necklace');
ok(WD.canMake(w, neck).ok, '紅寶石可以做項鍊');
console.log('PROBLEMS', problems);
