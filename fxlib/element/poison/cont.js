// 特效庫｜屬性｜纏著・毒（調整台「屬性受擊」noise:7）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:7）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['poison.cont'] = { idx: 7, el: 'poison', kind: 'cont',
    P: {ts:1,sw:1.8,ox:0.05,oy:-0.15,nz:1.7,k:0.95,s:0.65,n:1.7,b:1,lw:1,gs:1,fl:0.2,tr:1,sk:1,core:1,st:0,col:'poison'},
    n:'纏著・毒',c:'poison',d:3,cont:1,f:(H,t,T)=>{const sec=t*3,dt=H.kdt(sec),G=H.E.nz;H.nzBody(T,H.kGl(dt)*.7,'毒',sec);if(!H.E.freeze&&H.R()<14*G*dt*H.E.n)H.add(H.gly({x:H.rnd(-.25,.25)*H.S,y:H.rnd(-.38,-.18)*H.S,vy:10,g:H.rnd(220,300)*H.E.k,floor:H.S*.44,s:H.rnd(9,15)*H.E.k,m:H.rnd(1.3,1.7),ft:.3,cols:['#ffffff',H.NC.poison[1],H.NC.poison[0],H.NC.poison[0]]}));} };
})(typeof window !== 'undefined' ? window : globalThis);
