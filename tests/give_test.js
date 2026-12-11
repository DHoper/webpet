// 背包的東西拿給任何一隻（不開瀏覽器）：node tests/give_test.js
const path = require('path');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'state.js']) require(path.join(EXT, f));
const S = WEBPET_STATE, HM = WEBPET_HOME;
let problems = 0;
const ok = (c, m) => { if (!c) { problems++; console.log('✗', m); } else console.log('✓', m); };
const s = S.fresh();
for (const [i, g] of [['persian', 'adult'], ['cat_grey', 'baby'], ['cow', 'adult'], ['rabbit', 'adult']]) s.owned[i] = S.newPet(i, g);
s.active = 'persian'; s.inv = { milk: 2, omurice: 1, growmilk: 1, carrot: 1 };
s.owned.cat_grey.needs.hunger = 30; s.owned.cow.needs.hunger = 98;
ok(HM.useOn(s, 'cat_grey', 'milk').fav === false && s.inv.milk === 1 && s.owned.cat_grey.needs.hunger === 50, '沒帶出門的寶寶也能喝牛奶');
ok(HM.useOn(s, 'cow', 'milk').why === '吃不下了' && s.inv.milk === 1, '吃飽的不給、不扣');
ok(HM.useOn(s, 'rabbit', 'omurice').why === '不吃這個', '兔子不吃蛋包飯');
ok(HM.useOn(s, 'persian', 'growmilk').why === '已經長大了', '成長奶瓶只給寶寶');
const gm = HM.useOn(s, 'cat_grey', 'growmilk'); ok(gm?.grew, '寶寶喝成長奶瓶');
ok(HM.useOn(s, 'rabbit', 'carrot') && !s.inv.carrot, '兔子吃紅蘿蔔，用掉');
// 料理吃一個少一個（以前價格 0 的料理吃不完）
s.inv.omurice = 1; s.owned.persian.needs.hunger = 10;
S.feed(s, 'omurice');
ok(!s.inv.omurice, '在網頁上餵料理也會用掉');
// 飼料也要買：背包有才餵得了，餵一次少一包
s.owned.persian.needs.hunger = 10; delete s.inv.kibble; ok(S.feed(s, 'kibble') === null, '沒有飼料就餵不了');
s.inv.kibble = 2; S.feed(s, 'kibble'); ok(s.inv.kibble === 1, '飼料餵一次少一包');
ok(globalThis.WEBPET_ITEMS.kibble.price > 0 && globalThis.WEBPET_ITEMS.greens.price > 0 && globalThis.WEBPET_ITEMS.fishfood.price > 0, '飼料、牧草、魚飼料都要錢');
{ const t = S.repair(S.fresh()); ok(t.paidFood === 1 && !t.inv.kibble && !t.inv.greens, '新存檔（還沒有動物）不補'); const old = JSON.parse(JSON.stringify(s)); delete old.paidFood; delete old.inv.kibble; delete old.inv.greens;
  const n = S.repair(old); if (n) ok(n.inv.kibble >= 30 && n.inv.greens >= 30, '舊存檔補一包基本食物'); }
console.log('PROBLEMS', problems);
{ // 吃飽了就吃不下：不能一直餵來拿小魚乾、親密度
  const p = S.pet(s); p.needs.hunger = 99; const c0 = s.coins, l0 = p.love, f0 = s.stats.feeds;
  const r = S.feed(s, 'kibble');
  if (!(r && r.full && s.coins === c0 && p.love === l0 && s.stats.feeds === f0)) { console.log('✗ 吃飽還能一直餵'); process.exitCode = 1; } else console.log('✓ 吃飽了吃不下');
}
