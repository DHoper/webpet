// 農場畫面：小視窗和網頁上的農場視窗共用。
// 視角：站在田邊往前看的低仰角（跟網頁底部走來走去的寵物同一個側面世界）。
// 田是一條條隆起的「畝」，後排小、前排大，作物從畝頂長出來，前面的畝蓋住後面作物的根部。
// 操作：上方工具列選工具（自動、澆水、種子、肥料），在田上按住拖過去可以一次處理好幾塊。
(() => {
  const L = 176, H = 130, SCALE = 2;           // 邏輯像素，畫到畫面上放大兩倍
  // 每排的位置：0 是最前排。top 是畝頂的 y，w 是整排寬，th 畝頂厚，sh 畝前坡高
  const ROWS = [
    { top: 106, w: 168, th: 9, sh: 6 },
    { top: 79, w: 150, th: 8, sh: 5 },
    { top: 54, w: 132, th: 7, sh: 4 },
  ];
  const GAP = 4, PER = 4;
  const SINK = { carrot_2: 6 };                // 紅蘿蔔埋進土裡，只露出頭
  const PLANTS = 2;                            // 一塊田種一排兩株
  const SOIL = {
    dry: { top: '#D2A274', hi: '#DFB487', line: '#BC8B5E', slope: '#A9754B', dark: '#865A38' },
    wet: { top: '#8E6446', hi: '#A07352', line: '#7A5339', slope: '#6E4A31', dark: '#523521' },
  };
  const FURROW = '#946A47', FURROW_D = '#7D5839', OUT = '#3E272B';   // OUT：描邊色，跟 PixelLab 素材的深色輪廓一樣

  function rect(i) {
    const r = ROWS[Math.floor(i / PER)], c = i % PER;
    const sw = Math.floor((r.w - GAP * (PER - 1)) / PER);
    const x0 = Math.round(L / 2 - r.w / 2) + c * (sw + GAP);
    return { x: x0, y: r.top, w: sw, th: r.th, sh: r.sh, row: Math.floor(i / PER) };
  }

  const CSS = `
    .fs { position: relative; display: grid; gap: 6px; font: 11px/1.3 var(--wp-px); color: var(--wp-ink); -webkit-font-smoothing: none; }
    .fs [hidden] { display: none !important; }
    .fs-tools { display: flex; align-items: center; gap: 4px; height: 28px; }
    .fs-tool { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 3px; height: 28px; padding: 0 5px 0 2px; cursor: pointer;
               background: var(--wp-paper); box-shadow: inset 0 0 0 2px var(--wp-line); color: var(--wp-ink); white-space: nowrap; }
    .fs-tool img { width: 22px; height: 22px; image-rendering: pixelated; }
    .fs-tool:hover { box-shadow: inset 0 0 0 2px var(--wp-pink); }
    .fs-tool:focus-visible { outline: 2px solid var(--wp-pink); outline-offset: 1px; }
    .fs-tool[aria-pressed="true"] { background: var(--wp-goldSoft); box-shadow: inset 0 0 0 2px var(--wp-goldDeep); }
    .fs-tool:disabled { opacity: .45; cursor: default; }
    .fs-tool small { font: inherit; color: var(--wp-sub); }
    .fs-tool .k { font-size: 11px; }
    .fs-sp { flex: 1; }
    .fs-go { background: var(--wp-mintSoft); box-shadow: inset 0 0 0 2px var(--wp-mint); }
    .fs-go.water { background: var(--wp-skySoft); box-shadow: inset 0 0 0 2px var(--wp-sky); }
    /* 種子清單浮在田上面，打開關掉都不會把下面的東西推來推去 */
    .fs-seeds { position: absolute; left: 0; right: 0; top: 34px; z-index: 3; display: flex; flex-wrap: wrap; gap: 3px; padding: 4px; background: var(--wp-well); box-shadow: 0 3px 0 rgba(51,48,90,.18); }
    .fs-seeds .fs-tool { height: 26px; }
    .fs-seeds .none { color: var(--wp-sub); font: 11.5px/1.4 var(--wp-sans); padding: 2px; }
    .fs-seeds .go-shop { border: 0; cursor: pointer; font: 11px/1 var(--wp-px); padding: 5px 8px 3px; background: var(--wp-ink); color: var(--wp-paper); margin-left: 6px; }
    .fs-stage { position: relative; width: ${L * SCALE}px; height: ${H * SCALE}px; margin: 0 auto; touch-action: none; }
    .fs-stage canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; cursor: pointer; }
    .fs-stage .hit { position: absolute; border: 0; padding: 0; margin: 0; background: transparent; pointer-events: none; }
    .fs-stage .hit:focus-visible { outline: 2px solid var(--wp-pink); outline-offset: 0; }
    .fs-status { height: 16px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-align: center; color: var(--wp-sub); font: 11px/1.4 var(--wp-px); }
    .fs-status b { color: var(--wp-ink); font-weight: 400; }
  `;

  function mount(host, o) {
    // o: { url, st(), world, items, save(), toast(msg), hooks, onChange(), cssRoot }
    const WD = o.world, ITEMS = o.items;
    const root = o.cssRoot || document.head;
    if (!root.querySelector?.('style[data-fs]')) { const s = document.createElement('style'); s.dataset.fs = ''; s.textContent = CSS; root.appendChild(s); }

    host.innerHTML = `<div class="fs">
      <div class="fs-tools" role="toolbar" aria-label="農具">
        <button class="fs-tool" data-tool="auto" aria-pressed="true" title="點哪塊田就做那塊田需要的事"><img alt="" data-img="sprites/items/hoe.png">自動</button>
        <button class="fs-tool" data-tool="water" aria-pressed="false"><img alt="" data-img="sprites/items/can.png">澆水</button>
        <button class="fs-tool seedbtn" data-tool="seed" aria-pressed="false" aria-haspopup="true"><img alt="" class="seedimg">種子 <small class="k seedn"></small></button>
        <button class="fs-tool" data-tool="fert" aria-pressed="false"><img alt="" data-img="sprites/items/fertilizer.png">肥料 <small class="k fertn"></small></button>
        <span class="fs-sp"></span>
        <button class="fs-tool fs-go water" data-go="water" hidden></button>
        <button class="fs-tool fs-go" data-go="harvest" hidden></button>
      </div>
      <div class="fs-seeds" hidden></div>
      <div class="fs-stage"><canvas width="${L}" height="${H}" aria-hidden="true"></canvas></div>
      <div class="fs-status" aria-live="polite"></div>
    </div>`;
    const $ = (s) => host.querySelector(s);
    for (const im of host.querySelectorAll('[data-img]')) im.src = o.url(im.dataset.img);
    const cv = $('canvas'), g = cv.getContext('2d'), stage = $('.fs-stage');
    g.imageSmoothingEnabled = false;

    // ---------- 圖 ----------
    const IMG = {};
    const img = (k) => {
      if (!IMG[k]) { const i = new Image(); i.src = o.url(k); i.onload = () => { dirty = true; }; IMG[k] = i; }
      return IMG[k].complete && IMG[k].naturalWidth ? IMG[k] : null;
    };
    const cropKey = (f) => (f.ready ? `${f.crop}_2` : f.t >= 0.5 ? `${f.crop}_1` : null);   // 0.15–0.5 是手畫的小芽

    // ---------- 狀態 ----------
    let tool = 'auto', seed = null, hover = -1, dirty = true, alive = true, raf = 0;
    const fx = [];          // 粒子：{ x, y, vx, vy, life, max, c, kind }
    const pops = [];        // 收成飛起來的作物：{ k, x, y, t }
    const squash = {};      // 剛種下/收成的田晃一下：i -> 開始時間
    const clouds = [{ x: 40, y: 4, w: 14 }, { x: 130, y: 9, w: 10 }];
    let fly = { x: 40, y: 30, t: 0 };

    const st = () => o.st();
    const seedsHave = () => Object.keys(st().inv).filter((k) => st().inv[k] > 0 && ITEMS[k]?.kind === 'seed');

    // ---------- 工具列 ----------
    function setTool(t) {
      tool = t;
      for (const b of host.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
      if (t !== 'seed') $('.fs-seeds').hidden = true;
      dirty = true;
    }
    for (const b of host.querySelectorAll('[data-tool]')) b.addEventListener('click', () => {
      const t = b.dataset.tool;
      if (t === 'seed') { renderSeeds(); $('.fs-seeds').hidden = !$('.fs-seeds').hidden && tool === 'seed'; setTool('seed'); if (!seed) $('.fs-seeds').hidden = false; return; }
      setTool(t);
    });
    function renderSeeds() {
      const box = $('.fs-seeds'), list = seedsHave();
      box.innerHTML = list.length ? '' : `<span class="none">沒有種子</span>${o.goShop ? '<button class="go-shop">去商店買</button>' : ''}`;
      box.querySelector('.go-shop')?.addEventListener('click', () => o.goShop());
      for (const k of list) {
        const b = document.createElement('button');
        b.className = 'fs-tool'; b.setAttribute('aria-pressed', String(k === seed));
        b.innerHTML = `<img alt="" src="${o.url(`sprites/items/${k}.png`)}">${ITEMS[k].name.replace('種子', '')} <small class="k">${st().inv[k]}</small>`;
        b.addEventListener('click', () => { seed = k; box.hidden = true; setTool('seed'); sync(); });
        box.appendChild(b);
      }
    }
    for (const b of host.querySelectorAll('[data-go]')) b.addEventListener('click', () => {
      const s = st(), n = s.farm.plots.length;
      if (b.dataset.go === 'harvest') {
        const got = {};
        for (let i = 0; i < n; i++) if (WD.plotInfo(s, i).ready) { const r = doHarvest(i, true); if (r) got[r.item] = (got[r.item] || 0) + r.n; }
        o.toast?.(Object.keys(got).length ? `收成 ${Object.entries(got).map(([k, v]) => `${ITEMS[k].name} ×${v}`).join('、')}` : '還沒有長好的');
      } else {
        let k = 0, planted = 0;
        for (let i = 0; i < n; i++) { const f = WD.plotInfo(s, i); if (!f.empty) planted++; if (!f.empty && !f.wet) { splash(i); k++; } }
        if (!k) { o.toast?.(planted ? '都澆過了' : '還沒種東西'); return; }
        WD.water(s, 0);
      }
      commit();
    });

    // ---------- 動作 ----------
    const cx = (i) => { const r = rect(i); return r.x + r.w / 2; };
    function particles(i, n, mk) { for (let k = 0; k < n; k++) fx.push(mk(rect(i), k)); }
    function splash(i) {
      particles(i, 14, (r) => ({ kind: 'drop', x: r.x + 2 + Math.random() * (r.w - 4), y: r.y - 26 - Math.random() * 12, vx: 0, vy: 1.6 + Math.random(), life: 0, max: 30, c: '#7EC3F2', floor: r.y + 2 + Math.random() * (r.th - 3) }));
    }
    function dust(i, c = '#E8C79E') {
      particles(i, 8, (r) => ({ kind: 'dot', x: cx(i) + (Math.random() - .5) * 8, y: r.y + r.th / 2, vx: (Math.random() - .5) * 1.4, vy: -Math.random() * 1.2, life: 0, max: 18, c }));
    }
    function sprinkle(i) {
      particles(i, 12, (r) => ({ kind: 'dot', x: r.x + 3 + Math.random() * (r.w - 6), y: r.y - 14 - Math.random() * 6, vx: 0, vy: 0.9 + Math.random() * .5, life: 0, max: 24, c: '#F4F0E4', floor: r.y + 1 + Math.random() * (r.th - 2) }));
    }
    function doHarvest(i, quiet) {
      const s = st(), f = WD.plotInfo(s, i);
      const k = cropKey(f);
      const r = WD.harvest(s, i, o.hooks);
      if (!r) return null;
      pops.push({ k, item: r.item, n: r.n, x: cx(i), y: rect(i).y + rect(i).th - 2, t: performance.now() });
      squash[i] = performance.now(); dust(i, '#C9E89A');
      if (!quiet) o.toast?.(`收成 ${ITEMS[r.item].name} ×${r.n}${r.cared ? '（照顧得好 +1）' : ''}${r.again ? '，會再長' : ''}`);
      o.onHarvest?.(r);
      return r;
    }
    // 對一塊田用目前的工具。回傳有沒有做事
    function apply(i, dragging) {
      const s = st();
      if (i >= s.farm.plots.length) {
        if (dragging || i !== s.farm.plots.length) return false;
        const r = WD.buyPlot(s, o.hooks);
        if (!r.ok) { o.toast?.(r.why); return false; }
        squash[i] = performance.now(); dust(i); o.toast?.(`開墾了一塊新田　-${r.cost} 小魚乾`);
        return true;
      }
      const f = WD.plotInfo(s, i);
      const t = tool === 'auto' ? (f.empty ? 'seed' : f.ready ? 'harvest' : !f.wet ? 'water' : null) : tool;
      if (t === 'harvest' && f.ready) return !!doHarvest(i);
      if (t === 'water') {
        if (f.empty) return false;
        if (f.wet && tool === 'water') { if (!dragging) o.toast?.('還是濕的'); return false; }
        WD.water(s, i); splash(i); return true;
      }
      if (t === 'seed') {
        if (!f.empty) return false;
        if (!seed || !(s.inv[seed] > 0)) {
          seed = seedsHave()[0] || null;
          if (!seed) { if (!dragging) { renderSeeds(); $('.fs-seeds').hidden = false; o.toast?.(o.goShop ? '沒有種子，商店有賣' : '沒有種子，打開小視窗去商店買'); } return false; }
        }
        if (!WD.plant(s, i, seed)) return false;
        squash[i] = performance.now(); dust(i);
        if (!(s.inv[seed] > 0)) seed = seedsHave()[0] || null;
        return true;
      }
      if (t === 'fert') {
        if (f.empty || f.fert || f.ready) return false;
        if (!(s.inv.fertilizer > 0)) { if (!dragging) o.toast?.('沒有肥料了，掃便便會有'); return false; }
        WD.fertilize(s, i); sprinkle(i); return true;
      }
      if (!dragging && !f.empty && !f.ready) o.toast?.(`${ITEMS[f.item].name} ${f.step}/${f.steps}：${f.wet ? `這階段還要 ${fmtLeft(f.leftMs)}` : '要澆水'}`);
      return false;
    }
    function commit() { o.save(); sync(); o.onChange?.(); dirty = true; }

    // ---------- 點擊、拖曳 ----------
    function plotAt(ev) {
      const b = cv.getBoundingClientRect();
      const x = ((ev.clientX - b.left) / b.width) * L, y = ((ev.clientY - b.top) / b.height) * H;
      for (let row = 0; row < ROWS.length; row++) for (let c = 0; c < PER; c++) {   // 前排優先
        const i = row * PER + c, r = rect(i);
        if (x >= r.x - 1 && x <= r.x + r.w + 1 && y >= r.y - 14 && y <= r.y + r.th + r.sh + 1) return i;
      }
      return -1;
    }
    let drag = null;
    cv.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const i = plotAt(e);
      cv.setPointerCapture(e.pointerId);
      drag = { done: new Set([i]), any: i >= 0 && apply(i, false) };   // 從田外面開始拖也算
    });
    cv.addEventListener('pointermove', (e) => {
      const i = plotAt(e);
      if (i !== hover) { hover = i; dirty = true; status(); }
      if (drag && i >= 0 && !drag.done.has(i)) { drag.done.add(i); if (apply(i, true)) drag.any = true; }
    });
    const end = () => { if (drag?.any) commit(); drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => { if (!drag) { hover = -1; dirty = true; status(); } });

    // 鍵盤：每塊田一個看不見的按鈕
    const hits = [];
    for (let i = 0; i < ROWS.length * PER; i++) {
      const r = rect(i), b = document.createElement('button');
      b.className = 'hit';
      Object.assign(b.style, { left: `${r.x * SCALE}px`, top: `${(r.y - 12) * SCALE}px`, width: `${r.w * SCALE}px`, height: `${(r.th + r.sh + 12) * SCALE}px` });
      b.addEventListener('focus', () => { hover = i; dirty = true; status(); });
      b.addEventListener('blur', () => { if (hover === i) { hover = -1; dirty = true; status(); } });
      b.addEventListener('click', () => { if (apply(i, false)) commit(); });
      stage.appendChild(b); hits.push(b);
    }

    // ---------- 文字 ----------
    const fmtLeft = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分`; };
    function plotLabel(i) {
      const s = st(), n = s.farm.plots.length;
      if (i >= n) {
        if (i !== n) return '還沒開墾';
        const ps = WD.plotState(s);
        if (ps.lock) return `鎖著，${ps.lock.why}`;
        return `開墾這塊田 ${ps.cost} 小魚乾${ps.poor ? `，小魚乾還不夠（有 ${s.coins || 0}）` : ''}`;
      }
      const f = WD.plotInfo(s, i);
      if (f.empty) return '空田';
      const nm = ITEMS[f.item].name;
      if (f.ready) return `${nm}，可以收成${f.cared ? '（照顧得好，多收一個）' : ''}`;
      return `${nm} ${f.step}/${f.steps}，${f.wet ? `這階段還要 ${fmtLeft(f.leftMs)}` : '土乾了，澆水長下一階段'}${f.fert ? '，有施肥' : ''}${f.picksLeft ? `，還能再收 ${f.picksLeft} 次` : ''}`;
    }
    function status() {
      const el = $('.fs-status');
      if (hover < 0) { el.textContent = ''; return; }
      const [a, ...b] = plotLabel(hover).split('，');
      el.innerHTML = `<b>${a}</b>${b.length ? `　${b.join('，')}` : ''}`;
    }
    function sync() {
      const s = st(), n = s.farm.plots.length;
      if (seed && !(s.inv[seed] > 0)) seed = null;
      const si = $('.seedimg');
      si.src = o.url(`sprites/items/${seed || 'seeds'}.png`);
      $('.seedn').textContent = seed ? s.inv[seed] : seedsHave().reduce((a, k) => a + s.inv[k], 0) || '';
      $('.fertn').textContent = s.inv.fertilizer || 0;
      let ready = 0, dry = 0, first = null;
      for (let i = 0; i < n; i++) { const f = WD.plotInfo(s, i); if (f.ready) { ready++; first = first || f.item; } else if (!f.empty && !f.wet) dry++; }
      const hb = $('[data-go="harvest"]'), wb = $('[data-go="water"]');
      hb.hidden = ready < 2; hb.innerHTML = `<img alt="" src="${o.url(`sprites/items/${first || 'carrot'}.png`)}">收成 ${ready}`;
      wb.hidden = !(o.world.tier(s, 'can') && dry); wb.innerHTML = `<img alt="" src="${o.url('sprites/items/can2.png')}">澆水 ${dry}`;
      hits.forEach((b, i) => { b.hidden = i > n; b.setAttribute('aria-label', `第 ${i + 1} 塊田：${plotLabel(i)}`); });
      if (!$('.fs-seeds').hidden) renderSeeds();
      status(); dirty = true;
    }

    // ---------- 畫 ----------
    const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    function background(now) {
      const bg = img('sprites/farm/bg.png');
      if (bg) {
        g.drawImage(bg, 0, -50);
        // 雲慢慢飄（背景圖本身的雲不動，再加兩朵會動的）
        for (const c of clouds) {
          const x = ((c.x + now / 900) % (L + 40)) - 30;
          px(x + 3, c.y, c.w - 6, 1, '#fff'); px(x, c.y + 1, c.w, 3, '#fff'); px(x + 2, c.y + 4, c.w - 4, 1, '#DCEBFF');
        }
        px(0, 82, L, H - 82, '#4E8A3E');
      } else { px(0, 0, L, 34, '#BFDFFF'); px(0, 34, L, H - 34, '#93CF7F'); }
      // 田的底（畝跟畝之間的溝）：梯形，往後變窄
      const top = ROWS[2].top - 5, bot = ROWS[0].top + ROWS[0].th + ROWS[0].sh + 3;
      for (let y = top; y < bot; y++) {
        const k = (y - top) / (bot - top), w = ROWS[2].w + 10 + (ROWS[0].w + 6 - ROWS[2].w - 10) * k;
        px(L / 2 - w / 2, y, Math.round(w), 1, FURROW);
      }
      g.fillStyle = FURROW_D;
      for (let k = 0; k < 160; k++) {
        const y = top + ((k * 29) % (bot - top)), kk = (y - top) / (bot - top), w = ROWS[2].w + 10 + (ROWS[0].w + 6 - ROWS[2].w - 10) * kk;
        g.fillRect(Math.round(L / 2 - w / 2 + ((k * 53) % Math.max(1, Math.floor(w)))), y, k % 3 ? 1 : 2, 1);
      }
      g.fillStyle = '#A57A55';
      for (let k = 0; k < 50; k++) { const y = top + ((k * 17) % (bot - top)), kk = (y - top) / (bot - top), w = ROWS[2].w + 10 + (ROWS[0].w + 6 - ROWS[2].w - 10) * kk; g.fillRect(Math.round(L / 2 - w / 2 + ((k * 71) % Math.max(1, Math.floor(w)))), y, 1, 1); }
      // 田地外框（跟素材一樣的深色描邊）
      g.fillStyle = OUT;
      for (let y = top; y < bot; y++) { const k = (y - top) / (bot - top), w = ROWS[2].w + 10 + (ROWS[0].w + 6 - ROWS[2].w - 10) * k; g.fillRect(Math.round(L / 2 - w / 2) - 1, y, 1, 1); g.fillRect(Math.round(L / 2 + w / 2), y, 1, 1); }
      px(L / 2 - (ROWS[2].w + 10) / 2, top - 1, ROWS[2].w + 10, 1, OUT);
      px(L / 2 - (ROWS[0].w + 6) / 2 - 1, bot, ROWS[0].w + 8, 1, OUT);
      px(L / 2 - (ROWS[0].w + 6) / 2, bot + 1, ROWS[0].w + 6, 1, 'rgba(0,0,0,.18)');
    }
    function lockedPlot(i, next, now) {
      const r = rect(i);
      // 沒開墾：硬土地，長了雜草、有小石頭；下一塊用木樁和繩子圍起來
      g.fillStyle = '#7F5A3C';
      for (let k = 0; k < 10; k++) g.fillRect(r.x + ((i * 13 + k * 7) % (r.w - 2)), r.y + 2 + ((k * 5 + i) % (r.th + r.sh - 3)), 2, 1);
      g.fillStyle = '#A9A094';
      for (let k = 0; k < 3; k++) g.fillRect(r.x + 3 + ((i * 11 + k * 13) % (r.w - 6)), r.y + 3 + ((k * 7 + i * 3) % (r.th + r.sh - 5)), 2, 1);
      for (let k = 0; k < 3; k++) {   // 雜草
        const wx = r.x + 4 + ((i * 17 + k * 11) % (r.w - 8)), wy = r.y + r.th + ((k * 3 + i) % r.sh);
        px(wx, wy - 2, 1, 2, '#6FA552'); px(wx - 1, wy - 1, 1, 1, '#83B862'); px(wx + 1, wy - 3, 1, 3, '#5E9446');
      }
      if (next) {
        const hl = hover === i, ps = WD.plotState(st());
        if (ps.lock) {
          // 鎖著：沒有圍繩，插一塊灰色的牌子，上面是鋤頭（缺工具）或星星（缺等級），再掛一把小鎖
          const sx = Math.round(r.x + r.w / 2 - 7), sy = r.y - 13;
          px(sx + 6, sy + 8, 2, 6, '#7C746A');
          px(sx, sy, 14, 9, '#A8A196'); px(sx, sy + 8, 14, 1, '#7C746A'); px(sx, sy, 14, 1, '#C4BEB4');
          if (ps.lock.gear) { px(sx + 3, sy + 2, 1, 6, '#5E564C'); px(sx + 3, sy + 2, 4, 2, '#6B7480'); }
          else { px(sx + 4, sy + 3, 3, 3, '#E4C24A'); px(sx + 5, sy + 2, 1, 5, '#E4C24A'); px(sx + 3, sy + 4, 5, 1, '#E4C24A'); }
          // 小鎖
          const lx = sx + 8, ly = sy + 3 + (hl ? Math.round(Math.sin(now / 90)) : 0);
          px(lx + 1, ly - 2, 3, 1, '#8A8F98'); px(lx, ly - 1, 1, 2, '#8A8F98'); px(lx + 4, ly - 1, 1, 2, '#8A8F98');
          px(lx, ly + 1, 5, 4, '#D9A63A'); px(lx, ly + 1, 5, 1, '#F2C85A'); px(lx + 2, ly + 2, 1, 2, '#6B4A1E');
          px(r.x + 1, r.y + r.th + r.sh - 2, r.w - 2, 1, 'rgba(60,40,30,.25)');
          return;
        }
        // 可以開：木樁＋繩子圍起來，木牌上是綠芽，牌子會輕輕晃；小魚乾不夠時芽是灰的
        px(r.x, r.y - 4, 2, r.th + r.sh + 4, '#B98B5C'); px(r.x + r.w - 2, r.y - 4, 2, r.th + r.sh + 4, '#B98B5C');
        px(r.x + 2, r.y - 2, r.w - 4, 1, hl ? '#FFF6D8' : '#EDE3CC');
        const sx = Math.round(r.x + r.w / 2 - 7), sy = r.y - 13 + Math.round(Math.sin(now / (hl ? 160 : 420)));
        px(sx + 6, sy + 8, 2, 6, '#9C7550');
        px(sx, sy, 14, 9, '#E9C893'); px(sx, sy + 8, 14, 1, '#B98B5C'); px(sx, sy, 14, 1, '#F6DDB0');
        const c = ps.poor ? '#9C9488' : '#5B8B3A';
        px(sx + 6, sy + 2, 2, 5, c); px(sx + 4, sy + 4, 6, 1, c);
      }
    }
    function ridgeTop(i, f, now) {
      const r = rect(i), c = SOIL[f.wet ? 'wet' : 'dry'];
      const sq = squash[i] && now - squash[i] < 240 ? 1 : 0;
      const y = r.y + sq;
      px(r.x + 1, y, r.w - 2, 1, c.hi);
      px(r.x, y + 1, r.w, r.th - 1, c.top);
      px(r.x + 1, y + 1, 1, r.th - 2, c.hi);                 // 左上受光
      px(r.x + r.w - 2, y + 1, 1, r.th - 1, c.line);         // 右邊背光
      px(r.x + 1, y - 1, r.w - 2, 1, OUT); px(r.x - 1, y + 1, 1, r.th + r.sh - 2, OUT); px(r.x + r.w, y + 1, 1, r.th + r.sh - 2, OUT);
      px(r.x, y, 1, 1, OUT); px(r.x + r.w - 1, y, 1, 1, OUT);
      // 耙過的紋路
      g.fillStyle = c.line;
      for (let yy = y + 2; yy < y + r.th; yy += 2) for (let xx = r.x + 2 + (yy % 4 === 0 ? 1 : 0); xx < r.x + r.w - 2; xx += 4) g.fillRect(xx, yy, 2, 1);
      if (f.wet) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(r.x + 3, y + 2, 2, 1); g.fillRect(r.x + r.w - 7, y + r.th - 3, 3, 1); }
      if (f.fert) { g.fillStyle = '#F2EEE0'; for (let k = 0; k < 7; k++) g.fillRect(r.x + 3 + ((k * 11) % (r.w - 6)), y + 2 + ((k * 5) % (r.th - 3)), 1, 1); }
      if (!f.empty) bedFor(i, f, r, y, c, now);
    }
    // 種下去之後，田本身會變成那種作物的樣子（從田就看得出種了什麼），作物再長在上面
    //   稻米：水田　草莓：鋪稻草　番茄：插支架　玉米：每株培土堆　紅蘿蔔：一條播種溝　牧草：整片撒種
    function bedFor(i, f, r, y, c, now) {
      const xs = plantXs(r), top = y + 1, bot = y + r.th - 1, seed = f.t < 0.15;
      const sprout = f.t >= 0.15 && f.t < 0.5;
      if (f.crop === 'rice') {   // 水田：土面換成一層水，有波光
        px(r.x + 1, top, r.w - 2, r.th - 2, '#6E8FA0'); px(r.x + 1, top, r.w - 2, 1, '#8FB3C2');
        for (let k = 0; k < 4; k++) { const wx = r.x + 3 + ((k * 9 + Math.floor(now / 500)) % (r.w - 8)); px(wx, top + 2 + (k % 3), 3, 1, '#B9D8E4'); }
        if (seed) for (let k = 0; k < r.w - 6; k += 4) px(r.x + 3 + k, bot - 1, 1, 1, '#E8DDB0');   // 撒在水裡的穀粒
      } else if (f.crop === 'strawberry') {   // 稻草覆蓋
        px(r.x + 1, top + 1, r.w - 2, r.th - 3, '#D9B861');
        for (let k = 0; k < r.w * 1.5; k++) { const sx = r.x + 1 + ((k * 7) % (r.w - 3)), sy = top + 1 + ((k * 3) % (r.th - 3)); px(sx, sy, 2, 1, k % 3 ? '#E9CF7C' : '#B9963F'); }
        if (seed) for (const x of xs) { px(Math.round(x) - 2, bot - 3, 5, 2, c.top); px(Math.round(x), bot - 3, 1, 1, '#B3262E'); }   // 稻草撥開一個洞，種在裡面
      } else if (f.crop === 'tomato') {   // 支架：每株一根竹竿
        for (const x of xs) { const sx = Math.round(x) + 4, hgt = seed ? 10 : 22; px(sx - 1, top - hgt - 1, 3, hgt + r.th - 1, OUT); px(sx, top - hgt, 1, hgt + r.th - 3, '#C99A5E'); px(sx, top - hgt, 1, 1, '#E8C894'); }
        for (const x of xs) { const mx = Math.round(x); px(mx - 3, bot - 2, 6, 2, c.slope); px(mx - 2, bot - 3, 4, 1, c.hi); if (seed) px(mx - 1, bot - 3, 1, 1, '#5A3A20'); }
      } else if (f.crop === 'corn') {   // 培土：每株一個大土堆
        for (const x of xs) { const mx = Math.round(x); px(mx - 4, bot - 2, 9, 3, c.slope); px(mx - 3, bot - 3, 7, 1, c.top); px(mx - 2, bot - 4, 5, 1, c.hi); if (seed) { px(mx - 1, bot - 4, 1, 1, '#E8C43A'); px(mx + 1, bot - 3, 1, 1, '#E8C43A'); } }
      } else if (f.crop === 'carrot') {   // 一條播種溝，沿著整條畝
        px(r.x + 3, bot - 2, r.w - 6, 1, c.dark); px(r.x + 3, bot - 3, r.w - 6, 1, c.line);
        if (seed) for (let k = 0; k < r.w - 8; k += 3) px(r.x + 4 + k, bot - 2, 1, 1, '#E7D3A1');
      } else {   // 牧草：整片撒種，冒出點點綠
        for (let k = 0; k < r.w; k++) { const sx = r.x + 2 + ((k * 7) % (r.w - 4)), sy = top + 1 + ((k * 5) % (r.th - 3)); px(sx, sy, seed ? 2 : 1, 1, seed ? (k % 2 ? '#8A6A2E' : '#F0DDA8') : (k % 2 ? '#7CC452' : '#5E9E3F')); }
      }
      if (sprout) for (const [n, x] of xs.entries()) {   // 小芽：從那種田裡冒出來
        const mx = Math.round(x), base = bot - (f.crop === 'corn' ? 3 : f.crop === 'rice' ? 0 : 1), tall = f.t > 0.32 ? 1 : 0, sw = Math.sin(now / 700 + i + n * 2) > 0.6 ? 1 : 0;
        px(mx, base - 3 - tall, 1, 3 + tall, '#3E7A2E');
        px(mx - 3 + sw, base - 5 - tall, 3, 2, '#7CC452'); px(mx - 2 + sw, base - 6 - tall, 2, 1, '#A6DE6E');
        px(mx + 1 + sw, base - 5 - tall, 3, 2, '#6BB446'); px(mx + 1 + sw, base - 6 - tall, 2, 1, '#A6DE6E');
      }
    }
    function ridgeSlope(i, f) {
      const r = rect(i), c = f.crop === 'rice' ? SOIL.wet : SOIL[f.wet ? 'wet' : 'dry'];
      px(r.x, r.y + r.th, r.w, r.sh - 1, c.slope);
      px(r.x, r.y + r.th, r.w, 1, c.dark);                                        // 畝頂和前坡的交界
      px(r.x + 1, r.y + r.th + r.sh - 2, r.w - 2, 1, c.dark);
      g.fillStyle = c.dark; for (let k = 3; k < r.w - 3; k += 5) g.fillRect(r.x + k + (r.y % 3), r.y + r.th + 2, 2, 1);   // 土塊
      px(r.x + 1, r.y + r.th + r.sh - 1, r.w - 2, 1, OUT);                         // 下緣描邊
      px(r.x - 1, r.y + r.th + r.sh - 1, 1, 1, 'rgba(0,0,0,0)');
      px(r.x + 1, r.y + r.th + r.sh, r.w - 2, 1, 'rgba(40,20,10,.25)');           // 落在溝裡的影子
    }
    function crop(i, f, now) {
      const k = cropKey(f); if (!k) return;
      const im = img(`sprites/crops/${k}.png`); if (!im) return;
      const r = rect(i), w = im.naturalWidth, h = im.naturalHeight;
      g.save(); g.beginPath(); g.rect(0, 0, L, r.y + r.th + r.sh - 1); g.clip();
      try { cropImg(i, f, now, k, im, r, w, h); } finally { g.restore(); }
    }
    function cropImg(i, f, now, k, im, r, w, h) {
      const base = r.y + r.th - 2 + (SINK[k] ?? 1);
      const sq = squash[i] && now - squash[i] < 300 ? (now - squash[i]) / 300 : 1;
      plantXs(r).forEach((pxx, n) => {
        const x = Math.round(pxx - w / 2) + (n ? 0 : 0), y = base - h - (n % 2 ? 1 : 0);   // 第二株往後一點點，有前後感
        if (sq < 1) {   // 剛冒出來：從土裡彈上來
          const sh = Math.max(1, Math.round(h * Math.min(1, sq * 1.4 - n * 0.15)));
          if (sh > 0) g.drawImage(im, 0, 0, w, h, x, y + h - sh, w, sh);
          return;
        }
        // 風吹：上半部隔一陣子往旁邊偏 1 格，每株不同步
        const sway = Math.sin(now / 700 + i * 1.7 + n * 2.3) > 0.6 ? 1 : 0;
        const cut = Math.round(h * 0.5);
        g.drawImage(im, 0, 0, w, cut, x + sway, y, w, cut);
        g.drawImage(im, 0, cut, w, h - cut, x, y + cut, w, h - cut);
        if (f.ready && Math.floor(now / 180 + i * 3 + n * 5) % 14 < 2) {   // 閃光
          const sx = x + 3 + ((i * 7 + n * 5) % Math.max(1, w - 6)), sy = y + 2 + ((i * 5 + n * 3) % Math.max(1, h - 8));
          g.fillStyle = '#FFF8C8'; g.fillRect(sx, sy - 1, 1, 3); g.fillRect(sx - 1, sy, 3, 1);
        }
      });
    }
    function plantXs(r) { return Array.from({ length: PLANTS }, (_, n) => r.x + (r.w * (n + 0.5)) / PLANTS); }
    function badge(i, f, now) {
      if (f.empty || f.ready || f.wet) return;
      // 乾了：田角落一顆小水滴（土的顏色本來就變淺），不畫大泡泡
      const r = rect(i), x = r.x + r.w - 5, y = r.y - 6 + (Math.floor(now / 400 + i) % 2);
      px(x + 1, y, 1, 1, '#2B5E8C'); px(x, y + 1, 3, 1, '#2B5E8C'); px(x - 1, y + 2, 5, 2, '#2B5E8C'); px(x, y + 4, 3, 1, '#2B5E8C');
      px(x + 1, y + 1, 1, 1, '#6CB8F0'); px(x, y + 2, 3, 2, '#6CB8F0'); px(x, y + 2, 1, 1, '#D2ECFF');
    }
    function cursor(i, now) {
      if (i < 0) return;
      const r = rect(i), on = Math.floor(now / 300) % 2;
      const c = on ? '#FFF2A8' : '#F6C445';
      const x0 = r.x - 1, y0 = r.y - 1, w = r.w + 2, h = r.th + r.sh + 2;
      px(x0, y0, w, 1, c); px(x0, y0 + h - 1, w, 1, c); px(x0, y0, 1, h, c); px(x0 + w - 1, y0, 1, h, c);
    }
    function drawFx(now) {
      for (let k = fx.length - 1; k >= 0; k--) {
        const p = fx[k]; p.life++;
        p.x += p.vx; p.y += p.vy;
        if (p.kind === 'dot' && !p.floor) p.vy += 0.12;
        if (p.floor && p.y >= p.floor) { p.y = p.floor; p.vy = 0; p.vx = 0; if (p.kind === 'drop') { p.kind = 'ring'; p.max = p.life + 6; } }
        if (p.life > p.max) { fx.splice(k, 1); continue; }
        g.fillStyle = p.c;
        if (p.kind === 'drop') g.fillRect(Math.round(p.x), Math.round(p.y), 1, 2);
        else if (p.kind === 'ring') { g.fillRect(Math.round(p.x) - 1, Math.round(p.y), 1, 1); g.fillRect(Math.round(p.x) + 1, Math.round(p.y), 1, 1); }
        else g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
      for (let k = pops.length - 1; k >= 0; k--) {
        const p = pops[k], t = (now - p.t) / 700;
        if (t >= 1) { pops.splice(k, 1); continue; }
        const im = img(`sprites/items/${p.item}.png`);
        const y = p.y - 30 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2) - (t > .6 ? (t - .6) * 40 : 0);
        g.globalAlpha = t > .7 ? 1 - (t - .7) / .3 : 1;
        if (im) g.drawImage(im, Math.round(p.x - 8), Math.round(y - 16), 16, 16);
        g.fillStyle = '#fff'; g.font = '8px sans-serif';
        // +n 用像素畫，不靠字型
        const tx = Math.round(p.x + 8), ty = Math.round(y - 14);
        px(tx, ty + 2, 3, 1, '#fff'); px(tx + 1, ty + 1, 1, 3, '#fff');
        digits(String(p.n), tx + 4, ty);
        g.globalAlpha = 1;
      }
    }
    const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
    function digits(s, x, y) {
      for (const ch of s) { const d = DIG[+ch]; for (let k = 0; k < 15; k++) if (d[k] === '1') { px(x + (k % 3), y + Math.floor(k / 3), 1, 1, '#fff'); } x += 4; }
    }
    function butterfly(now) {
      fly.t += 1;
      fly.x = 88 + 70 * Math.sin(now / 5200) + 6 * Math.sin(now / 900);
      fly.y = 62 + 16 * Math.sin(now / 3300) + 3 * Math.sin(now / 400);
      const open = Math.floor(now / 140) % 2;
      const x = Math.round(fly.x), y = Math.round(fly.y);
      px(x, y, 1, 2, '#5A4A6A');
      if (open) { px(x - 2, y - 1, 2, 2, '#FFB0CF'); px(x + 1, y - 1, 2, 2, '#FFB0CF'); }
      else { px(x - 1, y - 1, 1, 2, '#FF8FB8'); px(x + 1, y - 1, 1, 2, '#FF8FB8'); }
    }
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      if (!host.isConnected) return destroy();
      if (document.hidden || !host.offsetParent && !host.getClientRects().length) return;
      // 動畫一直在跑（風、雲、蝴蝶），不過限制在大約 20fps 就夠了
      if (!dirty && now - (frame.last || 0) < 50) return;
      frame.last = now; dirty = false;
      const s = st(); if (!s) return;
      const n = s.farm.plots.length, info = [];
      for (let i = 0; i < ROWS.length * PER; i++) info[i] = i < n ? WD.plotInfo(s, i) : null;
      background(now);
      // 從後排畫到前排：畝頂 → 作物 → 前坡（蓋住根）
      for (let row = ROWS.length - 1; row >= 0; row--) {
        for (let c = 0; c < PER; c++) { const i = row * PER + c; if (info[i]) ridgeTop(i, info[i], now); else lockedPlot(i, i === n, now); }
        for (let c = 0; c < PER; c++) { const i = row * PER + c; if (info[i]) crop(i, info[i], now); }
        for (let c = 0; c < PER; c++) { const i = row * PER + c; if (info[i]) ridgeSlope(i, info[i]); }
      }
      for (let i = 0; i < n; i++) badge(i, info[i], now);
      butterfly(now);
      drawFx(now);
      cursor(hover, now);
    }
    function destroy() { alive = false; cancelAnimationFrame(raf); }

    sync();
    raf = requestAnimationFrame(frame);
    return { sync, destroy, setTool };
  }

  globalThis.WEBPET_FARMSCENE = { mount, W: L * SCALE, H: H * SCALE };
})();
