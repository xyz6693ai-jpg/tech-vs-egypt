// 《金字塔駭客》簡單圖形：色塊＋大符號，全部用程式畫
'use strict';

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 道具符號（白色線條），s 是符號大小
function drawSymbol(ctx, id, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineWidth = Math.max(2, s * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s / 2;
  switch (id) {
    case 'drone': { // 四旋翼
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.6, r * 0.6);
      ctx.moveTo(r * 0.6, -r * 0.6); ctx.lineTo(-r * 0.6, r * 0.6);
      ctx.stroke();
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.beginPath(); ctx.arc(dx * r * 0.62, dy * r * 0.62, r * 0.3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'laser': { // 砲口＋光束
      ctx.fillRect(-r, -r * 0.3, r * 0.8, r * 0.6);
      ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(r, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.4); ctx.lineTo(r, 0); ctx.lineTo(r * 0.5, r * 0.4); ctx.stroke();
      break;
    }
    case 'tesla': { // 閃電
      ctx.beginPath();
      ctx.moveTo(r * 0.25, -r); ctx.lineTo(-r * 0.45, r * 0.1); ctx.lineTo(r * 0.15, r * 0.1);
      ctx.lineTo(-r * 0.25, r); ctx.lineTo(r * 0.5, -r * 0.2); ctx.lineTo(-r * 0.05, -r * 0.2); ctx.closePath();
      ctx.fill();
      break;
    }
    case 'dog': { // 機械狗頭
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.2); ctx.lineTo(-r * 0.45, -r * 0.95); ctx.lineTo(-r * 0.15, -r * 0.35);
      ctx.lineTo(r * 0.15, -r * 0.35); ctx.lineTo(r * 0.45, -r * 0.95); ctx.lineTo(r * 0.7, -r * 0.2);
      ctx.lineTo(r * 0.7, r * 0.35); ctx.lineTo(r * 0.25, r * 0.8); ctx.lineTo(-r * 0.25, r * 0.8); ctx.lineTo(-r * 0.7, r * 0.35);
      ctx.closePath(); ctx.stroke();
      ctx.fillRect(-r * 0.4, -r * 0.05, r * 0.22, r * 0.22);
      ctx.fillRect(r * 0.18, -r * 0.05, r * 0.22, r * 0.22);
      ctx.beginPath(); ctx.moveTo(-r * 0.2, r * 0.5); ctx.lineTo(0, r * 0.62); ctx.lineTo(r * 0.2, r * 0.5); ctx.stroke();
      break;
    }
    case 'mortar': { // 斜砲管＋砲彈弧線
      ctx.save(); ctx.rotate(-Math.PI / 4);
      ctx.fillRect(-r * 0.25, -r * 0.2, r * 0.5, r * 1.0);
      ctx.restore();
      ctx.fillRect(-r * 0.8, r * 0.55, r * 1.1, r * 0.3);
      ctx.setLineDash([r * 0.15, r * 0.15]);
      ctx.beginPath(); ctx.moveTo(r * 0.1, -r * 0.4); ctx.quadraticCurveTo(r * 0.5, -r * 1.1, r * 0.9, -r * 0.2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(r * 0.9, -r * 0.2, r * 0.14, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'sun': { // 圓盤＋光芒
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
        ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); ctx.stroke();
      }
      break;
    }
    case 'jar': { // 罈子
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.7); ctx.lineTo(r * 0.3, -r * 0.7);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.3, r * 0.5, r * 0.8);
      ctx.lineTo(-r * 0.5, r * 0.8);
      ctx.quadraticCurveTo(-r * 0.75, -r * 0.3, -r * 0.3, -r * 0.7);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * 0.85, r * 0.22, Math.PI, 0); ctx.fill();
      break;
    }
    case 'eye': { // 眼睛
      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 0.85, r, 0); ctx.quadraticCurveTo(0, r * 0.85, -r, 0);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-r * 0.2, r * 0.35); ctx.lineTo(-r * 0.35, r * 0.95); ctx.stroke();
      break;
    }
    case 'ankh': { // 生命符號
      ctx.beginPath(); ctx.ellipse(0, -r * 0.5, r * 0.3, r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.1); ctx.lineTo(0, r);
      ctx.moveTo(-r * 0.6, 0); ctx.lineTo(r * 0.6, 0); ctx.stroke();
      break;
    }
    // ---- 工單05 新道具 ----
    case 'swarm': { // 三架小無人機
      for (const [dx, dy] of [[-0.45, 0.35], [0.45, 0.35], [0, -0.45]]) {
        ctx.beginPath();
        ctx.moveTo(dx * r + r * 0.32, dy * r); ctx.lineTo(dx * r - r * 0.22, dy * r - r * 0.24); ctx.lineTo(dx * r - r * 0.22, dy * r + r * 0.24);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'frost': // 雪花
      drawElemGlyph(ctx, 'ice', 0, 0, r);
      break;
    case 'sonic': { // 一圈一圈的聲波
      ctx.beginPath(); ctx.arc(-r * 0.55, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
      for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(-r * 0.55, 0, r * 0.38 * i, -0.9, 0.9); ctx.stroke(); }
      break;
    }
    case 'drill': { // 鑽頭
      ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.8); ctx.lineTo(r * 0.5, -r * 0.8); ctx.lineTo(0, r); ctx.closePath(); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const y0 = -r * 0.5 + i * r * 0.45;
        ctx.beginPath(); ctx.moveTo(-r * 0.4 + i * r * 0.12, y0); ctx.lineTo(r * 0.38 - i * r * 0.12, y0 + r * 0.22); ctx.stroke();
      }
      break;
    }
    case 'sat': { // 衛星＋往下的光
      ctx.fillRect(-r * 0.2, -r * 0.95, r * 0.4, r * 0.4);
      ctx.fillRect(-r * 0.95, -r * 0.88, r * 0.6, r * 0.26); ctx.fillRect(r * 0.35, -r * 0.88, r * 0.6, r * 0.26);
      ctx.beginPath(); ctx.moveTo(-r * 0.15, -r * 0.5); ctx.lineTo(-r * 0.4, r); ctx.lineTo(r * 0.4, r); ctx.lineTo(r * 0.15, -r * 0.5); ctx.closePath();
      ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
      break;
    }
    case 'beetle': { // 聖甲蟲推太陽
      ctx.beginPath(); ctx.arc(0, -r * 0.62, r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.42, r * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.3); ctx.lineTo(0, r * 0.82); ctx.stroke();
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * r * 0.4, r * 0.05); ctx.lineTo(sx * r * 0.85, -r * 0.2); ctx.moveTo(sx * r * 0.4, r * 0.5); ctx.lineTo(sx * r * 0.85, r * 0.75); ctx.stroke();
      }
      break;
    }
    case 'mask': { // 法老頭巾＋臉
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.85); ctx.lineTo(r * 0.4, -r * 0.85); ctx.lineTo(r * 0.9, r * 0.6); ctx.lineTo(r * 0.45, r * 0.6);
      ctx.lineTo(r * 0.3, r * 0.95); ctx.lineTo(-r * 0.3, r * 0.95); ctx.lineTo(-r * 0.45, r * 0.6); ctx.lineTo(-r * 0.9, r * 0.6); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.32, -r * 0.1); ctx.lineTo(-r * 0.08, -r * 0.1); ctx.moveTo(r * 0.08, -r * 0.1); ctx.lineTo(r * 0.32, -r * 0.1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.12, r * 0.4); ctx.lineTo(r * 0.12, r * 0.4); ctx.stroke();
      break;
    }
    case 'papyrus': { // 捲軸
      ctx.strokeRect(-r * 0.55, -r * 0.7, r * 1.1, r * 1.4);
      ctx.beginPath(); ctx.ellipse(0, -r * 0.7, r * 0.7, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, r * 0.7, r * 0.7, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.3 + i * r * 0.3); ctx.lineTo(r * 0.3, -r * 0.3 + i * r * 0.3); ctx.stroke(); }
      break;
    }
    case 'obelisk': { // 方尖碑
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.3, -r * 0.65); ctx.lineTo(r * 0.38, r * 0.9); ctx.lineTo(-r * 0.38, r * 0.9); ctx.lineTo(-r * 0.3, -r * 0.65); ctx.closePath(); ctx.fill();
      break;
    }
    case 'ra': drawElemGlyph(ctx, 'fire', 0, 0, r); break;
    case 'khonsu': drawElemGlyph(ctx, 'ice', 0, 0, r); break;
    case 'cobra': drawElemGlyph(ctx, 'poison', 0, 0, r); break;
    case 'set': drawElemGlyph(ctx, 'bolt', 0, 0, r); break;
    case 'curse': drawElemGlyph(ctx, 'curse', 0, 0, r); break;
  }
  ctx.restore();
}

// 階級顏色（二～五階）
// 工單18：屬性顏色調亮、調淡（跟白色混）
function paleElem(el, a = 0.3, mix = 0.45) {
  const n = parseInt(ELEMS[el].color.slice(1), 16), m = v => Math.round(v + (255 - v) * mix);
  return `rgba(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)},${a})`;
}
function roundRectPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function tierStar(g, x, y, r, fill) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fillStyle = fill; g.fill();
}
const TIER_COLORS = [null, '#7dffb0', '#c77dff', '#ffa53d', '#ff3dd8'];
// 屬性小圖（白線，不寫字）：r 是半徑
function drawElemGlyph(ctx, el, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color || '#fff'; ctx.fillStyle = color || '#fff';
  ctx.lineWidth = Math.max(1.5, r * 0.16); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (el) {
    case 'fire': // 火焰
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.9, -r * 0.1, r * 0.55, r * 0.55); ctx.quadraticCurveTo(0, r * 1.05, -r * 0.55, r * 0.55);
      ctx.quadraticCurveTo(-r * 0.8, 0, -r * 0.2, -r * 0.35); ctx.quadraticCurveTo(-r * 0.1, -r * 0.1, 0, -r); ctx.fill();
      break;
    case 'ice': // 雪花
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        const dx = Math.cos(a) * r, dy = Math.sin(a) * r;
        ctx.beginPath(); ctx.moveTo(-dx, -dy); ctx.lineTo(dx, dy); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
      break;
    case 'poison': // 毒滴
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.8, r * 0.1, r * 0.55, r * 0.5);
      ctx.arc(0, r * 0.38, r * 0.56, 0.2, Math.PI - 0.2); ctx.quadraticCurveTo(-r * 0.8, r * 0.1, 0, -r); ctx.fill();
      break;
    case 'bolt': // 閃電
      ctx.beginPath();
      ctx.moveTo(r * 0.3, -r); ctx.lineTo(-r * 0.5, r * 0.12); ctx.lineTo(r * 0.05, r * 0.12);
      ctx.lineTo(-r * 0.3, r); ctx.lineTo(r * 0.55, -r * 0.2); ctx.lineTo(0, -r * 0.2); ctx.closePath(); ctx.fill();
      break;
    case 'curse': // 符文眼
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 0.9, r, 0); ctx.quadraticCurveTo(0, r * 0.9, -r, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, r * 0.45); ctx.lineTo(0, r); ctx.moveTo(-r * 0.3, r * 0.8); ctx.lineTo(r * 0.3, r * 0.8); ctx.stroke();
      break;
  }
  ctx.restore();
}

// 道具外形：把格子拼成一個多邊形，往內縮 pad，轉角是圓的
function shapePath(ctx, cells, x, y, u, pad, rad) {
  const set = new Set(cells.map(p => p.join(',')));
  const has = (a, b) => set.has(`${a},${b}`);
  const next = new Map();
  for (const [cx, cy] of cells) {
    if (!has(cx, cy - 1)) next.set(`${cx},${cy}`, [cx + 1, cy]);
    if (!has(cx + 1, cy)) next.set(`${cx + 1},${cy}`, [cx + 1, cy + 1]);
    if (!has(cx, cy + 1)) next.set(`${cx + 1},${cy + 1}`, [cx, cy + 1]);
    if (!has(cx - 1, cy)) next.set(`${cx},${cy + 1}`, [cx, cy]);
  }
  // 順時針串起來
  const start = next.keys().next().value.split(',').map(Number);
  const pts = [start];
  let cur = next.get(start.join(','));
  for (let guard = 0; guard < 100 && cur.join(',') !== start.join(','); guard++) { pts.push(cur); cur = next.get(cur.join(',')); }
  // 拿掉一直線上的點
  const poly = pts.filter((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
  });
  // 往內縮：每個點沿兩條邊的內側法線移 pad
  const n = poly.length;
  const pix = poly.map((p, i) => {
    const a = poly[(i - 1 + n) % n], b = poly[(i + 1) % n];
    const d1 = [Math.sign(p[0] - a[0]), Math.sign(p[1] - a[1])], d2 = [Math.sign(b[0] - p[0]), Math.sign(b[1] - p[1])];
    const nx = -d1[1] - d2[1], ny = d1[0] + d2[0];
    return [x + p[0] * u + nx * pad, y + p[1] * u + ny * pad];
  });
  ctx.beginPath();
  const last = pix[n - 1], first = pix[0];
  ctx.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pix[i], q = pix[(i + 1) % n];
    const len = Math.min(Math.hypot(p[0] - pix[(i - 1 + n) % n][0], p[1] - pix[(i - 1 + n) % n][1]), Math.hypot(q[0] - p[0], q[1] - p[1]));
    ctx.arcTo(p[0], p[1], q[0], q[1], Math.min(rad, len / 2));
  }
  ctx.closePath();
}

// 外框：攻擊型青藍發光、輔助型（埃及遺物）金色發光
const FRAME = { atk: '#45e6ff', buf: '#ffd34d' };

// 階級徽章自己找位置（蜂群用）：每一格的四個角都試，挑蓋到圖最少的那個角
const badgeCache = new Map();
function badgeSpot(item, cells, u, pad, r) {
  const key = `${item.id}|${item.rot || 0}|${Math.round(u)}`;
  if (badgeCache.has(key)) return badgeCache.get(key);
  let best = null;
  try {
    const w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1;
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * u); cv.height = Math.ceil(h * u);
    const g = cv.getContext('2d');
    if (!drawItemArt(g, item, 0, 0, u)) return null;
    const data = g.getImageData(0, 0, cv.width, cv.height).data;
    const off = pad + r + 1;
    let bestCost = Infinity;
    // 從右下角開始試（一樣少就用原本的位置）
    const order = [...cells].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    for (const [cx, cy] of order) for (const [ex, ey] of [[1, 1], [0, 1], [1, 0], [0, 0]]) {
      const px = ex ? (cx + 1) * u - off : cx * u + off, py = ey ? (cy + 1) * u - off : cy * u + off;
      let cost = 0;
      for (let yy = Math.floor(py - r - 2); yy <= py + r + 2; yy++) for (let xx = Math.floor(px - r - 2); xx <= px + r + 2; xx++) {
        if ((xx - px) ** 2 + (yy - py) ** 2 > (r + 2) ** 2 || xx < 0 || yy < 0 || xx >= cv.width || yy >= cv.height) continue;
        cost += data[(yy * cv.width + xx) * 4 + 3];
      }
      if (cost < bestCost - 1e-6) { bestCost = cost; best = [px, py]; }
    }
  } catch (e) { best = null; }
  if (artImg(ITEM_ART[item.id])) badgeCache.set(key, best);
  return best;
}

// 畫一個道具：x,y 是左上角，u 是一格多大；item 有 id、tier，轉過的有 rot
function drawItem(ctx, item, x, y, u, opts = {}) {
  const def = ITEMS[item.id];
  const cells = item.cells || rotCells(def.cells, item.rot || 0);
  const w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1;
  const pad = 3;
  const frame = FRAME[def.kind];
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  // 正式美術圖：框用 A04 拼、道具圖放裡面；圖還沒載好就先用下面的色塊
  const dpr = Math.min(3, ctx.getTransform ? Math.abs(ctx.getTransform().a) || 1 : 2);
  const fcv = typeof frameCanvas === 'function' && artImg(ITEM_ART[item.id]) ? frameCanvas(def.kind, cells, u, Math.round(dpr * 2) / 2) : null;
  if (fcv) {
    if (opts.glow) { // 連線發光：外面一圈光
      ctx.save(); ctx.shadowColor = opts.glow; ctx.shadowBlur = 16;
      shapePath(ctx, cells, x, y, u, pad, 10); ctx.strokeStyle = opts.glow; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    ctx.drawImage(fcv, x, y, w * u, h * u);
    // 原本的外框顏色規則：科技青、遺物金（細線描在框外緣）
    shapePath(ctx, cells, x, y, u, 1.5, u * 0.22);
    ctx.lineWidth = 1.5; ctx.strokeStyle = frame; ctx.globalAlpha *= 0.55; ctx.stroke(); ctx.globalAlpha = opts.alpha != null ? opts.alpha : 1;
    if (def.elemOf) { // 屬性遺物：框裡面一圈屬性顏色
      shapePath(ctx, cells, x, y, u, u * 0.2, u * 0.12);
      ctx.lineWidth = 1.5; ctx.strokeStyle = ELEMS[def.elemOf].color; ctx.globalAlpha *= 0.8; ctx.stroke(); ctx.globalAlpha = opts.alpha != null ? opts.alpha : 1;
    }
    // 工單18（挑款 4A，調亮調淡）：自己的屬性＝整格淡淡的底色
    const own = def.elemOf || (def.elem ? Object.keys(def.elem)[0] : null);
    if (own) {
      ctx.save(); shapePath(ctx, cells, x, y, u, pad + 1, u * 0.16); ctx.clip();
      ctx.fillStyle = paleElem(own, 0.30); ctx.fillRect(x, y, w * u, h * u); ctx.restore();
    }
    drawItemArt(ctx, item, x, y, u);
    if (opts.flash) {
      ctx.save(); shapePath(ctx, cells, x, y, u, pad, 10); ctx.clip();
      ctx.fillStyle = `rgba(255,255,255,${opts.flash})`; ctx.fillRect(x, y, w * u, h * u); ctx.restore();
    }
  } else {
  ctx.shadowColor = opts.glow || frame;
  ctx.shadowBlur = opts.glow ? 18 : 8;
  shapePath(ctx, cells, x, y, u, pad, 10);
  ctx.fillStyle = def.color;
  ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = frame; ctx.stroke();
  ctx.shadowBlur = 0;
  if (opts.flash) {
    ctx.fillStyle = `rgba(255,255,255,${opts.flash})`;
    ctx.fill();
  }
  // 屬性遺物：底下一圈屬性顏色
  if (def.elemOf) {
    shapePath(ctx, cells, x, y, u, pad + 5, 7);
    ctx.lineWidth = 2; ctx.strokeStyle = ELEMS[def.elemOf].color; ctx.stroke();
  }
  // 符號：長方形放正中間；不規則形狀放在「轉角」那一格（鄰居最多的格子）
  let sx, sy, ss;
  if (cells.length === w * h) { sx = x + (w * u) / 2; sy = y + (h * u) / 2; ss = Math.min(w, h) * u * 0.58; }
  else {
    const set = new Set(cells.map(p => p.join(',')));
    let best = cells[0], bn = -1;
    for (const [cx, cy] of cells) {
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => set.has(`${cx + a},${cy + b}`)).length;
      if (nb > bn) { bn = nb; best = [cx, cy]; }
    }
    sx = x + (best[0] + 0.5) * u; sy = y + (best[1] + 0.5) * u; ss = u * 0.62;
  }
  drawSymbol(ctx, item.id, sx, sy, ss);
  }
  // 工單18（挑款 2A 改）：每件都放「★階數」，很小，放在左上角那一格的左上角
  if (!opts.noTier) {
    let tl = cells[0];
    for (const p of cells) if (p[1] < tl[1] || (p[1] === tl[1] && p[0] < tl[0])) tl = p;
    const fs = Math.max(8, Math.min(10, u * 0.2)), bh = fs + 3, bw = fs * 1.75 + 2;
    const bx = x + tl[0] * u + pad + 1, by = y + tl[1] * u + pad + 1;
    ctx.save();
    ctx.fillStyle = 'rgba(8,6,14,.62)'; roundRectPath(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
    tierStar(ctx, bx + bh * 0.5, by + bh / 2, fs * 0.42, item.tier >= TIER_MAX ? '#fff3a0' : '#ffd34d');
    ctx.fillStyle = '#fff'; ctx.font = `900 ${fs}px -apple-system, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(String(item.tier), bx + bh * 0.5 + fs * 0.45, by + bh / 2 + 0.5);
    ctx.restore();
  }
  // 工單22：色邊（外框上一段顏色）：沒貼對色＝暗暗的裝飾；同色遺物貼上去＝亮起來
  if (item.edge && typeof drawEdgeSeg === 'function') drawEdgeSeg(ctx, item, x, y, u, !!opts.edgeLit);
  // 工單18（挑款 4A）：吸到旁邊遺物的屬性＝右上角小圓點（一個屬性一顆）
  if (opts.absorb && opts.absorb.length) {
    let tr = cells[0];
    for (const p of cells) if (p[1] < tr[1] || (p[1] === tr[1] && p[0] > tr[0])) tr = p;
    const r = Math.max(3, Math.min(4.5, u * 0.09));
    opts.absorb.forEach((el, i) => {
      const dx = x + (tr[0] + 1) * u - pad - r - 2 - i * (r * 2 + 2), dy = y + tr[1] * u + pad + r + 2;
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fillStyle = paleElem(el, 1, 0.25); ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(10,8,16,.9)'; ctx.stroke();
    });
  }
  // 工單18：外框平常不發光；拖著遺物經過時，會被它影響的武器外框才亮
  if (opts.hot) {
    const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    ctx.save(); shapePath(ctx, cells, x, y, u, 2, u * 0.2); ctx.strokeStyle = opts.hot;
    ctx.globalAlpha = 0.3 + 0.2 * Math.sin(now * 10); ctx.lineWidth = 8; ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
  }
  if (opts.selected) {
    shapePath(ctx, cells, x, y, u, 1, 11);
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  ctx.restore();
}

// 怪物
function drawMonster(ctx, m, t) {
  if (typeof drawMonsterArt === 'function' && drawMonsterArt(ctx, m, m.x, m.y, t)) return; // 正式圖＋動作
  const def = MONSTERS[m.type];
  const s = def.size;
  const bob = Math.sin(t * 8 + m.seed) * (m.attacking ? 0 : 2);
  const x = m.x, y = m.y + bob;
  ctx.save();
  // 正式美術圖（臉朝左，不翻轉）；圖還沒載好就用下面的色塊
  const artTop = null;
  if (artTop == null) {
  ctx.fillStyle = def.color;
  switch (m.type) {
    case 'scarab':
      ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7fe0a0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s * 0.6, y); ctx.stroke();
      ctx.fillStyle = '#16402a';
      ctx.beginPath(); ctx.arc(x - s * 0.95, y, s * 0.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'mummy':
      roundRect(ctx, x - s * 0.6, y - s * 1.2, s * 1.2, s * 2.2, 6); ctx.fill();
      ctx.strokeStyle = '#a89870'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(x - s * 0.6, y - s * 0.7 + i * s * 0.45);
        ctx.lineTo(x + s * 0.6, y - s * 0.9 + i * s * 0.45); ctx.stroke();
      }
      ctx.fillStyle = '#ff3b3b';
      ctx.fillRect(x - s * 0.35, y - s * 0.95, 4, 4);
      break;
    case 'jackal':
      roundRect(ctx, x - s * 0.7, y - s * 0.6, s * 1.4, s * 1.6, 6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - s * 0.6, y - s * 0.6); ctx.lineTo(x - s * 0.4, y - s * 1.4); ctx.lineTo(x - s * 0.15, y - s * 0.6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + s * 0.1, y - s * 0.6); ctx.lineTo(x + s * 0.3, y - s * 1.4); ctx.lineTo(x + s * 0.5, y - s * 0.6); ctx.fill();
      ctx.fillStyle = '#f0c419'; ctx.fillRect(x - s * 0.7, y + s * 0.2, s * 1.4, 4);
      ctx.fillStyle = '#ffe14d'; ctx.fillRect(x - s * 0.45, y - s * 0.25, 4, 4);
      break;
    case 'anubis':
      roundRect(ctx, x - s * 0.6, y - s * 0.8, s * 1.2, s * 1.9, 8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - s * 0.5, y - s * 0.8); ctx.lineTo(x - s * 0.3, y - s * 1.7); ctx.lineTo(x - s * 0.05, y - s * 0.8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + s * 0.1, y - s * 0.8); ctx.lineTo(x + s * 0.3, y - s * 1.7); ctx.lineTo(x + s * 0.5, y - s * 0.8); ctx.fill();
      ctx.fillStyle = '#f0c419';
      ctx.fillRect(x - s * 0.6, y - s * 0.1, s * 1.2, 6);
      ctx.fillRect(x - s * 0.6, y + s * 0.3, s * 1.2, 4);
      ctx.fillStyle = '#ff2e4d'; ctx.fillRect(x - s * 0.35, y - s * 0.55, 6, 6);
      ctx.strokeStyle = '#f0c419'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - s * 0.9, y - s * 1.2); ctx.lineTo(x - s * 0.9, y + s * 1.1); ctx.stroke();
      break;
  }
  // 被打閃白
  if (m.flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = Math.min(1, m.flash * 6);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y - s * 0.2, s * 1.9, 0, Math.PI * 2); ctx.fill();
  }
  // 屬性狀態：冰（藍）、毒（綠）罩一層顏色
  const tint = m.frozenT > 0 ? 'rgba(160,230,255,.6)' : m.slowT > 0 ? 'rgba(127,216,255,.35)' : (m.poison && m.poison.length) ? 'rgba(125,255,90,.3)' : null;
  if (tint) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 1;
    ctx.fillStyle = tint;
    ctx.beginPath(); ctx.arc(x, y - s * 0.2, s * 1.9, 0, Math.PI * 2); ctx.fill();
  }
  }
  ctx.restore();
  ctx.save();
  // 冰凍：外面一塊冰
  if (m.frozenT > 0) {
    if (artTop != null) roundRect(ctx, x - s * 1.1, artTop - 2, s * 2.2, y + s * MONSTER_FIT[m.type].foot - artTop + 4, 5);
    else roundRect(ctx, x - s * 1.05, y - s * 1.5, s * 2.1, s * 2.6, 5);
    ctx.fillStyle = 'rgba(190,240,255,.35)'; ctx.fill();
    ctx.strokeStyle = '#dff8ff'; ctx.lineWidth = 2; ctx.stroke();
  }
  // 燒：頭上冒小火
  if (m.burnT > 0) {
    for (let i = 0; i < 3; i++) {
      const fx = x + (i - 1) * s * 0.55, fy = y - s * 0.9 - ((t * 3 + i * 0.37 + m.seed) % 1) * s;
      ctx.globalAlpha = 0.85;
      drawElemGlyph(ctx, 'fire', fx, fy, 4 + (i % 2) * 2, i % 2 ? '#ffd34d' : ELEMS.fire.color);
    }
  }
  // 毒：綠色泡泡
  if (m.poison && m.poison.length) {
    ctx.fillStyle = ELEMS.poison.color;
    for (let i = 0; i < Math.min(4, m.poison.length); i++) {
      const f = (t * 1.2 + i * 0.27 + m.seed) % 1;
      ctx.globalAlpha = 1 - f;
      ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.1 + m.seed) * s * 0.7, y - f * s * 1.6, 2 + i * 0.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 詛咒：紫色符文在頭上轉
  if (m.curseT > 0) {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = ELEMS.curse.color; ctx.lineWidth = 2; ctx.shadowColor = ELEMS.curse.color; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.ellipse(x, y + s * 0.85, s * 1.1, s * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = t * 2.5 + (i / 3) * Math.PI * 2;
      drawElemGlyph(ctx, 'curse', x + Math.cos(a) * s * 1.1, y + s * 0.85 + Math.sin(a) * s * 0.35 - 6, 4.5, ELEMS.curse.color);
    }
  }
  ctx.restore();
  // 血條
  const bw = s * 2;
  const pct = Math.max(0, m.hp / m.maxHp);
  const by = artTop != null ? artTop - 6 : y - s * (def.boss ? 1.95 : 1.6) - 6;
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x - bw / 2, by, bw, 4);
  ctx.fillStyle = def.boss ? '#ff2e4d' : '#ff6b6b';
  ctx.fillRect(x - bw / 2, by, bw * pct, 4);
  // 抗性：血條左邊一個屬性顏色的小圖（不寫字）
  const rk = m.res1; // 工單14：抗性看章節（spawn 時寫在 m.res1）
  if (rk) {
    const rx = x - bw / 2 - 7, ry = by + 2, rr = def.boss ? 7 : 5.5;
    const ic = typeof artImg === 'function' ? artImg(`ic_${rk}`) : null;
    if (ic) { // A01 切出來的屬性圖示（縮小）
      const ih = rr * 2.6, iw = ih * ic.naturalWidth / ic.naturalHeight;
      ctx.drawImage(ic, rx - iw / 2 - 1, ry - ih / 2, iw, ih);
      return;
    }
    ctx.beginPath(); ctx.arc(rx, ry, rr + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = ELEMS[rk].color; ctx.stroke();
    drawElemGlyph(ctx, rk, rx, ry, rr * 0.75, ELEMS[rk].color);
  }
}

// 玩家（左邊的駭客基地）
function drawPlayer(ctx, x, y, t, hurt) {
  const bn = typeof baseArtName === 'function' ? baseArtName() : 'base';
  const im = typeof artImg === 'function' ? (artImg(bn) || artImg('base')) : null;
  if (im) { // 工單16：駭客基地 A103（外觀可換 A104），圖還沒載好先用 A28
    const dh = 84, dw = dh * im.naturalWidth / im.naturalHeight;
    const left = x - dw / 2, top = y + 24 - dh;
    ctx.drawImage(im, left, top, dw, dh);
    if (bn === 'A103' && typeof fxHackerIdle === 'function') fxHackerIdle(ctx, left, top, dw, dh, t); // 工單19 待機：駭客打字
    if (hurt > 0) {
      const tt = tinted(artImg(bn) ? bn : 'base', '#ff2e4d');
      if (tt) { ctx.save(); ctx.globalAlpha = Math.min(0.32, hurt * 1.3); ctx.drawImage(tt, left, top, dw, dh); ctx.restore(); }
    }
    return;
  }
  ctx.save();
  ctx.fillStyle = '#1b2a44';
  roundRect(ctx, x - 22, y - 46, 44, 70, 8); ctx.fill();
  ctx.strokeStyle = '#2f9bff'; ctx.lineWidth = 2; ctx.stroke();
  // 螢幕
  ctx.fillStyle = '#0a1220'; ctx.fillRect(x - 15, y - 38, 30, 22);
  ctx.fillStyle = '#3cff9a';
  for (let i = 0; i < 3; i++) ctx.fillRect(x - 12, y - 34 + i * 6, 8 + ((t * 7 + i * 3) % 14), 2);
  // 天線
  ctx.strokeStyle = '#6cc7ff';
  ctx.beginPath(); ctx.moveTo(x, y - 46); ctx.lineTo(x, y - 60); ctx.stroke();
  ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff4d6a' : '#6cc7ff';
  ctx.beginPath(); ctx.arc(x, y - 62, 3, 0, Math.PI * 2); ctx.fill();
  if (hurt > 0) {
    ctx.globalAlpha = Math.min(0.7, hurt * 3);
    ctx.fillStyle = '#ff2e4d';
    roundRect(ctx, x - 22, y - 46, 44, 70, 8); ctx.fill();
  }
  ctx.restore();
}
