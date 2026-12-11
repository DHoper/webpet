// 垂釣：網頁右下角的池塘（點竿子甩竿、點一下收竿）。平常不載入，正在釣魚或打開釣魚時才由 pet.js 放進分頁。
// 規則和狀態在 angle.js（WEBPET_ANGLE）。
(() => {
  if (!globalThis.WEBPET_ANGLE || globalThis.WEBPET_ANGLE.onPage) return;
  const ST = () => globalThis.WEBPET_STATE;
  const LIFE = globalThis.WEBPET_LIFE;
  const setInterval = (f, ms) => LIFE.every(f, ms);
  const addEventListener = (t, f, o) => LIFE.on(globalThis, t, f, o);
  const removeEventListener = (t, f, o) => LIFE.off(globalThis, t, f, o);
  const { BAIT, big, cast, count, full, mins, pullIn, reel, start, stop, tick } = globalThis.WEBPET_ANGLE;

  // ======================= 網頁上的池塘 =======================
  const PG = globalThis.WEBPET_PAGE;
  if (!PG) return;
  const { layer, url } = PG;
  const TH = globalThis.WEBPET_THEME;
  const SPOTS = globalThis.WEBPET_WATERS;
  const css = document.createElement('style');
  css.textContent = `
    .ang { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
    .ang-hit { position: fixed; left: 0; top: 0; pointer-events: auto; cursor: grab; border-radius: 50%; }
    .ang-hit.biting { cursor: pointer; }
    .ang-svg { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; overflow: visible; }
    .ang-sh { position: fixed; left: 0; top: 0; pointer-events: none; border-radius: 50%; background: rgba(40,60,90,.3); }
    .ang-bang { position: fixed; left: 0; top: 0; pointer-events: none; font: 30px/1 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-ink);
                text-shadow: 3px 0 var(--wp-gold), -3px 0 var(--wp-gold), 0 3px var(--wp-gold), 0 -3px var(--wp-gold); }
    .ang-tag { position: fixed; left: 0; top: 0; pointer-events: auto; max-width: calc(100vw - 32px); display: grid; gap: 4px; padding: 2px 4px 4px; box-sizing: border-box;
               border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 3px 0 rgba(51,48,90,.2));
               color: var(--wp-ink); font: 12px/1.3 var(--wp-px); -webkit-font-smoothing: none; user-select: none; }
    .ang-tag .row { display: flex; align-items: center; gap: 6px; min-height: 24px; }
    .ang-tag .where { font: 16px/1 var(--wp-px); }
    .ang-tag .creel { display: flex; flex: none; align-items: center; }
    .ang-tag .creel img { width: 20px; height: 20px; image-rendering: pixelated; flex: none; }
    .ang-tag .n { white-space: nowrap; }
    .ang-tag .n.full { background: var(--wp-gold); padding: 1px 3px 0; cursor: pointer; }
    .ang-tag .n.full:hover { box-shadow: inset 0 0 0 2px var(--wp-ink); }
    .ang-tag .t { color: var(--wp-sub); white-space: nowrap; }
    .ang-tag button { all: unset; display: grid; place-items: center; width: 24px; height: 24px; flex: none; cursor: pointer; color: var(--wp-sub); background: var(--wp-well); }
    .ang-tag button:hover, .ang-tag button:focus-visible { color: var(--wp-ink); background: var(--wp-goldSoft); box-shadow: inset 0 0 0 2px var(--wp-ink); }
    .ang-tag button .ic { width: 12px; height: 12px; }
    .ang-tag button.bt { width: auto; min-width: 24px; padding: 0 4px; gap: 2px; grid-auto-flow: column; color: var(--wp-ink); }
    .ang-tag button.bt img { width: 16px; height: 16px; image-rendering: pixelated; }
    .ang-tag button.bt.none img { opacity: .35; }
    .ang-hint { position: fixed; left: 0; top: 0; pointer-events: none; padding: 2px 6px 3px; box-sizing: border-box; white-space: nowrap; min-width: 0;
                border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 3px 0 rgba(51,48,90,.2));
                color: var(--wp-ink); font: 12px/1.3 var(--wp-px); -webkit-font-smoothing: none; }
    .ang-hint.hot { border-image-source: var(--wp-f-gold); font-size: 14px; }
    .ang-hint.fight { width: 180px; display: grid; gap: 4px; }
    .ang-hint .bar { display: grid; grid-template-columns: 30px 1fr; align-items: center; gap: 6px; color: var(--wp-sub); }
    .ang-hint .bar b { display: block; height: 10px; background: var(--wp-well); box-shadow: inset 0 2px 0 var(--wp-line); overflow: hidden; }
    .ang-hint .bar em { display: block; height: 100%; width: 0; background: var(--wp-mint);
                       -webkit-mask: repeating-linear-gradient(90deg, #000 0 6px, transparent 6px 8px); mask: repeating-linear-gradient(90deg, #000 0 6px, transparent 6px 8px); }
    .ang-hint .bar em.mid { background: var(--wp-gold); } .ang-hint .bar em.high { background: var(--wp-warn, #D9534F); }
    .ang-hint .bar.prog em { background: var(--wp-sky); }
    
    .ang-chip { all: unset; position: fixed; left: 0; top: 0; pointer-events: auto; box-sizing: border-box; display: flex; align-items: center; gap: 4px; padding: 2px 6px 0; height: 26px; cursor: pointer;
                border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; color: var(--wp-ink); font: 12px/1 var(--wp-px); -webkit-font-smoothing: none; }
    .ang-chip img { width: 18px; height: 18px; image-rendering: pixelated; }
    .ang-chip.hot { border-image-source: var(--wp-f-gold); animation: ang-shake .5s steps(2) infinite; }
    .ang-w { position: relative; display: grid; place-items: center; width: 22px; height: 18px; overflow: hidden; }
    .ang-w::after { content: ''; position: absolute; left: 1px; right: 1px; bottom: 3px; height: 2px; background: #6fb3d9; }
    .ang-chip.cast .ang-w img { animation: ang-bob 1.4s steps(2) infinite; }
    .ang-chip.hot .ang-w img { transform: translateY(5px); }
    .ang-chip.idle .ang-w { opacity: .45; } .ang-chip.idle .ang-w::after { display: none; }
    .ang-chip em { font-style: normal; font-size: 11px; color: #8a86a6; }
    @keyframes ang-bob { 50% { transform: translateY(2px); } }
    @keyframes ang-shake { 50% { translate: 1px 0; } }
    @media (prefers-reduced-motion: reduce) { .ang-chip.cast .ang-w img, .ang-chip.hot { animation: none; } }
    .ang-chip b { font-weight: 400; font-size: 18px; }
    .ang-fx { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
    .ang-catch { position: fixed; left: 0; top: 0; pointer-events: none; display: flex; align-items: center; gap: 8px; padding: 4px 12px 6px 4px; box-sizing: border-box;
                 border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 4px 0 rgba(51,48,90,.22));
                 color: var(--wp-ink); font: 12px/1.25 var(--wp-px); -webkit-font-smoothing: none; white-space: nowrap; }
    .ang-catch.r3, .ang-catch.r4 { border-image-source: var(--wp-f-gold); }
    .ang-catch .pic { display: grid; place-items: center; width: 64px; height: 64px; background: var(--wp-skySoft, #DDEEFB); box-shadow: inset 0 -4px 0 rgba(51,48,90,.08); }
    .ang-catch .pic img { width: 56px; height: 56px; image-rendering: pixelated; }
    .ang-catch b { display: block; font: 16px/1.2 var(--wp-px); font-weight: 400; }
    .ang-catch .cm { display: block; font: 22px/1.1 var(--wp-px); }
    .ang-catch .cm small { font-size: 12px; color: var(--wp-sub); }
    .ang-catch .tags { display: flex; gap: 4px; margin-top: 2px; }
    .ang-catch em, .ang-catch i { font-style: normal; font-size: 11px; padding: 1px 4px 0; background: var(--wp-well); color: var(--wp-sub); }
    .ang-catch.r2 em { background: var(--wp-skySoft); color: var(--wp-skyDeep); }
    .ang-catch.r3 em { background: var(--wp-warnSoft); color: #A85A1E; }
    .ang-catch.r4 em { background: #C86BC4; color: #fff; }
    .ang-catch i { background: var(--wp-gold); color: var(--wp-ink); }
    .ang-catch .sh { all: unset; pointer-events: auto; cursor: pointer; align-self: center; margin-left: 4px; padding: 4px 8px 2px; font: 12px/1 var(--wp-px); background: var(--wp-ink); color: var(--wp-paper); }
    .ang-catch .sh:hover, .ang-catch .sh:focus-visible { background: var(--wp-pinkDeep, #C85A7A); }
    .ang-catch .x { all: unset; pointer-events: auto; cursor: pointer; position: absolute; top: -4px; right: -4px; display: grid; place-items: center; width: 18px; height: 18px; color: var(--wp-sub); }
    .ang-catch .x .ic { width: 10px; height: 10px; } .ang-catch .x:hover, .ang-catch .x:focus-visible { color: var(--wp-ink); background: var(--wp-goldSoft); }
    .ang-rod { position: fixed; left: 0; top: 0; pointer-events: auto; cursor: grab; touch-action: none; }
    /* 拉竿、拖池塘、收線的時候蓋住整個畫面：按到哪裡都算釣魚，不會點到網頁、也不會反藍選到字或圖 */
    .ang-cover { position: fixed; inset: 0; pointer-events: none; user-select: none; -webkit-user-select: none; touch-action: none; }
    .ang-cover.on { pointer-events: auto; cursor: grabbing; }
    .ang-cover.fight { cursor: pointer; }
    .ang-rod.drag { cursor: grabbing; }
    .ang-rip { position: fixed; left: 0; top: 0; pointer-events: none; border: 2px solid rgba(255,255,255,.85); border-radius: 50%; }
  `;
  PG.root.appendChild(css);

  const icon = (n) => `<i class="ic" style='--ic:${TH.icon(n)}'></i>`;
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; layer.appendChild(e); return e; };
  const VW = () => PG.VW();
  const A = () => PG.st?.angle;
  let V = null;                         // 畫面上的東西
  const mouse = { down: false };

  function rect() {
    const P = SPOTS[A()?.where] || SPOTS.pond;
    const k = Math.min(3, (VW() - 24) / P.w), w = P.w * k, h = P.h * k;
    const px = A()?.px, x = px == null ? VW() - w - 16 : Math.max(8, Math.min(VW() - w - 8, px * VW() - w / 2)), y = PG.floorY(x + w / 2) - h, wr = P.water;
    return { P, k, x, y, w, h, wx0: x + w * wr.x0, wx1: x + w * wr.x1, wy0: y + h * wr.y0, wy1: y + h * wr.y1 };
  }
  const waterAt = (R, u, v) => [R.wx0 + (R.wx1 - R.wx0) * u, R.wy0 + (R.wy1 - R.wy0) * v];

  function build() {
    const a = A(), R = rect();
    V = { where: a.where, min: a.min, els: [], sh: [], lastGot: ANG().count(a), msgUntil: 0, R: null, creelAt };
    if (a.min) {
      V.chip = el('button', 'ang-chip'); V.els.push(V.chip);
      V.chip.addEventListener('click', () => setMin(false));
      return;
    }
    V.pond = el('img', 'ang ang-pond'); V.pond.alt = ''; V.pond.src = url(R.P.img);
    layer.insertBefore(V.pond, PG.petEl);
    // 只有水面那一圈能抓（拖池塘、收魚），岸邊和透明的地方讓滑鼠穿過去，不擋網頁上的按鈕
    V.hit = el('div', 'ang-hit'); V.hit.title = '拖曳可以移動'; V.hit.addEventListener('pointerdown', onPondDown);
    V.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    V.svg.setAttribute('class', 'ang-svg');
    V.svg.innerHTML = '<path class="ln" fill="none" stroke="rgba(255,255,255,.95)" stroke-width="1.5"/><path class="po" fill="none" stroke="#4a3220" stroke-linecap="round"/><path class="pi" fill="none" stroke="#d9a868" stroke-linecap="round"/>'
      + '<path class="hd" fill="none" stroke="#4a3220" stroke-linecap="round"/><path class="hi" fill="none" stroke="#b86b3c" stroke-linecap="round"/><circle class="rl" fill="#cfd6dd" stroke="#4a3220"/>';
    layer.insertBefore(V.svg, PG.petEl);
    for (let i = 0; i < 2; i++) { const d = el('div', 'ang-sh'); layer.insertBefore(d, PG.petEl); V.sh.push({ d, u: Math.random(), v: Math.random(), tu: Math.random(), tv: Math.random() }); }
    V.rod = el('div', 'ang-rod'); V.rod.title = '拉住竿子往後甩'; V.rod.addEventListener('pointerdown', onRodDown);
    V.bob = el('img', 'ang'); V.bob.alt = ''; V.bob.src = url('sprites/items/bobber.png');
    V.bang = el('div', 'ang-bang'); V.bang.textContent = '!'; V.bang.hidden = true;
    V.tag = el('div', 'ang-tag');
    V.tag.innerHTML = `<div class="row"><b class="where"></b><span class="creel"></span><span class="n"></span><span class="t"></span>
      <button class="bt" aria-label="餌"></button><button class="mn" title="縮小" aria-label="縮小">${icon('minus')}</button><button class="x" title="收竿" aria-label="收竿">${icon('x')}</button></div>`;
    V.tag.querySelector('.mn').addEventListener('click', () => setMin(true));
    V.tag.querySelector('.x').addEventListener('click', () => end());
    V.tag.querySelector('.bt').addEventListener('click', () => {   // 換餌：不用 → 蚯蚓 → 假餌（有的才輪得到）
      const s = PG.st, order = [null, ...Object.keys(ANG().BAIT).filter((k) => s.inv[k] > 0)];
      s.bait = order[(order.indexOf(s.bait ?? null) + 1) % order.length] ?? null; PG.save(); V.head = '';
    });
    V.msg = el('div', 'ang-hint'); V.msg.hidden = true;   // 提示、上鉤、收線拉力：浮在竿子或浮標旁邊，不放在牌子裡
    V.cover = el('div', 'ang-cover');
    V.cover.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (V?.R) mouse.down = true; });   // 收線中：按畫面任何地方都算拉
    V.els.push(V.pond, V.hit, V.svg, V.rod, V.bob, V.bang, V.tag, V.msg, V.cover, ...V.sh.map((s) => s.d));
    V.pond.animate([{ opacity: 0, translate: '0 20px' }, { opacity: 1, translate: '0 0' }], { duration: 300, easing: 'ease-out' });
  }
  function cover(on, fight = false) {
    if (!V?.cover) return;
    V.cover.classList.toggle('on', on); V.cover.classList.toggle('fight', on && fight);
    if (on) { try { getSelection()?.removeAllRanges(); } catch {} }
  }
  // 蓋著的時候：網頁不能開始選字、拖圖片
  for (const t of ['selectstart', 'dragstart']) LIFE.on(document, t, (e) => { if (V?.cover?.classList.contains('on')) e.preventDefault(); }, true);
  LIFE.onDie(() => teardown());   // 擴充功能更新：舊的池塘收掉
  function teardown() { if (!V) return; for (const e of V.els) e.remove(); V = null; mouse.down = false; endDrag(); }
  function setMin(on) { const a = A(); if (!a) return; a.min = on; PG.save(); teardown(); build(); }
  function end() {
    const a = A(); if (!a) return;
    const finish = () => { ANG().stop(PG.st); PG.save(); teardown(); PG.say(ANG().count(a) ? `釣到 ${ANG().count(a)} 條！` : '收竿～', 1600); };
    if (!V || V.min || V.R) return finish();
    if (a.bite) { a.bite = null; a.lost++; }
    V.anim = { kind: 'end', t0: performance.now(), dur: 600, done: finish };   // 先把線收回來
  }
  const ANG = () => globalThis.WEBPET_ANGLE;

  function say(t, ms = 2200, hot = false) {
    if (!V?.msg) return;
    V.msg.hidden = false; V.msg.textContent = t; V.msg.classList.toggle('hot', hot); V.msgUntil = performance.now() + ms;
  }
  function ripple(x, y, k = 1) {
    const r = el('div', 'ang-rip'), w = 30 * k;
    r.animate([{ transform: `translate(${x - w / 2}px,${y - w * 0.2}px) scale(.3,.12)`, opacity: 1 }, { transform: `translate(${x - w / 2}px,${y - w * 0.2}px) scale(1.6,.6)`, opacity: 0 }],
      { duration: 700, easing: 'ease-out', fill: 'forwards' }).finished.then(() => r.remove()).catch(() => r.remove());
  }
  // 魚從浮標跳進魚簍
  function jump(sp, from, to, endScale = 0.5) {
    const f = el('img', 'ang-fx'), sz = 40;
    f.alt = ''; f.src = url(`sprites/fish/${sp}.png`); f.style.width = f.style.height = `${sz}px`;
    f.animate([
      { transform: `translate(${from[0] - sz / 2}px,${from[1] - sz / 2}px) rotate(-30deg) scale(.4)` },
      { transform: `translate(${(from[0] + to[0]) / 2 - sz / 2}px,${Math.min(from[1], to[1]) - 70}px) rotate(15deg) scale(1)`, offset: 0.5 },
      { transform: `translate(${to[0] - sz / 2}px,${to[1] - sz / 2}px) rotate(0) scale(${endScale})`, opacity: endScale > 1 ? 0 : 0.2 },
    ], { duration: 800, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => f.remove()).catch(() => f.remove());
  }

  // ---------- 釣上來的卡片：魚跳出水面落在卡片上，停一下再收進牌子 ----------
  function showCatch(r, sp) {
    const F = globalThis.WEBPET_FISH[sp], R = rect(), rare = globalThis.WEBPET_RARE[F.rare];
    const rec = PG.st.derby?.sp === sp && PG.st.derby.best === r.fish.cm;
    const tags = [r.isNew && '新發現', !r.isNew && r.isBest && '最大紀錄', rec && '大賽紀錄'].filter(Boolean);
    const big = F.rare >= 3 || r.isNew || rec;   // 值得分享的：稀有、新發現、大賽紀錄
    const card = el('div', `ang-catch r${F.rare}`);
    card.innerHTML = `<span class="pic"><img src="${url(`sprites/fish/${sp}.png`)}" alt=""></span><div><b>${F.name}</b><span class="cm">${r.fish.cm}<small> 公分</small></span>
      <span class="tags"><em class="rr">${rare.name}</em>${tags.map((t) => `<i>${t}</i>`).join('')}</span></div>${big ? '<button class="sh">分享</button>' : ''}<button class="x" title="關閉" aria-label="關閉">${icon('x')}</button>`;
    if (big) card.querySelector('.sh').addEventListener('click', () => { chrome.runtime.sendMessage({ type: 'share', q: `kind=fish&sp=${sp}` }).catch(() => {}); });
    const w = card.offsetWidth, h = card.offsetHeight;
    const cx = Math.max(w / 2 + 8, Math.min(VW() - w / 2 - 8, R.x + R.w * 0.55)), cy = Math.max(h / 2 + 8, R.y - h * 0.6);
    V.catchAt = [cx - w / 2 + 38, cy];
    const to = V.creelAt(), at = (x, y, k) => `translate(${x - w / 2}px,${y - h / 2}px) scale(${k})`;
    const anim = card.animate([
      { transform: at(cx, cy + 20, 0.6), opacity: 0 },
      { transform: at(cx, cy, 1.06), opacity: 1, offset: 0.1 },
      { transform: at(cx, cy, 1), opacity: 1, offset: 0.16 },
      { transform: at(cx, cy, 1), opacity: 1, offset: 0.84 },
      { transform: at(to[0], to[1], 0.25), opacity: 0 },
    ], { duration: big ? 6500 : 3000, delay: 520, easing: 'ease-out', fill: 'both' });
    anim.finished.then(() => card.remove()).catch(() => card.remove());
    card.querySelector('.x').addEventListener('pointerdown', (e) => e.stopPropagation());
    card.querySelector('.x').addEventListener('click', (e) => { e.stopPropagation(); anim.finish(); });   // 提早收進魚簍
    if (F.rare >= 3 || r.isNew) setTimeout(() => PG.hearts?.(2), 700);
  }

  // ---------- 有魚：點池塘或竿子就收 ----------
  function onPondDown(e) {
    const a = A();
    if (!a || e.button !== 0 || V.anim) return;
    e.preventDefault(); e.stopPropagation();
    if (a.bite) return startFight();   // 上鉤了：點一下就收
    // 沒魚的時候：拖池塘換位置（左右移，放開的地方自己落到地板或底部的框上）
    const R = rect(), off = e.clientX - (R.x + R.w / 2);
    V.pond.style.cursor = 'grabbing'; cover(true);
    const move = (ev) => { a.px = Math.max(0, Math.min(1, (ev.clientX - off) / VW())); V.tagKey = ''; };
    const up = () => { removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); if (V?.pond) V.pond.style.cursor = ''; cover(false); PG.save(); };
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true);
  }
  // ---------- 竿子：點一下甩竿；甩出去之後再點一下收竿（有魚就收上來） ----------
  function onRodDown(e) {
    const a = A();
    if (!a || e.button !== 0 || V.anim) return;
    e.preventDefault(); e.stopPropagation();
    if (a.bite) return startFight();   // 有魚：點竿子就收
    V.drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, mode: a.cast === false ? 'cast' : 'reel', a0: V.piv ? angTo(V.piv, e.clientX, e.clientY) : 0 };
    V.rod.classList.add('drag'); cover(true);
    addEventListener('pointermove', onRodMove, true); addEventListener('pointerup', onRodUp, true); addEventListener('pointercancel', endDrag, true);
  }
  function onRodMove(e) {
    const d = V?.drag; if (!d) return;
    d.x = e.clientX; d.y = e.clientY;
    if (d.mode === 'reel' && d.y0 - d.y > 36) { endDrag(); reelUp(); }
  }
  function onRodUp() {
    const d = V?.drag; if (!d) return endDrag();
    endDrag();
    const moved = Math.hypot(d.x - d.x0, d.y - d.y0);
    if (d.mode === 'reel') { reelUp(); return; }   // 點一下竿子＝收
    // 點一下就甩；有往後拉的話照拉的力道，沒拉就隨機甩到中間到遠的地方
    const power = moved > 10 ? Math.max(0.4, dragPower(d)) : 0.55 + Math.random() * 0.4;
    ANG().cast(PG.st, 0.15 + power * 0.75); PG.save();
    V.anim = { kind: 'cast', t0: performance.now(), power, rel: 0 };
    if (Math.random() < 0.3) PG.say(power > 0.85 ? '好遠！' : '甩～', 900);
  }
  function endDrag() {
    removeEventListener('pointermove', onRodMove, true); removeEventListener('pointerup', onRodUp, true); removeEventListener('pointercancel', endDrag, true);
    if (V) { V.drag = null; V.rod?.classList.remove('drag'); if (!V.R) cover(false); }
  }
  // 竿子繞著竿尾轉：滑鼠往後拉多少，竿子就往後仰多少（最多仰到過頭頂一點）
  const BACK = 1.25;
  function angTo(P, x, y) { return Math.atan2(P[1] - y, x - P[0]); }
  function dragAngle(d) { let da = angTo(V.piv, d.x, d.y) - d.a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; return Math.max(-0.15, Math.min(BACK, da)); }
  function dragPower(d) { return V.piv ? Math.max(0, Math.min(1, dragAngle(d) / (BACK * 0.85))) : 0; }
  // 收竿：有魚就收上來，沒魚就把線拉回來
  function reelUp() {
    const a = A(); if (!a) return;
    if (a.bite) return startFight();
    ANG().pullIn(PG.st); PG.save();
    V.anim = { kind: 'reel', t0: performance.now(), dur: 500 };
  }
  // 收魚：點一下就收。普通的魚一定收得到；大魚有機會跑掉（好釣竿、哈士奇的力氣會提高）
  function startFight() {
    const a = A();
    if (!a?.bite || V.anim) return;
    let p = 1;
    if (ANG().big(a.bite)) {
      p = [0.7, 0.76, 0.84, 0.93][globalThis.WEBPET_WORLD?.tier?.(PG.st, 'rod') || 0];
      if (ST().skillAt(PG.st, 'fish') === 'pull') p += 0.15 * ST().skillK(PG.st, ST().helper(PG.st, 'fish'));
      if (PG.spec?.cat || PG.spec?.fav === 'fish') PG.say('大魚！', 900);
    }
    reelEnd(Math.random() < p, '魚跑掉了');
  }
  function reelEnd(ok, why) {
    const sp = A()?.bite?.sp;
    V.R = null; mouse.down = false; cover(false);
    const r = ANG().reel(PG.st, ok, PG.hooks);
    PG.save();
    V.msg.textContent = ''; V.msg.classList.remove('fight');
    if (!r) { say(why, 2400); PG.say('可惜', 1200); V.anim = { kind: 'reel', t0: performance.now(), dur: 600 }; return; }
    if (!ok) PG.say('叼回來了！', 1400);
    V.lastGot = ANG().count(A());
    V.anim = { kind: 'reel', t0: performance.now(), dur: 800, sp };
    showCatch(r, sp);
    const bigOne = globalThis.WEBPET_FISH[sp].rare >= 3;
    if (bigOne) { PG.hearts(3); PG.love(2); } else PG.love(1);
    if (ok && (bigOne || Math.random() < 0.5)) PG.say(PG.spec?.cat || PG.spec?.fav === 'fish' ? '魚！' : bigOne ? '好厲害！' : '釣到了', 1200);
  }

  // ---------- 每一格 ----------
  let lastTick = 0, lastT = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const a = A();
    if (!a) { teardown(); return; }
    if (!V || V.min !== a.min || V.where !== a.where) { teardown(); build(); }
    // 時間推進（只在看得到的分頁做，其他分頁和小視窗會跟著同步）
    if (now - lastTick > 2000 && document.visibilityState === 'visible') {
      lastTick = now;
      if (ANG().tick(PG.st, Date.now(), PG.hooks)) PG.save();
    }
    const left = a.bite ? Math.max(0, Math.ceil((a.bite.until - Date.now()) / 1000)) : 0;
    if (a.min) {
      V.chip.classList.toggle('hot', !!a.bite); V.chip.classList.toggle('cast', a.cast !== false && !a.bite); V.chip.classList.toggle('idle', a.cast === false);
      const html = `<span class="ang-w"><img src="${url('sprites/items/bobber.png')}" alt=""></span>${a.bite ? '<b>!</b>' : a.cast === false ? '<em>沒下竿</em>' : ''}<span>${ANG().count(a)} 條</span>`;
      if (V.chip.dataset.h !== html) { V.chip.innerHTML = html; V.chip.dataset.h = html; V.chip.title = a.bite ? '上鉤了！點一下展開收線' : a.cast === false ? '還沒甩竿（點一下展開）' : '釣魚中（點一下展開）'; }
      const r = V.chip.getBoundingClientRect();
      V.chip.style.transform = `translate(${VW() - r.width - 16}px, ${PG.floorY(VW() - r.width / 2 - 16) - r.height - 12}px)`;
      return;
    }
    const R = rect();
    V.pond.style.width = `${R.w}px`; V.pond.style.height = `${R.h}px`;
    V.pond.style.transform = `translate(${R.x}px,${R.y}px)`;
    { const k = `${R.wx0 | 0},${R.wy0 | 0},${R.wx1 | 0},${R.wy1 | 0}`; if (V.hitKey !== k) { V.hitKey = k; Object.assign(V.hit.style, { width: `${R.wx1 - R.wx0 + 28}px`, height: `${R.wy1 - R.wy0 + 20}px`, transform: `translate(${R.wx0 - 14}px,${R.wy0 - 10}px)` }); } }
    V.pond.classList.toggle('biting', !!a.bite); V.hit.classList.toggle('biting', !!a.bite);
    // 浮標：平常輕輕晃，大魚咬的時候一直往下拉
    const [wx, wy] = waterAt(R, a.u ?? 0.38, 0.5), bs = Math.round(R.k * 9);
    const t = now / 1000, bite = !!a.bite && !V.anim;
    // 竿子：竿尾插在左邊岸上當支點，整根竿子繞支點轉（彈簧帶一點晃動），竿身只微微彎
    const an = V.anim, p = an && an.dur ? Math.max(0, Math.min(1, (now - an.t0) / an.dur)) : 0;
    const piv = [R.x + R.w * 0.05, R.y + R.h * 0.66], tip0 = [R.x + R.w * 0.34, R.y - R.h * 0.18];
    const L = Math.hypot(tip0[0] - piv[0], tip0[1] - piv[1]), th0 = angTo(piv, tip0[0], tip0[1]);
    V.piv = piv;
    if (V.th == null) { V.th = th0; V.om = 0; }
    let target = th0, kS = 170, damp = 0.32, load = 0, bobP = null;
    const ease = (x) => x * x * (3 - 2 * x);
    if (V.drag?.mode === 'cast') { target = th0 + dragAngle(V.drag); kS = 520; damp = 0.9; bobP = 'tip'; }
    else if (an?.kind === 'cast') {
      const since = now - an.t0;
      target = since < 160 ? th0 - 0.25 : th0; kS = 95; damp = 0.42;   // 放手：往前甩（慢一點看得到竿子弓起來），彈簧自己會回彈晃兩下
      if (!an.rel && (since > 110 || (V.th < th0 + 0.35 && V.om < 0))) an.rel = now;
      bobP = an.rel ? ['fly', Math.min(1, (now - an.rel) / (380 + an.power * 320))] : 'tip';
    } else if (an) {                                     // 收線：竿子往上抬、把浮標拉回竿尖
      target = th0 + 0.42 * Math.sin(Math.min(1, p * 1.4) * Math.PI / 2) * (1 - p * 0.7); load = 0.05 * (1 - p);
      bobP = ['back', ease(p)];
      if (an.kind === 'reel' && an.sp && p > 0.15 && !an.jumped) { an.jumped = 1; jump(an.sp, [wx, wy], V.catchAt || V.creelAt(), V.catchAt ? 1.6 : 1); ripple(wx, wy, 1.8); }
    } else if (V.R) {                                    // 拉魚：竿子抬高，拉力越大彎越多、抖越兇
      target = th0 + 0.3 + Math.sin(t * 23) * 0.012 * V.R.ten - V.R.surge * 0.6; load = 0.03 + V.R.ten * 0.1;
    } else if (bite) { const j = Math.sin(t * 9) > 0.2; target = th0 - (j ? 0.07 : 0.02); load = j ? 0.05 : 0.02; }
    else { target = th0 + Math.sin(t * 1.3) * 0.008; if (a.cast === false) bobP = 'tip'; }
    // 彈簧：kS 越大越跟手；damp＜1 會過頭再回來（甩竿的那一下）
    const sub = 4, h2 = dt / sub;
    for (let n = 0; n < sub; n++) { const acc = kS * (target - V.th) - 2 * Math.sqrt(kS) * damp * V.om; V.om += acc * h2; V.th += V.om * h2; }
    // 竿身會弓：轉得越快，竿尖越落後（往後拉時竿尖還留在前面、往前甩時竿尖還在後面），彈回來時再往前一甩
    const held = V.drag?.mode === 'cast' ? dragPower(V.drag) * 0.05 : 0;   // 拉著不放：竿尖被線拉著微微下垂
    const bend = Math.max(-0.2, Math.min(0.2, V.om * 0.03)) + load + held;   // 正＝竿尖往下（往水面）彎
    const dir = [Math.cos(V.th), -Math.sin(V.th)], nrm = [Math.sin(V.th), Math.cos(V.th)];   // nrm 指向竿子「下方」
    const tipA = [piv[0] + dir[0] * L + nrm[0] * bend * L * 0.55, piv[1] + dir[1] * L + nrm[1] * bend * L * 0.55];
    let bx = wx, by0 = wy;
    if (bobP === 'tip') { bx = tipA[0]; by0 = tipA[1] + bs * 1.8; }
    else if (bobP?.[0] === 'fly') {
      const q = bobP[1], f0 = an.from || (an.from = [tipA[0], tipA[1] + bs * 1.8]);
      bx = f0[0] + (wx - f0[0]) * q; by0 = f0[1] + (wy - f0[1]) * q - Math.sin(q * Math.PI) * R.h * (0.25 + an.power * 0.25);
      if (q >= 1 && !an.splash) { an.splash = 1; ripple(wx, wy, 1.6); }
    } else if (bobP?.[0] === 'back') { const q = bobP[1]; bx = wx + (tipA[0] - wx) * q; by0 = wy + (tipA[1] + bs * 1.8 - wy) * q - Math.sin(q * Math.PI) * R.h * 0.2; }
    if (an && ((an.kind === 'cast' && an.splash && now - an.t0 > 600) || (an.dur && p >= 1))) {
      V.anim = null;
      if (an.kind === 'end') { an.done(); return; }
      if (an.kind === 'reel' && a.cast && !a.bite) V.anim = { kind: 'cast', t0: now, power: Math.max(0.3, Math.min(1, ((a.u ?? 0.5) - 0.15) / 0.75)), rel: 0 };   // 收完自動再甩一竿
    }
    const dy = bite ? (Math.sin(t * 9) > 0.2 ? bs * 0.35 : 0) : an ? 0 : Math.round(Math.sin(t * 2.2) * 1.5);
    const by = by0 + dy;
    V.bobAt = [wx, wy];
    V.bob.style.width = V.bob.style.height = `${bs}px`;
    V.bob.style.transform = `translate(${bx - bs / 2}px,${by - bs * 0.7}px)`;
    if (bite && Math.random() < dt * 2) ripple(bx, by0, 1);
    V.bang.hidden = !bite || !!V.R;
    if (bite) V.bang.style.transform = `translate(${bx - 6}px,${by0 - bs * 2 - Math.abs(Math.sin(t * 6)) * 6}px)`;
    // 可以抓的範圍：沿著竿子的一條窄帶（跟著竿子轉），不擋旁邊網頁的按鈕
    { const band = Math.max(36, R.k * 11), ang = V.drag ? th0 : V.th, k = `${piv[0] | 0},${piv[1] | 0},${L | 0},${Math.round(ang * 50)}`;
      if (V.rodKey !== k) { V.rodKey = k; Object.assign(V.rod.style, { width: `${L + band * 0.6}px`, height: `${band}px`, transformOrigin: `0 50%`, transform: `translate(${piv[0]}px,${piv[1] - band / 2}px) rotate(${-ang}rad)` }); } }
    // 畫竿子：握把（前 22%）＋捲線器＋竿身（二次曲線，彎曲量很小）
    const P = (u) => { const b = bend * L * 0.55 * u * u; return [piv[0] + dir[0] * L * u + nrm[0] * b, piv[1] + dir[1] * L * u + nrm[1] * b]; };
    const hEnd = P(0.22), mid = P(0.6), tip = tipA, wPole = Math.max(4, R.k * 1.6);
    const ctrl = [2 * mid[0] - (hEnd[0] + tip[0]) / 2, 2 * mid[1] - (hEnd[1] + tip[1]) / 2];
    const pole = `M${hEnd[0]},${hEnd[1]} Q${ctrl[0]},${ctrl[1]} ${tip[0]},${tip[1]}`, handle = `M${piv[0]},${piv[1]} L${hEnd[0]},${hEnd[1]}`;
    const q = (s) => V.svg.querySelector(s);
    q('.po').setAttribute('d', pole); q('.pi').setAttribute('d', pole);
    q('.po').setAttribute('stroke-width', wPole); q('.pi').setAttribute('stroke-width', Math.max(2, wPole * 0.45));
    q('.hd').setAttribute('d', handle); q('.hi').setAttribute('d', handle);
    q('.hd').setAttribute('stroke-width', wPole * 1.9); q('.hi').setAttribute('stroke-width', wPole * 1.2);
    const rp = P(0.17), rr = wPole * 1.1;
    q('.rl').setAttribute('cx', rp[0] + nrm[0] * rr * 1.2); q('.rl').setAttribute('cy', rp[1] + nrm[1] * rr * 1.2); q('.rl').setAttribute('r', rr); q('.rl').setAttribute('stroke-width', Math.max(1.5, wPole * 0.35));
    const taut = V.R || bite || bobP?.[0] === 'fly' || bobP === 'tip';
    const sag = taut ? 0 : Math.min(26, Math.hypot(bx - tip[0], by - tip[1]) * 0.12);
    q('.ln').setAttribute('d', `M${tip[0]},${tip[1]} Q${(tip[0] + bx) / 2},${Math.max(tip[1], by - bs * 0.5) + sag} ${bx},${by - bs * 0.5}`);
    // 魚影慢慢游；大魚咬的時候一條靠到浮標下面
    V.sh.forEach((s, i) => {
      if (bite && i === 0) { s.u += ((a.u ?? 0.38) - s.u) * dt * 3; s.v += (0.55 - s.v) * dt * 3; }
      else {
        if (Math.hypot(s.tu - s.u, s.tv - s.v) < 0.03) { s.tu = 0.1 + Math.random() * 0.8; s.tv = 0.2 + Math.random() * 0.6; }
        s.u += Math.sign(s.tu - s.u) * Math.min(Math.abs(s.tu - s.u), dt * 0.06); s.v += Math.sign(s.tv - s.v) * Math.min(Math.abs(s.tv - s.v), dt * 0.04);
      }
      const [sx, sy] = waterAt(R, s.u, s.v), w = R.k * (i === 0 && bite ? 13 : 9);
      s.d.style.width = `${w}px`; s.d.style.height = `${w * 0.38}px`;
      s.d.style.transform = `translate(${sx - w / 2}px,${sy - w * 0.19}px)`;
    });
    // 牌子：在哪、魚簍、釣多久
    // 牌子位置：只有大小或內容變了才量高度（每格量會逼瀏覽器重排）
    const tw = Math.max(R.w * 0.6, 200), key = `${tw}|${R.y}|${R.x | 0}|${V.head}`;
    if (V.tagKey !== key) {
      V.tagKey = key;
      V.tag.style.minWidth = `${tw}px`;   // 內容比較長時可以再寬一點，量實際寬度靠右對齊
      V.tag.style.transform = `translate(${Math.max(8, Math.min(VW() - V.tag.offsetWidth - 8, R.x + R.w - V.tag.offsetWidth))}px,${Math.max(8, R.y - V.tag.offsetHeight - R.h * 0.2 - 64)}px)`;
    }
    const cnt = ANG().count(a);
    const bait = PG.st.bait && PG.st.inv[PG.st.bait] > 0 ? PG.st.bait : null;
    const head = `${R.P.name}|${cnt}|${a.got.length}|${ANG().mins(a)}|${bait}|${bait ? PG.st.inv[bait] : 0}`;
    if (V.head !== head) {
      V.head = head;
      V.tag.querySelector('.where').textContent = R.P.name;
      // 魚簍：只放一個魚簍圖示＋條數，釣到哪些滑過去看（不再一排魚圖）
      const cr = V.tag.querySelector('.creel');
      cr.innerHTML = cnt ? `<img src="${url('sprites/items/fish.png')}" alt="魚簍">` : '';
      cr.title = a.got.slice(-8).map((f) => `${globalThis.WEBPET_FISH[f.sp].name} ${f.cm} 公分`).join('\n');
      V.tag.querySelector('.n').textContent = cnt ? `${cnt} 條` : '';
      const bt = V.tag.querySelector('.bt'), II = globalThis.WEBPET_ITEMS;
      bt.classList.toggle('none', !bait);
      bt.innerHTML = bait ? `<img src="${url(`sprites/items/${bait}.png`)}" alt="">${PG.st.inv[bait]}` : `<img src="${url('sprites/items/worm.png')}" alt="">`;
      bt.title = bait ? `${II[bait].name}（點一下換）` : '沒掛餌（點一下換）';
      const m = ANG().mins(a); V.tag.querySelector('.t').textContent = m < 60 ? `${m} 分` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`;
    }
    // 自己上鉤的：魚跳進魚簍
    if (ANG().count(a) > V.lastGot && !V.anim) {
      const f = a.got[a.got.length - 1];
      jump(f.sp, [bx, by0], V.creelAt()); ripple(bx, by0, 1.4);
      const rec = PG.st.derby?.sp === f.sp && PG.st.derby.best === f.cm;
      // 坐在池塘邊的寵物看到魚上來：愛吃魚的會很興奮
      const nearby = Math.abs(PG.me.x - (V.R ? 0 : rect().x)) < PG.W() * 2 && PG.me.mode === 'free' && !PG.st.owned[PG.st.active]?.sleeping && PG.st.pomo?.mode !== 'focus';   // 專心時不吵
      if (nearby && Math.random() < 0.5) { const fishy = PG.spec?.cat || PG.spec?.fav === 'fish'; PG.say(fishy ? '魚！' : rec ? '好大！' : '釣到了', 900); if (fishy && PG.has('happy')) PG.once('happy'); }
    }
    V.lastGot = ANG().count(a);
    if (bite) {
      const isBig = ANG().big(a.bite), lt = isBig ? `${left}` : left > 60 ? `${Math.ceil(left / 60)} 分` : `${left} 秒`;
      V.msg.hidden = false; V.msg.classList.add('hot'); V.msg.textContent = `${isBig ? '大魚！' : '上鉤了！'}點一下收竿　${lt}`; V.msgUntil = performance.now() + 500;
    }
    else if (a.cast === false && !V.anim && !V.drag && performance.now() > V.msgUntil) { V.msg.hidden = false; V.msg.classList.remove('hot'); V.msg.textContent = '點竿子甩出去'; }
    else if (performance.now() > V.msgUntil) V.msg.hidden = true;
    // 提示框的位置：有魚、收線時在浮標上方；平常在竿尖旁邊
    if (!V.msg.hidden) {
      // 上鉤、收線時放在浮標「離竿子遠的那一側」，不要蓋住竿子（竿子要拿來點、拖）
      const atBob = bite || V.R || V.anim?.kind === 'reel';
      const mk = V.msg.className + V.msg.textContent.length;
      if (V.msgKey !== mk) { V.msgKey = mk; V.msgWH = [V.msg.offsetWidth, V.msg.offsetHeight]; }   // 內容變了才量（每格量會逼瀏覽器重排）
      const [mw, mh] = V.msgWH;
      let left, top;
      if (atBob) {
        const away = tip0[0] <= wx ? 1 : -1;   // 竿尖在浮標左邊 → 提示放右邊
        left = away > 0 ? wx + bs * 2 + 6 : wx - bs * 2 - 6 - mw;
        top = wy - bs * 2 - mh - 4;
        if (left < 8 || left + mw > VW() - 8) { left = away > 0 ? VW() - mw - 8 : 8; top = wy - bs * 2 - mh - 34; }   // 旁邊放不下：貼著畫面邊、浮標上方高一點
      } else { left = tip0[0] - 12 - mw; top = tip0[1] + 10 - mh; }
      V.msg.style.transform = `translate(${Math.round(Math.max(8, Math.min(VW() - mw - 8, left)))}px,${Math.round(Math.max(8, Math.min(innerHeight - mh - 4, top)))}px)`;
    }
  }
  // 魚簍在牌子上的位置
  function creelAt() { const r = V.tag.querySelector('.creel').getBoundingClientRect(); return [r.left + Math.max(10, r.width / 2), r.top + r.height / 2]; }

  let raf = 0, lastDraw = 0;
  function loop(now) {
    raf = 0;
    // 平常只是浮標輕輕晃：20fps 就夠；大魚咬或收線時全速
    const calm = !A()?.bite && !V?.R && !V?.anim;
    if (!calm || now - lastDraw > 48) { lastDraw = now; try { frame(now); } catch (e) { console.warn('[webpet] angle', e); } }
    if (A() && LIFE.alive()) raf = requestAnimationFrame(loop);
  }
  function wake() { if (!raf && A()) raf = requestAnimationFrame(loop); if (!A()) teardown(); }
  setInterval(wake, 1000);
  wake();   // 載進來時已經在釣魚：馬上畫出池塘
  Object.defineProperty(globalThis.WEBPET_ANGLE, 'spot', { value: () => {
    if (!V || V.min || !A()) return null;
    const R = rect(), w = PG.W();
    return { x: Math.max(w * 0.4, R.x - w * 0.3), face: 1, angle: true };
  } });
  Object.defineProperty(globalThis.WEBPET_ANGLE, 'begin', { value: (where) => {
    const s = PG.st; if (!s) return;
    if (s.angle) { if (s.angle.min) setMin(false); return; }
    // 沒指定：網頁標題符合哪個水域就去那裡，不然去上次的地方
    if (!where) where = Object.keys(SPOTS).find((k) => SPOTS[k].title?.test(document.title) && ST().waterOpen(s, k) === true) || (ST().waterOpen(s, s.castWhere) === true ? s.castWhere : 'pond');
    start(s, where, /水|海|湖|河|魚|釣|water|sea|lake|river|fish/i.test(document.title));
    PG.save(); wake();
    PG.say('來釣魚！', 1400);
  } });
  Object.defineProperty(globalThis.WEBPET_ANGLE, 'end', { value: () => end() });
  Object.defineProperty(globalThis.WEBPET_ANGLE, 'onPage', { value: () => !!V && !V.min });
})();
