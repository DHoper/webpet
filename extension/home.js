// 家：所有養的動物都住在家裡（小視窗），不用放到網頁上也會照常生產、需要照顧。
// 網頁上「放出來」的那隻是陪你的：會長親密、陪伴值，在網頁上偶爾還會額外叼東西給你（pet.js 的技能）。
//   生產：長大、有「生產型」技能的動物，每隔一段時間做出一份東西放著，最多放 3 份，等你來收。
//         肚子太餓或心情太差就停工（照顧好才會繼續）。
//   照顧：小視窗裡一鍵餵、洗、陪玩，簡單就好；「全部照顧」一次處理所有需要的動物。
// 純邏輯，小視窗、網頁共用。存在每隻動物的 p.home = { t, n }。
(() => {
  const ST = () => globalThis.WEBPET_STATE;
  const ITEMS = globalThis.WEBPET_ITEMS, CAT = globalThis.WEBPET_CATALOG;
  const H = 3600000, CAP = 3;
  const clamp = (v) => Math.max(0, Math.min(100, v));

  // 技能 id → 在家做什麼、多久一份
  const MAKE = {
    gift: { h: 4, item: 'gift' },
    coins: { h: 3, coins: [8, 20] },
    onsen: { h: 6, item: 'onsenegg' },
    twig: { h: 3, item: 'twig' },
    eggs: { h: 6, item: 'egg' },
    milk: { h: 24, item: 'milk' },
    wool: { h: 8, item: 'wool' },
    fleece: { h: 48, item: 'fleece' },
    forage: { h: 4, pick: (s) => (Math.random() < 0.25 ? globalThis.WEBPET_WORLD?.randomSeed?.(s) || 'fruit' : 'fruit') },
    catch: { h: 24, fish: true },
    bamboo: { h: 4, item: 'bamboo' },
  };
  const makeOf = (id) => {
    const sk = globalThis.WEBPET_SKILLS?.[id];
    return sk && MAKE[sk.id] ? { ...MAKE[sk.id], skill: sk } : null;
  };
  const working = (p) => p.stage !== 'baby' && p.needs.hunger >= 20 && !p.away;   // 在家只要餵飽就會做事

  // ---------- 朋友：一起住在家裡的動物每天變熟一點；最好的朋友越熟，生產越快 ----------
  const FR = [[0, '認識'], [20, '朋友'], [50, '好朋友'], [90, '死黨']];
  const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const frLv = (pts) => FR.reduce((l, [m], i) => (pts >= m ? i : l), 0);
  function friendsTick(s) {
    const d = ST().today();
    if (s.friendDay === d) return;
    s.friendDay = d;
    s.friends = s.friends || {};
    const home = Object.keys(s.owned).filter((id) => s.owned[id].stage !== 'baby');   // 出門、旅行中也算住在一起
    for (let i = 0; i < home.length; i++) for (let j = i + 1; j < home.length; j++) {
      const a = home[i], b = home[j], k = pairKey(a, b);
      s.friends[k] = Math.min(100, (s.friends[k] || 0) + 3 + (CAT[a]?.group && CAT[a].group === CAT[b]?.group ? 1 : 0));
    }
  }
  // 這隻最熟的朋友
  function bestFriend(s, id) {
    let best = null;
    for (const [k, v] of Object.entries(s.friends || {})) {
      const [a, b] = k.split('|');
      if ((a !== id && b !== id) || !s.owned[a] || !s.owned[b]) continue;
      if (!best || v > best.pts) best = { id: a === id ? b : a, pts: v };
    }
    if (!best || best.pts < FR[1][0]) return null;
    const lv = frLv(best.pts);
    return { ...best, lv, name: FR[lv][1], next: FR[lv + 1]?.[0] ?? null };
  }
  const speed = (s, id) => (1 - 0.05 * (bestFriend(s, id)?.lv || 0)) / (ST().skillK?.(s, id) ?? 1) / (1 + (ST().loveBonus?.(s.owned[id]).make || 0));   // 親密每級快 2%   // 朋友 -5%、好朋友 -10%、死黨 -15%；技能每升一級快 10%
  // 家裡同時在做事的越多，每隻做得越慢（總產量照「隻數的平方根」長）：前期多養有感，中期收入平穩
  const slow = (h) => (h < 12 ? 2 : h < 24 ? 1.5 : 1);   // 做得快的放慢一倍；一天一次的不變
  const crowd = (s) => { const n = Object.entries(s.owned).filter(([id, p]) => makeOf(id) && working(p)).length; return Math.max(1, Math.sqrt(n / 4)); };

  // 時間經過：每隻在家的動物照進度生產
  function tick(s, now = Date.now()) {
    friendsTick(s);
    const cw = crowd(s);
    for (const [id, p] of Object.entries(s.owned)) {
      const m = makeOf(id); if (!m) continue;
      p.home = p.home || { t: now, n: 0 };
      if (!working(p) || p.home.n >= CAP) { p.home.t = now; continue; } // 停工、滿了：時間不累積
      const every = slow(m.h) * m.h * H * speed(s, id) * cw;
      while (now - p.home.t >= every && p.home.n < CAP) { p.home.n++; p.home.t += every; }
      if (p.home.n >= CAP) p.home.t = now;
    }
  }
  // 下一份還要多久（ms）；滿了或停工回傳 null
  function nextIn(s, id, now = Date.now()) {
    const m = makeOf(id), p = s.owned[id];
    if (!m || !p?.home || !working(p) || p.home.n >= CAP) return null;
    return Math.max(0, p.home.t + slow(m.h) * m.h * H * speed(s, id) * crowd(s) - now);
  }
  // 收下做好的東西
  function collect(s, id, hooks) {
    const m = makeOf(id), p = s.owned[id];
    if (!m || !p?.home?.n) return null;
    const got = { items: {}, coins: 0, fish: [] };
    for (let k = 0; k < p.home.n; k++) {
      if (m.coins) got.coins += m.coins[0] + Math.floor(Math.random() * (m.coins[1] - m.coins[0] + 1));
      else if (m.fish) { const f = ST().rollFish({ where: 'sea' }); ST().catchFish(s, f.sp, f.cm, hooks); got.fish.push(f); }
      else {
        const it = m.item || m.pick(s);
        // 好剪刀：羊毛、羊駝毛多一份；擠奶、剪毛也算成就
        const n = (it === 'wool' || it === 'fleece') ? 1 + (globalThis.WEBPET_WORLD?.tier?.(s, 'shears') || 0) : 1;
        got.items[it] = (got.items[it] || 0) + n; ST().addLoot(s, it, n);
        if (it === 'milk') ST().bump(s, 'milks', 1, hooks);
        if (it === 'wool' || it === 'fleece') ST().bump(s, 'shears', 1, hooks);
      }
    }
    if (got.coins) ST().earn(s, got.coins, 'skill', hooks);
    p.home.n = 0;
    p.love = (p.love || 0) + 1;
    return got;
  }
  function collectAll(s, hooks) {
    const out = { items: {}, coins: 0, fish: [] };
    for (const id of Object.keys(s.owned)) {
      const g = collect(s, id, hooks); if (!g) continue;
      out.coins += g.coins; out.fish.push(...g.fish);
      for (const [k, v] of Object.entries(g.items)) out.items[k] = (out.items[k] || 0) + v;
    }
    return out;
  }

  // ---------- 照顧（小視窗用，簡單版） ----------
  const baseFood = (id) => (CAT[id]?.food === 'greens' ? 'greens' : 'kibble');
  // 餵：背包有牠最愛的就用最愛的，沒有就用基本飼料（都從背包拿）
  function feed(s, id, hooks, plain = false) {   // plain：就給飼料（不自動拿背包裡的最愛）
    const p = s.owned[id], spec = CAT[id];
    if (!p) return null;
    if (p.needs.hunger >= 95) return { full: true };
    const fav = !plain && s.inv[spec.fav] > 0 && ITEMS[spec.fav]?.kind === 'food' ? spec.fav : null;
    const food = fav || baseFood(id), it = ITEMS[food];
    if (!(s.inv[food] > 0)) return { why: `沒有${it?.name || '飼料'}了，到商店買` };
    s.inv[food]--; if (!s.inv[food]) delete s.inv[food];
    p.needs.hunger = clamp(p.needs.hunger + (it?.hunger || 40));
    p.needs.mood = clamp(p.needs.mood + (it?.mood || 6) * (fav ? 2 : 1));
    p.love = (p.love || 0) + (fav ? 3 : 1);
    ST().bump(s, 'feeds', 1, hooks);
    ST().grow(s, (it?.growth || 5) * (fav ? 1.5 : 1), hooks, id);
    if (food === 'corn' && makeOf(id)?.item === 'egg' && p.home) p.home.t -= H;   // 母雞吃玉米：下一顆蛋早一小時
    return { food, fav: !!fav };
  }
  function bath(s, id, hooks) {
    const p = s.owned[id]; if (!p) return null;
    if (p.needs.clean >= 95) return { clean: true };
    p.needs.clean = 100;
    p.needs.mood = clamp(p.needs.mood + (CAT[id]?.hates?.includes('bath') ? -4 : 4));
    ST().bump(s, 'baths', 1, hooks); ST().grow(s, 4, hooks, id);
    return { hated: !!CAT[id]?.hates?.includes('bath') };
  }
  // 摸摸（小視窗裡用滑鼠搓）：跟網頁上共用一天的上限，到上限後只剩愛心
  function rub(s, id, hooks) {
    const p = s.owned[id]; if (!p) return null;
    const d = ST().today();
    if (s.daily?.d !== d) s.daily = { d, rub: 0, min: 0, acc: s.daily?.acc || 0 };
    ST().rubMood(p, 1);
    if (s.daily.rub >= (globalThis.WEBPET_EARN?.rubDay || 40)) return { cap: true };
    s.daily.rub++;
    ST().rubLove(s, p);
    ST().grow(s, 1, hooks, id);
    return { ok: true };
  }
  // 陪玩：隨時都能玩，但剛玩過興致不高：離上次越久加越多，30 分鐘以上玩滿 +18；一分鐘內連按不算；太睏玩不動
  const PLAY_FULL = 30 * 60000, PLAY_GAP = 60000;
  function play(s, id, hooks) {
    const p = s.owned[id]; if (!p) return null;
    const now = Date.now(), since = now - (p.playedAt || 0);
    if (since < PLAY_GAP) return { tired: true, left: PLAY_GAP - since };
    if (p.needs.energy < 12) return { sleepy: true };
    const k = Math.min(1, since / PLAY_FULL), gain = Math.max(3, Math.round(18 * k));
    p.playedAt = now;
    p.needs.mood = clamp(p.needs.mood + gain); p.needs.energy = clamp(p.needs.energy - 8);
    if (k >= 0.5) p.love = (p.love || 0) + 2;
    ST().grow(s, Math.max(1, Math.round(3 * k)), hooks, id);
    return { ok: true, gain, max: k >= 1 };
  }
  // ---------- 背包的東西拿給任何一隻用（不用先帶出門） ----------
  // 能用的：食物、料理、有 feed 的東西（牛奶）、成長奶瓶
  const usable = (k) => { const it = ITEMS[k]; return !!it && (it.kind === 'food' || it.kind === 'boost' || !!it.feed); };
  // 不能給這隻的原因（可以就回 null）
  function whyNot(s, id, k) {
    const p = s.owned[id], it = ITEMS[k];
    if (!p || !usable(k)) return '不能用';
    if (it.kind === 'boost') return p.stage === 'baby' ? null : '已經長大了';
    if (!globalThis.WEBPET_EATS(id, k)) return '不吃這個';
    if (p.needs.hunger >= 95) return '吃不下了';
    return null;
  }
  function useOn(s, id, k, hooks) {
    if (!(s.inv[k] > 0)) return null;
    const why = whyNot(s, id, k);
    if (why) return { why };
    const it = ITEMS[k], p = s.owned[id];
    if (it.kind === 'boost') return ST().boost(s, k, hooks, id) ? { grew: true } : null;
    const f = it.feed || it, fav = CAT[id]?.fav === k;
    s.inv[k]--; if (!s.inv[k]) delete s.inv[k];
    p.needs.hunger = clamp(p.needs.hunger + (f.hunger || 0));
    p.needs.mood = clamp(p.needs.mood + (f.mood || 0) * (fav ? 2 : 1));
    p.love = (p.love || 0) + (fav ? 3 : 1);
    ST().bump(s, 'feeds', 1, hooks);
    if (fav) ST().bump(s, 'favs', 1, hooks);
    ST().grow(s, (f.growth || 0) * (fav ? 1.5 : 1), hooks, id);
    if (k === 'corn' && makeOf(id)?.item === 'egg' && p.home) p.home.t -= H;   // 母雞吃玉米：下一顆蛋早一小時
    return { fav };
  }
  // 哪些需要照顧（給「全部照顧」和紅點用）：在家的只看餓不餓；放出來的那隻才看髒、心情
  const atHome = (s, id) => id !== s.active;
  const needs = (p, home = false) => ({ hungry: p.needs.hunger < 50, dirty: !home && p.needs.clean < 50, sad: !home && p.needs.mood < 40 });
  // 全部照顧：餵基本飼料（最愛的留給你自己餵），回 { n: 照顧了幾隻, hungry: 沒東西吃還餓著的幾隻, food: 缺的那種 }
  function careAll(s, hooks) {
    let n = 0, hungry = 0, lack = null;
    for (const [id, p] of Object.entries(s.owned)) {
      const w = needs(p, atHome(s, id));
      let did = false;
      if (w.hungry) { const r = feed(s, id, hooks, true); if (r?.food) did = true; else if (r?.why) { hungry++; lack = baseFood(id); } }
      if (w.dirty) { const b = bath(s, id, hooks); if (b && !b.clean) did = true; }
      if (w.sad && play(s, id, hooks)?.ok) did = true;
      if (did) n++;
    }
    return { n, hungry, lack };
  }

  // 自動餵食器：在家的動物餓了（< 50）就從背包拿基本飼料吃，一次最多兩份；回吃了幾份
  function autoFeed(s, hooks) {
    if (!(s.inv?.feeder > 0)) return 0;
    let n = 0;
    for (const [id, p] of Object.entries(s.owned)) {
      if (!atHome(s, id) || s.explore?.trip?.pet === id) continue;   // 出門旅行的不在家
      for (let k = 0; k < 2 && p.needs.hunger < 50; k++) { if (!feed(s, id, hooks, true)?.food) break; n++; }
    }
    if (n) s.feederLog = { t: Date.now(), n: (s.feederLog?.n || 0) + n };
    return n;
  }
  globalThis.WEBPET_HOME = { autoFeed, atHome, bestFriend, FR, pairKey, MAKE, CAP, makeOf, working, tick, nextIn, collect, collectAll, feed, bath, play, rub, baseFood, careAll, needs, usable, whyNot, useOn };
})();
