// 牧場系統的邏輯測試（不開瀏覽器）：node tests/world_test.js
// 走一遍整條連動：便便→肥料→種田→收成→烹飪→訂單→名聲升級；樹枝＋礦石→鐵錠→鋤頭→開墾第 7 塊田；小馬賣東西加價
const path = require('path'), assert = require('assert');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'state.js']) require(path.join(EXT, f));
const W = WEBPET_WORLD, ST = WEBPET_STATE;
const s = ST.fresh(); W.ensure(s);
s.owned.cow = ST.newPet('cow', 'adult'); s.active = 'cow';
let problems = 0;
const ok = (cond, msg) => { if (!cond) { problems++; console.log('✗', msg); } else console.log('✓', msg); };

ok(W.poopToFertilizer(s) === 2 && s.inv.fertilizer === 2, '乳牛的便便 → 2 份肥料');
s.inv.seed_carrot = 1;
ok(W.plant(s, 0, 'seed_carrot'), '種紅蘿蔔');
ok(!W.plotInfo(s, 0).wet, '剛種是乾的');
W.water(s, 0); ok(W.plotInfo(s, 0).wet, '澆水後是濕的');
ok(W.fertilize(s, 0), '撒肥料');
const p = s.farm.plots[0]; p.last -= 1.4 * 3600e3; // 濕的狀態下過了 1.4 小時，肥料 ×1.5 → 2.1 小時 > 2
ok(W.plotInfo(s, 0).ready, '有肥料，1.4 小時就長好（要 2 小時）');
const h = W.harvest(s, 0); ok(h && h.item === 'carrot' && s.inv.carrot >= 2, `收成紅蘿蔔 ×${h && h.n}`);
s.inv.tomato = 1;
const salad = W.RECIPES.find((r) => r.id === 'salad');
ok(W.make(s, salad) === 'salad' && s.inv.salad === 1 && s.market.rep === 5, '做沙拉，第一次做名聲 +5');
// 鍛造整條：鐵錠 → 鋤頭 → 第 7 塊田
s.inv.ore = 2; s.inv.twig = 3;
ok(W.make(s, W.FORGE.find((r) => r.id === 'ingot')) === 'ingot', '樹枝＋礦石 → 鐵錠');
ok(W.make(s, W.FORGE.find((r) => r.id === 'hoe')) === 'hoe' && s.gear.hoe, '鐵錠＋樹枝 → 鋤頭（一直有效）');
s.coins = 2000; W.buyPlot(s); W.buyPlot(s);
ok(W.buyPlot(s).ok && s.farm.plots.length === 7, '有鋤頭才能開墾第 7 塊田');
// 訂單
const o = W.orders(s); ok(o.length === 3, '每天 3 張訂單');
const first = o[0]; s.inv[first.item] = first.qty + 1; if (first.item === 'fish') s.inv.fish = first.qty;
const c0 = s.coins, r0 = s.market.rep, d = W.deliver(s, first.id);
ok(d && s.coins - c0 >= first.reward && s.market.rep - r0 === first.rep, `交訂單（${first.who}要 ${first.item}）拿小魚乾和名聲`);
s.market.rep = 89; s.market.day = ''; const lv0 = W.level(s); s.market.rep = 90;
ok(W.level(s) === lv0 + 1, '名聲到 90 升等級 3');
// 小馬載貨
s.owned.horse = ST.newPet('horse', 'adult'); s.active = 'horse'; s.inv.wool = 1;
const base = W.priceOf(s, 'wool'); s.active = 'cow'; const noCart = W.priceOf(s, 'wool');
ok(base > noCart, `小馬出門賣羊毛比較貴（${base} > ${noCart}）`);
console.log('PROBLEMS', problems);
process.exit(problems ? 1 : 0);
