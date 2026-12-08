// 花錢的地方（不開瀏覽器）：node tests/sinks_test.js
const path = require('path');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'state.js']) require(path.join(EXT, f));
const S = WEBPET_STATE;
let problems = 0;
const ok = (c, m) => { if (!c) { problems++; console.log('✗', m); } else console.log('✓', m); };
const s = S.fresh(); s.owned.cat_calico = S.newPet('cat_calico', 'adult'); s.owned.shiba = S.newPet('shiba', 'adult'); s.active = 'cat_calico'; s.coins = 20000;
ok(S.skillBoost(s, 2) === 2, '1 級：招財 ×2');
for (let i = 0; i < 4; i++) S.upgradeSkill(s, 'cat_calico');
ok(S.skillLv(s) === 5 && Math.abs(S.skillBoost(s, 2) - 2.4) < 1e-9, '5 級：招財 ×2.4');
ok(!S.upgradeSkill(s, 'cat_calico'), '5 級不能再升');
ok(s.coins === 20000 - 19800 + 80 + 400, `升滿花 19,800（加兩個成就獎勵）：剩 ${s.coins}`);
const baby = S.fresh(); baby.owned.cat_grey = S.newPet('cat_grey', 'baby'); baby.active = 'cat_grey'; baby.coins = 9999;
ok(!S.upgradeSkill(baby, 'cat_grey'), '寶寶不能升級技能');
// 花色：第一次免費，之後 400
const g = S.fresh(); g.owned.cat_grey = S.newPet('cat_grey', 'adult'); g.active = 'cat_grey'; g.coins = 1600;
ok(S.ownsColour(g.owned.cat_grey, 'grey') && !S.ownsColour(g.owned.cat_grey, 'orange'), '一開始只有自己的花色');
ok(S.buyColour(g, 'cat_grey', 'orange') && g.coins === 1600, '第一次換免費');
ok(S.buyColour(g, 'cat_grey', 'black') && g.coins === 100, '第二個花色 1500');
ok(!S.buyColour(g, 'cat_grey', 'white'), '錢不夠買不了');
// 分享裝飾：預設的免費，其他要買；舊存檔在用的算你的
const d = S.fresh(); d.coins = 2200; d.shareDeco = { bg: 'night', frame: 'ink', stickers: ['crown'] };
ok(S.ownsDeco(d, 'bg', 'night') && S.ownsDeco(d, 'st', 'crown'), '舊存檔已經在用的裝飾保留');
ok(S.ownsDeco(d, 'bg', 'meadow') && !S.ownsDeco(d, 'bg', 'beach'), '草地免費、海邊要買');
ok(S.buyDeco(d, 'bg', 'beach') && d.coins === 200 && S.ownsDeco(d, 'bg', 'beach'), '買海邊背景 2000');
console.log('PROBLEMS', problems);
