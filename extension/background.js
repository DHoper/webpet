// 快捷鍵 Alt+P：叫目前分頁上的寵物躲起來／回來
chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== 'toggle-hide') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.tabs.sendMessage(tab.id, { type: 'toggle-hide' }).catch(() => {});
});
