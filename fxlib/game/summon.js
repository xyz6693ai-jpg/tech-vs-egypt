// 工單34：召喚物（無人機、機械狗、蜂群、衛星）的動作和屬性光
//   工單36：遊戲改用 P.glow（沿輪廓的光、不帶粒子、沒有腳下圓環）；drawAura 留著給展示頁看舊樣子
//   drawAura(ctx, x, y, r, el, col, t, seed, lite)：身上一圈屬性色光暈＋一點粒子
//     火＝橘紅光＋火星往上飄、冰＝淡藍霜晶繞著閃、毒＝綠泡泡往上冒、雷＝黃色小電弧亂閃、詛咒＝紫煙往上散
//     lite＝省電畫質：只畫光暈，不畫粒子
//   drawLink(ctx, x0, y0, x1, y1, col, t, lite)：背包格子到召喚物的淡淡訊號線（虛線往外流＋一顆訊號點）；lite＝一條淡直線
//   launch(from, to, k)：開戰時從背包格子飛出去／跳出來，k＝0～1，回傳 {x, y}
//   dogPose(run, bite, t, seed)：機械狗的動作（跑：身體上下彈、前後搖；咬：往前撲再彈回來），回傳 {dy, rot, dx, sx}
// 不靠遊戲的任何東西，數字都在 P
(function () {
  const P = {
    glow: { a: 1, pulse: 0.25, hz: 3.2, k: 1.12, blur: 14 }, // 工單60 D1：k 不用了（光跟本體一樣大，只靠 blur 往外暈）。工單36：屬性光＝沿召喚物輪廓往外發光（亮度、一明一暗多少、多快、往外放大多少、模糊）；遊戲畫在 js/fx.js fxDrawWeapon（p.auraCol）
    aura: { r: 1.0, a: 0.8, pulse: 0.25, hz: 3.2, ring: 0.7, add: true }, // 光暈半徑（×召喚物大小）、亮度、一明一暗多少、多快
    parts: { n: 7, size: 1.4 }, // 每隻幾顆粒子
    link: { a: 0.26, w: 1.3, dash: 5, gap: 6, flow: 26, dot: 2.2, dotHz: 0.9, col: '#7ff4ff' }, // 訊號線：亮度、粗細、虛線、往外流多快、訊號點
    launch: { t: 0.55, arc: 46 }, // 開戰飛出去：幾秒、拋多高
    dog: { bob: 4.5, bobHz: 11, sway: 0.09, lunge: 11, back: 0.3, squash: 0.08, dustEvery: 0.07, dustN: 2, dustCol: '#d8bf8a', dustSize: [4, 8] },
    lite: { dustEvery: 0.16, dustN: 1, maxParticles: 90 }, // 省電畫質
  };
  const hs = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function drawAura(ctx, x, y, r, el, col, t, seed, lite) {
    const A = P.aura, rr = r * A.r * (1 + 0.06 * Math.sin(t * A.hz + seed));
    const a = A.a * (1 - A.pulse + A.pulse * (0.5 + 0.5 * Math.sin(t * A.hz + seed)));
    ctx.save();
    if (A.add) ctx.globalCompositeOperation = 'lighter'; // 加亮（在沙地、牆上也看得出顏色）
    const g = ctx.createRadialGradient(x, y, rr * 0.15, x, y, rr);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.6, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    if (A.ring) { ctx.strokeStyle = rgba(col, a * A.ring); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y + rr * 0.45, rr * 0.7, rr * 0.18, 0, 0, Math.PI * 2); ctx.stroke(); } // 腳下（飛的：身體下面）一圈淡淡的屬性色
    if (!lite) {
      const n = P.parts.n;
      for (let i = 0; i < n; i++) {
        const h1 = hs(i, seed), h2 = hs(i + 9, seed), ph = (t * (0.6 + h2 * 0.5) + h1) % 1;
        if (el === 'fire') { // 火星：從身上往上飄、越飄越暗
          const px = x + (h1 - 0.5) * rr * 1.3 + Math.sin(t * 5 + i) * 2, py = y + rr * 0.3 - ph * rr * 1.5;
          ctx.fillStyle = ph < 0.4 ? '#fff0a0' : '#ff8a2e'; ctx.globalAlpha = 1 - ph;
          const z = 2.2 * P.parts.size; ctx.fillRect(px - z / 2, py - z / 2, z, z);
        } else if (el === 'ice') { // 霜晶：繞著身體慢慢轉、一閃一閃
          const an = h1 * 6.28 + t * 0.8, px = x + Math.cos(an) * rr * 0.75, py = y + Math.sin(an) * rr * 0.5, s = 2.4 * P.parts.size;
          ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 3 + i * 1.7));
          ctx.fillStyle = '#e6fbff'; ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.6, py); ctx.lineTo(px, py + s); ctx.lineTo(px - s * 0.6, py); ctx.closePath(); ctx.fill();
        } else if (el === 'poison') { // 綠泡：往上冒、慢慢變大、最後破掉
          const px = x + (h1 - 0.5) * rr * 1.2, py = y + rr * 0.25 - ph * rr * 1.1, br = (1.2 + ph * 2.4) * P.parts.size;
          ctx.globalAlpha = ph > 0.85 ? (1 - ph) / 0.15 : 0.85; ctx.strokeStyle = '#9dff6a'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(px, py, br, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(125,255,90,.25)'; ctx.fill();
        } else if (el === 'bolt') { // 小電弧：一下這裡一下那裡（大約一半時間有）
          const f = Math.floor(t * 9 + i * 3.3);
          if (hs(f, seed + i) < 0.45) continue;
          const an = hs(f + 1, seed) * 6.28, px = x + Math.cos(an) * rr * 0.55, py = y + Math.sin(an) * rr * 0.45;
          ctx.globalAlpha = 0.9; ctx.strokeStyle = '#fff6a0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px, py);
          let qx = px, qy = py; for (let j = 0; j < 3; j++) { qx += Math.cos(an) * 3 + (hs(f + j, i) - 0.5) * 6; qy += Math.sin(an) * 3 + (hs(f + j + 5, i) - 0.5) * 6; ctx.lineTo(qx, qy); }
          ctx.stroke();
        } else if (el === 'curse') { // 紫煙：一團一團往上散開
          const px = x + (h1 - 0.5) * rr + Math.sin(t * 1.5 + i) * 3, py = y - ph * rr * 1.2, sr = (2 + ph * 5) * P.parts.size;
          ctx.globalAlpha = 0.4 * (1 - ph); ctx.fillStyle = '#b070ff';
          ctx.beginPath(); ctx.arc(px, py, sr, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  function drawLink(ctx, x0, y0, x1, y1, col, t, lite) {
    const L = P.link, c = col || L.col;
    ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = L.w; ctx.lineCap = 'round';
    if (lite) { ctx.globalAlpha = L.a * 0.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore(); return; }
    ctx.globalAlpha = L.a; ctx.setLineDash([L.dash, L.gap]); ctx.lineDashOffset = -t * L.flow;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
    const k = (t * L.dotHz) % 1; // 訊號點從格子跑到召喚物
    ctx.globalAlpha = Math.min(1, L.a * 3) * Math.sin(k * Math.PI); ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, L.dot, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function launch(from, to, k) {
    const e = 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
    return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - Math.sin(e * Math.PI) * P.launch.arc };
  }
  function dogPose(run, bite, t, seed) {
    const D = P.dog, out = { dy: 0, rot: 0, dx: 0, sx: 1 };
    if (run) { out.dy = -Math.abs(Math.sin(t * D.bobHz + seed)) * D.bob; out.rot = Math.sin(t * D.bobHz * 2 + seed) * D.sway * 0.5 + Math.cos(t * D.bobHz + seed) * D.sway * 0.5; }
    if (bite != null) { // bite：0→1（咬的進度）：前半撲出去、後半彈回來還會往後縮一點
      const k = bite;
      out.dx = k < 0.45 ? D.lunge * Math.sin((k / 0.45) * Math.PI / 2) : D.lunge * (Math.cos(((k - 0.45) / 0.55) * Math.PI) * 0.5 + 0.5) * (1 + D.back) - D.lunge * D.back * Math.sin(((k - 0.45) / 0.55) * Math.PI);
      out.rot += -0.22 * Math.sin(Math.min(1, k / 0.45) * Math.PI / 2) * (1 - Math.max(0, (k - 0.45) / 0.55));
      out.sx = 1 + D.squash * Math.sin(k * Math.PI);
    }
    return out;
  }
  window.FXLIB = window.FXLIB || {};
  FXLIB.summon = { P, drawAura, drawLink, launch, dogPose };
})();
