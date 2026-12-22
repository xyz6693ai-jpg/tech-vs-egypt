// 特效庫｜武器｜無人機攻擊（工單25，pick6 選定：只有 1 台用 B「在怪頭上繞小圈」，2 台以上自動切 C「散開圍一圈」）
// 獨立檔案，不靠遊戲的任何東西；遊戲（js/game.js、js/fx.js）和 fxlib.html 都用這一份。
// 用法：每幀 FXLIB.drone.goal(怪x, 怪頭頂y, 第幾台, 共幾台, 時間) 算出要飛去哪，
//       FXLIB.drone.step(狀態, 目標x, 目標y, dt) 慢慢飛過去；
//       子彈 FXLIB.drone.drawShot(ctx, x, y, 目標x, 目標y)；打到 FXLIB.drone.spark(粒子陣列, x, y)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    above: 28,      // 停在怪頭頂上面多高
    soloR: 26,      // 1 台（B）：繞圈左右多寬
    soloRy: 9,      // 1 台（B）：繞圈上下多高
    soloSp: 2.4,    // 1 台（B）：繞多快
    groupR: 34,     // 2 台以上（C）：圍一圈左右多寬
    groupRy: 12,    // 2 台以上（C）：圍一圈上下多高
    groupSp: 1.3,   // 2 台以上（C）：轉多快
    groupAdd: 2,    // 每多 1 台，圈再大幾點
    follow: 4,      // 跟上去的速度（越大越黏）
    tiltK: 0.02,    // 飛的時候機身歪多少
    tiltMax: 0.35,  // 最多歪多少（弧度）
    shotCol: '#7ff4ff', // 子彈顏色
    shotLen: 8,     // 子彈拖多長
    shotW: 2,       // 子彈多粗
    sparkN: 6,      // 打到時噴幾顆火花
    sparkCols: ['#7ff4ff', '#ffffff'],
  };
  const TAU = Math.PI * 2;
  FXLIB.drone = {
    P,
    goal(cx, top, i, n, t, p = P) {
      const ty = top - p.above;
      if (n <= 1) { const a = t * p.soloSp; return { x: cx + Math.cos(a) * p.soloR, y: ty + Math.sin(a) * p.soloRy }; }
      const a = t * p.groupSp + (i / n) * TAU, R = p.groupR + (n - 2) * p.groupAdd;
      return { x: cx + Math.cos(a) * R, y: ty + 4 + Math.sin(a) * p.groupRy };
    },
    step(st, gx, gy, dt, p = P) {
      const k = Math.min(1, dt * p.follow);
      st.tilt = Math.max(-p.tiltMax, Math.min(p.tiltMax, (gx - st.x) * p.tiltK));
      st.x += (gx - st.x) * k; st.y += (gy - st.y) * k;
      return st;
    },
    drawShot(ctx, x, y, tx, ty, p = P) {
      const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1;
      ctx.save(); ctx.strokeStyle = p.shotCol; ctx.lineWidth = p.shotW; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - dx / d * p.shotLen, y - dy / d * p.shotLen); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
    },
    spark(list, x, y, p = P) {
      for (let i = 0; i < p.sparkN; i++) {
        const a = Math.random() * TAU, v = 30 + Math.random() * 50;
        list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.25 + Math.random() * 0.25, color: p.sparkCols[i % p.sparkCols.length], floor: y + 30, spark: true });
      }
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
