// 釣魚和魚缸（網頁上）。用 pet.js 開出來的 WEBPET_PAGE 介面畫在同一層。
// 釣魚改成垂釣（angle.js）；這裡留魚缸。
// 魚缸：魚缸放到網頁上後，養在裡面的魚會游來游去；拿魚飼料點魚缸撒飼料、拿海綿在玻璃上擦。
(() => {
  if (globalThis.WEBPET_FISHING) return;
  const PG = globalThis.WEBPET_PAGE;
  if (!PG) return;
  const ST = globalThis.WEBPET_STATE;
  const FISH = globalThis.WEBPET_FISH;
  const RARE = globalThis.WEBPET_RARE;
  const { layer, root, url } = PG;
  const S = () => PG.S;
  const VW = () => PG.VW();
  const st = () => PG.st;

  const css = document.createElement('style');
  css.textContent = `
    .aq [hidden] { display: none !important; }
    .aq { position: fixed; left: 0; top: 0; pointer-events: auto; display: grid; grid-template-rows: auto 1fr;
          border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 4px 0 rgba(51,48,90,.22));
          touch-action: none; user-select: none; font: 11px/1.3 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-ink); }
    .aq-head { display: flex; align-items: center; gap: 6px; padding: 2px 2px 6px 4px; cursor: grab; }
    .aq-head:active { cursor: grabbing; }
    .aq-head b { font-size: 22px; font-weight: 400; }
    .aq-head small { color: var(--wp-sub); font-size: 11px; }
    .aq-head .state { margin-left: 4px; color: var(--wp-mintDeep); }
    .aq-head .state.warn { color: #B8562A; }
    .aq-head .sp { flex: 1; }
    .aq-decor { position: absolute; left: 0; top: 0; image-rendering: pixelated; cursor: grab; touch-action: none; }
    .aq-decor.drag { cursor: grabbing; filter: drop-shadow(0 0 2px #fff); }
    .aq-glass.night::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: rgba(24,34,90,.32); }
    .aq-glass.night .aq-fish.nocturnal { filter: drop-shadow(0 0 4px #CFF6FF) drop-shadow(0 0 2px #fff); }
    .aq-x { display: grid; place-items: center; width: 24px; height: 24px; flex: none; border: 0; padding: 0; cursor: pointer; pointer-events: auto; background: var(--wp-well); color: var(--wp-sub); }
    .aq-x:hover, .aq-x:focus-visible { background: var(--wp-goldSoft); color: var(--wp-ink); box-shadow: inset 0 0 0 2px var(--wp-ink); outline: none; }
    .aq-x .ic { width: 12px; height: 12px; }
    .aq-btn { display: flex; align-items: center; gap: 3px; height: 28px; padding: 0 8px 0 3px; border: 0; cursor: pointer;
              background: var(--wp-paper); color: var(--wp-ink); box-shadow: inset 0 0 0 2px var(--wp-line); font: 11px/1 var(--wp-px); -webkit-font-smoothing: none; }
    .aq-btn img { width: 22px; height: 22px; image-rendering: pixelated; }
    .aq-btn[aria-pressed="true"] { background: var(--wp-goldSoft); box-shadow: inset 0 0 0 2px var(--wp-ink); }
    .aq-btn:hover, .aq-btn:focus-visible { box-shadow: inset 0 0 0 2px var(--wp-ink); outline: none; }
    .aq-glass { position: relative; margin: 0 2px 2px; justify-self: center; border: 5px solid #d8a57e; border-top-color: #e6bb93; border-radius: 6px; overflow: hidden;
                background-size: 100% 100%; image-rendering: pixelated; cursor: default; }
    .aq-glass.food { cursor: none; } .aq-glass.sponge { cursor: none; }
    .aq-glass::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(115deg, rgba(255,255,255,.18) 0 12%, transparent 12% 100%); }
    .aq-dirt { position: absolute; inset: 0; pointer-events: none;
               background: radial-gradient(circle at 18% 30%, rgba(110,140,70,.55) 0 6%, transparent 7%), radial-gradient(circle at 64% 22%, rgba(110,140,70,.5) 0 5%, transparent 6%),
                           radial-gradient(circle at 78% 64%, rgba(110,140,70,.5) 0 7%, transparent 8%), radial-gradient(circle at 40% 70%, rgba(110,140,70,.45) 0 5%, transparent 6%),
                           rgba(150,175,95,.38); }
    .aq-fish { position: absolute; left: 0; top: 0; image-rendering: pixelated; cursor: pointer; transform-origin: 50% 50%; }
    .aq-flake { position: absolute; left: 0; top: 0; width: 4px; height: 4px; border-radius: 1px; background: #d9894f; pointer-events: none; }
    .aq-bub { position: absolute; left: 0; bottom: 0; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.85); pointer-events: none; }
    .aq-tool { position: absolute; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; z-index: 5; }
    .aq-info { position: absolute; left: 0; top: 0; z-index: 3; padding: 2px 6px 1px; pointer-events: none; white-space: nowrap;
               border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; font: 12px/1.4 var(--wp-sans); }
    .aq-info b { font: 11px/1.4 var(--wp-px); } .aq-info small { display: block; color: var(--wp-sub); }
    .aq-empty { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; color: #2F5E86; font: 11px/1.6 var(--wp-px); pointer-events: none;
                text-shadow: 0 1px 0 rgba(255,255,255,.8); padding: 20px; }
    .aq-bar { width: 70px; height: 8px; background: var(--wp-well); overflow: hidden; box-shadow: inset 0 0 0 2px var(--wp-line); }
    .aq-bar i { display: block; height: 100%; width: 0; background: var(--wp-sky); }
    @media (prefers-reduced-motion: reduce) { .ripple { display: none; } }
  `;
  root.appendChild(css);

  const el = (tag, cls, parent = layer) => { const e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; };
  const img = (src, cls, parent) => { const e = el('img', cls, parent); e.alt = ''; e.src = url(src); return e; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const fishSrc = (sp) => `sprites/fish/${sp}.png`;

  // 魚缸圖（44×35）裡水的位置
  const TANK = { w: 44, h: 35, water: { x0: 0.07, x1: 0.93, y0: 0.2, y1: 0.76 } };

  // ======================= 魚缸（按鈕打開的小視窗） =======================
  // 平常不佔位置；打開後是一個可以拖曳的玻璃魚缸，魚畫得夠大，可以直接在裡面餵魚、擦玻璃、點魚看資料。
  const AQ_W = 208, AQ_H = 104;           // 背景圖原始大小
  const SWIM = { y0: 0.08, y1: 0.8 };     // 魚游的高度範圍（下面是沙）
  let A = null;
  let aqPos = null;                        // 拖過的位置，這次瀏覽記著
  function aqSize() {
    // 一般 3 倍；視窗窄的時候縮小（以 0.5 為單位，像素還算整齊）
    const k = Math.max(1, Math.min(3, Math.floor(((Math.min(VW(), 700) - 40) / AQ_W) * 2) / 2));
    return { k, w: AQ_W * k, h: AQ_H * k };
  }
  function openTank(tool) {
    const s = st();
    if (!s) return;
    if (!ST.hasTank(s)) { PG.toast('市集買得到魚缸'); return; }
    PG.dropHand(); PG.closeMenu();
    if (A) { if (tool) setTool(tool); return; }
    const { k, w, h } = aqSize();
    const box = el('div', 'aq');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '魚缸');
    box.innerHTML = `<div class="aq-head"><b>魚缸</b><small class="cnt"></small><span class="state"></span><span class="sp"></span>
        <span class="aq-bar" hidden><i></i></span>
        <button class="aq-btn" data-tool="food" aria-pressed="false" title="點水面撒飼料"><img alt="">餵魚</button>
        <button class="aq-btn" data-tool="sponge" aria-pressed="false" title="在玻璃上來回擦"><img alt="">擦玻璃</button>
        <button class="aq-x" title="關閉（Esc）" aria-label="關閉魚缸"><i class="ic" style='--ic:${globalThis.WEBPET_THEME.icon('x')}'></i></button></div>
      <div class="aq-glass"><div class="aq-dirt"></div><div class="aq-empty" hidden>魚缸是空的</div></div>`;
    box.querySelector('[data-tool="food"] img').src = url('sprites/items/fishfood.png');
    box.querySelector('[data-tool="sponge"] img').src = url('sprites/items/sponge.png');
    const glass = box.querySelector('.aq-glass');
    glass.style.width = `${w}px`; glass.style.height = `${h}px`;
    glass.style.backgroundImage = `url("${url('sprites/items/aquarium.png')}")`;
    const tw = w + 16;
    // 預設放在寵物的另一邊，底部留一點空間給寵物
    const me = PG.me;
    const x = aqPos ? aqPos[0] : Math.round(me.x < VW() / 2 ? Math.min(VW() - tw - 16, VW() * 0.55) : Math.max(16, VW() * 0.45 - tw));
    const y = aqPos ? aqPos[1] : Math.round(innerHeight - (h + 70) - Math.max(24, PG.W() * 0.4));
    A = { box, glass, k, w, h, fish: new Map(), flakes: [], tool: null, x, y, last: performance.now(), info: null, scrub: 0 };
    placeAq();
    box.animate([{ opacity: 0, translate: '0 30px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    // 標題列拖曳
    const head = box.querySelector('.aq-head');
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const ox = e.clientX - A.x, oy = e.clientY - A.y;
      head.setPointerCapture(e.pointerId);
      const mv = (ev) => { A.x = ev.clientX - ox; A.y = ev.clientY - oy; placeAq(); };
      const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); aqPos = [A.x, A.y]; };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
    });
    box.querySelector('.aq-x').addEventListener('click', closeTank);
    for (const b of box.querySelectorAll('[data-tool]')) b.addEventListener('click', () => setTool(A.tool === b.dataset.tool ? null : b.dataset.tool));
    // 魚缸裡的滑鼠：撒飼料、擦玻璃、點魚
    glass.addEventListener('pointermove', (e) => aqMove(e));
    glass.addEventListener('pointerleave', () => { if (A?.toolEl) A.toolEl.hidden = true; });
    glass.addEventListener('pointerdown', (e) => { e.preventDefault(); aqDown(e); });
    glass.addEventListener('contextmenu', (e) => { e.preventDefault(); setTool(null); });
    addEventListener('keydown', aqKey, true);
    for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel']) box.addEventListener(t, (e) => e.stopPropagation()); // 不讓網頁收到魚缸裡的點擊
    if (tool) setTool(tool);
    syncAq();
    requestAnimationFrame(stepAq);
  }
  function closeTank() {
    if (!A) return;
    removeEventListener('keydown', aqKey, true);
    const b = A.box; A = null;
    b.animate([{ opacity: 1 }, { opacity: 0, translate: '0 24px' }], { duration: 200, fill: 'forwards' }).finished.then(() => b.remove()).catch(() => b.remove());
  }
  function aqKey(e) {
    if (e.key !== 'Escape' || !A) return;
    e.stopPropagation();
    if (A.tool) setTool(null); else closeTank();
  }
  function placeAq() {
    const bw = A.box.offsetWidth || A.w + 26, bh = A.box.offsetHeight || A.h + 54;
    A.x = Math.max(4, Math.min(VW() - bw - 4, A.x)); A.y = Math.max(4, Math.min(innerHeight - bh - 4, A.y));
    A.box.style.transform = `translate(${Math.round(A.x)}px, ${Math.round(A.y)}px)`;
  }
  function setTool(t) {
    if (!A) return;
    A.tool = t;
    for (const b of A.box.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
    A.glass.className = `aq-glass${t ? ` ${t}` : ''}`;
    A.toolEl?.remove(); A.toolEl = null;
    const bar = A.box.querySelector('.aq-bar');
    bar.hidden = t !== 'sponge';
    A.scrub = 0; A.d0 = undefined; bar.firstChild.style.width = '0';
    if (t) {
      A.toolEl = img(`sprites/items/${t === 'food' ? 'fishfood' : 'sponge'}.png`, 'aq-tool', A.glass);
      const sz = 16 * A.k; A.toolEl.style.width = A.toolEl.style.height = `${sz}px`; A.toolEl.hidden = true;
    }
  }
  const local = (e) => { const r = A.glass.getBoundingClientRect(); return [(e.clientX - r.left - 5) / A.w, (e.clientY - r.top - 5) / A.h]; };
  function aqMove(e) {
    if (!A) return;
    const [x, y] = local(e);
    if (A.toolEl) {
      const sz = 16 * A.k;
      A.toolEl.hidden = false;
      A.toolEl.style.transform = `translate(${x * A.w - sz * 0.3}px, ${y * A.h - sz * 0.8}px)${A.tool === 'food' ? ' rotate(-30deg)' : ''}`;
    }
    if (A.tool === 'sponge') {
      // 在玻璃上來回擦
      const d = A.lastPt ? Math.hypot((x - A.lastPt[0]) * A.w, (y - A.lastPt[1]) * A.h) : 0;
      A.lastPt = [x, y];
      const s = st();
      if (A.d0 === undefined) A.d0 = s.fish.dirt || 0;
      if (A.d0 < 3) { A.box.querySelector('.state').textContent = '玻璃很乾淨'; return; }
      A.scrub = Math.min(1, A.scrub + d / (A.w * 4));
      s.fish.dirt = Math.max(0, A.d0 * (1 - A.scrub));
      A.box.querySelector('.aq-bar i').style.width = `${Math.round(A.scrub * 100)}%`;
      if (Math.random() < 0.25) bubble(x, y, true);
      if (A.scrub >= 1) { ST.cleanTank(s, PG.hooks); PG.save(); PG.toast('魚缸擦得亮晶晶'); setTool(null); }
    }
  }
  let lastFeed = -1e9;
  function aqDown(e) {
    const [x, y] = local(e);
    hideInfo();
    if (A.tool === 'food') {
      const s = st();
      if (!s.fish.tank.length) { PG.toast('魚缸裡還沒有魚'); return; }
      for (let i = 0; i < 6; i++) {
        const f = el('div', 'aq-flake', A.glass);
        A.flakes.push({ e: f, x: Math.max(0.03, Math.min(0.97, x + (Math.random() - 0.5) * 0.08)), y: 0.01 + Math.random() * 0.03, vy: 0.05 + Math.random() * 0.04, t0: performance.now() });
      }
      if (performance.now() - lastFeed > 8000) {
        lastFeed = performance.now();
        const hungry = ST.tankHungry(s);
        ST.feedTank(s, PG.hooks); PG.save();
        if (hungry) PG.toast('魚吃得好開心');
      }
      return;
    }
    if (A.tool) return;
    // 點到魚：看資料
    const hit = [...A.fish.values()].reverse().find((f) => Math.abs(f.x - x) * A.w < f.w * 0.45 && Math.abs(f.y - y) * A.h < f.w * 0.3);
    if (hit) showInfo(hit);
  }
  function showInfo(f) {
    const s = st(), rec = s.fish.tank.find((x) => x.id === f.id);
    if (!rec) return;
    const sp = FISH[rec.sp];
    const days = Math.max(1, Math.round((Date.now() - (rec.inTank || rec.at)) / 86400000));
    const box = el('div', 'aq-info', A.glass);
    const tag = `${rec.hue != null ? '・色變' : ''}${rec.fry ? '・魚苗' : ''}`;
    box.innerHTML = `<b>${rec.nick ? `${rec.nick}（${sp.name}）` : sp.name}</b>　${rec.cm} 公分${tag}<small>養了 ${days} 天，${sp.desc}</small>`;
    A.info = { box, f, until: performance.now() + 3500 };
    f.wiggle = performance.now();
    f.pause = performance.now() + 1500;
  }
  function hideInfo() { A?.info?.box.remove(); if (A) A.info = null; }
  function bubble(x, y, small) {
    const b = el('div', 'aq-bub', A.glass);
    const sz = (small ? 2 : 2 + Math.random() * 3) * A.k;
    b.style.width = b.style.height = `${sz}px`;
    const px = x * A.w, py = y * A.h;
    b.animate([{ transform: `translate(${px}px, ${py - A.h}px)`, opacity: 0.9 }, { transform: `translate(${px + 6}px, ${-A.h * 0.98}px)`, opacity: 0 }],
      { duration: 1400 + (py / A.h) * 2200, easing: 'ease-in', fill: 'forwards' }).finished.then(() => b.remove()).catch(() => b.remove());
  }
  function fishW(cm) { return Math.round((16 + 34 * Math.sqrt(Math.min(1, cm / 60))) * A.k); }
  // 裝飾：放在沙上，可以左右拖；會冒泡的偶爾冒一串
  function syncDecor(s) {
    const want = s?.fish?.decor || [];
    A.decor = A.decor || new Map();
    for (const [k, d] of A.decor) if (!want.some((x) => x.k === k)) { d.e.remove(); A.decor.delete(k); }
    for (const x of want) {
      let d = A.decor.get(x.k);
      if (!d) {
        const e = img(`sprites/decor/${x.k}.png`, 'aq-decor', A.glass);
        A.glass.insertBefore(e, A.glass.querySelector('.aq-dirt'));
        d = { e, k: x.k }; A.decor.set(x.k, d);
        e.addEventListener('pointerdown', (ev) => {
          if (A.tool) return;
          ev.preventDefault(); ev.stopPropagation();
          e.setPointerCapture(ev.pointerId); e.classList.add('drag');
          const mv = (m) => { const [lx] = local(m); ST.moveDecor(st(), x.k, lx); placeDecorEl(d, st().fish.decor.find((o) => o.k === x.k).x); };
          const up = () => { e.removeEventListener('pointermove', mv); e.removeEventListener('pointerup', up); e.classList.remove('drag'); PG.save(); };
          e.addEventListener('pointermove', mv); e.addEventListener('pointerup', up);
        });
      }
      if (!d.e.classList.contains('drag')) placeDecorEl(d, x.x);
    }
  }
  function placeDecorEl(d, x) {
    const nw = d.e.naturalWidth || 48, nh = d.e.naturalHeight || 48, k = A.k * 0.8;
    d.e.style.width = `${nw * k}px`; d.e.style.height = `${nh * k}px`;
    d.e.style.transform = `translate(${x * A.w - (nw * k) / 2}px, ${A.h * 0.95 - nh * k}px)`;
    d.x = x;
  }
  function syncAq() {
    const s = st();
    syncDecor(s);
    const list = s?.fish?.tank || [];
    for (const [id, f] of A.fish) if (!list.some((x) => x.id === id)) { f.e.remove(); A.fish.delete(id); }
    for (const x of list) {
      const have = A.fish.get(x.id);
      if (have) { have.cm = x.cm; have.w = fishW(x.cm); continue; }
      const e = img(fishSrc(x.sp), `aq-fish${FISH[x.sp].night ? ' nocturnal' : ''}`, A.glass);
      if (x.hue != null) e.style.filter = `hue-rotate(${x.hue}deg) saturate(1.3)`;
      const spd = 0.05 + Math.random() * 0.04;
      A.fish.set(x.id, { id: x.id, e, cm: x.cm, w: fishW(x.cm), x: 0.15 + Math.random() * 0.7, y: SWIM.y0 + Math.random() * (SWIM.y1 - SWIM.y0), tx: 0.5, ty: 0.4, dir: Math.random() < 0.5 ? -1 : 1, face: 1, next: 0, ph: Math.random() * 6, spd, pause: 0 });
    }
    A.box.querySelector('.cnt').textContent = `${list.length}/${ST.tankMax(s)}　觀賞 ${ST.tankScore(s)}`;
    A.glass.classList.toggle('night', ST.isNight());
    A.box.querySelector('.aq-empty').hidden = list.length > 0;
    const hungry = ST.tankHungry(s), dirty = (s.fish.dirt || 0) > 60;
    const stEl = A.box.querySelector('.state');
    if (A.tool !== 'sponge' || !A.d0) { stEl.textContent = !list.length ? '' : hungry ? '魚餓了' : dirty ? '玻璃髒了' : ''; stEl.className = `state${hungry || dirty ? ' warn' : ''}`; }
  }
  function stepAq(now) {
    if (!A) return;
    // 沒有飼料在掉、沒在擦的時候 30fps 就夠
    if (!A.flakes.length && !A.tool && now - A.last < 30) { requestAnimationFrame(stepAq); return; }
    const dt = Math.min(0.05, (now - A.last) / 1000); A.last = now;
    if ((A.t = (A.t || 0) + dt) > 0.5) { A.t = 0; syncAq(); }
    const s = st();
    const hungry = s && ST.tankHungry(s);
    A.glass.querySelector('.aq-dirt').style.opacity = String(Math.min(1, (s?.fish?.dirt || 0) / 100));
    const live = A.flakes.filter((k) => !k.eaten);
    for (const f of A.fish.values()) {
      // 有飼料：游去最近的那片；沒有：慢慢逛，偶爾停下來
      let target = null;
      if (live.length) target = live.reduce((b, k) => (!b || Math.hypot(k.x - f.x, k.y - f.y) < Math.hypot(b.x - f.x, b.y - f.y) ? k : b), null);
      if (target) { f.tx = target.x; f.ty = Math.max(SWIM.y0, Math.min(SWIM.y1 + 0.06, target.y)); }
      else if (now > f.next) {
        f.tx = 0.08 + Math.random() * 0.84;
        f.ty = hungry ? SWIM.y1 - Math.random() * 0.12 : SWIM.y0 + Math.random() * (SWIM.y1 - SWIM.y0);
        f.next = now + 2500 + Math.random() * 5000;
        if (Math.random() < 0.25) f.pause = now + 800 + Math.random() * 1600;
      }
      const sp = (target ? 0.22 : hungry ? f.spd * 0.5 : f.spd) * (now < f.pause ? 0 : 1);
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy * 0.5);
      if (d > 0.005 && sp) { const m = Math.min(1, (sp * dt) / d); f.x += dx * m; f.y += dy * m; }
      if (Math.abs(dx) > 0.02) f.dir = dx > 0 ? 1 : -1;
      f.face += (f.dir - f.face) * Math.min(1, dt * 6); // 轉身時慢慢翻過去
      if (target && Math.abs(target.x - f.x) < 0.04 && Math.abs(target.y - f.y) < 0.08) { target.eaten = true; target.e.remove(); if (Math.random() < 0.5) bubble(f.x, f.y - 0.05, true); }
      f.ph += dt * (sp ? 4 : 1.5);
      const wig = f.wiggle && now - f.wiggle < 600 ? Math.sin((now - f.wiggle) / 40) * 6 : 0;
      const px = f.x * A.w - f.w / 2, py = f.y * A.h - f.w / 2 + Math.sin(f.ph) * 1.2 * A.k;
      f.e.style.width = f.e.style.height = `${f.w}px`;
      f.e.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scaleX(${f.face.toFixed(2)}) rotate(${(wig + Math.max(-14, Math.min(14, dy * 30 * f.dir))).toFixed(1)}deg)`;
    }
    for (const k of live) { k.y = Math.min(0.9, k.y + dt * k.vy); k.x += Math.sin(now / 300 + k.t0) * dt * 0.01; k.e.style.transform = `translate(${(k.x * A.w).toFixed(1)}px, ${(k.y * A.h).toFixed(1)}px)`; }
    A.flakes = A.flakes.filter((k) => { if (!k.eaten && now - k.t0 > 25000) { k.e.remove(); return false; } return !k.eaten; });
    if (A.info) {
      const f = A.info.f;
      if (now > A.info.until || !A.fish.has(f.id)) hideInfo();
      else A.info.box.style.transform = `translate(${Math.max(4, Math.min(A.w - 180, f.x * A.w - 60))}px, ${Math.max(4, f.y * A.h - f.w / 2 - 44)}px)`;
    }
    if (A.fish.size && Math.random() < dt * 1.2) bubble(0.05 + Math.random() * 0.9, 0.85);
    for (const d of A.decor?.values() || []) if (globalThis.WEBPET_DECOR[d.k]?.bub && Math.random() < dt * 0.5) for (let i = 0; i < 3; i++) setTimeout(() => A && bubble(d.x + (Math.random() - 0.5) * 0.02, 0.8, i > 0), i * 140);
    requestAnimationFrame(stepAq);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'fish') { closeTank(); globalThis.WEBPET_ANGLE?.begin?.(msg.where); }
    if (msg?.type === 'tank') openTank(msg.tool);
  });

  // 寵物陪釣的位置：釣竿旁邊、岸上
  function spot() {
    if (!A) return globalThis.WEBPET_ANGLE?.spot?.() || null; // 垂釣：坐在右下角的池塘邊
    {
      // 魚缸開著：寵物到魚缸下面看魚
      const w = PG.W(), cx = A.x + (A.w + 26) / 2;
      const x = PG.me.x < cx ? A.x + w * 0.2 : A.x + A.w + 26 - w * 0.2;
      return { x: Math.max(w * 0.4, Math.min(VW() - w * 0.4, x)), face: x < cx ? 1 : -1, tank: true };
    }
  }
  globalThis.WEBPET_FISHING = { start: (w) => globalThis.WEBPET_ANGLE?.begin?.(w), spot, stop: () => {}, active: () => false, openTank, closeTank, tankOpen: () => !!A };
})();
