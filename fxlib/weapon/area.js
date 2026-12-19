// 特效庫｜武器｜打一群的範圍形狀＋屬性武器被動（工單44）
// 冷凍砲扇形冰錐、無人機濺射圈、機械狗順劈弧、蜂群小毒圈、迫擊砲地上火、聲波推怪的拖痕。
// 獨立檔案，不靠遊戲的任何東西；遊戲（js/game.js）呼叫。
// 用法（k＝0 剛出現 → 1 消失；ry＝上下壓扁比例，地面是斜的所以圈要扁）：
//   FXLIB.area.cone(ctx, x, y, r, half, ry, k, col)    扇形冰錐（尖端在 x,y，往右開）
//   FXLIB.area.splash(ctx, x, y, r, ry, k, col)        濺射圈
//   FXLIB.area.cleave(ctx, x, y, r, ry, k, col)        順劈弧
//   FXLIB.area.cloud(ctx, x, y, r, ry, k, col)         小毒圈
//   FXLIB.area.fire(ctx, x, y, r, ry, life, time, lite) 地上一灘火（life＝剩下比例 1→0）
//   FXLIB.area.push(ctx, x, y, len, k, col)            被推回去的拖痕（往左拉出幾條線）
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    // 冷凍砲扇形
    coneCol: '#9fe8ff', coneCore: '#ffffff', coneA: 0.55, coneLineW: 2, coneShards: 5, // 扇形裡飛出去的冰片幾根
    // 無人機濺射
    splashCol: '#8fd0ff', splashA: 0.5, splashW: 2,
    // 機械狗順劈
    cleaveCol: '#ffe08a', cleaveA: 0.85, cleaveW: 4, cleaveSpan: 2.2, // 弧多大（弧度）
    // 蜂群毒圈
    cloudCol: '#7dff6a', cloudA: 0.42, cloudBubbles: 6,
    // 迫擊砲地上火
    fireCol: '#ff7a1e', fireCore: '#ffd34d', fireA: 0.8, fireTongues: 9, fireTonguesLite: 4, fireH: 20, fireScorch: 0.45, fireEdgeW: 2, // fireScorch 地上焦黑多深
    // 聲波推怪
    pushCol: '#9ff0ff', pushA: 0.7, pushLines: 3,
  };
  const TAU = Math.PI * 2;
  function cone(c, x, y, r, half, ry, k, col) {
    col = col || P.coneCol;
    const a = (1 - k) * P.coneA, rr = r * (0.55 + 0.45 * Math.min(1, k * 2.5));
    c.save();
    c.translate(x, y); c.scale(1, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rr);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.5, hexA(col, a * 0.8)); g.addColorStop(1, hexA(col, 0));
    c.fillStyle = g;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rr, -half, half); c.closePath(); c.fill();
    c.strokeStyle = hexA(col, a * 1.4); c.lineWidth = P.coneLineW;
    c.beginPath(); c.arc(0, 0, rr, -half, half); c.stroke();
    // 冰片沿扇形往外飛
    c.fillStyle = hexA(P.coneCore, Math.min(1, a * 1.6));
    for (let i = 0; i < P.coneShards; i++) {
      const ang = -half + (2 * half) * (i + 0.5) / P.coneShards, d = rr * (0.35 + 0.6 * k);
      const sx = Math.cos(ang) * d, sy = Math.sin(ang) * d;
      c.save(); c.translate(sx, sy); c.rotate(ang);
      c.beginPath(); c.moveTo(7, 0); c.lineTo(0, -2.5); c.lineTo(-5, 0); c.lineTo(0, 2.5); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();
  }
  function splash(c, x, y, r, ry, k, col) {
    col = col || P.splashCol;
    const a = (1 - k) * P.splashA, rr = r * (0.4 + 0.8 * k);
    c.save();
    c.fillStyle = hexA(col, a * 0.5); c.strokeStyle = hexA(col, Math.min(1, a * 1.6)); c.lineWidth = P.splashW;
    c.beginPath(); c.ellipse(x, y, rr, rr * ry, 0, 0, TAU); c.fill(); c.stroke();
    c.restore();
  }
  function cleave(c, x, y, r, ry, k, col) {
    col = col || P.cleaveCol;
    const a = (1 - k) * P.cleaveA, s = P.cleaveSpan, start = -Math.PI / 2 - s / 2 + k * 0.6;
    c.save();
    c.translate(x, y); c.scale(1, ry);
    c.strokeStyle = hexA(col, a); c.lineWidth = P.cleaveW * (1 - k * 0.5); c.lineCap = 'round';
    c.shadowColor = col; c.shadowBlur = 8;
    c.beginPath(); c.arc(0, 0, r, start, start + s * Math.min(1, 0.4 + k * 2)); c.stroke();
    c.strokeStyle = hexA('#ffffff', a * 0.8); c.lineWidth = 1.5;
    c.beginPath(); c.arc(0, 0, r * 0.82, start + 0.2, start + s * Math.min(1, 0.4 + k * 2) - 0.1); c.stroke();
    c.restore();
  }
  function cloud(c, x, y, r, ry, k, col) {
    col = col || P.cloudCol;
    const a = (1 - k) * P.cloudA, rr = r * (0.6 + 0.6 * k);
    c.save();
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, hexA(col, a)); g.addColorStop(1, hexA(col, 0));
    c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y, rr, rr * Math.max(0.5, ry), 0, 0, TAU); c.fill();
    c.fillStyle = hexA(col, Math.min(1, a * 1.8));
    for (let i = 0; i < P.cloudBubbles; i++) {
      const ang = i / P.cloudBubbles * TAU + i, d = rr * (0.3 + 0.5 * ((i * 37) % 10) / 10);
      c.beginPath(); c.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d * ry - k * 10, 2 + (i % 3), 0, TAU); c.fill();
    }
    c.restore();
  }
  function fire(c, x, y, r, ry, life, time, lite) {
    const a = P.fireA * Math.min(1, life * 3);
    c.save();
    // 底下一圈焦黑，邊緣一圈火線，看得出「一灘」
    c.fillStyle = `rgba(40,12,0,${P.fireScorch * Math.min(1, life * 3)})`;
    c.beginPath(); c.ellipse(x, y, r, r * ry, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = hexA(P.fireCol, a * (0.7 + 0.3 * Math.sin(time * 9))); c.lineWidth = P.fireEdgeW;
    c.beginPath(); c.ellipse(x, y, r * 0.95, r * ry * 0.95, 0, 0, TAU); c.stroke();
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(P.fireCore, a)); g.addColorStop(0.6, hexA(P.fireCol, a * 0.7)); g.addColorStop(1, hexA(P.fireCol, 0));
    c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y, r, r * ry, 0, 0, TAU); c.fill();
    // 一根一根火舌往上竄
    const n = lite ? P.fireTonguesLite : P.fireTongues;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, fx = x + (u - 0.5) * r * 1.5, base = y + Math.sin(u * 9) * r * ry * 0.3;
      const h = P.fireH * (0.6 + 0.4 * Math.sin(time * 11 + i * 2.1)) * Math.min(1, life * 3), w = 3 + (i % 2) * 2;
      c.fillStyle = hexA(i % 2 ? P.fireCore : P.fireCol, a * 1.3);
      c.beginPath(); c.moveTo(fx - w, base); c.quadraticCurveTo(fx - w * 0.3, base - h * 0.6, fx + Math.sin(time * 7 + i) * 2, base - h); c.quadraticCurveTo(fx + w * 0.3, base - h * 0.6, fx + w, base); c.closePath(); c.fill();
    }
    c.restore();
  }
  function push(c, x, y, len, k, col) {
    col = col || P.pushCol;
    const a = (1 - k) * P.pushA;
    c.save();
    c.strokeStyle = hexA(col, a); c.lineWidth = 2; c.lineCap = 'round';
    for (let i = 0; i < P.pushLines; i++) {
      const yy = y - 18 + i * 10, l = len * (0.6 + 0.2 * i) * (1 - k * 0.5);
      c.beginPath(); c.moveTo(x - 10 - l, yy); c.lineTo(x - 10, yy); c.stroke();
    }
    c.restore();
  }
  // '#rrggbb' → rgba(…, a)
  function hexA(h, a) {
    if (typeof h !== 'string' || h[0] !== '#' || h.length !== 7) return h;
    const n = parseInt(h.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
  }
  FXLIB.area = { P, cone, splash, cleave, cloud, fire, push };
})(typeof window !== 'undefined' ? window : globalThis);
