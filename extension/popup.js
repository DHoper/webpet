const PETS = globalThis.WEBPET_PETS;
const $ = (id) => document.getElementById(id);
let settings;
let host = '';

async function init() {
  settings = await chrome.storage.sync.get(globalThis.WEBPET_DEFAULTS);
  const { affection = {} } = await chrome.storage.local.get('affection');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  try { host = new URL(tab?.url || '').hostname; } catch {}

  // 寵物卡片：用待機動畫的第一格當預覽，滑過時播放動畫
  $('pets').innerHTML = Object.entries(PETS)
    .map(
      ([key, p]) => `<button class="pet" role="radio" data-pet="${key}" aria-checked="${settings.pet === key}">
        <span class="sprite" data-key="${key}" style="background-image:url(sprites/${key}-idle.png);background-size:${92 * p.idle}px 92px"></span>
        <b>${p.name}</b><small>親密度 ${affection[key] || 0}</small></button>`,
    )
    .join('');
  animatePreviews();

  $('enabled').checked = settings.enabled;
  $('host').textContent = host || '這個網站';
  $('hideHere').checked = settings.hiddenSites.includes(host);
  $('hideHere').disabled = !host;
  renderSize();
}

function renderSize() {
  document.querySelectorAll('#size button').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.size) === settings.size)));
}

function save(patch) {
  Object.assign(settings, patch);
  chrome.storage.sync.set(patch);
}

function animatePreviews() {
  let f = 0;
  setInterval(() => {
    f++;
    document.querySelectorAll('.sprite').forEach((s) => {
      const n = PETS[s.dataset.key].idle;
      s.style.backgroundPosition = `${-(f % n) * 92}px 0`;
    });
  }, 200);
}

$('pets').addEventListener('click', (e) => {
  const b = e.target.closest('.pet');
  if (!b) return;
  save({ pet: b.dataset.pet, enabled: true });
  $('enabled').checked = true;
  document.querySelectorAll('.pet').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
});
$('enabled').addEventListener('change', (e) => save({ enabled: e.target.checked }));
$('size').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  save({ size: Number(b.dataset.size) });
  renderSize();
});
$('hideHere').addEventListener('change', (e) => {
  const list = new Set(settings.hiddenSites);
  e.target.checked ? list.add(host) : list.delete(host);
  save({ hiddenSites: [...list] });
});

init();
