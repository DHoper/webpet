// 垂釣：自己拉竿子往後甩出去，浮標落水後就一直等。魚上鉤時浮標會一直往下沉，要你自己收竿：
// 一條魚 1.5～3 小時：甩竿後 90 分鐘內不會有魚咬，最晚 3 小時一定咬（餌、浮標讓牠早點來）。上鉤後點竿子收：普通的魚等你一小時，稀有的大魚等 2 分鐘。收上來之後再自己甩下一竿。
// 魚跑掉了也要重新等：工作時沒空理牠，不會一直有新的魚來咬、一直叫你
// 裝備：釣竿（大魚跑不掉、金竿稀有多）、捲線器（魚等你久一點）、浮標（咬得勤一點），階級看 WEBPET_WORLD.tier
// 核心（狀態、時間推進）小視窗和網頁共用；網頁上的池塘在 anglepond.js（要用到才載入）。
(() => {
  if (globalThis.WEBPET_ANGLE) return;
  const ST = () => globalThis.WEBPET_STATE;
  const FISH = () => globalThis.WEBPET_FISH;
  const CAP = Infinity;      // 不限條數（舊版的魚簍上限拿掉了）
  const KEEP = 30;           // 只記最近釣到的 30 條給畫面用；總數另外算
  const BITE = 1 / 30;       // 每分鐘上鉤機率（等待期過後平均 30 分鐘；沒餌沒浮標時平均兩小時一條）
  const LIVE = 2 * 60e3;     // 大魚等你的時間
  const HOOK = 60 * 60e3;    // 普通的魚掛在鉤上等你的時間（工作到一半不用急著回來）
  const WAIT = 90 * 60e3;    // 甩竿之後（或上一條跑掉之後）至少等 90 分鐘才會有魚咬（不要一直打斷人）
  const MAXW = 180 * 60e3;   // 最晚 3 小時一定有魚咬
  const isNight = (t) => { const h = new Date(t).getHours(); return h >= 19 || h < 5; };

  function start(s, where = 'pond', lucky = false) {
    s.angle = { where, t0: Date.now(), last: Date.now(), got: [], lost: 0, bite: null, lucky, min: false, cast: false, u: 0.4, bait: null };
    return s.angle;
  }
  function stop(s) { const a = s.angle; s.angle = null; return a; }
  const full = () => false;
  const count = (a) => (a ? a.n ?? a.got.length : 0);
  const big = (b) => !!b && (b.big ?? FISH()[b.sp]?.rare >= 3);
  function land(s, f, hooks) {
    const r = ST().catchFish(s, f.sp, f.cm, hooks);
    const a = s.angle;
    a.n = count(a) + 1;
    a.got.push({ sp: f.sp, cm: f.cm });
    if (a.got.length > KEEP) a.got.splice(0, a.got.length - KEEP);
    return r;
  }
  // 時間往前推：一分鐘一分鐘抽。鉤上有魚就不會再有別的魚咬；沒人收就跑掉
  function tick(s, now = Date.now(), hooks) {
    const a = s?.angle;
    if (!a) return 0;
    const sk = ST().skillAt(s, 'fish'), skId = ST().helper(s, 'fish');
    let changed = 0;
    const mins = Math.floor((now - a.last) / 60000);
    if (a.cast === false) { if (mins > 0) a.last += mins * 60000; return 0; }   // 線還沒甩出去
    for (let i = 0; i < Math.min(mins, 720); i++) {
      const tm = a.last + (i + 1) * 60000;
      if (a.bite && tm > a.bite.until) { a.bite = null; a.lost++; a.castAt = tm; changed++; }   // 跑掉了：重新等
      if (a.bite) continue;
      if (tm < (a.castAt ?? 0) + WAIT) continue;
      const bt = BAIT[a.bait] || {};
      if (tm < (a.castAt ?? 0) + MAXW && Math.random() > BITE * (sk === 'alert' ? ST().skillBoost(s, 1.15, skId) : 1) * (bt.bite || 1) * [1, 1.1, 1.2, 1.3][globalThis.WEBPET_WORLD?.tier?.(s, 'float') || 0]) continue;   // 浮標：咬得勤一點
      const f = ST().rollFish({ where: a.where, night: isNight(tm), lucky: luck(s, sk, a), lure: bt.lure });   // 長頸鹿看得遠
      if (a.bait) { s.inv[a.bait] = (s.inv[a.bait] || 0) - 1; if (s.inv[a.bait] <= 0) delete s.inv[a.bait]; a.bait = null; }   // 餌被吃掉了
      const isBig = FISH()[f.sp].rare >= 3;
      a.bite = { ...f, big: isBig, until: tm + (isBig ? LIVE * (sk === 'alert' ? ST().skillBoost(s, 2, skId) : 1) : HOOK) * [1, 1.5, 2, 3][globalThis.WEBPET_WORLD?.tier?.(s, 'reel') || 0] };   // 捲線器：等你久一點   // 暹羅會叫你：大魚等久一倍
      changed++;
    }
    if (mins > 0) a.last += mins * 60000;
    if (a.bite && now > a.bite.until) { a.castAt = a.bite.until; a.bite = null; a.lost++; changed++; }
    return changed;
  }
  // 稀有魚加成：長頸鹿技能、幸運池、金釣竿（再 ×1.25，沒有其他加成時 1.3 倍）
  function luck(s, sk, a) {
    let L = a.lucky === true ? 1.6 : typeof a.lucky === 'number' ? a.lucky : 0;
    const ft = globalThis.WEBPET_WORLD?.tier?.(s, 'float') || 0;
    if (globalThis.WEBPET_WORLD?.tier?.(s, 'rod') >= 3) L = L ? L * 1.25 : 1.3;
    if (ft >= 3 && isNight(Date.now())) L = L ? L * 1.15 : 1.2;   // 夜光浮標：晚上稀有的多一點
    return L || false;
  }
  // 甩竿：u＝浮標落在水面的哪裡（0～1）
  function cast(s, u) { const a = s.angle; if (!a) return; a.cast = true; a.u = u; a.last = a.castAt = Date.now(); a.bait = s.bait && s.inv[s.bait] > 0 ? s.bait : null; }
  // 餌：蚯蚓＝咬得勤，假餌＝容易來大魚。魚咬下去就吃掉一個
  const BAIT = { worm: { bite: 1.8 }, mealworm: { bite: 2.3 }, lure: { bite: 1.2, lure: true }, shrimp: { bite: 1.6, lure: true } };
  // 沒魚的時候把線收回來
  function pullIn(s) { const a = s.angle; if (!a || a.bite) return; a.cast = false; }
  // 收竿：收到了或跑了（大魚線斷時，黃金獵犬一半機會跳下水叼回來）
  function reel(s, ok, hooks) {
    const a = s.angle;
    if (!a?.bite) return null;
    const f = a.bite; a.bite = null;
    // 收完自動再甩回同一個地方（只有第一竿要自己甩）；餌沒了就不掛
    a.cast = true; a.last = a.castAt = Date.now(); a.bait = s.bait && s.inv[s.bait] > 0 ? s.bait : null;
    if (!ok && !(big(f) && ST().skillAt(s, 'fish') === 'retrieve' && Math.random() < 0.5 * ST().skillK(s, ST().helper(s, 'fish')))) { a.lost++; return null; }
    return land(s, f, hooks);
  }
  const mins = (a, now = Date.now()) => Math.floor((now - a.t0) / 60000);
  // 魚簍倒空：魚早就進水桶了，這裡只是清空計數，繼續釣
  function empty(s) { if (!s.angle) return false; s.angle.got = []; s.angle.last = Date.now(); return true; }

  globalThis.WEBPET_ANGLE = { BAIT, CAP, LIVE, HOOK, WAIT, MAXW, BITE, start, stop, tick, reel, full, count, mins, empty, big, cast, pullIn };
})();
