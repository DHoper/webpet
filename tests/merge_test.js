// 存檔合併（不開瀏覽器）：node tests/merge_test.js
// 這個分頁有還沒寫出去的變更時，別的分頁或小視窗剛好寫了存檔：兩邊的變更都要留下
const path = require('path');
const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'state.js']) require(path.join(EXT, f));
const S = WEBPET_STATE;
let problems = 0;
const ok = (cond, msg) => { if (!cond) { problems++; console.log('✗', msg); } else console.log('✓', msg); };
const clone = (o) => JSON.parse(JSON.stringify(o));

const base = S.fresh(); base.owned.cat_grey = S.newPet('cat_grey', 'adult'); base.active = 'cat_grey'; base.coins = 100; base.inv = { can: 1 };
const mine = clone(base), theirs = clone(base);
mine.coins += 10; mine.stats.minutes += 1; mine.last = base.last + 60000; mine.owned.cat_grey.growth += 1;
theirs.coins -= 50; theirs.inv.can = 3; theirs.inv.fish = 2; theirs.todos = [{ id: 1, text: '買牛奶', done: 0 }]; theirs.last = base.last + 30000;
const m = S.merge3(base, mine, theirs);
ok(m.coins === 60, `小魚乾兩邊的增減都算（${m.coins}）`);
ok(m.stats.minutes === 1 && m.owned.cat_grey.growth === 1, '這邊的陪伴時間、成長留下');
ok(m.inv.can === 3 && m.inv.fish === 2 && m.todos.length === 1, '別人那邊的背包、待辦留下');
ok(m.last === mine.last, '時間取比較晚的');

// incoming：沒有待寫的就直接換成別人的
S.setSynced(base);
let r = S.incoming(clone(base), theirs);
ok(r.s === theirs && !r.dirty, '沒有待寫的變更：直接用別人的');
// 有待寫的：合併，而且要再寫出去
S.setSynced(base); S.save(mine);
r = S.incoming(mine, theirs);
ok(r.dirty && r.s.coins === 60 && r.s.inv.fish === 2, '有待寫的變更：合併後再寫出去');
ok(!S.hasPending(), '合併後原本排定的寫入取消');
console.log('PROBLEMS', problems);
