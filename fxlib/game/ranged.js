// 特效庫｜戰場｜遠程怪的子彈（工單46）
// 遠程怪站在後面射主角：砲口閃一下 → 一顆發光彈飛過去（拖尾）→ 打到主角炸一小圈。
// 獨立檔案，不靠遊戲的任何東西；遊戲（js/game.js）呼叫。
// 用法（col＝子彈顏色 '#rrggbb'；k＝0 剛出現 → 1 消失）：
//   FXLIB.ranged.muzzle(ctx, x, y, k, col)          砲口閃光
//   FXLIB.ranged.shot(ctx, x, y, vx, vy, time, col)  飛行中的子彈（vx, vy＝飛的方向，拖尾往反方向拉）
//   FXLIB.ranged.hit(ctx, x, y, k, col)              打到主角的小爆圈
//   FXLIB.ranged.aim(ctx, x, y, k, col)              快射之前的蓄力光點（k＝0→1 越來越亮）
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    r: 6,            // 子彈半徑
    glow: 16,        // 外面光暈半徑
    tail: 26,        // 拖尾多長
    core: '#fff7e0', // 子彈中心顏色
    muzzleR: 12,     // 砲口閃光多大
    hitR: 18,        // 打到時爆圈多大
    aimT: 0.6,       // 射之前幾秒開始蓄力發光
    aimR: 7,         // 蓄力光點多大
  };
  const TAU = Math.PI * 2;
  function muzzle(c, x, y, k, col) {
    const a = 1 - k, r = P.muzzleR * (0.6 + 0.6 * k);
    c.save();
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.4, hexA(col, a * 0.85)); g.addColorStop(1, hexA(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.restore();
  }
  function shot(c, x, y, vx, vy, time, col) {
    const d = Math.hypot(vx, vy) || 1, ux = vx / d, uy = vy / d;
    c.save();
    // 拖尾
    const tx = x - ux * P.tail, ty = y - uy * P.tail;
    const lg = c.createLinearGradient(x, y, tx, ty);
    lg.addColorStop(0, hexA(col, 0.85)); lg.addColorStop(1, hexA(col, 0));
    c.strokeStyle = lg; c.lineWidth = P.r * 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty); c.stroke();
    // 光暈＋核心（一閃一閃）
    const pulse = 1 + 0.15 * Math.sin(time * 30);
    const g = c.createRadialGradient(x, y, 0, x, y, P.glow * pulse);
    g.addColorStop(0, hexA(col, 0.9)); g.addColorStop(1, hexA(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, P.glow * pulse, 0, TAU); c.fill();
    c.fillStyle = P.core; c.beginPath(); c.arc(x, y, P.r * 0.75, 0, TAU); c.fill();
    c.restore();
  }
  function hit(c, x, y, k, col) {
    const a = 1 - k, r = P.hitR * (0.4 + 0.8 * k);
    c.save();
    c.strokeStyle = hexA(col, a); c.lineWidth = 3 * a + 1;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    const g = c.createRadialGradient(x, y, 0, x, y, r * 0.8);
    g.addColorStop(0, `rgba(255,255,255,${a * 0.9})`); g.addColorStop(1, hexA(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.8, 0, TAU); c.fill();
    c.restore();
  }
  function aim(c, x, y, k, col) {
    const r = P.aimR * (0.4 + 0.6 * k);
    c.save();
    const g = c.createRadialGradient(x, y, 0, x, y, r * 2);
    g.addColorStop(0, `rgba(255,255,255,${0.5 + 0.5 * k})`); g.addColorStop(0.35, hexA(col, 0.4 + 0.5 * k)); g.addColorStop(1, hexA(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2, 0, TAU); c.fill();
    c.restore();
  }
  function hexA(h, a) {
    if (typeof h !== 'string' || h[0] !== '#' || h.length !== 7) return h;
    const n = parseInt(h.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
  }
  FXLIB.ranged = { P, muzzle, shot, hit, aim };
})(typeof window !== 'undefined' ? window : globalThis);
