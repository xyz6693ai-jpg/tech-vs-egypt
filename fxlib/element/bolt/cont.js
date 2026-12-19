// 特效庫｜屬性｜纏著・雷（調整台「屬性受擊」noise:8）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:8）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['bolt.cont'] = { idx: 8, el: 'bolt', kind: 'cont',
    P: {ts:1,sw:1.4,ox:0,oy:-0.1,nz:1.7,k:1.4,s:1,n:1,b:1,lw:1,gs:1,fl:0,tr:1,sk:1,core:0,st:0,col:'thunder'},
    n:'纏著・雷',c:'thunder',d:3,cont:1,f:(H,t,T)=>{const sec=t*3,dt=H.kdt(sec),G=H.E.nz,I=H.kGl(dt);H.nzBody(T,I,'雷',sec);if(!H.E.freeze&&H.R()<18*G*dt*H.E.n)H.add(H.gly({jump:1,x:H.rnd(-.32,.32)*H.S,y:H.rnd(-.3,.35)*H.S,s:H.rnd(10,17)*H.E.k,m:.35,cols:['#ffffff',H.NC.thunder[1],H.NC.thunder[0]]}));if(I>.3)H.E.over.push(()=>{const x=H.rnd(-.3,.3)*H.S,y=H.rnd(-.3,.3)*H.S;H.glowLine(H.bolt(x,y,x+H.rnd(-40,40),y+H.rnd(-30,30),4,6*H.E.k),1.5*H.E.k,H.NC.thunder[0],.9);});} };
})(typeof window !== 'undefined' ? window : globalThis);
