// 特效庫｜武器｜迫擊砲（工單25，pick6 選定 A：拋物線火球＋拖尾 → 落地爆炸＋沙土噴起＋地上一圈光圈）
// 砲彈、爆炸、地上光圈分開可調（董事長：光圈先調淡、調小一點）。
// 獨立檔案，不靠遊戲的任何東西；遊戲（js/game.js）和 fxlib.html 都用這一份。
// 用法：飛行中 FXLIB.mortar.drawShell(ctx, x0, y0, x1, y1, f)（f＝0～1 飛到哪）；
//       落地 FXLIB.mortar.debris(粒子陣列, x, y)；之後每幀 FXLIB.mortar.drawBoom(ctx, x, y, r, a)、drawRing(ctx, x, y, r, ry比例, a)（a＝剛炸＝0 → 1 結束）
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    // 砲彈
    arc: 90,          // 飛多高
    shellR: 6,        // 砲彈多大（工單26：5→6，董事長 17:09）
    shellCol: '#ffb33a', // 工單26：整顆實心橘金（原本深灰 #2b2b2b 在暗背景像空心）
    shellEdge: '#c46a10', // 邊稍深
    shellCore: 0.55,  // 工單26：中間白色亮芯多亮（0＝不要；精緻守則：白芯＋主色＋外光）
    shellGlow: 0.35,  // 工單26：外面一圈光暈多亮
    trailN: 3,        // 拖尾幾顆（工單26：短尾巴）
    trailGap: 0.025,  // 拖尾間隔
    trailCol: '#ffb35c',
    trailA: 0.5,      // 拖尾多亮
    // 爆炸
    boomT: 0.45,      // 爆炸多久（秒）
    boomK: 1,         // 火球多大（跟爆炸範圍比）
    boomCol: '#ff9a3c',
    boomA: 0.9,       // 火球多亮
    debrisN: 18,      // 噴幾顆沙土
    debrisSp: 120,    // 沙土噴多快
    debrisCols: ['#ffb35c', '#ff7a2e', '#d9b27a'],
    // 地上光圈（董事長：先調淡、調小）
    ringK: 0.7,       // 光圈最大多大（跟爆炸範圍比；pick6 原本約 1.1）
    ringA: 0.45,      // 光圈多亮（pick6 原本 1）
    ringW: 2,         // 光圈線多粗（pick6 原本 3）
    ringCol: '#ffd34d',
  };
  const TAU = Math.PI * 2;
  const glowCache = new Map();
  function glow(col) {
    let g = glowCache.get(col); if (g) return g;
    g = document.createElement('canvas'); g.width = g.height = 64;
    const x = g.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col + 'ff'); gr.addColorStop(0.35, col + '66'); gr.addColorStop(1, col + '00');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); glowCache.set(col, g); return g;
  }
  const at = (x0, y0, x1, y1, f, arc) => [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * arc];
  FXLIB.mortar = {
    P, at,
    drawShell(ctx, x0, y0, x1, y1, f, p = P) {
      ctx.save();
      for (let j = 1; j <= p.trailN; j++) {
        const ff = Math.max(0, f - j * p.trailGap), [x, y] = at(x0, y0, x1, y1, ff, p.arc);
        ctx.globalAlpha = Math.max(0, p.trailA - j * (p.trailA / (p.trailN + 1))); ctx.fillStyle = p.trailCol;
        ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, p.shellR * (1 - j * 0.12)), 0, TAU); ctx.fill();
      }
      const [x, y] = at(x0, y0, x1, y1, f, p.arc);
      if (p.shellGlow > 0) { const R = p.shellR * 2.6; ctx.globalAlpha = p.shellGlow; ctx.drawImage(glow(p.shellCol), x - R, y - R, R * 2, R * 2); }
      ctx.globalAlpha = 1; ctx.fillStyle = p.shellCol; ctx.beginPath(); ctx.arc(x, y, p.shellR, 0, TAU); ctx.fill();
      ctx.strokeStyle = p.shellEdge; ctx.lineWidth = 1.5; ctx.stroke();
      if (p.shellCore > 0) { ctx.globalAlpha = p.shellCore; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - p.shellR * 0.25, y - p.shellR * 0.25, p.shellR * 0.4, 0, TAU); ctx.fill(); }
      ctx.restore();
    },
    debris(list, x, y, p = P, n = p.debrisN) {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * (0.1 + Math.random() * 0.8), v = p.debrisSp * (0.3 + Math.random());
        list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.4 + Math.random() * 0.4, color: p.debrisCols[i % p.debrisCols.length], floor: y + 6, spark: true });
      }
    },
    // a：0＝剛炸、1＝結束
    drawBoom(ctx, x, y, r, a, p = P) {
      if (a >= 1) return;
      const R = r * p.boomK * (0.5 + a);
      ctx.save(); ctx.globalAlpha *= (1 - a) * p.boomA; ctx.drawImage(glow(p.boomCol), x - R, y - 8 - R, R * 2, R * 2); ctx.restore();
    },
    drawRing(ctx, x, y, r, ry, a, p = P) {
      if (a >= 1) return;
      ctx.save(); ctx.globalAlpha *= (1 - a) * p.ringA; ctx.strokeStyle = p.ringCol; ctx.lineWidth = p.ringW;
      ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.5, r * p.ringK * a), Math.max(0.5, r * p.ringK * a * ry), 0, 0, TAU); ctx.stroke(); ctx.restore();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
