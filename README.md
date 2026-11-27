# 網頁寵物

一隻小動物在你瀏覽的網頁底部散步。四種可選：**小橘貓、柴柴、馬來貘、卡皮巴拉**，每隻個性不同：柴柴最愛跑來跑去，卡皮巴拉大部分時間在發呆。

- **點牠一下**：跳一下、冒出愛心和一句話，親密度 +1
- **按住拖曳**：把牠搬到別的位置
- **全螢幕看影片時**自動躲起來
- 可以調大小，也可以設定在特定網站不顯示

## 安裝（上架 Chrome 線上應用程式商店前）

1. 下載 [webpet-extension.zip](https://github.com/DHoper/webpet/raw/main/dist/webpet-extension.zip)，解壓縮到不會刪掉的資料夾
2. 在網址列貼上 `chrome://extensions`
3. 打開右上角的「開發人員模式」
4. 按「載入未封裝項目」，選剛才解壓縮的資料夾
5. 打開任何網頁，寵物就會出現。點瀏覽器上的寵物圖示可以換動物、調大小

## 素材

角色和動畫由 [PixelLab](https://pixellab.ai) 產生，放在 `extension/sprites/`：每種動物一張走路、一張待機的橫向動畫條，每格 92×92 像素，朝左走時用鏡像。

新增動物：放兩張動畫條（`<名稱>-walk.png`、`<名稱>-idle.png`），再到 `extension/pets.js` 加一筆設定（幀數、腳底空白、速度、個性、台詞）。

## 專案結構

```
extension/
  manifest.json  擴充功能設定
  pets.js        每種寵物的設定
  pet.js         寵物本體：移動、動畫、點擊、拖曳
  popup.*        選寵物、大小、在哪些網站隱藏
  sprites/       動畫素材
```

打包：`cd extension && zip -r ../dist/webpet-extension.zip .`
