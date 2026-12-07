// 待辦：一次性（期限）和重複（每天／平日／每週／每月）
const assert = require('assert');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['shop', 'pets', 'world', 'state']) require(`../extension/${f}.js`);
const S = globalThis.WEBPET_STATE;
const s = S.fresh();
const d = S.addTodo(s, '喝水', { rep: 'day' });
assert.equal(d.due, '');
assert.ok(S.completeTodo(s, d.id));
assert.ok(S.todoDone(d));
assert.ok(!S.completeTodo(s, d.id), '同一天不能再勾');
const tomorrow = new Date(Date.now() + 864e5);
assert.ok(!S.todoDone(d, tomorrow), '隔天回到沒做');
assert.ok(S.undoTodo(s, d.id) && !S.todoDone(d) && d.n === 0);
// 平日：週六不算該做
const wd = S.addTodo(s, '背單字', { rep: 'wd' });
const sat = new Date(2026, 11, 5, 10), mon = new Date(2026, 11, 7, 10);
assert.ok(!S.todoDue(wd, sat)); assert.ok(S.todoDue(wd, mon));
// 每週：同一週（週一開始）算同一期
assert.equal(S.periodOf('week', new Date(2026, 11, 7)), S.periodOf('week', new Date(2026, 11, 13)));
assert.notEqual(S.periodOf('week', new Date(2026, 11, 13)), S.periodOf('week', new Date(2026, 11, 14)));
assert.equal(S.periodOf('month', new Date(2026, 11, 31)), '2026-12');
// 期限：今天／本週（到週日）／本月（最後一天）
assert.equal(S.dueOf('week', new Date(2026, 11, 7)), '2026-12-13');
assert.equal(S.dueOf('week', new Date(2026, 11, 13)), '2026-12-13');
assert.equal(S.dueOf('month', new Date(2026, 1, 3)), '2026-02-28');
const o = S.addTodo(s, '交報告', { due: 'today' });
assert.ok(S.todoDue(o)); assert.ok(S.completeTodo(s, o.id)); assert.ok(o.done);
const later = S.addTodo(s, '整理', { due: 'month' });
assert.ok(!S.todoDue(later, new Date(2026, 11, 1)) || later.due <= '2026-12-01');
// 改成重複：期限清掉
S.editTodo(s, later.id, { rep: 'week' }); assert.equal(later.due, ''); assert.equal(later.rep, 'week');
// 清掉做完的不會清掉重複的
S.clearDone(s); assert.ok(s.todos.some((t) => t.rep)); assert.ok(!s.todos.some((t) => t.id === o.id));
// 舊存檔的待辦（沒有 rep/due）照樣能用
const old = { id: 1, text: '舊的', done: 0, at: 1 }; s.todos.push(old);
assert.ok(!S.todoDue(old)); assert.ok(S.completeTodo(s, old.id));
// 提醒小點
const s2 = S.fresh(); S.addTodo(s2, 'x', { due: 'today' }); assert.ok(S.alerts(s2).todo);
console.log('todo ok');
