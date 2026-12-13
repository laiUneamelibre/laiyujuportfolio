# Lai Yu Ju Portfolio

- 網站：https://laiuneamelibre.github.io/laiyujuportfolio/
- 後台：https://laiuneamelibre.github.io/laiyujuportfolio/admin.html

網站內容都在 `data/content.json`，用後台修改後按「發布到網站」，約 1 分鐘後更新。
作品圖片在 `img/`，後台上傳的新圖片在 `img/uploads/`。

## 後台登入

後台要用帳號密碼登入。GitHub 金鑰和網站數據分享網址只以加密形式存在 `data/admin-vault.json`
（AES-256-GCM，金鑰由帳號＋密碼經 PBKDF2-SHA256 60 萬次推導），沒有帳號密碼就打不開。
第一次使用、忘記密碼或要換金鑰：在登入頁按「第一次使用、忘記密碼，或要換 GitHub 金鑰？」，貼上 GitHub 金鑰重新設定。
密碼請用 12 個字以上、沒在別處用過的。
