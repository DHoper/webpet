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
ok(r >= 85, `建議價不比賣給市集低（${r}）`);
ok(SR.buyChance(r * 0.8, r) === 1 && SR.buyChance(r * 2, r) === 0 && SR.buyChance(r, r) > 0.8, '便宜一定買、兩倍價沒人買');
// 開店 2 小時，沒人結帳：最多排 4 位，其他等太久走掉、東西放回去
SR.setOpen(s, true); const t0 = new Date().setHours(11, 0, 0, 0); s.store.last = t0;   // 固定從上午 11 點開始，不受跑測試的時間影響
const o = SR.tick(s, t0 + 24 * 60000);   // 25 分鐘內客人不會走、也還沒自己投錢
const left = s.store.shelf[0]?.n || 0, inQ = s.store.q.reduce((t, c) => t + c.items.length, 0);
ok(s.store.q.length <= SR.QUEUE_MAX, `排隊不超過 ${SR.QUEUE_MAX}（${s.store.q.length}）`);
ok(left + inQ === 10, `沒結帳的不會憑空消失（貨架 ${left} + 排隊 ${inQ}）`);
ok(o.came > 0, `有客人來（${o.came}）`);
const coins = s.coins, sum = SR.checkoutAll(s);
ok(sum > 0 && s.coins > coins, '結帳收到錢');
ok(s.store.q.length === 0 && s.store.served > 0, '結完櫃台空了');
// 店員親密度 3 級以上：快走掉的客人幫忙結
s.store.xp.shiba = SR.STAFF_XP[2]; SR.setStaff(s, 'shiba'); SR.setOpen(s, true);
SR.stock(s, 'shelf', 1, 'cheese', 2); const t1 = new Date().setHours(11, 0, 0, 0); s.store.last = t1;
s.store.rep = 80; SR.book(s, t1).v = 0; const c0 = s.coins; const o2 = SR.tick(s, t1 + 3 * 3600e3);
ok(SR.helps(s) && o2.left === 0 && s.coins > c0, `店員幫忙結帳（${o2.staffPaid} 位）`);
// 升級
s.coins = 10000;
ok(!SR.upgrade(s, 'case'), '小舖等級不夠不能買展示櫃');
s.store.lvxp = SR.LV_XP[6];
ok(SR.upgrade(s, 'case') && s.store.case.length === 2 && SR.stock(s, 'case', 0, 'ring', 1), '買展示櫃後可以放戒指');
ok(SR.upgrade(s, 'shelf') && s.store.shelf.length === 6, '貨架升級多 2 格');
{ const z = S.fresh(); z.coins = 9999; SR.ensure(z); ok(!SR.buyLicense(z, 'auto'), '等級不夠不能買自動補貨'); z.store.lvxp = SR.LV_XP[2];
  ok(SR.buyLicense(z, 'auto') && SR.hasLic(z, 'auto'), 'Lv3 可以買自動補貨');
  z.inv.egg = 15; SR.stock(z, 'shelf', 0, 'egg', 1); ok(z.store.shelf[0].n === 1 && z.inv.egg === 14, '上架一個');
  z.store.open = true; z.store.rep = 100; for (let i = 0; i < 30 && z.inv.egg === 14; i++) SR.visitor ? 0 : 0;
  SR.snapshot(z); z.store.earned += 50; z.store.served += 2; z.store.sold.egg = { n: 3, rev: 50, pf: 20 };
  const a = SR.away(z); ok(a.earned === 50 && a.served === 2 && a.sold[0][0] === 'egg', '不在的時候：賣了什麼、賺多少'); }
// 加工：寶石戒指用最便宜的寶石
const w = S.fresh(); w.owned.cat_grey = S.newPet('cat_grey', 'adult'); w.active = 'cat_grey'; w.market = { rep: 999 }; WD.ensure(w);
w.inv = { gem_quartz: 1, gem_ruby: 1, ingot_cu: 2, chain: 1 };
const ring = WD.WORKS.find((x) => x.id === 'ring');
ok(WD.canMake(w, ring).ok && WD.make(w, ring) === 'ring' && w.inv.gem_ruby === 1 && !w.inv.gem_quartz, '戒指用掉最便宜的白水晶，紅寶石留著');
const neck = WD.WORKS.find((x) => x.id === 'necklace');
ok(WD.canMake(w, neck).ok, '紅寶石可以做項鍊');
// ---------- 成本 ----------
const b = SR.book(s);
ok(b.rev > 0 && b.cogs === 0 && b.rent > 0, `帳本有營收 ${b.rev}、成本 ${b.cogs}、店租 ${Math.round(b.rent)}`);
ok(SR.costOf(s, 'cheese') === 0, '手作的東西不算成本');
const z = S.fresh(); z.owned.cat_grey = S.newPet('cat_grey', 'adult'); z.active = 'cat_grey'; z.coins = 500; z.market = { rep: 999 }; WD.ensure(z);
ok(!SR.buySupply(z, 'milk', 4), '牛奶自己產，不能進貨');
ok(SR.buySupply(z, 'salt', 3) && z.coins === 500 - 12 && z.inv.salt === 3, '進貨：鹽 3 包付 12');
z.inv.milk = 2; ok(WD.make(z, WD.WORKS.find((x) => x.id === 'cheese')) === 'cheese' && z.inv.salt === 2, '做起司用掉一包鹽');
ok(SR.costOf(z, 'g_soda') > 0, '批發商品有進價');
// 料理擺一天會壞
z.inv.omurice = 2; SR.ensure(z); SR.stock(z, 'shelf', 0, 'omurice', 2); z.store.open = false; z.store.last = Date.now();
SR.tick(z, Date.now() + 25 * 3600e3);
ok(!z.store.shelf[0], '蛋包飯放一天壞掉');
// 沒錢付店租就打烊
const y = S.fresh(); y.owned.cat_grey = S.newPet('cat_grey', 'adult'); y.active = 'cat_grey'; y.coins = 3; y.inv = { cheese: 5 }; SR.ensure(y); SR.stock(y, 'shelf', 0, 'cheese', 5); SR.setPrice(y, 'shelf', 0, 1e6); SR.setOpen(y, true); y.store.last = Date.now();
const oc = SR.tick(y, Date.now() + 5 * 3600e3);
ok((oc.closed && !y.store.open || y.store.served > 0) && y.coins >= 0, '付不出店租就打烊，錢不會變負的');
// 沒有店員：客人等 25 分鐘自己投錢，不會走掉
{ const v = S.fresh(); v.owned.cat_grey = S.newPet('cat_grey', 'baby'); v.active = 'cat_grey'; v.coins = 500; SR.ensure(v); ok(SR.buyBox(v, 'g_candy'), '進一箱水果糖');
  SR.stock(v, 'shelf', 0, 'g_candy', 10); SR.setOpen(v, true); const t1 = new Date().setHours(11, 0, 0, 0); v.store.last = t1; const c0 = v.coins;
  SR.tick(v, t1 + 3 * 3600e3); ok(v.store.served > 0 && v.coins > c0 - 20, `沒店員也會自己結帳（${v.store.served} 位）`); }
// 新擴充：季節商品只在當季進得到、收銀機讓沒店員的客人更快結帳、裝潢要等級
{ const u = S.fresh(); u.coins = 1e5; SR.ensure(u); u.store.lvxp = 99999; u.store.lic.season = 1;
  const m = new Date().getMonth() + 1, inS = SR.GOODS.g_xsock.m.includes(m);
  ok(SR.buyBox(u, 'g_xsock') === inS, `聖誕襪只有 ${SR.GOODS.g_xsock.m.join('、')} 月進得到`);
  ok(SR.upgrade(u, 'reg') && u.store.up.reg === 1, '買收銀機');
  { const c0 = u.coins; SR.buyDecor(u, 'wood'); SR.buyDecor(u, 'plain'); SR.buyDecor(u, 'wood'); ok(u.store.decor === 'wood' && u.coins === c0 - SR.DECOR.wood.cost, '裝潢買過可以換回來，不用再付錢'); }
  const z2 = S.fresh(); z2.coins = 1e5; SR.ensure(z2); ok(!SR.buyDecor(z2, 'gem'), '等級不夠不能換水晶藝廊'); }
// 小舖難度：利潤不再寫死兩倍、紅的時候進價也漲、傳聞不一定準、同一樣賣多會膩
{ const g = SR.GOODS.g_candy; ok(g.p / g.c < 1.8, `水果糖參考價 ${g.p}、進價 ${g.c}（不再是兩倍）`);
  let real = 0, n = 0, hotC = 0, hotN = 0;
  for (let d = 0; d < 600; d++) { const r = SR.rumorAt(d); if (r) { n++; if (r === SR.trendAt(d).k) real++; } const t = SR.trendAt(d); if (t.hot) { hotC += t.cmult; hotN++; } }
  ok(real / n > 0.55 && real / n < 0.8, `傳聞成真 ${Math.round(real / n * 100)}%`);
  ok(hotC / hotN > 1.2, '正紅時進價也比較貴');
  const z = S.fresh(); SR.ensure(z); const k0 = SR.satK(z, 'g_candy'); for (let i = 0; i < 12; i++) z.store.dsold.m.g_candy = (z.store.dsold.m.g_candy || 0) + 1;
  ok(k0 === 1 && SR.satK(z, 'g_candy') < 0.6, '同一樣今天賣了 12 個，想買的人少一半以上'); }
// 口碑：定太貴客人嫌貴走掉，口碑下降
const x = S.fresh(); x.owned.cat_grey = S.newPet('cat_grey', 'adult'); x.active = 'cat_grey'; x.coins = 5000; x.inv = { cheese: 10 }; SR.ensure(x); SR.stock(x, 'shelf', 0, 'cheese', 10); SR.setOpen(x, true);
SR.setPrice(x, 'shelf', 0, 9999); const t2 = new Date().setHours(9, 0, 0, 0); x.store.last = t2; SR.tick(x, t2 + 12 * 3600e3);
ok(x.store.rep < 50 && x.store.shelf[0].n >= 6, `定最高價很少人買（剩 ${x.store.shelf[0].n}）、口碑掉到 ${Math.round(x.store.rep)}`);
ok(SR.book(x).v <= 14, `一天的客人有上限（${SR.book(x).v}）`);
// ---------- 喜好、流行、預訂、紀錄 ----------
ok(SR.tagOf('cheese') === 'meal' && SR.tagOf('pudding') === 'sweet' && SR.tagOf('ring') === 'jewel', '每樣東西有類別');
ok(SR.wantRef(x, 'pudding', 'berry') > SR.wantRef(x, 'pudding', 'wheat'), '莓莓喜歡甜點，願意出比較高');
ok(x.store.shelf[0].no > 0 && x.store.log.some((e) => e.e === 'dear'), `嫌貴有記在那一格（${x.store.shelf[0].no} 次）和紀錄裡`);
ok(SR.TAG_NAME[SR.hotTag()] && SR.hotTag() === SR.hotTag(), '今天流行的類別固定');
const po = S.fresh();  po.owned.cat_grey = S.newPet('cat_grey', 'adult');  po.coins = 0;  po.market = { rep: 0 }; WD.ensure(po); SR.ensure(po);
const ord = SR.makeOrder(po, Date.now());
ok(ord && SR.orderPool(po).some((o) => o.k === ord.k) && ord.price >= SR.orderPrice(po, ord.k) * ord.n && ord.fame > 0, `預訂 ${ord.k}×${ord.n} 付 ${ord.price}、名聲 +${ord.fame}`);
ok(!SR.fillOrder(po, ord.id), '東西不夠不能交');
po.inv[ord.k] = ord.n; const rep0 = po.market.rep, got = SR.fillOrder(po, ord.id);
ok((got.price || got) === ord.price && po.coins >= ord.price && !po.store.orders.length && po.store.sold[ord.k].n === ord.n, '交貨收錢、記在銷售裡');
ok(po.market.rep === rep0 + ord.fame, `交貨加牧場名聲（${rep0} → ${po.market.rep}）`);
for (let i = 0; i < 6; i++) SR.makeOrder(po, Date.now());
ok(po.store.orders.length === SR.ORDER_MAX && new Set(po.store.orders.map((o) => o.k)).size === SR.ORDER_MAX, `最多同時 ${SR.ORDER_MAX} 張、不會重複要同一樣`);
po.store.open = false; po.store.last = Date.now(); const ids = po.store.orders.map((o) => o.id); SR.tick(po, Date.now() + 13 * 3600e3);
ok(!po.store.orders.some((o) => ids.includes(o.id)) && po.store.log.some((e) => e.e === 'lapsed'), '預訂過時就取消');
{ const q = S.fresh(); q.owned.cat_grey = S.newPet('cat_grey', 'adult'); q.market = { rep: 0 }; WD.ensure(q); SR.ensure(q); q.store.last = Date.now(); SR.tick(q, Date.now() + 12 * 3600e3);
  ok(q.store.orders.length > 0 && !q.store.open, `沒開店也會有人來預訂（12 小時 ${q.store.orders.length} 張）`); }
{ const q = S.fresh(); q.store = { order: { who: 'berry', k: 'milk', n: 1, price: 60, until: Date.now() + 3600e3 } }; SR.ensure(q);
  ok(q.store.orders.length === 1 && q.store.orders[0].id && !('order' in q.store), '舊存檔的單張預訂搬進清單'); }
ok(Object.values(s.store.sold).reduce((t, v) => t + v.n, 0) > 0, '結帳的東西有記銷售');
// ---------- 熟客 ----------
const rg = S.fresh(); rg.owned.cat_grey = S.newPet('cat_grey', 'adult'); rg.coins = 0; SR.ensure(rg);
const mk = () => ({ id: Math.random().toString(36), who: 'berry', items: [{ k: 'pudding', price: 100, w: 'shelf', cost: 40, fav: true }], at: Date.now() });
for (let i = 0; i < SR.REGULAR; i++) { const c = mk(); rg.store.q.push(c); SR.checkout(rg, c.id); }
ok(SR.isRegular(rg, 'berry') && rg.store.folk.berry.fav === SR.REGULAR, '買滿喜歡的東西變熟客');
const c2 = mk(); rg.store.q.push(c2); const before = rg.coins; const got2 = SR.checkout(rg, c2.id);
ok(got2 === 110, `熟客給一成小費（${got2}）`);
// ---------- 稽核補的 ----------
const n0 = S.fresh(); n0.owned.cat_grey = S.newPet('cat_grey', 'adult'); n0.coins = 500; SR.ensure(n0); n0.store.last = Date.now() - 20 * 3600e3;
SR.tick(n0); ok(!n0.store.open && n0.coins === 500, '新開的小舖預設休息，不會偷扣店租');
n0.inv = { cheese: 1 }; SR.stock(n0, 'shelf', 0, 'cheese', 1); SR.setOpen(n0, true); n0.store.last = Date.now();
n0.store.shelf[0] = null; const so = SR.tick(n0, Date.now() + 5 * 60000); ok(so.soldOut && !n0.store.open && so.changed, '架上空了自動休息');
n0.inv = { cheese: 2 }; SR.stock(n0, 'shelf', 0, 'cheese', 1); SR.setPrice(n0, 'shelf', 0, 120); SR.unstock(n0, 'shelf', 0); SR.stock(n0, 'shelf', 1, 'cheese', 1);
ok(n0.store.shelf[1].price === 120, '同一樣東西再上架沿用上次定的價');
n0.owned.shiba = S.newPet('shiba', 'adult'); SR.setStaff(n0, 'shiba'); n0.active = 'shiba'; ok(!SR.staffOf(n0), '帶出門的不能同時當店員');
n0.active = 'cat_grey'; ok(SR.staffLv(n0, 'shiba') === 1 && SR.staffOf(n0), '新店員 Lv1');
n0.store.xp.shiba = SR.STAFF_XP[3]; ok(SR.staffLv(n0, 'shiba') === 4 && SR.dayCap(n0) === 10 + Math.floor(n0.store.rep / 12) + 2, 'Lv4 店員一天多 2 位客人');
{ const t0 = Date.now(), c = { id: 'x', who: 'berry', at: t0, items: [{ k: 'cheese', w: 'shelf', price: 100, cost: 0 }] };
  n0.store.q = [c]; n0.store.open = true; n0.store.last = t0; n0.store.shelf[0] = { k: 'cheese', n: 5, price: 100 }; const c0 = n0.coins;
  SR.tick(n0, t0 + SR.STAFF_WAIT + 60e3); ok(!n0.store.q.includes(c) && n0.coins > c0, '有店員：客人等一下就幫忙結帳，不會走掉'); }
ok(SR.hourRate(new Date().setHours(12, 0)) > SR.hourRate(new Date().setHours(15, 0)) && SR.hourRate(new Date().setHours(3, 0)) < 0.5, '中午人多、半夜幾乎沒人');
console.log('PROBLEMS', problems);

// ---------- 批發商品 ----------
{ const g = S.fresh(); g.coins = 5000; SR.ensure(g);
  const w = SR.wholesale(g, 'g_soda'); ok(SR.buyBox(g, 'g_soda') && g.store.wh.g_soda.n === 20 && g.coins === 5000 - w * 20, '進一箱汽水 20 瓶');
  ok(!SR.buyBox(g, 'g_pencil'), '沒有文具區執照不能進鉛筆');
  ok(SR.stock(g, 'shelf', 0, 'g_soda', 10) === 10 && g.store.wh.g_soda.n === 10, '從倉庫上架');
  ok(SR.stockable(g, 'shelf').includes('g_soda'), '倉庫的東西可以上架');
  SR.unstock(g, 'shelf', 0); ok(g.store.wh.g_soda.n === 20 && !g.inv.g_soda, '收回倉庫，不是背包');
  const m = SR.mkt('g_soda'); ok(m.price > 0 && m.cost > 0 && m.cost < m.price * 1.2, `行情 ${m.price}、進價 ${m.cost}`);
  ok(SR.mkt('g_soda').price === SR.mkt('g_soda').price, '同一天行情一樣');
  let hot = 0; for (let d = 0; d < 60; d++) if (SR.trendAt(d).hot) hot++; ok(hot > 20 && hot < 40, `兩個月約一半的日子有東西在紅（${hot}）`);
  ok(SR.news(g).length > 0, '日報有消息');
  const july = new Date(2026, 6, 15).getTime(), jan = new Date(2026, 0, 15).getTime();
  ok(SR.seasonK('g_popsicle', july) > 1 && SR.seasonK('g_popsicle', jan) < 1, '冰棒夏天好賣、冬天不好賣'); }
