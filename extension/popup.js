// 擴充功能小視窗：目前寵物的狀態、照顧按鈕、換寵物（分類→動物→花色）、成就、設定。
const CATALOG = globalThis.WEBPET_CATALOG;
const GROUPS = globalThis.WEBPET_GROUPS;
const DEFAULTS = globalThis.WEBPET_DEFAULTS;
const ACH = globalThis.WEBPET_ACHIEVEMENTS;
const SWATCH = { grey: '#a89a94', brown: '#a07656', orange: '#e8954f', black: '#3a3440', white: '#e6ecf3' };
const $ = (id) => document.getElementById(id);

let atlas = { units: {}, anims: [] };
let settings = { ...DEFAULTS };
let care = null;
let group = null;
let hidden = 0;

async function load() {
  try { atlas = await (await fetch('sprites/atlas.json')).json(); } catch { /* 還沒建置 */ }
  const s = await chrome.storage.sync.get('webpet_settings');
  settings = { ...DEFAULTS, ...(s.webpet_settings || {}) };
  const l = await chrome.storage.local.get(['webpet_care', 'webpet_hidden']);
  care = l.webpet_care || null;
  group = CATALOG[settings.pet]?.group || GROUPS[0].id;
  renderAll(l.webpet_hidden);
}

function save() { chrome.storage.sync.set({ webpet_settings: settings }); }

function renderAll(hidden) {
  renderCard(hidden);
  renderGroups();
  renderGrid();
  renderColours();
  renderAch();
  renderSettings();
}

// ---------- 寵物卡 ----------
let anim = null;
function renderCard(h) {
  if (h !== undefined) hidden = h;
  const spec = CATALOG[settings.pet];
  const colourName = spec.colours ? ` · ${spec.colours[settings.colour] || ''}` : '';
  $('pet-name').textContent = spec.name + colourName;
  $('feed-icon').src = `sprites/items/${spec.food === 'greens' ? 'greens' : 'bowl'}.png`;
  if (care) {
    $('lv').textContent = `Lv ${care.level}`;
    const cur = 12 * (care.level - 1) ** 2, next = 12 * care.level ** 2;
    $('exp-bar').style.width = `${Math.min(100, ((care.exp - cur) / (next - cur)) * 100)}%`;
    for (const k of ['hunger', 'clean', 'mood', 'energy']) $(`m-${k}`).value = Math.round(care[k]);
    $('sleep-glyph').textContent = care.sleeping ? '☀' : '☾';
    $('sleep-label').textContent = care.sleeping ? '叫醒' : '睡覺';
    const n = care.poops?.length || 0;
    $('poop-note').hidden = !n;
    $('poop-note').textContent = n ? `地上有 ${n} 坨便便，到網頁上點一下就能清掉` : '';
  }
  $('hide-label').textContent = hidden ? '叫回來' : '躲起來';
  startPreview();
}

function startPreview() {
  const cv = $('preview');
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const unit = atlas.units[settings.pet];
  if (anim) cancelAnimationFrame(anim.raf);
  const img = new Image();
  if (!unit) {
    img.onload = () => { ctx.clearRect(0, 0, 136, 136); ctx.drawImage(img, 0, 0, 136, 136); };
    img.src = `sprites/thumbs/${settings.pet}.png`;
    return;
  }
  const c = unit.colours ? (unit.colours.includes(settings.colour) ? settings.colour : unit.colours[0]) : null;
  img.src = `sprites/${settings.pet}${c ? '@' + c : ''}.png`;
  const row = atlas.anims.indexOf('idle');
  const n = unit.frames.idle || 1;
  const off = Math.max(0, 66 - unit.ground); // 讓腳貼齊舞台底部
  anim = { raf: 0, f: 1, t: 0 };
  let last = performance.now();
  const tick = (now) => {
    anim.t += now - last; last = now;
    if (anim.t > 100) { anim.t = 0; anim.f = anim.f + 1 >= n ? 1 : anim.f + 1; }
    if (img.complete) { ctx.clearRect(0, 0, 136, 136); ctx.drawImage(img, anim.f * 68, row * 68, 68, 68, 0, off * 2, 136, 136); }
    anim.raf = requestAnimationFrame(tick);
  };
  anim.raf = requestAnimationFrame(tick);
}

// ---------- 換寵物 ----------
function renderGroups() {
  const box = $('groups');
  box.innerHTML = '';
  for (const g of GROUPS) {
    const b = document.createElement('button');
    b.textContent = g.name;
    b.setAttribute('aria-pressed', String(g.id === group));
    b.addEventListener('click', () => { group = g.id; renderGroups(); renderGrid(); });
    box.appendChild(b);
  }
}

function renderGrid() {
  const box = $('grid');
  box.innerHTML = '';
  for (const [id, spec] of Object.entries(CATALOG)) {
    if (spec.group !== group) continue;
    const ready = !!atlas.units[id];
    const b = document.createElement('button');
    b.className = 'pet-tile';
    b.setAttribute('aria-pressed', String(id === settings.pet));
    b.innerHTML = `<img src="sprites/thumbs/${id}.png" alt=""><span>${spec.name}</span>${ready ? '' : '<em class="soon">製作中</em>'}`;
    if (!ready) { b.disabled = true; b.title = '動作還在製作中'; }
    b.addEventListener('click', () => {
      settings.pet = id;
      if (spec.colours && !spec.colours[settings.colour]) settings.colour = Object.keys(spec.colours)[0];
      save();
      renderCard(); renderGrid(); renderColours();
    });
    box.appendChild(b);
  }
}

function renderColours() {
  const spec = CATALOG[settings.pet];
  const wrap = $('colours');
  wrap.hidden = !spec.colours;
  if (!spec.colours) return;
  const box = $('swatches');
  box.innerHTML = '';
  for (const [c, name] of Object.entries(spec.colours)) {
    const b = document.createElement('button');
    b.setAttribute('aria-pressed', String(c === settings.colour));
    b.innerHTML = `<i style="background:${SWATCH[c] || '#ccc'}"></i>${name}`;
    b.addEventListener('click', () => { settings.colour = c; save(); renderCard(); renderColours(); });
    box.appendChild(b);
  }
}

// ---------- 成就 ----------
function renderAch() {
  const got = care?.ach || {};
  $('ach-count').textContent = `${Object.keys(got).length}/${ACH.length}`;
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
  b.addEventListener('click', () => { settings.size = b.dataset.size; save(); renderSettings(); });
}
for (const k of ['enabled', 'pageAware', 'mischief']) {
  $(k).addEventListener('change', (e) => { settings[k] = e.target.checked; save(); });
}

// ---------- 分頁 ----------
for (const t of document.querySelectorAll('[role="tab"]')) {
  t.addEventListener('click', () => {
    for (const o of document.querySelectorAll('[role="tab"]')) o.setAttribute('aria-selected', String(o === t));
    for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== `tab-${t.dataset.tab}`;
  });
}

// ---------- 照顧：傳給目前分頁上的寵物 ----------
async function toTab(msg) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
}
for (const b of document.querySelectorAll('[data-care]')) b.addEventListener('click', () => toTab({ type: 'care', action: b.dataset.care }));
$('hide-btn').addEventListener('click', () => toTab({ type: 'toggle-hide' }));

chrome.storage.onChanged.addListener((ch) => {
  if (ch.webpet_care) { care = ch.webpet_care.newValue; renderCard(); renderAch(); }
  if (ch.webpet_hidden) { hidden = ch.webpet_hidden.newValue; $('hide-label').textContent = hidden ? '叫回來' : '躲起來'; }
});

load();
