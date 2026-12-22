# 屬性特效｜駭客（hack）

工單62 新增。一個特效一個檔，數字放 `P`，不靠遊戲的東西。

| 檔案 | 特效 | 什麼時候播 |
|---|---|---|
| `scan.js` | 駭客・掃描鎖定（特效庫 ele:16） | 魔王放大招前的掃描框（`js/bossqte.js`） |
| `error.js` | 駭客・錯誤彈窗（特效庫 ele:17） | 按 Ctrl+C 打斷魔王大招成功時 |

`FXLIB.hackScan.draw(c, x, y, r, 進度, 時間, txt, rr)`、`FXLIB.hackError.start(種子)` → `FXLIB.hackError.draw(c, 狀態, x, y, 大小, 經過秒數)`。
