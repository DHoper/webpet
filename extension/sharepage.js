// 分享頁：網頁上點「分享」打開，#kind=fish&sp=fi10 / #kind=find&k=fo_trilobite / #kind=pet / #kind=family / #kind=week
(async () => {
  const $ = (id) => document.getElementById(id);
  const toast = (t) => {
    const el = $('toast'); el.innerHTML = '<span></span><button class="toast-x" title="關閉" aria-label="關閉"><i class="ic s"></i></button>';
    el.firstChild.textContent = t; el.querySelector('.ic').style.setProperty('--ic', globalThis.WEBPET_THEME.icon('x'));
    el.querySelector('button').addEventListener('click', () => { clearTimeout(toast.t); el.classList.remove('show'); });
    el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200);
  };
  const q = new URLSearchParams(location.hash.slice(1)), kind = q.get('kind');
  const ST = globalThis.WEBPET_STATE, SH = globalThis.WEBPET_SHARE, I = globalThis.WEBPET_ITEMS, F = globalThis.WEBPET_FISH, CAT = globalThis.WEBPET_CATALOG;
  let atlas = { units: {}, anims: [] };
  try { atlas = await (await fetch('sprites/atlas.json')).json(); } catch { /* 沒有圖 */ }
  const st = await ST.load();
  const nm = (id) => st.owned[id]?.nick || CAT[id]?.name || '';
  const jobs = {
    fish: () => [SH.fish(st, q.get('sp')), `釣到-${F[q.get('sp')].name}`, `在網頁上釣到${F[q.get('sp')].name}，${st.fish?.dex?.[q.get('sp')]?.best ?? ''} 公分！`],
    find: () => [SH.find(st, atlas, q.get('k')), `挖到-${I[q.get('k')].name}`, `在網頁上挖到${I[q.get('k')].name}！`],
    pet: () => [SH.pet(st, atlas, st.active, st.shareDeco), `我的${nm(st.active)}`, `我在網頁上養了一隻${CAT[st.active]?.name || ''}`],
    family: () => [SH.family(st, atlas, st.shareDeco), '全家福', `我家的 ${Object.keys(st.owned).length} 隻動物都住在網頁上`],
    week: () => [SH.week(st, atlas, st.shareDeco), '這週回顧', `這週和${nm(st.active)}的陪伴紀錄`],
    ach: () => { const a = globalThis.WEBPET_ACHIEVEMENTS.find((x) => x.id === q.get('id')); return [SH.ach(st, atlas, q.get('id')), `成就-${a?.name || ''}`, `和${nm(st.active)}一起解鎖了「${a?.name || ''}」`]; },
  };
  const [make, name, text] = (jobs[kind] || jobs.pet)();
  $('sh-title').textContent = name.replace(/-/, '：');
  const cv = await make, blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  $('share-img').src = URL.createObjectURL(blob);
  $('share-dl').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `點點生活-${name}.png`; a.click(); });
  $('share-copy').addEventListener('click', async () => toast((await globalThis.WEBPET_SHARETO.copy(blob)) ? '複製好了，貼到聊天或貼文裡' : '這個瀏覽器不能複製圖片，請用下載'));
  globalThis.WEBPET_SHARETO.mount($('share-to'), () => ({ blob, name, text }), toast);
})();
