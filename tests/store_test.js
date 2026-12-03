// 點點小舖（不開瀏覽器）：node tests/store_test.js
const path = require('path');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'store.js', 'state.js']) require(path.join(EXT, f));
const S = WEBPET_STATE, SR = WEBPET_STORE, WD = WEBPET_WORLD;
let problems = 0;
const ok = (c, m) => { if (!c) { problems++; console.log('✗', m); } else console.log('✓', m); };
const s = S.fresh(); s.owned.cat_grey = S.newPet('cat_grey', 'adult'); s.owned.shiba = S.newPet('shiba', 'adult'); s.active = 'cat_grey';
s.inv = { cheese: 12, milk: 3, carrot: 5, gem_ruby: 1, ring: 1 }; s.coins = 1000;
ok(SR.kindOf('cheese') === 'shelf' && SR.kindOf('milk') === 'shelf' && SR.kindOf('carrot') === null && SR.kindOf('ring') === 'case', '能擺的：加工品、牛奶；生的作物不行；戒指放展示櫃');
ok(SR.ensure(s).shelf.length === 4 && SR.ensure(s).case.length === 0, '一開始 4 格貨架，沒有展示櫃');
ok(SR.stock(s, 'shelf', 0, 'cheese', 99) === 10 && s.inv.cheese === 2, '一格最多 10 個');
ok(!SR.stock(s, 'shelf', 1, 'carrot', 1), '紅蘿蔔不能上架');
ok(!SR.stock(s, 'case', 0, 'ring', 1), '沒有展示櫃放不了戒指');
const r = SR.ref(s, 'cheese');
ok(r >= 85 * 1.3 - 1, `建議價比賣給市集高（${r}）`);
ok(SR.buyChance(r * 0.8, r) === 1 && SR.buyChance(r * 2, r) === 0 && SR.buyChance(r, r) > 0.8, '便宜一定買、兩倍價沒人買');
// 開店 2 小時，沒人結帳：最多排 4 位，其他等太久走掉、東西放回去
const t0 = Date.now(); s.store.last = t0;
const o = SR.tick(s, t0 + 2 * 3600e3);
const left = s.store.shelf[0]?.n || 0, inQ = s.store.q.reduce((t, c) => t + c.items.length, 0);
ok(s.store.q.length <= SR.QUEUE_MAX, `排隊不超過 ${SR.QUEUE_MAX}（${s.store.q.length}）`);
ok(left + inQ === 10, `沒結帳的不會憑空消失（貨架 ${left} + 排隊 ${inQ}）`);
ok(o.came > 0, `有客人來（${o.came}）`);
const coins = s.coins, sum = SR.checkoutAll(s);
ok(sum > 0 && s.coins > coins, '結帳收到錢');
ok(s.store.q.length === 0 && s.store.served > 0, '結完櫃台空了');
// 店員親密度 3 級以上：快走掉的客人幫忙結
s.owned.shiba.love = 60; SR.setStaff(s, 'shiba');
SR.stock(s, 'shelf', 1, 'cheese', 2); s.store.last = Date.now();
s.store.rep = 80; s.store.book.v = 0; const c0 = s.coins; const o2 = SR.tick(s, Date.now() + 3 * 3600e3);
ok(SR.helps(s) && o2.left === 0 && s.coins > c0, `店員幫忙結帳（${o2.staffPaid} 位）`);
// 升級
s.coins = 10000;
ok(SR.upgrade(s, 'case') && s.store.case.length === 2 && SR.stock(s, 'case', 0, 'ring', 1), '買展示櫃後可以放戒指');
ok(SR.upgrade(s, 'shelf') && s.store.shelf.length === 6, '貨架升級多 2 格');
// 加工：寶石戒指用最便宜的寶石
const w = S.fresh(); w.owned.cat_grey = S.newPet('cat_grey', 'adult'); w.active = 'cat_grey'; w.market = { rep: 999 }; WD.ensure(w);
w.inv = { gem_quartz: 1, gem_ruby: 1, ingot: 2, chain: 1 };
const ring = WD.WORKS.find((x) => x.id === 'ring');
ok(WD.canMake(w, ring).ok && WD.make(w, ring) === 'ring' && w.inv.gem_ruby === 1 && !w.inv.gem_quartz, '戒指用掉最便宜的白水晶，紅寶石留著');
const neck = WD.WORKS.find((x) => x.id === 'necklace');
ok(WD.canMake(w, neck).ok, '紅寶石可以做項鍊');
// ---------- 成本 ----------
const b = SR.book(s);
ok(b.rev > 0 && b.cogs > 0 && b.rent > 0, `帳本有營收 ${b.rev}、成本 ${b.cogs}、店租 ${Math.round(b.rent)}`);
ok(SR.costOf(s, 'cheese') === 54, '起司成本＝兩瓶牛奶的市價＋一包鹽');
const z = S.fresh(); z.owned.cat_grey = S.newPet('cat_grey', 'adult'); z.active = 'cat_grey'; z.coins = 500; z.market = { rep: 999 }; WD.ensure(z);
ok(!SR.buySupply(z, 'milk', 4), '牛奶自己產，不能進貨');
ok(SR.buySupply(z, 'salt', 3) && z.coins === 500 - 12 && z.inv.salt === 3, '進貨：鹽 3 包付 12');
z.inv.milk = 2; ok(WD.make(z, WD.WORKS.find((x) => x.id === 'cheese')) === 'cheese' && z.inv.salt === 2, '做起司用掉一包鹽');
ok(SR.costOf(z, 'cheese') === 2 * WEBPET_ITEMS.milk.sell + 4, `起司成本含鹽 ${SR.costOf(z, 'cheese')}`);
// 料理擺一天會壞
z.inv.omurice = 2; SR.ensure(z); SR.stock(z, 'shelf', 0, 'omurice', 2); z.store.open = false; z.store.last = Date.now();
SR.tick(z, Date.now() + 25 * 3600e3);
ok(!z.store.shelf[0] && SR.book(z).spoil > 0, '蛋包飯放一天壞掉，記在帳上');
// 沒錢付店租就打烊
const y = S.fresh(); y.owned.cat_grey = S.newPet('cat_grey', 'adult'); y.active = 'cat_grey'; y.coins = 3; y.inv = { cheese: 5 }; SR.ensure(y); SR.stock(y, 'shelf', 0, 'cheese', 5); y.store.last = Date.now();
const oc = SR.tick(y, Date.now() + 5 * 3600e3);
ok(oc.closed && !y.store.open && y.coins >= 0, '付不出店租就打烊，錢不會變負的');
// 口碑：定太貴客人嫌貴走掉，口碑下降
const x = S.fresh(); x.owned.cat_grey = S.newPet('cat_grey', 'adult'); x.active = 'cat_grey'; x.coins = 5000; x.inv = { cheese: 10 }; SR.ensure(x); SR.stock(x, 'shelf', 0, 'cheese', 10);
SR.setPrice(x, 'shelf', 0, 9999); x.store.last = Date.now(); SR.tick(x, Date.now() + 8 * 3600e3);
ok(x.store.rep < 50 && x.store.shelf[0].n === 10, `兩倍價沒人買、口碑掉到 ${Math.round(x.store.rep)}`);
ok(SR.book(x).v <= 14, `一天的客人有上限（${SR.book(x).v}）`);
// ---------- 喜好、流行、預訂、紀錄 ----------
ok(SR.tagOf('cheese') === 'meal' && SR.tagOf('pudding') === 'sweet' && SR.tagOf('ring') === 'jewel', '每樣東西有類別');
ok(SR.wantRef(x, 'pudding', 'berry') > SR.wantRef(x, 'pudding', 'wheat'), '莓莓喜歡甜點，願意出比較高');
ok(x.store.shelf[0].no > 0 && x.store.log.some((e) => e.e === 'dear'), `嫌貴有記在那一格（${x.store.shelf[0].no} 次）和紀錄裡`);
ok(SR.TAG_NAME[SR.hotTag()] && SR.hotTag() === SR.hotTag(), '今天流行的類別固定');
const po = S.fresh();  po.owned.cat_grey = S.newPet('cat_grey', 'adult');  po.coins = 0;  po.market = { rep: 0 }; WD.ensure(po); SR.ensure(po);
const ord = SR.makeOrder(po, Date.now());
ok(ord && SR.orderPool(po).includes(ord.k) && ord.price > SR.ref(po, ord.k) * ord.n, `預訂 ${ord.k}×${ord.n} 付 ${ord.price}`);
ok(!SR.fillOrder(po), '東西不夠不能交');
po.inv[ord.k] = ord.n; const got = SR.fillOrder(po);
ok(got === ord.price &&  po.coins >= got && !po.store.order &&  po.store.sold[ord.k].n === ord.n, '交貨收錢、記在銷售裡');
SR.makeOrder(po, Date.now());  po.store.open = false;  po.store.last = Date.now(); SR.tick(po, Date.now() + 9 * 3600e3);
ok(!po.store.order &&  po.store.log[0].e === 'lapsed', '預訂過時就取消');
ok(Object.values(s.store.sold).reduce((t, v) => t + v.n, 0) > 0, '結帳的東西有記銷售');
// ---------- 熟客 ----------
const rg = S.fresh(); rg.owned.cat_grey = S.newPet('cat_grey', 'adult'); rg.coins = 0; SR.ensure(rg);
const mk = () => ({ id: Math.random().toString(36), who: 'berry', items: [{ k: 'pudding', price: 100, w: 'shelf', cost: 40, fav: true }], at: Date.now() });
for (let i = 0; i < SR.REGULAR; i++) { const c = mk(); rg.store.q.push(c); SR.checkout(rg, c.id); }
ok(SR.isRegular(rg, 'berry') && rg.store.folk.berry.fav === SR.REGULAR, '買滿喜歡的東西變熟客');
const c2 = mk(); rg.store.q.push(c2); const before = rg.coins; const got2 = SR.checkout(rg, c2.id);
ok(got2 === 110, `熟客給一成小費（${got2}）`);
console.log('PROBLEMS', problems);
