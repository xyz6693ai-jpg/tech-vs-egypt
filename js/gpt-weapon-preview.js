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

/* Preview: reuse swarm pursuit and tesla chain; change presentation only. */
const GPTWeaponFX = (function(){
  Object.assign(ITEMS.swarm,{name:'奈米蟲巢',short:'蟲巢',style:'分頭追擊',note:'釋放三隻機械奈米蟲，分頭追擊敵人。'});
  Object.assign(ITEMS.tesla,{name:'反射稜鏡',short:'稜鏡',style:'光束折射',note:'光束在多個敵人之間連鎖折射。'});
  const oldItem=drawItemArt, oldField=fxDrawWeapon, cyan='#62e8f5';
  function poly(c,pts,fill,edge='#18232d',width=1.7){
    c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.closePath();
    c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=width;c.lineJoin='round';c.stroke();
  }
  function metal(t){return t>=4?['#f5d477','#bb8534','#76501f']:['#dce9f1','#839aaa','#405d72'];}
  function bug(c,x,y,k,t=1,energy=cyan,angle=0){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k);
    const [a,b,d]=metal(t);
    poly(c,[[-7,-2],[-2,-9],[4,-9],[8,-2],[6,7],[-4,7]],b);
    poly(c,[[-5,-1],[-13,-7],[-11,3],[-5,5]],a);
    poly(c,[[5,-1],[13,-7],[11,3],[5,5]],a);
    poly(c,[[-4,1],[4,1],[3,6],[-3,6]],energy,d,1);
    c.strokeStyle=d;c.lineWidth=1.4;c.beginPath();c.moveTo(-4,-8);c.lineTo(-7,-12);c.moveTo(4,-8);c.lineTo(7,-12);c.stroke();c.restore();
  }
  function nest(c,x,y,k,t=1,home=3,time=0){
    c.save();c.translate(x,y);c.scale(k,k);
    const [a,b,d]=metal(t);
    poly(c,[[-17,-9],[0,-19],[17,-9],[19,8],[0,19],[-19,8]],b);
    poly(c,[[-17,-9],[0,-19],[17,-9],[0,1]],a);
    poly(c,[[-12,0],[0,-7],[12,0],[12,10],[0,16],[-12,10]],d);
    poly(c,[[-6,1],[0,-3],[6,1],[6,7],[0,11],[-6,7]],cyan,'#d7fcff',1);
    if(t>=2){c.strokeStyle=cyan;c.lineWidth=1.5;c.beginPath();c.moveTo(-15,-4);c.lineTo(-15,7);c.moveTo(15,-4);c.lineTo(15,7);c.stroke();}
    if(t>=3)poly(c,[[-10,-10],[0,-16],[10,-10],[0,-4]],t>=4?'#fbe6a7':'#a6c7da');
    if(t===5)poly(c,[[-5,-19],[0,-25],[5,-19],[0,-15]],'#ffedb1');
    for(let i=0;i<home;i++){const a=time*1.8+i*2.094;bug(c,Math.cos(a)*22,Math.sin(a)*14,.43,t,cyan,a+Math.PI/2);}
    c.restore();
  }
  function crystal(c,x,y,k,t=1){
    c.save();c.translate(x,y);c.scale(k,k);
    const [a,b,d]=metal(t);
    poly(c,[[-13,15],[0,9],[13,15],[13,21],[0,26],[-13,21]],d);
    poly(c,[[-13,15],[0,9],[13,15],[0,20]],a);
    poly(c,[[0,-26],[-12,-6],[-9,11],[0,17],[9,11],[12,-6]],b);
    poly(c,[[0,-26],[-12,-6],[0,1],[12,-6]],'#c5f6ff');
    poly(c,[[0,1],[12,-6],[9,11],[0,17]],'#3696c1');
    poly(c,[[0,1],[-12,-6],[-9,11],[0,17]],'#79deed');
    if(t>=2){c.strokeStyle='#efffff';c.lineWidth=1.4;c.beginPath();c.moveTo(0,-23);c.lineTo(0,15);c.stroke();}
    if(t>=3){poly(c,[[-16,4],[-10,0],[-9,9],[-15,12]],a);poly(c,[[16,4],[10,0],[9,9],[15,12]],a);}
    if(t===5)poly(c,[[-4,-26],[0,-32],[4,-26],[0,-23]],'#ffedaa');
    c.restore();
  }
  drawItemArt=function(c,it,x,y,u,outline){
    if(it.id!=='swarm'&&it.id!=='tesla')return oldItem(c,it,x,y,u,outline);
    const d=ITEMS[it.id],r=it.rot||0,W=r%2?d.h:d.w,H=r%2?d.w:d.h;
    c.save();c.translate(x+W*u/2,y+H*u/2);c.rotate(r*Math.PI/2);
    if(it.id==='swarm')nest(c,0,-u*.5,u/35,it.tier,3,0);
    else crystal(c,0,0,Math.min(d.w*u/36,d.h*u/66),it.tier);
    c.restore();return true;
  };
  fxDrawWeapon=function(c,p,t,born,kick){
    if(p.it.id!=='swarm')return oldField(c,p,t,born,kick);
    const age=Math.max(0,t-born),pop=age<.35?.4+.6*Math.sin(age/.35*Math.PI/2):1;
    const bob=Math.sin(t*2.6+p.it.uid)*3.2,sway=Math.sin(t*1.3+p.it.uid)*3.5;
    c.save();c.fillStyle='rgba(0,0,0,.28)';c.beginPath();c.ellipse(p.x,p.y+p.size*.8,p.size*.32,2.5,0,0,Math.PI*2);c.fill();
    nest(c,p.x+sway-(kick||0)*3,p.y+bob,p.size/48*pop,p.it.tier,Math.max(0,3-swarmOut(p.it)),t+p.it.uid);
    c.restore();
  };
  function mini(c,s){
    const angle=s.target?Math.atan2(s.target.y-s.y,s.target.x-s.x)+Math.PI/2:0;
    bug(c,s.x,s.y,Math.max(.25,FXLIB.swarm.P.h/24),s.src?.tier||1,s.col||cyan,angle);
  }
  function beam(c,b){
    const col=b.col||'#b9a6ff',a=Math.max(0,Math.min(1,b.t/b.max));
    c.save();c.globalAlpha=a;c.lineCap='round';
    c.strokeStyle=col;c.lineWidth=6;c.shadowColor=col;c.shadowBlur=8;
    c.beginPath();c.moveTo(b.x1,b.y1);c.lineTo(b.x2,b.y2);c.stroke();
    c.strokeStyle='#fff';c.lineWidth=1.7;c.beginPath();c.moveTo(b.x1,b.y1);c.lineTo(b.x2,b.y2);c.stroke();
    c.shadowBlur=0;poly(c,[[b.x2-4,b.y2],[b.x2,b.y2-4],[b.x2+4,b.y2],[b.x2,b.y2+4]],col,'#fff',.8);
    c.restore();
  }
  return {mini,beam};
})();
