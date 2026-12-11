// 牧場系統的邏輯測試（不開瀏覽器）：node tests/world_test.js
// 走一遍整條連動：便便→肥料→種田→收成→烹飪→訂單→名聲升級；樹枝＋礦石→鐵錠→鋤頭→開墾第 7 塊田；小馬賣東西加價
const path = require('path'), assert = require('assert');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'state.js']) require(path.join(EXT, f));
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
// 紅蘿蔔 4 個階段、每階段濕著長 2 小時；肥料 ×1.5 → 每階段 1.4 小時就夠（2.1 > 2）
const p = s.farm.plots[0];
const pass = (h) => { p.last -= h * 3600e3; p.wetUntil -= h * 3600e3; };   // 假裝過了 h 小時
pass(1.4);
ok(W.plotInfo(s, 0).step === 2, '有肥料，1.4 小時就長完第一階段（沒肥料要 2 小時）');
ok(!W.plotInfo(s, 0).wet, '一個階段長完，土就乾了');
pass(1.4);
ok(W.plotInfo(s, 0).step === 2, '沒澆水不會進下一階段');
p.dryMs = 0;   // 上面故意沒澆的那段不算，後面照顧好
for (let k = 0; k < 3; k++) { W.water(s, 0); pass(1.4); }
ok(W.plotInfo(s, 0).ready, '每階段都澆水，四個階段長完可以收成');
const h = W.harvest(s, 0); ok(h && h.item === 'carrot' && s.inv.carrot >= 2, `收成紅蘿蔔 ×${h && h.n}`);
s.inv.tomato = 1;
const salad = W.RECIPES.find((r) => r.id === 'salad');
ok(W.make(s, salad) === 'salad' && s.inv.salad === 1 && s.market.rep === 5, '做沙拉，第一次做名聲 +5');
// 鐵錠 → 鍛造鋤頭（第一階，樹枝＋銅礦）→ 第 7 塊田；鐵鋤頭（第二階）要先有鋤頭
s.inv.ore = 2; s.inv.twig = 3;
ok(W.make(s, W.FORGE.find((r) => r.id === 'ingot')) === 'ingot', '樹枝＋礦石 → 鐵錠');
s.inv.ingot = 3; s.inv.twig = 2; s.market.rep = 999;
ok(!W.canMake(s, W.FORGE.find((r) => r.id === 'hoe2')).ok, '沒有鋤頭不能鍛造鐵鋤頭');
s.inv.twig = 5; s.inv.ore_cu = 2; ok(!ST.buy(s, 'hoe') && W.make(s, W.FORGE.find((r) => r.id === 'hoe')) === 'hoe' && W.tier(s, 'hoe') === 1 && !W.canMake(s, W.FORGE.find((r) => r.id === 'hoe')).ok, '鋤頭商店不賣，用樹枝和銅礦鍛造，只能做一把');
s.inv.twig = 2;
ok(W.make(s, W.FORGE.find((r) => r.id === 'hoe2')) === 'hoe2' && W.tier(s, 'hoe') === 2, '有鋤頭後鍛造鐵鋤頭');
s.coins = 2000; W.buyPlot(s); W.buyPlot(s);
ok(W.buyPlot(s).ok && s.farm.plots.length === 7, '有鋤頭才能開墾第 7 塊田');
{ // 田的鎖：每一階要對應的鋤頭，開墾付小魚乾
  const t = JSON.parse(JSON.stringify(s)); t.gear = {}; t.farm.plots = t.farm.plots.slice(0, 4); t.coins = 0;
  let ps = W.plotState(t); ok(ps.lock?.gear === 'hoe' && !W.buyPlot(t).ok && t.farm.plots.length === 4, '第 5 塊田沒鋤頭是鎖著的');
  t.gear.hoe = 1; ps = W.plotState(t); ok(!ps.lock && ps.poor && ps.cost === 150 && !W.buyPlot(t).ok, '有鋤頭但沒小魚乾：可開但付不起');
  t.coins = 10000; for (let k = 0; k < 4; k++) W.buyPlot(t);
  ps = W.plotState(t); ok(t.farm.plots.length === 8 && ps.lock?.gear === 'hoe2', '第 9 塊要鐵鋤頭');
  t.gear.hoe2 = 1; ps = W.plotState(t);
  ok(W.level(t) >= 3 ? !ps.lock : ps.lock?.lv === 3, '鐵鋤頭還要牧場等級 3');
}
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
// 探索：挖掘 → 原石 → 寶石；鍛造鐵鏟；料理當便當 → 旅行 → 紀念品 → 名聲
const EX = WEBPET_EXPLORE;
const e = EX.ensure(s);
ok(e.energy === 8 && e.grid.length === 35, '每天 8 點體力、7×5 的挖掘場');
ok(!EX.dig(s, 14).ok, '不能直接挖第三層（要從上面挖下去）');
const top = EX.dig(s, 0); ok(top.ok && top.broke && e.grid[0].open, '最上面一層一下就挖開');
ok(EX.diggable(s, 7), '挖開之後下面那格可以挖');
s.gear.scraper = true; const r2 = EX.dig(s, 7); ok(r2.broke, '有鐵鏟，第二層（2 下）一下就開');
s.inv.rough_l = 1; const c = EX.crack(s, 'rough_l'); ok(c && s.inv[c.gem] >= 1 && !s.inv.rough_l, `敲開大原石 → ${ITEMS_name(c.gem)}`);
s.inv.omurice = 1; s.market.rep = Math.max(s.market.rep, 30);
s.owned.giraffe = ST.newPet('giraffe', 'adult');
ok(!EX.canGo(s, 'tw', s.active).ok, '出門中的那隻不能去旅行');
const rep0 = s.market.rep;
ok(EX.go(s, 'tw', 'giraffe', 'omurice').ok && !s.inv.omurice, '長頸鹿帶蛋包飯去台灣環島');
ok(!EX.comeBack(s), '時間還沒到不能打開行李');
s.explore.trip.end = Date.now() - 1;
const back = EX.comeBack(s); ok(back && back.got.length >= 2 && s.market.rep > rep0, `回來帶了 ${back && back.got.length} 個紀念品（貴便當多一個），名聲增加`);
function ITEMS_name(k) { return WEBPET_ITEMS[k]?.name; }
// 裝備階級：全部鍛造（商店不賣）；跳階不行；效果照階級
{ const g = ST.fresh(); W.ensure(g); g.market.rep = 999; g.coins = 9999; g.inv = { ingot: 20, ingot_cu: 20, ingot_ag: 20, ingot_au: 20, bamboo: 10, nugget: 5, twig: 5, ore: 10 };
  ok(!W.canMake(g, W.FORGE.find((r) => r.id === 'rod2')).ok, '沒有竹釣竿不能鍛造好釣竿');
  ok(!W.canMake(g, W.FORGE.find((r) => r.id === 'float2')).ok, '沒有紅白浮標不能做羽毛浮標');
  ok(!ST.buy(g, 'rod1') && W.make(g, W.FORGE.find((r) => r.id === 'rod1')) && W.make(g, W.FORGE.find((r) => r.id === 'rod2')) && W.make(g, W.FORGE.find((r) => r.id === 'rod3')) && W.tier(g, 'rod') === 3, '釣竿：鍛造三階，到第 3 階');
  ok(!W.canMake(g, W.FORGE.find((r) => r.id === 'rod1')).ok, '有高階就不能再做第一階');
  W.make(g, W.FORGE.find((r) => r.id === 'scraper')); W.make(g, W.FORGE.find((r) => r.id === 'drill')); ok(WEBPET_EXPLORE && W.tier(g, 'shovel') === 2, '鏟子第 2 階＝鐵鎬');
  g.gear = { reel: 1 }; ST.repair(g); ok(g.gear.reel2 && !g.gear.reel && W.tier(g, 'reel') === 2, '舊存檔的捲線器變成鐵捲線器');
}
// 工坊排程：鍛造、加工要花時間，一次做一樣，排滿就不能再排
{
  const q = ST.fresh(); W.ensure(q); q.owned.cow = ST.newPet('cow', 'adult'); q.active = 'cow';
  q.inv.twig = 20; q.inv.ore = 10; q.inv.ore_cu = 4;
  const ingot = W.FORGE.find((r) => r.id === 'ingot'), hoe = W.FORGE.find((r) => r.id === 'hoe'), t0 = 1e12;
  ok(W.queue(q, ingot, t0).ok && q.inv.ore === 8 && !q.inv.ingot, '排鐵錠：材料先扣，東西還沒拿到');
  ok(W.queue(q, hoe, t0).ok && W.jobs(q)[1].start === W.jobs(q)[0].done, '第二樣排在第一樣後面');
  ok(!W.canMake(q, hoe).ok && W.canMake(q, hoe).why === '正在做了', '同一件裝備不能排兩次');
  ok(W.queue(q, ingot, t0).full, '牧場 1 級最多排 2 樣');
  ok(W.workTick(q, t0 + W.workTime(ingot) - 1).length === 0, '時間還沒到');
  ok(W.workTick(q, t0 + W.workTime(ingot)).join() === 'ingot' && q.inv.ingot === 1 && W.jobs(q).length === 1, '鐵錠做好了，進背包');
  ok(W.workTick(q, t0 + W.workTime(ingot) + W.workTime(hoe)).join() === 'hoe' && W.tier(q, 'hoe') === 1 && !q.workq, '鋤頭做好了，馬上有效');
  ok(q.workNew.join() === 'ingot,hoe', '記下做好的，等小視窗打開時告訴你');
  { const base = JSON.parse(JSON.stringify(q)), a = JSON.parse(JSON.stringify(q)), b = JSON.parse(JSON.stringify(q));
    W.queue(a, ingot, t0); b.coins += 1; const m = ST.merge3(base, a, b); ok(W.jobs(m).length === 1, '存檔合併時，另一邊沒排的那樣不會被蓋掉'); }
  q.market.rep = W.LEVELS[2]; ok(W.queueCap(q) === 3, '牧場 3 級可以排 3 樣');
  q.last = t0; W.queue(q, ingot, t0); ST.decay(q, t0 + 10 * 60000); ok(q.inv.ingot === 2, '小視窗沒開也會做好（跟著需求一起算）');
}
console.log('PROBLEMS', problems);
process.exit(problems ? 1 : 0);
