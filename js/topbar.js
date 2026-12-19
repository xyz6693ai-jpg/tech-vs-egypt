// 《金字塔駭客》工單63 A1：頂欄底圖（A170-01 灰金屬＋金邊＋青色電路線），主畫面（商店）、戰鬥中、天賦頁共用
// 圖切成：左右兩個端蓋、上下兩條金邊（中間拉長）、框（八角形，九宮格拉伸，框的大小跟著裡面的字走）。字照舊由程式畫在框裡，圖不蓋字
'use strict';

const TOPBAR = {
  h: 50,          // 頂欄多高（從安全區下面算）；戰場從 44 開始，頂欄底下的 6 點蓋在戰場最上面
  bandT: 9, bandB: 7, // 上下金邊多高
  cap: 20,        // 左右端蓋多寬
  corner: 8,      // 框的斜角多大
  panelY0: 4.5, panelY1: 45.5, // 框的上下（字在裡面）
  // 圖上的位置（A170-01，1463×236）
  src: {
    T: [10, 62], M: [62, 186], B: [186, 228], // 上金邊、中間、下金邊
    capL: [0, 116], capR: [1347, 1463],
    panel: [116, 61, 470, 186], pc: 40,          // 第一個框（x0,y0,x1,y1）、斜角
    node: [488, 100, 526, 146],                  // 框跟框中間的青色接點
  },
  midFill: ['#1e303a', '#172630'], // 框跟框中間的底色（從圖上取的）
};

const TopBar = (function () {
  const img = new Image();
  let ok = false;
  const waiters = [];
  img.onload = () => { ok = true; waiters.splice(0).forEach(f => f()); };
  img.src = `img/A170-01.webp?v=${window.GAME_V || ''}`;
  // 九宮格畫框
  function panel(c, x0, y0, x1, y1) {
    const S = TOPBAR.src, [sx0, sy0, sx1, sy1] = S.panel, sc = S.pc;
    const k = TOPBAR.corner, w = x1 - x0, h = y1 - y0;
    if (w < k * 2 + 2 || h < k * 2 + 2) return;
    const sxs = [sx0, sx0 + sc, sx1 - sc, sx1], sys = [sy0, sy0 + sc, sy1 - sc, sy1];
    const dxs = [x0, x0 + k, x1 - k, x1], dys = [y0, y0 + k, y1 - k, y1];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const sw = sxs[i + 1] - sxs[i], sh = sys[j + 1] - sys[j], dw = dxs[i + 1] - dxs[i], dh = dys[j + 1] - dys[j];
      if (sw > 0 && sh > 0 && dw > 0 && dh > 0) c.drawImage(img, sxs[i], sys[j], sw, sh, dxs[i], dys[j], dw + 0.3, dh + 0.3);
    }
  }
  // 整條：W＝寬、y＝從哪裡開始、panels＝[[x0,x1],…]（框的左右，照字的位置算）
  function paint(c, W, y, panels) {
    if (!ok) return false;
    const T = TOPBAR, S = T.src, H = T.h, cap = T.cap;
    const dy = [y, y + T.bandT, y + H - T.bandB, y + H];
    const rows = [S.T, S.M, S.B];
    // 中間那段：上下金邊拉長，中間填底色
    const mx0 = cap, mx1 = W - cap;
    const g = c.createLinearGradient(0, dy[1], 0, dy[2]); g.addColorStop(0, T.midFill[0]); g.addColorStop(1, T.midFill[1]);
    c.fillStyle = g; c.fillRect(mx0, dy[1], mx1 - mx0, dy[2] - dy[1]);
    for (const j of [0, 2]) c.drawImage(img, S.capL[1], rows[j][0], S.capR[0] - S.capL[1], rows[j][1] - rows[j][0], mx0, dy[j], mx1 - mx0, dy[j + 1] - dy[j] + 0.3);
    // 左右端蓋（上中下三段）
    for (const [sx, dx] of [[S.capL, 0], [S.capR, W - cap]]) for (let j = 0; j < 3; j++) {
      c.drawImage(img, sx[0], rows[j][0], sx[1] - sx[0], rows[j][1] - rows[j][0], dx, dy[j], cap + 0.3, dy[j + 1] - dy[j] + 0.3);
    }
    // 框
    const ps = panels.filter(p => p && p[1] - p[0] > 20).sort((a, b) => a[0] - b[0]);
    const py0 = y + T.panelY0, py1 = y + T.panelY1;
    for (const p of ps) panel(c, p[0], py0, p[1], py1);
    // 框跟框中間的接點（夠寬才畫）
    for (let i = 0; i + 1 < ps.length; i++) {
      const gx0 = ps[i][1], gx1 = ps[i + 1][0], gw = gx1 - gx0;
      if (gw < 3) continue;
      const [nx0, ny0, nx1, ny1] = S.node, nh = Math.min(16, gw * 1.6), nw = nh * (nx1 - nx0) / (ny1 - ny0);
      c.drawImage(img, nx0, ny0, nx1 - nx0, ny1 - ny0, (gx0 + gx1) / 2 - nw / 2, (py0 + py1) / 2 - nh / 2, nw, nh);
    }
    return true;
  }
  // 照畫面上的元素算框（天賦頁用）：groups＝[[元素…],…]（同一個框裡的元素），左右各留 pad；ox＝畫布左邊、k＝畫面縮放
  function panelsOf(groups, ox, pad, W, k) {
    const out = [];
    for (const g of groups) {
      let a = 1e9, b = -1e9;
      for (const e of g) {
        if (!e || e.offsetParent === null) continue;
        const r = e.getBoundingClientRect();
        if (!r.width) continue;
        a = Math.min(a, r.left); b = Math.max(b, r.right);
      }
      if (a < b) out.push([Math.max(TOPBAR.cap - 2, (a - ox) / k - pad[0]), Math.min(W - TOPBAR.cap + 1, (b - ox) / k + pad[1])]);
    }
    return out;
  }
  // 畫到一張畫布上（畫布 W×(top＋頂欄高)）；panels：框的左右（陣列，或給一個函式等圖載好再算）
  function render(cv, W, top, panels) {
    if (!cv) return;
    const draw = () => {
      const dpr = Math.min(3, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
      const Hc = top + TOPBAR.h;
      const pw = Math.round(W * dpr), ph = Math.round(Hc * dpr);
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
      cv.style.width = `${W}px`; cv.style.height = `${Hc}px`;
      const c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hc);
      paint(c, W, top, typeof panels === 'function' ? panels() : panels);
    };
    if (ok) draw(); else waiters.push(draw);
  }
  return { paint, render, panelsOf, ready: () => ok };
})();
window.TopBar = TopBar;
