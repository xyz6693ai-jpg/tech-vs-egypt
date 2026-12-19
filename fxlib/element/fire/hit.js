// 特效庫｜屬性｜閃一下・火（調整台「屬性受擊」noise:0）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:0）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['fire.hit'] = { idx: 0, el: 'fire', kind: 'hit',
    P: {ts:1,sw:1,ox:0.03,oy:-0.14,nz:1.7,k:1,s:1,n:1,b:1,lw:1,gs:1,fl:0,tr:1,sk:1,core:0,st:0,col:'fire'},
    n:'閃一下・火',c:'fire',d:.9,i:(H)=>{const G=H.E.nz;for(let i=0;i<H.N(14*G);i++)H.add(H.gly({x:H.rnd(-.3,.3)*H.S,y:H.rnd(-.15,.3)*H.S,vy:-H.rnd(90,190)*H.E.k,vx:H.rnd(-25,25),sway:H.rnd(10,30),sf:H.rnd(3,6),sd:H.rnd(0,6),s:H.rnd(10,19)*H.E.k,m:H.rnd(.45,.85),del:H.rnd(0,.12),cols:['#ffffff','#ffd27a',H.NC.fire[0],H.NC.fire[0]]}));for(let i=0;i<H.N(8);i++)H.add({x:H.rnd(-.25,.25)*H.S,y:H.rnd(0,.3)*H.S,vy:-H.rnd(80,160)*H.E.k,vx:H.rnd(-30,30),s:H.rnd(1.5,3)*H.E.k,m:H.rnd(.3,.6),cols:['#ffffff','#ffd27a','#ff4a2e']});},f:(H,t,T)=>{const sec=t*.9;H.nzBody(T,H.Ihit(sec),'火',sec);} };
})(typeof window !== 'undefined' ? window : globalThis);
