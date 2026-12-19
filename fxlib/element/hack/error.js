// 特效庫｜屬性｜駭客・錯誤彈窗（調整台「屬性」ele:17，董事長 12/18 挑的；工單62 用在 Ctrl+C 打斷王招成功時，王身上跳錯誤彈窗）
// 畫法照調整台 tools/fx-library.html 的「駭客・錯誤彈窗」：幾個小視窗在王身上彈出來（彈性放大）、綠框、紅色關閉鈕、假程式碼橫條，最後淡掉。
// 獨立檔案，不靠遊戲的東西。用法：FXLIB.hackError.start(種子) 回傳一份資料 d；每幀 FXLIB.hackError.draw(ctx, d, 中心x, 中心y, 王大小S, 開始後幾秒, 寫字函式)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    // 董事長調好的數字（ele:17，照抄）；n 數量（6 個 × n）、b 亮度（調整台裡是王身上那層綠的濃度）、k 大小、col 顏色、st 風格（1＝駭客風）
    ts: 1, sw: 1, ox: 0, oy: 0, nz: 1.7, k: 1, s: 1, n: 0.21, b: 0.18, lw: 1, gs: 0, fl: 0, tr: 1, sk: 1, core: 0, st: 1, col: 'hack',
    cols: { hack: ['#d6ffd6', '#39ff6a', '#0fbf3a'] },
    d: 1.4,           // 整段幾秒（調整台的長度）
    base: 6,          // 視窗數量＝base × n（至少 1 個）
    tint: 0.3,        // 王身上那層綠：最濃多少（再乘 b）
    text: '王招中斷・存取被拒', // 工單62：遊戲用的提示（舊的打斷畫面那句留著，玩家才知道打斷成功）；空字串＝不寫
    textY: -0.62,     // 提示字的高度（王大小的幾倍，負的＝往上）
    first0: 1,        // 1＝第一個視窗馬上彈（按下去立刻有反應）
  };
  const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const el = x => x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * 2 * Math.PI / 3) + 1;
  function rand(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function start(seed) {
    const r = rand(Math.floor((seed || Math.random()) * 1e5)), W = [], n = Math.max(1, Math.round(P.base * P.n));
    for (let i = 0; i < n; i++) W.push({ x: -0.55 + r() * 1.1, y: -0.5 + r() * 0.85, d: r() * 0.5, w: 0.28 + r() * 0.14, q: r() });
    if (P.first0 && W.length) W[0].d = 0;
    return { W };
  }
  // 王身上那層綠（給遊戲在畫王的時候用；沒用也可以）
  function tintA(e) { const t = e / P.d; return t >= 1 ? 0 : P.tint * Math.sin(Math.PI * t) * P.b; }
  function draw(c, d, x, y, S, e, txt) { // txt：遊戲的寫字函式（有給才寫提示字）
    const t = e / P.d; if (!d || t >= 1) return;
    const C = P.cols[P.col] || P.cols.hack;
    for (const w of d.W) {
      const p = cl((t - w.d) / 0.12); if (p <= 0) continue;
      const a = cl((1 - t) / 0.2), ww = w.w * S * P.k * el(p), hh = ww * 0.6;
      c.save(); c.globalAlpha = a; c.translate(x + w.x * S, y + w.y * S);
      c.globalCompositeOperation = 'lighter'; // 外面一圈淡淡的綠光（光一律漸層）
      const g = c.createRadialGradient(0, 0, ww * 0.3, 0, 0, ww * 0.9); g.addColorStop(0, 'rgba(57,255,106,.25)'); g.addColorStop(1, 'rgba(57,255,106,0)');
      c.fillStyle = g; c.fillRect(-ww, -ww, ww * 2, ww * 2); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#0a1a10e0'; c.strokeStyle = C[1]; c.lineWidth = 2;
      c.fillRect(-ww / 2, -hh / 2, ww, hh); c.strokeRect(-ww / 2, -hh / 2, ww, hh);
      c.fillStyle = C[1]; c.fillRect(-ww / 2, -hh / 2, ww, hh * 0.2);
      c.fillStyle = '#ff4a4a'; c.fillRect(ww / 2 - hh * 0.18, -hh / 2 + hh * 0.03, hh * 0.14, hh * 0.14);
      c.fillStyle = C[0]; for (let k = 0; k < 3; k++) c.fillRect(-ww * 0.4, -hh * 0.1 + k * hh * 0.2, ww * (0.3 + 0.5 * ((k * 0.37 + w.q) % 1)), hh * 0.08);
      c.restore();
    }
    if (txt && P.text) { c.save(); c.globalAlpha = cl(t / 0.06) * cl((1 - t) / 0.2); txt(c, P.text, x, y + S * P.textY, 15, (P.cols[P.col] || P.cols.hack)[0], 'center', 3, 900); c.restore(); }
  }
  FXLIB.hackError = { P, start, draw, tintA };
})(typeof window !== 'undefined' ? window : globalThis);
