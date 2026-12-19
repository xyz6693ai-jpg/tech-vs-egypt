// 特效庫｜場景｜火把火焰（美術單04 第四、五項；工單27 換掉舊的「科技火把」）
// drawFlame／flamePath／drawTorchHolder 原樣搬自 tools/fx-library.html（fx-library 分支），沒改。
// 位置照美術單04 報告第五項（比例：x＝從左算／圖寬，y＝火焰底部／圖高，h＝火焰高／圖高；原圖 1152×768）
// 疊在背景畫的火上面；bg1 走廊只換近的 4 支，遠的照原圖。bg2 紫火、bg5 青火；bg3、bg4 沒有火把。
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const PI = Math.PI, R = Math.random, cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
function shade(hex,f){let h=hex.replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');let r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16);if(f<0){r*=1+f;g*=1+f;b*=1+f;}else{r+=(255-r)*f;g+=(255-g)*f;b+=(255-b)*f;}return 'rgb('+(r|0)+','+(g|0)+','+(b|0)+')';}
function fnoise(t,a){return Math.sin(t*1.7+a)*.5+Math.sin(t*3.1+a*1.9)*.3+Math.sin(t*5.3+a*2.7)*.2;}
function flamePath(g,x,y,h,w,t,seed,lean){lean=lean||0;const N=12,L=[],Rr=[];const tipX=fnoise(t*2.2,seed)*h*.16;for(let i=0;i<=N;i++){const u=i/N;const prof=u<.32?Math.pow(Math.sin(u/.32*PI/2),.65):Math.pow(Math.cos((u-.32)/.68*PI/2),1.15);const ww=w*prof*(1+.06*fnoise(t*4,seed+u*3));const sway=(fnoise(t*2.6,seed+u*2.4)*h*.10+tipX*u)*Math.pow(u,1.5)+lean*h*Math.pow(u,1.8);const yy=y-u*h;L.push([x+sway-ww,yy]);Rr.push([x+sway+ww,yy]);}
 g.beginPath();g.moveTo(L[0][0],L[0][1]);for(let i=1;i<=N;i++){const p=L[i-1],q=L[i];g.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}const tip=[(L[N][0]+Rr[N][0])/2,y-h*1.04];g.quadraticCurveTo(L[N][0],L[N][1],tip[0],tip[1]);g.quadraticCurveTo(Rr[N][0],Rr[N][1],(Rr[N][0]+Rr[N-1][0])/2,(Rr[N][1]+Rr[N-1][1])/2);for(let i=N-1;i>=1;i--){const p=Rr[i],q=Rr[i-1];g.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}g.quadraticCurveTo(Rr[0][0],Rr[0][1]+w*.25,x,y+w*.32);g.quadraticCurveTo(L[0][0],L[0][1]+w*.25,L[0][0],L[0][1]);g.closePath();}
function drawFlame(g,x,y,h,t,pal,bright,glow){const pulse=1+.06*Math.sin(t*7.3)+.03*Math.sin(t*12.9);const H=h*pulse,W=h*.30;const fl=.88+.12*(fnoise(t*6,4)*.5+.5);bright=(bright||1)*fl;
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha=cl(.42*bright*(glow||1));const gr=g.createRadialGradient(x,y-H*.4,0,x,y-H*.4,H*1.25*(glow||1));gr.addColorStop(0,pal[1]);gr.addColorStop(.45,shade(pal[2],-.2));gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y-H*.4,H*1.25*(glow||1),0,7);g.fill();g.restore();
 g.save();
 [[-1,.62,.62,1.3],[1,.55,.58,2.1],[-1,.36,.4,3.7],[1,.32,.38,4.4]].forEach(([sd,hh,ww,sdd],ii)=>{const lx=x+sd*W*(ii<2?.42:.7),ly=y-H*(ii<2?.12:.04);const hv=H*hh*(1+.28*fnoise(t*3.2,sdd));g.fillStyle=shade(pal[2],-.18);flamePath(g,lx,ly,hv,W*ww*.62,t*1.25,sdd,sd*.22);g.fill();g.strokeStyle='rgba(60,12,0,.5)';g.lineWidth=Math.max(1,h*.018);g.stroke();if(ii<2){g.fillStyle=pal[1];flamePath(g,lx,ly-H*.02,hv*.7,W*ww*.38,t*1.25,sdd,sd*.22);g.fill();}});
 g.fillStyle=shade(pal[2],-.18);flamePath(g,x,y,H,W,t,0.3);g.fill();g.strokeStyle='rgba(60,12,0,.55)';g.lineWidth=Math.max(1,h*.022);g.stroke();
 g.fillStyle=pal[1];flamePath(g,x,y-H*.02,H*.82,W*.78,t,0.9);g.fill();
 g.fillStyle=pal[0];flamePath(g,x,y-H*.03,H*.6,W*.56,t,1.7);g.fill();
 g.globalAlpha=cl(.9*bright);g.fillStyle=shade(pal[0],.55);flamePath(g,x,y-H*.03,H*.36,W*.34,t,2.6);g.fill();
 g.restore();}
function drawTorchHolder(g,x,y,s){g.save();g.lineJoin='round';g.lineWidth=Math.max(1.5,s*.05);g.strokeStyle='#2a1506';const cup=(fill)=>{g.fillStyle=fill;g.beginPath();g.moveTo(x-s*.55,y);g.lineTo(x+s*.55,y);g.lineTo(x+s*.32,y+s*.42);g.lineTo(x-s*.32,y+s*.42);g.closePath();g.fill();g.stroke();};
 g.fillStyle='#8a5a1e';g.beginPath();g.moveTo(x-s*.12,y+s*.4);g.lineTo(x+s*.12,y+s*.4);g.lineTo(x+s*.08,y+s*1.25);g.lineTo(x-s*.08,y+s*1.25);g.closePath();g.fill();g.stroke();
 cup('#d9a23a');g.fillStyle='#ffe08a';g.fillRect(x-s*.5,y+s*.04,s*1.0,s*.08);g.beginPath();g.ellipse(x,y,s*.55,s*.12,0,0,7);g.fillStyle='#5a2a0a';g.fill();g.stroke();g.restore();}
  const P = {
    on: true,
    size: 1,        // 火焰大小（1＝跟背景畫的一樣高）
    bright: 1,      // 亮度
    glow: 1,        // 後面暖光多大
    sparkN: 3,      // 每支每秒飄幾顆火星
    pal: {          // 顏色（亮芯、主色、外圈）
      fire: ['#ffd23a', '#ff8a1f', '#e8420e'],
      purple: ['#f0c8ff', '#c264ff', '#7a2cff'],
      cyan: ['#e0ffff', '#4af0ff', '#00b8d4'],
    },
    spots: {
      bg1: [['fire', 0.125, 0.328, 0.094], ['fire', 0.477, 0.331, 0.099], ['fire', 0.971, 0.328, 0.081],
            ['fire', 0.641, 0.443, 0.055], ['fire', 0.852, 0.443, 0.055], ['fire', 0.697, 0.482, 0.033], ['fire', 0.832, 0.484, 0.033]],
      bg2: [['purple', 0.470, 0.504, 0.09], ['purple', 0.896, 0.502, 0.09]],
      bg5: [['cyan', 0.449, 0.495, 0.07], ['cyan', 0.859, 0.495, 0.07]],
    },
  };
  const sparks = [];
  let lastT = null;
  FXLIB.torch = {
    P, drawFlame, flamePath, drawTorchHolder,
    // map(rx, ry) → 戰場座標 [x, y]；k＝圖高 1 對應幾像素
    draw(g, t, bgName, map, k) {
      if (!P.on) return;
      const L = P.spots[bgName];
      const dt = lastT == null ? 0 : Math.max(0, Math.min(0.05, t - lastT)); lastT = t;
      if (!L) { sparks.length = 0; return; }
      L.forEach(([pk, rx, ry, rh], i) => {
        const [x, y] = map(rx, ry), h = rh * k * P.size, pal = P.pal[pk] || P.pal.fire;
        drawFlame(g, x, y, h, t + i * 1.37, pal, P.bright, P.glow);
        if (h > 14 && R() < P.sparkN * dt) sparks.push({ x: x + (R() - 0.5) * h * 0.2, y: y - h * (0.4 + R() * 0.4), vy: -(20 + R() * 30), sw: 6 + R() * 10, ph: R() * 6, l: 0, m: 0.7 + R() * 0.7, s: 0.8 + R() * 1.2, c: pal });
      });
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]; p.l += dt; p.y += p.vy * dt; p.x += Math.cos(p.l * 4 + p.ph) * p.sw * dt;
        if (p.l >= p.m) { sparks.splice(i, 1); continue; }
        const f = p.l / p.m; g.globalAlpha = 1 - f; g.fillStyle = f < 0.3 ? '#ffffff' : p.c[0];
        g.beginPath(); g.arc(p.x, p.y, p.s * (1 - f * 0.7), 0, 7); g.fill();
      }
      g.restore();
      if (sparks.length > 60) sparks.splice(0, sparks.length - 60);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
