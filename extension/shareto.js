// 分享到社群：先把圖複製起來（貼文時直接貼上），再打開各家的發文頁，文字和連結先幫你填好。
// 系統有「分享」選單（Windows、ChromeOS）就多一顆「分享…」直接帶圖片。小視窗和分享頁共用。
(() => {
  const L = () => globalThis.WEBPET_LINKS || {};
  const link = () => L().store || L().site || '';
  const TAGS = ' #點點生活 #網頁寵物';
  const open = (url) => (chrome.tabs?.create ? chrome.tabs.create({ url }) : window.open(url, '_blank', 'noopener'));
  async function copy(blob) {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch { return false; }
  }
  const SITES = [
    ['X', (t, u) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t + TAGS)}&url=${encodeURIComponent(u)}`],
    ['Threads', (t, u) => `https://www.threads.net/intent/post?text=${encodeURIComponent(`${t}${TAGS}\n${u}`)}`],
    ['Facebook', (t, u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}&quote=${encodeURIComponent(t)}`],
    ['LINE', (t, u) => `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`],
  ];
  // box：放按鈕的地方；get()：回傳 { blob, name, text }；toast：提示
  function mount(box, get, toast) {
    box.innerHTML = '';
    const file = () => { const g = get(); return new File([g.blob], `點點生活-${g.name}.png`, { type: 'image/png' }); };
    if (navigator.canShare) {
      const b = document.createElement('button'); b.className = 'btn px sm st-native'; b.textContent = '分享…';
      b.addEventListener('click', async () => {
        const g = get(), f = file();
        if (!navigator.canShare({ files: [f] })) { b.hidden = true; return; }
        try { await navigator.share({ files: [f], text: `${g.text}${TAGS} ${link()}` }); } catch { /* 取消 */ }
      });
      try { if (!navigator.canShare({ files: [new File([new Blob(['x'])], 'x.png', { type: 'image/png' })] })) b.hidden = true; } catch { b.hidden = true; }
      box.appendChild(b);
    }
    for (const [name, url] of SITES) {
      const b = document.createElement('button'); b.className = 'btn px sm'; b.textContent = name;
      b.title = `圖片會先複製起來，到${name}貼上就有圖`;
      b.addEventListener('click', async () => {
        const g = get(), ok = await copy(g.blob);
        toast?.(ok ? '圖片複製好了，發文時貼上' : '先按「下載圖片」再附上');
        open(url(g.text, link()));
      });
      box.appendChild(b);
    }
  }
  globalThis.WEBPET_SHARETO = { mount, copy, link };
})();
