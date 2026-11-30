// 背景：Alt+P 快捷鍵、番茄鐘計時、喝水／起身提醒。
// 番茄鐘和提醒用 chrome.alarms，關掉小視窗也會照常計時；時間到會跳系統通知，網頁上的寵物也會有反應。
importScripts('pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'angle.js', 'state.js');
const S = globalThis.WEBPET_STATE;

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}
async function tellTab(msg) {
  const tab = await activeTab();
  if (tab?.id) chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
}
function notify(id, title, message) {
  chrome.notifications.create(id + Date.now(), { type: 'basic', iconUrl: 'icons/128.png', title, message, priority: 1 });
}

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
    const s = await S.load();
    if (s.pomo.mode === 'idle') return;
    const was = S.pomoFinish(s);
    if (was === 'focus') {
      S.pomoStart(s, 'break');
      s._w = 'bg'; await chrome.storage.local.set({ [S.KEY]: s });
      notify('pomo', '專心時段結束 🍅', `做得好！拿到 ${globalThis.WEBPET_EARN.pomodoro} 小魚乾。休息 ${s.pomo.brk} 分鐘吧。`);
    } else {
      s._w = 'bg'; await chrome.storage.local.set({ [S.KEY]: s });
      notify('pomo', '休息結束', '要再來一輪嗎？打開小視窗按「開始專心」。');
    }
    return;
  }
  if (a.name.startsWith('remind-')) {
    const kind = a.name.slice(7);
    const s = await S.load();
    if (!s.remind.on || s.pomo.mode === 'focus') return; // 專心時段不打擾
    notify(a.name, kind === 'water' ? '喝水時間' : '起來動一動', kind === 'water' ? '喝口水吧，寵物也在喝喔。' : '站起來伸展一下，寵物在伸懶腰。');
    tellTab({ type: 'remind', kind });
  }
});

// 工具列圖示上的小標記：大魚上鉤＝紅色「!」；其他在等你的事（收成、旅行回來、魚餓、東西做滿）＝件數
async function badge() {
  try {
    const s = await S.load(), now = Date.now();
    const bite = s.angle?.bite && s.angle.bite.until > now;
    let n = 0;
    if (s.explore?.trip && now >= s.explore.trip.end) n++;
    if (s.angle && globalThis.WEBPET_ANGLE.full(s.angle)) n++;
    if ((s.fish?.bucket?.length || 0) >= 38) n++;   // 水桶快滿了
    if ((s.farm?.plots || []).some((_, i) => globalThis.WEBPET_WORLD.plotInfo(s, i, now).ready)) n++;
    if (S.hasTank(s) && s.fish.tank.length && (S.tankHungry(s) || (s.fish.dirt || 0) > 60)) n++;
    if (Object.values(s.owned).some((p) => (p.home?.n || 0) >= globalThis.WEBPET_HOME.CAP)) n++;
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
