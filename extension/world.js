// 牧場系統：農場、工坊（烹飪、鍛造）、市集（每日行情、訂單）、牧場等級。
// 設計原則：所有東西都是 WEBPET_ITEMS 裡的「物品」，放在同一個背包（st.inv）。
// 每個系統的產出，是另一個系統的材料，所以玩什麼都會互相幫到：
//
//   動物 ──便便──▶ 肥料 ──▶ 農場 ──紅蘿蔔／玉米／牧草──▶ 動物（最愛的食物）
//     │  技能：雞蛋、牛奶、樹枝、礦石…        └─番茄／草莓／米──▶ 烹飪
//     ▼                                                         │
//   工坊・鍛造（樹枝＋礦石 → 鐵錠 → 工具）──工具──▶ 農場、釣魚、烹飪更好用
//   釣魚 ──魚──▶ 烹飪 ──料理──▶ 餵動物（大加成）／賣／交訂單
//   市集：賣任何東西（每日行情＋今日熱門）、每日 3 張訂單 → 名聲 → 牧場等級 → 解鎖種子、食譜、田地
//
// 資料在這個檔，存檔在 st.farm、st.market、st.gear；邏輯是不碰畫面的純函式（小視窗和網頁上共用）。
(() => {
  const ITEMS = globalThis.WEBPET_ITEMS;
  const H = 3600000;

  // ---------- 新物品 ----------
  // kind：seed 種子、crop 作物（不能直接吃）、material 材料、gear 工具（做一次就一直有效）
  // 能吃的作物和料理用 kind: 'food'（沿用餵食流程），料理多一個 dish: true
  Object.assign(ITEMS, {
    seed_carrot: { name: '紅蘿蔔種子', kind: 'seed', price: 6, crop: 'carrot', desc: '兔子和小馬最愛' },
    seed_hay: { name: '牧草種子', kind: 'seed', price: 4, crop: 'hay', desc: '牛羊羊駝的食物' },
    seed_cabbage: { name: '高麗菜種子', kind: 'seed', price: 8, crop: 'cabbage', desc: '草食動物都愛，可以炒蛋' },
    seed_corn: { name: '玉米種子', kind: 'seed', price: 6, crop: 'corn', desc: '雞的最愛', lv: 2 },
    seed_tomato: { name: '番茄種子', kind: 'seed', price: 10, crop: 'tomato', desc: '收完會再長，可以收三次' },
    seed_sweetpotato: { name: '地瓜種子', kind: 'seed', price: 10, crop: 'sweetpotato', desc: '收得多，可以烤地瓜', lv: 2 },
    seed_strawberry: { name: '草莓種子', kind: 'seed', price: 16, crop: 'strawberry', desc: '很好賣，收完會再長，可以收四次', lv: 3 },
    seed_watermelon: { name: '西瓜種子', kind: 'seed', price: 30, crop: 'watermelon', desc: '長很久，一顆就很值錢', lv: 3 },
    seed_rice: { name: '稻米種子', kind: 'seed', price: 12, crop: 'rice', desc: '做飯用', lv: 4 },
    seed_tea: { name: '茶苗', kind: 'seed', price: 40, crop: 'tea', desc: '種一次可以採六次茶葉', lv: 4 },
    cabbage: { name: '高麗菜', kind: 'food', crop: true, price: 0, sell: 14, hunger: 18, mood: 5, growth: 2, desc: '自己種的，脆脆的' },
    sweetpotato: { name: '地瓜', kind: 'food', crop: true, price: 0, sell: 15, hunger: 25, mood: 6, growth: 3, desc: '烤了更香' },
    watermelon: { name: '西瓜', kind: 'food', crop: true, price: 0, sell: 75, hunger: 25, mood: 25, growth: 5, desc: '夏天的味道' },
    tea: { name: '茶葉', kind: 'crop', sell: 22, desc: '做奶茶用' },
    tomato: { name: '番茄', kind: 'food', crop: true, price: 0, sell: 18, hunger: 20, mood: 6, growth: 3, desc: '自己種的，可以吃也可以做料理' },
    strawberry: { name: '草莓', kind: 'food', crop: true, price: 0, sell: 30, hunger: 15, mood: 12, growth: 3, desc: '甜甜的，動物都喜歡' },
    rice: { name: '稻米', kind: 'crop', sell: 24, desc: '煮飯用' },
    ore: { name: '礦石', kind: 'material', sell: 12, desc: '臘腸挖到的，可以煉成鐵錠' },
    ingot: { name: '鐵錠', kind: 'material', sell: 45, desc: '鍛造工具的材料' },
    fertilizer: { name: '肥料', kind: 'material', sell: 2, desc: '掃便便得到的，撒在田裡長得快一半' },
    // 加工品：牧場、動物、挖掘的東西加工後，擺到點點小舖賣（比原料值錢）
    salt: { name: '鹽', kind: 'supply', price: 4, desc: '小舖進貨' },
    stickerpack: { name: '點點貼紙包', kind: 'loot', desc: '一包 3 張' },
    sugar: { name: '砂糖', kind: 'supply', price: 6, desc: '小舖進貨' },
    chain: { name: '銀鍊', kind: 'supply', price: 40, desc: '小舖進貨' },
    cheese: { name: '起司', kind: 'goods', sell: 85, desc: '用牛奶做的' },
    yogurt: { name: '草莓優格', kind: 'goods', sell: 85, desc: '牛奶加草莓' },
    teaegg: { name: '茶葉蛋', kind: 'goods', sell: 78, desc: '自家的蛋和茶葉滷的' },
    jam: { name: '草莓果醬', kind: 'goods', sell: 130, desc: '滿滿一罐草莓' },
    ketchup: { name: '番茄醬', kind: 'goods', sell: 85, desc: '自己熬的' },
    driedpotato: { name: '地瓜乾', kind: 'goods', sell: 65, desc: 'Q 彈的零嘴' },
    teabag: { name: '茶包', kind: 'goods', sell: 95, desc: '自己種的茶葉' },
    scarf: { name: '羊毛圍巾', kind: 'goods', sell: 90, desc: '暖呼呼' },
    feltdoll: { name: '羊駝毛氈', kind: 'goods', sell: 120, desc: '羊駝毛戳出來的小娃娃' },
    basket: { name: '竹籃', kind: 'goods', sell: 50, desc: '竹子編的' },
    woodcarve: { name: '小木雕', kind: 'goods', sell: 50, desc: '用樹枝刻的小鳥' },
    windchime: { name: '風鈴', kind: 'goods', sell: 80, desc: '叮鈴叮鈴' },
    ring: { name: '寶石戒指', kind: 'jewel', sell: 120, desc: '鐵錠加一顆寶石（用你最便宜的那顆）' },
    necklace: { name: '寶石項鍊', kind: 'jewel', sell: 300, desc: '鐵錠加一顆三級以上的寶石' },
    goldcharm: { name: '金招財貓', kind: 'jewel', sell: 400, desc: '金塊打的，最高級的商品' },
    // 工具：做出來就一直有效
    // 全部在工坊鍛造（第一階用樹枝、竹子、銅這類一開始就拿得到的材料），之後一階一階升級（GEAR 那張表）
    rod1: { name: '竹釣竿', kind: 'gear', desc: '大魚比較不會跑掉' },
    rod2: { name: '好釣竿', kind: 'gear', desc: '大魚更不容易跑掉' },
    rod3: { name: '金釣竿', kind: 'gear', desc: '大魚幾乎跑不掉，稀有的魚多一點' },
    reel1: { name: '木捲線器', kind: 'gear', desc: '上鉤的魚多等你一半時間' },
    reel2: { name: '鐵捲線器', kind: 'gear', desc: '上鉤的魚等你久一倍' },
    reel3: { name: '金捲線器', kind: 'gear', desc: '上鉤的魚等你三倍久' },
    float1: { name: '紅白浮標', kind: 'gear', desc: '魚咬得勤一點' },
    float2: { name: '羽毛浮標', kind: 'gear', lv: 2, desc: '魚咬得更勤' },
    float3: { name: '夜光浮標', kind: 'gear', desc: '魚咬得最勤，晚上稀有的魚多一點' },
    hammer1: { name: '鐵槌', kind: 'gear', desc: '敲原石偶爾敲出好一級的寶石' },
    hammer2: { name: '鋼槌', kind: 'gear', desc: '更常敲出好寶石' },
    hammer3: { name: '金槌', kind: 'gear', desc: '一半機會敲出好寶石' },
    can2: { name: '大澆水壺', kind: 'gear', lv: 2, desc: '一次澆完所有田地' },
    can3: { name: '金澆水壺', kind: 'gear', desc: '一次澆完，土濕得久一半' },
    sprinkler: { name: '灑水器', kind: 'gear', lv: 3, desc: '前六塊田土乾了會自己澆水' },
    sprinkler2: { name: '大灑水器', kind: 'gear', desc: '所有田地土乾了都會自己澆水' },
    hoe: { name: '鋤頭', kind: 'gear', desc: '解鎖第 5～8 塊田（開墾每塊還要付小魚乾）' },
    hoe2: { name: '鐵鋤頭', kind: 'gear', desc: '解鎖第 9～12 塊田（開墾每塊還要付小魚乾）' },
    shears2: { name: '好剪刀', kind: 'gear', lv: 2, desc: '剪羊毛、羊駝毛一次多一份' },
    shears3: { name: '金剪刀', kind: 'gear', desc: '剪羊毛、羊駝毛一次多兩份' },
    pot: { name: '鐵鍋', kind: 'gear', lv: 2, desc: '可以做更多料理' },
    pot2: { name: '鑄鐵鍋', kind: 'gear', desc: '做料理四分之一機會多做一份' },
    // 料理：餵動物有大加成，也很好賣、可以交訂單
    omurice: { name: '蛋包飯', kind: 'food', dish: true, price: 0, sell: 90, hunger: 70, mood: 25, growth: 20, desc: '飽足和心情大加' },
    berrymilk: { name: '草莓牛奶', kind: 'food', dish: true, price: 0, sell: 128, hunger: 30, mood: 35, growth: 12, desc: '心情大加' },
    cornsoup: { name: '玉米濃湯', kind: 'food', dish: true, price: 0, sell: 72, hunger: 50, mood: 20, growth: 12, desc: '暖暖的' },
    pudding: { name: '布丁', kind: 'food', dish: true, price: 0, sell: 64, hunger: 25, mood: 30, growth: 10, desc: '甜點' },
    fishsoup: { name: '魚湯', kind: 'food', dish: true, price: 0, sell: 70, hunger: 55, mood: 20, growth: 15, desc: '用釣到的魚煮的' },
    salad: { name: '蔬菜沙拉', kind: 'food', dish: true, price: 0, sell: 45, hunger: 35, mood: 12, growth: 8, desc: '清爽' },
    carrotcake: { name: '紅蘿蔔蛋糕', kind: 'food', dish: true, price: 0, sell: 120, hunger: 45, mood: 40, growth: 25, desc: '要用鐵鍋烤' },
    sushi: { name: '握壽司', kind: 'food', dish: true, price: 0, sell: 110, hunger: 40, mood: 30, growth: 18, desc: '要新鮮的魚' },
    cabbageegg: { name: '高麗菜炒蛋', kind: 'food', dish: true, price: 0, sell: 50, hunger: 45, mood: 15, growth: 10, desc: '家常菜' },
    roastpotato: { name: '烤地瓜', kind: 'food', dish: true, price: 0, sell: 62, hunger: 50, mood: 20, growth: 10, desc: '用樹枝生火烤的' },
    melonjuice: { name: '西瓜汁', kind: 'food', dish: true, price: 0, sell: 130, hunger: 20, mood: 40, growth: 12, desc: '冰涼消暑' },
    milktea: { name: '珍珠奶茶', kind: 'food', dish: true, price: 0, sell: 150, hunger: 30, mood: 45, growth: 15, desc: '自己種的茶、自家的牛奶' },
    bakedpotato: { name: '烤馬鈴薯', kind: 'food', dish: true, price: 0, sell: 58, hunger: 45, mood: 15, growth: 9, desc: '用樹枝生火烤的' },
    potatosalad: { name: '馬鈴薯沙拉', kind: 'food', dish: true, price: 0, sell: 65, hunger: 40, mood: 18, growth: 10, desc: '加了蛋' },
    pepperegg: { name: '甜椒炒蛋', kind: 'food', dish: true, price: 0, sell: 60, hunger: 40, mood: 15, growth: 10, desc: '紅紅黃黃的' },
    onionsoup: { name: '洋蔥湯', kind: 'food', dish: true, price: 0, sell: 82, hunger: 40, mood: 20, growth: 10, desc: '熬到洋蔥變甜' },
    bread: { name: '麵包', kind: 'food', dish: true, price: 0, sell: 95, hunger: 50, mood: 20, growth: 12, desc: '自己種的小麥' },
    pancake: { name: '鬆餅', kind: 'food', dish: true, price: 0, sell: 120, hunger: 45, mood: 35, growth: 14, desc: '鬆鬆軟軟' },
    pumpkinsoup: { name: '南瓜濃湯', kind: 'food', dish: true, price: 0, sell: 150, hunger: 50, mood: 30, growth: 15, desc: '金黃色的' },
    bluepie: { name: '藍莓派', kind: 'food', dish: true, price: 0, sell: 210, hunger: 45, mood: 45, growth: 20, desc: '要用鐵鍋烤' },
    pizza: { name: '披薩', kind: 'food', dish: true, price: 0, sell: 200, hunger: 65, mood: 40, growth: 22, desc: '番茄、起司、自己的麵皮' },
    curry: { name: '咖哩飯', kind: 'food', dish: true, price: 0, sell: 125, hunger: 70, mood: 25, growth: 20, desc: '馬鈴薯、洋蔥、紅蘿蔔' },
    soymilk: { name: '豆漿', kind: 'food', dish: true, price: 0, sell: 35, hunger: 20, mood: 15, growth: 6, desc: '黃豆磨的' },
    tofu: { name: '豆腐', kind: 'food', dish: true, price: 0, sell: 60, hunger: 35, mood: 12, growth: 10, desc: '嫩嫩的' },
    scallionpancake: { name: '蔥油餅', kind: 'food', dish: true, price: 0, sell: 95, hunger: 45, mood: 20, growth: 12, desc: '一層一層' },
    garlicpotato: { name: '蒜香馬鈴薯', kind: 'food', dish: true, price: 0, sell: 75, hunger: 45, mood: 18, growth: 10, desc: '蒜頭爆香' },
    friedrice: { name: '蛋炒飯', kind: 'food', dish: true, price: 0, sell: 90, hunger: 60, mood: 20, growth: 14, desc: '粒粒分明' },
    peanutsoup: { name: '花生湯', kind: 'food', dish: true, price: 0, sell: 65, hunger: 30, mood: 25, growth: 8, desc: '甜甜熱熱的' },
    pineapplecake: { name: '鳳梨酥', kind: 'food', dish: true, price: 0, sell: 240, hunger: 30, mood: 45, growth: 18, desc: '要用鐵鍋烤' },
    grapejuice: { name: '葡萄汁', kind: 'food', dish: true, price: 0, sell: 160, hunger: 15, mood: 35, growth: 10, desc: '現榨的' },
    fruitsalad: { name: '水果沙拉', kind: 'food', dish: true, price: 0, sell: 200, hunger: 25, mood: 40, growth: 14, desc: '草莓、藍莓、葡萄' },
    lavendertea: { name: '薰衣草茶', kind: 'food', dish: true, price: 0, sell: 120, hunger: 10, mood: 40, growth: 8, desc: '香香的' },
    tomatoegg: { name: '番茄炒蛋', kind: 'food', dish: true, price: 0, sell: 85, hunger: 45, mood: 18, growth: 12, desc: '下飯' },
    grilledcorn: { name: '烤玉米', kind: 'food', dish: true, price: 0, sell: 50, hunger: 40, mood: 15, growth: 8, desc: '用樹枝生火烤的' },
    strawberrycake: { name: '草莓蛋糕', kind: 'food', dish: true, price: 0, sell: 290, hunger: 40, mood: 55, growth: 25, desc: '要用鐵鍋烤' },
    cheesepotato: { name: '焗烤馬鈴薯', kind: 'food', dish: true, price: 0, sell: 160, hunger: 60, mood: 30, growth: 20, desc: '起司牽絲' },
    pumpkinpie: { name: '南瓜派', kind: 'food', dish: true, price: 0, sell: 190, hunger: 40, mood: 40, growth: 18, desc: '要用鐵鍋烤' },
    chawanmushi: { name: '茶碗蒸', kind: 'food', dish: true, price: 0, sell: 70, hunger: 30, mood: 18, growth: 10, desc: '滑滑的蛋' },
    ramen: { name: '拉麵', kind: 'food', dish: true, price: 0, sell: 160, hunger: 65, mood: 30, growth: 18, desc: '自己揉的麵' },
    stuffedpepper: { name: '甜椒鑲飯', kind: 'food', dish: true, price: 0, sell: 240, hunger: 60, mood: 30, growth: 22, desc: '要用鐵鍋烤' },
    onionrings: { name: '洋蔥圈', kind: 'food', dish: true, price: 0, sell: 110, hunger: 35, mood: 25, growth: 10, desc: '酥酥脆脆' },
    grapejelly: { name: '葡萄果凍', kind: 'food', dish: true, price: 0, sell: 120, hunger: 15, mood: 35, growth: 8, desc: 'QQ 的' },
    soybean: { name: '黃豆', kind: 'crop', sell: 10, desc: '磨豆漿、做豆腐' },
    scallion: { name: '蔥', kind: 'crop', sell: 9, desc: '炒飯、蔥油餅都要' },
    garlic: { name: '蒜頭', kind: 'crop', sell: 15, desc: '動物不能吃，爆香用' },
    peanut: { name: '花生', kind: 'food', crop: true, price: 0, sell: 9, hunger: 12, mood: 8, growth: 2, desc: '倉鼠最愛' },
    pineapple: { name: '鳳梨', kind: 'food', crop: true, price: 0, sell: 80, hunger: 25, mood: 20, growth: 5, desc: '旺來' },
    grape: { name: '葡萄', kind: 'food', crop: true, price: 0, sell: 30, hunger: 12, mood: 14, growth: 3, desc: '一串紫紫的' },
    lavender: { name: '薰衣草', kind: 'crop', sell: 22, desc: '做香包、泡茶' },
    sunflower: { name: '向日葵', kind: 'crop', sell: 25, desc: '包成花束很好賣' },
    seed_soybean: { name: '黃豆種子', kind: 'seed', price: 8, crop: 'soybean', desc: '磨豆漿、做豆腐' },
    seed_scallion: { name: '蔥苗', kind: 'seed', price: 6, crop: 'scallion', desc: '長得快' },
    seed_garlic: { name: '蒜頭種子', kind: 'seed', price: 10, crop: 'garlic', desc: '爆香用', lv: 2 },
    seed_peanut: { name: '花生種子', kind: 'seed', price: 10, crop: 'peanut', desc: '收得多', lv: 2 },
    seed_sunflower: { name: '向日葵種子', kind: 'seed', price: 12, crop: 'sunflower', desc: '包成花束', lv: 2 },
    seed_grape: { name: '葡萄苗', kind: 'seed', price: 20, crop: 'grape', desc: '收完會再長，可以收四次', lv: 3 },
    seed_lavender: { name: '薰衣草苗', kind: 'seed', price: 16, crop: 'lavender', desc: '收完會再長，可以收三次', lv: 3 },
    seed_pineapple: { name: '鳳梨苗', kind: 'seed', price: 30, crop: 'pineapple', desc: '長很久，一顆就很值錢', lv: 3 },
    peanutbutter: { name: '花生醬', kind: 'goods', sell: 68, desc: '香濃滑順' },
    raisin: { name: '葡萄乾', kind: 'goods', sell: 185, desc: '曬了好幾天' },
    sachet: { name: '薰衣草香包', kind: 'goods', sell: 140, desc: '放在枕頭邊' },
    bouquet: { name: '向日葵花束', kind: 'goods', sell: 130, desc: '三朵包在一起' },
    garlicchips: { name: '蒜酥', kind: 'goods', sell: 65, desc: '拌麵、拌飯都香' },
    douhua: { name: '豆花', kind: 'goods', sell: 60, desc: '加了糖水' },
    scarecrow: { name: '稻草人', kind: 'goods', sell: 72, desc: '麥稈紮的小稻草人' },
    goldbangle: { name: '金手環', kind: 'jewel', sell: 500, desc: '金塊打的，鑲一顆二級以上寶石' },
    driedpineapple: { name: '鳳梨乾', kind: 'goods', sell: 150, desc: '酸酸甜甜' },
    // 新作物
    potato: { name: '馬鈴薯', kind: 'food', crop: true, price: 0, sell: 13, hunger: 22, mood: 4, growth: 3, desc: '烤、炸、做沙拉都好' },
    onion: { name: '洋蔥', kind: 'crop', sell: 14, desc: '動物不能吃，煮湯、咖哩用' },
    wheat: { name: '小麥', kind: 'crop', sell: 9, desc: '磨成麵粉、編草帽' },
    pepper: { name: '甜椒', kind: 'crop', sell: 20, desc: '炒蛋用' },
    blueberry: { name: '藍莓', kind: 'food', crop: true, price: 0, sell: 28, hunger: 12, mood: 12, growth: 3, desc: '酸酸甜甜' },
    pumpkin: { name: '南瓜', kind: 'food', crop: true, price: 0, sell: 70, hunger: 30, mood: 15, growth: 6, desc: '又大又重' },
    seed_potato: { name: '馬鈴薯種子', kind: 'seed', price: 8, crop: 'potato', desc: '一株挖出好幾顆' },
    seed_onion: { name: '洋蔥種子', kind: 'seed', price: 8, crop: 'onion', desc: '煮湯、咖哩用', lv: 2 },
    seed_wheat: { name: '小麥種子', kind: 'seed', price: 10, crop: 'wheat', desc: '收得多，磨成麵粉', lv: 2 },
    seed_pepper: { name: '甜椒種子', kind: 'seed', price: 14, crop: 'pepper', desc: '收完會再長，可以收三次', lv: 2 },
    seed_blueberry: { name: '藍莓種子', kind: 'seed', price: 18, crop: 'blueberry', desc: '收完會再長，可以收四次', lv: 3 },
    seed_pumpkin: { name: '南瓜種子', kind: 'seed', price: 25, crop: 'pumpkin', desc: '長很久，一顆就很值錢', lv: 3 },
    // 新加工品
    flour: { name: '麵粉', kind: 'material', sell: 35, desc: '小麥磨的，做麵包、鬆餅、派' },
    chips: { name: '薯條', kind: 'goods', sell: 75, desc: '炸得金黃，灑一點鹽' },
    bluejam: { name: '藍莓果醬', kind: 'goods', sell: 150, desc: '深紫色的一罐' },
    lantern: { name: '南瓜燈', kind: 'goods', sell: 140, desc: '挖空的南瓜點上燈' },
    strawhat: { name: '草帽', kind: 'goods', sell: 52, desc: '麥稈編的' },
    beanie: { name: '毛線帽', kind: 'goods', sell: 150, desc: '三團羊毛織的' },
    fan: { name: '竹扇', kind: 'goods', sell: 45, desc: '夏天搧一搧' },
    brooch: { name: '寶石胸針', kind: 'jewel', sell: 200, desc: '鐵錠加一顆二級以上的寶石' },
  });
  // 種子放進商店（等級不夠的會顯示鎖住）
  globalThis.WEBPET_SHOP.unshift('seed_hay', 'seed_carrot', 'seed_potato', 'seed_cabbage', 'seed_corn', 'seed_tomato', 'seed_sweetpotato', 'seed_onion', 'seed_wheat', 'seed_pepper', 'seed_strawberry', 'seed_blueberry', 'seed_watermelon', 'seed_pumpkin', 'seed_rice', 'seed_tea');
  globalThis.WEBPET_SHOP.splice(globalThis.WEBPET_SHOP.indexOf('seed_cabbage'), 0, 'seed_soybean', 'seed_scallion');
  globalThis.WEBPET_SHOP.splice(globalThis.WEBPET_SHOP.indexOf('seed_strawberry'), 0, 'seed_garlic', 'seed_peanut', 'seed_sunflower');
  globalThis.WEBPET_SHOP.splice(globalThis.WEBPET_SHOP.indexOf('seed_watermelon'), 0, 'seed_grape', 'seed_lavender', 'seed_pineapple');
  // 原本的東西也有了賣價，市集可以收
  // 商店買得到的東西：賣價最多到買價的 2/3，行情最好（1.25×小馬 1.2）也不會比買價高，不能買來轉賣
  const SELL = { carrot: 12, corn: 10, hay: 6, fruit: 11, bamboo: 9, seeds: 5, fish: 12 };
  for (const [k, v] of Object.entries(SELL)) if (ITEMS[k] && !ITEMS[k].sell) ITEMS[k].sell = v;

  // ---------- 作物 ----------
  // 分階段長大：每個階段要「濕的時間」累積 stageH 小時；一個階段長完土就乾了，要再澆水才會進下一階段。
  // hours＝全部階段加起來（商店顯示用）。yield：收成幾個
  const CROPS = {
    // stageH：每個階段要濕著長幾小時（＝多久要澆一次水）；長得越久的作物，階段越多、間隔也越長
    hay: { item: 'hay', stages: 3, stageH: 2, yield: [2, 3] },
    carrot: { item: 'carrot', stages: 4, stageH: 2, yield: [2, 3] },
    cabbage: { item: 'cabbage', stages: 4, stageH: 2.5, yield: [3, 4] },
    tomato: { item: 'tomato', stages: 4, stageH: 2.5, yield: [2, 3], regrow: 2 },        // regrow：收完回到最後一階段，再長一次又能收（共收 1+regrow 次）
    tea: { item: 'tea', stages: 4, stageH: 2.5, yield: [2, 3], regrow: 5 },
    potato: { item: 'potato', stages: 4, stageH: 2.5, yield: [3, 5] },
    onion: { item: 'onion', stages: 4, stageH: 2.5, yield: [3, 4] },
    wheat: { item: 'wheat', stages: 5, stageH: 3, yield: [5, 7] },
    pepper: { item: 'pepper', stages: 5, stageH: 3, yield: [2, 3], regrow: 2 },
    blueberry: { item: 'blueberry', stages: 5, stageH: 3.5, yield: [3, 4], regrow: 3 },
    pumpkin: { item: 'pumpkin', stages: 6, stageH: 4, yield: [1, 2] },
    soybean: { item: 'soybean', stages: 4, stageH: 2.5, yield: [4, 6] },
    scallion: { item: 'scallion', stages: 3, stageH: 2, yield: [3, 4] },
    garlic: { item: 'garlic', stages: 4, stageH: 3, yield: [3, 4] },
    peanut: { item: 'peanut', stages: 5, stageH: 3, yield: [5, 7] },
    sunflower: { item: 'sunflower', stages: 5, stageH: 3, yield: [2, 3] },
    grape: { item: 'grape', stages: 5, stageH: 3.5, yield: [3, 4], regrow: 3 },
    lavender: { item: 'lavender', stages: 5, stageH: 3, yield: [3, 4], regrow: 2 },
    pineapple: { item: 'pineapple', stages: 6, stageH: 4, yield: [1, 2] },
    corn: { item: 'corn', stages: 5, stageH: 3, yield: [4, 6] },
    sweetpotato: { item: 'sweetpotato', stages: 5, stageH: 3, yield: [4, 6] },
    strawberry: { item: 'strawberry', stages: 5, stageH: 3.5, yield: [3, 4], regrow: 3 },
    watermelon: { item: 'watermelon', stages: 6, stageH: 4, yield: [2, 3] },
    rice: { item: 'rice', stages: 6, stageH: 4, yield: [7, 9] },
  };
  for (const c of Object.values(CROPS)) c.hours = c.stages * c.stageH;
  const WET_H = 6;                 // 澆一次水最多濕 6 小時（但這個階段長完就乾）
  const PLOTS_START = 4, PLOTS_MAX = 12;
  // 第 n 塊田（從 0 數）的價錢、需要的條件
  // 田分兩階：第 5～8 塊要鋤頭，第 9～12 塊要鐵鋤頭（牧場等級 3）；工具只是解鎖那一階，每塊田開墾都付小魚乾
  const plotCost = (n) => (n < 8 ? 150 + 50 * (n - 4) : 400 + 50 * (n - 8));
  const plotNeeds = (n) => (n < 8 ? { gear: 'hoe' } : { gear: 'hoe2', lv: 3 });

  // ---------- 工坊 ----------
  // need：要的物品；fish：要幾條水桶裡的魚（minRare 稀有度以上）；gear：要先有的工具；lv：牧場等級
  const RECIPES = [
    { id: 'salad', need: { carrot: 1, tomato: 1 } },
    { id: 'pudding', need: { egg: 1, milk: 1 } },
    { id: 'cornsoup', need: { corn: 2, milk: 1 }, lv: 2 },
    { id: 'fishsoup', need: { tomato: 1 }, fish: 1, lv: 2 },
    { id: 'berrymilk', need: { strawberry: 2, milk: 1 }, lv: 3 },
    { id: 'omurice', need: { egg: 1, rice: 1, tomato: 1 }, lv: 4 },
    { id: 'sushi', need: { rice: 1 }, fish: 1, minRare: 2, gear: 'pot', lv: 3 },
    { id: 'cabbageegg', need: { cabbage: 1, egg: 1 } },
    { id: 'roastpotato', need: { sweetpotato: 2, twig: 1 }, lv: 2 },
    { id: 'melonjuice', need: { watermelon: 1 }, lv: 3 },
    { id: 'milktea', need: { tea: 2, milk: 1 }, gear: 'pot', lv: 4 },
    { id: 'carrotcake', need: { carrot: 2, egg: 1, milk: 1 }, gear: 'pot', lv: 3 },
    { id: 'bakedpotato', need: { potato: 2, twig: 1 } },
    { id: 'potatosalad', need: { potato: 2, egg: 1 } },
    { id: 'pepperegg', need: { pepper: 1, egg: 1 }, lv: 2 },
    { id: 'onionsoup', need: { onion: 2, milk: 1 }, lv: 2 },
    { id: 'bread', need: { flour: 2 }, lv: 2 },
    { id: 'pancake', need: { flour: 1, egg: 1, milk: 1 }, lv: 2 },
    { id: 'pumpkinsoup', need: { pumpkin: 1, milk: 1 }, lv: 3 },
    { id: 'bluepie', need: { flour: 1, blueberry: 3, sugar: 1 }, gear: 'pot', lv: 3 },
    { id: 'pizza', need: { flour: 1, tomato: 1, cheese: 1 }, gear: 'pot', lv: 3 },
    { id: 'curry', need: { potato: 1, onion: 1, carrot: 1, rice: 1 }, gear: 'pot', lv: 4 },
    { id: 'soymilk', need: { soybean: 2 } },
    { id: 'tomatoegg', need: { tomato: 2, egg: 1 } },
    { id: 'grilledcorn', need: { corn: 2, twig: 1 } },
    { id: 'chawanmushi', need: { egg: 2, scallion: 1 } },
    { id: 'tofu', need: { soybean: 3, salt: 1 }, lv: 2 },
    { id: 'scallionpancake', need: { flour: 1, scallion: 2 }, lv: 2 },
    { id: 'garlicpotato', need: { potato: 2, garlic: 1 }, lv: 2 },
    { id: 'peanutsoup', need: { peanut: 3, sugar: 1 }, lv: 2 },
    { id: 'onionrings', need: { onion: 2, flour: 1 }, lv: 2 },
    { id: 'cheesepotato', need: { potato: 2, cheese: 1 }, gear: 'pot', lv: 2 },
    { id: 'grapejuice', need: { grape: 3 }, lv: 3 },
    { id: 'grapejelly', need: { grape: 2, sugar: 1 }, lv: 3 },
    { id: 'fruitsalad', need: { strawberry: 1, blueberry: 2, grape: 1 }, lv: 3 },
    { id: 'ramen', need: { flour: 2, egg: 1, scallion: 1 }, lv: 3 },
    { id: 'pineapplecake', need: { pineapple: 1, flour: 1, egg: 1 }, gear: 'pot', lv: 3 },
    { id: 'pumpkinpie', need: { pumpkin: 1, flour: 1, sugar: 1 }, gear: 'pot', lv: 3 },
    { id: 'strawberrycake', need: { flour: 1, strawberry: 3, egg: 1, milk: 1 }, gear: 'pot', lv: 3 },
    { id: 'friedrice', need: { rice: 1, egg: 1, scallion: 1 }, lv: 4 },
    { id: 'lavendertea', need: { lavender: 2, tea: 1 }, lv: 4 },
    { id: 'stuffedpepper', need: { pepper: 2, rice: 1, cheese: 1 }, gear: 'pot', lv: 4 },
  ];
  const FORGE = [
    { id: 'ingot', need: { ore: 2, twig: 1 }, repeat: true },   // 樹枝當柴火
    // 裝備：第一階用樹枝、竹子、銅礦就做得出來；之後要先有上一階（GEAR 表）
    { id: 'rod1', need: { bamboo: 2, twig: 2 } },
    { id: 'reel1', need: { twig: 3, ore_cu: 1 } },
    { id: 'float1', need: { twig: 2 } },
    { id: 'float2', need: { twig: 1, ingot_cu: 1 }, lv: 2 },
    { id: 'hammer1', need: { twig: 2, ore_cu: 2 } },
    { id: 'hoe', need: { twig: 3, ore_cu: 2 } },
    { id: 'can2', need: { ingot_cu: 2 }, lv: 2 },
    { id: 'shears2', need: { ingot_cu: 2 }, lv: 2 },
    { id: 'pot', need: { ingot_cu: 3 }, lv: 2 },
    { id: 'sprinkler', need: { ingot_cu: 2, ingot: 2 }, lv: 3 },
    { id: 'rod2', need: { ingot_cu: 2, bamboo: 2 }, lv: 2 },
    { id: 'rod3', need: { ingot_ag: 2, ingot_au: 1, bamboo: 2 }, lv: 4 },
    { id: 'reel2', need: { ingot_cu: 2, twig: 1 }, lv: 2 },
    { id: 'reel3', need: { ingot_ag: 1, ingot_au: 1 }, lv: 4 },
    { id: 'float3', need: { '@gem:1': 2, ingot_cu: 1 }, lv: 3 },
    { id: 'hammer2', need: { ingot_cu: 3 }, lv: 2 },
    { id: 'hammer3', need: { ingot_au: 2 }, lv: 4 },
    { id: 'can3', need: { ingot: 2, ingot_au: 1 }, lv: 4 },
    { id: 'sprinkler2', need: { ingot: 4, twig: 2 }, lv: 4 },
    { id: 'hoe2', need: { ingot: 3, twig: 2 }, lv: 3 },
    { id: 'shears3', need: { ingot: 1, ingot_au: 1 }, lv: 4 },
    { id: 'pot2', need: { ingot: 4 }, lv: 3 },
    { id: 'yarn', need: { wool: 1 }, repeat: true },             // 羊毛 → 毛線球（玩具）
  ];
  // 加工：做給點點小舖賣的東西（都可以一直做）
  const WORKS = [
    { id: 'cheese', need: { milk: 2, salt: 1 } },
    { id: 'teaegg', need: { egg: 2, tea: 1, salt: 1 } },
    { id: 'scarf', need: { wool: 2 } },
    { id: 'woodcarve', need: { twig: 4 } },
    { id: 'ketchup', need: { tomato: 3, sugar: 1 }, lv: 2 },
    { id: 'driedpotato', need: { sweetpotato: 3 }, lv: 2 },
    { id: 'basket', need: { bamboo: 3 }, lv: 2 },
    { id: 'ring', need: { '@gem:1': 1, ingot_cu: 1 }, lv: 2 },
    { id: 'windchime', need: { ingot_cu: 1, twig: 1 }, lv: 2 },
    { id: 'yogurt', need: { milk: 1, strawberry: 1, sugar: 1 }, lv: 3 },
    { id: 'jam', need: { strawberry: 3, sugar: 1 }, lv: 3 },
    { id: 'feltdoll', need: { fleece: 1, wool: 1 }, lv: 3 },
    { id: 'necklace', need: { '@gem:3': 1, chain: 1 }, lv: 4 },
    { id: 'teabag', need: { tea: 3 }, lv: 4 },
    { id: 'goldcharm', need: { ingot_au: 1, ingot: 1 }, lv: 4 },
    { id: 'flour', need: { wheat: 3 }, lv: 2 },
    { id: 'chips', need: { potato: 3, salt: 1 } },
    { id: 'beanie', need: { wool: 3 } },
    { id: 'strawhat', need: { wheat: 4 }, lv: 2 },
    { id: 'fan', need: { bamboo: 2, twig: 1 }, lv: 2 },
    { id: 'bluejam', need: { blueberry: 3, sugar: 1 }, lv: 3 },
    { id: 'lantern', need: { pumpkin: 1, twig: 1 }, lv: 3 },
    { id: 'brooch', need: { '@gem:2': 1, ingot_ag: 1 }, lv: 3 },
    { id: 'peanutbutter', need: { peanut: 4, salt: 1 }, lv: 2 },
    { id: 'garlicchips', need: { garlic: 2, salt: 1 }, lv: 2 },
    { id: 'douhua', need: { soybean: 3, sugar: 1 }, lv: 2 },
    { id: 'bouquet', need: { sunflower: 3 }, lv: 2 },
    { id: 'scarecrow', need: { wheat: 3, twig: 2 }, lv: 2 },
    { id: 'raisin', need: { grape: 4 }, lv: 3 },
    { id: 'sachet', need: { lavender: 2, wool: 1 }, lv: 3 },
    { id: 'driedpineapple', need: { pineapple: 1, sugar: 1 }, lv: 3 },
    { id: 'goldbangle', need: { ingot_au: 1, '@gem:2': 1 }, lv: 4 },
  ];
  for (const r of WORKS) r.repeat = true;

  // ---------- 裝備：每條一串階級，第 0 階＝什麼都沒有 ----------
  const GEAR = {
    rod: { name: '釣竿', tiers: ['rod1', 'rod2', 'rod3'] },
    reel: { name: '捲線器', tiers: ['reel1', 'reel2', 'reel3'] },
    float: { name: '浮標', tiers: ['float1', 'float2', 'float3'] },
    shovel: { name: '鏟子', tiers: ['scraper', 'drill', 'drill2'] },
    lamp: { name: '礦燈', tiers: ['lamp', 'lamp2'] },
    hammer: { name: '槌子', tiers: ['hammer1', 'hammer2', 'hammer3'] },
    can: { name: '澆水壺', tiers: ['can2', 'can3'] },
    sprinkler: { name: '灑水器', tiers: ['sprinkler', 'sprinkler2'] },
    hoe: { name: '鋤頭', tiers: ['hoe', 'hoe2'] },
    shears: { name: '剪刀', tiers: ['shears2', 'shears3'] },
    pot: { name: '鍋子', tiers: ['pot', 'pot2'] },
    boots: { name: '礦工靴', tiers: ['boots1', 'boots2', 'boots3'] },
  };
  // 商店賣每一條的第一階（羽毛浮標沒有適合的鍛造材料，也放商店）
  const CHAIN_OF = {}; for (const [c, g] of Object.entries(GEAR)) g.tiers.forEach((id, i) => { CHAIN_OF[id] = [c, i + 1]; });
  // 這一條現在是第幾階（有更高階就算更高階，舊存檔只有高階沒有低階也沒關係）
  const tier = (s, c) => { const t = GEAR[c]?.tiers || []; for (let i = t.length - 1; i >= 0; i--) if (s.gear?.[t[i]]) return i + 1; return 0; };
  // 有沒有這件（或同一條更高階的）
  const hasGear = (s, id) => { const ci = CHAIN_OF[id]; return ci ? tier(s, ci[0]) >= ci[1] : !!s.gear?.[id]; };
  // 下一階：在商店買的（第一階）或鍛造的
  const nextGear = (s, c) => GEAR[c]?.tiers[tier(s, c)] || null;

  // ---------- 市集 ----------
  // 名聲 → 牧場等級；每級解鎖的東西寫在物品／食譜的 lv
  const LEVELS = [0, 30, 90, 200, 400];
  const CATS = { crop: ['carrot', 'corn', 'hay', 'tomato', 'strawberry', 'rice', 'cabbage', 'sweetpotato', 'watermelon', 'tea', 'potato', 'onion', 'wheat', 'pepper', 'blueberry', 'pumpkin', 'soybean', 'scallion', 'garlic', 'peanut', 'sunflower', 'grape', 'lavender', 'pineapple'], animal: ['egg', 'milk', 'wool', 'fleece', 'onsenegg'],
                 material: ['twig', 'ore', 'ingot', 'bamboo'], dish: Object.keys(ITEMS).filter((k) => ITEMS[k].dish), fish: ['fish'],
                 goods: Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'goods' || ITEMS[k].kind === 'jewel') };
  const catOf = (k) => Object.keys(CATS).find((c) => CATS[c].includes(k)) || 'other';
  // 可以被訂單要的東西（要玩家做得到）
  const ORDER_POOL = [
    { item: 'carrot', q: [3, 6] }, { item: 'hay', q: [4, 8] }, { item: 'egg', q: [1, 3] }, { item: 'milk', q: [1, 2] },
    { item: 'wool', q: [1, 2] }, { item: 'twig', q: [2, 4] }, { item: 'fish', q: [1, 2] },
    { item: 'corn', q: [3, 6], lv: 2 }, { item: 'tomato', q: [2, 4], lv: 2 }, { item: 'salad', q: [1, 2], lv: 2 }, { item: 'pudding', q: [1, 2], lv: 2 },
    { item: 'ingot', q: [1, 2], lv: 2 }, { item: 'strawberry', q: [2, 4], lv: 3 }, { item: 'cornsoup', q: [1, 1], lv: 3 }, { item: 'fishsoup', q: [1, 1], lv: 3 },
    { item: 'cabbage', q: [2, 4] }, { item: 'cabbageegg', q: [1, 2], lv: 2 }, { item: 'sweetpotato', q: [3, 6], lv: 2 }, { item: 'roastpotato', q: [1, 2], lv: 3 },
    { item: 'watermelon', q: [1, 1], lv: 3 }, { item: 'melonjuice', q: [1, 1], lv: 4 }, { item: 'tea', q: [2, 4], lv: 4 }, { item: 'milktea', q: [1, 1], lv: 5 },
    { item: 'cheese', q: [1, 2], lv: 2 }, { item: 'teaegg', q: [1, 2], lv: 2 }, { item: 'scarf', q: [1, 1], lv: 3 }, { item: 'jam', q: [1, 1], lv: 4 },
    { item: 'berrymilk', q: [1, 1], lv: 4 }, { item: 'omurice', q: [1, 1], lv: 5 }, { item: 'carrotcake', q: [1, 1], lv: 4 },
  ];
  const WHO = ['麵包店', '咖啡廳', '鄰居阿姨', '小學', '漁夫阿伯', '鐵匠', '甜點店', '便當店'];

  // 以日期當種子的亂數：同一天每個地方算出來都一樣（小視窗、網頁一致）
  function rng(seedStr) {
    let h = 2166136261;
    for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const today = () => new Date().toLocaleDateString('sv');

  // ---------- 存檔 ----------
  function ensure(s) {
    s.farm = s.farm || { plots: [] };
    while (s.farm.plots.length < PLOTS_START) s.farm.plots.push(emptyPlot());
    // 舊存檔：只有總長了多久，換算成第幾階段
    for (const p of s.farm.plots) if (p.crop && p.stage == null && CROPS[p.crop]) { const c = CROPS[p.crop], sh = c.stageH * H; p.stage = Math.min(c.stages, Math.floor(p.grown / sh)); p.grown = p.stage >= c.stages ? 0 : p.grown - p.stage * sh; }
    s.market = { rep: 0, day: '', orders: [], sold: {}, ...(s.market || {}) };
    s.gear = s.gear || {};
    s.stats.harvests = s.stats.harvests || 0; s.stats.cooked = s.stats.cooked || 0; s.stats.forged = s.stats.forged || 0; s.stats.orders = s.stats.orders || 0;
    return s;
  }
  const emptyPlot = () => ({ crop: null, stage: 0, grown: 0, wetUntil: 0, last: 0, fert: false, dryMs: 0, picks: 0 });

  const ST = () => globalThis.WEBPET_STATE;
  const skill = (s) => ST()?.skill?.(s);
  // 「@gem:3」＝任何三級以上的寶石（用的時候從最便宜的拿）
  const anyOf = (s, k) => {
    if (k === '@fuel') return ['twig', 'coal'].filter((x) => s.inv[x] > 0);   // 燃料：樹枝先用
    const m = /^@gem:(\d)$/.exec(k);
    if (!m) return null;
    return Object.keys(s.inv).filter((x) => s.inv[x] > 0 && ITEMS[x]?.kind === 'gem' && ITEMS[x].tier >= +m[1]).sort((a, b) => ITEMS[a].sell - ITEMS[b].sell);
  };
  const ANY_NAME = { '@gem:1': ['寶石', 'gem_amethyst'], '@gem:2': ['二級以上的寶石', 'gem_malachite'], '@gem:3': ['三級以上的寶石', 'gem_aquamarine'], '@gem:4': ['傳說寶石', 'gem_ruby'], '@fuel': ['樹枝或煤炭', 'coal'] };
  const has = (s, k, n = 1) => { const a = anyOf(s, k); return a ? a.reduce((t, x) => t + s.inv[x], 0) >= n : (s.inv[k] || 0) >= n; };
  const take = (s, k, n = 1) => {
    const a = anyOf(s, k);
    if (a) { for (const x of a) { while (n > 0 && s.inv[x] > 0) { s.inv[x]--; n--; } if (!s.inv[x]) delete s.inv[x]; } return; }
    s.inv[k] = (s.inv[k] || 0) - n; if (s.inv[k] <= 0) delete s.inv[k];
  };
  const give = (s, k, n = 1) => { s.inv[k] = (s.inv[k] || 0) + n; };
  const level = (s) => { const r = s.market?.rep || 0; let l = 1; while (l < LEVELS.length && r >= LEVELS[l]) l++; return l; };
  const nextLevelAt = (s) => LEVELS[level(s)] ?? null;

  // ---------- 農場 ----------
  // 生長速度：肥料 ×1.5、綿羊除草 ×1.15
  const speed = (s, p) => (p.fert ? 1.5 : 1) * (skill(s) === 'garden' ? ST()?.skillBoost?.(s, 1.15) ?? 1.15 : 1);   // 兔子顧菜園
  // 灑水器：前六塊田，土一乾就自己澆
  const SPRINKLE = 6;
  const sprinkled = (s, i) => (tier(s, 'sprinkler') >= 2) || (tier(s, 'sprinkler') >= 1 && i < SPRINKLE);
  function tick(s, now = Date.now()) {
    ensure(s);
    s.farm.plots.forEach((p, i) => {
      if (!p.crop) return;
      const c = CROPS[p.crop], sh = c.stageH * H, sp = speed(s, p);
      let from = Math.max(p.last || now, 0);
      for (let g = 0; from < now && p.stage < c.stages && g < 12; g++) {
        if (sprinkled(s, i) && (p.wetUntil || 0) <= from) p.wetUntil = from + WET_H * H;
        const to = Math.min(now, p.wetUntil || 0);
        if (to <= from) { p.dryMs = (p.dryMs || 0) + (now - from); from = now; break; }   // 乾著等你澆水
        p.grown += (to - from) * sp;
        if (p.grown >= sh) {   // 這個階段長完了：進下一階段，土也乾了（乾掉的時間點＝剛好長完的那一刻）
          const done = to - (p.grown - sh) / sp;
          p.stage++; p.grown = 0; p.wetUntil = Math.min(p.wetUntil, done); from = done;
        } else from = to;
      }
      p.last = now;
    });
  }
  const careMs = (c) => c.stageH * H * 0.25;   // 每個階段長完後，在間隔的四分之一內澆水（2 小時的作物＝30 分鐘）＝照顧得好，收成多一個
  function plotInfo(s, i, now = Date.now()) {
    tick(s, now);
    const p = s.farm.plots[i];
    if (!p.crop) return { i, empty: true };
    const c = CROPS[p.crop], sh = c.stageH * H, ready = p.stage >= c.stages;
    const t = ready ? 1 : Math.min(0.999, (p.stage + p.grown / sh) / c.stages);
    const wet = !ready && (p.wetUntil || 0) > now;
    const leftMs = ready ? 0 : Math.max(0, (sh - p.grown) / speed(s, p));   // 這個階段還要多久
    const totalMs = ready ? 0 : leftMs + (c.stages - p.stage - 1) * sh / speed(s, p);
    const picksLeft = c.regrow ? c.regrow - (p.picks || 0) : 0;
    return { i, crop: p.crop, item: c.item, t, ready, wet, fert: p.fert, step: p.stage + (ready ? 0 : 1), steps: c.stages, stage: ready ? 3 : t >= 0.5 ? 2 : 1, leftMs, totalMs,
      cared: (p.dryMs || 0) <= careMs(c) * c.stages, picksLeft, sprinkler: sprinkled(s, i) };
  }
  function plant(s, i, seed) {
    tick(s);
    const p = s.farm.plots[i], it = ITEMS[seed];
    if (!p || p.crop || !it || it.kind !== 'seed' || !has(s, seed)) return false;
    take(s, seed);
    Object.assign(p, { crop: it.crop, stage: 0, grown: 0, last: Date.now(), wetUntil: 0, fert: false, dryMs: 0, picks: 0 });
    return true;
  }
  // 澆水：有大澆水壺一次澆全部，不然澆一塊
  function water(s, i) {
    tick(s);
    const ct = tier(s, 'can'), idx = ct ? s.farm.plots.map((_, j) => j) : [i], wet = WET_H * (ct >= 2 ? 1.5 : 1);
    let n = 0;
    for (const j of idx) { const p = s.farm.plots[j]; if (p?.crop && p.stage < CROPS[p.crop].stages) { p.wetUntil = Date.now() + wet * H; p.last = Date.now(); n++; } }
    return n;
  }
  function fertilize(s, i) {
    tick(s);
    const p = s.farm.plots[i];
    if (!p?.crop || p.fert || !has(s, 'fertilizer')) return false;
    take(s, 'fertilizer'); p.fert = true; return true;
  }
  function harvest(s, i, hooks) {
    const info = plotInfo(s, i);
    if (!info.ready) return null;
    const c = CROPS[info.crop];
    let n = c.yield[0] + Math.floor(Math.random() * (c.yield[1] - c.yield[0] + 1));
    const cared = info.cared; if (cared) n += 1;            // 每階段都按時澆水：多收一個
    give(s, c.item, n);
    s.farm.kinds = s.farm.kinds || {}; s.farm.kinds[info.crop] = (s.farm.kinds[info.crop] || 0) + 1;   // 收成過哪些作物（成就用）
    const p = s.farm.plots[i];
    const again = c.regrow && (p.picks || 0) < c.regrow;
    if (again) Object.assign(p, { stage: c.stages - 1, grown: 0, wetUntil: 0, last: Date.now(), dryMs: 0, picks: (p.picks || 0) + 1 });   // 會再長：回到最後一階段
    else s.farm.plots[i] = emptyPlot();
    ST()?.bump?.(s, 'harvests', 1, hooks);
    if (cared) ST()?.bump?.(s, 'cared', 1, hooks);
    return { item: c.item, n, cared, again };
  }
  // 下一塊田的狀態：lock = 還不能開（缺工具或等級），否則可以開，poor = 小魚乾不夠
  function plotState(s) {
    ensure(s);
    const n = s.farm.plots.length;
    if (n >= PLOTS_MAX) return { n, max: true };
    const need = plotNeeds(n), cost = plotCost(n);
    const tierEnd = n < 8 ? 8 : 12, name = ITEMS[need.gear].name;
    let lock = null;
    if (!hasGear(s, need.gear)) lock = { gear: need.gear, why: `要有${name}才能開第 ${n + 1}～${tierEnd} 塊田（到工坊鍛造）` };
    else if (need.lv && level(s) < need.lv) lock = { lv: need.lv, why: `牧場等級 ${need.lv} 才能開第 ${n + 1}～${tierEnd} 塊田` };
    return { n, need, cost, lock, poor: !lock && (s.coins || 0) < cost };
  }
  function buyPlot(s, hooks) {
    const ps = plotState(s);
    if (ps.max) return { ok: false, why: '田地已經最多了' };
    if (ps.lock) return { ok: false, why: ps.lock.why, lock: true };
    if (!ST().spend(s, ps.cost)) return { ok: false, why: `開墾要 ${ps.cost} 小魚乾，還不夠` };
    s.farm.plots.push(emptyPlot());
    return { ok: true, cost: ps.cost };
  }

  // ---------- 工坊 ----------
  function fishFor(s, r) { return (s.fish?.bucket || []).filter((f) => (globalThis.WEBPET_FISH[f.sp]?.rare || 1) >= (r.minRare || 1)); }
  function canMake(s, r) {
    if (r.lv && level(s) < r.lv) return { ok: false, why: `牧場等級 ${r.lv} 解鎖` };
    if (r.gear && !hasGear(s, r.gear)) return { ok: false, why: `要先有${ITEMS[r.gear].name}` };
    if (!r.repeat && ITEMS[r.id]?.kind === 'gear' && hasGear(s, r.id)) return { ok: false, why: '已經有了', done: true };
    const ci = CHAIN_OF[r.id];
    if (ci && ci[1] > 1 && tier(s, ci[0]) < ci[1] - 1) return { ok: false, why: `要先有${ITEMS[GEAR[ci[0]].tiers[ci[1] - 2]].name}` };
    if (ITEMS[r.id]?.once && s.inv[r.id] > 0) return { ok: false, why: '已經有了', done: true };
    if ((!r.repeat && ITEMS[r.id]?.kind === 'gear' || ITEMS[r.id]?.once) && jobs(s).some((j) => j.id === r.id)) return { ok: false, why: '正在做了', done: true };
    const miss = Object.entries(r.need).filter(([k, n]) => !has(s, k, n)).map(([k, n]) => `${ANY_NAME[k]?.[0] || ITEMS[k]?.name || k} ×${anyOf(s, k) ? n : n - (s.inv[k] || 0)}`);
    if (r.fish && fishFor(s, r).length < r.fish) miss.push(r.minRare ? '稀有一點的魚（水桶裡）' : '水桶裡的魚');
    return miss.length ? { ok: false, why: `還缺 ${miss.join('、')}`, miss } : { ok: true };
  }
  function make(s, r, hooks) {
    if (!canMake(s, r).ok) return null;
    return finish(s, r, start(s, r), hooks);
  }
  // 扣材料（倉鼠省材料也在這時候算）；回傳小舖算成本用的原料錢
  function start(s, r) {
    const inCost = globalThis.WEBPET_STORE?.inputCost?.(s, r);   // 小舖算成本用：原料花了多少
    for (const [k, n] of Object.entries(r.need)) take(s, k, n);
    // 倉鼠精打細算：有機會省下一份材料（寶石不算）
    if (skill(s) === 'thrift' && ITEMS[r.id]?.kind !== 'gear' && Math.random() < 0.2 * (ST()?.skillK?.(s) ?? 1)) {
      const back = Object.keys(r.need).filter((k) => !k.startsWith('@'));
      if (back.length) { const k = back[Math.floor(Math.random() * back.length)]; give(s, k); s.lastThrift = k; }
    } else delete s.lastThrift;
    if (r.fish) for (const f of fishFor(s, r).sort((a, b) => a.cm - b.cm).slice(0, r.fish)) s.fish.bucket = s.fish.bucket.filter((x) => x !== f);
    return inCost;
  }
  // 做好：東西進背包（裝備馬上有效）、記次數、第一次做名聲 +5
  function finish(s, r, inCost, hooks) {
    if (ITEMS[r.id]?.kind === 'gear') s.gear[r.id] = Date.now();
    else if (RECIPES.includes(r) && tier(s, 'pot') >= 2 && Math.random() < 0.25) { give(s, r.id); give(s, r.id); if (inCost != null) globalThis.WEBPET_STORE.addCost(s, r.id, 2, inCost / 2); }   // 鑄鐵鍋：多做一份
    else { give(s, r.id); if (inCost != null) globalThis.WEBPET_STORE.addCost(s, r.id, 1, inCost); }
    const isForge = FORGE.includes(r), isWork = WORKS.includes(r);
    ST()?.bump?.(s, isWork ? 'crafted' : isForge ? 'forged' : 'cooked', 1, hooks);
    // 第一次做出某樣東西：名聲 +5
    s.market.made = s.market.made || {};
    if (!s.market.made[r.id]) { s.market.made[r.id] = Date.now(); s.market.rep += 5; }
    return r.id;
  }

  // ---------- 工坊排程：鍛造、加工要花時間，一次做一樣，其他的排隊 ----------
  //   可以排幾樣看牧場等級：1 級 2 樣、3 級 3 樣、5 級 4 樣
  //   做多久：鐵錠、毛線球 1 分；加工 2～15 分；裝備 3～30 分（越高級越久）
  const MIN = 60000;
  const queueCap = (s) => { const lv = level(s); return lv >= 5 ? 4 : lv >= 3 ? 3 : 2; };
  const nextCapLv = (s) => { const lv = level(s); return lv < 3 ? 3 : lv < 5 ? 5 : 0; };
  function workTime(r) {
    const lv = r.lv || 1;
    if (r.id === 'ingot' || r.id === 'yarn') return MIN;
    if (ITEMS[r.id]?.kind === 'gear') return [3, 8, 15, 30][Math.min(3, lv - 1)] * MIN;
    return [2, 4, 8, 15][Math.min(3, lv - 1)] * MIN;
  }
  // 存成 { 編號: 工作 }，不用陣列：兩邊（小視窗、網頁）同時寫存檔時，合併才不會整串被另一邊蓋掉
  const jobs = (s) => Object.values(s.workq || {}).sort((a, b) => a.start - b.start);
  const recipeOf = (id) => FORGE.find((r) => r.id === id) || WORKS.find((r) => r.id === id) || RECIPES.find((r) => r.id === id);
  function queue(s, r, now = Date.now()) {
    const c = canMake(s, r);
    if (!c.ok) return c;
    if (!s.workq || Array.isArray(s.workq)) s.workq = {};
    const q = jobs(s);
    if (q.length >= queueCap(s)) return { ok: false, full: true, why: `工坊排滿了（最多 ${queueCap(s)} 樣${nextCapLv(s) ? `，牧場 ${nextCapLv(s)} 級可以多排一樣` : ''}）` };
    const cost = start(s, r), begin = Math.max(now, q.length ? q[q.length - 1].done : now);
    s.workq[`${begin.toString(36)}${Math.random().toString(36).slice(2, 6)}`] = { id: r.id, start: begin, done: begin + workTime(r), cost: cost ?? null };
    return { ok: true, done: begin + workTime(r) };
  }
  // 時間到的就做好；回傳做好的東西 id（小視窗拿來跳提示）
  function workTick(s, now = Date.now(), hooks) {
    if (!s.workq || typeof s.workq !== 'object') return [];
    const out = [];
    for (const [k, j] of Object.entries(s.workq).sort((a, b) => a[1].start - b[1].start)) {
      if (j.done > now) break;
      delete s.workq[k]; const r = recipeOf(j.id); if (r) out.push(finish(s, r, j.cost ?? undefined, hooks));
    }
    if (!Object.keys(s.workq).length) delete s.workq;
    if (out.length) s.workNew = [...(s.workNew || []), ...out].slice(-12);   // 小視窗打開時再告訴你做好了什麼
    return out;
  }

  // ---------- 市集 ----------
  // 每天每類東西的行情 0.8～1.25 倍，另有一樣「今日熱門」1.5 倍
  function market(s) {
    ensure(s);
    const d = today();
    const R = rng('price' + d);
    const trend = {}; for (const c of [...Object.keys(CATS), 'other']) trend[c] = Math.round((0.8 + R() * 0.45) * 100) / 100;
    // 今日熱門：玩家現在做得到的東西
    const lv = level(s), recipeLv = (k) => RECIPES.find((r) => r.id === k)?.lv || 1;
    const sellable = Object.keys(ITEMS).filter((k) => ITEMS[k].sell && !(ITEMS[k].price > 0) && ITEMS[k].kind !== 'seed' && catOf(k) !== 'other' && (!ITEMS[k].dish || recipeLv(k) <= lv));   // 商店買得到的不會是熱門
    const hot = sellable[Math.floor(R() * sellable.length)];
    return { day: d, trend, hot };
  }
  function priceOf(s, k) {
    const it = ITEMS[k];
    if (!it?.sell) return 0;
    const m = market(s);
    let p = it.sell * m.trend[catOf(k)] * (k === m.hot ? 1.5 : 1);
    if (skill(s) === 'cart') p *= ST()?.skillBoost?.(s, 1.2) ?? 1.2; // 小馬載貨
    if (it.price > 0) p = Math.min(p, it.price * 0.95);   // 保險：商店買得到的永遠賣不到買價
    return Math.max(1, Math.round(p));
  }
  function sell(s, k, n = 1, hooks) {
    if (!has(s, k, n) || !ITEMS[k]?.sell) return 0;
    const p = priceOf(s, k) * n;
    take(s, k, n);
    ST().earn(s, p, 'sell', hooks);
    s.market.sold[k] = (s.market.sold[k] || 0) + n;
    return p;
  }
  // 每日訂單：照日期和等級產生 3 張；完成給小魚乾和名聲
  function orders(s) {
    ensure(s);
    const d = today();
    if (s.market.day !== d) {
      const R = rng('order' + d + level(s));
      // 只出做得到的：雞蛋要有母雞、牛奶要有乳牛……（或背包裡本來就有）
      const SRC = { egg: 'hen', milk: 'cow', wool: 'sheep', twig: 'shiba', fleece: 'alpaca' };
      const can = (k) => !SRC[k] || s.owned?.[SRC[k]] || (s.inv?.[k] || 0) > 0;
      const pool = ORDER_POOL.filter((o) => (!o.lv || level(s) >= o.lv) && can(o.item));
      const list = [];
      while (list.length < 3 && pool.length) {
        const o = pool.splice(Math.floor(R() * pool.length), 1)[0];
        const qty = o.q[0] + Math.floor(R() * (o.q[1] - o.q[0] + 1));
        const base = (ITEMS[o.item]?.sell || 10) * qty;
        list.push({ id: `${d}-${list.length}`, who: WHO[Math.floor(R() * WHO.length)], item: o.item, qty, reward: Math.round(base * 1.6 + 10), rep: 4 + Math.round(base / 25), done: false });
      }
      s.market.day = d; s.market.orders = list;
    }
    return s.market.orders;
  }
  // 交訂單要的魚＝水桶裡任何一條魚（item: 'fish' 用烤魚或水桶的魚都可以）
  function haveFor(s, o) { return o.item === 'fish' ? (s.inv.fish || 0) + (s.fish?.bucket?.length || 0) : s.inv[o.item] || 0; }
  function deliver(s, id, hooks) {
    const o = orders(s).find((x) => x.id === id);
    if (!o || o.done || haveFor(s, o) < o.qty) return null;
    let left = o.qty;
    if (o.item === 'fish') { const a = Math.min(left, s.inv.fish || 0); if (a) take(s, 'fish', a); left -= a; s.fish.bucket.sort((x, y) => x.cm - y.cm).splice(0, left); }
    else take(s, o.item, o.qty);
    o.done = true;
    const before = level(s);
    s.market.rep += o.rep;
    ST().earn(s, o.reward, 'order', hooks);
    ST()?.bump?.(s, 'orders', 1, hooks);
    return { ...o, levelUp: level(s) > before ? level(s) : 0 };
  }

  // ---------- 動物連結 ----------
  // 掃便便 → 肥料（乳牛的便便是兩份）
  function poopToFertilizer(s) { const n = s.active === 'cow' ? 2 : 1; give(s, 'fertilizer', n); return n; }
  // 臘腸挖寶：三成機會挖到礦石（給鍛造用）
  const digLoot = () => (Math.random() < 0.35 ? 'ore' : 'treasure');
  // 倉鼠、馬來貘：偶爾帶回種子
  function randomSeed(s) {
    const ok = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'seed' && (!ITEMS[k].lv || level(s) >= ITEMS[k].lv));
    return ok[Math.floor(Math.random() * ok.length)];
  }

  globalThis.WEBPET_WORLD = {
    CROPS, RECIPES, FORGE, WORKS, ANY_NAME, anyOf, LEVELS, WET_H, PLOTS_MAX, plotCost, plotNeeds, plotState,
    ensure, tick, plotInfo, plant, water, fertilize, harvest, buyPlot,
    ORDER_POOL, canMake, make, queue, jobs, workTick, workTime, queueCap, nextCapLv, has, take, GEAR, CHAIN_OF, tier, hasGear, nextGear, market, priceOf, sell, orders, deliver, haveFor, level, nextLevelAt,
    poopToFertilizer, digLoot, randomSeed, catOf,
  };
})();
