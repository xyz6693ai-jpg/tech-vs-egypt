// 特效庫｜屬性｜閃一下・詛咒（調整台「屬性受擊」noise:4）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:4）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['curse.hit'] = { idx: 4, el: 'curse', kind: 'hit',
    P: {ts:1,sw:1,ox:0,oy:-0.12,nz:1.7,k:1,s:1,n:2.85,b:1.2,lw:1,gs:1,fl:0,tr:1,sk:1,core:0,st:0,col:'curse'},
    n:'閃一下・詛咒',c:'curse',d:1.4,i:(H)=>{H.curseRise(H.N(9*H.E.nz/1.7*1.5),.25);},f:(H,t,T)=>{const sec=t*1.4,I=H.Ihit(sec);H.nzBody(T,I,'詛咒',sec,0,1-.25*H.cl(1-sec/1.2));H.darkVeil(T,.35*H.cl(1-(sec-.3)/1.1));} };
})(typeof window !== 'undefined' ? window : globalThis);
