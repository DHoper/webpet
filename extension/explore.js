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
    rough_s: { name: '小原石', kind: 'material', sell: 8, desc: '在探索的「原石」敲開，裡面有寶石' },
    rough_l: { name: '大原石', kind: 'material', sell: 20, desc: '在探索的「原石」敲開，比較容易出好寶石' },
    orebox: { name: '礦石寶箱', kind: 'loot', sell: 60, desc: '打開有三顆寶石' },
    nugget: { name: '金塊', kind: 'loot', sell: 220, desc: '地底最深處才有' },
    charm: { name: '幸運福袋', kind: 'tool', price: 80, desc: '下次敲原石，好寶石的機會變高', lv: 2 },
    stamina: { name: '能量飲', kind: 'tool', price: 30, desc: '挖掘體力 +4' },
    scraper: { name: '鐵鏟', kind: 'gear', price: 300, desc: '挖一下等於兩下' },
    drill: { name: '鑽頭', kind: 'gear', desc: '挖一下等於三下' },
    drill2: { name: '金鑽頭', kind: 'gear', desc: '挖一下等於四下' },
    lamp: { name: '礦燈', kind: 'gear', price: 250, lv: 2, desc: '照得到挖開那格旁邊藏著什麼' },
    lamp2: { name: '寶石礦燈', kind: 'gear', desc: '照得到兩格遠藏著什麼' },
    boots1: { name: '礦工靴', kind: 'gear', price: 280, lv: 2, desc: '挖掘體力上限 +2' },
    boots2: { name: '鐵頭礦工靴', kind: 'gear', desc: '挖掘體力上限 +4' },
    boots3: { name: '金邊礦工靴', kind: 'gear', desc: '挖掘體力上限 +6' },
    bomb: { name: '炸藥', kind: 'tool', price: 45, lv: 3, desc: '一次炸開九格（花 1 體力）' },
  });
  // ---------- 化石：越深越稀有，收集用 ----------
  const FOSSILS = [
    ['trilobite', '三葉蟲', 1, 40], ['fern', '蕨類化石', 1, 35], ['ammonite', '菊石', 2, 70], ['fishfossil', '魚化石', 2, 80],
    ['amberbug', '琥珀蚊', 3, 140], ['dinotooth', '恐龍牙', 3, 160], ['tusk', '猛瑪象牙', 4, 260], ['dinoskull', '恐龍頭骨', 5, 420],
    ['nautilus', '鸚鵡螺', 2, 75], ['footprint', '足跡化石', 3, 130], ['saber', '劍齒虎牙', 4, 240], ['archaeo', '始祖鳥', 5, 400],
  ];
  for (const [k, name, f, sell] of FOSSILS) ITEMS[`fo_${k}`] = { name, kind: 'fossil', floor: f, sell, desc: `第 ${f} 層以下` };
  globalThis.WEBPET_SHOP.push('scraper', 'lamp', 'boots1', 'stamina', 'charm', 'bomb');
  WD.FORGE.splice(WD.FORGE.findIndex((r) => r.id === 'yarn'), 0, { id: 'drill', need: { ingot: 4, ore: 3 }, lv: 3 }, { id: 'drill2', need: { ingot: 3, nugget: 2 }, lv: 4 },
    { id: 'lamp2', need: { ingot: 2, '@gem:3': 1 }, lv: 4 }, { id: 'boots2', need: { ingot: 3, wool: 2 }, lv: 3 }, { id: 'boots3', need: { ingot: 2, nugget: 1, fleece: 1 }, lv: 5 });

  // ---------- 挖掘場：側面剖開的土層 ----------
  // 礦坑會一直留著：最下面一排藏著往下的梯子，挖到就能下一層，越深越硬、東西越好。
  // 土太硬（硬度超過力道 8 倍）就挖不動，要更好的鏟子；挖不動或挖膩了可以隨時換一座新礦坑從第 1 層開始。
  const COLS = 7, ROWS = 5, ENERGY = 8, REGEN = 60 * 60000;   // 體力每小時回 1
  const HP = [1, 2, 2, 3, 4];               // 越深越硬（第 2 層起每層再 +1）
  // 每一段深度會挖到什麼（權重）；gemN = 那個等級的寶石。深度＝排數＋(層數-1)
  const LOOT = [
    [['', 38], ['twig', 18], ['clover', 10], ['ore', 22], ['worm', 12]],
    [['', 35], ['ore', 35], ['rough_s', 30]],
    [['', 30], ['ore', 20], ['rough_s', 30], ['gem1', 20]],
    [['', 25], ['rough_s', 20], ['rough_l', 25], ['gem1', 15], ['gem2', 15]],
    [['', 20], ['rough_l', 30], ['gem2', 20], ['gem3', 15], ['orebox', 10], ['nugget', 5]],
    [['', 18], ['ore', 12], ['rough_l', 26], ['gem2', 16], ['gem3', 18], ['orebox', 6], ['nugget', 4]],
    [['', 15], ['ore', 10], ['rough_l', 20], ['gem3', 24], ['gem4', 6], ['orebox', 14], ['nugget', 11]],
    [['', 14], ['ore', 8], ['rough_l', 16], ['gem3', 22], ['gem4', 10], ['orebox', 14], ['nugget', 16]],
    [['', 12], ['ore', 6], ['rough_l', 12], ['gem3', 20], ['gem4', 16], ['orebox', 16], ['nugget', 18]],
    [['', 10], ['ore', 6], ['rough_l', 10], ['gem3', 16], ['gem4', 22], ['orebox', 16], ['nugget', 20]],
  ];
  const TOO_HARD = 8;   // 一格的硬度超過力道的幾倍就挖不動
  const tooHard = (s, t) => t.hp > (power(s) + (skill(s) === 'burrow' && t.t !== 'rock' ? 1 : 0)) * TOO_HARD;
  const rng = (seed) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pick = (R, list) => { const sum = list.reduce((a, x) => a + x[1], 0); let r = R() * sum; for (const [k, w] of list) if ((r -= w) < 0) return k; return list[0][0]; };
  const gemOfTier = (R, t) => { const l = GEMS.filter((g) => g[2] === t); return `gem_${l[Math.floor(R() * l.length)][0]}`; };
  const skill = (s) => globalThis.WEBPET_STATE?.skill?.(s);
  // 挖掘幫手：帶哪隻出門，挖掘就有不同的幫忙
  const PERKS = {
    dachshund: { name: '臘腸犬', text: '聞得到哪格有東西，體力上限 +2' },
  };
  const perk = (s) => (s.owned?.[s.active]?.stage === 'baby' ? null : PERKS[s.active] || null);
  const has = (s, id) => s.active === id && !!perk(s);
  // 礦工靴：體力上限 +2／+4／+6（鍛造）
  const maxEnergy = (s) => ENERGY + (has(s, 'dachshund') ? 2 : 0) + 2 * WD.tier(s, 'boots');
  const night = (t = Date.now()) => { const h = new Date(t).getHours(); return h >= 18 || h < 6; };
  const regenMs = () => REGEN;

  // 一層的格子：t＝'rock' 硬石、'ladder' 梯子、'spring' 地下泉（補體力）
  function genGrid(s, floor) {
    const R = rng(`dig-${ensure0(s).mine || today()}-${s.created || ''}-${floor}`);
    const grid = Array.from({ length: COLS * ROWS }, (_, i) => {
      const r = Math.floor(i / COLS), d = Math.min(LOOT.length - 1, r + floor - 1);
      let item = pick(R, LOOT[d]);
      if (/^gem\d$/.test(item)) item = gemOfTier(R, +item[3]);
      return { hp: HP[r] + floor - 1, item, open: false };
    });
    const at = (r0, r1) => r0 * COLS + Math.floor(R() * (r1 - r0 + 1) * COLS);
    grid[(ROWS - 1) * COLS + Math.floor(R() * COLS)].t = 'ladder';
    // 化石：這一層挖得到的幾種裡挑 1～2 個
    const fos = FOSSILS.filter((f) => f[2] <= floor);
    for (let n = floor >= 3 ? 2 : 1; n-- > 0;) { const c = grid[at(2, ROWS - 1)]; if (!c.t) c.item = `fo_${fos[Math.floor(R() * fos.length)][0]}`; }
    if (floor >= 2) {
      const c = grid[at(1, ROWS - 2)]; if (!c.t) { c.t = 'spring'; c.item = ''; }
      for (let n = Math.min(6, 2 + floor); n-- > 0;) { const k = at(1, ROWS - 1), c = grid[k]; if (!c.t) { c.t = 'rock'; c.hp = 5 + Math.round(floor * 1.5); c.item = R() < 0.5 ? 'ore' : ''; } }
    }
    for (const c of grid) c.h0 = c.hp;   // 原本多硬（畫裂痕用）
    return grid;
  }
  function ensure0(s) {
    if (!s.explore) s.explore = {};
    const d0 = { day: '', energy: 0, grid: [], found: {}, trip: null, floor: 1, regen: 0, mine: 0 };
    for (const k in d0) if (!(k in s.explore)) s.explore[k] = d0[k];
    return s.explore;
  }
  function ensure(s) {
    const e = ensure0(s);
    if (e.day !== today()) { e.day = today(); e.energy = Math.max(e.energy, maxEnergy(s)); e.regen = Date.now(); }   // 每天體力回滿（礦坑不換）
    if (!e.mine) e.mine = Date.now();
    if (!e.grid.length) e.grid = genGrid(s, e.floor || 1);
    // 體力慢慢回來
    const now = Date.now(), max = maxEnergy(s);
    if (e.energy >= max) e.regen = now;
    else { const R = regenMs(s); if (now - (e.regen || now) >= R) { const n = Math.floor((now - e.regen) / R); e.energy = Math.min(max, e.energy + n); e.regen += n * R; } }
    return e;
  }
  const regenLeft = (s) => { const e = ensure(s); return e.energy >= maxEnergy(s) ? 0 : Math.max(0, regenMs(s) - (Date.now() - e.regen)); };
  // 能挖：最上面一層，或旁邊已經挖開
  function diggable(s, i) {
    const g = ensure(s).grid, c = i % COLS, r = Math.floor(i / COLS);
    if (!g[i] || g[i].open) return false;
    if (r === 0) return true;
    return [[0, -1], [-1, 0], [1, 0], [0, 1]].some(([dx, dy]) => { const x = c + dx, y = r + dy; return x >= 0 && x < COLS && y >= 0 && y < ROWS && g[y * COLS + x].open; });
  }
  const power = (s) => 1 + WD.tier(s, 'shovel');
  // 一格被挖開：拿東西、泉水補體力
  function openCell(s, i) {
    const e = ensure(s), t = e.grid[i];
    t.open = true; t.hp = 0;
    s.stats.digs = (s.stats.digs || 0) + 1;
    const out = { i };
    if (t.t === 'spring') { out.spring = 3; e.energy += 3; }
    if (t.t === 'ladder') out.ladder = true;
    if (t.item) {
      const extra = 0;
      s.inv[t.item] = (s.inv[t.item] || 0) + 1 + extra;
      Object.assign(out, { item: t.item, extra, first: find(s, t.item) });
      if (ITEMS[t.item]?.kind === 'fossil') s.stats.fossils = (s.stats.fossils || 0) + 1;
    }
    return out;
  }
  function dig(s, i, hooks) {
    const e = ensure(s), t = e.grid[i];
    if (!diggable(s, i)) return { ok: false, why: '只能挖已經挖開那格的旁邊' };
    if (tooHard(s, t)) return { ok: false, hard: true, why: '太硬了，挖不動，要更好的鏟子' };
    if (e.energy <= 0) return { ok: false, why: '沒體力了，等一下會慢慢回來' };
    e.energy--;
    t.hp -= power(s) + (skill(s) === 'burrow' && t.t !== 'rock' ? 1 : 0);   // 兔子挖地洞：挖土每下多 1（硬石不算）
    if (t.hp > 0) return { ok: true, hit: true };
    return { ok: true, broke: true, ...openCell(s, i) };
  }
  // 炸藥：以這格為中心炸開 3×3（要挨著挖開的地方或在最上面一排）
  function blast(s, i) {
    const e = ensure(s);
    if (!(s.inv.bomb > 0)) return { ok: false, why: '沒有炸藥' };
    if (!diggable(s, i)) return { ok: false, why: '只能炸已經挖開那格的旁邊' };
    if (e.energy <= 0) return { ok: false, why: '沒體力了' };
    e.energy--; s.inv.bomb--; if (!s.inv.bomb) delete s.inv.bomb;
    const c0 = i % COLS, r0 = Math.floor(i / COLS), got = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = c0 + dx, y = r0 + dy; if (x < 0 || x >= COLS || y < 0 || y >= ROWS) continue;
      const k = y * COLS + x; if (!e.grid[k].open) got.push(openCell(s, k));
    }
    return { ok: true, blast: true, got };
  }
  // 下一層：要先挖到梯子
  const ladderOpen = (s) => ensure(s).grid.some((c) => c.t === 'ladder' && c.open);
  // 視野：越深越暗，只看得到挖開的地方附近（礦燈每一階多看一格）。看不到的格子不知道是硬石、梯子還是泉水
  //   第 1～2 層全部看得到；第 3～5 層看兩格；第 6 層以下看一格
  function sight(s) {
    const f = ensure(s).floor || 1, base = f <= 2 ? 99 : f <= 5 ? 2 : 1;
    return base + WD.tier(s, 'lamp');
  }
  function visible(s, i, R = sight(s)) {
    if (R >= 99) return true;
    const g = ensure(s).grid, x = i % COLS, y = Math.floor(i / COLS);
    if (y + 1 <= R) return true;   // 從洞口往下看
    for (let k = 0; k < g.length; k++) if (g[k].open && Math.abs((k % COLS) - x) + Math.abs(Math.floor(k / COLS) - y) <= R) return true;
    return false;
  }
  // 換一座新礦坑：隨時可以，回到第 1 層
  function newMine(s) {
    const e = ensure(s);
    e.mine = Date.now(); e.floor = 1; e.grid = genGrid(s, 1);
    return true;
  }
  // 這層還有能挖的格子嗎（全部挖開或剩下的都太硬）
  const stuck = (s) => { const e = ensure(s); return !e.grid.some((t, i) => diggable(s, i) && !tooHard(s, t)) && !ladderOpen(s); };
  function descend(s) {
    const e = ensure(s);
    if (!ladderOpen(s)) return false;
    e.floor++; e.grid = genGrid(s, e.floor);
    s.stats.deepest = Math.max(s.stats.deepest || 1, e.floor);
    return true;
  }
  // 記錄第一次拿到：寶石、紀念品 → 名聲
  function find(s, k) {
    const it = ITEMS[k]; if (!it || (it.kind !== 'gem' && it.kind !== 'souvenir' && it.kind !== 'fossil')) return false;
    const e = ensure(s);
    if (e.found[k]) return false;
    e.found[k] = Date.now();
    s.market.rep += it.kind === 'souvenir' ? 5 : it.kind === 'fossil' ? 2 + it.floor : 1 + it.tier;
    return true;
  }
  function drink(s) { return eat(s, 'stamina'); }
  // 補體力：能量飲 +4、溫泉蛋 +3、料理看多好吃 +2～+5（工坊做的便當也能帶下礦坑）
  function foodEnergy(k) {
    const it = ITEMS[k]; if (!it) return 0;
    if (k === 'stamina') return 4;
    if (k === 'onsenegg') return 3;
    if (!it.dish) return 0;
    const v = it.sell || 0; return v >= 120 ? 5 : v >= 70 ? 4 : v >= 40 ? 3 : 2;
  }
  const foods = (s) => Object.keys(s.inv).filter((k) => s.inv[k] > 0 && foodEnergy(k)).sort((a, b) => foodEnergy(a) - foodEnergy(b) || (ITEMS[a].sell || 0) - (ITEMS[b].sell || 0));
  function eat(s, k) {
    const n = foodEnergy(k);
    if (!n || !(s.inv[k] > 0)) return 0;
    s.inv[k]--; if (!s.inv[k]) delete s.inv[k];
    ensure(s).energy += n;
    return n;
  }
  // 敲原石
  const CRACK = { rough_s: [[1, 80], [2, 18], [3, 2]], rough_l: [[1, 30], [2, 50], [3, 17], [4, 3]] };
  function crack(s, k) {
    if (!(s.inv[k] > 0) || !CRACK[k]) return null;
    const R = Math.random;
    let t = +pick(R, CRACK[k].map(([a, w]) => [String(a), w]));
    const lucky = s.inv.charm > 0;
    const hm = [0, 0.15, 0.3, 0.5][WD.tier(s, 'hammer')];   // 槌子：有機會再敲一次取好的
    if (hm && R() < hm) t = Math.max(t, +pick(R, CRACK[k].map(([a, w]) => [String(a), w])));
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
  // 旅行專長：帶誰出門有不同好處
  const TRIP_PERK = { husky: { text: '雪橇犬：旅行時間少四成' }, giraffe: { text: '看得遠：常多帶回一樣紀念品' } };
  const tripHours = (s, t, pet) => t.hours * (pet === 'husky' ? 0.6 : 1);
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
    let n = 1 + (t.hours >= 6 ? 1 : 0) + (ITEMS[info.bento]?.sell >= 80 ? 1 : 0) + (info.pet === 'giraffe' && R() < 0.5 ? 1 : 0);   // 長頸鹿看得遠
    const got = [];
    while (n-- > 0) {
      const fresh = t.pool.filter((k) => !have(k) && !got.includes(`sv_${k}`));
      const k = fresh.length && R() < 0.65 ? fresh[Math.floor(R() * fresh.length)] : t.pool[Math.floor(R() * t.pool.length)];
      const key = `sv_${k}`;
      s.inv[key] = (s.inv[key] || 0) + 1;
      got.push(key);
    }
    const coins = Math.round((t.coins[0] + Math.floor(R() * (t.coins[1] - t.coins[0] + 1))));
    s.coins += coins; hooks?.coins?.(coins);
    const first = got.filter((k) => find(s, k));
    s.stats.trips = (s.stats.trips || 0) + 1;
    e.trip = null;
    return { got, first, coins, pet: info.pet, trip: t };
  }

  globalThis.WEBPET_EXPLORE = {
    GEMS, TIER, TRIPS, SOUV, COLS, ROWS, HP, FOSSILS, REGEN,
    ensure, diggable, dig, newMine, stuck, sight, visible, tooHard, TOO_HARD, drink, eat, foods, foodEnergy, TRIP_PERK, blast, descend, ladderOpen, regenLeft, power, crack, openBox, find, maxEnergy, perk, PERKS,
    bentos, travelers, canGo, go, tripInfo, comeBack, tripHours,
  };
})();
