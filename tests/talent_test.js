// 動物專長：顧店、挖礦、旅行；補體力
const assert = require('assert');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['shop', 'pets', 'world', 'state', 'store', 'explore']) require(`../extension/${f}.js`);
const S = globalThis.WEBPET_STATE, SR = globalThis.WEBPET_STORE, EX = globalThis.WEBPET_EXPLORE, WD = globalThis.WEBPET_WORLD;
const ready = globalThis.WEBPET_READY;
const K = globalThis.WEBPET_SKILLS;
for (const id of ready) assert.ok(K[id] && ['make', 'boost', 'util', 'fun'].includes(K[id].type) && K[id].where, `${id} 有一個技能和分類`);
assert.equal(new Set(ready.map((id) => K[id].id)).size, ready.length, '技能不重複');
const s = S.fresh(); s.owned.capy = S.newPet('capy', 'adult'); s.owned.shiba = S.newPet('shiba', 'adult'); s.active = 'capy';
EX.ensure(s);
// 補體力
s.inv.pudding = 2; s.inv.stamina = 1; s.inv.onsenegg = 1;
const e0 = EX.ensure(s).energy;
assert.equal(EX.eat(s, 'stamina'), 4); assert.equal(EX.eat(s, 'onsenegg'), 3);
const pd = EX.eat(s, 'pudding'); assert.ok(pd >= 2 && pd <= 5, `布丁補 ${pd}`);
assert.equal(EX.ensure(s).energy, e0 + 7 + pd);
assert.equal(EX.eat(s, 'carrot'), 0, '生紅蘿蔔不能補');
assert.deepEqual(EX.foods(s), ['pudding']);
// 礦工靴：上限 +2／+4／+6
const m0 = EX.maxEnergy(s); s.gear = { boots1: 1 }; assert.equal(EX.maxEnergy(s), m0 + 2); s.gear.boots3 = 1; assert.equal(EX.maxEnergy(s), m0 + 6);
assert.ok(WD.GEAR.boots && WD.CHAIN_OF.boots2[1] === 2, '礦工靴可以鍛造升級');
// 店員專長：小馬進貨便宜、三花小費兩倍
const z = S.fresh(); z.owned.horse = S.newPet('horse', 'adult'); z.owned.cat_grey = S.newPet('cat_grey', 'adult'); z.active = 'cat_grey'; SR.ensure(z);
z.owned.cat_calico = S.newPet('cat_calico', 'adult'); const r0 = SR.rate(z); SR.setStaff(z, 'cat_calico'); assert.ok(SR.rate(z) > r0, '三花顧店客人變多');
// 旅行專長
assert.ok(EX.TRIP_PERK.husky && !EX.PERKS.rabbit);
console.log('talent ok');
