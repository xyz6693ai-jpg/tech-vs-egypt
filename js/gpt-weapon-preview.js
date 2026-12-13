// GPT weapon-combat preview. Only presentation of the existing mortar item.
// Its original ID, combat logic, save, shape and progression are unchanged.
'use strict';
(function () {
  const d=ITEMS.mortar;
  d.name='裂解魔方'; d.short='魔方'; d.style='資料爆破';
  d.note='投射裂解魔方，落地爆炸，傷害範圍內的敵人。';
  const oldArt=drawItemArt;
  function face(c, points, fill, stroke='#17202a', width=2) {
    c.beginPath(); c.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++) c.lineTo(points[i][0],points[i][1]);
    c.closePath(); c.fillStyle=fill; c.fill(); c.strokeStyle=stroke; c.lineWidth=width; c.lineJoin='round'; c.stroke();
  }
  function cube(c,x,y,s,tier,energy) {
    const t=Math.max(1,Math.min(5,tier||1));
    c.save(); c.translate(x,y); c.scale(s,s);
    const g=t>=4, top=g?'#f8d582':'#e3edf5', left=g?'#bd862d':'#8198a9', right=g?'#8a591d':'#4c667c';
    face(c,[[-18,-8],[0,-18],[18,-8],[0,2]],top);
    face(c,[[-18,-8],[0,2],[0,21],[-18,11]],left);
    face(c,[[0,2],[18,-8],[18,11],[0,21]],right);
    face(c,[[-12,-7],[0,-14],[12,-7],[0,0]],t>=3?'#1b405d':'#526d80','#263442',1.4);
    face(c,[[-7,-7],[0,-11],[7,-7],[0,-3]],energy,'#ddfbff',0.8);
    face(c,[[-13,-3],[-5,1],[-5,10],[-13,6]],energy,'#263442',1.2);
    face(c,[[5,1],[13,-3],[13,6],[5,10]],energy,'#263442',1.2);
    if(t>=2){ c.strokeStyle=energy;c.lineWidth=1.2;c.beginPath();c.moveTo(-15,9);c.lineTo(-3,16);c.moveTo(3,16);c.lineTo(15,9);c.stroke(); }
    if(t>=3){c.strokeStyle=g?'#ffe7a2':'#d5ecf7';c.lineWidth=1.6;c.beginPath();c.moveTo(-17,-8);c.lineTo(0,-17);c.lineTo(17,-8);c.stroke();}
    if(t===5){face(c,[[-4,-20],[0,-24],[4,-20],[0,-16]],'#ffe4a0','#623f18',1.2);}
    c.restore();
  }
  drawItemArt=function(c,item,x,y,u,outlineOn){
    if(item.id!=='mortar') return oldArt(c,item,x,y,u,outlineOn);
    const rot=item.rot||0, W=rot%2?d.h:d.w, H=rot%2?d.w:d.h;
    c.save(); c.translate(x+W*u/2,y+H*u/2); c.rotate(rot*Math.PI/2);
    cube(c,0,0,Math.min(d.w,d.h)*u/54,item.tier,'#65e8f5'); c.restore();
    return true;
  };
  const fx=FXLIB.mortar, oldBoom=fx.drawBoom;
  fx.drawShell=function(c,x0,y0,x1,y1,f,p=fx.P){
    c.save();
    for(let j=1;j<=3;j++){
      const q=Math.max(0,f-j*p.trailGap), v=fx.at(x0,y0,x1,y1,q,p.arc);
      c.globalAlpha=.45*(1-j/4); c.fillStyle=p.trailCol;
      const z=p.shellR*(1-j*.13); c.fillRect(v[0]-z/2,v[1]-z/2,z,z);
    }
    const v=fx.at(x0,y0,x1,y1,f,p.arc);c.globalAlpha=1;
    cube(c,v[0],v[1],p.shellR/13,1,p.shellCol);
    c.restore();
  };
  fx.drawBoom=function(c,x,y,r,a,p=fx.P){
    oldBoom(c,x,y,r,a,p);
    if(a>=1)return;
    c.save();c.globalAlpha=(1-a)*.9;c.fillStyle=p.boomCol;
    for(let i=0;i<12;i++){
      const ang=i*Math.PI/6, rad=r*(.18+.72*a), sz=Math.max(1.5,6*(1-a));
      c.save();c.translate(x+Math.cos(ang)*rad,y-8+Math.sin(ang)*rad*.55);c.rotate(ang+a*2);
      c.fillRect(-sz/2,-sz/2,sz,sz);c.restore();
    }
    c.restore();
  };
})();