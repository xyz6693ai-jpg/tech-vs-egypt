// 特效庫｜通用｜受擊（怪物被打到）：整隻閃白一下＋左右抖一下
// 獨立檔案，不靠遊戲的任何東西；遊戲（js/art.js、js/fx.js、js/game.js）和 fxlib.html 都用這一份。
// 用法：被打到時 FXLIB.hit.start(m)；每幀 m.flash、m.shakeT 往下扣；畫怪的時候
//   位移加上 FXLIB.hit.shakeDx(m.shakeT, t, m.seed)，畫完本體再 FXLIB.hit.overlay(ctx, 圖, x, y, w, h, m.flash)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    color: '#ffffff', // 閃的顏色
    // 工單26：董事長 12/12 16:34 調的是 dur 0.26、gain 14、maxA 0.64；照「特效精緻守則」閃白縮短到 0.08 秒、閃得更亮（太久會像暈眩）
    dur: 0.08,        // 閃多久（秒）
    gain: 14,         // 亮度：剩下時間 × gain＝蓋上去的濃度
    maxA: 0.9,        // 最濃到多少
    glowA: 0.35,      // 工單26：外面再加一圈同色的光（疊加發光；0＝不要）
    shakeDur: 0.16,   // 抖多久（秒）（董事長 16:34）
    shakeAmp: 10,     // 抖多大（像素）（董事長 16:34）
    shakeFreq: 55,    // 抖多快（董事長 16:34）
  };
  const cache = new Map(); // 圖＋顏色 → 剪影
  function silhouette(img, color) {
    const key = (img.src || img.id || '') + '|' + color + '|' + img.width + 'x' + img.height;
    let cv = cache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color; g.fillRect(0, 0, cv.width, cv.height);
    if (cache.size > 200) cache.clear();
    cache.set(key, cv);
    return cv;
  }
  FXLIB.hit = {
    P, silhouette,
    start(m, p = P) { m.flash = p.dur; m.shakeT = p.shakeDur; },
    alpha(flash, p = P) { return Math.min(p.maxA, flash * p.gain); },
    shakeDx(shakeT, t, seed = 0, p = P) { if (!(shakeT > 0)) return 0; return Math.sin(t * p.shakeFreq + seed) * p.shakeAmp * (shakeT / p.shakeDur); },
    // 蓋一層同形狀的顏色在圖上（flash＝還剩幾秒）
    overlay(ctx, img, x, y, w, h, flash, p = P) {
      const a = FXLIB.hit.alpha(flash, p);
      if (!img || a <= 0) return;
      const a0 = ctx.globalAlpha;
      const sil = silhouette(img, p.color);
      if (p.glowA > 0) { // 工單26：外圈光暈（剪影放大一點、疊加）
        const k = 0.08, gco = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a0 * a * p.glowA;
        ctx.drawImage(sil, x - w * k / 2, y - h * k / 2, w * (1 + k), h * (1 + k)); ctx.globalCompositeOperation = gco;
      }
      ctx.globalAlpha = a0 * a; ctx.drawImage(sil, x, y, w, h); ctx.globalAlpha = a0;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
