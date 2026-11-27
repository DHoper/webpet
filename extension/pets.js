// 每種寵物的資料：名字、動畫幀數、走路速度、個性（決定多常停下來）
// 素材是 PixelLab 產生的像素圖，每格 92x92，橫向排列；朝左走時用鏡像。
// foot：腳底下方的空白像素，往下移這麼多，腳才會剛好踩在視窗底部。
globalThis.WEBPET_PETS = {
  cat:      { name: '小橘貓',   walk: 6, idle: 8, foot: 27, speed: 42, restiness: 0.55, line: ['喵～', '呼嚕呼嚕', '摸摸頭！', '要罐罐'] },
  dog:      { name: '柴柴',     walk: 6, idle: 8, foot: 26, speed: 56, restiness: 0.35, line: ['汪！', '一起玩！', '尾巴搖搖', '散步散步～'] },
  tapir:    { name: '馬來貘',   walk: 6, idle: 7, foot: 23, speed: 30, restiness: 0.65, line: ['噗嚕～', '慢慢走', '黑白分明', '想吃葉子'] },
  capybara: { name: '卡皮巴拉', walk: 6, idle: 8, foot: 23, speed: 26, restiness: 0.75, line: ['……', '好放鬆', '泡溫泉嗎', '佛系散步'] },
};
globalThis.WEBPET_DEFAULTS = { pet: 'cat', enabled: true, size: 1, hiddenSites: [] };
