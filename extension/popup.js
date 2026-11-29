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
const SWATCH = { grey: '#a89a94', brown: '#a07656', orange: '#e8954f', black: '#3a3440', white: '#e6ecf3', blue: '#8f95a6', lilac: '#c4aeb4', cream: '#e8cfa6' };
const BLURB = { cat_grey: '愛撒嬌，偶爾送你小禮物', shiba: '有點固執，愛玩球', capy: '超級放鬆，最愛泡湯' };
const TH = globalThis.WEBPET_THEME;
const $ = (id) => document.getElementById(id);
document.head.insertAdjacentHTML('beforeend', `<style>${TH.css(':root')} :root { --ic-check: ${TH.icon('check')}; }</style>`);
// 像素圖示：<i class="ic" data-ic="paw"> 或 ic('paw')
function paintIcons(el = document) { for (const e of el.querySelectorAll('[data-ic]')) e.style.setProperty('--ic', TH.icon(e.dataset.ic)); }
const ic = (name, cls = '') => `<i class="ic ${cls}" style='--ic:${TH.icon(name)}'></i>`;
paintIcons();
// 畫布用整數倍的裝置像素，像素才方正
const DPR = Math.max(1, Math.round(window.devicePixelRatio || 1));
function sizeCanvas(cv, w, h) { cv.width = w * DPR; cv.height = h * DPR; cv.style.width = `${w}px`; cv.style.height = `${h}px`; return cv; }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (item) => `sprites/items/${item === 'kibble' ? 'bowl' : item}.png`;
const COIN = '<img src="sprites/items/coin.png" alt="小魚乾">';
const FILTERS = [['all', '全部'], ['seed', '種子'], ['food', '食物'], ['toy', '玩具'], ['home', '小窩'], ['tool', '釣魚']];
const WD = globalThis.WEBPET_WORLD;
let craftMode = 'cook', pickPlot = null;
let shopFilter = 'all';

let atlas = { units: {}, anims: [] };
let settings = { ...DEFAULTS };
let st = null;
let hidden = 0;
let tab = 'pets';

function save() { st._w = 'popup'; return ST.save(st, true); }
function saveSettings() { chrome.storage.sync.set({ webpet_settings: settings }); }

const hooks = {
  coins: () => bumpCoins(),
  achievement: (a) => toast(`解鎖成就「${a.name}」 +${EARN.achievement}`),
  grew: (id) => toast(`${CATALOG[id].name}長大了！ +${EARN.grow}`),
  hatched: (n) => toast(`孵出${n > 1 ? ` ${n} 隻` : '一隻'}小雞了！`),
};

let toastT = 0;
function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.appendChild(el);
  clearTimeout(toastT);
  toastT = setTimeout(() => el.remove(), 2200);
}
function bumpCoins() {
  const c = document.querySelector('.coins');
  c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
}

async function load() {
  try { atlas = await (await fetch('sprites/atlas.json')).json(); } catch { /* 還沒建置 */ }
  const s = await chrome.storage.sync.get('webpet_settings');
  settings = { ...DEFAULTS, ...(s.webpet_settings || {}) };
  const l = await chrome.storage.local.get('webpet_hidden');
  hidden = l.webpet_hidden || 0;
  st = await ST.load();
  ST.decay(st);
  ST.tickEggs(st, hooks);
  ST.tankDaily(st, hooks);
  const bonus = ST.checkin(st, hooks);
  save();
  render();
  if (bonus) toast(`今日簽到 +${bonus} 小魚乾`);
}

function render() {
  $('coins').textContent = st.coins;
  $('streak').textContent = st.checkin.streak > 1 ? `連續 ${st.checkin.streak} 天` : '';
  const none = !st.active;
  $('onboard').hidden = !none;
  $('main').hidden = none;
  if (none) return renderOnboard();
  renderCard();
  renderPanel();
}

function renderPanel() {
  if (tab !== 'fish') stopTank();
  ({ pets: renderPets, shop: renderShop, bag: renderBag, farm: renderFarm, craft: renderCraft, fish: renderFish, focus: renderFocus, ach: renderAch, settings: renderSettings })[tab]();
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
    img.src = `sprites/thumbs/${id}.png`;
    return;
  }
  img.src = src;
  const row = atlas.anims.indexOf(p?.sleeping ? 'sleeploop' : 'idle');
  const n = u.frames[atlas.anims[row]] || 1;
  // 每種動物照實際大小比例畫（倉鼠小、長頸鹿高）；寶寶用成年的倍率，才看得出長大
  const adultH = atlas.units[id]?.h || 36, real = globalThis.WEBPET_SIZE?.[id] || 36;
  const adultK = (cv.height * 0.86 * Math.sqrt(real / 80)) / adultH;
  let fit = null, f = 1, t = 0, last = performance.now();
  const tick = (now) => {
    t += now - last; last = now;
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
      }
      const { b, k, dx, dy } = fit;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, f * 68 + b.x0, row * 68 + b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1, dx, dy, Math.round((b.x1 - b.x0 + 1) * k), Math.round((b.y1 - b.y0 + 1) * k));
    }
    loops.set(cv, requestAnimationFrame(tick));
  };
  loops.set(cv, requestAnimationFrame(tick));
}

// ---------- 第一次：挑寶寶 ----------
function renderOnboard() {
  const box = $('starters');
  if (box.childElementCount) return;
  for (const id of globalThis.WEBPET_STARTERS) {
    const b = document.createElement('button');
    b.className = 'starter px';
    b.innerHTML = `<canvas aria-hidden="true"></canvas><b>${CATALOG[id].name}</b><small>${BLURB[id] || ''}</small><span class="btn px primary sm">就是牠</span>`;
    sizeCanvas(b.querySelector('canvas'), 96, 80);
    animate(b.querySelector('canvas'), id, ST.newPet(id), 96);
    b.addEventListener('click', () => {
      if (!ST.choose(st, id)) return;
      save(); render();
      toast(`${CATALOG[id].name}寶寶來到你家了！打開任何網頁就能看到牠`);
    });
    box.appendChild(b);
  }
}

// ---------- 寵物卡 ----------
function renderCard() {
  const id = st.active, p = ST.pet(st), spec = CATALOG[id];
  const hasColour = (atlas.units[id]?.colours || []).includes(p.colour) && spec.colours?.[p.colour];
  $('pet-name').textContent = p.nick || spec.name;
  $('colour-chip').hidden = !hasColour;
  if (hasColour) $('colour-chip').textContent = spec.colours[p.colour];
  const baby = p.stage === 'baby';
  $('stage-chip').textContent = baby ? '寶寶' : '成年';
  $('stage-chip').className = `chip${baby ? '' : ' adult'}`;
  const lv = ST.level(p), nx = ST.loveToNext(p);
  $('lv').textContent = `親密 ${lv}`;
  $('love-bar').style.width = `${Math.min(100, (nx.have / nx.need) * 100)}%`;
  $('love-next').textContent = nx.need > nx.have ? `再 ${Math.ceil(nx.need - nx.have)} 升級` : '';
  $('grow-row').hidden = !baby;
  if (baby) {
    const g = spec.grow || 300;
    $('grow-bar').style.width = `${Math.min(100, (p.growth / g) * 100)}%`;
    $('grow-next').textContent = `${Math.min(100, Math.floor((p.growth / g) * 100))}%`;
  }
  for (const k of ['hunger', 'clean', 'mood', 'energy']) {
    const v = Math.round(p.needs[k]), bar = $(`m-${k}`);
    bar.style.width = `${v}%`;
    bar.className = v >= 60 ? 'ok' : v >= 30 ? 'mid' : 'low';
    bar.parentElement.parentElement.classList.toggle('low', v < 30);
    bar.parentElement.parentElement.title = `${v}/100`;
  }
  const sk = globalThis.WEBPET_SKILLS?.[id];
  $('skill').hidden = !sk;
  if (sk) {
    $('skill').classList.toggle('later', baby);
    $('skill-name').textContent = baby ? `長大後會：${sk.name}` : `技能：${sk.name}`;
    $('skill-desc').textContent = sk.desc;
  }
  $('feed-icon').src = icon(spec.food);
  $('sleep-glyph').style.setProperty('--ic', TH.icon(p.sleeping ? 'sun' : 'moon'));
  $('sleep-label').textContent = p.sleeping ? '叫醒' : '睡覺';
  $('hide-label').textContent = hidden ? '叫回來' : '躲起來';
  const n = st.poops.length;
  const alerts = [];
  if (n) alerts.push(['poop', `地上有 ${n} 坨便便，到網頁上點一下就能掃掉`]);
  if (p.needs.hunger < 25) alerts.push(['bowl', '牠肚子餓了']);
  else if (p.needs.clean < 25) alerts.push(['drop', '身上髒髒的，幫牠洗個澡']);
  if (p.needs.energy < 20 && !p.sleeping) alerts.push(['moon', '牠好睏']);
  $('note').hidden = !alerts.length;
  $('note').innerHTML = alerts.map(([i, t]) => `<li>${ic(i, 'm')}${t}</li>`).join('');
  $('room-poops').innerHTML = '<img src="sprites/items/poop.png" alt="">'.repeat(Math.min(3, n));
  if (!$('foods').hidden) renderFoods();
  const sig = `${id}|${p.stage}|${p.colour}|${p.sleeping}`;
  if ($('preview').dataset.sig !== sig) { $('preview').dataset.sig = sig; sizeCanvas($('preview'), 240, 118); animate($('preview'), id, p, 118); }
}

function foodsFor() {
  const spec = CATALOG[st.active];
  const list = [spec.food];
  for (const [k, n] of Object.entries(st.inv)) if (n > 0 && ITEMS[k]?.kind === 'food' && k !== spec.food) list.push(k);
  return list;
}
function renderFoods() {
  const spec = CATALOG[st.active];
  const box = $('foods');
  box.innerHTML = '';
  for (const k of foodsFor()) {
    const b = document.createElement('button');
    const n = st.inv[k];
    b.innerHTML = `<img src="${icon(k)}" alt="">${ITEMS[k].name}${ITEMS[k].price ? ` <em>×${n}</em>` : ''}${spec.fav === k ? ' <span class="fav">最愛</span>' : ''}`;
    b.addEventListener('click', () => { care('feed', k); box.hidden = true; $('feed-btn').setAttribute('aria-expanded', 'false'); });
    box.appendChild(b);
  }
  if (box.childElementCount === 1) {
    const s = document.createElement('small');
    s.style.cssText = 'color:var(--muted);align-self:center';
    s.textContent = '商店買得到更好吃的';
    box.appendChild(s);
  }
}
$('feed-btn').addEventListener('click', () => {
  const box = $('foods');
  box.hidden = !box.hidden;
  $('feed-btn').setAttribute('aria-expanded', String(!box.hidden));
  if (!box.hidden) renderFoods();
});

// 照顧：先交給目前分頁上的寵物（牠會演動畫），沒有寵物的分頁就直接改存檔
async function toTab(msg) {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!t?.id) return false;
  try { await chrome.tabs.sendMessage(t.id, msg); return true; } catch { return false; }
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
    toast(r.fav ? '最愛的！吃得好開心' : '吃飽飽');
  } else if (action === 'bath') {
    n.clean = 100; n.mood = ST.clamp(n.mood - (CATALOG[st.active].hates?.includes('bath') ? 4 : -4));
    ST.bump(st, 'baths', 1, hooks); ST.earn(st, EARN.bath, 'bath', hooks); ST.grow(st, 4, hooks);
    toast('洗得香噴噴');
  } else if (action === 'sleep') {
    p.sleeping = !p.sleeping;
  }
  save(); render();
}
for (const b of document.querySelectorAll('[data-care]')) b.addEventListener('click', () => care(b.dataset.care));
$('hide-btn').addEventListener('click', async () => {
  if (!(await toTab({ type: 'toggle-hide' }))) toast('打開一般網頁才能叫牠躲起來');
});

// ---------- 分頁 ----------
function goTab(name) {
  tab = name;
  for (const o of document.querySelectorAll('[role="tab"]')) o.setAttribute('aria-selected', String(o.dataset.tab === tab));
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== `tab-${tab}`;
  renderPanel();
  // 切分頁時，若分頁列已經黏在上面，就捲回分頁開頭
  const bar = document.querySelector('.tabs');
  if (bar.getBoundingClientRect().top <= 0) window.scrollTo({ top: bar.offsetTop });
}
for (const t of document.querySelectorAll('[role="tab"]')) t.addEventListener('click', () => goTab(t.dataset.tab));
for (const b of document.querySelectorAll('[data-goto]')) b.addEventListener('click', () => goTab(b.dataset.goto));
$('open-settings').addEventListener('click', () => goTab('settings'));
for (const b of $('craft-seg').children) b.addEventListener('click', () => { craftMode = b.dataset.mode; renderCraft(); });
$('water-all').addEventListener('click', () => { const n = WD.water(st); save(); render(); toast(n ? `澆了 ${n} 塊田` : '沒有種東西的田'); });
setInterval(() => { if (st && (tab === 'farm')) renderFarm(); }, 30000); // 農場倒數
// 方向鍵切分頁
document.querySelector('.tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const all = [...document.querySelectorAll('[role="tab"]')];
  const i = all.findIndex((x) => x.dataset.tab === tab);
  const next = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
  goTab(next.dataset.tab); next.focus();
});

// ---------- 我的動物、領養 ----------
function petTile(id, p, extra) {
  const b = document.createElement('button');
  b.className = 'pet-tile px';
  b.innerHTML = `<canvas aria-hidden="true"></canvas><span>${CATALOG[id].name}</span>${extra || ''}`;
  sizeCanvas(b.querySelector('canvas'), 88, 58);
  animate(b.querySelector('canvas'), id, p, 58);
  return b;
}
function renderPets() {
  const own = $('owned');
  own.innerHTML = '';
  for (const [id, p] of Object.entries(st.owned)) {
    const b = petTile(id, p, `<small>${p.stage === 'baby' ? '寶寶' : '成年'}　${ic('heart', 's')}${ST.level(p)}</small>`);
    b.setAttribute('aria-pressed', String(id === st.active));
    b.addEventListener('click', () => {
      if (id === st.active) return;
      st.active = id; save(); render();
      toast(`換${CATALOG[id].name}出門`);
    });
    own.appendChild(b);
  }
  // 花色
  const spec = CATALOG[st.active], p = ST.pet(st);
  // 只列出真的有畫好的花色
  const built = atlas.units[st.active]?.colours || [];
  const cols = Object.entries(spec.colours || {}).filter(([k]) => built.includes(k));
  $('colours').hidden = cols.length < 2;
  if (cols.length >= 2) {
    const sw = $('swatches');
    sw.innerHTML = '';
    for (const [k, name] of cols) {
      const b = document.createElement('button');
      b.setAttribute('aria-pressed', String(k === p.colour));
      b.innerHTML = `<i style="background:${SWATCH[k] || '#ccc'}"></i>${name}`;
      b.addEventListener('click', () => { p.colour = k; save(); render(); });
      sw.appendChild(b);
    }
  }
  // 領養
  const ad = $('adopt');
  ad.innerHTML = '';
  const left = READY.filter((id) => !st.owned[id]);
  $('adopt-title').hidden = !left.length;
  for (const id of left) {
    const price = CATALOG[id].price;
    const poor = st.coins < price;
    const b = petTile(id, ST.newPet(id), `<small>${poor ? ic('lock', 's') : ''}${COIN}${price}</small>`);
    b.setAttribute('aria-label', `領養${CATALOG[id].name}，${price} 小魚乾`);
    if (globalThis.WEBPET_SKILLS?.[id]) b.title = `技能：${WEBPET_SKILLS[id].name}，${WEBPET_SKILLS[id].desc}`;
    if (poor) { b.classList.add('poor'); b.title = `還差 ${price - st.coins} 小魚乾。${b.title}`; }
    b.addEventListener('click', () => {
      if (!ST.adopt(st, id, hooks)) return toast(`小魚乾不夠，還差 ${price - st.coins}`);
      save(); render();
      toast(`領養了${CATALOG[id].name}寶寶！`);
    });
    ad.appendChild(b);
  }
}

// ---------- 商店 ----------
function renderShop() {
  renderOrders();
  renderSell();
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
  const spec = CATALOG[st.active];
  const box = $('shop');
  box.innerHTML = '';
  // 目前這隻最愛的排前面
  const list = SHOP.filter((k) => shopFilter === 'all' || ITEMS[k].kind === shopFilter)
    .sort((a, b) => (b === spec.fav) - (a === spec.fav));
  for (const k of list) {
    const it = ITEMS[k];
    const have = (st.inv[k] || 0) + (st.placed.some((x) => x.item === k) ? 1 : 0);
    const li = document.createElement('li');
    li.className = 'px';
    li.innerHTML = `<img src="${icon(k)}" alt=""><b>${it.name}</b><small>${it.desc}${have ? `　<span class="have">有 ${have}</span>` : ''}</small>
      ${spec.fav === k ? `<span class="tag">最愛</span>` : ''}<button class="btn px sm"><span class="price">${COIN}${it.price}</span></button>`;
    const btn = li.querySelector('button');
    const owned = it.once && have > 0;
    const locked = it.lv && WD.level(st) < it.lv;
    btn.disabled = owned || locked || st.coins < it.price;
    if (locked) btn.innerHTML = `${ic('lock', 's')}牧場等級 ${it.lv}`;
    else if (owned) btn.textContent = '已經有了';
    else if (st.coins < it.price) btn.title = `還差 ${it.price - st.coins} 小魚乾`;
    btn.setAttribute('aria-label', owned ? `${it.name}已經有了` : `用 ${it.price} 小魚乾買${it.name}`);
    btn.addEventListener('click', () => {
      if (!ST.buy(st, k)) return toast('小魚乾不夠');
      save(); render();
      toast(PLACEABLE[k] ? `買了${it.name}，到背包把它放到網頁上` : k === 'tank' ? '買了魚缸，到「釣魚」頁把魚放進去' : `買了${it.name}`);
    });
    box.appendChild(li);
  }
}

// ---------- 牧場等級（市集、農場、工坊上面都有） ----------
function renderRank() {
  const lv = WD.level(st), next = WD.nextLevelAt(st), rep = st.market?.rep || 0, prev = WD.LEVELS[lv - 1] || 0;
  for (const el of document.querySelectorAll('[data-rank]')) {
    el.innerHTML = `<b>牧場等級 ${lv}</b><div class="pbar"><span style="width:${next ? Math.min(100, ((rep - prev) / (next - prev)) * 100) : 100}%"></span></div><small>${next ? `名聲 ${rep} / ${next}` : `名聲 ${rep}`}</small>`;
  }
}

// ---------- 市集：訂單、賣 ----------
function renderOrders() {
  const ul = $('orders');
  ul.innerHTML = '';
  for (const o of WD.orders(st)) {
    const it = ITEMS[o.item], have = WD.haveFor(st, o), ok = have >= o.qty;
    const li = document.createElement('li');
    if (o.done) li.className = 'done';
    li.innerHTML = `<img src="${icon(o.item)}" alt=""><div><b>${o.who}要 ${o.item === 'fish' ? '魚' : it.name} ×${o.qty}</b>
      <small>${o.done ? '已經交了，謝謝！' : `<span class="${ok ? 'have' : 'lack'}">你有 ${have}</span>　獎勵 ${o.reward} 小魚乾、名聲 +${o.rep}`}</small></div>
      <div class="acts"></div>`;
    if (!o.done) {
      const b = document.createElement('button');
      b.className = 'btn px sm' + (ok ? ' primary' : '');
      b.textContent = '交貨'; b.disabled = !ok;
      b.addEventListener('click', () => {
        const r = WD.deliver(st, o.id, hooks); if (!r) return;
        save(); render(); toast(r.levelUp ? `交貨完成！牧場升到等級 ${r.levelUp}` : `交貨完成，+${r.reward} 小魚乾`);
      });
      li.querySelector('.acts').appendChild(b);
    }
    ul.appendChild(li);
  }
}
function renderSell() {
  const m = WD.market(st), ul = $('sell');
  const hotName = ITEMS[m.hot]?.name;
  $('market-note').textContent = `今天的熱門：${hotName}（1.5 倍）${ST.skill(st) === 'cart' ? '，小馬載貨再多 20%' : ''}`;
  ul.innerHTML = '';
  const keys = Object.keys(st.inv).filter((k) => st.inv[k] > 0 && ITEMS[k]?.sell).sort((a, b) => WD.priceOf(st, b) - WD.priceOf(st, a));
  $('sell-empty').hidden = keys.length > 0;
  for (const k of keys) {
    const it = ITEMS[k], n = st.inv[k], p = WD.priceOf(st, k), up = p > it.sell;
    const li = document.createElement('li');
    li.innerHTML = `<img src="${icon(k)}" alt=""><div><b>${it.name} ×${n}${k === m.hot ? '　<span class="rare r3">熱門</span>' : ''}</b><small>一個 ${p} 小魚乾${p !== it.sell ? `（平常 ${it.sell}，今天${up ? '漲' : '跌'}）` : ''}</small></div><div class="acts"></div>`;
    const acts = li.querySelector('.acts');
    const add = (label, q) => {
      const b = document.createElement('button'); b.innerHTML = label;
      b.addEventListener('click', () => { const got = WD.sell(st, k, q, hooks); if (got) { save(); render(); toast(`賣了 ${it.name} ×${q}，+${got} 小魚乾`); } });
      acts.appendChild(b);
    };
    add(`賣 1`, 1);
    if (n > 1) add(`全部`, n);
    acts.firstChild.className = 'main';
    ul.appendChild(li);
  }
}

// ---------- 農場 ----------
function fmtLeft(ms) { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} 時 ${m % 60} 分` : `${m} 分`; }
function renderFarm() {
  const box = $('plots');
  box.innerHTML = '';
  $('water-all').hidden = !st.gear?.can2;
  $('farm-stock').innerHTML = `<span><img src="${icon('fertilizer')}" alt="">肥料 ${st.inv.fertilizer || 0}</span><span><img src="${icon('seed_carrot')}" alt="">種子 ${Object.keys(st.inv).filter((k) => ITEMS[k]?.kind === 'seed').reduce((a, k) => a + st.inv[k], 0)}</span>`;
  st.farm.plots.forEach((_, i) => {
    const f = WD.plotInfo(st, i);
    const b = document.createElement('button');
    b.className = 'plot' + (f.empty ? ' empty' : '') + (f.wet ? ' wet' : '');
    if (f.empty) { b.innerHTML = `<small>空田</small>`; b.setAttribute('aria-label', `第 ${i + 1} 塊田：空的，點一下種東西`); }
    else {
      const src = f.stage === 3 ? icon(f.item) : 'sprites/items/leaf.png';
      const tag = f.ready ? '<span class="tag ready">收成</span>' : !f.wet ? '<span class="tag dry">乾了</span>' : '';
      b.innerHTML = `${f.fert ? '<span class="tag fert">肥</span>' : ''}${tag}<img class="s${f.stage}" src="${src}" alt=""><small>${f.ready ? ITEMS[f.item].name : !f.wet ? '要澆水' : fmtLeft(f.leftMs)}</small>`;
      b.setAttribute('aria-label', `第 ${i + 1} 塊田：${ITEMS[f.item].name}，${f.ready ? '可以收成' : f.wet ? `還要 ${fmtLeft(f.leftMs)}` : '乾了，要澆水'}`);
    }
    b.addEventListener('click', () => {
      const g = WD.plotInfo(st, i);
      if (g.empty) { pickPlot = i; return renderSeedPick(); }
      if (g.ready) { const r = WD.harvest(st, i, hooks); save(); render(); return toast(`收成 ${ITEMS[r.item].name} ×${r.n}`); }
      if (!g.wet) { WD.water(st, i); save(); render(); return toast(st.gear?.can2 ? '全部澆好了' : '澆好水了，濕 6 小時'); }
      if (!g.fert && (st.inv.fertilizer || 0) > 0) { WD.fertilize(st, i); save(); render(); return toast('撒了肥料，長快一半'); }
      toast(`還要 ${fmtLeft(g.leftMs)}`);
    });
    box.appendChild(b);
  });
  // 開墾新田
  const n = st.farm.plots.length;
  if (n < WD.PLOTS_MAX) {
    const need = WD.plotNeeds(n), b = document.createElement('button');
    b.className = 'plot buy';
    b.innerHTML = `${ic('plus')}<small>開墾</small><small><span class="price">${COIN}${WD.plotCost(n)}</span></small>${need ? `<small>${need.gear && !st.gear?.[need.gear] ? `要${ITEMS[need.gear].name}` : need.lv && WD.level(st) < need.lv ? `等級 ${need.lv}` : ''}</small>` : ''}`;
    b.addEventListener('click', () => { const r = WD.buyPlot(st, hooks); if (!r.ok) return toast(r.why); save(); render(); toast('開墾了一塊新田'); });
    box.appendChild(b);
  }
  if (pickPlot != null) renderSeedPick(); else $('seed-pick').hidden = true;
}
function renderSeedPick() {
  const box = $('seed-pick');
  const seeds = Object.keys(st.inv).filter((k) => st.inv[k] > 0 && ITEMS[k]?.kind === 'seed');
  box.hidden = false;
  box.innerHTML = `<b>種在第 ${pickPlot + 1} 塊田</b>`;
  if (!seeds.length) { box.innerHTML += '<small>沒有種子。市集買得到，倉鼠和馬來貘也會帶回來。</small>'; return; }
  for (const k of seeds) {
    const b = document.createElement('button');
    const c = WD.CROPS[ITEMS[k].crop];
    b.innerHTML = `<img src="${icon(k)}" alt="">${ITEMS[k].name} ×${st.inv[k]}　<small>${c.hours} 小時</small>`;
    b.addEventListener('click', () => { if (WD.plant(st, pickPlot, k)) { pickPlot = null; save(); render(); toast(`種下${ITEMS[k].name.replace('種子', '')}，記得澆水`); } });
    box.appendChild(b);
  }
}

// ---------- 工坊：烹飪、鍛造 ----------
function renderCraft() {
  for (const b of $('craft-seg').children) b.setAttribute('aria-checked', String(b.dataset.mode === craftMode));
  $('craft-hint').textContent = craftMode === 'cook'
    ? '料理可以餵動物（飽足、心情、成長大加），也很好賣、能交訂單。魚用水桶裡最小的。'
    : '樹枝（柴犬）加礦石（臘腸挖到）煉成鐵錠，再做成工具。工具做一次就一直有效。';
  const ul = $('recipes');
  ul.innerHTML = '';
  const list = craftMode === 'cook' ? WD.RECIPES : WD.FORGE;
  for (const r of list) {
    const it = ITEMS[r.id], c = WD.canMake(st, r);
    const lockedLv = (r.lv && WD.level(st) < r.lv) || (r.gear && !st.gear?.[r.gear]);
    const li = document.createElement('li');
    li.className = lockedLv ? 'locked' : c.done ? 'owned' : '';
    const needs = Object.entries(r.need).map(([k, n]) => `<span class="${(st.inv[k] || 0) >= n ? '' : 'lack'}"><img src="${icon(k)}" alt="">${ITEMS[k]?.name} ${st.inv[k] || 0}/${n}</span>`);
    if (r.fish) { const have = (st.fish?.bucket || []).filter((f) => (globalThis.WEBPET_FISH[f.sp]?.rare || 1) >= (r.minRare || 1)).length; needs.push(`<span class="${have >= r.fish ? '' : 'lack'}"><img src="sprites/items/fish.png" alt="">${r.minRare ? '少見以上的魚' : '魚'} ${have}/${r.fish}</span>`); }
    li.innerHTML = `<img src="${icon(r.id)}" alt=""><div><b>${it.name}</b><small>${it.desc}${it.sell ? `　賣 ${it.sell}` : ''}</small><div class="need">${needs.join('')}</div></div><div class="acts"></div>`;
    const b = document.createElement('button');
    b.className = 'btn px sm' + (c.ok ? ' primary' : '');
    b.textContent = c.done ? '已經有了' : lockedLv ? (r.lv && WD.level(st) < r.lv ? `等級 ${r.lv}` : `要${ITEMS[r.gear].name}`) : craftMode === 'cook' ? '煮' : '做';
    b.disabled = !c.ok; if (!c.ok) b.title = c.why;
    b.addEventListener('click', () => { const id = WD.make(st, r, hooks); if (!id) return; save(); render(); toast(`做好${ITEMS[id].name}了${ITEMS[id].kind === 'gear' ? '，馬上有效' : '，在背包裡'}`); });
    li.querySelector('.acts').appendChild(b);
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
  const KG = { food: 1, seed: 3, crop: 4, material: 4, loot: 5 };
  const group = (r) => (r.placed ? 0 : ITEMS[r.k].dish ? 2 : KG[ITEMS[r.k].kind] ?? 6);
  const NAMES = ['放在網頁上', '食物', '料理', '種子（拿去農場種）', '作物、材料', '收集品', '玩具、小窩、工具'];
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
    const sub = r.placed ? '可以在網頁上拖曳換位置' : it.desc;
    li.innerHTML = `<img src="${icon(r.k)}" alt=""><div><b>${it.name}${r.n > 1 ? ` ×${r.n}` : ''}</b><small>${esc(sub)}</small></div><div class="acts"></div>`;
    const acts = li.querySelector('.acts');
    const add = (label, fn, dis) => {
      const b = document.createElement('button');
      if (!acts.childElementCount) b.className = 'main';
      b.innerHTML = label;
      if (dis) b.disabled = true;
      b.addEventListener('click', fn);
      acts.appendChild(b);
    };
    if (r.placed) {
      add('收回', () => { ST.pickup(st, r.placed.id); save(); render(); });
    } else if (it.kind === 'food') {
      add('餵牠', () => care('feed', r.k));
      if (it.sell) add(`賣 <span class="price">${COIN}${WD.priceOf(st, r.k)}</span>`, () => { WD.sell(st, r.k, 1, hooks); save(); render(); });
    } else if (it.kind === 'seed') {
      add('去種', () => goTab('farm'));
    } else if (it.kind === 'crop' || it.kind === 'material') {
      if (it.sell) add(`賣 <span class="price">${COIN}${WD.priceOf(st, r.k)}</span>`, () => { WD.sell(st, r.k, 1, hooks); save(); render(); });
    } else if (PLACEABLE[r.k]) {
      const already = st.placed.some((x) => x.item === r.k);
      add('放到網頁', () => {
        if (!ST.place(st, r.k)) return;
        save(); render();
        toast(`${it.name}放好了，牠會自己去玩`);
      }, already);
      if (already) acts.firstChild.title = '同一種一次放一個';
    } else if (r.k === 'tank') {
      add('打開魚缸', () => openTank());
    } else if (it.kind === 'loot') {
      if (r.k === 'egg' && st.owned.hen) {
        const full = ST.chicksOf(st) >= ST.MAX_CHICKS, busy = st.eggs.length > 0;
        add('孵蛋', () => { if (!ST.incubate(st)) return; save(); render(); toast('放進孵蛋窩了，3 小時後孵出小雞'); }, full || busy);
        if (full) acts.lastChild.title = '母雞身邊的小雞已經滿了'; else if (busy) acts.lastChild.title = '一次孵一顆';
      }
      add(`賣 <span class="price">${COIN}${WD.priceOf(st, r.k)}</span>`, () => { WD.sell(st, r.k, 1, hooks); save(); render(); });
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
  for (const e of st.eggs || []) {
    const li = document.createElement('li');
    const left = Math.max(0, e.hatch - Date.now());
    const mins = Math.ceil(left / 60000), h = Math.floor(mins / 60), m = mins % 60;
    li.innerHTML = `<img src="${icon('egg')}" alt=""><div><b>孵蛋中</b><small class="egg-time">還要 ${h ? `${h} 小時 ` : ''}${m || !h ? `${m} 分鐘` : ''}，孵出來的小雞會跟著母雞</small></div><div class="acts"></div>`;
    box.appendChild(li);
  }
  $('bag-empty').hidden = rows.length > 0 || (st.eggs || []).length > 0;
}

// ---------- 釣魚、魚缸、圖鑑 ----------
const fishIcon = (sp) => `sprites/fish/${sp}.png`;
for (const b of document.querySelectorAll('.fish-btns button')) b.addEventListener('click', async () => {
  if (await toTab({ type: 'fish', where: b.dataset.where })) { toast('到網頁上點水面拋竿'); setTimeout(() => window.close(), 900); }
  else toast('打開一般網頁才能釣魚');
});
function fishRow(f, acts, note) {
  const sp = FISH[f.sp];
  const li = document.createElement('li');
  li.innerHTML = `<img src="${fishIcon(f.sp)}" alt=""><div><b>${sp.name}</b><small><span class="rare r${sp.rare}">${RARE[sp.rare].name}</span>${f.cm} 公分${note ? `，${note}` : ''}</small></div><div class="acts"></div>`;
  const box = li.querySelector('.acts');
  for (const [label, fn, dis, title, cls] of acts) {
    const b = document.createElement('button');
    b.innerHTML = label;
    if (cls) b.className = cls;
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    if (dis) b.disabled = true;
    b.addEventListener('click', fn);
    box.appendChild(b);
  }
  return li;
}
function renderFish() {
  const f = st.fish;
  const hasTank = ST.hasTank(st);
  // 魚缸
  $('tank-none').hidden = hasTank;
  $('tank-cv').hidden = !hasTank;
  $('tank-acts').hidden = !hasTank;
  $('tank-count').textContent = hasTank ? `${f.tank.length}/${ST.TANK_MAX} 條` : '';
  const hungry = ST.tankHungry(st), dirty = f.dirt > 60;
  $('tank-state').textContent = !hasTank ? '' : !f.tank.length ? '把水桶裡的魚放進來' : hungry ? '魚餓了，撒點飼料' : dirty ? '玻璃髒了，擦一擦' : '魚很有精神';
  // 兩個釣點：各自的圖鑑進度
  for (const b of document.querySelectorAll('.spot')) {
    const all = Object.keys(FISH).filter((k) => FISH[k].where === b.dataset.where);
    b.querySelector('small').textContent = `圖鑑 ${all.filter((k) => f.dex[k]).length}/${all.length} 種`;
  }
  $('tank-state').className = `tank-state${hungry || dirty ? ' warn' : ''}`;
  $('tank-feed').disabled = !f.tank.length;
  const tl = $('tank-list');
  tl.innerHTML = '';
  for (const x of f.tank) tl.appendChild(fishRow(x, [['撈出來', () => { ST.fromTank(st, x.id); save(); render(); }]]));
  startTank(hasTank);
  // 水桶
  const ul = $('bucket');
  ul.innerHTML = '';
  const full = f.tank.length >= ST.TANK_MAX;
  for (const x of f.bucket) {
    const price = ST.skill(st) === 'cart' ? Math.round(ST.fishPrice(x) * 1.2) : ST.fishPrice(x);
    ul.appendChild(fishRow(x, [
      ['魚缸', () => { if (ST.toTank(st, x.id, hooks)) { save(); render(); toast(`${FISH[x.sp].name}放進魚缸了`); } }, !hasTank || full || !ST.fitsTank(x),
        !hasTank ? '先買魚缸' : !ST.fitsTank(x) ? `太大了，魚缸只放得下 ${ST.TANK_CM} 公分以下的魚` : full ? '魚缸滿了' : '放進魚缸'],
      ['烤魚', () => { ST.cookFish(st, x.id); save(); render(); toast('做成烤魚了，在背包裡'); }, false, '做成烤魚（可以餵寵物）'],
      [`<span class="price">${COIN}${price}</span>`, () => { ST.sellFish(st, x.id, hooks); save(); render(); }, false, `賣掉，${price} 小魚乾`],
      [ic('x'), () => { ST.releaseFish(st, x.id); save(); render(); toast(`放回${FISH[x.sp].where === 'sea' ? '海裡' : '池塘'}了`); }, false, '放生', 'x'],
    ], hasTank && !ST.fitsTank(x) ? '太大，魚缸放不下' : ''));
  }
  $('bucket-count').textContent = f.bucket.length ? `${f.bucket.length} 條` : '';
  $('bucket-empty').hidden = f.bucket.length > 0;
  // 圖鑑
  const dex = $('dex');
  dex.innerHTML = '';
  const ids = Object.keys(FISH);
  $('dex-count').textContent = `${Object.keys(f.dex).length}/${ids.length} 種`;
  for (const sp of ids) {
    const d = f.dex[sp], spec = FISH[sp];
    const div = document.createElement('div');
    if (!d) div.className = 'unk';
    div.title = d ? `${spec.name}：${spec.desc}。釣到 ${d.n} 次` : `${spec.where === 'sea' ? '海邊' : '池塘'}${spec.night ? '，晚上才會出現' : ''}`;
    if (d) {
      div.classList.add('got'); div.tabIndex = 0; div.setAttribute('role', 'button');
      div.addEventListener('click', () => share(() => globalThis.WEBPET_SHARE.fish(st, sp), `釣到-${spec.name}`));
      div.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); div.click(); } });
    }
    div.innerHTML = `<img src="${fishIcon(sp)}" alt=""><b class="r${spec.rare}">${d ? spec.name : '？'}</b><small>${d ? `最大 ${d.best} 公分` : `${spec.where === 'sea' ? '海邊' : '池塘'}，${RARE[spec.rare].name}`}</small>`;
    dex.appendChild(div);
  }
}
// 魚缸畫面（小視窗裡）
const tankImg = new Image(); tankImg.src = 'sprites/items/aquarium.png';
const fishImgs = {};
let tankLoop = 0, tankFish = [], flakes = [], wipe = 0;
function stopTank() { cancelAnimationFrame(tankLoop); tankLoop = 0; }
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
    tankFish = st.fish.tank.map((x) => tankFish.find((y) => y.id === x.id) || { id: x.id, sp: x.sp, cm: x.cm, x: Math.random(), y: 0.3 + Math.random() * 0.4, tx: 0.5, ty: 0.5, dir: 1, next: 0, ph: Math.random() * 6 });
    const hungry = ST.tankHungry(st);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    if (tankImg.complete) g.drawImage(tankImg, X0, Y0, TW, TH);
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
      g.drawImage(im, -fw / 2, -fw / 2, fw, fw);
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
  else toast('打開一般網頁才能在網頁上看魚缸');
}
$('tank-open').addEventListener('click', openTank);
$('farm-open').addEventListener('click', async () => { if (await toTab({ type: 'farm' })) window.close(); else toast('這個分頁不能放寵物，換一個網頁再試'); });
$('tank-feed').addEventListener('click', () => {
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
  box.className = `pomo ${m}`;
  $('pomo-time').textContent = m === 'idle' ? fmt(st.pomo.focus * 60000) : fmt(st.pomo.endsAt - Date.now());
  $('pomo-mode').textContent = m === 'focus' ? `專心中（第 ${st.pomo.round + 1} 輪）` : m === 'break' ? '休息一下' : st.pomo.round ? `今天完成 ${st.pomo.round} 輪` : '準備好就開始';
  $('pomo-start').hidden = m !== 'idle';
  $('pomo-stop').hidden = m === 'idle';
}
function renderFocus() {
  $('pomo-focus').value = String(st.pomo.focus);
  $('pomo-brk').value = String(st.pomo.brk);
  tickPomo();
  clearInterval(pomoT);
  pomoT = setInterval(() => { if (tab === 'focus') tickPomo(); }, 500);
  // 待辦
  const ul = $('todos');
  ul.innerHTML = '';
  for (const t of st.todos) {
    const li = document.createElement('li');
    if (t.done) li.className = 'done';
    li.innerHTML = `<input type="checkbox" ${t.done ? 'checked disabled' : ''} aria-label="完成"><span>${esc(t.text)}</span><button class="del" aria-label="刪除">${ic('x')}</button>`;
    li.querySelector('input').addEventListener('change', () => {
      if (ST.completeTodo(st, t.id, hooks)) { save(); render(); toast(st.todosRewarded <= 10 ? `完成了！ +${EARN.todo}` : '完成了！'); }
    });
    li.querySelector('.del').addEventListener('click', () => { ST.removeTodo(st, t.id); save(); render(); });
    ul.appendChild(li);
  }
  const done = st.todos.filter((t) => t.done).length;
  $('todo-count').textContent = st.todos.length ? `${done}/${st.todos.length} 完成` : '每完成一項 +5 小魚乾';
  $('todo-clear').hidden = !done;
  // 提醒
  $('remind-on').checked = !!st.remind.on;
  $('remind-water').value = String(st.remind.water);
  $('remind-stand').value = String(st.remind.stand);
}
$('pomo-start').addEventListener('click', () => { ST.pomoStart(st, 'focus'); save(); render(); toast('開始專心，牠會安靜陪你'); });
$('pomo-stop').addEventListener('click', () => { ST.pomoStop(st); save(); render(); });
$('pomo-focus').addEventListener('change', (e) => { st.pomo.focus = +e.target.value; save(); tickPomo(); });
$('pomo-brk').addEventListener('change', (e) => { st.pomo.brk = +e.target.value; save(); });
$('todo-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (ST.addTodo(st, $('todo-input').value)) { $('todo-input').value = ''; save(); render(); }
});
$('todo-clear').addEventListener('click', () => { ST.clearDone(st); save(); render(); });
$('remind-on').addEventListener('change', (e) => { st.remind.on = e.target.checked; save(); });
$('remind-water').addEventListener('change', (e) => { st.remind.water = +e.target.value; save(); });
$('remind-stand').addEventListener('change', (e) => { st.remind.stand = +e.target.value; save(); });

// ---------- 成就 ----------
function renderAch() {
  const got = st.ach || {};
  const n = ACH.filter((a) => got[a.id]).length;
  $('ach-count').textContent = `${n} / ${ACH.length}`;
  $('ach-bar').style.width = `${(n / ACH.length) * 100}%`;
  const box = $('ach');
  box.innerHTML = '';
  for (const a of [...ACH].sort((x, y) => !!got[y.id] - !!got[x.id])) {
    const li = document.createElement('li');
    if (got[a.id]) li.className = 'got';
    li.innerHTML = `<span class="medal">${ic(got[a.id] ? 'star' : 'lock')}</span><div><b>${a.name}</b><small>${a.desc}</small></div>`;
    if (got[a.id]) {
      li.tabIndex = 0; li.title = '做成分享圖'; li.setAttribute('role', 'button');
      const go = () => share(() => globalThis.WEBPET_SHARE.ach(st, atlas, a.id), `成就-${a.name}`);
      li.addEventListener('click', go);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }
    box.appendChild(li);
  }
}

// ---------- 分享圖 ----------
let shareBlob = null, shareName = '';
async function share(make, name) {
  try {
    const cv = await make();
    shareName = name;
    shareBlob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
    $('share-img').src = URL.createObjectURL(shareBlob);
    $('share-modal').hidden = false;
    $('share-dl').focus();
  } catch (e) { toast('做圖失敗了，再試一次'); console.error(e); }
}
$('card-share').addEventListener('click', () => $('share-pet').click());
$('share-pet').addEventListener('click', () => share(() => globalThis.WEBPET_SHARE.pet(st, atlas), `我的${CATALOG[st.active]?.name || '寵物'}`));
$('share-close').addEventListener('click', () => { $('share-modal').hidden = true; });
$('share-modal').addEventListener('click', (e) => { if (e.target.id === 'share-modal') $('share-modal').hidden = true; });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('share-modal').hidden) $('share-modal').hidden = true; });
$('share-dl').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(shareBlob); a.download = `網頁寵物-${shareName}.png`;
  a.click();
});
$('share-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': shareBlob })]); toast('複製好了，貼到聊天或貼文裡'); }
  catch { toast('這個瀏覽器不能複製圖片，請用下載'); }
});

// ---------- 設定 ----------
function renderSettings() {
  for (const b of document.querySelectorAll('#size button')) b.setAttribute('aria-checked', String(b.dataset.size === settings.size));
  for (const k of ['enabled', 'pageAware', 'mischief']) $(k).checked = !!settings[k];
  $('site-row').hidden = !siteHost;
  $('site-name').textContent = siteHost;
  $('site-on').checked = !(settings.blocked || []).includes(siteHost);
}
for (const b of document.querySelectorAll('#size button')) {
  b.addEventListener('click', () => { settings.size = b.dataset.size; saveSettings(); renderSettings(); });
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
    st = ch[ST.KEY].newValue;
    if (before !== undefined && st.coins > before) bumpCoins();
    render();
  }
  if (area === 'local' && ch.webpet_hidden) { hidden = ch.webpet_hidden.newValue; if (st?.active) $('hide-label').textContent = hidden ? '叫回來' : '躲起來'; }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('foods').hidden) { $('foods').hidden = true; $('feed-btn').setAttribute('aria-expanded', 'false'); }
});

load();
