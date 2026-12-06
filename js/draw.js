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
  }
  ctx.restore();
}

// 階級顏色（二～五階）
const TIER_COLORS = [null, '#7dffb0', '#c77dff', '#ffa53d', '#ff3dd8'];
// 外框：攻擊型青藍發光、輔助型（埃及遺物）金色發光
const FRAME = { atk: '#45e6ff', buf: '#ffd34d' };

// 畫一個道具方塊：x,y,w,h 是像素範圍
function drawItemBlock(ctx, item, x, y, w, h, opts = {}) {
  const def = ITEMS[item.id];
  const pad = 3;
  const frame = FRAME[def.kind];
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  ctx.shadowColor = opts.glow || frame;
  ctx.shadowBlur = opts.glow ? 18 : 8;
  roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 10);
  ctx.fillStyle = def.color;
  ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = frame; ctx.stroke();
  ctx.shadowBlur = 0;
  if (opts.flash) {
    ctx.fillStyle = `rgba(255,255,255,${opts.flash})`;
    ctx.fill();
  }
  const s = Math.min(w, h) * 0.58;
  drawSymbol(ctx, item.id, x + w / 2, y + h / 2, s);
  // 階級：右下角數字徽章（一階不標）
  if (item.tier > 1 && !opts.noTier) {
    const r = Math.max(8, Math.min(12, Math.min(w, h) * 0.2));
    const bx = x + w - pad - r - 1, by = y + h - pad - r - 1;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = TIER_COLORS[item.tier - 1];
    if (item.tier === TIER_MAX) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 10; }
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 2; ctx.strokeStyle = '#111'; ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.font = `900 ${Math.round(r * 1.4)}px -apple-system, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(item.tier), bx, by + 1);
  }
  if (opts.selected) {
    roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 11);
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  ctx.restore();
}

// 怪物
function drawMonster(ctx, m, t) {
  const def = MONSTERS[m.type];
  const s = def.size;
  const bob = Math.sin(t * 8 + m.seed) * (m.attacking ? 0 : 2);
  const x = m.x, y = m.y + bob;
  ctx.save();
  if (m.slowT > 0) ctx.globalAlpha = 1;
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
  ctx.restore();
  // 冰藍色（無）／血條
  const bw = s * 2;
  const pct = Math.max(0, m.hp / m.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x - bw / 2, y - s * (def.boss ? 1.95 : 1.6) - 6, bw, 4);
  ctx.fillStyle = def.boss ? '#ff2e4d' : '#ff6b6b';
  ctx.fillRect(x - bw / 2, y - s * (def.boss ? 1.95 : 1.6) - 6, bw * pct, 4);
}

// 玩家（左邊的駭客基地）
function drawPlayer(ctx, x, y, t, hurt) {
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
