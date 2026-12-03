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
    .fm { position: fixed; left: 0; top: 0; pointer-events: auto; width: auto; display: grid; gap: 6px;
          border: 6px solid transparent; border-image: var(--wp-f-ink) 3 fill / 6px / 0 stretch; filter: drop-shadow(0 4px 0 rgba(51,48,90,.22));
          font: 11px/1.3 var(--wp-px); -webkit-font-smoothing: none; color: var(--wp-ink); user-select: none; padding: 0 2px 4px; }
    .fm-head { display: flex; align-items: center; gap: 6px; padding: 2px 2px 0 4px; cursor: grab; }
    .fm-head b { font-size: 22px; font-weight: 400; }
    .fm-head small { color: var(--wp-goldDeep); }
    .fm-head .sp { flex: 1; }
    .fm [hidden] { display: none !important; }
    .fm-x { display: grid; place-items: center; width: 24px; height: 24px; border: 0; padding: 0; cursor: pointer; background: var(--wp-well); color: var(--wp-sub); }
    .fm-x:hover { background: var(--wp-pinkSoft); color: var(--wp-pinkDeep); }
    .fm-x .ic { width: 12px; height: 12px; }
    .fm-btn { all: unset; display: flex; align-items: center; gap: 3px; height: 24px; padding: 0 6px; cursor: pointer; background: var(--wp-paper); box-shadow: inset 0 0 0 2px var(--wp-line); }
    .fm-btn:hover { box-shadow: inset 0 0 0 2px var(--wp-pink); }
  `;
  PG.root.appendChild(style);


  function open() {
    if (!st()) return;
    PG.closeMenu(); PG.dropHand();
    if (FM) return;
    const box = document.createElement('div');
    box.className = 'fm';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '農場');
    box.innerHTML = `<div class="fm-head"><b>農場</b><small class="lv"></small><span class="sp"></span>
        <button class="fm-x" aria-label="關閉農場（Esc）"><i class="ic" style='--ic:${TH.icon('x')}'></i></button></div>
      <div class="fm-body"></div>`;
    PG.layer.appendChild(box);
    const me = PG.me;
    const x = pos ? pos[0] : Math.round(me.x < innerWidth / 2 ? innerWidth - 390 : 24);
    const y = pos ? pos[1] : Math.round(innerHeight - 340 - PG.W() * 0.3);
    const scene = globalThis.WEBPET_FARMSCENE.mount(box.querySelector('.fm-body'), {
      url, st, world: WD, items: ITEMS, save: () => PG.save(), toast: (m) => PG.toast(m), hooks: PG.hooks, cssRoot: PG.root,
      onHarvest: (r) => { PG.hearts(1); if (PG.spec?.fav === r.item) PG.say('那是我最愛的！', 1600); },
    });
    FM = { box, x, y, scene, timer: setInterval(draw, 20000) };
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
    for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel']) box.addEventListener(t, (e) => e.stopPropagation());
    addEventListener('keydown', onKey, true);
    draw();
    // 寵物走過來看
    if (PG.free() && !PG.me.surface) PG.walkTo(Math.max(PG.W(), Math.min(innerWidth - PG.W(), FM.x + 180)), () => PG.doSit(20));
  }
  globalThis.WEBPET_LIFE?.onDie(() => close());   // 擴充功能更新：舊的牧場收掉
  function close() {
    if (!FM) return;
    removeEventListener('keydown', onKey, true);
    clearInterval(FM.timer); FM.scene.destroy();
    const b = FM.box; FM = null;
    b.animate([{ opacity: 1 }, { opacity: 0, translate: '0 24px' }], { duration: 200, fill: 'forwards' }).finished.then(() => b.remove()).catch(() => b.remove());
  }
  function onKey(e) { if (e.key === 'Escape' && FM) { e.stopPropagation(); close(); } }
  function place() {
    const w = FM.box.offsetWidth || 380, h = FM.box.offsetHeight || 340;
    const k = Math.min(1, (innerWidth - 8) / w, (innerHeight - 8) / h);   // 視窗太窄就整個縮小，不要被切掉
    FM.x = Math.max(4, Math.min(innerWidth - w * k - 4, FM.x));
    FM.y = Math.max(4, Math.min(innerHeight - h * k - 4, FM.y));
    FM.box.style.transformOrigin = '0 0';
    FM.box.style.transform = `translate(${FM.x}px, ${FM.y}px)${k < 1 ? ` scale(${k.toFixed(3)})` : ''}`;
  }
  function draw() {
    if (!FM) return;
    FM.box.querySelector('.lv').textContent = `牧場等級 ${WD.level(st())}`;
    FM.scene.sync();
    requestAnimationFrame(place);
  }

  // 小視窗傳來的「farm」由 pet.js 接（這支是用到才載入的）
  globalThis.WEBPET_FARM = { open, close, get isOpen() { return !!FM; } };
})();
