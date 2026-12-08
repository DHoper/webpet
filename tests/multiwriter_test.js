// 兩個地方（小視窗、網頁分頁、背景）同時改存檔：彼此的變更都要留下來：node tests/multiwriter_test.js
const path = require('path'), fs = require('fs'), vm = require('vm');
const EXT = path.join(__dirname, '..', 'extension');
const disk = {};
const clone = (v) => v === undefined ? v : JSON.parse(JSON.stringify(v));
function context() {
  const chrome = { storage: { local: {
    get: async (k) => ({ [k]: clone(disk[k]) }),
    set: async (o) => { for (const [k, v] of Object.entries(o)) disk[k] = clone(v); },
  } } };
  const ctx = { chrome, console, setTimeout, clearTimeout, Date, Math, JSON, Promise };
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'store.js', 'state.js']) vm.runInContext(fs.readFileSync(path.join(EXT, f), 'utf8'), ctx, { filename: f });
  return ctx.WEBPET_STATE;
}
let problems = 0;
const ok = (c, m) => { if (!c) { problems++; console.log('✗', m); } else console.log('✓', m); };

(async () => {
  const A = context(), B = context();
  const s0 = A.fresh(); s0.owned.cat_grey = A.newPet('cat_grey', 'adult'); s0.active = 'cat_grey'; s0.coins = 1000; s0.inv = { cheese: 5 };
  disk[A.KEY] = clone(s0);
  const a = await A.load(), b = await B.load();
  // 兩邊各自改，還沒收到對方的
  a.coins -= 200; a.inv.milk = 3; a.store = a.store || {}; await A.save(a, true);
  b.coins += 50; b.inv.cheese = 9; await B.save(b, true);
  const d = disk[A.KEY];
  ok(d.coins === 850, `小魚乾兩邊的增減都算到（${d.coins}，應該 850）`);
  ok(d.inv.milk === 3 && d.inv.cheese === 9, `兩邊放進背包的都在（牛奶 ${d.inv.milk}、起司 ${d.inv.cheese}）`);
  ok(b.coins === 850 && b.inv.milk === 3, '後寫的那邊手上的存檔也換成合併後的');
  // 小舖：一邊按休息，另一邊（背景）用舊的營業中寫回
  const S1 = context(), S2 = context();
  const x = await S1.load(), y = await S2.load();
  y.store = { ...(y.store || {}), open: true }; await S2.save(y, true);
  const x2 = await S1.load(); x2.store.open = false; await S1.save(x2, true);
  y.coins += 1; await S2.save(y, true);
  ok(disk[A.KEY].store.open === false, '按了休息之後，另一邊拿舊的存檔寫回也不會變回營業中');
  // 沒衝突：照常寫
  const z = await A.load(); z.coins = 42; await A.save(z, true);
  ok(disk[A.KEY].coins === 42, '沒人插手時直接寫');
  console.log(problems ? `\n${problems} 個問題` : '\n全部通過');
  process.exit(problems ? 1 : 0);
})();
