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
const ST = globalThis.WEBPET_STATE;
const SWATCH = { grey: '#a89a94', brown: '#a07656', orange: '#e8954f', black: '#3a3440', white: '#e6ecf3', blue: '#8f95a6', lilac: '#c4aeb4', cream: '#e8cfa6' };
const BLURB = { cat_grey: '愛撒嬌，偶爾送你小禮物', shiba: '有點固執，愛玩球', capy: '超級放鬆，最愛泡湯' };
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (item) => `sprites/items/${item === 'kibble' ? 'bowl' : item}.png`;
const COIN = '<img src="sprites/items/coin.png" alt="小魚乾">';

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
  ({ pets: renderPets, shop: renderShop, bag: renderBag, focus: renderFocus, ach: renderAch, settings: renderSettings })[tab]();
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
  // 寶寶用成年的放大倍率畫，才看得出長大
  let adultK = 0;
  const au = key !== id && atlas.units[id];
  if (au) {
    const ai = new Image();
    ai.onload = () => {
      const ar = atlas.anims.indexOf('idle'), b = bboxOf(ai, ar, au.frames.idle || 1);
      adultK = Math.max(1, Math.floor(Math.min((cv.width * 0.9) / (b.x1 - b.x0 + 1), (cv.height * 0.86) / (b.y1 - b.y0 + 1))));
      fit = null;
    };
    ai.src = `sprites/${id}${au.colours ? '@' + (au.colours.includes(p?.colour) ? p.colour : au.colours[0]) : ''}.png`;
  }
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
        let k = Math.max(1, Math.floor(Math.min((W * 0.9) / w, (H * 0.86) / h)));
        if (au) { if (!adultK) return (loops.set(cv, requestAnimationFrame(tick))); k = Math.min(k, adultK); }
        fit = { b, k, dx: Math.round((W - w * k) / 2), dy: H - Math.round(H * 0.04) - h * k };
      }
      const { b, k, dx, dy } = fit;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, f * 68 + b.x0, row * 68 + b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1, dx, dy, (b.x1 - b.x0 + 1) * k, (b.y1 - b.y0 + 1) * k);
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
    b.className = 'starter';
    b.innerHTML = `<canvas width="96" height="96" aria-hidden="true"></canvas><b>${CATALOG[id].name}</b><small>${BLURB[id] || ''}</small>`;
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
  const colourName = (atlas.units[id]?.colours || []).includes(p.colour) ? ` · ${spec.colours[p.colour]}` : '';
  $('pet-name').textContent = (p.nick || spec.name) + colourName;
  const baby = p.stage === 'baby';
  $('stage-chip').textContent = baby ? '寶寶' : '成年';
  $('stage-chip').className = `stage-chip${baby ? '' : ' adult'}`;
  const lv = ST.level(p), nx = ST.loveToNext(p);
  $('lv').textContent = `親密 ${lv}`;
  $('love-bar').style.width = `${Math.min(100, (nx.have / nx.need) * 100)}%`;
  $('grow-row').hidden = !baby;
  if (baby) $('grow-bar').style.width = `${Math.min(100, (p.growth / (spec.grow || 300)) * 100)}%`;
  for (const k of ['hunger', 'clean', 'mood', 'energy']) $(`m-${k}`).value = Math.round(p.needs[k]);
  $('feed-icon').src = icon(spec.food);
  $('sleep-glyph').textContent = p.sleeping ? '☀' : '☾';
  $('sleep-label').textContent = p.sleeping ? '叫醒' : '睡覺';
  $('hide-label').textContent = hidden ? '叫回來' : '躲起來';
  const n = st.poops.length;
  const lines = [];
  if (n) lines.push(`地上有 ${n} 坨便便，到網頁上點一下就能清掉`);
  if (p.needs.hunger < 25) lines.push('牠肚子餓了');
  $('note').hidden = !lines.length;
  $('note').textContent = lines.join('　');
  if (!$('foods').hidden) renderFoods();
  const sig = `${id}|${p.stage}|${p.colour}|${p.sleeping}`;
  if ($('preview').dataset.sig !== sig) { $('preview').dataset.sig = sig; animate($('preview'), id, p, 104); }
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
for (const t of document.querySelectorAll('[role="tab"]')) {
  t.addEventListener('click', () => {
    tab = t.dataset.tab;
    for (const o of document.querySelectorAll('[role="tab"]')) o.setAttribute('aria-selected', String(o === t));
    for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== `tab-${tab}`;
    renderPanel();
  });
}

// ---------- 我的動物、領養 ----------
function petTile(id, p, extra) {
  const b = document.createElement('button');
  b.className = 'pet-tile';
  b.innerHTML = `<canvas width="68" height="68" aria-hidden="true" style="width:68px;height:68px;image-rendering:pixelated"></canvas><span>${CATALOG[id].name}</span>${extra || ''}`;
  animate(b.querySelector('canvas'), id, p, 68);
  return b;
}
function renderPets() {
  const own = $('owned');
  own.innerHTML = '';
  for (const [id, p] of Object.entries(st.owned)) {
    const b = petTile(id, p, `<small>${p.stage === 'baby' ? '寶寶' : '成年'} · 親密 ${ST.level(p)}</small>`);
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
    const b = petTile(id, ST.newPet(id), `<small>${COIN}${price}</small>`);
    if (poor) { b.classList.add('poor'); b.title = `還差 ${price - st.coins} 小魚乾`; }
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
  const box = $('shop');
  box.innerHTML = '';
  for (const k of SHOP) {
    const it = ITEMS[k];
    const have = st.inv[k] || 0;
    const placedNow = st.placed.some((x) => x.item === k);
    const li = document.createElement('li');
    li.innerHTML = `<img src="${icon(k)}" alt=""><div><b>${it.name}</b><small>${it.desc}${have || placedNow ? `　（有 ${have + (placedNow ? 1 : 0)}）` : ''}</small></div>
      <div class="acts"><button><span class="price">${COIN}${it.price}</span></button></div>`;
    const btn = li.querySelector('button');
    btn.disabled = st.coins < it.price;
    btn.setAttribute('aria-label', `用 ${it.price} 小魚乾買${it.name}`);
    btn.addEventListener('click', () => {
      if (!ST.buy(st, k)) return toast('小魚乾不夠');
      save(); render();
      toast(PLACEABLE[k] ? `買了${it.name}，到背包把它放到網頁上` : `買了${it.name}`);
    });
    box.appendChild(li);
  }
}

// ---------- 背包 ----------
function renderBag() {
  const box = $('bag');
  box.innerHTML = '';
  const rows = [];
  for (const [k, n] of Object.entries(st.inv)) if (n > 0 && ITEMS[k]) rows.push({ k, n });
  for (const pl of st.placed) rows.push({ k: pl.item, placed: pl });
  for (const r of rows) {
    const it = ITEMS[r.k];
    const li = document.createElement('li');
    const sub = r.placed ? '放在網頁上' : `×${r.n}　${it.desc}`;
    li.innerHTML = `<img src="${icon(r.k)}" alt=""><div><b>${it.name}</b><small>${esc(sub)}</small></div><div class="acts"></div>`;
    const acts = li.querySelector('.acts');
    const add = (label, fn, dis) => {
      const b = document.createElement('button');
      b.innerHTML = label;
      if (dis) b.disabled = true;
      b.addEventListener('click', fn);
      acts.appendChild(b);
    };
    if (r.placed) {
      add('收回', () => { ST.pickup(st, r.placed.id); save(); render(); });
    } else if (it.kind === 'food') {
      add('餵牠', () => care('feed', r.k));
    } else if (PLACEABLE[r.k]) {
      const already = st.placed.some((x) => x.item === r.k);
      add('放到網頁', () => {
        if (!ST.place(st, r.k)) return;
        save(); render();
        toast(`${it.name}放好了，牠會自己去玩`);
      }, already);
      if (already) acts.firstChild.title = '同一種一次放一個';
    } else if (it.kind === 'loot') {
      add(`賣 <span class="price">${COIN}${it.sell}</span>`, () => { ST.sell(st, r.k, 1, hooks); save(); render(); });
    }
    box.appendChild(li);
  }
  $('bag-empty').hidden = rows.length > 0;
}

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
    li.innerHTML = `<input type="checkbox" ${t.done ? 'checked disabled' : ''} aria-label="完成"><span>${esc(t.text)}</span><button class="del" aria-label="刪除">×</button>`;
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
  $('ach-count').textContent = `已解鎖 ${n}/${ACH.length}，每個 +${EARN.achievement} 小魚乾`;
  const box = $('ach');
  box.innerHTML = '';
  for (const a of ACH) {
    const li = document.createElement('li');
    if (got[a.id]) li.className = 'got';
    li.innerHTML = `<span class="medal">${got[a.id] ? '★' : '?'}</span><div><b>${a.name}</b><small>${a.desc}</small></div>`;
    box.appendChild(li);
  }
}

// ---------- 設定 ----------
function renderSettings() {
  for (const b of document.querySelectorAll('#size button')) b.setAttribute('aria-checked', String(b.dataset.size === settings.size));
  for (const k of ['enabled', 'pageAware', 'mischief']) $(k).checked = !!settings[k];
}
for (const b of document.querySelectorAll('#size button')) {
  b.addEventListener('click', () => { settings.size = b.dataset.size; saveSettings(); renderSettings(); });
}
for (const k of ['enabled', 'pageAware', 'mischief']) {
  $(k).addEventListener('change', (e) => { settings[k] = e.target.checked; saveSettings(); });
}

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
