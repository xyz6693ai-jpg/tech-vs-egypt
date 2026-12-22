// 特效庫｜通用｜死亡（怪物倒下）：整隻從頭往下一層一層散成沙，沙在原地往下掉、落地堆成一小堆再淡掉；同時噴出一小把沙粒
// 工單53 M1：拿掉風（沙不再往右吹），沙粒少一點省效能
// 獨立檔案，不靠遊戲的任何東西。遊戲：js/fx.js 的 fxDrawCorpse 和 js/game.js 的 kill() 都改成叫這裡。
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    // 工單26：董事長 12/12 16:38 調定的值
    dur: 2,                // 整段多久（秒）
    dissolve: 0.25,        // 從頭到腳散完要幾秒
    fadeAt: 0.7,           // 幾秒後沙開始淡掉
    cols: 56, bossCols: 36, // 沙粒多細：圖切成幾欄（王比較細）｜工單53 M1：80→56、48→36（沙粒少一半，省效能）
    busyCols: 20, busyN: 6, // 工單26：忙的時候粗一點——場上同時變沙超過 busyN 隻，小怪改用 busyCols 欄（手機才不卡；董事長的值不動）
    sand: [214, 178, 118], sandMix: 1, // 沙粒顏色往這個米黃色靠多少
    spread: 10, lift: 0, gravity: 370, pile: 7, // 工單53 M1：沒有風｜spread＝往兩邊散開多少、lift＝往上飄（0＝不飄）、pile＝落地堆多高
    // 同時噴出來的沙粒（遊戲的粒子系統負責飛和落地：重力 420、落到 floor 停住）
    burst: { n: 12, nBoss: 22, nBusy: 3, colors: ['#c99000', '#d4a95a', '#f3dba0', '#b8893f'], vx: [-35, 35], vy: [-60, -10], life: [0.7, 1.4], floorJit: 8 },
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const grains = new Map();
  // 把圖拆成沙粒表（每張圖、每種粗細只算一次）
  function grainsOf(img, cols, key, p = P) {
    const k = (key || img.src) + '|' + cols;
    if (grains.has(k)) return grains.get(k);
    let out = null;
    try {
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const w = cols, h = Math.max(4, Math.round(cols * ih / iw));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data, m = p.sandMix, [sr, sg, sb] = p.sand;
      out = { w, h, list: [] };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] < 110) continue;
        const r = d[i] * (1 - m) + sr * m, gg = d[i + 1] * (1 - m) + sg * m, b = d[i + 2] * (1 - m) + sb * m;
        out.list.push({ fx: (x + 0.5) / w, fy: (y + 0.5) / h, c: `rgb(${r | 0},${gg | 0},${b | 0})`, vx: (x + 0.5 - w / 2) / w * p.spread * 2 + (Math.random() - 0.5) * p.spread * 0.6, vy: -Math.random() * p.lift, j: Math.random(), ph: (1 - Math.abs((x + 0.5) / w * 2 - 1)) * (0.5 + Math.random() * 0.5) });
      }
    } catch (e) { out = null; } // 讀不到像素（圖不是同一個網站）：只用噴出來的沙粒
    grains.set(k, out);
    return out;
  }
  FXLIB.death = {
    P, grainsOf,
    // c＝{ x 中心, top, bottom, dw, dh, t 還剩幾秒 }；回傳 false＝畫不出來（圖還沒好）
    draw(ctx, img, c, opt = {}, p = P) {
      const gr = img && img.naturalWidth ? grainsOf(img, opt.cols || p.cols, opt.key, p) : null;
      if (!img || !gr) return false;
      const { x, top, bottom, dw, dh } = c;
      const e = p.dur - c.t; // 死了幾秒
      const dissolve = Math.min(1, e / p.dissolve);
      if (dissolve < 1) {
        ctx.save();
        ctx.beginPath(); ctx.rect(x - dw, top + dh * dissolve, dw * 2, dh * 2); ctx.clip();
        ctx.globalAlpha = 0.95; ctx.drawImage(img, x - dw / 2, top, dw, dh);
        ctx.restore();
      }
      const sz = Math.max(1.6, dw / gr.w);
      const fade = Math.max(0, 1 - Math.max(0, e - p.fadeAt) / (p.dur - p.fadeAt));
      ctx.globalAlpha = fade;
      for (const q of gr.list) {
        if (q.fy > dissolve + 0.02) continue;
        const st = e - q.fy * p.dissolve * 0.9 - q.j * 0.05;
        if (st < 0) continue;
        const px = x - dw / 2 + q.fx * dw + q.vx * Math.min(st, 0.5); // 往兩邊散一點就停（沒有風）
        const py = Math.min(bottom - q.ph * p.pile, top + q.fy * dh + q.vy * st + p.gravity * st * st); // 落地堆成中間高、兩邊低的一小堆
        ctx.fillStyle = q.c; ctx.fillRect(px, py, sz, sz);
      }
      ctx.globalAlpha = 1;
      return true;
    },
    // 噴出一把沙粒，放進 list（粒子：x, y, vx, vy, life, color, floor）
    burst(list, x, y, size, n, p = P) {
      const B = p.burst;
      for (let i = 0; i < n; i++) list.push({
        x: x + rnd(-size, size), y: y + rnd(-size * 1.2, size * 0.6),
        vx: rnd(B.vx[0], B.vx[1]), vy: rnd(B.vy[0], B.vy[1]), life: rnd(B.life[0], B.life[1]),
        color: B.colors[Math.floor(Math.random() * B.colors.length)], floor: y + size + rnd(0, B.floorJit),
      });
    },
    // fxlib.html 自己跑沙粒（遊戲有自己的粒子系統，數字一樣）
    stepParts(list, dt) {
      for (const q of list) { q.life -= dt; q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > q.floor) { q.y = q.floor; q.vy = 0; q.vx *= 0.8; } }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].life <= 0) list.splice(i, 1);
    },
    drawParts(ctx, list) { for (const q of list) { ctx.globalAlpha = Math.min(1, q.life * 1.5); ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, 3, 3); } ctx.globalAlpha = 1; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
