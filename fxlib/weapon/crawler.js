// 工單49：會走、會鑽的武器（美術單07）
//   機械蜘蛛（原名雷射砲塔，A152；工單53 改名）：開戰後從自己的位置走到前面停下，從雷射眼射光束；打完一波走回原位
//     spiderPose(walk, t, seed)：走路時身體上下點、前後晃，回傳 {dy, rot}；不走時微微呼吸
//   機械蠕蟲（電漿鑽頭 A153）：開火時整隻沉進地底 → 地面一條土痕往前推 → 從怪腳下竄出來 → 縮回去
//     drawHole(ctx, x, y, w, k)：蠕蟲沉下去的洞（k＝沉多深 0～1）
//     drawTrail(ctx, x0, x, y, t, heat)：地下的鑽頭從 x0 推到 x，地面隆起一條土痕（前面一顆土包）
//     drawPop(ctx, img, x, y, h, k, turn)：蠕蟲從 (x, y) 地面竄出又縮回；img＝蠕蟲圖（直的、鑽頭朝上）、h＝竄多高、k＝0～1
// 不靠遊戲的任何東西，數字都在 P（遊戲用：js/game.js updateSpiders、updateDrills；js/fx.js fxDrawWeapon）
(function () {
  const P = {
    spider: {
      // 工單52 B2：遠程，站在後排（主角前面一點）上下來回走、邊走邊射，不衝到怪前面
      backFwd: 46,    // 至少站在主角前面多遠（戰場座標）
      backX: 0.34,    // 最遠只到戰場寬度的幾成（後排）
      patrol: [0.05, 1.0], // 上下走的範圍（怪走的那條路，0＝上緣、1＝下緣）
      patrolSpd: 26,  // 上下走多快（每秒）
      spd: 70,        // 開戰時走到後排站位多快（每秒）
      bobHz: 13, bob: 1.6, sway: 0.035, // 走路：腳步多快、身體點多高、前後晃多少
      breathHz: 2.0, breath: 0.6,       // 站著：微微呼吸
      eye: [0.68, 0.33], // 雷射眼在圖上的位置（佔圖寬、圖高的幾成）：光束從這裡射出去
      dustEvery: 0.11, dustN: 1, dustCol: '#d8bf8a', dustSize: [3, 6],
    },
    worm: {
      sink: 0.18,     // 沉進地底要幾秒
      rise: 0.32,     // 鑽完冒回來要幾秒
      wait: 0.25,     // 最後一根鑽完，等多久才冒回來
      hole: '#3a2814', holeA: 0.55,
      mound: { h: 5, w: 15, col: '#c9a56a', dark: '#6e4f28' }, // 前面那顆土包：多高、多寬、顏色
      trail: 56,      // 後面的土痕多長
      trailA: 0.5,
      pop: { t: 0.5, h: 1.05, max: 6, dirt: 5 }, // 竄出來：幾秒、多高（×蠕蟲在戰場上的長度）、同時最多幾隻、噴幾顆土
    },
  };
  const hs = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  function spiderPose(walk, t, seed) {
    const S = P.spider;
    if (walk) return { dy: -Math.abs(Math.sin(t * S.bobHz + seed)) * S.bob, rot: Math.sin(t * S.bobHz * 0.5 + seed) * S.sway };
    return { dy: Math.sin(t * S.breathHz + seed) * S.breath, rot: 0 };
  }
  function drawHole(ctx, x, y, w, k) {
    if (k <= 0) return;
    const W = P.worm;
    ctx.save();
    ctx.globalAlpha = W.holeA * Math.min(1, k * 1.5);
    ctx.fillStyle = W.hole;
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = Math.min(1, k * 1.5) * 0.8; ctx.fillStyle = W.mound.col; // 洞口翻起來的土
    for (let i = 0; i < 5; i++) { const px = x + (i / 4 - 0.5) * w * 1.05; ctx.beginPath(); ctx.ellipse(px, y + 1, 3.2, 1.8, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawTrail(ctx, x0, x, y, t, heat) {
    const W = P.worm, M = W.mound;
    const tx = Math.max(x0, x - W.trail);
    ctx.save();
    if (x > tx + 1) { // 土痕：後面淡、前面濃
      const g = ctx.createLinearGradient(tx, 0, x, 0);
      g.addColorStop(0, 'rgba(110,79,40,0)'); g.addColorStop(1, `rgba(110,79,40,${W.trailA})`);
      ctx.fillStyle = g; ctx.fillRect(tx, y - 1.5, x - tx, 3);
      ctx.fillStyle = `rgba(201,165,106,${W.trailA * 0.8})`; // 翻起來的碎土
      for (let i = 0; i < 6; i++) { const px = x - hs(i, Math.floor(x / 9)) * (x - tx), a = 1 - (x - px) / W.trail; ctx.globalAlpha = Math.max(0, a); ctx.fillRect(px, y - 2.5 - hs(i + 3, 1) * 2, 2, 2); }
      ctx.globalAlpha = 1;
    }
    // 前面的土包（地下有東西在鑽，一跳一跳）
    const bump = M.h * (0.85 + 0.15 * Math.sin(t * 30));
    ctx.fillStyle = M.dark; ctx.beginPath(); ctx.ellipse(x, y + 0.5, M.w * 0.55, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = M.col; ctx.beginPath(); ctx.ellipse(x, y, M.w * 0.5, bump, 0, Math.PI, 0); ctx.fill();
    if (heat > 0.6) { ctx.fillStyle = 'rgba(255,122,217,.55)'; ctx.beginPath(); ctx.ellipse(x + 2, y - bump * 0.4, 3, 2, 0, 0, Math.PI * 2); ctx.fill(); } // 越鑽越熱：土包冒一點粉光（原本鑽頭越鑽越紅）
    ctx.restore();
  }
  function drawPop(ctx, img, x, y, h, k, turn) {
    const W = P.worm;
    const e = Math.sin(Math.min(1, k) * Math.PI); // 0 → 1 → 0：竄上來又縮回去
    const ar = img.naturalWidth / img.naturalHeight, dh = h, dw = dh * ar;
    ctx.save();
    ctx.fillStyle = 'rgba(58,40,20,.6)'; ctx.beginPath(); ctx.ellipse(x, y, dw * 0.8, 2.6, 0, 0, Math.PI * 2); ctx.fill(); // 地上的洞
    ctx.beginPath(); ctx.rect(x - dw * 3, y - dh * 2, dw * 6, dh * 2); ctx.clip(); // 只畫地面以上
    ctx.translate(x, y + dh * (1 - e) - dh * 0.05);
    ctx.rotate(turn || 0);
    ctx.drawImage(img, -dw / 2, -dh, dw, dh);
    ctx.restore();
    if (k < 0.5) { // 噴土
      ctx.save(); ctx.fillStyle = W.mound.col;
      for (let i = 0; i < W.pop.dirt; i++) {
        const a = -Math.PI / 2 + (hs(i, x) - 0.5) * 2.2, r = (k / 0.5) * (8 + hs(i + 7, y) * 12);
        ctx.globalAlpha = 1 - k / 0.5;
        ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r + (k / 0.5) * (k / 0.5) * 10, 2.5, 2.5);
      }
      ctx.restore();
    }
  }
  window.FXLIB = window.FXLIB || {};
  FXLIB.crawler = { P, spiderPose, drawHole, drawTrail, drawPop };
})();
