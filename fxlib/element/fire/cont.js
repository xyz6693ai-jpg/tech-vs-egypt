// 特效庫｜屬性｜纏著・火（調整台「屬性受擊」noise:5）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:5）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['fire.cont'] = { idx: 5, el: 'fire', kind: 'cont',
    P: {ts:1.04,sw:1.63,ox:0.021138186571074694,oy:0.13853658536585367,nz:1.7,k:1.32,s:0.88,n:3.55,b:1.33,lw:0.64,gs:1.01,fl:0,tr:1.44,sk:1,core:0,st:0,col:'fire'},
    n:'纏著・火',c:'fire',d:3,cont:1,f:(H,t,T)=>{const sec=t*3,dt=H.kdt(sec),G=H.E.nz;H.nzBody(T,H.kGl(dt)*.75,'火',sec);if(!H.E.freeze&&H.R()<26*G*dt*H.E.n){const n=1+(H.R()<.5);for(let j=0;j<n;j++)H.add(H.gly({x:H.rnd(-.25,.25)*H.S,y:H.rnd(-.1,.3)*H.S,vy:-H.rnd(70,150)*H.E.k,vx:H.rnd(-20,20),sway:H.rnd(10,25),sf:H.rnd(3,6),sd:H.rnd(0,6),s:H.rnd(9,17)*H.E.k,m:H.rnd(.6,1.1),cols:['#ffffff','#ffd27a',H.NC.fire[0],H.NC.fire[0]]}));}} };
})(typeof window !== 'undefined' ? window : globalThis);
