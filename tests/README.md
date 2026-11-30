# 測試

用 Playwright 開真的 Chrome（無頭模式）載入 `../extension`，在本機測試網頁上實際操作。

## 準備

```
pip install playwright pyoxipng
python3 -m playwright install-deps   # Linux 才需要
python3 csp_server.py &              # 在 127.0.0.1:8794 提供這個資料夾；/csp*.html 會帶嚴格 CSP
```

Chrome 路徑預設 `/usr/bin/google-chrome`，其他位置用環境變數 `CHROME=...`。截圖輸出到 `out/`。

## 腳本

| 腳本 | 測什麼 | 跑法 |
| --- | --- | --- |
| `soak.py` | 每隻動物寶寶、成年各隨機互動一段時間，找錯誤、卡住的動畫、跑出畫面 | `python3 soak.py 12`（每隻秒數）、`python3 soak.py 20 shiba,hen` |
| `fishing.py` | 拋竿、上鉤、收線、釣起來、收竿 | `python3 fishing.py` |
| `aquarium.py` | 魚缸：舊存檔遷移、餵魚、擦玻璃、拖曳 | `python3 aquarium.py` |
| `race_cushion.py` | 小馬賽跑贏一次輸一次、坐墊 | `python3 race_cushion.py` |
| `cushion.py` | 寵物會不會去坐墊（比較快） | `python3 cushion.py` |
| `feed_on_image.py` | 碗放在圖片上緣，寵物跳上去吃 | `python3 feed_on_image.py` |
| `drag_items.py` | 拖曳放好的東西、放上圖片、掉回地上、寵物跳上去用 | `python3 drag_items.py` |
| `popup_all.py` | 小視窗每一頁、新手與老手存檔、水桶按鈕 | `python3 popup_all.py` |
| `share_cards.py` | 三種分享圖輸出成 PNG | `python3 share_cards.py` |
| `farm_scene.py` | 農場畫面：各種狀態的田、拖曳澆水、選種子拖過去連種、全部收成；小視窗和網頁上的農場視窗 | `python3 farm_scene.py` |
| `explore.py` | 探索：挖掘（往下挖一條、敲原石）、旅行（出發、回來打開行李）、收藏頁 | `python3 explore.py` |
| `home_shot.py` | 家：多隻動物的列表、全部收下、全部照顧、放出來 | `python3 home_shot.py` |
| `bird_shot.py` | 鸚鵡：在網頁上飛、停在元素上、講教牠的話；小視窗的「教牠說」 | `python3 bird_shot.py` |
| `tricks.py` | 各動物的招式（跨欄、坐輸入框、數羊…），`tricks.py hurdles,sheep` 只跑幾個 | `python3 tricks.py` |
| `world_test.js` | 牧場系統的邏輯（不開瀏覽器）：便便→肥料→種田→烹飪→訂單→升級、鍛造→鋤頭→開墾、小馬加價 | `node world_test.js` |
| `skills.py` | 動物技能真的會觸發（把擴充功能那邊的亂數固定成很小，等一分鐘） | `python3 skills.py penguin,shiba,chihuahua` |
| `compat.py` | 嚴格 CSP、420 寬窄視窗、600 張卡片的重網頁 CPU | `python3 compat.py` |
| `perf.py` | 寵物開著／關掉時 10 秒的 CPU 時間 | `python3 perf.py shiba` |
| `store_shots.py` | 上架截圖的原始畫面 | `python3 store_shots.py` |

每個腳本最後印 `ERR [...]` 或 `PROBLEMS n`，空的或 0 就是通過。有些行為是隨機的（例如寵物會不會去坐墊），偶爾沒觸發可以重跑一次。

測試網頁：`page.html`（海邊主題）、`demo.html`（部落格）、`heavy.html`（600 張卡片）、`csp2.html`（搭配 CSP 標頭）。
