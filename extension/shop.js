// 商店、道具、收集品、成就。貨幣叫「小魚乾」。
// kind：food 食物（吃掉）、toy 玩具（放在網頁上可以玩）、home 小窩傢俱（放著寵物會去用）、loot 收集品（拿去賣）
globalThis.WEBPET_ITEMS = {
  // 食物：hunger 飽足、mood 心情、growth 成長值
  kibble: { name: '飼料', kind: 'food', price: 3, hunger: 35, mood: 2, growth: 3, desc: '基本款，便宜管飽' },
  greens: { name: '牧草蔬菜', kind: 'food', price: 3, hunger: 35, mood: 2, growth: 3, desc: '草食動物的主食，便宜管飽' },
  can: { name: '高級罐罐', kind: 'food', price: 25, hunger: 50, mood: 12, growth: 8, desc: '貓咪最愛' },
  worm: { name: '蚯蚓', kind: 'bait', price: 4, desc: '掛在鉤上，魚咬得勤快很多' },
  lure: { name: '亮片假餌', kind: 'bait', price: 10, desc: '稀有的大魚上鉤機會多一倍以上' },
  mealworm: { name: '麵包蟲', kind: 'bait', price: 7, lv: 2, desc: '魚咬得比蚯蚓還勤' },
  shrimp: { name: '活蝦', kind: 'bait', price: 18, lv: 3, desc: '咬得勤，稀有的大魚也多' },
  fish: { name: '烤魚', kind: 'food', price: 20, hunger: 45, mood: 10, growth: 7, desc: '貓和企鵝都愛' },
  bone: { name: '潔牙骨', kind: 'food', price: 20, hunger: 30, mood: 12, growth: 6, desc: '狗狗可以啃很久' },
  treat: { name: '肉乾零食', kind: 'food', price: 12, hunger: 15, mood: 10, growth: 4, desc: '訓練時的獎勵' },
  carrot: { name: '紅蘿蔔', kind: 'food', price: 15, hunger: 30, mood: 8, growth: 5, desc: '兔子和小馬的最愛' },
  fruit: { name: '水果盤', kind: 'food', price: 18, hunger: 40, mood: 10, growth: 6, desc: '西瓜、香蕉、蘋果' },
  hay: { name: '新鮮乾草', kind: 'food', price: 12, hunger: 45, mood: 6, growth: 6, desc: '牛羊和羊駝愛吃' },
  corn: { name: '玉米粒', kind: 'food', price: 12, hunger: 30, mood: 8, growth: 5, desc: '雞最愛，吃了更會下蛋' },
  leaf: { name: '金合歡葉', kind: 'food', price: 18, hunger: 45, mood: 10, growth: 7, desc: '長頸鹿專用' },
  bamboo: { name: '嫩竹子', kind: 'food', price: 15, hunger: 40, mood: 10, growth: 6, desc: '小熊貓的最愛' },
  seeds: { name: '綜合瓜子', kind: 'food', price: 8, hunger: 25, mood: 10, growth: 5, desc: '倉鼠會先塞進嘴裡' },
  // 成長奶瓶：一開始送的，讓第一隻寶寶長快一點（不受一天成長上限限制）
  growmilk: { name: '成長奶瓶', kind: 'boost', growth: 100, desc: '寶寶喝了長快一點' },
  // 釣魚：自己釣的魚做成烤魚（同上面的 fish）
  fishfood: { name: '魚飼料', kind: 'tool', price: 2, desc: '餵魚缸裡的魚，撒一次用一包' },
  // 玩具
  ball: { name: '小皮球', kind: 'toy', use: 'roll', fetch: true, price: 400, once: true, desc: '丟出去狗狗會撿回來；放著牠也會自己去玩（心情、親密度加）' },
  yarn: { name: '毛線球', kind: 'toy', use: 'roll', price: 400, once: true, desc: '貓咪會撲著玩；牠無聊時會自己去玩（心情、親密度加）' },
  frisbee: { name: '飛盤', kind: 'toy', use: 'roll', fetch: true, price: 600, once: true, desc: '丟得遠，狗狗追得開心；牠也會自己去玩（心情、親密度加）' },
  mousetoy: { name: '布老鼠', kind: 'toy', use: 'roll', price: 350, once: true, desc: '貓咪最愛撲；牠無聊時會自己去玩（心情、親密度加）' },
  duck: { name: '橡皮小鴨', kind: 'toy', use: 'roll', price: 500, once: true, desc: '捏一下會叫；牠無聊時會自己去玩（心情、親密度加）' },
  pompom: { name: '彩色毛球', kind: 'toy', use: 'roll', price: 300, once: true, desc: '輕輕一碰就滾很遠；牠無聊時會自己去玩（心情、親密度加）' },
  // 小窩
  bed: { name: '軟軟小床', kind: 'home', use: 'bed', price: 1200, once: true, desc: '想睡時會走去床上睡，精神恢復更快' },
  cushion: { name: '坐墊', kind: 'home', use: 'seat', price: 700, once: true, desc: '喜歡坐在上面發呆' },
  box: { name: '紙箱', kind: 'home', use: 'bed', price: 400, once: true, desc: '鑽進去睡最安心' },
  hammock: { name: '小吊床', kind: 'home', use: 'bed', price: 2000, once: true, desc: '搖啊搖，睡得更香' },
  mat: { name: '野餐墊', kind: 'home', use: 'seat', price: 600, once: true, desc: '坐在上面曬太陽' },
  tank: { name: '魚缸', kind: 'tool', price: 1500, once: true, desc: '養釣到的魚，在牧場打開' },
  feeder: { name: '自動餵食器', kind: 'tool', price: 1200, once: true, desc: '在家的動物餓了會自己吃背包裡的基本飼料（不會動你的最愛），記得補飼料' },
  onsen: { name: '溫泉桶', kind: 'home', use: 'bath', price: 2500, once: true, desc: '水豚泡湯專用，其他動物也會去泡' },
  pool: { name: '小泳池', kind: 'home', use: 'bath', price: 1800, once: true, desc: '企鵝、水豚最愛，大家都能泡' },
  // 收集品（賣掉換小魚乾）
  egg: { name: '雞蛋', kind: 'loot', sell: 15, desc: '母雞下的蛋，可以賣，也可以孵出小雞' },
  milk: { name: '牛奶', kind: 'loot', sell: 25, feed: { hunger: 20, mood: 15, growth: 6 }, desc: '乳牛每天產一瓶，可以賣，也可以給動物喝' },
  wool: { name: '羊毛', kind: 'loot', sell: 30, desc: '綿羊剪下來的毛' },
  gift: { name: '小禮物', kind: 'loot', sell: 10, desc: '貓咪送你的（小樹葉、毛球…）' },
  treasure: { name: '挖到的寶物', kind: 'loot', sell: 40, desc: '臘腸挖出來的' },
  twig: { name: '樹枝', kind: 'loot', sell: 8, desc: '柴犬會撿回來，挖土也挖得到；工坊當柴火' },
  clover: { name: '四葉幸運草', kind: 'loot', sell: 60, desc: '兔子找到的，很難得' },
  fleece: { name: '羊駝毛', kind: 'loot', sell: 45, desc: '比羊毛更軟更暖' },
  onsenegg: { name: '溫泉蛋', kind: 'loot', sell: 40, desc: '水豚泡溫泉時順便泡好的' },
};

// 怎麼賺小魚乾（數值設計見 docs/ECONOMY.md）
// 陪伴類、放置類：一開始靠成就多給一點，讓新玩家能多試幾隻喜歡的動物；之後收入平穩，不會一下就沒事做
globalThis.WEBPET_EARN = {
  minute: 0.4,      // 每陪伴 1 分鐘（瀏覽器在前面、這頁看得到）；開多久照比例拿，一天 8 小時約 190
  pet: 0,           // 摸摸（不給錢，避免狂點）
  rubDay: 40,       // 摸摸一天最多給 40 點感情和成長（之後只有愛心，不會一直搓就長大）
  feed: 1, bath: 3, clean: 2,
  checkin: 25,      // 每日簽到
  checkinStreak: 3, // 連續簽到每天多 3，上限 +30
  pomodoro: 15,     // 完成一輪番茄鐘
  todo: 3,          // 完成一項待辦（每天最多 10 項有獎勵）
  achievement: 100, // 舊的固定值（現在照成就難度給，見 WEBPET_ACH_PRIZE）
  race: 15,         // 跑贏小馬
  tankDay: 2,       // 魚缸照顧得好：每天 觀賞值 × 2
  grow: 150,        // 寶寶長大
  growDay: 250,     // 寶寶一天最多長多少（陪伴、餵食、摸摸、洗澡加起來）
};
// 成就照難度給（新手成就只給一點，主要送道具讓你試玩法）：1 剛開始幾天就會拿到、2 玩一週、3 玩一個月、4 長期目標
globalThis.WEBPET_ACH_TIER = { 1: 20, 2: 80, 3: 200, 4: 400 };
// gift：除了小魚乾，有些成就再送東西（成長奶瓶、種子、餌…），讓新玩家多試幾種玩法
globalThis.WEBPET_ACH_PRIZE = (a) => globalThis.WEBPET_ACH_TIER[a?.r] || 100;

globalThis.WEBPET_ACHIEVEMENTS = [
  { id: 'first_pet', r: 1, gift: { treat: 2 }, name: '第一次摸摸', desc: '摸了寵物一次', test: (s) => s.pets >= 1 },
  { id: 'pet_100', r: 2, name: '摸摸大師', desc: '累積摸摸 100 次', test: (s) => s.pets >= 100 },
  { id: 'first_feed', r: 1, gift: { seed_carrot: 3 }, name: '開飯囉', desc: '第一次餵食', test: (s) => s.feeds >= 1 },
  { id: 'feed_30', r: 2, name: '專屬廚師', desc: '累積餵食 30 次', test: (s) => s.feeds >= 30 },
  { id: 'fav_food', r: 1, gift: { growmilk: 1 }, name: '懂牠的胃', desc: '餵牠最愛的食物', test: (s) => s.favs >= 1 },
  { id: 'first_bath', r: 1, gift: { cushion: 1 }, name: '香噴噴', desc: '第一次洗澡', test: (s) => s.baths >= 1 },
  { id: 'clean_10', r: 2, name: '鏟屎官', desc: '清掉 10 坨便便', test: (s) => s.cleans >= 10 },
  { id: 'throw_10', r: 1, gift: { ball: 1 }, name: '空中飛人', desc: '把寵物甩飛 10 次', test: (s) => s.throws >= 10 },
  { id: 'hide_1', r: 1, gift: { seed_carrot: 2 }, name: '躲貓貓', desc: '第一次叫牠躲起來', test: (s) => s.hides >= 1 },
  { id: 'platform_20', r: 2, name: '跑酷高手', desc: '跳上網頁元素 20 次', test: (s) => s.platforms >= 20 },
  { id: 'pounce_10', r: 2, name: '游標獵人', desc: '被撲 10 次', test: (s) => s.pounces >= 10 },
  { id: 'drink_page', r: 1, gift: { worm: 2 }, name: '口渴了', desc: '在有水的網頁上喝水', test: (s) => s.drinks >= 1 },
  { id: 'watch_video', r: 1, gift: { rough_s: 1 }, name: '一起追劇', desc: '陪你看影片', test: (s) => s.watches >= 1 },
  { id: 'night_owl', r: 2, name: '夜貓子', desc: '半夜兩點還在上網', test: (s) => s.nights >= 1 },
  { id: 'hour_1', r: 1, gift: { seed_hay: 3 }, name: '好夥伴', desc: '一起瀏覽滿 1 小時', test: (s) => s.minutes >= 60 },
  { id: 'hour_24', r: 3, name: '形影不離', desc: '一起瀏覽滿 24 小時', test: (s) => s.minutes >= 1440 },
  { id: 'grow_1', r: 2, gift: { growmilk: 2 }, name: '長大了', desc: '第一隻寶寶長大', test: (s) => s.grown >= 1 },
  { id: 'adopt_3', r: 2, gift: { growmilk: 2 }, name: '小小動物園', desc: '擁有 3 隻動物', test: (s, st) => Object.keys(st.owned || {}).length >= 3 },
  { id: 'adopt_10', r: 4, name: '動物園長', desc: '擁有 10 隻動物', test: (s, st) => Object.keys(st.owned || {}).length >= 10 },
  { id: 'store_1', r: 1, gift: { seed_tomato: 2 }, name: '開張大吉', desc: '小舖的第一位客人', test: (s) => s.storeServed >= 1 },
  { id: 'store_100', r: 3, name: '人氣小舖', desc: '小舖服務 100 位客人', test: (s) => s.storeServed >= 100 },
  { id: 'craft_20', r: 2, name: '巧手', desc: '加工 20 次', test: (s) => s.crafted >= 20 },
  { id: 'skill_up', r: 2, name: '更上一層', desc: '升級一次技能', test: (s) => s.skillUps >= 1 },
  { id: 'skill_max', r: 4, name: '技能大師', desc: '一隻動物的技能升到 5 級', test: (s) => s.skillMax >= 5 },
  { id: 'rich_1000', r: 2, name: '小富翁', desc: '累積賺到 1000 小魚乾', test: (s) => s.earned >= 1000 },
  { id: 'egg_hatch', r: 2, gift: { growmilk: 1 }, name: '破殼而出', desc: '孵出一隻小雞', test: (s) => s.hatched >= 1 },
  { id: 'dig_floor3', r: 2, gift: { rough_s: 2 }, name: '往地底去', desc: '挖掘場下到第 3 層', test: (s) => s.deepest >= 3 },
  { id: 'dig_floor6', r: 3, name: '地心探險家', desc: '挖掘場下到第 6 層', test: (s) => s.deepest >= 6 },
  { id: 'fossil_1', r: 2, name: '第一塊化石', desc: '挖到化石', test: (s) => s.fossils >= 1 },
  { id: 'fossil_20', r: 3, name: '化石獵人', desc: '累積挖到 20 塊化石', test: (s) => s.fossils >= 20 },
  { id: 'milk_10', r: 3, name: '牧場主人', desc: '收集 10 瓶牛奶', test: (s) => s.milks >= 10 },
  { id: 'wool_5', r: 2, name: '毛線工坊', desc: '剪 5 次羊毛', test: (s) => s.shears >= 5 },
  { id: 'fetch_10', r: 2, name: '你丟我撿', desc: '玩 10 次丟球', test: (s) => s.fetches >= 10 },
  { id: 'race_win', r: 2, name: '游標賽跑', desc: '跑贏小馬一次', test: (s) => s.raceWins >= 1 },
  { id: 'fish_1', r: 1, gift: { worm: 3 }, name: '第一條魚', desc: '釣到第一條魚', test: (s) => s.caught >= 1 },
  { id: 'fish_50', r: 3, gift: { lure: 3 }, name: '釣魚高手', desc: '累積釣到 50 條魚', test: (s) => s.caught >= 50 },
  { id: 'dex_8', r: 3, gift: { lure: 2 }, name: '小小圖鑑', desc: '釣到 10 種不同的魚', test: (s, st) => Object.keys(st.fish?.dex || {}).length >= 10 },
  { id: 'dex_all', r: 4, name: '魚類博士', desc: '圖鑑全部收集完成', test: (s, st) => Object.keys(st.fish?.dex || {}).length >= Object.keys(globalThis.WEBPET_FISH).length },
  { id: 'salmon', r: 3, name: '國寶魚', desc: '釣到櫻花鉤吻鮭', test: (s, st) => !!st.fish?.dex?.fi11 },
  { id: 'sea_king', r: 4, name: '深海傳說', desc: '在海邊釣到皇帶魚', test: (s, st) => !!st.fish?.dex?.fi29 },
  { id: 'tank_full', r: 3, name: '滿缸', desc: '魚缸養滿 6 條魚', test: (s, st) => (st.fish?.tank || []).length >= 6 },
  { id: 'tank_feed_7', r: 2, name: '魚缸管理員', desc: '餵魚 7 次', test: (s) => s.tankFeeds >= 7 },
  { id: 'week_1', r: 3, name: '養成習慣', desc: '重複待辦打勾 10 次', test: (s) => s.routines >= 10 },
  { id: 'derby_gold', r: 3, name: '大賽冠軍', desc: '在每週釣魚大賽拿到金牌', test: (s) => s.derbyGold >= 1 },
  { id: 'fry_1', r: 3, name: '添丁', desc: '魚缸裡生了第一條魚苗', test: (s) => s.fry >= 1 },
  { id: 'fry_grown', r: 3, name: '拉拔長大', desc: '把魚苗養大', test: (s) => s.fryGrown >= 1 },
  { id: 'shiny_1', r: 4, name: '色變', desc: '生出一條顏色不一樣的魚', test: (s) => s.shinyFish >= 1 },
  { id: 'tank_big', r: 4, name: '水族館', desc: '魚缸加大到最大', test: (s, st) => (st.inv?.tankup || 0) >= 2 },
  { id: 'climb_10', r: 2, name: '攀岩高手', desc: '沿著邊緣爬上網頁元素 10 次', test: (s) => s.climbs >= 10 },
  { id: 'harvest_1', r: 1, gift: { seed_tomato: 2, seed_corn: 2 }, name: '第一次收成', desc: '在農場收成一次', test: (s) => s.harvests >= 1 },
  { id: 'harvest_50', r: 3, gift: { seed_watermelon: 2 }, name: '小農', desc: '累積收成 50 次', test: (s) => s.harvests >= 50 },
  { id: 'cared_10', r: 2, gift: { seed_strawberry: 3 }, name: '細心照顧', desc: '照顧得好、多收一份 10 次', test: (s) => s.cared >= 10 },
  { id: 'cook_1', r: 1, gift: { seed_rice: 2 }, name: '第一道料理', desc: '在廚房做一道料理', test: (s) => s.cooked >= 1 },
  { id: 'cook_30', r: 3, name: '大廚', desc: '累積做 30 道料理', test: (s) => s.cooked >= 30 },
  { id: 'forge_5', r: 2, name: '打鐵匠', desc: '鍛造 5 次', test: (s) => s.forged >= 5 },
  { id: 'order_10', r: 3, name: '市集紅人', desc: '交 10 張市集訂單', test: (s) => s.orders >= 10 },
  { id: 'trip_1', r: 1, gift: { cabbageegg: 1 }, name: '出門走走', desc: '第一次派動物去旅行', test: (s) => s.trips >= 1 },
  { id: 'trip_10', r: 3, name: '旅行家', desc: '旅行 10 次', test: (s) => s.trips >= 10 },
  { id: 'crack_1', r: 1, gift: { rough_s: 1 }, name: '開出寶石', desc: '敲開第一顆原石', test: (s) => s.cracked >= 1 },
  { id: 'crack_30', r: 3, name: '寶石匠', desc: '敲開 30 顆原石', test: (s) => s.cracked >= 30 },
  { id: 'pomo_1', r: 1, gift: { growmilk: 1 }, name: '專心一刻', desc: '完成一輪番茄鐘', test: (s) => s.pomos >= 1 },
  { id: 'pomo_50', r: 3, name: '專注達人', desc: '完成 50 輪番茄鐘', test: (s) => s.pomos >= 50 },
  { id: 'todo_20', r: 2, name: '說到做到', desc: '完成 20 項待辦', test: (s) => s.todos >= 20 },
  { id: 'checkin_7', r: 2, gift: { growmilk: 2 }, name: '每天都見面', desc: '連續簽到 7 天', test: (s) => s.streak >= 7 },
  { id: 'checkin_30', r: 4, name: '一個月了', desc: '連續簽到 30 天', test: (s) => s.streak >= 30 },
  // ---------- 1.0.49 加的：更高的門檻、裝備、作物料理加工收集、小舖熟客、玩具小窩、魚缸裝飾 ----------
  { id: 'pet_1000', r: 4, name: '摸摸成癮', desc: '累積摸摸 1000 次', test: (s) => s.pets >= 1000 },
  { id: 'feed_200', r: 3, name: '餵食專家', desc: '累積餵食 200 次', test: (s) => s.feeds >= 200 },
  { id: 'clean_100', r: 3, name: '清潔隊長', desc: '清掉 100 坨便便', test: (s) => s.cleans >= 100 },
  { id: 'hour_100', r: 4, name: '老夥伴', desc: '一起瀏覽滿 100 小時', test: (s) => s.minutes >= 6000 },
  { id: 'rich_10000', r: 3, name: '大富翁', desc: '累積賺到 10000 小魚乾', test: (s) => s.earned >= 10000 },
  { id: 'rich_100000', r: 4, name: '小魚乾大亨', desc: '累積賺到 100000 小魚乾', test: (s) => s.earned >= 100000 },
  { id: 'adopt_5', r: 2, name: '熱鬧的家', desc: '擁有 5 隻動物', test: (s, st) => Object.keys(st.owned || {}).length >= 5 },
  { id: 'adopt_23', r: 4, name: '全員到齊', desc: '23 種動物都養了', test: (s, st) => Object.keys(st.owned || {}).length >= Object.keys(globalThis.WEBPET_CATALOG || {}).length },
  { id: 'grow_5', r: 3, name: '拉拔長大', desc: '5 隻寶寶長大', test: (s) => s.grown >= 5 },
  { id: 'dig_floor10', r: 4, name: '地底最深處', desc: '挖掘場下到第 10 層', test: (s) => s.deepest >= 10 },
  { id: 'fish_200', r: 4, name: '釣魚狂', desc: '累積釣到 200 條魚', test: (s) => s.caught >= 200 },
  { id: 'harvest_200', r: 4, name: '大農場主', desc: '累積收成 200 次', test: (s) => s.harvests >= 200 },
  { id: 'cook_100', r: 4, name: '料理之神', desc: '累積做 100 道料理', test: (s) => s.cooked >= 100 },
  { id: 'craft_100', r: 3, name: '職人', desc: '加工 100 次', test: (s) => s.crafted >= 100 },
  { id: 'forge_20', r: 3, name: '鐵匠師傅', desc: '鍛造 20 次', test: (s) => s.forged >= 20 },
  { id: 'order_50', r: 4, name: '市集招牌', desc: '交 50 張市集訂單', test: (s) => s.orders >= 50 },
  { id: 'trip_30', r: 4, name: '環遊世界', desc: '旅行 30 次', test: (s) => s.trips >= 30 },
  { id: 'crack_100', r: 4, name: '寶石大師', desc: '敲開 100 顆原石', test: (s) => s.cracked >= 100 },
  { id: 'pomo_200', r: 4, name: '心如止水', desc: '完成 200 輪番茄鐘', test: (s) => s.pomos >= 200 },
  { id: 'todo_100', r: 3, name: '效率王', desc: '完成 100 項待辦', test: (s) => s.todos >= 100 },
  { id: 'store_500', r: 4, name: '排隊名店', desc: '小舖服務 500 位客人', test: (s) => s.storeServed >= 500 },
  { id: 'week_5', r: 4, name: '習慣成自然', desc: '重複待辦打勾 100 次', test: (s) => s.routines >= 100 },
  { id: 'gear_1', r: 1, gift: { rough_s: 1 }, name: '第一件工具', desc: '買或做一件裝備', test: (s, st) => Object.keys(st.gear || {}).length >= 1 },
  { id: 'gear_top', r: 3, name: '頂級裝備', desc: '一條裝備升到最高階', test: (s, st) => { const W = globalThis.WEBPET_WORLD; return !!W && Object.keys(W.GEAR).some((c) => W.tier(st, c) === W.GEAR[c].tiers.length); } },
  { id: 'gear_all', r: 3, name: '工具齊全', desc: '11 條裝備都有', test: (s, st) => { const W = globalThis.WEBPET_WORLD; return !!W && Object.keys(W.GEAR).every((c) => W.tier(st, c) >= 1); } },
  { id: 'gear_max', r: 4, name: '神兵利器', desc: '11 條裝備全部升滿', test: (s, st) => { const W = globalThis.WEBPET_WORLD; return !!W && Object.keys(W.GEAR).every((c) => W.tier(st, c) === W.GEAR[c].tiers.length); } },
  { id: 'crops_10', r: 2, name: '五穀雜糧', desc: '收成過 10 種作物', test: (s, st) => Object.keys(st.farm?.kinds || {}).length >= 10 },
  { id: 'crops_all', r: 4, name: '百種農場', desc: '24 種作物都收成過', test: (s, st) => Object.keys(st.farm?.kinds || {}).length >= Object.keys(globalThis.WEBPET_WORLD?.CROPS || { x: 1 }).length },
  { id: 'dish_20', r: 3, name: '菜單滿滿', desc: '做過 20 種料理', test: (s, st) => (globalThis.WEBPET_WORLD?.RECIPES || []).filter((r) => st.market?.made?.[r.id]).length >= 20 },
  { id: 'dish_all', r: 4, name: '滿漢全席', desc: '42 道料理都做過', test: (s, st) => { const R = globalThis.WEBPET_WORLD?.RECIPES || []; return R.length > 0 && R.every((r) => st.market?.made?.[r.id]); } },
  { id: 'work_all', r: 4, name: '百工之家', desc: '32 種加工品都做過', test: (s, st) => { const R = globalThis.WEBPET_WORLD?.WORKS || []; return R.length > 0 && R.every((r) => st.market?.made?.[r.id]); } },
  { id: 'regular_1', r: 2, name: '老主顧', desc: '第一位點點族變成熟客', test: (s, st) => Object.values(st.store?.folk || {}).some((f) => f.fav >= 8) },
  { id: 'regular_all', r: 4, name: '大家的小舖', desc: '8 位點點族都是熟客', test: (s, st) => Object.values(st.store?.folk || {}).filter((f) => f.fav >= 8).length >= 8 },
  { id: 'staff_5', r: 3, name: '金牌店員', desc: '店員升到 Lv5', test: (s, st) => Object.values(st.store?.xp || {}).some((x) => x >= 240) },
  { id: 'toys_all', r: 3, name: '玩具箱', desc: '6 種玩具都有', test: (s, st) => ['ball', 'yarn', 'frisbee', 'mousetoy', 'duck', 'pompom'].every((k) => st.inv?.[k] > 0 || (st.placed || []).some((p) => p.item === k)) },
  { id: 'homes_all', r: 3, name: '舒適小窩', desc: '7 種小窩都有', test: (s, st) => ['bed', 'cushion', 'box', 'hammock', 'mat', 'onsen', 'pool'].every((k) => st.inv?.[k] > 0 || (st.placed || []).some((p) => p.item === k)) },
  { id: 'decor_all', r: 4, name: '海底世界', desc: '15 種魚缸裝飾都買了', test: (s, st) => Object.keys(globalThis.WEBPET_DECOR || {}).every((k) => st.fish?.decorOwned?.[k]) },
  { id: 'gems_10', r: 2, name: '寶石收藏家', desc: '收集 10 種寶石', test: (s, st) => Object.keys(st.explore?.found || {}).filter((k) => k.startsWith('gem_')).length >= 10 },
  { id: 'fossil_all', r: 4, name: '自然史博物館', desc: '12 種化石都挖到', test: (s, st) => Object.keys(st.explore?.found || {}).filter((k) => k.startsWith('fo_')).length >= 12 },
];

// 每個成就的圖：item:物品圖、fish:魚、ach:成就專用圖（sprites/ach）、pet:現在帶的寵物
globalThis.WEBPET_ACH_ICON = {
  pet_1000: 'item:heart', feed_200: 'item:can', clean_100: 'item:broom', hour_100: 'ach:clock', rich_10000: 'item:coin', rich_100000: 'item:goldcharm', adopt_5: 'item:cushion', adopt_23: 'item:pool',
  grow_5: 'item:growmilk', dig_floor10: 'item:drill2', fish_200: 'item:rod3', harvest_200: 'item:pumpkin', cook_100: 'item:pot2', craft_100: 'item:beanie', forge_20: 'item:ingot', order_50: 'item:bouquet',
  trip_30: 'item:sv_eiffel', crack_100: 'item:hammer3', pomo_200: 'ach:clock', todo_100: 'ach:calendar', store_500: 'item:cheese', week_5: 'ach:calendar',
  gear_1: 'item:rod1', gear_top: 'item:reel3', gear_all: 'item:shears3', gear_max: 'item:can3', crops_10: 'item:wheat', crops_all: 'item:sunflower', dish_20: 'item:curry', dish_all: 'item:strawberrycake', work_all: 'item:goldbangle',
  regular_1: 'item:strawhat', regular_all: 'item:lantern', staff_5: 'ach:trophy', toys_all: 'item:frisbee', homes_all: 'item:hammock', decor_all: 'item:aquarium', gems_10: 'item:gem_ruby', fossil_all: 'item:fo_archaeo',
  first_pet: 'item:heart', pet_100: 'item:heart', first_feed: 'item:bowl', feed_30: 'item:can', fav_food: 'item:treat', first_bath: 'item:sponge', clean_10: 'item:broom',
  throw_10: 'ach:plane', hide_1: 'ach:box', platform_20: 'ach:stairs', pounce_10: 'ach:cursor', drink_page: 'item:water', watch_video: 'ach:tv', night_owl: 'ach:moon',
  hour_1: 'ach:clock', hour_24: 'ach:clock', grow_1: 'ach:sprout', adopt_3: 'item:bed', adopt_10: 'item:onsen', rich_1000: 'item:coin', egg_hatch: 'item:egg',
  dig_floor3: 'item:lamp', dig_floor6: 'item:drill', fossil_1: 'item:fo_ammonite', fossil_20: 'item:fo_dinoskull', milk_10: 'item:milk', wool_5: 'item:wool',
  fetch_10: 'item:ball', race_win: 'ach:trophy', fish_1: 'fish:fi01', fish_50: 'item:rod', dex_8: 'fish:fi10', dex_all: 'fish:fi12', salmon: 'fish:fi11', sea_king: 'fish:fi29',
  tank_full: 'item:aquarium', tank_feed_7: 'item:fishfood', week_1: 'ach:calendar', derby_gold: 'ach:trophy', fry_1: 'fish:fi04', fry_grown: 'fish:fi02', shiny_1: 'fish:fi23',
  climb_10: 'ach:rope', harvest_1: 'item:carrot', harvest_50: 'item:hoe', cared_10: 'item:sprinkler', cook_1: 'item:salad', cook_30: 'item:pot', forge_5: 'item:ingot', order_10: 'item:gift',
  trip_1: 'item:sv_omamori', trip_10: 'item:sv_tokyotower', crack_1: 'item:gem_amethyst', crack_30: 'item:gem_diamond',
  store_1: 'item:basket', store_100: 'item:goldcharm', craft_20: 'item:cheese', skill_up: 'ach:stairs', skill_max: 'ach:trophy',
  tank_big: 'item:tank', pomo_1: 'ach:timer', pomo_50: 'ach:timer', todo_20: 'ach:checklist', checkin_7: 'ach:calendar', checkin_30: 'ach:calendar',
};
globalThis.WEBPET_ACH_SRC = (id, active) => {
  const v = globalThis.WEBPET_ACH_ICON[id] || 'ach:trophy', [k, n] = v.split(':');
  return k === 'item' ? `sprites/items/${n}.png` : k === 'fish' ? `sprites/fish/${n}.png` : k === 'ach' ? `sprites/ach/${n}.png` : `sprites/thumbs/${active || 'cat_grey'}.png`;
};

// 第一版商店上架的東西（其他的等對應動物開放再上架）
globalThis.WEBPET_SHOP = ['kibble', 'greens', 'fishfood', 'feeder', 'worm', 'lure', 'mealworm', 'shrimp', 'can', 'fish', 'bone', 'treat', 'carrot', 'fruit', 'hay', 'corn', 'leaf', 'bamboo', 'seeds', 'ball', 'yarn', 'frisbee', 'mousetoy', 'duck', 'pompom', 'bed', 'cushion', 'box', 'hammock', 'mat', 'onsen', 'pool', 'tank'];
// 玩具和小窩：放到網頁上之後，寵物會自己去用
globalThis.WEBPET_PLACEABLE = { ball: 'toy', yarn: 'toy', frisbee: 'toy', mousetoy: 'toy', duck: 'toy', pompom: 'toy', bed: 'home', cushion: 'home', box: 'home', hammock: 'home', mat: 'home', onsen: 'home', pool: 'home' };

// 釣得到的魚（圖是電子雞的 FI 系列）。where：pond 池塘、sea 海邊；rare 越大越難遇到；cm 大小範圍；pull 拉力；night 只在晚上（19～5 點）
globalThis.WEBPET_FISH = {
  fi01: { name: '吳郭魚', where: 'pond', rare: 1, cm: [15, 35], sell: 12, pull: 1.0, desc: '很會吃，長很快' },
  fi02: { name: '鯉魚', where: 'pond', rare: 2, cm: [30, 70], sell: 25, pull: 1.4, desc: '有鬍鬚，力氣很大' },
  fi03: { name: '鯽魚', where: 'pond', rare: 1, cm: [10, 25], sell: 10, pull: 0.9, desc: '池塘裡最常見的魚' },
  fi04: { name: '大肚魚', where: 'pond', rare: 1, cm: [2, 5], sell: 5, pull: 0.5, desc: '小小一隻，到處都有' },
  fi05: { name: '溪哥', where: 'pond', rare: 1, cm: [8, 16], sell: 10, pull: 0.8, desc: '身上有藍綠色條紋的溪魚' },
  fi06: { name: '泥鰍', where: 'pond', rare: 1, cm: [8, 20], sell: 10, pull: 0.9, desc: '滑溜溜，喜歡躲在泥巴裡' },
  fi07: { name: '鯰魚', where: 'pond', rare: 2, cm: [30, 80], sell: 35, pull: 1.6, night: true, desc: '晚上才出來覓食' },
  fi08: { name: '香魚', where: 'pond', rare: 3, cm: [15, 25], sell: 45, pull: 1.3, desc: '聞起來有淡淡的香味' },
  fi09: { name: '鱸魚', where: 'pond', rare: 2, cm: [25, 50], sell: 25, pull: 1.5, desc: '嘴巴很大，咬餌很兇' },
  fi10: { name: '錦鯉', where: 'pond', rare: 3, cm: [30, 60], sell: 60, pull: 1.5, desc: '紅白相間，很吉利' },
  fi11: { name: '櫻花鉤吻鮭', where: 'pond', rare: 4, cm: [20, 40], sell: 150, pull: 1.9, desc: '台灣的國寶魚，非常稀有' },
  fi12: { name: '龍魚', where: 'pond', rare: 4, cm: [40, 90], sell: 160, pull: 2.0, night: true, desc: '金光閃閃，不知道是誰放生的' },
  fi13: { name: '竹莢魚', where: 'sea', rare: 1, cm: [15, 30], sell: 12, pull: 1.0, desc: '成群結隊游來游去' },
  fi14: { name: '沙丁魚', where: 'sea', rare: 1, cm: [10, 20], sell: 8, pull: 0.7, desc: '小小的，一次一大群' },
  fi15: { name: '鯖魚', where: 'sea', rare: 1, cm: [25, 40], sell: 14, pull: 1.1, desc: '背上有藍綠色花紋' },
  fi16: { name: '黑鯛', where: 'sea', rare: 2, cm: [20, 45], sell: 28, pull: 1.4, desc: '很聰明，不好釣' },
  fi17: { name: '比目魚', where: 'sea', rare: 2, cm: [25, 50], sell: 30, pull: 1.2, desc: '兩隻眼睛長在同一邊' },
  fi18: { name: '河豚', where: 'sea', rare: 2, cm: [15, 35], sell: 30, pull: 1.0, desc: '一緊張就鼓起來' },
  fi19: { name: '章魚', where: 'sea', rare: 2, cm: [30, 80], sell: 35, pull: 1.6, night: true, desc: '八隻腳會吸住不放' },
  fi20: { name: '花枝', where: 'sea', rare: 2, cm: [20, 40], sell: 30, pull: 1.2, night: true, desc: '晚上被燈光吸引過來' },
  fi21: { name: '螃蟹', where: 'sea', rare: 1, cm: [8, 20], sell: 15, pull: 0.9, desc: '橫著走，會夾人' },
  fi22: { name: '石斑', where: 'sea', rare: 3, cm: [40, 90], sell: 60, pull: 1.8, desc: '躲在礁石旁邊的大魚' },
  fi23: { name: '小丑魚', where: 'sea', rare: 3, cm: [6, 11], sell: 45, pull: 0.7, desc: '住在海葵裡' },
  fi25: { name: '鬼頭刀', where: 'sea', rare: 3, cm: [60, 120], sell: 65, pull: 1.9, desc: '顏色很鮮豔，游得很快' },
  fi26: { name: '鮪魚', where: 'sea', rare: 3, cm: [80, 200], sell: 90, pull: 2.0, desc: '力氣超大的大魚' },
  fi27: { name: '旗魚', where: 'sea', rare: 4, cm: [150, 300], sell: 160, pull: 2.1, desc: '嘴巴像一把長劍' },
  fi28: { name: '鮟鱇魚', where: 'sea', rare: 3, cm: [40, 100], sell: 70, pull: 1.6, night: true, desc: '頭上有一盞小燈' },
  fi29: { name: '皇帶魚', where: 'sea', rare: 4, cm: [300, 800], sell: 200, pull: 2.0, desc: '傳說中的深海大魚' },
  fi30: { name: '腔棘魚', where: 'sea', rare: 4, cm: [100, 180], sell: 220, pull: 2.1, night: true, desc: '活化石，幾乎見不到' },
};
// 舊版存檔的魚換成新的編號
globalThis.WEBPET_FISH_OLD = { mosquito: 'fi04', zacco: 'fi05', crucian: 'fi03', tilapia: 'fi01', kuhua: 'fi05', carp: 'fi02', bass: 'fi09', catfish: 'fi07', goldfish: 'fi10', ayu: 'fi08', koi: 'fi10', eel: 'fi06', salmon: 'fi11' };
// 水域：之後加溪流、湖、港口……只要在這裡加一筆，魚的 where 指過來，再準備一張水域圖（water 是圖裡水面的比例範圍）
// unlock：{ level: 牧場等級 } 或 { dex: 圖鑑種數 }；title：網頁標題符合時，右鍵「釣魚」會直接去這裡
globalThis.WEBPET_WATERS = {
  pond: { name: '池塘', icon: 'fi02', img: 'sprites/items/pond.png', w: 102, h: 39, water: { x0: 0.2, x1: 0.8, y0: 0.47, y1: 0.9 }, sky: '#DCEBFF', ground: '#A6DDB4' },
  sea: { name: '海邊', icon: 'fi15', img: 'sprites/items/sea.png', w: 129, h: 34, water: { x0: 0.15, x1: 0.85, y0: 0.34, y1: 0.8 }, sky: '#FFE9C7', ground: '#FFDDA3', release: '海裡', title: /海|沙灘|海灘|beach|ocean|\bsea\b/i },
};
// 魚缸裝飾：買了放進魚缸，加觀賞值；bub＝會冒泡泡
globalThis.WEBPET_DECOR = {
  shells: { name: '海星貝殼', price: 480, pt: 1 },
  coral: { name: '粉珊瑚', price: 800, pt: 2 },
  arch: { name: '石拱門', price: 1000, pt: 2 },
  helmet: { name: '潛水頭盔', price: 1200, pt: 2, bub: true },
  chest: { name: '寶箱', price: 1400, pt: 2, bub: true },
  castle: { name: '小城堡', price: 1600, pt: 3 },
  ship: { name: '沉船', price: 2000, pt: 3 },
  weed: { name: '水草', price: 320, pt: 1 },
  airstone: { name: '玻璃罐', price: 600, pt: 1, bub: true },
  clam: { name: '大貝殼', price: 880, pt: 2, bub: true },
  anchor: { name: '船錨', price: 1040, pt: 2 },
  turtle: { name: '海龜石像', price: 1280, pt: 2 },
  torii: { name: '海葵', price: 1520, pt: 2 },   // key 沿用（1.0.49 叫小鳥居）
  lighthouse: { name: '小潛水艇', price: 1800, pt: 3, bub: true },   // key 沿用（1.0.49 叫燈塔）
  crystal: { name: '水晶洞', price: 2200, pt: 3, bub: true },
};
globalThis.WEBPET_RARE = { 1: { w: 50, name: '常見' }, 2: { w: 18, name: '少見' }, 3: { w: 5, name: '稀有' }, 4: { w: 0.8, name: '傳說' } };
