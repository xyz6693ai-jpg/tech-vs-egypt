// 特效庫｜屬性｜閃一下・雷（調整台「屬性受擊」noise:3）
// 畫法原樣搬自特效庫調整台 tools/fx-library.html（fx-library 分支），只把共用小工具改成從 H 拿（H＝fxlib/element/noise.js 給的工具箱）。
// P＝董事長 12/18 工單62 給的數字（noise:3）；鍵名就是調整台的滑桿：ts 文字、sw 寬度、ox/oy 位置、nz 雜訊、k 大小、s 速度、n 數量、b 亮度、lw 線粗、gs 光暈、fl 閃爍、tr 拖尾、core、st 風格、col 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const FX = FXLIB.elemFx = FXLIB.elemFx || {};
  FX['bolt.hit'] = { idx: 3, el: 'bolt', kind: 'hit',
    P: {ts:1,sw:1,ox:0,oy:-0.12,nz:1.7,k:1,s:1,n:1,b:1,lw:1,gs:1,fl:0,tr:1,sk:1,core:0,st:0,col:'thunder'},
    n:'閃一下・雷',c:'thunder',d:.75,i:(H)=>{const G=H.E.nz;for(let i=0;i<H.N(12*G);i++)H.add(H.gly({jump:1,x:H.rnd(-.32,.32)*H.S,y:H.rnd(-.3,.35)*H.S,s:H.rnd(10,18)*H.E.k,m:H.rnd(.25,.45),del:H.rnd(0,.08),cols:['#ffffff',H.NC.thunder[1],H.NC.thunder[0]]}));},f:(H,t,T)=>{const sec=t*.75,I=H.Ihit(sec);H.nzBody(T,I,'雷',sec);if(I>.3&&!H.E.freeze)H.E.over.push(()=>{for(let k=0;k<2;k++){const x=H.rnd(-.3,.3)*H.S,y=H.rnd(-.3,.3)*H.S;H.glowLine(H.bolt(x,y,x+H.rnd(-40,40),y+H.rnd(-30,30),4,6*H.E.k),1.6*H.E.k,H.NC.thunder[0],I);}});} };
})(typeof window !== 'undefined' ? window : globalThis);
