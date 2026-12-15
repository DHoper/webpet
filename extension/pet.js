// 點點生活：網頁上的寵物本體。
// 動作：散步、跑、發呆、坐、睡、伸懶腰、理毛、甩水、開心、吃、喝、上廁所、張望、被摸、踩奶、撲、撥、嚇一跳
// 互動：點一下摸摸；按住拖曳＝拎起來；用力甩＝飛出去翻滾；甩出螢幕左右邊＝躲起來只露出一點點（點牠叫回來）
// 網頁：跳上圖片／卡片頂端散步、撲游標、陪你打字和看影片、看網頁內容喝水或聞香、把小圖示撥下去（只是動畫）
// 照顧：餵食、洗澡、清便便、睡覺；親密度升級和成就
// 全部畫在 Shadow DOM 裡，不受網站樣式影響；除了寵物本身和便便，其他地方的點擊都會穿透到網頁。
(() => {
  if (window.top !== window || window.__webpet2 === globalThis.WEBPET_LIFE) return;   // 舊版留下的標記不算：新版要能重新放上來
  window.__webpet2 = globalThis.WEBPET_LIFE;
  // 計時器和 window／document 上的事件都經過 WEBPET_LIFE 登記：擴充功能更新後舊的這份會整個收掉（theme.js）
  const LIFE = globalThis.WEBPET_LIFE;
  const setInterval = (f, ms) => LIFE.every(f, ms);
  const addEventListener = (t, f, o) => LIFE.on(globalThis, t, f, o);
  const removeEventListener = (t, f, o) => LIFE.off(globalThis, t, f, o);

  const CATALOG = globalThis.WEBPET_CATALOG;
  const DEFAULTS = globalThis.WEBPET_DEFAULTS;
  const ST = globalThis.WEBPET_STATE;
  const ITEMS = globalThis.WEBPET_ITEMS;
  const EARN = globalThis.WEBPET_EARN;
  const PLACEABLE = globalThis.WEBPET_PLACEABLE || {};
  const LOOPS = new Set(['walk', 'run', 'idle', 'sitidle', 'sleeploop', 'eat', 'drink', 'held', 'tumble', 'knead']);
  const FPS = { walk: 20, run: 26, idle: 10, sitidle: 8, sleeploop: 8, knead: 10, drink: 14, pounce: 18, startle: 18, jumpup: 20, jumpdown: 20 };
  const G = 2600; // 重力（CSS px / 秒²）
  const url = (p) => chrome.runtime.getURL(p);
  const VW = () => document.documentElement.clientWidth || window.innerWidth; // 不含捲軸

  let atlas = null;
  let settings = { ...DEFAULTS };
  let st = null;    // 共用存檔（state.js）
  let unit = null; // 目前動物的 atlas 資訊
  let spec = null; // 目前動物的 catalog 資訊

  // ---------- 畫面 ----------
  // 擴充功能更新或重新載入後，舊版留在網頁上的寵物拿掉
  for (const old of document.querySelectorAll('div[data-webpet]')) old.remove();
  const host = document.createElement('div');
  host.dataset.webpet = '1';
  host.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483645;';
  const root = host.attachShadow({ mode: 'closed' });
  root.addEventListener('pointerdown', () => touched(), true);   // 碰到寵物、選單、物品
  const TH = globalThis.WEBPET_THEME;
  TH.font();
  root.innerHTML = `<style>
    ${TH.css(':host')}
    :host { all: initial; --ic-star: ${TH.icon('star')}; }
    * { box-sizing: border-box; }
    .sprite { position: fixed; left: 0; top: 0; image-rendering: pixelated; background-repeat: no-repeat;
              transform-origin: 50% 100%; will-change: transform, background-position; }
    .pet { pointer-events: auto; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none;
           filter: drop-shadow(0 1px 0 rgba(40,30,30,.18)); }
    .pet.grabbing { cursor: grabbing; }
    .follower, .ghost { pointer-events: none; }
    .item { position: fixed; left: 0; top: 0; image-rendering: pixelated; pointer-events: none; transform-origin: 50% 100%; }
    .item.poop { pointer-events: auto; cursor: pointer; }
    .broom { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; z-index: 2; }
    .dust { position: fixed; left: 0; top: 0; pointer-events: none; border-radius: 50%; background: #d8cdc0; }
    .item.poop:hover { filter: brightness(1.08) drop-shadow(0 0 3px #fff6); }
    .fx { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
    .drop { position: fixed; left: 0; top: 0; width: 4px; height: 4px; background: #9fd3ff; border-radius: 1px; pointer-events: none; }
    .scare { position: fixed; left: 0; top: 0; pointer-events: none; font-family: var(--wp-px); font-weight: 400; line-height: 1; color: #e2504a; text-shadow: 1px 0 #fff, -1px 0 #fff, 0 1px #fff, 0 -1px #fff, 1px 1px #fff, -1px -1px #fff; transform-origin: 50% 100%; }
    .say { position: fixed; left: 0; top: 0; transform: translate(-50%, -100%); padding: 4px 8px 3px;
           border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch;
           color: var(--wp-ink); font: 11px/1.45 var(--wp-px); -webkit-font-smoothing: none; white-space: nowrap; pointer-events: none;
           opacity: 0; transition: opacity .12s steps(2), translate .12s steps(2); translate: 0 4px; filter: drop-shadow(0 2px 0 rgba(51,48,90,.18)); }
    .say.show { opacity: 1; translate: 0 0; }
    /* 對話框的小尾巴：三格像素 */
    .say::after { content: ''; position: absolute; left: 50%; bottom: -12px; width: 8px; height: 6px; margin-left: -4px; background: var(--wp-ink);
                  clip-path: polygon(0 0, 100% 0, 100% 34%, 75% 34%, 75% 67%, 50% 67%, 50% 100%, 25% 100%, 25% 34%, 0 34%); }
    .say::before { content: ''; position: absolute; left: 50%; bottom: -8px; width: 4px; height: 3px; margin-left: -2px; background: #fff; z-index: 1; }
    .say img { height: 22px; vertical-align: middle; image-rendering: pixelated; margin-right: 2px; }
    .menu { position: fixed; left: 0; top: 0; display: flex; gap: 2px; padding: 2px; pointer-events: auto; transform: translate(-50%, -100%);
            border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch;
            filter: drop-shadow(0 3px 0 rgba(51,48,90,.22)); font: 11px/1 var(--wp-px); -webkit-font-smoothing: none; }
    .menu[hidden] { display: none; }
    .menu button { all: unset; position: relative; display: grid; justify-items: center; align-content: center; gap: 3px; min-width: 54px; height: 56px; padding: 0 4px; box-sizing: border-box;
                   color: var(--wp-ink); cursor: pointer; text-align: center; white-space: nowrap; }
    .menu button:hover, .menu button:focus-visible { background: var(--wp-goldSoft); box-shadow: inset 0 0 0 2px var(--wp-ink); color: var(--wp-ink); }
    .menu img { width: 32px; height: 32px; image-rendering: pixelated; object-fit: contain; }
    .menu .glyph { width: 32px; height: 32px; display: grid; place-items: center; }
    .menu .glyph .ic { width: 24px; height: 24px; color: var(--wp-sub); }
    .menu em { position: absolute; top: 2px; right: 2px; min-width: 14px; padding: 2px 2px 1px; font-style: normal; text-align: center; color: var(--wp-ink); background: var(--wp-gold); font: 10px/1 var(--wp-px); }
    .menu .sep { width: 2px; margin: 6px 1px; background: var(--wp-line); }
    .toast { position: fixed; left: 50%; top: 16px; transform: translateX(-50%); padding: 4px 10px 3px 6px;
             border: 6px solid transparent; border-image: var(--wp-f-dark) 3 fill / 6px / 0 stretch; color: #fff;
             font: 11px/1.4 var(--wp-px); -webkit-font-smoothing: none; white-space: nowrap;
             display: flex; gap: 8px; align-items: center; filter: drop-shadow(0 4px 0 rgba(51,48,90,.25)); pointer-events: none;
             opacity: 0; translate: 0 -10px; transition: opacity .2s steps(3), translate .2s steps(3); }
    .toast.show { opacity: 1; translate: 0 0; }
    /* 通知放在畫面上方，不會擋到底部的寵物和池塘 */
    .toast b { color: var(--wp-gold); font-weight: 400; }
    .toast .ta { all: unset; pointer-events: auto; cursor: pointer; margin-left: 8px; padding: 2px 6px 1px; background: var(--wp-gold); color: var(--wp-ink); }
    .toast .ta:hover, .toast .ta:focus-visible { background: #fff; }
    /* 關閉鈕：通知、比較久的對話框、比賽說明都有，可以提早關掉 */
    .x { all: unset; pointer-events: auto; cursor: pointer; display: grid; place-items: center; width: 18px; height: 18px; flex: none; }
    .toast .x { color: #fff; opacity: .7; margin: -2px -6px -2px 0; } .toast .x:hover, .toast .x:focus-visible { opacity: 1; background: rgba(255,255,255,.18); }
    .say .x { position: absolute; top: -13px; right: -13px; width: 16px; height: 16px; color: var(--wp-ink); background: #fff; box-shadow: inset 0 0 0 2px var(--wp-ink); }
    .say .x .ic { width: 10px; height: 10px; } .say .x:hover, .say .x:focus-visible { background: var(--wp-goldSoft); }
    .say:not(.show) .x { display: none; }
    .race-tip { display: flex; align-items: center; gap: 6px; } .race-tip .x { color: #fff; opacity: .75; } .race-tip .x:hover { opacity: 1; }
    .medal { width: 18px; height: 18px; background-color: var(--wp-gold); -webkit-mask: var(--ic-star) center/100% no-repeat; mask: var(--ic-star) center/100% no-repeat; }
    .coin { position: fixed; left: 0; top: 0; pointer-events: none; display: flex; align-items: center; gap: 2px;
            font: 22px/1 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-goldDeep);
            text-shadow: 2px 0 #fff, -2px 0 #fff, 0 2px #fff, 0 -2px #fff; }
    .coin img { width: 24px; height: 10px; object-fit: cover; object-position: 0 100%; image-rendering: pixelated; }
    .item.gift { pointer-events: auto; cursor: pointer; }
    .item.placed, .item.grab { pointer-events: auto; cursor: grab; transition: filter .15s; }
    .item.grab:hover { filter: brightness(1.06) drop-shadow(0 3px 2px rgba(60,40,30,.25)); }
    .item.placed:hover { filter: brightness(1.06) drop-shadow(0 3px 2px rgba(60,40,30,.25)); }
    .item.placed.dragging { cursor: grabbing; filter: drop-shadow(0 10px 6px rgba(60,40,30,.28)); }
    .hand { position: fixed; left: 0; top: 0; pointer-events: none; z-index: 3; }
    .hand img { display: block; image-rendering: pixelated; filter: drop-shadow(0 3px 2px rgba(60,40,30,.25)); }
    .hand span { position: absolute; left: 100%; top: 70%; margin-left: 6px; padding: 2px 6px 1px; white-space: nowrap;
                 border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch;
                 color: var(--wp-ink); font: 11px/1.45 var(--wp-px); -webkit-font-smoothing: none; filter: drop-shadow(0 2px 0 rgba(51,48,90,.18)); }
    .hand span i { font-style: normal; color: var(--wp-sub); margin-left: 6px; }
    .hand b { position: absolute; left: 100%; top: calc(70% + 34px); margin-left: 6px; width: 84px; height: 8px; background: var(--wp-well); box-shadow: inset 0 0 0 2px var(--wp-line); overflow: hidden; }
    .hand b em { display: block; height: 100%; width: 0; background: var(--wp-sky);
                 -webkit-mask: repeating-linear-gradient(90deg, #000 0 4px, transparent 4px 6px); mask: repeating-linear-gradient(90deg, #000 0 4px, transparent 4px 6px); }
    .pet.rubbing { cursor: pointer; }
    .splat { position: fixed; left: 0; top: 0; width: 110px; height: 80px; pointer-events: auto; cursor: grab; z-index: 4; }
    .splat i { position: absolute; background: rgba(214,236,206,.78); box-shadow: inset 0 -3px 0 rgba(150,190,140,.6); }
    .splat i:nth-child(1) { left: 20px; top: 14px; width: 60px; height: 40px; }
    .splat i:nth-child(2) { left: 8px; top: 30px; width: 24px; height: 20px; }
    .splat i:nth-child(3) { left: 70px; top: 46px; width: 14px; height: 26px; }
    .splat span { position: absolute; left: 30px; top: 26px; font: 11px/1 var(--wp-px); color: #5d7a55; }
    .race-finish { position: fixed; left: 0; top: 0; width: 8px; pointer-events: none;
                   background: repeating-conic-gradient(var(--wp-ink) 0 25%, #fff 0 50%) 0 0 / 8px 8px; }
    .race-finish span { position: absolute; left: 10px; top: 0; padding: 3px 6px 2px; background: var(--wp-pink); color: #fff; box-shadow: 0 2px 0 var(--wp-pinkDeep);
                        font: 11px/1.3 var(--wp-px); -webkit-font-smoothing: none; white-space: nowrap; }
    .race-flag { position: fixed; left: 0; top: 0; pointer-events: auto; cursor: pointer; display: grid; place-items: center;
                 border: 6px solid transparent; border-image: var(--wp-f-gold) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 3px 0 var(--wp-goldDeep)); }
    .race-flag b { font: 22px/1 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-goldDeep); font-weight: 400; }
    .race-flag:hover { border-image-source: var(--wp-f-pick); }
    .race-tip { position: fixed; left: 0; top: 0; padding: 4px 8px 3px; pointer-events: none; color: #fff;
                border: 6px solid transparent; border-image: var(--wp-f-dark) 3 fill / 6px / 0 stretch;
                font: 11px/1.3 var(--wp-px); -webkit-font-smoothing: none; white-space: nowrap; }
    .toast .ti { width: 22px; height: 22px; object-fit: contain; image-rendering: pixelated; vertical-align: -6px; margin-right: 4px; }
    @media (prefers-reduced-motion: reduce) { .say, .toast { transition: none; } }
  </style>
  <div class="layer"></div>
  <div class="menu" hidden role="menu" aria-label="照顧寵物"></div>
  <div class="say" aria-live="polite"></div>
  <div class="toast" aria-live="polite"><span class="medal"></span><span class="t"></span><button class="x" aria-label="關閉通知"><i class="ic s" style='--ic:${TH.icon("x")}'></i></button></div>`;
  const layer = root.querySelector('.layer');
  const menuEl = root.querySelector('.menu');
  const sayEl = root.querySelector('.say');
  const toastEl = root.querySelector('.toast');
  const closeBtn = (label, onClose) => {
    const b = document.createElement('button'); b.className = 'x'; b.setAttribute('aria-label', label); b.title = '關閉';
    b.innerHTML = `<i class="ic s" style='--ic:${TH.icon("x")}'></i>`;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); onClose(); });
    return b;
  };
  toastEl.querySelector('.x').addEventListener('pointerdown', (e) => e.stopPropagation());
  toastEl.querySelector('.x').addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(toastTimer); toastEl.classList.remove('show'); });

  const petEl = document.createElement('div');
  petEl.className = 'sprite pet';
  petEl.setAttribute('role', 'img');
  layer.appendChild(petEl);
  const ghostEl = document.createElement('div');   // 換動作時淡出的上一格（見 drawPet）
  ghostEl.className = 'sprite ghost';
  ghostEl.style.display = 'none';
  layer.appendChild(ghostEl);

  // ---------- 尺寸：依螢幕像素密度取整數倍，像素才不會糊 ----------
  let S = 2; // 每個原圖像素在畫面上幾個 CSS px（每隻動物不同，跟牠的圖有關）
  // 物品用的倍率：只跟「大小」設定有關（以貓為準），不跟著動物的圖走，不然倉鼠的碗會比倉鼠還大
  let WS = 2;
  // 跟動物體型有關的東西（碗、海綿、便便）：真實體型相對於貓，限制在 0.7～1.5 倍；寶寶再小一點
  const bodyK = () => Math.max(0.55, Math.min(1.5, (globalThis.WEBPET_SIZE?.[st?.active] || 36) / 36)) * (isBaby() ? 0.8 : 1);
  // 網頁縮放（背景程式問 Chrome）：devicePixelRatio 含網頁縮放，除掉才是螢幕本身的倍率
  let ZOOM = 1;
  chrome.runtime.sendMessage({ type: 'zoom?' }).then((z) => { if (z > 0 && Math.abs(z - ZOOM) > 0.001) { ZOOM = z; if (unit) applyPet(true); } }).catch(() => {});
  function computeScale() {
    const dpr = window.devicePixelRatio || 1, scr = dpr / (ZOOM || 1);   // 螢幕倍率：網頁 125% 時寵物在螢幕上還是一樣大
    // 大小：小 1、中 1.5、大 2.5（以貓為準，單位是「一個美術像素佔幾個 CSS px」）。
    // 大原本是 2，和中只差 1.33 倍看不太出來，改成 2.5（中→大 約 1.67 倍）
    // 物品的倍率跟貓用同一套格子，碗、海綿才會跟貓一起變大
    const base = sizeSteps(1, scr)[settings.size] || sizeSteps(1, scr).m;
    WS = base / dpr;
    const id = st?.active, units = atlas?.units || {};
    const h = units[id]?.h, real = globalThis.WEBPET_SIZE?.[id];
    const steps = sizeSteps(h && real ? real / h : 1, scr);
    let device = steps[settings.size] || 1;
    // 寶寶：有些寶寶的圖畫得跟成年差不多大（小馬寶寶甚至比較高），所以另外挑倍率，
    // 讓寶寶在畫面上最接近成年的 75%，而且不會比成年高
    const bh = P()?.stage === 'baby' ? units[id + '_baby']?.h : 0;
    if (bh && h) device = babySteps(bh, h, steps)[settings.size] || device;
    S = device / dpr;
  }

  // 寶寶的整數倍率：在 1..max 裡挑寶寶身高最接近成年 75% 的，不超過成年（popup.js 同一條規則）

  // 動物的倍率：每隻的圖畫的大小不一樣（鸚鵡的圖有 48 高、真實只有貓的 2/3），
  // 所以從「真實身高 ÷ 圖高」算理想倍率，再挑最接近的格子：整數最好，其次半格、1/4 格，小於 1 最後才用。
  // 小、中、大一定一個比一個大（以前格子太粗，有幾隻中和大一樣大、鸚鵡三種都一樣）
  const SIZE_K = { s: 1, m: 1.5, l: 2.5 };
  const CANDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8];
  const stepCost = (c, ideal) => Math.abs(Math.log(c / ideal)) + (c % 1 ? (c < 1.5 ? 0.09 : 0.05) : 0) + (c < 1 ? 0.12 : 0);
  function pickStep(ideal, above = 0) {
    let best = CANDS[CANDS.length - 1], bc = Infinity;
    for (const c of CANDS) { if (c <= above) continue; const k = stepCost(c, ideal); if (k < bc) { bc = k; best = c; } }
    return best;
  }
  function sizeSteps(ratio, dpr) {
    const s = pickStep(SIZE_K.s * dpr * ratio), m = pickStep(SIZE_K.m * dpr * ratio, s), l = pickStep(SIZE_K.l * dpr * ratio, m);
    return { s, m, l };
  }
  globalThis.WEBPET_SIZESTEPS = sizeSteps;
  const scaleSteps = (max) => CANDS.filter((c) => c <= max).reverse();
  // 寶寶三種大小也要一個比一個大：從小到大挑，每一格都要比上一格大、不比成年高，最接近成年的 75%
  function babySteps(bh, h, steps) {
    const out = {}; let prev = 0;
    for (const z of ['s', 'm', 'l']) {
      let best = null, bc = Infinity;
      for (const c of CANDS) {
        if (c <= prev) continue;
        const r = (bh * c) / (h * steps[z]); if (r > 1) break;
        const k = Math.abs(Math.log(r / 0.75)) + (c % 1 ? 0.05 : 0) + (c < 1 ? 0.08 : 0);
        if (k < bc) { bc = k; best = c; }
      }
      out[z] = prev = best ?? Math.max(prev, Math.min(...CANDS));
    }
    return out;
  }
  function babyDevice(babyH, adultPx, max) {
    let best = Math.min(...scaleSteps(max)), err = Infinity;
    for (const d of scaleSteps(max)) {
      const r = (babyH * d) / adultPx;
      if (r <= 1 && Math.abs(r - 0.75) < err) { err = Math.abs(r - 0.75); best = d; }
    }
    return best;
  }

  // ---------- 角色狀態 ----------
  const CELL = 68;
  const me = {
    x: VW() * (0.2 + Math.random() * 0.6), // 腳的中心點（CSS px）
    foot: innerHeight,                             // 腳底的 y
    vx: 0, vy: 0, dir: Math.random() < 0.5 ? 1 : -1,
    mode: 'free',      // free | held | air | hidden | busy
    surface: null,     // null＝螢幕底部；否則是站著的網頁元素
    anim: 'idle', frame: 0, frameT: 0, reverse: false, onEnd: null, onFrame: null,
    plan: null, planUntil: 0,
  };
  const followers = [];

  function W() { return CELL * S; }
  // 地板：視窗底；網頁底部有固定的框（cookie 提示、播放列、輸入框）就站在框上面，不擋按鈕。
  // 只算真的畫出來的那一塊：走到框的邊緣外面就掉回視窗底。
  let bar = null, barAt = 0;
  const painted = (cs) => {
    const bg = cs.backgroundColor.match(/[\d.]+/g);
    return (bg && (bg.length < 4 || +bg[3] > 0.3)) || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
  };
  function bottomBar() {
    const H = innerHeight, Wd = innerWidth;
    let fixedEl = null;
    for (const fx of [0.2, 0.5, 0.8]) {
      let el = document.elementsFromPoint(Wd * fx, H - 2).find((e) => e !== host && e !== document.documentElement);
      for (let d = 0; el && el !== document.body && el !== document.documentElement && d < 10; d++, el = el.parentElement) {
        if (el === host) break;
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
        const r = el.getBoundingClientRect();
        if (r.bottom >= H - 4 && r.height <= H * 0.3 && r.height >= 24 && cs.visibility !== 'hidden' && +cs.opacity > 0.1) fixedEl = el;
        break;
      }
      if (fixedEl) break;
    }
    if (!fixedEl) return null;
    // 框本身有底色就用它；透明的外層就找裡面最寬、有底色或框線的那塊
    // 只看「最外層」看得到的那塊：外框太高（例如輸入框打了好幾行）就不當成底部框，不會改去站框裡面的工具列
    let best = null;
    const ok = (r) => r.width >= 160 && r.height >= 24 && r.top >= H * 0.6 && r.top <= H - 16 && r.bottom >= H - 80;
    if (painted(getComputedStyle(fixedEl))) { const r = fixedEl.getBoundingClientRect(); return ok(r) ? { top: r.top, bottom: r.bottom, l: r.left, r: r.right } : null; }
    const walk = (el, depth) => {
      for (const c of el.children) {
        const r = c.getBoundingClientRect();
        if (r.width < 160 || r.height < 24) { if (depth < 6) walk(c, depth + 1); continue; }
        if (painted(getComputedStyle(c))) { if (ok(r) && (!best || r.width > best.width)) best = r; continue; }   // 有底色或框線的外框：裡面的不再看
        if (depth < 6) walk(c, depth + 1);
      }
    };
    walk(fixedEl, 0);
    return best ? { top: best.top, bottom: best.bottom, l: best.left, r: best.right } : null;
  }
  function floorY(x = me.x) {
    const now = performance.now();
    if (now - barAt > 1000) { barAt = now; try { bar = bottomBar(); } catch { bar = null; } }
    // 框底下有空間（像聊天輸入框浮在底部上方）：地板還是視窗底，可以從底下走過去；要站上去得跳（barEl 當成一般平台）
    return bar && x > bar.l + 6 && x < bar.r - 6 && !barRoom() ? Math.min(innerHeight, bar.top) : innerHeight;
  }
  function enterBar() {
    const rise = me.foot - bar.top;
    interrupt();
    if (canRise(rise)) return jumpOnto(barEl, Math.max(bar.l + W() * 0.4, Math.min(bar.r - W() * 0.4, me.x + me.dir * W() * 0.3)));
    me.x = me.x < (bar.l + bar.r) / 2 ? bar.l + 4 : bar.r - 4;   // 跳不上去：停在框旁邊
    me.dir = -me.dir; doIdle(2);
  }
  const barRoom = () => !!bar && innerHeight - (bar.bottom ?? innerHeight) >= (unit?.h || 36) * S * 0.85;
  // 底部的框當成平台：跟網頁元素一樣能站、能走下去
  const barEl = {
    get isConnected() { floorY(); return !!bar; },
    contains: () => false,
    getBoundingClientRect() { return bar ? { top: bar.top, bottom: bar.bottom, left: bar.l, right: bar.r, width: bar.r - bar.l, height: bar.bottom - bar.top } : { top: -999, bottom: -999, left: 0, right: 0, width: 0, height: 0 }; },
  };
  // 走到框邊緣外：掉下去；從旁邊走到框上：跳上去（不瞬移）
  function easeFoot(foot, fy, dt) {
    if (foot == null) return fy;
    if (foot < fy - 2) return Math.min(fy, foot + 900 * dt);
    if (foot > fy + 2) return Math.max(fy, foot - 700 * dt);
    return fy;
  }
  function surfaceTop() {
    if (!me.surface) return floorY();
    const r = me.surface.getBoundingClientRect();
    return r.top;
  }

  function sheetFor(id, colour) {
    const info = atlas.units[id];
    if (!info) return null;
    const c = info.colours ? (info.colours.includes(colour) ? colour : info.colours[0]) : null;
    return url(`sprites/${id}${c ? '@' + c : ''}.png`);
  }

  function framesOf(name, u = unit) { return (u && u.frames[name]) || 0; }
  function has(name, u = unit) { return framesOf(name, u) > 0; }

  // 沒有的動作用相近的代替
  const FALLBACK = { knead: 'idle', pounce: 'run', swipe: 'look', startle: 'happy', drink: 'eat', jumpup: 'happy', jumpdown: 'land', sitidle: 'idle', sleeploop: 'sleep',
                     stretch: 'idle', groom: 'look', shake: 'happy', trait1: 'happy', trait2: 'look' };
  function resolve(name) {
    let n = name;
    for (let i = 0; i < 3 && !has(n); i++) n = FALLBACK[n] || 'idle';
    return n;
  }

  function play(name, opts = {}) {
    const n = resolve(name);
    const prev = me.anim, pf = me.frame, ended = me.ended;
    me.ended = false;
    tweenFrom(ended ? prev : null, pf, n, opts);
    me.anim = n;
    me.reverse = !!opts.reverse;
    const total = framesOf(n);
    me.frame = me.reverse ? total - 1 : (LOOPS.has(n) && !opts.fromStart ? 1 : 0);
    me.frameT = 0;
    me.onEnd = opts.onEnd || null;
    me.onFrame = opts.onFrame || null;
    me.fps = opts.fps || FPS[n] || 16;
    me.loop = opts.loop ?? (LOOPS.has(n) && !opts.onEnd);
    me.range = opts.range || null;   // 只循環其中幾格（爬牆用起跳動畫裡「站起來伸手」那幾格、母雞用拍翅膀那幾格）
    if (me.range) me.frame = me.range[0];
  }

  // ---------- 換動作的過渡 ----------
  // 有些動作最後一格沒站回來（跳上去蹲著、撲完趴低）。下一個動作又是從站著開始的話，直接切會「跳一下」：
  //   atlas 的 settle：找到某個動作開頭（從站著蹲下去那幾格）跟這個姿勢很像的那格，倒著播回站姿（約 0.2 秒）
  //   atlas 的 pop：找不到像的，就把上一格淡出疊在新動作上
  //   只改畫出來的樣子，不動 me.anim（其他邏輯照舊）
  let tween = null;
  function tweenFrom(prev, pf, n, opts) {
    tween = null;
    const u = unit;
    if (!prev || !u?.start0?.includes(n) || opts.reverse || opts.range || me.mode !== 'free') return;
    const s = u.settle?.[prev];
    if (s && u.frames[s[0]] > s[1]) { const seq = []; for (let j = s[1]; j >= 0; j--) seq.push([s[0], j]); tween = { seq, t0: performance.now(), fps: 24 }; return; }
    if (u.pop?.includes(prev)) tween = { ghost: [prev, pf], t0: performance.now(), dur: 200 };
  }
  function drawPet(now) {   // now 是 rAF 的時間，可能比 tween.t0 早一點，所以下面都夾在 0 以上
    let a = me.anim, f = me.frame, ghost = false;
    if (tween && me.mode !== 'free') tween = null;
    if (tween?.seq) { const i = Math.max(0, Math.floor((now - tween.t0) / 1000 * tween.fps)); if (i < tween.seq.length) [a, f] = tween.seq[i]; else tween = null; }
    else if (tween?.ghost) {
      const k = Math.max(0, (now - tween.t0) / tween.dur);
      if (k < 1) { ghost = true; drawSprite(ghostEl, sheet, unit, tween.ghost[0], tween.ghost[1], me.x, me.foot, me.dir); css(ghostEl, 'opacity', (1 - k).toFixed(2)); }
      else tween = null;
    }
    css(ghostEl, 'display', ghost ? 'block' : 'none');
    drawSprite(petEl, sheet, unit, a, f, me.x, me.foot, me.dir, S, swing(now));
    // <測試>
    if (sw) host.dataset.rot = sw.rot.toFixed(3); else delete host.dataset.rot;
    // </測試>
    if (animRec) animRec.push(`${a}:${f}${ghost ? '+' + tween.ghost.join(':') : ''}`);   // 測試用：記下畫了哪幾格
  }
  let animRec = null;

  // ---------- 被拎著會晃：身體像掛在手上的擺，手往右甩、身體落在後面再盪回來 ----------
  // 身體重心當成繩子末端的一點（Verlet），繩子另一端是手；算出來的角度拿去以拎的那點為軸旋轉
  let sw = null;
  function swing(now) {
    if (me.mode !== 'held' || !me.hold) {
      if (sw) { sw.rot *= 0.6; if (Math.abs(sw.rot) < 0.01) sw = null; }   // 放手：很快轉正（接著是掉下來或翻滾）
      return sw ? { rot: sw.rot, grip: sw.grip } : null;
    }
    const [gx, gy] = gripOf(), px = me.hold.x, py = me.hold.y;
    const L = Math.max(10, (unit.ground - gy) * 0.6) * S;      // 拎的點到身體重心
    if (!sw || !sw.held) sw = { held: true, bx: px, by: py + L, ox: px, oy: py + L, t: now, rot: 0 };
    const dt = Math.min(0.05, Math.max(0.001, (now - sw.t) / 1000)); sw.t = now;
    const g = L * 50;                                           // 擺一次大約 0.9 秒
    const nx = sw.bx + (sw.bx - sw.ox) * 0.88, ny = sw.by + (sw.by - sw.oy) * 0.88 + g * dt * dt;
    sw.ox = sw.bx; sw.oy = sw.by;
    const dx = nx - px, dy = ny - py, d = Math.hypot(dx, dy) || 1;
    sw.bx = px + dx / d * L; sw.by = py + dy / d * L;
    let rot = Math.atan2(-(sw.bx - px), sw.by - py);           // CSS 的 rotate：順時針為正，身體往左盪就是正
    rot = 0.55 * Math.tanh(rot / 0.55);                        // 盪太大就收住（不會甩成水平）
    sw.rot = rot; sw.grip = [gx, gy];
    return { rot, grip: [gx, gy] };
  }

  function stepAnim(dt) {
    const total = framesOf(me.anim);
    if (!total) return;
    me.frameT += dt;
    const per = 1 / me.fps;
    while (me.frameT >= per) {
      me.frameT -= per;
      const prev = me.frame;
      me.frame += me.reverse ? -1 : 1;
      if (me.range && me.frame > me.range[1]) { me.frame = me.range[0]; continue; }
      // atlas 的 loopEnd = [t, e]：第 e 格跟第 t 格幾乎一樣，播到 e 就接回 t，一圈才不會「跳一下」
      const le = me.loop && !me.reverse && !me.range && unit?.loopEnd?.[me.anim];
      if (le && me.frame >= le[1]) { me.frame = le[0]; if (me.onFrame) me.onFrame(me.frame); continue; }
      const done = me.reverse ? me.frame < 0 : me.frame >= total;
      if (done) {
        if (me.loop) me.frame = me.reverse ? total - 1 : 1;
        else {
          me.frame = me.reverse ? 0 : total - 1;
          me.ended = !me.reverse;   // 正著播完：停在最後一格（換下一個動作時看要不要補過渡）
          const cb = me.onEnd; me.onEnd = null; me.onFrame = null;
          if (cb) cb();
          return;
        }
      }
      if (me.onFrame && prev !== me.frame) me.onFrame(me.frame);
    }
  }

  // 只在值有變的時候才寫 style，閒置時幾乎不碰 DOM（省 CPU）
  function css(el, prop, v) {
    const c = el._css || (el._css = {});
    if (c[prop] === v) return;
    c[prop] = v;
    el.style[prop] = v;
  }
  function drawSprite(el, sheet, u, anim, frame, x, foot, dir, sc = S, sway = null) {
    const w = CELL * sc;
    const row = atlas.anims.indexOf(anim);
    const cols = u._cols || (u._cols = Math.max(...Object.values(u.frames)));
    css(el, 'width', `${w}px`); css(el, 'height', `${w}px`);
    css(el, 'backgroundImage', `url("${sheet}")`);
    css(el, 'backgroundSize', `${cols * w}px ${atlas.anims.length * w}px`);
    css(el, 'backgroundPosition', `${-frame * w}px ${-row * w}px`);
    const top = foot - (u.ground + 1) * sc;
    const dr = u.drift?.[anim]?.[frame];   // 走路時身體在格子裡往前飄的那幾隻：每格往回拉，一圈接起來才不會退一步
    if (dr) x -= dr * sc * dir;
    const dp = window.devicePixelRatio || 1, snap = (v) => Math.round(v * dp) / dp;   // 對齊螢幕像素，移動時才不會一閃一閃
    let rot = '';
    if (sway && Math.abs(sway.rot) > 0.004) {   // 以拎的那點為軸轉（transform-origin 在底部中間）
      const qx = (sway.grip[0] * sc - w / 2) * dir, qy = sway.grip[1] * sc - w;
      rot = ` translate(${qx.toFixed(1)}px, ${qy.toFixed(1)}px) rotate(${sway.rot.toFixed(3)}rad) translate(${(-qx).toFixed(1)}px, ${(-qy).toFixed(1)}px)`;
    }
    css(el, 'transform', `translate(${snap(x - w / 2)}px, ${snap(top)}px)${rot} scaleX(${dir})`);
  }

  // ---------- 說話、特效 ----------
  let sayTimer = 0;
  // ---------- 說話佇列：提醒、上鉤這類重要的話有優先值，不會被平常的碎念蓋掉；同時來的照優先值排隊 ----------
  let talking = { pri: -1, until: 0, group: null };
  const talkQ = [], talkMem = {};
  function speak(topic, o = {}) {
    const T = globalThis.WEBPET_TALK, def = T?.TOPICS[topic];
    if (!def || !P() || !unit) return false;
    if (asleep()) return false;   // 睡著了不講話（魚上鉤也不喊；沒收的話醒來後的提醒會再講）
    const mem = def.keep ? (st.talk ||= {}) : talkMem;
    const bt = isBaby() && globalThis.WEBPET_BABY_TOPIC?.[topic];   // 寶寶講短的
    const text = bt ? pickFresh(bt) : T.choose(topic, { spec, id: st.active, baby: isBaby(), name: P().nick || spec.name, hour: new Date().getHours() }, mem);
    if (!text) return false;
    if (def.keep) save();
    const now = performance.now();
    const item = { text, group: def.group || topic, pri: o.pri ?? def.pri ?? 0, ms: o.ms ?? def.ms ?? 2400, until: now + (o.ttl ?? def.ttl ?? 10000) };
    if (item.pri <= 0 && hush()) return false;
    for (let i = talkQ.length - 1; i >= 0; i--) if (talkQ[i].group === item.group) talkQ.splice(i, 1);   // 同一組只留最新的一句
    if (now >= talking.until || item.pri > talking.pri || item.group === talking.group) showTalk(item);
    else { talkQ.push(item); talkQ.sort((a, b) => b.pri - a.pri); }
    return true;
  }
  function showTalk(item) {
    talking = { pri: item.pri, until: performance.now() + item.ms, group: item.group };
    sayRaw(item.text, item.ms);
  }
  function nextTalk() {
    const now = performance.now();
    while (talkQ.length && talkQ[0].until < now) talkQ.shift();   // 太久沒輪到的就不講了
    if (talkQ.length && now >= talking.until) showTalk(talkQ.shift());
  }
  function cancelTalk(group) {
    for (let i = talkQ.length - 1; i >= 0; i--) if (talkQ[i].group === group) talkQ.splice(i, 1);
    if (talking.group === group && performance.now() < talking.until) { clearTimeout(sayTimer); sayEl.classList.remove('show'); talking.until = 0; }
  }
  // 平常的碎念：優先值最低，正在講重要的話就不插嘴
  // 話量「安靜」：只有你剛碰牠、叫牠做事時才回話；提醒、魚上鉤（優先值 > 0）照講
  let touchT = -1e9;
  const touched = () => { touchT = performance.now(); };
  const hush = () => settings.talk === 'quiet' && performance.now() - touchT > 8000;
  const asleep = () => !!P()?.sleeping || me.anim === 'sleep' || me.anim === 'sleeploop';
  function say(text, ms = 1800, iconSrc) {
    if (text && (hush() || asleep())) return;   // 睡著了不講話；說夢話用 sayRaw
    if (text && talking.pri > 0 && performance.now() < talking.until) return;
    if (text) talking = { pri: 0, until: performance.now() + ms, group: null };
    sayRaw(text, ms, iconSrc);
  }
  function sayRaw(text, ms = 1800, iconSrc) {
    if (text) TH.more(text);
    sayEl.innerHTML = '';
    if (iconSrc) { const i = document.createElement('img'); i.src = iconSrc; i.alt = ''; sayEl.appendChild(i); }
    if (text) sayEl.append(text);
    if (text && ms >= 2500) sayEl.appendChild(closeBtn('關閉對話框', () => { clearTimeout(sayTimer); sayEl.classList.remove('show'); talking.until = 0; setTimeout(nextTalk, 300); }));   // 講比較久的才放關閉鈕
    host.dataset.say = text || '';
    sayEl.classList.add('show');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { sayEl.classList.remove('show'); setTimeout(nextTalk, 350); }, ms);
  }
  function placeSay() {
    css(sayEl, 'left', `${Math.round(me.x)}px`);
    css(sayEl, 'top', `${Math.round(me.foot - (unit.ground - 6) * S - 10)}px`);
  }

  function fxSprite(src, x, y, size, keyframes, ms) {
    const el = document.createElement('img');
    el.className = 'fx'; el.src = src; el.alt = '';
    el.style.width = el.style.height = `${size}px`;
    el.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px)`;
    layer.appendChild(el);
    el.animate(keyframes(x - size / 2, y - size / 2), { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' })
      .finished.then(() => el.remove()).catch(() => el.remove());
  }
  function hearts(n = 3) {
    const headY = me.foot - (unit.ground - 10) * S;
    for (let i = 0; i < n; i++) {
      const dx = (Math.random() - 0.5) * 50;
      setTimeout(() => fxSprite(url('sprites/items/heart.png'), me.x + dx * 0.3, headY, 14 * S,
        (x, y) => [{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 1 },
                   { transform: `translate(${x + dx}px,${y - 46 * S * 0.6}px) scale(1)`, opacity: 1, offset: 0.6 },
                   { transform: `translate(${x + dx * 1.2}px,${y - 60 * S * 0.6}px) scale(.9)`, opacity: 0 }], 1100), i * 140);
    }
  }
  // 嚇到：身體抖一下、頭上跳出驚嘆號、噴兩滴冷汗（寶寶沒有發抖的動作，靠這個看得出來）
  function scareFx() {
    const headY = me.foot - bodyPx() * 0.9;
    petEl.animate([{ translate: '0 0' }, { translate: `${-2 * S}px 0` }, { translate: `${2 * S}px 0` }, { translate: `${-2 * S}px 0` }, { translate: `${2 * S}px 0` }, { translate: '0 0' }], { duration: 420, easing: 'steps(6)' });
    const m = document.createElement('div'); m.className = 'scare'; m.textContent = '!';
    m.style.fontSize = `${Math.max(18, Math.round(14 * S))}px`; layer.appendChild(m);
    const x = me.x - me.dir * bodyPx() * 0.55;   // 頭的後面那側，不被對話框蓋到
    m.animate([{ transform: `translate(${x}px,${headY}px) scale(.3)`, opacity: 1 }, { transform: `translate(${x}px,${headY - 10 * S}px) scale(1.15)`, opacity: 1, offset: 0.25 }, { transform: `translate(${x}px,${headY - 9 * S}px) scale(1)`, opacity: 1, offset: 0.8 }, { transform: `translate(${x}px,${headY - 9 * S}px) scale(1)`, opacity: 0 }], { duration: 900, fill: 'forwards' }).finished.then(() => m.remove(), () => m.remove());
    for (const side of [-1, 1]) {
      const d = document.createElement('div'); d.className = 'drop'; layer.appendChild(d);
      const x0 = me.x + side * bodyPx() * 0.3, y0 = headY + 4 * S;
      d.animate([{ transform: `translate(${x0}px,${y0}px)`, opacity: 1 }, { transform: `translate(${x0 + side * 14 * S}px,${y0 + 10 * S}px)`, opacity: 0 }], { duration: 500, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'forwards' }).finished.then(() => d.remove(), () => d.remove());
    }
  }
  function droplets() {
    const cy = me.foot - (unit.ground - 30) * S;
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('div');
      d.className = 'drop';
      layer.appendChild(d);
      const a = Math.random() * Math.PI - Math.PI, sp = 40 + Math.random() * 60;
      const x0 = me.x + (Math.random() - 0.5) * 30 * S, y0 = cy;
      d.animate([{ transform: `translate(${x0}px,${y0}px)`, opacity: 1 },
                 { transform: `translate(${x0 + Math.cos(a) * sp}px,${y0 + Math.sin(a) * sp + 40}px)`, opacity: 0 }],
        { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'forwards' }).finished.then(() => d.remove());
    }
  }
  function zzz() {
    // 從頭的位置冒出來：躺著的時候頭大約在身體高度一半、朝向的那一側
    const x = me.x + me.dir * W() * 0.22, y = me.foot - W() * 0.32;
    const el = document.createElement('div');
    el.className = 'fx';
    el.textContent = 'z';
    el.style.cssText += `font: 800 ${Math.max(11, 7 * S)}px/1 system-ui; color: #7C78B0; text-shadow: 0 1px 0 #fff, 1px 0 0 #fff;`;
    layer.appendChild(el);
    el.animate([{ transform: `translate(${x}px,${y}px) scale(.6)`, opacity: 0 },
                { transform: `translate(${x + 8}px,${y - 20}px) scale(1)`, opacity: 1, offset: .3 },
                { transform: `translate(${x + 18}px,${y - 48}px) scale(1.2)`, opacity: 0 }], { duration: 2200, fill: 'forwards' })
      .finished.then(() => el.remove());
  }

  // ---------- 物品（飯碗、水碗、便便） ----------
  const items = new Set();
  function addItem(kind, x, opts = {}) {
    const el = document.createElement('img');
    el.className = `item ${kind}`;
    el.src = url(`sprites/items/${kind}.png`);
    el.alt = kind === 'poop' ? '便便（點一下清掉）' : '';
    const size = (opts.size || 32) * WS * (opts.body ? bodyK() : 1);
    el.style.width = el.style.height = `${size}px`;
    const it = { el, kind, x, size, surface: opts.surface || null, id: opts.id };
    items.add(it);
    layer.insertBefore(el, petEl);
    placeItem(it);
    el.animate([{ transform: el.style.transform + ' scale(.2)', opacity: 0 }, { transform: el.style.transform, opacity: 1 }],
      { duration: 260, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    return it;
  }
  function placeItem(it) {
    const base = it.surface ? it.surface.getBoundingClientRect().top : floorY(it.x);
    if (it.carried) { it.x = me.x + me.dir * ((unit?.mouth ?? 22) - 2) * S; it.lift = (isBaby() ? 8 : 12) * S; }
    // 滾動的旋轉要接在位移後面（用 CSS 的 rotate 屬性會繞著畫面左上角轉，球就飛到畫面最上面）
    css(it.el, 'transform', `translate(${Math.round((it.x - it.size / 2) * 10) / 10}px, ${Math.round((base - (it.h || it.size) + 2 - (it.lift || 0)) * 10) / 10}px)${it.rot ? ` rotate(${Math.round(it.rot)}deg)` : ''}`);
  }
  function removeItem(it, sparkle) {
    items.delete(it);
    if (sparkle) {
      it.el.animate([{ opacity: 1, filter: 'brightness(1)' }, { opacity: 0, filter: 'brightness(2)' }], { duration: 300, fill: 'forwards' })
        .finished.then(() => it.el.remove());
    } else it.el.remove();
  }

  // ---------- 存檔：設定（同步）＋共用存檔 webpet_state（所有分頁、小視窗共用） ----------
  const P = () => (st && st.active ? st.owned[st.active] : null);
  const N = () => P().needs;
  const clamp = ST.clamp;
  const WRITER = Math.random().toString(36).slice(2);
  function save(now) { st._w = WRITER; ST.save(st, now); }
  const hooks = {
    coins: (n) => coinPop(n),
    achievement: (a) => toast(`<img class="ti" src="${url(globalThis.WEBPET_ACH_SRC?.(a.id, st?.active) || 'sprites/items/coin.png')}" alt="">解鎖成就：<b>${a.name}</b>　+${globalThis.WEBPET_ACH_PRIZE?.(a) ?? EARN.achievement}${Object.entries(a.gift || {}).map(([k, n]) => `、${globalThis.WEBPET_ITEMS[k]?.name || k} ×${n}`).join('')} 小魚乾`, { label: '分享', q: `kind=ach&id=${a.id}` }),
    grew: () => later(growUp, 400),
    hatched: (n) => { toast(`孵出${n > 1 ? ` ${n} 隻` : '一隻'}小雞了！`); if (st.active === 'hen') { setupFollowers(); hearts(3); } },
  };
  function love(n) {
    const p = P(); if (!p) return;
    const before = ST.level(p);
    p.love = (p.love || 0) + n;
    loveUp(before);
  }
  function loveUp(before) {
    const after = ST.level(P());
    if (after > before) { toast(`和${esc(P().nick || spec.name)}的親密度升到 <b>${after}</b> 級！`); hearts(5); }
  }
  function bump(stat, n = 1) { ST.bump(st, stat, n, hooks); save(); }
  function earn(n, why) { ST.earn(st, n, why, hooks); save(); }
  function grow(n) { ST.grow(st, n, hooks); save(); }
  function gainExp(n) { love(n); grow(n); }
  // 今天的計數（摸摸給了多少、陪伴幾分鐘、零頭的小魚乾），跨日就重來
  function daily() {
    const d = ST.today();
    if (st.daily?.d !== d) st.daily = { d, rub: 0, min: 0, acc: st.daily?.acc || 0 };
    return st.daily;
  }
  function coinPop(n) {
    if (!n || me.mode === 'hidden' || !unit) return; // 還沒載入完（例如開頁時的簽到）就不跳動畫
    const el = document.createElement('div');
    el.className = 'coin';
    el.innerHTML = `<img src="${url('sprites/items/coin.png')}" alt="">+${n}`;
    layer.appendChild(el);
    const x = me.x, y = me.foot - (unit.ground + 4) * S;
    el.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,0)`, opacity: 0 },
                { transform: `translate(${x}px,${y - 14}px) translate(-50%,0)`, opacity: 1, offset: .25 },
                { transform: `translate(${x}px,${y - 40}px) translate(-50%,0)`, opacity: 0 }], { duration: 1400, easing: 'ease-out' })
      .finished.then(() => el.remove());
  }
  function growUp() {
    toast(`${esc(P().nick || spec.name)}長大了！　+${EARN.grow} 小魚乾`, { label: '分享', q: 'kind=pet' });
    applyPet(true);
    hearts(6);
    once('happy');
  }
  let toastTimer = 0;
  // act：{ label, q }＝旁邊多一顆按鈕（例如「分享」，打開分享頁）
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);   // 玩家取的名字放進 toast 前要跳脫
  function toast(html, act) {
    TH.more(html);
    toastEl.querySelector('.t').innerHTML = html;
    if (act) {
      const b = document.createElement('button'); b.className = 'ta'; b.textContent = act.label;
      b.addEventListener('click', () => { chrome.runtime.sendMessage({ type: 'share', q: act.q }).catch(() => {}); toastEl.classList.remove('show'); });
      toastEl.querySelector('.t').appendChild(b);
    }
    toastEl.classList.toggle('up', !!globalThis.WEBPET_FISHING?.active() || !!globalThis.WEBPET_ANGLE?.onPage?.());
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), act ? 8000 : 3200);
  }

  // ---------- 行為 ----------
  function stopPlan() { me.plan = null; }
  let token = 0;
  function later(fn, ms) { const t = token; setTimeout(() => { if (t === token) fn(); }, ms); }
  function interrupt() { token++; const wasHop = me.plan?.kind === 'hop' && !me.plan.landed; me.plan = null; if (wasHop && me.mode === 'free') dropDown(); for (const it of placedEls.values()) if (it.carried) { it.carried = false; it.lift = 0; it.el.style.pointerEvents = ''; it.placed.x = it.x / VW(); } for (const it of [...items]) if (it.kind !== 'poop' && !it.placed && it.kind !== 'gift' && it !== pendingFood?.it) removeItem(it); }
  function free() { return me.mode === 'free' && !me.plan; }

  function setPlan(p) { me.plan = p; }

  // 走到某個 x（同一個平面上）
  // force：你叫牠做的事（吃你放的飯、撿你丟的球、賽跑、叫回來）。其他自己想走的，在「待著」時一律不走，原地坐下
  let userUntil = 0;   // 你剛叫牠做事（放飯、丟球、賽跑、叫回來）的這段時間內，「待著」也會走過去
  const userAsked = (ms = 20000) => { userUntil = performance.now() + ms; };
  function walkTo(x, then, run = false, force = false) {
    if (settings.stay && !force && performance.now() > userUntil && Math.abs(x - me.x) > 4) { stopPlan(); return doSit(10 + Math.random() * 15); }
    setPlan({ kind: 'walk', x, then, run });
    me.dir = x > me.x ? 1 : -1;
    play(run ? 'run' : 'walk');
  }

  function stand(then) {
    // 從坐／睡的姿勢站起來：把坐下（或躺下）的動作倒著播
    const a = me.anim;
    if (a === 'sitidle' || a === 'sit') play('sit', { reverse: true, onEnd: then });
    else if (a === 'sleeploop' || a === 'sleep') play('sleep', { reverse: true, onEnd: then, fps: 22 });
    else if (a === 'knead') play('idle', { onEnd: then });
    else then();
  }

  function doIdle(sec) {
    setPlan({ kind: 'wait', until: performance.now() + sec * 1000 });
    play('idle');
  }

  function doSit(sec) {
    setPlan({ kind: 'busy' });
    play('sit', { onEnd: () => { play('sitidle'); setPlan({ kind: 'wait', until: performance.now() + sec * 1000, after: (n) => stand(n) }); } });
  }

  let perching = false;
  // told：你叫牠睡的（選單、小視窗）。睡到你叫醒、餵牠、拎起來、洗澡才醒，不會自己睡飽就起來，吵也不醒
  function doSleep(sec, told = false) {
    // 鳥：先飛到網頁上的平台再睡（像停在樹枝上），不要倒在地上
    if (spec?.special === 'fly' && !isBaby() && !me.surface && me.mode === 'free' && settings.pageAware && !settings.stay && !perching) {
      scanPlatforms();
      if (platforms.length) {
        const el = platforms[Math.floor(Math.random() * platforms.length)], q = el.getBoundingClientRect();
        perching = true;
        return flyTo(q.left + W() * 0.5 + Math.random() * Math.max(1, q.width - W()), q.top, el, () => doSleep(sec, told));
      }
    }
    perching = false;
    P().sleeping = true; if (told) P().sleepTold = true; save();
    setPlan({ kind: 'busy' });
    play('sleep', { onEnd: () => { play('sleeploop'); setPlan({ kind: 'sleep', until: P().sleepTold ? Infinity : performance.now() + sec * 1000 }); } });
  }
  function wake(then) {
    P().sleeping = false; delete P().sleepTold; save();
    setPlan({ kind: 'busy' });
    stand(() => play('stretch', { onEnd: () => { stopPlan(); then && then(); } }));
  }

  function once(name, then, opts) {
    setPlan({ kind: 'busy' });
    play(name, { ...opts, onEnd: () => { stopPlan(); then && then(); } });
  }

  const isBaby = () => P()?.stage === 'baby';
  const focusing = () => st?.pomo?.mode === 'focus';
  function decide() {
    const r = Math.random();
    const hr = new Date().getHours();
    // 夜行動物（馬來貘、倉鼠）：白天多睡、晚上很有精神
    const dayNap = spec.nocturnal && hr >= 9 && hr < 18;
    const nightOwl = spec.nocturnal && (hr >= 20 || hr < 5);
    const lazy = dayNap ? Math.min(0.95, spec.lazy + 0.35) : nightOwl ? spec.lazy * 0.4 : spec.lazy;
    const night = hr < 6 && !spec.nocturnal;
    const bed = placedUse('bed');
    if (pendingFood) return goEat();
    // 釣魚時陪在池塘邊
    const spot = globalThis.WEBPET_FISHING ? globalThis.WEBPET_FISHING.spot() : (globalThis.WEBPET_ANGLE?.spot?.() || null);
    if (spot && !me.surface) {
      if (Math.abs(me.x - spot.x) > W() * 0.6) return walkTo(spot.x, () => { me.dir = spot.face; doSit(20 + Math.random() * 30); });
      if (spot.tank && (spec.cat || spec.fav === 'fish') && r < 0.2) { me.dir = spot.face; say('魚…', 1400); return once('look', () => doSit(8 + Math.random() * 10)); }
      if (r < (spot.angle ? 0.92 : 0.75)) { me.dir = spot.face; return Math.random() < 0.3 && spot.angle && has('sitidle') ? doSit(40 + Math.random() * 40) : doSit(15 + Math.random() * 30); }
    }
    // 乳牛：每天一瓶牛奶（早上六點後第一次有空時）
    if (spec.special === 'milk' && !isBaby() && !me.surface && P().milkDay !== ST.today() && new Date().getHours() >= 6) {
      P().milkDay = ST.today(); save();
      const give = () => dropLoot('milk', '今天的牛奶（點一下收下）', '收下牛奶，放進背包了', 'milks');
      if (has('trait1')) { say('哞～', 1400); return once('trait1', give); }
      give(); return doIdle(2);
    }
    // 需求優先
    if (P().sleepTold) return doSleep(0, true);   // 叫牠睡的：換頁、重新整理後繼續睡
    if (P().sleeping || N().energy < 18 || (night && Math.random() < 0.3) || (dayNap && Math.random() < 0.3)) return bed && !me.surface ? goUse(bed) : doSleep(40 + Math.random() * 80);
    if (st.poopDue && Date.now() > st.poopDue && !me.surface) { if (st.poops.length >= 8) st.poopDue = 0; else return doPoop(); }   // 地上最多 8 坨
    if (N().hunger < 25 && Math.random() < 0.4) return say(pick('hungry'), 2200), doSit(5);   // 跟平常講話一樣（不帶圖示、不放關閉鈕）
    if (st.poops.length >= 2 && Math.random() < 0.3) return say('臭臭…', 2200), doIdle(2);
    // 鳥：會自己飛（不用等其他事情都沒發生才飛）
    if (moveOf().fly && !settings.stay && !focusing() && Math.random() < 0.3) return flutter();
    if (moveOf().flap && !settings.stay && !focusing() && !me.surface && Math.random() < 0.06) return flapHop();
    // 你教的話：待著、還小也會講
    const taught = P().words || [];
    if (taught.length && !focusing() && Math.random() < 0.45) {
      const w = taught[Math.floor(Math.random() * taught.length)];
      say(Math.random() < 0.5 ? `${w}！${w}！` : w, 2200);
      return once(has('trait2') ? 'trait2' : 'happy', () => (settings.stay ? doSit(6 + Math.random() * 8) : null));
    }
    // 待著：原地坐、發呆、理毛，不走動
    if (settings.stay) return r < 0.12 && has('groom') ? once('groom', () => doSit(8 + Math.random() * 10)) : r < 0.6 ? doSit(12 + Math.random() * 25) : doIdle(4 + Math.random() * 6);
    // 番茄鐘專心時段：安靜陪在旁邊，不搗蛋、不亂跳
    if (focusing()) {
      if (r < 0.5) return doSit(20 + Math.random() * 30);
      if (r < 0.75) return doSleep(40 + Math.random() * 40);
      if (r < 0.9) return doIdle(4 + Math.random() * 6);
      return once('look');
    }
    if (pendingSkill && !me.surface && ST.skill(st) === pendingSkill) return runSkill(pendingSkill);
    // 心情：開心的會哼歌、蹦跳、比較黏人、愛玩玩具；心情差的嘆氣、躲到角落坐著、不太理你
    const mt = ST.moodTier(st), glum = mt.k === 'sad' || mt.k === 'gloomy';
    if (mt.k === 'happy' && Math.random() < 0.08) { say(Math.random() < 0.5 ? '♪～' : pick('happy') || '♪', 1600); return once(has('happy') ? 'happy' : 'look', () => doIdle(1 + Math.random() * 2)); }
    if (glum && Math.random() < (mt.k === 'gloomy' ? 0.5 : 0.3)) {
      const sigh = () => say(['唉…', '悶悶的…', '……', '沒心情'][Math.floor(Math.random() * 4)], 2000);
      if (me.surface || settings.stay || Math.random() < 0.5) { sigh(); return doSit(20 + Math.random() * 30); }
      const [lo, hi] = bounds(), cx = me.x - lo < hi - me.x ? lo : hi;   // 走到比較近的那個角落
      return walkTo(cx, () => { me.dir = cx === lo ? -1 : 1; sigh(); doSit(25 + Math.random() * 35); });
    }
    if (settings.pageAware && pageReact()) return;
    if (spec.special === 'fly' && birdMove(Math.random())) return;
    // 暹羅：話很多
    if (spec.chatty && Math.random() < 0.15) say(pick(Math.random() < 0.5 ? 'pet' : 'happy') || '喵～', 1600);
    // 黏人程度：游標在畫面上時，黏人的動物會走過去討摸
    if (!me.surface && mouse.x >= 0 && performance.now() - mouse.moved < 5000 && Math.random() < (spec.social ?? 0.5) * 0.14 * (mt.k === 'happy' ? 1.8 : glum ? 0 : 1)) {
      const tx = Math.max(W(), Math.min(VW() - W(), mouse.x - Math.sign(mouse.x - me.x || 1) * W() * 0.5));
      return walkTo(tx, () => { me.dir = mouse.x > me.x ? 1 : -1; if ((spec.social ?? 0.5) > 0.6) say(pick('pet') || '♪', 1600); once('look', () => doSit(4 + Math.random() * 6)); });
    }
    // 長頸鹿：去網頁上高高的圖片旁邊，伸長脖子吃「葉子」
    if (spec.special === 'browse' && !isBaby() && !me.surface && settings.pageAware && has('trait1') && r < 0.12) {
      const tree = tallThing();
      if (tree) return walkTo(tree, () => { say('嫩葉…', 1400); once('trait1', () => { N().hunger = clamp(N().hunger + 4); N().mood = clamp(N().mood + 3); save(); doIdle(2); }); });
    }
    // 黃金獵犬：自己把球叼過來，要你丟
    if (spec.special === 'fetch' && !isBaby() && !me.surface && r < 0.06) {
      const ball = [...placedEls.values()].find((it) => ITEMS[it.placed.item]?.fetch && !it.surface);
      if (ball && mouse.x >= 0) { fetchJob = { it: ball, from: Math.max(W(), Math.min(VW() - W(), mouse.x)) }; stepFetch(); if (!fetchJob) return; }
    }
    // 放在網頁上的玩具、小窩
    const onsen = placedUse('bath');
    if (!me.surface && onsen && (spec.special === 'onsen' || spec.special === 'swim') && r < 0.1) return goUse(onsen);
    if (!me.surface && st.placed.length && r < (mt.k === 'happy' ? 0.2 : glum ? 0.04 : 0.12)) {
      const pl = st.placed[Math.floor(Math.random() * st.placed.length)];
      return goUse(pl);
    }
    // 一般閒逛（鳥：常常直接飛過去）
    if (r < 0.34 && spec.special === 'fly' && !isBaby() && Math.random() < 0.6) return flutter(1 + Math.floor(Math.random() * 2));
    if (r < 0.34 && me.surface && settings.pageAware && !settings.stay && Math.random() < 0.3) return spec.cat ? jumpDown() : stepOff();   // 走到邊緣就下去了
    if (r < 0.34) {
      const span = (me.surface ? me.surface.getBoundingClientRect().width : VW()) * (0.2 + Math.random() * 0.5);
      let tx = me.x + (Math.random() < 0.5 ? -1 : 1) * span;
      const [lo, hi] = bounds();
      tx = Math.max(lo, Math.min(hi, tx));
      // 企鵝：肚子貼地滑過去
      if (spec.special === 'slide' && !isBaby() && has('trait1') && Math.random() < 0.3) {
        const x0 = me.x, d = tx > me.x ? 1 : -1, dist = Math.abs(tx - x0); me.dir = d;
        setPlan({ kind: 'busy' });
        return play('trait1', { onFrame: (f) => { me.x = x0 + d * dist * Math.min(1, f / Math.max(1, framesOf('trait1') - 2)); }, onEnd: () => stopPlan() });
      }
      // 小馬：突然衝刺
      if (spec.special === 'race' && !isBaby() && Math.random() < 0.25) { say('衝！', 1000); return walkTo(tx, () => (has('trait1') ? once('trait1') : null), true); }
      // 柴犬：走到一半耍賴不走
      if (spec.special === 'stubborn' && !isBaby() && Math.random() < 0.15) return once('trait1', () => { say(pick('sleepy') || '不想動', 1600); doIdle(3); });
      return walkTo(tx, null, Math.random() < 0.12);
    }
    if (r < 0.34 + lazy * 0.25) return doIdle(2 + Math.random() * 4 * (0.5 + lazy));
    if (r < 0.62) return doSit(6 + Math.random() * 14 * lazy);
    if (r < 0.68) return once('look');
    if (r < 0.73) return once('stretch');
    if (r < 0.79) return once('groom');
    if (r < 0.81 && !isBaby() && has('trait1') && spec.special !== 'stubborn' && !spec.cat) {
      if (spec.special === 'howl') say('嗷嗚～', 1600);
      if (spec.special === 'browse') say('嫩葉…', 1400);
      if (spec.special === 'dig') return digTreasure();
      return once('trait1');
    }
    if (r < 0.83 && !isBaby() && has('trait2')) return once('trait2');
    if (r < 0.86 && spec.cat && !isBaby()) { setPlan({ kind: 'wait', until: performance.now() + 4000 }); return play('knead'); }
    if (r < 0.88 && lazy > 0.5) return doSleep(30 + Math.random() * 60);
    if (isBaby()) return doIdle(2); // 寶寶還不會跳上跳下、搗蛋
    if (r < 0.95 && settings.pageAware && me.surface && !settings.stay && Math.random() < 0.5 && hopUp()) return;
    if (r < 0.95 && settings.pageAware && !me.surface) return tryJumpUp();
    if (r < 0.98 && settings.pageAware && me.surface) return moveOf().fly ? flyTo(me.x + me.dir * W(), floorY(), null) : moveOf().flap ? flyTo(Math.max(W(), Math.min(VW() - W(), me.x + me.dir * W())), floorY(), null, null, 0, 'flap') : jumpDown();
    if (settings.mischief && spec.cat) return tryMischief(Math.random() < 0.5 ? 'knock' : 'press');   // 貓：玩網頁元素
    if (settings.mischief && spec.special === 'eggs' && Math.random() < 0.6) return tryMischief('peck');   // 母雞：把小圖示啄下去
    if (settings.mischief && spec.special === 'hoard' && Math.random() < 0.6) return tryMischief('stash'); // 倉鼠：塞進臉頰
    if (spec.special === 'race' && Math.random() < 0.5) return hurdles();                                  // 小馬：跨欄
    if (spec.special === 'bluff' && Math.random() < 0.5) return measureUp();                               // 小熊貓：跟大標題比高
    if (spec.special === 'stash' && settings.pageAware && Math.random() < 0.5)                             // 兔子：一個一個連結跳過去
      return hurdles({ sel: 'a[href]', minW: 24, minH: 10, solid: false, say: '蹦！', onTop: (el, next) => once(has('trait1') ? 'trait1' : 'happy', next) });
    if (spec.special === 'slide' && settings.pageAware && Math.random() < 0.5) return slideOnTop();            // 企鵝：在長長的元素上滑
    if (spec.special === 'milk' && settings.pageAware && Math.random() < 0.5) return grazePic();              // 乳牛：在草地的圖上吃草
    doIdle(2);
  }

  // 長頸鹿頭的高度附近的圖片（下緣在牠頭頂上方一點）→ 回傳要站的 x
  function tallThing() {
    const head = floorY() - (unit?.h || 60) * S, low = floorY() - (unit?.h || 60) * S * 0.4;
    const imgs = Array.from(document.images).slice(0, 80).map((i) => i.getBoundingClientRect())
      .filter((b) => b.width > 40 && b.bottom > head - 60 && b.bottom < low && b.left < VW() - W() && b.right > W());
    if (!imgs.length) return null;
    const b = imgs[Math.floor(Math.random() * imgs.length)];
    return Math.max(W(), Math.min(VW() - W(), b.left + b.width * (0.2 + Math.random() * 0.6)));
  }

  // ---------- 放在網頁上的玩具和小窩 ----------
  const PLACED_SIZE = { ball: 22, yarn: 24, frisbee: 26, mousetoy: 22, duck: 22, pompom: 18, bed: 46, cushion: 34, box: 40, hammock: 52, mat: 46, onsen: 50, pool: 54, tank: 66 };
  // 東西怎麼用：roll＝玩具（推、追、甩出去會滾）、bed＝睡覺、seat＝坐、bath＝泡澡（ITEMS 的 use）
  const useOf = (item) => ITEMS[item]?.use || item;
  const placedUse = (u) => st.placed.find((p) => useOf(p.item) === u);
  const placedEls = new Map(); // id -> item
  function placedOf(item) { return st.placed.find((p) => p.item === item); }
  function renderPlaced() {
    for (const [id, it] of placedEls) if (!st.placed.some((p) => p.id === id)) { removeItem(it); placedEls.delete(id); }
    for (const p of st.placed) {
      if (placedEls.has(p.id)) continue;
      const it = addItem(p.item, p.x * VW(), { size: PLACED_SIZE[p.item] || 28, id: p.id });
      it.el.classList.add('placed');
      it.el.title = `${ITEMS[p.item].name}（拖曳可以移動）`;
      it.placed = p;
      if (useOf(p.item) === 'roll') it.el.style.transformOrigin = '50% 55%';
      it.el.addEventListener('pointerdown', (e) => dragPlaced(e, it));
      placedEls.set(p.id, it);
    }
  }
  // 拖曳放好的東西：可以拖到任何地方。放在圖片、卡片的上緣附近就擺在上面，其他地方會掉回地上。
  // 球和毛線用力甩出去會滾，寵物會去追。
  function dragPlaced(e, it) {
    e.preventDefault(); e.stopPropagation();
    if (it.carried) return; // 正被叼著
    if (e.button !== 0) return;
    const samples = [[e.clientX, performance.now()]];
    const grabDy = (e.clientY) - (baseOf(it) - (it.h || it.size) - (it.lift || 0)); // 抓的位置離物品頂端多遠
    it.dragging = true; it.vy = 0;
    it.el.classList.add('dragging');
    const move = (ev) => {
      it.x = Math.max(20, Math.min(VW() - 20, ev.clientX)); it.vx = 0;
      if (it.surface) { it.lift = Math.max(0, baseOf(it) - floorY(it.x)) ; it.surface = null; }
      const top = ev.clientY - grabDy;
      it.lift = Math.max(0, floorY(it.x) - (top + (it.h || it.size)));
      samples.push([ev.clientX, performance.now()]);
      while (samples.length > 2 && performance.now() - samples[0][1] > 100) samples.shift();
    };
    const up = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      it.dragging = false;
      it.el.classList.remove('dragging');
      const a = samples[0], b = samples[samples.length - 1];
      const v = (b[0] - a[0]) / Math.max(0.016, (b[1] - a[1]) / 1000);
      const toy = useOf(it.placed.item) === 'roll';
      if (toy && Math.abs(v) > 250 && performance.now() - b[1] < 80) {
        // 丟出去：滾一段，寵物會追
        it.vx = Math.max(-1600, Math.min(1600, v * 0.8));
        fetchJob = { it, from: Math.max(W(), Math.min(VW() - W(), b[0] - Math.sign(v) * W())) }; userAsked();
        if (free() || me.plan?.kind === 'wait' || me.plan?.kind === 'walk') { stopPlan(); if (me.anim === 'sitidle' || me.anim === 'sleeploop') wakeIfSleeping(() => {}); else once('look'); }
      } else if (it.lift > 4 * S) {
        // 放在平台上（物品底部靠近某個元素的上緣），不然就掉下去
        const bottom = floorY(it.x) - it.lift;
        const surf = surfaceAt(it.x, bottom);
        if (surf) { it.surface = surf; it.lift = 0; const r = surf.getBoundingClientRect(); it.x = Math.max(r.left + it.size * 0.4, Math.min(r.right - it.size * 0.4, it.x)); }
      }
      it.placed.x = it.x / VW(); save();
      if (me.mode === 'free' && me.plan?.kind === 'walk') stopPlan(); // 本來正走過去：重新決定（東西換位置了）
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  const baseOf = (it) => (it.surface ? it.surface.getBoundingClientRect().top : floorY(it.x));
  // 拖碗（食物、水）：放開的地方有能站的東西就擺上去，不然掉到地上；寵物會改走過去
  // 拖曳碗、便便、禮物：移動超過幾個像素才算拖，不然放開時當成點一下（便便要能點掉、禮物要能點收）
  function dragLoose(e, it, onDrop) {
    if (e.button !== 0 || it.carried || it.sweeping) return;
    e.preventDefault(); e.stopPropagation();
    const grabDy = e.clientY - (baseOf(it) - (it.h || it.size) - (it.lift || 0)), x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    it.vy = 0;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!moved) { moved = true; it.dragging = true; it.el.classList.add('dragging'); }
      it.x = Math.max(20, Math.min(VW() - 20, ev.clientX));
      it.surface = null;
      it.lift = Math.max(0, floorY(it.x) - (ev.clientY - grabDy + (it.h || it.size)));
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      if (!moved) return it.onTap?.();
      it.dragging = false; it.el.classList.remove('dragging');
      if (it.lift > 4 * S) {
        const surf = surfaceAt(it.x, floorY(it.x) - it.lift);
        if (surf) { it.surface = surf; it.lift = 0; const r = surf.getBoundingClientRect(); it.x = Math.max(r.left + it.size * 0.4, Math.min(r.right - it.size * 0.4, it.x)); }
      }
      onDrop?.();
      if (me.mode === 'free' && me.plan?.kind === 'walk') stopPlan();   // 正走過去：重新決定
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  // 你丟我撿：球停下來就跑過去；狗叼回來放在你丟的地方，貓撲上去玩
  let fetchJob = null;
  function stepFetch() {
    const fj = fetchJob;
    if (!fj || Math.abs(fj.it.vx || 0) > 40 || me.mode !== 'free' || me.surface) return;
    if (me.plan && me.plan.kind !== 'wait') return;
    fetchJob = null;
    const it = fj.it;
    if (!placedEls.has(it.placed.id)) return;
    const side = me.x < it.x ? -1 : 1;
    if (me.anim === 'sleeploop') return;
    say(spec.dog ? '汪！' : '', 900);
    walkTo(it.x + side * ((unit.mouth ?? 22) - 2) * S, () => {
      me.dir = it.x >= me.x ? 1 : -1;
      if (!spec.dog) {
        // 貓和其他動物：撲上去再撥一下
        return once(spec.cat && !isBaby() ? 'pounce' : 'happy', () => { it.vx = (200 + Math.random() * 200) * me.dir * (spec.cat ? 1 : 0.5); N().mood = clamp(N().mood + 6); love(1); save(); });
      }
      // 狗：叼起來帶回去
      it.carried = true;
      it.el.style.pointerEvents = 'none';
      walkTo(fj.from, () => {
        it.carried = false; it.lift = 0; it.el.style.pointerEvents = '';
        it.x = me.x + me.dir * ((unit.mouth ?? 22) + 4) * S;
        it.placed.x = it.x / VW();
        N().mood = clamp(N().mood + 8); love(2); bump('fetches'); save();
        hearts(spec.special === 'fetch' ? 3 : 2);
        // 黃金獵犬：叼球是本能，放下時搖尾巴（叼球動作）
        if (spec.special === 'fetch' && !isBaby() && has('trait2')) return once('trait2', () => say('再丟一次！', 1500));
        once('happy', () => say(pick('happy') || '再丟一次！', 1500));
      }, true);
    }, true);
  }
  // 滾動的球、毛線
  function stepPlaced(dt) {
    for (const it of placedEls.values()) {
      if (it.dragging || it.carried) continue;
      // 放在平台上：平台被捲走、消失，或東西滾出邊緣 → 掉下來
      if (it.surface) {
        const r = it.surface.getBoundingClientRect();
        if (!it.surface.isConnected || r.top < 0 || r.top > innerHeight || it.x < r.left || it.x > r.right) {
          // 平台被捲出畫面或不見了：直接回到地上（以前從原本平台的位置掉，會先跑到畫面最上面再掉下來）
          const gone = !it.surface.isConnected || r.top < 0 || r.top > innerHeight;
          it.lift = gone ? 0 : Math.max(0, Math.min(floorY(it.x) - r.top, floorY(it.x) - 40)); it.surface = null; it.vy = 0;
          if (gone) { it.placed.x = it.x / VW(); save(); }
        }
      }
      // 空中：往下掉，落地小彈一下
      if (!it.surface && it.lift > 0) {
        it.vy = (it.vy || 0) + 2600 * dt;
        it.lift -= it.vy * dt;
        if (it.lift <= 0) {
          it.lift = 0;
          if (it.vy > 300) { it.vy = -it.vy * 0.25; it.lift = 0.01; } else it.vy = 0;
        }
      }
      if (!it.vx) continue;
      it.x += it.vx * dt;
      it.vx *= Math.pow(0.25, dt);
      if (it.x < 20 || it.x > VW() - 20) { it.x = Math.max(20, Math.min(VW() - 20, it.x)); it.vx = -it.vx * 0.5; }
      it.rot = ((it.x / (it.size * 0.5)) * 57) % 360;
      if (Math.abs(it.vx) < 8) { it.vx = 0; it.placed.x = it.x / VW(); save(); }
    }
  }
  function goUse(pl) {
    const it = placedEls.get(pl.id);
    if (!it || it.dragging || it.lift > 1) return doIdle(1);
    const kind = useOf(pl.item) === 'seat' ? 'cushion' : useOf(pl.item) === 'bath' ? 'onsen' : useOf(pl.item);
    // 東西放在平台上：先跳上去（人在別的平台上就先下來）
    if ((me.surface || null) !== (it.surface || null)) {
      if (me.surface) return stepOff(it.x);
      const r = it.surface.getBoundingClientRect();
      if (r.top < 60 || !canRise(floorY() - r.top)) return doIdle(1);
      const fromLeft = me.x < r.left + r.width / 2;
      const edge = fromLeft ? r.left + W() * 0.4 : r.right - W() * 0.4;
      const from = Math.max(W() * 0.4, Math.min(VW() - W() * 0.4, runUpX(r, floorY() - r.top, fromLeft)));
      return walkTo(from, () => jumpOnto(it.surface, edge, () => { if (me.surface === it.surface) goUse(pl); }));
    }
    const side = me.x < it.x ? -1 : 1;
    const standX = kind === 'bed' || kind === 'onsen' || kind === 'cushion' ? it.x : it.x + side * W() * (kind === 'tank' ? 0.55 : 0.32);
    walkTo(standX, () => {
      if (!placedEls.has(pl.id) || (me.surface || null) !== (it.surface || null) || Math.abs(me.x - standX) > W() * 0.5) return doIdle(1); // 走到一半東西被搬走了
      me.dir = it.x >= me.x ? 1 : -1;
      if (kind === 'bed') { say('', 1400, url(`sprites/items/${pl.item}.png`)); return doSleep(60 + Math.random() * 60); }
      if (kind === 'cushion') { N().mood = clamp(N().mood + 3); save(); return doSit(15 + Math.random() * 25); }
      if (kind === 'onsen') {
        // 水豚泡湯最開心；其他動物坐一下
        const waterLover = spec.special === 'onsen' || spec.special === 'swim';
        N().mood = clamp(N().mood + (waterLover ? 10 : 4)); N().clean = clamp(N().clean + 5); save();
        if (spec.special === 'swim') { say(pick('bath') || '噗噗', 1800); hearts(2); return once(isBaby() ? 'happy' : 'trait2', () => doSit(10 + Math.random() * 10)); }
        if (spec.special === 'onsen' && !isBaby() && has('trait1')) {
          // 水豚療癒：順便把背包裡的一顆雞蛋泡成溫泉蛋
          if (st.active === 'capy' && !isBaby() && (st.inv.egg || 0) > 0) { st.inv.egg -= 1; ST.addLoot(st, 'onsenegg'); save(); later(() => toast('水豚把一顆雞蛋泡成溫泉蛋了，在背包裡'), 1800); }
          say(pick('bath') || '好舒服', 1800); hearts(2); return once('trait1', () => doIdle(4));
        }
        return doSit(8 + Math.random() * 8);
      }
      // 球、毛線：撲上去或推一下，球滾出去再追
      const kick = (spec.dog ? 1 : 0.7) * (240 + Math.random() * 260) * me.dir;
      once(spec.cat ? 'pounce' : 'swipe', () => {
        it.vx = kick;
        N().mood = clamp(N().mood + 5); love(1); save(); hearts(1);
        if (Math.random() < 0.5) say(pick('happy') || '♪', 1200);
        if (ITEMS[pl.item]?.fetch && spec.dog) bump('fetches');
        if (Math.random() < 0.6) later(() => { if (free()) walkTo(Math.max(40, Math.min(VW() - 40, it.x)), () => once('happy'), true); }, 500);
      });
    }, Math.random() < 0.3);
  }

  // ---------- 貓咪送禮物 ----------
  function dropLoot(kind, title, thanks, stat) {
    const gx = me.x + me.dir * W() * 0.4;
    const it = addItem(kind, gx, { size: 24 });
    it.el.classList.add('gift');
    it.el.title = title;
    it.el.addEventListener('click', (e) => e.stopPropagation());
    it.el.addEventListener('pointerdown', (e) => dragLoose(e, it));   // 拖曳可以移動，點一下收下
    it.onTap = () => {
      if (it.taken) return; it.taken = true;
      ST.addLoot(st, kind); if (stat) bump(stat); save();
      toast(thanks);
      hearts(2); love(2);
      removeItem(it, true);
    };
    // 一分鐘沒點：自己收進背包（不會因為沒看到就不見）
    setTimeout(() => { if (items.has(it)) { ST.addLoot(st, kind); if (stat) bump(stat); save(); removeItem(it, true); } }, 60000);
  }
  function bringGift() {
    if (!free() || me.surface) return;
    dropLoot('gift', '貓咪送你的小禮物（點一下收下）', '收下小禮物，放進背包了');
    say('喵（給你）', 2000);
    once('happy');
  }
  // ---------- 技能（WEBPET_SKILLS）：每分鐘有機會觸發 ----------
  // 每分鐘擲一次；中了但牠正在忙（走路、玩、耍賴），就記著，等下次有空（decide）再做
  let pendingSkill = null;
  function skillTick() {
    const sk = ST.skill(st);
    if (!sk || focusing() || P().sleeping) return;
    const hr = new Date().getHours(), today = ST.today(), r = Math.random();
    const hit = {
      twig: r < 0.03, coins: r < 0.025, onsen: r < 0.012, bamboo: r < 0.025, clover: r < 0.012,
      forage: (hr >= 19 || hr < 5) && r < 0.04,
      hoard: r < 0.05 && P().hoardDay !== today,
      catch: r < 0.05 && P().catchDay !== today,
    }[sk];
    if (!hit) return;
    if (free() && !me.surface) runSkill(sk); else pendingSkill = sk;
  }
  function runSkill(sk) {
    pendingSkill = null;
    const today = ST.today();
    if (sk === 'twig') // 柴犬：叼回樹枝
      return once('look', () => { dropLoot('twig', '叼回來的樹枝（點一下收下）', '收下樹枝，放進背包了'); say('汪（撿到的）', 1600); once('happy'); });
    if (sk === 'coins') { // 吉娃娃：撿零錢，直接加
      const n = 5 + Math.floor(Math.random() * 16);
      return once('look', () => { say(`撿到 ${n} 小魚乾！`, 1800, url('sprites/items/coin.png')); earn(n, 'skill'); hearts(1); });
    }
    if (sk === 'forage') // 馬來貘：晚上帶回野果
      return once(has('trait1') ? 'trait1' : 'look', () => {
        // 四分之一是種子（給農場）
        const seed = Math.random() < 0.25 && globalThis.WEBPET_WORLD?.randomSeed(st);
        if (seed) { dropLoot(seed, `找到的${ITEMS[seed].name}（點一下收下）`, `收下${ITEMS[seed].name}，可以拿去農場種`); say('噗（找到種子）', 1600); }
        else { dropLoot('fruit', '找到的野果（點一下收下）', '收下野果，在背包的食物裡'); say('噗（找到吃的）', 1600); }
      });
    if (sk === 'bamboo') // 小熊貓：採竹子
      return once('stretch', () => { dropLoot('bamboo', '採回來的嫩竹子（點一下收下）', '收下嫩竹子，在背包的食物裡'); say('嘰（給你）', 1600); });
    if (sk === 'onsen') // 水豚：泡出溫泉蛋
      return once('look', () => { dropLoot('onsenegg', '泡好的溫泉蛋（點一下收下）', '收下溫泉蛋，放進背包了'); say('呼～', 1400); });
    if (sk === 'clover') // 兔子：四葉幸運草
      return once('look', () => { dropLoot('clover', '四葉幸運草（點一下收下）', '收下四葉幸運草，放進背包了'); say('！', 1400); once('happy'); });
    if (sk === 'hoard') { // 倉鼠：每天一包瓜子
      P().hoardDay = today; save();
      return once(has('trait1') ? 'trait1' : 'eat', () => {
        dropLoot('seeds', '囤好的瓜子（點一下收下）', '收下瓜子，在背包的食物裡'); say('吱（分你）', 1600);
        const seed = globalThis.WEBPET_WORLD?.randomSeed(st); // 倉鼠還多囤了一包種子
        if (seed) later(() => dropLoot(seed, `囤的${ITEMS[seed].name}（點一下收下）`, `收下${ITEMS[seed].name}，可以拿去農場種`), 900);
      });
    }
    if (sk === 'catch') { // 企鵝：每天抓一條海魚，直接進水桶
      P().catchDay = today;
      const f = ST.rollFish({ where: 'sea' });
      ST.catchFish(st, f.sp, f.cm, hooks); save();
      const name = globalThis.WEBPET_FISH[f.sp].name;
      say(`抓到${name}！`, 2200, url(`sprites/fish/${f.sp}.png`)); hearts(2);
      toast(`企鵝抓到一條 ${f.cm} 公分的${name}，放進水桶了`);
      return once(has('trait2') ? 'trait2' : 'happy');
    }
  }
  // 臘腸：在地上挖洞，挖出寶物
  function digTreasure() {
    if (!free() || me.surface || !has('trait1')) return;
    setPlan({ kind: 'busy' });
    play('trait1', { onEnd: () => {
      stopPlan();
      if (Math.random() < 0.6) {
        // 三成多是礦石（鍛造材料），其他是寶物
        const k = globalThis.WEBPET_WORLD?.digLoot() || 'treasure';
        dropLoot(k, k === 'ore' ? '挖到的礦石（點一下收下）' : '挖到的寶物（點一下收下）', k === 'ore' ? '收下礦石，放進背包了' : '收下寶物，放進背包了');
        say('挖到了！', 1800); once('happy');
      }
      else say('什麼都沒有…', 1600);
    } });
  }

  function bounds() {
    const half = W() * 0.32;
    if (!me.surface) return [half, VW() - half];
    const r = me.surface.getBoundingClientRect();
    return [Math.max(half, r.left + half * 0.6), Math.min(VW() - half, r.right - half * 0.6)];
  }

  // ---------- 照顧動作 ----------
  // 食物圖：飼料用碗、牧草用草堆，其他用商品圖
  const foodIcon = (food) => (food === 'kibble' ? 'bowl' : food === 'greens' ? 'greens' : food);
  const baseFood = () => (spec.food === 'greens' ? 'greens' : 'kibble');
  // 餵食：用滑鼠把食物拿起來、點地面放下，牠會走過去吃（見下面的「手上的東西」）
  let pendingFood = null;
  function canServe(food) {
    if (!(st.inv[food] > 0)) { say(food === baseFood() ? `沒有${ITEMS[food]?.name || '飼料'}了…` : '背包裡沒有了', 1600); return false; }
    return true;
  }
  // 點在圖片、卡片這類能站上去的東西上緣附近，碗就放在上面，寵物會跳上去吃；其他地方放在地面
  function surfaceAt(x, y) {
    if (y === undefined || !settings.pageAware) return null;
    scanPlatforms();
    for (const el of platforms) {
      const r = el.getBoundingClientRect();
      if (x < r.left + W() * 0.3 || x > r.right - W() * 0.3) continue;
      if (y < r.top - 50 * S || y > r.top + Math.min(r.height * 0.5, 40 * S)) continue;
      if (floorY() - r.top > innerHeight * 0.8 || r.top < 60) continue; // 太高跳不上去
      return el;
    }
    return null;
  }
  function serveFood(food, x, y) {
    food = ITEMS[food]?.kind === 'food' ? food : baseFood();
    if (!canServe(food)) return;
    const surface = surfaceAt(x, y);
    const [lo, hi] = surface ? (() => { const r = surface.getBoundingClientRect(); return [r.left + W() * 0.3, r.right - W() * 0.3]; })() : [W() * 0.5, VW() - W() * 0.5];
    x = Math.max(lo, Math.min(hi, x));
    if (pendingFood) removeItem(pendingFood.it);
    const it = addItem(foodIcon(food), x, { size: bowlSize(), surface, body: true });
    it.el.classList.add('grab'); it.el.title = '拖曳可以移動';
    it.el.addEventListener('pointerdown', (e) => dragLoose(e, it));
    pendingFood = { it, food }; userAsked(30000);
    if (me.mode !== 'free') return; // 被拎著、躲著：放下來之後自己會去吃
    if (me.anim === 'sleeploop' || me.anim === 'sleep') { P().sleeping = false; delete P().sleepTold; return wake(() => goEat()); }
    if (!me.plan || me.plan.kind !== 'busy') { stopPlan(); goEat(); }
  }
  function goEat() {
    const pf = pendingFood;
    if (!pf) return;
    const surf = pf.it.surface;
    if (surf) {
      const r = surf.getBoundingClientRect();
      if (!surf.isConnected || r.top < 40 || r.top > innerHeight || r.width < W()) { pf.it.surface = null; placeItem(pf.it); } // 平台不見了：碗掉到地上
    }
    const fs = pf.it.surface || null, cur = me.surface || null;
    if (cur !== fs) {
      const ty = fs ? fs.getBoundingClientRect().top : floorY(pf.it.x);
      if (ty >= me.foot - W() * 0.3) return cur ? wakeIfSleeping(() => stepOff(pf.it.x, true)) : null;   // 碗在比較低的地方：走下去／跳下去
      // 碗在上面：只跳得上一階。搆不到就在底下跳一跳，等你把碗挪低（15 秒內不重複）
      if (pf.stuck && performance.now() - pf.stuck < 15000) return doIdle(2);
      const r = fs.getBoundingClientRect(), rise = me.foot - r.top;
      const how = rise <= W() * 0.3 ? 'jump' : wayUp(fs, me.foot);
      if (how === 'climb') return cur ? wakeIfSleeping(() => stepOff(pf.it.x, true)) : wakeIfSleeping(() => goUp(fs, 'climb', () => { if (pendingFood === pf) goEat(); }));
      if (!how) { pf.stuck = performance.now(); return wakeIfSleeping(() => cantReach(pf.it.x)); }
      const fromLeft = me.x < r.left + r.width / 2;
      const edge = fromLeft ? r.left + W() * 0.4 : r.right - W() * 0.4;
      let from = runUpX(r, rise, fromLeft);
      if (cur) {
        const c = cur.getBoundingClientRect();
        from = Math.max(c.left + W() * 0.3, Math.min(c.right - W() * 0.3, from));
        if (Math.abs(from - edge) > W() * 2.2 && how !== 'fly') return wakeIfSleeping(() => stepOff(pf.it.x, true));   // 隔太遠跳不過去：先下來
      } else from = Math.max(W() * 0.4, Math.min(VW() - W() * 0.4, from));
      say(pick('hungry') || '開飯了！', 1400);
      return wakeIfSleeping(() => walkTo(from, () => {
        if (pendingFood !== pf) return;
        jumpOnto(fs, edge, () => { if (pendingFood === pf) goEat(); });
      }, true));
    }
    const bx = pf.it.x;
    const side = bx > me.x ? 1 : -1;
    const far = Math.abs(bx - me.x) > W() * 2.5;
    if (far) say(pick('hungry') || '開飯了！', 1400);
    wakeIfSleeping(() => walkTo(bx - side * mouthOff(), () => {
      if (pendingFood !== pf) return;
      me.dir = bx > me.x ? 1 : -1;
      setPlan({ kind: 'busy' });
      play('eat');
      later(() => {
        if (pendingFood !== pf) return;
        removeItem(pf.it, true);
        pendingFood = null;
        const r = ST.feed(st, pf.food, hooks);
        save();
        if (r?.full) { sayRaw('吃不下了…', 1600); return once('idle'); }
        if (r?.fav) { hearts(4); say('最喜歡這個！', 1800); }
        else if (r) say(pick('happy') || '吃飽了', 1600);
        if (spec.special === 'hoard' && !isBaby() && has('trait1')) { say('先塞進頰囊…', 1600); return once('trait1'); } // 倉鼠
        once('happy');
      }, 3600);
    }, far));
  }
  // 碗要放多遠：照每隻動物吃東西時嘴巴伸到哪（atlas 的 mouth）
  const bowlSize = () => 30;   // 實際大小再乘 WS×bodyK（寶寶已經在 bodyK 裡變小）
  const mouthOff = () => (unit?.mouth ?? 22) * S + bowlSize() * 0.15 * WS * bodyK();
  function drinkHere(fromPage) {
    const side = me.dir;
    const bx = me.x + side * mouthOff();
    const bowl = addItem('water', bx, { surface: me.surface, size: bowlSize(), body: true });
    setPlan({ kind: 'busy' });
    play('drink');
    later(() => {
      removeItem(bowl, true);
      if (fromPage) bump('drinks');
      once('shake', () => droplets());
      later(droplets, 200);
    }, 3200);
  }
  // 剪羊毛：拿剪刀在羊身上來回剪，剪下一團羊毛
  // 綿羊 4 小時長一次毛；羊駝兩天一次、剪下來是羊駝毛
  const woolReady = () => ['wool', 'fleece'].includes(ST.skill(st)) && Date.now() >= (P().woolAt || 0);
  function shearScrub(dist, x, y) {
    const now = performance.now();
    if (!hand.bathing) { hand.bathing = true; interrupt(); setPlan({ kind: 'bath', last: now }); play('idle', { loop: true }); }
    if (me.plan?.kind !== 'bath') return;
    me.plan.last = now;
    hand.scrub += dist;
    if (now - (hand.lastBubble || 0) > 110) {
      hand.lastBubble = now;
      const d = document.createElement('div');
      d.className = 'dust'; d.style.background = '#fbf7f0';
      const sz = (4 + Math.random() * 4) * S; d.style.width = d.style.height = `${sz}px`;
      layer.appendChild(d);
      d.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 1 }, { transform: `translate(${x + (Math.random() - .5) * 30 * S}px,${y + 24 * S}px)`, opacity: 0 }],
        { duration: 700, easing: 'ease-in', fill: 'forwards' }).finished.then(() => d.remove()).catch(() => d.remove());
    }
    const p = Math.min(1, hand.scrub / (700 * S));
    hand.bar.style.width = `${Math.round(p * 100)}%`;
    if (p >= 1) {
      dropHand();
      const fleece = ST.skill(st) === 'fleece';
      P().woolAt = Date.now() + (fleece ? 48 : 4) * 3600000; save();
      once('shake', () => {
        say(fleece ? '呣～輕鬆多了' : '涼快多了', 1600);
        const k = fleece ? 'fleece' : 'wool', nm = ITEMS[k].name;
        dropLoot(k, `剪下來的${nm}（點一下收下）`, `收下${nm}，放進背包了`, 'shears');
        const extra = st.gear?.shears3 ? 2 : st.gear?.shears2 ? 1 : 0;   // 好剪刀多一份、金剪刀多兩份
        for (let j = 0; j < extra; j++) later(() => dropLoot(k, `剪下來的${nm}（點一下收下）`, `剪刀多剪了一份${nm}`), 700 * (j + 1));
        gainExp(2);
      });
    }
  }
  // 洗澡：拿海綿在牠身上來回刷，刷夠了牠會甩水
  function bathScrub(dist, x, y) {
    const now = performance.now();
    const hate = (spec.hates || []).includes('bath');
    if (!hand.bathing) {
      hand.bathing = true;
      hand.clean0 = N().clean;
      interrupt();
      if (P().sleeping || me.anim === 'sleeploop') { P().sleeping = false; delete P().sleepTold; save(); }
      setPlan({ kind: 'bath', last: now });
      if (hate) {
        // 討厭洗澡的會先耍賴（柴犬躺地、貓嚇一跳），刷下去之後就乖乖讓你洗
        say(pick('bath') || '不要！', 1600);
        const refuse = spec.special === 'stubborn' && has('trait1') ? 'trait1' : 'startle';
        play(refuse, { onEnd: () => { if (me.plan?.kind === 'bath') play('idle', { loop: true }); } });
      } else play('idle', { loop: true });
    }
    if (me.plan?.kind !== 'bath') return;
    me.plan.last = now;
    hand.scrub += dist;
    if (now - (hand.lastBubble || 0) > 80) {
      hand.lastBubble = now;
      fxSprite(url('sprites/items/bubbles.png'), x + (Math.random() - 0.5) * 10 * S, y + (Math.random() - 0.5) * 8 * S, (10 + Math.random() * 10) * S,
        (a, b) => [{ transform: `translate(${a}px,${b}px) scale(.3)`, opacity: 0 },
                   { transform: `translate(${a}px,${b - 6}px) scale(1)`, opacity: 1, offset: .25 },
                   { transform: `translate(${a + (Math.random() - .5) * 24}px,${b - 40}px) scale(1.1)`, opacity: 0 }], 1300);
    }
    const need = 900 * S; // 大約來回刷 6～8 下
    const p = Math.min(1, hand.scrub / need);
    N().clean = Math.max(N().clean, hand.clean0 + (100 - hand.clean0) * p);
    hand.bar.style.width = `${Math.round(p * 100)}%`;
    if (p >= 1) {
      dropHand();
      once('shake', () => {
        say(hate ? '哼…是有比較香啦' : '香香的', 1800);
        N().clean = 100; N().mood = clamp(N().mood + (hate ? 0 : 6));
        gainExp(3); bump('baths'); earn(EARN.bath, 'bath');
      });
      later(droplets, 150); later(droplets, 450);
    }
  }
  function doPoop() {
    setPlan({ kind: 'busy' });
    play('poop', {
      onFrame: (f) => {
        if (f === 12) {
          const px = me.x - me.dir * W() * 0.22;
          st.poops.push({ x: px / VW(), id: Date.now() });
          st.poopDue = 0; save();
          renderPoops();
        }
      },
      onEnd: () => { stopPlan(); },
    });
  }
  function renderPoops() {
    for (const it of [...items]) if (it.kind === 'poop') removeItem(it);
    for (const p of st.poops) {
      const it = addItem('poop', p.x * VW(), { size: 18, id: p.id, body: true });
      it.el.title = '便便（點一下拿掃把掃掉，拖曳可以移動）';
      it.el.addEventListener('pointerdown', (e) => dragLoose(e, it, () => { p.x = it.x / VW(); save(); }));
      it.el.addEventListener('click', (e) => e.stopPropagation());
      it.onTap = () => {
        if (it.sweeping) return;
        it.sweeping = true;
        sweep(it, () => {
          st.poops = st.poops.filter((q) => q.id !== p.id);
          if (P()) N().clean = clamp(N().clean + 8);
          grow(2); bump('cleans'); earn(EARN.clean, 'clean');
          // 便便變肥料（農場用），乳牛兩份
          const fert = globalThis.WEBPET_WORLD?.poopToFertilizer(st); if (fert) toast(`掃起來做成肥料 ×${fert}，在背包裡`);
        });
      };
    }
  }
  // 掃把：來回掃三下，揚起灰塵，便便被掃走
  function sweep(it, done) {
    const b = document.createElement('img');
    b.className = 'broom'; b.alt = '';
    b.src = url('sprites/items/broom.png');
    const size = 34 * S;
    b.style.width = b.style.height = `${size}px`;
    layer.appendChild(b);
    const fy = it.surface ? it.surface.getBoundingClientRect().top : floorY(it.x);
    const x = it.x, dir = x < VW() / 2 ? -1 : 1; // 往螢幕外側掃
    const k = [];
    for (let i = 0; i <= 6; i++) {
      const sx = x + dir * (i % 2 ? 10 : -6) * S + dir * i * 2 * S;
      k.push({ transform: `translate(${sx - size * 0.25}px, ${fy - size + 2}px) rotate(${(i % 2 ? 18 : -10) * dir}deg)`, opacity: i === 0 ? 0 : 1 });
    }
    k.push({ transform: `translate(${x + dir * 30 * S - size * 0.25}px, ${fy - size - 6}px) rotate(0deg)`, opacity: 0 });
    b.style.transformOrigin = '25% 100%';
    b.animate(k, { duration: 1100, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => b.remove()).catch(() => b.remove());
    for (let i = 0; i < 3; i++) setTimeout(() => dust(x + dir * i * 6 * S, fy, dir), 180 + i * 300);
    // 便便被推著走、慢慢不見
    it.el.animate([{ translate: '0 0', opacity: 1 }, { translate: `${dir * 10 * S}px 0`, opacity: 0.8, offset: 0.6 }, { translate: `${dir * 26 * S}px 0`, opacity: 0 }],
      { duration: 1000, delay: 150, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => { items.delete(it); it.el.remove(); done(); }, 1150);
  }
  function dust(x, y, dir) {
    for (let i = 0; i < 4; i++) {
      const d = document.createElement('div');
      d.className = 'dust';
      const sz = (3 + Math.random() * 3) * S;
      d.style.width = d.style.height = `${sz}px`;
      layer.appendChild(d);
      const dx = dir * (8 + Math.random() * 18) * S, dy = -(4 + Math.random() * 10) * S;
      d.animate([{ transform: `translate(${x}px,${y - sz}px) scale(.6)`, opacity: .85 }, { transform: `translate(${x + dx}px,${y - sz + dy}px) scale(1.3)`, opacity: 0 }],
        { duration: 600 + Math.random() * 300, easing: 'ease-out', fill: 'forwards' }).finished.then(() => d.remove()).catch(() => d.remove());
    }
  }
  function wakeIfSleeping(then) {
    if (me.anim === 'sleeploop' || me.anim === 'sleep') wake(then);
    else if (me.anim === 'sitidle' || me.anim === 'sit') { setPlan({ kind: 'busy' }); stand(() => { stopPlan(); then(); }); }
    else { stopPlan(); then(); }
  }
  // 最近講過的 8 句先不講，免得一直重複
  const recentLines = [];
  function pickFresh(l) {
    if (!l || !l.length) return '';
    const ok = l.filter((x) => !recentLines.includes(x)), from = ok.length ? ok : l;
    const x = from[Math.floor(Math.random() * from.length)];
    recentLines.push(x); if (recentLines.length > 8) recentLines.shift();
    return x;
  }
  // 寶寶話少：用寶寶的那一套（叫聲、單字）；長大才講自己的台詞
  function pick(kind) { return isBaby() ? pickFresh(globalThis.WEBPET_BABY_LINES?.[kind]) || babyChat() : pickFresh(spec.lines?.[kind]); }
  function babyChat() {
    const B = globalThis.WEBPET_BABY_CHAT || {};
    return pickFresh(B[st.active] || (spec.cat ? B.cat : spec.dog ? B.dog : null) || B.any || ['嗯？']);
  }
  // 點一下：只是打招呼（看你一眼）；真正的摸摸是用滑鼠在牠身上來回搓
  let pokes = [];
  function poke() {
    if (!P()) return;
    const t = performance.now();
    pokes = pokes.filter((x) => t - x < 4000); pokes.push(t);
    if (spec.special === 'spit' && !isBaby() && pokes.length >= 3 && has('trait2') && me.mode === 'free') {
      pokes = []; stopPlan(); me.dir = mouse.x > me.x ? 1 : -1; say('呸！', 1400); return once('trait2', null), setTimeout(spitSplat, 350);
    }
    if (me.anim === 'sleeploop') return sayRaw('呼…', 1200);
    if (me.plan) return;
    once('look');
    if ((st.stats.pets || 0) < 5) say('按著在我身上來回搓～', 2200);
  }
  let rub = null;
  function onRubMove(e, pressed) {
    if ((press && !pressed) || hand || me.mode !== 'free' || !P()) return;
    const now = performance.now();
    if (!onPet(e.clientX, e.clientY)) return;
    if (!rub || now - rub.t > 450) rub = { lastX: e.clientX, lastY: e.clientY, dir: 0, leg: 0, rev: [], t: now, active: false, acc: 0, total: 0 };
    const dx = e.clientX - rub.lastX, dy = e.clientY - rub.lastY;
    rub.lastX = e.clientX; rub.lastY = e.clientY; rub.t = now;
    const ax = Math.abs(dx) >= Math.abs(dy);
    const v = ax ? dx : dy;
    if (Math.abs(v) < 1) return;
    const d = Math.sign(v) * (ax ? 1 : 2); // 左右或上下來回都算
    if (d !== rub.dir) { if (rub.leg > 4 * S) rub.rev.push(now); rub.dir = d; rub.leg = 0; }
    rub.leg += Math.abs(v);
    rub.rev = rub.rev.filter((t) => now - t < 900);
    if (!rub.active && rub.rev.length >= 2) startRub();
    if (!rub.active) return;
    if (me.plan?.kind === 'rub') me.plan.last = now;
    rub.acc += Math.hypot(dx, dy); rub.total += Math.hypot(dx, dy);
    if (rub.acc > 60 * S) {
      rub.acc = 0;
      hearts(1);
      ST.rubMood(P(), 2);   // 一直摸會膩，加得越來越少
      rub.ticks = (rub.ticks || 0) + 1;
      if (rub.ticks % 2 === 0 && daily().rub < EARN.rubDay) { daily().rub++; grow(1); const b = ST.level(P()); if (ST.rubLove(st, P())) loveUp(b); }   // 一天摸到上限後只剩愛心
      save();
    }
  }
  function startRub() {
    rub.active = true;
    bump('pets');
    const asleep = me.anim === 'sleeploop' || me.anim === 'sleep';
    const sitting = me.anim === 'sit' || me.anim === 'sitidle';
    // 睡著、在忙（吃飯、玩）：不換動作，只冒愛心；坐著的會站起來給你摸（原地，不會走掉）
    if (asleep) return sayRaw('呼…', 1200);
    if (!sitting && me.plan && me.plan.kind !== 'walk' && me.plan.kind !== 'wait') return;
    stopPlan();
    setPlan({ kind: 'rub', last: performance.now() });
    if (sitting) stand(() => { if (me.plan?.kind === 'rub') play('pet', { loop: true, fps: 12 }); });
    else play('pet', { loop: true, fps: 12 });
    if (Math.random() < 0.6) { const l = pick('pet'); if (l) say(l); }
  }
  function endRub() {
    const long = rub && rub.total > 400 * S;
    stopPlan(); rub = null;
    if (long && spec.special === 'stash' && !isBaby() && has('trait1')) { once('trait1'); say(pick('happy') || '♪', 1400); } // 兔子開心扭身跳
    else if (long) { once('happy'); if (Math.random() < 0.5) say(pick('happy') || '♪', 1400); }
    else play('idle');
  }
  // 滑鼠在不在牠身體上（不看透明的空白）
  function onPet(x, y) {
    if (me.mode === 'hidden') return false;
    const half = W() * (isBaby() ? 0.26 : 0.34);
    const top = me.foot - W() * (isBaby() ? 0.5 : 0.62);
    return x > me.x - half && x < me.x + half && y > top && y < me.foot + 2;
  }

  // ---------- 手上的東西：食物、海綿（跟著滑鼠走） ----------
  let hand = null;
  const mouse = { x: -1, y: -1, moved: 0 };
  function startHand(kind, food, target) {
    dropHand();
    closeMenu();
    globalThis.WEBPET_FISHING?.stop();
    if (!P() || (me.mode === 'hidden' && !target)) return;
    if (kind === 'food') { food = ITEMS[food]?.kind === 'food' ? food : baseFood(); if (!canServe(food)) return; }
    const el = document.createElement('div');
    el.className = 'hand';
    const size = Math.round(28 * WS * Math.sqrt(bodyK()));   // 海綿、剪刀、掃把：跟著大小設定，體型差很多時稍微調整
    const tip = kind === 'food' ? '點地上或圖片上緣放下' : kind === 'shears' ? '在羊身上來回剪' : kind === 'fishfood' ? '點魚缸撒飼料' : target === 'tank' ? '在魚缸玻璃上來回擦' : '在牠身上來回刷';
    el.innerHTML = `<img alt="" style="width:${size}px;height:${size}px"><span>${tip}<i>Esc 取消</i></span>${kind !== 'food' && kind !== 'fishfood' ? '<b><em></em></b>' : ''}`;
    el.querySelector('img').src = url(`sprites/items/${kind === 'food' ? foodIcon(food) : kind}.png`);
    layer.appendChild(el);
    hand = { kind, food, target, el, size, scrub: 0, bar: el.querySelector('em'), t: performance.now() };
    if (mouse.x < 0) { mouse.x = me.x + me.dir * W() * 0.6; mouse.y = me.foot - W() * 0.5; }
    moveHand();
    if (kind !== 'food' && !target && kind !== 'fishfood' && me.mode === 'free' && !me.plan) setPlan({ kind: 'wait', until: performance.now() + 15000 }); // 先站著等你
  }
  function moveHand() {
    if (!hand) return;
    hand.el.style.transform = `translate(${mouse.x - hand.size / 2}px, ${mouse.y - hand.size / 2}px)`;
  }
  function dropHand() {
    if (!hand) return;
    hand.el.remove();
    const wasBath = hand.bathing;
    hand = null;
    if (wasBath && me.plan?.kind === 'bath') { stopPlan(); play('idle'); }
  }
  let swallowClick = false;
  addEventListener('pointermove', (e) => {
    const dx = mouse.x < 0 ? 0 : e.clientX - mouse.x, dy = mouse.y < 0 ? 0 : e.clientY - mouse.y;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = performance.now();
    if (spec?.cat) trackTeaser(e.clientX, mouse.moved);
    if (!hand) return;
    moveHand();
    hand.t = performance.now();
    if (hand.kind === 'sponge' && me.mode === 'free' && onPet(e.clientX, e.clientY)) bathScrub(Math.hypot(dx, dy), e.clientX, e.clientY);
    else if (hand.kind === 'shears' && me.mode === 'free' && onPet(e.clientX, e.clientY)) shearScrub(Math.hypot(dx, dy), e.clientX, e.clientY);
  }, { capture: true, passive: true });
  addEventListener('pointerdown', (e) => {
    if (!hand) return;
    // 手上拿著東西時，點擊只給寵物用，不會按到網頁
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    swallowClick = true;
    if (e.button !== 0) return dropHand();
    if (hand.kind === 'food') {
      const food = hand.food;
      dropHand();
      serveFood(food, e.clientX, e.clientY);
    } else if (!onPet(e.clientX, e.clientY)) dropHand(); // 海綿：點旁邊＝收起來
  }, true);
  for (const t of ['click', 'mouseup', 'pointerup', 'contextmenu']) {
    addEventListener(t, (e) => {
      if (!swallowClick) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (t === 'click' || t === 'contextmenu') swallowClick = false;
    }, true);
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && hand) dropHand(); if (e.key === 'Escape' && race) { raceClear(); stopPlan(); play('idle'); } }, true);

  // ---------- 照顧選單（右鍵或長按寵物） ----------
  // 餵食：基本的飼料／牧草，加上背包裡牠會吃的食物（最愛的排前面）
  const foodsOnHand = () => [...(st.inv[baseFood()] > 0 ? [baseFood()] : []), ...Object.keys(st.inv).filter((k) => st.inv[k] > 0 && ITEMS[k]?.kind === 'food' && k !== baseFood() && WEBPET_EATS(st.active, k)).sort((x, y) => (y === spec.fav) - (x === spec.fav))].slice(0, 8);
  const FEED_MENU = () => [
    ...foodsOnHand().map((f) => ({ id: 'feed-' + f, label: ITEMS[f]?.name || '飼料', count: st.inv[f], icon: () => url('sprites/items/' + foodIcon(f) + '.png'), run: () => startHand('food', f) })),
    { id: 'back', label: '返回', sep: true, glyph: () => 'back', run: () => openMenu() },
  ];
  // ---------- 待辦、番茄鐘（右鍵選單）----------
  const dueTodos = () => (st?.todos || []).filter((t) => ST.todoDue(t, new Date()));
  const short = (t, n = 14) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  // 待辦子選單：列出該做的事，點一下就打勾
  const TODO_MENU = () => {
    const list = dueTodos().slice(0, 6);
    if (!list.length) return [{ id: 'todo-none', label: '今天該做的都做完了', glyph: () => 'check', run: () => { say('都做完了，好棒！', 1800); once('happy'); } }];
    return list.map((t) => ({ id: 'todo-' + t.id, label: short(t.text), glyph: () => 'box', run: () => {
      if (!ST.completeTodo(st, t.id, hooks)) return;
      save(); hearts(2); once('happy');
      const left = dueTodos().length;
      say(left ? `做完「${short(t.text, 8)}」！還有 ${left} 件` : '全部做完了！', 2000);
    } }));
  };
  function togglePomo() {
    if (st.pomo?.mode && st.pomo.mode !== 'idle') { ST.pomoStop(st); save(); say('先停下來', 1400); return; }
    ST.pomoStart(st, 'focus'); save();
    say(`專心 ${st.pomo.focus} 分鐘，我安靜陪你`, 2200);
  }
  // 照時段提醒待辦：早上、午後、傍晚各一次（有該做的事才說），一天最多三次；專心時、睡覺時不吵
  const TODO_SLOTS = [[9, 30], [13, 30], [17, 0]];
  function todoNag(now = new Date()) {
    if (focusing() || P().sleeping || me.mode !== 'free' || !free()) return;
    const d = ST.today(), mins = now.getHours() * 60 + now.getMinutes();
    let slot = -1;
    TODO_SLOTS.forEach(([h, m], i) => { if (mins >= h * 60 + m && mins < h * 60 + m + 90) slot = i; });   // 時段開始後一個半小時內提
    if (slot < 0) return;
    const nag = st.todoNag?.d === d ? st.todoNag : (st.todoNag = { d, done: [] });
    if (nag.done.includes(slot)) return;
    const list = dueTodos();
    nag.done.push(slot); save();
    if (!list.length) return;
    const first = short(list[0].text, 10);
    say(list.length > 1 ? `還有 ${list.length} 件事要做，先從「${first}」開始？` : `別忘了「${first}」喔`, 4200);
    if (has('happy')) once('happy');
  }

  const MENU = () => [
    { id: 'feed', label: '餵食', icon: () => url('sprites/items/' + foodIcon(baseFood()) + '.png'), run: () => { const fs = foodsOnHand(); if (!fs.length) { closeMenu(); say(`沒有吃的了…（商店有${ITEMS[baseFood()].name}）`, 2200); } else if (fs.length === 1) startHand('food', fs[0]); else openMenu(FEED_MENU()); } },
    { id: 'bath', label: '洗澡', icon: () => url('sprites/items/sponge.png'), run: () => startHand('sponge') },
    ...(woolReady() ? [{ id: 'shear', label: () => (ST.skill(st) === 'fleece' ? '剪羊駝毛' : '剪羊毛'), icon: () => url('sprites/items/shears.png'), run: () => startHand('shears') }] : []),
    ...(spec.special === 'race' && !isBaby() ? [{ id: 'race', label: '賽跑', glyph: () => 'flag', run: () => startRace() }] : []),
    ...(ST.hasTank(st) ? [{ id: 'tank', label: '魚缸', icon: () => url('sprites/items/tank.png'), run: () => openTank() }] : []),
    { id: 'todo', label: '待辦', glyph: () => 'check', count: dueTodos().length || '', run: () => openMenu(TODO_MENU()) },
    { id: 'pomo', label: () => (st.pomo?.mode === 'focus' ? '停止專心' : st.pomo?.mode === 'break' ? '結束休息' : '番茄鐘'), glyph: () => 'clock', run: () => togglePomo() },
    { id: 'sleep', label: () => (P().sleeping ? '叫醒' : '睡覺'), sep: true, glyph: () => (P().sleeping ? 'sun' : 'moon'), run: () => (P().sleeping ? wake() : wakeIfSleeping(() => doSleep(120, true))) },
    { id: 'stay', label: () => (settings.stay ? '自由活動' : '待著'), glyph: () => (settings.stay ? 'paw' : 'pin'), run: () => setStay(!settings.stay) },
    { id: 'hide', label: '躲起來', glyph: () => 'hide', run: () => goAway() },
  ];
  function openMenu(list = MENU()) {
    menuEl.innerHTML = '';
    for (const m of list) {
      if (m.sep) { const d = document.createElement('span'); d.className = 'sep'; menuEl.appendChild(d); }
      const b = document.createElement('button');
      b.setAttribute('role', 'menuitem');
      const lab = typeof m.label === 'function' ? m.label() : m.label;
      if (m.icon) { const i = document.createElement('img'); i.src = m.icon(); i.alt = ''; b.appendChild(i); }
      else { const g = document.createElement('span'); g.className = 'glyph'; g.innerHTML = `<i class="ic" style='--ic:${TH.icon(m.glyph())}'></i>`; b.appendChild(g); }
      b.append(lab);
      if (m.count) { const n = document.createElement('em'); n.textContent = m.count; b.appendChild(n); }
      b.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); m.run(); });
      menuEl.appendChild(b);
    }
    menuEl.hidden = false;
    const top = me.foot - (unit.ground - 2) * S - 8;
    menuEl.style.left = `${Math.max(150, Math.min(VW() - 150, me.x))}px`;
    menuEl.style.top = `${Math.max(80, top)}px`;
    menuEl.querySelector('button').focus();
  }
  function closeMenu() { menuEl.hidden = true; }
  // 影子 DOM 是 closed：從 document 看不到裡面，點選單時路徑只有 host，所以裡外分開判斷
  LIFE.on(document, 'pointerdown', (e) => { if (!menuEl.hidden && !e.composedPath().includes(host)) closeMenu(); }, true);
  root.addEventListener('pointerdown', (e) => { if (!menuEl.hidden && !e.composedPath().includes(menuEl)) closeMenu(); }, true);
  function saveSettings() { chrome.storage.sync.set({ webpet_settings: settings }); }
  function setStay(on) {
    settings = { ...settings, stay: on, stayAt: on ? me.x / VW() : null }; saveSettings();
    if (on) { interrupt(); if (me.mode === 'free') doSit(15); say('好，我待著', 1400); } else { say('出去玩！', 1200); stopPlan(); }
  }
  // 躲起來＝關掉「顯示寵物」：立刻消失，所有分頁一起；從小視窗或 Alt+P 叫回來
  function goAway(side = me.x < VW() / 2 ? -1 : 1) {
    closeMenu(); if (hand) dropHand(); if (race) raceClear();
    stopPlan(); hiddenSide = side;
    me.mode = 'free'; me.vx = me.vy = 0; me.thrown = false;
    css(host, 'display', 'none');
    bump('hides');
    settings = { ...settings, enabled: false }; saveSettings();
  }
  LIFE.on(document, 'keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  // ---------- 小馬賽跑：小馬跑到終點之前，用游標依序點完 5 面旗子就贏 ----------
  let race = null;
  const RACE_FLAGS = 5;
  function startRace() {
    if (race || me.mode !== 'free') return;
    interrupt();
    if (me.surface) { me.surface = null; me.foot = floorY(); }
    const fromLeft = me.x < VW() / 2;
    const x0 = fromLeft ? W() * 0.5 : VW() - W() * 0.5, x1 = fromLeft ? VW() - W() * 0.5 : W() * 0.5;
    race = { x0, x1, dir: fromLeft ? 1 : -1, next: 0, flags: [], els: [] }; userAsked(60000);
    say('來比賽！', 1400);
    wakeIfSleeping(() => walkTo(x0, raceCountdown, true));
  }
  function raceEl(cls, html) {
    const el = document.createElement('div');
    el.className = cls; el.innerHTML = html || '';
    layer.appendChild(el); race.els.push(el);
    return el;
  }
  function raceCountdown() {
    if (!race) return;
    me.dir = race.dir;
    setPlan({ kind: 'busy' });
    play('idle', { loop: true });
    const fin = raceEl('race-finish', '<span>終點</span>');
    fin.style.transform = `translate(${race.x1 - 2}px, ${floorY() - 90 * S}px)`; fin.style.height = `${90 * S}px`;
    const tip = raceEl('race-tip', '<span>小馬跑到終點前，依序點完 5 面旗子</span>');
    tip.appendChild(closeBtn('關閉說明', () => tip.remove()));
    tip.style.transform = `translate(${VW() / 2}px, ${Math.round(innerHeight * 0.08)}px) translate(-50%,0)`;
    const steps = ['3', '2', '1', '跑！'];
    steps.forEach((t, i) => later(() => {
      if (!race) return;
      say(t, 650);
      if (i === steps.length - 1) {
        setPlan({ kind: 'race', since: performance.now() }); race.running = true;
        play('run');
        raceFlag();
      }
    }, 300 + i * 700));
  }
  function raceFlag() {
    const n = race.next;
    const el = raceEl('race-flag', `<b>${n + 1}</b>`);
    el.setAttribute('role', 'button'); el.setAttribute('aria-label', `第 ${n + 1} 面旗子`);
    const sz = 30 * Math.max(1, S * 0.75);
    let x, y, tries = 0;
    do {
      x = VW() * (0.08 + Math.random() * 0.84); y = innerHeight * (0.14 + Math.random() * 0.56);
    } while (tries++ < 20 && race.last && Math.hypot(x - race.last[0], y - race.last[1]) < Math.min(VW(), innerHeight) * 0.3);
    race.last = [x, y];
    host.dataset.race = `${Math.round(x)},${Math.round(y)}`; // 測試用
    el.style.width = el.style.height = `${sz}px`;
    el.style.transform = `translate(${x - sz / 2}px, ${y - sz / 2}px)`;
    el.animate([{ scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!race || race.next !== n) return;
      race.next++;
      el.style.pointerEvents = 'none';
      el.animate([{ scale: 1, opacity: 1 }, { scale: 1.6, opacity: 0 }], { duration: 220, fill: 'forwards' });
      if (race.next >= RACE_FLAGS) raceEnd(true); else raceFlag();
    });
  }
  function stepRace(dt) {
    const p = me.plan;
    const speed = spec.run * 1.3 * S;
    me.dir = race.dir;
    me.x += race.dir * speed * dt;
    if ((race.dir > 0 && me.x >= race.x1) || (race.dir < 0 && me.x <= race.x1)) { me.x = race.x1; raceEnd(false); }
    return p;
  }
  function raceClear() {
    if (!race) return;
    for (const el of race.els) el.remove();
    race = null;
    host.dataset.race = '';
  }
  function raceEnd(win) {
    if (!race) return;
    raceClear();
    bump('races'); love(2);
    stopPlan();
    if (win) {
      bump('raceWins'); earn(EARN.race, 'race');
      toast(`跑贏小馬了！　+${EARN.race} 小魚乾`);
      say('你好快！', 1800); hearts(3);
      once('happy');
    } else {
      say('嘶！我贏了', 1800);
      once(has('trait1') ? 'trait1' : 'happy');
    }
    N().mood = clamp(N().mood + 6); save();
  }

  // ---------- 拎起來、甩、躲起來 ----------
  let press = null;
  petEl.addEventListener('contextmenu', (e) => { e.preventDefault(); if (me.mode === 'hidden') return; openMenu(); });
  // 寵物的格子比身體大很多：點在格子的空白處、或點在物品下半部時，改成拖那個物品
  function placedAt(x, y) {
    for (const it of [...placedEls.values()].reverse()) {
      const h = it.h || it.size, top = baseOf(it) - h + 2 - (it.lift || 0);
      if (x < it.x - it.size / 2 || x > it.x + it.size / 2 || y < top || y > top + h) continue;
      if (!onPet(x, y) || y > top + h * 0.55) return it;
    }
    return null;
  }
  petEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const under = placedAt(e.clientX, e.clientY);
    if (under) { if (P().sleeping && me.plan?.kind === 'sleep') { P().sleeping = false; delete P().sleepTold; save(); wake(); } return dragPlaced(e, under); }
    e.preventDefault();
    petEl.setPointerCapture(e.pointerId);
    press = { x0: e.clientX, y0: e.clientY, t0: performance.now(), grabbed: false, samples: [[e.clientX, e.clientY, performance.now()]],
              long: setTimeout(() => { if (press && !press.grabbed) { press.menu = true; openMenu(); } }, 550) };
  });
  petEl.addEventListener('pointermove', (e) => {
    if (!press) return onRubMove(e);
    const now = performance.now();
    press.samples.push([e.clientX, e.clientY, now]);
    while (press.samples.length > 2 && now - press.samples[0][2] > 90) press.samples.shift();
    // 按著在牠身上來回搓＝摸摸；拖出身體、往上拉、拉很遠＝抓起來
    if (press.rub) return onRubMove(e, true);
    const dist = Math.hypot(e.clientX - press.x0, e.clientY - press.y0);
    if (!press.grabbed && dist > 6) clearTimeout(press.long);
    if (!press.grabbed && me.mode === 'free') {
      onRubMove(e, true);
      if (rub?.active) { press.rub = true; return; }
    }
    const pull = !onPet(e.clientX, e.clientY) || press.y0 - e.clientY > 14 * Math.max(1, S / 2) || dist > W() * 0.6 || me.mode !== 'free';
    if (!press.grabbed && dist > 6 && pull) {
      press.grabbed = true;
      closeMenu();
      if (P().sleeping) { P().sleeping = false; delete P().sleepTold; save(); }
      interrupt();
      me.mode = 'held'; me.surface = null;
      petEl.classList.add('grabbing');
      play('held');
    }
    if (press.grabbed) {
      holdAt(e.clientX, e.clientY);
      const dx = e.clientX - press.samples[0][0];
      if (Math.abs(dx) > 3 && me.dir !== (dx > 0 ? 1 : -1)) { me.dir = dx > 0 ? 1 : -1; holdAt(e.clientX, e.clientY); }
    }
  });
  // 拎著的那個點：atlas 的 grip（後頸，橫的大動物是背中間）。手在哪，那一點就在哪
  function gripOf() { const g = unit.grip || [CELL / 2, unit.ground - 14]; return g; }
  function holdAt(cx, cy) {
    const [gx, gy] = gripOf();
    me.hold = { x: cx, y: cy };
    me.x = cx - (gx - CELL / 2) * S * me.dir;
    me.foot = cy + (unit.ground + 1 - gy) * S;
  }
  function endPress(e) {
    if (!press) return;
    clearTimeout(press.long);
    const p = press; press = null;
    petEl.classList.remove('grabbing');
    if (!p.grabbed) {
      if (p.menu || p.rub) return;
      return poke();
    }
    const a = p.samples[0], b = p.samples[p.samples.length - 1];
    const dt = Math.max(16, b[2] - a[2]) / 1000;
    const stale = performance.now() - b[2] > 60; // 停住一下才放手＝放下，不是丟
    const travel = Math.hypot(b[0] - a[0], b[1] - a[1]);
    me.vx = Math.max(-4000, Math.min(4000, (b[0] - a[0]) / dt));
    me.vy = Math.max(-3500, Math.min(3000, (b[1] - a[1]) / dt));
    scanPlatforms();   // 放手的時候重新看一次能站的地方（網頁可能捲動或變了）
    me.mode = 'air'; me.airT = 0; me.righted = false;
    me.thrown = !stale && travel > 70 * Math.max(1, S / 2) && Math.hypot(me.vx, me.vy) > 1500;
    if (me.thrown) { play('tumble', { fps: 24 }); bump('throws'); }
    else {
      me.vx *= stale ? 0 : 0.2; me.vy = Math.min(0, me.vy * 0.2); // 輕輕放手：直接往下掉
      // 拎著後頸時身體垂在手和腳之間：框的上緣落在「手～腳」這一段裡，就是把牠放在這個框上（像把貓放到桌上），
      // 不用讓腳剛好對準上緣；有好幾條邊（表格的格線、輸入框）就放在最上面那條
      if (settings.pageAware) {
        const hang = Math.max(12, me.foot - (p.samples[p.samples.length - 1]?.[1] ?? me.foot));
        let best = null;
        for (const el of platforms) {
          const r = el.getBoundingClientRect();
          if (me.x > r.left + 6 && me.x < r.right - 6 && r.top >= me.foot - hang - Math.max(8, bodyPx() * 0.4) && r.top <= me.foot + 6 && (!best || r.top < best.top)) best = { el, top: r.top };
        }
        if (best) return land(best.top, best.el);
      }
    }
  }
  petEl.addEventListener('pointerup', endPress);
  petEl.addEventListener('pointercancel', endPress);

  // 跳到一半被打斷（換分頁、被叫去做別的）：不停在半空中，自然掉下來
  function dropDown() {
    if (me.surface || me.foot >= floorY() - 2) { if (me.fps < 0.01) play('idle'); return; }
    me.mode = 'air'; me.airT = 0; me.thrown = false; me.righted = false; me.vx = 0; me.vy = 0;
    play(has('jumpdown') ? 'jumpdown' : 'idle', { loop: true });
  }
  function stepAir(dt) {
    const prevFoot = me.foot;
    me.airT = (me.airT || 0) + dt;
    // 鳥：翻一下就張開翅膀穩住，自己飛走，不會像石頭一樣掉下去
    if (spec.special === 'fly' && !isBaby() && me.airT > (me.thrown ? 0.35 : 0.06)) {
      const wasThrown = me.thrown, half = W() * 0.5;
      me.airT = 0; me.mode = 'free'; me.thrown = false; me.vx = me.vy = 0;
      me.x = Math.max(half, Math.min(VW() - half, me.x));
      me.foot = Math.max(90, me.foot);
      if (me.foot > floorY() - 12) { me.foot = floorY(); return once('land'); }
      if (wasThrown) say('啾！', 900);
      return flyTo(me.x + me.dir * 24, me.foot - (wasThrown ? 36 : 12), null, () => (settings.stay ? flyTo(me.x, floorY(), null) : flutter(Math.random() < 0.5 ? 1 : 0)), wasThrown ? 700 : 250);
    }
    // 貓：在空中扭回來，腳先著地
    if (spec.cat && me.thrown && !me.righted && me.vy > 0 && me.airT > 0.25 && has('jumpdown')) { me.righted = true; play('jumpdown', { loop: true }); }
    me.vy += G * dt;
    me.x += me.vx * dt;
    me.foot += me.vy * dt;
    // 甩出左右邊界＝躲起來
    const half = W() * 0.35;
    if (me.thrown && Math.abs(me.vx) > 1800 && ((me.vx < 0 && me.x < half) || (me.vx > 0 && me.x > VW() - half))) return goAway(me.vx < 0 ? -1 : 1);
    if (me.x < half) { me.x = half; me.vx = Math.abs(me.vx) * 0.35; }
    if (me.x > VW() - half) { me.x = VW() - half; me.vx = -Math.abs(me.vx) * 0.35; }
    if (me.foot < 40) { me.foot = 40; me.vy = Math.abs(me.vy) * 0.3; }
    // 落在網頁元素上
    if (me.vy > 0 && settings.pageAware) {
      for (const el of platforms) {
        const r = el.getBoundingClientRect();
        if (me.x > r.left + 10 && me.x < r.right - 10 && prevFoot <= r.top && me.foot >= r.top) {
          return land(r.top, el);
        }
      }
    }
    if (me.foot >= floorY()) land(floorY(), null);
  }
  function land(y, el) {
    const hard = me.vy > 900 || me.thrown, cool = spec.cat && (me.righted || !me.thrown);
    me.foot = y; me.surface = el; me.vx = 0; me.vy = 0; me.mode = 'free';
    me.thrown = false; me.righted = false; me.airT = 0;
    if (el) bump('platforms');
    if (hard && cool) once('land', () => (Math.random() < 0.6 && has('groom') ? once('groom') : null), { fps: 14 });   // 貓穩穩落地，還舔一下毛裝沒事
    else if (hard) once('land', () => (Math.random() < 0.5 ? once('shake') : null), { fps: 18 });
    else once('idle');
  }

  let hiddenSide = 0;
  function stepHidden(now) {
    // 整隻在畫面外，不探頭
    me.x = hiddenSide < 0 ? -W() * 1.2 : VW() + W() * 1.2;
  }
  function enterFrom(side) {
    interrupt(); me.mode = 'free'; me.surface = null; me.foot = floorY(); me.vx = me.vy = 0;
    me.x = side < 0 ? -W() * 0.6 : VW() + W() * 0.6; me.dir = -side;
    walkTo(side < 0 ? W() * 1.4 : VW() - W() * 1.4, () => once('happy', () => hearts(2)), true, true);
  }
  // ---------- 換分頁：寵物從旁邊跑進來 ----------
  let hiddenSince = 0;
  LIFE.on(document, 'visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenSince = performance.now(); return; }
    if (!hiddenSince || performance.now() - hiddenSince < 1500) return;
    hiddenSince = 0;
    if (!unit || !P() || P().sleeping || me.mode !== 'free' || hand || race || settings.stay || globalThis.WEBPET_ANGLE?.onPage?.() || globalThis.WEBPET_FISHING?.tankOpen?.()) return;
    interrupt();
    const side = Math.random() < 0.5 ? -1 : 1;
    me.surface = null; me.foot = floorY(); me.vx = me.vy = 0;
    me.x = side < 0 ? -W() * 0.6 : VW() + W() * 0.6;
    me.dir = -side;
    const tx = side < 0 ? VW() * (0.15 + Math.random() * 0.3) : VW() * (0.55 + Math.random() * 0.3);
    walkTo(tx, () => { if (Math.random() < 0.5) once('happy'); }, true);
  });

  // ---------- 網頁元素當平台 ----------
  let platforms = [];
  // 能站上去的東西：看得出「邊」的方塊——
  //   1. 上緣有看得到的框線（卡片、表格、輸入框、有框的按鈕）
  //   2. 有陰影的卡片（很多網站的卡片沒有框線，是用陰影做出邊）
  //   3. 實心色塊，而且顏色跟後面明顯不同（藍色標題列、彩色按鈕）
  // 不算：跟背景差不多顏色的區塊、純文字、圖片；被蓋住、太窄、太靠近畫面上下緣的也不算。
  const PLATFORM_SEL = 'img,video,canvas,picture,svg,iframe,button,[role="button"],input[type="submit"],figure,article,section,aside,table,pre,blockquote,li,div,a';
  // 顏色 → [r,g,b,a]。rgb()/rgba() 直接讀；oklch()、lab()、color()、hsl() 這些新寫法交給 1px 畫布換算（很多網站現在用這些）
  const colorMemo = new Map(); let colorCtx = null;
  const rgba = (c) => {
    if (!c || c === 'none' || c === 'transparent') return null;
    const m = c.match(/^rgba?\(([^)]+)\)$/);
    if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; }
    if (colorMemo.has(c)) return colorMemo.get(c);
    let out = null;
    try {
      colorCtx = colorCtx || Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      colorCtx.clearRect(0, 0, 1, 1); colorCtx.fillStyle = '#000'; colorCtx.fillStyle = c; colorCtx.fillRect(0, 0, 1, 1);
      const d = colorCtx.getImageData(0, 0, 1, 1).data; out = [d[0], d[1], d[2], d[3] / 255];
    } catch { out = null; }
    if (colorMemo.size > 200) colorMemo.clear();
    colorMemo.set(c, out); return out;
  };
  const COLOR_FN = /(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\([^()]*\)/g;
  // 元素後面的顏色：往上找第一個不透明的底色（找不到就當白色）
  function behind(el) {
    for (let p = el.parentElement || el.getRootNode()?.host; p && p !== document.documentElement; p = p.parentElement || p.getRootNode()?.host) {
      const c = rgba(getComputedStyle(p).backgroundColor); if (c && c[3] > 0.6) return c;
    }
    const b = rgba(getComputedStyle(document.body).backgroundColor);
    return b && b[3] > 0.6 ? b : [255, 255, 255, 1];
  }
  // 疊在後面顏色上之後，看起來跟後面差多少（半透明的框線、陰影要先混色再比）
  const seen = (c, b) => { if (!c) return 0; const a = Math.min(1, c[3]); return Math.abs(c[0] - b[0]) * a + Math.abs(c[1] - b[1]) * a + Math.abs(c[2] - b[2]) * a; };
  // 能站的理由；不能站就回傳原因（測試用 plats/why 會用到）
  function edgeOf(el, cs) {
    let b = null; const bg = () => b || (b = behind(el));
    if (parseFloat(cs.borderTopWidth) >= 0.5 && cs.borderTopStyle !== 'none' && cs.borderTopStyle !== 'hidden' && seen(rgba(cs.borderTopColor), bg()) >= 24) return 'border';
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      const cols = (cs.boxShadow.match(COLOR_FN) || []).map(rgba);
      if (cols.reduce((n, c) => n + seen(c, bg()), 0) >= 30) return 'shadow';
    }
    const f = rgba(cs.backgroundColor);
    if (f && f[3] > 0.85 && seen(f, bg()) >= 90) return 'fill';
    return null;
  }
  const looksSolid = (el, cs) => !!edgeOf(el, cs);
  function topIsVisible(el, r) {
    // 上緣往下一點點，左中右三個點至少一個最上面是它（或它裡面的東西）
    const y = r.top + 3;
    for (const fx of [0.5, 0.2, 0.8]) {
      const x = Math.max(1, Math.min(VW() - 2, r.left + r.width * fx));
      let hit = document.elementFromPoint(x, y);
      while (hit?.shadowRoot) { const inner = hit.shadowRoot.elementFromPoint(x, y); if (!inner || inner === hit) break; hit = inner; }
      if (hit && (hit === el || el.contains(hit) || (el.getRootNode() !== document && el.getRootNode().contains(hit) && el.contains(hit)))) return true;
    }
    return false;
  }
  // 不能站的原因（null＝可以站）
  function whyNot(el) {
    if (host.contains(el)) return 'self';
    const r = el.getBoundingClientRect();
    if (r.width < Math.max(48, Math.min(bodyPx() * 0.5, W() * 0.4)) || r.height < 18) return 'small';   // 放得下腳就好（大隻的身體可以比台子寬一點）
    if (r.width > VW() * 0.92) return 'full-width';
    if (r.top < Math.max(40, Math.min(bodyPx() * 0.5, 60)) || r.top > floorY() - bodyPx() * 0.55) return 'edge-of-screen';   // 離地面只要有半個身高就算一階（矮的台階也能跳上去）
    if (r.right < 0 || r.left > VW()) return 'offscreen';
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || +cs.opacity < 0.2 || cs.display === 'contents') return 'hidden';
    if (!edgeOf(el, cs)) return 'no-edge';
    if (!topIsVisible(el, r)) return 'covered';
    return null;
  }
  // 掃描：在畫面上撒點，用 elementsFromPoint 收集看得到的元素（不受網頁元素總數影響，也看得到開放的 Shadow DOM 裡面）
  function candidates() {
    const set = new Set(), sx = 56, sy = 24, H = floorY();
    const add = (list, x, y) => {
      for (const e of list) {
        if (set.has(e) || e === document.documentElement || e === document.body || host === e) continue;
        set.add(e);
        if (e.shadowRoot) add(e.shadowRoot.elementsFromPoint(x, y), x, y);
      }
    };
    for (let y = 40; y < H - 20; y += sy) for (let x = 12; x < VW(); x += sx) add(document.elementsFromPoint(x, y), x, y);
    return set;
  }
  function scanPlatforms() {
    if (!settings.pageAware) { platforms = []; return; }
    const out = [];
    host.style.visibility = 'hidden'; // 檢查「上緣有沒有被蓋住」時，先把寵物自己藏起來（整次掃描只切一次）
    try {
      const list = [...candidates()].map((el) => ({ el, r: el.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top || b.r.width - a.r.width);
      for (const { el, r } of list) {
        if (out.length >= 80) break;
        if (whyNot(el)) continue;
        // 同一個上緣只留最外層那個
        if (out.some((o) => (o.contains(el) || el.getRootNode()?.host && o.contains(el.getRootNode().host)) && Math.abs(o.getBoundingClientRect().top - r.top) < 4)) continue;
        out.push(el);
      }
    } finally { host.style.visibility = ''; }
    platforms = out;
  }

  // ---------- 移動能力：飛、拍翅膀短飛、跳（高度看體型）、沿著邊緣爬 ----------
  // jump：最多跳到自己身高的幾倍；climb：搆得到元素底部就能沿著側邊爬上去（不限高度）；flap：拍翅膀飛的高度
  const MOVE = {
    hen: { jump: 1, flap: 4.5 }, cockatiel: { fly: true },
    hamster: { jump: 2, climb: true }, redpanda: { jump: 2.4, climb: true },
    rabbit: { jump: 2.6 }, chihuahua: { jump: 1.6 }, dachshund: { jump: 1 }, horse: { jump: 1.3 },
    penguin: { jump: 0.6 }, capy: { jump: 0.7 }, tapir: { jump: 0.7 }, cow: { jump: 0.6 }, sheep: { jump: 0.9 }, alpaca: { jump: 0.9 }, giraffe: { jump: 0.4 },
  };
  function moveOf() {
    const m = MOVE[st.active] || {}, baby = isBaby();
    const fly = (m.fly || spec.special === 'fly') && !baby;
    return { fly, flap: fly ? 0 : baby ? (m.fly ? 1.5 : 0) : m.flap || 0, climb: !baby && (m.climb ?? !!spec.cat), jump: (m.jump ?? (spec.cat ? 3 : spec.dog ? 1.6 : 1.4)) * (baby ? 0.6 : 1) };
  }
  const bodyPx = () => (unit?.h || 36) * S;
  const jumpReach = (M = moveOf()) => bodyPx() * Math.max(M.jump, M.flap);
  // 往上「一階」：高度差在這隻跳得到（或拍翅膀飛得到）的範圍內才行；會飛的不限
  function canRise(rise, M = moveOf()) {
    if (M.fly) return rise > bodyPx() * 0.6 ? 'fly' : 'jump';
    if (rise <= bodyPx() * M.jump) return 'jump';
    if (M.flap && rise <= bodyPx() * M.flap) return 'flap';
    return null;
  }
  // 從某個高度（腳底 y）能怎麼上到這個元素：'jump'、'flap'、'climb'，或上不去
  function wayUp(el, fromY, M = moveOf()) {
    const r = el.getBoundingClientRect(), rise = fromY - r.top;
    if (rise < W() * 0.3) return null;
    if (M.fly) return 'fly';
    if (rise <= bodyPx() * M.jump) return 'jump';
    if (M.flap && rise <= bodyPx() * M.flap) return 'flap';
    if (M.climb && fromY - r.bottom <= bodyPx() * M.jump && r.bottom > r.top + 16) return 'climb';
    return null;
  }
  // 跳上元素前要站多遠（助跑）：離邊緣 0.45 個身寬，再加高度的三分之一
  const runUpX = (r, rise, left) => (left ? r.left : r.right) + (left ? -1 : 1) * (W() * 0.45 + Math.max(0, rise) * 0.35);
  function goUp(el, how, then) {
    const r = el.getBoundingClientRect();
    if (how === 'climb') {
      // 走到比較近的那一側，貼著邊緣往上爬，到頂再翻上去
      const left = Math.abs(me.x - r.left) < Math.abs(me.x - r.right);
      const sx = left ? r.left - bodyPx() * 0.35 : r.right + bodyPx() * 0.35;
      if (sx < W() * 0.3 || sx > VW() - W() * 0.3) return false;
      const go = () => { if (!el.isConnected) return stopPlan(); me.dir = left ? 1 : -1; startClimb(el, left ? 1 : -1, then); };
      if (me.surface) walkTo(Math.max(me.surface.getBoundingClientRect().left + W() * 0.3, Math.min(me.surface.getBoundingClientRect().right - W() * 0.3, sx)), () => (me.surface ? jumpTo(sx, Math.min(floorY(sx), r.bottom), go) : go()));
      else walkTo(sx, go);
      return true;
    }
    const edge = Math.max(r.left + W() * 0.4, Math.min(r.right - W() * 0.4, Math.random() < 0.5 ? r.left + W() * 0.4 : r.right - W() * 0.4));
    if (how === 'fly' || how === 'flap') {
      const from = Math.max(W() * 0.4, Math.min(VW() - W() * 0.4, edge + (edge > r.left + r.width / 2 ? 1 : -1) * W() * (how === 'flap' ? 0.8 : 1.5)));
      const lift = () => flyTo(edge, r.top, el, then || null, 0, how === 'flap' ? 'flap' : null);
      if (me.surface || Math.abs(me.x - from) < W() * 0.3) lift(); else walkTo(from, lift);
      return true;
    }
    const from = runUpX(r, me.foot - r.top, edge < r.left + r.width / 2);
    walkTo(Math.max(W() * 0.4, Math.min(VW() - W() * 0.4, from)), () => jumpOnto(el, edge, then));
    return true;
  }
  function tryJumpUp() {
    scanPlatforms();
    const M = moveOf(), fy = floorY();
    const cands = platforms.map((el) => ({ el, how: wayUp(el, fy, M) })).filter((c) => c.how && c.el.getBoundingClientRect().top > 70);
    if (bar && barRoom() && Math.random() < 0.5) { const how = wayUp(barEl, fy, M); if (how && how !== 'climb') cands.push({ el: barEl, how }); }   // 底部浮著的框：有時跳上去，有時從底下走過
    if (!cands.length) return M.flap && Math.random() < 0.4 ? flapHop() : doIdle(2);
    const c = cands[Math.floor(Math.random() * cands.length)];
    if (!goUp(c.el, c.how)) doIdle(2);
  }
  // 母雞：沒地方上去時，拍拍翅膀往前飛一小段
  function flapHop() {
    const tx = Math.max(W(), Math.min(VW() - W(), me.x + (Math.random() < 0.5 ? -1 : 1) * W() * (1 + Math.random())));
    say(pick('happy') || '', 900);
    flyTo(tx, floorY(tx), null, null, 0, 'flap');
  }
  // 爬：x 貼著元素側邊不動，腳底一路往上，用「站起來伸手」那幾格當爬的動作
  function startClimb(el, side, then) {
    me.surface = null; me.dir = side;
    setPlan({ kind: 'climb', el, side, x: me.x, then });
    if (has('jumpup')) play('jumpup', { loop: true, fps: 10, range: spec.cat ? [8, 15] : [6, 13] });
  }
  function stepClimb(p, dt) {
    const el = p.el;
    if (!el.isConnected) { stopPlan(); me.mode = 'air'; me.vx = 0; me.vy = 0; return; }
    const r = el.getBoundingClientRect();
    p.top0 ??= r.top;
    if (Math.abs(r.top - p.top0) > bodyPx() * 0.6) { me.plan = null; return dropDown(); }   // 爬到一半元素被捲走了：放手掉下來，不跟著被帶上去
    me.x = p.x + Math.sin(performance.now() / 90) * 0.6;   // 爬的時候身體微微晃
    const goal = r.top + bodyPx() * 0.15;
    const below = me.foot > r.bottom + bodyPx() * 0.2;   // 還沒搆到元素底部：先往上一躍抓住
    me.foot = Math.max(goal, me.foot - (below ? 320 : 70) * S * dt);
    if (me.foot <= goal + 0.5) { me.plan = null; jumpOnto(el, Math.max(r.left + W() * 0.4, Math.min(r.right - W() * 0.4, p.x + p.side * W() * 0.6)), () => { bump('climbs'); p.then?.(); }); }
  }
  // ---------- 跳：位置照時間算（每一幀都動，不跟著圖格一格一格跳）：蹲下 → 騰空的拋物線 → 落地 ----------
  // el：落在這個元素上（null＝落在地上 ty）。圖格也照時間挑，蹲／空中／落地各用對應那幾格
  const HOP_FR = { jumpup: [0, 4, 5, 13, 14, 20], jumpdown: [0, 4, 5, 13, 14, 20], walk: [0, 0, 3, 9, 0, 0] };
  function hop(tx, el, then, o = {}) {
    const x0 = me.x, y0 = me.foot;
    const top = () => (el ? el.getBoundingClientRect().top : o.ty ?? floorY(tx));
    const ty0 = top(), rise = y0 - ty0, dx = Math.abs(tx - x0);
    const anim = has('jumpup') ? (rise < -W() * 0.3 && has('jumpdown') ? 'jumpdown' : 'jumpup') : 'walk';
    const small = anim === 'walk';   // 寶寶沒有跳的圖：身體保持直立，用走路那幾格（腳在動）當騰空
    const air = o.air ?? Math.min(0.7, 0.3 + Math.max(0, rise) / bodyPx() * 0.12 + dx / W() * 0.05 + (rise < 0 ? 0.08 : 0));
    const lift = o.lift ?? (rise > 0 ? bodyPx() * 0.22 : bodyPx() * 0.12) + dx * 0.08;
    if (tx !== x0) me.dir = tx > x0 ? 1 : -1;
    me.surface = null;
    setPlan({ kind: 'hop', x0, y0, tx, el, top, then, t: 0, crouch: o.crouch ?? (small ? 0.07 : 0.17), air, lift, settle: small ? 0.06 : 0.2, anim, rose: rise > W() * 0.3, easeX: !!el && rise > W() * 0.3 });
    play(anim, { fps: 0.0001 });   // 圖格交給 stepHop 決定
    me.frame = HOP_FR[anim][0];
  }
  function stepHop(p, dt) {
    if (p.el && !p.el.isConnected) { stopPlan(); me.mode = 'air'; me.vx = 0; me.vy = 0; return; }
    p.t += dt;
    const fr = HOP_FR[p.anim], ty = p.top();
    p.ty0 ??= ty;
    if (p.el && !p.landed && Math.abs(ty - p.ty0) > bodyPx() * 0.6) { me.plan = null; return dropDown(); }   // 目標被捲走了：不追著飛上去
    const at = (a, b, k) => Math.round(a + (b - a) * Math.max(0, Math.min(1, k)));
    if (p.t < p.crouch) { me.frame = at(fr[0], fr[1], p.t / p.crouch); return; }
    const k = Math.min(1, (p.t - p.crouch) / p.air);
    if (!p.landed) {
      // 二次曲線：起點 y0、終點 ty，最高點比兩端高的那一端再高 lift
      const apex = Math.min(p.y0, ty) - p.lift, c = 2 * apex - (p.y0 + ty) / 2;
      me.x = p.x0 + (p.tx - p.x0) * (p.easeX ? k * k * (1.6 - 0.6 * k) : k);
      me.foot = (1 - k) * (1 - k) * p.y0 + 2 * k * (1 - k) * c + k * k * ty;
      me.frame = at(fr[2], fr[3], k);
      if (k < 1) return;
      p.landed = p.t; me.x = p.tx; me.foot = ty;
      if (p.el) me.surface = p.el;
    }
    const s = (p.t - p.landed) / p.settle;
    if (s < 1) { me.frame = at(fr[4], fr[5], s); return; }
    me.plan = null;
    if (p.el && p.rose) bump('platforms');
    play('idle');
    p.then?.();
  }
  // 從元素上跳到旁邊某個點（爬牆前先跳到牆腳）
  function jumpTo(tx, ty, then) { hop(tx, null, then, { ty }); }
  // 跳上元素：只上得去「一階」（高度在這隻的能力內）；會飛的用飛的、母雞拍翅膀；上不去就在底下跳一跳
  function jumpOnto(el, tx, then) {
    const r = el.getBoundingClientRect();
    if (r.top < 40 || r.top > innerHeight) { stopPlan(); return then?.(); }
    const rise = me.foot - r.top, how = rise <= W() * 0.3 ? 'jump' : canRise(rise);
    if (!how) return cantReach(tx);
    if (how === 'fly' || how === 'flap') return flyTo(tx, r.top, el, then || null, 0, how === 'flap' ? 'flap' : null);
    // 從旁邊跳上去：離邊緣要有一段助跑距離，落點在邊緣裡面一點，身體才不會穿過框的側邊
    // 人在元素正下方（元素比頭還高）：不能直直穿過去，先走到旁邊再跳
    if (rise > W() * 0.3 && r.left !== undefined) {
      const left = me.x < r.left + r.width / 2, edgeX = left ? r.left : r.right, need = W() * 0.45 + rise * 0.35;
      tx = left ? Math.max(tx, r.left + W() * 0.5) : Math.min(tx, r.right - W() * 0.5);
      const gap = left ? edgeX - me.x : me.x - edgeX;   // 離邊緣多遠（負的＝在元素底下）
      if (gap < need * 0.8) {
        const c = me.surface?.getBoundingClientRect();
        const lo = c ? c.left + W() * 0.3 : W() * 0.4, hi = c ? c.right - W() * 0.3 : VW() - W() * 0.4;
        const bx = Math.max(lo, Math.min(hi, edgeX + (left ? -1 : 1) * need));
        if ((left ? edgeX - bx : bx - edgeX) < W() * 0.3) return cantReach(tx);   // 站的地方擠不出助跑距離
        return walkTo(bx, () => { me.dir = left ? 1 : -1; hop(tx, el, then); });
      }
    }
    hop(tx, el, then);
  }
  // 搆不到：走到底下，朝上面跳幾下（原地跳，不會上去）
  function cantReach(x, n = 3) {
    const c = me.surface?.getBoundingClientRect();
    const lo = c ? c.left + W() * 0.3 : W() * 0.4, hi = c ? c.right - W() * 0.3 : VW() - W() * 0.4;
    const sx = Math.max(lo, Math.min(hi, x));
    const jumps = (k) => { if (k <= 0) return doIdle(2); hop(me.x, me.surface || null, () => jumps(k - 1), { air: 0.3, lift: bodyPx() * 0.3, crouch: 0.1 }); };
    const go = () => { if (Math.abs(x - me.x) > 2) me.dir = x > me.x ? 1 : -1; say('搆不到…', 1000); jumps(n); };
    if (Math.abs(sx - me.x) > W() * 0.3) walkTo(sx, go, true); else go();
  }
  // 往上一層：站在元素上時，找附近更高、這隻上得去的元素（跳、拍翅膀、或爬）
  const canClimb = () => moveOf().climb;
  function hopUp() {
    if (!me.surface) return false;
    scanPlatforms();
    const cur = me.surface.getBoundingClientRect(), M = moveOf(), gap = W() * 2.2;
    const cands = [];
    for (const el of platforms) {
      if (el === me.surface || (me.surface instanceof Node && el.contains(me.surface))) continue;
      const r = el.getBoundingClientRect();
      if (r.top < 70) continue;
      const how = wayUp(el, cur.top, M);
      if (!how || how === 'climb') continue;   // 從元素上只用跳的（要爬的從地上爬）
      const tx = Math.max(r.left + W() * 0.4, Math.min(r.right - W() * 0.4, me.x));
      let sx = Math.max(cur.left + W() * 0.3, Math.min(cur.right - W() * 0.3, tx));
      if (how !== 'fly') {
        const left = sx < r.left + r.width / 2;
        sx = Math.max(cur.left + W() * 0.3, Math.min(cur.right - W() * 0.3, runUpX(r, cur.top - r.top, left)));
        if ((left ? r.left - sx : sx - r.right) < W() * 0.3) continue;   // 旁邊沒地方助跑：不跳（不從底下穿過去）
        if (Math.abs(tx - sx) > gap) continue;
      }
      cands.push({ el, tx, sx, how });
    }
    if (!cands.length) return false;
    const c = cands[Math.floor(Math.random() * cands.length)];
    walkTo(c.sx, () => {
      if (!me.surface || !c.el.isConnected) return;
      if (c.how === 'jump') return jumpOnto(c.el, c.tx);
      flyTo(c.tx, c.el.getBoundingClientRect().top, c.el, null, 0, c.how === 'flap' ? 'flap' : null);
    });
    return true;
  }
  // 從站著的網頁元素邊緣走下去，掉到下面（可能落在另一個元素上，或掉到地上）
  function stepOff(towardX, run = false) {
    if (!me.surface) return;
    const r = me.surface.getBoundingClientRect(), mid = (r.left + r.right) / 2;
    const right = towardX != null ? towardX > mid : me.x > mid;
    const tx = right ? r.right + W() * 0.6 : r.left - W() * 0.6;
    if (spec.special === 'fly' && !isBaby()) return flyTo(Math.max(W(), Math.min(VW() - W(), towardX ?? tx)), floorY(towardX ?? tx), null);
    stopPlan();
    setPlan({ kind: 'walk', x: tx, off: true, run });
    me.dir = right ? 1 : -1;
    play(run && has('run') ? 'run' : 'walk');
  }
  function fallOff() {
    const speed = speedOf(me.plan?.run) * S;
    me.surface = null; me.mode = 'air'; me.airT = 0; me.thrown = false; me.righted = false;
    me.vx = me.dir * speed * 0.9; me.vy = -60;
    stopPlan();
    play(has('jumpdown') ? 'jumpdown' : 'idle', { loop: true });
  }
  function jumpDown() {
    const r = me.surface.getBoundingClientRect();
    const toRight = me.x > r.left + r.width / 2;
    const edge = toRight ? r.right - W() * 0.35 : r.left + W() * 0.35;
    walkTo(edge, () => {
      me.dir = toRight ? 1 : -1;
      const tx = Math.max(W() * 0.4, Math.min(VW() - W() * 0.4, me.x + me.dir * W() * 0.9));
      hop(tx, null, null);
    });
  }


  // 貓的調皮：把小圖示撥下去（只動 transform，動畫結束自動復原）
  // press＝假裝按按鈕（按鈕只會「看起來」被壓下去，不會真的點擊）
  function tryMischief(mode = 'knock') {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (mode === true) mode = 'press';
    const press = mode === 'press';
    const cands = [];
    const sel = press ? 'button,[role="button"],input[type="button"],input[type="submit"]' : 'img,svg,button,[role="button"],a > img,i,.icon,[class*="icon"],[class*="badge"]';
    for (const el of document.querySelectorAll(sel)) {
      if (host.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 12 || r.height < 12 || r.width > (press ? 220 : 140) || r.height > 64) continue;
      if (r.top < 80 || r.bottom > innerHeight - 20 || r.left < W() || r.right > VW() - W()) continue;
      if (el.closest('input:not([type="button"]):not([type="submit"]),textarea,[contenteditable="true"],video')) continue;
      if (el.matches(':hover') || el.contains(document.activeElement)) continue; // 你正要點的東西不碰
      cands.push(el);
      if (cands.length > 30) break;
    }
    if (!cands.length) return doIdle(2);
    const el = cands[Math.floor(Math.random() * cands.length)];
    const r = el.getBoundingClientRect();
    const side = Math.random() < 0.5 ? -1 : 1;
    const standX = side < 0 ? r.left - W() * 0.32 : r.right + W() * 0.32;
    // 跳到那個東西旁邊（站在它的底線上），撥它
    { const rise = me.foot - r.bottom; if (rise > W() * 0.3 && !canRise(rise)) return doIdle(2); }   // 搆不到那一層就不去
    const ledge = { get isConnected() { return el.isConnected; }, getBoundingClientRect: () => { const q = el.getBoundingClientRect(); return { top: q.bottom, left: q.left - W(), right: q.right + W(), width: q.width + 2 * W() }; } };
    walkTo(standX + side * W() * 0.6, () => {
      jumpOnto(ledge, standX);
      const t0 = token;
      const wait = setInterval(() => {
        if (t0 !== token || me.mode !== 'free') return clearInterval(wait);
        if (me.plan) return;
        clearInterval(wait);
        me.dir = -side;
        const act = mode === 'peck' || mode === 'stash' ? (has('trait1') ? 'trait1' : 'swipe') : 'swipe';
        once(act, null);
        me.onFrame = (f) => {
          if (f !== 9) return;
          if (mode === 'stash') {   // 倉鼠：小圖示縮進牠臉頰（藏起來），過幾秒再吐回去
            say('先塞進頰囊…', 1400);
            el.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `translateX(${side * 20}px) scale(.1)`, opacity: 0 }], { duration: 400, fill: 'forwards' });
            setTimeout(() => el.animate([{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, fill: 'forwards' }).finished.then((a) => a.cancel?.()), 6000);
            setTimeout(() => { if (free()) once('look', jumpDownFromLedge); }, 600);
            return;
          }
          if (press) {
            // 只播「被壓下去」的外觀動畫；不送出任何點擊
            el.animate([{ transform: 'translateY(0) scale(1)', filter: 'brightness(1)' },
                        { transform: 'translateY(2px) scale(.94)', filter: 'brightness(.92)', offset: 0.25 },
                        { transform: 'translateY(0) scale(1.03)', offset: 0.6 },
                        { transform: 'translateY(0) scale(1)', filter: 'brightness(1)' }], { duration: 420, easing: 'ease-out' });
            setTimeout(() => { if (free()) (Math.random() < 0.5 ? once('startle', jumpDownFromLedge) : once('happy', jumpDownFromLedge)); }, 300);
            return;
          }
          const q = el.getBoundingClientRect();
          const fall = innerHeight - q.bottom + 10;
          const push = -side * (30 + Math.random() * 40);
          el.animate([
            { transform: 'translate(0,0) rotate(0)', opacity: 1 },
            { transform: `translate(${push * 0.4}px,-8px) rotate(${-side * 12}deg)`, offset: 0.12 },
            { transform: `translate(${push}px,${fall}px) rotate(${-side * 200}deg)`, offset: 0.62, easing: 'cubic-bezier(.4,0,.9,.6)' },
            { transform: `translate(${push * 1.1}px,${fall - 14}px) rotate(${-side * 220}deg)`, offset: 0.7 },
            { transform: `translate(${push * 1.2}px,${fall}px) rotate(${-side * 230}deg)`, opacity: 1, offset: 0.8 },
            { transform: `translate(${push * 1.2}px,${fall}px) rotate(${-side * 230}deg)`, opacity: 0, offset: 0.9 },
            { transform: 'translate(0,0) rotate(0)', opacity: 0, offset: 0.91 },
            { transform: 'translate(0,0) rotate(0)', opacity: 1 },
          ], { duration: 2400 });
          setTimeout(() => { if (free()) once('look', () => jumpDownFromLedge()); }, 500);
        };
      }, 100);
    });
    function jumpDownFromLedge() {
      if (me.surface === ledge) { me.surface = ledge; jumpDown(); }
    }
  }

  // ---------- 鳥：會飛。飛到網頁元素上、飛到游標旁邊停一下、從高處直接飛下來 ----------
  // 飛的時候 me.surface 是 null、plan 是 fly，主迴圈不會把腳貼回地面
  function flyTo(tx, ty, land, then, hover = 0, look = null) {
    const x0 = me.x, y0 = me.foot, dist = Math.hypot(tx - x0, ty - y0);
    me.surface = null;
    me.dir = tx >= x0 ? 1 : -1;
    const flap = look === 'flap';   // 母雞（和還不會飛的小鳥）：拍翅膀飛一小段，慢一點、弧度小
    setPlan({ kind: 'fly', x0, y0, tx, ty, land, then, hover, t0: performance.now(), ms: Math.max(flap ? 420 : 500, dist / ((flap ? 170 : 240) * Math.max(1, S / 2)) * 1000), arc: Math.min(flap ? 30 : 80, dist * 0.25) });
    if (flap && has('jumpup')) play('jumpup', { loop: true, fps: 16, range: [5, 14] });
    else play(has('trait1') && spec.special === 'fly' ? 'trait1' : 'jumpup', { loop: true, fps: 18 });
  }
  function stepFly(p, now) {
    const t = Math.min(1, (now - p.t0) / p.ms), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    me.x = p.x0 + (p.tx - p.x0) * e;
    me.foot = p.y0 + (p.ty - p.y0) * e - Math.sin(t * Math.PI) * p.arc;
    if (t < 1) return;
    if (p.hover && now - p.t0 - p.ms < p.hover) { me.foot = p.ty + Math.sin(now / 120) * 3; return; }   // 在半空中拍翅膀停一下
    me.plan = null;
    if (!p.land && p.ty < floorY() - 4 && p.then) return p.then();   // 空中連飛：直接接下一段
    if (p.land && p.land.isConnected) { me.surface = p.land; me.foot = p.land.getBoundingClientRect().top; bump('platforms'); }
    else if (p.ty < floorY() - 4) return flyTo(me.x + me.dir * W() * 0.6, floorY(), null, p.then);    // 半空中沒地方停：飛下來
    else me.foot = floorY();
    once('land', p.then || null);
  }
  // 在空中連飛好幾段：忽高忽低、繞來繞去，最後找地方停
  function flutter(hops = 2 + Math.floor(Math.random() * 3)) {
    if (hops <= 0) {
      scanPlatforms();
      const el = settings.pageAware && platforms.length && Math.random() < 0.6 ? platforms[Math.floor(Math.random() * platforms.length)] : null;
      if (el) { const q = el.getBoundingClientRect(); return flyTo(q.left + W() * 0.5 + Math.random() * Math.max(1, q.width - W()), q.top, el); }
      return flyTo(Math.max(W(), Math.min(VW() - W(), me.x + (Math.random() - 0.5) * VW() * 0.5)), floorY(), null);
    }
    const tx = Math.max(W(), Math.min(VW() - W(), me.x + (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * VW() * 0.35)));
    const ty = Math.max(90, Math.min(floorY() - W() * 0.8, 90 + Math.random() * (floorY() - 200)));
    flyTo(tx, ty, null, () => flutter(hops - 1), 300 + Math.random() * 900);
  }
  function birdMove(r) {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (spec.special !== 'fly' || isBaby()) return false;
    if (r < 0.3) { flutter(); return true; }   // 大部分時間都會飛一飛
    r = (r - 0.3) / 0.7 * 0.6;
    // 在高處：飛下來或飛到別的元素
    if (me.surface && r < 0.5) {
      if (Math.random() < 0.5) { flyTo(Math.max(W(), Math.min(VW() - W(), me.x + (Math.random() - 0.5) * VW() * 0.6)), floorY(), null); return true; }
    }
    if (r < 0.28 && settings.pageAware) {
      scanPlatforms();
      const list = platforms.filter((el) => el !== me.surface);
      if (list.length) {
        const el = list[Math.floor(Math.random() * list.length)], q = el.getBoundingClientRect();
        flyTo(q.left + W() * 0.5 + Math.random() * Math.max(1, q.width - W()), q.top, el, () => { if (Math.random() < 0.4) say(pick('happy') || '啾', 1200); });
        return true;
      }
    }
    // 飛到游標旁邊，拍翅膀停一下再下來
    if (r < 0.36 && mouse.x >= 0 && performance.now() - mouse.moved < 4000 && mouse.y > 80) {
      flyTo(mouse.x - (mouse.x > me.x ? 1 : -1) * W() * 0.5, mouse.y + W() * 0.2, null, null, 1600);
      say('啾？', 1000);
      return true;
    }
    // 你教的話：最常講，常常講兩次
    const words = P().words || [];
    if (words.length && r < 0.6 && (r >= 0.36 || Math.random() < 0.5)) {
      const w = words[Math.floor(Math.random() * words.length)];
      say(Math.random() < 0.5 ? `${w}！${w}！` : w, 2200); once(has('trait2') ? 'trait2' : 'happy');
      return true;
    }
    // 學網頁上的字
    if (r < 0.42 && settings.pageAware) {
      const words = (document.title.match(/[\u4e00-\u9fff]{2,4}|[A-Za-z]{3,10}/g) || []).filter((w) => !/^(the|and|for|with)$/i.test(w));
      if (words.length) { const w = words[Math.floor(Math.random() * words.length)]; say(`${w}！${w}！`, 1800); once(has('trait2') ? 'trait2' : 'happy'); return true; }
    }
    if (r < 0.5 && has('trait2')) { say('♪～', 1400); once('trait2'); return true; }
    return false;
  }

  // ---------- 小馬：跨欄（一路跳過網頁上的元素） ----------
  function hurdles(opts = {}) {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (isBaby() || me.surface) return doIdle(2);
    const SEL = opts.sel || PLATFORM_SEL, minW = opts.minW ?? W() * 0.7, solid = opts.solid ?? true;
    const d = me.x < VW() / 2 ? 1 : -1;
    const reach = bodyPx() * moveOf().jump;   // 只挑跳得上去的（一階）
    // 欄架：前方看起來實心、夠高跳得上去的元素（比一般能站的放寬寬度，小卡片也算）
    host.style.visibility = 'hidden';
    const seen = [];
    for (const el of document.querySelectorAll(SEL)) {
      if (host.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < minW || r.width > VW() * 0.6 || r.height < (opts.minH ?? 16) || floorY() - r.top > reach || r.top < 70) continue;
      if (d > 0 ? r.left < me.x : r.right > me.x) continue;
      const cs = getComputedStyle(el);
      if ((solid && !looksSolid(el, cs)) || !topIsVisible(el, r)) continue;
      if (seen.some((o) => o.el.contains(el) || el.contains(o.el))) continue;
      seen.push({ el, r });
      if (seen.length > 40) break;
    }
    host.style.visibility = '';
    const list = seen
      .sort((a, b) => d * (a.r.left - b.r.left)).slice(0, 3);
    if (!list.length) return opts.sel ? doIdle(2) : walkTo(d > 0 ? VW() - W() : W(), null, true);
    say(opts.say || '跨欄！', 1000);
    const step = (k) => {
      if (k >= list.length || !list[k].el.isConnected) return me.surface ? jumpDown() : null;
      const r = list[k].el.getBoundingClientRect();
      const land = d > 0 ? r.left + W() * 0.4 : r.right - W() * 0.4, out = d > 0 ? r.right - W() * 0.35 : r.left + W() * 0.35;
      const go = () => jumpOnto(list[k].el, land, () => (opts.onTop ? opts.onTop(list[k].el, () => step(k + 1)) : walkTo(out, () => step(k + 1), true)));
      if (me.surface) return go();
      walkTo(land - d * W() * 1.2, go, true);
    };
    step(0);
  }
  // ---------- 企鵝：跳上又寬又平的元素，肚子貼著從一頭滑到另一頭 ----------
  function slideOnTop() {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (isBaby() || me.surface || !has('trait1')) return doIdle(2);
    scanPlatforms();
    const wide = platforms.map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width > Math.max(260, W() * 4) && canRise(floorY() - r.top) === 'jump');
    if (!wide.length) return doIdle(2);
    const { el, r } = wide[Math.floor(Math.random() * wide.length)];
    const fromLeft = Math.abs(me.x - r.left) < Math.abs(me.x - r.right), start = fromLeft ? r.left + W() * 0.5 : r.right - W() * 0.5, end = fromLeft ? r.right - W() * 0.5 : r.left + W() * 0.5;
    walkTo(start - (fromLeft ? 1 : -1) * W(), () => jumpOnto(el, start, () => {
      const x0 = me.x, d = end > x0 ? 1 : -1; me.dir = d; say('咻～', 1000);
      setPlan({ kind: 'busy' });
      play('trait1', { onFrame: (f) => { me.x = x0 + (end - x0) * Math.min(1, f / Math.max(1, framesOf('trait1') - 2)); }, onEnd: () => { stopPlan(); hearts(1); } });
    }), true);
  }
  // ---------- 乳牛：網頁上有草地、農場的圖，走過去低頭吃草 ----------
  function grazePic() {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (isBaby()) return doIdle(2);
    const re = /(草|草地|草原|牧場|農場|公園|花園|grass|meadow|pasture|farm|garden|park|field)/i;
    const pic = [...document.images].find((im) => { const r = im.getBoundingClientRect(); return r.width > 80 && r.bottom > 80 && r.top < innerHeight - 40 && re.test(`${im.alt} ${im.title} ${im.src}`); });
    if (!pic) return doIdle(2);
    const r = pic.getBoundingClientRect(), x = Math.max(W(), Math.min(VW() - W(), r.left + r.width / 2));
    walkTo(x, () => { say('有草！', 1200); once('eat', () => once('eat', () => { N().hunger = clamp(N().hunger + 5); N().mood = clamp(N().mood + 4); save(); })); });
  }
  // ---------- 黃金獵犬：每天第一次見面叼一份「報紙」，上面是今天的一句話 ----------
  function morningPaper() {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (spec.special !== 'fetch' || isBaby() || P().paperDay === ST.today() || !free() || me.surface || focusing()) return;
    P().paperDay = ST.today(); save();
    const side = Math.random() < 0.5 ? -1 : 1;
    me.x = side < 0 ? -W() : VW() + W();
    walkTo(side < 0 ? W() * 2 : VW() - W() * 2, () => { me.dir = -side; say(`報紙！「${cheerLine()}」`, 3200); once('happy', () => hearts(2)); }, true);
  }

  // ---------- 小熊貓：看到大標題，走到底下站起來比高 ----------
  function measureUp() {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (isBaby() || me.surface || !has('trait1')) return doIdle(2);
    const h = [...document.querySelectorAll('h1,h2')].find((el) => { const r = el.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 60 && parseFloat(getComputedStyle(el).fontSize) >= 26 && r.width > 80; });
    if (!h) return doIdle(2);
    const r = h.getBoundingClientRect();
    walkTo(Math.max(W(), Math.min(VW() - W(), r.left + Math.min(r.width, 300) / 2)), () => { say('比你高！', 1600); once('trait1', () => once('trait1')); });
  }
  // ---------- 柴犬：你一直打字，牠跳上輸入框坐著 ----------
  let typed = { n: 0, el: null, t: 0 }, lastSitInput = -Infinity;
  addEventListener('keydown', (e) => {
    if (spec?.special !== 'stubborn' || isBaby() || !settings.pageAware || settings.stay) return;
    const el = e.target?.closest?.('input:not([type="password"]):not([type="hidden"]),textarea,[contenteditable="true"]');
    if (!el || host.contains(el)) return;
    const now = performance.now();
    if (typed.el !== el || now - typed.t > 8000) typed = { n: 0, el, t: now };
    typed.n++; typed.t = now;
    const idle = me.mode === 'free' && (!me.plan || me.plan.kind === 'wait' || me.plan.kind === 'walk') && !P().sleeping;
    if (typed.n < 15 || now - lastSitInput < 5 * 60000 || !idle || me.surface || focusing()) return;
    stopPlan();
    const r = el.getBoundingClientRect();
    if (r.top < 70 || r.top > innerHeight - 40 || r.width < W() || !canRise(floorY() - r.top)) return;
    lastSitInput = now; typed.n = 0;
    const x = r.left + Math.min(r.width - W() * 0.5, Math.max(W() * 0.5, r.width * 0.75));
    walkTo(x - W(), () => jumpOnto(el, x, () => { say('我也要打', 1600); doSit(25); }), true);
    el.addEventListener('blur', () => { if (me.surface === el && free()) jumpDown(); }, { once: true });
  }, true);
  // ---------- 綿羊：半夜還在上網，數羊提醒你睡覺 ----------
  let lastCount = -Infinity;
  function countSheep(force) {
    const h = new Date().getHours();
    if (!force && (spec.special !== 'wool' || isBaby() || !(h >= 23 || h < 3) || Date.now() - lastCount < 40 * 60000 || !free())) return;
    lastCount = Date.now();
    let k = 1;
    const tick = () => {
      if (k > 3) return say('該睡了～咩', 2200);
      say(`${k} 隻羊`, 1000); k++;
      has('trait2') ? once('trait2', () => setTimeout(tick, 200)) : setTimeout(tick, 1100);
    };
    tick();
  }
  // ---------- 羊駝：吐口水，口水黏在畫面上要你擦 ----------
  function spitSplat() {
    if (settings.stay) return false; // 待著：不自己跑去哪
    const d = document.createElement('div');
    d.className = 'splat';
    const x = Math.max(60, Math.min(VW() - 160, me.x + me.dir * W() * 1.5 - 50)), y = Math.max(80, me.foot - W() * 2.2);
    d.style.transform = `translate(${x}px,${y}px)`;
    d.innerHTML = '<i></i><i></i><i></i><span>擦掉</span>';
    layer.appendChild(d);
    let wiped = 0, lx = -1, ly = -1;
    d.addEventListener('pointermove', (e) => {
      if (lx >= 0) wiped += Math.hypot(e.clientX - lx, e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
      d.style.opacity = String(Math.max(0, 1 - wiped / 900));
      if (wiped > 900) { d.remove(); say('哼', 1000); }
    });
    setTimeout(() => d.isConnected && d.animate([{ opacity: d.style.opacity || 1 }, { opacity: 0 }], { duration: 800 }).finished.then(() => d.remove()), 60000);
  }
  // ---------- 馬來貘：你捲動網頁，牠像在水裡被水流帶著游 ----------
  let tapirY = scrollY, swimT = 0;
  addEventListener('scroll', () => {
    const dy = scrollY - tapirY; tapirY = scrollY;
    if (spec?.special !== 'swim' || isBaby() || me.mode !== 'free' || me.surface || hand || !free()) return;
    if (Math.abs(dy) < 4) return;
    me.x = Math.max(W(), Math.min(VW() - W(), me.x - Math.sign(dy) * Math.min(18, Math.abs(dy) * 0.25)));
    me.dir = dy > 0 ? -1 : 1;
    const now = performance.now();
    if (now - swimT > 900) { swimT = now; play('walk', { loop: true }); setPlan({ kind: 'wait', until: now + 700 }); if (Math.random() < 0.15) say('噗噗', 900); }
  }, { passive: true });
  // ---------- 水豚：同一篇長文章看很久，牠在旁邊睡著 ----------
  const pageSince = Date.now(); let napped = false;
  function longRead() {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (spec.special !== 'onsen' || isBaby() || napped || !free() || me.surface) return;
    const long = document.documentElement.scrollHeight > innerHeight * 3;
    if (!long || Date.now() - pageSince < 8 * 60000 || scrollY < innerHeight) return;
    napped = true; say('這篇好長…', 1800); doSleep(60);
  }

  // ---------- 撲游標 ----------
  // 怕游標：游標在牠身邊（不用正好在身上）晃來晃去、或很快劃過，就會被嚇到。每次移動都算，不靠每格抽樣
  let lastFear = 0;
  const fearT = { acc: 0, t: 0, x: -1, y: -1 };
  function onFearMove(e) {
    if (!(spec?.fears || []).includes('cursor') || !P() || me.mode !== 'free' || hand || press) return;
    const now = performance.now(), body = bodyPx();
    const dx = e.clientX - fearT.x, dy = e.clientY - fearT.y, step = fearT.x < 0 ? 0 : Math.hypot(dx, dy);
    const dt = Math.max(0.008, (now - fearT.t) / 1000);
    fearT.x = e.clientX; fearT.y = e.clientY; fearT.t = now;
    if (rub?.active) { fearT.acc = 0; return; }   // 正在被摸：不會怕
    if (onPet(e.clientX, e.clientY)) return;   // 在身上搓是摸摸，不算嚇牠；只有在旁邊亂晃才會怕
    const near = Math.abs(e.clientX - me.x) < Math.max(body * 1.5, 60) && Math.abs(e.clientY - (me.foot - body * 0.5)) < Math.max(body * 1.3, 55);
    fearT.acc = near ? fearT.acc * Math.pow(0.5, dt / 0.5) + step : 0;   // 晃的總距離，半秒減半
    if (!near || now - lastFear < 6000 || P().sleeping || me.anim === 'sleeploop') return;
    if (fearT.acc > body * 2.5 || step / dt > 1400) { fearT.acc = 0; scared(now); }
  }
  addEventListener('pointermove', onFearMove, { capture: true, passive: true });
  function scared(now) {
    if (me.plan && me.plan.kind === 'busy' && !['idle', 'sit', 'sitidle', 'look', 'walk'].includes(me.anim)) return;
    lastFear = now;
    stopPlan();
    me.dir = mouse.x > me.x ? 1 : -1;
    scareFx();
    if (spec.special === 'brave' && !isBaby() && has('trait1')) {
      return once('trait1', () => { if (has('trait2')) { say('汪汪！', 1400); once('trait2'); } });
    }
    if (spec.special === 'bluff' && !isBaby() && has('trait1')) { say('哼！', 1200); return once('trait1'); } // 小熊貓：站起來虛張聲勢
    if (spec.special === 'stash' && !isBaby() && has('trait2')) return once('trait2'); // 兔子：跺腳
    say(isBaby() ? '嚇！' : '嚇一跳！', 1100);   // 寶寶沒有發抖的動作：嚇一跳、叫一聲，一半機會跑開
    once('startle', () => { if (Math.random() < 0.5) walkTo(Math.max(W(), Math.min(VW() - W(), me.x - me.dir * W() * 1.5)), null, true); });
  }
  // 逗貓棒：記游標左右來回的次數
  const teaser = { dir: 0, flips: [], lastX: -1 };
  function trackTeaser(x, now) {
    if (teaser.lastX < 0) { teaser.lastX = x; return; }
    const d = Math.sign(x - teaser.lastX);
    if (Math.abs(x - teaser.lastX) < 3) return;
    teaser.lastX = x;
    if (d && d !== teaser.dir) { teaser.dir = d; teaser.flips.push(now); }
    teaser.flips = teaser.flips.filter((t) => now - t < 1400);
  }
  function checkTeaser(now) {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (!spec.cat || isBaby() || hand || rub || press || me.mode !== 'free') return false;
    if (!free() && !(me.plan && (me.plan.kind === 'wait' || me.plan.kind === 'walk'))) return false;
    if (teaser.flips.length < 4 || now - mouse.moved > 300) return false;
    const dx = mouse.x - me.x;
    if (Math.abs(dx) > 360 || mouse.y < me.foot - 200 || mouse.y > me.foot + 20) return false;
    teaser.flips = [];
    // 追過去，到了就撲
    me.dir = dx > 0 ? 1 : -1;
    if (Math.abs(dx) > W() * 0.8) { walkTo(mouse.x - me.dir * W() * 0.5, () => checkPounce(performance.now(), true), true); return true; }
    checkPounce(now, true);
    return true;
  }
  function checkPounce(now, force) {
    if (settings.stay) return false; // 待著：不自己跑去哪
    if (!spec.cat) return;   // 撲游標是貓的
    if (hand || rub) return;
    if (force && mouse.x >= 0) {
      me.dir = mouse.x > me.x ? 1 : -1;
      const x0 = me.x, tx = mouse.x - me.dir * W() * 0.2;
      setPlan({ kind: 'busy' });
      return play('pounce', { onFrame: (f) => { const t = Math.max(0, Math.min(1, (f - 9) / 5)); me.x = x0 + (tx - x0) * t; }, onEnd: () => { stopPlan(); bump('pounces'); hearts(1); N().mood = clamp(N().mood + 2); } });
    }
    if (!free() && !(me.plan && me.plan.kind === 'wait')) return;
    if (me.anim === 'sleeploop' || me.anim === 'sitidle') return;
    if (mouse.x < 0 || now - mouse.moved < 1300 || now - mouse.moved > 1500) return;
    const dx = mouse.x - me.x;
    if (Math.abs(dx) > 260 || Math.abs(dx) < 30 || mouse.y < me.foot - 140 || mouse.y > me.foot + 10) return;
    if (Math.random() > 0.5) return;
    me.dir = dx > 0 ? 1 : -1;
    const x0 = me.x, tx = mouse.x - me.dir * W() * 0.2;
    setPlan({ kind: 'busy' });
    play('pounce', {
      onFrame: (f) => { const t = Math.max(0, Math.min(1, (f - 9) / 5)); me.x = x0 + (tx - x0) * t; },
      onEnd: () => { stopPlan(); bump('pounces'); if (Math.random() < 0.5) hearts(1); },
    });
  }

  // ---------- 讀網頁內容 ----------
  const TOPICS = {
    water: /(水|海|河|湖|泳|雨|溫泉|飲料|咖啡|茶|water|ocean|sea\b|swim|rain|beach|lake|river|drink|coffee)/i,
    food: /(美食|食譜|料理|餐廳|小吃|甜點|拉麵|火鍋|便當|吃|recipe|food|restaurant|pizza|burger|ramen|cake|dessert)/i,
    animal: /(貓|狗|寵物|動物|萌寵|cat|dog|puppy|kitten|pet\b|animal)/i,
    cold: /(寒流|下雪|雪地|冰|冷氣團|低溫|冬天|滑雪|snow|ice\b|frozen|winter|ski\b|cold)/i,
    grass: /(草地|草原|公園|森林|露營|農場|牧場|花園|郊外|park|forest|meadow|garden|camping|farm)/i,
  };
  let topics = {};
  let reacted = {};
  function scanTopics() {
    if (!settings.pageAware || (settings.blocked || []).includes(location.hostname)) { topics = {}; return; }   // 關掉「網頁互動」或這個網站設成不顯示：完全不讀網頁文字
    const parts = [document.title];
    for (const h of document.querySelectorAll('h1,h2,[property="og:title"],[name="description"]')) parts.push(h.textContent || h.content || '');
    for (const img of Array.from(document.images).slice(0, 40)) parts.push(img.alt || '');
    parts.push((document.body?.innerText || '').slice(0, 3000));
    const text = parts.join(' ');
    topics = {};
    for (const [k, re] of Object.entries(TOPICS)) {
      const m = text.match(new RegExp(re.source, 'gi'));
      topics[k] = m ? m.length : 0;
    }
    topics.error = /\b404\b|找不到(網頁|頁面)|not found|page not found/i.test(document.title + ' ' + (document.querySelector('h1')?.textContent || ''));
  }
  function pageReact() {
    const now = Date.now();
    const ok = (k, gap) => !reacted[k] || now - reacted[k] > gap;
    const loves = spec.loves || [];
    for (const k of ['water', 'food', 'animal']) {
      if (loves.includes(k) && topics[k] >= 2 && ok('love-' + k, 60000) && Math.random() < 0.6) {
        reacted['love-' + k] = now; reacted[k] = now;
        if (k === 'water') { say(pick('bath') || '有水！', 1600); hearts(2); drinkHere(true); return true; }
        say(k === 'food' ? '好香好香！' : '是朋友！', 1800); hearts(3); once('happy', () => once('happy')); return true;
      }
    }
    const fears = spec.fears || [];
    if (reactMedia(false)) return true;
    // 冷的、草地的網頁
    if (topics.cold >= 2 && ok('cold', 120000) && Math.random() < 0.6) {
      if (fears.includes('cold')) { reacted.cold = now; say(pick('bath') || '好冷！', 1800); return once(has('trait1') && !isBaby() && spec.special === 'brave' ? 'trait1' : 'startle'), true; }
      if (loves.includes('cold')) { reacted.cold = now; say('涼涼的，好舒服', 1800); hearts(2); once('happy'); return true; }
    }
    if (loves.includes('grass') && topics.grass >= 2 && ok('grass', 120000) && Math.random() < 0.5) {
      reacted.grass = now; say('有草！', 1400); once('eat', () => { N().mood = clamp(N().mood + 4); save(); }); return true;
    }
    const hr = new Date().getHours();
    if (loves.includes('night') && (hr >= 22 || hr < 5) && ok('night', 600000) && Math.random() < 0.3) { reacted.night = now; say('晚上最有精神了', 1800); once('happy'); return true; }
    if (topics.error && ok('error', 60000)) { reacted.error = now; say('？', 2000); once('look'); return true; }
    if (topics.water >= 2 && ok('water', 90000) && Math.random() < 0.5) { reacted.water = now; drinkHere(true); return true; }
    if (topics.food >= 2 && ok('food', 90000) && Math.random() < 0.5) { reacted.food = now; say('好香…', 2000); once('look', () => once('happy')); return true; }
    if (topics.animal >= 2 && ok('animal', 120000) && Math.random() < 0.5) { reacted.animal = now; say('有朋友！', 1800); once('happy'); return true; }
    if (video && !video.paused && ok('video', 30000)) { reacted.video = now; watchVideo(); return true; }
    return false;
  }

  // 有聲音的影片、音樂：怕吵的會嚇到躲開，愛音樂的會跟著唱。
  // 一開始播（或寵物進來時已經在播）就馬上反應，不用等牠剛好想到；之後偶爾再反應一次
  function reactMedia(now) {
    const media = playingMedia(), t = Date.now(), fears = spec?.fears || [], loves = spec?.loves || [];
    if (!media || !P() || me.mode !== 'free' || hand || race || rub) return false;
    const ok = (k, gap) => !reacted[k] || t - reacted[k] > gap;
    if (fears.includes('loud') && ok('loud', 120000) && (now || Math.random() < 0.6)) {
      reacted.loud = t;
      const b = media.getBoundingClientRect(), away = b.left + b.width / 2 > VW() / 2 ? -1 : 1;
      const tx = away < 0 ? W() : VW() - W();
      const go = () => {
        if (spec.special === 'brave' && !isBaby() && has('trait1')) { say('好吵…', 1600); return once('trait1', () => walkTo(tx, () => doSit(20), true)); }
        say('好吵…', 1600); once('startle', () => walkTo(tx, () => { me.dir = -away; doSit(20 + Math.random() * 20); }, true));
      };
      if (P().sleepTold) return false;   // 你叫牠睡的：吵也不醒
      interrupt(); if (P().sleeping || me.anim === 'sleeploop') wake(go); else go();   // 吵到會醒
      return true;
    }
    if (loves.includes('music') && ok('music', 90000) && (now || Math.random() < 0.6) && !P().sleeping) {
      reacted.music = t;
      interrupt();
      if (spec.special === 'howl' && !isBaby() && has('trait1')) { say('嗷嗚～♪', 2000); hearts(1); once('trait1', () => once('trait1')); return true; }
      say(spec.cat ? '喵～♪' : '♪', 1800); hearts(1); once('happy', () => once('happy')); return true;
    }
    return false;
  }
  LIFE.on(document, 'play', () => setTimeout(() => { if (settings.pageAware) reactMedia(true); }, 700), true);
  // 看影片：坐下陪你看，看完伸懶腰
  let video = null, lastMedia = null;
  LIFE.on(document, 'play', (e) => {
    if (e.target instanceof HTMLVideoElement) video = e.target;
    if (e.target instanceof HTMLMediaElement) lastMedia = e.target;
  }, true);
  // 正在播、有開聲音的影片或音樂（看得到的才算）
  // 寵物來之前就在播的（自動播放、先開影片才裝擴充）收不到 play 事件：沒記到就自己找一次
  function findPlaying() {
    for (const m of document.querySelectorAll('video,audio')) if (!m.paused && !m.ended) { lastMedia = m; if (m instanceof HTMLVideoElement) video = m; return m; }
    return null;
  }
  function playingMedia() {
    let m = lastMedia;
    if (!m || m.paused || !m.isConnected) m = findPlaying();
    if (!m || m.paused || m.muted || m.volume === 0 || !m.isConnected) return null;
    if (m instanceof HTMLVideoElement) { const b = m.getBoundingClientRect(); if (b.width < 80 || b.bottom < 0 || b.top > innerHeight) return null; }
    return m;
  }
  LIFE.on(document, 'ended', (e) => { if (e.target === video && me.anim === 'sitidle') wakeIfSleeping(() => once('stretch')); }, true);
  function watchVideo() {
    if (settings.stay) return false; // 待著：不自己跑去哪
    const r = video.getBoundingClientRect();
    const cx = Math.max(W(), Math.min(VW() - W(), r.left + r.width / 2 + (Math.random() - 0.5) * r.width * 0.4));
    if (me.surface) me.surface = null, me.foot = floorY();
    walkTo(cx, () => { me.dir = 1; doSit(60); bump('watches'); });
  }

  // 打字：坐到輸入框附近陪你
  LIFE.on(document, 'focusin', (e) => {
    const t = e.target;
    if (!settings.pageAware || !(t instanceof HTMLElement) || !t.matches('input[type="text"],input[type="search"],input:not([type]),textarea,[contenteditable="true"]')) return;
    if (!free() && !(me.plan && me.plan.kind === 'wait')) return;
    const r = t.getBoundingClientRect();
    if (me.surface) return;
    const tx = Math.max(W(), Math.min(VW() - W(), r.right + W() * 0.5));
    walkTo(tx, () => { me.dir = -1; doSit(25); });
  }, true);

  // 按按鈕：附近的話嚇一跳
  LIFE.on(document, 'click', (e) => {
    if (e.composedPath().includes(host)) return;
    const t = e.target instanceof Element ? e.target.closest('button,[role="button"],a') : null;
    if (!t || me.mode !== 'free' || me.anim === 'sleeploop') return;
    if (Math.abs(e.clientX - me.x) < 220 && Math.abs(e.clientY - me.foot) < 200 && Math.random() < 0.5) {
      stopPlan(); once('startle');
    }
  }, true);

  // 捲動太快：站在元素上的會跌下來
  let lastScrollY = scrollY, lastScrollT = performance.now();
  addEventListener('scroll', () => {
    const now = performance.now();
    const v = Math.abs(scrollY - lastScrollY) / Math.max(1, now - lastScrollT) * 1000;
    lastScrollY = scrollY; lastScrollT = now;
    if (me.surface && me.mode === 'free' && v > 2600) {
      me.surface = null; me.mode = 'air'; me.vx = 0; me.vy = -200; me.thrown = true; stopPlan(); play('tumble', { fps: 24 });
    }
  }, { passive: true });

  // ---------- 主迴圈 ----------
  let lastT = performance.now();
  let nextZ = 0;
  let lastStTxt = 0;
  // ---------- 釣魚上鉤：不管池塘在不在這一頁，牠都會喊你；魚一直沒收，隔一陣子再提醒；跑掉了也講一句 ----------
  let biteChk = 0, biteSeen = null, biteNag = 0, lostSeen = null;
  function watchBite(now) {
    const a = st?.angle, b = a?.bite;
    if (lostSeen == null && a) lostSeen = a.lost || 0;
    if (b && biteSeen !== b.until) {
      biteSeen = b.until; biteNag = now;
      speak(b.big ? 'bigbite' : 'bite', { ttl: Math.max(3000, b.until - Date.now()) });
      if (free() && me.anim !== 'sleeploop') once(has('startle') ? 'startle' : 'happy');
    } else if (b && now - biteNag > 25000) {
      biteNag = now; speak('biteNag', { ttl: Math.max(3000, b.until - Date.now()) });
    } else if (!b && biteSeen) {
      biteSeen = null; cancelTalk('bite');
      if (a && (a.lost || 0) > lostSeen) speak('biteLost');
    }
    if (a) lostSeen = a.lost || 0;
  }
  function loop(now) {
    if (!LIFE.alive()) { host.remove(); return; } // 擴充功能被移除或重新載入：這份舊的自己退場
    // 平常 30fps 就夠（像素動畫本身才 8～12fps）；被拎著、在空中時才跑滿，拖曳才跟手
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!settings.enabled || !unit || document.fullscreenElement || (settings.blocked || []).includes(location.hostname)) {
      css(host, 'display', 'none');
      // 關掉時不每一格都跑，半秒看一次就好
      return setTimeout(() => requestAnimationFrame(loop), 500);
    }
    css(host, 'display', '');
    stepAnim(dt);
    if (now - biteChk > 1000) { biteChk = now; watchBite(now); if (st.angle && !globalThis.WEBPET_ANGLE?.onPage) need('pond'); }   // 正在釣魚：把池塘畫面載進來
    if (hand && now - hand.t > 30000) dropHand(); // 拿著東西太久沒動：收起來
    if (rub?.active && me.plan?.kind !== 'rub' && now - rub.t > 700) rub = null;
    if (race && (me.mode !== 'free' || (race.running && me.plan?.kind !== 'race'))) raceClear(); // 比賽中被拎起來、被打斷：取消

    if (me.mode === 'air') stepAir(dt);
    else if (me.mode === 'hidden') stepHidden(now);
    else if (me.mode === 'free') {
      if (me.surface) {
        const r = me.surface.getBoundingClientRect();
        // 元素被捲出畫面或消失：掉下來
        if (me.surfRef !== me.surface) { me.surfRef = me.surface; me.surfTop0 = r.top; }   // 剛站上去時，這個東西在哪個高度
        if (me.surface.isConnected && r.top < Math.max(80, bodyPx() * 1.2) && r.top < me.surfTop0 - 20 && r.top >= 20 && me.plan?.kind !== 'hop' && me.surface !== barEl) {
          // 站的東西被捲到畫面上方（聊天頁面自己往上捲）：跳下來，不要被帶到最上面
          me.surface = null; stopPlan(); dropDown();
        } else if (!me.surface.isConnected || r.top < 20 || r.top > innerHeight - 4 || me.x < r.left - 4 || me.x > r.right + 4) {
          me.surface = null; me.mode = 'air'; me.vx = 0; me.vy = 0; me.thrown = true; stopPlan(); play('tumble', { fps: 24 });
        } else if (!(me.plan && (me.plan.kind === 'hop' || (me.plan.kind === 'busy' && me.anim === 'pounce')))) me.foot = r.top;
      } else if (!(me.plan && (me.plan.kind === 'fly' || me.plan.kind === 'climb' || me.plan.kind === 'hop'))) {
        if (me.fps < 0.01) play('idle');   // 跳躍的圖格是停住的（交給跳躍控制）；不在跳了就換回一般動作
        const fy = floorY();
        if (fy < me.foot - 6 && bar && !barRoom()) enterBar();   // 衝刺、撲、從旁邊走進來時碰到底部的框：跳上去或停在旁邊，不直接升上去
        else me.foot = me.mode === 'free' ? easeFoot(me.foot, fy, dt) : fy;
      }

      const p = me.plan;
      if (!p) decide();
      else if (p.kind === 'fly') stepFly(p, now);
      else if (p.kind === 'climb') stepClimb(p, dt);
      else if (p.kind === 'hop') stepHop(p, dt);
      else if (p.kind === 'walk') {
        const speed = speedOf(p.run) * S;
        const d = p.x - me.x;
        if (Math.abs(d) <= speed * dt + 1) {
          me.x = p.x; me.plan = null;
          if (p.then) p.then();
        } else {
          me.dir = d > 0 ? 1 : -1;
          // 在地上走到底部的框旁邊、框底下又沒空間：跳上去（跳不上去就停在旁邊），不要直接「升」上去
          if (!me.surface && bar && !barRoom()) {
            const nx = me.x + me.dir * speed * dt, inNow = me.x > bar.l + 6 && me.x < bar.r - 6, inNext = nx > bar.l + 6 && nx < bar.r - 6;
            if (!inNow && inNext && me.foot > bar.top + 4) {
              const rise = me.foot - bar.top;
              me.plan = null;
              if (canRise(rise)) jumpOnto(barEl, Math.max(bar.l + W() * 0.4, Math.min(bar.r - W() * 0.4, me.x + me.dir * W() * 0.6)), p.then);
              else doIdle(2);
            }
          }
          if (me.plan !== p) { /* 剛剛改成跳上框或停下 */ }
          else if ((me.x += me.dir * speed * dt), p.off && me.surface) { const r = me.surface.getBoundingClientRect(); if (me.x < r.left || me.x > r.right) fallOff(); }
          else { const [lo, hi] = bounds(); if ((me.x < lo - 2 && me.dir < 0) || (me.x > hi + 2 && me.dir > 0)) { me.x = Math.max(lo, Math.min(hi, me.x)); me.plan = null; } } // 從畫面外走進來可以，往外走就停
        }
      } else if (p.kind === 'race') stepRace(dt);
      else if (p.kind === 'rub' && now - p.last > 700) endRub();
      else if (p.kind === 'bath' && now - p.last > 8000) dropHand();
      else if (p.kind === 'wait' && now > p.until) { me.plan = null; if (p.after) p.after(() => {}); }
      else if (p.kind === 'sleep') {
        if (now > nextZ) { zzz(); nextZ = now + 2400; }
        if (now > p.until && N().energy > 60) wake();
      }
      if (!checkTeaser(now)) checkPounce(now);
    }

    drawPet(now);
    // 給測試讀的狀態：改 host 屬性會讓網頁重算樣式，所以最多 0.15 秒寫一次
    if (now - lastStTxt > 150 || me.plan?.kind === 'hop') { lastStTxt = now; const stTxt = `${me.mode} ${me.anim} ${Math.round(me.x)},${Math.round(me.foot)}`; if (host.dataset.state !== stTxt) host.dataset.state = stTxt; }
    stepPlaced(dt);
    stepFetch();
    for (const it of items) {
      // 不是擺設的東西（碗、便便、禮物）：平台不見了、被捲走就掉下來；在半空中就往下掉
      if (!it.placed && !it.dragging && !it.carried) {
        if (it.surface) {
          const r = it.surface.getBoundingClientRect();
          if (!it.surface.isConnected || r.top < 0 || r.top > innerHeight || it.x < r.left || it.x > r.right) { it.lift = Math.max(0, floorY(it.x) - r.top); it.surface = null; it.vy = 0; }
        }
        if (!it.surface && it.lift > 0) { it.vy = (it.vy || 0) + 2600 * dt; it.lift = Math.max(0, it.lift - it.vy * dt); if (!it.lift) it.vy = 0; }
      }
      placeItem(it);
    }
    stepFollowers(dt);
    stepVisitor(dt);
    placeSay();
    next();
  }
  // 平常 30fps 就夠（像素動畫本身才 8～12fps），不用每一格都叫瀏覽器重畫；被拎著、在空中、手上拿東西時才跑滿，拖曳才跟手
  function next() {
    if (me.mode === 'held' || me.mode === 'air' || hand || race || me.plan?.kind === 'hop' || me.plan?.kind === 'fly') requestAnimationFrame(loop);
    else setTimeout(() => requestAnimationFrame(loop), 26);
  }

  // ---------- 小雞跟著母雞 ----------
  let chickUnit = null, chickSheet = null;
  function setupFollowers() {
    for (const f of followers) f.el.remove();
    followers.length = 0;
    const n = st.active === 'hen' ? ST.chicksOf(st) : 0;
    chickUnit = atlas.units.chick || null;
    if (!n || !chickUnit) return;
    chickSheet = sheetFor('chick');
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'sprite follower';
      layer.insertBefore(el, petEl);
      followers.push({ el, x: me.x - (i + 1) * 30, dir: 1, anim: 'idle', frame: 1, t: 0, lag: 0.6 + i * 0.35, peck: 0 });
    }
  }
  function stepFollowers(dt) {
    if (!followers.length) return;
    followers.forEach((f, i) => {
      const gap = (36 + i * 26) * S;
      let target = me.mode === 'hidden' ? (hiddenSide < 0 ? -W() : VW() + W()) : me.x - me.dir * gap;
      if (me.mode !== 'hidden' && (target < W() * 0.25 || target > VW() - W() * 0.25)) target = me.x + me.dir * gap; // 靠牆時改跟在前面
      const d = target - f.x, ad = Math.abs(d);
      let anim = 'idle';
      // 走／跑／停各留一段緩衝，不然距離剛好在門檻附近時每一格都換動作，看起來在閃
      const moving = f.anim === 'walk' || f.anim === 'run';
      if (ad > (moving ? 6 : 16) * S) {
        const run = ad > (f.anim === 'run' ? 70 : 120) * S;
        const sp = (run ? 52 : 18) * S;
        if (!moving || ad > 10 * S) f.dir = d > 0 ? 1 : -1;
        f.x += Math.sign(d) * Math.min(ad, sp * dt);
        anim = run ? 'run' : 'walk';
      } else if (me.anim === 'sleeploop' || me.anim === 'sleep') anim = 'sleeploop';
      else { f.peck -= dt; if (f.peck < -3) f.peck = 2 + Math.random() * 2; anim = f.peck > 0 ? 'eat' : 'idle'; f.dir = me.dir; }
      if (!chickUnit.frames[anim]) anim = 'idle';
      if (f.anim !== anim) { f.anim = anim; f.frame = 1; }
      f.t += dt;
      const fps = FPS[anim] || 14;
      while (f.t > 1 / fps) { f.t -= 1 / fps; f.frame++; if (f.frame >= chickUnit.frames[anim]) f.frame = 1; }
      f.foot = easeFoot(f.foot, floorY(f.x), dt);
      drawSprite(f.el, chickSheet, chickUnit, f.anim, f.frame, f.x, f.foot, f.dir);
    });
  }

  // ---------- 好朋友來串門子：從旁邊走進來，兩隻面對面冒愛心，再走掉 ----------
  let visitor = null, visitAt = 0;
  const VISIT_LINES = ['是{n}！', '{n}來了', '嗨，{n}', '{n}～'];
  function tryVisit(force) {
    if (visitor || !unit || isBaby() || P().sleeping || settings.stay || me.mode !== 'free' || me.surface || hand || race || document.hidden) return false;
    if (!force && (Date.now() - visitAt < 20 * 60000 || Math.random() > 0.15)) return false;
    const bf = globalThis.WEBPET_HOME?.bestFriend?.(st, st.active);
    if (!bf || bf.lv < 1 || !atlas.units[bf.id]) return false;
    if (globalThis.WEBPET_EXPLORE?.tripInfo?.(st)?.pet === bf.id) return false;   // 牠在旅行
    const fu = atlas.units[bf.id], from = me.x > VW() / 2 ? -1 : 1;   // 從比較遠的那邊進來
    const el = document.createElement('div'); el.className = 'sprite follower';
    layer.insertBefore(el, petEl);
    const dpr = window.devicePixelRatio || 1, scr = dpr / (ZOOM || 1), vs = (sizeSteps((globalThis.WEBPET_SIZE?.[bf.id] || fu.h) / fu.h, scr)[settings.size] || scr) / dpr;   // 朋友用牠自己的體型
    visitor = { S: vs, id: bf.id, u: fu, sheet: sheetFor(bf.id, st.owned[bf.id]?.colour), el, x: from < 0 ? -W() : VW() + W(), from, dir: -from, phase: 'in', anim: 'walk', frame: 1, t: 0, until: 0 };
    visitAt = Date.now();
    // 牠停下來，轉頭看朋友走過來（正在吃東西、玩玩具就不打斷）
    const pl = me.plan;
    if (!pl || (pl.kind === 'walk' && !pl.then) || (pl.kind === 'wait' && !pl.after)) { interrupt(); me.dir = from; doIdle(9); }
    return true;
  }
  function stepVisitor(dt) {
    const v = visitor; if (!v) return;
    const gap = W() * 0.85, spot = me.x + v.from * gap, now = performance.now();
    if (me.mode === 'hidden' || me.mode === 'held' || me.mode === 'air') v.phase = 'out';
    let anim = 'idle';
    if (v.phase === 'in') {
      const d = spot - v.x;
      if (Math.abs(d) > 4) { v.dir = Math.sign(d); v.x += v.dir * Math.min(Math.abs(d), (Math.abs(d) > 300 * S ? 160 : 80) * S * dt); anim = Math.abs(d) > 300 * S && v.u.frames.run ? 'run' : 'walk'; }
      else if (!v.arrived) v.arrived = now;
      if (Math.abs(d) <= 4 && now - v.arrived > 8000) v.phase = 'out';   // 牠一直在忙：算了
      else if (Math.abs(d) <= 4 && (free() || (me.plan?.kind === 'wait' && !me.plan.after))) {
        v.phase = 'greet'; v.until = now + 4200; v.dir = -v.from;
        interrupt(); me.dir = v.from; doIdle(4.2);
        const nm = st.owned[v.id]?.nick || globalThis.WEBPET_CATALOG[v.id]?.name || '';
        say(VISIT_LINES[Math.floor(Math.random() * VISIT_LINES.length)].replace('{n}', nm), 2200);
        hearts(3);
        setTimeout(() => { if (!visitor) return; fxSprite(url('sprites/items/heart.png'), visitor.x, me.foot - (visitor.u.ground - 10) * S, 14 * S,
          (x, y) => [{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 1 }, { transform: `translate(${x}px,${y - 30 * S}px) scale(1)`, opacity: 0 }], 1100); }, 500);
      }
    } else if (v.phase === 'greet') {
      v.dir = Math.sign(me.x - v.x) || v.dir;
      anim = has('happy', v.u) && now > v.until - 2600 && now < v.until - 1600 ? 'happy' : 'idle';
      if (now > v.until) v.phase = 'out';
    } else {
      const edge = v.from < 0 ? -W() * 1.2 : VW() + W() * 1.2, d = edge - v.x;
      v.dir = Math.sign(d); v.x += v.dir * 90 * S * dt; anim = 'walk';
      if (Math.abs(d) < 8 || (v.dir > 0 ? v.x > edge : v.x < edge)) { v.el.remove(); visitor = null; return; }
    }
    if (!v.u.frames[anim]) anim = 'idle';
    if (v.anim !== anim) { v.anim = anim; v.frame = 1; }
    v.t += dt;
    const fps = FPS[anim] || 14;
    while (v.t > 1 / fps) { v.t -= 1 / fps; v.frame++; if (v.frame >= v.u.frames[anim]) v.frame = 1; }
    v.foot = easeFoot(v.foot, floorY(v.x), dt);
    drawSprite(v.el, v.sheet, v.u, v.anim, v.frame, v.x, v.foot, v.dir, v.S);
  }
  setInterval(() => tryVisit(false), 60000);

  // ---------- 載入、設定變更 ----------
  let sheet = '';
  let shownKey = '';
  // 寶寶用 <id>_baby 的圖，長大後換成本體
  function unitKey() {
    const id = st.active, p = P();
    return p.stage === 'baby' && atlas.units[id + '_baby'] ? id + '_baby' : id;
  }
  function applyPet(force) {
    computeScale();
    if (!P() || !atlas.units[st.active]) { spec = null; unit = null; css(host, 'display', 'none'); return; }
    const key = unitKey() + '|' + (P().colour || '') + '|' + settings.size;
    if (!force && key === shownKey && unit) return;
    shownKey = key;
    spec = CATALOG[st.active];
    unit = atlas.units[unitKey()];
    sheet = sheetFor(unitKey(), P().colour);
    const stage = P().stage === 'baby' ? '寶寶' : '';
    petEl.setAttribute('aria-label', `寵物：${P().nick || spec.name}${stage}（點一下摸摸，右鍵照顧）`);
    stopPlan();
    if (me.mode !== 'hidden') { me.mode = 'free'; me.surface = null; me.foot = floorY(); }
    play(P().sleeping ? 'sleeploop' : 'idle');
    setupFollowers();
    renderPoops();
    renderPlaced();
  }
  // 速度：寶寶走得比較慢
  const speedOf = (run) => (run ? spec.run : spec.speed) * (isBaby() ? 0.7 : 1);

  // 別的分頁或小視窗改了存檔：直接採用
  function adopt(n) {
    clearTimeout(adoptPoopT);
    const prevPoops = JSON.stringify(st?.poops), prevPomo = st?.pomo?.mode;
    const m = ST.incoming(st, n);   // 這邊有還沒寫出去的變更：和別人寫的合併，不要丟掉
    st = m.s;
    if (m.dirty) save();
    if (st.angle && !globalThis.WEBPET_ANGLE?.onPage) need('pond');   // 別處開始釣魚了
    applyPet();
    if (!P()) return;
    if (JSON.stringify(st.poops) !== prevPoops) renderPoops();
    renderPlaced();
    if (prevPomo === 'focus' && st.pomo.mode !== 'focus' && free()) { say('辛苦了！休息一下', 2400); once('happy'); hearts(3); }
    if (prevPomo !== 'focus' && st.pomo.mode === 'focus') say('我陪你專心', 2000);
  }
  let adoptPoopT = 0;
  chrome.storage.onChanged.addListener((ch, area) => {
    if (ch.webpet_settings) {
      const old = settings;
      settings = { ...DEFAULTS, ...ch.webpet_settings.newValue };
      if (old.size !== settings.size && st) applyPet(true);
      if (!old.enabled && settings.enabled && st && unit) enterFrom(hiddenSide || (Math.random() < 0.5 ? -1 : 1));
      // 在別的分頁按了「待著」：這一頁的牠也馬上停下來坐好（不用等走完這一段）
      if (!old.stay && settings.stay && unit && me.mode === 'free' && !race && performance.now() > userUntil) { interrupt(); if (me.surface || me.foot >= floorY() - 2) doSit(15); }
    }
    if (ch[ST.KEY] && area === 'local' && st) {
      const n = ch[ST.KEY].newValue;
      if (n && n._w !== WRITER) adopt(n);
    }
  });

  chrome.runtime.onMessage.addListener((msg, _from, reply) => {
    if (msg?.type === 'zoom') { if (msg.z > 0) { ZOOM = msg.z; if (unit) applyPet(true); } return; }
    if (/^(care|tank|farm|fish|toggle-hide)$/.test(msg?.type)) touched();   // 從小視窗叫牠做事
    if (msg?.type === 'ping') {
      reply({ enabled: !!settings.enabled, blocked: (settings.blocked || []).includes(location.hostname), ready: !!(P() && unit) });
      return;
    }
    if (!P()) return;
    // <測試> 只給 tests/ 用的訊息；scripts/pack.sh 打包時整段拿掉
    if (msg?.type === 'cheer') { say(cheerLine(), 2600); return; }   // 測試用：馬上講一句
    if (msg?.type === 'toast') { toast(msg.html || '測試通知', msg.act); return; }   // 測試用：跳一則通知
    if (msg?.type === 'scare') { scared(performance.now()); return; }   // 測試用：嚇牠一下
    if (msg?.type === 'toys') return void reply([...placedEls.values()].map((it) => ({ x: Math.round(it.x), lift: Math.round(it.lift || 0), vx: Math.round(it.vx || 0), vy: Math.round(it.vy || 0), surf: !!it.surface, base: Math.round(baseOf(it)), drag: !!it.dragging })));   // 測試用：網頁上的東西在哪
    // </測試>
    if (msg?.type === 'where') {   // 拍照用：寵物在畫面上的位置
      if (!settings.enabled || me.mode === 'hidden' || !unit || document.visibilityState !== 'visible') return void reply(null);
      return void reply({ x: me.x, foot: me.foot, w: W(), h: (unit.h || 40) * S, vw: innerWidth, vh: innerHeight, host: location.hostname });
    }
    // <測試>
    if (msg?.type === 'plats') { scanPlatforms(); return void reply(platforms.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; })); }   // 測試用：現在哪些能站
    if (msg?.type === 'why') { host.style.visibility = 'hidden'; let e = document.elementFromPoint(msg.x, msg.y); while (e?.shadowRoot) { const i = e.shadowRoot.elementFromPoint(msg.x, msg.y); if (!i || i === e) break; e = i; } const out = []; for (; e && out.length < 6; e = e.parentElement || e.getRootNode()?.host) out.push((e.className || e.tagName) + ':' + (whyNot(e) || 'ok')); host.style.visibility = ''; return void reply(out); }
    if (msg?.type === 'visit') return void tryVisit(true);
    if (msg?.type === 'nag') { stopPlan(); todoNag(new Date(msg.at)); return void reply(st.todoNag || null); }   // 測試用：在某個時間點跑一次待辦提醒
    if (msg?.type === 'bar') { barAt = 0; floorY(); return void reply(bar && { ...bar, room: barRoom() }); }   // 測試用：底部的框
    if (msg?.type === 'anim') { interrupt(); animRec = []; once(msg.a, () => once(msg.then || 'look')); setTimeout(() => { reply(animRec); animRec = null; }, msg.ms || 2500); return true; }   // 測試用：播一個動作再接一個，回畫過的格子
    if (msg?.type === 'up') { if (me.mode === 'free' && !me.surface) { interrupt(); tryJumpUp(); } return; }   // 測試用：從地上往上
    if (msg?.type === 'hop') { if (me.mode === 'free' && me.surface) { interrupt(); hopUp(); } return; }   // 測試用：往上爬一層   // 測試用：好朋友馬上來
    if (msg?.type === 'trick') {   // 測試用：馬上做某個招式
      const T = { hurdles, measureUp, links: () => hurdles({ sel: 'a[href]', minW: 24, minH: 10, solid: false, say: '蹦！', onTop: (el, next) => once(has('trait1') ? 'trait1' : 'happy', next) }), slide: slideOnTop, graze: grazePic, paper: () => { P().paperDay = ''; morningPaper(); }, spit: () => { has('trait2') && once('trait2'); setTimeout(spitSplat, 350); }, sheep: () => countSheep(true),
                  knock: () => tryMischief('knock'), press: () => tryMischief('press'), peck: () => tryMischief('peck'), stash: () => tryMischief('stash'), nap: () => { napped = false; say('這篇好長…', 1800); doSleep(60); }, snow: () => fx('snow'), confetti: () => fx('confetti'), hearts: () => fx('hearts') };
      interrupt(); T[msg.name]?.(); return;
    }
    // </測試>
    if (msg?.type === 'tank') { openTank(msg.tool); return; }
    if (msg?.type === 'farm') { openFarm(); return; }
    if (msg?.type === 'fish') { globalThis.WEBPET_FISHING?.closeTank(); pond((A) => A.begin(msg.where)); return; }
    if (msg?.type === 'toggle-hide') { if (settings.enabled) goAway(); else { settings = { ...settings, enabled: true }; saveSettings(); } }
    if (msg?.type === 'care') ({ feed: () => startHand('food', msg.food), bath: () => startHand('sponge'), tankfeed: () => openTank('food'), tankclean: () => openTank('sponge'), sleep: () => (P().sleeping ? wake() : wakeIfSleeping(() => doSleep(120, true))) })[msg.action]?.();
    if (msg?.type === 'remind') {
      // 你把牠關掉、叫牠躲起來、或這個網站設成不顯示：提醒就不講（背景也不會改跳系統通知）
      const off = !settings.enabled || me.mode === 'hidden' || (settings.blocked || []).includes(location.hostname);
      const seen = !off && document.visibilityState === 'visible';
      const topic = { water: 'water', stand: 'stand', focusEnd: 'focusEnd', breakEnd: 'breakEnd' }[msg.kind] || 'stand';
      const ok = seen && speak(topic);
      if (ok && free()) { if (msg.kind === 'water') drinkHere(false); else if (msg.kind === 'stand') once('stretch'); else once('happy'); }
      return void reply({ spoke: !!ok, off });
    }
  });

  addEventListener('resize', () => { if (!unit) return; computeScale(); me.x = Math.min(me.x, VW() - W() * 0.4); renderPoops(); for (const it of placedEls.values()) it.x = it.placed.x * VW(); });

  // ---------- 鼓勵台詞：陪伴時偶爾講一句，依身分和時段 ----------
  let lastCheer = Date.now();
  // 這個網站有沒有專屬台詞（關掉「網頁互動」就不看網址）
  function siteOf() {
    if (!settings.pageAware) return null;
    const h = location.hostname.replace(/^www\./, '');
    return (globalThis.WEBPET_SITES || []).find((x) => x.re.test(h)) || null;
  }
  function cheerLine() {
    if (isBaby()) return Math.random() < 0.75 ? babyChat() : pickFresh(globalThis.WEBPET_BABY_CHAT?.any || ['嗯？']);   // 寶寶還不會講鼓勵的話
    const C = globalThis.WEBPET_CHEER, d = new Date(), h = d.getHours(), wd = d.getDay();
    const slot = h >= 23 || h < 5 ? 'late' : h < 11 ? 'morning' : h < 14 ? 'noon' : h < 18 ? 'afternoon' : 'evening';
    const who = C[settings.who] || null, pool = [...C.any[slot], ...C.any[slot], ...C.any.all];
    if (who) { pool.push(...who[slot], ...who[slot], ...who[slot]); if (wd === 1 && h < 12 && who.mon) pool.push(...who.mon, ...who.mon); if (wd === 5 && h >= 13 && who.fri) pool.push(...who.fri, ...who.fri); }
    const chat = globalThis.WEBPET_CHAT?.[st.active];
    const own = chat && Math.random() < 0.35;
    let l = own ? pickFresh(chat) : pickFresh(pool);
    const site = siteOf();
    if (site?.lines && !own && Math.random() < 0.45) l = pickFresh(site.lines);
    const bf = globalThis.WEBPET_HOME?.bestFriend?.(st, st.active);
    if (bf && bf.lv >= 2 && Math.random() < 0.12) l = `想${st.owned[bf.id]?.nick || globalThis.WEBPET_CATALOG[bf.id]?.name}了`;
    const hol = globalThis.WEBPET_HOLIDAY?.today();
    if (hol && Math.random() < 0.4) l = hol.lines[Math.floor(Math.random() * hol.lines.length)];
    const cry = globalThis.WEBPET_CRY?.[spec.group] ?? globalThis.WEBPET_CRY?.[st.active] ?? '';
    if (cry && !own && !l.includes(cry) && Math.random() < 0.5) l = l.replace(/[！～]?$/, (m) => ` ${cry}${m || '～'}`);
    return l;
  }
  // 節日：一天第一次出現時打招呼（所有分頁只一次），聖誕下雪、過年撒紙花、情人節飄愛心
  async function holidayGreet() {
    const h = globalThis.WEBPET_HOLIDAY?.today();
    if (!h) return;
    const k = (await chrome.storage.local.get('webpet_greet')).webpet_greet;
    if (k === h.key) return;
    chrome.storage.local.set({ webpet_greet: h.key });
    later(() => { if (!settings.enabled || P()?.sleeping || focusing()) return; say(h.lines[0], 3000); once('happy'); if (h.fx) fx(h.fx); }, 1800);
  }
  function fx(kind, n = kind === 'snow' ? 46 : 36) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // 系統設了減少動態：不撒滿畫面的特效
    const COL = { snow: ['#fff'], confetti: ['#F2C14E', '#E96B6B', '#6BB7E9', '#7ED09B', '#B58BE0'], hearts: ['#F28CA8'] }[kind];
    if (!COL) return;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'), sz = kind === 'snow' ? 3 + Math.round(Math.random() * 3) : 4 + Math.round(Math.random() * 3);
      d.style.cssText = `position:fixed;left:0;top:0;pointer-events:none;width:${sz}px;height:${sz}px;background:${COL[i % COL.length]};${kind === 'snow' ? 'box-shadow:0 0 0 1px rgba(120,140,190,.35)' : ''}`;
      if (kind === 'hearts') { d.style.background = 'none'; d.style.width = d.style.height = 'auto'; d.style.font = '14px/1 sans-serif'; d.style.color = COL[0]; d.textContent = '♥'; }
      layer.appendChild(d);
      const x0 = Math.random() * VW(), drift = (Math.random() - 0.5) * 120, dur = (kind === 'snow' ? 5000 : 3200) + Math.random() * 2500;
      const up = kind === 'hearts';
      const y0 = up ? innerHeight + 10 : -10 - Math.random() * 80, y1 = up ? innerHeight * (0.2 + Math.random() * 0.4) : innerHeight + 10;
      d.animate([{ transform: `translate(${x0}px,${y0}px) rotate(0)`, opacity: 1 }, { transform: `translate(${x0 + drift}px,${y1}px) rotate(${kind === 'confetti' ? 540 : 0}deg)`, opacity: up ? 0 : 0.9 }],
        { duration: dur, delay: Math.random() * 1500, easing: up ? 'ease-out' : 'linear', fill: 'both' }).finished.then(() => d.remove()).catch(() => d.remove());
    }
  }
  function cheerTick() {
    // 15～25 分鐘一句（多話 6～10 分鐘；安靜不講）；專心時、睡覺、躲起來、在忙都不講
    if (settings.talk === 'quiet') return;
    const gap = settings.talk === 'more' ? 6 + Math.random() * 4 : 15 + Math.random() * 10;
    if (Date.now() - lastCheer < gap * 60000) return;
    if (focusing() || !free() || P().sleeping || me.mode !== 'free' || siteOf()?.quiet) return;
    lastCheer = Date.now();
    say(cheerLine(), 2600);
    if (Math.random() < 0.5) once('happy');
  }

  // 每分鐘：需求下降、陪伴時間（給小魚乾、成長）、深夜成就、貓咪送禮
  setInterval(() => {
    if (!st || !P() || document.visibilityState !== 'visible' || !document.hasFocus() || !settings.enabled) return;
    ST.decay(st);
    ST.tickEggs(st, hooks);
    ST.tankDaily(st, hooks);
    if (P().sleeping && placedUse('bed')) N().energy = clamp(N().energy + 3);
    bump('minutes');
    { // 陪伴：每分鐘 0.4（招財、唱歌的動物多一點），湊滿 1 才給；成長 +1（寶寶一天最多長 250，見 ST.grow）
      const D = daily(); D.min++;
      const mt = ST.moodTier(st);   // 心情好多給、心情差少給
      D.acc = (D.acc || 0) + EARN.minute * mt.earn * (1 + ST.loveBonus(P()).earn);   // 親密每級 +3%
      if (D.acc >= 1) { const n = Math.floor(D.acc); D.acc -= n; earn(n, 'minute'); } else save();
      D.gacc = (D.gacc || 0) + mt.grow;
      if (D.gacc >= 1) { const n = Math.floor(D.gacc); D.gacc -= n; grow(n); }
    }
    const h = new Date().getHours();
    if (h === 2 && !st.stats.nights) bump('nights');
    if (spec.special === 'gift' && !isBaby() && !focusing() && Math.random() < 0.03) bringGift();
    skillTick();
    cheerTick();
    morningPaper();
    if (P().words?.length && me.mode === 'free' && !P().sleeping && !focusing() && Math.random() < 0.3) { const w = P().words[Math.floor(Math.random() * P().words.length)]; say(`${w}！`, 2000); }
    countSheep();
    longRead();
    todoNag();
    // 鸚鵡：陪你時偶爾唱歌（教過的話會唱進去）
    if (ST.skill(st) === 'song' && free() && !P().sleeping && !focusing() && Math.random() < 0.06) {
      const w = P().words?.length ? P().words[Math.floor(Math.random() * P().words.length)] : '';
      const tunes = ['♪ 啦啦啦～', '♪ 嗶嗶～嗶～', '♪ 咕嚕咕嚕～', '♪ 啾啾啾～'];
      say(w ? `♪ ${w}～${w}～` : tunes[Math.floor(Math.random() * tunes.length)], 2200);
      once('happy');
    }
    if (spec.special === 'dig' && !isBaby() && !focusing() && Math.random() < 0.025) digTreasure();
    // 母雞：偶爾下蛋
    if (spec.special === 'eggs' && !isBaby() && free() && !me.surface && Math.random() < 0.03) {
      const lay = () => { dropLoot('egg', '剛下的蛋（點一下收下）', '收下雞蛋，放進背包了'); say('咯咯！', 1400); };
      has('trait2') ? once('trait2', lay) : lay();
    }
    save();
  }, 60000);
  setInterval(() => { if (settings.pageAware && settings.enabled && unit && me.mode === 'free' && document.visibilityState === 'visible' && !(settings.blocked || []).includes(location.hostname)) scanPlatforms(); }, 3000);

  // ---------- 魚缸、農場：用到才載入（平常每個分頁只載寵物本體） ----------
  const LAZY = { tank: ['fish.js'], farm: ['farmscene.js', 'farm.js'], pond: ['anglepond.js'] };
  const lazyP = {};
  function need(k) {
    const ready = () => (k === 'tank' ? globalThis.WEBPET_FISHING : k === 'pond' ? globalThis.WEBPET_ANGLE?.onPage : globalThis.WEBPET_FARM);
    if (ready()) return Promise.resolve(true);
    return (lazyP[k] ||= chrome.runtime.sendMessage({ type: 'need', files: LAZY[k] })
      .then(() => !!ready())
      .catch(() => false)
      .then((ok) => { if (!ok) delete lazyP[k]; return ok; }));
  }
  function openTank(tool) { need('tank').then((ok) => ok && globalThis.WEBPET_FISHING.openTank(tool)); }
  function pond(fn) { need('pond').then((ok) => ok && fn(globalThis.WEBPET_ANGLE)); }
  function openFarm() { need('farm').then((ok) => ok && globalThis.WEBPET_FARM.open()); }

  // 給 fish.js（魚缸）、farm.js（農場）、angle.js（垂釣）用的介面
  globalThis.WEBPET_PAGE = {
    get st() { return st; }, get S() { return S; }, get WS() { return WS; }, get spec() { return spec; }, get unit() { return unit; }, get hand() { return hand; },
    me, layer, root, url, VW, W, floorY, save, toast, say, hearts, earn, bump, love, gainExp, pick, isBaby, has, free, interrupt,
    walkTo, doSit, doIdle, once, setPlan, stopPlan, play, wakeIfSleeping, addItem, removeItem, items, placedOf, placedEls, hooks, dropHand, closeMenu,
    mouse, get petEl() { return petEl; }, tryVisit,
  };

  (async () => {
    try {
      atlas = await (await fetch(url('sprites/atlas.json'))).json();
      const s = await chrome.storage.sync.get('webpet_settings');
      settings = { ...DEFAULTS, ...(s.webpet_settings || {}) };
      if (settings.stay && settings.stayAt != null) me.x = Math.max(W() * 0.5 || 40, Math.min(VW() - 40, settings.stayAt * VW()));   // 待著：每個分頁都待在同一個位置
      st = await ST.load();
      if (st.angle) need('pond');   // 正在釣魚：池塘畫面先載進來
      const l = await chrome.storage.local.get('webpet_hidden');
      if (P()) ST.decay(st);
      (document.body || document.documentElement).appendChild(host);
      applyPet(true);
      if (P()) {
        const bonus = ST.checkin(st, hooks), hol = ST.holidayGift(st, hooks), ann = ST.anniversaries(st, hooks);
        save();
        if (bonus) later(() => toast(`今日簽到 +${bonus} 小魚乾`), 800);
        if (hol) later(() => toast(`${hol.name}禮物 +${hol.gift} 小魚乾`), 3400);
        const mine = ann.find((a) => a.id === st.active);
        if (mine) later(() => { say(`來家裡 ${mine.text}了！`, 3000); once('happy', () => hearts(4)); fx('confetti'); }, 2400);
        holidayGreet();
      }
      scanTopics();
      setTimeout(scanTopics, 4000);
      setTimeout(() => { if (settings.pageAware) reactMedia(true); }, 2500);   // 進來時已經在播的音樂、影片
      if (l.webpet_hidden) { chrome.storage.local.remove(['webpet_hidden', 'webpet_hidden_at']); if (settings.enabled) { settings = { ...settings, enabled: false }; saveSettings(); } } // 舊版的躲起來
      requestAnimationFrame(loop);
    } catch (e) {
      if (!chrome.runtime?.id || /fetch/i.test(String(e))) return;   // 擴充功能被移除、資料夾不見了：安靜退場
      console.warn('[webpet] 無法載入', e);
    }
  })();
})();
