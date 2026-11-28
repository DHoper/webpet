// 背景：Alt+P 快捷鍵、番茄鐘計時、喝水／起身提醒。
// 番茄鐘和提醒用 chrome.alarms，關掉小視窗也會照常計時；時間到會跳系統通知，網頁上的寵物也會有反應。
importScripts('pets.js', 'shop.js', 'state.js');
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

chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'local' && ch[S.KEY]) { syncPomo(); syncReminders(); }
});
chrome.runtime.onStartup.addListener(() => { syncPomo(); syncReminders(); });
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
