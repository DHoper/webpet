// 點點小舖：把加工品、料理、雞蛋牛奶這類東西擺上架，沒養的動物會上門買，在櫃台等你結帳。
// 純邏輯（存檔在 st.store），小視窗和背景共用。
//
//   上架（背包 → 貨架，自己定價）→ 客人上門挑（價格越划算越會買）→ 櫃台排隊 → 你點結帳收錢
//   客人等太久會走掉（東西放回貨架，沒有懲罰）；有店員的話，店員親密度夠高會幫你結
(() => {
  const ITEMS = globalThis.WEBPET_ITEMS, CAT = globalThis.WEBPET_CATALOG;
  const ST = () => globalThis.WEBPET_STATE, WD = () => globalThis.WEBPET_WORLD;
  const MIN = 60000;

  // 能擺的東西：加工品、料理、動物的產物；珠寶要放展示櫃
  const BASIC = new Set(['egg', 'milk', 'wool', 'fleece', 'onsenegg']);
  const kindOf = (k) => { const it = ITEMS[k]; return !it ? null : it.kind === 'jewel' ? 'case' : it.kind === 'goods' || it.dish || BASIC.has(k) ? 'shelf' : null; };
  const SLOT_MAX = 10;   // 一格最多擺幾個

  // 升級：貨架格數、展示櫃、招牌（客人多）
  const SHELF = [4, 6, 8, 10], SHELF_COST = [600, 1800, 5000];
  const CASE = [0, 2, 4], CASE_COST = [1500, 4000];
  const SIGN_COST = [800, 2500, 6000];   // 招牌每一級客人多 15%
  const QUEUE_MAX = 4, PATIENCE = 40 * MIN, EVERY = 12 * MIN;   // 平均 12 分鐘一位客人

  function ensure(s) {
    const d0 = { shelf: [], case: [], q: [], up: { shelf: 0, case: 0, sign: 0 }, staff: null, last: Date.now(), acc: 0, day: '', today: 0, served: 0, earned: 0 };
    const S = s.store || (s.store = {});   // 原地補欄位（不要換成新物件，別人手上拿著的參照才不會失效）
    for (const k in d0) if (!(k in S)) S[k] = d0[k];
    for (const k in d0.up) if (!(k in S.up)) S.up[k] = 0;
    while (S.shelf.length < SHELF[S.up.shelf]) S.shelf.push(null);
    while (S.case.length < CASE[S.up.case]) S.case.push(null);
    return S;
  }

  // 建議價：市集收購價的 1.3 倍（在自己店裡賣比批給市集好）；商店買得到的永遠低於買價
  function ref(s, k) {
    const it = ITEMS[k], base = Math.max(it.sell || 0, WD()?.priceOf?.(s, k) || 0);
    let p = Math.round(base * 1.3);
    if (it.price > 0) p = Math.min(p, Math.floor(it.price * 0.9));
    return Math.max(1, p);
  }
  const priceRange = (s, k) => { const r = ref(s, k); return [Math.max(1, Math.round(r * 0.5)), Math.round(r * 2)]; };
  // 客人願不願意買：定價 ÷ 建議價
  function buyChance(price, r) {
    const x = price / r;
    return x <= 0.8 ? 1 : x <= 1 ? 1 - (x - 0.8) * 0.75 : Math.max(0, 0.85 - (x - 1) * 0.85);
  }

  // 店員：帶出門以外、長大的動物都可以；親密度 3 級以上會幫忙結帳快走掉的客人，客人也多一點
  function staffOf(s) {
    const id = s.store?.staff, p = id && s.owned[id];
    if (!p || p.stage === 'baby') return null;
    return { id, lv: ST().level(p) };
  }
  const helps = (s) => (staffOf(s)?.lv || 0) >= 3;
  function rate(s) {
    const S = ensure(s), st = staffOf(s);
    return (1 + 0.15 * S.up.sign) * (st ? 1 + Math.min(0.3, 0.03 * st.lv) : 1);
  }

  function slots(s, where) { return ensure(s)[where === 'case' ? 'case' : 'shelf']; }
  function stock(s, where, i, k, n = 1) {
    const S = ensure(s), list = slots(s, where), sl = list[i];
    if (i < 0 || i >= list.length || kindOf(k) !== (where === 'case' ? 'case' : 'shelf')) return false;
    if (sl && sl.k !== k) return false;
    const have = s.inv[k] || 0, room = SLOT_MAX - (sl?.n || 0), m = Math.min(n, have, room);
    if (m <= 0) return false;
    s.inv[k] -= m; if (!s.inv[k]) delete s.inv[k];
    list[i] = sl ? { ...sl, n: sl.n + m } : { k, n: m, price: ref(s, k) };
    return m;
  }
  function unstock(s, where, i) {
    const list = slots(s, where), sl = list[i];
    if (!sl) return false;
    s.inv[sl.k] = (s.inv[sl.k] || 0) + sl.n;
    list[i] = null;
    return true;
  }
  function setPrice(s, where, i, price) {
    const sl = slots(s, where)[i];
    if (!sl) return false;
    const [lo, hi] = priceRange(s, sl.k);
    sl.price = Math.max(lo, Math.min(hi, Math.round(price)));
    return sl.price;
  }

  // 一位客人上門：挑 1～3 樣，照價格決定買不買；什麼都沒買就直接走
  function visitor(s, now) {
    const S = ensure(s), ids = Object.keys(CAT);
    const who = ids[Math.floor(Math.random() * ids.length)];
    const offer = [...S.shelf.map((x, i) => x && ['shelf', i]), ...S.case.map((x, i) => x && ['case', i])].filter(Boolean)
      .filter(([w, i]) => { const k = slots(s, w)[i].k, it = ITEMS[k]; return it.kind !== 'food' || globalThis.WEBPET_EATS(who, k); });
    const want = 1 + Math.floor(Math.random() * Math.min(3, offer.length));
    const got = [];
    for (const [w, i] of offer.sort(() => Math.random() - 0.5).slice(0, want)) {
      const sl = slots(s, w)[i];
      if (Math.random() > buyChance(sl.price, ref(s, sl.k))) continue;
      got.push({ k: sl.k, price: sl.price, w });
      sl.n -= 1;
      if (sl.n <= 0) slots(s, w)[i] = null;
    }
    if (!got.length) { S.browsed = (S.browsed || 0) + 1; return null; }
    const c = { id: now.toString(36) + Math.random().toString(36).slice(2, 5), who, items: got, at: now };
    S.q.push(c);
    return c;
  }
  const total = (c) => c.items.reduce((t, x) => t + x.price, 0);

  function pay(s, c, hooks) {
    const S = ensure(s), sum = total(c);
    S.q = S.q.filter((x) => x !== c);
    ST().earn(s, sum, 'store', hooks);
    S.served += 1; S.earned += sum;
    const d = ST().today(); if (S.day !== d) { S.day = d; S.today = 0; }
    S.today += sum;
    ST().bump(s, 'storeServed', 1, hooks);
    return sum;
  }
  // 走掉：東西放回貨架（原來那格空著或同一樣就放回去，不然放回背包）
  function leave(s, c) {
    const S = ensure(s);
    S.q = S.q.filter((x) => x !== c);
    for (const it of c.items) {
      const list = slots(s, it.w);
      let i = list.findIndex((x) => x && x.k === it.k && x.n < SLOT_MAX);
      if (i < 0) i = list.findIndex((x) => !x);
      if (i >= 0) list[i] = list[i] ? { ...list[i], n: list[i].n + 1 } : { k: it.k, n: 1, price: it.price };
      else s.inv[it.k] = (s.inv[it.k] || 0) + 1;
    }
  }
  function checkout(s, id, hooks) {
    const c = ensure(s).q.find((x) => x.id === id);
    return c ? pay(s, c, hooks) : 0;
  }
  function checkoutAll(s, hooks) {
    let sum = 0;
    for (const c of [...ensure(s).q]) sum += pay(s, c, hooks);
    return sum;
  }

  // 時間推進：一分鐘一步（離開很久最多算一天）；回傳這段時間發生的事
  function tick(s, now = Date.now(), hooks) {
    const S = ensure(s), out = { came: 0, left: 0, staffPaid: 0, staffSum: 0 };
    let t = Math.max(S.last || now, now - 24 * 60 * MIN);
    const r = rate(s);
    while (t + MIN <= now) {
      t += MIN;
      for (const c of [...S.q]) {
        if (t - c.at < PATIENCE) continue;
        if (helps(s)) { out.staffSum += pay(s, c, hooks); out.staffPaid++; } else { leave(s, c); out.left++; }
      }
      const any = S.shelf.some(Boolean) || S.case.some(Boolean);
      if (!any || S.q.length >= QUEUE_MAX) { S.acc = 0; continue; }
      S.acc += (r / EVERY) * MIN * (0.5 + Math.random());
      if (S.acc >= 1) { S.acc -= 1; if (visitor(s, t)) out.came++; }
    }
    S.last = t;
    return out;
  }

  // 升級
  const nextCost = (s, what) => { const S = ensure(s), lv = S.up[what]; return ({ shelf: SHELF_COST, case: CASE_COST, sign: SIGN_COST })[what][lv] ?? null; };
  function upgrade(s, what) {
    const S = ensure(s), c = nextCost(s, what);
    if (c == null || !ST().spend(s, c)) return false;
    S.up[what] += 1;
    ensure(s);
    return true;
  }
  function setStaff(s, id) {
    const S = ensure(s);
    if (id && (!s.owned[id] || s.owned[id].stage === 'baby')) return false;
    S.staff = id || null;
    return true;
  }
  // 背包裡能擺的東西
  const stockable = (s, where) => Object.keys(s.inv).filter((k) => s.inv[k] > 0 && kindOf(k) === (where === 'case' ? 'case' : 'shelf'));

  globalThis.WEBPET_STORE = {
    ensure, kindOf, ref, priceRange, buyChance, stock, unstock, setPrice, tick, checkout, checkoutAll, total, upgrade, nextCost, setStaff, staffOf, helps, rate, stockable,
    SLOT_MAX, SHELF, CASE, SIGN_COST, QUEUE_MAX, PATIENCE, EVERY,
  };
})();
