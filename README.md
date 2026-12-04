# 第33.58.93.94聚會所使用後離場檢查

會後負責人用手機勾選離場檢查項目，按「傳送到 LINE」後選學生專項群組送出。

網址：https://jyj8f6h6z6-hub.github.io/33_checkout/

## 檔案
- `index.html`：畫面
- `style.css`：樣式
- `app.js`：檢查項目、流程與 LINE 文字（檢查項目在檔案最上方的 `SECTIONS`）
- `service-worker.js`：離線快取。改版時要更新 `CACHE_VERSION`
- `manifest.webmanifest`、`icons/`：加到主畫面用
- `images/paper-form.png`：使用事由點「其他」時，提醒視窗裡的紙本場地整理會場驗收單

## 修改檢查項目
打開 `app.js`，改最上方 `SECTIONS` 裡的文字即可。改完同時把 `service-worker.js` 的 `CACHE_VERSION` 和頁尾版號改成新版本，手機才會換成新內容。
