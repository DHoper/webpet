// 擴充功能小視窗：小魚乾、目前動物、照顧、我的動物／領養、商店、背包、專注（番茄鐘＋待辦＋提醒）、成就、設定。
// 存檔都走 WEBPET_STATE（chrome.storage.local 的 webpet_state），小視窗寫入時標記 _w='popup'。
const CATALOG = globalThis.WEBPET_CATALOG;
const DEFAULTS = globalThis.WEBPET_DEFAULTS;
const ACH = globalThis.WEBPET_ACHIEVEMENTS.filter((a) => !a.later);
const ITEMS = globalThis.WEBPET_ITEMS;
const EARN = globalThis.WEBPET_EARN;
const SHOP = globalThis.WEBPET_SHOP;
const PLACEABLE = globalThis.WEBPET_PLACEABLE;
const READY = globalThis.WEBPET_READY;
const FISH = globalThis.WEBPET_FISH;
const RARE = globalThis.WEBPET_RARE;
const ST = globalThis.WEBPET_STATE;
const SWATCH = { grey: '#a89a94', brown: '#a07656', orange: '#e8954f', black: '#3a3440', white: '#e6ecf3', blue: '#8f95a6', lilac: '#c4aeb4', cream: '#e8cfa6', choco: '#8a6450' };
const BLURB = {
  cat_grey: '愛撒嬌，偶爾送你小禮物', cat_calico: '話很多，喜歡音樂', british: '穩重，喜歡有同伴', siamese: '夜貓子，怕吵', persian: '慢吞吞，愛看魚缸',
  shiba: '有點固執，洗澡會耍賴', golden: '愛玩水，會把球叼回來', dachshund: '愛挖洞，常挖到東西', chihuahua: '膽小愛叫，游標太近會發抖', husky: '愛嚎叫，喜歡冷天',
  capy: '超級放鬆，最愛泡湯', tapir: '愛水邊，晚上比較有精神', rabbit: '膽小，開心會扭身跳', hamster: '會把食物塞進臉頰', redpanda: '被嚇到會站起來裝大',
  penguin: '會用肚子滑行', cow: '會產牛奶', sheep: '毛長了可以剪', hen: '會下蛋，孵出小雞跟著走', horse: '會跨欄，跳過網頁上的東西', alpaca: '愛哼歌，惹毛牠會吐口水', giraffe: '脖子長，會吃高處的東西', cockatiel: '會飛，愛唱歌，會學網頁上的字',
};
const TH = globalThis.WEBPET_THEME;
const $ = (id) => document.getElementById(id);
document.head.insertAdjacentHTML('beforeend', `<style>${TH.css(':root')} :root { --ic-check: ${TH.icon('check')}; --ic-tomato: ${TH.icon('tomato')}; --f-tom: ${TH.frame('#E8553B', '#FFF0EA')}; --f-rest: ${TH.frame(TH.C.mint, '#EAF8F1')}; }</style>`);
// 像素圖示：<i class="ic" data-ic="paw"> 或 ic('paw')
function paintIcons(el = document) { for (const e of el.querySelectorAll('[data-ic]')) e.style.setProperty('--ic', TH.icon(e.dataset.ic)); }
const ic = (name, cls = '') => `<i class="ic ${cls}" style='--ic:${TH.icon(name)}'></i>`;
paintIcons();
// 畫布用整數倍的裝置像素，像素才方正
const DPR = Math.max(1, Math.round(window.devicePixelRatio || 1));
function sizeCanvas(cv, w, h) { cv.width = w * DPR; cv.height = h * DPR; cv.style.width = `${w}px`; cv.style.height = `${h}px`; return cv; }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (item) => `sprites/items/${item === 'kibble' ? 'bowl' : item}.png`;
function fmtAgo(ms) { const m = Math.floor(ms / 60000); return m < 1 ? '剛剛' : m < 60 ? `${m} 分前` : `${Math.floor(m / 60)} 小時前`; }
function fmtLeft(ms) { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ""}` : `${m} 分`; }
const COIN = '<img src="sprites/items/coin.png" alt="小魚乾">';
const FT = { meat: ['肉類', '貓、狗、企鵝會吃'], plant: ['蔬果', '雞、鳥、牛羊馬、水豚、兔子、倉鼠這些會吃'], any: ['都能吃', '每一隻都會吃'] };   // 食物類型的標籤
const FILTERS = [['all', '全部'], ['seed', '種子'], ['food', '食物'], ['toy', '玩具'], ['home', '小窩'], ['tool', '道具']];   // 工具都在工坊鍛造，商店不賣
const FILTER_KINDS = { tool: ['tool', 'bait'] };
const WD = globalThis.WEBPET_WORLD;
let craftMode = 'cook';
let shopFilter = 'all';

let atlas = { units: {}, anims: [] };
let settings = { ...DEFAULTS };
let st = null;
let adoptOpen = null;   // 領養區展開與否；null＝看錢夠不夠
let viewId = null;   // 狀態格目前顯示哪一隻（不一定是放出來的那隻）
const V = () => (st?.owned?.[viewId] ? viewId : st.active);
let tab = 'pets';

function save() { st._w = 'popup'; return ST.save(st, true); }
function saveSettings() { chrome.storage.sync.set({ webpet_settings: settings }); }

const hooks = {
  coins: () => bumpCoins(),
  achievement: (a) => reward(`解鎖成就：${a.name}`, { sub: a.desc, coins: WEBPET_ACH_PRIZE(a), items: a.gift || {} }),
  grew: (id) => toast(`${nameOf(id)}長大了！ +${EARN.grow}`),
  hatched: (n) => { nestFx = Date.now(); toast(`孵出${n > 1 ? ` ${n} 隻` : '一隻'}小雞了！`); },
};

let toastT = 0;
function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span></span><button class="toast-x" title="關閉" aria-label="關閉"><i class="ic s" data-ic="x"></i></button>';
  el.firstChild.textContent = text;
  el.querySelector('button').addEventListener('click', () => { clearTimeout(toastT); el.remove(); });
  document.body.appendChild(el);
  paintIcons(el);
  clearTimeout(toastT);
  toastT = setTimeout(() => el.remove(), 2200);
}
// ---------- 物品說明：點背包、商店的一列（不是按鈕）就看得到這是什麼、有什麼用 ----------
const KIND_NAME = { food: '食物', boost: '成長', bait: '魚餌', seed: '種子', crop: '作物', material: '材料', loot: '收集品', gem: '寶石', fossil: '化石', souvenir: '紀念品', toy: '玩具', home: '小窩', tool: '工具' };
function itemFacts(k) {
  const it = ITEMS[k] || {}, f = [];
  if (it.kind === 'food') {
    f.push(`飽足 +${it.hunger || 0}　心情 +${it.mood || 0}　成長 +${it.growth || 0}`);
    if (!it.dish) f.push(`${FT[WEBPET_FOODTYPE(k)][0]}：${FT[WEBPET_FOODTYPE(k)][1]}`);
  }
  if (it.kind === 'boost') f.push(`寶寶成長 +${it.growth}`);
  if (it.kind === 'seed') { const c = WD.CROPS[it.crop]; f.push(`長 ${c.hours} 小時、澆 ${c.stages} 次水、收 ${c.yield[0]}～${c.yield[1]} 個${c.regrow ? `，收完還能再收 ${c.regrow} 次` : ''}`); }
  if (it.dish) f.push('可以當旅行的便當');
  const sell = it.sell ? WD.priceOf(st, k) : 0;
  if (sell && !st.inv[k]) f.push(`賣 ${sell} 小魚乾`);   // 背包有的話下面有「賣」那一列
  return f;
}
function showItem(k) {
  const it = ITEMS[k]; if (!it) return;
  sheet(`<div class="iv-head"><img src="${icon(k)}" alt=""><div><b>${it.name}</b><small>${KIND_NAME[it.dish ? 'food' : it.kind] ? (it.dish ? '料理' : KIND_NAME[it.kind]) : ''}${st.inv[k] ? `　有 ${st.inv[k]}` : ''}</small></div></div>
    <p class="iv-desc">${it.desc || ''}</p>${itemFacts(k).map((x) => `<p class="iv-fact">${x}</p>`).join('')}${sellRow(k)}`);
  wireSell(k);
}
// 物品卡上直接賣給市集（以前在「收購」頁）；預訂要的留下來
function sellRow(k) {
  const it = ITEMS[k], n = st.inv[k] || 0; if (!it?.sell || !n) return '';
  const m = WD.market(st), p = WD.priceOf(st, k), up = p > it.sell, need = SR.ensure(st).orders.filter((o) => o.k === k).reduce((a, o) => a + o.n, 0), free = Math.max(0, n - need);
  return `<div class="iv-sell"><span class="iv-p"><span class="price">${COIN}${p}</span>${p !== it.sell ? `<i class="chg ${up ? 'up' : 'dn'}">${up ? '漲' : '跌'} ${Math.abs(Math.round((p / it.sell - 1) * 100))}%</i>` : ''}${k === m.hot ? '<i class="rare r3">熱門</i>' : ''}${need ? `<i class="rare">預訂要 ${need}</i>` : ''}</span>`
    + `<button class="btn px sm" data-sell="1">賣 1</button>${free > 1 ? `<button class="btn px sm primary" data-sell="${free}">${need ? `賣多的 ${free}` : `全部 ${free}`}</button>` : ''}</div>`;
}
function wireSell(k) {
  const it = ITEMS[k], el = document.querySelector('.sheet .iv-sell'); if (!el) return;
  const need = SR.ensure(st).orders.filter((o) => o.k === k).reduce((a, o) => a + o.n, 0);
  for (const b of el.querySelectorAll('[data-sell]')) {
    const q = +b.dataset.sell;
    if ((st.inv[k] || 0) - q < need && q === 1) lock(b, true, '預訂要用');
    b.addEventListener('click', () => { const got = WD.sell(st, k, q, hooks); if (!got) return; save(); render(); bumpCoins(); toast(`賣了 ${it.name} ×${q}，+${got} 小魚乾`); if (st.inv[k]) showItem(k); else document.querySelector('.sheet')?.close?.(); });
  }
}
// ---------- 收到東西的卡片：收成、旅行回來、成就、每週目標、簽到；同時好幾張就排隊 ----------
const rewardQ = [];
function reward(title, { coins = 0, items = {}, fish = 0, sub = '', fresh = [] } = {}) {
  const rows = Object.entries(items).filter(([, n]) => n > 0).map(([k, n]) => `<li data-k="${k}"><img src="${icon(k)}" alt=""><span>${ITEMS[k]?.name || k}${fresh.includes(k) ? '<i class="new">新</i>' : ''}</span><em>×${n}</em></li>`);
  if (fish) rows.push(`<li><img src="sprites/items/fish.png" alt=""><span>魚</span><em>×${fish}</em></li>`);
  if (coins) rows.push(`<li><img src="sprites/items/coin.png" alt=""><span>小魚乾</span><em>+${coins}</em></li>`);
  rewardQ.push(`<b class="rw-title">${title}</b>${sub ? `<small class="rw-sub">${sub}</small>` : ''}<ul class="rw-items">${rows.join('')}</ul>`);
  if (rewardQ.length === 1) sheet(rewardQ[0], { ok: true, onClose: nextReward });
}
function nextReward() { rewardQ.shift(); if (rewardQ.length) sheet(rewardQ[0], { ok: true, onClose: nextReward }); }
// 共用的小卡片（蓋在小視窗上，點外面、按 × 或「好」關掉）
// Esc 關掉最上面那張卡（掛在 document：卡片內容重畫、焦點掉到 body 也關得掉）
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.sheet')?.close?.(); });
function sheet(html, { ok = false, onClose, tall = false } = {}) {
  document.querySelector('.sheet')?.remove();
  const el = document.createElement('div');
  el.className = 'sheet'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="sheet-card px${tall ? ' tall' : ''}">${html}${ok ? '<button class="btn px primary sheet-ok">好</button>' : ''}<button class="sheet-x" title="關閉" aria-label="關閉"><i class="ic s" data-ic="x"></i></button></div>`;
  const close = () => { el.remove(); onClose?.(); };
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.sheet-x, .sheet-ok')) close(); });
  document.body.appendChild(el); paintIcons(el);
  (el.querySelector('.sheet-ok') || el.querySelector('.sheet-x')).focus();
  el.close = close;
  return el;
}
// ---------- 動物、技能、好朋友、魚的說明卡 ----------
const LIKE = { animal: '其他動物', night: '晚上', music: '音樂', water: '水', food: '吃東西', grass: '草地', cold: '冷天', tall: '高的地方' };
const FEAR = { cursor: '游標靠太近', loud: '大聲', cold: '冷' };
function animalSheet(id, { adopt = false } = {}) {
  const c = CATALOG[id], sk = globalThis.WEBPET_SKILLS?.[id], price = ST.adoptPrice(st);
  const TT = { make: '生產', boost: '加成', util: '功能', fun: '娛樂' };
  const chips = (list, cls) => list.map((x) => `<i class="an-chip ${cls}">${x}</i>`).join('');
  const eM = WEBPET_EATS(id, 'fish'), eP = WEBPET_EATS(id, 'carrot'), ft = eM && eP ? 'any' : eM ? 'meat' : 'plant', ftn = FT[ft]?.[0];   // 牠吃什麼類型（不是飼料的類型）
  const facts = `${sk ? `<div class="an-skill"><span class="tt tt-${sk.type}">${TT[sk.type] || ''}</span><b>${sk.name}</b><small>${sk.where ? `${sk.where}・` : ''}${sk.desc.replace(/^陪你時，/, '')}</small></div>` : ''}
    <div class="an-grid">
      <div class="an-tile"><small>最愛</small><span class="an-fav">${c.fav ? `<img src="${icon(c.fav)}" alt="">${ITEMS[c.fav]?.name || ''}` : '—'}</span></div>
      <div class="an-tile"><small>吃</small><span>${ftn ? `<i class="ftag ft-${ft}">${ftn}</i>` : '—'}</span></div>
      ${(c.loves || []).length ? `<div class="an-tile"><small>喜歡</small><span>${chips(c.loves.map((x) => LIKE[x] || x), 'like')}</span></div>` : ''}
      ${(c.fears || []).length ? `<div class="an-tile"><small>怕</small><span>${chips(c.fears.map((x) => FEAR[x] || x), 'fear')}</span></div>` : ''}
      ${(c.traits || []).length ? `<div class="an-tile wide"><small>會</small><span>${chips(c.traits, 'act')}</span></div>` : ''}
    </div>`;
  const el = sheet(`<div class="iv-head"><img src="${petThumb(id)}" alt=""><div><b>${c.name}</b></div></div>${facts}
    ${adopt ? `<button class="btn px primary sheet-act">領養 <span class="price">${COIN}${price}</span></button>` : ''}`);
  const b = el.querySelector('.sheet-act');
  if (b) {
    lock(b, st.coins < price, `還差 ${price - st.coins} 小魚乾`);
    b.addEventListener('click', () => {
      if (!ST.adopt(st, id, hooks)) return;
      el.close(); save(); render(); toast(`領養了${c.name}寶寶！`);
    });
  }
}
function fishSheet(sp) {
  const f = FISH[sp], d = st.fish?.dex?.[sp], W = WATERS[f.where];
  const el = sheet(`<div class="iv-head"><img src="${fishIcon(sp)}" alt=""${d ? '' : ' class="unk"'}><div><b>${d ? f.name : '還沒釣到'}</b><small class="r${f.rare}">${RARE[f.rare]?.name || ''}・${W?.name || ''}${f.night ? '・晚上' : ''}</small></div></div>
    ${d ? `<p class="iv-desc">${f.desc}</p><p class="iv-fact">${f.cm[0]}～${f.cm[1]} 公分，你最大 ${d.best} 公分・釣到 ${d.n} 次</p><button class="btn px sheet-act">做成分享圖</button>` : `<p class="iv-fact">${f.night ? '晚上才會出現' : `在${W?.name || ''}釣得到`}</p>`}`);
  el.querySelector('.sheet-act')?.addEventListener('click', () => { el.close(); share(() => globalThis.WEBPET_SHARE.fish(st, sp), `釣到-${f.name}`, `在網頁上釣到${f.name}，${d.best} 公分！`); });
}
function bumpCoins() {
  const c = document.querySelector('.coins');
  c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
}

async function load() {
  try { atlas = await (await fetch('sprites/atlas.json')).json(); } catch { /* 還沒建置 */ }
  const s = await chrome.storage.sync.get('webpet_settings');
  settings = { ...DEFAULTS, ...(s.webpet_settings || {}) };
  $('enabled').checked = !!settings.enabled;
  st = await ST.load();
  ST.decay(st);
  ST.tickEggs(st, hooks);
  ST.tankDaily(st, hooks);
  const fresh = !Object.keys(st.owned).length;   // 第一次打開還沒挑動物：先挑，簽到等挑完再跳
  const bonus = fresh ? 0 : ST.checkin(st, hooks);
  const fry = st.fish.news || 0; st.fish.news = 0;
  const hol = fresh ? null : ST.holidayGift(st, hooks), ann = fresh ? [] : ST.anniversaries(st, hooks);
  ST.weekly(st);
  if (!fresh) ST.checkAch(st, hooks);   // 已經達成但還沒解鎖的（例如之後新增的成就、舊存檔）：打開就補上
  const back = st.unclaimed || 0; st.unclaimed = 0;
  save();
  render();
  // 好消息排隊一個一個跳
  if (bonus) reward('今日簽到', { sub: st.checkin.streak > 1 ? `連續 ${st.checkin.streak} 天` : '', coins: bonus });
  if (hol) reward(`${hol.name}快樂！`, { coins: hol.gift });
  for (const a of ann) reward(`${nameOf(a.id)}來家裡 ${a.text}了`, { coins: 50 });
  if (back) reward('上週沒領的獎勵', { coins: back });
  if (fry) toast(`魚缸裡生了${fry > 1 ? ` ${fry} 條` : ''}魚苗！`);
  workNews();
}

// 分頁那邊存檔很頻繁（每隻動物、每個分頁都會寫），同一格畫面內收到幾次都只重畫一次
let renderQ = 0;
function renderSoon() { if (!renderQ) renderQ = requestAnimationFrame(() => { renderQ = 0; render(); }); }
function render() {
  if (renderQ) { cancelAnimationFrame(renderQ); renderQ = 0; }
  $('coins').textContent = st.coins;
  const hol = globalThis.WEBPET_HOLIDAY.today();
  $('streak').textContent = hol ? hol.name : st.checkin.streak > 1 ? `連續 ${st.checkin.streak} 天` : '';
  const none = !st.active;
  $('onboard').hidden = !none;
  $('main').hidden = none;
  if (none) return renderOnboard();
  renderCard();
  renderPanel();
}

function renderPanel() {
  if (tab !== 'tank') stopTank();
  ({ store: renderStore, pets: renderPets, shop: renderShop, todo: renderTodo, bag: renderBag, farm: renderFarm, craft: renderCraft, fish: renderFish, tank: renderTank, dex: renderDex, focus: renderFocus, ach: renderAch, settings: renderSettings, explore: renderExplore })[tab]();
  renderRank();
}

// ---------- 畫動物（idle 動畫） ----------
function unitFor(id, p) {
  const baby = p?.stage === 'baby' && atlas.units[`${id}_baby`];
  const key = baby ? `${id}_baby` : id;
  const u = atlas.units[key];
  const c = u?.colours ? (u.colours.includes(p?.colour) ? p.colour : u.colours[0]) : null;
  return { key, u, src: `sprites/${key}${c ? '@' + c : ''}.png` };
}
const loops = new Map();
const boxes = new Map(); // 每張圖、每個動作的外框（所有影格合起來），用來放大置中
function bboxOf(img, row, n) {
  const k = `${img.src}|${row}`;
  if (boxes.has(k)) return boxes.get(k);
  const c = document.createElement('canvas');
  c.width = 68 * n; c.height = 68;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, row * 68, 68 * n, 68, 0, 0, 68 * n, 68);
  const d = g.getImageData(0, 0, c.width, 68).data;
  let x0 = 68, y0 = 68, x1 = 0, y1 = 0;
  for (let y = 0; y < 68; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] < 20) continue;
    const cx = x % 68;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const b = x1 < x0 ? { x0: 0, y0: 0, x1: 67, y1: 67 } : { x0, y0, x1, y1 };
  boxes.set(k, b);
  return b;
}
function animate(cv, id, p, size) {
  const ctx = cv.getContext('2d');
  cancelAnimationFrame(loops.get(cv));
  const { u, src, key } = unitFor(id, p);
  const img = new Image();
  if (!u) {
    img.onload = () => { ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, size, size); ctx.drawImage(img, 0, 0, size, size); };
    img.src = petThumb(id);
    return;
  }
  img.src = src;
  const baseRow = atlas.anims.indexOf(p?.sleeping ? 'sleeploop' : 'idle');
  let row = baseRow, n = u.frames[atlas.anims[row]] || 1, curAnim = null;
  cv._u = u;
  // 每種動物照實際大小比例畫（倉鼠小、長頸鹿高）；寶寶用成年的倍率，才看得出長大
  const adultH = atlas.units[id]?.h || 36, real = globalThis.WEBPET_SIZE?.[id] || 36;
  const adultK = (cv.height * 0.86 * Math.sqrt(real / 80)) / adultH;
  let fit = null, f = 1, t = 0, last = performance.now();
  const tick = (now) => {
    t += now - last; last = now;
    // 小視窗裡被摸、被餵：換成那個動作（沒有那個動作就維持原樣）
    const want = cv._anim && u.frames[cv._anim] ? cv._anim : null;
    if (want !== curAnim) { curAnim = want; row = want ? atlas.anims.indexOf(want) : baseRow; n = u.frames[atlas.anims[row]] || 1; f = 1; t = 0; }
    if (t > 100) { t = 0; f = f + 1 >= n ? 1 : f + 1; }
    if (img.complete && img.naturalWidth) {
      if (!fit) {
        // 整數倍放大，讓像素保持方正；水平置中、腳貼底
        const b = bboxOf(img, row, n);
        const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
        const W = cv.width, H = cv.height;
        let k = Math.max(1, Math.min(Math.floor((W * 0.94) / w), Math.floor((H * 0.92) / h), Math.round(adultK)));
        // 寶寶最接近成年的 75% 高、不超過成年（跟網頁上同一條規則）
        if (key !== id) {
          const adult = adultH * Math.max(1, Math.round(adultK));
          let best = 1, err = Infinity;
          for (let d = k; d >= 1; d--) { const r = (h * d) / adult; if (r <= 1 && Math.abs(r - 0.75) < err) { err = Math.abs(r - 0.75); best = d; } }
          k = best;
        }
        fit = { b, k, dx: Math.round((W - w * k) / 2), dy: Math.round(H - H * 0.04 - h * k) };
        cv._hit = { x: fit.dx, y: fit.dy, w: w * k, h: h * k };   // 寵物在畫布上的範圍（摸、餵用）
      }
      const { b, k, dx, dy } = fit;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      // 整格畫（換動作時位置不跳）：用待機那格的框對齊
      ctx.drawImage(img, f * 68, row * 68, 68, 68, dx - b.x0 * k, dy - b.y0 * k, 68 * k, 68 * k);
    }
    loops.set(cv, requestAnimationFrame(tick));
  };
  loops.set(cv, requestAnimationFrame(tick));
}

// 背包的東西給哪一隻：列出所有動物，不能給的寫原因；給完清單會更新，用完自動關
function giveSheet(k) {
  const it = ITEMS[k];
  const el = sheet(`<div class="iv-head"><img src="${icon(k)}" alt=""><div><b>${it.name}</b><small class="gv-n"></small></div></div><ul class="gv"></ul>`);
  const list = el.querySelector('.gv');
  const draw = () => {
    if (!(st.inv[k] > 0)) return el.close();
    el.querySelector('.gv-n').textContent = `還有 ${st.inv[k]}`;
    list.innerHTML = '';
    for (const id of Object.keys(st.owned)) {
      const p = st.owned[id], why = HM.whyNot(st, id, k), fav = CATALOG[id].fav === k;
      const bar = it.kind === 'boost' ? '' : `<span class="gv-bar"><i style="width:${Math.round(p.needs.hunger)}%"></i></span>`;
      const li = document.createElement('li');
      li.innerHTML = `<button${why ? ' disabled' : ''}><img src="${petThumb(id)}" alt=""><span><b>${esc(nameOf(id))}${fav ? '<em class="gv-fav">最愛</em>' : ''}</b>${why ? `<small>${why}</small>` : bar}</span></button>`;
      li.firstChild.addEventListener('click', () => {
        const r = HM.useOn(st, id, k, hooks);
        if (!r || r.why) return;
        save(); render();
        toast(r.grew ? `${nameOf(id)}長大了一點` : `${nameOf(id)}${it.kind === 'boost' || it.feed ? '喝' : '吃'}了${it.name}${r.fav ? '，最愛的！' : ''}`);
        draw();
      });
      list.appendChild(li);
    }
  };
  draw();
}

// 技能說明＋升級（1～5 級，每級加成多 10%）
// 技能分類：生產（做出東西）、加成（賺比較多）、功能（比較省事）、娛樂（好玩）
const SK_TYPE = { make: '生產', boost: '加成', util: '功能', fun: '娛樂' };
function skillSheet(id) {
  const sk = globalThis.WEBPET_SKILLS[id], p = st.owned[id], baby = p?.stage === 'baby';
  const lv = ST.skillLv(st, id), price = ST.skillUpPrice(st, id);
  const el = sheet(`<div class="iv-head"><i class="ic m" data-ic="star"></i><div><b>${sk.name}</b><small>${baby ? '長大後才會' : `Lv${lv} / ${ST.SKILL_MAX}`}</small></div></div>
    <ul class="sk-more"><li><em class="tt tt-${sk.type}">${SK_TYPE[sk.type]}・${sk.where}</em>${sk.desc}${lv > 1 ? `（加強 ${(lv - 1) * 10}%）` : ''}</li></ul>
    ${!baby && price != null ? `<button class="btn px primary sheet-act">升到 Lv${lv + 1}（效果 +${lv * 10}%）<span class="price">${COIN}${price}</span></button>` : ''}`);
  const b = el.querySelector('.sheet-act');
  if (!b) return;
  lock(b, st.coins < price, `還差 ${price - st.coins} 小魚乾`);
  b.addEventListener('click', () => {
    if (!ST.upgradeSkill(st, id, hooks)) return;
    save(); render(); toast(`${nameOf(id)}的${sk.name}升到 Lv${lv + 1}！`); skillSheet(id);
  });
}

// ---------- 第一次：挑寶寶（每一隻都可以選，第一隻免費） ----------
let obPick = null;
function renderOnboard() {
  const box = $('starters');
  if (box.childElementCount) return;
  for (const id of globalThis.WEBPET_STARTERS) {
    const b = document.createElement('button');
    b.className = 'starter'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
    b.innerHTML = `<img src="${petThumb(id, 'baby')}" alt=""><span>${CATALOG[id].name}</span>`;
    b.addEventListener('click', () => {
      obPick = id;
      for (const x of box.children) x.setAttribute('aria-checked', String(x === b));
      $('ob-pick').hidden = false;
      $('ob-name').textContent = CATALOG[id].name;
      $('ob-blurb').textContent = BLURB[id] || '';
      const sk = globalThis.WEBPET_SKILLS?.[id];
      $('ob-skill').textContent = sk ? `長大後：${sk.name}` : '';
      const cv = $('ob-cv'); sizeCanvas(cv, 64, 56); animate(cv, id, ST.newPet(id), 64);
    });
    box.appendChild(b);
  }
}
$('ob-go').addEventListener('click', () => {
  if (!obPick || !ST.choose(st, obPick)) return;
  const bonus = ST.checkin(st, hooks), hol = ST.holidayGift(st, hooks);
  save(); render();
  toast(`${CATALOG[obPick].name}寶寶來到你家了！打開任何網頁就能看到牠`);
  if (bonus) reward('今日簽到', { coins: bonus });
  if (hol) reward(`${hol.name}快樂！`, { coins: hol.gift });
});

// ---------- 寵物卡 ----------
function renderCard() {
  globalThis.WEBPET_HOME.tick(st);
  const id = V(), p = st.owned[id], spec = CATALOG[id], out = id === st.active;
  renderStrip(); renderBff(id);
  const hasColour = (atlas.units[id]?.colours || []).includes(p.colour) && spec.colours?.[p.colour];
  $('pet-name').textContent = p.nick || spec.name;
  $('colour-chip').hidden = !hasColour;
  if (hasColour) $('colour-chip').textContent = spec.colours[p.colour];
  const baby = p.stage === 'baby';
  $('stage-chip').textContent = (p.nick ? spec.name + '・' : '') + (baby ? '寶寶' : '成年') + (out && settings.enabled ? (settings.stay ? '・待著' : '・在網頁上') : '');
  $('stage-chip').className = `chip${baby ? '' : ' adult'}`;
  const lv = ST.level(p), nx = ST.loveToNext(p);
  $('lv').textContent = `親密 ${lv}`;
  $('love-bar').style.width = `${Math.min(100, (nx.have / nx.need) * 100)}%`;
  $('love-next').textContent = nx.max ? '最高級' : `再 ${Math.ceil(nx.need - nx.have)} 升級`;
  { const lb = ST.loveBonus(p), row = $('lv').closest('li, div, p') || $('lv');
    const txt = lv > 1 ? `親密 ${lv} 級：陪伴小魚乾 +${Math.round(lb.earn * 100)}%、在家做東西快 ${Math.round(lb.make * 100)}%` : '親密每升一級：陪伴小魚乾 +3%、在家做東西快 2%（最高 10 級）';
    row.title = txt; row.style.cursor = 'help'; row.onclick = () => toast(`${txt}。餵食、陪玩、收東西、摸摸都會加（摸摸一天最多 10 點）`); }
  $('grow-row').hidden = !baby;
  if (baby) {
    const g = spec.grow || 840;
    $('grow-bar').style.width = `${Math.min(100, (p.growth / g) * 100)}%`;
    $('grow-next').textContent = `${Math.min(100, Math.floor((p.growth / g) * 100))}%`;
  }
  const home = HM.atHome(st, id);   // 在家的只有飽足：清潔、心情、精神都收起來
  for (const k of ['hunger', 'clean', 'mood', 'energy']) {
    const v = Math.round(p.needs[k]), bar = $(`m-${k}`);
    bar.closest('li').hidden = home && k !== 'hunger';
    bar.style.width = `${v}%`;
    bar.className = v >= 60 ? 'ok' : v >= 30 ? 'mid' : 'low';
    bar.parentElement.parentElement.classList.toggle('low', v < 30);
    bar.parentElement.parentElement.title = `${v}/100`;
  }
  { // 心情分段：標出現在是哪一段、有什麼影響（點一下看說明）
    const mt = ST.moodTier(st, id), li = $('m-mood').closest('li');
    li.dataset.mt = mt.k;
    li.querySelector('span').textContent = mt.short;
    li.title = `${Math.round(p.needs.mood)}/100　${mt.name}${mt.note ? `：${mt.note}` : ''}`;
    li.onclick = () => toast(`${mt.name}${mt.note ? `：${mt.note}` : '：沒有加成，70 以上會更有幹勁'}`);
  }
  const sk = globalThis.WEBPET_SKILLS?.[id];
  $('skill').hidden = !sk;
  if (sk) {
    $('skill').classList.toggle('later', baby);
    const lv = ST.skillLv(st, id);
    $('skill-name').textContent = baby ? sk.name : `${sk.name} Lv${lv}`;
    $('skill').title = (baby ? '長大後：' : '') + sk.desc;
    $('skill').onclick = () => skillSheet(id);
  }
  $('feed-icon').src = icon(st.inv[spec.fav] > 0 && ITEMS[spec.fav]?.kind === 'food' ? spec.fav : spec.food);
  const away = st.explore?.trip?.pet === id;
  $('out-label').textContent = out ? (settings.enabled ? '躲起來' : '叫回來') : away ? '旅行中' : '放出來';
  $('out-glyph').style.setProperty('--ic', TH.icon(out && settings.enabled ? 'hide' : 'paw'));
  lock($('out-btn'), away, '牠出門旅行了');
  for (const b of document.querySelectorAll('[data-hm]')) {
    const w = globalThis.WEBPET_HOME.needs(p, HM.atHome(st, id));
    if (b.dataset.hm === 'bath') b.hidden = home;   // 在家的不會髒
    b.classList.toggle('want', (b.dataset.hm === 'feed' && w.hungry) || (b.dataset.hm === 'bath' && w.dirty) || (b.dataset.hm === 'play' && w.sad));
  }
  // 做好的東西：收下，或下一份還要多久
  const HMm = globalThis.WEBPET_HOME.makeOf(id), prod = $('prod');
  if (!(HMm && !baby)) setHtml(prod, '');
  else {
    const ik = HMm.coins ? 'coin' : HMm.fish ? 'fish' : HMm.item || 'treasure';
    if (p.home?.n) { if (setHtml(prod, `<button class="prod-btn"><img src="${ICON(ik)}" alt="">×${p.home.n} 收下</button>`)) prod.firstChild.addEventListener('click', () => { const g = globalThis.WEBPET_HOME.collect(st, id, hooks); if (g) { save(); render(); reward(`收下${nameOf(id)}做的東西`, { coins: g.coins, items: g.items, fish: g.fish.length }); } }); }
    else { const t = globalThis.WEBPET_HOME.nextIn(st, id); setHtml(prod, `<span class="prod-wait"><img src="${ICON(ik)}" alt="">${t == null ? '停工中' : `${fmtLeft(t)}後`}</span>`); }
  }
  const n = out ? st.poops.length : 0;
  const alerts = [];
  if (n) alerts.push(['poop', `地上有 ${n} 坨便便`]);
  if (p.needs.hunger < 25) alerts.push(['bowl', '肚子餓了']);
  else if (p.needs.clean < 25) alerts.push(['drop', '髒髒的']);
  if (p.needs.energy < 20 && !p.sleeping) alerts.push(['moon', '好睏']);
  $('note').hidden = !alerts.length;
  tabDots(alerts.length > 0);
  $('note').innerHTML = alerts.map(([i, t]) => `<li>${ic(i, 'm')}${t}</li>`).join('');
  $('room-poops').innerHTML = '<img src="sprites/items/poop.png" alt="">'.repeat(Math.min(3, n));
  const sig = `${id}|${p.stage}|${p.colour}|${p.sleeping}`;
  if ($('preview').dataset.sig !== sig) { $('preview').dataset.sig = sig; sizeCanvas($('preview'), 240, 118); animate($('preview'), id, p, 118); }
}



// 照顧：先交給目前分頁上的寵物（牠會演動畫），沒有寵物的分頁就直接改存檔
// 送訊息給目前分頁的寵物。先 ping：分頁在裝好／重新載入擴充功能之前就開著，裡面沒有寵物的程式，就現場注入一份。
// 失敗時 toTab.why 是給使用者看的原因
async function toTab(msg) {
  toTab.why = '';
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!t?.id || !/^(https?|file):/.test(t.url || '')) { toTab.why = '這一頁不能放寵物，切到一般網頁再按'; return false; }
  const ping = () => chrome.tabs.sendMessage(t.id, { type: 'ping' }).catch(() => null);
  let r = await ping();
  if (!r) {
    try {
      const files = chrome.runtime.getManifest().content_scripts[0].js;
      await chrome.scripting.executeScript({ target: { tabId: t.id }, files });
      for (let k = 0; k < 10 && !r; k++) { await new Promise((ok) => setTimeout(ok, 150)); r = await ping(); }
    } catch { /* 商店頁、PDF 之類不能注入 */ }
  }
  if (!r) { toTab.why = '這一頁不能放寵物，切到一般網頁再按'; return false; }
  if (!r.enabled) { toTab.why = '寵物現在關著，先打開最上面的「顯示寵物」'; return false; }
  if (r.blocked) { toTab.why = '你設定這個網站不顯示寵物，到設定裡打開'; return false; }
  if (!r.ready) { toTab.why = '寵物還在載入，再按一次'; return false; }
  try { await chrome.tabs.sendMessage(t.id, msg); return true; } catch { toTab.why = '這一頁不能放寵物，切到一般網頁再按'; return false; }
}
async function care(action, food) {
  if (await toTab({ type: 'care', action, food })) {
    if (action === 'feed' || action === 'bath') { toast(action === 'feed' ? '到網頁上點地面放下食物' : '到網頁上拿海綿刷牠'); setTimeout(() => window.close(), 900); }
    return;
  }
  // 這個分頁沒有寵物（例如設定頁）：直接照顧
  const p = ST.pet(st), n = p.needs;
  if (action === 'feed') {
    const r = ST.feed(st, food, hooks);
    if (!r) return toast('沒有這個食物了');
    if (r.full) return toast(`${nameOf(st.active)}吃飽了，吃不下`);
    toast(r.fav ? '最愛的！吃得好開心' : '吃飽飽');
  } else if (action === 'bath') {
    n.clean = 100; n.mood = ST.clamp(n.mood - (CATALOG[st.active].hates?.includes('bath') ? 4 : -4));
    ST.bump(st, 'baths', 1, hooks); ST.earn(st, EARN.bath, 'bath', hooks); ST.grow(st, 4, hooks);
    toast('洗得香噴噴');
  } else if (action === 'sleep') {
    p.sleeping = !p.sleeping; if (p.sleeping) p.sleepTold = true; else delete p.sleepTold;   // 你叫牠睡的：到網頁上也繼續睡，不會自己醒
  }
  save(); render();
}
// 照顧：餵食、洗澡拿起碗或海綿，到卡片上的寵物身上用（跟網頁上一樣）；陪玩直接玩
// 拿著東西時再按一次同一顆按鈕＝直接用（鍵盤也能操作）
let cardTool = null;
function careDone(a, r, id) {
  const nm = nameOf(id);
  if (!r) return false;
  if (r.full) { toast(`${nm}吃不下了`); return false; }
  if (r.clean) { toast(`${nm}已經很乾淨`); return false; }
  if (r.tired) { toast(`${nm}還在喘氣，等一下再玩`); return false; }
  if (r.sleepy) { toast(`${nm}太睏了，先讓牠睡一下`); return false; }
  save(); render();
  toast(a === 'feed' ? `${nm}吃了${ITEMS[r.food]?.name || '飼料'}${r.fav ? '，最愛的！' : ''}` : a === 'bath' ? `${nm}洗好了` : (r.max ? `陪${nm}玩得好開心　心情 +${r.gain}` : `${nm}剛玩過，興致普通　心情 +${r.gain}`));
  return true;
}
function setTool(t) {
  cardTool = t;
  const room = $('room'), id = V();
  room.classList.toggle('holding', !!t);
  const img = t === 'bath' ? icon('sponge') : '';
  room.style.cursor = t ? `url(${img}) 16 16, pointer` : '';
  for (const b of document.querySelectorAll('[data-hm]')) b.setAttribute('aria-pressed', String(b.dataset.hm === t));
  if (t !== 'bath') { scrub = 0; $('room').querySelector('.scrub')?.remove(); }
}
for (const b of document.querySelectorAll('[data-hm]')) b.addEventListener('click', () => {
  const id = V(), a = b.dataset.hm;
  if (a === 'play') {   // 陪玩：撲、揮爪、開心跳，冒愛心、講一句
    setTool(null);
    if (!careDone(a, globalThis.WEBPET_HOME.play(st, id, hooks), id)) return;
    const u = $('preview')._u?.frames || {}, sp = CATALOG[id] || {};
    const seq = (sp.cat ? ['pounce', 'swipe', 'happy'] : sp.dog ? ['pounce', 'happy'] : ['happy', 'trait1']).filter((x) => u[x]);
    let t = 0; for (const x of seq) { setTimeout(() => cardOnce(x), t); t += (u[x] || 4) * 100 + 120; }
    cardFx(null, 4); cardSay(cardLine(id, 'happy') || '♪');
    return;
  }
  if (cardTool === a && a === 'bath') { setTool(null); if (careDone(a, globalThis.WEBPET_HOME.bath(st, id, hooks), id)) { cardOnce('shake'); cardDrops(); } return; }
  if (cardTool === a) { setTool(null); return; }
  if (a === 'feed') return foodPick(id);
  setTool(a);
  toast('在牠身上來回刷');
});
// 餵食：挑要給什麼（飼料、背包裡牠吃得下的東西）就直接餵；背包沒有別的能吃，按下去就吃飼料
function foodPick(id) {
  const base = globalThis.WEBPET_HOME.baseFood(id);
  const ks = Object.keys(st.inv).filter((k) => st.inv[k] > 0 && HM.usable(k) && k !== 'kibble' && k !== 'greens' && !HM.whyNot(st, id, k));
  const fav = CATALOG[id]?.fav;
  ks.sort((a, b) => (b === fav) - (a === fav) || (ITEMS[b].growth || 0) - (ITEMS[a].growth || 0));
  const hasBase = st.inv[base] > 0;
  if (!ks.length && !hasBase) return toast(`沒有${nameOf(id)}能吃的了，到商店買${ITEMS[base].name}`);
  if (!ks.length) return feedCard(id, base);
  const cell = (k, n) => `<li><button data-k="${k}" title="${ITEMS[k].name}"><img src="${icon(k)}" alt=""><b>${ITEMS[k].name}</b>${k === fav ? '<em class="gv-fav">最愛</em>' : ''}<small>${n}</small></button></li>`;
  const el = sheet(`<div class="iv-head"><div><b>給${esc(nameOf(id))}吃什麼</b></div></div><ul class="food-pick">${hasBase ? cell(base, `×${st.inv[base]}`) : ''}${ks.map((k) => cell(k, `×${st.inv[k]}`)).join('')}</ul>`);
  for (const b of el.querySelectorAll('[data-k]')) b.addEventListener('click', () => { el.close(); feedCard(id, b.dataset.k); });
}
function feedCard(id, k) {
  setTool(null);
  const base = !k || k === 'kibble' || k === 'greens';
  let r = base ? globalThis.WEBPET_HOME.feed(st, id, hooks, true) : HM.useOn(st, id, k, hooks);
  if (r?.why) { toast(`${nameOf(id)}${r.why}`); return; }
  if (r && !base) r = { ...r, food: k };
  if (r?.grew) { save(); render(); toast(`${nameOf(id)}長大了一點`); cardOnce('happy'); cardFx(null, 2); return; }
  if (careDone('feed', r, id)) { cardOnce('eat', 1600); cardFx(null, r.fav ? 3 : 1); if (r.fav) cardSay('最喜歡這個！'); }
}
// 卡片上的寵物：游標在牠身上變成手，來回搓＝摸摸（冒愛心）
const cardHit = (e) => { const cv = $('preview'), h = cv._hit; if (!h) return false; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (cv.width / r.width), y = (e.clientY - r.top) * (cv.height / r.height); return x >= h.x - 4 && x <= h.x + h.w + 4 && y >= h.y - 4 && y <= h.y + h.h + 4; };
let cardRub = { x: 0, dir: 0, rev: [], acc: 0, t: 0 }, cardAnimT = 0, scrub = 0;
// 卡片上的寵物講一句、做一個動作（照動作的格數放完一次）
function cardSay(text, ms = 1600) {
  if (!text) return;
  const room = $('room'); room.querySelector('.card-say')?.remove();
  const el = document.createElement('div'); el.className = 'card-say'; el.textContent = text;
  const cv = $('preview'), h = cv._hit, rr = room.getBoundingClientRect(), cr = cv.getBoundingClientRect(), k = cr.width / cv.width;
  el.style.left = `${cr.left - rr.left + (h ? (h.x + h.w / 2) * k : cr.width / 2)}px`; el.style.top = `${Math.max(28, cr.top - rr.top + (h ? h.y * k : 20) - 4)}px`;
  room.appendChild(el); setTimeout(() => el.remove(), ms);
}
function cardOnce(anim, ms) {
  const cv = $('preview'), u = cv._u, n = u?.frames?.[anim];
  if (!n) return 0;
  cv._anim = anim; clearTimeout(cardAnimT);
  const len = ms || n * 100 + 100;
  cardAnimT = setTimeout(() => { cv._anim = null; }, len);
  return len;
}
const cardLine = (id, kind) => { const p = st.owned[id], L = p?.stage === 'baby' ? globalThis.WEBPET_BABY_LINES?.[kind] : CATALOG[id]?.lines?.[kind]; return L?.length ? L[Math.floor(Math.random() * L.length)] : ''; };
function cardDrops() {
  const room = $('room'), cv = $('preview'), h = cv._hit, rr = room.getBoundingClientRect(), cr = cv.getBoundingClientRect(), k = cr.width / cv.width;
  const cx = cr.left - rr.left + (h ? (h.x + h.w / 2) * k : cr.width / 2), cy = cr.top - rr.top + (h ? (h.y + h.h * 0.4) * k : 60);
  for (let i = 0; i < 12; i++) {
    const d = document.createElement('i'); d.className = 'card-drop'; d.style.left = `${cx}px`; d.style.top = `${cy}px`; room.appendChild(d);
    const a = Math.random() * Math.PI - Math.PI, sp = 25 + Math.random() * 35;
    d.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * sp}px,${Math.sin(a) * sp + 30}px)`, opacity: 0 }], { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.6,.6,1)' }).finished.then(() => d.remove(), () => d.remove());
  }
}
function cardFx(anim, hearts = 0, e) {
  const cv = $('preview'), room = $('room');
  if (anim) { cv._anim = anim; clearTimeout(cardAnimT); cardAnimT = setTimeout(() => { cv._anim = null; }, 900); }
  const rr = room.getBoundingClientRect(), cr = cv.getBoundingClientRect(), h = cv._hit;
  const k = cr.width / cv.width, hx = cr.left - rr.left + (h ? (h.x + h.w / 2) * k : cr.width / 2), hy = cr.top - rr.top + (h ? h.y * k : 20);
  for (let i = 0; i < hearts; i++) setTimeout(() => {
    const el = document.createElement('img'); el.src = icon('heart'); el.className = 'card-heart'; el.alt = '';
    const x = (e ? e.clientX - rr.left : hx) + (Math.random() - 0.5) * 24, y = (e ? Math.min(e.clientY - rr.top, hy + 10) : hy) - 6;
    el.style.left = `${x}px`; el.style.top = `${y}px`; room.appendChild(el);
    el.animate([{ transform: 'translate(-50%,0) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 30}px),-34px) scale(1)`, opacity: 1, offset: 0.6 }, { transform: 'translate(-50%,-46px) scale(.9)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.then(() => el.remove(), () => el.remove());
  }, i * 120);
}
$('room').addEventListener('pointermove', (e) => {
  const on = cardHit(e), room = $('room');
  if (!cardTool) room.style.cursor = on ? 'grab' : '';
  if (!on) return;
  const now = performance.now(), dx = e.clientX - cardRub.x;
  if (now - cardRub.t > 400) cardRub = { x: e.clientX, dir: 0, rev: [], acc: 0, t: now };
  cardRub.t = now; cardRub.x = e.clientX;
  if (Math.abs(dx) < 1) return;
  const d = Math.sign(dx);
  if (d !== cardRub.dir) { cardRub.rev.push(now); cardRub.dir = d; }
  cardRub.rev = cardRub.rev.filter((t) => now - t < 900);
  if (cardRub.rev.length < 2) return;
  cardRub.acc += Math.abs(dx);
  const id = V();
  if (cardTool === 'bath') {   // 海綿刷：刷夠了就洗好
    if (!scrub) {   // 剛開始刷：討厭洗澡的先耍賴（嚇一跳／柴犬躺地），不討厭的乖乖站著
      const hate = CATALOG[id]?.hates?.includes('bath');
      if (hate) { cardSay(cardLine(id, 'bath') || '不要！'); cardOnce(CATALOG[id]?.special === 'stubborn' && $('preview')._u?.frames?.trait1 ? 'trait1' : 'startle'); }
      else cardSay(cardLine(id, 'happy') || '♪');
    }
    scrub += Math.abs(dx);
    let bar = room.querySelector('.scrub'); if (!bar) { bar = document.createElement('div'); bar.className = 'scrub'; bar.innerHTML = '<i></i>'; room.appendChild(bar); }
    bar.firstChild.style.width = `${Math.min(100, scrub / 6)}%`;
    if (cardRub.acc > 40) { cardRub.acc = 0; cardFx(null, 0); bubble(e); }
    if (scrub >= 600) {
      const r = globalThis.WEBPET_HOME.bath(st, id, hooks), hate = CATALOG[id]?.hates?.includes('bath');
      setTool(null);
      if (careDone('bath', r, id)) { cardOnce('shake'); cardDrops(); setTimeout(cardDrops, 300); cardSay(hate ? '哼…是有比較香啦' : '香香的'); }
    }
    return;
  }
  if (cardTool) return;
  if (cardRub.acc > 36) {
    cardRub.acc = 0;
    const r = globalThis.WEBPET_HOME.rub(st, id, hooks);
    cardFx('pet', 1, e);
    if (r?.ok) { save(); renderSoon(); }
  }
});
function bubble(e) {
  const room = $('room'), rr = room.getBoundingClientRect();
  const el = document.createElement('img'); el.className = 'card-bubble'; el.src = icon('bubbles'); el.alt = '';
  el.style.left = `${e.clientX - rr.left + (Math.random() - 0.5) * 20}px`; el.style.top = `${e.clientY - rr.top}px`; room.appendChild(el);
  el.animate([{ transform: 'translate(-50%,0) scale(.5)', opacity: 1 }, { transform: 'translate(-50%,-24px) scale(1.1)', opacity: 0 }], { duration: 700 }).finished.then(() => el.remove(), () => el.remove());
}
$('room').addEventListener('pointerleave', () => { if (!cardTool) $('room').style.cursor = ''; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cardTool) setTool(null); });
$('out-btn').addEventListener('click', async () => {
  const id = V();
  // 躲起來＝關掉「顯示寵物」（和最上面的開關同一件事）
  if (id !== st.active) { st.active = id; save(); settings.enabled = true; saveSettings(); $('enabled').checked = true; render(); return toast(`${nameOf(id)}到網頁上陪你了`); }
  settings.enabled = !settings.enabled; saveSettings(); $('enabled').checked = settings.enabled; render();
});

// ---------- 分頁 ----------

// ---------- 選項按鈕：取代原生 <select>（原生下拉在每個系統長得不一樣，也不合像素風） ----------
// 原本的 <select> 留著當資料來源（程式照樣讀 .value、聽 change），畫面上換成一排按鈕
function pixelSelect(sel) {
  sel.hidden = true;
  const box = document.createElement('span');
  box.className = 'psel'; box.setAttribute('role', 'radiogroup');
  if (sel.closest('label')) box.setAttribute('aria-label', sel.closest('label').textContent.replace(/\d+/g, '').trim());
  sel.after(box);
  const sync = () => { for (const b of box.children) b.setAttribute('aria-checked', String(b.dataset.v === sel.value)); };
  for (const o of sel.options) {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = o.value; b.textContent = o.textContent;
    b.addEventListener('click', () => { sel.value = o.value; sync(); sel.dispatchEvent(new Event('change')); });
    box.appendChild(b);
  }
  sel._sync = sync; sync();
}
const PSELS = ['pomo-focus', 'pomo-brk', 'remind-water', 'remind-stand', 'todo-rep', 'todo-due'];
for (const id of PSELS) pixelSelect($(id));
const syncPsels = () => { for (const id of PSELS) $(id)._sync?.(); };

// 分頁：上面 7 個大分類，動物和小舖以外都有子分頁。goTab 收「面板名」（farm、fish、dig…）或大分類名
// 背包：自己有的東西和收集／牧場：種、做／市集：買、賣給別人／小舖：自己開的店（沒有子分頁）／探索：出門拿東西回來／任務：待辦、專注、成就
const GROUPS = {
  items: [['bag', '物品'], ['dex', '圖鑑']],
  ranch: [['farm', '農場'], ['tank', '魚缸'], ['kitchen', '廚房'], ['craft', '工坊']],
  explore: [['fish', '釣魚'], ['dig', '挖掘'], ['trip', '旅行']],
  task: [['todo', '待辦'], ['focus', '專注'], ['ach', '成就']],
};
const lastSub = { items: 'bag', ranch: 'farm', explore: 'fish', task: 'todo' };
// 要長大的動物才能做的：還沒有就先鎖著，點了告訴你差什麼
const adults = () => Object.values(st?.owned || {}).filter((p) => p.stage !== 'baby').length;
// 旅行：跟 EX.canGo 同一個條件（陪你的那隻以外，有一隻長大的就能出門）；已經有動物在外面就一定要能進去看
const SUB_LOCK = { trip: () => (st?.explore?.trip || globalThis.WEBPET_EXPLORE?.travelers(st || { owned: {} }).length ? '' : '要有一隻長大的動物在家才能旅行：陪你的那隻以外，再一隻出門') };
const groupOf = (name) => Object.keys(GROUPS).find((g) => GROUPS[g].some(([k]) => k === name)) || name;
let topTab = 'pets';
function goTab(name) {
  if (name === 'market' || name === 'trade') name = 'shop';   // 收購併進小舖預訂、商店移到上面一層
  if (name === 'book') { dexCat = dexCat === 'fish' ? 'gem' : dexCat; name = 'dex'; }   // 舊的「寶物」頁併進圖鑑
  if (GROUPS[name]) name = lastSub[name];
  const why = SUB_LOCK[name]?.();
  if (why) { if (topTab === groupOf(name)) return toast(why); name = GROUPS[groupOf(name)][0][0]; }
  const gemMode = name === 'gem'; if (gemMode) name = 'dig';   // 敲原石是挖掘裡的一步，不是獨立分頁
  const grp = groupOf(name);
  topTab = grp;
  if (GROUPS[grp]) lastSub[grp] = name;
  // 挖掘、旅行、收藏共用探索面板
  if (['dig', 'trip'].includes(name)) { exMode = gemMode ? 'gem' : name; tab = 'explore'; }
  else if (name === 'kitchen') { craftMode = 'cook'; tab = 'craft'; }   // 廚房和工坊共用同一個面板
  else { if (name === 'craft' && craftMode === 'cook') craftMode = 'forge'; tab = name; }
  for (const o of document.querySelectorAll('.tabs [role="tab"]')) o.setAttribute('aria-selected', String(o.dataset.tab === grp));
  const sub = $('subtabs');
  sub.hidden = !GROUPS[grp];
  if (GROUPS[grp]) {
    sub.innerHTML = GROUPS[grp].map(([k, label]) => { const lk = SUB_LOCK[k]?.(); return `<button role="tab" data-sub="${k}" aria-selected="${k === name}"${lk ? ` aria-disabled="true" title="${lk}" data-why="${lk}"` : ''}>${label}</button>`; }).join('');
    for (const b of sub.children) b.addEventListener('click', () => goTab(b.dataset.sub));
    applySubDots();
  }
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== `tab-${tab}`;
  renderPanel();
  // 切分頁時，若分頁列已經黏在上面，就捲回分頁開頭
  const bar = document.querySelector('.navbar');
  if (bar.getBoundingClientRect().top <= 0) window.scrollTo({ top: bar.offsetTop });
}
for (const t of document.querySelectorAll('.tabs [role="tab"]')) t.addEventListener('click', () => goTab(t.dataset.tab));
for (const b of document.querySelectorAll('[data-goto]')) b.addEventListener('click', () => goTab(b.dataset.goto));
$('open-settings').addEventListener('click', () => goTab('settings'));
// 版本：回報問題時對得上是哪一版；從商店裝的有 update_url，自己載入的是本機版
{ const m = chrome.runtime.getManifest(); $('ver').textContent = `點點生活 v${m.version}・${m.update_url ? '商店版' : '本機版'}`; }
// 存檔備份：換電腦、重裝擴充功能前先匯出；匯入前會再問一次
$('bk-export').addEventListener('click', async () => {
  const sync = await chrome.storage.sync.get('webpet_settings');
  const blob = new Blob([JSON.stringify({ app: 'webpet', v: chrome.runtime.getManifest().version, at: new Date().toISOString(), state: st, settings: sync.webpet_settings || null })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `webpet-存檔-${ST.today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$('bk-import').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d?.app !== 'webpet' || d.state?.v !== 2 || typeof d.state.owned !== 'object') throw new Error('bad');
    ST.repair(d.state);
    const n = Object.keys(d.state.owned).length;
    if (!n) throw new Error('no pets');
    if (!confirm(`用這份存檔取代目前的？（${n} 隻動物、${d.state.coins} 小魚乾）`)) return;
    await chrome.storage.local.set({ [ST.KEY]: { ...d.state, _w: 'import' } });
    if (d.settings) await chrome.storage.sync.set({ webpet_settings: d.settings });
    location.reload();
  } catch { toast('這不是點點生活的存檔'); }
});
for (const b of $('craft-seg').children) b.addEventListener('click', () => { craftMode = b.dataset.mode; renderCraft(); });
setInterval(() => { if (!st) return; if (tab === 'farm') renderFarm(); tabDots(); if (tab === 'fish' && st.angle) renderAngle(); }, 15000); // 農場倒數、垂釣進度
// 方向鍵切分頁
document.querySelector('.tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const all = [...document.querySelectorAll('.tabs [role="tab"]')];
  const i = all.findIndex((x) => x.dataset.tab === topTab);
  const next = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
  goTab(next.dataset.tab); next.focus();
});
$('subtabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const all = [...$('subtabs').children], i = all.findIndex((x) => x.getAttribute('aria-selected') === 'true');
  const k = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length].dataset.sub;
  goTab(k); $('subtabs').querySelector(`[data-sub="${k}"]`)?.focus();
});

// ---------- 我的動物、領養 ----------
function petTile(id, p, extra) {
  const b = document.createElement('button');
  b.className = 'pet-tile px';
  b.innerHTML = `<canvas aria-hidden="true"></canvas><span>${nameOf(id)}</span>${extra || ''}`;
  sizeCanvas(b.querySelector('canvas'), 88, 58);
  animate(b.querySelector('canvas'), id, p, 58);
  return b;
}
const ICON = (k) => (k === 'coin' ? 'sprites/items/coin.png' : icon(k));
$('teach-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const w = $('teach-in').value.trim().slice(0, 12), p = st.owned[V()];
  if (!w || (p.words = p.words || []).length >= 5) return;
  p.words.push(w); $('teach-in').value = ''; save(); render();
  toast(`${nameOf(V())}學會了「${w}」`);
});
// 取名：點筆，原地改；Enter 存、Esc 取消、清空就用回種類名
// 不能按的按鈕：看起來是灰的，但按了會說為什麼（不會按了完全沒反應）
function lock(b, on, why) {
  if (!b) return;
  b.disabled = false;
  if (on) { b.setAttribute('aria-disabled', 'true'); b.dataset.why = why || ''; if (why) b.title = why; }
  else { b.removeAttribute('aria-disabled'); delete b.dataset.why; }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[aria-disabled="true"]');
  if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (b.dataset.why) toast(b.dataset.why);
}, true);
function nameOf(id) { return st.owned[id]?.nick || CATALOG[id].name; }
function openRename(on) {
  $('name-form').hidden = !on; $('pet-name').hidden = on; $('rename').hidden = on;
  if (on) { const i = $('name-in'); i.value = st.owned[V()].nick || ''; i.placeholder = CATALOG[V()].name; i.focus(); i.select(); }
}
$('rename').addEventListener('click', () => openRename(true));
$('pet-name').addEventListener('dblclick', () => openRename(true));
$('name-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('name-in').value.replace(/[<>&"]/g, '').trim().slice(0, 8), p = st.owned[V()];
  if (v !== (p.nick || '')) { p.nick = v; save(); }
  openRename(false); render();
});
$('name-in').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); openRename(false); } });
$('name-in').addEventListener('blur', () => { if (!$('name-form').hidden) $('name-form').requestSubmit(); });
$('care-all').addEventListener('click', () => {
  const r = HM.careAll(st, hooks); save(); render();
  if (r.hungry) toast(`${r.n ? `照顧了 ${r.n} 隻，` : ''}還有 ${r.hungry} 隻餓著：沒有${ITEMS[r.lack]?.name || '飼料'}了，到商店買`);
  else toast(r.n ? `照顧了 ${r.n} 隻` : '大家都很好');
});
$('collect-all').addEventListener('click', () => { const g = HM.collectAll(st, hooks); save(); render(); reward('收下了', { coins: g.coins, items: g.items, fish: g.fish.length }); });
function stripEdges() { const e = $('pet-strip'); e.classList.toggle('more-l', e.scrollLeft > 2); e.classList.toggle('more-r', e.scrollLeft + e.clientWidth < e.scrollWidth - 2); }
$('pet-strip').addEventListener('scroll', stripEdges, { passive: true });
$('pet-strip').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const ids = Object.keys(st.owned).sort((x, y) => (y === st.active) - (x === st.active)), i = ids.indexOf(V());
  viewId = ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]; render();
  $('pet-strip').querySelector('[aria-selected="true"]')?.focus();
});
$("pet-strip").addEventListener("wheel", (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.currentTarget.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
const HM = globalThis.WEBPET_HOME;
// 頭像列：點一隻，上面的狀態格就換成那隻
function renderBff(id) {
  const f = globalThis.WEBPET_HOME.bestFriend(st, id), el = $('bff');
  el.hidden = !f;
  if (!f) return;
  el.innerHTML = `<img src="${petThumb(f.id)}" alt="">${f.name}`;
  el.title = `和${nameOf(f.id)}是${f.name}（${f.pts}${f.next ? `/${f.next}` : ''}）；生產快 ${f.lv * 5}%`;
  el.onclick = () => sheet(`<div class="iv-head"><img src="${petThumb(f.id)}" alt=""><div><b>和${nameOf(f.id)}是${f.name}</b><small>${f.next ? `${f.pts} / ${f.next}` : '最好的朋友'}</small></div></div><p class="iv-fact">住在一起越久越要好</p><p class="iv-fact">生產快 ${f.lv * 5}%</p>`);
}
// 分頁上的小點：有東西在等你（收成、魚餓、魚上鉤、旅行回來、目標可以領）
let lastPetAlert = false;
function tabDots(petAlert = lastPetAlert) {
  lastPetAlert = petAlert;
  const al = ST.alerts(st), fishing = al.bite || al.bucket;
  const on = { pets: petAlert || al.made, ranch: al.crops || al.tank, explore: fishing || al.trip, task: false, items: false, trade: false, store: al.store };
  for (const b of document.querySelectorAll('.tabs [role="tab"]')) b.classList.toggle('warn', !!on[b.dataset.tab]);
  subDots = { farm: al.crops, tank: al.tank, fish: fishing, trip: al.trip, store: al.store };
  applySubDots();
}
let subDots = {};
const applySubDots = () => { for (const b of $('subtabs').children) b.classList.toggle('warn', !!subDots[b.dataset.sub]); };
function renderStrip() {
  const box = $('pet-strip');
  let needCare = 0, ready = 0;
  // 一直重畫時（網頁上在摸、在餵）內容沒變就不重建，縮圖才不會閃
  let html = '';
  // 放出來的那隻排第一個，其他照領養順序
  for (const [id, p] of Object.entries(st.owned).sort(([a], [b]) => (b === st.active) - (a === st.active))) {
    const w = HM.needs(p, HM.atHome(st, id)), want = w.hungry || w.dirty || w.sad, n = p.home?.n || 0;
    if (want) needCare++;
    ready += n;
    const title = [nameOf(id), id === st.active && settings.enabled ? '在網頁上' : st.explore?.trip?.pet === id ? '旅行中' : '', w.hungry ? '餓了' : w.dirty ? '髒了' : w.sad ? '心情不好' : '', n ? `做好 ${n} 份` : ''].filter(Boolean).join('・');
    html += `<button role="tab" data-ps="${id}" aria-selected="${id === V()}" class="ps${id === st.active && settings.enabled ? ' out' : ''}${st.explore?.trip?.pet === id ? ' away' : ''}" title="${esc(title)}"><img src="${petThumb(id)}" alt="${esc(nameOf(id))}">${n ? `<em>${n}</em>` : want ? '<i></i>' : ''}</button>`;
  }
  if (!box._bound) { box._bound = true; box.addEventListener('click', (e) => { const b = e.target.closest('[data-ps]'); if (b) { viewId = b.dataset.ps; render(); } }); }
  if (setHtml(box, html)) box.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  requestAnimationFrame(stripEdges);
  $('care-all').innerHTML = `${ic('heart', 's')}${needCare || ''}`;
  lock($('care-all'), !needCare, '大家都好好的');
  $('collect-all').innerHTML = `${ic('bag', 's')}${ready || ''}`;
  lock($('collect-all'), !ready, '還沒有做好的東西');
}
function renderPets() {
  // 鸚鵡：教牠說話（牠會一直重複）
  const tp = st.owned[V()], teach = CATALOG[V()]?.special === 'fly';
  $('teach').hidden = !teach;
  if (teach) {
    tp.words = tp.words || [];
    const tl = $('teach-list'); tl.innerHTML = '';
    for (const [k, w] of tp.words.entries()) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip-w'; b.title = '點一下刪掉';
      b.innerHTML = `${esc(w)}${ic('x', 's')}`;
      b.addEventListener('click', () => { tp.words.splice(k, 1); save(); render(); });
      tl.appendChild(b);
    }
    $('teach-in').disabled = tp.words.length >= 5;
    $('teach-in').placeholder = tp.words.length >= 5 ? '最多 5 句' : '想聽牠說什麼';
  }
  // 花色（目前看的那隻）
  const spec = CATALOG[V()], p = st.owned[V()];
  // 只列出真的有畫好的花色
  const built = atlas.units[V()]?.colours || [];
  const cols = Object.entries(spec.colours || {}).filter(([k]) => built.includes(k));
  $('colours').hidden = cols.length < 2;
  if (cols.length >= 2) {
    const sw = $('swatches');
    sw.innerHTML = '';
    ST.colourInfo(p);
    for (const [k, name] of cols) {
      const b = document.createElement('button'), own = ST.ownsColour(p, k);
      b.setAttribute('aria-pressed', String(k === p.colour));
      if (!own) b.className = 'dc-lock';
      b.innerHTML = `<i style="background:${SWATCH[k] || '#ccc'}"></i>${name}`;
      b.addEventListener('click', () => { if (own) { p.colour = k; save(); render(); } else colourSheet(V(), k, name); });
      sw.appendChild(b);
    }
  }
  renderNest();
  renderDen();
  // 領養
  const ad = $('adopt');
  const left = READY.filter((id) => !st.owned[id]);
  // 錢不夠時先收起來（新手一進來不要一整片灰掉的動物）；點標題展開
  const poorAll = st.coins < ST.adoptPrice(st), open = adoptOpen ?? !poorAll;
  // 摸摸、餵食時存檔一直在變，整個小視窗跟著重畫：領養區內容沒變就不要重建（不然圖會一直閃）
  const adKey = `${left.join()}|${ST.adoptPrice(st)}|${poorAll}|${open}|${Math.min(st.coins, ST.adoptPrice(st))}`;
  if (ad._key === adKey) return;
  ad._key = adKey;
  ad.innerHTML = '';
  const at = $('adopt-title');
  at.hidden = !left.length;
  at.innerHTML = `<button type="button" class="adopt-tg" aria-expanded="${open}">領養<small class="price">${COIN}${ST.adoptPrice(st)}</small>${poorAll ? `<small class="short">還差 ${ST.adoptPrice(st) - st.coins}</small>` : ''}${ic(open ? 'minus' : 'plus', 's')}</button>`;
  at.querySelector('button').addEventListener('click', () => { adoptOpen = !open; render(); });
  ad.hidden = !open || !left.length;
  for (const id of left) {
    const price = ST.adoptPrice(st);
    const poor = st.coins < price;
    const b = petTile(id, ST.newPet(id), ''); // 價錢都一樣，寫在標題上
    b.setAttribute('aria-label', `領養${CATALOG[id].name}，${price} 小魚乾`);
    if (globalThis.WEBPET_SKILLS?.[id]) b.title = `技能：${WEBPET_SKILLS[id].name}，${WEBPET_SKILLS[id].desc}`;
    if (poor) { b.classList.add('poor'); b.title = `還差 ${price - st.coins} 小魚乾。${b.title}`; }
    b.addEventListener('click', () => animalSheet(id, { adopt: true }));   // 先看清楚這隻是什麼樣子，再按領養
    ad.appendChild(b);
  }
}

// 內容一樣就不重寫（重寫會讓圖片重新載入、閃一下）；有寫回傳 true
function setHtml(el, html) { if (el._html === html) return false; el._html = html; el.innerHTML = html; return true; }
// ---------- 母雞的孵蛋窩（只在看母雞時出現）----------
let nestFx = 0;
function renderNest() {
  const box = $('nest'), hen = st.owned.hen;
  box.hidden = V() !== 'hen' || !hen;
  if (box.hidden) return;
  const young = !ST.henAdult(st), n = ST.chicksOf(st), max = ST.MAX_CHICKS, full = n >= max;
  const e = (st.eggs || [])[0], eggs = st.inv.egg || 0, now = Date.now();
  const fx = now - nestFx < 1800;
  let title, sub = '', k = 0, btn = '';
  if (young) { title = '母雞長大才會孵蛋'; sub = '長大後會在網頁上下蛋，放進窩裡就會孵出小雞跟著牠走'; }
  else if (e) {
    k = Math.min(1, (now - e.at) / (e.hatch - e.at));
    const mins = Math.max(1, Math.ceil((e.hatch - now) / 60000)), h = Math.floor(mins / 60), m = mins % 60;
    title = k > 0.85 ? '快孵出來了！' : k > 0.6 ? '蛋殼裂開了' : '孵蛋中';
    sub = `還要 ${h ? `${h} 小時 ` : ''}${m || !h ? `${m} 分鐘` : ''}`;
  } else if (fx) { title = '孵出來了！'; sub = '小雞會跟著母雞在網頁上走'; }
  else if (full) { title = '小雞滿了'; sub = `母雞最多帶 ${max} 隻`; }
  else { title = '窩是空的'; sub = eggs ? `背包有 ${eggs} 顆雞蛋，3 小時孵一隻` : '母雞會在網頁上下蛋，撿到就能孵'; btn = `<button type="button" class="btn px sm primary" id="nest-put"><img src="${icon('egg')}" alt="">放一顆蛋</button>`; }
  const egg = e ? `<span class="nest-egg${k > 0.85 ? ' wob' : ''}"><img src="${icon('egg')}" alt="">${k > 0.6 ? `<img class="crk" src="${icon('eggcrack')}" alt="">` : ''}</span>`
    : fx ? `<span class="nest-egg hatch"><img src="${icon('egg')}" alt=""></span>` : '';
  const slots = Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}${fx && i === n - 1 ? ' pop' : ''}"><img src="${icon('chickling')}" alt=""></i>`).join('');
  box.className = `nest px${young ? ' locked' : ''}`;
  setHtml(box, `<span class="colours-label">孵蛋窩</span>
    <div class="nest-row"><div class="nest-pit">${egg}<img class="nest-straw" src="${icon('nest')}" alt=""></div>
      <div class="nest-info"><b>${title}</b>${e ? `<div class="pbar sm"><span style="width:${Math.round(k * 100)}%"></span></div>` : ''}<small>${sub}</small>${btn}</div></div>
    <div class="nest-chicks" title="跟著母雞的小雞 ${n}/${max}">${slots}<small>${n}/${max}</small></div>`);
  const b = $('nest-put');
  if (b) {
    lock(b, !eggs, '背包沒有雞蛋');
    b.onclick = () => { if (!ST.incubate(st)) return; save(); render(); toast('蛋放進窩裡了，3 小時後孵出小雞'); };
  }
  if (fx) setTimeout(() => { if (Date.now() - nestFx >= 1800) renderNest(); }, 1900);
}

// ---------- 網頁擺設：小窩和玩具擺在網頁底部，牠會自己去用 ----------
function renderDen() {
  const box = $('den'), keys = Object.keys(PLACEABLE).sort((a, b) => (PLACEABLE[a] === 'home' ? 0 : 1) - (PLACEABLE[b] === 'home' ? 0 : 1));
  const on = (k) => st.placed.find((x) => x.item === k), own = (k) => on(k) || st.inv[k] > 0;
  const nOn = st.placed.filter((x) => PLACEABLE[x.item]).length;
  if (!setHtml(box, `<div class="den-h"><span class="colours-label">網頁擺設</span><small>${nOn ? `擺了 ${nOn} 件・在網頁上按住可以拖去別的地方` : '買來的小窩、玩具會擺在網頁底部，牠會自己去用'}</small></div>
    <div class="den-grid">${keys.map((k) => { const it = ITEMS[k], p = on(k), o = own(k);
      return `<button type="button" class="den-t${p ? ' on' : o ? '' : ' no'}" data-den="${k}" title="${it.name}：${it.desc}${p ? '（點一下收起來）' : o ? '（點一下擺出來）' : ''}"><img src="${icon(k)}" alt=""><b>${it.name}</b><small>${p ? '擺著' : o ? '收著' : `<span class="price">${COIN}${it.price}</span>`}</small></button>`; }).join('')}</div>`)) return;
  for (const b of box.querySelectorAll('[data-den]')) b.onclick = () => {
    const k = b.dataset.den, p = on(k), it = ITEMS[k];
    if (p) { ST.pickup(st, p.id); save(); render(); toast(`${it.name}收起來了`); }
    else if (st.inv[k] > 0) { ST.place(st, k, 0.15 + Math.random() * 0.7); save(); render(); toast(`${it.name}擺到網頁上了`); }
    else { shopFilter = PLACEABLE[k]; goTab('shop'); }
  };
}

// ---------- 商店 ----------
// 市集：訂單、賣東西；商店：買東西（分開，才不用一直往下捲）

// ---------- 點點小舖 ----------
const SR = globalThis.WEBPET_STORE;
let storeLvSeen = 0;
function storeLvCheck() {
  const lv = SR.storeLv(st);
  if (storeLvSeen && lv > storeLvSeen) toast(`小舖升到 Lv${lv}`);
  storeLvSeen = lv;
}
function storeTick() {
  const o = SR.tick(st, Date.now(), hooks);
  if (o.staffPaid) toast(`${SR.staffOf(st) ? `${nameOf(SR.staffOf(st).id)}幫你結了` : '自己投錢的客人'} ${o.staffPaid} 位，+${o.staffSum} 小魚乾`);   // toast 只放純文字
  if (o.soldOut && !o.came) toast('架上賣完了，小舖先休息');
  if (o.changed) save();
}
function renderStore() {
  storeTick();
  const S = SR.ensure(st), sf = SR.staffOf(st), b = SR.book(st), pf = Math.round(SR.profit(b));
  $('st-open').checked = S.open;
  $('st-open').parentNode.querySelector('b').textContent = S.open ? '營業中' : '休息中';
  $('st-cost').textContent = `店租${SR.wagePerDay(st) ? '＋薪水' : ''} ${Math.round(SR.rentPerDay(st) + SR.wagePerDay(st))}／天（開店才算）`;
  $('st-open').onchange = () => { SR.setOpen(st, $('st-open').checked); if (S.open) S.last = Date.now(); save(); render(); };
  $('st-book').innerHTML = `<small>今天</small><b class="${pf < 0 ? 'neg' : ''}">${pf < 0 ? '−' : '+'}<span class="price">${COIN}${Math.abs(pf)}</span></b><small>客人 ${b.v}/${SR.dayCap(st)}</small>`;
  $('st-book').onclick = bookSheet;
  // 等級
  const lv = SR.storeLv(st), nx = SR.lvNext(st), px = SR.LV_XP[lv - 1];
  $('st-lv').querySelector('span').textContent = `小舖 Lv${lv}`;
  $('st-lv').querySelector('.pbar span').style.width = `${nx ? Math.min(100, ((S.lvxp - px) / (nx - px)) * 100) : 100}%`;
  $('st-lv').querySelector('b').textContent = nx ? `${S.lvxp}/${nx}` : '滿級';
  $('st-lv').title = '賣出東西就有經驗；升級才能買執照、擴充';
  storeLvCheck();
  // 你不在的時候
  if (!S.seen) SR.snapshot(st);
  const aw = SR.away(st), ab = $('st-away');
  ab.hidden = !(aw && aw.served > 0 && Date.now() - aw.since > 10 * 60000);
  if (!ab.hidden) {
    ab.innerHTML = `<div class="st-away-h"><b>你不在的時候</b><small>${fmtAgo(Date.now() - aw.since).replace('前', '')}</small></div><p>來了 ${aw.served} 位客人，賺 <span class="price">${COIN}${aw.earned}</span>${aw.xp ? `・經驗 +${aw.xp}` : ''}</p><ul>${aw.sold.slice(0, 6).map(([k, n]) => `<li><img src="${icon(k)}" alt="${ITEMS[k]?.name}" title="${ITEMS[k]?.name}"><small>×${n}</small></li>`).join('')}</ul><div class="st-away-who">${aw.folk.slice(0, 8).map((w) => `<img src="sprites/folk/${w}.png" alt="${SR.FOLK[w]?.name}" title="${SR.FOLK[w]?.name}">`).join('')}</div><button class="btn px sm">好</button>`;
    ab.querySelector('button').onclick = () => { SR.snapshot(st); save(); renderStore(); };
  }
  $('st-rep').querySelector('.pbar span').style.width = `${S.rep}%`;
  $('st-rep').querySelector('b').textContent = Math.round(S.rep);
  $('st-rep').title = '口碑越好，一天來的客人越多；客人等太久走掉會扣';
  { const n = Object.values(S.wh).reduce((t, x) => t + x.n, 0); $('st-supply').querySelector('span').textContent = n ? `倉庫 ${n}` : '倉庫'; }
  $('st-supply').onclick = whSheet;
  // 今日批發：進價每天在變（賣價看不到，要自己試）；有消息的排前面，直接在這裡進一箱
  {
    const pri = (m) => (m.soon ? 0 : m.sale ? 1 : m.hot ? 2 : m.cool ? 4 : m.short ? 5 : 3);
    const rows = Object.keys(SR.GOODS).filter((k) => SR.catOpen(st, SR.GOODS[k].cat) && SR.inSeason(k)).map((k) => ({ k, m: SR.mkt(k) }))
      .sort((x, y) => pri(x.m) - pri(y.m) || (S.wh[x.k]?.n || 0) - (S.wh[y.k]?.n || 0)).slice(0, 4);
    $('st-news').innerHTML = `<div class="mk-h"><b>今日批發</b><span class="mk-cols">進價</span><button type="button" class="btn px sm" id="mk-all">全部商品</button></div>`
      + rows.map(({ k, m }) => { const g = SR.GOODS[k], c = SR.wholesale(st, k), have = S.wh[k]?.n || 0;
        return `<div class="mk-r"><img src="${icon(k)}" alt=""><span class="mk-n"><b>${g.name}</b>${mkTag(m)}</span><span class="mk-p">${c}</span><span class="mk-w">${have ? `存 ${have}` : ''}</span><button type="button" class="btn px sm" data-box="${k}"><span class="price">${COIN}${c * g.box}</span></button></div>`; }).join('');
    $('st-news').hidden = false;
    $('mk-all').onclick = supplySheet;
    for (const bt of $('st-news').querySelectorAll('[data-box]')) {
      const k = bt.dataset.box, sum = SR.wholesale(st, k) * SR.GOODS[k].box;
      bt.title = `進一箱 ${SR.GOODS[k].box} 個`;
      lock(bt, st.coins < sum, `還差 ${sum - st.coins} 小魚乾`);
      bt.onclick = () => { if (SR.buyBox(st, k)) { save(); render(); toast(`進了一箱${SR.GOODS[k].name}，放倉庫`); } };
    }
  }
  $('st-staff').onclick = staffSheet;
  $('st-staff-img').src = sf ? petThumb(sf.id) : petThumb(Object.keys(st.owned)[0]);
  $('st-staff').classList.toggle('none', !sf);
  $('st-staff').querySelector('span').textContent = sf ? `${nameOf(sf.id)} Lv${sf.lv}` : '找店員';
  // 櫃台：店員站在櫃台後面，客人排在前面，頭上是要買的東西
  const ct = $('st-counter'), now = Date.now(), hot = SR.hotTag(now);
  const cname = (id) => SR.FOLK[id]?.name || '';
  const desk = sf ? `<button class="st-desk" type="button" aria-label="店員"><img src="${petThumb(sf.id)}" alt=""><span>${esc(nameOf(sf.id))} Lv${sf.lv}</span></button>`
    : `<button class="st-desk none" type="button" aria-label="找店員"><img class="st-till" src="${icon('st_reg')}" alt=""><b class="st-hire">徵店員</b></button>`;
  const line = S.q.length ? S.q.map((c) => {
    const tired = now - c.at > SR.patience(st) * 0.7;
    const reg = SR.isRegular(st, c.who);
    return `<div class="st-c${tired ? ' tired' : ''}${reg ? ' reg' : ''}"><span class="st-bub">${c.items.map((x) => `<img src="${icon(x.k)}" alt="${ITEMS[x.k].name}">${x.fav ? '<i class="fav">♥</i>' : ''}`).join('')}</span><img class="st-who" src="sprites/folk/${c.who}.png" alt="${cname(c.who)}" title="${folkLine(c.who)}"><button class="btn px sm primary" data-pay="${c.id}"><span class="price">${COIN}${SR.total(c) + SR.tipOf(st, c)}</span></button></div>`;
  }).join('') : `<p class="st-empty">${!S.open ? (S.shelf.some(Boolean) || S.case.some(Boolean) ? '休息中，開店才有客人' : '先把東西擺上架再開店') : !(S.shelf.some(Boolean) || S.case.some(Boolean)) ? '先把東西擺上架' : b.v >= SR.dayCap(st) ? '今天的客人都來過了<button class="btn px sm st-rest">休息省店租</button>' : '等客人上門…'}</p>`;
  // 還沒做過生意：三步驟（進貨 → 上架 → 開店），做到的打勾，點了直接去
  const stocked = S.shelf.some(Boolean) || S.case.some(Boolean), haveGoods = stocked || SR.stockable(st, 'shelf').length || SR.stockable(st, 'case').length;
  const steps = !S.served && !S.q.length && !(haveGoods && stocked && S.open) ? `<ol class="st-steps">${[[haveGoods, '進貨', 'supply', 'box'], [stocked, '上架', 'stock', 'st_shelf'], [S.open, '開店', 'open', 'st_sign']].map(([ok, t, go, im], i, a) => { const cur = !ok && a.slice(0, i).every((x) => x[0]); return `<li class="${ok ? 'ok' : cur ? 'cur' : ''}"><button type="button" data-step="${go}"><img src="${icon(im)}" alt=""><b>${t}</b>${ok ? `<i class="st-chk">${ic('check', 's')}</i>` : ''}</button></li>`; }).join('')}</ol>` : '';
  // 牆上的貨架：架上有什麼一眼看到，賣掉就空；擴充後格子變多
  const wall = `<div class="st-wall" aria-hidden="true">${[...S.shelf, ...S.case].map((x, i) => `<span class="${i >= S.shelf.length ? 'cs' : ''}">${x ? `<img src="${icon(x.k)}" alt="">${x.n > 1 ? `<i>${x.n}</i>` : ''}` : ''}</span>`).join('')}</div>`;
  ct.className = `st-counter px decor-${S.decor || 'plain'}`;
  ct.innerHTML = `<div class="st-scene">${steps ? '' : wall}<div class="st-line">${steps ? '' : line}</div>${desk}${steps}</div>`
    + (S.q.length > 1 ? `<button class="btn px primary st-all">全部結帳 <span class="price">${COIN}${S.q.reduce((t, c) => t + SR.total(c) + SR.tipOf(st, c), 0)}</span></button>` : '');
  ct.querySelector('.st-desk').addEventListener('click', staffSheet);
  for (const b of ct.querySelectorAll('[data-step]')) b.addEventListener('click', () => {
    const g = b.dataset.step;
    if (g === 'supply') supplySheet();
    else if (g === 'stock') { const i = S.shelf.findIndex((x) => !x); if (i >= 0) stockSheet('shelf', i); }
    else { SR.setOpen(st, true); S.last = Date.now(); save(); render(); }
  });
  ct.querySelector('.st-rest')?.addEventListener('click', () => { SR.setOpen(st, false); save(); render(); });
  for (const bt of ct.querySelectorAll('[data-pay]')) bt.addEventListener('click', () => {
    const c = S.q.find((x) => x.id === bt.dataset.pay), say = c && SR.payLine(st, c);
    const n = SR.checkout(st, bt.dataset.pay, hooks); if (!n) return;
    save(); payFx(bt.closest('.st-c'), say, n, 0); setTimeout(() => { render(); }, 900);
  });
  for (const im of ct.querySelectorAll('.st-who')) im.addEventListener('click', () => toast(im.title));
  ct.querySelector('.st-all')?.addEventListener('click', () => {
    const els = [...ct.querySelectorAll('.st-c')], says = S.q.map((c) => SR.payLine(st, c)), each = S.q.map((c) => SR.total(c) + SR.tipOf(st, c));
    if (!SR.checkoutAll(st, hooks)) return;
    save(); els.forEach((el, i) => payFx(el, says[i], each[i], i * 160)); setTimeout(() => { render(); }, 900 + els.length * 160);
  });
  const pk = SR.peakNow(now);
  $('st-hot').innerHTML = pk ? `<em>${pk}人多</em>` : '';
  $('st-folk').onclick = folkSheet;
  // 貼紙包
  const pk2 = $('st-pack');
  pk2.hidden = !SR.hasLic(st, 'sticker');
  if (!pk2.hidden) {
    const done = Object.keys(SR.SETS).reduce((t, k) => t + SR.albumProgress(st, k).have, 0), all = SR.stickers().length;
    pk2.innerHTML = `<img src="${icon('stickerpack')}" alt=""><div><b>點點貼紙包</b><small>櫃台 ${S.rack} 包・手上 ${S.packs} 包・貼紙冊 ${done}/${all}</small></div>
      <div class="st-pack-b"><button class="btn px sm" data-pk="box"><span class="price">${COIN}${SR.PACK_BOX * SR.PACK_COST}</span> 進一盒</button><button class="btn px sm" data-pk="rack">放櫃台</button><button class="btn px sm primary" data-pk="open">拆一包</button><button class="btn px sm" data-pk="album">貼紙冊</button></div>`;
    const q = (k) => pk2.querySelector(`[data-pk="${k}"]`);
    lock(q('box'), st.coins < SR.PACK_BOX * SR.PACK_COST, `還差 ${SR.PACK_BOX * SR.PACK_COST - st.coins} 小魚乾`);
    lock(q('rack'), !S.packs, '手上沒有貼紙包');
    lock(q('open'), !S.packs, '手上沒有貼紙包，先進一盒');
    q('box').onclick = () => { if (SR.buyPackBox(st)) { save(); render(); toast(`進了 ${SR.PACK_BOX} 包`); } };
    q('rack').onclick = () => { const n = SR.rackPacks(st, S.packs); if (n) { save(); render(); toast(`櫃台放了 ${n} 包，一包賣 ${SR.PACK_PRICE}`); } };
    q('open').onclick = () => { const got = SR.openPack(st, hooks); if (got) { save(); render(); packSheet(got); } };
    q('album').onclick = () => albumSheet();
  }
  // 預訂：點點族來訂的（開不開店都會來），從背包交貨；魚販每週收一種魚
  {
    const od = $('st-order'), fb = ST.buyer(st), fsp = FISH[fb.sp], fok = st.fish.bucket.filter((x) => ST.buyerWants(st, x)).sort((a, b) => a.cm - b.cm);
    const rows = S.orders.map((o) => { const have = st.inv[o.k] || 0;
      return `<div class="st-order"><img class="st-who" src="sprites/folk/${o.who}.png" alt="${cname(o.who)}" title="${cname(o.who)}"><span><b><img src="${icon(o.k)}" alt="">${ITEMS[o.k].name} ×${o.n}</b><small><i class="od-have ${have >= o.n ? 'ok' : ''}">有 ${have}</i>${ic('clock', 's')}${fmtLeft(Math.max(0, o.until - now))}<i class="od-fame">${ic('star', 's')}+${o.fame}</i></small></span><button class="btn px sm${have >= o.n ? ' primary' : ''}" data-fill="${o.id}"><span class="price">${COIN}${o.price}</span></button></div>`; });
    if (fb.got < fb.want) rows.push(`<div class="st-order fishman"><img class="st-who" src="${fishIcon(fb.sp)}" alt=""><span><b>魚販收 ${fsp.name}</b><small><i class="od-have ${fok.length ? 'ok' : ''}">${fb.min} 公分以上・水桶有 ${fok.length}</i>本週還收 ${fb.want - fb.got}</small></span><button class="btn px sm${fok.length ? ' primary' : ''}" data-fishman>${fok.length ? `賣 ${fok[0].cm}cm` : '賣'}</button></div>`);
    od.hidden = !rows.length;
    od.innerHTML = rows.length ? `<div class="od-h"><b>預訂</b><small>${S.orders.length}/${SR.ORDER_MAX}</small></div>${rows.join('')}` : '';
    for (const bt of od.querySelectorAll('[data-fill]')) {
      const o = S.orders.find((x) => x.id === bt.dataset.fill), have = st.inv[o.k] || 0;
      lock(bt, have < o.n, `還差 ${o.n - have} 個`);
      bt.addEventListener('click', () => { const r = SR.fillOrder(st, o.id, hooks); if (r) { save(); render(); bumpCoins(); toast(r.lvUp ? `交貨了・牧場升到等級 ${r.lvUp}` : `交貨了・名聲 +${o.fame}`); } });
    }
    const fbt = od.querySelector('[data-fishman]');
    if (fbt) { lock(fbt, !fok.length, `要 ${fb.min} 公分以上的${fsp.name}`); fbt.addEventListener('click', () => { const p = ST.sellToBuyer(st, fok[0].id, hooks); if (p) { save(); render(); bumpCoins(); toast(`魚販收走了，+${p} 小魚乾`); } }); }
  }
  // 最近發生的事
  const say = { dear: (e) => `${cname(e.who)}嫌${ITEMS[e.k]?.name}太貴`, left: (e) => `${cname(e.who)}等太久走了`, order: (e) => `${cname(e.who)}想訂${ITEMS[e.k]?.name}`, filled: (e) => `${cname(e.who)}拿到${ITEMS[e.k]?.name}`, lapsed: (e) => `${cname(e.who)}的預訂取消了`, soldout: () => '賣完了，先休息', gift: (e) => `${cname(e.who)}拆到${stickerOf(e.st).name}${e.shiny ? '（閃亮）' : ''}，送你`, lvup: (e) => `小舖升到 Lv${e.lv}` };
  $('st-log').innerHTML = S.log.slice(0, 3).map((e) => `<li class="${e.e}">${e.who ? `<img class="lg-who" src="sprites/folk/${e.who}.png" alt="">` : '<i class="lg-dot"></i>'}<span>${say[e.e]?.(e) || ''}</span>${e.k && ITEMS[e.k] ? `<img class="lg-it" src="${icon(e.k)}" alt="">` : ''}<small>${fmtAgo(now - e.t)}</small></li>`).join('');
  drawSlots('shelf'); drawSlots('case');
  $('st-case-h').hidden = $('st-case').hidden = !S.case.length;
  $('st-shelf-n').textContent = `${S.shelf.filter(Boolean).length}/${S.shelf.length}`;
  storeExtras(S, now);
  renderUps(S, lv);
}
let upTab = 'equip';
// 今天的事件、門口看板主打、大訂單
function storeExtras(S, now) {
  const ev = SR.eventNow(now), E = SR.EVENTS[ev], evEl = $('st-ev');
  evEl.hidden = !E;
  if (E) evEl.innerHTML = `<img src="${icon({ rain: 'g_umbrella', trip: 'g_marble', star: 'st_sign', bulk: 'st_order' }[ev])}" alt=""><b>${E.name}</b><small>${E.desc}</small>`;
  evEl.className = `st-ev px ev-${ev || ''}`;
  // 大訂單
  const bk = SR.bulkCheck(st, now), bd = $('st-bulk');
  bd.hidden = !bk || bk.done;
  if (bk && !bk.done) {
    const have = S.wh[bk.k]?.n || 0;
    bd.innerHTML = `<img src="${icon(bk.k)}" alt=""><span><b>大訂單 ${ITEMS[bk.k].name} ×${bk.n}</b><small>今天之內交・倉庫有 ${have}</small></span><button class="btn px sm primary">交貨 <span class="price">${COIN}${bk.price}</span></button>`;
    const bt = bd.querySelector('button');
    lock(bt, have < bk.n, `倉庫還差 ${bk.n - have} 個`);
    bt.onclick = () => { if (SR.fillBulk(st, hooks)) { save(); render(); bumpCoins(); toast('大訂單交貨了'); } };
  }
  // 門口看板
  const ft = $('st-feat'), on = SR.hasLic(st, 'board');
  ft.hidden = !on;
  if (on) {
    const k = S.feature;
    ft.innerHTML = `<span class="st-feat-l">今日主打</span>${k ? `<img src="${icon(k)}" alt=""><b>${ITEMS[k]?.name || ''}</b>` : '<b class="none">還沒選</b>'}<button type="button" class="btn px sm">${k ? '換' : '選一樣'}</button>`;
    ft.querySelector('button').onclick = featSheet;
  }
}
function featSheet() {
  const S = SR.ensure(st), ks = [...new Set([...S.shelf, ...S.case].filter(Boolean).map((x) => x.k))];
  const el = sheet(`<div class="iv-head"><div><b>今日主打</b><small>擺在架上的才能選</small></div></div>${ks.length ? `<ul class="gv">${ks.map((k) => `<li><button data-k="${k}"${k === S.feature ? ' aria-pressed="true"' : ''}><img src="${icon(k)}" alt=""><span><b>${ITEMS[k].name}</b></span></button></li>`).join('')}</ul>` : '<p class="iv-desc">架上還沒有東西</p>'}`);
  for (const b of el.querySelectorAll('[data-k]')) b.addEventListener('click', () => { SR.setFeature(st, b.dataset.k); save(); el.close(); render(); });
}
// 擴充：設備／執照／裝潢 三頁
function renderUps(S, lv) {
  const tabs = [['equip', '設備'], ['lic', '執照'], ['decor', '裝潢']];
  $('st-uptabs').innerHTML = tabs.map(([k, n]) => `<button type="button" role="radio" data-t="${k}" aria-checked="${k === upTab}">${n}</button>`).join('');
  for (const b of $('st-uptabs').querySelectorAll('[data-t]')) b.onclick = () => { upTab = b.dataset.t; renderUps(SR.ensure(st), SR.storeLv(st)); };
  const lockBtn = (need) => `<button data-lock="${need}">${ic('lock', 's')}小舖 Lv${need}</button>`;
  const buyBtn = (attr, c) => `<button class="main" ${attr}><span class="price">${COIN}${c}</span></button>`;
  let html = '';
  const chip = (t, k = '') => `<i class="fx ${k}">${t}</i>`;
  const row = (img, name, chips, act, cls = '') => `<li class="${cls}"><img class="up-ic" src="${img}" alt=""><div><b>${name}</b><span class="fxs">${chips}</span></div><div class="acts">${act}</div></li>`;
  const owned = `<span class="st-ok" title="已經有了">${ic('check', 's')}</span>`;
  if (upTab === 'equip') {
    const self = SR.SELF_WAITS;
    const rows = [
      ['shelf', 'st_shelf', `貨架 ${S.shelf.length + 2} 格`, chip('+2 格', 'up') + chip('店租 +50', 'cost')],
      ['case', 'st_case', S.case.length ? `展示櫃 ${S.case.length + 2} 格` : '展示櫃', (S.case.length ? chip('+2 格', 'up') : chip('賣珠寶', 'up')) + chip('店租 +60', 'cost')],
      ['sign', 'st_sign', `招牌 Lv${S.up.sign + 1}`, chip('客人 +10%', 'up') + chip('每天 +2 位', 'up') + chip('店租 +40', 'cost')],
      ['reg', 'st_reg', `收銀機${S.up.reg ? ' Lv2' : ''}`, chip(`自助結帳 ${self[S.up.reg] ?? ''}→${self[S.up.reg + 1] ?? ''} 分`, 'up') + (S.up.reg ? chip('收小費', 'up') : '')],
      ['light', 'st_light', '店門口燈', chip('晚上有客人', 'up') + chip('店租 +20', 'cost')],
      ['seat', 'st_seat', `座位區${S.up.seat ? ' 擴大' : ''}`, chip(`${S.up.seat ? '35%' : '20%'} 多買一樣`, 'up') + chip('店租 +30', 'cost')],
    ];
    html = rows.map(([k, img, label, chips]) => { const c = SR.nextCost(st, k), need = SR.upLv(st, k);
      return c == null ? row(icon(img), label.replace(/ \d+ 格| Lv\d| Lv2| 擴大/, ''), chip('滿級', 'max'), owned, 'st-owned') : row(icon(img), label, chips, lv < need ? lockBtn(need) : buyBtn(`data-up="${k}"`, c)); }).join('');
  } else if (upTab === 'lic') {
    const LIC_IC = { daily: 'g_tissue', stat: 'g_notebook', cold: 'st_fridge', board: 'st_board', auto: 'st_auto', toy: 'g_yoyo', ice: 'st_freezer', bake: 'st_bakecase', sticker: 'stickerpack', reorder: 'st_order', season: 'g_xsock' };
    const LIC_FX = { cold: chip('會壞的放久一倍', 'up'), board: chip('每天一樣主打', 'up'), auto: chip('賣完自動補', 'up'), sticker: chip('貼紙包', 'up'), reorder: chip('倉庫空了自動叫貨', 'up') };
    const goodsOf = (cat) => Object.entries(SR.GOODS).filter(([, g]) => g.cat === cat).map(([k]) => `<img class="fx-g" src="${icon(k)}" alt="${ITEMS[k].name}" title="${ITEMS[k].name}">`).join('');
    const catOf = Object.fromEntries(Object.entries(SR.CAT_LIC || {}).map(([c, l]) => [l, c]));
    html = Object.entries(SR.LICENSE).map(([k, L]) => row(icon(LIC_IC[k] || 'box'), L.name, catOf[k] ? goodsOf(catOf[k]) : LIC_FX[k] || '', SR.hasLic(st, k) ? owned : lv < L.lv ? lockBtn(L.lv) : buyBtn(`data-lic="${k}"`, L.cost), SR.hasLic(st, k) ? 'st-owned' : '')).join('');
  } else {
    html = Object.entries(SR.DECOR).map(([k, D]) => { const own = k === 'plain' || S.decors[k], cur = (S.decor || 'plain') === k;
      const chips = D.likes.length ? D.likes.map((t) => chip(`${SR.TAG_NAME[t]}客 ×2`, 'up')).join('') : '';
      return `<li class="${cur ? 'st-owned' : ''}"><span class="st-decor dc-${k}"></span><div><b>${D.name}</b><span class="fxs">${chips}</span></div><div class="acts">${cur ? owned : own ? `<button data-decor="${k}">換上</button>` : lv < D.lv ? lockBtn(D.lv) : buyBtn(`data-decor="${k}"`, D.cost)}</div></li>`; }).join('');
  }
  $('st-ups').innerHTML = html;
  for (const b of $('st-ups').querySelectorAll('[data-lock]')) lock(b, true, `小舖 Lv${b.dataset.lock} 才能買`);
  for (const b of $('st-ups').querySelectorAll('[data-lic]')) {
    const L = SR.LICENSE[b.dataset.lic];
    lock(b, st.coins < L.cost, `還差 ${L.cost - st.coins} 小魚乾`);
    b.onclick = () => { if (SR.buyLicense(st, b.dataset.lic)) { save(); render(); toast(`有${L.name}了`); } };
  }
  for (const b of $('st-ups').querySelectorAll('[data-up]')) {
    const c = SR.nextCost(st, b.dataset.up);
    lock(b, st.coins < c, `還差 ${c - st.coins} 小魚乾`);
    b.onclick = () => { if (SR.upgrade(st, b.dataset.up)) { save(); render(); toast('小舖升級了'); } };
  }
  for (const b of $('st-ups').querySelectorAll('[data-decor]')) {
    const D = SR.DECOR[b.dataset.decor], own = S.decors[b.dataset.decor];
    if (!own) lock(b, st.coins < D.cost, `還差 ${D.cost - st.coins} 小魚乾`);
    b.onclick = () => { if (SR.buyDecor(st, b.dataset.decor)) { save(); render(); toast(`換成${D.name}`); } };
  }
}
// ---------- 貼紙 ----------
function stickerOf(id) {
  const [set, k] = id.split(':');
  if (set === 'pet') return { img: petThumb(k), name: CATALOG[k]?.name || k };
  if (set === 'fish') return { img: fishIcon(k), name: globalThis.WEBPET_FISH[k]?.name || k };
  return { img: icon(k), name: ITEMS[k]?.name || k };
}
function stickerCard(p, faceDown = false) {
  const t = stickerOf(p.id);
  return `<button type="button" class="stk r${p.r}${p.shiny ? ' shiny' : ''}${faceDown ? ' down' : ''}" aria-label="${faceDown ? '翻開' : t.name}"><span class="stk-f"><img src="${t.img}" alt=""><b>${t.name}</b><small>${p.shiny ? '閃亮' : SR.RARE_NAME[p.r]}</small>${p.isNew ? '<em>新</em>' : ''}</span></button>`;
}
// 拆包：三張蓋著，一張一張點開
function packSheet(got) {
  const el = sheet(`<div class="iv-head"><div><b>拆開了</b><small>點一下翻開</small></div></div><div class="stk-row">${got.map((p) => stickerCard(p, true)).join('')}</div><div class="stk-act"><button class="btn px sm" data-all>全部翻開</button>${SR.ensure(st).packs ? `<button class="btn px sm primary" data-again>再拆一包（剩 ${SR.ensure(st).packs}）</button>` : ''}</div>`);
  const cards = [...el.querySelectorAll('.stk')];
  cards.forEach((c) => c.addEventListener('click', () => c.classList.remove('down')));
  el.querySelector('[data-all]').addEventListener('click', () => cards.forEach((c, i) => setTimeout(() => c.classList.remove('down'), i * 180)));
  el.querySelector('[data-again]')?.addEventListener('click', () => { const g = SR.openPack(st, hooks); if (g) { save(); render(); el.remove(); packSheet(g); } });
}
let albumSet = 'pet';
function albumSheet() {
  const A = SR.ensure(st).album, done = SR.ensure(st).albumDone;
  const tabs = Object.entries(SR.SETS).map(([k, n]) => { const p = SR.albumProgress(st, k); return `<button type="button" role="radio" data-set="${k}" aria-checked="${k === albumSet}">${n} ${p.have}/${p.all}</button>`; }).join('');
  const list = SR.stickers().filter((t) => t.set === albumSet);
  const grid = list.map((t) => { const n = A[t.id] || 0, sh = A[t.id + '*'] || 0; if (!n && !sh) return `<span class="stk none r${t.r}"><span class="stk-f">？</span></span>`; return stickerCard({ ...t, shiny: !!sh }).replace('</span></button>', `${n + sh > 1 ? `<i>×${n + sh}</i>` : ''}</span></button>`); }).join('');
  const p = SR.albumProgress(st, albumSet), full = p.have >= p.all;
  let dupes = 0; for (const t of SR.stickers()) for (const s2 of ['', '*']) dupes += Math.max(0, (A[t.id + s2] || 0) - 1) * SR.DUP_PRICE[t.r] * (s2 ? 5 : 1);
  const el = sheet(`<div class="iv-head"><div><b>貼紙冊</b><small>收滿一本送 ${SR.SET_PRIZE[albumSet]} 小魚乾</small></div></div><div class="psel album-tabs" role="radiogroup">${tabs}</div><div class="album">${grid}</div><div class="stk-act">${full && !done[albumSet] ? `<button class="btn px sm primary" data-claim>領收滿獎勵</button>` : ''}<button class="btn px sm" data-dupe>重複的賣給收集家 <span class="price">${COIN}${dupes}</span></button></div>`, { tall: true });
  for (const b of el.querySelectorAll('[data-set]')) b.addEventListener('click', () => { albumSet = b.dataset.set; el.remove(); albumSheet(); });
  lock(el.querySelector('[data-dupe]'), !dupes, '沒有重複的');
  el.querySelector('[data-dupe]').addEventListener('click', () => { const r = SR.sellDupes(st); if (r.sum) { save(); render(); el.remove(); albumSheet(); toast(`賣了 ${r.n} 張，+${r.sum} 小魚乾`); } });
  el.querySelector('[data-claim]')?.addEventListener('click', () => { const c = SR.claimSet(st, albumSet, hooks); if (c) { save(); render(); el.remove(); reward(`${SR.SETS[albumSet]}貼紙收滿了`, { coins: c }); } });
}
// 點點族：喜歡什麼要買到一次喜歡的才知道
// 結帳：客人說一句、冒愛心（喜歡的、熟客比較多），小魚乾飛到上面，客人走出去
function payFx(el, say, sum, delay) {
  if (!el) return;
  el.style.pointerEvents = 'none';
  setTimeout(() => {
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bub = el.querySelector('.st-bub'); if (bub && say) { bub.classList.add('said'); bub.textContent = say.line; }
    const who = el.querySelector('.st-who'), r = who.getBoundingClientRect();
    for (let i = 0; i <= (say?.mood || 0); i++) {
      const h = document.createElement('img'); h.src = 'sprites/items/heart.png'; h.className = 'pay-heart'; h.alt = '';
      h.style.left = `${r.left + r.width / 2 - 8 + (i - (say?.mood || 0) / 2) * 14}px`; h.style.top = `${r.top + 6}px`; h.style.animationDelay = `${i * 90}ms`;
      document.body.appendChild(h); setTimeout(() => h.remove(), 1100);
    }
    const btn = el.querySelector('.btn'), from = (btn || who).getBoundingClientRect(), to = document.querySelector('.coins img').getBoundingClientRect();
    const coins = Math.min(5, 1 + Math.floor(sum / 60));
    for (let i = 0; i < coins; i++) {
      const c = document.createElement('img'); c.src = 'sprites/items/coin.png'; c.className = 'pay-coin'; c.alt = '';
      c.style.left = `${from.left + from.width / 2 - 8}px`; c.style.top = `${from.top}px`; document.body.appendChild(c);
      const dx = to.left - from.left - from.width / 2 + 8, dy = to.top - from.top;
      const a = c.animate(quiet ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translate(0,0)' }, { transform: `translate(${dx * 0.4 + (i - coins / 2) * 10}px, ${dy * 0.4 - 30}px)`, offset: 0.4 }, { transform: `translate(${dx}px, ${dy}px) scale(.7)`, opacity: 0.9 }], { duration: 650, delay: 120 + i * 70, easing: 'ease-in', fill: 'both' });
      a.onfinish = () => { c.remove(); if (i === coins - 1) bumpCoins(); };
    }
    if (btn) btn.outerHTML = `<b class="pay-sum">+${sum}</b>`;
    el.classList.add('paid');
  }, delay);
}
function folkLine(id) {
  const f = SR.ensure(st).folk[id], n = SR.FOLK[id]?.name || '';
  return f?.fav ? `${n}・喜歡${SR.likes(id).map((t) => SR.TAG_NAME[t]).join('、')}${SR.isRegular(st, id) ? '・熟客' : ''}` : `${n}・還不知道喜歡什麼`;
}
function folkSheet() {
  const F = SR.ensure(st).folk;
  const li = Object.keys(SR.FOLK).map((id) => {
    const f = F[id] || { v: 0, fav: 0 }, seen = f.v > 0, reg = SR.isRegular(st, id);
    const likes = f.fav ? SR.likes(id).map((t) => `<span class="tg">${SR.TAG_NAME[t]}</span>`).join('') : '<span class="tg q">？</span><span class="tg q">？</span>';
    return `<li class="${seen ? '' : 'unseen'}${reg ? ' reg' : ''}"><img src="sprites/folk/${id}.png" alt=""><b>${seen ? SR.FOLK[id].name : '？？'}</b><span class="fk-tags">${likes}</span><small>${seen ? `來過 ${f.v} 次` : '還沒來過'}${reg ? '<em>熟客</em>' : seen ? `<i class="fk-bar" title="熟客 ${Math.min(f.fav, SR.REGULAR)}/${SR.REGULAR}"><i style="width:${Math.min(f.fav, SR.REGULAR) / SR.REGULAR * 100}%"></i></i>` : ''}</small></li>`;
  }).join('');
  sheet(`<div class="iv-head"><div><b>點點族</b><small>熟客多給一成小費</small></div></div><ul class="fk">${li}</ul>`);
}
function drawSlots(where) {
  const S = SR.ensure(st), list = where === 'case' ? S.case : S.shelf, ul = $(where === 'case' ? 'st-case' : 'st-shelf');
  ul.innerHTML = '';
  list.forEach((sl, i) => {
    const li = document.createElement('li');
    if (!sl) {
      li.innerHTML = `<button class="st-add" aria-label="上架">＋</button>`;
      li.firstChild.addEventListener('click', () => stockSheet(where, i));
    } else {
      // 批發貨看不到行情：只看得到進價、賺多少、多少客人嫌貴（自己試出價錢）；手作的照建議價
      const goods = SR.isGoods(sl.k), r = SR.ref(st, sl.k), x = sl.price / r, tag = goods ? '' : x <= 0.85 ? 'cheap' : x >= 1.3 ? 'dear' : '', cost = sl.cost ?? SR.costOf(st, sl.k);
      li.innerHTML = `<img src="${icon(sl.k)}" alt=""><b>${ITEMS[sl.k].name}<small>×${sl.n}</small>${SR.isGoods(sl.k) ? mkTag(SR.mkt(sl.k)) : ''}${SR.satK(st, sl.k) < 0.65 ? '<em class="mk cool" title="今天賣太多了，客人比較不想買">賣膩了</em>' : ''}</b>
        <span class="st-price ${tag}"><button data-d="-1" aria-label="便宜一點">−</button><span><span class="price">${COIN}${sl.price}</span></span><button data-d="1" aria-label="貴一點">＋</button></span>
        <small class="st-m ${sl.price - cost < 0 ? 'neg' : ''}">${sl.no ? `<em>嫌貴 ${sl.no}</em>・` : ''}${goods ? '' : `<button class="st-mk" title="照建議價定價"${sl.price === r ? ' disabled' : ''}>建議 ${r}</button>・`}${SR.isGoods(sl.k) ? `賺 ${sl.price - cost}` : '手作'}${sl.exp ? `・${Math.max(1, Math.ceil((sl.exp - Date.now()) / 3600e3))} 小時壞` : ''}</small>`;
      li.querySelector('.st-mk')?.addEventListener('click', () => { SR.setPrice(st, where, i, r); save(); drawSlots(where); });
      li.querySelector('img').addEventListener('click', () => slotSheet(where, i));
      li.querySelector('b').addEventListener('click', () => slotSheet(where, i));
      for (const b of li.querySelectorAll('[data-d]')) b.addEventListener('click', () => { SR.setPrice(st, where, i, sl.price + Math.max(1, Math.round((goods ? sl.price : r) * 0.1)) * +b.dataset.d); save(); drawSlots(where); });
    }
    ul.appendChild(li);
  });
}
// 帳本：今天、昨天
function bookSheet() {
  const S = SR.ensure(st), row = (b, title) => {
    if (!b) return '';
    const r = Math.round, p = r(SR.profit(b));
    return `<div class="bk"><b>${title}</b><dl><dt>營收（${b.n} 位）</dt><dd>${r(b.rev)}</dd><dt>賣出的成本</dt><dd>−${r(b.cogs)}</dd><dt>店租</dt><dd>−${r(b.rent)}</dd><dt>店員薪水</dt><dd>−${r(b.wage)}</dd>${b.spoil ? `<dt>壞掉的料理</dt><dd>−${r(b.spoil)}</dd>` : ''}<dt class="tot">利潤</dt><dd class="tot ${p < 0 ? 'neg' : ''}">${p}</dd></dl>${b.buy ? `<small>今天進貨 ${r(b.buy)}（賣出去才算成本）</small>` : ''}</div>`;
  };
  const top = Object.entries(S.sold).sort((a, b) => b[1].pf - a[1].pf).slice(0, 5);
  const best = top.length ? `<div class="bk"><b>賺最多</b><ul class="bk-top">${top.map(([k, v]) => `<li><img src="${icon(k)}" alt="">${ITEMS[k]?.name}<small>賣 ${v.n}</small><span class="${v.pf < 0 ? 'neg' : ''}">${Math.round(v.pf)}</span></li>`).join('')}</ul></div>` : '';
  sheet(`<div class="iv-head"><div><b>帳本</b><small>店租 ${SR.rentPerDay(st)}／天・薪水 ${SR.wagePerDay(st)}／天，開店時才算</small></div></div>${row(SR.book(st), '今天')}${row(S.prev, '昨天')}${best}`);
}
// 進貨：批發商的原料，買回來在工坊加工
// 進貨：批發商品一箱一箱進（分類），加上鹽、糖、銀鍊這些材料
let supplyCat = 'snack';
function mkTag(m) { return m.hot ? '<em class="mk hot">正紅</em>' : m.soon ? '<em class="mk soon">傳聞</em>' : m.cool ? '<em class="mk cool">退燒</em>' : m.sale ? '<em class="mk sale">特價</em>' : m.short ? '<em class="mk short">缺貨</em>' : ''; }
function supplySheet() {
  const lv = WD.level(st), S = SR.ensure(st);
  const el = sheet(`<div class="iv-head"><div><b>進貨</b></div></div><ul class="news" id="sp-news"></ul><div class="psel sp-tabs" role="radiogroup"></div><ul class="list sp-list"></ul>`, { tall: true });
  let flash = null;   // 從消息跳過來的那一樣：閃一下
  const draw = () => {
    // 消息：只講進得到的東西，點一下跳到那一類、標出那一樣
    const news = SR.news(st).filter((n) => n.e !== 'sale').slice(0, 3), nb = el.querySelector('#sp-news');
    nb.hidden = !news.length;
    // 進不到的（沒執照、不是當季）：照樣顯示，但上鎖、淡掉，後面寫還差什麼
    nb.innerHTML = news.map((n) => `<li class="${n.e}${n.lock ? ' locked' : ''}"${n.k ? ` data-k="${n.k}" title="看${esc(SR.GOODS[n.k].name)}"` : n.cat ? ` data-c="${n.cat}"` : ''}>${n.lock ? `<i class="ic" style='--ic:${TH.icon('lock')}'></i>` : ''}${esc(n.t).replace(/«(.+?)»/g, '<b class="hl">$1</b>')}${n.lock ? `<small class="why">${esc(n.lock)}</small>` : ''}</li>`).join('');
    for (const li of nb.querySelectorAll('[data-k],[data-c]')) li.onclick = () => { supplyCat = li.dataset.k ? SR.GOODS[li.dataset.k].cat : li.dataset.c; flash = li.dataset.k || null; draw(); };
    // 分類：兩排，還沒開的（沒執照）淡掉加鎖
    el.querySelector('.sp-tabs').innerHTML = [...Object.entries(SR.CATS), ['mat', '材料']].map(([k, n]) => { const shut = k !== 'mat' && !SR.catOpen(st, k); return `<button type="button" role="radio" data-cat="${k}" aria-checked="${k === supplyCat}"${shut ? ' class="shut" title="還沒有這一類的執照"' : ''}>${shut ? `<i class="ic" style='--ic:${TH.icon('lock')}'></i>` : ''}${n}</button>`; }).join('');
    for (const b of el.querySelectorAll('[data-cat]')) b.onclick = () => { supplyCat = b.dataset.cat; flash = null; draw(); };
    const ul = el.querySelector('.sp-list');
    if (supplyCat === 'mat') {
      ul.innerHTML = SR.SUPPLY.map((x) => { const p = SR.supplyPrice(x.k), off = x.lv && lv < x.lv; return `<li><img src="${icon(x.k)}" alt=""><div><b>${ITEMS[x.k].name}<small>　背包 ${st.inv[x.k] || 0}</small></b><small>工坊用・一個 <span class="price">${COIN}${p}</span></small></div><div class="acts">${off ? `<button data-lock="${x.lv}">${ic('lock', 's')}牧場等級 ${x.lv}</button>` : [1, 10].map((n) => `<button data-k="${x.k}" data-n="${n}" class="${n === 10 ? 'main' : ''}">×${n}</button>`).join('')}</div></li>`; }).join('');
      for (const b of ul.querySelectorAll('[data-lock]')) lock(b, true, `牧場等級 ${b.dataset.lock} 才能買`);
      for (const b of ul.querySelectorAll('[data-k]')) {
        const n = +b.dataset.n, cost = SR.supplyPrice(b.dataset.k) * n;
        lock(b, st.coins < cost, `還差 ${cost - st.coins} 小魚乾`);
        b.onclick = () => { if (SR.buySupply(st, b.dataset.k, n, hooks)) { save(); render(); bumpCoins(); draw(); } };
      }
      return;
    }
    const open = SR.catOpen(st, supplyCat), licK = SR.CAT_LIC[supplyCat], lic = SR.LICENSE[licK];
    const goods = Object.entries(SR.GOODS).filter(([, g]) => g.cat === supplyCat);
    ul.innerHTML = (open || !lic ? '' : `<li class="sp-lock"><div><b>要先買「${lic.name}」執照</b><small>小舖 Lv${lic.lv}・${COIN}${lic.cost}・在小舖「擴充」裡買。下面是之後可以進的貨</small></div></li>`) + goods.map(([k, g]) => {
      const m = SR.mkt(k), c = SR.wholesale(st, k), have = S.wh[k]?.n || 0;
      const ok = open && SR.inSeason(k);
      return `<li class="${ok ? '' : 'off'}${k === flash ? ' flash' : ''}" data-item="${k}"><img src="${icon(k)}" alt=""><div><b>${g.name}${mkTag(m)}</b><small>進價 ${c}・${g.box} 個／箱</small><small>倉庫 ${have}${g.d ? `・${g.d} 天會壞` : ''}${g.m ? `・${g.m.join('、')} 月才有` : ''}</small></div><div class="acts">${ok ? `<button class="main" data-box="${k}"><span class="price">${COIN}${c * g.box}</span></button>` : ''}</div></li>`;
    }).join('');
    for (const b of ul.querySelectorAll('[data-box]')) {
      const k = b.dataset.box, sum = SR.wholesale(st, k) * SR.GOODS[k].box;
      lock(b, st.coins < sum, `還差 ${sum - st.coins} 小魚乾`);
      b.onclick = () => { if (SR.buyBox(st, k)) { save(); render(); draw(); toast(`進了一箱${SR.GOODS[k].name}`); } };
    }
    if (flash) { ul.querySelector(`[data-item="${flash}"]`)?.scrollIntoView({ block: 'nearest' }); flash = null; }
  };
  draw();
}
// 倉庫：進來的貨放這裡，點一樣直接上架到空的那格（或補同一樣那格）
function whSheet() {
  const S = SR.ensure(st);
  const el = sheet(`<div class="iv-head"><div><b>倉庫</b></div><button class="btn px sm" id="wh-buy" style="margin-left:auto;margin-right:28px">進貨</button></div><ul class="list wh-list"></ul>`);
  el.querySelector('#wh-buy').onclick = () => { el.close(); supplySheet(); };
  const draw = () => {
    const ks = Object.keys(S.wh).filter((k) => S.wh[k].n > 0), ul = el.querySelector('.wh-list');
    if (!ks.length) { ul.innerHTML = '<li class="sp-lock"><div><b>倉庫是空的</b><small>按「進貨」跟批發商叫貨</small></div></li>'; return; }
    ul.innerHTML = ks.map((k) => { const x = S.wh[k], m = SR.mkt(k), g = SR.GOODS[k];
      return `<li><img src="${icon(k)}" alt=""><div><b>${g.name} ×${x.n}${mkTag(m)}</b><small>平均進價 ${x.c}${g.d ? `・${g.d} 天會壞` : ''}</small></div><div class="acts"><button class="main" data-up="${k}">上架</button></div></li>`; }).join('');
    for (const b of ul.querySelectorAll('[data-up]')) {
      const k = b.dataset.up, i = S.shelf.findIndex((x) => x && x.k === k && x.n < SR.SLOT_MAX), j = i >= 0 ? i : S.shelf.findIndex((x) => !x);
      lock(b, j < 0, '貨架滿了');
      b.onclick = () => { if (SR.stock(st, 'shelf', j, k, SR.SLOT_MAX)) { save(); render(); draw(); toast(`${g0(k)}上架了`); } };
    }
  };
  const g0 = (k) => SR.GOODS[k].name;
  draw();
}
// 上架：挑背包裡能擺的東西
function stockSheet(where, i) {
  const ks = SR.stockable(st, where), W = SR.ensure(st).wh;
  const row = (k) => { const g = SR.isGoods(k), n = g ? W[k].n : st.inv[k], r = SR.ref(st, k); return `<li><button data-k="${k}"><img src="${icon(k)}" alt=""><span><b>${ITEMS[k].name} ×${n}${g ? mkTag(SR.mkt(k)) : '<em class="mk hand">手作</em>'}</b><small>${g ? `進價 ${SR.costOf(st, k)}` : `建議 <span class="price">${COIN}${r}</span>`}</small></span></button></li>`; };
  const gs = ks.filter((k) => SR.isGoods(k)), hs = ks.filter((k) => !SR.isGoods(k));
  const el = sheet(`<div class="iv-head"><div><b>${where === 'case' ? '擺到展示櫃' : '上架'}</b></div></div>${ks.length ? `${gs.length ? `<h4 class="gv-h">倉庫</h4><ul class="gv">${gs.map(row).join('')}</ul>` : ''}${hs.length ? `<h4 class="gv-h">手作</h4><ul class="gv">${hs.map(row).join('')}</ul>` : ''}`
    : `<p class="iv-desc">${where === 'case' ? '在工坊「加工」做戒指、項鍊' : '倉庫是空的'}</p><button class="btn px sheet-act">${where === 'case' ? '去工坊' : '去進貨'}</button>`}`);
  el.querySelector('.sheet-act')?.addEventListener('click', () => { el.close(); if (where === 'case') { craftMode = 'work'; goTab('craft'); } else supplySheet(); });
  for (const b of el.querySelectorAll('[data-k]')) b.addEventListener('click', () => { if (SR.stock(st, where, i, b.dataset.k, SR.SLOT_MAX)) { el.close(); save(); render(); } });
}
// 點已上架的：補貨、收回
function slotSheet(where, i) {
  const sl = SR.ensure(st)[where === 'case' ? 'case' : 'shelf'][i];
  if (!sl) return;
  const g = SR.isGoods(sl.k), have = g ? SR.ensure(st).wh[sl.k]?.n || 0 : st.inv[sl.k] || 0, where2 = g ? '倉庫' : '背包';
  const el = sheet(`<div class="iv-head"><img src="${icon(sl.k)}" alt=""><div><b>${ITEMS[sl.k].name} ×${sl.n}</b><small>${g ? `進價 ${sl.cost ?? SR.costOf(st, sl.k)}` : `建議 <span class="price">${COIN}${SR.ref(st, sl.k)}</span>`}・${where2}還有 ${have}</small></div></div>
    <button class="btn px primary sheet-act" data-a="more">補貨</button><button class="btn px" data-a="back">收回${where2}</button>`);
  const more = el.querySelector('[data-a="more"]');
  lock(more, !have || sl.n >= SR.SLOT_MAX, sl.n >= SR.SLOT_MAX ? '這格滿了' : `${where2}裡沒有了`);
  more.addEventListener('click', () => { SR.stock(st, where, i, sl.k, SR.SLOT_MAX); el.close(); save(); render(); });
  el.querySelector('[data-a="back"]').addEventListener('click', () => { SR.unstock(st, where, i); el.close(); save(); render(); });
}
// 店員：長大的動物，帶出門那隻以外
// 店員：結一位客人 +1 經驗，等級越高能力越多、薪水越高
const STAFF_PERK = ['你不在時幫忙結帳（沒小費）', '客人多 5%', '幫忙結帳也收小費', '一天多 2 位客人', '客人多 25%'];
function staffSheet() {
  const cur = SR.staffOf(st)?.id, trip = st.explore?.trip?.pet;
  const ids = Object.keys(st.owned).filter((id) => st.owned[id].stage !== 'baby' && id !== st.active && id !== trip);
  const row = (id) => {
    const lv = SR.staffLv(st, id), x = SR.ensure(st).xp[id] || 0, nx = SR.STAFF_XP[lv];
    return `<li><button data-id="${id}" aria-pressed="${id === cur}"><img src="${petThumb(id)}" alt=""><span><b>${esc(nameOf(id))}${id === cur ? '<em class="gv-fav">值班中</em>' : ''}</b><small>店員 Lv${lv}${nx ? `・${x}/${nx}` : ''}${id === 'cat_calico' ? '・招財貓' : ''}</small></span></button></li>`;
  };
  const perks = STAFF_PERK.map((t, i) => `<li class="${cur && SR.staffLv(st, cur) > i ? 'on' : ''}"><b>Lv${i + 1}</b>${t}</li>`).join('');
  const el = sheet(`<div class="iv-head"><div><b>店員</b><small>結一位客人 +1 經驗・薪水 ${cur ? SR.wagePerDay(st) : 40 + 15}／天起</small></div></div>${ids.length ? `<ul class="gv">${ids.map(row).join('')}</ul>` : '<p class="iv-desc">要一隻長大、沒帶出門的動物</p>'}<ul class="sf-perk">${perks}</ul>${cur ? '<button class="btn px" data-off>下班</button>' : ''}`);
  for (const b of el.querySelectorAll('[data-id]')) b.addEventListener('click', () => { SR.setStaff(st, b.dataset.id); el.close(); save(); render(); });
  el.querySelector('[data-off]')?.addEventListener('click', () => { SR.setStaff(st, null); el.close(); save(); render(); });
}
// 點到列裡的按鈕就不開說明。用事件當下的路徑判斷：按鈕按下去後內容會被換掉，
// 那時 e.target 已經不在按鈕裡，用 closest 會誤判成點到列本身，跳出說明視窗
const hitButton = (e) => e.composedPath().some((n) => n instanceof HTMLButtonElement);
const shopEls = new Map();
let shopBuilt = null;
function renderShop() {
  const fb = $('shop-filters');
  if (!fb.childElementCount) {
    for (const [k, label] of FILTERS) {
      const b = document.createElement('button');
      b.setAttribute('role', 'radio'); b.dataset.f = k; b.textContent = label;
      b.addEventListener('click', () => { shopFilter = k; renderShop(); });
      fb.appendChild(b);
    }
  }
  for (const b of fb.children) b.setAttribute('aria-checked', String(b.dataset.f === shopFilter));
  // 格子只在換分類時重建；買東西、別的分頁存檔時只更新「有幾個」和按鈕，圖片和版面都不重來
  const box = $('shop');
  if (shopBuilt !== shopFilter || !box.childElementCount) {
    box.textContent = '';
    shopEls.clear();
    // 食物標類型就好（肉類／蔬果／都能吃），不看現在帶的是哪一隻
    const list = SHOP.filter((k) => shopFilter === 'all' || (FILTER_KINDS[shopFilter] || [shopFilter]).includes(ITEMS[k].kind));
    const frag = document.createDocumentFragment();
    for (const k of list) {
      const it = ITEMS[k];
      const li = document.createElement('li');
      li.className = 'px';
      li.addEventListener('click', (e) => { if (!hitButton(e)) showItem(k); });   // 點一格看說明
      const info = it.kind === 'seed' ? `${WD.CROPS[it.crop].hours} 小時・澆 ${WD.CROPS[it.crop].stages} 次` : '';
      li.innerHTML = `<img src="${icon(k)}" alt="" decoding="async"><span class="have" hidden></span><b>${it.name}</b><small>${info}</small>
        ${it.kind === 'food' ? (([n, tip]) => `<span class="tag ft-${WEBPET_FOODTYPE(k)}" title="${tip}">${n}</span>`)(FT[WEBPET_FOODTYPE(k)]) : ''}<button class="btn px sm"></button>`;
      const btn = li.querySelector('button');
      btn.addEventListener('click', () => {
        if (btn.getAttribute('aria-disabled') === 'true') return;
        if (!ST.buy(st, k)) return toast('小魚乾不夠');
        const put = PLACEABLE[k] && ST.place(st, k, 0.15 + Math.random() * 0.7);   // 玩具、小窩：買了直接擺到網頁上
        save(); render();
        toast(put ? `${it.name}擺到網頁上了，在網頁上按住可以拖去別的地方` : `買了${it.name}`);
      });
      shopEls.set(k, { li, btn, have: li.querySelector('.have'), key: '' });
      frag.appendChild(li);
    }
    box.appendChild(frag);
    shopBuilt = shopFilter;
  }
  const lv = WD.level(st), placed = new Set(st.placed.map((x) => x.item));
  for (const [k, e] of shopEls) {
    const it = ITEMS[k];
    const have = (st.inv[k] || 0) + (placed.has(k) ? 1 : 0);
    const gear = it.kind === 'gear', owned = gear ? WD.hasGear(st, k) : it.once && have > 0;
    const ci = gear && WD.CHAIN_OF[k], prev = ci && ci[1] > 1 && WD.tier(st, ci[0]) < ci[1] - 1 ? WD.GEAR[ci[0]].tiers[ci[1] - 2] : null;
    const locked = (it.lv && lv < it.lv) || !!prev, poor = st.coins < it.price;
    const key = `${have}|${owned}|${prev}|${locked}|${poor && st.coins}`;
    if (key === e.key) continue;   // 沒變就不碰 DOM
    e.key = key;
    e.have.hidden = !have; e.have.textContent = have ? `有 ${have}` : '';
    const btn = e.btn;
    btn.removeAttribute('title');
    lock(btn, owned || locked || poor, owned ? '已經有了' : prev ? `要先有${ITEMS[prev].name}` : locked ? `牧場等級 ${it.lv} 才能買` : `還差 ${it.price - st.coins} 小魚乾`);
    if (owned) btn.textContent = '已經有了';
    else if (prev) btn.innerHTML = `${ic('lock', 's')}先買${ITEMS[prev].name}`;
    else if (locked) btn.innerHTML = `${ic('lock', 's')}牧場等級 ${it.lv}`;
    else btn.innerHTML = `<span class="price">${COIN}${it.price}</span>`;
    btn.setAttribute('aria-label', owned ? `${it.name}已經有了` : `用 ${it.price} 小魚乾買${it.name}`);
  }
}

// ---------- 牧場等級（市集、農場、工坊上面都有） ----------
function renderRank() {
  const lv = WD.level(st), next = WD.nextLevelAt(st), rep = st.market?.rep || 0, prev = WD.LEVELS[lv - 1] || 0;
  for (const el of document.querySelectorAll('[data-rank]')) {
    el.innerHTML = `<b>牧場等級 ${lv}</b><div class="pbar"><span style="width:${next ? Math.min(100, ((rep - prev) / (next - prev)) * 100) : 100}%"></span></div><small>${next ? `名聲 ${rep} / ${next}` : `名聲 ${rep}`}</small>`;
  }
}

// ---------- 農場 ----------
let farmScene = null;
function renderFarm() {
  if (!farmScene) farmScene = WEBPET_FARMSCENE.mount($('farm-scene'), { url: (p) => p, st: () => st, world: WD, items: ITEMS, save, toast, hooks, goShop: () => goTab('shop'), onChange: () => { $('coins').textContent = st.coins; renderRank(); tabDots(); } });
  else farmScene.sync();
}

// ---------- 工坊：烹飪、鍛造 ----------
// 一條裝備的所有階級：效果、怎麼拿到（商店幾元／鍛造要什麼）
function gearSheet(c) {
  const g = WD.GEAR[c], t = WD.tier(st, c);
  const rows = g.tiers.map((id, i) => {
    const it = ITEMS[id], r = WD.FORGE.find((x) => x.id === id), shop = SHOP.includes(id) && it.price;
    const how = shop ? `商店 <span class="price">${COIN}${it.price}</span>` : r ? Object.entries(r.need).map(([k, n]) => { const any = WD.ANY_NAME[k]; return `<img src="${icon(any ? any[1] : k)}" alt="">${any ? any[0] : ITEMS[k].name}×${n}`; }).join(' ') : '';
    const lv = it.lv || r?.lv;
    return `<li class="${i < t ? 'got' : i === t ? 'next' : ''}"><img src="${icon(id)}" alt=""><span><b>${it.name}${i < t ? '<em>有了</em>' : ''}</b><small>${it.desc}</small><small class="how">${shop ? '' : '鍛造 '}${how}${lv ? `・牧場 ${lv} 級` : ''}</small></span></li>`;
  }).join('');
  const nx = g.tiers[t], forgeNext = nx && WD.FORGE.some((x) => x.id === nx);
  const el = sheet(`<div class="iv-head"><div><b>${g.name}</b><small>第 ${t}/${g.tiers.length} 階</small></div></div><ul class="gr-tiers">${rows}</ul>${nx ? `<button class="btn px primary" data-go>${forgeNext ? '去鍛造' : '去商店'}</button>` : ''}`);
  el.querySelector('[data-go]')?.addEventListener('click', () => { el.close(); if (forgeNext) { craftMode = 'forge'; renderCraft(); } else goTab('shop'); });
}
// 工坊排程：正在做的、排隊的；空的格子也畫出來，看得出還能排幾樣
function fmtSec(ms) { const t = Math.max(0, Math.ceil(ms / 1000)); return t >= 60 ? fmtLeft(ms) : `${t} 秒`; }
function renderWorkq() {
  const box = $('workq'); if (!box) return;
  box.hidden = tab !== 'craft' || craftMode === 'cook';
  if (box.hidden) return;
  const q = WD.jobs(st), cap = WD.queueCap(st), nx = WD.nextCapLv(st), now = Date.now();
  const rows = q.map((j, i) => {
    const run = i === 0 || j.start <= now, k = run ? Math.min(100, Math.max(0, (now - j.start) / (j.done - j.start) * 100)) : 0;
    return `<li class="${run ? '' : 'wait'}"><img src="${icon(j.id)}" alt=""><span>${ITEMS[j.id]?.name || j.id}${run ? `<div class="pbar sm gold"><span style="width:${k.toFixed(1)}%"></span></div>` : ''}</span><small>${run ? `還要 ${fmtSec(j.done - now)}` : '排隊中'}</small></li>`;
  });
  for (let i = q.length; i < cap; i++) rows.push('<li class="empty"><i></i><span>空著</span><small></small></li>');
  box.innerHTML = `<div class="workq-h"><b>工坊・一次做一樣</b><small>${q.length}/${cap}${nx ? `・牧場 ${nx} 級多一格` : ''}</small></div><ol>${rows.join('')}</ol>`;
}
function workNews() {
  if (!st?.workNew?.length) return;
  const names = st.workNew.map((k) => ITEMS[k]?.name).filter(Boolean);
  delete st.workNew; save();
  if (names.length) toast(`工坊做好了：${names.join('、')}`);
}
setInterval(() => {
  if (!st?.workq) return;
  if (WD.workTick(st, Date.now(), hooks).length) { save(); render(); workNews(); }
  else if (tab === 'craft') renderWorkq();
}, 1000);
function renderCraft() {
  renderWorkq();
  for (const b of $('craft-seg').children) { b.setAttribute('aria-checked', String(b.dataset.mode === craftMode)); b.hidden = b.dataset.mode === 'cook'; }
  $('craft-seg').hidden = craftMode === 'cook';
  const ul = $('recipes');
  ul.innerHTML = '';
  const list = craftMode === 'cook' ? WD.RECIPES : craftMode === 'work' ? WD.WORKS : WD.FORGE;
  // 鍛造：最上面一排是我的裝備（每一條現在第幾階）
  const gs = $('gear-strip'); gs.hidden = craftMode !== 'forge';
  if (craftMode === 'forge') {
    gs.innerHTML = Object.entries(WD.GEAR).map(([c, g]) => { const t = WD.tier(st, c), id = g.tiers[Math.max(0, t - 1)]; return `<button type="button" data-chain="${c}" class="${t ? '' : 'none'}${t === g.tiers.length ? ' max' : ''}" title="${g.name}"><img src="${icon(id)}" alt=""><span>${g.name}</span><small>${t}/${g.tiers.length}</small></button>`; }).join('');
    for (const b of gs.querySelectorAll('[data-chain]')) b.addEventListener('click', () => gearSheet(b.dataset.chain));
  }
  // 能做的排前面，再來是還缺材料的，鎖住的、已經有的放最後
  const rank = (r) => { const c = WD.canMake(st, r); return c.ok ? 0 : c.done ? 3 : (r.lv && WD.level(st) < r.lv) || (r.gear && !WD.hasGear(st, r.gear)) || /要先有/.test(c.why || '') ? 2 : 1; };
  const order = list.map((r, i) => [rank(r), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  // 缺的材料點一下去拿
  const SRC = { ore: 'dig', twig: 'dig', clover: 'dig', salt: 'supply', sugar: 'supply', chain: 'supply' };
  const MAKER = { egg: 'hen', milk: 'cow', wool: 'sheep', fleece: 'alpaca' };   // 動物產的：還沒養就去領養
  const srcOf = (k) => MAKER[k] ? (st.owned[MAKER[k]] ? '' : 'pets')
    : SRC[k] || (ITEMS[k]?.price && SHOP.includes(k) ? 'shop' : Object.values(WD.CROPS).some((c) => c.item === k) ? 'farm' : '');
  const SRC_NAME = { dig: '去挖', farm: '去種', shop: '去買', fish: '去釣', pets: '去領養', gem: '去敲原石', supply: '去小舖進貨' };
  for (const r of order) {
    const it = ITEMS[r.id], c = WD.canMake(st, r);
    const lockedLv = (r.lv && WD.level(st) < r.lv) || (r.gear && !st.gear?.[r.gear]);
    const li = document.createElement('li');
    li.addEventListener('click', (ev) => { if (!hitButton(ev)) showItem(r.id); });
    li.className = lockedLv ? 'locked' : c.done ? 'owned' : '';
    const needs = Object.entries(r.need).map(([k, n]) => {
      // 要幾個寫在名字後面；不夠的只換顏色，有幾個放在提示裡（多寫字會換行，煮完一道整排就跳）
      const any = WD.ANY_NAME[k], pool = WD.anyOf(st, k);
      const have = pool ? pool.reduce((t, x) => t + st.inv[x], 0) : st.inv[k] || 0, ok = have >= n, go = !ok && !lockedLv && (any ? 'gem' : srcOf(k));
      const txt = `<img src="${icon(any ? any[1] : k)}" alt="">${any ? any[0] : ITEMS[k]?.name} ×${n}`;
      return go ? `<button type="button" class="lack" data-src="${go}" title="有 ${have}・${SRC_NAME[go]}">${txt}</button>` : `<span class="${ok ? '' : 'lack'}" title="有 ${have}">${txt}</span>`;
    });
    if (r.fish) { const have = (st.fish?.bucket || []).filter((f) => (globalThis.WEBPET_FISH[f.sp]?.rare || 1) >= (r.minRare || 1)).length; const t = `<img src="sprites/items/fish.png" alt="">${r.minRare ? '少見以上的魚' : '魚'} ×${r.fish}`;
      needs.push(have >= r.fish ? `<span title="有 ${have}">${t}</span>` : lockedLv ? `<span class="lack" title="有 ${have}">${t}</span>` : `<button type="button" class="lack" data-src="fish" title="有 ${have}・去釣">${t}</button>`); }
    li.innerHTML = `<img src="${icon(r.id)}" alt=""><div><b>${it.name}</b><small>${it.sell ? `賣 ${it.sell}` : ''}</small><div class="need">${needs.join('')}</div></div><div class="acts"></div>`;
    const b = document.createElement('button');
    b.className = 'btn px sm' + (c.ok ? ' primary' : '');
    b.textContent = c.done ? (c.why === '正在做了' ? '做著了' : '已經有了') : lockedLv ? (r.lv && WD.level(st) < r.lv ? `牧場等級 ${r.lv}` : `要${ITEMS[r.gear].name}`) : craftMode === 'cook' ? '煮' : `做・${fmtSec(WD.workTime(r))}`;
    if (craftMode === 'work' && WEBPET_STORE.kindOf(r.id)) li.querySelector('small').textContent = `店裡約 ${WEBPET_STORE.ref(st, r.id)}`;
    lock(b, !c.ok, c.why);
    b.addEventListener('click', () => {
      const thrift = () => (st.lastThrift ? `，${nameOf(st.active)}省下一份${ITEMS[st.lastThrift]?.name}` : '');
      if (craftMode === 'cook') { const id = WD.make(st, r, hooks); if (!id) return; save(); render(); toast(`做好${ITEMS[id].name}了，在背包裡${thrift()}`); return; }
      const q = WD.queue(st, r); if (!q.ok) return toast(q.why);
      save(); render(); toast(`開始做${it.name}，${(WD.jobs(st).length > 1 ? '排在第 ' + WD.jobs(st).length + ' 個，' : '')}大約 ${fmtSec(q.done - Date.now())}後好${thrift()}`);
    });
    li.querySelector('.acts').appendChild(b);
    for (const g of li.querySelectorAll('[data-src]')) g.addEventListener('click', () => { if (g.dataset.src === 'supply') { goTab('store'); supplySheet(); } else goTab(g.dataset.src); });
    ul.appendChild(li);
  }
}

// ---------- 背包 ----------
function renderBag() {
  const box = $('bag');
  box.innerHTML = '';
  const rows = [];
  for (const [k, n] of Object.entries(st.inv)) if (n > 0 && ITEMS[k]) rows.push({ k, n });
  for (const pl of st.placed) rows.push({ k: pl.item, placed: pl });
  // 分組：放在網頁上的、食物、玩具和小窩、收集品（可以賣）
  const KG = { food: 1, boost: 1, goods: 3, jewel: 3, bait: 4, seed: 4, crop: 5, material: 5, supply: 5, loot: 6, gem: 6, fossil: 6, souvenir: 8 };
  const group = (r) => (r.placed ? 0 : ITEMS[r.k].dish ? 2 : KG[ITEMS[r.k].kind] ?? 7);
  const NAMES = ['放在網頁上', '食物', '料理', '加工品', '種子', '作物、材料', '收集品', '玩具、小窩、工具', '紀念品'];
  rows.sort((a, b) => group(a) - group(b));
  let lastGroup = -1;
  for (const r of rows) {
    const it = ITEMS[r.k];
    if (group(r) !== lastGroup) {
      lastGroup = group(r);
      const h = document.createElement('li');
      h.className = 'sect'; h.textContent = NAMES[lastGroup];
      box.appendChild(h);
    }
    const li = document.createElement('li');
    if (!r.placed) li.addEventListener('click', (e) => { if (!hitButton(e)) showItem(r.k); });   // 點一列看說明
    li.innerHTML = `<img src="${icon(r.k)}" alt=""><div><b>${it.name}${r.n > 1 ? ` ×${r.n}` : ''}</b>${r.placed ? '<small>在網頁上</small>' : ''}</div><div class="acts"></div>`;
    const acts = li.querySelector('.acts');
    // main：主要動作（實心）；賣東西一律是次要（空心），每一列看起來才一致
    const add = (label, fn, dis, main = !acts.querySelector('button')) => {
      const b = document.createElement('button');
      if (main) b.className = 'main';
      b.innerHTML = label;
      if (dis) b.disabled = true;
      b.addEventListener('click', fn);
      acts.appendChild(b);
    };
    if (r.placed) {
      add('收回', () => { ST.pickup(st, r.placed.id); save(); render(); });
    } else if (HM.usable(r.k) && r.k !== 'kibble' && r.k !== 'greens') {
      // 食物、料理、牛奶、成長奶瓶：在動物頁按「餵食」挑，或在網頁上餵（背包只負責看和賣）
      if (it.kind === 'food' && WEBPET_FOODTYPE(r.k) !== 'any') { const [n, tip] = FT[WEBPET_FOODTYPE(r.k)]; acts.insertAdjacentHTML('afterbegin', `<span class="ftag ft-${WEBPET_FOODTYPE(r.k)}" title="${tip}">${n}</span>`); }
      if (it.sell) add(`賣 <span class="price">${COIN}${WD.priceOf(st, r.k)}</span>`, () => { WD.sell(st, r.k, 1, hooks); save(); render(); }, false, false);
      if (it.sell) acts.lastChild.classList.add('sell');
    } else if (it.kind === 'seed') {
      add('去種', () => goTab('farm'));
    } else if (it.kind === 'crop' || it.kind === 'material') {
      if (it.sell) add(`賣 <span class="price">${COIN}${WD.priceOf(st, r.k)}</span>`, () => { WD.sell(st, r.k, 1, hooks); save(); render(); }, false, false);
      if (it.sell) acts.lastChild.classList.add('sell');
    } else if (PLACEABLE[r.k]) {
      const already = st.placed.some((x) => x.item === r.k);
      add('放到網頁', () => {
        if (!ST.place(st, r.k)) return toast(`網頁上已經有一個${it.name}了`);   // 同一種只擺一個
        save(); render();
        toast(`${it.name}放好了，牠會自己去玩`);
      }, already);
      if (already) lock(acts.firstChild, true, '網頁上已經有一個了，同一種一次放一個');
    } else if (r.k === 'tank') {
      add('打開魚缸', () => openTank());
    } else if (it.kind === 'bait') {
      add(st.bait === r.k ? '掛著' : '掛這個', () => { st.bait = r.k; save(); render(); toast(`釣魚時掛${it.name}`); }, st.bait === r.k);
    } else if (it.kind === 'loot') {
      add(`賣 <span class="price">${COIN}${WD.priceOf(st, r.k)}</span>`, () => { WD.sell(st, r.k, 1, hooks); save(); render(); }, false, false);
    }
    box.appendChild(li);
  }
  // 工坊做的工具：一直有效，不會用掉
  const gears = Object.keys(st.gear || {});
  if (gears.length) {
    const h = document.createElement('li'); h.className = 'sect'; h.textContent = '工具（一直有效）'; box.appendChild(h);
    for (const g of gears) {
      const li = document.createElement('li');
      li.innerHTML = `<img src="${icon(g)}" alt=""><div><b>${ITEMS[g].name}</b><small>${ITEMS[g].desc}</small></div><div></div>`;
      box.appendChild(li);
    }
  }
  $('bag-empty').hidden = rows.length > 0;
}

// ---------- 釣魚、魚缸、圖鑑 ----------
const fishIcon = (sp) => `sprites/fish/${sp}.png`;
// 垂釣：在小視窗選地方就開始，網頁右下角會出現池塘
const ANG = globalThis.WEBPET_ANGLE;
const WATERS = globalThis.WEBPET_WATERS;
let castWhere = 'pond';
$('cast-go').addEventListener('click', () => {
  if (ST.waterOpen(st, castWhere) !== true) return;
  ANG.start(st, castWhere); st.castWhere = castWhere; save(); render();
  const hp = ST.helper(st, 'fish');   // 有派釣魚幫手才說是牠在釣；沒有就是你自己釣
  toast(hp ? `${nameOf(hp)}幫你在${WATERS[castWhere].name}釣魚` : `開始在${WATERS[castWhere].name}釣魚`);
});
$('ang-stop').addEventListener('click', () => { const a = ANG.stop(st); save(); render(); toast(ANG.count(a) ? `收竿，釣到 ${ANG.count(a)} 條` : '收竿了'); });
function renderAngle() {
  const a = st.angle;
  $('cast').hidden = !!a;
  $('angle').hidden = !a;
  if (!a) return;
  $('angle').dataset.where = a.where;
  const W = WATERS[a.where] || WATERS.pond;
  $('ang-where').textContent = W.name;
  $('angle').style.cssText = `--w-img:url('${W.img}');--w-bw:${W.w * 2}px;--w-sky:${W.sky};--w-ground:${W.ground}`;
  const m = ANG.mins(a);
  $('ang-time').textContent = m < 60 ? `釣了 ${m} 分` : `釣了 ${Math.floor(m / 60)} 小時 ${m % 60} 分`;
  // 釣到的魚：最近 10 條＋總數（不限條數）
  const box = $('ang-creel'), n = ANG.count(a);
  box.innerHTML = a.got.slice(-10).map((f) => `<span class="slot"><img src="${fishIcon(f.sp)}" alt="${FISH[f.sp].name}" title="${FISH[f.sp].name} ${f.cm} 公分"></span>`).join('') + (n ? `<span class="ang-n">${n} 條</span>` : '');
  $('ang-state').className = `ang-state${a.bite ? ' hot' : ''}`;
  const big = ANG.big(a.bite);
  $('ang-state').textContent = a.bite ? (big ? '大魚上鉤了！到網頁上點一下收竿' : '上鉤了！到網頁上點一下收竿') : a.cast === false ? '到網頁上點竿子甩出去' : '';
  $('ang-state').hidden = !a.bite && a.cast !== false;
}
function fishRow(f, acts, note) {
  const sp = FISH[f.sp];
  const li = document.createElement('li');
  const tags = `${f.hue != null ? '<span class="rare shiny">色變</span>' : ''}${f.fry ? '<span class="rare fry">魚苗</span>' : ''}`;
  li.innerHTML = `<img src="${fishIcon(f.sp)}" alt=""${hueStyle(f)}><div><b>${f.nick ? `${esc(f.nick)}<em>${sp.name}</em>` : sp.name}</b><small><span class="rare r${sp.rare}">${RARE[sp.rare].name}</span>${tags}${f.cm} 公分${note ? `，${note}` : ''}</small></div><div class="acts"></div>`;
  const box = li.querySelector('.acts');
  for (const [label, fn, dis, title, cls] of acts) {
    const b = document.createElement('button');
    b.innerHTML = label;
    if (cls) b.className = cls;
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    if (dis) lock(b, true, title);
    b.addEventListener('click', fn);
    box.appendChild(b);
  }
  return li;
}
function renderFish() {
  helperRow('fish');
  renderAngle();
  const f = st.fish;
  const hasTank = ST.hasTank(st);
  // 兩個釣點：各自的圖鑑進度
  // 釣點：從 WATERS 長出來，水域變多就自動往下排；沒開的顯示條件
  if (!renderFish.seen) { castWhere = ST.waterOpen(st, st.castWhere) === true ? st.castWhere : 'pond'; renderFish.seen = true; }
  const cw = $('cast-where');
  cw.innerHTML = '';
  for (const [k, W] of Object.entries(WATERS)) {
    const all = Object.keys(FISH).filter((x) => FISH[x].where === k), open = ST.waterOpen(st, k);
    const b = document.createElement('button');
    b.setAttribute('role', 'radio'); b.dataset.where = k;
    b.setAttribute('aria-checked', String(k === castWhere));
    const tags = open === true ? `${FISH[ST.buyer(st).sp].where === k && ST.buyer(st).got < 3 ? '<i class="wt" title="魚販要的魚在這裡">收</i>' : ''}` : '';
    b.innerHTML = `<img src="${fishIcon(W.icon)}" alt=""><span>${W.name}<small>${open === true ? `${all.filter((x) => f.dex[x]).length}/${all.length}` : `${ic('lock')}${open}`}</small></span>${tags ? `<em class="wts">${tags}</em>` : ''}`;
    if (open !== true) lock(b, true, `${open}開放`);
    b.addEventListener('click', () => { castWhere = k; renderFish(); });
    cw.appendChild(b);
  }
  // 餌
  const cb = $('cast-bait'); cb.innerHTML = '';
  if (st.bait && !(st.inv[st.bait] > 0)) st.bait = null;
  for (const k of [null, ...Object.keys(ANG.BAIT)]) {
    const n = k ? st.inv[k] || 0 : 0, b = document.createElement('button');
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String((st.bait ?? null) === k));
    b.innerHTML = k ? `<img src="${icon(k)}" alt="">${ITEMS[k].name}<small>${n}</small>` : '不掛餌';
    if (k && !n) lock(b, true, `沒有${ITEMS[k].name}，商店有賣`); else if (k) b.title = ITEMS[k].desc;
    b.addEventListener('click', () => { st.bait = k; save(); renderFish(); });
    cb.appendChild(b);
  }
  // 水桶
  const ul = $('bucket');
  ul.innerHTML = '';
  const full = f.tank.length >= ST.tankMax(st);
  for (const x of f.bucket) {
    const wants = ST.buyerWants(st, x);
    const price = wants ? ST.buyerPrice(x) : ST.skill(st) === 'cart' ? Math.round(ST.fishPrice(x) * ST.skillBoost(st, 1.2)) : ST.fishPrice(x);
    ul.appendChild(fishRow(x, [
      ['魚缸', () => { if (ST.toTank(st, x.id, hooks)) { save(); render(); toast(`${FISH[x.sp].name}放進魚缸了`); } }, !hasTank || full || !ST.fitsTank(x, st),
        !hasTank ? '先買魚缸' : !ST.fitsTank(x, st) ? `太大了，魚缸只放得下 ${ST.tankCm(st)} 公分以下的魚` : full ? '魚缸滿了' : '放進魚缸'],
      ['烤魚', () => { ST.cookFish(st, x.id); save(); render(); toast('做成烤魚了，在背包裡'); }, false, '做成烤魚（可以餵寵物）'],
      [`<span class="price">${COIN}${price}</span>`, () => { if (wants) { ST.sellToBuyer(st, x.id, hooks); toast(`魚販收走了，+${price} 小魚乾`); } else ST.sellFish(st, x.id, hooks); save(); render(); }, false, wants ? `賣給魚販，${price} 小魚乾` : `賣掉，${price} 小魚乾`, wants ? 'buyer' : ''],
      [ic('x'), () => { ST.releaseFish(st, x.id); save(); render(); toast(`放回${WATERS[FISH[x.sp].where].release || WATERS[FISH[x.sp].where].name}了`); }, false, '放生', 'x'],
    ]));
  }
  $("bucket-count").textContent = f.bucket.length ? `${f.bucket.length}/40 條` : "";
  const plain = f.bucket.filter((x) => FISH[x.sp].rare <= 2 && x.hue == null);
  $('bucket-sell').hidden = plain.length < 2;
  $('bucket-empty').hidden = f.bucket.length > 0;
}
// ---------- 魚缸（牧場） ----------
let fishNaming = null;
function renderTank() {
  const f = st.fish, has = ST.hasTank(st);
  $('tank-none').hidden = has;
  $('tank-cv').hidden = !has;
  $('tank-acts').hidden = !has;
  $('tank-head').hidden = !has;
  const max = ST.tankMax(st), ups = ST.tankUps(st);
  $('tank-count').textContent = `${f.tank.length}/${max} 條`;
  const sc = ST.tankScore(st);
  $('tank-score').innerHTML = `觀賞 <b>${sc}</b><small>${COIN}${sc * (globalThis.WEBPET_EARN.tankDay || 2)}/天</small>`;
  const up = $('tank-up');
  up.hidden = ups >= ST.TANK_UP.length;
  if (!up.hidden) {
    const r = ST.TANK_UP[ups], c = WD.canMake(st, { id: 'tankup', ...r, repeat: true });
    up.innerHTML = `加大 ${Object.entries(r.need).map(([k, n]) => { const any = WD.ANY_NAME[k]; return `<img src="${icon(any ? any[1] : k)}" alt="${any ? any[0] : ITEMS[k].name}">×${n}`; }).join(' ')}`;
    up.title = c.ok ? `加大到 ${max + 4} 條、${ST.tankCm(st) + 30} 公分以下` : c.why;
    up.disabled = !c.ok;
  }
  const hungry = ST.tankHungry(st), dirty = f.dirt > 60, fry = f.tank.filter((x) => x.fry).length;
  $('tank-state').textContent = !has ? '' : !f.tank.length ? '還沒有魚' : hungry ? '魚餓了' : dirty ? '玻璃髒了' : fry ? `${fry} 條魚苗正在長大` : '';
  if (has && !f.tank.length) { const b = document.createElement('button'); b.className = 'btn px sm'; b.textContent = '去水桶挑'; b.addEventListener('click', () => goTab('fish')); $('tank-state').append(' ', b); }
  $('tank-state').className = `tank-state${hungry || dirty ? ' warn' : ''}`;
  lock($('tank-feed'), !f.tank.length, '魚缸裡還沒有魚');
  const tl = $('tank-list');
  tl.innerHTML = '';
  for (const x of f.tank) {
    if (fishNaming === x.id) {
      const li = document.createElement('li');
      li.className = 'naming';
      li.innerHTML = `<img src="${fishIcon(x.sp)}" alt=""${hueStyle(x)}><form class="fname"><input maxlength="8" autocomplete="off" aria-label="魚的名字" placeholder="${FISH[x.sp].name}"><button class="btn px sm">好</button></form>`;
      const inp = li.querySelector('input'); inp.value = x.nick || '';
      li.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); x.nick = inp.value.replace(/[<>&"]/g, '').trim().slice(0, 8); fishNaming = null; save(); render(); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fishNaming = null; render(); } });
      tl.appendChild(li); setTimeout(() => inp.focus(), 0);
      continue;
    }
    tl.appendChild(fishRow(x, [
      [ic('pen'), () => { fishNaming = x.id; render(); }, false, '取名', 'x'],
      ['撈出來', () => { ST.fromTank(st, x.id); save(); render(); }],
    ], x.fry ? `${FISH[x.sp].cm[0]} 公分長大` : ''));
  }
  // 裝飾
  $('decor-h').hidden = $('decor').hidden = !has;
  const placed = st.fish.decor || [], owned = st.fish.decorOwned || {}, dmax = ST.decorMax(st);
  $('decor-count').textContent = `${placed.length}/${dmax}`;
  const dbox = $('decor');
  dbox.innerHTML = '';
  for (const [k, d] of Object.entries(globalThis.WEBPET_DECOR)) {
    const on = placed.some((x) => x.k === k), have = !!owned[k];
    const b = document.createElement('button');
    b.className = `dc${on ? ' on' : ''}${have ? '' : ' buy'}`;
    b.innerHTML = `<img src="sprites/decor/${k}.png" alt=""><b>${d.name}</b><small>${have ? (on ? '在魚缸裡' : '收著') : `${COIN}${d.price}`}</small><i>+${d.pt}</i>`;
    b.title = have ? (on ? '拿出來' : '放進魚缸') : `買下來（觀賞 +${d.pt}）`;
    if (!have && st.coins < d.price) lock(b, true, `還差 ${d.price - st.coins} 小魚乾`);
    if (have && !on && placed.length >= dmax) lock(b, true, '魚缸放不下了');
    b.addEventListener('click', () => {
      if (!have) { if (ST.buyDecor(st, k)) toast((st.fish.decor || []).some((x) => x.k === k) ? `${d.name}放進魚缸了` : `買了${d.name}，魚缸滿了先收著`); }
      else ST.placeDecor(st, k, !on);
      save(); render();
    });
    dbox.appendChild(b);
  }
  startTank(has);
}
$('tank-up').addEventListener('click', () => { if (ST.upgradeTank(st)) { save(); render(); toast(`魚缸加大了，可以養 ${ST.tankMax(st)} 條`); } });
const hueStyle = (x) => (x.hue != null ? ` style="filter:hue-rotate(${x.hue}deg) saturate(1.3)"` : '');
$('bucket-sell').addEventListener('click', () => {
  let sum = 0, n = 0;
  for (const x of [...st.fish.bucket]) {
    if (FISH[x.sp].rare > 2 || x.hue != null) continue;
    sum += ST.buyerWants(st, x) ? ST.sellToBuyer(st, x.id, hooks) : ST.sellFish(st, x.id, hooks); n++;
  }
  if (n) { save(); render(); toast(`賣了 ${n} 條，+${sum} 小魚乾`); }
});
// 圖鑑：魚、寶石、化石、礦坑收藏、旅行紀念品都在這裡，上面切分類
let dexCat = 'fish';
function dexCats() {
  const e = EX.ensure(st), got = (keys) => keys.filter((k) => e.found[k]).length;
  const fishIds = Object.keys(FISH);
  const list = [{ k: 'fish', name: '魚', ic: fishIcon(fishIds.find((x) => st.fish.dex[x]) || fishIds[0]), n: Object.keys(st.fish.dex).length, of: fishIds.length },
    { k: 'gem', name: '寶石', keys: EX.GEMS.map(([k]) => `gem_${k}`) }, { k: 'fossil', name: '化石', keys: EX.FOSSILS.map(([k]) => `fo_${k}`) },
    ...Object.entries(EX.COLLECT).map(([kind, l]) => ({ k: kind, name: EX.COLLECT_NAME[kind], keys: l.map(([x]) => x) })),
    { k: 'trip', name: '紀念品', keys: EX.TRIPS.flatMap((t) => t.pool.map((x) => `sv_${x}`)), groups: EX.TRIPS.map((t) => [t.name, t.pool.map((x) => `sv_${x}`)]) }];
  for (const c of list) if (c.keys) { c.n = got(c.keys); c.of = c.keys.length; c.ic = icon(c.keys.find((x) => e.found[x]) || c.keys[0]); c.none = !c.n; }
  return list;
}
function renderDex() {
  const cats = dexCats(), all = cats.reduce((a, c) => a + c.n, 0), of = cats.reduce((a, c) => a + c.of, 0);
  $('dex-count').textContent = `收藏 ${all} / ${of}`;
  $('dex-bar').style.width = `${(all / of) * 100}%`;
  if (!cats.some((c) => c.k === dexCat)) dexCat = 'fish';
  const cb = $('dex-cats');
  cb.innerHTML = cats.map((c) => `<button type="button" role="tab" aria-selected="${c.k === dexCat}" data-cat="${c.k}"${c.n >= c.of ? ' class="full"' : ''}><img src="${c.ic}" alt=""${c.n ? '' : ' class="dim"'}><b>${c.name}</b><small>${c.n}/${c.of}</small></button>`).join('');
  for (const b of cb.querySelectorAll('[data-cat]')) b.addEventListener('click', () => { dexCat = b.dataset.cat; renderDex(); });
  const fishOn = dexCat === 'fish';
  $('dex').hidden = !fishOn; $('ex-book').hidden = fishOn;
  if (!fishOn) { renderBook(cats.find((c) => c.k === dexCat)); return; }
  const f = st.fish;
  const dex = $('dex');
  dex.innerHTML = '';
  const ids = Object.keys(FISH);
  // 照水域分段（之後水域變多也清楚）
  let lastW = null;
  for (const sp of [...ids].sort((x, y) => Object.keys(WATERS).indexOf(FISH[x].where) - Object.keys(WATERS).indexOf(FISH[y].where))) {
    const d = f.dex[sp], spec = FISH[sp];
    if (spec.where !== lastW) {
      lastW = spec.where;
      const inW = ids.filter((k) => FISH[k].where === lastW);
      const h = document.createElement('h4'); h.className = 'dex-h';
      h.innerHTML = `${WATERS[lastW]?.name || lastW}<small>${inW.filter((k) => f.dex[k]).length}/${inW.length}</small>`;
      dex.appendChild(h);
    }
    const div = document.createElement('div');
    if (!d) div.className = 'unk';
    if (d) div.classList.add('got');
    div.tabIndex = 0; div.setAttribute('role', 'button');
    div.addEventListener('click', () => fishSheet(sp));   // 點了看這種魚（釣到的可以做分享圖）
    div.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); div.click(); } });
    div.innerHTML = `${d?.shiny ? '<i class="shiny" title="養出過色變">✦</i>' : ''}<img src="${fishIcon(sp)}" alt=""><b class="r${spec.rare}">${d ? spec.name : '？'}</b><small>${d ? `最大 ${d.best} 公分` : RARE[spec.rare].name}</small>`;
    dex.appendChild(div);
  }
}
// 魚缸畫面（小視窗裡）
const tankImg = new Image(); tankImg.src = 'sprites/items/aquarium.png';
const fishImgs = {};
let tankLoop = 0, tankFish = [], flakes = [], wipe = 0;
function stopTank() { cancelAnimationFrame(tankLoop); tankLoop = 0; }
const decorImgs = {};
function startTank(has) {
  const cv = $('tank-cv'), g = cv.getContext('2d');
  if (!has) { stopTank(); g.clearRect(0, 0, cv.width, cv.height); return; }
  if (tankLoop) return;
  let last = performance.now();
  const TW = cv.width, TH = cv.height, X0 = 0, Y0 = 0;
  const WX = 0, WY = TH * 0.06, WW = TW, WH = TH * 0.76;
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // 魚跟存檔同步
    tankFish = st.fish.tank.map((x) => Object.assign(tankFish.find((y) => y.id === x.id) || { id: x.id, sp: x.sp, x: Math.random(), y: 0.3 + Math.random() * 0.4, tx: 0.5, ty: 0.5, dir: 1, next: 0, ph: Math.random() * 6 }, { cm: x.cm, hue: x.hue }));
    const night = ST.isNight();
    const hungry = ST.tankHungry(st);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    if (tankImg.complete) g.drawImage(tankImg, X0, Y0, TW, TH);
    for (const d of st.fish.decor || []) {
      const im = decorImgs[d.k] || (decorImgs[d.k] = Object.assign(new Image(), { src: `sprites/decor/${d.k}.png` }));
      if (im.complete && im.naturalWidth) { const s = 1.5 * 0.8, w = im.naturalWidth * s; g.drawImage(im, Math.round(d.x * TW - w / 2), Math.round(TH * 0.94 - im.naturalHeight * s), w, im.naturalHeight * s); }
    }
    if (night) { g.fillStyle = 'rgba(24,34,90,.32)'; g.fillRect(0, 0, TW, TH); }
    for (const f of tankFish) {
      const im = fishImgs[f.sp] || (fishImgs[f.sp] = Object.assign(new Image(), { src: fishIcon(f.sp) }));
      const fl = flakes.find((k) => !k.eaten);
      if (fl) { f.tx = fl.x; f.ty = fl.y; }
      else if (now > f.next) { f.tx = 0.1 + Math.random() * 0.8; f.ty = hungry ? 0.8 : 0.2 + Math.random() * 0.6; f.next = now + 2000 + Math.random() * 3000; }
      const sp = (fl ? 0.35 : hungry ? 0.05 : 0.12) * dt;
      const dx = f.tx - f.x, dy = f.ty - f.y;
      f.x += Math.sign(dx) * Math.min(Math.abs(dx), sp); f.y += Math.sign(dy) * Math.min(Math.abs(dy), sp * 0.7);
      if (Math.abs(dx) > 0.01) f.dir = dx > 0 ? 1 : -1;
      if (fl && Math.abs(fl.x - f.x) < 0.06 && Math.abs(fl.y - f.y) < 0.12) fl.eaten = true;
      f.ph += dt * 3;
      const fw = Math.round((16 + 34 * Math.sqrt(Math.min(1, f.cm / 60))) * 1.5);
      if (!im.complete) continue;
      g.save();
      g.translate(WX + f.x * WW, WY + f.y * WH + Math.sin(f.ph) * 1.5);
      g.scale(f.dir, 1);
      // 色變用色相旋轉；晚上夜行魚會發光
      g.filter = [f.hue != null ? `hue-rotate(${f.hue}deg) saturate(1.3)` : '', night && FISH[f.sp].night ? 'drop-shadow(0 0 3px #CFF6FF)' : ''].join(' ').trim() || 'none';
      g.drawImage(im, -fw / 2, -fw / 2, fw, fw);
      g.filter = 'none';
      g.restore();
    }
    g.fillStyle = '#d9894f';
    for (const k of flakes) { if (k.eaten) continue; k.y = Math.min(0.95, k.y + dt * 0.12); g.fillRect(Math.round(WX + k.x * WW), Math.round(WY + k.y * WH), 3, 3); }
    flakes = flakes.filter((k) => !k.eaten && now - k.t0 < 20000);
    // 髒：一層綠綠的水垢
    const dirt = Math.min(1, (st.fish.dirt || 0) / 100) * (1 - wipe);
    if (dirt > 0.02) { g.fillStyle = `rgba(140,170,90,${0.45 * dirt})`; g.fillRect(WX, WY, WW, WH); }
    if (wipe) { wipe = Math.max(0, wipe - dt * 0.8); }
    tankLoop = requestAnimationFrame(tick);
  };
  tankLoop = requestAnimationFrame(tick);
}
// 餵魚、擦魚缸：在小視窗直接做；想好好看魚就在網頁上打開大魚缸
async function openTank() {
  if (await toTab({ type: 'tank' })) { setTimeout(() => window.close(), 300); }
  else toast(toTab.why);
}
$('tank-open').addEventListener('click', openTank);
$('farm-open').addEventListener('click', async () => { if (await toTab({ type: 'farm' })) window.close(); else toast(toTab.why); });
$('tank-feed').addEventListener('click', () => {
  if (!(st.inv.fishfood > 0)) return toast('沒有魚飼料了，到商店買');
  for (let i = 0; i < 6; i++) flakes.push({ x: 0.3 + Math.random() * 0.4, y: 0.02, t0: performance.now() });
  const was = ST.tankHungry(st);
  ST.feedTank(st, hooks); save(); renderFish();
  toast(was ? '魚吃得好開心' : '撒了飼料');
});
$('tank-clean').addEventListener('click', () => {
  wipe = 1; ST.cleanTank(st, hooks); save(); renderFish();
  toast('魚缸擦得亮晶晶');
});

// ---------- 專注 ----------
let pomoT = 0;
function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function tickPomo() {
  const m = st.pomo.mode;
  const box = document.querySelector('.pomo');
  box.className = `pomo px ${m}`;   // 留著 px：外框和其他卡片一樣
  $('pomo-time').textContent = m === 'idle' ? fmt(st.pomo.focus * 60000) : fmt(st.pomo.endsAt - Date.now());
  $('pomo-mode').textContent = m === 'focus' ? `專心中（第 ${st.pomo.round + 1} 輪）` : m === 'break' ? '休息一下' : st.pomo.round ? `今天完成 ${st.pomo.round} 輪` : '番茄鐘';
  $('pomo-start').hidden = m !== 'idle';
  $('pomo-stop').hidden = m === 'idle';
  // 圈圈：剩下的時間（待命時是滿的），慢慢走完
  const total = (m === 'break' ? st.pomo.brk : st.pomo.focus) * 60000, left = m === 'idle' ? total : Math.max(0, st.pomo.endsAt - Date.now());
  $('pomo-arc').style.strokeDashoffset = String(527.8 * (1 - left / total));
  // 今天完成幾輪：番茄一顆一顆排（至少畫 4 顆當目標，超過 8 顆寫數字）
  const n = st.pomo.round || 0, key = `${n}`;
  const dots = $('pomo-dots');
  if (dots.dataset.k !== key) {
    dots.dataset.k = key;
    dots.innerHTML = Array.from({ length: Math.min(8, Math.max(4, n)) }, (_, i) => `<i class="${i < n ? '' : 'off'}"></i>`).join('') + (n > 8 ? `<span>×${n}</span>` : '');
    dots.title = `今天完成 ${n} 輪`;
  }
}
function renderFocus() {
  $('pomo-focus').value = String(st.pomo.focus);
  queueMicrotask(syncPsels);
  $('pomo-brk').value = String(st.pomo.brk);
  tickPomo();
  clearInterval(pomoT);
  pomoT = setInterval(() => { if (tab === 'focus') tickPomo(); }, 500);
  // 提醒
  $('remind-on').checked = !!st.remind.on;
  $('remind-water').value = String(st.remind.water);
  queueMicrotask(syncPsels);
  $('remind-stand').value = String(st.remind.stand);
}
$('pomo-start').addEventListener('click', () => { ST.pomoStart(st, 'focus'); save(); render(); toast('開始專心，牠會安靜陪你'); });
$('pomo-stop').addEventListener('click', () => { ST.pomoStop(st); save(); render(); });
$('pomo-focus').addEventListener('change', (e) => { st.pomo.focus = +e.target.value; save(); tickPomo(); });
$('pomo-brk').addEventListener('change', (e) => { st.pomo.brk = +e.target.value; save(); });
// ---------- 待辦 ----------
// 分四段：該做了（到期、過期、這一期還沒做的重複事項）／之後（還沒到期、沒期限）／例行（這一期做完了）／做完了（收起來）
let todoShowDone = false;
const NEXT_REP = { day: '明天', wd: '下個平日', week: '下週', month: '下個月' };
function dueLabel(t) {
  if (t.rep) return `${ST.REPEAT[t.rep]}${t.n ? `・做了 ${t.n} 次` : ''}`;
  if (!t.due) return '';
  const days = Math.round((new Date(t.due + 'T00:00') - new Date(ST.today() + 'T00:00')) / 864e5);
  if (days < 0) return `過期 ${-days} 天`;
  if (days === 0) return '今天';
  if (days === 1) return '明天';
  if (days < 7) return `${['週日', '週一', '週二', '週三', '週四', '週五', '週六'][new Date(t.due + 'T00:00').getDay()]}前`;
  return `${+t.due.slice(5, 7)}/${+t.due.slice(8)} 前`;
}
function todoRow(t) {
  const done = ST.todoDone(t), li = document.createElement('li');
  const late = !t.rep && !done && t.due && t.due < ST.today();
  li.className = (done ? 'done' : '') + (late ? ' late' : '');
  const meta = done && t.rep ? `${NEXT_REP[t.rep]}再來` : dueLabel(t);
  li.innerHTML = `<input type="checkbox" ${done ? 'checked' : ''} aria-label="${done ? '改回沒做' : '完成'}"><span class="tx">${esc(t.text)}</span><button class="meta${t.rep ? ' rep' : ''}" title="改時間">${meta || '設時間'}</button><button class="del" aria-label="刪除">${ic('x')}</button>`;
  li.querySelector('input').addEventListener('change', () => {
    if (done) { if (ST.undoTodo(st, t.id)) { save(); render(); } return; }
    if (ST.completeTodo(st, t.id, hooks)) { save(); render(); toast(st.todosRewarded <= 10 ? `完成了！ +${EARN.todo}` : '完成了！'); }
    else render();
  });
  // 點文字直接改
  const tx = li.querySelector('.tx');
  tx.addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.className = 'tx-edit'; inp.value = t.text; inp.maxLength = 80;
    tx.replaceWith(inp); inp.focus(); inp.select();
    let gone = false;
    const end = (ok) => { if (gone) return; gone = true; if (ok && inp.value.trim() && inp.value.trim() !== t.text) { ST.editTodo(st, t.id, { text: inp.value }); save(); } render(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') { e.stopPropagation(); end(false); } });
    inp.addEventListener('blur', () => end(true));
  });
  li.querySelector('.meta').addEventListener('click', () => todoSheet(t));
  li.querySelector('.del').addEventListener('click', () => { ST.removeTodo(st, t.id); save(); render(); toast('刪掉了'); });
  return li;
}
// 改時間：重複／期限，跟新增時一樣兩排
function todoSheet(t) {
  const reps = [['', '不重複'], ...Object.entries(ST.REPEAT)], dues = [['', '不限'], ['today', '今天'], ['week', '本週'], ['month', '本月']];
  const row = (k, list, cur) => `<div class="psel" role="radiogroup">${list.map(([v, n]) => `<button type="button" role="radio" data-${k}="${v}" aria-checked="${v === cur}">${n}</button>`).join('')}</div>`;
  const curDue = t.due === ST.dueOf('today') ? 'today' : t.due === ST.dueOf('week') ? 'week' : t.due === ST.dueOf('month') ? 'month' : t.due ? 'x' : '';
  const el = sheet(`<div class="iv-head"><div><b>${esc(t.text)}</b><small>${dueLabel(t) || '沒有期限'}</small></div></div><div class="opt-grid todo-opts"><span>重複</span>${row('rep', reps, t.rep || '')}<span></span>${t.rep ? '' : `<span>期限</span>${row('due', dues, curDue)}<span></span>`}</div>`);
  for (const b of el.querySelectorAll('[data-rep]')) b.addEventListener('click', () => { ST.editTodo(st, t.id, { rep: b.dataset.rep }); save(); render(); el.remove(); todoSheet(st.todos.find((x) => x.id === t.id)); });
  for (const b of el.querySelectorAll('[data-due]')) b.addEventListener('click', () => { ST.editTodo(st, t.id, { due: b.dataset.due }); save(); render(); el.remove(); });
}
function renderTodo() {
  const box = $('todo-list'), now = new Date();
  const due = [], later = [], routine = [], done = [];
  for (const t of st.todos) {
    if (ST.todoDue(t, now)) due.push(t);
    else if (t.rep) routine.push(t);
    else if (t.done) done.push(t);
    else later.push(t);
  }
  const byDue = (a, b) => (a.due || '9') .localeCompare(b.due || '9') || b.at - a.at;
  due.sort((a, b) => (!!a.rep - !!b.rep) || byDue(a, b)); later.sort(byDue); done.sort((a, b) => b.done - a.done);
  box.textContent = '';
  // 今天的進度：今天到期／該做的 + 今天做完的
  const tk = ST.today(), dayKey = (ts) => ST.periodOf('day', new Date(ts));
  const doneToday = st.todos.filter((t) => (t.rep ? (t.rep === 'day' || t.rep === 'wd') && t.last === tk : t.done && dayKey(t.done) === tk)).length;
  const all = due.length + doneToday, sum = $('todo-sum');
  sum.hidden = !st.todos.length;
  sum.classList.toggle('clear', all > 0 && !due.length);
  sum.innerHTML = `<div class="big">${doneToday}<small> / ${all}</small></div><div class="msg">${!all ? '今天沒有要趕的事，慢慢來' : !due.length ? '今天的都做完了！' : `今天還有 ${due.length} 件`}</div><div class="pbar"><span style="width:${all ? Math.round((doneToday / all) * 100) : 0}%"></span></div>`;
  const SEC = { 該做了: 'tsec-due', 之後: 'tsec-later', 例行: 'tsec-rep', 做完了: 'tsec-done' };
  const sec = (title, list, extra = '') => {
    if (!list.length) return null;
    const h = document.createElement('h3'); h.className = SEC[title]; h.innerHTML = `${title}<small>${list.length}</small>${extra}`;
    const ul = document.createElement('ul'); ul.className = `todos ${SEC[title]}`;
    for (const t of list) ul.appendChild(todoRow(t));
    box.append(h, ul);
    return h;
  };
  sec('該做了', due);
  sec('之後', later);
  sec('例行', routine);
  if (done.length) {
    const h = document.createElement('h3'); h.className = 'tsec-done';
    h.innerHTML = `做完了<small>${done.length}</small><button class="btn px sm" data-t>${todoShowDone ? '收起來' : '展開'}</button><button class="btn px sm" data-c>清掉</button>`;
    h.querySelector('[data-t]').addEventListener('click', () => { todoShowDone = !todoShowDone; renderTodo(); });
    h.querySelector('[data-c]').addEventListener('click', () => { ST.clearDone(st); save(); render(); });
    box.appendChild(h);
    if (todoShowDone) { const ul = document.createElement('ul'); ul.className = 'todos tsec-done'; for (const t of done) ul.appendChild(todoRow(t)); box.appendChild(ul); }
  }
  if (!st.todos.length) box.innerHTML = `<p class="todo-empty">每完成一項 +${EARN.todo} 小魚乾（一天最多 10 次）</p>`;
  $('todo-due-row').classList.toggle('off', !!$('todo-rep').value);
  queueMicrotask(syncPsels);
}
$('todo-rep').addEventListener('change', () => $('todo-due-row').classList.toggle('off', !!$('todo-rep').value));
$('todo-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = ST.addTodo(st, $('todo-input').value, { rep: $('todo-rep').value, due: $('todo-due').value });
  if (!t) return $('todo-input').focus();
  $('todo-input').value = ''; save(); render(); $('todo-input').focus();
});
$('remind-on').addEventListener('change', (e) => { st.remind.on = e.target.checked; save(); });
$('remind-water').addEventListener('change', (e) => { st.remind.water = +e.target.value; save(); });
$('remind-stand').addEventListener('change', (e) => { st.remind.stand = +e.target.value; save(); });

// ---------- 探索：挖掘、旅行、收藏 ----------
const EX = globalThis.WEBPET_EXPLORE;
var exMode = 'dig';
let digFx = [], digHover = -1, digRaf = 0, tripPet = null, tripBento = null;
function renderExplore() {
  EX.ensure(st);
  $('ex-dig').hidden = exMode !== 'dig'; $('ex-gem').hidden = exMode !== 'gem'; $('ex-trip').hidden = exMode !== 'trip';
  if (exMode === 'dig') renderDig(); else if (exMode === 'gem') renderGem(); else renderTrip();
}

// 挖掘場：側面剖開的土層。上面是草地，越往下越硬、東西越好
const DG = { L: 176, H: 138, top: 40, tw: 24, th: 19, x0: 4 };
// 每個地層的土色：最上面一排 → 最下面一排，越往下越深
const LAYER_COL = [['#C08A55', '#7E6050'], ['#857A80', '#5C5463'], ['#5E5896', '#3B365C'], ['#7A4038', '#4A2028'], ['#9A8660', '#5E4C3A'], ['#3A3456', '#1E1B2E']];
const hexMix = (a, b, t) => '#' + [1, 3, 5].map((k) => Math.round(parseInt(a.substr(k, 2), 16) * (1 - t) + parseInt(b.substr(k, 2), 16) * t).toString(16).padStart(2, '0')).join('');
const shade = (c, k) => hexMix(c, k > 0 ? '#ffffff' : '#000000', Math.abs(k));
function strataFor(fl, R) {
  const L = EX.layerOf(fl), [a, b] = LAYER_COL[L], p = Math.min(1, (fl - EX.LAYERS[L].from) / 10);
  return Array.from({ length: R }, (_, r) => { const c = hexMix(a, b, Math.min(1, p * 0.5 + r / (R - 1) * 0.6)); return [c, shade(c, -0.14), shade(c, 0.14)]; });
}
let STRATA = strataFor(1, 5);
const digImgs = {};
function digImg(k) { if (!digImgs[k]) { const i = new Image(); i.src = k.startsWith('sprites/') ? k : icon(k); digImgs[k] = i; } return digImgs[k].complete && digImgs[k].naturalWidth ? digImgs[k] : null; }
const noise = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// 挖到泉水：格子上冒出「+3 體力」往上飄，體力數字閃一下（光靠通知太容易漏看）
function digFloat(i, text) {
  const cv = $('dig-cv'), stg = cv?.parentElement; if (!stg) return;
  const q = digRect(i), k = cv.clientWidth / DG.L, el = document.createElement('span');
  el.className = 'dig-float'; el.textContent = text;
  el.style.left = `${cv.offsetLeft + (q.x + q.w / 2) * k}px`; el.style.top = `${cv.offsetTop + q.y * k}px`;
  stg.appendChild(el); setTimeout(() => el.remove(), 1500);
  requestAnimationFrame(() => { const en = $('dig-energy'); en.classList.remove('gain'); void en.offsetWidth; en.classList.add('gain'); });
}
function digRect(i) { const c = i % EX.COLS, r = Math.floor(i / EX.COLS); return { x: DG.x0 + c * DG.tw, y: DG.top + r * DG.th, w: DG.tw, h: DG.th, r }; }
function renderDig() {
  helperRow('dig');
  const e = EX.ensure(st), max = EX.maxEnergy(st);
  const left = EX.regenLeft(st), gear = WD.GEAR.shovel.tiers[WD.tier(st, 'shovel') - 1] || '';
  $('dig-floor').textContent = `第 ${e.floor || 1} 層・${EX.LAYERS[EX.layerOf(e.floor || 1)].name}`;
  $('dig-floor').title = `最深到過第 ${st.stats.deepest || 1} 層`;
  // 挖不動了：這層剩下的都太硬、也還沒挖到梯子
  const stk = EX.stuck(st);
  $('dig-stuck').hidden = !stk;
  const ev = EX.elevators(st);
  $('dig-mine').classList.toggle('stuck', stk);
  $('dig-new').classList.toggle('primary', stk);
  $('dig-mine-ic').src = icon(gear || 'scraper');
  $('dig-mine-t').textContent = stk ? '這層挖不動了' : `最深到過第 ${st.stats.deepest || 1} 層`;
  $('dig-mine-s').textContent = stk ? '換更好的鏟子，或換一座礦坑' : ev.length > 1 ? `換礦坑可以搭電梯到第 ${ev[ev.length - 1]} 層` : '換礦坑會從第 1 層重新開始';
  const hot = EX.heat(st) > 1;
  $('dig-stuck').hidden = !hot;
  if (hot) $('dig-stuck').textContent = '熔岩層很熱，挖一下要 2 體力。穿隔熱靴就不會';
  $('dig-energy').innerHTML = `${ic('bolt', 'm')}體力 <b>${e.energy}</b> / ${max}${left ? `<small class="regen" title="體力會慢慢回來">${Math.ceil(left / 60000)} 分後 +1</small>` : ''}${gear ? `<img src="${icon(gear)}" alt="${ITEMS[gear].name}" title="${ITEMS[gear].name}：${ITEMS[gear].desc}">` : ''}${st.gear?.lamp ? `<img src="${icon('lamp')}" alt="礦燈" title="礦燈：${ITEMS.lamp.desc}">` : ''}${st.inv.charm > 0 ? `<img src="${icon('charm')}" alt="" title="幸運福袋：下次敲原石比較容易出好寶石">×${st.inv.charm}` : ''}`;
  const pk = EX.perk(st);
  $('dig-perk').innerHTML = '';
  $('dig-perk').hidden = !pk;
  const bb = $('dig-bomb');
  const bk = st.inv.bomb2 > 0 ? 'bomb2' : 'bomb';
  bb.hidden = !(st.inv[bk] > 0); if (bb.hidden) digBomb = false;
  bb.innerHTML = `<img src="${icon(bk)}" alt="">${ITEMS[bk].name} ×${st.inv[bk] || 0}`; bb.setAttribute('aria-pressed', String(digBomb));
  bb.title = digBomb ? (bk === 'bomb2' ? '點一格炸開周圍九格，再硬都炸得開' : '點一格炸開周圍九格，太硬的炸不開') : '';
  // 補體力：能量飲、溫泉蛋、料理都能吃
  const dk = $('dig-drink'), fd = EX.foods(st);
  dk.hidden = !fd.length;
  const nFood = fd.reduce((t, k) => t + st.inv[k], 0);
  dk.innerHTML = `<img src="${icon(fd.includes('stamina') ? 'stamina' : fd[0] || 'stamina')}" alt="">補體力 ×${nFood}`;
  // 原石、寶箱：到「原石」分頁敲
  const ul = $('dig-crack'); ul.innerHTML = '';
  const rocks = GEM_KINDS.reduce((n, k) => n + (st.inv[k] || 0), 0);
  if (rocks) {
    const li = document.createElement('li');
    li.innerHTML = `<img src="${icon(GEM_KINDS.find((k) => st.inv[k] > 0))}" alt=""><div><b>原石和寶箱 ×${rocks}</b></div><div class="acts"><button class="main">去敲開</button></div>`;
    li.querySelector('button').addEventListener('click', () => goTab('gem'));
    ul.appendChild(li);
  }
  if (!digRaf) digRaf = requestAnimationFrame(drawDig);
}
$('dig-drink').addEventListener('click', () => {
  const fd = EX.foods(st);
  if (fd.length === 1 && st.inv[fd[0]] === 1) { const n = EX.eat(st, fd[0]); if (n) { save(); render(); toast(`體力 +${n}`); } return; }
  const el = sheet(`<div class="iv-head"><div><b>補體力</b><small>體力 ${EX.ensure(st).energy} / ${EX.maxEnergy(st)}</small></div></div><ul class="gv">${fd.map((k) => `<li><button data-k="${k}"><img src="${icon(k)}" alt=""><span><b>${ITEMS[k].name} ×${st.inv[k]}</b><small>體力 +${EX.foodEnergy(k)}</small></span></button></li>`).join('')}</ul>`);
  for (const b of el.querySelectorAll('[data-k]')) b.addEventListener('click', () => { const n = EX.eat(st, b.dataset.k); if (n) { save(); render(); toast(`體力 +${n}`); el.remove(); } });
});
function newMineSheet() {
  const e = EX.ensure(st), ev = EX.elevators(st);
  const el = sheet(`<div class="iv-head"><div><b>換一座新礦坑</b><small>現在第 ${e.floor || 1} 層，到過的深度可以搭電梯</small></div></div><div class="elev">${ev.map((f) => `<button class="btn px sm" data-f="${f}"><b>第 ${f} 層</b><small>${EX.LAYERS[EX.layerOf(f)].name}</small></button>`).join('')}</div>`);
  for (const b of el.querySelectorAll('[data-f]')) b.addEventListener('click', () => { const f = +b.dataset.f; EX.newMine(st, f); save(); el.remove(); render(); toast(`新的礦坑，從第 ${f} 層開始`); });
}
$('dig-new').addEventListener('click', newMineSheet);
let digBomb = false;
$('dig-bomb').addEventListener('click', () => { digBomb = !digBomb; renderDig(); });
(() => {
  const cv = $('dig-cv');
  sizeCanvas(cv, DG.L * 2, DG.H * 2);
  const at = (ev) => { const b = cv.getBoundingClientRect(), x = ((ev.clientX - b.left) / b.width) * DG.L, y = ((ev.clientY - b.top) / b.height) * DG.H;
    const c = Math.floor((x - DG.x0) / DG.tw), r = Math.floor((y - DG.top) / DG.th); return c >= 0 && c < EX.COLS && r >= 0 && r < EX.ROWS ? r * EX.COLS + c : -1; };
  cv.addEventListener('pointermove', (e) => { digHover = at(e); });
  cv.addEventListener('pointerleave', () => { digHover = -1; });
  // 鍵盤：方向鍵移格子、Enter/空白鍵挖
  cv.tabIndex = 0;
  cv.addEventListener('focus', () => { if (digHover < 0) digHover = Math.floor(EX.COLS / 2); });
  cv.addEventListener('blur', () => { digHover = -1; });
  cv.addEventListener('keydown', (e) => {
    const C = EX.COLS, R = EX.ROWS, i = Math.max(0, digHover), c = i % C, r = Math.floor(i / C);
    const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (mv) { e.preventDefault(); digHover = Math.min(R - 1, Math.max(0, r + mv[1])) * C + Math.min(C - 1, Math.max(0, c + mv[0])); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); digAt(i); }
  });
  cv.addEventListener('click', (e) => digAt(at(e)));
  function digAt(i) {
    if (i < 0) return;
    const g0 = EX.ensure(st).grid[i];
    if (g0.open && g0.t === 'ladder') {   // 點挖開的梯子：往下一層
      if (EX.descend(st)) { digFx.length = 0; digFx.alert = 0; save(); render(); toast(`往下爬到第 ${EX.ensure(st).floor} 層`); }
      return;
    }
    const near0 = !!ladderNear(EX.ensure(st));
    const r = digBomb ? EX.blast(st, i) : EX.dig(st, i, hooks);
    if (!r.ok) return toast(r.why);
    if (!near0 && ladderNear(EX.ensure(st))) setTimeout(() => { digFx.alert = performance.now(); toast(`${nameOf(digWho())}歪著頭聽了聽：這下面好像是空的…`); }, 900);   // 挖到梯子旁邊：動物先發現土是鬆的
    if (r.blast) {   // 炸開九格
      digBomb = false;
      const q0 = digRect(i);
      for (let k = 0; k < 40; k++) digFx.push({ x: q0.x + q0.w / 2, y: q0.y + q0.h / 2, vx: (Math.random() - .5) * 5, vy: -Math.random() * 3.5, life: 0, c: ['#FFD84A', '#F07A3A', '#5A4A3A'][k % 3] });
      if (r.spring) for (let k = 0; k < 16; k++) digFx.push({ x: q.x + q.w / 2, y: q.y + q.h / 2, vx: (Math.random() - .5) * 2, vy: -1 - Math.random() * 2.6, life: 0, c: ['#8FD0F2', '#CFEFFF', '#4C9AD6'][k % 3] });   // 泉水噴出來一下就沒了
    digFx.shake = performance.now();
      const got = r.got.flatMap((x) => x.roomGot || (x.item ? [x.item] : [])).map((k) => ({ item: k })), sp = r.got.find((x) => x.spring), la = r.got.some((x) => x.ladder);
      toast(`炸開 ${r.got.length} 格${got.length ? `：${got.map((x) => ITEMS[x.item].name).join('、')}` : ''}${sp ? (sp.spring === 'full' ? '，體力回滿' : `，泉水體力 +${sp.spring}`) : ''}${la ? '，找到梯子（點梯子往下爬）' : ''}`);
      save(); renderDig(); $('coins').textContent = st.coins; renderRank(); return;
    }
    digPetGo(i % EX.COLS);
    const q = digRect(i);
    for (let k = 0; k < (r.broke ? 14 : 6); k++) digFx.push({ x: q.x + q.w / 2, y: q.y + q.h / 2, vx: (Math.random() - .5) * 2.4, vy: -Math.random() * 2.2, life: 0, c: STRATA[q.r][Math.floor(Math.random() * 3)] });
    digFx.shake = performance.now();
    if (r.room) {
      const nm = { treasure: '寶物間', spring: '溫泉洞', geode: '大晶洞', relic: '古墓' }[r.room] || '密室';
      const got = r.roomGot.map((k) => ITEMS[k].name);
      if (r.spring === 'full') digFloat(i, '體力回滿');
      toast(`挖到${nm}！${r.spring === 'full' ? '體力回滿' : ''}${got.length ? `${r.spring === 'full' ? '，' : ''}拿到 ${got.join('、')}` : ''}`);
      digFx.shake = performance.now();
    } else if (r.item) { digFx.got = { k: r.item, x: q.x + q.w / 2, y: q.y + q.h / 2, t: performance.now() }; toast(`挖到${ITEMS[r.item].name}${r.extra ? ' ×2（倉鼠多找到一個）' : ''}${r.first ? '！新發現' : ''}`); }
    else if (r.spring) { toast(`喝到地下泉水，體力 +${r.spring}`); digFloat(i, `+${r.spring} 體力`); }
    else if (r.ladder) toast('找到往下的梯子，點梯子往下爬');
    else if (r.hit && EX.ensure(st).grid[i].t === 'rock') toast(`硬石，還要 ${Math.ceil(EX.ensure(st).grid[i].hp / EX.power(st))} 下`);
    save(); renderDig(); $('coins').textContent = st.coins; renderRank();
  }
})();
// 挖掘場上的動物：走到你挖的那一欄上面，做挖洞的動作；沒事就待著
// 幫手：釣魚、挖礦各派一隻負責；跟放在網頁上的那隻、顧店、旅行都不衝突
const ROLE_NAME = { fish: '釣魚', dig: '挖礦' };
function helperRow(role) {
  const el = $(`${role}-helper`), id = ST.helper(st, role), sk = id && globalThis.WEBPET_SKILLS?.[id];
  const fits = sk && sk.where === ROLE_NAME[role];
  el.classList.toggle('empty', !id); el.classList.toggle('fits', !!fits);
  el.innerHTML = id ? `<img src="${petThumb(id)}" alt=""><small>${fits ? sk.name : '幫手'}</small>` : '<b>＋</b><small>幫手</small>';
  el.classList.toggle('locked', !adults());
  el.title = !adults() ? `動物長大後可以派牠負責${ROLE_NAME[role]}` : id ? `${nameOf(id)} 負責${ROLE_NAME[role]}${fits ? `：${sk.desc.replace(/^陪你時，/, '')}` : ''}` : `派一隻負責${ROLE_NAME[role]}`;
  el.setAttribute('aria-label', el.title);
  el.onclick = () => helperSheet(role);
}
function helperSheet(role) {
  const ids = Object.keys(st.owned).filter((id) => st.owned[id].stage !== 'baby'), cur = ST.helper(st, role);
  const row = (id) => { const sk = globalThis.WEBPET_SKILLS?.[id], fits = sk && sk.where === ROLE_NAME[role];
    return `<li><button data-id="${id}"${id === cur ? ' aria-pressed="true"' : ''}><img src="${petThumb(id)}" alt=""><span><b>${esc(nameOf(id))}${fits ? `<em class="mk hot">${sk.name}</em>` : ''}</b><small>${fits ? sk.desc.replace(/^陪你時，/, '') : '沒有' + ROLE_NAME[role] + '技能'}</small></span></button></li>`; };
  const sorted = ids.sort((a, b) => (globalThis.WEBPET_SKILLS?.[b]?.where === ROLE_NAME[role]) - (globalThis.WEBPET_SKILLS?.[a]?.where === ROLE_NAME[role]));
  const el = sheet(`<div class="iv-head"><div><b>${ROLE_NAME[role]}幫手</b></div></div>${ids.length ? `<ul class="gv">${sorted.map(row).join('')}</ul>${cur ? '<button class="btn px sheet-act">不派</button>' : ''}` : '<p class="iv-desc">要有長大的動物</p>'}`);
  for (const b of el.querySelectorAll('[data-id]')) b.addEventListener('click', () => { ST.setHelper(st, role, b.dataset.id); save(); el.close(); render(); });
  el.querySelector('.sheet-act')?.addEventListener('click', () => { ST.setHelper(st, role, null); save(); el.close(); render(); });
}
const digWho = () => EX.digger(st) || st.active;   // 派去挖礦的那隻；沒派就是你帶著的那隻在旁邊看
// 還沒挖到的梯子：旁邊（左、右、上面）哪幾邊已經挖開。梯子那格底下是空的，挖到旁邊才看得出那格土是鬆的
function ladderNear(e) {
  const C = EX.COLS, i = e.grid.findIndex((c) => c.t === 'ladder' && !c.open); if (i < 0) return null;
  const o = (k) => !!e.grid[k]?.open, s = { i, l: i % C > 0 && o(i - 1), r: i % C < C - 1 && o(i + 1), t: i >= C && o(i - C) };
  if (s.l || s.r || s.t) return s;
  // 有礦燈：離挖開的洞幾格內，也看得到淡淡的鬆土（沒有哪一面特別多）
  const R = EX.sight(st), x = i % C, y = Math.floor(i / C);
  return e.grid.some((c, k) => c.open && Math.abs(k % C - x) + Math.abs(Math.floor(k / C) - y) <= R) ? { ...s, far: true } : null;
}
const digPet = { x: 88, tx: 88, dir: 1, f: 0, ft: 0, anim: 'idle', digUntil: 0, digNext: false, img: null, key: '' };
function digAnimOf() {
  const w = digWho(), u = unitFor(w, st.owned[w]).u; if (!u) return 'idle';
  if (w === 'dachshund' || w === 'rabbit') return u.frames.trait1 ? 'trait1' : 'pounce';   // 臘腸、兔子：本來就會挖洞
  return u.frames.swipe ? 'swipe' : u.frames.pounce ? 'pounce' : 'eat';
}
function digPetGo(col) {
  const cx = DG.x0 + col * DG.tw + DG.tw / 2;
  digPet.tx = cx; digPet.digNext = true;
}
function drawDigPet(g, now) {
  const w = digWho(), { u, src } = unitFor(w, st.owned[w]);
  if (!u) return;
  if (digPet.key !== src) { digPet.key = src; digPet.img = new Image(); digPet.img.src = src; }
  const im = digPet.img; if (!im.complete || !im.naturalWidth) return;
  const d = digPet.tx - digPet.x;
  let anim;
  if (Math.abs(d) > 1) { digPet.x += Math.sign(d) * Math.min(Math.abs(d), 1.4); digPet.dir = Math.sign(d); anim = 'walk'; }
  else {
    if (digPet.digNext) { digPet.digNext = false; digPet.digUntil = now + 700; }
    anim = now < digPet.digUntil ? digAnimOf() : 'idle';
  }
  if (anim !== digPet.anim) { digPet.anim = anim; digPet.f = 0; digPet.ft = now; }
  const n = u.frames[anim] || 1, fps = anim === 'walk' ? 20 : anim === 'idle' ? 8 : 16;
  if (now - digPet.ft > 1000 / fps) { digPet.f = (digPet.f + 1) % n; digPet.ft = now; }
  const row = atlas.anims.indexOf(anim), k = 0.5, sz = 68 * k;
  g.save();
  digPet.top = Math.round(DG.top + 1 - u.ground * k);
  g.translate(Math.round(digPet.x), digPet.top);
  if (digPet.dir < 0) g.scale(-1, 1);
  g.drawImage(im, digPet.f * 68, row * 68, 68, 68, -sz / 2, 0, sz, sz);
  g.restore();
  // 挖的時候噴土
  if (anim !== 'walk' && anim !== 'idle' && Math.random() < 0.35) digFx.push({ x: digPet.x + (Math.random() - .5) * 8, y: DG.top - 1, vx: (Math.random() - .5) * 1.6, vy: -1 - Math.random() * 1.4, life: 8, c: STRATA[0][Math.floor(Math.random() * 3)] });
}
// 不規則的一團（岩盤、礦石）：每一列左右邊緣用雜訊咬進去，左上亮、右下暗、外面一圈深色描邊
// look = [亮, 中, 暗, 描邊]
const ROCK_LOOK = ['#A6A1AE', '#7C7884', '#5A5662', '#2E2836'];
// 礦粒的形狀（第一格是亮點）
const ORE_SHAPES = [[[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]], [[0, 0], [1, 0], [0, 1], [1, 1], [1, 2]], [[0, 0], [1, 0], [2, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]];
function blobRows(cx, cy, rx, ry, seed, rough) {
  const rows = [];
  for (let y = Math.ceil(cy - ry); y <= Math.floor(cy + ry); y++) {
    const t = (y + 0.5 - cy) / ry; if (Math.abs(t) > 1) continue;
    const half = rx * Math.sqrt(1 - t * t) * (1 - rough * noise(seed, y * 7 + 3));
    const l = Math.round(cx - half + rough * 2 * (noise(seed, y * 7 + 5) - 0.5)), r = Math.round(cx + half);
    if (r - l >= 1) rows.push([y, l, r]);
  }
  return rows;
}
function blobOn(g, cx, cy, rx, ry, seed, look, rough) {
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const rows = blobRows(cx, cy, rx, ry, seed, rough), [hi, mid, lo, out] = look;
  rows.forEach(([y, l, r], k) => px(l - 1, y, r - l + 2, 1, out));
  if (rows.length) { const f = rows[0], z = rows[rows.length - 1]; px(f[1], f[0] - 1, f[2] - f[1], 1, out); px(z[1], z[0] + 1, z[2] - z[1], 1, out); }
  rows.forEach(([y, l, r], k) => {
    const n = rows.length, w = r - l;
    px(l, y, w, 1, k < n * 0.3 ? hi : k > n * 0.7 ? lo : mid);
    px(l, y, 1, 1, hi); px(r - 1, y, 1, 1, lo);
    if (k >= n * 0.3 && k <= n * 0.7) px(l + Math.floor(w * 0.6), y, Math.ceil(w * 0.4), 1, k > n * 0.5 ? lo : mid);
  });
}
// 牆裡看得到的礦：[亮, 中, 暗]
const ORE_LOOK = {
  ore_cu: ['#FFC08A', '#D9733A', '#8E4020'],   // 銅
  ore: ['#E8DCD6', '#A98478', '#6A4038'],      // 鐵（帶鏽）
  ore_ag: ['#FFFFFF', '#CFDAE8', '#8794AC'],   // 銀
  ore_au: ['#FFF4A8', '#F0BE2C', '#A8701A'],   // 金
  ore_mi: ['#E8FFFF', '#62E0DA', '#2E86A8'],   // 秘銀
  coal: ['#8A8498', '#2A2530', '#141018'],     // 煤
};
function drawDig(now) {
  digRaf = 0;
  const cv = $('dig-cv');
  if (tab !== 'explore' || exMode !== 'dig' || !cv.isConnected) return;
  digRaf = requestAnimationFrame(drawDig);
  const g = cv.getContext('2d'), e = EX.ensure(st), sniff = EX.digger(st) === 'dachshund', seeLadder = sniff;
  g.setTransform(cv.width / DG.L, 0, 0, cv.height / DG.H, 0, 0); g.imageSmoothingEnabled = false;
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const blob = (cx, cy, rx, ry, seed, look, rough) => blobOn(g, cx, cy, rx, ry, seed, look, rough);
  const shake = digFx.shake && now - digFx.shake < 120 ? (Math.floor(now / 30) % 2 ? 1 : -1) : 0;
  const R = EX.ROWS, C = EX.COLS, X1 = DG.x0 + C * DG.tw, fl = e.floor || 1;
  STRATA = strataFor(fl, R);
  // 天空、遠山
  const bgi = digImg('sprites/farm/bg.png');
  if (fl > 1) {   // 地底：洞頂、鐘乳石
    px(0, 0, DG.L, DG.top, '#2E2838'); px(0, 0, DG.L, 6, '#3A3346');
    for (let x = 2; x < DG.L; x += 9) { const h = 3 + Math.floor(noise(x, fl) * 7); px(x, 6, 3, h, '#3A3346'); px(x + 1, 6 + h, 1, 2, '#4A4258'); }
    if (Math.floor(now / 900) % 4 === 0) px(40 + (fl * 37) % 100, 10 + (Math.floor(now / 100) % 20), 1, 2, '#7FB8E0');   // 滴水
  } else if (bgi) g.drawImage(bgi, 0, 14, DG.L, DG.top, 0, 0, DG.L, DG.top);   // 跟農場同一張背景（天空、遠山）
  else { px(0, 0, DG.L, DG.top, '#CFE6FF'); }
  g.save(); g.translate(shake, 0);
  // 每一層的上緣：高低不平，跟格子無關
  const edge = (r, x) => r === 0 ? 0 : Math.round((noise(r, Math.floor(x / 3)) - 0.5) * 4);
  for (let x = -2; x < DG.L + 2; x++) {
    for (let r = 0; r < R; r++) {
      const y0 = DG.top + r * DG.th + edge(r, x), y1 = DG.top + (r + 1) * DG.th + (r + 1 < R ? edge(r + 1, x) : 0);
      px(x, y0, 1, y1 - y0, STRATA[r][0]);
      if (r > 0) px(x, y0, 1, 1, STRATA[r][2]);
    }
  }
  px(-2, DG.top + R * DG.th, DG.L + 4, DG.H - DG.top - R * DG.th, STRATA[R - 1][1]);
  // 土裡的顆粒、小石頭（跟位置綁定）
  for (let k = 0; k < 260; k++) {
    const x = Math.floor(noise(k, 1) * DG.L), y = DG.top + 2 + Math.floor(noise(k, 2) * (DG.H - DG.top - 2));
    const r = Math.min(R - 1, Math.max(0, Math.floor((y - DG.top) / DG.th)));
    px(x, y, noise(k, 3) > 0.7 ? 2 : 1, 1, STRATA[r][noise(k, 4) > 0.5 ? 1 : 2]);
    if (noise(k, 5) > 0.93) { px(x, y, 3, 2, '#8E8A86'); px(x, y, 2, 1, '#B4AEA8'); }
  }
  // 地面：第 1 層是草地，下面幾層是岩架
  if (fl > 1) { px(-2, DG.top - 3, DG.L + 4, 4, STRATA[0][2]); px(-2, DG.top + 1, DG.L + 4, 1, '#251E2D'); }
  else {
    px(-2, DG.top - 4, DG.L + 4, 5, '#8DCB7A'); px(-2, DG.top - 4, DG.L + 4, 1, '#B5E2A1'); px(-2, DG.top + 1, DG.L + 4, 1, '#3E272B');
    for (let x = 0; x < DG.L; x += 3) px(x, DG.top - 6 + (x % 2), 1, 2 + (x % 3 ? 0 : 1), '#72B262');
  }
  // 洞
  const open = (i) => e.grid[i]?.open;
  for (let i = 0; i < C * R; i++) {
    if (!open(i)) continue;
    const q = digRect(i), c = i % C, r = Math.floor(i / C);
    px(q.x, q.y, q.w, q.h, '#2E2638');
    // 洞的輪廓：跟素材一樣的深色描邊，鄰格也挖開就不畫那一邊
    if (c === 0 || !open(i - 1)) px(q.x, q.y, 1, q.h, '#3E272B');
    if (c === C - 1 || !open(i + 1)) px(q.x + q.w - 1, q.y, 1, q.h, '#3E272B');
    if (r === R - 1 || !open(i + C)) px(q.x, q.y + q.h - 1, q.w, 1, '#3E272B');
    px(q.x, q.y, q.w, 3, '#251E2D');              // 上面比較暗
    // 邊緣不平：沒挖開的鄰居咬進來
    const bite = (n) => noise(i, n) > 0.5;
    if (r === 0) for (let x = 0; x < q.w; x += 3) px(q.x + x, q.y - 1, 2, 2, '#2E2638');   // 地面破口
    if (c === 0 || !open(i - 1)) for (let y = 0; y < q.h; y += 2) if (bite(y)) px(q.x, q.y + y, 1, 2, STRATA[r][0]);
    if (c === C - 1 || !open(i + 1)) for (let y = 1; y < q.h; y += 2) if (bite(y + 40)) px(q.x + q.w - 1, q.y + y, 1, 2, STRATA[r][0]);
    if (r === R - 1 || !open(i + C)) { for (let x = 0; x < q.w; x += 2) if (bite(x + 80)) px(q.x + x, q.y + q.h - 1, 2, 1, STRATA[r][0]); px(q.x + 2, q.y + q.h - 2, q.w - 4, 1, '#3A3146'); }
    if (r > 0 && !open(i - C)) for (let x = 1; x < q.w; x += 2) if (bite(x + 120)) px(q.x + x, q.y, 1, 1, STRATA[r][1]);
    if (r === 0 && noise(i, 9) > 0.4 && fl === 1) { px(q.x + 6, q.y, 1, 3, '#7A5A36'); px(q.x + 7, q.y + 3, 1, 2, '#7A5A36'); }   // 草根
    const tt = e.grid[i].t;
    if (tt === 'ladder') {   // 往下的梯子
      const lx = q.x + q.w / 2 - 4;
      px(lx, q.y + 2, 1, q.h - 2, '#C08A55'); px(lx + 7, q.y + 2, 1, q.h - 2, '#C08A55');
      for (let y = q.y + 4; y < q.y + q.h; y += 4) px(lx, y, 8, 1, '#D6A46E');
      if (Math.floor(now / 500) % 2) px(lx + 3, q.y + q.h - 3, 2, 1, '#FFF2A8');
    } else if (tt === 'room') {   // 打開的密室：磚牆
      px(q.x + 1, q.y + 3, q.w - 2, q.h - 4, '#3A2E40');
      for (let y = q.y + 5; y < q.y + q.h - 1; y += 4) px(q.x + 1, y, q.w - 2, 1, '#2A2030');
    }
  }
  // 沒挖開的格子：裂痕、礦脈露頭、能挖的提示
  // 梯子的線索：挖到梯子旁邊，那格土會變鬆（裂紋、粗土粒），貼著洞的那一面不時有細土掉下來
  const ln = ladderNear(e), li = ln ? ln.i : -1;
  const ladderIcon = (q) => { px(q.x + q.w / 2 - 1, q.y + 2, 3, 1, '#FFE08A'); px(q.x + q.w / 2 - 1, q.y + 5, 3, 1, '#FFE08A'); px(q.x + q.w / 2 - 2, q.y + 2, 1, 5, '#FFE08A'); px(q.x + q.w / 2 + 2, q.y + 2, 1, 5, '#FFE08A'); };
  for (let i = 0; i < C * R; i++) {
    const t = e.grid[i]; if (t.open) continue;
    const q = digRect(i), r = q.r, dig = EX.diggable(st, i);
    if (t.t === 'spring') {   // 還沒挖開的泉水：土是濕的（一道往下滲的深色水痕），水珠沿著水痕往下流、偶爾閃水光
      const sx = q.x + 4 + Math.floor(noise(i, 700) * (q.w - 10));
      for (let y = q.y + 3; y < q.y + q.h - 2; y++) { const wob = Math.round(Math.sin(y * 0.7 + i) * 1.2); px(sx + wob, y, 3 + (y % 3 === 0 ? 1 : 0), 1, 'rgba(70,120,190,.38)'); }
      px(sx - 2, q.y + q.h - 4, 8, 2, 'rgba(70,120,190,.42)');   // 底下積成一小灘
      const d1 = (now + i * 911) % 2200;
      if (d1 < 1400) { const y = q.y + 3 + Math.round((q.h - 7) * d1 / 1400); px(sx + 1 + Math.round(Math.sin(y * 0.7 + i) * 1.2), y, 1, 2, '#8FD0F2'); }
      if (Math.floor(now / 260 + i * 3) % 7 === 0) px(sx + 1, q.y + q.h - 4, 2, 1, '#CFEFFF');
    }
    if (i === li) {   // 鬆土：幾道細裂紋、幾顆比較粗的土塊，靠洞的那邊比較多
      const dk = '#3E272B', lt = STRATA[r][2], near = (x, y) => (ln.l && x < q.w / 2) || (ln.r && x >= q.w / 2) || (ln.t && y < q.h / 2);
      for (let k = 0; k < 18; k++) {
        const x = 2 + Math.floor(noise(i, k + 400) * (q.w - 4)), y = 2 + Math.floor(noise(i, k + 420) * (q.h - 4));
        if (!near(x, y) && k % 3) continue;
        px(q.x + x, q.y + y, 2, 1, STRATA[r][1]); px(q.x + x, q.y + y + 1, 2, 1, dk);   // 土塊和它的影子
        if (k % 4 === 0) px(q.x + x, q.y + y - 1, 1, 1, lt);
      }
      const crack = (x, y, dx, dy, n) => { for (let k = 0; k < n; k++) { px(q.x + x, q.y + y, 1, 1, dk); x += dx; y += dy; if (noise(i, k + x * 7 + y) > 0.5) { if (dx) y += noise(i, k + 500) > 0.5 ? 1 : -1; else x += noise(i, k + 510) > 0.5 ? 1 : -1; } } };
      if (ln.l) { crack(1, Math.floor(q.h * 0.3), 1, 0, 7); crack(1, Math.floor(q.h * 0.7), 1, 0, 5); }
      if (ln.r) { crack(q.w - 2, Math.floor(q.h * 0.35), -1, 0, 7); crack(q.w - 2, Math.floor(q.h * 0.72), -1, 0, 5); }
      if (ln.t) { crack(Math.floor(q.w * 0.3), 1, 0, 1, 6); crack(Math.floor(q.w * 0.68), 1, 0, 1, 5); }
      // 細土掉下來：一陣一陣的，掉進旁邊的洞（上面挖開的話就是往下陷進去）
      if (ln.far) crack(Math.floor(q.w * 0.25), Math.floor(q.h * 0.5), 1, 0, 6);   // 礦燈照到的：只有一道淡淡的裂紋
      if (!ln.far && Math.random() < 0.035) {
        const n = 1 + Math.floor(Math.random() * 3), side = ln.l && ln.r ? (Math.random() < .5 ? 'l' : 'r') : ln.l ? 'l' : ln.r ? 'r' : 't';
        for (let k = 0; k < n; k++) {
          const c = STRATA[r][Math.floor(Math.random() * 3)];
          if (side === 't') digFx.push({ x: q.x + 3 + Math.random() * (q.w - 6), y: q.y - 1, vx: 0, vy: 0.2, life: 14, c });
          else digFx.push({ x: side === 'l' ? q.x - 1 : q.x + q.w, y: q.y + 3 + Math.random() * (q.h - 8), vx: (side === 'l' ? -1 : 1) * (0.1 + Math.random() * 0.3), vy: 0, life: k * 2, c });
        }
      }
    }
    const dmg = Math.min(4, (t.h0 ?? EX.HP[r]) - t.hp);
    if (dmg > 0) {
      g.fillStyle = '#2E2638'; const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
      for (let k = 0; k < dmg * 4; k++) g.fillRect(Math.round(cx - 5 + noise(i * 7 + k, 1) * 10), Math.round(cy - 4 + noise(i * 7 + k, 2) * 8), 1, 1);
      px(cx - 3, cy - 1, 6, 1, '#2E2638'); if (dmg > 1) px(cx - 1, cy - 3, 1, 6, '#2E2638');
    }
    if (t.t === 'room') {   // 密室：牆後面是空的，看得到一點磚縫
      for (let x = 2; x < q.w - 2; x += 4) px(q.x + x, q.y + (x % 8 ? 5 : 11), 2, 1, STRATA[r][1]);
      if (Math.floor(now / 700 + i) % 5 === 0) px(q.x + q.w / 2, q.y + q.h / 2, 1, 1, '#FFE89A');
    }
    if (t.t === 'rock') {   // 硬石：一整塊凹凸不平的岩盤嵌在土裡（形狀每格不同），不是一個方塊
      blob(q.x + q.w / 2, q.y + q.h / 2, q.w / 2 - 0.5, q.h / 2 - 0.5, i, ROCK_LOOK, 0.28);
      // 裂縫
      const cx = q.x + 6 + Math.floor(noise(i, 61) * (q.w - 12)), cy = q.y + 4;
      for (let k = 0, x = cx; k < q.h - 8; k++) { px(x, cy + k, 1, 1, ROCK_LOOK[3]); if (noise(i, 62 + k) > 0.6) x += noise(i, 90 + k) > 0.5 ? 1 : -1; }
    }
    const ore = ORE_LOOK[t.item];
    if (ore) {   // 礦脈：金屬碎粒直接長在這格的土／石裡（整格散開，像礦石方塊），看得到的格子才看得到
      const [hi, mid, lo] = ore;
      for (let k = 0; k < 6; k++) {
        const gx = k % 3, gy = Math.floor(k / 3);   // 3×2 的格子再加抖動，散滿整格又不擠在一起
        const nx = q.x + 2 + Math.floor((gx + 0.15 + noise(i, 73 + k) * 0.7) * (q.w - 6) / 3), ny = q.y + 2 + Math.floor((gy + 0.15 + noise(i, 83 + k) * 0.7) * (q.h - 6) / 2);
        const sh = ORE_SHAPES[Math.floor(noise(i, 93 + k) * ORE_SHAPES.length)];
        for (const [dx, dy] of sh) { px(nx + dx, ny + dy + 1, 1, 1, lo); px(nx + dx + 1, ny + dy, 1, 1, lo); }   // 下面和右邊的暗邊（嵌進去的感覺）
        for (const [dx, dy] of sh) px(nx + dx, ny + dy, 1, 1, mid);
        px(nx + sh[0][0], ny + sh[0][1], 1, 1, hi);                          // 一顆亮點
      }
      if (t.item !== 'coal' && t.item !== 'ore' && t.item !== 'ore_cu') {    // 貴金屬偶爾閃一下
        const f = Math.floor(now / 240 + i * 5) % 16;
        if (f < 2) { const sx = q.x + 4 + Math.floor(noise(i, 73) * (q.w - 10)), sy = q.y + 3 + Math.floor(noise(i, 83) * (q.h - 8)); px(sx, sy - 2, 1, 5, '#FFFFFF'); px(sx - 2, sy, 5, 1, '#FFFFFF'); }
      }
    }
    if (seeLadder && t.t === 'ladder' && !t.open && Math.floor(now / 400) % 3 === 0) ladderIcon(q);
    if (dig && !t.open && EX.tooHard(st, t)) { g.fillStyle = 'rgba(30,24,40,.28)'; g.fillRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2); px(q.x + 3, q.y + 3, 2, 1, '#E8E0F0'); px(q.x + q.w - 5, q.y + q.h - 4, 2, 1, '#E8E0F0'); }   // 太硬挖不動：暗一點
    if (sniff && t.item && Math.floor(now / 300 + i) % 5 === 0) { const sx = q.x + 4 + Math.floor(noise(i, 11) * (q.w - 8)), sy = q.y + 4 + Math.floor(noise(i, 12) * (q.h - 8)); px(sx, sy - 1, 1, 3, '#FFF6B0'); px(sx - 1, sy, 3, 1, '#FFF6B0'); }   // 臘腸犬：只知道有東西，不知道是什麼
  }
  g.restore();
  drawDigPet(g, now);
  if (digFx.alert && now - digFx.alert < 1800 && digPet.top != null) {   // 動物頭上冒「！」
    const t = now - digFx.alert, x = Math.round(digPet.x) - 3, y = digPet.top + 2 - (t < 160 ? Math.round((160 - t) / 40) : 0);
    px(x - 1, y - 1, 9, 13, '#3E272B'); px(x, y, 7, 11, '#FFF8E6'); px(x + 3, y + 2, 2, 5, '#3E272B'); px(x + 3, y + 8, 2, 2, '#3E272B');
  }
  // 游標
  const onLadder = digHover >= 0 && e.grid[digHover].open && e.grid[digHover].t === 'ladder';
  cv.style.cursor = onLadder ? 'pointer' : '';
  if (digHover >= 0 && (!e.grid[digHover].open || onLadder || document.activeElement === cv)) {
    const q = digRect(digHover), ok = (!e.grid[digHover].open && EX.diggable(st, digHover)) || onLadder, c = ok ? (Math.floor(now / 300) % 2 ? '#FFF2A8' : '#F6C445') : 'rgba(255,255,255,.35)';
    px(q.x, q.y, q.w, 1, c); px(q.x, q.y + q.h - 1, q.w, 1, c); px(q.x, q.y, 1, q.h, c); px(q.x + q.w - 1, q.y, 1, q.h, c);
  }
  // 還沒挖過、游標也不在上面：第一排中間那格輕輕閃，看得出從哪裡開始挖
  else if (digHover < 0 && !e.grid.some((c) => c.open) && Math.floor(now / 500) % 2) {
    const q = digRect(Math.floor(EX.COLS / 2)), c = '#FFF2A8';
    px(q.x, q.y, q.w, 1, c); px(q.x, q.y + q.h - 1, q.w, 1, c); px(q.x, q.y, 1, q.h, c); px(q.x + q.w - 1, q.y, 1, q.h, c);
  }
  // 碎土
  for (let k = digFx.length - 1; k >= 0; k--) { const p = digFx[k]; p.life++; p.x += p.vx; p.y += p.vy; p.vy += 0.18; if (p.life > 26) { digFx.splice(k, 1); continue; } px(p.x, p.y, p.life % 3 ? 1 : 2, 1, p.c); }
  // 挖到的東西彈出來
  const pp = digFx.got;
  if (pp) {
    const t = (now - pp.t) / 900;
    if (t >= 1) digFx.got = null;
    else { const im = digImg(pp.k); const y = pp.y - 28 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2); g.globalAlpha = t > .75 ? (1 - t) / .25 : 1;
      if (im) { const sc = 18 / Math.max(im.naturalWidth, im.naturalHeight); g.drawImage(im, Math.round(pp.x - im.naturalWidth * sc / 2), Math.round(y - im.naturalHeight * sc), Math.round(im.naturalWidth * sc), Math.round(im.naturalHeight * sc)); }
      g.globalAlpha = 1; }
  }
}

// 旅行
function renderTrip() {
  const box = $('ex-trip'), info = EX.tripInfo(st), e = EX.ensure(st);
  box.innerHTML = '';
  if (info) {
    const pet = info.pet && st.owned[info.pet] ? nameOf(info.pet) : '';
    const d = document.createElement('div');
    d.className = 'trip-now px';
    d.innerHTML = `<img src="${petThumb(info.pet)}" alt=""><div><b>${pet}在${info.trip.name}</b><div class="pbar"><span style="width:${Math.round(info.t * 100)}%"></span></div>
      <small>${info.done ? '回來了' : `還要 ${fmtLeft(info.leftMs)}`}</small></div>${info.done ? '<button class="btn px">打開行李</button>' : ''}`;
    d.querySelector('button')?.addEventListener('click', () => {
      const r = EX.comeBack(st, hooks); if (!r) return;
      save(); render();
      const items = {}; for (const k of r.got) items[k] = (items[k] || 0) + 1;
      reward(`${(r.pet && st.owned[r.pet] ? nameOf(r.pet) : '') || ''}回來了`, { sub: `從${r.trip.name}帶回`, coins: r.coins, items, fresh: r.first });
    });
    box.appendChild(d);
  } else {
    const pets = EX.travelers(st), bentos = EX.bentos(st);
    if (!pets.includes(tripPet)) tripPet = pets[0] || null;
    if (!bentos.includes(tripBento)) tripBento = bentos[0] || null;
    // 誰去、帶什麼便當：都用圖示按鈕選，不用原生下拉
    const pick = document.createElement('div');
    pick.className = 'trip-pick';
    const row = (label, items, cur, empty, onPick) => {
      const r = document.createElement('div'); r.className = 'tp-row';
      r.innerHTML = `<span class="tp-l">${label}</span>`;
      const g = document.createElement('div'); g.className = 'tp-opts'; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label);
      if (!items.length) g.innerHTML = `<span class="tp-none">${empty}</span>`;
      for (const it of items) {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(it.id === cur)); b.title = it.name;
        b.innerHTML = `<img src="${it.img}" alt=""><span>${it.name}</span>`;
        b.addEventListener('click', () => { onPick(it.id); renderTrip(); });
        g.appendChild(b);
      }
      r.appendChild(g); pick.appendChild(r);
    };
    row('誰去', pets.map((id) => ({ id, name: nameOf(id), img: petThumb(id) })), tripPet, '要有第二隻長大的動物', (id) => { tripPet = id; });
    row('便當', bentos.map((k) => ({ id: k, name: `${ITEMS[k].name}×${st.inv[k]}`, img: icon(k) })), tripBento, '沒有料理<button class="btn px sm" data-go="kitchen">去廚房煮</button>', (k) => { tripBento = k; });
    pick.querySelector('[data-go]')?.addEventListener('click', () => goTab('kitchen'));
    if (tripPet && EX.TRIP_PERK[tripPet]) pick.insertAdjacentHTML('beforeend', `<p class="tp-perk">${EX.TRIP_PERK[tripPet].text}</p>`);
    box.appendChild(pick);
  }
  const ul = document.createElement('ul'); ul.className = 'list trips';
  for (const t of EX.TRIPS) {
    const got = t.pool.filter((k) => e.found[`sv_${k}`]).length;
    const c = EX.canGo(st, t.id, tripPet);
    const li = document.createElement('li');
    const hrs = EX.tripHours(st, t, tripPet);
    li.innerHTML = `<img src="${icon(`sv_${t.pool[0]}`)}" alt=""><div><b>${t.name}</b><small>${fmtLeft(hrs * 3600000)}　收藏 ${got}/${t.pool.length}</small></div><div class="acts"><button class="main"${c.ok ? '' : ' disabled'} title="${esc(c.why || '')}">${WD.level(st) < t.lv ? `${ic('lock', 's')}牧場等級 ${t.lv}` : '出發'}</button></div>`;
    li.querySelector('button').addEventListener('click', () => { const r = EX.go(st, t.id, tripPet, tripBento); if (!r.ok) return toast(r.why); save(); render(); toast(`${nameOf(tripPet)}出發去${t.name}了`); });
    ul.appendChild(li);
  }
  box.appendChild(ul);
}
// 收藏：寶石、紀念品，沒拿到的是剪影
// ---------- 原石：放在樹墩上，槌子敲三下，裂開跳出寶石 ----------
const GEM_KINDS = ['rough_s', 'rough_l', 'orebox'];
const GEM_GLOW = { 1: '#C9D2DC', 2: '#7FD3F2', 3: '#C894F5', 4: '#FFD45A' };
let gemKind = null, gemBusy = false, gemShow = false;   // gemShow：寶石還浮在上面，下一顆石頭先別放上來
function renderGem() {
  const have = GEM_KINDS.filter((k) => st.inv[k] > 0);
  if (!have.includes(gemKind)) gemKind = have[0] || null;
  // 敲完最後一顆：等寶石的動畫播完才換成「沒有原石」，畫面只留那一塊（不留上一次的結果）
  const none = !have.length && !gemBusy && !gemShow;
  $('gem-empty').hidden = !none;
  for (const id of ['gem-stage', 'gem-pick', 'gem-hit', 'gem-out']) $(id).hidden = none;
  if (none) $('gem-out').textContent = '';
  const pick = $('gem-pick');
  pick.innerHTML = have.map((k) => `<button role="radio" aria-checked="${k === gemKind}" data-k="${k}"><img src="${icon(k)}" alt="">${ITEMS[k].name}<b>×${st.inv[k]}</b></button>`).join('');
  for (const b of pick.children) b.addEventListener('click', () => { if (gemBusy) return; gemKind = b.dataset.k; $('gem-out').textContent = ''; renderGem(); });
  if (!gemBusy && !gemShow) {
    const img = $('gem-rock').querySelector('img');
    if (gemKind) { img.src = icon(gemKind); img.hidden = false; } else img.hidden = true;
  }
  const hit = $('gem-hit');
  hit.textContent = gemKind === 'orebox' ? '打開' : '敲開';
  hit.disabled = gemBusy || gemShow || !gemKind;
  if (st.inv.charm > 0 && gemKind && gemKind !== 'orebox') hit.textContent += `（幸運符 ×${st.inv.charm}）`;
}
function gemHit() {
  if (gemBusy || gemShow || !gemKind || !(st.inv[gemKind] > 0)) return;
  const kind = gemKind;
  const res = kind === 'orebox' ? EX.openBox(st) : [EX.crack(st, kind)].filter(Boolean);
  if (!res?.length) return;
  save();   // 先存：動畫播到一半關掉小視窗也不會少
  gemBusy = gemShow = true; $('gem-hit').disabled = true; $('gem-out').textContent = '';
  const done = () => {
    gemBusy = false;
    $('gem-out').innerHTML = res.map((r) => `<span class="t${ITEMS[r.gem].tier}"><b>${ITEMS[r.gem].name}</b><small>${ITEMS[r.gem].desc}${r.first ? '・新發現' : ''}</small></span>`).join('');
    render();
  };
  gemAnim(kind, res, done);
}
function gemAnim(kind, res, done) {
  const stage = $('gem-stage'), rockBtn = $('gem-rock'), rock = rockBtn.querySelector('img'), ham = $('gem-hammer'), glow = $('gem-glow');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hits = reduce ? 1 : 3, gap = reduce ? 120 : 380;
  // 槌子：抬起 → 敲下去，連三下；每一下石頭震一下、噴火花、裂痕變長
  ham.animate(Array.from({ length: hits }, () => [{ rotate: '30deg' }, { rotate: '42deg' }, { rotate: '-12deg' }, { rotate: '30deg' }]).flat().map((k, i, a) => ({ ...k, offset: i / (a.length - 1) })),
    { duration: gap * hits, easing: 'linear' });
  // 裂縫：照石頭圖片原本的像素畫（不是向量線），只畫在石頭上；暗色的縫＋右下一排亮邊，一下比一下長、多分岔
  const crack = pixelCrack(rock, hits);
  if (crack) rockBtn.appendChild(crack.cv);
  for (let h = 0; h < hits; h++) {
    setTimeout(() => {
      rock.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(-3px,2px) scale(1.06,.92)' }, { transform: 'translate(3px,0) scale(.98,1.03)' }, { transform: 'translate(0,0) scale(1)' }], { duration: 220 });
      crack?.cv.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(-3px,2px) scale(1.06,.92)' }, { transform: 'translate(3px,0) scale(.98,1.03)' }, { transform: 'translate(0,0) scale(1)' }], { duration: 220 });
      crack?.draw(h);
      gemSparks(stage, 8);
    }, gap * h + gap * 0.62);
  }
  // 最後一下：石頭裂成兩半往兩邊掉，寶石跳出來
  setTimeout(() => {
    crack?.cv.remove();
    const R = rockBtn.getBoundingClientRect(), S = stage.getBoundingClientRect();
    for (const side of [-1, 1]) {
      const half = document.createElement('img'); half.src = rock.src; half.className = 'gem-half'; half.alt = '';
      Object.assign(half.style, { left: `${R.left - S.left}px`, top: `${R.top - S.top}px`, width: `${R.width}px`, height: `${R.height}px`, clipPath: side < 0 ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)' });
      stage.appendChild(half);
      half.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${side * 34}px,-10px) rotate(${side * 18}deg)`, opacity: 1, offset: 0.35 }, { transform: `translate(${side * 52}px,46px) rotate(${side * 40}deg)`, opacity: 0 }],
        { duration: reduce ? 200 : 650, easing: 'cubic-bezier(.3,.6,.6,1)', fill: 'forwards' }).finished.then(() => half.remove()).catch(() => half.remove());
    }
    rock.hidden = true;
    const top = Math.max(...res.map((r) => ITEMS[r.gem].tier));
    glow.style.setProperty('--c', GEM_GLOW[top]);
    glow.animate([{ opacity: 0, transform: 'scale(.3) rotate(0)' }, { opacity: 1, transform: 'scale(1) rotate(40deg)', offset: 0.3 }, { opacity: top >= 3 ? 0.9 : 0.6, transform: 'scale(1.1) rotate(120deg)' }], { duration: 1600, fill: 'forwards' });
    gemSparks(stage, top >= 3 ? 22 : 12, GEM_GLOW[top]);
    const gems = res.map((r, i) => {
      const g = document.createElement('img'); g.className = 'gem-pop'; g.src = icon(r.gem); g.alt = ITEMS[r.gem].name;
      stage.appendChild(g);
      const dx = (i - (res.length - 1) / 2) * 56;
      g.animate([{ transform: `translate(${dx * 0.2}px,30px) scale(.2)`, opacity: 0 }, { transform: `translate(${dx}px,-36px) scale(1.35)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px,-22px) scale(1)`, opacity: 1 }],
        { duration: reduce ? 200 : 720, delay: i * 90, easing: 'cubic-bezier(.2,1.4,.5,1)', fill: 'forwards' });
      return g;
    });
    setTimeout(done, reduce ? 250 : 800);
    // 停一下再收掉，換下一顆石頭
    setTimeout(() => {
      for (const g of gems) g.animate([{ opacity: 1 }, { opacity: 0, transform: g.style.transform }], { duration: 250, fill: 'forwards' }).finished.then(() => g.remove()).catch(() => g.remove());
      glow.animate([{ opacity: getComputedStyle(glow).opacity }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      gemShow = false; if (exMode === 'gem' && tab === 'explore') renderGem();
      rock.hidden = !gemKind; if (gemKind) { rock.src = icon(gemKind); rock.animate([{ transform: 'translateY(-18px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 260, easing: 'ease-out' }); }
    }, reduce ? 900 : 2200);
  }, gap * hits);
}
// 像素裂縫：canvas 跟石頭圖片同解析度、疊在同位置；draw(h) 畫到第 h 下為止的裂縫
function pixelCrack(img, hits) {
  const W0 = img.naturalWidth, H0 = img.naturalHeight;
  if (!W0 || !H0) return null;
  const m = document.createElement('canvas'); m.width = W0; m.height = H0;
  const mg = m.getContext('2d'); mg.drawImage(img, 0, 0);
  let A; try { A = mg.getImageData(0, 0, W0, H0).data; } catch { return null; }
  // 圖片原本的解析度可能比畫面上細很多：裂縫畫在「畫面上約 3px 一格」的粗格子上，才會跟石頭的像素一樣粗
  const R = img.getBoundingClientRect(), P = img.parentElement.getBoundingClientRect();
  const c = Math.max(1, Math.round(W0 / R.width * 3)), w = Math.ceil(W0 / c), h = Math.ceil(H0 / c);
  const solid = (x, y) => { const px = Math.min(W0 - 1, x * c + (c >> 1)), py = Math.min(H0 - 1, y * c + (c >> 1)); return x >= 0 && y >= 0 && x < w && y < h && A[(py * W0 + px) * 4 + 3] > 200; };
  let x0 = Math.round(w * 0.56), y0 = 0; while (y0 < h && !solid(x0, y0)) y0++;
  y0 += 1;
  const walk = (x, y, dir, len) => {
    const pts = []; let dx = dir;
    for (let i = 0; i < len; i++) {
      // 鋸齒：大多斜著走，常換方向
      if (Math.random() < 0.45 || dx === 0) dx = Math.random() < 0.5 ? -1 : 1;
      if (Math.random() < 0.75) x += dx; y += 1;
      if (!solid(x, y) || !solid(x + 1, y + 1)) break;
      pts.push([x, y]);
    }
    return pts;
  };
  const bodyH = (() => { let y = h - 1; while (y > 0 && !solid(x0, y)) y--; return y - y0; })();
  const main = walk(x0, y0, 0, Math.max(4, bodyH - 1));
  const segs = [];
  for (let k = 0; k < hits; k++) {
    const part = main.slice(Math.floor(main.length * k / hits), Math.floor(main.length * (k + 1) / hits));
    const extra = [];
    if (part.length) { const [bx, by] = part[Math.floor(part.length / 2)]; extra.push(...walk(bx, by, k % 2 ? -1 : 1, Math.max(2, Math.round(bodyH * (0.2 + 0.12 * k))))); }
    segs.push([...part, ...extra]);
  }
  const cv = document.createElement('canvas'); cv.width = W0; cv.height = H0; cv.className = 'gem-crackpx';
  Object.assign(cv.style, { left: `${R.left - P.left}px`, top: `${R.top - P.top}px`, width: `${R.width}px`, height: `${R.height}px` });
  const g = cv.getContext('2d');
  // 縫的顏色用石頭自己最暗的顏色，看起來才像同一張圖
  let dk = [43, 33, 51], dl = 1e9;
  for (let i = 0; i < A.length; i += 16) if (A[i + 3] > 200) { const L = A[i] + A[i + 1] + A[i + 2]; if (L < dl) { dl = L; dk = [A[i], A[i + 1], A[i + 2]]; } }
  const DARK = `rgb(${dk.join(',')})`;
  const dot = (x, y, col) => { g.fillStyle = col; g.fillRect(x * c, y * c, c, c); };
  const draw = (k) => {
    const pts = segs[k] || [], on = new Set(segs.slice(0, k + 1).flat().map(([x, y]) => x + ',' + y));
    for (const [x, y] of pts) if (solid(x + 1, y) && !on.has(x + 1 + ',' + y)) dot(x + 1, y, 'rgba(255,255,255,.22)');   // 右邊一格亮邊
    for (const [x, y] of pts) dot(x, y, DARK);
    if (k === hits - 1) for (const sg of segs) for (const [x, y] of sg) if (solid(x - 1, y) && Math.random() < 0.35) dot(x - 1, y, DARK);   // 最後一下裂得更開
  };
  return { cv, draw };
}
function gemSparks(stage, n, color = '#FFF3B0') {
  const R = $('gem-rock').getBoundingClientRect(), S = stage.getBoundingClientRect();
  const cx = R.left - S.left + R.width / 2, cy = R.top - S.top + R.height * 0.35;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'); s.className = 'gem-spark'; s.style.background = color; s.style.left = `${cx}px`; s.style.top = `${cy}px`;
    stage.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 38;
    s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 10}px) scale(.4)`, opacity: 0 }],
      { duration: 380 + Math.random() * 260, easing: 'ease-out', fill: 'forwards' }).finished.then(() => s.remove()).catch(() => s.remove());
  }
}
$('gem-hit').addEventListener('click', gemHit);
$('gem-rock').addEventListener('click', gemHit);

function renderBook(cat) {
  const box = $('ex-book'), e = EX.ensure(st);
  const sect = (title, keys) => {
    const n = keys.filter((k) => e.found[k]).length;
    let h = title ? `<h3>${title}<small>${n} / ${keys.length}</small></h3>` : '';
    h += '<div class="book">';
    for (const k of keys) { const f = e.found[k], can = f && !k.startsWith('sv_'); h += `<div class="cell${f ? '' : ' no'}${can ? ' share' : ''}"${can ? ` data-share="${k}" role="button" tabindex="0"` : ''} title="${f ? esc(ITEMS[k].name) + (can ? '（做成分享圖）' : '') : esc(ITEMS[k].desc || '？')}"><img src="${icon(k)}" alt="">${f ? `<small>${ITEMS[k].name}</small>` : ''}</div>`; }
    return h + '</div>';
  };
  box.innerHTML = cat.groups ? cat.groups.map(([t, keys]) => sect(t, keys)).join('') : sect('', cat.keys);
  for (const c of box.querySelectorAll('[data-share]')) {
    const k = c.dataset.share, go = () => share(() => globalThis.WEBPET_SHARE.find(st, atlas, k), `挖到-${ITEMS[k].name}`, `在網頁上挖到${ITEMS[k].name}！`);
    c.addEventListener('click', go); c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
  }
}
// 縮圖：照這隻的階段（寶寶）和花色挑；沒養的動物用成年的
function petThumb(id, stage) {
  const p = st?.owned?.[id], baby = (stage || p?.stage) === 'baby';
  const unit = baby && atlas?.units?.[id + '_baby'] ? id + '_baby' : id;
  const cols = atlas?.units?.[unit]?.colours;
  const c = cols && p?.colour && cols.includes(p.colour) ? `@${p.colour}` : '';
  return `sprites/thumbs/${unit}${c}.png`;
}

// ---------- 成就 ----------
// 還沒拿到、要累積次數的成就：從條件讀出「現在幾 / 要幾」
function achProg(a) {
  const src = String(a.test);
  let m = src.match(/s\.(\w+) >= (\d+)/);
  if (m && !/st\./.test(src)) return +m[2] > 1 ? [Math.floor(st.stats[m[1]] || 0), +m[2]] : null;
  if (/WEBPET_FISH\)\.length/.test(src)) return [Object.keys(st.fish?.dex || {}).length, Object.keys(globalThis.WEBPET_FISH).length];
  m = src.match(/>= (\d+)/); if (!m || +m[1] < 2) return null;
  const n = +m[1];
  if (/owned/.test(src)) return [Object.keys(st.owned).length, n];
  if (/dex/.test(src)) return [Object.keys(st.fish?.dex || {}).length, n];
  if (/tankup/.test(src)) return [st.inv?.tankup || 0, n];
  if (/tank/.test(src)) return [(st.fish?.tank || []).length, n];
  return null;
}
function renderAch() {
  const got = st.ach || {};
  const n = ACH.filter((a) => got[a.id]).length;
  $('ach-count').textContent = `${n} / ${ACH.length}`;
  $('ach-bar').style.width = `${(n / ACH.length) * 100}%`;
  const box = $('ach');
  box.innerHTML = '';
  // 分類：照顧、在網頁上、牧場、釣魚和魚缸、專注
  const CAT = (id) => /^(first_pet|pet_|first_feed|feed_|fav_|first_bath|clean_|grow_)/.test(id) ? 0
    : /^(throw|hide|platform|pounce|drink|watch|night|hour|fetch|race|climb)/.test(id) ? 1
    : /^(adopt|rich|egg|milk|wool|harvest|cared|cook|forge|order)/.test(id) ? 2
    : /^(fish|dex|salmon|sea_|tank|fry|shiny)/.test(id) ? 3
    : /^(dig_|fossil|trip|crack)/.test(id) ? 4 : 5;
  const CN = ['照顧', '在網頁上', '牧場、料理', '釣魚、魚缸', '挖礦、旅行', '專注、每天'];
  let lastC = -1;
  for (const a of [...ACH].sort((x, y) => CAT(x.id) - CAT(y.id) || !!got[y.id] - !!got[x.id])) {
    if (CAT(a.id) !== lastC) {
      lastC = CAT(a.id);
      const inC = ACH.filter((x) => CAT(x.id) === lastC);
      const h = document.createElement('li'); h.className = 'ach-h';
      h.innerHTML = `${CN[lastC]}<small>${inC.filter((x) => got[x.id]).length}/${inC.length}</small>`;
      box.appendChild(h);
    }
    const li = document.createElement('li');
    if (got[a.id]) li.className = 'got';
    const pr = got[a.id] ? null : achProg(a);
    li.innerHTML = `<span class="medal"><img src="${WEBPET_ACH_SRC(a.id, st.active)}" alt="">${got[a.id] ? '' : ic('lock', 's')}</span><div><b>${a.name}${got[a.id] ? '' : `<span class="ach-prize price">${COIN}${WEBPET_ACH_PRIZE(a)}</span>${Object.entries(a.gift || {}).map(([k, n]) => `<span class="ach-gift" title="${ITEMS[k]?.name} ×${n}"><img src="${icon(k)}" alt="${ITEMS[k]?.name}">${n > 1 ? `×${n}` : ''}</span>`).join('')}`}</b><small>${a.desc}</small>${pr ? `<span class="ach-p"><i style="width:${Math.min(100, (pr[0] / pr[1]) * 100)}%"></i></span><small class="ach-n">${Math.min(pr[0], pr[1])} / ${pr[1]}</small>` : ''}</div>`;
    if (got[a.id]) {
      li.tabIndex = 0; li.title = '做成分享圖'; li.setAttribute('role', 'button');
      const go = () => share(() => globalThis.WEBPET_SHARE.ach(st, atlas, a.id), `成就-${a.name}`, `和${nameOf(st.active)}一起解鎖了「${a.name}」`);
      li.addEventListener('click', go);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }
    box.appendChild(li);
  }
}

// ---------- 分享圖 ----------
let shareBlob = null, shareName = '', shareText = '';
// deco：這張卡能不能換裝飾（'all'＝背景、相框、貼紙；'frame'＝只有相框和貼紙）
let shareMake = null, shareDecoKind = '';
async function share(make, name, text, deco = '') {
  shareText = text || `我在網頁上養寵物：${name}`;
  shareMake = make; shareDecoKind = deco; shareName = name;
  try {
    await drawShare();
    $('share-modal').hidden = false;
    globalThis.WEBPET_SHARETO.mount($('share-to'), () => ({ blob: shareBlob, name: shareName, text: shareText }), toast);
    renderDeco();
    $('share-dl').focus();
  } catch (e) { toast('做圖失敗了，再試一次'); console.error(e); }
}
async function drawShare() {
  const cv = await shareMake(st.shareDeco || {});
  shareBlob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  $('share-img').src = URL.createObjectURL(shareBlob);
}
// 裝飾面板：背景（風景）、相框顏色、貼紙（可以多選）
function renderDeco() {
  const box = $('share-deco'), SH = globalThis.WEBPET_SHARE;
  box.hidden = !shareDecoKind;
  if (!shareDecoKind) return;
  ST.shareOwn(st);
  const d = st.shareDeco = { bg: 'meadow', frame: 'ink', stickers: [], ...(st.shareDeco || {}) };
  const row = (label, items) => `<div class="dc-row"><span>${label}</span><div>${items}</div></div>`;
  const lk = (kind, k) => (ST.ownsDeco(st, kind, k) ? '' : ` class="dc-lock" data-kind="${kind}" data-k="${k}"`);
  let h = '';
  if (shareDecoKind === 'all') h += row('背景', Object.entries(SH.BGS).map(([k, [n]]) => `<button data-bg="${k}" aria-pressed="${d.bg === k}" title="${n}"${lk('bg', k)}>${k === 'meadow' ? '<i class="dc-sky"></i>' : `<img src="sprites/share/bg_${k}.png" alt="">`}</button>`).join(''));
  h += row('相框', Object.entries(SH.FRAMES).map(([k, [n, out, inner]]) => `<button data-fr="${k}" aria-pressed="${d.frame === k}" title="${n}"${lk('frame', k)}><i class="dc-sw" style="background:${out};box-shadow:inset 0 0 0 3px ${inner || out}"></i></button>`).join(''));
  h += row('貼紙', SH.STICKERS.map((k) => `<button data-st="${k}" aria-pressed="${d.stickers.includes(k)}"${lk('st', k)}><img src="sprites/share/st_${k}.png" alt=""></button>`).join(''));
  box.innerHTML = h;
  const redo = async () => { save(); renderDeco(); try { await drawShare(); } catch (e) { console.error(e); } };
  // 還沒解鎖的：點了先看套上去的樣子，再決定要不要買
  for (const b of box.querySelectorAll('.dc-lock')) b.addEventListener('click', (e) => { e.stopImmediatePropagation(); buyDecoSheet(b.dataset.kind, b.dataset.k, b.title || ''); }, true);
  for (const b of box.querySelectorAll('[data-bg]')) b.addEventListener('click', () => { d.bg = b.dataset.bg; redo(); });
  for (const b of box.querySelectorAll('[data-fr]')) b.addEventListener('click', () => { d.frame = b.dataset.fr; redo(); });
  for (const b of box.querySelectorAll('[data-st]')) b.addEventListener('click', () => { const k = b.dataset.st, i = d.stickers.indexOf(k); if (i >= 0) d.stickers.splice(i, 1); else if (d.stickers.length < 6) d.stickers.push(k); redo(); });
}
document.documentElement.style.setProperty('--wp-lock', TH.icon('lock'));   // 裝飾面板上的小鎖頭
// 換成還沒解鎖的花色：先看樣子，第一次免費，之後要小魚乾
function colourSheet(id, k, name) {
  const p = st.owned[id], free = ST.colourInfo(p).colourFree, price = free ? 0 : ST.COLOUR_PRICE;
  const unit = p.stage === 'baby' && atlas.units[id + '_baby'] ? id + '_baby' : id;
  const el = sheet(`<div class="iv-head"><img src="sprites/thumbs/${unit}@${k}.png" alt=""><div><b>${nameOf(id)}換成${name}</b><small>${free ? '第一次換花色免費' : ''}</small></div></div>
    <button class="btn px primary sheet-act">${free ? '換' : `解鎖 <span class="price">${COIN}${price}</span>`}</button>`);
  const b = el.querySelector('.sheet-act');
  lock(b, st.coins < price, `還差 ${price - st.coins} 小魚乾`);
  b.addEventListener('click', () => {
    if (!ST.buyColour(st, id, k)) return;
    p.colour = k; el.close(); save(); render(); toast(`${nameOf(id)}換成${name}了`);
  });
}
async function buyDecoSheet(kind, k, name) {
  const SH = globalThis.WEBPET_SHARE, d = st.shareDeco, price = ST.DECO_PRICE[kind];
  const label = { bg: '背景', frame: '相框', st: '貼紙' }[kind];
  const nm = name || (kind === 'bg' ? SH.BGS[k]?.[0] : kind === 'frame' ? SH.FRAMES[k]?.[0] : '');
  const tryD = { ...d, stickers: [...d.stickers] };
  if (kind === 'bg') tryD.bg = k; else if (kind === 'frame') tryD.frame = k; else if (!tryD.stickers.includes(k)) tryD.stickers = [...tryD.stickers.slice(0, 5), k];
  let src = '';
  try { const cv = await shareMake(tryD); src = cv.toDataURL('image/png'); } catch { /* 看不到預覽也可以買 */ }
  const el = sheet(`<div class="iv-head"><div><b>解鎖${label}${nm ? `「${nm}」` : ''}</b></div></div>${src ? `<img class="dc-try" src="${src}" alt="套上去的樣子">` : ''}
    <button class="btn px primary sheet-act">解鎖 <span class="price">${COIN}${price}</span></button>`);
  const b = el.querySelector('.sheet-act');
  lock(b, st.coins < price, `還差 ${price - st.coins} 小魚乾`);
  b.addEventListener('click', async () => {
    if (!ST.buyDeco(st, kind, k)) return;
    if (kind === 'bg') d.bg = k; else if (kind === 'frame') d.frame = k; else if (!d.stickers.includes(k) && d.stickers.length < 6) d.stickers.push(k);
    el.close(); save(); render(); renderDeco(); toast(`解鎖了${label}${nm ? `「${nm}」` : ''}`);
    try { await drawShare(); } catch (e) { console.error(e); }
  });
}
// 推薦給朋友：全家福（只有一隻就用寵物卡）＋邀請文字；上架後才有「給個評價」
$('invite').addEventListener('click', () => {
  const many = Object.keys(st.owned).length > 1;
  share((d) => (many ? globalThis.WEBPET_SHARE.family(st, atlas, d) : globalThis.WEBPET_SHARE.pet(st, atlas, st.active, d)), '推薦', `推薦你裝「點點生活」：像素小動物住在你瀏覽的網頁上，可以養、釣魚、挖礦`, 'all');
});
if (globalThis.WEBPET_LINKS?.store) { $('rate').hidden = false; $('rate').href = `${globalThis.WEBPET_LINKS.store}/reviews`; }
// 拍照：截下目前分頁，裁出寵物附近，做成拍立得
$('card-photo').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const w = tab?.id != null ? await chrome.tabs.sendMessage(tab.id, { type: 'where' }).catch(() => null) : null;
    if (!w) return toast('這個分頁上看不到寵物，先到有寵物的網頁');
    const shot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = shot; });
    const k = img.naturalWidth / w.vw;   // 截圖像素 / CSS 像素
    const bw = Math.min(w.vw, Math.max(w.w * 5, 480)), bh = Math.min(w.vh, bw * 0.75);
    const cx = Math.max(bw / 2, Math.min(w.vw - bw / 2, w.x)), cy = Math.max(bh / 2, Math.min(w.vh - bh / 2, w.foot - w.h * 0.6 - bh * 0.1));
    const box = { x: (cx - bw / 2) * k, y: (cy - bh / 2) * k, w: bw * k, h: bh * k };
    share((d) => globalThis.WEBPET_SHARE.photo(st, shot, box, d), `拍照-${nameOf(st.active)}`, `${nameOf(st.active)}跑到我的網頁上了`, 'frame');
  } catch { toast('瀏覽器內建頁面不能拍'); }
});
$('card-share').addEventListener('click', () => {
  const id = V(), sp = CATALOG[id]?.name || '', nm = nameOf(id);
  share((d) => globalThis.WEBPET_SHARE.pet(st, atlas, id, d), `我的${nm}`, nm !== sp ? `我在網頁上養了一隻${sp}，叫「${nm}」` : `我在網頁上養了一隻${sp}`, 'all');
});
$('share-close').addEventListener('click', () => { $('share-modal').hidden = true; });
$('share-modal').addEventListener('click', (e) => { if (e.target.id === 'share-modal') $('share-modal').hidden = true; });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('share-modal').hidden) $('share-modal').hidden = true; });
$('share-dl').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(shareBlob); a.download = `點點生活-${shareName}.png`;
  a.click();
});
$('share-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': shareBlob })]); toast('複製好了'); }
  catch { toast('這個瀏覽器不能複製圖片，請用下載'); }
});

// ---------- 設定 ----------
function renderSettings() {
  for (const b of document.querySelectorAll('#size button')) b.setAttribute('aria-checked', String(b.dataset.size === settings.size));
  for (const b of document.querySelectorAll('#who button')) b.setAttribute('aria-checked', String(b.dataset.who === (settings.who || 'other')));
  for (const b of document.querySelectorAll('#talk button')) b.setAttribute('aria-checked', String(b.dataset.talk === (settings.talk || 'normal')));
  for (const k of ['enabled', 'pageAware', 'mischief']) $(k).checked = !!settings[k];
  $('site-row').hidden = !siteHost;
  $('site-name').textContent = siteHost;
  $('site-on').checked = !(settings.blocked || []).includes(siteHost);
}
for (const b of document.querySelectorAll('#size button')) {
  b.addEventListener('click', () => { settings.size = b.dataset.size; saveSettings(); renderSettings(); });
}
for (const b of document.querySelectorAll('#who button')) {
  b.addEventListener('click', () => { settings.who = b.dataset.who; saveSettings(); renderSettings(); });
}
for (const b of document.querySelectorAll('#talk button')) {
  b.addEventListener('click', () => { settings.talk = b.dataset.talk; saveSettings(); renderSettings(); });
}
for (const k of ['enabled', 'pageAware', 'mischief']) {
  $(k).addEventListener('change', (e) => { settings[k] = e.target.checked; saveSettings(); });
}
// 個別網站不顯示
let siteHost = '';
chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => {
  try { const u = new URL(t?.url || ''); if (/^https?:$/.test(u.protocol)) siteHost = u.hostname; } catch {}
  renderSettings();
});
$('site-on').addEventListener('change', (e) => {
  const list = new Set(settings.blocked || []);
  if (e.target.checked) list.delete(siteHost); else list.add(siteHost);
  settings.blocked = [...list];
  saveSettings();
});

// 別處（網頁上的寵物、背景番茄鐘）改了存檔就重畫
chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'local' && ch[ST.KEY]?.newValue && ch[ST.KEY].newValue._w !== 'popup') {
    const before = st?.coins;
    st = ST.incoming(st, ch[ST.KEY].newValue).s;   // 記下這份是最新的，之後寫回才知道有沒有被別處改過
    if (before !== undefined && st.coins > before) bumpCoins();
    renderSoon();
  }
  if (area === 'sync' && ch.webpet_settings?.newValue) { settings = { ...WEBPET_DEFAULTS, ...ch.webpet_settings.newValue }; $('enabled').checked = !!settings.enabled; if (st) render(); }
});
document.addEventListener('keydown', (e) => {
});

load();
