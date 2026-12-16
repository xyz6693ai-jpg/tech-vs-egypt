// 特效庫｜通用｜回血小十字（工單47：安卡吸血）
// 主角身上冒幾個青色小十字往上飄、慢慢淡掉。綠色留給毒；主角的東西一律用駭客青（工單48，原本金色）。
// 獨立檔案，不靠遊戲的任何東西；遊戲（js/game.js）呼叫。
// 用法：
//   FXLIB.heal.burst(list, x, y)   在 x,y 附近加一團小十字到 list（list 是遊戲自己的陣列，每個有 t、life）
//   FXLIB.heal.draw(ctx, list)     畫出來（遊戲每幀把 t 加 dt，t >= life 就拿掉）
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    col: '#4af0ff',   // 十字和跳字的顏色（工單48：金色 #ffd76a→駭客青，主角的東西一律青色）
    core: '#fffbe8',  // 十字中間的白
    n: 4,             // 一次冒幾個
    spread: 16,       // 左右散多開
    rise: 26,         // 往上飄多高
    size: 5,          // 十字半臂長
    life: 0.9,        // 幾秒消失
  };
  function burst(list, x, y) {
    for (let i = 0; i < P.n; i++) {
      list.push({ x: x + (Math.random() - 0.5) * 2 * P.spread, y: y + (Math.random() - 0.5) * 14, t: -i * 0.08, life: P.life + i * 0.08, s: P.size * (0.7 + Math.random() * 0.5) });
    }
  }
  function draw(c, list) {
    c.save();
    c.lineCap = 'round';
    for (const f of list) {
      if (f.t < 0) continue;
      const k = f.t / f.life, a = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
      const x = f.x, y = f.y - P.rise * k, s = f.s * (0.8 + 0.3 * Math.sin(k * Math.PI));
      c.globalAlpha = Math.max(0, a);
      c.shadowColor = P.col; c.shadowBlur = 8;
      c.strokeStyle = P.col; c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke();
      c.shadowBlur = 0;
      c.strokeStyle = P.core; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(x - s * 0.6, y); c.lineTo(x + s * 0.6, y); c.moveTo(x, y - s * 0.6); c.lineTo(x, y + s * 0.6); c.stroke();
    }
    c.restore();
  }
  FXLIB.heal = { P, burst, draw };
})(typeof window !== 'undefined' ? window : globalThis);
