# 屬性特效｜雷（bolt）

工單62 搬好了。一個特效一個檔，數字放 `P`（董事長 12/18 在特效庫調好的），不靠遊戲的東西。

| 檔案 | 特效 | 什麼時候播 |
|---|---|---|
| `hit.js` | 閃一下・雷 | 被雷屬性打到 |
| `cont.js` | 纏著・雷 | 身上有雷的狀態時一直播（雷是瞬間的，遊戲只用閃一下；cont.js 留著給特效庫看） |

兩個檔都登記到 `FXLIB.elemFx['bolt.hit']`、`FXLIB.elemFx['bolt.cont']`，
共用的畫法和播放控制在 `fxlib/element/noise.js`（要在這兩個檔後面載入）。
整套跟著怪的大小再放大 `FXLIB.noise.P.scale` 倍；程式碼小字最小 `glyphMin` px；
舊的「屬性特效分級」改成每升一級強度 +`lvK`（跟疊層一起算，最多 `stackMax` 倍）。
舊的 `js/fx.js` 狀態特效只在 `FXLIB.noise.P.on = 0` 時用。
