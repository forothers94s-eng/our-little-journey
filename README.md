# our little journey ♡｜雙人飲控網站

奶油韓系風格的雙人飲控日記。前端部署在 GitHub Pages，資料存放於 Google Sheets，照片存放於 Google Drive。

## 專案內容
- `index.html`：網站頁面
- `style.css`：奶油韓系版面
- `app.js`：登入、紀錄、圖表、競賽、PDF 列印
- `config.js`：填入 Apps Script 網址
- `gas/Code.gs`：Google 雲端後端

## A. 建立 Google 雲端資料庫
1. 到 Google Drive 建立一份 Google 試算表，名稱例如 `our little journey database`。
2. 試算表網址格式為 `https://docs.google.com/spreadsheets/d/這段就是ID/edit`，複製 ID。
3. 在試算表選「擴充功能 → Apps Script」，將本專案 `gas/Code.gs` 全部貼入程式碼編輯器並儲存。
4. 在 Apps Script 左側「專案設定 → 指令碼屬性」新增：
   - `SPREADSHEET_ID`：剛才的試算表 ID
5. 回到編輯器，函式選 `initialize`，按「執行」，依畫面授權 Google Sheets 與 Google Drive 權限。
6. 回到試算表，確認建立了 `Members`、`Records`、`Challenge` 三個工作表。
7. 在 `Members` 工作表修改兩筆成員資料：
   - `name`：兩個人的暱稱（登入時必須完全相同）
   - `pin`：各自的登入密碼（建議不要使用常用密碼）
   - `active`：TRUE 表示啟用；FALSE 表示停用
   - 初始化預設 PIN 是 `1234` 與 `5678`，**正式使用前務必更換**。
8. 在 Apps Script 右上角「部署 → 新增部署 → 網頁應用程式」：
   - 執行身分：我（擁有者）
   - 誰可以存取：任何人
   - 按部署並授權
9. 複製產生的 `/exec` 網址。

## B. 設定前端並部署 GitHub Pages
1. 將整個專案資料夾上傳到自己的 GitHub repository（建議設為 Private 或 Public 均可；網站公開網址本身仍可能被他人取得）。
2. 編輯 `config.js`，將 `API_URL` 的值替換成 Apps Script `/exec` 網址：
   ```js
   window.APP_CONFIG = { API_URL: "https://script.google.com/macros/s/你的部署ID/exec" };
   ```
3. GitHub repository → Settings → Pages。
4. Source 選 `Deploy from a branch`，Branch 選 `main`、資料夾選 `/ (root)`，按 Save。
5. 等待 GitHub Pages 部署完成，使用產生的網址開啟網站。

## C. 開始使用
- 兩人使用相同網站網址，輸入各自在 `Members` 工作表設定的暱稱與 PIN。
- 首次登入後到「挑戰設定」，填寫開始日期、兩人的初始體重與目標體重。
- 到「每日飲控紀錄」選日期，輸入體重、三餐、點心、運動、喝水量、備註，可選擇照片上傳。
- 首頁顯示雙人進度及依「減重百分比」排序的排行榜。
- 「PDF 月報表」選月份與匯出對象，按匯出後在列印視窗選「另存為 PDF」。

## D. 重要注意事項
- Apps Script 的網頁應用程式需以擁有者身分執行，且授權存取試算表與雲端硬碟。不要把 Apps Script 專案或試算表分享給不需要的人。
- 目前照片使用「知道連結的任何人可檢視」，因此照片連結若被轉傳，其他人也可能看見。請勿上傳身分證、醫療或其他敏感照片。若需要完全私密照片，應再加上 Google 帳號驗證或改用受控圖片服務。
- 本版本 PIN 是在 `Members` 工作表以明文保存，適合小型私人原型，不適合存放高度敏感資料。正式公開使用前應改為雜湊密碼、限流及更完整的存取控管。
- Apps Script Web App 的跨網域呼叫可能受 Google 部署設定、瀏覽器或組織 Workspace 政策影響。若前端顯示網路／CORS 錯誤，先確認部署為「任何人」可存取、使用 `/exec` 網址，而非 `/dev`；仍無法使用時，需要加一層支援 CORS 的 API 代理。
- 此版本是可自行部署的起始版，尚未實作密碼重設、刪除照片、資料匯入匯出 CSV、操作稽核及自動備份。建議定期備份試算表與 Drive 照片資料夾。
- PDF 目前使用瀏覽器列印功能產生，選擇「另存為 PDF」即可；報表內容以文字紀錄為主，照片牆可另行用瀏覽器列印。
