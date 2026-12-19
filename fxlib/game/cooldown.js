// 特效庫｜這款遊戲專用｜塔格子的冷卻（工單26，挑款頁「塔改格子＋冷卻轉圈」，董事長 17:20 選 A：畫在戰鬥時縮小的背包格子上）
//   預設「灰轉彩」：還沒充好的部分是灰的，像時鐘一樣轉一圈慢慢變回彩色，全彩就開火、打完又變灰
//   蓄力：冷卻最後約 25%，格子裡的圖慢慢縮一點、後面的光越來越亮；開火時圖彈大一下、格子閃亮
//   其他樣式（圓圈、能量格、掃描填滿、邊框跑光）＝「冷卻造型」，設定裡切換（累積看廣告 10 次解鎖；測試模式全開）
// 用法：FXLIB.cooldown.draw(ctx, 樣式, { x, y, w, h }, p 0～1, 顏色, t, clip)（clip(ctx)＝畫出道具形狀的路徑，用來裁切）
//       FXLIB.cooldown.artK(p, pop)＝圖要縮放幾倍；FXLIB.cooldown.drawCharge(ctx, box, p, 顏色)＝蓄力光；drawPop(ctx, box, pop, 顏色, clip)＝開火閃
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    styles: ['gray', 'ring', 'seg', 'scan', 'edge'],
    names: { gray: '灰轉彩', ring: '圓圈', seg: '能量格', scan: '掃描填滿', edge: '邊框跑光' },
    gray: { sat: 1, dark: 0.35, hand: 0.5 },          // 灰的多灰（1＝全灰）、多暗、轉的那條指針多亮
    ring: { w: 3, back: 0.5 },
    seg: { gap: 2, h: 4, per: 9 },
    scan: { fillA: 0.16, gridA: 0.35 },
    edge: { w: 2.5, dot: 2.5 },
    ready: { at: 0.97, a: 0.4, blink: 40 },          // 快好了：白框閃
    charge: { at: 0.75, shrink: 0.1, glowA: 0.65, glowR: 0.6 }, // 蓄力：最後幾成開始、圖縮多少、後面的光多亮多大
    pop: { t: 0.18, k: 0.18, flashA: 0.5, blur: 18 }, // 開火：彈大多少、格子閃多亮、多久
    adUnlock: 10,                                    // 每種造型累積看幾次廣告解鎖（董事長 17:25 定）
  };
  const TAU = Math.PI * 2;
  function artK(p, pop, q = P) {
    if (pop > 0) return 1 + q.pop.k * (pop / q.pop.t);
    if (p > q.charge.at) return 1 - q.charge.shrink * (p - q.charge.at) / (1 - q.charge.at);
    return 1;
  }
  function drawCharge(ctx, b, p, col, q = P) {
    if (p <= q.charge.at) return;
    const k = (p - q.charge.at) / (1 - q.charge.at), cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.max(b.w, b.h) * q.charge.glowR;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = q.charge.glowA * k; ctx.fillStyle = g; ctx.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12); ctx.restore();
  }
  function drawPop(ctx, b, pop, col, clip, q = P) {
    if (!(pop > 0)) return;
    ctx.save(); ctx.globalAlpha = q.pop.flashA * pop / q.pop.t; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = q.pop.blur;
    if (clip) clip(ctx); else { ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); }
    ctx.fill(); ctx.restore();
  }
  // gray（工單69 效能，可不給）：{ cv, x, y, w, h } 這件道具先灰好、壓暗好的圖：灰轉彩直接貼這張（不用每格做 saturation 混色，手機很吃）
  function draw(ctx, style, b, p, col, t, clip, q = P, gray = null) {
    const { x, y, w, h } = b;
    ctx.save();
    if (clip) { clip(ctx); ctx.clip(); }
    if (style === 'ring') {
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2 - 2;
      ctx.fillStyle = `rgba(0,0,0,${q.ring.back})`; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, -Math.PI / 2 + p * TAU, Math.PI * 1.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = q.ring.w; ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, -Math.PI / 2, -Math.PI / 2 + p * TAU); ctx.stroke();
    } else if (style === 'seg') {
      const n = Math.max(4, Math.round(w / q.seg.per)), gap = q.seg.gap, bw = (w - 6 - gap * (n - 1)) / n, bh = q.seg.h, yy = y + h - bh - 3, lit = p * n;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, Math.min(1, lit - i)); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x + 3 + i * (bw + gap), yy, bw, bh);
        if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.fillRect(x + 3 + i * (bw + gap), yy, bw, bh); ctx.globalAlpha = 1; ctx.shadowBlur = 0; }
      }
    } else if (style === 'scan') {
      const fy = y + h - h * p; ctx.save(); ctx.beginPath(); ctx.rect(x, fy, w, y + h - fy); ctx.clip();
      ctx.fillStyle = col; ctx.globalAlpha = q.scan.fillA; ctx.fillRect(x, fy, w, y + h - fy); ctx.globalAlpha = q.scan.gridA;
      for (let gy = y + h - 4; gy > fy; gy -= 5) ctx.fillRect(x, gy, w, 1);
      ctx.restore(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.globalAlpha = 0.95; ctx.fillRect(x + 1, fy - 1, w - 2, 2);
    } else if (style === 'edge') {
      const L = 2 * (w + h) * p, pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]; let left = L;
      ctx.strokeStyle = col; ctx.lineWidth = q.edge.w; ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 0; i < 4 && left > 0; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], seg = Math.hypot(bx - ax, by - ay), k = Math.min(1, left / seg);
        ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); left -= seg;
        if (k < 1) { ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ax + (bx - ax) * k, ay + (by - ay) * k, q.edge.dot, 0, TAU); ctx.fill(); ctx.beginPath(); }
      }
      ctx.stroke();
    } else { // gray：灰轉彩（預設）
      if (p < 1) {
        const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h), a = -Math.PI / 2 + p * TAU;
        ctx.save(); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a, Math.PI * 1.5); ctx.closePath(); ctx.clip();
        if (gray && gray.cv) ctx.drawImage(gray.cv, gray.x, gray.y, gray.w, gray.h);
        else {
          ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = q.gray.sat; ctx.fillStyle = '#808080'; ctx.fillRect(x, y, w, h);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = `rgba(0,0,0,${q.gray.dark})`; ctx.fillRect(x, y, w, h);
        }
        ctx.restore();
        if (q.gray.hand > 0) { ctx.strokeStyle = `rgba(255,255,255,${q.gray.hand})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke(); }
      }
    }
    ctx.restore();
    if (p > q.ready.at) { ctx.save(); ctx.globalAlpha = q.ready.a + q.ready.a * Math.sin(t * q.ready.blink); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; if (clip) clip(ctx); else { ctx.beginPath(); ctx.rect(x + 0.5, y + 0.5, w - 1, h - 1); } ctx.stroke(); ctx.restore(); }
  }
  FXLIB.cooldown = { P, draw, artK, drawCharge, drawPop };
})(typeof window !== 'undefined' ? window : globalThis);
