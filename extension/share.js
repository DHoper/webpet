// 分享卡：把寵物、成就、釣到的魚畫成 1080×1080 的圖，可以下載或複製貼到社群。
// 用法：WEBPET_SHARE.pet(st, atlas) / .ach(st, atlas, achId) / .fish(st, sp)，都回傳 Promise<canvas>
(() => {
  const SIZE = 1080;
  const FONT = "'Noto Sans TC','PingFang TC','Microsoft JhengHei','Heiti TC',system-ui,sans-serif";
  const INK = '#3f3131', SOFT = '#8a726b', PAPER = '#fffaf3';
  const CAT = () => globalThis.WEBPET_CATALOG;
  const FISH = () => globalThis.WEBPET_FISH;
  const RARE = () => globalThis.WEBPET_RARE;

  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function canvas() {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.textBaseline = 'alphabetic';
    return [c, g];
  }
  function round(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function text(g, t, x, y, size, color = INK, weight = 700, align = 'left') {
    g.font = `${weight} ${size}px ${FONT}`;
    g.fillStyle = color; g.textAlign = align;
    g.fillText(t, x, y);
    return g.measureText(t).width;
  }
  function chip(g, t, x, y, bg, fg, size = 30) {
    g.font = `700 ${size}px ${FONT}`;
    const w = g.measureText(t).width + size * 1.1, h = size * 1.6;
    round(g, x, y - h * 0.72, w, h, h / 2); g.fillStyle = bg; g.fill();
    g.fillStyle = fg; g.textAlign = 'left'; g.fillText(t, x + size * 0.55, y + size * 0.06);
    return w;
  }
  // 底部的品牌列：讓看到圖的人知道去哪裡找
  function footer(g, line) {
    g.fillStyle = 'rgba(63,49,49,.06)';
    g.fillRect(0, SIZE - 96, SIZE, 96);
    text(g, '網頁寵物', 64, SIZE - 38, 34, INK, 800);
    text(g, line || '住在網頁底部的像素小動物・Chrome 擴充功能', 64 + 34 * 4 + 24, SIZE - 39, 26, SOFT, 500);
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
    g.drawImage(fr.img, fr.x0, fr.y0, fr.w, fr.h, Math.round(cx - (fr.w * k) / 2), Math.round(bottom - fr.h * k), fr.w * k, fr.h * k);
  }
  const daysSince = (t) => Math.max(1, Math.floor((Date.now() - (t || Date.now())) / 86400000) + 1);
  const petName = (st, id) => st.owned[id]?.nick || CAT()[id]?.name || '';

  // ---------- 寵物卡 ----------
  async function pet(st, atlas, id = st.active) {
    const [c, g] = canvas();
    const p = st.owned[id], spec = CAT()[id];
    // 背景：淡色的天空和網頁「地面」
    const grd = g.createLinearGradient(0, 0, 0, SIZE);
    grd.addColorStop(0, '#fdeee4'); grd.addColorStop(1, '#f6e3d6');
    g.fillStyle = grd; g.fillRect(0, 0, SIZE, SIZE);
    // 主卡片
    round(g, 56, 56, SIZE - 112, 700, 40); g.fillStyle = PAPER; g.fill();
    g.fillStyle = '#efe0f6'; round(g, 56, 56, SIZE - 112, 430, 40); g.fill(); g.fillRect(56, 300, SIZE - 112, 186);
    g.fillStyle = '#dff0e2'; g.fillRect(56, 486, SIZE - 112, 30);
    // 大大的動物（整數倍放大，像素清楚）
    const fr = await petFrame(atlas, id, p, 'idle', 0);
    const k = Math.max(3, Math.min(10, Math.floor(Math.min(560 / fr.w, 360 / fr.h))));
    drawSprite(g, fr, SIZE / 2, 500, k);
    // 名字和資料
    let x = 104;
    const nw = text(g, petName(st, id), x, 600, 64, INK, 800);
    chip(g, p.stage === 'baby' ? '寶寶' : '成年', x + nw + 20, 588, p.stage === 'baby' ? '#e2f4ea' : '#f1e6dd', p.stage === 'baby' ? '#3f8a63' : '#7a5e57', 28);
    const lv = globalThis.WEBPET_STATE.level(p);
    text(g, `親密度 Lv ${lv}　・　一起 ${daysSince(p.born)} 天`, x, 664, 34, '#c4557a', 700);
    const traits = (spec?.traits || []).slice(0, 3).join('・');
    if (traits) text(g, `會${traits}`, x, 714, 28, SOFT, 500);
    // 數字
    const s = st.stats || {};
    const nums = [['摸摸', s.pets], ['餵食', s.feeds], ['釣到魚', s.caught], ['成就', Object.keys(st.ach || {}).length]];
    const bw = (SIZE - 112 - 3 * 20) / 4;
    nums.forEach(([label, v], i) => {
      const bx = 56 + i * (bw + 20), by = 790;
      round(g, bx, by, bw, 150, 28); g.fillStyle = PAPER; g.fill();
      text(g, String(v || 0), bx + bw / 2, by + 82, 60, INK, 800, 'center');
      text(g, label, bx + bw / 2, by + 124, 28, SOFT, 600, 'center');
    });
    footer(g, `我在網頁上養了一隻${spec?.name || ''}`);
    return c;
  }

  // ---------- 成就卡 ----------
  async function ach(st, atlas, achId) {
    const a = globalThis.WEBPET_ACHIEVEMENTS.find((x) => x.id === achId);
    const [c, g] = canvas();
    const grd = g.createRadialGradient(SIZE / 2, 380, 40, SIZE / 2, 380, 700);
    grd.addColorStop(0, '#fff3d6'); grd.addColorStop(1, '#f6dcc8');
    g.fillStyle = grd; g.fillRect(0, 0, SIZE, SIZE);
    // 光芒
    g.save(); g.translate(SIZE / 2, 360);
    for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(255,236,190,.35)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-60, -620); g.lineTo(60, -620); g.closePath(); g.fill(); }
    g.restore();
    // 獎牌
    g.beginPath(); g.arc(SIZE / 2, 360, 190, 0, Math.PI * 2); g.fillStyle = '#e9a23b'; g.fill();
    g.beginPath(); g.arc(SIZE / 2, 360, 160, 0, Math.PI * 2); g.fillStyle = '#f7c95c'; g.fill();
    g.beginPath(); g.arc(SIZE / 2, 360, 160, Math.PI * 1.05, Math.PI * 1.6); g.lineWidth = 14; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
    text(g, '★', SIZE / 2, 425, 190, '#fff6dc', 800, 'center');
    // 寵物在獎牌旁邊開心
    const fr = await petFrame(atlas, st.active, st.owned[st.active], 'happy', 4);
    const k = Math.max(3, Math.min(6, Math.floor(220 / fr.h)));
    drawSprite(g, fr, SIZE / 2 + 360, 600, k);
    // 文字
    text(g, '解鎖成就', SIZE / 2, 660, 36, '#b8662f', 800, 'center');
    text(g, a?.name || '', SIZE / 2, 760, 92, INK, 800, 'center');
    text(g, a?.desc || '', SIZE / 2, 830, 38, SOFT, 600, 'center');
    const got = Object.keys(st.ach || {}).length, all = globalThis.WEBPET_ACHIEVEMENTS.filter((x) => !x.later).length;
    const when = st.ach?.[achId] ? new Date(st.ach[achId]) : new Date();
    text(g, `${when.getFullYear()}/${when.getMonth() + 1}/${when.getDate()}　・　成就 ${got}/${all}`, SIZE / 2, 900, 30, '#a08a84', 600, 'center');
    footer(g, `和${petName(st, st.active)}一起解鎖的`);
    return c;
  }

  // ---------- 魚卡 ----------
  async function fish(st, sp) {
    const f = FISH()[sp], d = st.fish?.dex?.[sp];
    const [c, g] = canvas();
    g.fillStyle = '#eaf4fa'; g.fillRect(0, 0, SIZE, SIZE);
    // 魚缸背景（208×104 放大 5 倍）
    const bg = await loadImg('sprites/items/aquarium.png');
    round(g, 20, 40, 1040, 520, 0); g.save(); g.clip();
    g.drawImage(bg, 20, 40, 1040, 520); g.restore();
    g.lineWidth = 16; g.strokeStyle = '#d8a57e'; round(g, 28, 48, 1024, 504, 10); g.stroke();
    // 魚（整數倍放大）
    const fimg = await loadImg(`sprites/fish/${sp}.png`);
    const k = Math.max(3, Math.floor(Math.min(620 / fimg.width, 380 / fimg.height)));
    g.drawImage(fimg, Math.round(SIZE / 2 - (fimg.width * k) / 2), Math.round(290 - (fimg.height * k) / 2), fimg.width * k, fimg.height * k);
    // 文字
    const rare = RARE()[f.rare];
    const rareBg = { 1: '#e2f0e8', 2: '#e2ecf8', 3: '#fbe6cf', 4: '#f9d77a' }[f.rare], rareFg = { 1: '#3f8a63', 2: '#3f6a9a', 3: '#b8662f', 4: '#7a4a00' }[f.rare];
    text(g, d?.n > 1 ? '我釣到了！' : '第一次釣到！', 72, 650, 40, '#4f7ea0', 800);
    const nw = text(g, f.name, 72, 750, 96, INK, 800);
    chip(g, rare.name, 72 + nw + 24, 728, rareBg, rareFg, 34);
    text(g, `${d?.best ?? f.cm[0]} 公分`, 72, 840, 64, '#c4557a', 800);
    text(g, `${f.where === 'sea' ? '海邊' : '池塘'}${f.night ? '・晚上才出現' : ''}・${f.desc}`, 72, 900, 32, SOFT, 500);
    const got = Object.keys(st.fish?.dex || {}).length, all = Object.keys(FISH()).length;
    text(g, `圖鑑 ${got}/${all}`, SIZE - 72, 650, 34, '#4f7ea0', 700, 'right');
    footer(g, '在網頁底部釣魚・Chrome 擴充功能');
    return c;
  }

  globalThis.WEBPET_SHARE = { pet, ach, fish };
})();
