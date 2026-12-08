// 動物資料：名字、分類、花色、走路速度、個性、喜好、觸發點、專屬玩法、台詞。
// 圖在 sprites/<id>[@花色].png（寶寶是 sprites/<id>_baby.png），動作清單在 sprites/atlas.json。
globalThis.WEBPET_GROUPS = [
  { id: 'cat', name: '貓' },
  { id: 'dog', name: '狗' },
  { id: 'farm', name: '農場' },
  { id: 'wild', name: '特別的' },
  { id: 'small', name: '小動物' },
];

// 欄位說明
// speed / run：走路、跑步速度（原圖像素／秒）
// lazy：0～1，越大越常發呆睡覺；social：越大越愛黏游標、討摸
// food：主食（kibble 飼料、greens 牧草蔬果）；fav：最愛的商店食物 id（吃了心情加倍）
// hates：討厭的照顧（bath 洗澡會耍賴）；fears：怕的東西（cursor 游標太近、loud 影片音樂）
// loves：喜歡的網頁主題（water、food、animal、music、night、cold、grass、tall）
// special：專屬玩法 id（引擎裡有對應程式）；traits：兩個專屬動作的名稱
// price：舊欄位（實際領養價格看 WEBPET_STATE.adoptPrice，隨養的數量遞增）；grow：從寶寶長大需要的成長值

// lines：台詞，依情境分
globalThis.WEBPET_CATALOG = {
  cat_grey: {
    name: '米克斯', group: 'cat', speed: 20, run: 72, lazy: 0.55, social: 0.5, food: 'kibble', fav: 'can', cat: true,
    hates: ['bath'], fears: [], loves: ['animal', 'night'], special: 'gift', traits: ['踩奶', '撲擊'], price: 500, grow: 840,
    colours: { grey: '灰虎斑', brown: '棕虎斑', orange: '橘貓', black: '黑貓', white: '白貓' },
    lines: { pet: ['喵～', '呼嚕呼嚕', '再摸一下'], hungry: ['要罐罐', '碗空了喵'], happy: ['喵！'], sleepy: ['呼…'], bath: ['不要水！'] },
  },
  cat_calico: {
    name: '三花', group: 'cat', speed: 20, run: 72, lazy: 0.5, social: 0.35, food: 'kibble', fav: 'fish', cat: true,
    hates: ['bath'], fears: [], loves: ['animal'], special: 'gift', traits: ['踩奶', '撲擊'], price: 500, grow: 840,
    lines: { pet: ['哼', '…好吧，可以摸', '喵'], hungry: ['魚呢？'], happy: ['喵嗚'], sleepy: ['別吵'], bath: ['你敢！'] },
  },
  british: {
    name: '英短', group: 'cat', speed: 16, run: 60, lazy: 0.75, social: 0.4, food: 'kibble', fav: 'can', cat: true,
    hates: ['bath'], fears: ['loud'], loves: ['night'], special: 'gift', traits: ['踩奶', '撲擊'], price: 500, grow: 900,
    colours: { blue: '藍灰', lilac: '丁香', cream: '奶油' },
    lines: { pet: ['喵…', '嗯', '圓圓的'], hungry: ['肚子扁了'], happy: ['喵～'], sleepy: ['好睏', '再睡五分鐘'], bath: ['…'] },
  },
  siamese: {
    name: '暹羅', group: 'cat', speed: 22, run: 80, lazy: 0.35, social: 0.85, food: 'kibble', fav: 'fish', cat: true,
    hates: [], fears: [], loves: ['animal', 'music'], special: 'gift', traits: ['踩奶', '撲擊'], price: 500, grow: 840, chatty: true,
    lines: { pet: ['喵嗷～', '看我看我', '陪我玩'], hungry: ['喵嗷！！'], happy: ['最喜歡你'], sleepy: ['嗚'], bath: ['喵嗷？'] },
  },
  persian: {
    name: '波斯', group: 'cat', speed: 14, run: 54, lazy: 0.8, social: 0.45, food: 'kibble', fav: 'fish', cat: true,
    hates: ['bath'], fears: ['loud'], loves: ['night'], special: 'gift', traits: ['踩奶', '撲擊'], price: 500, grow: 900,
    colours: { white: '白', cream: '奶油', blue: '藍灰', choco: '巧克力' },
    lines: { pet: ['喵…', '輕一點', '毛要順著摸'], hungry: ['今天吃魚嗎'], happy: ['喵～'], sleepy: ['呼…'], bath: ['毛會塌掉！'] },
  },
  golden: {
    name: '黃金獵犬', group: 'dog', speed: 24, run: 86, lazy: 0.3, social: 0.95, food: 'kibble', fav: 'treat', dog: true,
    hates: [], fears: [], loves: ['water', 'animal', 'food'], special: 'fetch', traits: ['翻肚', '叼球'], price: 500, grow: 1010,
    lines: { pet: ['汪！', '最喜歡你了', '再摸！'], hungry: ['開飯了嗎？'], happy: ['汪汪！'], sleepy: ['呼嚕'], bath: ['洗澡好玩！'] },
  },
  dachshund: {
    name: '臘腸', group: 'dog', speed: 18, run: 66, lazy: 0.4, social: 0.7, food: 'kibble', fav: 'bone', dog: true,
    hates: [], fears: [], loves: ['food'], special: 'dig', traits: ['挖洞', '翻肚'], price: 500, grow: 840,
    colours: { red: '紅棕', blacktan: '黑棕', cream: '奶油' },
    lines: { pet: ['汪汪', '腿短跑不快'], hungry: ['有零食嗎'], happy: ['挖到了！'], sleepy: ['…'], bath: ['好吧'] },
  },
  chihuahua: {
    name: '吉娃娃', group: 'dog', speed: 22, run: 82, lazy: 0.35, social: 0.6, food: 'kibble', fav: 'treat', dog: true,
    hates: ['bath'], fears: ['cursor', 'loud', 'cold'], loves: [], special: 'brave', traits: ['發抖', '吠叫'], price: 500, grow: 730,
    colours: { fawn: '淺黃', blacktan: '黑棕', white: '白', choco: '巧克力' },
    lines: { pet: ['汪！汪！', '我很兇喔', '抱抱'], hungry: ['汪！！'], happy: ['嘿嘿'], sleepy: ['抖抖'], bath: ['好冷！'] },
  },
  shiba: {
    name: '柴犬', group: 'dog', speed: 22, run: 80, lazy: 0.45, social: 0.4, food: 'kibble', fav: 'treat', dog: true,
    hates: ['bath'], fears: [], loves: ['food'], special: 'stubborn', traits: ['耍賴', '暴衝'], price: 500, grow: 900,
    
    lines: { pet: ['汪', '嘿嘿', '（得意）'], hungry: ['飯！'], happy: ['汪！'], sleepy: ['不想動'], bath: ['不要不要不要！'] },
  },
  husky: {
    name: '哈士奇', group: 'dog', speed: 26, run: 94, lazy: 0.25, social: 0.75, food: 'kibble', fav: 'bone', dog: true,
    hates: [], fears: [], loves: ['music', 'cold', 'water'], special: 'howl', traits: ['嚎叫', '倒地'], price: 500, grow: 1010,
    colours: { black: '黑白', grey: '灰白', red: '紅白' },
    lines: { pet: ['嗷嗚～', '再來！'], hungry: ['嗷！'], happy: ['嗷嗚嗚嗚'], sleepy: ['才不睏'], bath: ['嗷？'] },
  },
  hen: {
    name: '母雞', group: 'farm', speed: 15, run: 56, lazy: 0.45, social: 0.4, food: 'greens', fav: 'corn', bird: true,
    hates: [], fears: [], loves: ['grass', 'food'], special: 'eggs', traits: ['啄地', '下蛋'], price: 500, grow: 670,
    lines: { pet: ['咕咕', '咯咯咯'], hungry: ['咕？'], happy: ['咯咯！'], sleepy: ['咕…'], bath: ['咕！'] },
  },
  cockatiel: {
    name: '玄鳳鸚鵡', group: 'bird', speed: 18, run: 60, lazy: 0.4, social: 0.75, food: 'greens', fav: 'seeds', bird: true, chatty: true,
    hates: [], fears: ['loud'], loves: ['music', 'animal'], special: 'fly', traits: ['飛', '唱歌'], price: 500, grow: 730,
    lines: { pet: ['啾～', '再摸', '咕嚕'], hungry: ['要瓜子'], happy: ['啾啾！', '♪'], sleepy: ['啾…'], bath: ['啾！'] },
  },
  cow: {
    name: '乳牛', group: 'farm', speed: 12, run: 44, lazy: 0.7, social: 0.5, food: 'greens', fav: 'hay',
    hates: [], fears: [], loves: ['grass'], special: 'milk', traits: ['哞', '甩尾'], price: 500, grow: 1120,
    colours: { holstein: '黑白花', brown: '棕白花' },
    lines: { pet: ['哞～', '嚼嚼嚼'], hungry: ['草呢'], happy: ['哞！'], sleepy: ['哞…'], bath: ['涼涼的'] },
  },
  sheep: {
    name: '綿羊', group: 'farm', speed: 15, run: 58, lazy: 0.55, social: 0.55, food: 'greens', fav: 'hay',
    hates: [], fears: ['loud'], loves: ['grass'], special: 'wool', traits: ['咩叫', '彈跳'], price: 500, grow: 950,
    colours: { white: '白羊', black: '黑羊' },
    lines: { pet: ['咩～', '軟綿綿'], hungry: ['咩！'], happy: ['咩咩！'], sleepy: ['數羊…'], bath: ['毛濕了'] },
  },
  horse: {
    name: '小馬', group: 'farm', speed: 22, run: 100, lazy: 0.3, social: 0.6, food: 'greens', fav: 'carrot',
    hates: [], fears: ['loud'], loves: ['grass'], special: 'race', traits: ['揚蹄', '打滾'], price: 500, grow: 1180,
    colours: { chestnut: '栗色', bay: '棗紅', black: '黑馬', white: '白馬', palomino: '金色' },
    lines: { pet: ['嘶～', '想跑'], hungry: ['紅蘿蔔！'], happy: ['嘶嘶！'], sleepy: ['站著睡'], bath: ['舒服'] },
  },
  tapir: {
    name: '馬來貘', group: 'wild', speed: 13, run: 50, lazy: 0.6, social: 0.45, food: 'greens', fav: 'fruit', nocturnal: true,
    hates: [], fears: ['loud'], loves: ['water', 'night'], special: 'swim', traits: ['鼻子嗅嗅', '打滾'], price: 500, grow: 1060,
    lines: { pet: ['噗', '慢慢來'], hungry: ['水果…'], happy: ['噗噗'], sleepy: ['白天好睏'], bath: ['最喜歡水！'] },
  },
  capy: {
    name: '水豚', group: 'wild', speed: 11, run: 42, lazy: 0.85, social: 0.7, food: 'greens', fav: 'fruit',
    hates: [], fears: [], loves: ['water', 'grass'], special: 'onsen', traits: ['泡湯', '打哈欠'], price: 500, grow: 1010,
    lines: { pet: ['…', '好放鬆', '嗯～'], hungry: ['草'], happy: ['…（滿足）'], sleepy: ['呼'], bath: ['溫泉！'] },
  },
  giraffe: {
    name: '長頸鹿', group: 'wild', speed: 18, run: 66, lazy: 0.5, social: 0.45, food: 'greens', fav: 'leaf',
    hates: [], fears: ['loud'], loves: ['tall', 'grass'], special: 'browse', traits: ['伸脖子', '搖頭'], price: 500, grow: 1180,
    lines: { pet: ['嗯？', '看得好遠'], hungry: ['葉子呢'], happy: ['（甩脖子）'], sleepy: ['站著睡'], bath: ['好高喔'] },
  },
  penguin: {
    name: '企鵝', group: 'wild', speed: 11, run: 38, lazy: 0.45, social: 0.6, food: 'kibble', fav: 'fish', bird: true,
    hates: [], fears: [], loves: ['cold', 'water'], special: 'slide', traits: ['滑行', '拍翅'], price: 500, grow: 900,
    lines: { pet: ['啾', '冰冰的'], hungry: ['魚！'], happy: ['啾啾！'], sleepy: ['啾…'], bath: ['游泳！'] },
  },
  redpanda: {
    name: '小熊貓', group: 'wild', speed: 18, run: 64, lazy: 0.55, social: 0.5, food: 'greens', fav: 'bamboo',
    hates: [], fears: ['loud'], loves: ['night', 'cold'], special: 'bluff', traits: ['站起來', '抱尾巴'], price: 500, grow: 950,
    lines: { pet: ['嘰', '我很可愛'], hungry: ['竹子！'], happy: ['嘰嘰'], sleepy: ['抱尾巴睡'], bath: ['嘰？'] },
  },
  alpaca: {
    name: '羊駝', group: 'wild', speed: 17, run: 62, lazy: 0.5, social: 0.35, food: 'greens', fav: 'hay',
    hates: [], fears: [], loves: ['grass', 'cold'], special: 'spit', traits: ['哼歌', '吐口水'], price: 500, grow: 1010,
    colours: { cream: '奶油', brown: '咖啡', white: '雪白' },
    lines: { pet: ['呣～', '毛茸茸'], hungry: ['呣？'], happy: ['呣呣～'], sleepy: ['…'], bath: ['毛會扁掉'], annoyed: ['噗！', '夠了喔'] },
  },
  rabbit: {
    name: '兔子', group: 'small', speed: 15, run: 72, lazy: 0.5, social: 0.45, food: 'greens', fav: 'carrot',
    hates: ['bath'], fears: ['loud'], loves: ['grass'], special: 'stash', traits: ['扭身跳', '跺腳'], price: 500, grow: 730,
    colours: { white: '白兔', grey: '灰兔', brown: '咖啡', black: '黑兔' },
    lines: { pet: ['…', '蹦'], hungry: ['紅蘿蔔'], happy: ['蹦蹦！'], sleepy: ['眼睛睜著睡'], bath: ['（跺腳）'] },
  },
  hamster: {
    name: '倉鼠', group: 'small', speed: 13, run: 60, lazy: 0.4, social: 0.5, food: 'greens', fav: 'seeds', nocturnal: true,
    hates: [], fears: ['loud'], loves: ['food', 'night'], special: 'hoard', traits: ['塞頰囊', '洗臉'], price: 500, grow: 670,
    colours: { golden: '金黃', white: '白', grey: '灰', panda: '黑白' },
    lines: { pet: ['吱', '吱吱'], hungry: ['塞不滿'], happy: ['吱！'], sleepy: ['白天睡覺'], bath: ['吱？'] },
  },
};

// 技能：每種動物成年後會的一件事。make＝會帶東西回來（可以賣或用），help＝讓某個玩法更好。
// 只有出門中（目前選的）那隻有效。程式裡用 WEBPET_STATE.skill(st) 取得目前生效的技能 id。
// 技能：每種動物成年後會的一件事（一隻一個）。type：make 生產／boost 加成／util 功能／fun 娛樂；where：作用在哪個玩法。
// 大多是「帶在網頁上陪你時」有效；顧店的看店員、旅行的看出門那隻。程式裡用 WEBPET_STATE.skill(st) 取得目前生效的技能 id。
globalThis.WEBPET_SKILLS = {
  cat_grey: { id: 'gift', type: 'make', where: '隨時', name: '送禮物', desc: '每 8 小時做一份小禮物' },
  shiba: { id: 'twig', type: 'make', where: '隨時', name: '撿樹枝', desc: '每 6 小時撿一根樹枝' },
  hen: { id: 'eggs', type: 'make', where: '隨時', name: '下蛋', desc: '每 12 小時下一顆蛋' },
  cow: { id: 'milk', type: 'make', where: '隨時', name: '擠牛奶', desc: '每天一瓶牛奶' },
  sheep: { id: 'wool', type: 'make', where: '隨時', name: '剪羊毛', desc: '每 16 小時長一次羊毛' },
  alpaca: { id: 'fleece', type: 'make', where: '隨時', name: '羊駝毛', desc: '每兩天長一次羊駝毛' },
  tapir: { id: 'forage', type: 'make', where: '隨時', name: '夜間覓食', desc: '每 8 小時帶回野果，偶爾是種子' },
  penguin: { id: 'catch', type: 'make', where: '隨時', name: '潛水抓魚', desc: '每天抓一條海魚' },
  redpanda: { id: 'bamboo', type: 'make', where: '隨時', name: '爬樹採竹', desc: '每 8 小時帶回嫩竹子' },
  british: { id: 'study', type: 'boost', where: '專注', name: '陪讀', desc: '陪你時，每輪番茄鐘多 15 小魚乾' },
  persian: { id: 'admire', type: 'boost', where: '魚缸', name: '賞魚', desc: '陪你時，魚缸觀賞值多 30%' },
  giraffe: { id: 'lookout', type: 'boost', where: '旅行', name: '看得遠', desc: '帶牠去旅行，常多帶回一樣紀念品' },
  horse: { id: 'cart', type: 'boost', where: '市集', name: '載貨去市集', desc: '陪你時，賣東西和魚多 20%' },
  rabbit: { id: 'burrow', type: 'util', where: '挖礦', name: '挖地洞', desc: '陪你時，挖礦每下多挖 1（硬石不算）' },
  hamster: { id: 'thrift', type: 'boost', where: '工坊', name: '囤材料', desc: '陪你時，工坊做東西會偷偷囤下一份材料（兩成機會）' },
  chihuahua: { id: 'coins', type: 'make', where: '隨時', name: '撿零錢', desc: '每 6 小時撿到零錢' },
  cat_calico: { id: 'luck', type: 'boost', where: '小舖', name: '招財貓', desc: '當店員時，客人多兩成、小費兩倍' },
  siamese: { id: 'alert', type: 'util', where: '釣魚', name: '叫你收竿', desc: '大魚上鉤時，等你的時間多一倍' },
  golden: { id: 'retrieve', type: 'util', where: '釣魚', name: '叼回來', desc: '大魚把線扯斷時，一半機會叼回來' },
  dachshund: { id: 'dig', type: 'util', where: '挖礦', name: '聞寶', desc: '陪你時，挖礦聞得到哪格有東西、梯子在哪，體力上限 +2' },
  husky: { id: 'sled', type: 'util', where: '旅行', name: '雪橇犬', desc: '帶牠去旅行，時間少一成半' },
  capy: { id: 'onsen', type: 'make', where: '隨時', name: '泡溫泉蛋', desc: '每 12 小時泡出一顆溫泉蛋' },
  cockatiel: { id: 'song', type: 'fun', where: '網頁上', name: '唱歌', desc: '陪你時會在網頁上唱歌，教牠的話也會唱進去' },
};

// 母雞身後跟的小雞（不能單獨選）
globalThis.WEBPET_FOLLOWERS = { chick: { speed: 15, run: 52 } };

globalThis.WEBPET_DEFAULTS = {
    size: 'm',          // s / m / l
  enabled: true,
  stay: false,        // 待著：原地不亂跑
  pageAware: true,    // 讀網頁內容做反應、站在網頁元素上
  mischief: true,     // 撥小東西、假裝按按鈕（只是視覺效果）
  sound: false,       // 預留
  who: 'other',       // 身分：work 上班族、student 學生、other；鼓勵台詞跟著變
  talk: 'normal',     // 話量：quiet 安靜（只回應你、提醒照講）、normal、more 多話
};

// 鼓勵台詞：很短，像動物會講的。依身分和時段挑，偶爾加動物的叫聲當語尾
globalThis.WEBPET_CHEER = {
  any: { morning: ['早安！', '今天也加油'], noon: ['吃飯了嗎', '休息一下'], afternoon: ['喝水～', '伸個懶腰'], evening: ['辛苦了', '你很棒'], late: ['該睡了', '晚安'], all: ['陪你', '慢慢來', '抱抱', '你很棒'] },
  work: { morning: ['上班加油', '咖啡！'], noon: ['午休！', '吃飽一點'], afternoon: ['撐住', '快下班了'], evening: ['下班了！', '別加班'], late: ['明天再做', '去睡覺'],
          mon: ['週一加油'], fri: ['快週末了！'] },
  student: { morning: ['上課加油', '別遲到'], noon: ['午休！', '吃飽一點'], afternoon: ['快放學了', '再一下'], evening: ['作業加油', '讀書辛苦'], late: ['去睡覺！', '明天再讀'],
             mon: ['新的一週'], fri: ['快放假了！'] },
};
// 叫聲語尾（沒有的就不加）
// 每種動物自己會碎碎念的話（陪伴時偶爾講，跟鼓勵的話混著出現）
// 對外連結：上架後把 store 換成商店頁網址，分享圖就會印 QR code、貼文會帶連結
globalThis.WEBPET_LINKS = { store: 'https://chromewebstore.google.com/detail/iakogppcddkjmjhiphkohlkhnhbicohh', site: 'https://github.com/DHoper/webpet' };
globalThis.WEBPET_CHAT = {
  cat_grey: ['外面那隻鳥好吵', '這個位置是我的', '剛剛那是什麼聲音', '你今天比較晚喔', '鍵盤上比較暖', '那個紙箱不要丟', '我只是看看，沒有要抓', '窗邊的太陽換位置了', '你的杯子我碰一下就好', '晚上我會巡邏'],
  cat_calico: ['才不是在等你', '哼，隨便你', '…你可以繼續摸', '我只是剛好經過', '今天的客人還可以', '別以為我會撒嬌', '那條魚算你欠我的', '摸頭可以，肚子不行', '我心情好才理你', '再叫一次我就過去'],
  british: ['能躺就不坐', '動一下好累', '我是圓的', '這樣就很好了', '你也躺一下嘛', '肉肉是福氣', '腳收起來就是麵包', '今天不運動', '慢一點沒關係', '午覺要睡飽'],
  persian: ['毛又亂了', '梳一下好嗎', '那條魚好漂亮', '我不跑步的', '這個角度比較好看', '地板有灰塵', '我要坐軟的地方', '鏡子裡那隻也很美', '輕一點摸', '魚缸的燈要開喔'],
  siamese: ['你在看什麼？我也要看', '跟我說話嘛', '喵嗷喵嗷喵嗷', '不要一直看螢幕', '我有很多話要說', '你剛剛去哪了', '回答我嘛', '我叫你你要應', '一起玩一起玩', '安靜太久我會怕'],
  golden: ['你回來了！！', '要不要出去玩！', '我把球找到了！', '今天也最喜歡你', '尾巴停不下來', '水！我看到水了！', '你在忙我就趴這裡', '丟球丟球丟球', '每個人都是好人', '我會把魚叼回來'],
  dachshund: ['這下面一定有東西', '腿短但我很努力', '聞到了…是骨頭', '讓我挖一下就好', '樓梯是我的敵人', '地洞挖好了要來看嗎', '鼻子比腿長', '那裡有味道', '挖到寶分你一半', '下雨天土比較好挖'],
  chihuahua: ['誰？誰在那裡！', '我才沒有在抖', '我會保護你', '那個聲音好可怕', '我很兇喔', '外套借我', '別把我放地上', '我小但我很大聲', '門口有人！大概', '你在我就不怕'],
  shiba: ['不要。', '我自己決定', '（假裝沒聽到）', '要我過去？你過來', '洗澡免談', '散步要走我選的路', '摸可以，抱不行', '今天心情普通', '叫我也不一定回頭', '樹枝是我撿的'],
  husky: ['嗷嗚嗚嗚——', '我沒有拆東西', '好熱，想去雪地', '我要唱歌了', '沙發不是我咬的', '拉雪橇我最行', '跑！一直跑！', '你說什麼我都回嗷', '冷氣開強一點', '眼睛藍藍的好看吧'],
  hen: ['今天的蛋很圓', '有蟲嗎', '想找地方孵蛋', '地上有好吃的', '咕咕，數一下蛋', '小雞要乖', '米粒掉在那邊', '早上我最早起', '翅膀拍一拍', '窩要鋪軟一點'],
  cockatiel: ['早安早安', '你好你好', '再說一次再說一次', '♪～（學你打字）', '冠毛翹起來了', '唱一首給你聽', '叫我的名字', '我會吹口哨喔', '你說的我都記得', '肩膀借我站'],
  cow: ['慢慢吃', '今天的草有點甜', '不急', '曬太陽好舒服', '哞～', '牛奶明天才有', '尾巴趕蒼蠅', '吃飽就想睡', '你也慢慢來', '鈴鐺響了'],
  sheep: ['大家去哪我去哪', '毛又長了', '好暖', '別剪太短喔', '咩～有人嗎', '軟軟的給你靠', '數羊數到我了嗎', '草地好香', '冬天我最暖', '剪完好涼'],
  horse: ['想跑一圈', '風好舒服', '要比賽嗎', '我跑很快喔', '蹄子要修了', '紅蘿蔔！', '載貨去市集交給我', '鬃毛幫我梳', '噗嚕嚕', '跑完要喝水'],
  tapir: ['晚上才是我的時間', '白天先瞇一下', '鼻子癢', '好安靜', '水邊比較涼', '我鼻子會動喔', '找果子去', '慢慢走就好', '有人說我像豬', '月亮出來了嗎'],
  capy: ['都可以', '沒關係啦', '泡著就好', '慢慢來比較快', '溫泉蛋快好了', '橘子放頭上也可以', '大家都是朋友', '水溫剛剛好', '今天也沒事', '一起泡嗎'],
  giraffe: ['上面風景不錯', '你頭頂有灰塵', '看得到你的螢幕喔', '低頭好累', '樹頂的葉子最嫩', '門框要小心', '遠遠就看到你了', '脖子好長要伸展', '旅行帶我去', '雲好近'],
  penguin: ['冷氣再強一點', '走路要搖一下', '想吃魚', '這裡好熱', '肚子滑一下', '我潛水很快', '冰塊好朋友', '排隊排隊', '今天抓到大的', '游泳比走路快'],
  redpanda: ['我今天也很可愛吧', '尾巴好蓬', '要拍照嗎', '竹子是我的', '站起來比較高', '樹上好睡', '不要嚇我喔', '臉頰圓圓的', '冷天我最喜歡', '抱尾巴取暖'],
  alpaca: ['不要靠太近', '我會吐口水喔', '看什麼看', '毛很貴的', '哼哼～', '我只是表情這樣', '再靠近我就吐', '毛剪了要做圍巾', '牙齒很整齊', '其實我很溫柔'],
  rabbit: ['耳朵在聽', '有紅蘿蔔嗎', '跳一下', '鼻子動動', '洞挖好了', '我在跺腳喔', '草好香', '耳朵可以摸', '晚上比較有精神', '蹦！'],
  hamster: ['先塞進臉頰', '輪子在哪', '晚上再跑', '這些都是我的', '瓜子瓜子', '臉頰塞滿了', '我在藏東西', '洗臉時間', '木屑好軟', '囤起來比較安心'],
};
// 寶寶：話少、短，多半是叫聲和簡單的字；長大以後才講上面那些
globalThis.WEBPET_BABY_CHAT = {
  cat: ['咪？', '咪咪', '咪…睏', '那個？', '抱抱'], dog: ['嗚汪', '汪！', '玩！', '嗚…', '要抱'],
  hen: ['啾啾', '啾？', '嗶嗶', '媽媽？'], cockatiel: ['啾', '啾啾啾', '你、好'],
  cow: ['哞？', '奶奶', '嗯嗯'], sheep: ['咩～', '咩？', '暖暖'], horse: ['嘶', '跑！', '嗯？'],
  tapir: ['嗯…', '鼻鼻', '睏睏'], capy: ['嗯～', '泡泡', '好'], giraffe: ['高高', '嗯？', '看'],
  penguin: ['嘰', '冷冷', '魚魚'], redpanda: ['嗚', '竹竹', '抱'], alpaca: ['哼', '咩？', '毛毛'],
  rabbit: ['…', '跳', '紅紅'], hamster: ['吱', '吱吱', '瓜瓜'], husky: ['嗷', '嗷嗚', '玩！'],
  any: ['嗯？', '餓餓', '玩', '睏睏', '抱抱'],
};
// 寶寶的反應：摸、餓、開心、想睡、洗澡（每隻的成年台詞在 CATALOG.lines）
globalThis.WEBPET_BABY_LINES = {
  pet: ['嗯嗯～', '還要', '舒服'], hungry: ['餓餓', '要吃', '肚肚'], happy: ['耶', '嘻', '♪'], sleepy: ['睏睏', '呼…'], bath: ['不要水水', '冷冷'],
};
// 寶寶不會講長句：喝水、起來動、釣魚這些提醒換成短短的
globalThis.WEBPET_BABY_TOPIC = {
  water: ['水水！', '喝喝', '水？'], stand: ['起來！', '玩玩', '動動'], focusEnd: ['好了！', '玩！'], breakEnd: ['再來', '嗯！'],
  bite: ['魚魚！', '動了！'], bigbite: ['大魚！', '快快！'], biteNag: ['魚魚…', '快！'], biteLost: ['跑了…', '嗚'],
};
// 依網站換鼓勵台詞（比對網址的主機名稱）。quiet：開會、簡報的網站不主動講話
globalThis.WEBPET_SITES = [
  { re: /(^|\.)meet\.google\.com$|(^|\.)zoom\.us$|teams\.(microsoft|live)\.com$|(^|\.)webex\.com$/, quiet: true },
  { re: /(^|\.)spotify\.com$|^music\.youtube\.com$|(^|\.)kkbox\.com$/, lines: ['這首好聽', '♪～'] },
  { re: /(^|\.)youtube\.com$|(^|\.)twitch\.tv$|(^|\.)bilibili\.com$/, lines: ['看什麼？', '我也要看', '再一部就好喔'] },
  { re: /(^|\.)netflix\.com$|(^|\.)disneyplus\.com$|(^|\.)primevideo\.com$|(^|\.)kktv\.me$|(^|\.)friday\.tw$/, lines: ['好看嗎？', '一起看', '別熬夜追'] },
  { re: /^mail\.google\.com$|^outlook\.(live|office|office365)\.com$|(^|\.)mail\.yahoo\.com$/, lines: ['信好多', '慢慢回', '先回重要的'] },
  { re: /^calendar\.google\.com$/, lines: ['今天很忙嗎', '記得休息'] },
  { re: /^docs\.google\.com$|(^|\.)notion\.so$|(^|\.)hackmd\.io$/, lines: ['寫好多字', '加油寫', '存檔了嗎'] },
  { re: /(^|\.)github\.com$|(^|\.)gitlab\.com$|(^|\.)stackoverflow\.com$/, lines: ['程式加油', '卡住了嗎', '先喝口水'] },
  { re: /(^|\.)chatgpt\.com$|(^|\.)claude\.ai$|^gemini\.google\.com$/, lines: ['在問 AI 喔', '問到了嗎'] },
  { re: /(^|\.)facebook\.com$|(^|\.)instagram\.com$|(^|\.)threads\.(net|com)$|(^|\.)x\.com$|(^|\.)dcard\.tw$|(^|\.)ptt\.cc$/, lines: ['又在滑了', '滑一下就好', '看到什麼？'] },
  { re: /(^|\.)shopee\.tw$|(^|\.)momoshop\.com\.tw$|(^|\.)pchome\.com\.tw$|(^|\.)amazon\.|(^|\.)taobao\.com$/, lines: ['又要買？', '購物車好滿', '真的需要嗎'] },
  { re: /(^|\.)104\.com\.tw$|(^|\.)1111\.com\.tw$|(^|\.)linkedin\.com$|(^|\.)cake\.me$|(^|\.)yourator\.co$/, lines: ['找工作加油', '你很棒的', '會找到的'] },
];
globalThis.WEBPET_CRY = { cat: '喵', dog: '汪', cow: '哞', sheep: '咩', hen: '咕咕', horse: '嘶', bird: '啾', hamster: '吱', rabbit: '', capy: '', tapir: '', redpanda: '', penguin: '', alpaca: '', giraffe: '' };

// 第一版開放的動物（寶寶到成年整條線都做好的）。第一次打開時從這裡挑一隻免費寶寶，其他的用小魚乾領養。
globalThis.WEBPET_READY = ['cat_grey', 'shiba', 'capy', 'golden', 'tapir', 'cat_calico', 'british', 'siamese', 'dachshund', 'chihuahua', 'husky', 'rabbit', 'hamster', 'redpanda', 'penguin', 'cow', 'sheep', 'hen', 'horse', 'alpaca', 'giraffe', 'cockatiel', 'persian'];
globalThis.WEBPET_STARTERS = globalThis.WEBPET_READY;   // 第一隻免費：哪一隻都可以

// 每種動物成年時站著的身高（以貓 36 為準的像素）。畫面上會照這個比例縮放，寶寶跟著成年的比例。
globalThis.WEBPET_SIZE = {
  cat_grey: 36, cat_calico: 36, british: 36, siamese: 37, persian: 37, shiba: 42, golden: 50, husky: 52, dachshund: 30, chihuahua: 26,
  rabbit: 29, hamster: 19, redpanda: 34, penguin: 28, capy: 49, tapir: 55, cow: 56, sheep: 47, hen: 30, horse: 62, alpaca: 56, giraffe: 80, cockatiel: 24,
};

// 吃什麼：吃肉的（主食是飼料）不給蔬果牧草，吃草的不給肉和魚；布丁、草莓牛奶、玉米濃湯大家都能吃
globalThis.WEBPET_EATS = (() => {
  const MEAT = new Set(['can', 'fish', 'bone', 'treat', 'fishsoup', 'sushi', 'omurice']);
  const PLANT = new Set(['greens', 'carrot', 'fruit', 'hay', 'corn', 'leaf', 'bamboo', 'seeds', 'tomato', 'strawberry', 'salad', 'carrotcake', 'cabbage', 'sweetpotato', 'watermelon', 'potato', 'blueberry', 'pumpkin', 'peanut', 'pineapple', 'grape']);
  // 食物類型：肉類（貓狗、企鵝這類吃飼料的才吃）、蔬果（草食的才吃）、其他大家都能吃
  globalThis.WEBPET_FOODTYPE = (f) => (MEAT.has(f) ? 'meat' : PLANT.has(f) ? 'plant' : 'any');
  return (id, f) => {
    const sp = globalThis.WEBPET_CATALOG?.[id];
    if (!sp) return true;
    if (f === sp.food || f === sp.fav) return true;
    return sp.food === 'kibble' ? !PLANT.has(f) : !MEAT.has(f);
  };
})();

// 節日：當天簽到多一份禮物、寵物會說節日的話；聖誕週下雪、過年撒紙花。農曆節日先寫好到 2028。
globalThis.WEBPET_HOLIDAY = (() => {
  const L = [
    // [名字, 月-日 或 年-月-日, 台詞, 禮物, 特效]
    ['聖誕節', '12-24', ['聖誕快樂！', '有禮物嗎？'], 100, 'snow'],
    ['聖誕節', '12-25', ['聖誕快樂！', '叮叮噹～'], 100, 'snow'],
    ['跨年', '12-31', ['今年辛苦了！', '要倒數了嗎？'], 60, 'confetti'],
    ['元旦', '01-01', ['新年快樂！', '今年也一起吧'], 100, 'confetti'],
    ['情人節', '02-14', ['最喜歡你了', '情人節快樂'], 52, 'hearts'],
    ['兒童節', '04-04', ['兒童節快樂！'], 44, 'confetti'],
    ['萬聖節', '10-31', ['不給糖就搗蛋！', '嚇到了嗎？'], 66, null],
    ['除夕', '2027-02-05', ['圍爐囉！', '吃年夜飯'], 88, 'confetti'],
    ['春節', '2027-02-06', ['新年快樂！', '恭喜發財！'], 188, 'confetti'],
    ['春節', '2027-02-07', ['新年快樂！', '紅包拿來～'], 88, 'confetti'],
    ['元宵節', '2027-02-20', ['吃湯圓！', '去看燈會？'], 60, null],
    ['端午節', '2027-06-09', ['吃粽子！', '划龍舟～'], 66, null],
    ['七夕', '2027-08-08', ['今天要約會嗎？'], 52, 'hearts'],
    ['中秋節', '2027-09-15', ['中秋快樂！', '烤肉嗎？', '月亮好圓'], 88, null],
    ['除夕', '2028-01-25', ['圍爐囉！', '吃年夜飯'], 88, 'confetti'],
    ['春節', '2028-01-26', ['新年快樂！', '恭喜發財！'], 188, 'confetti'],
    ['春節', '2028-01-27', ['新年快樂！', '紅包拿來～'], 88, 'confetti'],
    ['元宵節', '2028-02-09', ['吃湯圓！', '去看燈會？'], 60, null],
    ['端午節', '2028-05-28', ['吃粽子！', '划龍舟～'], 66, null],
    ['七夕', '2028-08-26', ['今天要約會嗎？'], 52, 'hearts'],
    ['中秋節', '2028-10-03', ['中秋快樂！', '烤肉嗎？', '月亮好圓'], 88, null],
  ];
  const pad = (n) => String(n).padStart(2, '0');
  // 今天是什麼節日（沒有就 null）；聖誕前一週也算聖誕氣氛（只下雪，不送禮）
  function today(t = Date.now()) {
    const d = new Date(t), md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, ymd = `${d.getFullYear()}-${md}`;
    const h = L.find(([, k]) => k === md || k === ymd);
    if (h) return { name: h[0], key: `${ymd}`, lines: h[2], gift: h[3], fx: h[4] };
    if (d.getMonth() === 11 && d.getDate() >= 18 && d.getDate() <= 26) return { name: '聖誕週', key: ymd, lines: ['快聖誕節了', '要下雪了嗎？'], gift: 0, fx: 'snow' };
    return null;
  }
  return { today, LIST: L };
})();
