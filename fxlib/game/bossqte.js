// 特效庫｜這款遊戲專用｜王招（工單36）
//   放招前「駭客・掃描鎖定」：框往內縮，縮到底那一下按 Ctrl+C 才算
//   打斷成功「駭客・錯誤彈窗」：王頭上跳出亂碼錯誤視窗、抖一下就關掉
//   放招：紅色驚嘆號＋紅邊（畫面震、警告音、慢動作由遊戲做）
//   教學框（駭客風：青色邊框、左上角「教學」小標籤）、手指（示範用，指尖在點上、手在下面不擋東西）
//   破解成功：金色圓盤＋放射光＋「破解成功」大字（照王招預覽頁那款）
//   上方提示列：一個字的提示圓、招名、一句話、倒數圈
// 用法（js/bossqte.js）：FXLIB.bossqte.scan(ctx, x, y, r, f, t)、error(ctx, x, y, e)、alert(ctx, W, H, e)、teach(ctx, x, y, w, h, 標題, 一句話, t, 顏色)、
//   hand(ctx, x, y, press)、success(ctx, x, y, e)、bar(ctx, x, y, w, 一個字, 招名, 一句話, 剩幾秒, 總秒數, 顏色, t)
// 不靠遊戲的任何東西，數字都在 P
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    scan: { col: '#4af0ff', hot: '#ff4d6a', from: 2.4, w: 3, corner: 0.32, label: '駭客・掃描鎖定', key: 'Ctrl+C' }, // 框從 r×from 縮到 r
    error: { t: 0.9, w: 168, h: 74, col: '#ff4d6a', glitch: 5, title: 'ERROR 0x7A3F', text: '王招中斷・存取被拒' },
    alert: { t: 0.55, edge: 46, col: '255,40,40', size: 66 },
    teach: { col: '#4af0ff', bg: 'rgba(6,20,36,.93)', tag: '教學', lineSize: 17, lineGap: 27 }, // 工單40：教學句字大小、行距
    success: { t: 0.85, col: '#ffcf62', ray: '#ffde76', size: 40 },
    hand: { size: 34 },
    bar: { bg: 'rgba(6,18,30,.92)', edge: '#946633', gold: '#ffcf62', red: '#ff514e', mint: '#64ffe0' },
  };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
  const txt = (c, s, x, y, size, col, align = 'center', stroke = 4, weight = 900) => {
    c.font = `${weight} ${size}px -apple-system, "PingFang TC", "Noto Sans TC", sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
    if (stroke) { c.lineWidth = stroke; c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineJoin = 'round'; c.strokeText(typeof richPlain === 'function' ? richPlain(s) : s, x, y); } // 工單40：{動:…} 這種標記不畫出來
    if (typeof elemFillText === 'function') elemFillText(c, s, x, y, col); else { c.fillStyle = col; c.fillText(s, x, y); } // 工單39：屬性字上色
  };
  // f：0＝剛開始（框最大）→1＝縮到底（該按 Ctrl+C）；超過 1 一點點＝寬容時間
  function scan(c, x, y, r, f, t) {
    const S = P.scan, k = Math.min(1, f), R = r * (S.from - (S.from - 1) * k * k), hot = f >= 0.85;
    const col = hot ? S.hot : S.col;
    c.save();
    c.strokeStyle = col; c.lineWidth = S.w + (hot ? 2 : 0); c.shadowColor = col; c.shadowBlur = hot ? 16 : 8;
    const L = R * S.corner;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { // 四個角的「鎖定框」
      c.beginPath(); c.moveTo(x + sx * R, y + sy * (R - L)); c.lineTo(x + sx * R, y + sy * R); c.lineTo(x + sx * (R - L), y + sy * R); c.stroke();
    }
    c.shadowBlur = 0; c.globalAlpha = 0.5; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x - R, y); c.lineTo(x - r * 0.25, y); c.moveTo(x + r * 0.25, y); c.lineTo(x + R, y); c.moveTo(x, y - R); c.lineTo(x, y - r * 0.25); c.moveTo(x, y + r * 0.25); c.lineTo(x, y + R); c.stroke();
    const sl = y - R + ((t * 3) % 1) * R * 2; c.globalAlpha = 0.35; c.fillStyle = col; c.fillRect(x - R, sl, R * 2, 2); // 掃描線
    c.globalAlpha = 1;
    // 縮到底的目標框（虛線）
    c.setLineDash([4, 4]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.strokeRect(x - r, y - r, r * 2, r * 2); c.setLineDash([]);
    txt(c, S.label, x, y - R - 12, 12, col, 'center', 3, 800);
    const kk = hot ? 1 + 0.12 * Math.sin(t * 40) : 1;
    c.translate(x, y + R + 16); c.scale(kk, kk);
    rr(c, -40, -11, 80, 22, 6); c.fillStyle = hot ? 'rgba(120,10,30,.9)' : 'rgba(6,20,36,.85)'; c.fill(); c.strokeStyle = col; c.lineWidth = 1.5; c.stroke();
    txt(c, hot ? `按 ${S.key}！` : S.key, 0, 0, 13, '#fff', 'center', 0, 900);
    c.restore();
  }
  // e：開始後幾秒
  function error(c, x, y, e) {
    const E = P.error; if (e > E.t) return;
    const k = e / E.t, pop = Math.min(1, e / 0.08), out = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    const w = E.w * (0.6 + 0.4 * pop), h = E.h * pop * out, gx = (Math.sin(e * 90) > 0.6 ? E.glitch : 0);
    c.save(); c.globalAlpha = out;
    for (const [dx, col] of [[-gx, 'rgba(74,240,255,.55)'], [gx, 'rgba(255,77,106,.55)']]) { rr(c, x - w / 2 + dx, y - h / 2, w, h, 6); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); } // 紅藍錯位（故障感）
    rr(c, x - w / 2, y - h / 2, w, h, 6); c.fillStyle = 'rgba(16,4,10,.92)'; c.fill(); c.strokeStyle = E.col; c.lineWidth = 2; c.stroke();
    if (h > 30) {
      c.fillStyle = E.col; c.fillRect(x - w / 2, y - h / 2, w, 16);
      txt(c, E.title, x - w / 2 + 8, y - h / 2 + 8, 11, '#fff', 'left', 0, 800); txt(c, '✕', x + w / 2 - 10, y - h / 2 + 8, 11, '#fff', 'center', 0);
      txt(c, E.text, x + gx * 0.5, y + 6, 15, '#fff', 'center', 3);
      c.globalAlpha = out * 0.6; c.fillStyle = '#ff9aab';
      for (let i = 0; i < 6; i++) c.fillRect(x - w / 2 + 6 + ((i * 37 + e * 300) % (w - 20)), y + h / 2 - 8, 10, 2);
    }
    c.restore();
  }
  function alert(c, W, H, e) {
    const A = P.alert; if (e > A.t + 0.3) return;
    const a = Math.max(0, 1 - Math.max(0, e - A.t) / 0.3);
    c.save();
    const g1 = (x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(${A.col},${0.7 * a})`); g.addColorStop(1, `rgba(${A.col},0)`); return g; };
    c.fillStyle = g1(0, 0, 0, A.edge); c.fillRect(0, 0, W, A.edge);
    c.fillStyle = g1(0, H, 0, H - A.edge); c.fillRect(0, H - A.edge, W, A.edge);
    c.fillStyle = g1(0, 0, A.edge, 0); c.fillRect(0, 0, A.edge, H);
    c.fillStyle = g1(W, 0, W - A.edge, 0); c.fillRect(W - A.edge, 0, A.edge, H);
    c.restore();
  }
  // 紅色驚嘆號（王頭上）
  function bang(c, x, y, e) {
    const A = P.alert; if (e > A.t + 0.3) return;
    const pop = Math.min(1, e / 0.1), a = Math.max(0, 1 - Math.max(0, e - A.t) / 0.3), s = A.size * (0.6 + 0.4 * pop) * (1 + 0.06 * Math.sin(e * 30));
    c.save(); c.globalAlpha = a; c.translate(x, y);
    c.shadowColor = 'rgba(255,40,40,.9)'; c.shadowBlur = 24;
    c.beginPath(); c.moveTo(0, -s * 0.55); c.lineTo(s * 0.5, s * 0.38); c.lineTo(-s * 0.5, s * 0.38); c.closePath();
    c.fillStyle = '#c91a22'; c.fill(); c.shadowBlur = 0; c.lineWidth = 3; c.strokeStyle = '#fff2cf'; c.stroke();
    txt(c, '!', 0, s * 0.06, s * 0.6, '#fff2cf', 'center', 0);
    c.restore();
  }
  function teach(c, x, y, w, h, title, line, t, col = P.teach.col) {
    const T = P.teach;
    c.save();
    rr(c, x, y, w, h, 8); c.fillStyle = T.bg; c.fill();
    c.shadowColor = col; c.shadowBlur = 10; c.strokeStyle = col; c.lineWidth = 2; c.stroke(); c.shadowBlur = 0;
    rr(c, x + 8, y - 9, 46, 18, 4); c.fillStyle = col; c.fill(); txt(c, T.tag, x + 31, y, 12, '#041722', 'center', 0, 900); // 左上角小標籤
    txt(c, title, x + w / 2, y + 22, 16, col, 'center', 3);
    // 工單40：line 可以是好幾行（陣列）；字 17 點、行距 27，太長就縮到放得下（最小 13）
    const L = Array.isArray(line) ? line : [line], T0 = T.lineSize || 17, gap = T.lineGap || 27, y0 = y + 50;
    L.forEach((s, i) => {
      let fs = T0; const plain = typeof richPlain === 'function' ? richPlain(s) : s;
      for (; fs > 13; fs -= 0.5) { c.font = `800 ${fs}px -apple-system, "PingFang TC", "Noto Sans TC", sans-serif`; if (c.measureText(plain).width <= w - 20) break; }
      txt(c, s, x + w / 2, y0 + i * gap, fs, '#fff', 'center', 3, 800);
    });
    c.restore();
  }
  // 手指：指尖在 (x,y)，手在下面右邊，不擋住要看的東西
  function hand(c, x, y, press) {
    const s = P.hand.size * (press ? 0.92 : 1);
    c.save(); c.translate(x, y); c.rotate(-0.35);
    c.globalAlpha = 0.95; c.fillStyle = '#fff4e2'; c.strokeStyle = '#1a1200'; c.lineWidth = 2;
    rr(c, -s * 0.13, 0, s * 0.26, s * 0.62, s * 0.13); c.fill(); c.stroke();                 // 食指
    rr(c, -s * 0.3, s * 0.45, s * 0.62, s * 0.62, s * 0.2); c.fill(); c.stroke();             // 手掌
    c.globalAlpha = press ? 0.9 : 0.5; c.strokeStyle = '#64ffe0'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, press ? 10 : 15, 0, Math.PI * 2); c.stroke();
    c.restore();
  }
  function success(c, x, y, e) {
    const S = P.success; if (e > S.t) return;
    const k = e / S.t, a = Math.min(1, (S.t - e) * 4);
    c.save(); c.globalAlpha = a; c.translate(x, y);
    const g = c.createRadialGradient(0, 0, 10, 0, 0, 200); g.addColorStop(0, 'rgba(251,174,32,.65)'); g.addColorStop(1, 'rgba(251,174,32,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 200, 0, Math.PI * 2); c.fill();
    c.save(); c.rotate(e * 0.55);
    for (let j = 0; j < 16; j++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 42); c.lineTo(7, 80); c.lineTo(0, 120 + 95 * k); c.lineTo(-7, 80); c.closePath(); c.fillStyle = S.ray + '99'; c.fill(); }
    c.restore();
    const R = 72 + 105 * k; c.strokeStyle = S.col; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, R * 0.82, 0, Math.PI * 2); c.stroke();
    for (let j = 0; j < 12; j++) { const an = j * Math.PI / 6 + e; c.fillStyle = S.col; c.fillRect(Math.cos(an) * R * 0.91 - 3, Math.sin(an) * R * 0.91 - 3, 6, 6); }
    txt(c, '破解成功', 0, 0, S.size, '#fff2cf', 'center', 7);
    c.restore();
  }
  // 上方提示列
  // 工單60 A4：中間那句放大約 1.5 倍（12.5→19px）、粗黑描邊、亮色；動作字（{動:…}）亮黃、輕輕跳；太長就縮到放得下（最小 15px）
  P.bar.h = 64; P.bar.lineSize = 19; P.bar.lineMin = 12.5; P.bar.act = '#ffe94a'; P.bar.hop = 1.6;
  function richLine(c, line, x, y, maxW, base, t) {
    const B = P.bar, segs = typeof richSegs === 'function' ? richSegs(line) : [{ t: String(line), col: null }];
    const ACT = typeof RICH_COL !== 'undefined' ? RICH_COL.動 : '#4af0ff';
    let fs = B.lineSize; const font = f => `900 ${f}px -apple-system, "PingFang TC", "Noto Sans TC", sans-serif`;
    const width = () => segs.reduce((a, g) => a + c.measureText(g.t).width, 0);
    c.font = font(fs); while (fs > B.lineMin && width() > maxW) { fs -= 0.5; c.font = font(fs); }
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    let cx = x, ai = 0;
    for (const g of segs) {
      const act = g.col === ACT, col = act ? B.act : g.col || base;
      const dy = act ? -Math.abs(Math.sin(t * 5 + ai * 0.7)) * B.hop * 2 : 0; if (act) ai++;
      c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.95)'; c.strokeText(g.t, cx, y + dy);
      c.fillStyle = col; c.fillText(g.t, cx, y + dy);
      cx += c.measureText(g.t).width;
    }
  }
  // 上方提示列
  function bar(c, x, y, w, op, name, line, left, total, col, t, lineCol = '#ffffff') {
    const B = P.bar, h = B.h;
    c.save();
    rr(c, x, y, w, h, 10); c.fillStyle = B.bg; c.fill(); c.strokeStyle = B.edge; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#51212a'; c.beginPath(); c.arc(x + 27, y + h / 2, 19, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#ff9783'; c.lineWidth = 2; c.stroke();
    txt(c, op, x + 27, y + h / 2 + 1, 24, '#fff2cf', 'center', 0);
    txt(c, name, x + 54, y + 16, 15, col, 'left', 3);
    richLine(c, line, x + 54, y + 42, w - 54 - 56, lineCol === '#d5edf5' ? '#ffffff' : lineCol, t);
    const cx = x + w - 27, cy = y + h / 2, f = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0, red = left <= 2;
    c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = red ? B.red : col; c.beginPath(); c.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); c.stroke();
    txt(c, left > 0 ? left.toFixed(1) : '✓', cx, cy + 1, 13, '#fff', 'center', 0);
    c.restore();
  }
  FXLIB.bossqte = { P, scan, error, alert, bang, teach, hand, success, bar, txt, rr };
})(typeof window !== 'undefined' ? window : globalThis);
