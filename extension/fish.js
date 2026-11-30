// 釣魚和魚缸（網頁上）。用 pet.js 開出來的 WEBPET_PAGE 介面畫在同一層。
// 釣魚：按「釣魚」後網頁底部出現小池塘，手上拿著釣竿 → 點水面拋竿 → 魚影游過來啄浮標 → 浮標沉下去時馬上點一下 → 按住收線、放開鬆線，別讓線斷 → 釣起來。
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
    .pond, .tank-fish, .fx-fish { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
    .pond { transform-origin: 50% 100%; }
    .fshadow { position: fixed; left: 0; top: 0; pointer-events: none; border-radius: 50%; background: rgba(40,60,90,.32); filter: blur(1px); }
    .bobber { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
    .fline { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; overflow: visible; }
    .rod { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; transform-origin: 20% 85%;
           filter: drop-shadow(0 2px 1px rgba(60,40,30,.2)); }
    .fpanel { position: fixed; left: 0; top: 0; display: grid; gap: 6px; min-width: 200px; padding: 4px 6px 6px;
              border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 3px 0 rgba(51,48,90,.2));
              pointer-events: none; color: var(--wp-ink); font: 11px/1.45 var(--wp-px); -webkit-font-smoothing: none; }
    .fpanel .row { display: flex; align-items: center; gap: 8px; }
    .fpanel .msg { flex: 1; white-space: nowrap; }
    .fpanel .msg.hot { color: var(--wp-pinkDeep); }
    .fpanel .hint { color: var(--wp-sub); white-space: nowrap; }
    .fpanel .bar { display: grid; grid-template-columns: 30px 1fr; align-items: center; gap: 6px; color: var(--wp-sub); }
    .fpanel .bar b { display: block; height: 10px; background: var(--wp-well); box-shadow: inset 0 2px 0 var(--wp-line); overflow: hidden; }
    .fpanel .bar em { display: block; height: 100%; width: 0;
                      -webkit-mask: repeating-linear-gradient(90deg, #000 0 6px, transparent 6px 8px); mask: repeating-linear-gradient(90deg, #000 0 6px, transparent 6px 8px); }
    .fpanel .ten em { background: var(--wp-mint); }
    .fpanel .ten em.mid { background: var(--wp-gold); }
    .fpanel .ten em.high { background: var(--wp-pink); }
    .fpanel .prog em { background: var(--wp-sky); }
    .aim { position: fixed; left: 0; top: 0; pointer-events: none; border: 2px dashed rgba(255,255,255,.95); border-radius: 50%;
           box-shadow: 0 0 0 1px rgba(60,90,120,.25); }
    .fclose, .aq-x { display: grid; place-items: center; width: 24px; height: 24px; flex: none; border: 0; padding: 0; cursor: pointer; pointer-events: auto;
              background: var(--wp-well); color: var(--wp-sub); }
    .fclose:hover, .fclose:focus-visible, .aq-x:hover, .aq-x:focus-visible { background: var(--wp-pinkSoft); color: var(--wp-pinkDeep); outline: none; }
    .fclose .ic, .aq-x .ic { width: 12px; height: 12px; }
    .bang { position: fixed; left: 0; top: 0; pointer-events: none; font: 33px/1 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-pinkDeep);
            text-shadow: 3px 0 #fff, -3px 0 #fff, 0 3px #fff, 0 -3px #fff; }
    .ripple { position: fixed; left: 0; top: 0; pointer-events: none; border: 2px solid rgba(255,255,255,.85); border-radius: 50%; }
    .fcard { position: fixed; left: 0; top: 0; pointer-events: none; display: flex; gap: 10px; align-items: center; padding: 4px 10px 4px 4px; z-index: 3;
             border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 3px 0 rgba(51,48,90,.22));
             font: 12px/1.4 var(--wp-sans); color: var(--wp-ink); }
    .fcard img { width: 56px; height: 56px; image-rendering: pixelated; background: var(--wp-skySoft); }
    .fcard b { font: 22px/1.2 var(--wp-px); -webkit-font-smoothing: none; font-weight: 400; display: block; }
    .fcard small { color: var(--wp-sub); display: block; }
    .fcard .new { display: inline-block; margin-left: 6px; padding: 2px 4px 1px; background: var(--wp-pink); color: #fff; font-size: 11px; vertical-align: 4px; box-shadow: 0 2px 0 var(--wp-pinkDeep); }
    .fcard .r2 { color: var(--wp-skyDeep); } .fcard .r3 { color: #C0702F; } .fcard .r4 { color: #B54FB0; }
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
    .aq-btn { display: flex; align-items: center; gap: 3px; height: 28px; padding: 0 8px 0 3px; border: 0; cursor: pointer;
              background: var(--wp-paper); color: var(--wp-ink); box-shadow: inset 0 0 0 2px var(--wp-line); font: 11px/1 var(--wp-px); -webkit-font-smoothing: none; }
    .aq-btn img { width: 22px; height: 22px; image-rendering: pixelated; }
    .aq-btn[aria-pressed="true"] { background: var(--wp-pinkSoft); box-shadow: inset 0 0 0 2px var(--wp-pink); color: var(--wp-pinkDeep); }
    .aq-btn:hover, .aq-btn:focus-visible { box-shadow: inset 0 0 0 2px var(--wp-pink); outline: none; }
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

  // 池塘圖（102×39）裡水面的位置（比例）
  const SPOTS = {
    pond: { img: 'sprites/items/pond.png', w: 102, h: 39, water: { x0: 0.2, x1: 0.8, y0: 0.47, y1: 0.9 }, name: '池塘' },
    sea: { img: 'sprites/items/sea.png', w: 129, h: 34, water: { x0: 0.15, x1: 0.85, y0: 0.34, y1: 0.8 }, name: '海邊' },
  };
  let POND = SPOTS.pond;
  // 魚缸圖（44×35）裡水的位置
  const TANK = { w: 44, h: 35, water: { x0: 0.07, x1: 0.93, y0: 0.2, y1: 0.76 } };

  // ======================= 釣魚 =======================
  let F = null; // 釣魚中的狀態
  const mouse = { x: -1, y: -1, down: false };

  function pondRect() {
    const k = Math.min(S() * 1.5, (VW() - 16) / POND.w); // 視窗太窄就縮小
    const w = POND.w * k, h = POND.h * k;
    const cx = Math.max(w / 2 + 8, Math.min(VW() - w / 2 - 8, F.cx)); // 整個池塘都在畫面裡
    const x = cx - w / 2, y = innerHeight - h;
    const wr = POND.water;
    return { x, y, w, h, wx0: x + w * wr.x0, wx1: x + w * wr.x1, wy0: y + h * wr.y0, wy1: y + h * wr.y1, k };
  }
  // 點是不是在水面（橢圓）裡
  function inWater(x, y, pad = 0) {
    const r = pondRect();
    const cx = (r.wx0 + r.wx1) / 2, cy = (r.wy0 + r.wy1) / 2, ax = (r.wx1 - r.wx0) / 2 - pad, ay = (r.wy1 - r.wy0) / 2 - pad * 0.5;
    return ((x - cx) / ax) ** 2 + ((y - cy) / ay) ** 2 <= 1;
  }
  function randomWaterPoint(pad) {
    const r = pondRect();
    for (let i = 0; i < 40; i++) { const x = rand(r.wx0, r.wx1), y = rand(r.wy0, r.wy1); if (inWater(x, y, pad)) return [x, y]; }
    return [(r.wx0 + r.wx1) / 2, (r.wy0 + r.wy1) / 2];
  }

  function start(where = 'pond') {
    if (F) { if (F.where === where) return; stop(false); }
    closeTank();
    const s = st();
    if (!s || !PG.spec) return;
    PG.dropHand(); PG.closeMenu();
    POND = SPOTS[where] || SPOTS.pond;
    const me = PG.me;
    const cx = me.x < VW() / 2 ? VW() * 0.62 : VW() * 0.38;
    F = { cx, where, side: me.x < cx ? -1 : 1, phase: 'ready', shadows: [], els: [], t: performance.now(), last: performance.now(), idle: performance.now(), lucky: /水|海|湖|河|魚|釣|water|sea|lake|river|fish/i.test(document.title) };
    const r0 = pondRect();
    F.pond = img(POND.img, 'pond');
    layer.insertBefore(F.pond, PG.petEl); // 寵物站在池塘前面
    F.pond.style.width = `${r0.w}px`; F.pond.style.height = `${r0.h}px`;
    F.pond.animate([{ transform: `translate(${r0.x}px,${r0.y}px) scaleY(.1)`, opacity: 0 }, { transform: `translate(${r0.x}px,${r0.y}px) scaleY(1)`, opacity: 1 }],
      { duration: 360, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    F.shadowBox = el('div', '');
    F.line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    F.line.setAttribute('class', 'fline');
    // 竿身：深色外框＋竹色，用線畫才能做得夠長，被拉的時候會彎
    F.line.innerHTML = '<path class="pole-o" fill="none" stroke="#6b4a2e" stroke-linecap="round"/><path class="pole-i" fill="none" stroke="#dcb57c" stroke-linecap="round"/>'
      + '<path class="fl" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.5"/>';
    layer.appendChild(F.line);
    F.path = F.line.querySelector('.fl');
    F.poleO = F.line.querySelector('.pole-o'); F.poleI = F.line.querySelector('.pole-i');
    F.bend = 0;
    F.bob = img('sprites/items/bobber.png', 'bobber');
    F.bob.hidden = true;
    // 釣竿插在岸邊（寵物那一側），竿尖伸到水面上
    F.rod = img('sprites/items/rod_grip.png', 'rod'); // 握把和捲線器
    F.aim = el('div', 'aim'); F.aim.hidden = true;
    F.panel = el('div', 'fpanel');
    F.panel.innerHTML = `<div class="row"><span class="msg"></span><span class="hint">Esc 收竿</span><button class="fclose" title="收竿（Esc）" aria-label="收竿"><i class="ic" style='--ic:${globalThis.WEBPET_THEME.icon('x')}'></i></button></div>`;
    F.msg = F.panel.querySelector('.msg');
    F.close = F.panel.querySelector('.fclose');
    for (let i = 0; i < 3; i++) addShadow();
    F.where === 'sea' && F.pond.setAttribute('data-sea', '1');
    if (mouse.x < 0) { mouse.x = r0.x + r0.w / 2; mouse.y = r0.y - 60; }
    setTip('點水面，把浮標拋過去');
    addEventListener('pointermove', onMove, true);
    addEventListener('pointerdown', onDown, true);
    addEventListener('pointerup', onUp, true);
    for (const t of ['click', 'mouseup', 'mousedown', 'contextmenu', 'auxclick']) addEventListener(t, swallow, true);
    addEventListener('keydown', onKey, true);
    // 寵物走到池塘邊坐著看
    petToPond();
    requestAnimationFrame(loop);
  }
  function petToPond() {
    // 寵物有空就走到釣竿旁邊坐著（之後 pet.js 的 decide 會讓牠一直陪在池塘邊）
    const me = PG.me, sp = spot();
    if (me.mode !== 'free' || me.surface || PG.st?.owned?.[PG.st.active]?.sleeping) return;
    if (me.plan && !['wait', 'walk', 'sit'].includes(me.plan.kind)) return;
    PG.stopPlan();
    PG.walkTo(sp.x, () => { me.dir = sp.face; PG.doSit(30 + Math.random() * 30); });
  }
  function stop(byUser) {
    if (!F) return;
    removeEventListener('pointermove', onMove, true);
    removeEventListener('pointerdown', onDown, true);
    removeEventListener('pointerup', onUp, true);
    for (const t of ['click', 'mouseup', 'mousedown', 'contextmenu', 'auxclick']) removeEventListener(t, swallow, true);
    removeEventListener('keydown', onKey, true);
    const f = F; F = null;
    root.host.dataset.fish = '';
    for (const e of [f.line, f.bob, f.rod, f.aim, f.panel, f.shadowBox, ...f.els]) e?.remove();
    const r = f.pond.getBoundingClientRect();
    f.pond.animate([{ opacity: 1 }, { transform: `translate(${r.left}px,${r.top}px) scaleY(.1)`, opacity: 0 }], { duration: 260, fill: 'forwards' })
      .finished.then(() => f.pond.remove()).catch(() => f.pond.remove());
    if (byUser && f.caught) PG.say(f.caught > 1 ? `釣到 ${f.caught} 條！` : '收竿～', 1400);
  }
  let swallowNext = false;
  // 關閉鈕在 closed shadow 裡，window 上的監聽看不到它，用位置判斷
  const onClose = (e) => { if (!F) return false; const r = F.close.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  function swallow(e) {
    if (!F && !swallowNext) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (e.type === 'contextmenu') stop(true);
    if (e.type === 'click') swallowNext = false;
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); stop(true); } }
  function onMove(e) { mouse.x = e.clientX; mouse.y = e.clientY; if (F) F.idle = performance.now(); }
  function onDown(e) {
    if (!F) return;
    if (onClose(e)) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); swallowNext = true; stop(true); return; }
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    swallowNext = true;
    F.idle = performance.now();
    if (e.button !== 0) return;
    mouse.down = true;
    const ph = F.phase;
    if (ph === 'ready') {
      if (inWater(e.clientX, e.clientY, 4 * S())) cast(e.clientX, e.clientY);
      else nudgeTip(`點${POND.name}的水面拋竿`);
    } else if (ph === 'wait') {
      // 太早拉：魚被嚇跑
      if (F.target && F.target.state === 'nibble') { scare('太早了，魚跑掉了'); }
      else reset('收回來重拋');
    } else if (ph === 'bite') hook();
  }
  function onUp() { mouse.down = false; }

  function setTip(t, hot) { if (!F) return; F.msg.textContent = t; F.msg.classList.toggle('hot', !!hot); }
  function nudgeTip(t) { setTip(t); F.panel.animate([{ translate: '0 0' }, { translate: '4px 0' }, { translate: '-4px 0' }, { translate: '0 0' }], { duration: 240 }); }

  // ---------- 魚影 ----------
  function addShadow(x, y) {
    if (!F) return;
    const f = ST.rollFish({ lucky: F.lucky || globalThis.WEBPET_STATE.skill(st()) === 'lookout', where: F.where }); // 長頸鹿看得遠：稀有魚多一點
    const spec = FISH[f.sp];
    const t = Math.min(1, (f.cm - 2) / 88);
    const w = (10 + 30 * Math.sqrt(Math.max(0, t))) * S();
    const [px, py] = x !== undefined ? [x, y] : randomWaterPoint(w * 0.4);
    const e = el('div', 'fshadow', F.shadowBox);
    e.style.width = `${w}px`; e.style.height = `${w * 0.42}px`;
    const sh = { e, w, x: px, y: py, fish: f, spec, state: 'roam', tx: px, ty: py, next: 0, dir: 1, alpha: 0 };
    F.shadows.push(sh);
    return sh;
  }
  function removeShadow(sh, flee) {
    F.shadows = F.shadows.filter((x) => x !== sh);
    if (flee) {
      const d = sh.x < F.cx ? -1 : 1;
      sh.e.animate([{ opacity: 1 }, { translate: `${d * 40 * S()}px 0`, opacity: 0 }], { duration: 500, fill: 'forwards' }).finished.then(() => sh.e.remove()).catch(() => sh.e.remove());
    } else sh.e.remove();
    setTimeout(() => { if (F && F.shadows.length < 3) addShadow(); }, rand(2500, 6000));
  }
  function stepShadows(dt, now) {
    const s = S();
    for (const sh of F.shadows) {
      sh.alpha = Math.min(1, sh.alpha + dt * 0.8);
      let speed = 14 * s;
      if (sh.state === 'roam') {
        if (now > sh.next || Math.hypot(sh.tx - sh.x, sh.ty - sh.y) < 3) { [sh.tx, sh.ty] = randomWaterPoint(sh.w * 0.4); sh.next = now + rand(2000, 5000); }
      } else if (sh.state === 'approach') {
        speed = 18 * s;
        if (!sh.side) sh.side = sh.x < F.bx ? 1 : -1; // 從哪一邊游過來就停在那一邊，頭朝浮標
        sh.tx = F.bx - sh.side * sh.w * 0.45; sh.ty = F.by + 2 * s;
        if (Math.hypot(sh.tx - sh.x, sh.ty - sh.y) < 2 * s) { sh.dir = sh.side; sh.state = 'nibble'; sh.left = Math.floor(rand(1, 4)); sh.next = now + rand(500, 1200); }
      } else if (sh.state === 'nibble') {
        speed = 0;
        if (now > sh.next) {
          if (sh.left-- > 0) { dip(2); sh.next = now + rand(600, 1300); }
          else { bite(sh); }
        }
      } else speed = 0;
      const dx = sh.tx - sh.x, dy = sh.ty - sh.y, d = Math.hypot(dx, dy);
      if (d > 0.5 && speed) {
        const k = Math.min(1, (speed * dt) / d);
        sh.x += dx * k; sh.y += dy * k;
        if (Math.abs(dx) > 1) sh.dir = dx > 0 ? 1 : -1;
      }
      const wob = sh.state === 'reel' ? Math.sin(now / 40) * 3 * s : 0;
      sh.e.style.opacity = String(sh.alpha);
      sh.e.style.transform = `translate(${sh.x - sh.w / 2 + wob}px, ${sh.y - sh.w * 0.21}px)`;
    }
  }

  // ---------- 拋竿、浮標 ----------
  // 釣竿：握把插在岸邊（寵物那一側），竿身斜斜伸到水面上方，長度約水面寬度的一半
  const gripK = () => S() * 1.2;               // 握把圖（30×31）放大倍數
  const rodSize = () => 31 * gripK();
  function rodBase() {
    const r = pondRect(), left = F.side < 0;
    return [left ? r.wx0 - 6 * S() : r.wx1 + 6 * S(), r.wy0 + (r.wy1 - r.wy0) * 0.45];
  }
  // 握把上端（竿身從這裡開始）
  function poleStart() {
    const [bx, by] = rodBase(), k = gripK(), dir = F.side < 0 ? 1 : -1;
    return [bx + 23 * k * dir, by - 28 * k];
  }
  function poleTip() {
    const r = pondRect(), [sx, sy] = poleStart(), dir = F.side < 0 ? 1 : -1;
    const L = Math.max(70 * S(), (r.wx1 - r.wx0) * 0.55), a = 32 * Math.PI / 180;
    return [sx + Math.cos(a) * L * dir, sy - Math.sin(a) * L + (F.bend || 0) * 0.7];
  }
  const rodTip = () => poleTip();
  function cast(x, y) {
    F.phase = 'cast';
    F.bx = x; F.by = y;
    F.bob.hidden = false;
    const sz = 14 * (PG.WS || S()); F.bobSize = sz;   // 浮標跟著大小設定，不跟動物的圖
    F.bob.style.width = F.bob.style.height = `${sz}px`;
    const [ox, oy] = rodTip();
    F.castAnim = { t0: performance.now(), ox, oy };
    setTip('等魚游過來…');
    setTimeout(() => {
      if (!F || F.phase !== 'cast') return;
      F.phase = 'wait';
      ripple(F.bx, F.by, 1.2);
      // 附近的魚影會游過來；都太遠就等一下再來一條
      const near = F.shadows.filter((s) => s.state === 'roam').sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      const range = (pondRect().wx1 - pondRect().wx0) * 0.5;
      const pickNear = (sh) => { if (!F || F.phase !== 'wait' || F.target) return; F.target = sh; sh.state = 'approach'; };
      if (near && Math.hypot(near.x - x, near.y - y) < range) setTimeout(() => pickNear(near), rand(600, 2200));
      else setTimeout(() => { if (!F || F.phase !== 'wait') return; const sh = F.shadows.find((s) => s.state === 'roam') || addShadow(); if (sh) pickNear(sh); }, rand(2500, 5000));
    }, 420);
  }
  function dip(px) {
    if (!F) return;
    F.dip = { t0: performance.now(), px: px * S(), ms: 320 };
    ripple(F.bx, F.by, 0.6);
  }
  function bite(sh) {
    F.phase = 'bite';
    sh.state = 'bite';
    F.dip = { t0: performance.now(), px: 7 * S(), ms: 9999 };
    ripple(F.bx, F.by, 1.4);
    const b = el('div', 'bang'); b.textContent = '!';
    b.style.transform = `translate(${F.bx - 4}px, ${F.by - 34 * S() * 0.6}px)`;
    b.animate([{ scale: 0.3 }, { scale: 1.3 }, { scale: 1 }], { duration: 200 });
    F.bang = b; F.els.push(b);
    setTip('上鉤了！快點一下', true);
    // 暹羅（叫你收竿）：時間長一半，還會喵一聲
    const alert = globalThis.WEBPET_STATE.skill(st()) === 'alert';
    const win = (900 - 90 * (sh.spec.rare - 1)) * (alert ? 1.5 : 1) * (st().gear?.rod2 ? 1.3 : 1); // 好釣竿：再長 30%
    if (alert) PG.say('喵！', 700);
    F.biteUntil = performance.now() + win;
    const pet = PG.spec;
    const awake = !PG.st?.owned?.[PG.st.active]?.sleeping;
    if (!alert && awake && pet && (pet.fav === 'fish' || pet.cat || pet.group === 'cat')) PG.say('！', 700);
  }
  function scare(msg) {
    const sh = F.target;
    F.target = null;
    if (sh) removeShadow(sh, true);
    reset(msg);
  }
  function reset(msg) {
    if (!F) return;
    F.bang?.remove(); F.bang = null;
    F.panel.querySelectorAll('.bar').forEach((b) => b.remove());
    if (F.target && F.target.state !== 'roam') { F.target.state = 'roam'; F.target.side = 0; }
    F.target = null;
    F.phase = 'ready';
    F.dip = null;
    F.bob.hidden = true;
    F.bendTo = 0;
    setTip(msg || '點水面，把浮標拋過去');
  }

  // ---------- 收線 ----------
  function hook() {
    const sh = F.target;
    if (!sh) return reset();
    F.bang?.remove(); F.bang = null;
    F.phase = 'reel';
    sh.state = 'reel';
    F.R = { prog: 0.18, ten: 0.35, surge: 0, nextSurge: performance.now() + rand(500, 1100), t0: performance.now(), low: 0 };
    F.panel.insertAdjacentHTML('beforeend', '<div class="bar ten"><span>拉力</span><b><em></em></b></div><div class="bar prog"><span>收線</span><b><em></em></b></div>');
    F.tenEl = F.panel.querySelector('.ten em'); F.progEl = F.panel.querySelector('.prog em');
    setTip('按住滑鼠收線，拉力太大就放開', true);
    ripple(F.bx, F.by, 1.6);
  }
  function stepReel(dt, now) {
    const R = F.R, sh = F.target, pull = sh.spec.pull * (0.85 + 0.3 * ((sh.fish.cm - sh.spec.cm[0]) / Math.max(1, sh.spec.cm[1] - sh.spec.cm[0])));
    if (now > R.nextSurge) { R.surge = 0.16 * pull + Math.random() * 0.12 * pull; R.nextSurge = now + rand(500, 1300) / pull; }
    const surge = R.surge * Math.min(1, dt * 6); R.surge -= surge;
    const strong = globalThis.WEBPET_STATE.skill(st()) === 'pull' ? 0.75 : 1; // 哈士奇：拉力上升慢四分之一
    if (mouse.down) { R.prog += dt * 0.42 / Math.sqrt(pull); R.ten += (dt * (0.32 + 0.22 * pull) + surge) * strong; }
    else { R.ten -= dt * 0.75; R.prog -= dt * 0.04 * pull; R.ten += surge * 0.5; }
    R.ten = Math.max(0, R.ten);
    R.low = R.ten < 0.06 && !mouse.down ? R.low + dt : 0;
    F.tenEl.style.width = `${Math.min(100, R.ten * 100)}%`;
    F.tenEl.className = R.ten > 0.78 ? 'high' : R.ten > 0.5 ? 'mid' : '';
    F.progEl.style.width = `${Math.max(0, Math.min(100, R.prog * 100))}%`;
    F.bendTo = (8 + R.ten * 26) * S(); // 竿子被拉彎向水面
    // 魚往池塘中間掙扎，浮標跟著
    F.bx += (Math.sin(now / 160) * 10 * S() * dt) * pull;
    if (!inWater(F.bx, F.by, 6 * S())) F.bx += (F.cx - F.bx) * dt * 2;
    sh.x = F.bx; sh.y = F.by + 2 * S();
    if (Math.random() < dt * 6) ripple(F.bx, F.by, 0.5);
    if (R.ten >= 1) { landFail('線斷了…'); return; }
    if (R.prog <= 0 || R.low > (st().gear?.rod2 ? 3 : 2.2)) { landFail('魚跑掉了'); return; } // 好釣竿：魚比較不會跑掉
    if (R.prog >= 1) landFish();
  }
  function landFail(msg) {
    const sh = F.target;
    // 黃金獵犬（叼回來）：一半機會跳下水把魚叼回來
    if (sh && globalThis.WEBPET_STATE.skill(st()) === 'retrieve' && Math.random() < 0.5) { PG.say('我去叼！', 1200); return landFish(); }
    F.target = null;
    if (sh) removeShadow(sh, true);
    reset(msg);
    PG.say(msg === '線斷了…' ? '啊…' : '可惜', 1200);
  }
  function landFish() {
    const sh = F.target;
    F.target = null;
    removeShadow(sh, false);
    const s = st();
    const r = ST.catchFish(s, sh.fish.sp, sh.fish.cm, PG.hooks);
    PG.save();
    F.caught = (F.caught || 0) + 1;
    const x0 = F.bx, y0 = F.by;
    reset('再拋一次？');
    // 魚跳出水面
    const sz = 36 * S();
    const fx = img(fishSrc(sh.fish.sp), 'fx-fish');
    fx.style.width = fx.style.height = `${sz}px`;
    // 魚跳出水面，落在岸上寵物腳邊
    const sp = spot();
    const x1 = Math.max(80, Math.min(VW() - 80, sp ? sp.x + (F.side < 0 ? 1 : -1) * PG.W() * 0.5 : x0)), y1 = innerHeight - sz * 0.55;
    fx.animate([
      { transform: `translate(${x0 - sz / 2}px, ${y0 - sz / 2}px) rotate(-30deg) scale(.4)` },
      { transform: `translate(${(x0 + x1) / 2 - sz / 2}px, ${y1 - 60 * S()}px) rotate(10deg) scale(1)`, offset: 0.5 },
      { transform: `translate(${x1 - sz / 2}px, ${y1 - sz / 2}px) rotate(0deg) scale(1)` },
    ], { duration: 650, easing: 'ease-out', fill: 'forwards' });
    ripple(x0, y0, 2);
    setTimeout(() => fx.remove(), 2600);
    const pr = pondRect(); showCard(r, pr.x + pr.w / 2, pr.y - 30 * S());
    // 寵物反應
    const pet = PG.spec;
    if (pet && !PG.st?.owned?.[PG.st.active]?.sleeping) {
      if (pet.fav === 'fish' || pet.cat || pet.group === 'cat') { PG.say('魚！', 1400); PG.hearts(2); }
      else if (Math.random() < 0.5) PG.say(PG.pick('happy') || '好厲害', 1300);
      PG.love(1);
    }
  }
  function showCard(r, x, y) {
    const f = FISH[r.fish.sp];
    const c = el('div', 'fcard');
    const rare = RARE[f.rare];
    c.innerHTML = `<img alt=""><div><b>${f.name}${r.isNew ? '<span class="new">新發現</span>' : ''}</b>
      <small><span class="r${f.rare}">${rare.name}</span>　${r.fish.cm} 公分${!r.isNew && r.isBest ? '　最大紀錄！' : ''}</small><small>放進水桶了。小視窗「釣魚」頁的圖鑑點牠可以做成分享圖</small></div>`;
    c.querySelector('img').src = url(fishSrc(r.fish.sp));
    document.body && layer.appendChild(c);
    const w = 250;
    c.style.transform = `translate(${Math.max(10, Math.min(VW() - w - 10, x - w / 2))}px, ${Math.max(10, y - 80)}px)`;
    c.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 220 });
    setTimeout(() => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished.then(() => c.remove()).catch(() => c.remove()), 2800);
  }
  function ripple(x, y, k = 1) {
    if (!F) return;
    const r = el('div', 'ripple');
    const w = 10 * S() * k;
    r.animate([{ transform: `translate(${x - w / 2}px, ${y - w * 0.2}px) scale(.3, .12)`, opacity: 1 }, { transform: `translate(${x - w / 2}px, ${y - w * 0.2}px) scale(1.6, .6)`, opacity: 0 }],
      { duration: 700, easing: 'ease-out', fill: 'forwards' }).finished.then(() => r.remove()).catch(() => r.remove());
    r.style.width = `${w}px`; r.style.height = `${w * 0.4}px`;
  }

  function loop(now) {
    if (!F) return;
    const dt = Math.min(0.05, (now - F.last) / 1000);
    F.last = now;
    if (now - F.idle > 180000) { stop(true); return; } // 三分鐘沒動作：收竿
    const r = pondRect();
    F.pond.style.transform = `translate(${r.x}px, ${r.y}px)`;
    stepShadows(dt, now);
    if (F.phase === 'bite' && now > F.biteUntil) { const sh = F.target; F.target = null; if (sh) removeShadow(sh, true); reset('沒拉到，魚跑了'); }
    if (F.phase === 'reel') stepReel(dt, now);
    if (F) root.host.dataset.fish = F.phase + (F.R && F.phase === 'reel' ? ` ${F.R.ten.toFixed(2)} ${F.R.prog.toFixed(2)}` : '') + (F.phase === 'wait' ? ` ${F.target?.state || '-'} ${F.target ? Math.round(F.target.x)+','+Math.round(F.target.y)+'>'+Math.round(F.target.tx)+','+Math.round(F.target.ty) : ''} ${F.shadows.map((s) => s.state[0]).join('')}` : '');
    if (!F) return;
    // 岸邊的釣竿
    const k = gripK(), [rbx, rby] = rodBase(), dir = F.side < 0 ? 1 : -1;
    F.rod.style.width = `${30 * k}px`; F.rod.style.height = `${31 * k}px`;
    F.rod.style.transformOrigin = `${1 * k}px ${29 * k}px`;
    F.rod.style.transform = `translate(${rbx - 1 * k}px, ${rby - 29 * k}px) scaleX(${dir})`;
    // 竿彎：上鉤時大彎，啄餌時小抖
    const want = F.phase === 'reel' ? (F.bendTo || 0) : F.phase === 'bite' ? 12 * S() : (F.dip && now - F.dip.t0 < F.dip.ms ? Math.sin(Math.min(1, (now - F.dip.t0) / F.dip.ms) * Math.PI) * 5 * S() : 0);
    F.bend += (want - F.bend) * Math.min(1, dt * 10);
    const [sx, sy] = poleStart(), [tx, ty] = poleTip();
    const cx = sx + (tx - sx) * 0.55, cy = sy + (ty - sy) * 0.55 - (F.bend > 0 ? 0 : 0) + F.bend * 0.45;
    const pd = `M${sx.toFixed(1)},${sy.toFixed(1)} Q${cx.toFixed(1)},${(cy - 10 * S() + F.bend * 0.3).toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
    F.poleO.setAttribute('d', pd); F.poleO.setAttribute('stroke-width', String(3.2 * S()));
    F.poleI.setAttribute('d', pd); F.poleI.setAttribute('stroke-width', String(1.6 * S()));
    // 準備拋竿時，游標在水面上顯示落點
    const aimOn = F.phase === 'ready' && inWater(mouse.x, mouse.y, 4 * S());
    F.aim.hidden = !aimOn;
    if (aimOn) { const aw = 14 * S(); F.aim.style.width = `${aw}px`; F.aim.style.height = `${aw * 0.45}px`; F.aim.style.transform = `translate(${mouse.x - aw / 2}px, ${mouse.y - aw * 0.22}px)`; }
    // 浮標
    if (!F.bob.hidden) {
      let bx = F.bx, by = F.by;
      if (F.phase === 'cast') {
        const p = Math.min(1, (now - F.castAnim.t0) / 400);
        bx = F.castAnim.ox + (F.bx - F.castAnim.ox) * p;
        by = F.castAnim.oy + (F.by - F.castAnim.oy) * p - Math.sin(p * Math.PI) * 60 * S();
      } else {
        by += Math.sin(now / 420) * 0.8 * S();
        if (F.dip) { const p = (now - F.dip.t0) / F.dip.ms; by += p < 1 ? Math.sin(Math.min(1, p) * Math.PI) * F.dip.px : 0; if (F.dip.ms > 5000) by += F.dip.px * 0.6; }
      }
      const sz = F.bobSize;
      F.bob.style.transform = `translate(${bx - sz / 2}px, ${by - sz * 0.75}px)`;
      // 釣線：竿尖到浮標，中間垂一點
      const midx = (tx + bx) / 2, midy = Math.max(ty, by) + (F.phase === 'reel' ? 0 : 30 * S());
      F.path.setAttribute('d', `M${tx},${ty} Q${midx},${midy} ${bx},${by - sz * 0.6}`);
    } else F.path.setAttribute('d', '');
    if (F.bang) F.bang.style.transform = `translate(${F.bx - 4}px, ${F.by - 26 * S()}px)`;
    // 狀態面板固定在池塘上方
    F.panel.style.transform = `translate(${Math.round(r.x + r.w / 2)}px, ${Math.round(Math.min(ty, sy, r.y) - 12 * S())}px) translate(-50%, -100%)`;
    requestAnimationFrame(loop);
  }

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
    if (!ST.hasTank(s)) { PG.toast('商店買得到魚缸'); return; }
    if (F) stop(false);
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
      <div class="aq-glass"><div class="aq-dirt"></div><div class="aq-empty" hidden>魚缸是空的。<br>到小視窗「釣魚」頁，把水桶裡的魚放進來。</div></div>`;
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
    box.innerHTML = `<b>${sp.name}</b>　${rec.cm} 公分<small>養了 ${days} 天，${sp.desc}</small>`;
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
  function syncAq() {
    const s = st();
    const list = s?.fish?.tank || [];
    for (const [id, f] of A.fish) if (!list.some((x) => x.id === id)) { f.e.remove(); A.fish.delete(id); }
    for (const x of list) {
      const have = A.fish.get(x.id);
      if (have) { have.cm = x.cm; have.w = fishW(x.cm); continue; }
      const e = img(fishSrc(x.sp), 'aq-fish', A.glass);
      const spd = 0.05 + Math.random() * 0.04;
      A.fish.set(x.id, { id: x.id, e, cm: x.cm, w: fishW(x.cm), x: 0.15 + Math.random() * 0.7, y: SWIM.y0 + Math.random() * (SWIM.y1 - SWIM.y0), tx: 0.5, ty: 0.4, dir: Math.random() < 0.5 ? -1 : 1, face: 1, next: 0, ph: Math.random() * 6, spd, pause: 0 });
    }
    A.box.querySelector('.cnt').textContent = `${list.length}/${ST.TANK_MAX}`;
    A.box.querySelector('.aq-empty').hidden = list.length > 0;
    const hungry = ST.tankHungry(s), dirty = (s.fish.dirt || 0) > 60;
    const stEl = A.box.querySelector('.state');
    if (A.tool !== 'sponge' || !A.d0) { stEl.textContent = !list.length ? '' : hungry ? '魚餓了' : dirty ? '玻璃髒了' : ''; stEl.className = `state${hungry || dirty ? ' warn' : ''}`; }
  }
  function stepAq(now) {
    if (!A) return;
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
    requestAnimationFrame(stepAq);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'fish') { if (msg.stop) stop(true); else { closeTank(); start(msg.where); } }
    if (msg?.type === 'tank') openTank(msg.tool);
  });

  // 寵物陪釣的位置：釣竿旁邊、岸上
  function spot() {
    if (!F && !A) return globalThis.WEBPET_ANGLE?.spot?.() || null; // 垂釣：坐在右下角的池塘邊
    if (!F && A) {
      // 魚缸開著：寵物到魚缸下面看魚
      const w = PG.W(), cx = A.x + (A.w + 26) / 2;
      const x = PG.me.x < cx ? A.x + w * 0.2 : A.x + A.w + 26 - w * 0.2;
      return { x: Math.max(w * 0.4, Math.min(VW() - w * 0.4, x)), face: x < cx ? 1 : -1, tank: true };
    }
    if (!F) return null;
    const r = pondRect(), w = PG.W();
    const x = F.side < 0 ? r.x + r.w * 0.06 - w * 0.3 : r.x + r.w * 0.94 + w * 0.3; // 池塘旁邊的岸上
    return { x: Math.max(w * 0.4, Math.min(VW() - w * 0.4, x)), face: F.side < 0 ? 1 : -1 };
  }
  globalThis.WEBPET_FISHING = { start, spot, stop: () => stop(false), active: () => !!F, openTank, closeTank, tankOpen: () => !!A };
})();
