// 共用存檔：每隻動物的需求與成長、小魚乾、背包、成就、簽到、待辦、番茄鐘。
// 網頁上的寵物（content script）、小視窗、小屋頁面都載入這支，存在 chrome.storage.local 的 webpet_state。
(() => {
  const CAT = globalThis.WEBPET_CATALOG;
  const ITEMS = globalThis.WEBPET_ITEMS;
  const EARN = globalThis.WEBPET_EARN;
  const ACH = globalThis.WEBPET_ACHIEVEMENTS;
  const KEY = 'webpet_state';
  const today = () => new Date().toLocaleDateString('sv'); // 2026-11-27

  const clamp = (v) => Math.max(0, Math.min(100, v));

  function newPet(id, stage = 'baby') {
    const spec = CAT[id];
    return {
      colour: spec?.colours ? Object.keys(spec.colours)[0] : null,
      stage, growth: 0, born: Date.now(), nick: '',
      needs: { hunger: 80, clean: 90, mood: 75, energy: 85 },
      sleeping: false, love: 0,
    };
  }

  function fresh() {
    // 一開始沒有動物：第一次打開小視窗時挑一隻免費寶寶（choose）
    return {
      v: 2, coins: 50, active: null, owned: {},
      inv: { can: 1, treat: 2 }, placed: [], poops: [], poopDue: 0,
      eggs: [], loot: [], special: {},
      stats: { pets: 0, feeds: 0, favs: 0, baths: 0, cleans: 0, throws: 0, hides: 0, platforms: 0, pounces: 0, drinks: 0, watches: 0, nights: 0, minutes: 0,
               grown: 0, earned: 0, hatched: 0, milks: 0, shears: 0, fetches: 0, raceWins: 0, pomos: 0, todos: 0, streak: 0 },
      ach: {}, checkin: { last: '', streak: 0 }, todosRewardDay: '', todosRewarded: 0,
      todos: [], pomo: { mode: 'idle', endsAt: 0, focus: 25, brk: 5, round: 0 },
      remind: { water: 60, stand: 50, on: false },
      last: Date.now(), log: [],
    };
  }

  async function load() {
    const r = await chrome.storage.local.get(KEY);
    let s = r[KEY];
    if (!s || s.v !== 2) s = fresh();
    const base = fresh();
    s.stats = { ...base.stats, ...s.stats };
    s.pomo = { ...base.pomo, ...s.pomo };
    s.remind = { ...base.remind, ...s.remind };
    for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
    if (!s.owned[s.active]) s.active = Object.keys(s.owned)[0] || null;
    return s;
  }

  let saveT = 0;
  function save(s, now = false) {
    s.last = s.last || Date.now();
    clearTimeout(saveT);
    const go = () => chrome.storage.local.set({ [KEY]: s });
    if (now) return go();
    saveT = setTimeout(go, 250);
  }

  function pet(s, id = s.active) { return s.owned[id]; }

  // 需求隨時間下降（離線最多算 12 小時）；夜行性的動物白天睡比較多
  function decay(s, now = Date.now()) {
    const h = Math.min(12, (now - (s.last || now)) / 3.6e6);
    s.last = now;
    if (h <= 0) return;
    for (const [id, p] of Object.entries(s.owned)) {
      const active = id === s.active;
      const f = active ? 1 : 0.35; // 沒帶出門的動物需求降得慢
      const n = p.needs;
      n.hunger = clamp(n.hunger - 6 * h * f);
      n.clean = clamp(n.clean - (3 + (active ? s.poops.length * 2 : 0)) * h * f);
      n.mood = clamp(n.mood - (4 + (n.hunger < 25 ? 4 : 0)) * h * f);
      n.energy = clamp(n.energy + (p.sleeping || !active ? 22 : -5) * h);
    }
  }

  function earn(s, n, why, hooks) {
    if (!n) return;
    s.coins += n;
    s.stats.earned += n;
    hooks?.coins?.(n, why);
    checkAch(s, hooks);
  }

  function spend(s, n) {
    if (s.coins < n) return false;
    s.coins -= n;
    return true;
  }

  function bump(s, stat, n = 1, hooks) {
    s.stats[stat] = (s.stats[stat] || 0) + n;
    checkAch(s, hooks);
  }

  function checkAch(s, hooks) {
    for (const a of ACH) {
      if (s.ach[a.id] || a.later) continue;
      if (a.test(s.stats, s)) {
        s.ach[a.id] = Date.now();
        s.coins += EARN.achievement; s.stats.earned += EARN.achievement;
        hooks?.achievement?.(a);
      }
    }
  }

  // 成長：寶寶累積到 spec.grow 就長大
  function grow(s, n, hooks, id = s.active) {
    const p = s.owned[id];
    if (!p || p.stage !== 'baby') return false;
    p.growth += n;
    if (p.growth >= (CAT[id]?.grow || 300)) {
      p.stage = 'adult';
      s.stats.grown += 1;
      earn(s, EARN.grow, 'grow', hooks);
      hooks?.grew?.(id);
      checkAch(s, hooks);
      return true;
    }
    return false;
  }

  function feed(s, food, hooks) {
    const p = pet(s);
    const spec = CAT[s.active];
    const it = ITEMS[food];
    if (!it || it.kind !== 'food') return null;
    if (it.price > 0) {
      if (!s.inv[food]) return null;
      s.inv[food] -= 1;
    }
    const fav = spec.fav === food;
    p.needs.hunger = clamp(p.needs.hunger + it.hunger);
    p.needs.mood = clamp(p.needs.mood + it.mood * (fav ? 2 : 1));
    p.love += fav ? 6 : 2;
    s.poopDue = Date.now() + (3 + Math.random() * 6) * 60000;
    bump(s, 'feeds', 1, hooks);
    if (fav) bump(s, 'favs', 1, hooks);
    earn(s, EARN.feed, 'feed', hooks);
    grow(s, it.growth * (fav ? 1.5 : 1), hooks);
    return { fav };
  }

  function buy(s, item, qty = 1) {
    const it = ITEMS[item];
    if (!it || !it.price) return false;
    if (!spend(s, it.price * qty)) return false;
    s.inv[item] = (s.inv[item] || 0) + qty;
    return true;
  }

  function sell(s, item, qty = 1, hooks) {
    const it = ITEMS[item];
    if (!it || it.kind !== 'loot' || (s.inv[item] || 0) < qty) return false;
    s.inv[item] -= qty;
    earn(s, it.sell * qty, 'sell', hooks);
    return true;
  }

  function adopt(s, id, hooks) {
    if (s.owned[id] || !CAT[id] || !(globalThis.WEBPET_READY || []).includes(id)) return false;
    if (!spend(s, CAT[id].price)) return false;
    s.owned[id] = newPet(id);
    if (!s.active) s.active = id;
    checkAch(s, hooks);
    return true;
  }

  // 每日簽到：第一次打開時自動簽到
  function checkin(s, hooks) {
    const d = today();
    if (s.checkin.last === d) return 0;
    const y = new Date(Date.now() - 864e5).toLocaleDateString('sv');
    s.checkin.streak = s.checkin.last === y ? s.checkin.streak + 1 : 1;
    s.checkin.last = d;
    s.stats.streak = Math.max(s.stats.streak, s.checkin.streak);
    const bonus = EARN.checkin + Math.min(50, (s.checkin.streak - 1) * EARN.checkinStreak);
    earn(s, bonus, 'checkin', hooks);
    return bonus;
  }

  function completeTodo(s, id, hooks) {
    const t = s.todos.find((x) => x.id === id);
    if (!t || t.done) return false;
    t.done = Date.now();
    bump(s, 'todos', 1, hooks);
    const d = today();
    if (s.todosRewardDay !== d) { s.todosRewardDay = d; s.todosRewarded = 0; }
    if (s.todosRewarded < 10) { s.todosRewarded++; earn(s, EARN.todo, 'todo', hooks); }
    return true;
  }

  // 第一次：挑一隻免費寶寶
  function choose(s, id) {
    if (Object.keys(s.owned).length || !globalThis.WEBPET_STARTERS.includes(id)) return false;
    s.owned[id] = newPet(id);
    s.active = id;
    return true;
  }

  // 親密度等級：love 越多越高
  function level(p) { return Math.floor(Math.sqrt((p?.love || 0) / 6)) + 1; }
  function loveToNext(p) { const l = level(p); return { have: (p.love || 0) - 6 * (l - 1) ** 2, need: 6 * l * l - 6 * (l - 1) ** 2 }; }

  // 玩具、小窩放到網頁底部（x 是 0～1 的位置）；收回背包
  function place(s, item, x = 0.3 + Math.random() * 0.4) {
    if (!(globalThis.WEBPET_PLACEABLE || {})[item] || !s.inv[item]) return false;
    if (s.placed.some((p) => p.item === item)) return false; // 同一種只擺一個
    s.inv[item] -= 1;
    s.placed.push({ item, x, id: Date.now() });
    return true;
  }
  function pickup(s, id) {
    const i = s.placed.findIndex((p) => p.id === id);
    if (i < 0) return false;
    const [p] = s.placed.splice(i, 1);
    s.inv[p.item] = (s.inv[p.item] || 0) + 1;
    return true;
  }

  // 收集品：貓咪送的小禮物等
  function addLoot(s, item, n = 1) { s.inv[item] = (s.inv[item] || 0) + n; }

  // 番茄鐘：計時本身由背景（alarms）負責，這裡只改狀態
  function pomoStart(s, mode = 'focus') {
    const mins = mode === 'focus' ? s.pomo.focus : s.pomo.brk;
    s.pomo.mode = mode;
    s.pomo.endsAt = Date.now() + mins * 60000;
    return s.pomo.endsAt;
  }
  function pomoStop(s) { s.pomo.mode = 'idle'; s.pomo.endsAt = 0; }
  function pomoFinish(s, hooks) {
    const was = s.pomo.mode;
    if (was === 'focus') {
      s.pomo.round += 1;
      bump(s, 'pomos', 1, hooks);
      earn(s, EARN.pomodoro, 'pomodoro', hooks);
      grow(s, 15, hooks);
    }
    pomoStop(s);
    return was;
  }

  function addTodo(s, text) {
    const t = String(text || '').trim().slice(0, 80);
    if (!t) return null;
    const todo = { id: Date.now() + Math.random(), text: t, done: 0, at: Date.now() };
    s.todos.unshift(todo);
    return todo;
  }
  function removeTodo(s, id) { s.todos = s.todos.filter((t) => t.id !== id); }
  function clearDone(s) { s.todos = s.todos.filter((t) => !t.done); }

  globalThis.WEBPET_STATE = { choose, level, loveToNext, place, pickup, addLoot, pomoStart, pomoStop, pomoFinish, addTodo, removeTodo, clearDone, KEY, load, save, fresh, newPet, decay, earn, spend, bump, checkAch, grow, feed, buy, sell, adopt, checkin, completeTodo, pet, clamp, today };
})();
