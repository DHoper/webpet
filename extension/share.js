// 分享卡：把寵物、成就、釣到的魚畫成 1080×1080 的圖，可以下載或複製貼到社群。
// 跟小視窗同一套外觀：像素字型、像素框、小房間（天空＋草地）。
// 用法：WEBPET_SHARE.pet(st, atlas) / .ach(st, atlas, achId) / .fish(st, sp)，都回傳 Promise<canvas>
(() => {
  const SIZE = 1080;
  const TH = globalThis.WEBPET_THEME;
  const C = TH.C;
  const PXF = '"webpet px", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  const CAT = () => globalThis.WEBPET_CATALOG;
  const FISH = () => globalThis.WEBPET_FISH;
  const RARE = () => globalThis.WEBPET_RARE;

  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function canvas() {
    await TH.font();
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
  function room(g, x, y, w, h, u) {
    frame(g, x, y, w, h, u, C.ink, C.sky1);
    const gy = y + h - Math.round(h * 0.2);
    g.fillStyle = C.grassDeep; g.fillRect(x + u, gy, w - 2 * u, u);
    g.fillStyle = C.grass; g.fillRect(x + u, gy + u, w - 2 * u, y + h - gy - 3 * u); g.fillRect(x + 2 * u, y + h - 2 * u, w - 4 * u, u);
    g.fillStyle = C.grassDeep;
    for (let tx = x + 4 * u; tx < x + w - 4 * u; tx += 8 * u) { g.fillRect(tx, gy + 2 * u, u, u); g.fillRect(tx + 4 * u, gy + 4 * u, u, u); }
    cloud(g, x + w - 26 * u, y + 10 * u, u); cloud(g, x + w - 12 * u, y + 22 * u, Math.round(u * 0.75));
    return gy;
  }
  // 底部品牌列
  function footer(g, line) {
    g.fillStyle = C.ink; g.fillRect(0, SIZE - 104, SIZE, 104);
    icon(g, 'paw', 56, SIZE - 76, 4, C.pink);
    const w = text(g, '網頁寵物', 116, SIZE - 38, 44, '#fff');
    text(g, line || '住在網頁底部的像素小動物', 116 + w + 28, SIZE - 40, 33, '#B9B5DA');
    text(g, 'Chrome 擴充功能', SIZE - 56, SIZE - 40, 22, '#8F8BB8', 'right');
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
  async function pet(st, atlas, id = st.active) {
    const [c, g] = await canvas();
    const p = st.owned[id], spec = CAT()[id];
    g.fillStyle = C.paper; g.fillRect(0, 0, SIZE, SIZE);
    // 小房間和大大的動物（整數倍放大，像素清楚）
    const gy = room(g, 48, 48, SIZE - 96, 600, 8);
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
    footer(g, `我在網頁上養了一隻${spec?.name || ''}`);
    return c;
  }

  // ---------- 成就卡 ----------
  async function ach(st, atlas, achId) {
    const a = globalThis.WEBPET_ACHIEVEMENTS.find((x) => x.id === achId);
    const [c, g] = await canvas();
    g.fillStyle = C.goldSoft; g.fillRect(0, 0, SIZE, SIZE);
    // 光芒：一圈一圈的像素方塊
    const cx = SIZE / 2 - 90, cy = 380;
    for (let r = 12; r > 0; r--) {
      g.fillStyle = r % 2 ? '#FFE9B0' : C.goldSoft;
      const s = r * 44;
      g.fillRect(cx - s, cy - s * 0.82, s * 2, s * 1.64);
    }
    // 大星星
    icon(g, 'star', cx - 216 + 12, cy - 216 + 24, 36, C.goldDeep);
    icon(g, 'star', cx - 216, cy - 216, 36, C.gold);
    // 寵物在旁邊開心
    const fr = await petFrame(atlas, st.active, st.owned[st.active], 'happy', 4);
    const k = Math.max(3, Math.min(7, Math.floor(260 / fr.h)));
    drawSprite(g, fr, SIZE - 210, 610, k);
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
    footer(g, '在網頁底部釣魚');
    return c;
  }

  globalThis.WEBPET_SHARE = { pet, ach, fish };
})();
