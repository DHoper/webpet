// 點點小舖：把加工品、料理、雞蛋牛奶這類東西擺上架，點點族會上門買，在櫃台等你結帳。
// 純邏輯（存檔在 st.store），小視窗和背景共用。
//
//   進貨／自己做（每樣東西有成本）→ 上架定價 → 客人上門挑（價格越划算越會買）→ 櫃台排隊 → 你點結帳收錢
//   營業中要付店租、店員薪水（按小時扣）；料理擺在架上 1 天會壞掉；
//   口碑：賣得划算會變好、太貴或讓客人等太久會變差，口碑影響客人多寡。帳本記每天的營收、成本、利潤。
(() => {
  const ITEMS = globalThis.WEBPET_ITEMS;
  const ST = () => globalThis.WEBPET_STATE, WD = () => globalThis.WEBPET_WORLD;
  const MIN = 60000;

  // ---------- 批發商品：跟批發商一箱一箱進貨，放倉庫，再上架 ----------
  // c 進價、p 建議售價、box 一箱幾個、d 放幾天會壞（0 不會壞）
  const CATS = { snack: '零食', drink: '飲料', daily: '生活', stat: '文具', toy: '玩具', ice: '冰品', bake: '烘焙', season: '季節' };
  const CAT_LIC = { daily: 'daily', stat: 'stat', toy: 'toy', ice: 'ice', bake: 'bake', season: 'season' };   // 這幾類要執照
  const GOODS = {
    g_candy: { name: '水果糖', cat: 'snack', c: 6, p: 12, box: 20, d: 0 },
    g_cookie: { name: '小餅乾', cat: 'snack', c: 10, p: 20, box: 12, d: 5 },
    g_chips: { name: '洋芋片', cat: 'snack', c: 14, p: 28, box: 12, d: 7 },
    g_choco: { name: '巧克力', cat: 'snack', c: 20, p: 32, box: 10, d: 0 },
    g_water: { name: '礦泉水', cat: 'drink', c: 5, p: 10, box: 24, d: 0 },
    g_blacktea: { name: '罐裝紅茶', cat: 'drink', c: 8, p: 16, box: 20, d: 0 },
    g_soda: { name: '汽水', cat: 'drink', c: 9, p: 18, box: 20, d: 0 },
    g_yakult: { name: '養樂多', cat: 'drink', c: 6, p: 12, box: 20, d: 3 },
    g_sports: { name: '運動飲料', cat: 'drink', c: 12, p: 24, box: 12, d: 0 },
    g_pencil: { name: '鉛筆', cat: 'stat', c: 4, p: 8, box: 30, d: 0 },
    g_eraser: { name: '橡皮擦', cat: 'stat', c: 5, p: 10, box: 30, d: 0 },
    g_notebook: { name: '筆記本', cat: 'stat', c: 15, p: 30, box: 10, d: 0 },
    g_markers: { name: '彩色筆', cat: 'stat', c: 35, p: 56, box: 6, d: 0 },
    g_marble: { name: '彈珠', cat: 'toy', c: 8, p: 16, box: 20, d: 0 },
    g_yoyo: { name: '溜溜球', cat: 'toy', c: 25, p: 40, box: 8, d: 0 },
    g_kite: { name: '風箏', cat: 'toy', c: 30, p: 48, box: 6, d: 0 },
    g_gacha: { name: '扭蛋', cat: 'toy', c: 40, p: 64, box: 6, d: 0 },
    g_popsicle: { name: '冰棒', cat: 'ice', c: 8, p: 16, box: 20, d: 2 },
    g_cone: { name: '甜筒', cat: 'ice', c: 14, p: 28, box: 12, d: 2 },
    g_tissue: { name: '面紙', cat: 'daily', c: 8, p: 14, box: 20, d: 0 },
    g_brush: { name: '牙刷', cat: 'daily', c: 10, p: 18, box: 15, d: 0 },
    g_battery: { name: '電池', cat: 'daily', c: 16, p: 28, box: 12, d: 0 },
    g_umbrella: { name: '雨傘', cat: 'daily', c: 45, p: 80, box: 4, d: 0 },
    g_bun: { name: '菠蘿麵包', cat: 'bake', c: 12, p: 26, box: 12, d: 2 },
    g_toast: { name: '吐司', cat: 'bake', c: 18, p: 36, box: 8, d: 3 },
    g_tart: { name: '蛋塔', cat: 'bake', c: 15, p: 32, box: 10, d: 2 },
    g_donut: { name: '甜甜圈', cat: 'bake', c: 14, p: 30, box: 10, d: 2 },
    g_xsock: { name: '聖誕襪', cat: 'season', c: 22, p: 50, box: 8, d: 0, m: [11, 12] },
    g_couplet: { name: '春聯', cat: 'season', c: 10, p: 26, box: 12, d: 0, m: [1, 2] },
    g_mooncake: { name: '月餅', cat: 'season', c: 25, p: 56, box: 8, d: 5, m: [8, 9] },
    g_melon: { name: '西瓜', cat: 'season', c: 20, p: 44, box: 6, d: 3, m: [6, 7, 8] },
  };
  // 行情平常只比進價高兩成五：要看時機（特價時進、正紅時賣）、別囤會壞的，才賺得多；看錯會賠
  for (const g of Object.values(GOODS)) g.p = Math.max(g.c + 2, Math.round(g.c * 1.25));
  // 季節限定：只有那幾個月批發商才有貨；過季還擺著的沒人要（客人願意付的價錢打五折）
  const inSeason = (k, now = Date.now()) => !GOODS[k]?.m || GOODS[k].m.includes(new Date(now).getMonth() + 1);
  for (const [k, g] of Object.entries(GOODS)) if (!ITEMS[k]) ITEMS[k] = { name: g.name, kind: 'retail', cat: g.cat, desc: `${CATS[g.cat]}・跟批發商進貨` };
  const isGoods = (k) => !!GOODS[k];
  const catOpen = (s, cat) => !CAT_LIC[cat] || hasLic(s, CAT_LIC[cat]);

  // 能擺的東西：批發商品、加工品、料理、動物的產物；珠寶要放展示櫃
  const BASIC = new Set(['egg', 'milk', 'wool', 'fleece', 'onsenegg']);
  const kindOf = (k) => { const it = ITEMS[k]; return !it ? null : it.kind === 'jewel' ? 'case' : GOODS[k] || it.kind === 'goods' || it.dish || BASIC.has(k) ? 'shelf' : null; };
  const handmade = (k) => !GOODS[k] && !!kindOf(k);
  const SLOT_MAX = 10;   // 一格最多擺幾個

  // 升級：貨架格數、展示櫃、招牌（客人多）
  const SHELF = [4, 6, 8, 10, 12, 14, 16], SHELF_COST = [600, 1800, 5000, 8000, 12000, 18000];
  // 設備：收銀機（沒店員時客人自己結帳比較快，第二台連小費都會給）、燈光（晚上也有人）、座位區（客人順便多買一樣）
  const REG_COST = [1500, 4000], LIGHT_COST = [2000], SEAT_COST = [3000, 7000];
  const SELF_WAITS = [25, 15, 8];
  // 裝潢：換風格會吸引喜歡那類東西的點點族
  const DECOR = {
    plain: { name: '原本的樣子', cost: 0, lv: 1, likes: [] },
    wood: { name: '木頭小屋', cost: 2500, lv: 5, likes: ['craft'] },
    pink: { name: '粉紅甜點店', cost: 2500, lv: 5, likes: ['sweet'] },
    wa: { name: '和風食堂', cost: 2500, lv: 6, likes: ['meal', 'fresh'] },
    gem: { name: '水晶藝廊', cost: 5000, lv: 8, likes: ['jewel'] },
  };
  const CASE = [0, 2, 4], CASE_COST = [1500, 4000];
  const SIGN_COST = [800, 2500, 6000];   // 招牌每一級客人多 15%
  const QUEUE_MAX = 4, PATIENCE = 40 * MIN, EVERY = 10 * MIN;   // 營業中平均 10 分鐘一位客人
  // 一天最多幾位客人：口碑和招牌決定（5～14 位）。不然進貨加工可以無限賺，整個經濟會壞掉
  // 批發商品薄利多銷，所以客人比以前多（10～28 位）
  const dayCap = (s, now = Date.now()) => { const S = ensure(s); return 10 + Math.floor(S.rep / 12) + 2 * S.up.sign + ((staffOf(s)?.lv || 0) >= 4 ? 2 : 0) + (EVENTS[eventAt(dayNo(now))]?.cap || 0); };
  const SPOIL = 24 * 60 * MIN;   // 料理擺在架上一天會壞（有冷藏櫃 3 天）

  // ---------- 小舖等級：賣出東西給經驗，升級才能買執照、擴充 ----------
  const LV_XP = [0, 40, 120, 260, 480, 800, 1250, 1850, 2600, 3600];
  const storeLv = (s) => { const x = ensure(s).lvxp; let lv = 1; while (lv < LV_XP.length && x >= LV_XP[lv]) lv++; return lv; };
  const lvNext = (s) => LV_XP[storeLv(s)] ?? null;
  function addXp(s, n) {
    const S = ensure(s), before = storeLv(s);
    S.lvxp += n;
    const after = storeLv(s);
    if (after > before) logAdd(s, { t: Date.now(), e: 'lvup', lv: after });
    return after > before ? after : 0;
  }
  // 執照：一次買斷，永久有效
  const LICENSE = {
    daily: { lv: 2, cost: 400, name: '生活用品', desc: '可以進面紙、牙刷、電池、雨傘' },
    stat: { lv: 2, cost: 500, name: '文具區', desc: '可以進鉛筆、筆記本、彩色筆' },
    cold: { lv: 2, cost: 600, name: '冷藏櫃', desc: '料理、會壞的東西放久一倍' },
    board: { lv: 3, cost: 900, name: '門口看板', desc: '每天挑一樣主打，客人會先看它' },
    auto: { lv: 3, cost: 1200, name: '自動補貨', desc: '一格賣完就從倉庫、背包補上' },
    toy: { lv: 3, cost: 1200, name: '玩具區', desc: '可以進彈珠、溜溜球、風箏、扭蛋' },
    ice: { lv: 4, cost: 1800, name: '冷凍櫃', desc: '可以進冰棒、甜筒' },
    bake: { lv: 5, cost: 2200, name: '烘焙櫃', desc: '可以進麵包、蛋塔、甜甜圈' },
    sticker: { lv: 5, cost: 2500, name: '貼紙包', desc: '櫃台旁賣貼紙包，也能自己拆' },
    reorder: { lv: 6, cost: 3000, name: '自動訂貨', desc: '倉庫空了自動跟批發商叫一箱' },
    season: { lv: 7, cost: 3500, name: '季節專櫃', desc: '聖誕襪、春聯、月餅、西瓜，當季才進得到' },
  };
  const hasLic = (s, k) => !!ensure(s).lic[k];
  function buyLicense(s, k) {
    const L = LICENSE[k];
    if (!L || hasLic(s, k) || storeLv(s) < L.lv || !ST().spend(s, L.cost)) return false;
    ensure(s).lic[k] = Date.now();
    return true;
  }
  // ---------- 行情：每天變（同一天大家看到的一樣）----------
  // 每樣商品各自小幅漲跌、慢慢回到原價；每天兩三樣批發特價；偶爾流行（先上日報預告，紅三天後退燒兩天）
  const seeded = (str) => { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
  const dayNo = (now) => Math.floor((new Date(ST().today(now) + 'T00:00') - new Date('2026-01-01T00:00')) / 864e5);
  // 季節：夏天飲料、冰品好賣，冬天冰品冷、巧克力熱；開學季文具；春秋放風箏
  function seasonK(k, now = Date.now()) {
    const m = new Date(now).getMonth() + 1, g = GOODS[k]; if (!g) return 1;
    if (g.m) return g.m.includes(m) ? 1.2 : 0.5;
    const summer = m >= 6 && m <= 9, winter = m === 12 || m <= 2;
    if (g.cat === 'ice') return summer ? 1.4 : winter ? 0.65 : 1;
    if (g.cat === 'drink') return summer ? 1.15 : 1;
    if (k === 'g_choco') return winter ? 1.25 : 1;
    if (g.cat === 'stat') return m === 2 || m === 9 ? 1.2 : 1;
    if (k === 'g_kite') return [3, 4, 10, 11].includes(m) ? 1.3 : 1;
    return 1;
  }
  // 流行：第 d 天有沒有某樣東西在紅（用日期算，不用存）：每 6 天一輪，第 0 天預告、1～3 天紅、4～5 天退燒
  function trendAt(d) {
    const cyc = Math.floor(d / 6), ph = d - cyc * 6, keys = Object.keys(GOODS);
    const k = keys[Math.floor(seeded('tr' + cyc) * keys.length)];
    // 一輪 6 天：0 傳聞、1～3 正紅、4～5 退燒。紅的時候賣價漲，進價也漲（大家都在搶貨）；退燒時兩邊都掉
    const PM = [1, 1.45, 1.65, 1.5, 0.8, 0.85], CM = [1, 1.2, 1.4, 1.45, 0.85, 0.9];
    return { k, ph, mult: PM[ph], cmult: CM[ph], hot: ph >= 1 && ph <= 3, soon: ph === 0, cool: ph >= 4 };
  }
  // 傳聞不一定準：傳聞那天，有三分之二是真的要紅的那樣，其他時候是假消息
  function rumorAt(d) {
    const t = trendAt(d); if (!t.soon) return null;
    if (seeded('rm' + d) < 0.66) return t.k;
    const keys = Object.keys(GOODS).filter((k) => k !== t.k);
    return keys[Math.floor(seeded('rm2' + d) * keys.length)];
  }
  // ---------- 今天店裡的事（照日期算，同一天大家一樣；不用操作，只是讓每天不一樣）----------
  //   rain 下雨：雨傘、熱飲好賣，客人少一點・trip 學校遠足：白天一群小孩搶零食和玩具
  //   star 網紅來店：一整天客人多・bulk 大訂單：公司訂一批貨，今天之內交
  const EVENTS = {
    rain: { name: '下雨天', desc: '雨傘、紅茶好賣，客人少一點', rate: 0.85, want: { g_umbrella: 1.6, g_blacktea: 1.3, g_tissue: 1.2 } },
    trip: { name: '學校遠足', desc: '白天一群小孩來買零食、玩具', cap: 4, cats: ['snack', 'toy', 'ice'], hours: [9, 15], rate: 1.6 },
    star: { name: '網紅來店', desc: '整天客人多很多', cap: 8, rate: 1.8 },
    bulk: { name: '大訂單', desc: '公司訂了一批貨，今天之內交' },
  };
  function eventAt(d) {
    const x = seeded('ev' + d);
    return x < 0.16 ? 'rain' : x < 0.28 ? 'trip' : x < 0.36 ? 'star' : x < 0.5 ? 'bulk' : null;
  }
  const eventNow = (now = Date.now()) => eventAt(dayNo(now));
  const evRate = (t) => { const e = EVENTS[eventNow(t)]; if (!e?.rate) return 1; if (e.hours) { const h = new Date(t).getHours(); return h >= e.hours[0] && h < e.hours[1] ? e.rate : 1; } return e.rate; };
  // 大訂單：當天第一次看到就決定要什麼（從已經能進的貨裡挑），交貨付行情的 1.4 倍
  function bulkCheck(s, now = Date.now()) {
    const S = ensure(s), d = ST().today(now);
    if (S.bulkDay === d) return S.bulk;
    S.bulkDay = d; S.bulk = null;
    if (eventNow(now) !== 'bulk') return null;
    const keys = Object.keys(GOODS).filter((k) => catOpen(s, GOODS[k].cat) && inSeason(k, now));
    const k = keys[Math.floor(seeded('bk' + d) * keys.length)], g = GOODS[k];
    const n = g.box * (g.box >= 12 ? 2 : 3);
    S.bulk = { k, n, price: Math.round(mkt(k, now).price * 1.4) * n, until: new Date(d + 'T23:59:59').getTime() };
    return S.bulk;
  }
  function fillBulk(s, hooks) {
    const S = ensure(s), o = bulkCheck(s); if (!o || o.done) return 0;
    const x = S.wh[o.k]; if (!x || x.n < o.n) return 0;
    x.n -= o.n;
    ST().earn(s, o.price, 'store', hooks);
    const b = book(s); b.rev += o.price; b.cogs += x.c * o.n; b.n += 1;
    soldAdd(s, o.k, o.n, o.price, x.c * o.n);
    S.earned += o.price; repAdd(s, 4); addXp(s, 15 + Math.floor(o.price / 60));
    o.done = true;
    return o.price;
  }
  // 每樣商品的漂動：用前幾天的種子算（不用存，背景和小視窗算出來一樣）
  function drift(k, d) {
    let f = 1; for (let i = d - 12; i <= d; i++) f += (1 - f) * 0.3 + (seeded(k + ':' + i) - 0.5) * 0.3;   // 每天漲跌比以前大一倍
    return Math.max(0.65, Math.min(1.5, f));
  }
  function mkt(k, now = Date.now()) {
    const g = GOODS[k]; if (!g) return null;
    const d = dayNo(now), t = trendAt(d), tm = t.k === k ? t.mult : 1, cm = t.k === k ? t.cmult : 1, rm = rumorAt(d);
    const r = seeded('sale' + d), keys = Object.keys(GOODS);
    const sale = [keys[Math.floor(r * keys.length)], keys[Math.floor(seeded('sale2' + d) * keys.length)]];
    const short = seeded('short' + d) < 0.2 ? keys[Math.floor(seeded('short3' + d) * keys.length)] : null;
    const price = Math.max(1, Math.round(g.p * drift(k, d) * seasonK(k, now) * tm));
    const cost = Math.max(1, Math.round(g.c * (0.88 + seeded('c' + k + d) * 0.24) * (sale.includes(k) ? 0.7 : 1) * (short === k ? 1.3 : 1) * cm));
    return { price, cost, sale: sale.includes(k), short: short === k, hot: t.k === k && t.hot, cool: t.k === k && t.cool, soon: rm === k };
  }
  // 跟批發商的交情：同一樣賣越多，進價越便宜（最多 85 折）
  const loyalK = (s, k) => 1 - Math.min(0.15, (ensure(s).sold[k]?.n || 0) / 2000);
  const wholesale = (s, k, now) => Math.max(1, Math.round(mkt(k, now).cost * loyalK(s, k)));
  // 點點日報：今天特價、正在紅、明天要紅、退燒了
  function news(s, now = Date.now()) {
    const d = dayNo(now), t = trendAt(d), n = [];
    const nm = (k) => GOODS[k].name;
    // 進不到的也照講，但標上原因（還沒買執照、不是當季），畫面上當成上鎖的消息
    const lockOf = (k) => (s && !catOpen(s, GOODS[k].cat) ? `要「${LICENSE[CAT_LIC[GOODS[k].cat]]?.name || '執照'}」` : !inSeason(k, now) ? `${GOODS[k].m.join('、')} 月才有` : '');
    const push = (o) => { const L = o.k ? lockOf(o.k) : o.lock || ''; n.push(L ? { ...o, lock: L } : o); };
    // «» 夾住的是每天會換的部分（商品、類別），畫面上會用顏色標出來
    const rm = rumorAt(d);
    if (rm) push({ e: 'soon', k: rm, t: `聽說«${nm(rm)}»明天會紅（不一定準）` });
    if (t.hot) push({ e: 'hot', k: t.k, t: `«${nm(t.k)}»現在最好賣` });
    if (t.cool) push({ e: 'cool', k: t.k, t: `«${nm(t.k)}»開始退燒，價錢會往下掉` });
    for (const k of Object.keys(GOODS)) { const m = mkt(k, now); if (m.sale) push({ e: 'sale', k, t: `«${nm(k)}»今天進價便宜` }); if (m.short) push({ e: 'short', k, t: `«${nm(k)}»缺貨，進價變貴` }); }
    const m = new Date(now).getMonth() + 1;
    const iceLock = s && !catOpen(s, 'ice') ? `要「${LICENSE[CAT_LIC.ice]?.name || '執照'}」` : '';
    if (m >= 6 && m <= 9) push({ e: 'season', cat: 'ice', lock: iceLock, t: '«冰品»、«飲料»夏天比較好賣' });
    if (m === 12 || m <= 2) push({ e: 'season', cat: 'ice', lock: iceLock, t: '«冰品»冬天比較難賣' });
    return n;
  }
  // 倉庫：一箱一箱進
  function buyBox(s, k, now = Date.now()) {
    const g = GOODS[k]; if (!g || !catOpen(s, g.cat) || !inSeason(k, now)) return false;
    const c = wholesale(s, k, now), sum = c * g.box;
    if (!ST().spend(s, sum)) return false;
    const W = ensure(s).wh, x = W[k] || (W[k] = { n: 0, c: 0 });
    x.c = Math.round((x.c * x.n + c * g.box) / (x.n + g.box)); x.n += g.box;
    book(s, now).buy += sum;
    return true;
  }

  // 擴充要的小舖等級
  const UP_LV = { shelf: [2, 4, 6, 7, 8, 10], case: [4, 7], sign: [1, 3, 5], reg: [3, 6], light: [4], seat: [5, 8] };
  const upLv = (s, what) => UP_LV[what]?.[ensure(s).up[what]] ?? 1;

  // ---------- 成本 ----------
  // 每樣東西的估計成本＝機會成本：原料拿去市集能賣多少（自己種的、自己養的也一樣，不然賣原料就好）；
  // 加工品、料理＝原料成本加總；進貨的照實際買價（平均）
  function est(k, depth = 0) {
    const it = ITEMS[k]; if (!it || depth > 4) return 0;
    const W = WD();
    const r = [...(W?.RECIPES || []), ...(W?.WORKS || [])].find((x) => x.id === k);
    if (r) return Object.entries(r.need).reduce((t, [n, q]) => t + q * (n.startsWith('@gem:') ? ({ '@gem:1': 20, '@gem:2': 60, '@gem:3': 130 }[n] || 20) : costOf(null, n, depth + 1)), 0) + (r.fish || 0) * (r.minRare >= 2 ? 45 : 15);   // 要稀有一點的魚，成本也高一點
    return it.sell || it.price || 0;
  }
  // 這樣東西現在的成本（有進貨、做過的紀錄就用平均，沒有就估）
  // 手作的東西不算成本（自己種、自己做的）；批發商品用倉庫的平均進價
  const costOf = (s, k, depth = 0) => (GOODS[k] ? (s?.store?.wh?.[k]?.c || GOODS[k].c) : ITEMS[k]?.kind === 'supply' ? (s?.store?.cost?.[k] ?? est(k, depth)) : 0);
  // 背包多了 n 個成本 c 的 k：更新平均成本
  function addCost(s, k, n, c) {
    const S = ensure(s), have = Math.max(0, (s.inv[k] || 0) - n), old = costOf(s, k);
    S.cost[k] = Math.round(((old * have) + c * n) / Math.max(1, have + n));
  }
  // 做東西前：原料成本加總（寶石用最便宜的那顆）
  function inputCost(s, r) {
    let t = (r.fish || 0) * (r.minRare >= 2 ? 45 : 15);
    for (const [k, n] of Object.entries(r.need)) {
      if (k.startsWith('@gem:')) { const g = WD().anyOf(s, k)?.[0]; t += n * (g ? costOf(s, g) : 0); } else t += n * costOf(s, k);
    }
    return t;
  }

  // ---------- 進貨：只賣自己產不出來的副料（鹽、糖、銀鍊），原料還是要自己種、自己養、自己挖 ----------
  const SUPPLY = [{ k: 'salt' }, { k: 'sugar', lv: 2 }, { k: 'chain', lv: 4 }];
  const supplyPrice = (k) => ITEMS[k]?.price || 1;
  function buySupply(s, k, n, hooks) {
    const row = SUPPLY.find((x) => x.k === k);
    if (!row || (row.lv && (WD()?.level?.(s) || 1) < row.lv)) return false;
    const p = supplyPrice(k) * n;
    if (!ST().spend(s, p)) return false;
    s.inv[k] = (s.inv[k] || 0) + n;
    addCost(s, k, n, supplyPrice(k));
    book(s).buy += p;
    void hooks;
    return true;
  }

  // ---------- 營業成本：店租（店越大越貴）＋店員薪水（親密度越高越貴），營業中每小時扣 ----------
  function rentPerDay(s) { const S = ensure(s); return 50 + 25 * (S.shelf.length - 4) + 30 * S.case.length + 40 * S.up.sign + 20 * S.up.light + 30 * S.up.seat; }
  function wagePerDay(s) { const f = staffOf(s); return f ? 30 + 10 * f.lv : 0; }

  // ---------- 帳本：每天一頁 ----------
  function book(s, now = Date.now()) {
    const S = ensure(s), d = ST().today(now);
    if (S.book?.day !== d) { if (S.book?.day) S.prev = S.book; S.book = { day: d, rev: 0, cogs: 0, rent: 0, wage: 0, spoil: 0, buy: 0, n: 0, v: 0 }; }
    return S.book;
  }
  const profit = (b) => (b ? b.rev - b.cogs - b.rent - b.wage - b.spoil : 0);

  function ensure(s) {
    const d0 = { shelf: [], case: [], q: [], up: { shelf: 0, case: 0, sign: 0, reg: 0, light: 0, seat: 0 }, feature: null, decor: 'plain', decors: {}, bulk: null, bulkDay: '', staff: null, last: Date.now(), acc: 0, day: '', today: 0, served: 0, earned: 0,
      open: false, rep: 50, cost: {}, book: null, prev: null, owe: 0, log: [], sold: {}, orders: [], folk: {}, price: {}, xp: {}, lvxp: 0, lic: {}, seen: null, packs: 0, rack: 0, album: {}, albumDone: {}, opened: 0, wh: {} };
    const S = s.store || (s.store = {});   // 原地補欄位（不要換成新物件，別人手上拿著的參照才不會失效）
    if (!('lvxp' in S) && S.served) S.lvxp = Math.round(S.served + (S.earned || 0) / 40);   // 舊存檔：照以前賣過的補經驗
    for (const k in d0) if (!(k in S)) S[k] = d0[k];
    if (S.order) { S.orders.push({ fame: 4, ...S.order, id: S.order.id || 'o' + S.order.until }); }   // 舊存檔只有一張預訂
    delete S.order;
    for (const k in d0.up) if (!(k in S.up)) S.up[k] = 0;
    while (S.shelf.length < SHELF[S.up.shelf]) S.shelf.push(null);
    while (S.case.length < CASE[S.up.case]) S.case.push(null);
    return S;
  }

  // 建議價：市集收購價的 1.2 倍（在自己店裡賣比批給市集好）；商店買得到的永遠低於買價
  function ref(s, k) {
    if (GOODS[k]) return mkt(k).price;
    const it = ITEMS[k], base = Math.max(it.sell || 0, WD()?.priceOf?.(s, k) || 0);
    let p = Math.round(base * 1.2);
    if (it.price > 0) p = Math.min(p, Math.floor(it.price * 0.9));
    return Math.max(1, p);
  }
  const priceRange = (s, k) => { const r = ref(s, k); return [Math.max(1, Math.round(r * 0.5)), Math.round(r * 2)]; };
  // 同一樣今天賣越多，後面的客人越不想買（賣到第 8 個左右，想買的人少一半）
  function satK(s, k, now = Date.now()) {
    const S = ensure(s), d = ST().today(now);
    if (S.dsold?.d !== d) S.dsold = { d, m: {} };
    return 1 / (1 + (S.dsold.m[k] || 0) / 12);
  }
  function satAdd(s, k, now = Date.now()) { satK(s, k, now); const m = ensure(s).dsold.m; m[k] = (m[k] || 0) + 1; }
  // 客人願不願意買：定價 ÷ 建議價
  function buyChance(price, r) {
    const x = price / r;
    return x <= 0.8 ? 1 : x <= 1 ? 1 - (x - 0.8) * 0.75 : Math.max(0, 0.85 - (x - 1) * 0.85);
  }

  // 店員：長大、沒帶出門、沒去旅行的動物。店員經驗：每結一位客人 +1，升級看下面的門檻
  //   Lv1 客人多 5%・Lv2 客人多等一半時間・Lv3 會幫你結快走掉的客人・Lv4 一天多 2 位客人・Lv5 客人多 25%
  const STAFF_XP = [0, 15, 45, 110, 240];
  const staffLv = (s, id) => { const x = ensure(s).xp[id] || 0; let lv = 1; while (lv < STAFF_XP.length && x >= STAFF_XP[lv]) lv++; return lv; };
  function staffOf(s) {
    const id = s.store?.staff, p = id && s.owned[id];
    if (!p || p.stage === 'baby' || id === s.active || s.explore?.trip?.pet === id) return null;
    return { id, lv: staffLv(s, id), xp: ensure(s).xp[id] || 0 };
  }
  // ---------- 店員專長：每種動物顧店時各有一招 ----------
  // cat：那一類賣得貴一點（客人願意多付）；其他是特殊效果
  // 招財貓（三花當店員）：客人多兩成、小費兩倍；技能等級越高越多
  const luckK = (s) => { const f = staffOf(s); return f?.id === 'cat_calico' ? 1 + 0.1 * ((ST().skillLv?.(s, 'cat_calico') || 1) - 1) : 0; };

  // 有店員就會幫你結帳（不用一直開著小視窗）；Lv3 起連小費也收得到。自己結帳一定有小費
  const helps = (s) => !!staffOf(s);
  const STAFF_WAIT = 10 * MIN, SELF_WAIT = 25 * MIN;   // 有店員 10 分鐘幫你結；沒店員客人等 25 分鐘就自己投錢（沒小費）
  const staffWait = (s) => (helps(s) ? STAFF_WAIT : SELF_WAITS[Math.min(2, ensure(s).up.reg)] * MIN);
  const patience = () => PATIENCE;
  // 時段：早上、中午、傍晚人多，半夜幾乎沒人（客人一天有上限，所以挑尖峰開店最省店租）
  const PEAKS = [[7, 9, 1.5, '早上'], [11.5, 13.5, 1.8, '中午'], [17.5, 20, 1.6, '傍晚']];
  function hourRate(t = Date.now(), lit = false) {
    const d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
    if (h < 6) return lit ? 0.6 : 0.25;
    const p = PEAKS.find(([a, b]) => h >= a && h < b);
    return p ? p[2] : h >= 22 ? (lit ? 0.9 : 0.5) : 1;
  }
  const peakNow = (t = Date.now()) => { const d = new Date(t), h = d.getHours() + d.getMinutes() / 60; return PEAKS.find(([a, b]) => h >= a && h < b)?.[3] || null; };
  // 客人多寡：招牌、店員、口碑（口碑 0～100，50 是普通：0.6～1.4 倍）、時段
  function rate(s, t = Date.now()) {
    const S = ensure(s), lv = staffOf(s)?.lv || 0, h = hourRate(t, S.up.light > 0) * evRate(t);
    return (1 + 0.1 * S.up.sign) * (lv >= 5 ? 1.25 : lv >= 2 ? 1.05 : 1) * (luckK(s) ? 1.2 * luckK(s) : 1) * (0.6 + S.rep / 125) * h;
  }
  const repAdd = (s, d) => { const S = ensure(s); S.rep = Math.max(0, Math.min(100, S.rep + d)); };

  function slots(s, where) { return ensure(s)[where === 'case' ? 'case' : 'shelf']; }
  // 批發貨第一次上架：看不到行情，先照進價加三成（之後記住你定的價）
  const firstPrice = (s, k, c) => { const [lo, hi] = priceRange(s, k); return Math.max(lo, Math.min(hi, Math.round(c * 1.3))); };
  function stock(s, where, i, k, n = 1) {
    const S = ensure(s), list = slots(s, where), sl = list[i];
    if (i < 0 || i >= list.length || kindOf(k) !== (where === 'case' ? 'case' : 'shelf')) return false;
    if (sl && sl.k !== k) return false;
    const g = GOODS[k], have = g ? (S.wh[k]?.n || 0) : s.inv[k] || 0, room = SLOT_MAX - (sl?.n || 0), m = Math.min(n, have, room);
    if (m <= 0) return false;
    const c = costOf(s, k);
    if (g) S.wh[k].n -= m; else { s.inv[k] -= m; if (!s.inv[k]) delete s.inv[k]; }
    const life = g ? g.d * 24 * 60 * MIN : ITEMS[k].dish ? SPOIL : 0;
    const exp = life ? Date.now() + life * (S.lic.cold ? 2 : 1) : 0;
    list[i] = sl ? { ...sl, n: sl.n + m, cost: Math.round((sl.cost * sl.n + c * m) / (sl.n + m)), exp: sl.exp && exp ? Math.min(sl.exp, exp) : sl.exp || exp }
      : { k, n: m, price: S.price[k] && S.price[k] >= priceRange(s, k)[0] && S.price[k] <= priceRange(s, k)[1] ? S.price[k] : g ? firstPrice(s, k, c) : ref(s, k), cost: c, exp };
    return m;
  }
  function unstock(s, where, i) {
    const list = slots(s, where), sl = list[i];
    if (!sl) return false;
    if (GOODS[sl.k]) { const W = ensure(s).wh, x = W[sl.k] || (W[sl.k] = { n: 0, c: sl.cost || 0 }); x.c = Math.round((x.c * x.n + (sl.cost || 0) * sl.n) / (x.n + sl.n)); x.n += sl.n; }
    else s.inv[sl.k] = (s.inv[sl.k] || 0) + sl.n;
    list[i] = null;
    return true;
  }
  function setPrice(s, where, i, price) {
    const sl = slots(s, where)[i];
    if (!sl) return false;
    const [lo, hi] = priceRange(s, sl.k);
    sl.price = Math.max(lo, Math.min(hi, Math.round(price)));
    sl.no = 0;
    ensure(s).price[sl.k] = sl.price;   // 下次上架同一樣沿用這個價
    return sl.price;
  }

  // ---------- 客人的喜好：每樣東西一個類別，每位點點族喜歡兩類；每天有一類流行 ----------
  const TAG_NAME = { sweet: '甜點', meal: '鹹食', fresh: '生鮮', craft: '手作', jewel: '飾品' };
  const TAG_OF = {
    sweet: ['pudding', 'berrymilk', 'carrotcake', 'melonjuice', 'milktea', 'jam', 'yogurt', 'driedpotato', 'pancake', 'bluepie', 'bluejam', 'soymilk', 'peanutsoup', 'pineapplecake', 'grapejuice', 'fruitsalad', 'lavendertea', 'strawberrycake', 'pumpkinpie', 'grapejelly', 'peanutbutter', 'raisin', 'douhua', 'driedpineapple'],
    meal: ['omurice', 'cornsoup', 'fishsoup', 'salad', 'sushi', 'cabbageegg', 'roastpotato', 'ketchup', 'teaegg', 'cheese', 'bakedpotato', 'potatosalad', 'pepperegg', 'onionsoup', 'bread', 'pumpkinsoup', 'pizza', 'curry', 'chips', 'tofu', 'scallionpancake', 'garlicpotato', 'friedrice', 'tomatoegg', 'grilledcorn', 'cheesepotato', 'chawanmushi', 'ramen', 'stuffedpepper', 'onionrings', 'garlicchips'],
    fresh: ['egg', 'milk', 'onsenegg'],
    craft: ['scarf', 'feltdoll', 'basket', 'woodcarve', 'windchime', 'wool', 'fleece', 'teabag', 'lantern', 'strawhat', 'beanie', 'fan', 'sachet', 'bouquet', 'scarecrow'],
    jewel: ['ring', 'necklace', 'goldcharm', 'brooch', 'goldbangle'],
  };
  const GOODS_TAG = { snack: 'sweet', ice: 'sweet', drink: 'fresh', stat: 'craft', toy: 'craft' };
  const tagOf = (k) => (GOODS[k] ? GOODS_TAG[GOODS[k].cat] : null) || Object.keys(TAG_OF).find((t) => TAG_OF[t].includes(k)) || (ITEMS[k]?.dish ? 'meal' : ITEMS[k]?.kind === 'jewel' ? 'jewel' : 'craft');
  // 客人：點點族（圓點小精靈，art/folk.py 畫的），每位喜歡兩類
  const FOLK = {
    berry: { name: '莓莓', likes: ['sweet', 'jewel'] },
    wheat: { name: '麥麥', likes: ['fresh', 'meal'] },
    moss: { name: '苔苔', likes: ['craft', 'fresh'] },
    peach: { name: '桃桃', likes: ['meal', 'craft'] },
    dew: { name: '水水', likes: ['sweet', 'fresh'] },
    star: { name: '星星', likes: ['jewel', 'sweet'] },
    cocoa: { name: '可可', likes: ['craft', 'meal'] },
    cotton: { name: '棉棉', likes: ['sweet', 'craft'] },
  };
  // 結帳時說的話：平常／買到喜歡的／熟客
  const PAY_LINE = {
    berry: [['謝謝～', '亮晶晶的！'], ['就是這個！', '好甜～'], ['老闆～我又來了']],
    wheat: [['謝啦', '剛好餓了'], ['今天吃這個', '香！'], ['老樣子']],
    moss: [['謝謝', '嗯，不錯'], ['做得很細', '我收藏起來'], ['你這家最安靜']],
    peach: [['謝謝老闆！', '帶回去吃'], ['好想吃這個', '包好包好'], ['又來報到啦']],
    dew: [['謝謝～', '涼涼的'], ['新鮮的！', '水水的最好'], ['今天也很新鮮']],
    star: [['謝謝！', '閃閃的'], ['哇——', '找好久了'], ['我最喜歡你家了']],
    cocoa: [['謝了', '收據不用'], ['手工的？', '這個我要'], ['老位子']],
    cotton: [['謝謝～', '軟軟的'], ['可愛！', '我要抱回家'], ['我又來囉']],
  };
  const payLine = (s, c) => { const L = PAY_LINE[c.who] || [['謝謝'], ['好開心'], ['又來了']], i = isRegular(s, c.who) ? 2 : c.items.some((x) => x.fav) ? 1 : 0, a = L[i]; return { line: a[Math.floor(Math.random() * a.length)], mood: i }; };
  const FOLK_IDS = Object.keys(FOLK);
  const likes = (who) => FOLK[who]?.likes || ['sweet', 'meal'];
  // 熟客：每位記來過幾次、買過幾次喜歡的；買到喜歡的才知道牠喜歡什麼，買滿 REGULAR 次變熟客，結帳多給一成小費
  const REGULAR = 8;
  const folkOf = (s, who) => { const F = ensure(s).folk; return F[who] || (F[who] = { v: 0, fav: 0 }); };
  const isRegular = (s, who) => (ensure(s).folk[who]?.fav || 0) >= REGULAR;
  const pickFolk = (s) => {
    const dl = DECOR[s?.store?.decor]?.likes || [];
    const w = FOLK_IDS.map((id) => (FOLK[id].likes.some((t) => dl.includes(t)) ? 2.2 : 1));
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return FOLK_IDS[i]; }
    return FOLK_IDS[0];
  };
  // 今天流行哪一類（同一天大家都一樣）
  function hotTag(now = Date.now()) {
    const d = ST().today(now); let h = 0; for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const t = Object.keys(TAG_NAME); return t[h % t.length];
  }
  // 這位客人心裡的價位：喜歡的、流行的願意多付
  const wantRef = (s, k, who, now) => ref(s, k) * (likes(who).includes(tagOf(k)) ? 1.25 : 1) * (tagOf(k) === hotTag(now) ? 1.2 : 1)
    * (ensure(s).feature === k ? 1.1 : 1) * (EVENTS[eventAt(dayNo(now))]?.want?.[k] || 1);
  function logAdd(s, e) { const S = ensure(s); S.log.unshift(e); if (S.log.length > 12) S.log.length = 12; }

  // 預訂：點點族來訂東西（料理、加工品、農產、牧場的），時間內從背包交貨；開不開店都會來
  // 交貨給小魚乾、小舖口碑和經驗，還有牧場名聲（牧場等級靠這個升）
  const ORDER_H = 12, ORDER_MAX = 3, ORDER_EVERY = 100;   // 平均 100 分鐘來一張，最多同時 3 張
  const SRC = { egg: 'hen', milk: 'cow', wool: 'sheep', twig: 'shiba', fleece: 'alpaca' };
  function orderPool(s) {
    const W = WD(), lv = W?.level?.(s) || 1;
    const can = (k) => !SRC[k] || s.owned?.[SRC[k]] || (s.inv?.[k] || 0) > 0;
    const made = [...(W?.RECIPES || []), ...(W?.WORKS || [])].filter((r) => (!r.lv || r.lv <= lv) && (!r.gear || s.gear?.[r.gear])).map((r) => ({ k: r.id, q: [1, 2] }));
    const raw = (W?.ORDER_POOL || []).filter((o) => o.item !== 'fish' && (!o.lv || lv >= o.lv)).map((o) => ({ k: o.item, q: o.q }));
    const seen = new Set();
    return [...raw, ...made, ...[...BASIC].map((k) => ({ k, q: [1, 3] }))].filter((o) => ITEMS[o.k] && can(o.k) && !seen.has(o.k) && seen.add(o.k));
  }
  const orderPrice = (s, k) => Math.max(kindOf(k) ? Math.round(ref(s, k) * 1.5) : 0, Math.round((ITEMS[k]?.sell || 10) * 1.8));
  function makeOrder(s, now = Date.now()) {
    const S = ensure(s); if (S.orders.length >= ORDER_MAX) return null;
    const pool = orderPool(s).filter((o) => !S.orders.some((x) => x.k === o.k)); if (!pool.length) return null;
    const who = pickFolk(s);
    const fav = pool.filter((o) => likes(who).includes(tagOf(o.k))), list = fav.length && Math.random() < 0.6 ? fav : pool, o = list[Math.floor(Math.random() * list.length)];
    const n = ITEMS[o.k].kind === 'jewel' ? 1 : o.q[0] + Math.floor(Math.random() * (o.q[1] - o.q[0] + 1)), price = orderPrice(s, o.k) * n;
    const order = { id: now.toString(36) + Math.random().toString(36).slice(2, 5), who, k: o.k, n, price, fame: 4 + Math.round(price / 40), until: now + ORDER_H * 60 * MIN };
    S.orders.push(order);
    logAdd(s, { t: now, who, k: o.k, e: 'order' });
    return order;
  }
  function fillOrder(s, id, hooks) {
    if (id && typeof id === 'object') { hooks = id; id = null; }   // 舊的呼叫方式：交第一張
    const S = ensure(s), o = id ? S.orders.find((x) => x.id === id) : S.orders[0];
    if (!o || (s.inv[o.k] || 0) < o.n) return 0;
    s.inv[o.k] -= o.n; if (!s.inv[o.k]) delete s.inv[o.k];
    const cost = costOf(s, o.k) * o.n;
    ST().earn(s, o.price, 'store', hooks);
    const b = book(s); b.rev += o.price; b.cogs += cost; b.n += 1;
    soldAdd(s, o.k, o.n, o.price, cost);
    S.served += 1; S.earned += o.price; repAdd(s, 3); addXp(s, 5 + Math.floor(o.price / 40));
    const W = WD(), lv0 = W?.level?.(s) || 1;
    if (s.market) s.market.rep = (s.market.rep || 0) + (o.fame || 4);
    const lvUp = (W?.level?.(s) || 1) > lv0 ? W.level(s) : 0;
    logAdd(s, { t: Date.now(), who: o.who, k: o.k, e: 'filled' });
    S.orders = S.orders.filter((x) => x !== o);
    ST().bump(s, 'storeServed', 1, hooks);
    ST()?.bump?.(s, 'orders', 1, hooks);
    return lvUp ? { price: o.price, lvUp } : o.price;
  }
  function soldAdd(s, k, n, rev, cost) {
    const S = ensure(s), x = S.sold[k] || (S.sold[k] = { n: 0, rev: 0, pf: 0 });
    x.n += n; x.rev += rev; x.pf += rev - cost;
  }

  function visitor(s, now) {
    const S = ensure(s), who = pickFolk(s), ev = EVENTS[eventAt(dayNo(now))];
    folkOf(s, who).v += 1;
    const offer = [...S.shelf.map((x, i) => x && ['shelf', i]), ...S.case.map((x, i) => x && ['case', i])].filter(Boolean);
    // 先看喜歡的、流行的
    const score = ([w, i]) => { const k = slots(s, w)[i].k; return (likes(who).includes(tagOf(k)) ? 2 : 0) + (tagOf(k) === hotTag(now) ? 1 : 0) + (GOODS[k] && mkt(k, now).hot ? 2.5 : 0)
      + (S.feature === k ? 3 : 0) + (ev?.want?.[k] ? 2 : 0) + (ev?.cats && GOODS[k] && ev.cats.includes(GOODS[k].cat) ? 2 : 0) + Math.random() * 1.5; };
    offer.sort((a, b) => score(b) - score(a));
    const want = Math.min(offer.length, 1 + Math.floor(Math.random() * Math.min(3, offer.length)) + (Math.random() < [0, 0.2, 0.35][S.up.seat] ? 1 : 0));   // 座位區：坐下來順便多買一樣
    const got = [];
    let dear = null;
    for (const [w, i] of offer.slice(0, want)) {
      const sl = slots(s, w)[i], r = wantRef(s, sl.k, who, now);
      if (Math.random() > buyChance(sl.price, r) * satK(s, sl.k, now)) { if (sl.price > r) { dear = sl.k; sl.no = (sl.no || 0) + 1; } continue; }
      satAdd(s, sl.k, now);
      got.push({ k: sl.k, price: sl.price, w, cost: sl.cost ?? costOf(s, sl.k), exp: sl.exp || 0, fav: likes(who).includes(tagOf(sl.k)) });
      repAdd(s, Math.max(-0.5, Math.min(1, (1 - sl.price / r) * 3)));   // 划算：口碑變好；偏貴：小扣
      sl.n -= 1;
      if (sl.n <= 0) {
        slots(s, w)[i] = null;
        if (GOODS[sl.k] && S.lic.reorder && !(S.wh[sl.k]?.n > 0)) buyBox(s, sl.k, now);
        if (S.lic.auto && (GOODS[sl.k] ? S.wh[sl.k]?.n > 0 : s.inv[sl.k] > 0)) stock(s, w, i, sl.k, SLOT_MAX);
      }
    }
    if (!got.length) { S.browsed = (S.browsed || 0) + 1; if (dear) { repAdd(s, -1.5); logAdd(s, { t: now, who, k: dear, e: 'dear' }); } return null; }   // 嫌貴走掉
    const c = { id: now.toString(36) + Math.random().toString(36).slice(2, 5), who, items: got, at: now };
    S.q.push(c);
    return c;
  }
  const total = (c) => c.items.reduce((t, x) => t + x.price, 0);

  const tipOf = (s, c) => (isRegular(s, c.who) ? Math.round(total(c) * 0.1) : 0) * (luckK(s) ? 2 * luckK(s) : 1);
  function pay(s, c, hooks, byStaff = false) {
    const S0 = ensure(s);
    // 櫃台旁的貼紙包：結帳時順手帶一包；有時當場拆，重複的那張送你
    if (S0.rack > 0 && !c.pack && Math.random() < 0.35) {
      S0.rack -= 1; c.pack = 1; c.items.push({ k: 'stickerpack', price: PACK_PRICE, cost: PACK_COST, w: 'rack' });
      if (Math.random() < (isRegular(s, c.who) ? 0.4 : 0.2)) { const g = pull(); addSticker(s, g); logAdd(s, { t: Date.now(), who: c.who, e: 'gift', st: g.id, shiny: g.shiny }); }
    }
    const S = S0, sum = total(c) + (byStaff && (staffOf(s) ? (staffOf(s).lv || 0) < 3 : S0.up.reg < 2) ? 0 : tipOf(s, c));
    const f = folkOf(s, c.who); f.fav += c.items.filter((x) => x.fav).length;
    const sf = staffOf(s); if (sf) S.xp[sf.id] = (S.xp[sf.id] || 0) + 1;
    S.q = S.q.filter((x) => x !== c);
    ST().earn(s, sum, 'store', hooks);
    S.served += 1; S.earned += sum;
    const b = book(s); b.rev += sum; b.cogs += c.items.reduce((t, x) => t + (x.cost || 0), 0); b.n += 1;
    for (const x of c.items) soldAdd(s, x.k, 1, x.price, x.cost || 0);
    const d = ST().today(); if (S.day !== d) { S.day = d; S.today = 0; }
    S.today += sum;
    addXp(s, c.items.reduce((t, x) => t + 1 + Math.floor(x.price / 40), 0));
    ST().bump(s, 'storeServed', 1, hooks);
    return sum;
  }
  // 走掉：東西放回貨架（原來那格空著或同一樣就放回去，不然放回背包）
  function leave(s, c, now = Date.now()) {
    const S = ensure(s);
    S.q = S.q.filter((x) => x !== c);
    repAdd(s, -2);   // 等太久走掉，口碑變差
    logAdd(s, { t: now, who: c.who, k: c.items[0]?.k, e: 'left' });
    for (const it of c.items) {
      const list = slots(s, it.w);
      let i = list.findIndex((x) => x && x.k === it.k && x.n < SLOT_MAX);
      if (i < 0) i = list.findIndex((x) => !x);
      if (i >= 0) list[i] = list[i] ? { ...list[i], n: list[i].n + 1 } : { k: it.k, n: 1, price: it.price, cost: it.cost, exp: it.exp };
      else s.inv[it.k] = (s.inv[it.k] || 0) + 1;
    }
  }
  function checkout(s, id, hooks) {
    const c = ensure(s).q.find((x) => x.id === id);
    return c ? pay(s, c, hooks) : 0;
  }
  function checkoutAll(s, hooks) {
    let sum = 0;
    for (const c of [...ensure(s).q]) sum += pay(s, c, hooks);
    return sum;
  }

  // 時間推進：一分鐘一步（離開很久最多算一天）；回傳這段時間發生的事
  function tick(s, now = Date.now(), hooks) {
    const S = ensure(s), out = { came: 0, left: 0, staffPaid: 0, staffSum: 0, spoiled: 0, closed: false };
    const coins0 = s.coins, order0 = JSON.stringify(S.orders);
    let t = Math.max(S.last || now, now - 24 * 60 * MIN);
    while (t + MIN <= now) {
      t += MIN;
      // 料理放太久壞掉
      for (const list of [S.shelf, S.case]) list.forEach((sl, i) => { if (sl?.exp && t > sl.exp) { book(s, t).spoil += (sl.cost || 0) * sl.n; out.spoiled += sl.n; list[i] = null; } });
      if (S.orders.length && S.orders.some((o) => t > o.until)) { for (const o of S.orders) if (t > o.until) logAdd(s, { t, who: o.who, k: o.k, e: 'lapsed' }); S.orders = S.orders.filter((o) => t <= o.until); }
      if (S.orders.length < ORDER_MAX && Math.random() < 1 / ORDER_EVERY) makeOrder(s, t);
      if (!S.open) { S.acc = 0; continue; }
      // 母雞顧店：開店每 6 小時下一顆蛋，有雞蛋那格就直接補上，不然放背包
      // 架上空了、也沒人在排隊：自動休息，不白付店租
      if (!S.q.length && !S.shelf.some(Boolean) && !S.case.some(Boolean)) { S.open = false; S.acc = 0; out.soldOut = true; if (S.served) logAdd(s, { t, e: 'soldout' }); continue; }
      // 營業中：店租、薪水按分鐘累積，滿 1 塊就扣；錢不夠就打烊
      S.owe += (rentPerDay(s) + wagePerDay(s)) / (24 * 60);
      if (S.owe >= 1) {
        const n = Math.floor(S.owe);
        if (s.coins < n) { S.open = false; out.closed = true; continue; }
        s.coins -= n; S.owe -= n;
        const b = book(s, t), rent = rentPerDay(s), all = rent + wagePerDay(s);
        b.rent += n * rent / all; b.wage += n * (all - rent) / all;
      }
      for (const c of [...S.q]) {
        if (t - c.at >= staffWait(s)) { out.staffSum += pay(s, c, hooks, true); out.staffPaid++; continue; }
        if (t - c.at >= patience(s)) { leave(s, c, t); out.left++; }
      }
      const any = S.shelf.some(Boolean) || S.case.some(Boolean);
      if (!any || S.q.length >= QUEUE_MAX || book(s, t).v >= dayCap(s, t)) { S.acc = 0; continue; }
      S.acc += (rate(s, t) / EVERY) * MIN * (0.5 + Math.random());
      if (S.acc >= 1) { S.acc -= 1; book(s, t).v++; if (visitor(s, t)) out.came++; }
    }
    S.last = t;
    out.changed = out.came || out.left || out.staffPaid || out.spoiled || out.closed || out.soldOut || s.coins !== coins0 || JSON.stringify(S.orders) !== order0;
    return out;
  }

  // 升級
  const nextCost = (s, what) => { const S = ensure(s), lv = S.up[what]; return ({ shelf: SHELF_COST, case: CASE_COST, sign: SIGN_COST, reg: REG_COST, light: LIGHT_COST, seat: SEAT_COST })[what]?.[lv] ?? null; };
  function upgrade(s, what) {
    const S = ensure(s), c = nextCost(s, what);
    if (c == null || storeLv(s) < upLv(s, what) || !ST().spend(s, c)) return false;
    S.up[what] += 1;
    ensure(s);
    return true;
  }
  function buyDecor(s, k) {
    const S = ensure(s), D = DECOR[k];
    if (!D) return false;
    if (!S.decors[k] && k !== 'plain') { if (storeLv(s) < D.lv || !ST().spend(s, D.cost)) return false; S.decors[k] = Date.now(); }
    S.decor = k; return true;
  }
  function setFeature(s, k) { const S = ensure(s); if (!hasLic(s, 'board')) return false; S.feature = k || null; return true; }
  // ---------- 點點貼紙包（執照 sticker）----------
  // 跟批發商一盒一盒進（10 包），可以放櫃台賣（客人結帳順手帶一包），也可以自己拆。
  // 一包 3 張：動物、魚、寶石、化石四本冊子；分普通／少見／稀有，每張還有小機率是閃亮版
  const PACK_BOX = 10, PACK_COST = 30, PACK_PRICE = 50;
  const SETS = { pet: '動物', fish: '魚', gem: '寶石', fossil: '化石' };
  const RARE_NAME = ['普通', '少見', '稀有'];
  let POOL = null;
  function stickers() {
    if (POOL) return POOL;
    const out = [], ready = globalThis.WEBPET_READY || Object.keys(globalThis.WEBPET_CATALOG || {});
    ready.forEach((id, i) => out.push({ id: `pet:${id}`, set: 'pet', r: i < 8 ? 0 : i < 17 ? 1 : 2 }));
    for (const [sp, f] of Object.entries(globalThis.WEBPET_FISH || {})) out.push({ id: `fish:${sp}`, set: 'fish', r: f.rare <= 1 ? 0 : f.rare === 2 ? 1 : 2 });
    for (const [k, it] of Object.entries(ITEMS)) {
      if (it.kind === 'gem') out.push({ id: `gem:${k}`, set: 'gem', r: it.tier <= 1 ? 0 : it.tier === 2 ? 1 : 2 });
      if (it.kind === 'fossil') out.push({ id: `fossil:${k}`, set: 'fossil', r: it.floor <= 10 ? 0 : it.floor <= 30 ? 1 : 2 });
    }
    return (POOL = out.length > 20 ? out : null) || out;
  }
  const RATE = [0.68, 0.25, 0.07];   // 一張是普通／少見／稀有的機率；第三張至少少見
  function pull(minR = 0) {
    const all = stickers(); let x = Math.random(), r = 0;
    while (r < 2 && x > RATE[r]) { x -= RATE[r]; r++; }
    r = Math.max(r, minR);
    const pool = all.filter((t) => t.r === r);
    const t = pool[Math.floor(Math.random() * pool.length)];
    return { id: t.id, r: t.r, shiny: Math.random() < 0.03 };
  }
  const albumKey = (p) => p.id + (p.shiny ? '*' : '');
  function addSticker(s, p) { const A = ensure(s).album; const k = albumKey(p); const isNew = !A[k] && !(p.shiny ? 0 : A[p.id + '*']); A[k] = (A[k] || 0) + 1; return isNew; }
  function buyPackBox(s) {
    if (!hasLic(s, 'sticker') || !ST().spend(s, PACK_BOX * PACK_COST)) return false;
    const S = ensure(s); S.packs += PACK_BOX; book(s).buy += PACK_BOX * PACK_COST;
    return true;
  }
  function rackPacks(s, n) { const S = ensure(s), m = Math.max(-S.rack, Math.min(n, S.packs)); S.packs -= m; S.rack += m; return m; }
  function openPack(s, hooks) {
    const S = ensure(s); if (S.packs <= 0) return null;
    S.packs -= 1; S.opened = (S.opened || 0) + 1;
    const got = [pull(), pull(), pull(1)];
    for (const p of got) p.isNew = addSticker(s, p);
    ST().bump(s, 'packsOpened', 1, hooks);
    return got;
  }
  // 冊子：每本有幾張、收了幾張；收滿送獎勵（一次）
  function albumProgress(s, set) {
    const A = ensure(s).album, list = stickers().filter((t) => t.set === set);
    return { have: list.filter((t) => A[t.id] || A[t.id + '*']).length, all: list.length };
  }
  const SET_PRIZE = { pet: 1500, fish: 1800, gem: 1800, fossil: 1000 };
  function claimSet(s, set, hooks) {
    const S = ensure(s), p = albumProgress(s, set);
    if (S.albumDone[set] || p.have < p.all) return 0;
    S.albumDone[set] = Date.now();
    ST().earn(s, SET_PRIZE[set], 'store', hooks);
    return SET_PRIZE[set];
  }
  // 重複的賣給收集家
  const DUP_PRICE = [4, 12, 40];
  function sellDupes(s) {
    const A = ensure(s).album; let sum = 0, n = 0;
    for (const t of stickers()) for (const sh of [false, true]) {
      const k = t.id + (sh ? '*' : ''), extra = (A[k] || 0) - 1;
      if (extra > 0) { sum += extra * DUP_PRICE[t.r] * (sh ? 5 : 1); n += extra; A[k] = 1; }
    }
    if (sum) ST().earn(s, sum, 'store');
    return { n, sum };
  }

  // 你不在的時候：記下上次看小舖時的數字，回來時算差多少
  function snapshot(s) { const S = ensure(s); S.seen = { t: Date.now(), earned: S.earned, served: S.served, xp: S.lvxp, sold: Object.fromEntries(Object.entries(S.sold).map(([k, v]) => [k, v.n])), folk: Object.fromEntries(Object.entries(S.folk).map(([k, v]) => [k, v.v])) }; }
  function away(s) {
    const S = ensure(s), z = S.seen;
    if (!z) return null;
    const sold = Object.entries(S.sold).map(([k, v]) => [k, v.n - (z.sold[k] || 0)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const folk = Object.entries(S.folk).filter(([k, v]) => v.v > (z.folk[k] || 0)).map(([k]) => k);
    return { since: z.t, earned: S.earned - z.earned, served: S.served - z.served, xp: S.lvxp - (z.xp || 0), sold, folk };
  }
  function setStaff(s, id) {
    const S = ensure(s);
    if (id && (!s.owned[id] || s.owned[id].stage === 'baby')) return false;
    S.staff = id || null;
    return true;
  }
  // 背包裡能擺的東西
  const stockable = (s, where) => [...(where === 'case' ? [] : Object.keys(ensure(s).wh).filter((k) => s.store.wh[k].n > 0)), ...Object.keys(s.inv).filter((k) => s.inv[k] > 0 && kindOf(k) === (where === 'case' ? 'case' : 'shelf') && !GOODS[k])];

  globalThis.WEBPET_STORE = {
    ensure, kindOf, ref, priceRange, est, costOf, addCost, inputCost, SUPPLY, supplyPrice, buySupply, rentPerDay, wagePerDay, book, profit, SPOIL, dayCap,
    payLine, rumorAt, satK, CAT_LIC, EVENTS, eventAt, eventNow, bulkCheck, fillBulk, DECOR, buyDecor, setFeature, inSeason, SHELF, SELF_WAITS, setOpen: (s, on) => { ensure(s).open = !!on; }, TAG_NAME, tagOf, likes, FOLK, REGULAR, folkOf, isRegular, tipOf, hotTag, wantRef, makeOrder, fillOrder, orderPool, orderPrice, ORDER_H, ORDER_MAX, buyChance, stock, unstock, setPrice, tick, checkout, checkoutAll, total, upgrade, nextCost, setStaff, staffOf, staffLv, STAFF_XP, STAFF_WAIT, LV_XP, storeLv, lvNext, addXp, LICENSE, hasLic, buyLicense, UP_LV, upLv, snapshot, away, CATS, GOODS, isGoods, catOpen, handmade, mkt, wholesale, news, buyBox, seasonK, trendAt, dayNo, loyalK, PACK_BOX, PACK_COST, PACK_PRICE, SETS, RARE_NAME, stickers, buyPackBox, rackPacks, openPack, albumProgress, claimSet, SET_PRIZE, sellDupes, DUP_PRICE, patience, helps, rate, hourRate, peakNow, PEAKS, stockable,
    SLOT_MAX, SHELF, CASE, SIGN_COST, QUEUE_MAX, PATIENCE, EVERY,
  };
})();
