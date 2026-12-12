# 屬性特效｜冰（ice）

還沒搬（工單24 只先開資料夾）。

要搬進來的：減速（薄霜）、冰凍（冰晶凍住）、碎冰濺射。
現在都寫在遊戲的 `js/fx.js`（`fxStatusBack`、`fxStatusFront`、`fxLvBack`、`fxLvFront`、`fxFrozen`、`fxDrawArc`、`fxDrawPuddles` 這幾段），
照 general 的做法搬：一個特效一個檔案、數字放 `P`、不靠遊戲的東西，遊戲改成叫這裡，畫面要跟搬之前一樣。
屬性特效分級（天賦決定第幾級，每升一級多一種新東西）也一起搬。
