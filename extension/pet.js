// 網頁寵物本體：在網頁底部走動的小動物。
// - 自己決定散步或停下來休息
// - 點一下：跳一下、冒出愛心和一句話，親密度 +1
// - 拖曳：把牠搬到別的位置
// - 全螢幕看影片時自動躲起來
// 放在 Shadow DOM 裡，不受網站樣式影響，也不會擋到網站的點擊（只有寵物本身可以點）。
(() => {
  if (window.top !== window || window.__webpetLoaded) return;
  window.__webpetLoaded = true;

  const PETS = globalThis.WEBPET_PETS;
  const CELL = 92;
  let settings = { ...globalThis.WEBPET_DEFAULTS };
  let pet = PETS.cat;
  let petKey = 'cat';

  // ---------- 畫面 ----------
  const host = document.createElement('div');
  host.style.cssText = 'all: initial; position: fixed; left: 0; bottom: 0; width: 0; height: 0; z-index: 2147483645;';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    .pet { position: fixed; bottom: 0; left: 0; width: ${CELL}px; height: ${CELL}px; cursor: grab;
           image-rendering: pixelated; background-repeat: no-repeat; touch-action: none; user-select: none;
           transform-origin: 50% 100%; filter: drop-shadow(0 2px 2px rgba(0,0,0,.18)); }
    .pet.dragging { cursor: grabbing; }
    .pet.hop { animation: hop .45s ease-out; }
    @keyframes hop { 0%,100% { transform: translateY(0); } 40% { transform: translateY(-26px); } }
    .bubble { position: fixed; bottom: 0; left: 0; padding: 5px 10px; border-radius: 12px; white-space: nowrap;
              background: #fff; color: #182447; font: 600 13px/1.4 'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif;
              box-shadow: 0 4px 14px rgba(0,0,0,.18); pointer-events: none; opacity: 0; transition: opacity .2s; }
    .bubble.show { opacity: 1; }
    .heart { position: fixed; bottom: 0; left: 0; font-size: 18px; pointer-events: none; animation: rise 1.1s ease-out forwards; }
    @keyframes rise { from { opacity: 1; transform: translate(0, 0); } to { opacity: 0; transform: translate(var(--dx), -70px); } }
    @media (prefers-reduced-motion: reduce) { .pet.hop, .heart { animation: none; } }
  </style><div class="pet" role="img" aria-label="網頁寵物"></div><div class="bubble"></div>`;
  const el = root.querySelector('.pet');
  const bubble = root.querySelector('.bubble');

  // ---------- 狀態 ----------
  let x = Math.random() * Math.max(0, innerWidth - CELL);
  let dir = Math.random() < 0.5 ? 1 : -1; // 1 = 往右
  let mode = 'walk'; // walk | idle
  let modeUntil = 0;
  let frame = 0;
  let frameAt = 0;
  let last = performance.now();
  let dragging = null;
  let bubbleTimer = null;

  function scale() {
    return [0.7, 1, 1.4][settings.size] ?? 1;
  }

  function applySprite() {
    const s = scale();
    const frames = mode === 'walk' ? pet.walk : pet.idle;
    const url = chrome.runtime.getURL(`sprites/${petKey}-${mode}.png`);
    el.style.width = el.style.height = `${CELL * s}px`;
    el.style.backgroundImage = `url("${url}")`;
    el.style.backgroundSize = `${CELL * frames * s}px ${CELL * s}px`;
    el.style.backgroundPosition = `${-frame * CELL * s}px 0`;
  }

  function pickNext(now) {
    // 個性：restiness 越高越常停下來，停得也越久
    if (mode === 'walk' && Math.random() < pet.restiness) {
      mode = 'idle';
      modeUntil = now + 2500 + Math.random() * 6000 * (0.5 + pet.restiness);
    } else {
      mode = 'walk';
      if (Math.random() < 0.35) dir = -dir;
      modeUntil = now + 2500 + Math.random() * 5000;
    }
    frame = 0;
  }

  function place() {
    const s = scale();
    el.style.translate = `${x}px ${pet.foot * s}px`;
    el.style.scale = `${dir} 1`;
    bubble.style.translate = `${x + (CELL * s) / 2 - bubble.offsetWidth / 2}px ${-(CELL - pet.foot) * s - 4}px`;
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!dragging) {
      if (now > modeUntil) pickNext(now);
      if (mode === 'walk') {
        x += dir * pet.speed * scale() * dt;
        const max = innerWidth - CELL * scale();
        if (x < 0) { x = 0; dir = 1; }
        if (x > max) { x = max; dir = -1; }
      }
    }
    const fps = mode === 'walk' ? 9 : 5;
    const frames = mode === 'walk' ? pet.walk : pet.idle;
    if (now - frameAt > 1000 / fps) {
      frame = (frame + 1) % frames;
      frameAt = now;
    }
    applySprite();
    place();
    raf = requestAnimationFrame(tick);
  }
  let raf = null;

  // ---------- 互動 ----------
  function say(text) {
    bubble.textContent = text;
    bubble.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove('show'), 1800);
  }

  function hearts() {
    const s = scale();
    for (let i = 0; i < 3; i++) {
      const h = document.createElement('div');
      h.className = 'heart';
      h.textContent = '♥';
      h.style.color = ['#FF6B8A', '#FF8FA8', '#FFB3C4'][i];
      h.style.setProperty('--dx', `${(i - 1) * 16}px`);
      h.style.translate = `${x + (CELL * s) / 2 - 8}px ${-(CELL - pet.foot) * s * 0.8}px`;
      h.style.animationDelay = `${i * 0.12}s`;
      root.appendChild(h);
      setTimeout(() => h.remove(), 1500);
    }
  }

  let downAt = 0;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    downAt = performance.now();
    dragging = { startX: e.clientX, origin: x, moved: false };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.startX;
    if (Math.abs(dx) > 4) {
      dragging.moved = true;
      el.classList.add('dragging');
      x = Math.max(0, Math.min(innerWidth - CELL * scale(), dragging.origin + dx));
      dir = dx > 0 ? 1 : -1;
      mode = 'idle';
    }
  });
  el.addEventListener('pointerup', () => {
    const wasClick = dragging && !dragging.moved && performance.now() - downAt < 400;
    dragging = null;
    el.classList.remove('dragging');
    modeUntil = performance.now() + 1500;
    if (wasClick) pet_clicked();
  });

  function pet_clicked() {
    el.classList.remove('hop');
    void el.offsetWidth;
    el.classList.add('hop');
    hearts();
    say(pet.line[Math.floor(Math.random() * pet.line.length)]);
    mode = 'idle';
    modeUntil = performance.now() + 2500;
    chrome.storage.local.get('affection').then(({ affection = {} }) => {
      affection[petKey] = (affection[petKey] || 0) + 1;
      chrome.storage.local.set({ affection });
    });
  }

  // ---------- 顯示與隱藏 ----------
  function shouldShow() {
    return settings.enabled && !settings.hiddenSites.includes(location.hostname) && !document.fullscreenElement;
  }
  function refresh() {
    petKey = PETS[settings.pet] ? settings.pet : 'cat';
    pet = PETS[petKey];
    const show = shouldShow();
    if (show && !host.isConnected) document.documentElement.appendChild(host);
    if (!show && host.isConnected) host.remove();
    if (show && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    if (!show && raf) { cancelAnimationFrame(raf); raf = null; }
  }

  chrome.storage.sync.get(globalThis.WEBPET_DEFAULTS).then((s) => {
    settings = s;
    refresh();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [k, { newValue }] of Object.entries(changes)) settings[k] = newValue;
    frame = 0;
    refresh();
  });
  document.addEventListener('fullscreenchange', refresh);
  addEventListener('resize', () => { x = Math.min(x, Math.max(0, innerWidth - CELL * scale())); });
})();
