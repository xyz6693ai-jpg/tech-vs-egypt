// 特效庫｜屬性｜纏著・冰（調整台「屬性受擊」noise:6）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:6）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['ice.cont'] = { idx: 6, el: 'ice', kind: 'cont',
    P: {ts:1,sw:1,ox:0,oy:-0.12,nz:1.7,k:1,s:1,n:1,b:1,lw:1,gs:1,fl:0,tr:1,sk:1,core:0,st:0,col:'ice'},
    n:'纏著・冰',c:'ice',d:3,cont:1,i:(H)=>{H.iceInit();},f:(H,t,T)=>{const sec=t*3,dt=H.kdt(sec),cyc=sec%1.5;if(cyc<dt*1.5&&!H.E.freeze&&sec>.1)H.iceInit();H.nzBody(T,H.kGl(dt)*.45,'冰',sec,.38);H.iceDraw(cyc,true);} };
})(typeof window !== 'undefined' ? window : globalThis);
