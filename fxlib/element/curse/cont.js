// 特效庫｜屬性｜纏著・詛咒（調整台「屬性受擊」noise:9）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:9）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['curse.cont'] = { idx: 9, el: 'curse', kind: 'cont',
    P: {ts:1,sw:1,ox:0,oy:-0.12,nz:1.7,k:1.1,s:1.74,n:1.8,b:1,lw:2.5,gs:0.75,fl:0.55,tr:2.55,sk:1,core:0,st:0,col:'curse'},
    n:'纏著・詛咒',c:'curse',d:3,cont:1,f:(H,t,T)=>{const sec=t*3,dt=H.kdt(sec),G=H.E.nz;H.nzBody(T,H.kGl(dt)*.8,'詛咒',sec,0,.78+.14*Math.sin(sec*3));H.darkVeil(T,.28+.08*Math.sin(sec*2.2));if(!H.E.freeze&&H.R()<8*G*dt*H.E.n)H.curseRise(1,0);} };
})(typeof window !== 'undefined' ? window : globalThis);
