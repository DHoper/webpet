// 垂釣：拋一次竿就一直釣。魚上鉤時浮標會一直往下沉，要你自己收竿：
// 普通的魚點一下浮標就收上來（等你 10 分鐘），稀有的大魚 30 秒內要點住浮標拉一下收線。
// 核心（狀態、時間推進）小視窗和網頁共用；網頁上另外畫一個停在右下角的池塘。
(() => {
  if (globalThis.WEBPET_ANGLE) return;
  const ST = () => globalThis.WEBPET_STATE;
  const FISH = () => globalThis.WEBPET_FISH;
  const CAP = 10;            // 魚簍
  const BITE = 0.25;         // 每分鐘上鉤機率（平均 4 分鐘一條）
  const LIVE = 30e3;         // 大魚等你的時間
  const HOOK = 10 * 60e3;    // 普通的魚掛在鉤上等你的時間
  const isNight = (t) => { const h = new Date(t).getHours(); return h >= 19 || h < 5; };

  function start(s, where = 'pond', lucky = false) {
    s.angle = { where, t0: Date.now(), last: Date.now(), got: [], lost: 0, bite: null, lucky, min: false };
    return s.angle;
  }
  function stop(s) { const a = s.angle; s.angle = null; return a; }
  const full = (a) => !!a && a.got.length >= CAP;
  const big = (b) => !!b && (b.big ?? FISH()[b.sp]?.rare >= 3);
  function land(s, f, hooks) {
    const r = ST().catchFish(s, f.sp, f.cm, hooks);
    s.angle.got.push({ sp: f.sp, cm: f.cm });
    return r;
  }
  // 時間往前推：一分鐘一分鐘抽。鉤上有魚就不會再有別的魚咬；沒人收就跑掉
  function tick(s, now = Date.now(), hooks) {
    const a = s?.angle;
    if (!a) return 0;
    const sk = ST().skill(s);
    let changed = 0;
    const mins = Math.floor((now - a.last) / 60000);
    for (let i = 0; i < Math.min(mins, 720); i++) {
      const tm = a.last + (i + 1) * 60000;
      if (a.bite && tm > a.bite.until) { a.bite = null; a.lost++; changed++; }
      if (a.bite || full(a)) continue;
      if (Math.random() > BITE * (sk === 'alert' ? 1.15 : 1)) continue;
      const f = ST().rollFish({ where: a.where, night: isNight(tm), lucky: a.lucky || sk === 'lookout' });   // 長頸鹿看得遠
      const isBig = FISH()[f.sp].rare >= 3;
      a.bite = { ...f, big: isBig, until: tm + (isBig ? LIVE * (sk === 'alert' ? 2 : 1) : HOOK) };   // 暹羅會叫你：大魚等久一倍
      changed++;
    }
    if (mins > 0) a.last += mins * 60000;
    if (a.bite && now > a.bite.until) { a.bite = null; a.lost++; changed++; }
    return changed;
  }
  // 收竿：收到了或跑了（大魚線斷時，黃金獵犬一半機會跳下水叼回來）
  function reel(s, ok, hooks) {
    const a = s.angle;
    if (!a?.bite) return null;
    const f = a.bite; a.bite = null;
    if (!ok && !(big(f) && ST().skill(s) === 'retrieve' && Math.random() < 0.5)) { a.lost++; return null; }
    return land(s, f, hooks);
  }
  const mins = (a, now = Date.now()) => Math.floor((now - a.t0) / 60000);
  // 魚簍倒空：魚早就進水桶了，這裡只是清空計數，繼續釣
  function empty(s) { if (!s.angle) return false; s.angle.got = []; s.angle.last = Date.now(); return true; }

  globalThis.WEBPET_ANGLE = { CAP, LIVE, HOOK, start, stop, tick, reel, full, mins, empty, big };

  // ======================= 網頁上的池塘 =======================
  const PG = globalThis.WEBPET_PAGE;
  if (!PG) return;
  const { layer, url } = PG;
  const TH = globalThis.WEBPET_THEME;
  const SPOTS = globalThis.WEBPET_WATERS;
  const css = document.createElement('style');
  css.textContent = `
    .ang { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
    .ang-pond.biting { pointer-events: auto; cursor: pointer; }
    .ang-svg { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; overflow: visible; }
    .ang-sh { position: fixed; left: 0; top: 0; pointer-events: none; border-radius: 50%; background: rgba(40,60,90,.3); }
    .ang-bang { position: fixed; left: 0; top: 0; pointer-events: none; font: 30px/1 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-ink);
                text-shadow: 3px 0 var(--wp-gold), -3px 0 var(--wp-gold), 0 3px var(--wp-gold), 0 -3px var(--wp-gold); }
    .ang-tag { position: fixed; left: 0; top: 0; pointer-events: auto; max-width: calc(100vw - 32px); display: grid; gap: 4px; padding: 2px 4px 4px; box-sizing: border-box;
               border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 3px 0 rgba(51,48,90,.2));
               color: var(--wp-ink); font: 12px/1.3 var(--wp-px); -webkit-font-smoothing: none; user-select: none; }
    .ang-tag .row { display: flex; align-items: center; gap: 6px; min-height: 24px; }
    .ang-tag .where { font: 16px/1 var(--wp-px); }
    .ang-tag .creel { display: flex; gap: 1px; flex: 1; min-width: 0; overflow: hidden; }
    .ang-tag .creel img { width: 20px; height: 20px; image-rendering: pixelated; flex: none; }
    .ang-tag .n { white-space: nowrap; }
    .ang-tag .n.full { background: var(--wp-gold); padding: 1px 3px 0; cursor: pointer; }
    .ang-tag .n.full:hover { box-shadow: inset 0 0 0 2px var(--wp-ink); }
    .ang-tag .t { color: var(--wp-sub); white-space: nowrap; }
    .ang-tag button { all: unset; display: grid; place-items: center; width: 24px; height: 24px; flex: none; cursor: pointer; color: var(--wp-sub); background: var(--wp-well); }
    .ang-tag button:hover, .ang-tag button:focus-visible { color: var(--wp-ink); background: var(--wp-goldSoft); box-shadow: inset 0 0 0 2px var(--wp-ink); }
    .ang-tag button .ic { width: 12px; height: 12px; }
    .ang-tag .msg { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ang-tag .msg.hot { font-size: 14px; }
    .ang-tag .bar { display: grid; grid-template-columns: 30px 1fr; align-items: center; gap: 6px; color: var(--wp-sub); }
    .ang-tag .bar b { display: block; height: 10px; background: var(--wp-well); box-shadow: inset 0 2px 0 var(--wp-line); overflow: hidden; }
    .ang-tag .bar em { display: block; height: 100%; width: 0; background: var(--wp-mint);
                       -webkit-mask: repeating-linear-gradient(90deg, #000 0 6px, transparent 6px 8px); mask: repeating-linear-gradient(90deg, #000 0 6px, transparent 6px 8px); }
    .ang-tag .bar em.mid { background: var(--wp-gold); } .ang-tag .bar em.high { background: var(--wp-warn, #D9534F); }
    .ang-tag .bar.prog em { background: var(--wp-sky); }
    .ang-tag.hot { border-image-source: var(--wp-f-gold); }
    .ang-chip { all: unset; position: fixed; left: 0; top: 0; pointer-events: auto; box-sizing: border-box; display: flex; align-items: center; gap: 4px; padding: 2px 6px 0; height: 26px; cursor: pointer;
                border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; color: var(--wp-ink); font: 12px/1 var(--wp-px); -webkit-font-smoothing: none; }
    .ang-chip img { width: 18px; height: 18px; image-rendering: pixelated; }
    .ang-chip.hot { border-image-source: var(--wp-f-gold); }
    .ang-chip b { font-weight: 400; font-size: 18px; }
    .ang-fx { position: fixed; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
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
    const x = VW() - w - 16, y = PG.floorY(x + w / 2) - h, wr = P.water;
    return { P, k, x, y, w, h, wx0: x + w * wr.x0, wx1: x + w * wr.x1, wy0: y + h * wr.y0, wy1: y + h * wr.y1 };
  }
  const waterAt = (R, u, v) => [R.wx0 + (R.wx1 - R.wx0) * u, R.wy0 + (R.wy1 - R.wy0) * v];

  function build() {
    const a = A(), R = rect();
    V = { where: a.where, min: a.min, els: [], sh: [], lastGot: a.got.length, msgUntil: 0, R: null, creelAt };
    if (a.min) {
      V.chip = el('button', 'ang-chip'); V.els.push(V.chip);
      V.chip.addEventListener('click', () => setMin(false));
      return;
    }
    V.pond = el('img', 'ang ang-pond'); V.pond.alt = ''; V.pond.src = url(R.P.img);
    layer.insertBefore(V.pond, PG.petEl);
    V.pond.addEventListener('pointerdown', onPondDown);
    V.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    V.svg.setAttribute('class', 'ang-svg');
    V.svg.innerHTML = '<path class="po" fill="none" stroke="#6b4a2e" stroke-linecap="round"/><path class="pi" fill="none" stroke="#dcb57c" stroke-linecap="round"/><path class="ln" fill="none" stroke="rgba(255,255,255,.95)" stroke-width="1.5"/>';
    layer.insertBefore(V.svg, PG.petEl);
    for (let i = 0; i < 2; i++) { const d = el('div', 'ang-sh'); layer.insertBefore(d, PG.petEl); V.sh.push({ d, u: Math.random(), v: Math.random(), tu: Math.random(), tv: Math.random() }); }
    V.grip = el('img', 'ang'); V.grip.alt = ''; V.grip.src = url('sprites/items/rod_grip.png'); layer.insertBefore(V.grip, PG.petEl);
    V.bob = el('img', 'ang'); V.bob.alt = ''; V.bob.src = url('sprites/items/bobber.png');
    V.bang = el('div', 'ang-bang'); V.bang.textContent = '!'; V.bang.hidden = true;
    V.tag = el('div', 'ang-tag');
    V.tag.innerHTML = `<div class="row"><b class="where"></b><span class="creel"></span><span class="n"></span><span class="t"></span>
      <button class="mn" title="縮小" aria-label="縮小">${icon('minus')}</button><button class="x" title="收竿" aria-label="收竿">${icon('x')}</button></div><div class="msg" hidden></div>`;
    V.tag.querySelector('.mn').addEventListener('click', () => setMin(true));
    V.tag.querySelector('.x').addEventListener('click', () => end());
    V.tag.querySelector('.n').addEventListener('click', () => { if (ANG().full(A())) { ANG().empty(PG.st); PG.save(); PG.say('再來！', 900); } });
    V.msg = V.tag.querySelector('.msg');
    V.els.push(V.pond, V.svg, V.grip, V.bob, V.bang, V.tag, ...V.sh.map((s) => s.d));
    V.pond.animate([{ opacity: 0, translate: '0 20px' }, { opacity: 1, translate: '0 0' }], { duration: 300, easing: 'ease-out' });
    if (Date.now() - a.t0 < 4000) V.anim = { kind: 'cast', t0: performance.now() + 250, dur: 900 };   // 剛開始：甩竿
  }
  function teardown() { if (!V) return; for (const e of V.els) e.remove(); V = null; mouse.down = false; }
  function setMin(on) { const a = A(); if (!a) return; a.min = on; PG.save(); teardown(); build(); }
  function end() {
    const a = A(); if (!a) return;
    const finish = () => { ANG().stop(PG.st); PG.save(); teardown(); PG.say(a.got.length ? `釣到 ${a.got.length} 條！` : '收竿～', 1600); };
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
  function jump(sp, from, to) {
    const f = el('img', 'ang-fx'), sz = 40;
    f.alt = ''; f.src = url(`sprites/fish/${sp}.png`); f.style.width = f.style.height = `${sz}px`;
    f.animate([
      { transform: `translate(${from[0] - sz / 2}px,${from[1] - sz / 2}px) rotate(-30deg) scale(.4)` },
      { transform: `translate(${(from[0] + to[0]) / 2 - sz / 2}px,${Math.min(from[1], to[1]) - 70}px) rotate(15deg) scale(1)`, offset: 0.5 },
      { transform: `translate(${to[0] - sz / 2}px,${to[1] - sz / 2}px) rotate(0) scale(.5)`, opacity: 0.2 },
    ], { duration: 800, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => f.remove()).catch(() => f.remove());
  }

  // ---------- 大魚：點浮標，按住收線 ----------
  function onPondDown(e) {
    const a = A();
    if (!a?.bite || e.button !== 0 || V.anim) return;
    e.preventDefault(); e.stopPropagation();
    if (!ANG().big(a.bite)) return reelCommon();
    mouse.down = true;
    if (V.R) return;
    const f = globalThis.WEBPET_FISH[a.bite.sp];
    const cmT = (a.bite.cm - f.cm[0]) / Math.max(1, f.cm[1] - f.cm[0]);
    V.R = { prog: 0.2, ten: 0.35, surge: 0, next: performance.now() + 600, low: 0, pull: f.pull * (0.85 + 0.3 * cmT) };
    V.msg.hidden = false; V.msgUntil = Infinity;
    V.msg.innerHTML = '<div class="bar ten"><span>拉力</span><b><em></em></b></div><div class="bar prog"><span>收線</span><b><em></em></b></div>';
    V.ten = V.msg.querySelector('.ten em'); V.prog = V.msg.querySelector('.prog em');
    addEventListener('pointerup', onUp, true); addEventListener('pointercancel', onUp, true);
    if (PG.spec?.cat || PG.spec?.fav === 'fish') PG.say('大魚！', 900);
  }
  function onUp() { mouse.down = false; }
  // 普通的魚：點一下就收竿，魚跟著線甩上來，再重新甩竿
  function reelCommon() {
    const sp = A().bite.sp, r = ANG().reel(PG.st, true, PG.hooks);
    PG.save();
    if (!r) return;
    V.lastGot = A().got.length;
    const f = globalThis.WEBPET_FISH[sp], rec = PG.st.derby?.sp === sp && PG.st.derby.best === r.fish.cm;
    V.anim = { kind: 'reel', t0: performance.now(), dur: 700, sp };
    say(`+ ${f.name} ${r.fish.cm} 公分${r.isNew ? '・新發現' : r.isBest ? '・最大紀錄' : ''}${rec ? '・大賽新紀錄' : ''}`, rec || r.isNew ? 4000 : 2600, rec || r.isNew);
    const fishy = PG.spec?.cat || PG.spec?.fav === 'fish';
    if (PG.me.mode === 'free' && Math.random() < 0.5) { PG.say(fishy ? '魚！' : '釣到了', 900); if (fishy && PG.has('happy')) PG.once('happy'); }
  }
  function stepReel(dt, now) {
    const R = V.R, sk = PG.st ? ST().skill(PG.st) : '', gear = PG.st?.gear || {};
    if (now > R.next) { R.surge = (0.16 + Math.random() * 0.12) * R.pull; R.next = now + (500 + Math.random() * 800) / R.pull; }
    const surge = R.surge * Math.min(1, dt * 6); R.surge -= surge;
    const strong = sk === 'pull' ? 0.75 : 1;               // 哈士奇：拉力漲得慢
    // 比舊版好收：上班時隨手拉一下也能成功，但一直按著不放還是會斷
    if (mouse.down) { R.prog += dt * 0.42 / Math.sqrt(R.pull); R.ten += (dt * (0.2 + 0.14 * R.pull) + surge * 0.5) * strong; }
    else { R.ten -= dt * 1.0; R.prog -= dt * 0.03 * R.pull; R.ten += surge * 0.25; }
    R.ten = Math.max(0, R.ten);
    R.low = R.ten < 0.06 && !mouse.down ? R.low + dt : 0;
    V.ten.style.width = `${Math.min(100, R.ten * 100)}%`;
    V.ten.className = R.ten > 0.78 ? 'high' : R.ten > 0.5 ? 'mid' : '';
    V.prog.style.width = `${Math.max(0, Math.min(100, R.prog * 100))}%`;
    if (R.ten >= 1) return reelEnd(false, '線斷了…');
    if (R.prog <= 0 || R.low > (gear.rod2 ? 3 : 2.2)) return reelEnd(false, '魚跑掉了');
    if (R.prog >= 1) reelEnd(true);
  }
  function reelEnd(ok, why) {
    removeEventListener('pointerup', onUp, true); removeEventListener('pointercancel', onUp, true);
    const sp = A()?.bite?.sp;
    V.R = null; mouse.down = false;
    const r = ANG().reel(PG.st, ok, PG.hooks);
    PG.save();
    V.msg.textContent = '';
    if (!r) { say(why, 2400); PG.say('可惜', 1200); V.anim = { kind: 'reel', t0: performance.now(), dur: 600 }; return; }
    if (!ok) PG.say('叼回來了！', 1400);
    const f = globalThis.WEBPET_FISH[sp], rare = globalThis.WEBPET_RARE[f.rare];
    const rec = PG.st.derby?.sp === sp && PG.st.derby.best === r.fish.cm;
    say(`${f.name} ${r.fish.cm} 公分　${rare.name}${r.isNew ? '・新發現' : r.isBest ? '・最大紀錄' : ''}${rec ? '・大賽新紀錄' : ''}`, 5000, true);
    V.lastGot = A().got.length;
    V.anim = { kind: 'reel', t0: performance.now(), dur: 800, sp };
    PG.hearts(3); PG.love(2);
    if (ok) PG.say(PG.spec?.cat || PG.spec?.fav === 'fish' ? '魚！' : '好厲害！', 1400);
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
      V.chip.classList.toggle('hot', !!a.bite);
      const html = `<img src="${url('sprites/items/bobber.png')}" alt="">${a.bite ? '<b>!</b>' : ''}<span>${a.got.length}/${CAP}</span>`;
      if (V.chip.dataset.h !== html) { V.chip.innerHTML = html; V.chip.dataset.h = html; V.chip.title = a.bite ? '上鉤了！' : '釣魚中（點一下展開）'; }
      const r = V.chip.getBoundingClientRect();
      V.chip.style.transform = `translate(${VW() - r.width - 16}px, ${PG.floorY(VW() - r.width / 2 - 16) - r.height - 12}px)`;
      return;
    }
    const R = rect();
    V.pond.style.width = `${R.w}px`; V.pond.style.height = `${R.h}px`;
    V.pond.style.transform = `translate(${R.x}px,${R.y}px)`;
    V.pond.classList.toggle('biting', !!a.bite);
    // 浮標：平常輕輕晃，大魚咬的時候一直往下拉
    const [wx, wy] = waterAt(R, 0.38, 0.5), bs = Math.round(R.k * 9);
    const t = now / 1000, bite = !!a.bite && !V.anim;
    // 甩竿／收竿的動畫：竿尖往後再往前，浮標沿著弧線飛
    const an = V.anim, p = an ? Math.max(0, Math.min(1, (now - an.t0) / an.dur)) : 1;
    const tip0 = [R.x + R.w * 0.34, R.y - R.h * 0.18];
    let tipD = [0, 0], bobP = null, sagK = 1;
    if (an) {
      const ease = (x) => x * x * (3 - 2 * x), lift = R.h * 0.25;
      if (an.kind === 'cast') {
        if (p < 0.3) { const q = ease(p / 0.3); tipD = [-R.w * 0.12 * q, -lift * q]; bobP = 'tip'; }
        else {
          const q = (p - 0.3) / 0.7, back = 1 - ease(Math.min(1, q * 2.5));
          tipD = [-R.w * 0.12 * back + Math.sin(Math.min(1, q * 2) * Math.PI) * R.w * 0.03, -lift * back];
          bobP = [null, q];
        }
        if (p >= 1 && !an.splash) { an.splash = 1; ripple(wx, wy, 1.6); }
      } else {   // reel／end：竿尖抬起來，浮標拉回竿尖
        const q = ease(p);
        tipD = [-R.w * 0.06 * Math.sin(p * Math.PI), -lift * Math.sin(Math.min(1, p * 1.4) * Math.PI / 2)];
        bobP = [q, null];
        if (an.kind === 'reel' && an.sp && p > 0.15 && !an.jumped) { an.jumped = 1; jump(an.sp, [wx, wy], V.creelAt()); ripple(wx, wy, 1.8); }
      }
      sagK = 0;
    }
    const tipA = [tip0[0] + tipD[0], tip0[1] + tipD[1]];
    let bx = wx, by0 = wy;
    if (bobP === 'tip') { bx = tipA[0]; by0 = tipA[1] + bs; }
    else if (bobP && bobP[1] != null) { const q = bobP[1]; bx = tipA[0] + (wx - tipA[0]) * q; by0 = tipA[1] + bs + (wy - tipA[1] - bs) * q - Math.sin(q * Math.PI) * R.h * 0.5; }
    else if (bobP) { const q = bobP[0]; bx = wx + (tipA[0] - wx) * q; by0 = wy + (tipA[1] + bs - wy) * q - Math.sin(q * Math.PI) * R.h * 0.3; }
    if (an && p >= 1) {
      V.anim = null;
      if (an.kind === 'end') { an.done(); return; }
      if (an.kind === 'reel' && A()) V.anim = { kind: 'cast', t0: now + 300, dur: 900 };   // 再甩一竿
    }
    const dy = bite ? (Math.sin(t * 9) > 0.2 ? bs * 0.35 : 0) : an ? 0 : Math.round(Math.sin(t * 2.2) * 1.5);
    const by = by0 + dy;
    V.bobAt = [wx, wy];
    V.bob.style.width = V.bob.style.height = `${bs}px`;
    V.bob.style.transform = `translate(${bx - bs / 2}px,${by - bs * 0.7}px)`;
    if (bite && Math.random() < dt * 2) ripple(bx, by0, 1);
    V.bang.hidden = !bite || !!V.R;
    if (bite) V.bang.style.transform = `translate(${bx - 6}px,${by0 - bs * 2 - Math.abs(Math.sin(t * 6)) * 6}px)`;
    // 竿子插在左邊岸上，竿尖伸到水面上
    // 握把（30×31 斜放）插在左邊岸上，竿身從握把上端接出去
    const gs = Math.round(30 * R.k * 0.6), g0 = [R.x + R.w * 0.03, R.y + R.h * 0.72];
    V.grip.style.width = V.grip.style.height = `${gs}px`;
    V.grip.style.transform = `translate(${g0[0] - gs * 0.12}px,${g0[1] - gs * 0.88}px)`;
    const base = [g0[0] - gs * 0.12 + gs * 0.86, g0[1] - gs * 0.88 + gs * 0.14], bend = V.R ? 8 + V.R.ten * 20 : bite ? 6 : 0;
    const tip = [tipA[0], tipA[1] + bend];
    const mid = [(base[0] + tip[0]) / 2 + bend * 0.2, (base[1] + tip[1]) / 2 - 6];
    const pole = `M${base[0]},${base[1]} Q${mid[0]},${mid[1]} ${tip[0]},${tip[1]}`;
    const po = V.svg.querySelector('.po'), pi = V.svg.querySelector('.pi');
    po.setAttribute('d', pole); pi.setAttribute('d', pole);
    po.setAttribute('stroke-width', Math.max(4, R.k * 1.6)); pi.setAttribute('stroke-width', Math.max(2, R.k * 0.8));
    const sag = V.R || bite ? 0 : 18 * sagK;
    V.svg.querySelector('.ln').setAttribute('d', `M${tip[0]},${tip[1]} Q${(tip[0] + bx) / 2},${Math.max(tip[1], by - bs * 0.5) + sag} ${bx},${by - bs * 0.5}`);
    // 魚影慢慢游；大魚咬的時候一條靠到浮標下面
    V.sh.forEach((s, i) => {
      if (bite && i === 0) { s.u += (0.38 - s.u) * dt * 3; s.v += (0.55 - s.v) * dt * 3; }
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
    const tw = Math.max(R.w, 240), msgOn = !V.msg.hidden, key = `${tw}|${R.y}|${msgOn}|${V.R ? 1 : 0}|${V.head}`;
    if (V.tagKey !== key) {
      V.tagKey = key;
      V.tag.style.minWidth = `${tw}px`;   // 內容比較長時可以再寬一點，量實際寬度靠右對齊
      V.tag.style.transform = `translate(${VW() - V.tag.offsetWidth - 16}px,${R.y - V.tag.offsetHeight - R.h * 0.2}px)`;
    }
    V.tag.classList.toggle('hot', bite);
    const isFull = ANG().full(a);
    const head = `${R.P.name}|${a.got.length}|${isFull}|${ANG().mins(a)}`;
    if (V.head !== head) {
      V.head = head;
      V.tag.querySelector('.where').textContent = R.P.name;
      V.tag.querySelector('.creel').innerHTML = a.got.slice(-6).map((f) => `<img src="${url(`sprites/fish/${f.sp}.png`)}" alt="" title="${globalThis.WEBPET_FISH[f.sp].name} ${f.cm} 公分">`).join('');
      const n = V.tag.querySelector('.n'); n.textContent = isFull ? '滿了・繼續' : `${a.got.length}/${CAP}`; n.classList.toggle('full', isFull); n.title = isFull ? '魚都在水桶裡了' : '';
      const m = ANG().mins(a); V.tag.querySelector('.t').textContent = m < 60 ? `${m} 分` : `${Math.floor(m / 60)} 小時 ${m % 60} 分`;
    }
    // 自己上鉤的：魚跳進魚簍
    if (a.got.length > V.lastGot && !V.anim) {
      const f = a.got[a.got.length - 1], spec = globalThis.WEBPET_FISH[f.sp];
      jump(f.sp, [bx, by0], V.creelAt()); ripple(bx, by0, 1.4);
      const rec = PG.st.derby?.sp === f.sp && PG.st.derby.best === f.cm;
      if (!V.R) say(`+ ${spec.name} ${f.cm} 公分${rec ? '・大賽新紀錄' : ''}`, rec ? 4000 : 2600, rec);
      // 坐在池塘邊的寵物看到魚上來：愛吃魚的會很興奮
      const nearby = Math.abs(PG.me.x - (V.R ? 0 : rect().x)) < PG.W() * 2 && PG.me.mode === 'free' && !PG.st.owned[PG.st.active]?.sleeping && PG.st.pomo?.mode !== 'focus';   // 專心時不吵
      if (nearby && Math.random() < 0.5) { const fishy = PG.spec?.cat || PG.spec?.fav === 'fish'; PG.say(fishy ? '魚！' : rec ? '好大！' : '釣到了', 900); if (fishy && PG.has('happy')) PG.once('happy'); }
    }
    V.lastGot = a.got.length;
    if (V.R) stepReel(dt, now);
    else if (bite) {
      const isBig = ANG().big(a.bite), lt = isBig ? `${left}` : left > 60 ? `${Math.ceil(left / 60)} 分` : `${left} 秒`;
      V.msg.hidden = false; V.msg.classList.add('hot'); V.msg.textContent = `${isBig ? '大魚上鉤了！按住浮標收線' : '上鉤了！點浮標收竿'}　${lt}`; V.msgUntil = performance.now() + 500;
    }
    else if (performance.now() > V.msgUntil) V.msg.hidden = true;
  }
  // 魚簍在牌子上的位置
  function creelAt() { const r = V.tag.querySelector('.creel').getBoundingClientRect(); return [r.left + Math.min(r.width, 6 * 21) - 10, r.top + r.height / 2]; }

  let raf = 0, lastDraw = 0;
  function loop(now) {
    raf = 0;
    // 平常只是浮標輕輕晃：20fps 就夠；大魚咬或收線時全速
    const calm = !A()?.bite && !V?.R && !V?.anim;
    if (!calm || now - lastDraw > 48) { lastDraw = now; try { frame(now); } catch (e) { console.warn('[webpet] angle', e); } }
    if (A()) raf = requestAnimationFrame(loop);
  }
  function wake() { if (!raf && A()) raf = requestAnimationFrame(loop); if (!A()) teardown(); }
  setInterval(wake, 1000);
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
