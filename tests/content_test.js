// 內容完整性：物品、食譜、圖示、小舖分類、價格鏈
const path = require('path'), fs = require('fs'); const EXT = path.join(__dirname, '..', 'extension');
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
for (const f of ['pets.js', 'shop.js', 'world.js', 'explore.js', 'home.js', 'store.js', 'state.js', 'angle.js']) require(path.join(EXT, f));
const S = WEBPET_STATE, SR = WEBPET_STORE, WD = WEBPET_WORLD, I = WEBPET_ITEMS;
let bad = 0; const fail = (m) => { bad++; console.log('✗', m); }; const warn = (m) => console.log('△', m);
const icon = (k) => fs.existsSync(path.join(EXT, 'sprites/items', (k === 'kibble' ? 'bowl' : k) + '.png'));
// 1. 每樣物品有名字、有圖
for (const [k, it] of Object.entries(I)) { if (!it.name) fail(`${k} 沒名字`); if (!icon(k)) fail(`${k} 沒圖示`); }
// 2. 食譜的材料都存在、拿得到
const ALL = [...WD.RECIPES.map((r) => ['料理', r]), ...WD.FORGE.map((r) => ['鍛造', r]), ...WD.WORKS.map((r) => ['加工', r])];
const sources = new Set([...Object.values(WD.CROPS).map((c) => c.item), 'egg', 'milk', 'wool', 'fleece', 'ore', 'twig', 'clover', 'nugget', 'ore_cu', 'ore_ag', 'ore_au', 'ore_mi', 'coal', ...Object.values(WEBPET_EXPLORE.COLLECT).flat().map((x) => x[0]), ...SR.SUPPLY.map((x) => x.k), ...WEBPET_SHOP, ...WD.FORGE.map((r) => r.id), ...WD.WORKS.map((r) => r.id), ...WD.RECIPES.map((r) => r.id), 'onsenegg']);
for (const [t, r] of ALL) {
  if (!I[r.id]) fail(`${t} ${r.id} 產物不存在`);
  for (const k of Object.keys(r.need)) { if (k.startsWith('@')) continue; if (!I[k]) fail(`${t} ${r.id} 材料 ${k} 不存在`); else if (!sources.has(k)) warn(`${t} ${r.id} 材料 ${k}（${I[k].name}）找不到固定來源`); }
  if (r.gear && !I[r.gear]) fail(`${t} ${r.id} 要的工具 ${r.gear} 不存在`);
}
// 3. 小舖能擺的東西都有分類
for (const k of Object.keys(I)) if (SR.kindOf(k)) { const inTable = ['sweet', 'meal', 'fresh', 'craft', 'jewel'].some((t) => SR.tagOf(k) === t); if (!inTable) fail(`${k} 沒有小舖分類`); }
// 4. 價格鏈：加工、料理在小舖的建議價 vs 原料機會成本
const s = S.fresh(); s.market = { rep: 999 }; WD.ensure(s); SR.ensure(s);
const rows = [];
for (const [t, r] of ALL) {
  if (!SR.kindOf(r.id)) continue;
  const cost = SR.est(r.id), ref = SR.ref(s, r.id), sell = I[r.id].sell || 0;
  rows.push([t, r.id, I[r.id].name, r.lv || 1, cost, sell, ref, ref - cost, Math.round((ref - cost) / Math.max(1, cost) * 100)]);
  if (ref <= cost) fail(`${I[r.id].name} 小舖建議價 ${ref} ≤ 原料成本 ${cost}（做了虧錢）`);
  if (sell < cost) warn(`${I[r.id].name} 市集收購 ${sell} < 原料 ${cost}（直接賣原料比較好）`);
}
rows.sort((a, b) => b[8] - a[8]);
console.log('類別 物品 等級 成本 市集 小舖建議 毛利 毛利率%');
for (const r of rows) console.log(r.slice(0, 1).concat(r.slice(2)).join('\t'));
// 5. 每位點點族在牧場 1 級就有喜歡的東西可以買
const lv1 = ALL.filter(([, r]) => !r.lv || r.lv <= 1).map(([, r]) => r.id).concat(['egg', 'milk', 'wool']).filter((k) => SR.kindOf(k));
for (const [id, f] of Object.entries(SR.FOLK)) { const ok = lv1.filter((k) => f.likes.includes(SR.tagOf(k))); if (!ok.length) warn(`${f.name} 在 1 級沒有喜歡的東西`); }
// 6. 工具（gear）都有用到
const src = fs.readdirSync(EXT).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(EXT, f), 'utf8')).join('\n');
for (const [k, it] of Object.entries(I)) if (it.kind === 'gear') { const ch = WD.CHAIN_OF[k]?.[0]; if (ch && new RegExp(`tier\\?*\\.?\\(?[^)]*'${ch}'`).test(src)) continue; const n = (src.match(new RegExp(`gear(\\?\\.|\\.)${k}\\b|gear: '${k}'|gear\\?\\.\\[?'${k}'`, 'g')) || []).length; if (!n) fail(`工具 ${it.name}(${k}) 沒有任何效果`); }
// 7. 裝備：每一條第一階在商店買得到，之後每一階都有鍛造（或也在商店）
for (const [c, g] of Object.entries(WD.GEAR)) g.tiers.forEach((id, i) => {
  if (!I[id]) return fail(`裝備 ${c} 第 ${i + 1} 階 ${id} 不存在`);
  const inShop = WEBPET_SHOP.includes(id) && I[id].price > 0, forged = WD.FORGE.some((r) => r.id === id);
  if (i === 0 && !WEBPET_WORLD.FORGE.some((r) => r.id === id)) fail(`${g.name}第一階 ${I[id].name} 沒有鍛造配方`);
  if (i > 0 && !forged && !inShop) fail(`${g.name}第 ${i + 1} 階 ${I[id].name} 拿不到`);
});
console.log('PROBLEMS', bad);
