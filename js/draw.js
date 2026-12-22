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
// 工單56 A2：階級色統一（總控 12/18 定）：1 階白灰、2 階綠、3 階藍、4 階紫、5 階金；背包★底色、格子外框、戰場 tierGlow（fx.js）都用這套
// 工單70 #4：道具外框顏色只代表屬性（火橘紅、冰淺藍、毒綠、雷黃、詛咒紫、沒屬性中性銀灰）；等級只看左上角 ★ 小牌
const FRAME_NONE = '#aab4c2';
function itemFrameColor(item, def) { const el = def.born || (item.edge && item.edge.el) || def.elemOf; return el && ELEMS[el] ? ELEMS[el].color : FRAME_NONE; }
const TIER_HUE = [null, '#c9ced6', '#3ddc6a', '#3d8bff', '#b05cff', '#ffc23d'];
const TIER_COLORS = [null, TIER_HUE[2], TIER_HUE[3], TIER_HUE[4], TIER_HUE[5]]; // 舊的用法：TIER_COLORS[階-1]（合成特效顏色）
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

// 工單24：背包格子外觀。數字照母圖清單「階級光暈 調整台」董事長存的設定（cards/glowcfg）
const CELL_LOOK = FXLIB.pack.P; // 工單26：數字搬到 fxlib/game/look.js（FXLIB.pack），一個都沒改
function cellClip(ctx, cells, x, y, u) { shapePath(ctx, cells, x, y, u, u * 0.06, u * 0.18); ctx.clip(); }
const tintCellCache = new Map();
function litPcb(col) { // 電路板圖整張換成屬性色（色相換掉、亮暗不變）
  let cv = tintCellCache.get(col);
  if (cv) return cv;
  const im = artImg('A114-cell');
  if (!im) return null;
  cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
  const g = cv.getContext('2d');
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'hue'; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
  tintCellCache.set(col, cv);
  return cv;
}
function drawCellBack(ctx, item, def, cells, x, y, u, w, h, opts) {
  ctx.save();
  cellClip(ctx, cells, x, y, u);
  ctx.fillStyle = def.kind === 'atk' ? '#121a26' : '#1a1712';
  ctx.fillRect(x, y, w * u, h * u);
  const cxm = x + (w * u) / 2, cym = y + (h * u) / 2;
  const pat = (img, s) => { // 整張圖鋪滿，圖的中心對到道具中心
    const p = ctx.createPattern(img, 'repeat');
    if (!p) return;
    const m = new DOMMatrix().translateSelf(cxm - (img.width * s) / 2, cym - (img.height * s) / 2).scaleSelf(s, s);
    p.setTransform(m); ctx.fillStyle = p; ctx.fillRect(x, y, w * u, h * u);
  };
  if (def.kind === 'atk') {
    const im = artImg('A114-cell');
    if (im) {
      const s = (u * CELL_LOOK.pcbScale) / im.naturalWidth;
      const L = opts.edgeLit && typeof edgeLocal === 'function' ? edgeLocal(item) : null;
      const lit = L ? litPcb(ELEMS[L.el].color) : null;
      if (lit) {
        if (opts.__litOnly) { ctx.clearRect(x, y, w * u, h * u); pat(lit, s); ctx.restore(); return; } // 工單69：只要屬性電路板（存起來給「亮一下」那層用）
        pat(lit, s);
        if (opts.__noPulse) { ctx.restore(); return; } // 工單69：存起來的底圖不含會閃的那層（閃的那層每格另外貼）
        const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
        const b = CELL_LOOK.litBright * (1 - Math.cos((now / CELL_LOOK.litSp) * Math.PI * 2)) / 2; // 亮度 1→1.6→1
        if (b > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= b; pat(lit, s); }
      } else pat(im, s);
    }
  } else {
    const im = artImg('A132-cell');
    if (im) {
      pat(im, (u * (CELL_LOOK.muralK || 2.6)) / im.naturalWidth); // 工單27：A132 是可以接起來的磚牆，一格只看到約兩排磚（整張鋪滿，接縫對齊）
      if (def.elemOf) { ctx.globalAlpha *= CELL_LOOK.muralTint; ctx.fillStyle = ELEMS[def.elemOf].color; ctx.fillRect(x, y, w * u, h * u); }
    }
  }
  ctx.restore();
}
// 階級內光的形狀：每一格像調整台那樣是正中間的圓形漸層；跟同一件道具的別格相連的那一邊不發光（大小圖都一樣）
const glowMaskCache = new Map();
function glowMask(cells, u, rb) {
  const k = 1.5, key = `${cellsKey(cells)}|${Math.round(u)}|${rb ? 1 : 0}`;
  let m = glowMaskCache.get(key);
  if (m) return m;
  const set = new Set(cells.map(p => p.join(',')));
  const has = (a, b) => set.has(`${a},${b}`);
  const w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1;
  const P = Math.ceil(Math.max(w, h) * u * 0.06), W = Math.ceil((w * u + P * 2) * k), H = Math.ceil((h * u + P * 2) * k);
  const fi = u * CELL_LOOK.frameIn, half = u / 2 - fi;           // 框內緣到格子中心
  const R = half * 2 * (CELL_LOOK.glowSize / 2) * Math.SQRT2;    // 142% 圓的「最遠角」半徑（CSS radial-gradient circle 的預設）
  const stops = rb ? CELL_LOOK.rainbowStops : CELL_LOOK.glowStops;
  const ramp = t => { if (t <= stops[0][0]) return stops[0][1]; for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [a, va] = stops[i - 1], [b, vb] = stops[i]; return va + (vb - va) * (t - a) / (b - a); } return stops[stops.length - 1][1]; };
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const px = i / k - P, py = j / k - P, cx = Math.floor(px / u), cy = Math.floor(py / u);
    let a = 1;
    if (has(cx, cy)) {
      let ox = px - (cx + 0.5) * u, oy = py - (cy + 0.5) * u;
      const zx = (ox > 0 && has(cx + 1, cy)) || (ox < 0 && has(cx - 1, cy));
      const zy = (oy > 0 && has(cx, cy + 1)) || (oy < 0 && has(cx, cy - 1));
      let r;
      if (zx && zy && !has(cx + Math.sign(ox), cy + Math.sign(oy))) { // 凹進去的角
        r = Math.max(0, R * 0.71 - Math.hypot(u / 2 - Math.abs(ox), u / 2 - Math.abs(oy)));
      } else r = Math.hypot(zx ? 0 : ox, zy ? 0 : oy);
      a = ramp(r / R);
    }
    const o = (j * W + i) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  m = { cv, P };
  if (glowMaskCache.size > 200) glowMaskCache.clear();
  glowMaskCache.set(key, m);
  return m;
}
let glowTmp = null;
function drawTierGlow(ctx, item, cells, x, y, u, w, h) {
  const G0 = CELL_LOOK.glow[item.tier];
  if (!G0) return; // 1 階沒光
  const m = glowMask(cells, u, !!G0.rainbow);
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const W = w * u, H = h * u, cxm = x + W / 2, cym = y + H / 2;
  ctx.save();
  cellClip(ctx, cells, x, y, u);
  if (!G0.rainbow) {
    const ph = (1 - Math.cos((now / G0.sp) * Math.PI * 2)) / 2, [s0, s1] = CELL_LOOK.pulse, s = s0 + (s1 - s0) * ph;
    ctx.globalAlpha *= G0.a;
    ctx.translate(cxm, cym); ctx.scale(s, s);
    ctx.drawImage(m.cv, -W / 2 - m.P, -H / 2 - m.P, W + m.P * 2, H + m.P * 2);
  } else if (ctx.createConicGradient) { // 5 階：彩虹慢慢轉，形狀跟內光一樣
    const cw = m.cv.width, ch = m.cv.height;
    if (!glowTmp) glowTmp = document.createElement('canvas');
    if (glowTmp.width < cw || glowTmp.height < ch) { glowTmp.width = Math.max(glowTmp.width, cw); glowTmp.height = Math.max(glowTmp.height, ch); }
    const g = glowTmp.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, glowTmp.width, glowTmp.height);
    const cg = g.createConicGradient((now / G0.rot) * Math.PI * 2, cw / 2, ch / 2);
    CELL_LOOK.rainbow.forEach((c, i) => cg.addColorStop(i / CELL_LOOK.rainbow.length, c)); cg.addColorStop(1, CELL_LOOK.rainbow[0]);
    g.fillStyle = cg; g.fillRect(0, 0, cw, ch);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m.cv, 0, 0);
    ctx.globalAlpha *= G0.a;
    ctx.drawImage(glowTmp, 0, 0, cw, ch, x - m.P, y - m.P, W + m.P * 2, H + m.P * 2);
  }
  ctx.restore();
}
// 拖遺物經過：會被影響的格子「裡面」亮（under＝畫在道具圖下面的一層；over＝圖上面淡淡一層）
function drawCellHot(ctx, cells, x, y, u, w, h, col, k) {
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  ctx.save(); cellClip(ctx, cells, x, y, u);
  ctx.globalAlpha *= k * (CELL_LOOK.hotA + CELL_LOOK.hotPulse * Math.sin(now * 8));
  ctx.fillStyle = col; ctx.fillRect(x, y, w * u, h * u);
  if (k >= 1) { // 裡面一圈亮邊（在框的內緣，不畫在外框上）
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 1.8); shapePath(ctx, cells, x, y, u, u * CELL_LOOK.frameIn + 2, u * 0.14);
    ctx.lineWidth = CELL_LOOK.hotW; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.stroke();
  }
  ctx.restore();
}

// 工單69 效能：背包道具每格都重畫底圖、外框、編譯邊、★章（裡面有好幾個 clip 和 shadowBlur），手機很吃。
//  改成這幾層各畫一次存起來（道具、階級、轉向、編譯邊、亮不亮、格子大小一樣就共用），每格只貼圖；
//  會動的（亮著的電路板閃、階級內光呼吸、蓄力縮放、開火閃）照舊每格畫。看起來跟原本一樣。
const ITEM_LAYER = { on: true, max: 120 };
const itemLayerCache = new Map();
function itemLayerSprite(key, W, H, M, k, paint) {
  let cv = itemLayerCache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil((W + M * 2) * k)); cv.height = Math.max(1, Math.ceil((H + M * 2) * k));
  const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, M * k, M * k);
  paint(g);
  if (itemLayerCache.size > ITEM_LAYER.max) itemLayerCache.clear();
  itemLayerCache.set(key, cv);
  return cv;
}
function drawItemLayered(ctx, item, def, cells, x, y, u, w, h, fcv, opts) {
  const k = Math.abs(ctx.getTransform().a) || 1, W = w * u, H = h * u, pad = 3;
  const M0 = 3, M1 = Math.ceil(Math.min(u * 0.4, 18)); // 底和框只要留一點邊；編譯邊有光暈，多留一點
  const lit = !!opts.edgeLit, eg = item.edge ? `${item.edge.cell},${item.edge.dir},${item.edge.el}` : '';
  const base = `${item.id}|${item.tier}|${item.rot || 0}|${Math.round(u * 100)}|${k}`;
  const blit = (cv, M) => ctx.drawImage(cv, x - M, y - M, W + M * 2, H + M * 2);
  // 1. 格子底（電路板／壁畫），不含會閃的
  blit(itemLayerSprite(`u|${base}|${eg}|${lit}`, W, H, M0, k, g => drawCellBack(g, item, def, cells, 0, 0, u, w, h, { edgeLit: lit, __noPulse: true })), M0);
  if (lit && def.kind === 'atk') { // 亮著的編譯邊：屬性電路板 1→1.6→1 閃（跟 drawCellBack 一樣的算法）
    const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    const b = CELL_LOOK.litBright * (1 - Math.cos((now / CELL_LOOK.litSp) * Math.PI * 2)) / 2;
    if (b > 0.01) {
      const lc = itemLayerSprite(`l|${base}|${eg}`, W, H, M0, k, g => drawCellBack(g, item, def, cells, 0, 0, u, w, h, { edgeLit: true, __litOnly: true }));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= b; blit(lc, M0); ctx.restore();
    }
  }
  drawTierGlow(ctx, item, cells, x, y, u, w, h); // 會呼吸，照舊每格畫
  const frameL = g => { // 框＋細外框（階級色）＋屬性遺物內圈
    g.drawImage(fcv, 0, 0, W, H);
    shapePath(g, cells, 0, 0, u, 1.5, u * 0.22);
    g.lineWidth = 2.4; g.strokeStyle = itemFrameColor(item, def); g.globalAlpha = 0.9; g.stroke(); g.globalAlpha = 1; // 工單70 #4：外框顏色只看屬性
    if (def.elemOf) { shapePath(g, cells, 0, 0, u, u * 0.2, u * 0.12); g.lineWidth = 1.5; g.strokeStyle = ELEMS[def.elemOf].color; g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1; }
  };
  const edgeL = g => { // 編譯邊＋★章
    if (item.edge && typeof drawEdgeSeg === 'function') drawEdgeSeg(g, item, 0, 0, u, lit);
    if (!opts.noTier) drawTierBadge(g, item, cells, 0, 0, u, pad, opts.tierK || 1);
  };
  const still = (!opts.artK || opts.artK === 1) && !opts.flash;
  if (still) { // 沒在蓄力、沒在閃：框＋圖＋編譯邊＋★章 一張貼完
    blit(itemLayerSprite(`a|${base}|${eg}|${lit}|${opts.noTier ? 1 : 0}|${opts.tierK || 1}`, W, H, M1, k, g => { frameL(g); drawItemArt(g, item, 0, 0, u, true); edgeL(g); }), M1);
  } else {
    blit(itemLayerSprite(`f|${base}`, W, H, M0, k, frameL), M0);
    if (opts.artK && opts.artK !== 1) { // 蓄力時圖縮一點、開火彈大一下（圖本身已經存好）
      const cx = x + W / 2, cy = y + H / 2; ctx.save(); ctx.translate(cx, cy); ctx.scale(opts.artK, opts.artK); ctx.translate(-cx, -cy);
      drawItemArt(ctx, item, x, y, u, true); ctx.restore();
    } else drawItemArt(ctx, item, x, y, u, true);
    if (opts.flash) FXLIB.tierup.overlay(ctx, x, y, W, H, opts.flash, g => shapePath(g, cells, x, y, u, pad, 10));
    blit(itemLayerSprite(`e|${base}|${eg}|${lit}|${opts.noTier ? 1 : 0}|${opts.tierK || 1}`, W, H, M1, k, edgeL), M1);
  }
  if (opts.selected) { shapePath(ctx, cells, x, y, u, 1, 11); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
}
// 工單69 效能：冷卻「灰轉彩」用的灰圖：整件道具畫一次 → 去色（跟原本 saturation 一樣）→ 壓暗，存起來
function itemGray(ctx, item, x, y, u, lit, q) {
  if (!ITEM_LAYER.on || !ctx.getTransform || ctx.getTransform().b || ctx.getTransform().c) return null;
  const k = Math.abs(ctx.getTransform().a) || 1, w = item.w, h = item.h, W = w * u, H = h * u, M = 2;
  const eg = item.edge ? `${item.edge.cell},${item.edge.dir},${item.edge.el}` : '';
  const key = `g|${item.id}|${item.tier}|${item.rot || 0}|${Math.round(u * 100)}|${k}|${eg}|${lit}|${q.sat}|${q.dark}`;
  const cv = itemLayerSprite(key, W, H, M, k, g => {
    drawItem(g, item, 0, 0, u, { edgeLit: lit, noTier: true });
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const cw = g.canvas.width, ch = g.canvas.height;
    const t = document.createElement('canvas'); t.width = cw; t.height = ch; const tg = t.getContext('2d'); tg.drawImage(g.canvas, 0, 0); // 原圖留一份當形狀
    g.globalCompositeOperation = 'saturation'; g.globalAlpha = q.sat; g.fillStyle = '#808080'; g.fillRect(0, 0, cw, ch);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(0,0,0,${q.dark})`; g.fillRect(0, 0, cw, ch);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(t, 0, 0); // 只留道具有畫的地方（跟原本只灰格子裡面一樣）
    g.restore();
  });
  return { cv, x: x - M, y: y - M, w: W + M * 2, h: H + M * 2 };
}
function drawTierBadge(ctx, item, cells, x, y, u, pad, k = 1) { // k：工單72 §九 暫存區的★小一點（0.78），貼左上角
  let tl = cells[0];
  for (const p of cells) if (p[1] < tl[1] || (p[1] === tl[1] && p[0] < tl[0])) tl = p;
  const fs = Math.max(k < 1 ? 8.5 : 10, Math.min(15, u * 0.3) * k);
  const bx = x + tl[0] * u + pad * k, by = y + tl[1] * u + pad * k;
  const txt = '★' + item.tier;
  ctx.save();
  ctx.font = `900 ${fs}px -apple-system, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(txt).width, bw = tw + fs * 0.5, bh = fs * 1.2;
  roundRectPath(ctx, bx, by, bw, bh, bh * 0.4);
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 3; ctx.fillStyle = TIER_HUE[item.tier] || CELL_LOOK.starColor; ctx.fill();
  ctx.shadowBlur = 0; ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.stroke();
  ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(txt, bx + fs * 0.25, by + bh / 2 + 0.5);
  ctx.fillStyle = '#fff'; ctx.fillText(txt, bx + fs * 0.25, by + bh / 2 + 0.5);
  ctx.restore();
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
  const fcv = typeof frameCanvas === 'function' && artImg(ITEM_ART[item.id]) ? frameCanvas(def.kind, cells, u, Math.round(dpr * 2) / 2, true) : null;
  if (fcv && ITEM_LAYER.on && !opts.glow && !opts.hot && opts.alpha == null && !opts.dim && !opts.noLayer && ctx.getTransform && !ctx.getTransform().b && !ctx.getTransform().c) {
    drawItemLayered(ctx, item, def, cells, x, y, u, w, h, fcv, opts);
    ctx.restore();
    return;
  }
  if (fcv) {
    if (opts.glow) { // 連線發光：外面一圈光
      ctx.save(); ctx.shadowColor = opts.glow; ctx.shadowBlur = 16;
      shapePath(ctx, cells, x, y, u, pad, 10); ctx.strokeStyle = opts.glow; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    // 工單24：格子底圖（武器＝電路板、遺物＝埃及壁畫）＋階級內光，都在框裡面
    drawCellBack(ctx, item, def, cells, x, y, u, w, h, opts);
    drawTierGlow(ctx, item, cells, x, y, u, w, h); // 光從框的內緣往裡面透（框很厚，從最外緣算會被框蓋掉）
    if (opts.hot) drawCellHot(ctx, cells, x, y, u, w, h, opts.hot, 1);
    ctx.drawImage(fcv, x, y, w * u, h * u);
    // 原本的外框顏色規則：科技青、遺物金（細線描在框外緣）
    shapePath(ctx, cells, x, y, u, 1.5, u * 0.22); // 工單56 A2：細外框帶階級色
    ctx.lineWidth = 2.4; ctx.strokeStyle = itemFrameColor(item, def); ctx.globalAlpha *= 0.9; ctx.stroke(); // 工單70 #4：外框顏色只看屬性 ctx.globalAlpha = opts.alpha != null ? opts.alpha : 1;
    if (def.elemOf) { // 屬性遺物：框裡面一圈屬性顏色
      shapePath(ctx, cells, x, y, u, u * 0.2, u * 0.12);
      ctx.lineWidth = 1.5; ctx.strokeStyle = ELEMS[def.elemOf].color; ctx.globalAlpha *= 0.8; ctx.stroke(); ctx.globalAlpha = opts.alpha != null ? opts.alpha : 1;
    }
    // 工單24：拿掉工單18 的「整格屬性淡底色」（改由電路板／壁畫底、編譯邊亮不亮表示）
    if (opts.artK && opts.artK !== 1) { // 工單26：塔格子蓄力縮一點、開火彈大一下
      const cx = x + w * u / 2, cy = y + h * u / 2; ctx.save(); ctx.translate(cx, cy); ctx.scale(opts.artK, opts.artK); ctx.translate(-cx, -cy);
      drawItemArt(ctx, item, x, y, u, true); ctx.restore();
    } else drawItemArt(ctx, item, x, y, u, true);
    if (opts.hot) drawCellHot(ctx, cells, x, y, u, w, h, opts.hot, 0.35);
    if (opts.flash) FXLIB.tierup.overlay(ctx, x, y, w * u, h * u, opts.flash, g => shapePath(g, cells, x, y, u, pad, 10)); // 工單24：特效庫 fxlib/general/tierup.js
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
  if (opts.dim) { // 工單41：放在暫存區＝不能用：整件變灰、暗一點（拖回主背包就恢復原色）
    ctx.save(); ctx.globalAlpha = 1; shapePath(ctx, cells, x, y, u, 1, 10); ctx.clip();
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(x, y, w * u, h * u);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(6,9,16,.38)'; ctx.fillRect(x, y, w * u, h * u);
    ctx.restore();
  }
  // 工單18（挑款 2A 改）：每件都放「★階數」，很小，放在左上角那一格的左上角
  // 工單24：改成金色字 #ffd257＋細黑邊＋淡黑影，拿掉深色小底
  // 工單22：編譯邊（外框上一段顏色）：沒貼對色＝暗暗的裝飾；同色遺物貼上去＝亮起來
  if (item.edge && typeof drawEdgeSeg === 'function') drawEdgeSeg(ctx, item, x, y, u, !!opts.edgeLit);
  if (!opts.noTier) drawTierBadge(ctx, item, cells, x, y, u, pad, opts.tierK || 1); // （畫在編譯邊上面，不被粗邊蓋住） // 工單56 A2：★數字放大，底色照階級（1 白灰／2 綠／3 藍／4 紫／5 金）
  // 工單24：拿掉右上角屬性小圓點；拖遺物時的提示改在格子裡面亮（上面 drawCellHot），不動外框（外框留給編譯邊）
  if (opts.hot && !fcv) {
    const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    ctx.save(); shapePath(ctx, cells, x, y, u, pad + 2, 8); ctx.fillStyle = opts.hot;
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now * 8); ctx.fill(); ctx.restore();
  }
  if (opts.selected) {
    shapePath(ctx, cells, x, y, u, 1, 11);
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  ctx.restore();
}

// 怪物
function drawMonster(ctx, m, t) {
  if (m.riseT > 0 && !m._rising) { // 工單60 B4：噬魂蟲巢從沙裡升起：地面以下切掉、整隻從底下往上推（先快後慢）
    const b = monsterBox(m), u = 1 - m.riseT / (m.riseMax || 1), e = 1 - Math.pow(1 - u, 3);
    ctx.save(); ctx.beginPath(); ctx.rect(-60, -200, FIELD_W + 120, b.bottom + 200 + 1); ctx.clip();
    ctx.translate(Math.sin(t * 40) * (1 - e) * 1.5, (1 - e) * b.dh * 0.95);
    m._rising = true; drawMonster(ctx, m, t); m._rising = false; ctx.restore();
    return;
  }
  if (typeof drawMonsterArt === 'function' && drawMonsterArt(ctx, m, m.x, m.y + (m.qyv || 0), t)) return; // 正式圖＋動作（工單27：排隊的上下錯開一點）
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
    const dh = typeof heroH === 'function' ? heroH() : 84, dw = dh * im.naturalWidth / im.naturalHeight; // 工單26：戰鬥時主角放大一點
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
