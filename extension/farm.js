// 網頁上的農場視窗：平常藏著，按右鍵選單「農場」或小視窗的「在網頁上打開」才出現。
// 跟小視窗的農場頁用同一份資料和邏輯（world.js 的 WEBPET_WORLD），只是畫在網頁上。
(() => {
  const PG = globalThis.WEBPET_PAGE, WD = globalThis.WEBPET_WORLD, TH = globalThis.WEBPET_THEME;
  if (!PG || !WD) return;
  const ITEMS = globalThis.WEBPET_ITEMS;
  const url = PG.url;
  const st = () => PG.st;
  let FM = null, pos = null;

  const style = document.createElement('style');
  style.textContent = `
    .fm { position: fixed; left: 0; top: 0; pointer-events: auto; width: 312px; display: grid; gap: 6px;
          border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 4px 0 rgba(51,48,90,.22));
          font: 11px/1.3 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-ink); user-select: none; padding: 0 2px 4px; }
    .fm-head { display: flex; align-items: center; gap: 6px; padding: 2px 2px 0 4px; cursor: grab; }
    .fm-head b { font-size: 22px; font-weight: 400; }
    .fm-head small { color: var(--wp-goldDeep); }
    .fm-head .sp { flex: 1; }
    .fm-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
    .fm-plot { position: relative; height: 66px; border: 0; padding: 0 0 3px; cursor: pointer; display: grid; justify-items: center; align-content: end;
               background: #C9A27A; box-shadow: inset 0 -5px 0 #B08560, inset 0 0 0 2px #9C7550; font: inherit; color: #fff; }
    .fm-plot.wet { background: #8E6A4C; box-shadow: inset 0 -5px 0 #765639, inset 0 0 0 2px #654A31; }
    .fm-plot:hover, .fm-plot:focus-visible { outline: 2px solid var(--wp-pink); outline-offset: 1px; }
    .fm-plot img { width: 32px; height: 32px; object-fit: contain; image-rendering: pixelated; margin-bottom: 2px; }
    .fm-plot img.s1 { width: 18px; height: 18px; } .fm-plot img.s2 { width: 26px; height: 26px; }
    .fm-plot small { font-size: 11px; text-shadow: 0 1px 0 rgba(0,0,0,.35); }
    .fm-plot .tag { position: absolute; top: 2px; right: 2px; padding: 1px 3px 0; font-size: 11px; }
    .fm-plot .tag.dry { background: var(--wp-warn); } .fm-plot .tag.ready { background: var(--wp-mint); }
    .fm-plot .tag.fert { left: 2px; right: auto; background: var(--wp-goldDeep); }
    .fm-seeds { display: flex; flex-wrap: wrap; gap: 3px; }
    .fm [hidden] { display: none !important; }
    .fm-seeds button { all: unset; display: flex; align-items: center; gap: 2px; padding: 1px 6px 1px 1px; background: var(--wp-paper); cursor: pointer; box-shadow: inset 0 0 0 2px var(--wp-line); }
    .fm-seeds button:hover { box-shadow: inset 0 0 0 2px var(--wp-pink); }
    .fm-seeds img { width: 20px; height: 20px; image-rendering: pixelated; }
    .fm-tip { color: var(--wp-sub); font: 11.5px/1.4 var(--wp-sans); padding: 0 2px; }
    .fm-x { display: grid; place-items: center; width: 24px; height: 24px; border: 0; padding: 0; cursor: pointer; background: var(--wp-well); color: var(--wp-sub); }
    .fm-x:hover { background: var(--wp-pinkSoft); color: var(--wp-pinkDeep); }
    .fm-x .ic { width: 12px; height: 12px; }
    .fm-btn { all: unset; display: flex; align-items: center; gap: 3px; height: 24px; padding: 0 6px; cursor: pointer; background: var(--wp-paper); box-shadow: inset 0 0 0 2px var(--wp-line); }
    .fm-btn:hover { box-shadow: inset 0 0 0 2px var(--wp-pink); }
  `;
  PG.root.appendChild(style);

  const fmtLeft = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}時${m % 60}分` : `${m}分`; };

  function open() {
    if (!st()) return;
    PG.closeMenu(); PG.dropHand();
    if (FM) return;
    const box = document.createElement('div');
    box.className = 'fm';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '農場');
    box.innerHTML = `<div class="fm-head"><b>農場</b><small class="lv"></small><span class="sp"></span>
        <button class="fm-btn water-all" hidden>全部澆水</button>
        <button class="fm-x" aria-label="關閉農場（Esc）"><i class="ic" style='--ic:${TH.icon('x')}'></i></button></div>
      <div class="fm-grid"></div><div class="fm-seeds" hidden></div>
      <div class="fm-tip">點空田種，點乾的田澆水，長好了點一下收成。</div>`;
    PG.layer.appendChild(box);
    const me = PG.me;
    const x = pos ? pos[0] : Math.round(me.x < innerWidth / 2 ? innerWidth - 340 : 24);
    const y = pos ? pos[1] : Math.round(innerHeight - 300 - PG.W() * 0.3);
    FM = { box, x, y, pick: null, timer: setInterval(draw, 20000) };
    place();
    box.animate([{ opacity: 0, translate: '0 30px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    const head = box.querySelector('.fm-head');
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const ox = e.clientX - FM.x, oy = e.clientY - FM.y;
      head.setPointerCapture(e.pointerId);
      const mv = (ev) => { FM.x = ev.clientX - ox; FM.y = ev.clientY - oy; place(); };
      const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); pos = [FM.x, FM.y]; };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
    });
    box.querySelector('.fm-x').addEventListener('click', close);
    box.querySelector('.water-all').addEventListener('click', () => { const n = WD.water(st()); PG.save(); draw(); PG.toast(n ? `澆了 ${n} 塊田` : '沒有種東西的田'); });
    for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel']) box.addEventListener(t, (e) => e.stopPropagation());
    addEventListener('keydown', onKey, true);
    draw();
    // 寵物走過來看
    if (PG.free() && !PG.me.surface) PG.walkTo(Math.max(PG.W(), Math.min(innerWidth - PG.W(), FM.x + 156)), () => PG.doSit(20));
  }
  function close() {
    if (!FM) return;
    removeEventListener('keydown', onKey, true);
    clearInterval(FM.timer);
    const b = FM.box; FM = null;
    b.animate([{ opacity: 1 }, { opacity: 0, translate: '0 24px' }], { duration: 200, fill: 'forwards' }).finished.then(() => b.remove()).catch(() => b.remove());
  }
  function onKey(e) { if (e.key === 'Escape' && FM) { e.stopPropagation(); if (FM.pick != null) { FM.pick = null; draw(); } else close(); } }
  function place() {
    const r = FM.box.getBoundingClientRect();
    FM.x = Math.max(4, Math.min(innerWidth - (r.width || 324) - 4, FM.x));
    FM.y = Math.max(4, Math.min(innerHeight - (r.height || 260) - 4, FM.y));
    FM.box.style.transform = `translate(${FM.x}px, ${FM.y}px)`;
  }
  function draw() {
    if (!FM) return;
    const s = st(), grid = FM.box.querySelector('.fm-grid');
    FM.box.querySelector('.lv').textContent = `牧場等級 ${WD.level(s)}`;
    FM.box.querySelector('.water-all').hidden = !s.gear?.can2;
    grid.innerHTML = '';
    s.farm.plots.forEach((_, i) => {
      const f = WD.plotInfo(s, i), b = document.createElement('button');
      b.className = 'fm-plot' + (f.wet ? ' wet' : '');
      if (f.empty) { b.innerHTML = '<small>空田</small>'; b.setAttribute('aria-label', `第 ${i + 1} 塊田，空的`); }
      else {
        const src = url(`sprites/items/${f.stage === 3 ? f.item : 'leaf'}.png`);
        b.innerHTML = `${f.fert ? '<span class="tag fert">肥</span>' : ''}${f.ready ? '<span class="tag ready">收成</span>' : !f.wet ? '<span class="tag dry">乾了</span>' : ''}<img class="s${f.stage}" src="${src}" alt=""><small>${f.ready ? ITEMS[f.item].name : !f.wet ? '要澆水' : fmtLeft(f.leftMs)}</small>`;
        b.setAttribute('aria-label', `第 ${i + 1} 塊田，${ITEMS[f.item].name}`);
      }
      b.addEventListener('click', () => act(i));
      grid.appendChild(b);
    });
    const seeds = FM.box.querySelector('.fm-seeds');
    seeds.hidden = FM.pick == null;
    if (FM.pick != null) {
      const list = Object.keys(s.inv).filter((k) => s.inv[k] > 0 && ITEMS[k]?.kind === 'seed');
      seeds.innerHTML = list.length ? '' : '<span class="fm-tip">沒有種子，小視窗的市集買得到。</span>';
      for (const k of list) {
        const b = document.createElement('button');
        b.innerHTML = `<img src="${url(`sprites/items/${k}.png`)}" alt="">${ITEMS[k].name.replace('種子', '')} ×${s.inv[k]}`;
        b.addEventListener('click', () => { if (WD.plant(s, FM.pick, k)) { FM.pick = null; PG.save(); draw(); PG.say('要記得澆水喔', 1400); } });
        seeds.appendChild(b);
      }
    }
    requestAnimationFrame(place);
  }
  function act(i) {
    const s = st(), f = WD.plotInfo(s, i);
    if (f.empty) { FM.pick = i; return draw(); }
    if (f.ready) {
      const r = WD.harvest(s, i, PG.hooks); PG.save(); draw();
      PG.toast(`收成 ${ITEMS[r.item].name} ×${r.n}`); PG.hearts(1);
      if (PG.spec?.fav === r.item) PG.say('那是我最愛的！', 1600);
      return;
    }
    if (!f.wet) { WD.water(s, i); PG.save(); return draw(); }
    if (!f.fert && (s.inv.fertilizer || 0) > 0) { WD.fertilize(s, i); PG.save(); draw(); return PG.toast('撒了肥料，長快一半'); }
    PG.toast(`還要 ${fmtLeft(f.leftMs)}`);
  }

  chrome.runtime.onMessage.addListener((msg) => { if (msg?.type === 'farm') open(); });
  globalThis.WEBPET_FARM = { open, close, get isOpen() { return !!FM; } };
})();
