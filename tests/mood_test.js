// 心情：分段加成、摸摸會膩、陪玩隨時能玩但越頻繁加越少：node tests/mood_test.js
const path = require('path');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'state.js']) require(path.join(EXT, f));
const S = WEBPET_STATE, HM = WEBPET_HOME;
let problems = 0;
const ok = (c, m) => { if (!c) { problems++; console.log('✗', m); } else console.log('✓', m); };
const s = S.fresh(); s.owned.cat_grey = S.newPet('cat_grey', 'adult'); s.active = 'cat_grey';
const p = s.owned.cat_grey;
const at = (m) => { p.needs.mood = m; return S.moodTier(s).k; };
ok(at(85) === 'happy' && at(70) === 'happy' && at(69) === 'ok' && at(40) === 'ok' && at(39) === 'sad' && at(19) === 'gloomy', '四段：70／40／20');
p.needs.mood = 90; const kHappy = S.skillK(s); p.needs.mood = 50; const kOk = S.skillK(s); p.needs.mood = 10; const kLow = S.skillK(s);
ok(kHappy > kOk && kOk > kLow && kOk === 1, '開心的技能比較有效、低落打折');
ok(S.moodTier(s).earn < 1 && (p.needs.mood = 80, S.moodTier(s).earn > 1), '陪伴收入跟著心情');
// 摸摸會膩
p.needs.mood = 0; delete p.rubbed;
const t0 = 1e12, gains = [];
for (let i = 0; i < 30; i++) gains.push(S.rubMood(p, 2, t0 + i * 1000));
ok(gains[0] === 2 && gains[29] < gains[0] * 0.4, `連續摸越加越少（${gains[0]} → ${gains[29].toFixed(2)}）`);
ok(S.rubMood(p, 2, t0 + 3 * 3600e3) > 1.8, '放著幾小時就恢復');
// 陪玩
p.needs.mood = 20; p.needs.energy = 80; delete p.playedAt;
const a = HM.play(s, 'cat_grey');
ok(a.ok && a.gain === 18 && a.max, '第一次玩滿 +18');
ok(HM.play(s, 'cat_grey').tired, '一分鐘內連按不算');
p.playedAt = Date.now() - 5 * 60000; const b = HM.play(s, 'cat_grey');
ok(b.ok && b.gain >= 3 && b.gain < 18 && !b.max, `5 分鐘後還能玩，但只加 ${b.gain}`);
p.playedAt = Date.now() - 31 * 60000; ok(HM.play(s, 'cat_grey').gain === 18, '隔 30 分鐘又玩滿');
p.playedAt = 0; p.needs.energy = 5; ok(HM.play(s, 'cat_grey').sleepy, '太睏玩不動');
// 在家的只會餓
{
  const t = S.fresh(); t.owned.cat_grey = S.newPet('cat_grey', 'adult'); t.owned.cow = S.newPet('cow', 'adult'); t.active = 'cat_grey';
  const h = t.owned.cow.needs; h.clean = 60; h.mood = 60; h.energy = 30; h.hunger = 90;
  t.last = Date.now() - 10 * 3600e3; S.decay(t);
  ok(h.clean === 60 && h.mood === 60, '在家的清潔、心情不會掉');
  ok(h.hunger < 90 && h.energy > 30, '在家的會餓、精神會回來');
  ok(t.owned.cat_grey.needs.clean < 90, '放出來的那隻照樣會髒');
  ok(S.moodTier(t, 'cow').k === 'ok', '在家的沒有心情加減');
  h.hunger = 10; h.clean = 5; h.mood = 5; const w = HM.needs(t.owned.cow, HM.atHome(t, 'cow'));
  ok(w.hungry && !w.dirty && !w.sad, '在家的只提醒餓');
  t.owned.cat_grey.needs.hunger = 100; t.inv = {}; let r = HM.careAll(t);
  ok(r.hungry === 1 && r.lack === 'greens' && h.hunger === 10, `沒飼料：說哪種沒了（${r.lack}）`);
  t.inv = { greens: 2, milk: 5 }; r = HM.careAll(t);
  ok(r.n >= 1 && !r.hungry && t.inv.greens === 1, '全部照顧用基本飼料');
}
// 自動餵食器
{
  const t = S.fresh(); t.owned.cat_grey = S.newPet('cat_grey', 'adult'); t.owned.cow = S.newPet('cow', 'adult'); t.active = 'cat_grey';
  t.coins = 5000; t.inv = { greens: 3, carrot: 3 };
  ok(S.buy(t, 'feeder') && !S.buy(t, 'feeder'), '餵食器只買一次');
  t.owned.cow.needs.hunger = 10; t.owned.cat_grey.needs.hunger = 10;
  HM.autoFeed(t);
  ok(t.inv.greens === 1 && t.inv.carrot === 3 && t.owned.cow.needs.hunger > 50, '在家的自己吃基本飼料，最愛的不動');
  ok(t.owned.cat_grey.needs.hunger === 10, '放出來的那隻不會被自動餵');
  t.owned.cow.needs.hunger = 10; t.inv = { feeder: 1 }; ok(HM.autoFeed(t) === 0, '沒飼料就不吃');
  const u = S.fresh(); u.owned.cow = S.newPet('cow', 'adult'); u.owned.cow.needs.hunger = 10; u.inv = { greens: 5 };
  ok(HM.autoFeed(u) === 0, '沒買餵食器不會自己吃');
}
// 親密度
{
  const q = { love: 0 };
  const at = (n) => (q.love = n, S.level(q));
  ok(at(0) === 1 && at(19) === 1 && at(20) === 2 && at(79) === 2 && at(80) === 3 && at(180) === 4, '2 級 20、3 級 80、4 級 180');
  ok(at(99999) === S.LOVE_MAX && S.loveToNext(q).max, '最高 10 級');
  const t = S.fresh(); t.owned.cat_grey = S.newPet('cat_grey', 'adult'); t.active = 'cat_grey';
  for (let i = 0; i < 100; i++) HM.rub(t, 'cat_grey');
  ok(t.owned.cat_grey.love === 10 && S.level(t.owned.cat_grey) === 1, `摸一整天只給 10 點，還是 1 級（${t.owned.cat_grey.love}）`);
  q.love = 180; ok(Math.abs(S.loveBonus(q).earn - 0.09) < 1e-9 && Math.abs(S.loveBonus(q).make - 0.06) < 1e-9, '4 級：陪伴 +9%、做東西快 6%');
}
console.log(problems ? `PROBLEMS ${problems}` : 'mood ok');
process.exit(problems ? 1 : 0);
