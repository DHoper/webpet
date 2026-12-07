// 分享卡：把寵物、成就、釣到的魚畫成 1080×1080 的圖，可以下載或複製貼到社群。
// 跟小視窗同一套外觀：像素字型、像素框、小房間（天空＋草地）。
// 用法：WEBPET_SHARE.pet(st, atlas) / .ach(st, atlas, achId) / .fish(st, sp)，都回傳 Promise<canvas>
(() => {
  const SIZE = 1080;
  const TH = globalThis.WEBPET_THEME;
  const C = TH.C;
  const PXF = '"webpet px", "webpet px2", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  const CAT = () => globalThis.WEBPET_CATALOG;
  const FISH = () => globalThis.WEBPET_FISH;
  const RARE = () => globalThis.WEBPET_RARE;

  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function canvas() {
    await TH.font(); await TH.more('', true);   // 卡片上有名字：其他字也先載好
    try { await document.fonts.load(`44px ${PXF}`); } catch { /* 用一般字型 */ }
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.textBaseline = 'alphabetic';
    return [c, g];
  }

  // 像素框：轉角兩階，u = 一格多大
  function frame(g, x, y, w, h, u, stroke, fill) {
    const step = (yy, inset, hh) => g.fillRect(x + inset, y + yy, w - inset * 2, hh);
    g.fillStyle = stroke;
    step(0, 2 * u, u); step(u, u, u); step(2 * u, 0, h - 4 * u); step(h - 2 * u, u, u); step(h - u, 2 * u, u);
    if (!fill) return;
    g.fillStyle = fill;
    step(u, 2 * u, u); step(2 * u, u, h - 4 * u); step(h - 2 * u, 2 * u, u);
  }
  // 字：像素字型用 11 的倍數最清楚（22、33、44、66、88）
  function text(g, t, x, y, size, color = C.ink, align = 'left', outline) {
    g.font = `${size}px ${PXF}`;
    g.textAlign = align;
    if (outline) {
      g.fillStyle = outline;
      const o = Math.max(2, Math.round(size / 22) * 2);
      for (const [dx, dy] of [[o, 0], [-o, 0], [0, o], [0, -o]]) g.fillText(t, x + dx, y + dy);
    }
    g.fillStyle = color;
    g.fillText(t, x, y);
    return g.measureText(t).width;
  }
  // 小標籤：實心方塊加一條底影
  function chip(g, t, x, y, bg, fg, shadow, size = 33) {
    g.font = `${size}px ${PXF}`;
    const w = Math.round(g.measureText(t).width + size * 0.7), h = Math.round(size * 1.45);
    g.fillStyle = shadow; g.fillRect(x, y - h + 6 + 6, w, h);
    g.fillStyle = bg; g.fillRect(x, y - h + 6, w, h);
    g.fillStyle = fg; g.textAlign = 'left'; g.fillText(t, x + size * 0.35, y - size * 0.2);
    return w;
  }
  function icon(g, name, x, y, u, color) {
    g.fillStyle = color;
    TH.ICONS[name].forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch === 'a') g.fillRect(x + xx * u, y + yy * u, u, u); }));
  }
  function cloud(g, x, y, u) {
    g.fillStyle = '#fff';
    g.fillRect(x + u, y, u * 2, u); g.fillRect(x, y + u, u * 6, u); g.fillRect(x - u, y + u * 2, u * 9, u);
  }
  // 小房間：天空、雲、草地（跟小視窗上面那間一樣）
  // ---------- 裝飾：背景、相框、貼紙 ----------
  const BGS = { meadow: ['草地', 0], beach: ['海邊', 0.9], night: ['星空', 0.9], sakura: ['櫻花', 0.9], snow: ['雪地', 0.9], autumn: ['楓葉', 0.92], room: ['客廳', 0.95] };
  const FRAMES = {
    ink: ['經典', C.ink, null, C.paper], wood: ['木框', '#6B4226', '#B07A4A', '#FBF3EA'], gold: ['金框', '#9A6B1C', '#F2C14E', '#FFF8E6'],
    candy: ['糖果', '#C2557E', '#FFC2D8', '#FFF1F6'], mint: ['薄荷', '#2F7F62', '#A8E3CC', '#EEFAF4'], night: ['夜空', '#24285A', '#8B93D8', '#ECEDFA'],
  };
  const STICKERS = ['heart', 'star', 'crown', 'bow', 'daisy', 'paw', 'rainbow', 'note'];
  const deco0 = (d) => ({ bg: BGS[d?.bg] ? d.bg : 'meadow', frame: FRAMES[d?.frame] ? d.frame : 'ink', stickers: (d?.stickers || []).filter((x) => STICKERS.includes(x)) });
  const paperOf = (d) => FRAMES[deco0(d).frame][3];
  // 相框：外框＋裡面一圈亮色
  function themedFrame(g, x, y, w, h, u, d, fill) {
    const [, out, inner] = FRAMES[deco0(d).frame];
    frame(g, x, y, w, h, u, out, fill);
    if (inner) { g.fillStyle = inner; g.fillRect(x + u, y + u, w - 2 * u, u); g.fillRect(x + u, y + h - 2 * u, w - 2 * u, u); g.fillRect(x + u, y + u, u, h - 2 * u); g.fillRect(x + w - 2 * u, y + u, u, h - 2 * u); }
  }
  // 貼紙：貼在框的角落和邊上，稍微歪一點
  const SLOTS = [[0.95, 0.07, 0.16], [0.05, 0.62, -0.15], [0.93, 0.86, -0.12], [0.64, 0.06, -0.1], [0.08, 0.9, 0.12], [0.8, 0.07, 0.2], [0.42, 0.93, -0.06], [0.97, 0.46, 0.1]];   // 避開左上角的名字
  async function stickers(g, x, y, w, h, d) {
    const list = deco0(d).stickers;
    for (const [i, n] of list.entries()) {
      const im = await loadImg(`sprites/share/st_${n}.png`), [sx, sy, rot] = SLOTS[i % SLOTS.length], k = 3;
      g.save(); g.translate(Math.round(x + w * sx), Math.round(y + h * sy)); g.rotate(rot);
      g.drawImage(im, Math.round(-im.width * k / 2), Math.round(-im.height * k / 2), im.width * k, im.height * k);
      g.restore();
    }
  }
  async function room(g, x, y, w, h, u, d) {
    const dd = deco0(d);
    if (dd.bg !== 'meadow') {   // 風景背景：圖片鋪滿框裡面（裁掉多的），動物站在前景
      themedFrame(g, x, y, w, h, u, d, C.sky1);
      const pad = FRAMES[dd.frame][2] ? 2 * u : u;   // 有內圈就畫在內圈裡面
      const im = await loadImg(`sprites/share/bg_${dd.bg}.png`), iw = w - 2 * pad, ih = h - 2 * pad;
      const k = Math.max(iw / im.width, ih / im.height), sw = iw / k, sh = ih / k;
      g.drawImage(im, (im.width - sw) / 2, im.height - sh, sw, sh, x + pad, y + pad, iw, ih);
      return Math.round(y + pad + ih * BGS[dd.bg][1]);
    }
    themedFrame(g, x, y, w, h, u, d, C.sky1);
    const gy = y + h - Math.round(h * 0.2);
    g.fillStyle = C.grassDeep; g.fillRect(x + u, gy, w - 2 * u, u);
    g.fillStyle = C.grass; g.fillRect(x + u, gy + u, w - 2 * u, y + h - gy - 3 * u); g.fillRect(x + 2 * u, y + h - 2 * u, w - 4 * u, u);
    g.fillStyle = C.grassDeep;
    for (let tx = x + 4 * u; tx < x + w - 4 * u; tx += 8 * u) { g.fillRect(tx, gy + 2 * u, u, u); g.fillRect(tx + 4 * u, gy + 4 * u, u, u); }
    cloud(g, x + w - 26 * u, y + 10 * u, u); cloud(g, x + w - 12 * u, y + 22 * u, Math.round(u * 0.75));
    return gy;
  }
  // 底部品牌列
  // 底部：名字、一句話；上架後右下角印商店的 QR code，沒有的話寫「Chrome 商店搜尋」
  function footer(g, line) {
    const url = globalThis.WEBPET_LINKS?.store, H = 136;
    g.fillStyle = C.ink; g.fillRect(0, SIZE - H, SIZE, H);
    icon(g, 'paw', 56, SIZE - H + 26, 4, C.pink);
    const w = text(g, '點點生活', 116, SIZE - H + 62, 44, '#fff');
    text(g, line || '住在網頁上的像素小動物', 116 + w + 24, SIZE - H + 60, 30, '#B9B5DA');
    text(g, url ? 'Chrome 擴充功能・掃描右邊安裝' : 'Chrome 線上應用程式商店搜尋「點點生活」', 116, SIZE - 30, 24, '#8F8BB8');
    if (url && globalThis.qrcode) {   // 上架後：右下角印商店的 QR code
      const q = globalThis.qrcode(0, 'M'); q.addData(url); q.make();
      const n = q.getModuleCount(), cell = Math.floor((H - 20) / (n + 2)), sz = cell * (n + 2), x0 = SIZE - 32 - sz, y0 = SIZE - H + (H - sz) / 2;
      g.fillStyle = '#fff'; g.fillRect(x0, y0, sz, sz);
      g.fillStyle = C.ink;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x0 + (c + 1) * cell, y0 + (r + 1) * cell, cell, cell);
    }
  }

  // 動物的某個動作的某一格，裁掉空白
  async function petFrame(atlas, id, p, anim = 'idle', frame = 0) {
    const baby = p?.stage === 'baby' && atlas.units[`${id}_baby`];
    const key = baby ? `${id}_baby` : id;
    const u = atlas.units[key];
    const c = u?.colours ? (u.colours.includes(p?.colour) ? p.colour : u.colours[0]) : null;
    const img = await loadImg(`sprites/${key}${c ? '@' + c : ''}.png`);
    let row = atlas.anims.indexOf(anim);
    if (row < 0 || !u.frames[anim]) row = atlas.anims.indexOf('idle');
    const f = Math.min(frame, (u.frames[atlas.anims[row]] || 1) - 1);
    const t = document.createElement('canvas'); t.width = t.height = 68;
    const tg = t.getContext('2d', { willReadFrequently: true });
    tg.drawImage(img, f * 68, row * 68, 68, 68, 0, 0, 68, 68);
    const d = tg.getImageData(0, 0, 68, 68).data;
    let x0 = 68, y0 = 68, x1 = -1, y1 = -1;
    for (let y = 0; y < 68; y++) for (let x = 0; x < 68; x++) if (d[(y * 68 + x) * 4 + 3] > 10) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { img: t, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function drawSprite(g, fr, cx, bottom, k) {
    // 地上的影子
    g.fillStyle = 'rgba(51,48,90,.14)';
    g.fillRect(Math.round(cx - fr.w * k * 0.36), Math.round(bottom - k), Math.round(fr.w * k * 0.72), k * 2);
    g.drawImage(fr.img, fr.x0, fr.y0, fr.w, fr.h, Math.round(cx - (fr.w * k) / 2), Math.round(bottom - fr.h * k), fr.w * k, fr.h * k);
  }
  const daysSince = (t) => Math.max(1, Math.floor((Date.now() - (t || Date.now())) / 86400000) + 1);
  const petName = (st, id) => st.owned[id]?.nick || CAT()[id]?.name || '';

  // ---------- 寵物卡 ----------
  async function pet(st, atlas, id = st.active, deco) {
    const [c, g] = await canvas();
    const p = st.owned[id], spec = CAT()[id];
    g.fillStyle = paperOf(deco); g.fillRect(0, 0, SIZE, SIZE);
    // 小房間和大大的動物（整數倍放大，像素清楚）
    const gy = await room(g, 48, 48, SIZE - 96, 600, 8, deco);
    const fr = await petFrame(atlas, id, p, 'idle', 0);
    const k = Math.max(3, Math.min(10, Math.floor(Math.min(520 / fr.w, 380 / fr.h))));
    drawSprite(g, fr, SIZE / 2 + 60, gy + 40, k);
    // 名牌
    text(g, petName(st, id), 96, 172, 88, C.ink, 'left', C.sky1);
    let x = 96;
    const baby = p.stage === 'baby';
    x += chip(g, baby ? '寶寶' : '成年', x, 248, baby ? C.mint : C.sub, '#fff', baby ? C.mintDeep : C.ink) + 14;
    const colour = spec?.colours?.[p.colour];
    if (colour && (atlas.units[id]?.colours || []).includes(p.colour)) chip(g, colour, x, 248, '#fff', C.sub, C.line);
    // 親密、天數
    const lv = globalThis.WEBPET_STATE.level(p);
    icon(g, 'heart', 64, 690, 4, C.pink);
    const w1 = text(g, `親密 Lv ${lv}`, 124, 732, 44, C.pinkDeep);
    text(g, `一起 ${daysSince(p.born)} 天`, 124 + w1 + 40, 732, 44, C.sub);
    const traits = (spec?.traits || []).slice(0, 3).join('、');
    if (traits) text(g, `會${traits}`, SIZE - 64, 732, 33, C.sub, 'right');
    // 數字
    const s = st.stats || {};
    const nums = [['摸摸', s.pets], ['餵食', s.feeds], ['釣到魚', s.caught], ['成就', Object.keys(st.ach || {}).length]];
    const bw = (SIZE - 96 - 3 * 16) / 4;
    nums.forEach(([label, v], i) => {
      const bx = 48 + i * (bw + 16), by = 768;
      frame(g, bx, by, bw, 168, 6, C.line, '#fff');
      text(g, String(v || 0), bx + bw / 2, by + 92, 66, C.ink, 'center');
      text(g, label, bx + bw / 2, by + 140, 33, C.sub, 'center');
    });
    await stickers(g, 48, 48, SIZE - 96, 600, deco);
    footer(g, `我在網頁上養了一隻${spec?.name || ''}`);
    return c;
  }

  // ---------- 成就卡 ----------
  async function ach(st, atlas, achId) {
    const a = globalThis.WEBPET_ACHIEVEMENTS.find((x) => x.id === achId);
    const [c, g] = await canvas();
    g.fillStyle = C.goldSoft; g.fillRect(0, 0, SIZE, SIZE);
    // 光芒：一圈一圈的像素方塊
    const cx = SIZE / 2, cy = 360;   // 成就的圖放正中間（不放寵物，免得跟成就無關的動物搶畫面）
    for (let r = 12; r > 0; r--) {
      g.fillStyle = r % 2 ? '#FFE9B0' : C.goldSoft;
      const s = r * 44;
      g.fillRect(cx - s, cy - s * 0.82, s * 2, s * 1.64);
    }
    // 成就的圖（第一條魚就是那條魚、夜貓子是月亮…），角落掛一顆星
    try {
      const im = await loadImg(globalThis.WEBPET_ACH_SRC(achId, st.active)), k = Math.max(4, Math.floor(300 / Math.max(im.width, im.height)));
      g.imageSmoothingEnabled = false;
      { const sh = document.createElement('canvas'); sh.width = im.width; sh.height = im.height; const sg = sh.getContext('2d');   // 跟著圖形的影子（不是方框）
        sg.drawImage(im, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgba(184,134,11,.28)'; sg.fillRect(0, 0, im.width, im.height);
        g.drawImage(sh, Math.round(cx - im.width * k / 2) + 12, Math.round(cy - im.height * k / 2) + 16, im.width * k, im.height * k); }
      g.drawImage(im, Math.round(cx - im.width * k / 2), Math.round(cy - im.height * k / 2), im.width * k, im.height * k);
      icon(g, 'star', cx + im.width * k / 2 - 60, cy - im.height * k / 2 - 40, 9, C.gold);
    } catch { icon(g, 'star', cx - 216, cy - 216, 36, C.gold); }
    // 文字卡
    frame(g, 48, 650, SIZE - 96, 300, 8, C.ink, '#fff');
    text(g, '解鎖成就', 96, 726, 33, C.goldDeep);
    text(g, a?.name || '', 96, 826, 88, C.ink);
    text(g, a?.desc || '', 96, 890, 33, C.sub);
    const got = Object.keys(st.ach || {}).length, all = globalThis.WEBPET_ACHIEVEMENTS.filter((x) => !x.later).length;
    const when = st.ach?.[achId] ? new Date(st.ach[achId]) : new Date();
    text(g, `${when.getFullYear()}/${when.getMonth() + 1}/${when.getDate()}`, SIZE - 96, 726, 33, C.sub, 'right');
    text(g, `成就 ${got}/${all}`, SIZE - 96, 890, 33, C.goldDeep, 'right');
    footer(g, `和${petName(st, st.active)}一起解鎖的`);
    return c;
  }

  // ---------- 魚卡 ----------
  async function fish(st, sp) {
    const f = FISH()[sp], d = st.fish?.dex?.[sp];
    const [c, g] = await canvas();
    g.fillStyle = C.skySoft; g.fillRect(0, 0, SIZE, SIZE);
    // 魚缸（208×104 放大 4.5 倍左右，外面一圈木框）
    frame(g, 48, 48, SIZE - 96, 520, 8, '#9C6B45', '#D8A57E');
    const bg = await loadImg('sprites/items/aquarium.png');
    g.drawImage(bg, 72, 72, SIZE - 144, 472);
    const fimg = await loadImg(`sprites/fish/${sp}.png`);
    const k = Math.max(3, Math.floor(Math.min(600 / fimg.width, 340 / fimg.height)));
    g.drawImage(fimg, Math.round(SIZE / 2 - (fimg.width * k) / 2), Math.round(300 - (fimg.height * k) / 2), fimg.width * k, fimg.height * k);
    // 文字
    const rare = RARE()[f.rare];
    const rc = { 1: [C.well, C.sub, C.line], 2: [C.sky, '#fff', C.skyDeep], 3: [C.warn, '#fff', '#B8562A'], 4: ['#C86BC4', '#fff', '#8E3F8B'] }[f.rare];
    text(g, d?.n > 1 ? '我釣到了！' : '第一次釣到！', 64, 652, 33, C.skyDeep);
    const nw = text(g, f.name, 64, 752, 88, C.ink);
    chip(g, rare.name, 64 + nw + 28, 740, rc[0], rc[1], rc[2], 33);
    text(g, `${d?.best ?? f.cm[0]} 公分`, 64, 852, 66, C.pinkDeep);
    text(g, `${globalThis.WEBPET_WATERS[f.where]?.name || ''}${f.night ? '，晚上才出現' : ''}，${f.desc}`, 64, 920, 33, C.sub);
    const got = Object.keys(st.fish?.dex || {}).length, all = Object.keys(FISH()).length;
    text(g, `圖鑑 ${got}/${all}`, SIZE - 64, 652, 33, C.skyDeep, 'right');
    footer(g, '在網頁上釣魚');
    return c;
  }

  // ---------- 全家福：家裡所有動物排排站 ----------
  async function family(st, atlas, deco) {
    const [c, g] = await canvas();
    g.fillStyle = paperOf(deco); g.fillRect(0, 0, SIZE, SIZE);
    const ids = Object.keys(st.owned).sort((a, b) => (a === st.active ? -1 : b === st.active ? 1 : (st.owned[a].born || 0) - (st.owned[b].born || 0))).slice(0, 12);
    const gy = await room(g, 48, 200, SIZE - 96, 640, 8, deco);
    text(g, '我家的動物們', 96, 150, 88, C.ink, 'left', C.sky1);
    text(g, `${Object.keys(st.owned).length} 隻`, SIZE - 96, 150, 44, C.sub, 'right');
    // 排兩排：後排小一點
    const rows = ids.length > 6 ? [ids.slice(0, Math.ceil(ids.length / 2)), ids.slice(Math.ceil(ids.length / 2))] : [ids];
    for (const [ri, row] of rows.entries()) {
      const base = rows.length > 1 ? (ri === 0 ? gy - 170 : gy + 10) : gy + 10, slot = (SIZE - 160) / row.length;
      for (const [i, id] of row.entries()) {
        const fr = await petFrame(atlas, id, st.owned[id], 'idle', 0);
        const k = Math.max(2, Math.min(rows.length > 1 ? 4 : 6, Math.floor(Math.min((slot - 10) / fr.w, 190 / fr.h))));
        drawSprite(g, fr, 80 + slot * (i + 0.5), base, k);
      }
    }
    const s = st.stats || {};
    text(g, `一起 ${daysSince(Math.min(...Object.values(st.owned).map((p) => p.born || Date.now())))} 天`, 96, 920, 44, C.pinkDeep);
    text(g, `摸摸 ${s.pets || 0}　釣到 ${s.caught || 0} 條　挖開 ${s.digs || 0} 格`, SIZE - 96, 920, 33, C.sub, 'right');
    await stickers(g, 48, 200, SIZE - 96, 640, deco);
    footer(g, '全家都住在網頁上');
    return c;
  }
  // ---------- 這週回顧 ----------
  async function week(st, atlas, deco) {
    const [c, g] = await canvas();
    g.fillStyle = C.mintSoft || '#E4F6EC'; g.fillRect(0, 0, SIZE, SIZE);
    const W = globalThis.WEBPET_STATE.weekly(st), s = st.stats || {}, b = W.base || {};
    const d = (k) => Math.max(0, (s[k] || 0) - (b[k] || 0));
    text(g, '這週和', 96, 150, 44, C.sub);
    text(g, petName(st, st.active), 96, 250, 88, C.ink, 'left', C.sky1);
    const fr = await petFrame(atlas, st.active, st.owned[st.active], 'happy', 3);
    drawSprite(g, fr, SIZE - 230, 330, Math.max(3, Math.min(7, Math.floor(260 / fr.h))));
    const mins = d('minutes');
    const nums = [['陪伴', mins >= 60 ? `${Math.floor(mins / 60)} 小時` : `${mins} 分`], ['摸摸', d('pets')], ['餵食', d('feeds')], ['釣到魚', d('caught')], ['挖開', `${d('digs')} 格`], ['目標', `${W.list.filter((x) => x.done).length}/${W.list.length}`]];
    const bw = (SIZE - 96 - 2 * 16) / 3;
    nums.forEach(([label, v], i) => {
      const bx = 48 + (i % 3) * (bw + 16), by = 400 + Math.floor(i / 3) * 230;
      frame(g, bx, by, bw, 200, 6, C.line, '#fff');
      text(g, String(v || 0), bx + bw / 2, by + 112, 66, C.ink, 'center');
      text(g, label, bx + bw / 2, by + 168, 33, C.sub, 'center');
    });
    await stickers(g, 48, 380, SIZE - 96, 470, deco);
    footer(g, '這週的陪伴紀錄');
    return c;
  }
  // ---------- 挖到的寶石、化石 ----------
  async function find(st, atlas, k) {
    const it = globalThis.WEBPET_ITEMS[k], fossil = it.kind === 'fossil';
    const [c, g] = await canvas();
    g.fillStyle = fossil ? '#F3EAD8' : '#ECE6FA'; g.fillRect(0, 0, SIZE, SIZE);
    frame(g, 48, 48, SIZE - 96, 560, 8, '#5A4A3A', fossil ? '#8C6B4E' : '#3E3654');
    for (let i = 0; i < 90; i++) { g.fillStyle = i % 3 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.12)'; g.fillRect(80 + (i * 97) % (SIZE - 180), 80 + (i * 53) % 480, 12, 8); }
    const im = await loadImg(`sprites/items/${k}.png`);
    const kk = Math.max(3, Math.floor(Math.min(420 / im.width, 380 / im.height)));
    g.drawImage(im, Math.round(SIZE / 2 - (im.width * kk) / 2), Math.round(328 - (im.height * kk) / 2), im.width * kk, im.height * kk);
    const E = globalThis.WEBPET_EXPLORE, e = E.ensure(st);
    const col = E.COLLECT[it.kind], kname = fossil ? '化石' : col ? E.COLLECT_NAME[it.kind] : '寶石';
    const list = fossil ? E.FOSSILS.map(([x]) => `fo_${x}`) : col ? col.map(([x]) => x) : E.GEMS.map(([x]) => `gem_${x}`);
    text(g, `挖到${kname}！`, 64, 690, 33, fossil ? '#8C6B4E' : C.skyDeep);
    const nw = text(g, it.name, 64, 790, 88, C.ink);
    chip(g, fossil ? `第 ${it.floor} 層以下` : col ? it.desc.replace('挖到的', '') : E.TIER[it.tier].name, 64 + nw + 28, 778, C.well, C.sub, C.line, 33);
    text(g, `${kname}收藏 ${list.filter((x) => e.found[x]).length}/${list.length}　最深到第 ${st.stats?.deepest || 1} 層`, 64, 880, 33, C.sub);
    footer(g, '在網頁上挖礦');
    return c;
  }

  // ---------- 拍照：牠在你正在看的網頁上（拍立得） ----------
  // shot：整個分頁的截圖（dataURL），box：要裁的範圍（截圖的像素座標）
  async function photo(st, shot, box, deco) {
    const [c, g] = await canvas();
    g.fillStyle = deco0(deco).frame === 'ink' ? '#EFEAF8' : paperOf(deco); g.fillRect(0, 0, SIZE, SIZE);
    const img = await loadImg(shot);
    // 拍立得：白框、底下比較寬
    g.save(); g.translate(SIZE / 2, 470); g.rotate(-0.025);
    const pw = 860, ph = 645;
    g.fillStyle = 'rgba(51,48,90,.18)'; g.fillRect(-pw / 2 - 30 + 10, -ph / 2 - 30 + 14, pw + 60, ph + 150);
    const fr = FRAMES[deco0(deco).frame];
    g.fillStyle = deco0(deco).frame === 'ink' ? '#fff' : fr[2]; g.fillRect(-pw / 2 - 30, -ph / 2 - 30, pw + 60, ph + 150);
    g.imageSmoothingEnabled = true;
    g.drawImage(img, box.x, box.y, box.w, box.h, -pw / 2, -ph / 2, pw, ph);
    g.imageSmoothingEnabled = false;
    g.strokeStyle = 'rgba(51,48,90,.15)'; g.lineWidth = 2; g.strokeRect(-pw / 2, -ph / 2, pw, ph);
    const d = new Date();
    text(g, petName(st, st.active), -pw / 2, ph / 2 + 84, 52, C.ink);
    text(g, `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, pw / 2, ph / 2 + 80, 30, C.sub, 'right');
    g.restore();
    await stickers(g, 60, 90, SIZE - 120, 820, deco);
    footer(g, `${petName(st, st.active)}在我的網頁上`);
    return c;
  }

  globalThis.WEBPET_SHARE = { pet, ach, fish, family, week, find, photo, BGS, FRAMES, STICKERS };
})();
