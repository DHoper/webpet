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
      fish: { bucket: [], tank: [], dex: {}, fedAt: 0, dirt: 0, tankDay: '' },
      stats: { pets: 0, feeds: 0, favs: 0, baths: 0, cleans: 0, throws: 0, hides: 0, platforms: 0, pounces: 0, drinks: 0, watches: 0, nights: 0, minutes: 0,
               grown: 0, earned: 0, hatched: 0, milks: 0, shears: 0, fetches: 0, raceWins: 0, races: 0, pomos: 0, todos: 0, streak: 0,
               caught: 0, tankFeeds: 0, tankCleans: 0 },
      ach: {}, checkin: { last: '', streak: 0 }, todosRewardDay: '', todosRewarded: 0,
      todos: [], pomo: { mode: 'idle', endsAt: 0, focus: 25, brk: 5, round: 0 },
      remind: { water: 60, stand: 50, on: false },
      last: Date.now(), log: [],
    };
  }

  async function load() {
    const r = await chrome.storage.local.get(KEY);
    return fromRaw(r[KEY]);
  }
  function fromRaw(raw) {
    const r = { [KEY]: raw };
    let s = r[KEY];
    if (!s || s.v !== 2) s = fresh();
    const base = fresh();
    s.stats = { ...base.stats, ...s.stats };
    s.pomo = { ...base.pomo, ...s.pomo };
    s.remind = { ...base.remind, ...s.remind };
    for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
    s.fish = { ...base.fish, ...s.fish };
    // 舊版魚缸是放在網頁地上的物品：收回背包（現在改成按鈕打開）
    if (s.placed.some((p) => p.item === 'tank')) { s.placed = s.placed.filter((p) => p.item !== 'tank'); s.inv.tank = Math.max(1, s.inv.tank || 0); }
    // 舊版的魚種編號換成新的
    const OLD = globalThis.WEBPET_FISH_OLD || {};
    for (const l of [s.fish.bucket, s.fish.tank]) for (const f of l) if (OLD[f.sp]) f.sp = OLD[f.sp];
    for (const k of Object.keys(s.fish.dex)) if (OLD[k]) { const n = OLD[k], d = s.fish.dex[k], e = s.fish.dex[n]; s.fish.dex[n] = e ? { n: e.n + d.n, best: Math.max(e.best, d.best), first: Math.min(e.first, d.first) } : d; delete s.fish.dex[k]; }
    repair(s, base);
    if (!s.owned[s.active]) s.active = Object.keys(s.owned)[0] || null;
    synced = JSON.stringify(r[KEY] || s);
    return s;
  }
  // 壞掉的存檔（匯入的、舊版的、寫到一半的）：數字不是數字就補回合理的值，不要讓整個擴充功能壞掉
  function repair(s, base = fresh()) {
    const num = (v, d) => (Number.isFinite(v) ? v : d);
    // 舊存檔：玩具、小窩以前可以買很多個，現在一種一個就夠（可以一直用）；多的照當初的價錢退回
    { const OLD = { ball: 60, yarn: 60, frisbee: 90, mousetoy: 50, duck: 70, pompom: 40, bed: 200, cushion: 120, box: 60, hammock: 280, mat: 100, onsen: 300, pool: 260 };
      for (const [k, p0] of Object.entries(OLD)) {
        const n = (s.inv?.[k] || 0) + ((s.placed || []).some((x) => x.item === k) ? 1 : 0);
        if (n > 1) { const extra = Math.min(s.inv[k], n - 1); s.inv[k] -= extra; if (!s.inv[k]) delete s.inv[k]; s.coins = (s.coins || 0) + extra * p0; }
      } }
    // 舊存檔沒有幫手：帶在身上那隻本來就有釣魚／挖礦技能的，直接派牠
    if (!s.helpers || typeof s.helpers !== 'object') {
      s.helpers = {};
      const w = globalThis.WEBPET_SKILLS?.[s.active]?.where;
      if (s.active && w === '挖礦') s.helpers.dig = s.active;
      if (s.active && w === '釣魚') s.helpers.fish = s.active;
    }
    s.coins = Math.max(0, Math.round(num(s.coins, 0)));
    for (const k of ['placed', 'poops', 'eggs']) if (!Array.isArray(s[k])) s[k] = [];
    if (s.gear?.reel) { s.gear.reel2 = s.gear.reel2 || s.gear.reel; delete s.gear.reel; }   // 1.0.43 的捲線器＝現在的鐵捲線器
    if (!s.fish || typeof s.fish !== 'object') s.fish = { ...base.fish };
    for (const k of ['bucket', 'tank']) if (!Array.isArray(s.fish[k])) s.fish[k] = [];
    if (!s.fish.dex || typeof s.fish.dex !== 'object') s.fish.dex = {};
    if (!s.inv || typeof s.inv !== 'object' || Array.isArray(s.inv)) s.inv = {};
    for (const [k, n] of Object.entries(s.inv)) if (!Number.isFinite(n) || n < 0) delete s.inv[k]; else s.inv[k] = Math.floor(n);
    if (!s.owned || typeof s.owned !== 'object') s.owned = {};
    // 1.1：飼料、牧草、魚飼料改成要買的。舊存檔補一包（每種吃得到的基本食物 30、有魚缸再給魚飼料 20），只補一次
    if (!s.paidFood) {
      s.paidFood = 1;
      const kinds = new Set(Object.keys(s.owned).filter((id) => CAT[id]).map((id) => (CAT[id].food === 'greens' ? 'greens' : 'kibble')));
      for (const k of kinds) s.inv[k] = Math.max(s.inv[k] || 0, 30);
      if (s.inv.tank > 0) s.inv.fishfood = Math.max(s.inv.fishfood || 0, 20);
    }
    for (const [id, p] of Object.entries(s.owned)) {
      if (!CAT[id] || !p || typeof p !== 'object') { delete s.owned[id]; continue; }
      const d = newPet(id, 'adult');
      for (const k of Object.keys(d)) if (p[k] === undefined || p[k] === null) p[k] = d[k];
      if (!p.needs || typeof p.needs !== 'object') p.needs = { ...d.needs };
      for (const k of Object.keys(d.needs)) p.needs[k] = clamp(num(p.needs[k], d.needs[k]));
      p.love = Math.max(0, num(p.love, 0)); p.growth = Math.max(0, num(p.growth, 0));
    }
    // 名字只留純文字（匯入的存檔也一樣）：拿掉 <>&"，最多 8 個字
    const clean = (v) => (typeof v === 'string' ? v.replace(/[<>&"]/g, '').slice(0, 8) : '');
    for (const p of Object.values(s.owned)) p.nick = clean(p.nick);
    for (const l of [s.fish?.bucket, s.fish?.tank]) if (Array.isArray(l)) for (const f of l) if (f && 'nick' in f) f.nick = clean(f.nick);
    if (!Number.isFinite(s.last)) s.last = Date.now();
    return s;
  }

  let saveT = 0, pending = false, synced = null;
  function save(s, now = false) {
    s.last = s.last || Date.now();
    globalThis.WEBPET_WORLD?.ensure(s); // 農場、市集、工具
    clearTimeout(saveT);
    pending = true;
    const go = async () => {
      pending = false;
      // 寫出去前再看一次：別處（背景、其他分頁、小視窗）在這之間寫過，就把兩邊的變更合併，不要用這份蓋掉
      const cur = (await chrome.storage.local.get(KEY))[KEY];
      if (cur && synced && JSON.stringify(cur) !== synced) {
        const w = s._w, m = repair(merge3(JSON.parse(synced), JSON.parse(JSON.stringify(s)), cur));
        for (const k of Object.keys(s)) if (!(k in m)) delete s[k];
        Object.assign(s, m); s._w = w;
      }
      synced = JSON.stringify(s);
      return chrome.storage.local.set({ [KEY]: s });
    };
    // 一次寫一個：連著存兩次時，第二次要等第一次寫完再讀存檔，不然會讀到舊的、把剛改的合併掉
    const run = () => (saveQ = saveQ.then(go, go));
    if (now) return run();
    saveT = setTimeout(run, 250);
  }
  let saveQ = Promise.resolve();
  // 別的地方（小視窗、其他分頁）剛寫了新的存檔：這邊還沒寫出去的那份不要直接寫，改用 incoming() 合併
  function cancelPending() { clearTimeout(saveT); pending = false; }
  const hasPending = () => pending;
  // 最後一次和別人一致的存檔（自己寫出去的、或收到別人的）
  function setSynced(s) { synced = JSON.stringify(s); }

  // 三方合併：base＝上次一致的版本，mine＝這邊還沒寫出去的，theirs＝別人剛寫的。
  // 只有這邊改過的欄位用這邊的；兩邊都改的數字用兩邊的增減相加（小魚乾、數量、統計），時間戳記取比較晚的；其他兩邊都改就用別人的。
  function merge3(base, mine, theirs) {
    // 比內容不比欄位順序：存檔讀回來時欄位順序可能不一樣，順序不同不算改過（不然會把這邊剛改的蓋回去）
    const canon = (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, k) => ((o[k] = v[k]), o), {}) : v);
    const same = (a, b) => a === b || JSON.stringify(a, canon) === JSON.stringify(b, canon);
    const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    if (same(mine, base)) return theirs;
    if (same(theirs, base)) return mine;
    if (typeof mine === 'number' && typeof theirs === 'number' && typeof base === 'number') {
      if (mine > 1e11 || theirs > 1e11) return Math.max(mine, theirs);   // 時間
      return base + (mine - base) + (theirs - base);
    }
    if (obj(mine) && obj(theirs)) {
      const b = obj(base) ? base : {}, out = {};
      for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
        const v = merge3(b[k], mine[k], theirs[k]);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    return theirs;
  }
  // 收到別人寫的存檔：這邊沒有待寫的就直接換；有的話合併，回傳 { s, dirty }（dirty＝合併後要再寫出去）
  function incoming(mine, theirs) {
    if (!pending || !synced || !mine) { cancelPending(); setSynced(theirs); return { s: theirs, dirty: false }; }
    const merged = repair(merge3(JSON.parse(synced), mine, theirs));
    cancelPending(); setSynced(theirs);
    return { s: merged, dirty: true };
  }

  function pet(s, id = s.active) { return s.owned[id]; }

  // 需求隨時間下降（離線最多算 12 小時）；夜行性的動物白天睡比較多
  function decay(s, now = Date.now()) {
    const h = Math.min(12, (now - (s.last || now)) / 3.6e6);
    s.last = now;
    if (h <= 0) return;
    if (s.fish?.tank?.length) s.fish.dirt = clamp((s.fish.dirt || 0) + 2 * h); // 魚缸慢慢變髒（大約兩天要擦一次）
    for (const [id, p] of Object.entries(s.owned)) {
      const active = id === s.active;
      const f = (active ? 1 : 0.35) * 1; // 沒帶出門的動物需求降得慢；水豚療癒再慢三成（升級更慢）
      const n = p.needs;
      n.hunger = clamp(n.hunger - 6 * h * f);
      if (!active) { n.energy = clamp(n.energy + 22 * h); continue; }   // 在家的只會餓：清潔、心情不會掉，精神自己回來（動物多了才不會照顧不完）
      n.clean = clamp(n.clean - (3 + s.poops.length * 2) * h);
      n.mood = clamp(n.mood - (4 + (n.hunger < 25 ? 4 : 0)) * h);
      n.energy = clamp(n.energy + (p.sleeping ? 22 : -5) * h);
    }
    globalThis.WEBPET_HOME?.autoFeed?.(s);   // 自動餵食器：先吃飽再上工
    globalThis.WEBPET_HOME?.tick(s, now);   // 家裡的動物照進度生產
    globalThis.WEBPET_WORLD?.workTick?.(s, now);   // 工坊：時間到的做好
    globalThis.WEBPET_ANGLE?.tick(s, now);  // 垂釣：有魚上鉤、沒人收就跑掉
    tankBreed(s, now);                       // 魚缸：一天看一次有沒有生魚苗
    weekly(s, now);                          // 每週目標：週一一開始就記下起點，不用等打開小視窗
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
        const prize = globalThis.WEBPET_ACH_PRIZE?.(a) ?? EARN.achievement;   // 照難度給
        s.coins += prize; s.stats.earned += prize;
        for (const [k, n] of Object.entries(a.gift || {})) s.inv[k] = (s.inv[k] || 0) + n;   // 有的成就再送東西
        hooks?.achievement?.(a);
      }
    }
  }

  // 成長：寶寶累積到 spec.grow 就長大
  function grow(s, n, hooks, id = s.active, free = false) {
    const p = s.owned[id];
    if (!p || p.stage !== 'baby') return false;
    // 一天最多長 EARN.growDay：整天開著瀏覽器也不會更快，大約 3～5 天長大（成長奶瓶不算在內）
    if (!free) {
      const d = today();
      if (p.gday?.d !== d) p.gday = { d, n: 0 };
      n = Math.min(n, Math.max(0, (EARN.growDay || 250) - p.gday.n));
      if (n <= 0) return false;
      p.gday.n += n;
    }
    p.growth += n;
    if (p.growth >= (CAT[id]?.grow || 840)) {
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
    if (p.needs.hunger >= 95) return { full: true };   // 吃飽了就吃不下（不會一直餵一直拿親密度和小魚乾）
    if (!s.inv[food]) return null;   // 什麼都要用背包裡的，吃一個少一個（飼料、牧草也是）
    s.inv[food] -= 1; if (!s.inv[food]) delete s.inv[food];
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
    if (it.once && (s.inv[item] > 0 || s.placed?.some((x) => x.item === item))) return false; // 魚缸、玩具、小窩：一種只要一個（可以一直用）
    if (it.kind === 'gear') {   // 裝備的第一階：買了就一直有
      const W = globalThis.WEBPET_WORLD;
      if (W?.hasGear(s, item) || (it.lv && W.level(s) < it.lv)) return false;
      const ci = W?.CHAIN_OF[item]; if (ci && ci[1] > 1 && W.tier(s, ci[0]) < ci[1] - 1) return false;
      if (!spend(s, it.price)) return false;
      s.gear = s.gear || {}; s.gear[item] = Date.now();
      return true;
    }
    if (!spend(s, it.price * qty)) return false;
    s.inv[item] = (s.inv[item] || 0) + qty;
    if (item === 'tank') s.inv.fishfood = (s.inv.fishfood || 0) + 20;   // 魚缸附一袋魚飼料
    return true;
  }

  // 目前出門那隻的技能（寶寶還不會）
  function skill(s) {
    const p = s?.owned?.[s.active];
    if (!p || p.stage === 'baby') return null;
    return globalThis.WEBPET_SKILLS?.[s.active]?.id || null;
  }
  // 幫手：釣魚、挖礦各派一隻負責（跟放在網頁上的那隻、顧店、旅行都不衝突），技能照負責的那隻算
  const HELP_ROLES = ['fish', 'dig'];
  function helper(s, role) {
    const id = s?.helpers?.[role];
    return id && s.owned?.[id] && s.owned[id].stage !== 'baby' ? id : null;
  }
  function setHelper(s, role, id) {
    if (!HELP_ROLES.includes(role) || (id && (!s.owned[id] || s.owned[id].stage === 'baby'))) return false;
    s.helpers = s.helpers || {};
    if (id) s.helpers[role] = id; else delete s.helpers[role];
    return true;
  }
  const skillAt = (s, role) => { const id = helper(s, role); return id ? globalThis.WEBPET_SKILLS?.[id]?.id || null : null; };
  // 技能等級 1～5：花小魚乾升級。每升一級，技能的加成多 10%（5 級＝加成 ×1.4）；生產型的在家做得快 10%
  const SKILL_UP = [800, 2000, 5000, 12000];   // 1→2、2→3、3→4、4→5
  const SKILL_MAX = SKILL_UP.length + 1;
  const skillLv = (s, id = s.active) => Math.max(1, Math.min(SKILL_MAX, s?.owned?.[id]?.skillLv || 1));
  // 心情分四段：開心（≥70）陪伴小魚乾、成長多兩成，技能也好一點；悶悶（<40）、很低落（<20）都打折
  const MOOD_TIERS = [
    { k: 'gloomy', min: 0, short: '沮喪', name: '很低落', earn: 0.5, grow: 0.5, skill: -0.2, note: '陪伴收入、成長減半' },
    { k: 'sad', min: 20, short: '低落', name: '悶悶的', earn: 0.8, grow: 0.8, skill: -0.1, note: '陪伴收入、成長少兩成' },
    { k: 'ok', min: 40, short: '心情', name: '還不錯', earn: 1, grow: 1, skill: 0, note: '' },
    { k: 'happy', min: 70, short: '開心', name: '很開心', earn: 1.2, grow: 1.2, skill: 0.1, note: '陪伴收入、成長多兩成，技能更有效' },
  ];
  const moodTier = (s, id = s?.active) => { if (id !== s?.active) return MOOD_TIERS[2];   // 在家的沒有心情加減
    const m = s?.owned?.[id]?.needs?.mood ?? 75; let t = MOOD_TIERS[0]; for (const x of MOOD_TIERS) if (m >= x.min) t = x; return t; };
  // 摸摸會膩：越常摸，每次加的心情越少；放著不摸大約 20 分鐘恢復一半
  function rubMood(p, base, now = Date.now()) {
    const r = p.rubbed || { n: 0, t: now };
    r.n *= Math.pow(0.5, Math.max(0, now - r.t) / (20 * 60000)); r.t = now;
    const gain = base / (1 + r.n / 12);
    r.n += 1; p.rubbed = r;
    p.needs.mood = clamp(p.needs.mood + gain);
    return gain;
  }
  const skillK = (s, id = s.active) => Math.max(0.5, 1 + 0.1 * (skillLv(s, id) - 1) + moodTier(s, id).skill);
  // 有加成的倍率：base 是 1 級時的倍率（例如 1.2），等級越高超過 1 的部分越多
  const skillBoost = (s, base, id = s.active) => 1 + (base - 1) * skillK(s, id);
  const skillUpPrice = (s, id) => (skillLv(s, id) >= SKILL_MAX ? null : SKILL_UP[skillLv(s, id) - 1]);
  function upgradeSkill(s, id, hooks) {
    const p = s.owned[id], price = skillUpPrice(s, id);
    if (!p || p.stage === 'baby' || price == null) return false;
    if (!spend(s, price)) return false;
    p.skillLv = skillLv(s, id) + 1;
    s.stats.skillMax = Math.max(s.stats.skillMax || 1, p.skillLv);   // 升過最高的等級（成就用）
    bump(s, 'skillUps', 1, hooks);
    return true;
  }
  // 分享圖的裝飾：預設送幾樣，其他用小魚乾解鎖（s.shareOwn = { bg: [], frame: [], st: [] }）
  const DECO_FREE = { bg: ['meadow', 'room'], frame: ['ink', 'wood'], st: ['heart', 'star', 'paw'] };
  const DECO_PRICE = { bg: 2000, frame: 1200, st: 800 };
  function shareOwn(s) {
    if (!s.shareOwn) {   // 舊存檔：已經在用的裝飾算你的
      const d = s.shareDeco || {};
      s.shareOwn = { bg: d.bg ? [d.bg] : [], frame: d.frame ? [d.frame] : [], st: [...(d.stickers || [])] };
    }
    return s.shareOwn;
  }
  const ownsDeco = (s, kind, k) => DECO_FREE[kind].includes(k) || shareOwn(s)[kind].includes(k);
  function buyDeco(s, kind, k) {
    if (ownsDeco(s, kind, k) || !spend(s, DECO_PRICE[kind])) return false;
    shareOwn(s)[kind].push(k);
    return true;
  }
  // 花色：每隻有自己現在的花色，第一次換免費，之後每個花色 400 解鎖（p.colours＝解鎖的、p.colourFree＝還有一次免費）
  const COLOUR_PRICE = 1500;
  function colourInfo(p) {
    if (!p.colours) { p.colours = p.colour ? [p.colour] : []; p.colourFree = true; }
    return p;
  }
  const ownsColour = (p, k) => colourInfo(p).colours.includes(k);
  function buyColour(s, id, k) {
    const p = s.owned[id];
    if (!p || ownsColour(p, k)) return !!p;
    if (p.colourFree) p.colourFree = false;
    else if (!spend(s, COLOUR_PRICE)) return false;
    p.colours.push(k);
    return true;
  }
  // 小馬載貨：賣東西多 20%（升級後更多）
  const cart = (s, n) => (skill(s) === 'cart' ? Math.round(n * skillBoost(s, 1.2)) : n);

  function sell(s, item, qty = 1, hooks) {
    const it = ITEMS[item];
    if (!it || !it.sell || (s.inv[item] || 0) < qty) return false;
    s.inv[item] -= qty;
    earn(s, cart(s, it.sell * qty), 'sell', hooks);
    return true;
  }

  // 領養價格跟著已經養的數量往上加：第 2 隻 300，之後每多一隻多 150（第 22 隻 3,150）
  // 第 2 隻 300，之後越來越貴：前幾隻靠成就就買得到，後面每隻要存一兩週（全部收集大約半年，見 docs/ECONOMY.md）
  const adoptPrice = (s) => { const k = Math.max(0, Object.keys(s.owned).length - 1); return Math.round((400 + 300 * k + 30 * k * k) / 50) * 50; };   // 寵物是主要目標：上班族玩法約一年收集完（第 6 隻約 3 週、第 11 隻約 2.5 個月）
  function adopt(s, id, hooks) {
    if (s.owned[id] || !CAT[id] || !(globalThis.WEBPET_READY || []).includes(id)) return false;
    if (!spend(s, adoptPrice(s))) return false;
    s.owned[id] = newPet(id);
    if (!s.active) s.active = id;
    const bf = CAT[id].food === 'greens' ? 'greens' : 'kibble'; s.inv[bf] = (s.inv[bf] || 0) + 10;   // 領養附一小包牠吃的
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
    const bonus = EARN.checkin + Math.min(30, (s.checkin.streak - 1) * EARN.checkinStreak);
    earn(s, bonus, 'checkin', hooks);
    return bonus;
  }

  // 節日禮物：每個節日一次
  function holidayGift(s, hooks) {
    const h = globalThis.WEBPET_HOLIDAY?.today();
    if (!h?.gift || s.holidayGot === h.key) return null;
    s.holidayGot = h.key;
    earn(s, h.gift, 'holiday', hooks);
    return h;
  }
  // 來家裡滿 100 天、滿一年……的那天：每隻一次
  function anniversaries(s, hooks) {
    const d = today();
    if (s.annivDay === d) return [];
    s.annivDay = d;
    const out = [], now = new Date();
    for (const [id, p] of Object.entries(s.owned)) {
      if (!p.born) continue;
      const b = new Date(p.born), days = Math.round((new Date(now.toDateString()) - new Date(b.toDateString())) / 864e5);
      const years = now.getFullYear() - b.getFullYear();
      if (days === 100) out.push({ id, text: '100 天' });
      else if (years >= 1 && now.getMonth() === b.getMonth() && now.getDate() === b.getDate()) out.push({ id, text: `${years} 週年` });
    }
    for (const a of out) { earn(s, 50, 'anniv', hooks); s.owned[a.id].love = (s.owned[a.id].love || 0) + 5; }
    return out;
  }

  // ---------- 待辦 ----------
  // 一次性：due 是最後一天（'' = 沒期限）；做完記 done（時間）
  // 重複：rep = day 每天／wd 平日／week 每週／month 每月；這一期做完記 last = 期別，下一期自動回到沒做
  const REPEAT = { day: '每天', wd: '平日', week: '每週', month: '每月' };
  const dkey = (d) => d.toLocaleDateString('sv');
  function periodOf(rep, now = new Date()) {
    if (rep === 'month') return dkey(now).slice(0, 7);
    if (rep === 'week') { const d = new Date(now); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return 'w' + dkey(d); }   // 週一開始
    return dkey(now);
  }
  // 「今天」「本週」「本月」換成最後一天
  function dueOf(when, now = new Date()) {
    const d = new Date(now);
    if (when === 'today') return dkey(d);
    if (when === 'week') { d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return dkey(d); }   // 到週日
    if (when === 'month') return dkey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return /^\d{4}-\d{2}-\d{2}$/.test(when || '') ? when : '';
  }
  const offToday = (rep, now = new Date()) => rep === 'wd' && (now.getDay() === 0 || now.getDay() === 6);
  // 這一期做完了沒（重複的）／做完了沒（一次性的）
  const todoDone = (t, now = new Date()) => (t.rep ? t.last === periodOf(t.rep, now) : !!t.done);
  // 現在該做：重複的這期還沒做（平日遇到週末不算）；一次性的已經到期或過期
  function todoDue(t, now = new Date()) {
    if (todoDone(t, now)) return false;
    if (t.rep) return !offToday(t.rep, now);
    return !!t.due && t.due <= dkey(now);
  }
  function completeTodo(s, id, hooks) {
    const t = s.todos.find((x) => x.id === id);
    if (!t || todoDone(t)) return false;
    if (t.rep) {
      if (offToday(t.rep)) return false;
      t.last = periodOf(t.rep); t.n = (t.n || 0) + 1;
      bump(s, 'routines', 1, hooks);
    } else t.done = Date.now();
    pruneTodos(s);
    bump(s, 'todos', 1, hooks);
    const d = today();
    if (s.todosRewardDay !== d) { s.todosRewardDay = d; s.todosRewarded = 0; }
    if (s.todosRewarded < 10) { s.todosRewarded++; earn(s, EARN.todo, 'todo', hooks); }
    return true;
  }

  // 成長奶瓶：寶寶喝了直接長一截
  function boost(s, item = 'growmilk', hooks, id = s.active) {
    const it = ITEMS[item], p = s.owned[id];
    if (!it || it.kind !== 'boost' || !(s.inv[item] > 0) || p?.stage !== 'baby') return false;
    s.inv[item] -= 1;
    p.love = (p.love || 0) + 2;
    grow(s, it.growth, hooks, id, true);
    return true;
  }
  // 第一次：挑一隻免費寶寶
  function choose(s, id) {
    if (Object.keys(s.owned).length || !globalThis.WEBPET_STARTERS.includes(id)) return false;
    s.owned[id] = newPet(id);
    s.active = id;
    // 一開始的點心換成牠吃得到的：吃肉的罐罐和肉乾，吃草的水果和紅蘿蔔，再加一份牠最愛的
    const spec = CAT[id], IT = globalThis.WEBPET_ITEMS || {};
    const startInv = spec?.food === 'kibble' ? { kibble: 30, can: 2, treat: 4 } : { greens: 30, fruit: 3, carrot: 3 };   // 基本食物先送一大包
    if (spec?.fav && IT[spec.fav]?.kind === 'food') startInv[spec.fav] = (startInv[spec.fav] || 0) + 1;
    startInv.growmilk = 3;   // 第一隻：送 3 瓶成長奶瓶，大約 2 天長大
    startInv.seed_carrot = 2; startInv.seed_hay = 2;   // 一點種子，可以先去牧場種種看
    for (const k of ['can', 'treat']) delete s.inv[k];
    for (const [k, n] of Object.entries(startInv)) if (IT[k]) s.inv[k] = (s.inv[k] || 0) + n;
    return true;
  }

  // 親密度等級：love 越多越高
  // 親密度：第 L 級要 20×(L-1)² 點，最高 10 級。每天正常照顧大約 20～30 點：一兩天 2 級、一週 4 級、兩個月滿級
  const LOVE_K = 20, LOVE_MAX = 10, RUB_LOVE_DAY = 10;   // 摸摸一天最多給 10 點親密（成長另外算）
  function level(p) { return Math.min(LOVE_MAX, Math.floor(Math.sqrt((p?.love || 0) / LOVE_K)) + 1); }
  function loveToNext(p) {
    const l = level(p); if (l >= LOVE_MAX) return { have: 1, need: 1, max: true };
    return { have: (p.love || 0) - LOVE_K * (l - 1) ** 2, need: LOVE_K * (l * l - (l - 1) ** 2) };
  }
  // 每升一級：陪伴的小魚乾 +3%、在家做東西快 2%
  const loveBonus = (p) => { const n = level(p) - 1; return { earn: 0.03 * n, make: 0.02 * n }; };
  // 摸摸給的親密：一天上限，回 true 就是有給
  function rubLove(s, p, n = 1) {
    const d = today();
    if (s.daily?.d !== d) s.daily = { d, rub: 0, min: 0, acc: s.daily?.acc || 0 };
    if ((s.daily.rubLove || 0) >= RUB_LOVE_DAY) return false;
    s.daily.rubLove = (s.daily.rubLove || 0) + n; p.love = (p.love || 0) + n;
    return true;
  }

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
      earn(s, EARN.pomodoro + (skill(s) === 'study' ? Math.round(10 * skillK(s)) : 0), 'pomodoro', hooks);
      grow(s, 15, hooks);
    }
    pomoStop(s);
    return was;
  }

  function addTodo(s, text, opt = {}) {
    const t = String(text || '').trim().slice(0, 80);
    if (!t) return null;
    const rep = REPEAT[opt.rep] ? opt.rep : '';
    const todo = { id: Date.now() + Math.random(), text: t, done: 0, at: Date.now(), due: rep ? '' : dueOf(opt.due), rep };
    s.todos.unshift(todo);
    pruneTodos(s);
    return todo;
  }
  // 做完的待辦一直沒清：只留最近 30 項做完的，總數最多 100 項，免得存檔越來越大
  function pruneTodos(s) {
    let done = 0;
    s.todos = s.todos.filter((t) => t.rep || !t.done || ++done <= 30).slice(0, 100);
  }
  function removeTodo(s, id) { s.todos = s.todos.filter((t) => t.id !== id); }
  function clearDone(s) { s.todos = s.todos.filter((t) => t.rep || !t.done); }
  // 打錯勾：一次性的改回沒做；重複的把這一期取消（不扣已經拿的小魚乾，免得被拿來刷）
  function undoTodo(s, id) {
    const t = s.todos.find((x) => x.id === id);
    if (!t || !todoDone(t)) return false;
    if (t.rep) { t.last = ''; t.n = Math.max(0, (t.n || 0) - 1); } else t.done = 0;
    return true;
  }
  function editTodo(s, id, patch) {
    const t = s.todos.find((x) => x.id === id);
    if (!t) return false;
    if (patch.text !== undefined) { const v = String(patch.text).trim().slice(0, 80); if (v) t.text = v; }
    if (patch.rep !== undefined) { t.rep = REPEAT[patch.rep] ? patch.rep : ''; if (t.rep) { t.due = ''; t.done = 0; } }
    if (patch.due !== undefined && !t.rep) t.due = dueOf(patch.due);
    return true;
  }

  // ---------- 孵蛋 ----------
  const HATCH_MS = 3 * 3600000;
  const MAX_CHICKS = 5;
  // 小雞要母雞長大後自己孵；幼年母雞沒有小雞
  const henAdult = (s) => s.owned.hen?.stage === 'adult';
  const chicksOf = (s) => (henAdult(s) ? s.owned.hen.chicks || 0 : 0);
  function incubate(s) {
    if (!henAdult(s) || !(s.inv.egg > 0) || s.eggs.length || chicksOf(s) >= MAX_CHICKS) return false;
    s.inv.egg -= 1;
    s.eggs.push({ at: Date.now(), hatch: Date.now() + HATCH_MS });
    return true;
  }
  // 孵好了就多一隻小雞跟著母雞
  function tickEggs(s, hooks, now = Date.now()) {
    let n = 0;
    s.eggs = (s.eggs || []).filter((e) => {
      if (now < e.hatch) return true;
      if (henAdult(s)) { s.owned.hen.chicks = Math.min(MAX_CHICKS, chicksOf(s) + 1); n++; }
      return false;
    });
    if (n) { bump(s, 'hatched', n, hooks); hooks?.hatched?.(n); }
    return n;
  }

  // ---------- 釣魚、魚缸 ----------
  const FISH = () => globalThis.WEBPET_FISH;
  const TANK_MAX = 6;
  const isNight = (h = new Date().getHours()) => h >= 19 || h < 5;
  // 抽一條魚：稀有度權重；晚上才有夜行魚；看有水的網頁時稀有魚多一點
  function rollFish(opts = {}) {
    const R = globalThis.WEBPET_RARE;
    const night = opts.night ?? isNight();
    const where = opts.where || 'pond';
    const list = Object.entries(FISH()).filter(([, f]) => f.where === where && (!f.night || night));
    // lucky：稀有以上 ×1.6；假餌：少見 ×1.3、稀有 ×2.5、傳說 ×3
    const LURE = { 2: 1.3, 3: 2.5, 4: 3 };
    const w = list.map(([, f]) => R[f.rare].w * (opts.lure ? LURE[f.rare] || 1 : opts.lucky && f.rare >= 3 ? (typeof opts.lucky === 'number' ? opts.lucky : 1.6) : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    let i = 0;
    while (r > w[i] && i < list.length - 1) r -= w[i++];
    const [sp, f] = list[i];
    // 大小偏向中間，偶爾很大
    const t = Math.min(1, (Math.random() + Math.random()) / 2 + (Math.random() < 0.08 ? 0.35 : 0));
    const cm = Math.round((f.cm[0] + (f.cm[1] - f.cm[0]) * t) * 10) / 10;
    return { sp, cm };
  }
  // 水域開放了沒：開了回 true，沒開回原因
  function waterOpen(s, k) {
    const w = globalThis.WEBPET_WATERS[k];
    if (!w) return false;
    if (w.unlock?.level && level(s) < w.unlock.level) return `牧場等級 ${w.unlock.level}`;
    if (w.unlock?.dex && Object.keys(s.fish.dex).length < w.unlock.dex) return `圖鑑 ${w.unlock.dex} 種`;
    return true;
  }
  // ---------- 每週目標：每週一換三個，照統計數字的增加量算；可以換掉一個 ----------
  const GOALS = [
    { k: 'minutes', t: [240, 480], name: (n) => `陪伴 ${n} 分鐘` },
    { k: 'pets', t: [40, 80], name: (n) => `摸摸 ${n} 次` },
    { k: 'feeds', t: [8, 15], name: (n) => `餵食 ${n} 次` },
    { k: 'caught', t: [15, 30], name: (n) => `釣到 ${n} 條魚` },
    { k: 'pomos', t: [4, 10], name: (n) => `完成 ${n} 輪番茄鐘` },
    { k: 'todos', t: [6, 15], name: (n) => `完成 ${n} 項待辦` },
    { k: 'harvests', t: [8, 16], name: (n) => `收成 ${n} 次` },
    { k: 'cooked', t: [3, 6], name: (n) => `做 ${n} 道料理`, ok: (s) => (s.stats.harvests || 0) > 0 },
    { k: 'digs', t: [15, 30], name: (n) => `挖 ${n} 格` },
    { k: 'trips', t: [2, 4], name: (n) => `出門旅行 ${n} 次`, ok: (s) => Object.values(s.owned).filter((p) => p.stage !== 'baby').length >= 2 },
  ];
  const WEEK_PRIZE = 100, WEEK_ALL = 200;
  function seeded(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  function pickGoal(s, R, not) {
    const pool = GOALS.filter((g) => !not.includes(g.k) && (!g.ok || g.ok(s)));   // 現在做不到的不出（例如只有一隻寶寶不能旅行）
    const g = pool[Math.floor(R() * pool.length)];
    const n = Math.round((g.t[0] + R() * (g.t[1] - g.t[0])) / (g.t[1] > 50 ? 10 : 1)) * (g.t[1] > 50 ? 10 : 1);
    return { k: g.k, n, base: s.stats[g.k] || 0, done: false };
  }
  function weekly(s, now = Date.now()) {
    const w = weekNo(now);
    if (!s.weekly || s.weekly.week !== w) {
      // 上週做完沒領的目標：換週時補發
      if (s.weekly?.list) { let c = 0; for (const g of s.weekly.list) if (!g.done && goalProg(s, g) >= g.n) { g.done = true; c += WEEK_PRIZE; } if (!s.weekly.all && s.weekly.list.every((x) => x.done)) c += WEEK_ALL; if (c) { earn(s, c, 'weekly'); s.unclaimed = (s.unclaimed || 0) + c; } }
      const R = seeded(`wk${w}`), list = [];
      while (list.length < 3) list.push(pickGoal(s, R, list.map((x) => x.k)));
      s.weekly = { week: w, list, swapped: false, all: false };
    }
    return s.weekly;
  }
  const goalName = (g) => GOALS.find((x) => x.k === g.k).name(g.n);
  const goalProg = (s, g) => Math.max(0, Math.min(g.n, (s.stats[g.k] || 0) - g.base));
  function claimGoal(s, i, hooks) {
    const W = weekly(s), g = W.list[i];
    if (!g || g.done || goalProg(s, g) < g.n) return 0;
    g.done = true;
    let c = WEEK_PRIZE;
    if (!W.all && W.list.every((x) => x.done)) { W.all = true; c += WEEK_ALL; bump(s, 'weeksDone', 1, hooks); }
    earn(s, c, 'weekly', hooks);
    return c;
  }
  function swapGoal(s, i) {
    const W = weekly(s), g = W.list[i];
    if (!g || g.done || W.swapped) return false;
    W.list[i] = pickGoal(s, Math.random, W.list.map((x) => x.k));
    W.swapped = true;
    return true;
  }
  // ---------- 魚販：每週指定一種魚、最小尺寸，三倍價收三條 ----------
  function buyer(s, now = Date.now()) {
    const w = weekNo(now);
    if (!s.buyer || s.buyer.week !== w) {
      const R = seeded(`fb${w}`), W = globalThis.WEBPET_WATERS;
      const pool = Object.keys(FISH()).filter((k) => FISH()[k].rare <= 3 && !W[FISH()[k].where]?.unlock && k !== derby(s, now).sp);
      const sp = pool[Math.floor(R() * pool.length)], f = FISH()[sp];
      s.buyer = { week: w, sp, min: Math.round(f.cm[0] + (f.cm[1] - f.cm[0]) * 0.4), want: 3, got: 0 };
    }
    return s.buyer;
  }
  const buyerWants = (s, x) => { const b = buyer(s); return b.got < b.want && x.sp === b.sp && x.cm >= b.min && !x.fry; };
  const buyerPrice = (x) => fishPrice(x) * 3;
  function sellToBuyer(s, id, hooks) {
    const x = s.fish.bucket.find((f) => f.id === id);
    if (!x || !buyerWants(s, x)) return 0;
    takeFish(s, id);
    const p = buyerPrice(x);
    buyer(s).got++;
    earn(s, p, 'buyer', hooks);
    return p;
  }
  // ---------- 每週釣魚大賽：指定一種魚，比這週釣到的最大尺寸 ----------
  const DERBY_T = [0.5, 0.75, 0.95];        // 銅、銀、金：在這種魚的尺寸範圍裡要到多大
  const DERBY_PRIZE = [60, 160, 400];
  function weekNo(t = Date.now()) {
    const day = Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5);
    return Math.floor((day + 3) / 7);       // 每週一換
  }
  function derby(s, now = Date.now()) {
    const w = weekNo(now);
    if (!s.derby || s.derby.week !== w) {
      // 上週拿到牌卻沒領：換週時直接補發，不會不見
      if (s.derby?.sp) { const o = s.derby, n = DERBY_T.filter((_, i) => o.best >= derbyLine(o.sp, i)).length; let c = 0; for (let i = o.got; i < n; i++) c += DERBY_PRIZE[i]; if (c) { earn(s, c, 'derby'); s.unclaimed = (s.unclaimed || 0) + c; } }
      const W = globalThis.WEBPET_WATERS, pool = Object.keys(FISH()).filter((k) => FISH()[k].rare <= 2 && !FISH()[k].night && !W[FISH()[k].where]?.unlock);
      s.derby = { week: w, sp: pool[(w * 7) % pool.length], best: 0, got: 0 };
    }
    return s.derby;
  }
  const derbyLine = (sp, i) => { const f = FISH()[sp]; return Math.round((f.cm[0] + (f.cm[1] - f.cm[0]) * DERBY_T[i]) * 10) / 10; };
  function derbyTier(s) { const d = derby(s); return DERBY_T.filter((_, i) => d.best >= derbyLine(d.sp, i)).length; }
  function derbyClaim(s, hooks) {
    const d = derby(s), n = derbyTier(s);
    let c = 0;
    while (d.got < n) c += DERBY_PRIZE[d.got++];
    if (c) earn(s, c, 'derby', hooks);
    if (n >= 3) bump(s, 'derbyGold', 1, hooks);
    return c;
  }
  const derbyLeft = (now = Date.now()) => { const w = weekNo(now); let t = now; while (weekNo(t) === w) t += 3600e3; return t - now; };
  function catchFish(s, sp, cm, hooks) {
    const f = FISH()[sp];
    if (!f) return null;
    const dy = derby(s);
    if (sp === dy.sp && cm > dy.best) dy.best = cm;
    const d = s.fish.dex[sp] || { n: 0, best: 0, first: Date.now() };
    const isNew = d.n === 0, isBest = cm > d.best;
    d.n += 1; d.best = Math.max(d.best, cm);
    s.fish.dex[sp] = d;
    const fish = { id: Date.now() + Math.random(), sp, cm, at: Date.now() };
    s.fish.bucket.unshift(fish);
    // 水桶最多 40 條：滿了放生最不值錢的那條（不是最舊的，免得把好魚放掉）
    while (s.fish.bucket.length > 40) {
      let k = Math.max(0, s.fish.bucket.findIndex((x) => x.hue == null));
      s.fish.bucket.forEach((x, i) => { if (x.hue == null && fishPrice(x) < fishPrice(s.fish.bucket[k])) k = i; });
      s.fish.bucket.splice(k, 1);
    }
    bump(s, 'caught', 1, hooks);
    return { fish, isNew, isBest };
  }
  function fishPrice(fish) {
    const f = FISH()[fish.sp];
    if (fish.fry) return Math.max(1, Math.round(f.sell * 0.2));      // 魚苗還沒長大，不值錢
    if (fish.hue != null) return Math.round(fishPrice({ ...fish, hue: null }) * 3); // 色變：三倍
    const t = (fish.cm - f.cm[0]) / Math.max(1, f.cm[1] - f.cm[0]);
    return Math.max(1, Math.round(f.sell * (0.7 + 0.6 * t)));
  }
  const takeFish = (s, id, from = 'bucket') => { const l = s.fish[from]; const i = l.findIndex((x) => x.id === id); return i < 0 ? null : l.splice(i, 1)[0]; };
  function sellFish(s, id, hooks) { const f = takeFish(s, id); if (!f) return 0; const p = cart(s, fishPrice(f)); earn(s, p, 'fish', hooks); return p; }
  function cookFish(s, id) { if (!takeFish(s, id)) return false; s.inv.fish = (s.inv.fish || 0) + 1; return true; }
  function releaseFish(s, id) { return !!takeFish(s, id); }
  const hasTank = (s) => s.inv.tank > 0;
  const TANK_CM = 60; // 魚缸放得下的最大尺寸（加大一次 +30）
  // 加大魚缸：最多兩次，6 → 10 → 14 條
  // 加大要用鍛造材料（不用買的）
  const TANK_UP = [{ need: { ingot: 3, '@gem:1': 2 }, lv: 2 }, { need: { ingot: 5, '@gem:3': 1 }, lv: 4 }];
  const tankUps = (s) => Math.min(TANK_UP.length, s.inv.tankup || 0);
  const tankMax = (s) => TANK_MAX + 4 * tankUps(s);
  const tankCm = (s) => TANK_CM + 30 * tankUps(s);
  const fitsTank = (f, s) => f.cm <= (s ? tankCm(s) : TANK_CM);
  // 裝飾：買過的放 decorOwned；放在魚缸裡的是 decor（位置 x 0～1）。能放幾個跟著魚缸大小
  const decorMax = (s) => 3 + 2 * tankUps(s);
  function buyDecor(s, k) {
    const d = globalThis.WEBPET_DECOR[k];
    if (!d || !hasTank(s) || s.fish.decorOwned?.[k] || !spend(s, d.price)) return false;
    s.fish.decorOwned = { ...(s.fish.decorOwned || {}), [k]: 1 };
    placeDecor(s, k, true);
    return true;
  }
  function placeDecor(s, k, on) {
    s.fish.decor = (s.fish.decor || []).filter((x) => x.k !== k);
    if (on) {
      if (!s.fish.decorOwned?.[k] || s.fish.decor.length >= decorMax(s)) return false;
      // 找一個離其他裝飾最遠的位置
      let best = 0.5, far = -1;
      for (let i = 1; i < 10; i++) { const x = i / 10, d = Math.min(1, ...s.fish.decor.map((o) => Math.abs(o.x - x))); if (d > far) { far = d; best = x; } }
      s.fish.decor.push({ k, x: best });
    }
    return true;
  }
  function moveDecor(s, k, x) { const d = (s.fish.decor || []).find((o) => o.k === k); if (d) d.x = Math.max(0.06, Math.min(0.94, x)); }
  function upgradeTank(s) {
    const n = tankUps(s);
    const W = globalThis.WEBPET_WORLD, r = TANK_UP[n];
    if (!hasTank(s) || !r || !W.canMake(s, { id: 'tankup', ...r, repeat: true }).ok) return false;
    for (const [k, q] of Object.entries(r.need)) W.take(s, k, q);
    s.inv.tankup = n + 1;
    return true;
  }
  function toTank(s, id, hooks) {
    if (!hasTank(s) || s.fish.tank.length >= tankMax(s)) return false;
    const f0 = s.fish.bucket.find((x) => x.id === id);
    if (!f0 || !fitsTank(f0, s)) return false;
    const f = takeFish(s, id); if (!f) return false;
    f.inTank = Date.now();
    s.fish.tank.push(f);
    checkAch(s, hooks);
    return true;
  }
  function fromTank(s, id) { const f = takeFish(s, id, 'tank'); if (!f) return false; s.fish.bucket.unshift(f); return true; }
  const tankHungry = (s) => s.fish.tank.length > 0 && Date.now() - (s.fish.fedAt || 0) > 24 * 3600000;
  // 餵魚：一天最多算三次（每次隔 4 小時）；魚會慢慢長大
  function feedTank(s, hooks) {
    if (!s.fish.tank.length || !(s.inv.fishfood > 0)) return false;
    s.inv.fishfood -= 1; if (!s.inv.fishfood) delete s.inv.fishfood;   // 撒一次用一包
    const now = Date.now();
    const counts = now - (s.fish.fedAt || 0) > 4 * 3600000;
    s.fish.fedAt = now;
    if (counts) {
      for (const f of s.fish.tank) {
        const sp = FISH()[f.sp];
        if (f.fry) {   // 魚苗長得快：大約三天（九次餵食）長大
          f.cm = Math.round((f.cm + sp.cm[0] * 0.08) * 10) / 10;
          if (f.cm >= sp.cm[0]) { f.cm = sp.cm[0]; delete f.fry; bump(s, 'fryGrown', 1, hooks); }
          continue;
        }
        const max = Math.min(tankCm(s), sp.cm[1] * 1.15);
        f.cm = Math.max(f.cm, Math.min(max, Math.round((f.cm + 0.3) * 10) / 10));
      }
      bump(s, 'tankFeeds', 1, hooks);
    }
    tankDaily(s, hooks);
    return true;
  }
  function cleanTank(s, hooks) { s.fish.dirt = 0; bump(s, 'tankCleans', 1, hooks); tankDaily(s, hooks); }
  // 觀賞值：越稀有、色變、養得越大越好看；魚苗還不算
  const RARE_PT = { 1: 1, 2: 2, 3: 4, 4: 8 };
  function tankScore(s) {
    let n = 0;
    for (const d of s.fish.decor || []) n += globalThis.WEBPET_DECOR[d.k]?.pt || 0;
    for (const f of s.fish.tank) {
      if (f.fry) continue;
      const sp = FISH()[f.sp];
      n += RARE_PT[sp.rare] + (f.hue != null ? 4 : 0) + (f.cm >= sp.cm[1] ? 1 : 0);
    }
    return skill(s) === 'admire' ? Math.round(n * skillBoost(s, 1.3)) : n;   // 波斯：愛看魚缸，觀賞值多三成
  }
  const tankCared = (s) => s.fish.tank.length > 0 && !tankHungry(s) && (s.fish.dirt || 0) <= 60;
  // 繁殖：一天看一次。照顧得好、還有空位時，同種有兩條大魚就可能生魚苗；魚苗少數會色變
  function tankBreed(s, now = Date.now(), hooks) {
    const d = today();
    if (!hasTank(s) || s.fish.breedDay === d) return null;
    s.fish.breedDay = d;
    if (!tankCared(s) || s.fish.tank.length >= tankMax(s)) return null;
    const by = {};
    for (const f of s.fish.tank) if (!f.fry) (by[f.sp] = by[f.sp] || []).push(f);
    const pairs = Object.entries(by).filter(([, l]) => l.length >= 2);
    if (!pairs.length) return null;
    const [sp, l] = pairs[Math.floor(Math.random() * pairs.length)];
    if (Math.random() > (l.length >= 3 ? 0.45 : 0.3)) return null;
    const parentHue = l.find((f) => f.hue != null)?.hue;
    const hue = parentHue != null && Math.random() < 0.5 ? parentHue : Math.random() < 0.08 ? 40 + Math.floor(Math.random() * 28) * 10 : null;
    const fry = { id: now + Math.random(), sp, cm: Math.round(FISH()[sp].cm[0] * 0.35 * 10) / 10, at: now, inTank: now, fry: true };
    if (hue != null) { fry.hue = hue; const dx = s.fish.dex[sp]; if (dx) dx.shiny = (dx.shiny || 0) + 1; }
    s.fish.tank.push(fry);
    s.fish.news = (s.fish.news || 0) + 1;
    bump(s, 'fry', 1, hooks);
    if (hue != null) bump(s, 'shinyFish', 1, hooks);
    hooks?.fry?.(fry);
    return fry;
  }
  // 魚缸照顧得好（有餵、不髒）：每天一次，照觀賞值給小魚乾
  function tankDaily(s, hooks) {
    const d = today();
    if (s.fish.tankDay === d || !tankCared(s)) return 0;
    const sc = tankScore(s);
    if (!sc) return 0;
    s.fish.tankDay = d;
    const n = EARN.tankDay * sc;
    earn(s, n, 'tank', hooks);
    return n;
  }

  // 有東西在等你：工具列徽章、分頁小點都看這一份，才不會一邊亮一邊不亮
  function alerts(s, now = Date.now()) {
    const W = globalThis.WEBPET_WORLD, A = globalThis.WEBPET_ANGLE, H = globalThis.WEBPET_HOME;
    let crops = false;
    try { crops = (s.farm?.plots || []).some((_, i) => W.plotInfo(s, i, now).ready); } catch { /* 還沒有農場 */ }
    const todo = (s.todos || []).some((t) => todoDue(t, new Date(now)));
    const made = Object.values(s.owned).map((p) => p.home?.n || 0);
    return {
      bite: !!(s.angle?.bite && s.angle.bite.until > now),
      bucket: (s.fish?.bucket?.length || 0) >= 38,
      trip: !!(s.explore?.trip && now >= s.explore.trip.end),
      crops,
      tank: hasTank(s) && s.fish.tank.length > 0 && (tankHungry(s) || (s.fish.dirt || 0) > 60),
      made: made.some((n) => n > 0),
      madeFull: made.some((n) => n >= (H?.CAP || Infinity)),
      todo,
      store: (s.store?.q?.length || 0) > 0,
    };
  }
  // 待辦不算在徽章和小點裡（一直亮著很煩）：改成網頁上的小動物在固定時段提一下
  const badgeCount = (a) => ['trip', 'bucket', 'crops', 'tank', 'madeFull', 'store'].filter((k) => a[k]).length;

  globalThis.WEBPET_STATE = { LOVE_MAX, loveBonus, rubLove, MOOD_TIERS, moodTier, rubMood, helper, setHelper, skillAt, HELP_ROLES, henAdult, alerts, badgeCount, repair, buyer, buyerWants, buyerPrice, sellToBuyer, weekly, goalName, goalProg, claimGoal, swapGoal, WEEK_PRIZE, WEEK_ALL, decorMax, buyDecor, placeDecor, moveDecor, waterOpen, holidayGift, anniversaries, derby, derbyTier, derbyClaim, derbyLine, derbyLeft, DERBY_PRIZE, tankMax, tankCm, tankUps, TANK_UP, upgradeTank, tankScore, tankCared, tankBreed, adoptPrice, skill, skillLv, skillK, skillBoost, skillUpPrice, upgradeSkill, SKILL_MAX, ownsDeco, buyDeco, DECO_PRICE, shareOwn, colourInfo, ownsColour, buyColour, COLOUR_PRICE, cancelPending, hasPending, setSynced, merge3, fromRaw, incoming, fitsTank, TANK_CM, incubate, tickEggs, chicksOf, HATCH_MS, MAX_CHICKS, isNight, rollFish, catchFish, fishPrice, sellFish, cookFish, releaseFish, hasTank, toTank, fromTank, tankHungry, feedTank, cleanTank, tankDaily, TANK_MAX, choose, level, loveToNext, place, pickup, addLoot, pomoStart, pomoStop, pomoFinish, addTodo, removeTodo, clearDone, undoTodo, editTodo, todoDone, todoDue, periodOf, dueOf, REPEAT, KEY, load, save, fresh, newPet, decay, earn, spend, bump, checkAch, grow, feed, buy, sell, adopt, checkin, completeTodo, pet, clamp, today , boost};
})();
