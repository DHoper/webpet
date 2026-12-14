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
console.log(problems ? `PROBLEMS ${problems}` : 'mood ok');
process.exit(problems ? 1 : 0);
