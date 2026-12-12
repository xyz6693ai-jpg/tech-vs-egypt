// 特效庫｜通用｜升階（道具升了一階）：道具整件閃白、慢慢退掉；升到最高階時整個畫面再柔柔亮一下
// 獨立檔案，不靠遊戲的任何東西。遊戲：升階時 it.flash = P.start；背包畫道具時 FXLIB.tierup.overlay(...)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    color: '#ffffff',  // 道具閃的顏色
    start: 1.5,        // 一升階 flash 給多少（越大停在最亮越久）
    maxA: 0.6,         // 最亮多少
    fade: 2.5,         // 每秒退多少
    // 升到最高階：整個畫面亮一下（遊戲用 CSS .merge-flash，同樣的數字）
    screen: { dur: 1.6, peakAt: 0.18, peakA: 0.75, center: [0.5, 0.6], inner: 'rgba(255,250,240,.55)', mid: 'rgba(255,215,245,.28)' },
  };
  FXLIB.tierup = {
    P,
    alpha(flash, p = P) { return flash > 0 ? Math.min(p.maxA, flash) : 0; },
    tick(flash, dt, p = P) { return Math.max(0, flash - dt * p.fade); },
    // path(ctx)：畫出道具外形的路徑（遊戲用 shapePath）；沒給就用整個方框
    overlay(ctx, x, y, w, h, a, path, p = P) {
      if (a <= 0) return;
      ctx.save();
      if (path) { path(ctx); ctx.clip(); }
      ctx.fillStyle = p.color; ctx.globalAlpha *= a; ctx.fillRect(x, y, w, h);
      ctx.restore();
    },
    // 整個畫面亮一下（畫在 canvas 上；age＝開始後幾秒）
    screen(ctx, W, H, age, p = P) {
      const s = p.screen, k = age / s.dur;
      if (k < 0 || k >= 1) return;
      const op = k < s.peakAt ? (k / s.peakAt) * s.peakA : s.peakA * (1 - (k - s.peakAt) / (1 - s.peakAt)) ** 1.6;
      const cx = W * s.center[0], cy = H * s.center[1], R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, s.inner); g.addColorStop(0.5, s.mid); g.addColorStop(1, 'rgba(255,215,245,0)');
      ctx.save(); ctx.globalAlpha *= op; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    },
    // 遊戲裡用 CSS 那層（.merge-flash）：重新播一次
    screenCss(el) { if (!el) return; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
