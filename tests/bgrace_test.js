// 背景寫回不能蓋掉小視窗剛做的事（小舖按休息後又自己開店的 bug）：node tests/bgrace_test.js
const path = require('path'), fs = require('fs'), vm = require('vm');
const EXT = path.join(__dirname, '..', 'extension');
let store = {}, onGet = null;
const listeners = [], alarmL = [];
const chrome = {
  storage: {
    local: { get: async (k) => { const v = { [k]: store[k] && JSON.parse(JSON.stringify(store[k])) }; if (onGet) { const f = onGet; onGet = null; await f(); } return v; }, set: async (o) => { Object.assign(store, JSON.parse(JSON.stringify(o))); } },
    sync: { get: async () => ({}) },
    onChanged: { addListener: (f) => listeners.push(f) },
  },
  alarms: { create() {}, get: async () => null, clear: async () => {}, onAlarm: { addListener: (f) => alarmL.push(f) } },
  action: { setBadgeBackgroundColor: async () => {}, setBadgeText: async () => {} },
  runtime: { onStartup: { addListener() {} }, onInstalled: { addListener() {} }, onMessage: { addListener() {} }, getManifest: () => ({ content_scripts: [{ js: [] }] }) },
  commands: { onCommand: { addListener() {} } },
  tabs: { query: async () => [], onZoomChange: { addListener() {} } },
  management: { getSelf: async () => ({ installType: 'normal' }) },
  notifications: { onClicked: { addListener() {} }, create() {} },
};
const ctx = { chrome, console, setTimeout, clearTimeout, Date, Math, JSON, Promise };
ctx.globalThis = ctx; ctx.self = ctx;
ctx.importScripts = (...fs2) => { for (const f of fs2) vm.runInContext(fs.readFileSync(path.join(EXT, f), 'utf8'), ctx, { filename: f }); };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(EXT, 'background.js'), 'utf8'), ctx, { filename: 'background.js' });
const S = ctx.WEBPET_STATE, SR = ctx.WEBPET_STORE;
let problems = 0;
const ok = (c, m) => { if (!c) { problems++; console.log('✗', m); } else console.log('✓', m); };

(async () => {
  const s = S.fresh(); s.owned.cat_grey = S.newPet('cat_grey', 'adult'); s.active = 'cat_grey'; s.coins = 5000;
  s.inv = { cheese: 20 }; SR.stock(s, 'shelf', 0, 'cheese', 10); SR.setOpen(s, true);
  s.store.last = Date.now() - 3 * 3600e3; s.store.rep = 100;
  store[S.KEY] = JSON.parse(JSON.stringify(s));
  // 背景讀完存檔之後，小視窗按了「休息」
  onGet = async () => {};
  const badge = vm.runInContext('badge', ctx);
  const first = chrome.storage.local.get;
  let n = 0;
  chrome.storage.local.get = async (k) => {
    const v = await first(k);
    if (++n === 1) { const p = JSON.parse(JSON.stringify(store[S.KEY])); p.store.open = false; p._w = 'popup'; store[S.KEY] = p; }
    return v;
  };
  await badge();
  ok(store[S.KEY].store.open === false, '背景算客人時你按了休息：存檔還是休息中');
  ok(store[S.KEY]._w === 'bg', '背景還是有寫回（客人、店租照算）');
  // 沒人插手：照常寫回
  chrome.storage.local.get = first; n = 0;
  const p = store[S.KEY]; p.store.open = true; p.store.last = Date.now() - 3 * 3600e3; p.store.q = []; p.store.served = 0; p.store.log = []; p.store.book = null; p.store.shelf[0] = { k: 'cheese', n: 10, price: SR.ref(p, 'cheese'), cost: 0 }; store[S.KEY] = p;
  await badge();
  ok(store[S.KEY].store.open === true && (store[S.KEY].store.q.length > 0 || store[S.KEY].store.served > 0 || store[S.KEY].store.log.length > 0), '沒人插手：背景照常讓客人上門');
  console.log(problems ? `\n${problems} 個問題` : '\n全部通過');
  process.exit(problems ? 1 : 0);
})();
