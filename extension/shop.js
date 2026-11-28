// 商店、道具、收集品、成就。貨幣叫「小魚乾」。
// kind：food 食物（吃掉）、toy 玩具（放在網頁上可以玩）、home 小窩傢俱（放著寵物會去用）、loot 收集品（拿去賣）
globalThis.WEBPET_ITEMS = {
  // 食物：hunger 飽足、mood 心情、growth 成長值
  kibble: { name: '飼料', kind: 'food', price: 0, hunger: 35, mood: 2, growth: 3, desc: '基本款，吃不完' },
  greens: { name: '牧草蔬菜', kind: 'food', price: 0, hunger: 35, mood: 2, growth: 3, desc: '草食動物的主食，吃不完' },
  can: { name: '高級罐罐', kind: 'food', price: 25, hunger: 50, mood: 12, growth: 8, desc: '貓咪最愛' },
  fish: { name: '烤魚', kind: 'food', price: 20, hunger: 45, mood: 10, growth: 7, desc: '貓和企鵝都愛' },
  bone: { name: '潔牙骨', kind: 'food', price: 20, hunger: 30, mood: 12, growth: 6, desc: '狗狗可以啃很久' },
  treat: { name: '肉乾零食', kind: 'food', price: 12, hunger: 15, mood: 10, growth: 4, desc: '訓練時的獎勵' },
  carrot: { name: '紅蘿蔔', kind: 'food', price: 10, hunger: 30, mood: 8, growth: 5, desc: '兔子和小馬的最愛' },
  fruit: { name: '水果盤', kind: 'food', price: 18, hunger: 40, mood: 10, growth: 6, desc: '西瓜、香蕉、蘋果' },
  hay: { name: '新鮮乾草', kind: 'food', price: 12, hunger: 45, mood: 6, growth: 6, desc: '牛羊和羊駝愛吃' },
  corn: { name: '玉米粒', kind: 'food', price: 8, hunger: 30, mood: 8, growth: 5, desc: '雞最愛，吃了更會下蛋' },
  leaf: { name: '金合歡葉', kind: 'food', price: 18, hunger: 45, mood: 10, growth: 7, desc: '長頸鹿專用' },
  bamboo: { name: '嫩竹子', kind: 'food', price: 15, hunger: 40, mood: 10, growth: 6, desc: '小熊貓的最愛' },
  seeds: { name: '綜合瓜子', kind: 'food', price: 8, hunger: 25, mood: 10, growth: 5, desc: '倉鼠會先塞進嘴裡' },
  // 玩具
  ball: { name: '小皮球', kind: 'toy', price: 60, desc: '拖曳丟出去，狗狗會撿回來' },
  yarn: { name: '毛線球', kind: 'toy', price: 60, desc: '貓咪會撲著玩' },
  box: { name: '紙箱', kind: 'toy', price: 40, desc: '貓咪無法抗拒的紙箱' },
  // 小窩
  bed: { name: '軟軟小床', kind: 'home', price: 200, desc: '想睡時會走去床上睡，精神恢復更快' },
  cushion: { name: '坐墊', kind: 'home', price: 120, desc: '喜歡坐在上面發呆' },
  onsen: { name: '溫泉桶', kind: 'home', price: 300, desc: '水豚泡湯專用，其他動物也會去泡' },
  // 收集品（賣掉換小魚乾）
  egg: { name: '雞蛋', kind: 'loot', sell: 15, desc: '母雞下的蛋，放著會孵出小雞' },
  milk: { name: '牛奶', kind: 'loot', sell: 25, desc: '乳牛每天產一瓶' },
  wool: { name: '羊毛', kind: 'loot', sell: 30, desc: '綿羊剪下來的毛' },
  gift: { name: '小禮物', kind: 'loot', sell: 10, desc: '貓咪送你的（小樹葉、毛球…）' },
  treasure: { name: '挖到的寶物', kind: 'loot', sell: 40, desc: '臘腸挖出來的' },
};

// 怎麼賺小魚乾
globalThis.WEBPET_EARN = {
  minute: 1,        // 每陪伴 1 分鐘
  pet: 0,           // 摸摸（不給錢，避免狂點）
  feed: 2, bath: 4, clean: 3,
  checkin: 30,      // 每日簽到
  checkinStreak: 5, // 連續簽到每天多 5，上限 +50
  pomodoro: 25,     // 完成一輪番茄鐘
  todo: 5,          // 完成一項待辦（每天最多 10 項有獎勵）
  achievement: 50,  // 解鎖成就
  grow: 100,        // 寶寶長大
};

globalThis.WEBPET_ACHIEVEMENTS = [
  { id: 'first_pet', name: '第一次摸摸', desc: '摸了寵物一次', test: (s) => s.pets >= 1 },
  { id: 'pet_100', name: '摸摸大師', desc: '累積摸摸 100 次', test: (s) => s.pets >= 100 },
  { id: 'first_feed', name: '開飯囉', desc: '第一次餵食', test: (s) => s.feeds >= 1 },
  { id: 'feed_30', name: '專屬廚師', desc: '累積餵食 30 次', test: (s) => s.feeds >= 30 },
  { id: 'fav_food', name: '懂牠的胃', desc: '餵牠最愛的食物', test: (s) => s.favs >= 1 },
  { id: 'first_bath', name: '香噴噴', desc: '第一次洗澡', test: (s) => s.baths >= 1 },
  { id: 'clean_10', name: '鏟屎官', desc: '清掉 10 坨便便', test: (s) => s.cleans >= 10 },
  { id: 'throw_10', name: '空中飛人', desc: '把寵物甩飛 10 次', test: (s) => s.throws >= 10 },
  { id: 'hide_1', name: '躲貓貓', desc: '把寵物甩到螢幕邊藏起來', test: (s) => s.hides >= 1 },
  { id: 'platform_20', name: '跑酷高手', desc: '跳上網頁元素 20 次', test: (s) => s.platforms >= 20 },
  { id: 'pounce_10', name: '游標獵人', desc: '被撲 10 次', test: (s) => s.pounces >= 10 },
  { id: 'drink_page', name: '口渴了', desc: '在有水的網頁上喝水', test: (s) => s.drinks >= 1 },
  { id: 'watch_video', name: '一起追劇', desc: '陪你看影片', test: (s) => s.watches >= 1 },
  { id: 'night_owl', name: '夜貓子', desc: '半夜兩點還在上網', test: (s) => s.nights >= 1 },
  { id: 'hour_1', name: '好夥伴', desc: '一起瀏覽滿 1 小時', test: (s) => s.minutes >= 60 },
  { id: 'hour_24', name: '形影不離', desc: '一起瀏覽滿 24 小時', test: (s) => s.minutes >= 1440 },
  { id: 'grow_1', name: '長大了', desc: '第一隻寶寶長大', test: (s) => s.grown >= 1 },
  { id: 'adopt_3', name: '小小動物園', desc: '擁有 3 隻動物', test: (s, st) => Object.keys(st.owned || {}).length >= 3 },
  { id: 'adopt_10', name: '動物園長', desc: '擁有 10 隻動物', test: (s, st) => Object.keys(st.owned || {}).length >= 10, later: true },
  { id: 'rich_1000', name: '小富翁', desc: '累積賺到 1000 小魚乾', test: (s) => s.earned >= 1000 },
  { later: true, id: 'egg_hatch', name: '破殼而出', desc: '孵出一隻小雞', test: (s) => s.hatched >= 1 },
  { later: true, id: 'milk_10', name: '牧場主人', desc: '收集 10 瓶牛奶', test: (s) => s.milks >= 10 },
  { later: true, id: 'wool_5', name: '毛線工坊', desc: '剪 5 次羊毛', test: (s) => s.shears >= 5 },
  { id: 'fetch_10', name: '你丟我撿', desc: '玩 10 次丟球', test: (s) => s.fetches >= 10 },
  { later: true, id: 'race_win', name: '游標賽跑', desc: '跑贏小馬一次', test: (s) => s.raceWins >= 1 },
  { id: 'pomo_1', name: '專心一刻', desc: '完成一輪番茄鐘', test: (s) => s.pomos >= 1 },
  { id: 'pomo_50', name: '專注達人', desc: '完成 50 輪番茄鐘', test: (s) => s.pomos >= 50 },
  { id: 'todo_20', name: '說到做到', desc: '完成 20 項待辦', test: (s) => s.todos >= 20 },
  { id: 'checkin_7', name: '每天都見面', desc: '連續簽到 7 天', test: (s) => s.streak >= 7 },
  { id: 'checkin_30', name: '一個月了', desc: '連續簽到 30 天', test: (s) => s.streak >= 30 },
];

// 第一版商店上架的東西（其他的等對應動物開放再上架）
globalThis.WEBPET_SHOP = ['can', 'treat', 'fruit', 'ball', 'yarn', 'bed', 'onsen'];
// 玩具和小窩：放到網頁上之後，寵物會自己去用
globalThis.WEBPET_PLACEABLE = { ball: 'toy', yarn: 'toy', bed: 'home', onsen: 'home' };
