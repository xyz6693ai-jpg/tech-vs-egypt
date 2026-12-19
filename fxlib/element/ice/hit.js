// 特效庫｜屬性｜閃一下・冰（調整台「屬性受擊」noise:1）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:1）；調整台存的是空的＝全部用預設值；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['ice.hit'] = { idx: 1, el: 'ice', kind: 'hit',
    P: { b: 0.6 }, // 工單63 小修③：縮放後一閃整隻怪變白看不到 → 亮度 1 → 0.6（滑桿 b）
    n:'閃一下・冰',c:'ice',d:1.15,i:(H)=>{H.iceInit();},f:(H,t,T)=>{const sec=t*1.15;H.nzBody(T,H.Ihit(sec)*.6,'冰',sec,sec<.75?.45*H.cl((.75-sec)/.2):0);H.iceDraw(sec,false);} };
})(typeof window !== 'undefined' ? window : globalThis);
