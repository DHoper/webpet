// 背景：Alt+P 快捷鍵、番茄鐘計時、喝水／起身提醒。
// 番茄鐘和提醒用 chrome.alarms，關掉小視窗也會照常計時；時間到會跳系統通知，網頁上的寵物也會有反應。
importScripts('pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'angle.js', 'store.js', 'state.js');
const S = globalThis.WEBPET_STATE;

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}
async function tellTab(msg) {
  const tab = await activeTab();
  if (tab?.id) chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
}
// 提醒：讓目前分頁的動物說。你把動物關掉、叫牠躲起來、或這個網站設成不顯示：就不提醒（也不跳系統通知）
// 只有瀏覽器不在前面、或在動物去不了的頁面（瀏覽器設定頁之類）才改用系統通知
async function remind(kind, id, title, message) {
  try {
    const cfg = (await chrome.storage.sync.get('webpet_settings')).webpet_settings || {};
    if (cfg.enabled === false) return;
    const tab = await activeTab(), win = await chrome.windows.getLastFocused().catch(() => null);
    if (tab?.id && win?.focused) {
      const r = await chrome.tabs.sendMessage(tab.id, { type: 'remind', kind }).catch(() => null);
      if (r?.spoke || r?.off) return;
    }
  } catch {}
  notify(id, title, message);
}
function notify(id, title, message) {
  chrome.notifications.create(id + Date.now(), { type: 'basic', iconUrl: 'icons/128.png', title, message, priority: 1 });
}

// 點通知：打開小視窗（瀏覽器不讓開就算了）
chrome.notifications.onClicked.addListener((id) => { chrome.notifications.clear(id); chrome.action.openPopup?.().catch(() => {}); });

chrome.commands.onCommand.addListener((cmd) => {
  if (cmd === 'toggle-hide') tellTab({ type: 'toggle-hide' });
});

// 提醒排程：依存檔設定重設
async function syncReminders() {
  const s = await S.load();
  for (const kind of ['water', 'stand']) {
    const name = 'remind-' + kind;
    const mins = s.remind[kind];
    const cur = await chrome.alarms.get(name);
    if (!s.remind.on || !mins) { if (cur) chrome.alarms.clear(name); continue; }
    if (!cur || cur.periodInMinutes !== mins) chrome.alarms.create(name, { delayInMinutes: mins, periodInMinutes: mins });
  }
}

async function syncPomo() {
  const s = await S.load();
  const cur = await chrome.alarms.get('pomo');
  if (s.pomo.mode === 'idle') { if (cur) chrome.alarms.clear('pomo'); return; }
  if (!cur || Math.abs(cur.scheduledTime - s.pomo.endsAt) > 1500) chrome.alarms.create('pomo', { when: Math.max(Date.now() + 500, s.pomo.endsAt) });
}

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === 'badge') return badge();
  if (a.name === 'pomo') {
    const { s, base } = await loadB();
    if (s.pomo.mode === 'idle') return;
    const was = S.pomoFinish(s);
    if (was === 'focus') {
      S.pomoStart(s, 'break');
      await commit(s, base);
      remind('focusEnd', 'pomo', '專心結束', `+${globalThis.WEBPET_EARN.pomodoro} 小魚乾，休息 ${s.pomo.brk} 分鐘`);
    } else {
      await commit(s, base);
      remind('breakEnd', 'pomo', '休息結束', '要再專心一輪嗎？');
    }
    return;
  }
  if (a.name.startsWith('remind-')) {
    const kind = a.name.slice(7);
    const s = await S.load();
    if (!s.remind.on || s.pomo.mode === 'focus') return; // 專心時段不打擾
    remind(kind, a.name, kind === 'water' ? '喝水時間' : '起來動一動', kind === 'water' ? '喝口水吧' : '站起來伸展一下');
  }
});

// 工具列圖示上的小標記：有魚上鉤＝紅色「!」；其他在等你的事（收成、旅行回來、魚餓、東西做滿、週目標可領）＝件數
// 背景寫回存檔前再讀一次：讀進來之後別處（小視窗按了休息、網頁上的動物）又寫過，就三方合併，不要用舊的蓋掉
async function loadB() {
  const raw = (await chrome.storage.local.get(S.KEY))[S.KEY], base = JSON.stringify(raw ?? null);
  return { s: S.fromRaw(raw ? JSON.parse(base) : raw), base };
}
async function commit(s, base) {
  const cur = (await chrome.storage.local.get(S.KEY))[S.KEY];
  if (cur && base !== 'null' && JSON.stringify(cur) !== base) s = S.repair(S.merge3(JSON.parse(base), s, cur));
  s._w = 'bg'; await chrome.storage.local.set({ [S.KEY]: s });
  return s;
}
let badgeQ = Promise.resolve();
function badge() { return (badgeQ = badgeQ.then(badgeRun, badgeRun)); }   // 一次跑一個，不要兩份同時算
async function badgeRun() {
  try {
    let { s, base } = await loadB(); const now = Date.now();
    // 點點小舖：關著小視窗時客人照樣上門，有新客人在櫃台就存回去，圖示上的件數也會算
    if (s.store) { const o = globalThis.WEBPET_STORE.tick(s, now); if (o.changed) s = await commit(s, base); }
    const al = S.alerts(s, now), bite = al.bite, n = S.badgeCount(al);
    await chrome.action.setBadgeBackgroundColor({ color: bite ? '#E0533F' : '#F2A93B' });
    await chrome.action.setBadgeText({ text: bite ? '!' : n ? String(n) : '' });
  } catch (e) { console.warn('[webpet] badge', e); }
}
chrome.alarms.create('badge', { periodInMinutes: 5 });
chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'local' && ch[S.KEY]) { syncPomo(); syncReminders(); badge(); }
});
chrome.runtime.onStartup.addListener(() => { syncPomo(); syncReminders(); badge(); });
chrome.runtime.onInstalled.addListener(() => { syncPomo(); syncReminders(); });

// 安裝或更新後，已經開著的分頁不用重新整理：直接把寵物放進去
chrome.runtime.onInstalled.addListener(async () => {
  const files = chrome.runtime.getManifest().content_scripts[0].js;
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] }).catch(() => []);
  for (const t of tabs) {
    if (t.discarded || !t.id) continue;
    chrome.scripting.executeScript({ target: { tabId: t.id }, files }).catch(() => {});
  }
});

// 魚缸、農場的程式平常不載入，網頁上要打開時才放進那個分頁（只接受這幾支）
const LAZY_OK = new Set(['fish.js', 'farmscene.js', 'farm.js', 'anglepond.js']);
chrome.runtime.onMessage.addListener((msg, from, reply) => {
  if (msg?.type !== 'need' || !from.tab?.id || !Array.isArray(msg.files) || !msg.files.every((f) => LAZY_OK.has(f))) return;
  chrome.scripting.executeScript({ target: { tabId: from.tab.id, frameIds: [from.frameId ?? 0] }, files: msg.files })
    .then(() => reply(true), () => reply(false));
  return true;
});

// 網頁縮放：寵物要用螢幕上的大小算，不跟著網頁放大縮小（每個網站的縮放不一樣）
chrome.runtime.onMessage.addListener((msg, from, reply) => {
  if (msg?.type !== 'zoom?' || !from.tab?.id) return;
  chrome.tabs.getZoom(from.tab.id).then((z) => reply(z), () => reply(1));
  return true;
});
chrome.tabs.onZoomChange?.addListener(({ tabId, newZoomFactor }) => { chrome.tabs.sendMessage(tabId, { type: 'zoom', z: newZoomFactor }).catch(() => {}); });

// 網頁上的「分享」：打開分享頁（content script 不能自己開分頁）
chrome.runtime.onMessage.addListener((msg, from) => {
  if (msg?.type !== 'share' || typeof msg.q !== 'string') return;
  chrome.tabs.create({ url: chrome.runtime.getURL(`share.html#${msg.q}`), index: (from.tab?.index ?? -1) + 1 });
});

// 本機開發版（載入未封裝項目）：資料夾裡的檔案被新版蓋掉後，自己重新載入，不用再去擴充功能頁按重新整理
// 每 30 秒讀一次自己資料夾裡的 manifest.json，版本號變了就 reload（存檔不受影響）
chrome.management?.getSelf?.().then((me) => {
  if (me.installType !== 'development') return;
  const mine = chrome.runtime.getManifest().version;
  const check = () => fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' }).then((r) => r.json()).then((m) => { if (m.version && m.version !== mine) chrome.runtime.reload(); }).catch(() => {});
  chrome.alarms.create('devreload', { periodInMinutes: 0.5 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'devreload') check(); });
  check();
}).catch(() => {});
