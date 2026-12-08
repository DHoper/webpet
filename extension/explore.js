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
    scraper: { name: '鐵鏟', kind: 'gear', desc: '挖一下等於兩下' },
    drill: { name: '鑽頭', kind: 'gear', desc: '挖一下等於三下' },
    drill2: { name: '金鑽頭', kind: 'gear', desc: '挖一下等於四下' },
    lamp: { name: '礦燈', kind: 'gear', lv: 2, desc: '暗的地方看得更遠，視野 +1' },
    lamp2: { name: '寶石礦燈', kind: 'gear', desc: '暗的地方看得更遠，視野 +2' },
    boots1: { name: '礦工靴', kind: 'gear', lv: 2, desc: '挖掘體力上限 +2' },
    boots2: { name: '鐵頭礦工靴', kind: 'gear', desc: '挖掘體力上限 +4' },
    boots3: { name: '金邊礦工靴', kind: 'gear', desc: '挖掘體力上限 +6' },
    bomb: { name: '炸藥', kind: 'tool', price: 45, lv: 3, desc: '一次炸開九格（花 1 體力）' },
  });
  // ---------- 化石：越深越稀有，收集用 ----------
  // [id, 名字, 第幾層開始有, 賣價]；每個地層 3～4 種，最後一種只在那個地層的最後幾層
  const FOSSILS = [
    ['trilobite', '三葉蟲', 1, 40], ['fern', '蕨類化石', 1, 35], ['nautilus', '鸚鵡螺', 4, 75], ['ammonite', '菊石', 8, 90],
    ['fishfossil', '魚化石', 11, 110], ['footprint', '足跡化石', 14, 130], ['amberbug', '琥珀蚊', 18, 180],
    ['dinotooth', '恐龍牙', 21, 200], ['dragonfly', '巨脈蜻蜓', 24, 230], ['saber', '劍齒虎牙', 28, 280],
    ['tusk', '猛瑪象牙', 31, 300], ['plesio', '蛇頸龍鰭', 34, 340], ['trexclaw', '暴龍爪', 38, 420],
    ['dinoskull', '恐龍頭骨', 41, 480], ['archaeo', '始祖鳥', 44, 520], ['ptero', '翼龍翅膀', 48, 600],
  ];
  // ---------- 地層：每 10 層一個，第 51 層以後是深淵（沒有底）----------
  const LAYERS = [
    { id: 'soil', name: '泥土層', from: 1, ore: 'ore_cu', strata: ['#8A6A4A', '#6E5238', '#A88660'] },
    { id: 'rock', name: '岩石層', from: 11, ore: 'ore', strata: ['#6E6A72', '#55515A', '#8A8690'] },
    { id: 'crystal', name: '水晶洞', from: 21, ore: 'ore_ag', strata: ['#4A5A7A', '#3A4862', '#7A94C8'], glow: true },
    { id: 'lava', name: '熔岩層', from: 31, ore: 'ore_au', strata: ['#6A3A30', '#4E2822', '#C8603A'], hot: true },
    { id: 'ruin', name: '遠古遺跡', from: 41, ore: 'ore_mi', strata: ['#6A6248', '#4E4834', '#A89A6A'] },
    { id: 'abyss', name: '深淵', from: 51, ore: 'ore_mi', strata: ['#2A2238', '#1C1628', '#5A4A8A'] },
  ];
  const layerOf = (f) => { let L = 0; for (let i = 0; i < LAYERS.length; i++) if (f >= LAYERS[i].from) L = i; return L; };
  for (const [k, name, f, sell] of FOSSILS) ITEMS[`fo_${k}`] = { name, kind: 'fossil', floor: f, sell, desc: `${LAYERS[layerOf(f)].name}・第 ${f} 層以下` };
  // ---------- 各地層的收藏 ----------
  const COLLECT = {
    crystal: [['cr_amethyst', '紫晶洞', 180], ['cr_quartz', '白水晶簇', 90], ['cr_fluor', '螢石柱', 120], ['cr_calcite', '方解石', 100], ['cr_celest', '天青石晶洞', 200]],
    volcanic: [['vo_obsidian', '黑曜石', 60], ['vo_bomb', '火山彈', 90], ['vo_sulfur', '硫磺結晶', 120]],
    relic: [['re_coin', '古錢幣', 150], ['re_pot', '陶片', 120], ['re_tablet', '石板文字', 220], ['re_mirror', '銅鏡', 260], ['re_jade', '玉珮', 300], ['re_astro', '星盤', 450], ['re_mask', '黃金面具', 600], ['re_crown', '古王冠', 800]],
    abyss: [['abyssgem', '深淵晶石', 1000]],
  };
  const COLLECT_NAME = { crystal: '晶簇', volcanic: '火山石', relic: '遺物', abyss: '深淵' };
  const COLLECT_WHERE = { crystal: '水晶洞', volcanic: '熔岩層', relic: '遠古遺跡', abyss: '深淵' };
  for (const [kind, list] of Object.entries(COLLECT)) for (const [k, name, sell] of list) ITEMS[k] = { name, kind, sell, desc: `${COLLECT_WHERE[kind]}挖到的` };
  // ---------- 礦和錠 ----------
  Object.assign(ITEMS, {
    ore_cu: { name: '銅礦', kind: 'material', sell: 8, desc: '泥土層的礦，煉成銅錠' },
    ore_ag: { name: '銀礦', kind: 'material', sell: 30, desc: '水晶洞的礦，煉成銀錠' },
    ore_au: { name: '金礦', kind: 'material', sell: 70, desc: '熔岩層的礦，煉成金錠' },
    ore_mi: { name: '秘銀礦', kind: 'material', sell: 150, desc: '遠古遺跡的礦，煉成秘銀錠' },
    coal: { name: '煤炭', kind: 'material', sell: 6, desc: '岩石層挖到的，熔爐的燃料' },
    ingot_cu: { name: '銅錠', kind: 'material', sell: 25, desc: '鍛造的材料' },
    ingot_ag: { name: '銀錠', kind: 'material', sell: 90, desc: '鍛造的材料' },
    ingot_au: { name: '金錠', kind: 'material', sell: 200, desc: '鍛造的材料' },
    ingot_mi: { name: '秘銀錠', kind: 'material', sell: 400, desc: '最好的鍛造材料' },
    drill3: { name: '金鑽頭', kind: 'gear', desc: '挖一下等於五下' },
    drill4: { name: '秘銀鑽頭', kind: 'gear', desc: '挖一下等於六下' },
    lamp3: { name: '星光礦燈', kind: 'gear', desc: '暗的地方看得更遠，視野 +3' },
    bomb2: { name: '強力炸藥', kind: 'tool', desc: '炸開九格，連太硬的都炸得開（花 1 體力）' },
  });
  ITEMS.ore.name = '鐵礦'; ITEMS.ore.desc = '岩石層的礦，煉成鐵錠';
  ITEMS.scraper.name = '銅鏟'; ITEMS.scraper.desc = '挖一下等於兩下';
  ITEMS.drill.name = '鐵鎬'; ITEMS.drill.desc = '挖一下等於三下';
  ITEMS.drill2.name = '銀鑽頭'; ITEMS.drill2.desc = '挖一下等於四下';
  ITEMS.lamp.desc = '暗的地方看得更遠，視野 +1'; ITEMS.lamp2.desc = '暗的地方看得更遠，視野 +2';
  ITEMS.boots3.name = '隔熱靴'; ITEMS.boots3.desc = '挖掘體力上限 +6，熔岩層不會多耗體力';
  WD.GEAR.shovel.tiers.push('drill3', 'drill4'); WD.GEAR.lamp.tiers.push('lamp3');
  WD.GEAR.shovel.tiers.forEach((id, i) => { WD.CHAIN_OF[id] = ['shovel', i + 1]; }); WD.CHAIN_OF.lamp3 = ['lamp', 3];
  globalThis.WEBPET_SHOP.push('stamina', 'charm', 'bomb');
  // 熔爐：礦 → 錠（燃料：樹枝或煤炭，越好的礦要煤炭）
  const smelt = [
    { id: 'ingot_cu', need: { ore_cu: 2, '@fuel': 1 }, repeat: true },
    { id: 'ingot_ag', need: { ore_ag: 2, coal: 1 }, repeat: true },
    { id: 'ingot_au', need: { ore_au: 2, coal: 1 }, repeat: true },
    { id: 'ingot_au', need: { nugget: 1 }, repeat: true, alt: 'nugget' },
    { id: 'ingot_mi', need: { ore_mi: 2, coal: 2 }, repeat: true },
  ];
  const ir = WD.FORGE.find((r) => r.id === 'ingot'); if (ir) ir.need = { ore: 2, '@fuel': 1 };
  WD.FORGE.splice(WD.FORGE.findIndex((r) => r.id === 'ingot') + 1, 0, ...smelt);
  // 挖礦工具：每一階用那個地層的錠
  WD.FORGE.splice(WD.FORGE.findIndex((r) => r.id === 'yarn'), 0,
    { id: 'scraper', need: { ingot_cu: 2, twig: 1 } }, { id: 'lamp', need: { ingot_cu: 2, '@gem:1': 1 }, lv: 2 }, { id: 'boots1', need: { twig: 2, ingot_cu: 1 }, lv: 2 },
    { id: 'drill', need: { ingot_cu: 3, ingot: 2 } }, { id: 'drill2', need: { ingot: 2, ingot_ag: 3 } }, { id: 'drill3', need: { ingot_ag: 2, ingot_au: 3 } }, { id: 'drill4', need: { ingot_au: 2, ingot_mi: 3 } },
    { id: 'lamp2', need: { ingot_ag: 2, '@gem:3': 1 } }, { id: 'lamp3', need: { ingot_mi: 2, '@gem:4': 1 } },
    { id: 'boots2', need: { ingot: 3, wool: 2 } }, { id: 'boots3', need: { ingot_au: 2, vo_obsidian: 2, fleece: 1 } },
    { id: 'bomb2', need: { bomb: 1, coal: 2, ingot: 1 }, repeat: true });

  // ---------- 挖掘場：側面剖開的土層 ----------
  // 礦坑會一直留著：最下面一排藏著往下的梯子，挖到就能下一層。每 10 層換一個地層（LAYERS），越深越硬、東西越好。
  // 硬度超過力道 4 倍就挖不動，要更好的鏟子（每一階的鏟子用那個地層的錠鍛造）；每 5 層一個電梯，換新礦坑時可以從電梯出發。
  const COLS = 7, ROWS = 5, ENERGY = 8, REGEN = 60 * 60000;   // 體力每小時回 1
  const HP = [1, 1, 2, 2, 3];
  const TOO_HARD = 4;   // 一格的硬度超過力道的幾倍就挖不動
  // 硬度：排數 + 每層 +0.25 + 每個地層 +2
  const soilHp = (f, r) => HP[r] + Math.floor(0.25 * (f - 1)) + 2 * layerOf(f);
  const rockHp = (f) => 4 + Math.floor(0.4 * f) + 3 * layerOf(f);
  // 各地層挖得到什麼：[東西, 地層開頭的權重, 地層最後的權重]；gemN＝那個等級的寶石；@c＝這個地層的收藏
  const LOOT = [
    [['', 40, 30], ['twig', 16, 6], ['worm', 10, 4], ['clover', 6, 6], ['ore_cu', 20, 26], ['rough_s', 6, 14], ['gem1', 3, 10]],
    [['', 32, 24], ['ore_cu', 8, 4], ['ore', 22, 24], ['coal', 14, 14], ['rough_s', 12, 6], ['rough_l', 3, 12], ['gem1', 8, 6], ['gem2', 2, 8]],
    [['', 28, 20], ['ore', 8, 5], ['coal', 10, 8], ['ore_ag', 18, 22], ['rough_l', 12, 14], ['gem2', 12, 14], ['gem3', 2, 8], ['@c', 3, 8]],
    [['', 26, 18], ['coal', 8, 6], ['ore_ag', 6, 4], ['ore_au', 16, 20], ['nugget', 2, 5], ['rough_l', 10, 10], ['gem3', 12, 14], ['gem4', 1, 4], ['orebox', 4, 6], ['@c', 5, 8]],
    [['', 24, 16], ['coal', 6, 4], ['ore_au', 8, 6], ['ore_mi', 14, 20], ['nugget', 4, 6], ['gem3', 12, 10], ['gem4', 4, 8], ['orebox', 6, 8], ['@c', 4, 8]],
    [['', 20, 16], ['coal', 4, 4], ['ore_au', 8, 6], ['ore_mi', 16, 18], ['nugget', 8, 8], ['gem3', 10, 8], ['gem4', 10, 14], ['orebox', 10, 10], ['@c', 0.6, 1.2]],
  ];
  const layerCollect = (L) => ({ 2: 'crystal', 3: 'volcanic', 4: 'relic', 5: 'abyss' })[L];
  function lootList(f, r) {
    const L = layerOf(f), from = LAYERS[L].from, p = Math.min(1, Math.max(0, (f - from) / 10 + r * 0.05));
    return LOOT[L].map(([k, a, b]) => [k, a + (b - a) * p]);
  }
  const tooHard = (s, t) => t.hp > (power(s) + (ST()?.skillAt?.(s, 'dig') === 'burrow' && t.t !== 'rock' ? 1 : 0)) * TOO_HARD;
  const rng = (seed) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pick = (R, list) => { const sum = list.reduce((a, x) => a + x[1], 0); let r = R() * sum; for (const [k, w] of list) if ((r -= w) < 0) return k; return list[0][0]; };
  const gemOfTier = (R, t) => { const l = GEMS.filter((g) => g[2] === t); return `gem_${l[Math.floor(R() * l.length)][0]}`; };
  const ST = () => globalThis.WEBPET_STATE;
  const skill = (s) => ST()?.skill?.(s);
  // 挖掘幫手：帶哪隻出門，挖掘就有不同的幫忙
  const PERKS = {
    dachshund: { name: '臘腸犬', text: '聞得到哪格有東西、梯子在哪，體力上限 +2' },
  };
  // 挖礦幫手：派去挖礦的那隻（不是放在網頁上的那隻）
  const digger = (s) => ST()?.helper?.(s, 'dig') || null;
  const perk = (s) => { const id = digger(s); return id ? PERKS[id] || null : null; };
  const has = (s, id) => digger(s) === id && !!perk(s);
  // 礦工靴：體力上限 +2／+4／+6（鍛造）
  const maxEnergy = (s) => ENERGY + (has(s, 'dachshund') ? 2 : 0) + 2 * WD.tier(s, 'boots');
  const night = (t = Date.now()) => { const h = new Date(t).getHours(); return h >= 18 || h < 6; };
  const regenMs = () => REGEN;

  // 一層的格子：t＝'rock' 硬石、'ladder' 梯子、'spring' 地下泉（補體力）
  function genGrid(s, floor) {
    const R = rng(`dig-${ensure0(s).mine || today()}-${s.created || ''}-${floor}`), L = layerOf(floor);
    const grid = Array.from({ length: COLS * ROWS }, (_, i) => {
      const r = Math.floor(i / COLS);
      let item = pick(R, lootList(floor, r));
      if (/^gem\d$/.test(item)) item = gemOfTier(R, +item[3]);
      if (item === '@c') { const list = COLLECT[layerCollect(L)] || []; item = list.length ? list[Math.floor(R() * list.length)][0] : ''; }
      return { hp: soilHp(floor, r), item, open: false };
    });
    const at = (r0, r1) => r0 * COLS + Math.floor(R() * (r1 - r0 + 1) * COLS);
    grid[(ROWS - 1) * COLS + Math.floor(R() * COLS)].t = 'ladder';
    // 化石：這個地層、已經到了的幾種裡挑 1～2 個；最後那種只在下半部
    const fos = FOSSILS.filter((x) => x[2] <= floor && layerOf(x[2]) === L);
    for (let n = fos.length && R() < 0.85 ? (R() < 0.35 ? 2 : 1) : 0; n-- > 0;) { const c = grid[at(2, ROWS - 1)]; if (!c.t) c.item = `fo_${fos[Math.floor(R() * fos.length)][0]}`; }
    if (floor >= 2) {
      const c = grid[at(1, ROWS - 2)]; if (!c.t && R() < 0.7) { c.t = 'spring'; c.item = ''; }
      for (let n = Math.min(7, 2 + Math.floor(floor / 6)); n-- > 0;) { const k = at(1, ROWS - 1), c = grid[k]; if (!c.t) { c.t = 'rock'; c.hp = rockHp(floor); c.item = R() < 0.5 ? LAYERS[L].ore : ''; } }
    }
    // 特殊房間（兩成機會）：2×2 打開一格整間開
    if (floor >= 3 && R() < 0.2) {
      const types = ['treasure', 'spring'].concat(L === 2 ? ['geode'] : [], L === 4 ? ['relic', 'relic'] : []);
      const type = types[Math.floor(R() * types.length)], x0 = Math.floor(R() * (COLS - 1)), y0 = 1 + Math.floor(R() * 2);
      const room = Date.now() % 100000 + floor;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const c = grid[(y0 + dy) * COLS + x0 + dx]; if (c.t === 'ladder') continue;
        c.t = 'room'; c.room = room; c.rtype = type; c.hp = Math.max(1, soilHp(floor, y0 + dy) - 1);
        const list = COLLECT[layerCollect(L)] || [];
        c.item = type === 'spring' ? '' : type === 'geode' ? COLLECT.crystal[Math.floor(R() * COLLECT.crystal.length)][0]
          : type === 'relic' ? COLLECT.relic[Math.floor(R() * COLLECT.relic.length)][0]
            : pick(R, [['orebox', 3], [LAYERS[L].ore, 3], ['nugget', 1], ['gem' + Math.min(4, L + 1), 3]].concat(list.length ? [['@c', 1]] : []));
        if (/^gem\d$/.test(c.item)) c.item = gemOfTier(R, +c.item[3]);
        if (c.item === '@c') c.item = list[Math.floor(R() * list.length)][0];
      }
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
      s.inv[t.item] = (s.inv[t.item] || 0) + 1;
      Object.assign(out, { item: t.item, extra: 0, first: find(s, t.item) });
      if (ITEMS[t.item]?.kind === 'fossil') s.stats.fossils = (s.stats.fossils || 0) + 1;
    }
    // 特殊房間：打開一格，整間一起開
    if (t.room && !out.roomDone) {
      out.room = t.rtype; out.roomGot = [];
      if (t.rtype === 'spring') { e.energy = Math.max(e.energy, maxEnergy(s)); out.spring = 'full'; }
      e.grid.forEach((c, k) => { if (c.room === t.room && !c.open) { const o = openCell(s, k); if (o.item) out.roomGot.push(o.item); } });
      if (t.item) out.roomGot.unshift(t.item);
      s.stats.rooms = (s.stats.rooms || 0) + 1;
    }
    return out;
  }
  function dig(s, i, hooks) {
    const e = ensure(s), t = e.grid[i];
    if (!diggable(s, i)) return { ok: false, why: '只能挖已經挖開那格的旁邊' };
    if (tooHard(s, t)) return { ok: false, hard: true, why: '太硬了，挖不動，要更好的鏟子' };
    const cost = heat(s);
    if (e.energy < cost) return { ok: false, why: cost > 1 ? '太熱了，這裡挖一下要 2 體力（隔熱靴就不會）' : '沒體力了，等一下會慢慢回來' };
    e.energy -= cost;
    t.hp -= power(s) + (ST()?.skillAt?.(s, 'dig') === 'burrow' && t.t !== 'rock' ? 1 : 0);   // 兔子挖地洞：挖土每下多 1（硬石不算）
    if (t.hp > 0) return { ok: true, hit: true };
    return { ok: true, broke: true, ...openCell(s, i) };
  }
  // 炸藥：以這格為中心炸開 3×3（要挨著挖開的地方或在最上面一排）
  // 炸藥：太硬的格子炸不開；強力炸藥什麼都炸得開
  function blast(s, i, kind = s.inv.bomb2 > 0 ? 'bomb2' : 'bomb') {
    const e = ensure(s);
    if (!(s.inv[kind] > 0)) return { ok: false, why: '沒有炸藥' };
    if (!diggable(s, i)) return { ok: false, why: '只能炸已經挖開那格的旁邊' };
    if (e.energy <= 0) return { ok: false, why: '沒體力了' };
    e.energy--; s.inv[kind]--; if (!s.inv[kind]) delete s.inv[kind];
    const c0 = i % COLS, r0 = Math.floor(i / COLS), got = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = c0 + dx, y = r0 + dy; if (x < 0 || x >= COLS || y < 0 || y >= ROWS) continue;
      const k = y * COLS + x; if (!e.grid[k].open && (kind === 'bomb2' || !tooHard(s, e.grid[k]))) got.push(openCell(s, k));
    }
    return { ok: true, blast: true, got };
  }
  // 下一層：要先挖到梯子
  const ladderOpen = (s) => ensure(s).grid.some((c) => c.t === 'ladder' && c.open);
  // 視野：越深越暗，只看得到挖開的地方附近（礦燈每一階多看一格）。看不到的格子不知道是硬石、梯子還是泉水
  //   第 1～2 層全部看得到；第 3～5 層看兩格；第 6 層以下看一格
  function sight(s) {
    const f = ensure(s).floor || 1, base = f <= 2 ? 99 : f <= 5 ? 2 : 1;
    return base + WD.tier(s, 'lamp') + (LAYERS[layerOf(f)].glow ? 1 : 0);   // 水晶洞的牆會發光
  }
  function visible(s, i, R = sight(s)) {
    if (R >= 99) return true;
    const g = ensure(s).grid, x = i % COLS, y = Math.floor(i / COLS);
    if (y + 1 <= R) return true;   // 從洞口往下看
    for (let k = 0; k < g.length; k++) if (g[k].open && Math.abs((k % COLS) - x) + Math.abs(Math.floor(k / COLS) - y) <= R) return true;
    return false;
  }
  // 熔岩層很熱：每下多 1 體力，隔熱靴（礦工靴第三階）就不會
  const heat = (s) => (LAYERS[layerOf(ensure0(s).floor || 1)].hot && WD.tier(s, 'boots') < 3 ? 2 : 1);
  // 電梯：每 5 層一個（第 1、6、11、16…層出發），到過的才能選
  const elevators = (s) => { const top = Math.max(s.stats?.deepest || 1, ensure0(s).floor || 1), out = []; for (let f = 1; f <= top; f += 5) out.push(f); return out; };
  // 換一座新礦坑：隨時可以，從到過的電梯出發
  function newMine(s, start = 1) {
    const e = ensure(s);
    if (!elevators(s).includes(start)) start = 1;
    e.mine = Date.now(); e.floor = start; e.grid = genGrid(s, start);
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
    const it = ITEMS[k]; if (!it || !['gem', 'souvenir', 'fossil', 'crystal', 'volcanic', 'relic', 'abyss'].includes(it.kind)) return false;
    const e = ensure(s);
    if (e.found[k]) return false;
    e.found[k] = Date.now();
    s.market.rep += it.kind === 'souvenir' ? 5 : it.kind === 'fossil' ? 2 + Math.ceil(it.floor / 10) * 2 : it.kind === 'gem' ? 1 + it.tier : 4 + Math.round((it.sell || 0) / 100);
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
  const TRIP_PERK = { husky: { text: '雪橇犬：旅行時間少一成半' }, giraffe: { text: '看得遠：常多帶回一樣紀念品' } };
  const tripHours = (s, t, pet) => t.hours * (pet === 'husky' ? 0.85 : 1);
  function canGo(s, id, pet) {
    const t = TRIPS.find((x) => x.id === id), e = ensure(s);
    if (!t) return { ok: false, why: '' };
    if (e.trip) return { ok: false, why: '已經有動物在旅行了' };
    if (WD.level(s) < t.lv) return { ok: false, why: `牧場等級 ${t.lv} 才能去` };
    if (!travelers(s).length) return { ok: false, why: '要有第二隻長大的動物，一隻陪你、一隻出門' };
    if (pet && !travelers(s).includes(pet)) return { ok: false, why: '帶出門的那隻要留在家' };
    if (!bentos(s).length) return { ok: false, why: '要帶一個便當：廚房做的料理都可以' };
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
    digger, ensure, diggable, dig, newMine, elevators, heat, LAYERS, layerOf, COLLECT, COLLECT_NAME, soilHp, rockHp, stuck, sight, visible, tooHard, TOO_HARD, drink, eat, foods, foodEnergy, TRIP_PERK, blast, descend, ladderOpen, regenLeft, power, crack, openBox, find, maxEnergy, perk, PERKS,
    bentos, travelers, canGo, go, tripInfo, comeBack, tripHours,
  };
})();
