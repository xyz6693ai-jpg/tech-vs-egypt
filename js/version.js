// 版本號只寫在這一行（工單31）。每一次推上去都改這裡；首頁右下角、設定頁最下面、所有 ?v= 都跟著變。
// 這個檔自己每次都重新下載（網址後面加時間），所以手機快取不會卡在舊版。
window.GAME_V = "0.69.1"; // 平衡單16 Muse 對照版（balance/16-muse 分支，未推主線） // 工單53 V1：版本號跟工單號走（v0.53、v0.54…，上架那天 v1.0）
// 照順序載入程式／樣式，網址後面自動加 ?v=版本號
window.VLOAD = list => { for (const s of list) document.write(`<script src="${s}?v=${window.GAME_V}"><\/script>`); };
window.VCSS = href => document.write(`<link rel="stylesheet" href="${href}?v=${window.GAME_V}">`);
// 頁面上 <img data-v="img/xxx.png"> 的圖補上 ?v=版本號；<div data-ver> 寫上「v版本號」（首頁右下角、設定頁最下面）
window.VIMG = () => {
  document.querySelectorAll('img[data-v]').forEach(i => { if (!i.getAttribute('src')) i.src = `${i.dataset.v}?v=${window.GAME_V}`; });
  document.querySelectorAll('[data-ver]').forEach(e => { e.textContent = `v${window.GAME_V}`; });
};
