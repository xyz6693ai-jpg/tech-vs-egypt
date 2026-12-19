// 特效庫｜屬性｜閃一下・毒（調整台「屬性受擊」noise:2）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:2）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['poison.hit'] = { idx: 2, el: 'poison', kind: 'hit',
    P: {ts:1,sw:1,ox:0,oy:-0.12,nz:1.7,k:1,s:1,n:1,b:1,lw:1,gs:1,fl:0,tr:1,sk:1,core:0,st:0,col:'poison'},
    n:'閃一下・毒',c:'poison',d:1.4,i:(H)=>{const G=H.E.nz;for(let i=0;i<H.N(11*G);i++)H.add(H.gly({x:H.rnd(-.25,.25)*H.S,y:H.rnd(-.38,-.18)*H.S,vy:H.rnd(0,30),g:H.rnd(300,420)*H.E.k,floor:H.S*.44,s:H.rnd(10,16)*H.E.k,m:H.rnd(1,1.3),del:H.rnd(0,.25),ft:.3,cols:['#ffffff',H.NC.poison[1],H.NC.poison[0],H.NC.poison[0]]}));},f:(H,t,T)=>{const sec=t*1.4;H.nzBody(T,H.Ihit(sec),'毒',sec);H.puddle(sec,1.4);} };
})(typeof window !== 'undefined' ? window : globalThis);
