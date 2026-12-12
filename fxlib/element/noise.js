// 特效庫｜屬性｜屬性受擊（美術單04、工單27）：被屬性打到「閃一下」＋身上有狀態時「纏著」
// 10 款：閃一下・火/冰/毒/雷/詛咒、纏著・火/冰/毒/雷/詛咒（雷是瞬間的，遊戲只用閃一下）
// 畫法整段從特效庫工具 tools/fx-library.html（fx-library 分支）的「屬性受擊」搬過來，沒改；
// 每一款的數值（PICKS）是董事長在特效庫打 ★ 存在雲端的那一版（12/12 讀回來的）。
// 遊戲怎麼用（js/art.js、js/game.js）：
//   被屬性打到：FXLIB.noise.hit(m, 'fire'|'ice'|'poison'|'bolt'|'curse') → true＝這次用雜訊閃（不再閃白）
//   每幀開頭：FXLIB.noise.tick()
//   畫怪：const z = FXLIB.noise.prep(ctx, m, 狀態, 時間, 圖, 寬, 高)；
//         在怪的座標裡（腳底中心）畫身體 FXLIB.noise.body(ctx, z, 圖, 寬, 高)（沒在播就自己畫圖）；
//         畫完身體後在畫面座標 FXLIB.noise.parts(ctx, z, 中心x, 中心y)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    on: 1,          // 1＝用新的屬性受擊特效；0＝關掉（只剩上色）
    hitOn: 1,       // 被屬性打到時「閃一下」
    contOn: 1,      // 身上有狀態時「纏著」
    refS: 150,      // 特效庫畫面上怪物大約多大（像素）；遊戲的怪比較小，特效跟著縮
    kMin: 0.5,      // 最小縮到幾倍（再小字就看不清楚）
    nK: 0.7,        // 數量再乘幾倍（遊戲裡怪多）
    light: 0.5,     // 冰、詛咒的纏著：數量、亮度只用幾成（董事長 12/12 20:03：淡一點）
    maxCont: 10,    // 同時最多幾隻怪播「纏著」（多的只上色）
    maxHit: 10,     // 同時最多幾隻怪播「閃一下」（多的改回閃白）
    again: 0.35,    // 閃一下播到幾成以後，再被打才重播
    auto: 1,        // 自動減量：怪多、或手機畫不動（一秒不到 fps 張）時，少播幾隻、粒子少一點
    manyN: 14,      // 場上超過幾隻怪開始減（減成 幾隻÷場上隻數）
    fps: 40,        // 畫面低於這個幀數就慢慢減，回到上面再慢慢加回來
    minK: 0.3,      // 最少減到幾成
    stackK: 0.15,   // 疊層：每多一層，字大小、數量、速度 +15%
    stackMax: 2,    // 疊層最多放大到幾倍
    tint: {         // 身上有狀態時整隻上一層淡色（顏色、濃度）
      fire: ['#ff6a2a', 0.2], ice: ['#7fd8ff', 0.3], frozen: ['#bfe8ff', 0.42],
      poison: ['#7dff5a', 0.22], curse: ['#b45cff', 0.22],
    },
  };
  // 董事長 ★ 的那一版（noise:0～9）
  const PICKS = {"0":{"ts":1,"sw":1,"ox":0.03,"oy":-0.14,"nz":1.7,"k":1,"s":1,"n":1,"b":1,"lw":1,"gs":1,"fl":0,"tr":1,"sk":1,"core":0,"st":0,"col":"fire"},"1":{"ts":1,"sw":1,"ox":0,"oy":-0.12,"nz":1.7,"k":1,"s":1,"n":1,"b":1,"lw":1,"gs":1,"fl":0,"tr":1,"sk":1,"core":0,"st":0,"col":"ice"},"2":{"ts":1,"sw":1,"ox":0,"oy":-0.12,"nz":1.7,"k":1,"s":1,"n":1,"b":1,"lw":1,"gs":1,"fl":0,"tr":1,"sk":1,"core":0,"st":0,"col":"poison"},"3":{"ts":1,"sw":1,"ox":0,"oy":-0.12,"nz":1.7,"k":1,"s":1,"n":1,"b":1,"lw":1,"gs":1,"fl":0,"tr":1,"sk":1,"core":0,"st":0,"col":"thunder"},"4":{"ts":1,"sw":1,"ox":0,"oy":-0.12,"nz":1.7,"k":1,"s":1,"n":1,"b":1,"lw":1,"gs":1,"fl":0,"tr":1,"sk":1,"core":0,"st":0,"col":"curse"},"5":{"ts":1.04,"sw":1.63,"ox":0.021,"oy":0.139,"nz":1.7,"k":1.32,"s":0.88,"n":3.55,"b":1.33,"lw":0.64,"gs":1.01,"fl":0,"tr":1.44,"sk":1,"core":0,"st":0,"col":"fire"},"6":{"ts":1,"sw":1,"ox":0,"oy":-0.12,"nz":1.7,"k":1,"s":1,"n":1,"b":1,"lw":1,"gs":1,"fl":0,"tr":1,"sk":1,"core":0,"st":0,"col":"ice"},"7":{"ts":1,"sw":1.8,"ox":0.05,"oy":-0.15,"nz":1.7,"k":0.95,"s":0.65,"n":1.7,"b":1,"lw":1,"gs":1,"fl":0.2,"tr":1,"sk":1,"core":1,"st":0,"col":"poison"},"8":{"ts":1,"sw":1.4,"ox":0,"oy":-0.1,"nz":1.7,"k":1.4,"s":1,"n":1,"b":1,"lw":1,"gs":1,"fl":0,"tr":1,"sk":1,"core":0,"st":0,"col":"thunder"},"9":{"ts":1,"sw":1,"ox":0,"oy":-0.12,"nz":1.7,"k":1.1,"s":1.55,"n":1.8,"b":1,"lw":2.5,"gs":0.75,"fl":0.55,"tr":2.55,"sk":1,"core":0,"st":0,"col":"curse"}};
  const IDX = { fire: 0, ice: 1, poison: 2, bolt: 3, curse: 4 };

  /* ---------- 以下原樣搬自 tools/fx-library.html ---------- */
  let ctx = null, W = 0, H = 0, S = 100;
  const SPR = {}, PIX = {};
  const tc = document.createElement('canvas'); tc.width = tc.height = 512; const tx = tc.getContext('2d');
const PI=Math.PI,R=Math.random,rnd=(a,b)=>a+R()*(b-a),cl=x=>x<0?0:x>1?1:x;
const eo=x=>1-Math.pow(1-cl(x),3),eio=x=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
const el=x=>x<=0?0:x>=1?1:Math.pow(2,-10*x)*Math.sin((x*10-.75)*2*PI/3)+1;
const COL={white:["#ffffff","#cfe9ff","#9fd8ff"],fire:["#ffef8a","#ff9a2e","#ff4a1d"],ice:["#e8fbff","#7fe0ff","#3aa6ff"],poison:["#d8ff7a","#7de84a","#2fae3a"],thunder:["#fffbd0","#ffe14a","#ffb800"],curse:["#f0c8ff","#c264ff","#7a2cff"],gold:["#fff4c0","#ffd24a","#d99a1a"],cyan:["#e0ffff","#4af0ff","#00b8d4"],hack:["#d6ffd6","#39ff6a","#0fbf3a"],rainbow:null};
function c(i){const k=E.col;if(E.st===3)return ['#ffffff','#ff2bd6','#22f3ff'][i%3];if(E.st===4)return ['#111111','#2b2b2b',COL[k==='rainbow'?'fire':k][2]][i%3];if(E.st===6){const q=k==='rainbow'?'white':k;return ['#ffffff',COL[q][0],COL[q][1]][i%3];}if(k==='rainbow')return 'hsl('+(((performance.now()/4+i*120+R()*60)%360)/20|0)*20+',100%,62%)';return COL[k][i%3];}
function cr(){return c(R()*3|0);}
function drawSpr(key,x,y,o){const sp=SPR[key];if(!sp)return;o=o||{};
 ctx.save();ctx.imageSmoothingEnabled=E.st!==2;ctx.translate(E.cx+x,E.cy+y);if(o.rot)ctx.rotate(o.rot);const s=(o.s==null?1:o.s);ctx.scale(s*(o.sx||1),s*(o.sy||1));
 ctx.globalAlpha=cl(o.a==null?1:o.a);
 if(o.tint&&o.tA>0){tx.clearRect(0,0,tc.width,tc.height);tx.globalCompositeOperation='source-over';tx.drawImage(sp,0,0);tx.globalCompositeOperation='source-atop';tx.globalAlpha=cl(o.tA);tx.fillStyle=o.tint;tx.fillRect(0,0,sp.width,sp.height);tx.globalAlpha=1;tx.globalCompositeOperation='source-over';ctx.drawImage(tc,0,0,sp.width,sp.height,-S/2,-S/2,S,S);}
 else ctx.drawImage(sp,-S/2,-S/2,S,S);
 if(E.st===1&&o.tA>.05&&o.tint){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=cl(o.tA*.35);ctx.drawImage(sp,-S/2-5,-S/2,S,S);ctx.globalAlpha=cl(o.tA*.25);ctx.drawImage(sp,-S/2+5,-S/2+2,S,S);}
 ctx.restore();}
/* ---------- particles ---------- */
const GT=new Map();function gtex(col){const ck=col+(E.core?'c':'');let t=GT.get(ck);if(t)return t;if(GT.size>80)GT.clear();t=document.createElement('canvas');t.width=t.height=64;const g=t.getContext('2d');
 let gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,col);gr.addColorStop(.25,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=.55;g.fillStyle=gr;g.fillRect(0,0,64,64);
 gr=g.createRadialGradient(32,32,0,32,32,14);gr.addColorStop(0,E.core?col:'#ffffff');gr.addColorStop(.35,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=1;g.fillStyle=gr;g.fillRect(0,0,64,64);GT.set(ck,t);return t;}
function zap(x1,y1,x2,y2,seg,j,w,col,a){const m=bolt(x1,y1,x2,y2,seg,j);glowLine(m,w,col,a);
 for(let b=0;b<2;b++){const i=1+(R()*(m.length-2)|0),p=m[i],ang=Math.atan2(y2-y1,x2-x1)+rnd(-1.1,1.1),L=Math.hypot(x2-x1,y2-y1)*rnd(.15,.3);glowLine(bolt(p[0],p[1],p[0]+Math.cos(ang)*L,p[1]+Math.sin(ang)*L,4,j*.6),w*.5,col,a*.8);}
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=cl(a*E.b);const t=gtex(col),d=w*9*(E.gs||1);ctx.drawImage(t,E.cx+x2-d/2,E.cy+y2-d/2,d,d);ctx.restore();}
let E={P:[],cx:0,cy:0,k:1,n:1,b:1,col:'white'};
const KIND={glyph:'文字',icespk:'碎片',icecr:'碎片',flake:'星星',dot:'光點',spark:'火花',shard:'碎片',px:'碎片',star:'星星',ring:'光環',smoke:'煙',txt:'文字',drop:'水滴',bub:'水滴',chev:'形狀',spike:'形狀'};
function LY(k){const L=(E.lay&&E.lay[k])||{};return {s:L.s==null?1:L.s,a:L.a==null?1:L.a};}
function add(o){if(E.freeze||(E.P&&E.P.length>1400))return {};const p=Object.assign({x:0,y:0,vx:0,vy:0,g:0,dr:1,l:0,m:1,s:4,c:'#fff',sh:'dot',r:0,vr:0,a:1,ad:true,del:0,grow:0,w:3},o);E.P.push(p);return p;}
const N=x=>Math.max(1,Math.round(x*E.n*LOAD));
function star(x,y,r,n){ctx.beginPath();for(let i=0;i<n*2;i++){const rr=i%2?r*.38:r,a=i*PI/n-PI/2;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}ctx.closePath();}
function stepP(dt){
 for(const p of E.P){if(p.del>0){p.del-=dt;continue;}p.l+=dt;
  if(p.to){const f=p.ez?p.ez(cl(p.l/p.m)):eio(p.l/p.m);p.x=p.fx+(p.tx-p.fx)*f;p.y=p.fy+(p.ty-p.fy)*f-Math.sin(PI*f)*(p.arc||0);}
  else{const d=Math.pow(p.dr,dt*60);p.vx*=d;p.vy*=d;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.sway)p.x+=Math.cos(p.l*p.sf+(p.sd||0))*p.sway*dt;if(p.jump&&R()<.3){p.x=rnd(-.32,.32)*S;p.y=rnd(-.3,.35)*S;}if(p.floor!=null&&p.y>p.floor){p.y=p.floor;p.vy=0;p.vx*=.5;p.g=0;p.landed=1;}}
  p.r+=p.vr*dt;if(p.c2&&p.l>0&&!p.sw){p.c=p.c2;p.sw=1;if(p.ad2!=null)p.ad=p.ad2;}}
 E.P=E.P.filter(p=>p.l<p.m||p.keep);
 for(const p of E.P){if(p.del>0&&!p.show)continue;
  const f=cl(p.l/p.m);const ly=LY(KIND[p.sh]||'光點');let a=p.a*ly.a;if(!p.hold)a*=p.ft?(f>1-p.ft?(1-f)/p.ft:1):(1-f);if(p.fin)a*=cl(p.l/p.fin);
  if(E.fl&&p.ad)a*=1-E.fl*R()*.85;ctx.globalAlpha=cl(a*E.b);ctx.globalCompositeOperation=p.ad?'lighter':'source-over';
  const x=E.cx+p.x,y=E.cy+p.y,s=p.s*(1+f*p.grow)*(p.shrink?1-f*.9:1)*ly.s;
  if(E.rec)E.rec.push({k:KIND[p.sh]||'光點',x,y});
  if(E.selK&&KIND[p.sh]===E.selK&&E.freeze){ctx.save();ctx.globalAlpha=.9;ctx.globalCompositeOperation='source-over';ctx.strokeStyle='#ffffff';ctx.setLineDash([3,3]);ctx.lineWidth=1;ctx.strokeRect(x-s-3,y-s-3,s*2+6,s*2+6);ctx.restore();}
  ctx.fillStyle=p.c;ctx.strokeStyle=p.c;
  if(E.st>=4&&!p.keepSh&&p.sh!=='txt'&&p.sh!=='glyph'){const st=E.st,sh=p.sh;ctx.globalCompositeOperation='source-over';
   if(!p.sd)p.sd=R()*1000;
   if(st===4){ctx.fillStyle=p.c;ctx.strokeStyle=p.c;
    if(sh==='spark'){ctx.lineCap='round';ctx.lineWidth=Math.max(2,s*1.8);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-p.vx*.08,y-p.vy*.08);ctx.stroke();}
    else if(sh==='smoke'){const g=ctx.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,'rgba(25,25,25,.45)');g.addColorStop(1,'rgba(25,25,25,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.fill();}
    else if(sh==='ring'){ctx.lineWidth=Math.max(1,p.w*(1-f)*1.6);ctx.beginPath();ctx.arc(x,y,s,.2,6.0);ctx.stroke();}
    else{const r=Math.max(2,s*1.1);ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();for(let k=0;k<3;k++){const a=p.sd+k*2.1,d=r*(1.3+((p.sd*7+k)%10)/12);ctx.beginPath();ctx.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,r*(.25+k*.08),0,7);ctx.fill();}}
    continue;}
   if(st===5){ctx.fillStyle=p.c;ctx.strokeStyle='#000';ctx.lineWidth=2.2;ctx.lineJoin='round';
    if(sh==='spark'){ctx.lineCap='round';ctx.lineWidth=Math.max(2,s)+3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-p.vx*.06,y-p.vy*.06);ctx.stroke();ctx.strokeStyle=p.c;ctx.lineWidth=Math.max(2,s);ctx.stroke();}
    else if(sh==='smoke'){ctx.fillStyle='#ffffff';for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(x+(k-1)*s*.45,y+(k===1?-s*.25:0),s*.45,0,7);ctx.fill();ctx.stroke();}}
    else if(sh==='ring'){ctx.lineWidth=Math.max(1,p.w*(1-f))+3;ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.stroke();ctx.strokeStyle=p.c;ctx.lineWidth=Math.max(1,p.w*(1-f));ctx.stroke();}
    else if(sh==='star'||sh==='shard'){ctx.save();ctx.translate(x,y);ctx.rotate(p.r);star(0,0,s*1.3,sh==='star'?8:5);ctx.fill();ctx.stroke();ctx.restore();}
    else{ctx.beginPath();ctx.arc(x,y,Math.max(2,s*1.2),0,7);ctx.fill();ctx.stroke();}
    continue;}
   if(st===6){ctx.strokeStyle=p.c;ctx.lineCap='round';ctx.globalAlpha*=.85;
    if(sh==='spark'){for(let k=0;k<2;k++){ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+rnd(-1,1),y+rnd(-1,1));ctx.lineTo(x-p.vx*.06+rnd(-2,2),y-p.vy*.06+rnd(-2,2));ctx.stroke();}}
    else if(sh==='ring'){for(let k=0;k<2;k++){ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(x+rnd(-1.5,1.5),y+rnd(-1.5,1.5),s,rnd(0,.4),6.1);ctx.stroke();}}
    else if(sh==='smoke'){ctx.lineWidth=1.2;for(let k=0;k<4;k++){const a=p.sd+k*1.6;ctx.beginPath();ctx.arc(x+Math.cos(a)*s*.4,y+Math.sin(a)*s*.4,s*.25,0,5);ctx.stroke();}}
    else{const r=Math.max(2.5,s*1.1);ctx.lineWidth=1.6;for(let k=0;k<3;k++){ctx.beginPath();ctx.moveTo(x-r+rnd(-1,1),y+rnd(-r,r)*.6);ctx.lineTo(x+r+rnd(-1,1),y+rnd(-r,r)*.6);ctx.stroke();}}
    continue;}
  }
  if(E.st&&!p.keepSh){const st=E.st,sh=p.sh;
   if(st===1&&(sh==='dot'||sh==='star'||sh==='drop'||sh==='shard'||sh==='bub')){if(!p.ch)p.ch='01{}<>#$/\\'[R()*(sh==='dot'?2:10)|0];const fs=Math.min(34,Math.max(9,s*2.6));if(p.ad){const d=Math.min(s*4,fs*1.6+s*1.5);ctx.drawImage(gtex(p.c),x-d/2,y-d/2,d,d);}if(s>14&&sh==='dot')continue;ctx.font='900 '+(fs|0)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.ch,x,y);continue;}
   if(st===1&&sh==='smoke'){ctx.globalCompositeOperation='lighter';ctx.fillStyle=E.hc;const b=Math.max(3,s*.25);for(let k=0;k<5;k++){const ox=((k*37+p.x)%7-3)*b,oy=((k*53+p.y)%7-3)*b;ctx.fillRect(x+ox,y+oy,b,b);}continue;}
   if(st===2&&(sh==='icespk'||sh==='icecr')){}
   else if(st===2&&(sh==='dot'||sh==='star'||sh==='flake')&&s*1.4>14){const b=6,r=s*1.3,col=p.cols?p.cols[Math.min(p.cols.length-1,f*p.cols.length|0)]:p.c,a0=ctx.globalAlpha;ctx.fillStyle=col;const gx0=Math.round(x/b)*b,gy0=Math.round(y/b)*b;for(let yy=-r;yy<=r;yy+=b)for(let xx=-r;xx<=r;xx+=b){const d=Math.hypot(xx,yy);if(d>r)continue;ctx.globalAlpha=a0*Math.pow(1-d/r,1.4)*.9;ctx.fillRect(gx0+xx-b/2,gy0+yy-b/2,b,b);}ctx.globalAlpha=a0;continue;}
   else if(st===2&&sh!=='txt'&&sh!=='ring'&&sh!=='chev'&&sh!=='spike'){const b=Math.max(3,Math.round(s*(sh==='smoke'?.35:1.4)/3)*3);ctx.globalCompositeOperation=sh==='smoke'?'source-over':ctx.globalCompositeOperation;ctx.fillStyle=sh==='smoke'?'rgba(120,120,140,.8)':(p.cols?p.cols[Math.min(p.cols.length-1,f*p.cols.length|0)]:p.c);const gx=Math.round(x/b)*b,gy=Math.round(y/b)*b;if(sh==='smoke'){for(let k=0;k<4;k++)ctx.fillRect(gx+(k%2)*b,gy+(k>>1)*b,b,b);}else ctx.fillRect(gx-b/2,gy-b/2,b,b);continue;}
   if(st===2&&sh==='ring'){const b=4;ctx.fillStyle=p.c;for(let k=0;k<24;k++){const a=k/24*2*PI;ctx.fillRect(Math.round((x+Math.cos(a)*s)/b)*b,Math.round((y+Math.sin(a)*s)/b)*b,b,b);}continue;}
  }
  switch(p.sh){
   case 'dot':{const col=p.cols?p.cols[Math.min(p.cols.length-1,f*p.cols.length|0)]:p.c;const d=Math.max(2,s*4.2*(E.gs||1));if(p.ad)ctx.drawImage(gtex(col),x-d/2,y-d/2,d,d);else{ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.fill();}break;}
   case 'spark':{const x2=x-p.vx*.06*(E.tr||1),y2=y-p.vy*.06*(E.tr||1),g=ctx.createLinearGradient(x,y,x2,y2);g.addColorStop(0,'#ffffff');g.addColorStop(.3,p.c);g.addColorStop(1,'rgba(0,0,0,0)');ctx.strokeStyle=g;ctx.lineWidth=Math.max(1,s*(E.lw||1));ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();break;}
   case 'shard':ctx.save();ctx.translate(x,y);ctx.rotate(p.r);ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*.8,s*.7);ctx.lineTo(-s*.7,s*.5);ctx.closePath();ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#0007';ctx.stroke();ctx.globalAlpha*=.7;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*.8,s*.7);ctx.stroke();ctx.restore();break;
   case 'px':ctx.fillRect(x-s/2,y-s/2,s,s);break;
   case 'star':{ctx.save();if(p.ad){const d=s*3.2*(E.gs||1);ctx.drawImage(gtex(p.c),x-d/2,y-d/2,d,d);}ctx.translate(x,y);ctx.rotate(p.r);star(0,0,s,p.pt||4);ctx.fill();ctx.globalAlpha*=.8;ctx.fillStyle='#fff';star(0,0,s*.45,p.pt||4);ctx.fill();ctx.restore();break;}
   case 'ring':ctx.lineWidth=Math.max(.5,p.w*(1-f)*(E.lw||1));ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.stroke();break;
   case 'smoke':{const g=ctx.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,p.c);g.addColorStop(1,'rgba(40,40,50,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.fill();break;}
   case 'txt':ctx.font='900 '+(s|0)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.t,x,y);break;
   case 'chev':ctx.lineWidth=s*.35;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x-s,y+s*.5);ctx.lineTo(x,y-s*.4);ctx.lineTo(x+s,y+s*.5);ctx.stroke();break;
   case 'spike':{const g=cl(f/.12)*(f>.7?1-(f-.7)/.3:1),h=s*g;ctx.globalAlpha=cl(p.a*E.b*(f>.7?(1-f)/.3:1));ctx.fillStyle=p.c;ctx.beginPath();ctx.moveTo(x-s*.09,y);ctx.lineTo(x,y-h);ctx.lineTo(x+s*.09,y);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffffffb0';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-s*.03,y);ctx.lineTo(x,y-h);ctx.stroke();break;}
   case 'flake':{ctx.save();if(p.ad){const d=s*3*(E.gs||1);ctx.globalAlpha*=.5;ctx.drawImage(gtex(p.c),x-d/2,y-d/2,d,d);ctx.globalAlpha/=.5;}ctx.translate(x,y);ctx.rotate(p.r);ctx.strokeStyle=p.c;ctx.lineCap='round';ctx.lineWidth=Math.max(.8,s*.13);ctx.beginPath();for(let k=0;k<6;k++){const a=k*PI/3,ca=Math.cos(a),sa=Math.sin(a);ctx.moveTo(0,0);ctx.lineTo(ca*s,sa*s);for(const t of [.45,.72]){const bx=ca*s*t,by=sa*s*t,bl=s*(t<.5?.32:.22);for(const sg of [-1,1]){const b=a+sg*PI/4;ctx.moveTo(bx,by);ctx.lineTo(bx+Math.cos(b)*bl,by+Math.sin(b)*bl);}}}ctx.stroke();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(0,0,s*.12,0,7);ctx.fill();ctx.restore();break;}
   case 'icecr':{const gr=eo(p.l/.35),L=p.s*gr,w=p.s*.3;ctx.save();ctx.globalCompositeOperation='source-over';ctx.translate(x,y);ctx.rotate(p.r);
    ctx.fillStyle='rgba(190,240,255,.85)';ctx.beginPath();ctx.moveTo(-w/2,0);ctx.lineTo(-w/2,-L*.72);ctx.lineTo(0,-L);ctx.lineTo(0,0);ctx.closePath();ctx.fill();
    ctx.fillStyle='rgba(90,180,240,.85)';ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,-L*.72);ctx.lineTo(0,-L);ctx.lineTo(0,0);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(20,60,110,.8)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-w/2,0);ctx.lineTo(-w/2,-L*.72);ctx.lineTo(0,-L);ctx.lineTo(w/2,-L*.72);ctx.lineTo(w/2,0);ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(0,-L*.97);ctx.stroke();ctx.beginPath();ctx.moveTo(-w*.35,-L*.2);ctx.lineTo(-w*.35,-L*.6);ctx.stroke();ctx.restore();break;}
   case 'icespk':{const f0=p.l/p.m,gr=eo(p.l/.14),L=p.s*gr,w=p.s*.2,fa=f0>.7?(1-f0)/.3:1;ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=cl(fa*E.b);ctx.translate(x,y);ctx.rotate(p.r||0);
    let g=ctx.createLinearGradient(-w/2,0,0,-L);g.addColorStop(0,'rgba(170,225,255,.55)');g.addColorStop(.6,'rgba(220,245,255,.35)');g.addColorStop(1,'rgba(255,255,255,.75)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-w/2,0);ctx.lineTo(-w*.18,-L*.8);ctx.lineTo(0,-L);ctx.lineTo(0,0);ctx.closePath();ctx.fill();
    g=ctx.createLinearGradient(w/2,0,0,-L);g.addColorStop(0,'rgba(60,150,230,.5)');g.addColorStop(1,'rgba(150,210,255,.4)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w*.15,-L*.8);ctx.lineTo(0,-L);ctx.lineTo(0,0);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(235,250,255,.9)';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-w/2,0);ctx.lineTo(-w*.18,-L*.8);ctx.lineTo(0,-L);ctx.lineTo(w*.15,-L*.8);ctx.lineTo(w/2,0);ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(0,-L*.95);ctx.moveTo(-w*.25,-L*.25);ctx.lineTo(-w*.05,-L*.4);ctx.lineTo(-w*.2,-L*.55);ctx.moveTo(w*.2,-L*.15);ctx.lineTo(w*.05,-L*.3);ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,.35)';ctx.fillRect(-w*.32,-L*.7,w*.08,L*.45);
    if(gr>.95){ctx.globalCompositeOperation='lighter';const d=p.s*.22*(1+.3*Math.sin(p.l*20));ctx.drawImage(gtex('#ffffff'),-d/2,-L-d/2,d,d);}
    ctx.globalCompositeOperation='source-over';ctx.fillStyle='rgba(230,248,255,.5)';ctx.beginPath();ctx.ellipse(0,0,w*.9,w*.25,0,0,7);ctx.fill();ctx.restore();break;}
   case 'glyph':{const z=s*(E.ts||1);const col=p.cols?p.cols[Math.min(p.cols.length-1,f*p.cols.length|0)]:p.c;if(!p.dark&&R()<.06*(E.nz||1))p.t=gch();if(p.dark&&R()<.05){p.x+=rnd(-3,3)*E.k;}let aa=ctx.globalAlpha;if(R()<.08*(E.nz||1))aa*=.3;ctx.globalAlpha=aa;const gc=ctx.globalCompositeOperation;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=aa*.55;const d=z*2.3*(E.gs||1);ctx.drawImage(gtex(col),x-d/2,y-d/2,d,d);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=aa;ctx.font='900 '+(z|0)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';if(p.dark){ctx.lineWidth=Math.max(1.5,z*.12);ctx.strokeStyle=col;ctx.strokeText(p.t,x,y);ctx.fillStyle='#16041f';}else ctx.fillStyle=f<.12?'#ffffff':col;ctx.fillText(p.t,x,y);ctx.globalCompositeOperation=gc;break;}
   case 'bub':ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.stroke();ctx.globalAlpha*=.25;ctx.fill();ctx.globalAlpha*=3;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x-s*.35,y-s*.35,s*.22,0,7);ctx.fill();break;
   case 'drop':ctx.beginPath();ctx.moveTo(x,y-s*1.6);ctx.quadraticCurveTo(x+s,y,x,y+s*.9);ctx.quadraticCurveTo(x-s,y,x,y-s*1.6);ctx.fill();break;
  }}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}
function flash(x,y,s,m,col,del){add({x,y,s,m:m||.18,c:col||'#fff',grow:1.2,del:del||0});}
function ring(x,y,s,grow,m,col,w,del){add({sh:'ring',x,y,s,grow,m,c:col,w:w||5*E.k,del:del||0});}
function burst(x,y,n,v1,v2,o){for(let i=0;i<n;i++){const a=o&&o.a!=null?o.a+rnd(-(o.sp||PI),o.sp||PI):rnd(0,2*PI),v=rnd(v1,v2)*E.k;add(Object.assign({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,c:cr(),r:rnd(0,6),vr:rnd(-12,12)},o||{},{a:1}));}}
function STYLELINE(pts,w,col,a){const st=E.st,P=q=>[E.cx+q[0],E.cy+q[1]];ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.globalCompositeOperation='source-over';ctx.globalAlpha=cl(a);
 const path=(j)=>{ctx.beginPath();pts.forEach((q,i)=>{const r=P(q);i?ctx.lineTo(r[0]+rnd(-j,j),r[1]+rnd(-j,j)):ctx.moveTo(r[0]+rnd(-j,j),r[1]+rnd(-j,j));});};
 if(st===4){ctx.strokeStyle='#151515';ctx.lineWidth=w*1.7;path(0);ctx.stroke();ctx.globalAlpha=cl(a*.5);ctx.lineWidth=w*.6;path(2);ctx.stroke();}
 else if(st===5){ctx.strokeStyle='#000';ctx.lineWidth=w*2.4;path(0);ctx.stroke();ctx.strokeStyle=col;ctx.lineWidth=w*1.3;ctx.stroke();}
 else{ctx.strokeStyle=col;ctx.globalAlpha=cl(a*.7);for(let k=0;k<3;k++){ctx.lineWidth=1.4+w*.15;path(1.6);ctx.stroke();}}
 ctx.restore();return true;}
function glowLine(pts,w,col,a){const ly=LY('線條');w*=(E.lw||1)*ly.s;a*=ly.a;if(E.rec)pts.forEach((q,i)=>{if(i&&pts.length>1){const p0=pts[i-1];for(let k=0;k<=4;k++)E.rec.push({k:'線條',x:E.cx+p0[0]+(q[0]-p0[0])*k/4,y:E.cy+p0[1]+(q[1]-p0[1])*k/4});}});if(E.st>=4&&STYLELINE(pts,w,col,a))return;if(E.fl)a*=1-E.fl*R()*.9;ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';
 ctx.globalAlpha=cl(a*.45*E.b);ctx.strokeStyle=col;ctx.lineWidth=w*2.6*(E.gs||1);ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(E.cx+p[0],E.cy+p[1]):ctx.moveTo(E.cx+p[0],E.cy+p[1]));ctx.stroke();
 ctx.globalAlpha=cl(a*E.b);ctx.strokeStyle=E.core?col:'#fff';ctx.lineWidth=w*.8;ctx.stroke();if(E.selK==='線條'&&E.freeze){ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.9;ctx.setLineDash([4,4]);ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();}ctx.restore();}
function bolt(x1,y1,x2,y2,seg,j){const pts=[[x1,y1]];for(let i=1;i<seg;i++){const f=i/seg;pts.push([x1+(x2-x1)*f+rnd(-j,j),y1+(y2-y1)*f+rnd(-j,j)]);}pts.push([x2,y2]);return pts;}
const RUNE=['☥','Ψ','Ω','⍟','✶','◈','☥','⌖','Ϟ','Ж'];
function curseRise(n,a0){const [c1,c2]=ncol();for(let i=0;i<n;i++){add(gly({dark:1,t:RUNE[R()*RUNE.length|0],x:rnd(-.28,.28)*S,y:rnd(-.05,.32)*S,vy:-rnd(28,60)*E.k,vx:rnd(-8,8),sway:rnd(12,26),sf:rnd(1.5,3),sd:rnd(0,6),s:rnd(12,20)*E.k,grow:.25,m:rnd(1.1,1.8),del:rnd(0,a0||0),fin:.25,ft:.45,cols:[c1,c1,c2]}));if(R()<.6)add({sh:'smoke',x:rnd(-.25,.25)*S,y:rnd(0,.3)*S,vy:-rnd(20,40),vx:rnd(-10,10),s:rnd(14,24)*E.k,grow:1.1,m:rnd(1,1.5),del:rnd(0,a0||0),c:'rgba(55,10,80,.55)',ad:false,ft:.5});}}

const NC={fire:['#ff4a2e','#ffb35c'],ice:['#5fd0ff','#e6fbff'],poison:['#5dff6a','#c8ff9a'],thunder:['#ffe94d','#ffffff'],curse:['#b45cff','#ff5cd0'],hack:['#39ff6a','#d6ffd6'],gold:['#ffd24a','#fff4c0'],cyan:['#4af0ff','#e0ffff'],white:['#cfe9ff','#ffffff']};
const GL='01{}<>/#=;$&*[]!?%0110xA3F9C';const gch=()=>GL[R()*GL.length|0];
function ncol(){const k=E.col==='rainbow'?'hack':E.col;return NC[k]||[COL[k][1],COL[k][0]];}
function gly(o){const p=Object.assign({sh:'glyph',t:gch()},o);if(p.x!=null&&!p.jump)p.x*=(E.sw||1);return p;}
function Ihit(sec){return sec<.025?sec/.025:sec<.25?1-.3*(sec-.025)/.225:Math.max(0,.7*Math.exp(-(sec-.25)*14));}
function kdt(sec){const d=E.data;const dt=d.ls==null?0:Math.max(0,sec-d.ls);d.ls=sec;return Math.min(.05,dt);}
function kGl(dt){const d=E.data,G=E.nz;if(d.gT==null)d.gT=0;d.gT-=dt;if(d.gT<=-(.35+R()*.6)/G)d.gT=.06+R()*.12*G;return d.gT>0?1:0;}
function nzBody(T,I,kind,sec,tintA,alphaK){T.hide=true;const G=E.nz,[c1,c2]=ncol();E.under.push(()=>{const sp=SPR[E.sk];if(!sp)return;const n=kind==='雷'?8:5,h=S/n,sh=sp.height/n;let al=alphaK||1;if(kind==='詛咒')al*=1-.45*I;
  ctx.save();ctx.globalAlpha=cl(al);for(let i=0;i<n;i++){let off=I>0.02?(R()-.5)*(kind==='雷'?26:12)*G*I*E.k:0;if(kind==='詛咒')off+=Math.sin(sec*6+i*1.3)*5*G*Math.max(I,.3);ctx.drawImage(sp,0,i*sh,sp.width,sh,E.cx-S/2+off,E.cy-S/2+i*h,S,h+.5);}ctx.restore();
  ctx.save();ctx.globalCompositeOperation='lighter';if(tintA)drawSpr(E.sk,0,0,{tint:c1,tA:1,a:tintA*E.b});if(I>.02){const o=5*G*I*E.k;drawSpr(E.sk,-o,0,{tint:c1,tA:1,a:.45*Math.min(1,G)*I*E.b});drawSpr(E.sk,o,1,{tint:c2,tA:1,a:.27*Math.min(1,G)*I*E.b});}ctx.restore();
  if(I>.02&&LOAD>.6){const W2=sp.width;tx.clearRect(0,0,tc.width,tc.height);tx.globalCompositeOperation='source-over';tx.drawImage(sp,0,0);tx.globalCompositeOperation='source-atop';tx.fillStyle=c1;const st=Math.max(2,W2/90);for(let y=(sec*40)%(st*2);y<W2;y+=st*2)tx.fillRect(0,y,W2,st*.6);tx.globalCompositeOperation='source-over';ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=cl(.5*Math.min(1,G)*I*E.b);ctx.drawImage(tc,0,0,W2,W2,E.cx-S/2,E.cy-S/2,S,S);ctx.restore();
   if(R()<.5*I){ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=c1;ctx.globalAlpha=cl(.4*I*E.b);ctx.fillRect(E.cx-S*.48,E.cy+rnd(-.4,.4)*S,S*.96,2+R()*3*G);ctx.restore();}}});}
function iceInit(){const cr=[];for(let i=0;i<3;i++)cr.push({x:(-.22+i*.22)*S+rnd(-8,8),y:(i%2?.12:-.12)*S+rnd(-8,8),j:R(),br:.5+R()*.12});E.data.cr=cr;E.data.dots=[];for(let i=0;i<18;i++)E.data.dots.push({x:rnd(-.36,.36)*S,y:rnd(-.36,.36)*S,j:R()});E.data.sh=false;}
function iceDraw(sec,keep){const d=E.data,[c1,c2]=ncol(),G=E.nz;if(!d.cr)return;const brk=d.cr[0].br;if(sec>brk&&!d.sh&&!E.freeze){d.sh=true;d.cr.forEach(q=>{for(let k=0;k<N(7*G);k++){const a=rnd(0,2*PI),v=rnd(80,200)*E.k;add(gly({x:q.x,y:q.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,g:420,s:rnd(8,13)*E.k,m:rnd(.4,.7),cols:['#ffffff',c2,c1]}));}flash(q.x,q.y,16*E.k,.18,'#ffffff');});for(let k=0;k<N(6);k++)add({sh:'flake',x:rnd(-.3,.3)*S,y:rnd(-.3,.3)*S,vy:rnd(-30,30),vx:rnd(-50,50),vr:3,s:rnd(3,6)*E.k,m:.6,c:'#fff'});}
 E.over.push(()=>{const gr=eo(sec/.14);ctx.save();ctx.font='900 '+(10*E.k*(E.ts||1)|0)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  d.cr.forEach(q=>{if(sec>q.br)return;ctx.save();ctx.translate(E.cx+q.x,E.cy+q.y);ctx.rotate(q.j*1.2);const a=cl(gr);for(let k=0;k<6;k++){ctx.save();ctx.rotate(k*PI/3);for(let r=1;r<=3;r++){const yy=-r*8*E.k*gr;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=cl(a*.55*E.b);const dd=14*E.k;ctx.drawImage(gtex(c1),-dd/2,yy-dd/2,dd,dd);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=cl(a*E.b);ctx.fillStyle=r==3?'#ffffff':(r==2?c2:c1);ctx.fillText(GL[(k*3+r+(q.j*20|0))%GL.length],0,yy);}ctx.fillStyle=c1;ctx.fillText('/',5*E.k,-14*E.k*gr);ctx.restore();}ctx.globalAlpha=cl(a*E.b);ctx.fillStyle='#ffffff';ctx.fillText('*',0,0);ctx.restore();});
  if(sec<brk+.1){d.dots.forEach(q=>{const r=(1.2+1.6*Math.abs(Math.sin(sec*7+q.j*9)))*E.k;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=cl(.85*gr*E.b);const dd=r*7;ctx.drawImage(gtex(c1),E.cx+q.x-dd/2,E.cy+q.y-dd/2,dd,dd);ctx.fillStyle='#ffffff';ctx.fillRect(E.cx+q.x-r*2.2,E.cy+q.y-.5,r*4.4,1);ctx.fillRect(E.cx+q.x-.5,E.cy+q.y-r*2.2,1,r*4.4);});}
  ctx.restore();});}
function puddle(sec,dur){const [c1,c2]=ncol();if(sec<.35)return;E.over.push(()=>{const a=cl((sec-.35)/.2)*cl((dur-sec)/.35);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=cl(.35*a*E.b);ctx.fillStyle=c1;ctx.beginPath();ctx.ellipse(E.cx,E.cy+S*.45,S*.28*E.k*(E.sw||1),S*.05*E.k,0,0,7);ctx.fill();ctx.globalAlpha=cl(a*E.b);ctx.font='900 '+(9*E.k*(E.ts||1)|0)+'px monospace';ctx.textAlign='center';for(let i=0;i<9;i++){const x=E.cx+(i-4)*S*.055*E.k*(E.sw||1),y=E.cy+S*.45+((i*37)%5-2)*1.5;ctx.fillStyle=i%3?c1:c2;ctx.fillText(GL[(i*5+(sec*10|0))%GL.length],x,y);}ctx.restore();});}
function darkVeil(T,a){if(a<=0)return;E.under.push(()=>{ctx.save();ctx.globalCompositeOperation='source-over';drawSpr(E.sk,0,0,{tint:'#2a0638',tA:1,a:cl(a)*E.b});ctx.restore();});}
  const LIST = [
 {n:'閃一下・火',c:'fire',d:.9,i:()=>{const G=E.nz;for(let i=0;i<N(14*G);i++)add(gly({x:rnd(-.3,.3)*S,y:rnd(-.15,.3)*S,vy:-rnd(90,190)*E.k,vx:rnd(-25,25),sway:rnd(10,30),sf:rnd(3,6),sd:rnd(0,6),s:rnd(10,19)*E.k,m:rnd(.45,.85),del:rnd(0,.12),cols:['#ffffff','#ffd27a',NC.fire[0],NC.fire[0]]}));for(let i=0;i<N(8);i++)add({x:rnd(-.25,.25)*S,y:rnd(0,.3)*S,vy:-rnd(80,160)*E.k,vx:rnd(-30,30),s:rnd(1.5,3)*E.k,m:rnd(.3,.6),cols:['#ffffff','#ffd27a','#ff4a2e']});},f:(t,T)=>{const sec=t*.9;nzBody(T,Ihit(sec),'火',sec);}},
 {n:'閃一下・冰',c:'ice',d:1.15,i:()=>{iceInit();},f:(t,T)=>{const sec=t*1.15;nzBody(T,Ihit(sec)*.6,'冰',sec,sec<.75?.45*cl((.75-sec)/.2):0);iceDraw(sec,false);}},
 {n:'閃一下・毒',c:'poison',d:1.4,i:()=>{const G=E.nz;for(let i=0;i<N(11*G);i++)add(gly({x:rnd(-.25,.25)*S,y:rnd(-.38,-.18)*S,vy:rnd(0,30),g:rnd(300,420)*E.k,floor:S*.44,s:rnd(10,16)*E.k,m:rnd(1,1.3),del:rnd(0,.25),ft:.3,cols:['#ffffff',NC.poison[1],NC.poison[0],NC.poison[0]]}));},f:(t,T)=>{const sec=t*1.4;nzBody(T,Ihit(sec),'毒',sec);puddle(sec,1.4);}},
 {n:'閃一下・雷',c:'thunder',d:.75,i:()=>{const G=E.nz;for(let i=0;i<N(12*G);i++)add(gly({jump:1,x:rnd(-.32,.32)*S,y:rnd(-.3,.35)*S,s:rnd(10,18)*E.k,m:rnd(.25,.45),del:rnd(0,.08),cols:['#ffffff',NC.thunder[1],NC.thunder[0]]}));},f:(t,T)=>{const sec=t*.75,I=Ihit(sec);nzBody(T,I,'雷',sec);if(I>.3&&!E.freeze)E.over.push(()=>{for(let k=0;k<2;k++){const x=rnd(-.3,.3)*S,y=rnd(-.3,.3)*S;glowLine(bolt(x,y,x+rnd(-40,40),y+rnd(-30,30),4,6*E.k),1.6*E.k,NC.thunder[0],I);}});}},
 {n:'閃一下・詛咒',c:'curse',d:1.4,i:()=>{curseRise(N(9*E.nz/1.7*1.5),.25);},f:(t,T)=>{const sec=t*1.4,I=Ihit(sec);nzBody(T,I,'詛咒',sec,0,1-.25*cl(1-sec/1.2));darkVeil(T,.35*cl(1-(sec-.3)/1.1));}},
 {n:'纏著・火',c:'fire',d:3,cont:1,f:(t,T)=>{const sec=t*3,dt=kdt(sec),G=E.nz;nzBody(T,kGl(dt)*.75,'火',sec);if(!E.freeze&&R()<26*G*dt*E.n){const n=1+(R()<.5);for(let j=0;j<n;j++)add(gly({x:rnd(-.25,.25)*S,y:rnd(-.1,.3)*S,vy:-rnd(70,150)*E.k,vx:rnd(-20,20),sway:rnd(10,25),sf:rnd(3,6),sd:rnd(0,6),s:rnd(9,17)*E.k,m:rnd(.6,1.1),cols:['#ffffff','#ffd27a',NC.fire[0],NC.fire[0]]}));}}},
 {n:'纏著・冰',c:'ice',d:3,cont:1,i:()=>{iceInit();},f:(t,T)=>{const sec=t*3,dt=kdt(sec),cyc=sec%1.5;if(cyc<dt*1.5&&!E.freeze&&sec>.1)iceInit();nzBody(T,kGl(dt)*.45,'冰',sec,.38);iceDraw(cyc,true);}},
 {n:'纏著・毒',c:'poison',d:3,cont:1,f:(t,T)=>{const sec=t*3,dt=kdt(sec),G=E.nz;nzBody(T,kGl(dt)*.7,'毒',sec);if(!E.freeze&&R()<14*G*dt*E.n)add(gly({x:rnd(-.25,.25)*S,y:rnd(-.38,-.18)*S,vy:10,g:rnd(220,300)*E.k,floor:S*.44,s:rnd(9,15)*E.k,m:rnd(1.3,1.7),ft:.3,cols:['#ffffff',NC.poison[1],NC.poison[0],NC.poison[0]]}));}},
 {n:'纏著・雷',c:'thunder',d:3,cont:1,f:(t,T)=>{const sec=t*3,dt=kdt(sec),G=E.nz,I=kGl(dt);nzBody(T,I,'雷',sec);if(!E.freeze&&R()<18*G*dt*E.n)add(gly({jump:1,x:rnd(-.32,.32)*S,y:rnd(-.3,.35)*S,s:rnd(10,17)*E.k,m:.35,cols:['#ffffff',NC.thunder[1],NC.thunder[0]]}));if(I>.3)E.over.push(()=>{const x=rnd(-.3,.3)*S,y=rnd(-.3,.3)*S;glowLine(bolt(x,y,x+rnd(-40,40),y+rnd(-30,30),4,6*E.k),1.5*E.k,NC.thunder[0],.9);});}},
 {n:'纏著・詛咒',c:'curse',d:3,cont:1,f:(t,T)=>{const sec=t*3,dt=kdt(sec),G=E.nz;nzBody(T,kGl(dt)*.8,'詛咒',sec,0,.78+.14*Math.sin(sec*3));darkVeil(T,.28+.08*Math.sin(sec*2.2));if(!E.freeze&&R()<8*G*dt*E.n)curseRise(1,0);}},
  ];
  /* ---------- 搬過來的到這裡 ---------- */

  // 怪的圖做成正方形（跟特效庫一樣，圖置中），每種圖、每種大小只做一次
  const sprCache = new Map();
  function sprOf(im, s) {
    const res = Math.max(48, Math.min(320, Math.round(s * 2 / 8) * 8));
    const key = (im.src || '') + '|' + res;
    let cv = sprCache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = cv.height = res;
    const g = cv.getContext('2d');
    const r = Math.min(res / im.naturalWidth, res / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
    g.drawImage(im, (res - w) / 2, (res - h) / 2, w, h);
    if (sprCache.size > 120) sprCache.clear();
    sprCache.set(key, cv);
    return cv;
  }
  // 一個正在播的特效
  function mk(idx, cont) {
    const ef = LIST[idx], C = Object.assign({ ts: 1, sw: 1, ox: 0, oy: -0.12, nz: 1.7, k: 1, s: 1, n: 1, b: 1, lw: 1, gs: 1, fl: 0, tr: 1, sk: 1, core: 0, st: 0, col: ef.c }, PICKS[idx] || {});
    return { idx, ef, C, cont, t: 0, done: false, end: false, lt: null, st: 1, E: { P: [], data: {}, cx: 0, cy: 0, sk: 'm', under: [], over: [] } };
  }
  function setE(z, run) {
    const C = run.C, e = run.E, sf = run.st || 1;
    const lite = run.cont && (run.idx === 6 || run.idx === 9) ? P.light : 1; // 冰、詛咒纏著淡一點
    e.ts = (C.ts == null ? 1 : C.ts) * sf; e.sw = C.sw == null ? 1 : C.sw; e.ox = C.ox || 0; e.oy = C.oy || 0; e.nz = C.nz == null ? 1.7 : C.nz;
    e.lay = C.lay || {}; e.k = C.k * z.kk; e.n = C.n * P.nK * lite * sf; e.b = C.b * lite; e.lw = C.lw; e.gs = C.gs; e.fl = C.fl; e.tr = C.tr;
    e.core = C.core; e.col = C.col; e.st = 0; e.hc = COL[C.col][1]; e.sp = C.s * sf; e.freeze = false;
    E = e; S = z.S; ctx = z.ctx;
  }
  let contUsed = 0;
  // 工單27 自動減量：LOAD＝現在用幾成（1＝全開）；看場上怪的數量和實際幀數
  let LOAD = 1, FPSK = 1, lastT = 0, avgDt = 1 / 60;
  const cap = n => Math.max(2, Math.round(n * LOAD));
  function nHit() { let n = 0; for (const r of LIVE) if (!r.cont && !r.done) n++; return n; }
  const LIVE = new Set();
  FXLIB.noise = {
    P, PICKS, LIST,
    // 每畫一幀戰場呼叫一次（重算這一幀還能幾隻播纏著；nMon＝場上幾隻怪，給自動減量用）
    tick(nMon) {
      contUsed = 0;
      const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000, dt = lastT ? Math.min(0.2, now - lastT) : 1 / 60;
      lastT = now; avgDt += (dt - avgDt) * 0.1;
      if (!P.auto) { LOAD = 1; return; }
      if (avgDt > 1 / P.fps) FPSK = Math.max(P.minK, FPSK * 0.98); else FPSK = Math.min(1, FPSK + 0.01);
      const many = nMon > P.manyN ? P.manyN / nMon : 1;
      LOAD = Math.max(P.minK, Math.min(FPSK, many));
    },
    load() { return LOAD; },
    // 被屬性打到：開始「閃一下」
    hit(m, el) {
      if (!P.on || !P.hitOn || !(el in IDX)) return false;
      const z = m._nz || (m._nz = { hit: null, cont: {} });
      if (z.hit && !z.hit.done && z.hit.t < P.again) return true;
      if (!z.hit && nHit() >= cap(P.maxHit)) return false;
      if (z.hit) LIVE.delete(z.hit);
      z.hit = mk(IDX[el], false); z.hit.fresh = true; LIVE.add(z.hit);
      return true;
    },
    // 這一幀要播哪些（st＝身上的狀態，stacks＝疊幾層）
    prep(c, m, st, t, im, dw, dh, stacks) {
      const z = m._nz || (m._nz = { hit: null, cont: {} });
      z.ctx = c; z.S = Math.max(dw, dh); z.kk = Math.max(P.kMin, z.S / P.refS);
      z.spr = im ? sprOf(im, z.S) : null; SPR.m = z.spr;
      const want = {};
      if (P.on && P.contOn) {
        const ks = st.filter(k => k !== 'bolt');
        if (ks.length && contUsed < cap(P.maxCont)) { contUsed++; for (const k of ks) want[k] = 1; }
      }
      for (const k in z.cont) { const r = z.cont[k]; if (!want[k] && !r.end) r.end = true; }
      for (const k in want) {
        let r = z.cont[k];
        if (!r || r.end) { if (r) LIVE.delete(r); r = z.cont[k] = mk(IDX[k] + 5, true); r.fresh = true; LIVE.add(r); }
        r.st = Math.min(P.stackMax, 1 + P.stackK * Math.max(0, ((stacks && stacks[k]) || 1) - 1));
      }
      // 跑一幀
      const runs = [];
      if (z.hit) runs.push(z.hit);
      for (const k in z.cont) runs.push(z.cont[k]);
      z.owner = null;
      for (const r of runs) {
        const dt = r.lt == null ? 0 : Math.max(0, Math.min(0.05, t - r.lt)); r.lt = t; r.dt = dt;
        setE(z, r);
        const T = { x: 0, y: 0, s: 1, sx: 1, sy: 1, rot: 0, a: 1, tint: null, tA: 0, hide: false };
        E.under = []; E.over = [];
        if (!r.done && !r.end) {
          if (r.fresh) { r.fresh = false; if (r.ef.i) r.ef.i(); }
          r.t += dt * E.sp / r.ef.d; const tt = Math.min(1, r.t); r.ef.f(tt, T);
          if (r.t >= 1) { if (r.cont) { r.t = 0; E.data.ls = null; } else r.done = true; }
          if (!z.owner && T.hide) z.owner = r;
        }
      }
      // 播完、粒子也都消失：丟掉
      if (z.hit && z.hit.done && !z.hit.E.P.length) { LIVE.delete(z.hit); z.hit = null; }
      for (const k in z.cont) { const r = z.cont[k]; if (r.end && !r.E.P.length) { LIVE.delete(r); delete z.cont[k]; } }
      z.runs = runs;
      return z;
    },
    // 身體（在怪的座標裡：腳底中心在 0,0）；有特效在播就由特效畫身體（雜訊切片），回傳 true
    body(c, z, im, dw, dh) {
      if (!z || !z.owner || !z.spr) return false;
      const r = z.owner;
      setE(z, r); ctx = c; SPR.m = z.spr; E.cx = 0; E.cy = -dh / 2;
      E.under.forEach(f => f());
      return true;
    },
    // 粒子、字、冰晶（畫面座標，cx,cy＝怪的中心）
    parts(c, z, cx, cy) {
      if (!z || !z.runs) return;
      for (const r of z.runs) {
        setE(z, r); ctx = c; SPR.m = z.spr; E.cx = cx; E.cy = cy;
        ctx.save(); ctx.translate((E.ox || 0) * S, (E.oy || 0) * S);
        stepP(r.dt * (E.sp || 1));
        E.over.forEach(f => f());
        ctx.restore();
      }
    },
    // 給 fxlib.html 面板：清掉
    clear(m) { if (m && m._nz) { for (const k in m._nz.cont) LIVE.delete(m._nz.cont[k]); if (m._nz.hit) LIVE.delete(m._nz.hit); m._nz = null; } },
  };
})(typeof window !== 'undefined' ? window : globalThis);
