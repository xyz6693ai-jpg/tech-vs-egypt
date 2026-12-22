// 特效庫｜武器｜衛星光炮（工單25，pick6 選定 B：沿著天空慢慢左右巡航；要打之前地上先閃紅色瞄準圈，再一道光打下來）
// 獨立檔案，不靠遊戲的任何東西；遊戲（js/game.js）和 fxlib.html 都用這一份。
// 用法：衛星的 x＝FXLIB.sat.cruiseX(中間, 戰場寬, 時間)；快開火時 FXLIB.sat.drawAim(ctx, x, 地面y, 還剩幾秒, 時間)；
//       開火畫 FXLIB.sat.drawBeam(ctx, 砲口x, 砲口y, 打到x, 打到y, 剩下比例 0～1)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    cruise: 0.3,     // 左右巡航多寬（戰場寬的幾成，左右各）
    cruiseSp: 0.5,   // 巡航多快
    bob: 3,          // 上下浮多少
    halo: 30,        // 衛星後面光暈多大
    haloA: 0.35,     // 光暈多亮
    haloCol: '#9fe8ff',
    aimT: 0.45,      // 開火前幾秒出現瞄準圈
    aimRx: 16,       // 瞄準圈多寬
    aimRy: 5,        // 瞄準圈多高
    aimCol: '255,80,100', // 瞄準圈顏色（r,g,b）
    aimBlink: 30,    // 瞄準圈閃多快
    beamCol: '#9fe8ff', // 光束顏色
    beamW: 7,        // 光束最粗
    beamCore: 2,     // 中間白芯多粗
    beamT: 0.35,     // 光束留多久（秒）
    hitGlow: 26,     // 打到的地方亮多大
  };
  const glowCache = new Map();
  function glow(col) {
    let g = glowCache.get(col); if (g) return g;
    g = document.createElement('canvas'); g.width = g.height = 64;
    const x = g.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col + 'ff'); gr.addColorStop(0.35, col + '66'); gr.addColorStop(1, col + '00');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); glowCache.set(col, g); return g;
  }
  FXLIB.sat = {
    P, glow,
    cruiseX(mid, W, t, phase = 0, p = P) { return mid + Math.sin(t * p.cruiseSp + phase) * W * p.cruise; }, // W＝戰場寬
    drawHalo(ctx, x, y, t, p = P) { const R = p.halo, a = p.haloA + 0.1 * Math.sin(t * 3); ctx.save(); ctx.globalAlpha *= Math.max(0, a); ctx.drawImage(glow(p.haloCol), x - R, y - R, R * 2, R * 2); ctx.restore(); },
    drawAim(ctx, x, gy, left, t, p = P) {
      if (left > p.aimT) return;
      const a = 0.5 + 0.5 * Math.sin(t * p.aimBlink);
      ctx.save(); ctx.strokeStyle = `rgba(${p.aimCol},${a})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, gy, p.aimRx, p.aimRy, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    },
    // k：剛打下來＝1，慢慢變 0
    drawBeam(ctx, x0, y0, x1, y1, k, p = P) {
      if (k <= 0) return;
      ctx.save(); ctx.globalAlpha *= k; ctx.lineCap = 'round';
      ctx.strokeStyle = p.beamCol; ctx.lineWidth = p.beamW * k + 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = p.beamCore; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const R = p.hitGlow; ctx.drawImage(glow(p.beamCol), x1 - R, y1 - R, R * 2, R * 2);
      ctx.restore();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
