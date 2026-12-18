// 特效庫｜屬性｜駭客・掃描鎖定（調整台「屬性」ele:16，董事長 12/18 挑的；工單62 用在王放招前的掃描鎖定框）
// 畫法照調整台 tools/fx-library.html 的「駭客・掃描鎖定」：四個角的鎖定框往內收、掃描線上下掃、鎖住後出現格線（疊加發光）。
// 遊戲的節奏不同：框收多快照王招的掃描時間走（f：0＝剛開始→1＝收到底該按 Ctrl+C），不是調整台固定的 1.3 秒。
// 獨立檔案，不靠遊戲的東西。用法：FXLIB.hackScan.draw(ctx, 中心x, 中心y, 目標半徑r, f, 時間t, 字工具 txt, 圓角框 rr)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    // 董事長調好的數字（ele:16，照抄）；這款只用到 k 大小、b 亮度、lw 線粗、gs 光暈、col 顏色
    ts: 1, sw: 1, ox: 0, oy: 0, nz: 1.7, k: 1, s: 1, n: 0.16, b: 1, lw: 1, gs: 1, fl: 0, tr: 1, sk: 1, core: 0, st: 0, col: 'poison',
    cols: { poison: ['#d8ff7a', '#7de84a', '#2fae3a'], hack: ['#d6ffd6', '#39ff6a', '#0fbf3a'], cyan: ['#e0ffff', '#4af0ff', '#00b8d4'] },
    from: 2.4,          // 框從目標框的幾倍大開始收（遊戲原本的節奏）
    corner: 0.3,        // 角的長度（框邊的幾成）
    w: 3,               // 線粗（再乘 lw、k）
    scanN: 3,           // 掃描線一秒掃幾趟
    grid: 8,            // 鎖住後格線分幾格
    gridA: 0.25,        // 格線濃度
    hotAt: 0.85,        // 收到幾成以後變「該按了」的紅
    hot: '#ff4d6a',     // 該按了的顏色（遊戲提示，保留）
    label: '駭客・掃描鎖定', key: 'Ctrl+C',
  };
  const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const eio = x => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  function draw(c, x, y, r, f, t, txt, rr) {
    const C = P.cols[P.col] || P.cols.hack, k = Math.min(1, f), p = eio(k);
    const R = r * (P.from - (P.from - 1) * p) * P.k, hot = f >= P.hotAt, col = hot ? P.hot : C[1], col2 = hot ? '#ffb0bc' : C[2];
    const L = R * P.corner, lw = P.w * P.lw;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [wk, a] of [[3.2 * P.gs, 0.18], [1.8 * P.gs, 0.35], [1, 1]]) { // 光一律漸層：外圈粗而淡、裡面細而亮
      c.globalAlpha = cl(a * P.b); c.strokeStyle = a === 1 ? col : col; c.lineWidth = lw * wk + (hot ? 1 : 0); c.lineCap = 'round';
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.moveTo(x + sx * R, y + sy * R - sy * L); c.lineTo(x + sx * R, y + sy * R); c.lineTo(x + sx * R - sx * L, y + sy * R); c.stroke(); }
    }
    if (k < 1) { // 還在收：掃描線上下掃（中間亮、兩邊淡）
      const yy = y - R + ((t * P.scanN) % 1) * R * 2, g = c.createLinearGradient(x - R * 1.1, 0, x + R * 1.1, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = cl(0.6 * P.b); c.fillStyle = g; c.fillRect(x - R * 1.1, yy, R * 2.2, 3 * P.k);
    }
    // 目標框裡的格線：平常很淡（告訴玩家收到哪裡），收到底變亮（鎖住）
    c.globalAlpha = cl((hot ? P.gridA * 1.6 : P.gridA * 0.5) * P.b); c.strokeStyle = col2; c.lineWidth = 1;
    for (let i = 0; i <= P.grid; i++) { const g = -r + (2 * r * i) / P.grid; c.beginPath(); c.moveTo(x + g, y - r); c.lineTo(x + g, y + r); c.moveTo(x - r, y + g); c.lineTo(x + r, y + g); c.stroke(); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (txt) txt(c, P.label, x, y - R - 12, 12, col, 'center', 3, 800);
    if (rr && txt) { // 按鍵提示（遊戲的提示，保留）
      const kk = hot ? 1 + 0.12 * Math.sin(t * 40) : 1;
      c.translate(x, y + R + 16); c.scale(kk, kk);
      rr(c, -40, -11, 80, 22, 6); c.fillStyle = hot ? 'rgba(120,10,30,.9)' : 'rgba(6,24,12,.85)'; c.fill(); c.strokeStyle = col; c.lineWidth = 1.5; c.stroke();
      txt(c, hot ? `按 ${P.key}！` : P.key, 0, 0, 13, '#fff', 'center', 0, 900);
    }
    c.restore();
  }
  FXLIB.hackScan = { P, draw };
})(typeof window !== 'undefined' ? window : globalThis);
