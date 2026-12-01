// 探索：挖掘、旅行、收藏。素材來自電子雞（礦石、紀念品、挖掘道具）。
// 跟牧場互通的地方：
//   挖掘 ──礦石──▶ 鍛造；──原石──▶ 工坊敲開 ──寶石──▶ 市集賣／收藏；鍛造的刮刀讓挖掘更快
//   烹飪 ──料理（便當）──▶ 旅行 ──紀念品──▶ 收藏；第一次拿到 → 名聲 → 牧場等級
//   動物技能：臘腸犬聞得到哪裡有東西、體力多 2；小馬旅行快三成；長頸鹿旅行可能多帶一個
// 存檔在 st.explore；純邏輯，小視窗和網頁共用。
(() => {
  const ITEMS = globalThis.WEBPET_ITEMS, WD = globalThis.WEBPET_WORLD;
  if (!ITEMS || !WD) return;
  const H = 3600000;
  const today = () => new Date().toLocaleDateString('sv');

  // ---------- 寶石：tier 1 常見 → 4 傳說 ----------
  const GEMS = [
    ['quartz', '白水晶', 1], ['amethyst', '紫水晶', 1], ['citrine', '黃水晶', 1], ['rosequartz', '粉晶', 1], ['smoky', '煙晶', 1],
    ['pyrite', '黃鐵礦', 1], ['galena', '方鉛礦', 1], ['greenfluor', '綠螢石', 1], ['purplefluor', '紫螢石', 1], ['marble', '花蓮大理石', 1],
    ['malachite', '孔雀石', 2], ['azurite', '藍銅礦', 2], ['celestite', '天青石', 2], ['garnet', '石榴石', 2], ['peridot', '橄欖石', 2],
    ['moonstone', '月光石', 2], ['labradorite', '拉長石', 2], ['turquoise', '綠松石', 2], ['rhodo', '菱錳礦', 2], ['amber', '琥珀', 2],
    ['lapis', '青金石', 3], ['topaz', '黃玉', 3], ['aquamarine', '海藍寶', 3], ['watermelon', '西瓜碧璽', 3], ['opal', '蛋白石', 3], ['bismuth', '鉍晶體', 3],
    ['emerald', '祖母綠', 4], ['ruby', '紅寶石', 4], ['sapphire', '藍寶石', 4], ['diamond', '鑽石原石', 4],
  ];
  const TIER = { 1: { name: '常見', sell: 18 }, 2: { name: '少見', sell: 50 }, 3: { name: '稀有', sell: 130 }, 4: { name: '傳說', sell: 380 } };
  for (const [k, name, t] of GEMS) ITEMS[`gem_${k}`] = { name, kind: 'gem', tier: t, sell: TIER[t].sell + (k.length % 5) * Math.round(TIER[t].sell / 10), desc: TIER[t].name };

  // ---------- 紀念品：每個旅行地點一組 ----------
  const SOUV = {
    lantern: '紅燈籠', teapot: '小茶壺', minerhat: '礦工帽', chihkan: '赤崁樓模型', fortune: '籤筒', windlion_tn: '劍獅', shisa: '風獅爺',
    marble_orn: '大理石擺件', totem: '木雕圖騰', whale: '鯨魚模型', wenshi: '文石', glassfloat: '玻璃浮球', gaillardia: '天人菊盆栽',
    tokyotower: '東京鐵塔模型', lucky_cat: '招財貓', shinkansen: '新幹線模型', omamori: '御守', fan: '摺扇', foxmask: '狐狸面具',
    woodbear: '木雕熊', sanshin: '三線琴', bottle: '星砂瓶', namsan: '南山塔模型',
    elephant: '木雕大象', tuktuk: '嘟嘟車模型', thaisilk: '泰絲抱枕',
    camel: '金駱駝', pyramid: '金字塔模型', sphinx: '人面獅身像', scarab: '聖甲蟲',
    eiffel: '艾菲爾鐵塔模型', beret: '貝雷帽', lavender: '薰衣草香包',
    aurora: '極光明信片', viking: '維京頭盔', snowglobe: '雪花玻璃球',
  };
  const TRIPS = [
    { id: 'tw', name: '台灣環島', hours: 1, lv: 1, coins: [30, 60], pool: ['lantern', 'teapot', 'minerhat', 'chihkan', 'fortune', 'windlion_tn', 'shisa', 'marble_orn', 'totem', 'whale', 'wenshi', 'glassfloat', 'gaillardia'] },
    { id: 'jp', name: '日本、韓國', hours: 3, lv: 2, coins: [60, 110], pool: ['tokyotower', 'lucky_cat', 'shinkansen', 'omamori', 'fan', 'foxmask', 'woodbear', 'sanshin', 'bottle', 'namsan'] },
    { id: 'th', name: '泰國', hours: 4, lv: 3, coins: [80, 140], pool: ['elephant', 'tuktuk', 'thaisilk'] },
    { id: 'eg', name: '埃及', hours: 6, lv: 4, coins: [120, 200], pool: ['camel', 'pyramid', 'sphinx', 'scarab'] },
    { id: 'fr', name: '法國', hours: 6, lv: 4, coins: [120, 200], pool: ['eiffel', 'beret', 'lavender'] },
    { id: 'no', name: '北歐', hours: 8, lv: 5, coins: [160, 260], pool: ['aurora', 'viking', 'snowglobe'] },
  ];
  for (const t of TRIPS) for (const k of t.pool) ITEMS[`sv_${k}`] = { name: SOUV[k], kind: 'souvenir', trip: t.id, desc: t.name };

  // ---------- 挖掘道具 ----------
  Object.assign(ITEMS, {
    rough_s: { name: '小原石', kind: 'material', sell: 8, desc: '在工坊敲開，裡面有寶石' },
    rough_l: { name: '大原石', kind: 'material', sell: 20, desc: '在工坊敲開，比較容易出好寶石' },
    orebox: { name: '礦石寶箱', kind: 'loot', sell: 60, desc: '打開有三顆寶石' },
    nugget: { name: '金塊', kind: 'loot', sell: 220, desc: '地底最深處才有' },
    charm: { name: '幸運福袋', kind: 'tool', price: 80, desc: '下次敲原石，好寶石的機會變高', lv: 2 },
    stamina: { name: '能量飲', kind: 'tool', price: 30, desc: '挖掘體力 +4' },
    scraper: { name: '鐵鏟', kind: 'gear', price: 0, desc: '挖一下等於兩下' },
  });
  globalThis.WEBPET_SHOP.push('stamina', 'charm');
  WD.FORGE.splice(WD.FORGE.findIndex((r) => r.id === 'yarn'), 0, { id: 'scraper', need: { ingot: 2, twig: 1 } });

  // ---------- 挖掘場：側面剖開的土層 ----------
  const COLS = 7, ROWS = 5, ENERGY = 8;
  const HP = [1, 2, 2, 3, 4];               // 越深越硬
  // 每層會挖到什麼（權重）；gemN = 那個等級的寶石
  const LOOT = [
    [['', 38], ['twig', 18], ['clover', 10], ['ore', 22], ['worm', 12]],
    [['', 35], ['ore', 35], ['rough_s', 30]],
    [['', 30], ['ore', 20], ['rough_s', 30], ['gem1', 20]],
    [['', 25], ['rough_s', 20], ['rough_l', 25], ['gem1', 15], ['gem2', 15]],
    [['', 20], ['rough_l', 30], ['gem2', 20], ['gem3', 15], ['orebox', 10], ['nugget', 5]],
  ];
  const rng = (seed) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pick = (R, list) => { const sum = list.reduce((a, x) => a + x[1], 0); let r = R() * sum; for (const [k, w] of list) if ((r -= w) < 0) return k; return list[0][0]; };
  const gemOfTier = (R, t) => { const l = GEMS.filter((g) => g[2] === t); return `gem_${l[Math.floor(R() * l.length)][0]}`; };
  const skill = (s) => globalThis.WEBPET_STATE?.skill?.(s);
  // 挖掘幫手：帶哪隻出門，挖掘就有不同的幫忙
  const PERKS = {
    dachshund: { name: '臘腸犬', text: '聞得到哪格有東西，體力 +2' },
    rabbit: { name: '兔子', text: '上面三層的土一下就挖開' },
    hamster: { name: '倉鼠', text: '挖到東西有兩成機會多一個' },
  };
  const perk = (s) => (s.owned?.[s.active]?.stage === 'baby' ? null : PERKS[s.active] || null);
  const maxEnergy = (s) => ENERGY + (s.active === 'dachshund' && perk(s) ? 2 : 0);

  function ensure(s) {
    if (!s.explore) s.explore = {};
    const d0 = { day: '', energy: 0, grid: [], found: {}, trip: null };
    for (const k in d0) if (!(k in s.explore)) s.explore[k] = d0[k];
    if (s.explore.day !== today()) {   // 每天換一片新的挖掘場、體力回滿
      const R = rng(`dig-${today()}-${s.created || ''}`);
      s.explore.day = today();
      s.explore.energy = maxEnergy(s);
      s.explore.grid = Array.from({ length: COLS * ROWS }, (_, i) => {
        const d = Math.floor(i / COLS);
        let item = pick(R, LOOT[d]);
        if (/^gem\d$/.test(item)) item = gemOfTier(R, +item[3]);
        return { hp: HP[d], item, open: false };
      });
    }
    return s.explore;
  }
  // 能挖：最上面一層，或旁邊已經挖開
  function diggable(s, i) {
    const g = ensure(s).grid, c = i % COLS, r = Math.floor(i / COLS);
    if (!g[i] || g[i].open) return false;
    if (r === 0) return true;
    return [[0, -1], [-1, 0], [1, 0], [0, 1]].some(([dx, dy]) => { const x = c + dx, y = r + dy; return x >= 0 && x < COLS && y >= 0 && y < ROWS && g[y * COLS + x].open; });
  }
  function dig(s, i, hooks) {
    const e = ensure(s), t = e.grid[i];
    if (!diggable(s, i)) return { ok: false, why: '只能挖已經挖開那格的旁邊' };
    if (e.energy <= 0) return { ok: false, why: '今天挖不動了，明天再來（能量飲可以補體力）' };
    e.energy--;
    const row = Math.floor(i / COLS);
    t.hp -= (s.gear?.scraper ? 2 : 1) + (s.active === 'rabbit' && perk(s) && row < 3 ? 9 : 0);
    if (t.hp > 0) return { ok: true, hit: true };
    t.open = true;
    s.stats.digs = (s.stats.digs || 0) + 1;
    if (t.item) {
      const extra = s.active === 'hamster' && perk(s) && Math.random() < 0.2 ? 1 : 0;
      s.inv[t.item] = (s.inv[t.item] || 0) + 1 + extra;
      const first = find(s, t.item);
      return { ok: true, broke: true, item: t.item, first, extra };
    }
    return { ok: true, broke: true };
  }
  // 記錄第一次拿到：寶石、紀念品 → 名聲
  function find(s, k) {
    const it = ITEMS[k]; if (!it || (it.kind !== 'gem' && it.kind !== 'souvenir')) return false;
    const e = ensure(s);
    if (e.found[k]) return false;
    e.found[k] = Date.now();
    s.market.rep += it.kind === 'souvenir' ? 5 : 1 + it.tier;
    return true;
  }
  function drink(s) {
    if (!(s.inv.stamina > 0)) return false;
    s.inv.stamina--; if (!s.inv.stamina) delete s.inv.stamina;
    ensure(s).energy += 4;
    return true;
  }
  // 敲原石
  const CRACK = { rough_s: [[1, 80], [2, 18], [3, 2]], rough_l: [[1, 30], [2, 50], [3, 17], [4, 3]] };
  function crack(s, k) {
    if (!(s.inv[k] > 0) || !CRACK[k]) return null;
    const R = Math.random;
    let t = +pick(R, CRACK[k].map(([a, w]) => [String(a), w]));
    const lucky = s.inv.charm > 0;
    if (lucky) { t = Math.max(t, +pick(R, CRACK[k].map(([a, w]) => [String(a), w]))); s.inv.charm--; if (!s.inv.charm) delete s.inv.charm; }
    s.inv[k]--; if (!s.inv[k]) delete s.inv[k];
    const gem = gemOfTier(R, t);
    s.inv[gem] = (s.inv[gem] || 0) + 1;
    s.stats.cracked = (s.stats.cracked || 0) + 1;
    return { gem, first: find(s, gem), lucky };
  }
  function openBox(s) {
    if (!(s.inv.orebox > 0)) return null;
    s.inv.orebox--; if (!s.inv.orebox) delete s.inv.orebox;
    const out = [];
    for (let n = 0; n < 3; n++) { const t = +pick(Math.random, [['1', 50], ['2', 35], ['3', 13], ['4', 2]]); const g = gemOfTier(Math.random, t); s.inv[g] = (s.inv[g] || 0) + 1; out.push({ gem: g, first: find(s, g) }); }
    return out;
  }

  // ---------- 旅行 ----------
  const bentos = (s) => Object.keys(s.inv).filter((k) => s.inv[k] > 0 && ITEMS[k]?.dish).sort((a, b) => ITEMS[a].sell - ITEMS[b].sell);
  const travelers = (s) => Object.keys(s.owned).filter((id) => id !== s.active && s.owned[id].stage !== 'baby');
  const tripHours = (s, t, pet) => t.hours * (pet === 'horse' ? 0.7 : 1);
  function canGo(s, id, pet) {
    const t = TRIPS.find((x) => x.id === id), e = ensure(s);
    if (!t) return { ok: false, why: '' };
    if (e.trip) return { ok: false, why: '已經有動物在旅行了' };
    if (WD.level(s) < t.lv) return { ok: false, why: `牧場等級 ${t.lv} 才能去` };
    if (!travelers(s).length) return { ok: false, why: '要有第二隻長大的動物，一隻陪你、一隻出門' };
    if (pet && !travelers(s).includes(pet)) return { ok: false, why: '帶出門的那隻要留在家' };
    if (!bentos(s).length) return { ok: false, why: '要帶一個便當：工坊做的料理都可以' };
    return { ok: true };
  }
  function go(s, id, pet, bento) {
    const c = canGo(s, id, pet); if (!c.ok) return c;
    const t = TRIPS.find((x) => x.id === id);
    bento = bento && s.inv[bento] > 0 && ITEMS[bento].dish ? bento : bentos(s)[0];
    s.inv[bento]--; if (!s.inv[bento]) delete s.inv[bento];
    const now = Date.now();
    ensure(s).trip = { id, pet, bento, start: now, end: now + tripHours(s, t, pet) * H };
    return { ok: true };
  }
  function tripInfo(s, now = Date.now()) {
    const tr = ensure(s).trip; if (!tr) return null;
    const t = TRIPS.find((x) => x.id === tr.id);
    return { ...tr, trip: t, done: now >= tr.end, t: Math.min(1, (now - tr.start) / (tr.end - tr.start)), leftMs: Math.max(0, tr.end - now) };
  }
  function comeBack(s, hooks) {
    const info = tripInfo(s); if (!info?.done) return null;
    const t = info.trip, e = ensure(s), R = Math.random;
    const have = (k) => e.found[`sv_${k}`];
    let n = 1 + (t.hours >= 6 ? 1 : 0) + (info.pet === 'giraffe' && R() < 0.3 ? 1 : 0) + (ITEMS[info.bento]?.sell >= 80 ? 1 : 0);
    const got = [];
    while (n-- > 0) {
      const fresh = t.pool.filter((k) => !have(k) && !got.includes(`sv_${k}`));
      const k = fresh.length && R() < 0.65 ? fresh[Math.floor(R() * fresh.length)] : t.pool[Math.floor(R() * t.pool.length)];
      const key = `sv_${k}`;
      s.inv[key] = (s.inv[key] || 0) + 1;
      got.push(key);
    }
    const coins = t.coins[0] + Math.floor(R() * (t.coins[1] - t.coins[0] + 1));
    s.coins += coins; hooks?.coins?.(coins);
    const first = got.filter((k) => find(s, k));
    s.stats.trips = (s.stats.trips || 0) + 1;
    e.trip = null;
    return { got, first, coins, pet: info.pet, trip: t };
  }

  globalThis.WEBPET_EXPLORE = {
    GEMS, TIER, TRIPS, SOUV, COLS, ROWS, HP,
    ensure, diggable, dig, drink, crack, openBox, find, maxEnergy, perk, PERKS,
    bentos, travelers, canGo, go, tripInfo, comeBack, tripHours,
  };
})();
