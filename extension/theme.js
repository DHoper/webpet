// 共用外觀：顏色、像素字型、像素框、像素圖示。小視窗、網頁上的寵物、釣魚、分享圖都用這一份，看起來才是同一個世界。
// - WEBPET_THEME.C       顏色
// - WEBPET_THEME.css()   一段 CSS（變數＋共用樣式），放進 Shadow DOM 或小視窗的 <style>
// - WEBPET_THEME.font()  載入像素字型（俐方體11號，fonts/px.woff2，OFL 授權）
// - WEBPET_THEME.icon(n) 像素圖示的 data URL（當 CSS mask 用，顏色跟著 currentColor）
(() => {
  if (globalThis.WEBPET_THEME) return;

  const C = {
    paper: '#F4F2FB',  // 底色：帶一點紫的白
    panel: '#FFFFFF',
    well: '#ECE9F6',   // 凹下去的地方（進度條底、分頁列）
    line: '#D9D5EC',
    ink: '#33305A',    // 字：深靛藍，不用黑
    sub: '#69658E',
    pink: '#FF6F9E', pinkSoft: '#FFE7F0', pinkDeep: '#D9487A',   // 親密、主要按鈕
    gold: '#F6B93B', goldSoft: '#FFF3D1', goldDeep: '#B9781A',   // 小魚乾、成就
    mint: '#4FBF90', mintSoft: '#DDF4EA', mintDeep: '#2F8F68',   // 成長、狀態好
    sky: '#6FB3EC', skySoft: '#E1F0FC', skyDeep: '#3C86C4',      // 釣魚、水
    warn: '#F08A4B', warnSoft: '#FFEBDD',
    sky1: '#DCEBFF', grass: '#A6DDB4', grassDeep: '#7CC795',     // 小房間的天空和草地
  };

  // 像素框：8×8 格，轉角是兩階的「像素圓角」，邊框一格。用 border-image 切九宮格，border-width 6px = 每格 2px
  function frame(stroke, fill) {
    const rows = ['..oooo..', '.offffo.', 'offffffo', 'offffffo', 'offffffo', 'offffffo', '.offffo.', '..oooo..'];
    let r = '';
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${ch === 'o' ? stroke : fill}"/>`;
    }));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8" shape-rendering="crispEdges">${r}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  // 像素圖示：12×12，a = 主色（mask 用，實際顏色由 CSS 決定）
  const ICONS = {
    paw: ['............', '...aa..aa...', '...aa..aa...', '.aa......aa.', '.aa.aaaa.aa.', '...aaaaaa...', '..aaaaaaaa..', '..aaaaaaaa..', '..aaa..aaa..', '............', '............', '............'],
    shop: ['.aaaaaaaaaa.', 'aa.aa.aa.aaa', 'aa.aa.aa.aaa', 'aaaaaaaaaaaa', '.aa.aa.aa.a.', '............', '.a........a.', '.a.aaa....a.', '.a.a.a.aa.a.', '.a.a.a.aa.a.', '.aaaaaaaaaa.', '............'],
    store: ['.aaaaaaaaaa.', 'aaaaaaaaaaaa', 'a.aa.aa.aa.a', '.a..a..a..a.', '............', '.a........a.', '.a.aaa.aa.a.', '.a.a.a.aa.a.', '.a.a.a....a.', '.a.a.a....a.', 'aaaaaaaaaaaa', '............'],
    cart: ['............', 'aa..........', '.a..........', '.aaaaaaaaaaa', '.aa.a.a.a.aa', '.aaaaaaaaaa.', '..a.a.a.a.a.', '..aaaaaaaaa.', '..a.........', '..aaaaaaaaa.', '...aa...aa..', '...aa...aa..'],
    bag: ['....aaaa....', '...a....a...', '.aaaaaaaaaa.', 'aaaaaaaaaaaa', 'aa........aa', 'aa.aaaaaa.aa', 'aa.a....a.aa', 'aa.aaaaaa.aa', 'aa........aa', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '............'],
    fish: ['............', '............', '....aaaa....', '..aaaaaaa..a', '.aa.aaaaaaaa', 'aaaaaaaaaaa.', '.aaaaaaaaaaa', '..aaaaaaa..a', '....aaaa....', '............', '............', '............'],
    clock: ['...aaaaaa...', '..aa....aa..', '.a...aa...a.', 'a....aa....a', 'a....aa....a', 'a....aaaa..a', 'a....aaaa..a', 'a..........a', '.a........a.', '..aa....aa..', '...aaaaaa...', '............'],
    star: ['.....aa.....', '.....aa.....', '....aaaa....', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '...aaaaaa...', '...aaaaaa...', '..aaa..aaa..', '..aa....aa..', '.aa......aa.', '............'],
    gear: ['....aaaa....', '.a..aaaa..a.', '.aaaaaaaaaa.', '..aaaaaaaa..', 'aaaaa..aaaaa', 'aaaa....aaaa', 'aaaa....aaaa', 'aaaaa..aaaaa', '..aaaaaaaa..', '.aaaaaaaaaa.', '.a..aaaa..a.', '....aaaa....'],
    moon: ['....aaaa....', '..aaaa......', '.aaaa.......', '.aaa........', 'aaaa........', 'aaaa........', 'aaaa........', 'aaaaa.......', '.aaaaa....a.', '.aaaaaaaaaa.', '..aaaaaaaa..', '....aaaa....'],
    sun: ['.....aa.....', '.a...aa...a.', '..a......a..', '....aaaa....', '...aaaaaa...', 'aa.aaaaaa.aa', 'aa.aaaaaa.aa', '...aaaaaa...', '....aaaa....', '..a......a..', '.a...aa...a.', '.....aa.....'],
    hide: ['..........aa', '..........aa', '....a.....aa', '....aa....aa', 'aaaaaaa...aa', 'aaaaaaaa..aa', 'aaaaaaa...aa', '....aa....aa', '....a.....aa', '..........aa', '..........aa', '............'],
    camera: ['............', '...aaaa.....', '.aaaaaaaaaa.', 'aaaaaaaaaaaa', 'aaaa....aaaa', 'aaa..aa..aaa', 'aaa.aaaa.aaa', 'aaa..aa..aaa', 'aaaa....aaaa', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '............'],
    share: ['.....aa.....', '....aaaa....', '...aaaaaa...', '..aa.aa.aa..', '.....aa.....', '.....aa.....', '.....aa.....', 'aa...aa...aa', 'aa........aa', 'aa........aa', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa'],
    gem: ['............', '..aaaaaaaa..', '.aa..aa..aa.', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', '.aa.aaaa.aa.', '..aa.aa.aa..', '...aa..aa...', '....aaaa....', '.....aa.....', '............', '............'],
    compass: ['....aaaa....', '..aa.aa.aa..', '.a..aaaa..a.', '.a..aaaa..a.', 'a....aa....a', 'a...a..a...a', 'a...a..a...a', 'a....aa....a', '.a...aa...a.', '.a........a.', '..aa....aa..', '....aaaa....'],
    flag: ['.aaaaaaa....', '.aaaaaaaaa..', '.aaaaaaaaaaa', '.aaaaaaaaa..', '.aaaaaaa....', '.a..........', '.a..........', '.a..........', '.a..........', '.a..........', 'aaa.........', '............'],
    x: ['............', '............', '..aa....aa..', '..aaa..aaa..', '...aaaaaa...', '....aaaa....', '....aaaa....', '...aaaaaa...', '..aaa..aaa..', '..aa....aa..', '............', '............'],
    heart: ['............', '.aaa....aaa.', 'aaaaa..aaaaa', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '...aaaaaa...', '....aaaa....', '.....aa.....', '............'],
    sprout: ['............', '.aaa....aaa.', 'aaaaa..aaaaa', 'aaaaaa.aaaa.', '.aaaa.aaa...', '.....aa.....', '.....aa.....', '.....aa.....', '.....aa.....', '...aaaaaa...', '..aaaaaaaa..', '............'],
    bolt: ['......aaa...', '.....aaa....', '....aaa.....', '...aaa......', '..aaaaaaaa..', '.aaaaaaaa...', '......aaa...', '.....aaa....', '....aaa.....', '...aa.......', '..a.........', '............'],
    drop: ['.....a......', '.....aa.....', '....aaaa....', '....aaaa....', '...aaaaaa...', '..aaaaaaaa..', '..aaa.aaaa..', '..aa.aaaaa..', '..aa.aaaaa..', '...aaaaaa...', '....aaaa....', '............'],
    bowl: ['............', '............', '...a.a.a....', '..a.a.a.a...', '............', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '.aaaaaaaaaa.', '..aaaaaaaa..', '...aaaaaa...', '............'],
    smile: ['...aaaaaa...', '..aaaaaaaa..', '.aaaaaaaaaa.', 'aaa.aaaa.aaa', 'aaa.aaaa.aaa', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', 'aa.aaaaaa.aa', 'aaa......aaa', '.aaaaaaaaaa.', '..aaaaaaaa..', '...aaaaaa...'],
    lock: ['....aaaa....', '...a....a...', '..a......a..', '..a......a..', '.aaaaaaaaaa.', '.aaaaaaaaaa.', '.aaaaa.aaaa.', '.aaaa...aaa.', '.aaaaa.aaaa.', '.aaaaa.aaaa.', '.aaaaaaaaaa.', '............'],
    box: ['............', '.aaaaaaaaaa.', '.a........a.', '.a........a.', '.a........a.', '.a........a.', '.a........a.', '.a........a.', '.a........a.', '.a........a.', '.aaaaaaaaaa.', '............'],
    tomato: ['....a..a....', '.....aa.....', '..aaa..aaa..', '.aaaaaaaaaa.', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '.aaaaaaaaaa.', '..aaaaaaaa..', '....aaaa....'],
    check: ['............', '............', '..........aa', '.........aaa', '........aaa.', 'aa.....aaa..', 'aaa...aaa...', '.aaa.aaa....', '..aaaaa.....', '...aaa......', '............', '............'],
    pen: ['............', '.........aa.', '........aaaa', '.......aaaa.', '......aaaa..', '.....aaaa...', '....aaaa....', '...aaaa.....', '..aaaa......', '..aaa.......', '.aa.........', '............'],
    pin: ['............', '....aaaa....', '...aaaaaa...', '...aa..aa...', '...aa..aa...', '...aaaaaa...', '....aaaa....', '.....aa.....', '.....aa.....', '.....aa.....', '..aaaaaaaa..', '............'],
    minus: ['............', '............', '............', '............', '............', '..aaaaaaaa..', '..aaaaaaaa..', '............', '............', '............', '............', '............'],
    plus: ['............', '.....aa.....', '.....aa.....', '.....aa.....', '.....aa.....', '.aaaaaaaaaa.', '.aaaaaaaaaa.', '.....aa.....', '.....aa.....', '.....aa.....', '.....aa.....', '............'],
    hammer: ['............', '..aaaaaaa...', '.aaaaaaaaa..', '.aaaaaaaaa..', '..aaaaaaa...', '.....aa.....', '.....aa.....', '.....aa.....', '.....aa.....', '.....aa.....', '.....aa.....', '............'],
    back: ['............', '....a.......', '...aa.......', '..aaaaaaaa..', '.aaaaaaaaa..', '..aaaaaaaa..', '...aa.......', '....a.......', '............', '............', '............', '............'],
    poop: ['............', '.....a......', '....aaa.....', '....aaaa....', '...aaaaaa...', '..aaaaaaa...', '..aaaaaaaa..', '.aaaaaaaaaa.', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '............'],
  };
  const iconCache = {};
  function icon(name) {
    if (iconCache[name]) return iconCache[name];
    const rows = ICONS[name] || ICONS.star;
    let r = '';
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'a') r += `M${x} ${y}h1v1h-1z`; }));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges"><path d="${r}" fill="#000"/></svg>`;
    return (iconCache[name] = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }

  const PX = '"webpet px", "webpet px2", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
  const SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

  // 共用 CSS。scope 是放變數的選擇器：小視窗用 :root，Shadow DOM 用 :host
  function css(scope = ':host') {
    const f = (a, b) => frame(a, b);
    return `
${scope} {
  --wp-px: ${PX}; --wp-sans: ${SANS};
  ${Object.entries(C).map(([k, v]) => `--wp-${k}: ${v};`).join(' ')}
  --wp-f-panel: ${f(C.line, C.panel)};
  --wp-f-well: ${f(C.well, C.well)};
  --wp-f-ink: ${f(C.ink, C.panel)};
  --wp-f-pick: ${f(C.pink, C.pinkSoft)};
  --wp-f-pink: ${f(C.pinkDeep, C.pink)};
  --wp-f-gold: ${f(C.goldDeep, C.goldSoft)};
  --wp-f-sky: ${f(C.skyDeep, C.sky)};
  --wp-f-skysoft: ${f(C.sky, C.skySoft)};
  --wp-f-mint: ${f(C.mintDeep, C.mint)};
  --wp-f-dark: ${f(C.ink, C.ink)};
  --wp-f-paper: ${f(C.line, C.paper)};
}
.px { border: 6px solid transparent; border-image: var(--wp-f-panel) 3 fill / 6px / 0 stretch; background: none; }
.px.thin { border-width: 3px; border-image-width: 3px; }
.ic { display: inline-block; flex: none; width: 24px; height: 24px; background-color: currentColor;
      -webkit-mask: var(--ic) center / 100% 100% no-repeat; mask: var(--ic) center / 100% 100% no-repeat; }
.ic.s { width: 12px; height: 12px; }
.ic.m { width: 18px; height: 18px; }
`;
  }

  // 像素字型：用 ArrayBuffer 建 FontFace，不受網站 CSP 的 font-src 限制
  let fontP = null;
  function font() {
    if (fontP) return fontP;
    fontP = (async () => {
      try {
        if ([...document.fonts].some((x) => x.family.replace(/"/g, '') === 'webpet px')) return true;
        const u = (globalThis.chrome?.runtime?.getURL) ? chrome.runtime.getURL('fonts/px.woff2') : 'fonts/px.woff2';
        const buf = await (await fetch(u)).arrayBuffer();
        const ff = new FontFace('webpet px', buf);
        await ff.load();
        document.fonts.add(ff);
        return true;
      } catch { return false; }
    })();
    return fontP;
  }

  // 小字型裡沒有的字（自己取的名字等）：用到才載入同一套字型的其他字（webpet px2），不換字型
  let moreP = null, have = null;
  function more(text, force) {
    if (moreP) return moreP;
    if (!force) {
      have ||= new Set(globalThis.WEBPET_FONT_CHARS || '');
      if (!have.size || ![...String(text || '')].some((c) => c.codePointAt(0) >= 0x2E80 && !have.has(c))) return Promise.resolve(false);
    }
    moreP = (async () => {
      try {
        if ([...document.fonts].some((x) => x.family.replace(/"/g, '') === 'webpet px2')) return true;
        const u = (globalThis.chrome?.runtime?.getURL) ? chrome.runtime.getURL('fonts/px-more.woff2') : 'fonts/px-more.woff2';
        const ff = new FontFace('webpet px2', await (await fetch(u)).arrayBuffer());
        await ff.load(); document.fonts.add(ff); return true;
      } catch { return false; }
    })();
    return moreP;
  }

  globalThis.WEBPET_THEME = { C, frame, icon, css, font, more, PX, SANS, ICONS };
})();

// 退場：擴充功能更新或重新載入後，舊版放在分頁裡的程式不會自己消失（計時器、事件還在跑）。
// 每更新一次就多一份在背景空轉，網頁會越來越卡。這裡統一登記，失效時全部收掉；
// 新版一載入就廣播 webpet:bye，舊的幾份馬上退場，不用等它們自己發現。
(() => {
  // 同一個版本已經有一份在跑：不重來。舊版留下的（已經失效）：收掉，連用到才載入的魚缸、農場一起清掉，讓新版重新載入
  const prev = globalThis.WEBPET_LIFE;
  if (prev && prev.alive()) return;
  if (prev) { prev.die(); for (const k of ['WEBPET_ANGLE', 'WEBPET_FISHING', 'WEBPET_FARMSCENE', 'WEBPET_FARM']) delete globalThis[k]; }
  const ivs = new Set(), ls = new Set(), cbs = [];
  let dead = false;
  function die() {
    if (dead) return;
    dead = true;
    for (const i of ivs) clearInterval(i);
    for (const e of ls) e[0].removeEventListener(e[1], e[2], e[3]);
    ivs.clear(); ls.clear();
    for (const f of cbs) { try { f(); } catch {} }
  }
  const alive = () => { if (dead) return false; if (globalThis.chrome?.runtime?.id) return true; die(); return false; };
  const cap = (o) => !!(o === true || o?.capture);
  const every = (f, ms) => { const id = setInterval(() => { if (alive()) f(); }, ms); ivs.add(id); return id; };
  const on = (o, t, f, opt) => { o.addEventListener(t, f, opt); ls.add([o, t, f, opt]); };
  const off = (o, t, f, opt) => { o.removeEventListener(t, f, opt); for (const e of ls) if (e[0] === o && e[1] === t && e[2] === f && cap(e[3]) === cap(opt)) ls.delete(e); };
  if (globalThis.document && location.protocol !== 'chrome-extension:') {
    document.dispatchEvent(new CustomEvent('webpet:bye'));
    document.addEventListener('webpet:bye', die);
    ivs.add(setInterval(alive, 3000));
  }
  globalThis.WEBPET_LIFE = { alive, die, every, on, off, onDie: (f) => cbs.push(f), get dead() { return dead; } };
})();
