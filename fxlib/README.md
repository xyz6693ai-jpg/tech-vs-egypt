# 特效庫（fxlib）

程式畫的特效，一個特效一個檔案，**不靠遊戲的任何東西**（不用 G、artImg、MONSTERS…），
之後別款遊戲可以整個資料夾拿去用。每個檔案把自己掛在 `window.FXLIB.名字` 底下，
預設數字放在 `FXLIB.名字.P`（顏色、大小、時間、數量），呼叫時可以傳自己的一份 P 進去。

看效果、調參數：網址底下的 `fxlib.html`（每格一直重播，拉桿調，「進階」裡是細的）。

## 分類

| 資料夾 | 內容 | 狀態 |
|---|---|---|
| `general/` | 通用：受擊、死亡、升階、合成 | 工單24 搬好，遊戲已改成叫這裡 |
| `element/fire` `ice` `poison` `bolt` `curse` | 五種屬性的特效 | 只開了資料夾和說明，下一步搬 |

## general 裡的四個

| 檔案 | 是什麼 | 遊戲哪裡在用 |
|---|---|---|
| `hit.js` | 怪被打到：整隻閃白＋左右抖 | game.js 打到怪（`FXLIB.hit.start`）、art.js 畫怪（`overlay`）、fx.js 怪的動作（`shakeDx`） |
| `death.js` | 怪倒下：從頭往下散成沙＋噴一把沙粒 | fx.js `fxDrawCorpse`、game.js `kill()` 噴沙（`burst`） |
| `tierup.js` | 道具升階：整件閃白退掉；升到最高階畫面亮一下 | game.js 升階時 `flash = P.start`、每幀 `tick`；draw.js 畫道具 `overlay`；`screenCss` 播 `.merge-flash` |
| `merge.js` | 合成（挑款 5 合成 C）：程式碼吸進來→砰→六角形衝擊波 | fx.js `fxDrawMerge`（款 4）、`fxMergeTime` |

搬的時候數字一個都沒改：工單24 用舊版（8cc725a）和新版畫同樣的畫面逐像素比，合成、死亡、受擊抖動都完全一樣。

## 規矩
- 一個特效一個檔案，檔案最上面寫它長什麼樣、怎麼用。
- 數字全部放在 `P`，不要寫死在畫的程式裡。
- 不用 `ctx.filter`（iPhone Safari 不支援）；粒子要有上限。
- 新增特效：放進對的資料夾，fxlib.html 加一格。
