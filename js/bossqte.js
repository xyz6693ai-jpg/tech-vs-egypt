/* 工單36（12/16）：王招（照「王招定案規格 12隻」；這張做共用框架＋第 1～4 隻）
   - 數字在 js/balance.js：BOSS_QTE_RULE（共用）、BOSS_QTE（每隻一筆）
   - 流程：觸發（王血 75/50/25%＋中間每 12～20 秒）→ 掃描鎖定 1 秒（縮到底那一下按 Ctrl+C 打斷）
          → 放招（紅色驚嘆號、紅邊、震、警告音、0.5 秒慢動作）→ 第一次遇到：暫停、教學框＋手指示範一次
          → 倒數內用手指破解（戰鬥不停）→ 成功：破解成功特效＋全部武器傷害加成；失敗：照每隻王的懲罰
   - 畫在 #qteCanvas（整個畫面大小的一張透明 canvas，只有要用手指破解時才接手指）
   - 特效（掃描鎖定、錯誤彈窗、驚嘆號、教學框、手指、破解成功、提示列）在 fxlib/game/bossqte.js
   - 載入順序：boss.js 之後、game.js 之前（這裡只定義函式） */
'use strict';
const QR = () => BOSS_QTE_RULE;
const qteCv = document.getElementById('qteCanvas');
const qteCx = qteCv ? qteCv.getContext('2d') : null;
let qteDpr = 0;
const QFX = () => FXLIB.bossqte;
const QGOLD = '#ffcf62', QMINT = '#64ffe0', QRED = '#ff514e', QIVORY = '#fff2cf';
const qrand = (a, b) => a + Math.random() * (b - a);
const qpick = a => a[Math.floor(Math.random() * a.length)];
const qshuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const qdist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* ---------------- 座標：背包格子、王，換成整個畫面（390×732）的座標 ---------------- */
function qGeo() {
  const st = stageEl.getBoundingClientRect(), k = stageK || 1;
  const pr = packCanvas.getBoundingClientRect(), pk = pr.width / k / PACK_W;
  const { gx, gy } = gridOrigin(), { cols, rows } = packSize();
  const ox = (pr.left - st.left) / k, oy = (pr.top - st.top) / k, cs = CELL * pk;
  let x0 = cols, y0 = rows, x1 = -1, y1 = -1; // 開著的格子範圍（鎖著的格子不算）
  for (const k2 of G.open) { const cx = k2 % PACK_COLS, cy = Math.floor(k2 / PACK_COLS); if (cy >= rows) continue; x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy); }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = cols - 1; y1 = rows - 1; }
  const X = ox + gx * pk, Y = oy + gy * pk;
  return { x: X, y: Y, cs, cols, rows, w: cols * cs, h: rows * cs, o: { x: X + x0 * cs, y: Y + y0 * cs, w: (x1 - x0 + 1) * cs, h: (y1 - y0 + 1) * cs } };
}
function qItemRect(it, g = qGeo()) { return { x: g.x + it.x * g.cs, y: g.y + it.y * g.cs, w: it.w * g.cs, h: it.h * g.cs, cx: g.x + (it.x + it.w / 2) * g.cs, cy: g.y + (it.y + it.h / 2) * g.cs }; }
function qCellPt(x, y, g = qGeo()) { return { x: g.x + (x + 0.5) * g.cs, y: g.y + (y + 0.5) * g.cs }; }
function qBossPt(m) {
  const st = stageEl.getBoundingClientRect(), k = stageK || 1, fr = fieldCanvas.getBoundingClientRect(), kf = fr.width / k / FIELD_W, b = monsterBox(m);
  return { x: (fr.left - st.left) / k + m.x * kf, y: (fr.top - st.top) / k + (b.top + b.bottom) / 2 * kf, r: Math.max(26, (b.bottom - b.top) * kf * 0.42), top: (fr.top - st.top) / k + b.top * kf };
}
const qAtk = () => G.items.filter(w => ITEMS[w.id].kind === 'atk');
function qArt(w) { return artImg(itemArtName(w.id, w.tier)); }
function qDrawImg(c, im, x, y, w, h, rot = 0, a = 1) {
  if (!im || !im.naturalWidth) return false;
  const s = Math.min(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
  c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(im, -dw / 2, -dh / 2, dw, dh); c.restore();
  return true;
}

/* ---------------- 聲音（很短的嗶聲；手機靜音就沒聲音） ---------------- */
let qAc = null;
function qSound(type) {
  try {
    qAc = qAc || new (window.AudioContext || window.webkitAudioContext)(); if (qAc.state === 'suspended') qAc.resume();
    const seq = type === 'alert' ? [690, 390] : type === 'success' ? [440, 660, 880, 1320] : type === 'fail' ? [185, 112] : type === 'err' ? [1200, 300, 1200] : [860];
    seq.forEach((v, i) => {
      const o = qAc.createOscillator(), a = qAc.createGain(), t = qAc.currentTime + i * 0.075;
      o.type = type === 'alert' || type === 'err' ? 'square' : 'sine'; o.frequency.value = v; o.connect(a); a.connect(qAc.destination);
      a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(type === 'tap' ? 0.05 : 0.08, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + (type === 'tap' ? 0.08 : 0.24)); o.start(t); o.stop(t + 0.3);
    });
  } catch (e) { /* 沒有聲音也沒關係 */ }
}

/* ---------------- 武器的暫時狀態：停火、傷害倍率、掉階 ---------------- */
function qOff(w, label) { weaponOff(w, 999, label); }
function qOn(w, label) { if (w.offLabel === label) { w.offT = 0; w.offMax = 0; w.offLabel = null; } }
function qStatsDirty() { G.statCache = new Map(); wspotKey = ''; G.elemItems = countElemItems(); }
// 傷害倍率（damage() 裡乘）：破解成功的全武器加成 × 這把被甲蟲盯上減半
function qteDmgMul(src) {
  if (!src || !ITEMS[src.id] || ITEMS[src.id].kind !== 'atk') return 1;
  return (G.qteBonus > 0 ? 1 + QR().bonus : 1) * (src.qteMul || 1);
}
function qTierTick(dt) {
  let dirty = false;
  for (const w of G.items) if (w.qteTier) {
    w.qteTier.t -= dt;
    if (w.qteTier.t <= 0 || G.phase !== 'fight') { w.tier = Math.max(w.tier, w.qteTier.back); w.qteTier = null; dirty = true; }
  }
  if (dirty) qStatsDirty();
}
// 王關打完、王死了：全部恢復
function qteResetAll() {
  if (G.qte) qteAbort();
  G.qteBonus = 0;
  let dirty = false;
  for (const w of G.items) {
    if (w.qteTier) { w.tier = Math.max(w.tier, w.qteTier.back); w.qteTier = null; dirty = true; }
    w.qteMul = 1;
    for (const L of ['封印', '沙埋']) qOn(w, L);
  }
  if (dirty) qStatsDirty();
}

/* ---------------- 每隻王：放招時擺好、破解手勢、懲罰、畫 ---------------- */
const QTE_KIT = {
  // 1. 木乃伊王｜裹布封印：X 形繃帶封住背包（全部武器停火），沿箭頭一筆劃到底，兩條都劃斷才復火
  1: {
    cast(q) {
      q.bands = [[[0, 0], [1, 1]], [[1, 0], [0, 1]]].map(p => { const d = Math.random() < 0.5 ? p : [p[1], p[0]]; return { a: d[0], b: d[1], done: false }; });
      q.ws = qAtk(); for (const w of q.ws) qOff(w, '封印');
    },
    end(q) { for (const w of q.ws) qOn(w, '封印'); },
    fail() { return '繃帶自己鬆開了，全部復火'; },
    pts(q, f, g) { const o = g.o, P = ([x, y]) => ({ x: o.x - 6 + x * (o.w + 12), y: o.y - 6 + y * (o.h + 12) }); return { a: P(f.a), b: P(f.b) }; },
    press(q, p, g) {
      for (const f of q.bands) if (!f.done) { const s = this.pts(q, f, g); if (qdist(p, s.a) < 42) { q.drag = { band: f, max: 0 }; return; } }
      qTip('從箭尾的圓點開始劃');
    },
    move(q, p, g) {
      const d = q.drag; if (!d || !d.band) return;
      const { a, b } = this.pts(q, d.band, g), vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2)), off = Math.abs((p.x - a.x) * vy - (p.y - a.y) * vx) / Math.sqrt(L2);
      if (off > 44) { q.drag = null; qTip('偏離繃帶，從箭尾重劃'); return; }
      d.max = Math.max(d.max, t);
      if (d.max > 0.93) { d.band.done = true; q.drag = null; qGood(p); if (q.bands.every(f => f.done)) qteWin(); }
    },
    demo(q, u, g) { const f = q.bands.find(f => !f.done) || q.bands[0], s = this.pts(q, f, g); return { x: s.a.x + (s.b.x - s.a.x) * u, y: s.a.y + (s.b.y - s.a.y) * u }; },
    draw(c, q, g, t) {
      const o = g.o; c.save(); c.fillStyle = 'rgba(255,28,41,.16)'; c.fillRect(o.x, o.y, o.w, o.h); c.strokeStyle = QRED; c.lineWidth = 2; c.strokeRect(o.x, o.y, o.w, o.h); c.restore();
      for (const f of q.bands) {
        if (f.done) continue;
        const { a, b } = this.pts(q, f, g), L = qdist(a, b), an = Math.atan2(b.y - a.y, b.x - a.x);
        c.save(); c.translate(a.x, a.y); c.rotate(an);
        const gr = c.createLinearGradient(0, -15, 0, 15); gr.addColorStop(0, '#fce6a2'); gr.addColorStop(1, '#b78959');
        FXLIB.bossqte.rr(c, -6, -15, L + 12, 30, 7); c.fillStyle = gr; c.fill(); c.strokeStyle = '#593217'; c.lineWidth = 3; c.stroke();
        c.strokeStyle = 'rgba(134,96,54,.6)'; c.lineWidth = 2; for (let i = 6; i < L; i += 15) { c.beginPath(); c.moveTo(i - 6, -13); c.lineTo(i + 6, 13); c.stroke(); }
        const dd = q.drag && q.drag.band === f ? q.drag.max : 0;
        if (dd > 0) { c.fillStyle = 'rgba(100,255,224,.55)'; c.fillRect(0, -6, L * dd, 12); }
        c.fillStyle = '#63321b'; for (let k = 0.22; k < 0.95; k += 0.18) { const x = L * k; c.beginPath(); c.moveTo(x + 10, 0); c.lineTo(x - 5, -7); c.lineTo(x - 5, 7); c.closePath(); c.fill(); } // 箭頭
        c.fillStyle = '#122c38'; c.beginPath(); c.arc(0, 0, 13, 0, Math.PI * 2); c.fill(); c.strokeStyle = QMINT; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 9 + Math.sin(t * 8) * 1.5, 0, Math.PI * 2); c.stroke(); // 箭尾圓點
        c.restore();
      }
    },
  },
  // 2. 阿努比斯｜審判天秤：天秤一邊放著你最強的武器，空盤上亮出要秤的東西的影子；羽毛、心臟、聖甲蟲三選一拖上空盤
  2: {
    cast(q) { q.w = topWeapon() || qAtk()[0]; q.want = qpick(['feather', 'heart', 'scarab']); q.opts = qshuffle(['feather', 'heart', 'scarab']).map(k => ({ k, back: null })); q.side = qpick([-1, 1]); q.tilt = 0; },
    end() {},
    geo(q, g) {
      const cx = g.x + g.w / 2, top = g.y + 8, beamY = top + g.h * 0.2, arm = Math.min(g.w * 0.36, 120), tilt = (0.22 + 0.12 * q.tilt) * q.side;
      const pan = s => ({ x: cx + s * arm * Math.cos(tilt), y: beamY + s * arm * Math.sin(tilt) + 52 });
      const opts = q.opts.map((o, i) => ({ x: g.x + g.w * (0.2 + 0.3 * i), y: g.y + g.h - 34 }));
      return { cx, top, beamY, arm, tilt, empty: pan(q.side), full: pan(-q.side), opts };
    },
    press(q, p, g) {
      const G2 = this.geo(q, g);
      q.opts.forEach((o, i) => { if (!q.drag && !o.used && qdist(p, G2.opts[i]) < 34) q.drag = { i, p }; });
    },
    move(q, p) { if (q.drag) q.drag.p = p; },
    release(q, p, g) {
      const d = q.drag; q.drag = null; if (!d) return;
      const G2 = this.geo(q, g);
      if (qdist(p, G2.empty) > 56) { qTip('拖到空盤上再放手'); return; }
      if (q.opts[d.i].k === q.want) { qGood(p); qteWin(); return; }
      q.tilt++; G.qte.rate += BOSS_QTE[2].wrongSpeed; qTip('拖錯了！天秤更歪、倒數變快'); qSound('fail'); G.screenShake = Math.max(G.screenShake, 0.15);
    },
    fail(q) {
      const w = q.w; if (!w || !G.items.includes(w)) return '審判落空';
      const S = BOSS_QTE[2];
      if (w.tier > 1) { w.qteTier = { back: w.tier, t: S.pen }; w.tier--; qStatsDirty(); return `${ITEMS[w.id].name}掉到 ${w.tier} 階（${S.pen} 秒）`; }
      weaponOff(w, S.lowStop, '審判'); return `${ITEMS[w.id].name}已經 1 階，停火 ${S.lowStop} 秒`;
    },
    demo(q, u, g) { const G2 = this.geo(q, g), i = q.opts.findIndex(o => o.k === q.want), a = G2.opts[i], b = G2.empty; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; },
    draw(c, q, g, t) {
      const G2 = this.geo(q, g), W = q.w && G.items.includes(q.w) ? qItemRect(q.w, g) : null;
      c.save(); c.fillStyle = 'rgba(4,16,34,.72)'; c.fillRect(g.x - 4, g.y - 4, g.w + 8, g.h + 8);
      if (W) { c.fillStyle = 'rgba(252,39,41,.25)'; c.fillRect(W.x, W.y, W.w, W.h); c.strokeStyle = QRED; c.lineWidth = 2.5; c.strokeRect(W.x, W.y, W.w, W.h); }
      // 天秤：柱子、橫桿、兩個盤
      c.strokeStyle = QGOLD; c.lineCap = 'round';
      c.lineWidth = 8; c.beginPath(); c.moveTo(G2.cx, G2.top); c.lineTo(G2.cx, G2.beamY + 110); c.stroke();
      c.lineWidth = 7; c.beginPath(); c.moveTo(G2.cx - 34, G2.beamY + 110); c.lineTo(G2.cx + 34, G2.beamY + 110); c.stroke();
      const ex = Math.cos(G2.tilt) * G2.arm, ey = Math.sin(G2.tilt) * G2.arm;
      c.strokeStyle = '#5e3517'; c.lineWidth = 12; c.beginPath(); c.moveTo(G2.cx - ex, G2.beamY - ey); c.lineTo(G2.cx + ex, G2.beamY + ey); c.stroke();
      c.strokeStyle = QGOLD; c.lineWidth = 6; c.stroke();
      c.fillStyle = '#855021'; c.beginPath(); c.arc(G2.cx, G2.beamY, 14, 0, Math.PI * 2); c.fill(); c.strokeStyle = QGOLD; c.lineWidth = 3; c.stroke();
      FXLIB.bossqte.txt(c, '☥', G2.cx, G2.beamY + 1, 15, QIVORY, 'center', 0);
      for (const [P, empty] of [[G2.empty, true], [G2.full, false]]) {
        const hx = P.x, hy = P.y - 52;
        c.strokeStyle = QGOLD; c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx - 38, P.y - 2); c.lineTo(hx, hy); c.lineTo(hx + 38, P.y - 2); c.stroke();
        c.beginPath(); c.moveTo(hx - 44, P.y - 2); c.lineTo(hx + 44, P.y - 2); c.lineTo(hx + 28, P.y + 12); c.lineTo(hx - 28, P.y + 12); c.closePath(); c.fillStyle = '#b87325'; c.fill(); c.strokeStyle = QGOLD; c.lineWidth = 2.5; c.stroke();
        if (empty) { // 空盤：亮出要秤的東西的影子
          c.globalAlpha = 0.45 + 0.3 * Math.sin(t * 6); qIcon(c, q.want, hx, P.y - 24, 44, true); c.globalAlpha = 1;
          c.strokeStyle = QMINT; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(hx, P.y - 22, 30, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        } else if (q.w) qDrawImg(c, qArt(q.w), hx, P.y - 26, 56, 48);
      }
      // 三個選項
      q.opts.forEach((o, i) => {
        const P = q.drag && q.drag.i === i ? q.drag.p : G2.opts[i];
        c.fillStyle = 'rgba(7,20,32,.9)'; c.beginPath(); c.arc(G2.opts[i].x, G2.opts[i].y, 30, 0, Math.PI * 2); c.fill(); c.strokeStyle = QGOLD; c.lineWidth = 2; c.stroke();
        qIcon(c, o.k, P.x, P.y, 44, false);
      });
      c.restore();
    },
  },
  // 3. 凱布利｜滾動：三隻聖甲蟲在背包上亂跑，各盯著一把武器（那把傷害減半）；點掉三隻
  3: {
    cast(q, g) {
      const S = BOSS_QTE[3], ws = qshuffle(qAtk()).slice(0, S.n);
      q.bugs = ws.map(w => { const r = qItemRect(w, g), an = qrand(0, Math.PI * 2), v = qrand(75, 110); return { w, x: r.cx, y: r.cy, vx: Math.cos(an) * v, vy: Math.sin(an) * v, turn: qrand(0.4, 1), done: false }; });
      while (q.bugs.length < S.n) { const an = qrand(0, Math.PI * 2); q.bugs.push({ w: null, x: g.o.x + qrand(0.2, 0.8) * g.o.w, y: g.o.y + qrand(0.2, 0.8) * g.o.h, vx: Math.cos(an) * 90, vy: Math.sin(an) * 90, turn: 0.7, done: false }); }
      for (const b of q.bugs) if (b.w) b.w.qteMul = S.half;
    },
    end(q) { for (const b of q.bugs) if (b.w) b.w.qteMul = 1; },
    tick(q, dt, g) {
      for (const b of q.bugs) {
        if (b.done) continue;
        b.turn -= dt; if (b.turn <= 0) { b.turn = qrand(0.35, 0.9); const an = Math.atan2(b.vy, b.vx) + qrand(-1.4, 1.4), v = qrand(75, 115); b.vx = Math.cos(an) * v; b.vy = Math.sin(an) * v; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        const m = 14, o = g.o, X0 = o.x - g.cs * 0.4, Y0 = o.y - g.cs * 0.4, X1 = o.x + o.w + g.cs * 0.4, Y1 = o.y + o.h + g.cs * 0.4; // 在開著的格子上跑（邊上多一點）
        if (b.x < X0 + m) { b.x = X0 + m; b.vx = Math.abs(b.vx); } if (b.x > X1 - m) { b.x = X1 - m; b.vx = -Math.abs(b.vx); }
        if (b.y < Y0 + m) { b.y = Y0 + m; b.vy = Math.abs(b.vy); } if (b.y > Y1 - m) { b.y = Y1 - m; b.vy = -Math.abs(b.vy); }
      }
    },
    press(q, p) {
      const b = q.bugs.filter(b => !b.done).sort((a, b2) => qdist(a, p) - qdist(b2, p))[0];
      if (b && qdist(b, p) < 34) { b.done = true; if (b.w) b.w.qteMul = 1; qGood(p); if (q.bugs.every(b => b.done)) qteWin(); }
    },
    fail(q) {
      const left = q.bugs.filter(b => !b.done && b.w && G.items.includes(b.w));
      const res = left.map(b => qRoll(b.w));
      return left.length ? `${left.length} 把武器被滾走（${[...new Set(res)].join('、')}）` : '甲蟲跑掉了';
    },
    demo(q) { const b = q.bugs.find(b => !b.done) || q.bugs[0]; return { x: b.x, y: b.y }; },
    draw(c, q, g, t) {
      const sc = artImg('m_scarab');
      for (const b of q.bugs) {
        if (b.done) continue;
        if (b.w && G.items.includes(b.w)) { const r = qItemRect(b.w, g); c.save(); c.fillStyle = 'rgba(255,60,50,.18)'; c.fillRect(r.x, r.y, r.w, r.h); c.strokeStyle = 'rgba(255,87,85,.8)'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(r.cx, r.cy); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); c.restore(); }
        c.save(); c.fillStyle = 'rgba(90,28,18,.75)'; c.beginPath(); c.arc(b.x, b.y, 24, 0, Math.PI * 2); c.fill(); c.strokeStyle = QRED; c.lineWidth = 2.5; c.stroke(); c.restore();
        const rot = Math.atan2(b.vy, b.vx) + Math.PI, wob = Math.sin(t * 22 + b.x) * 0.12; // 圖是臉朝左
        if (!qDrawImg(c, sc, b.x, b.y, 44, 40, wob, 1)) { c.fillStyle = '#3a6a3a'; c.beginPath(); c.ellipse(b.x, b.y, 16, 12, rot, 0, Math.PI * 2); c.fill(); }
        // 滾的糞球（金色）跟在後面
        const bx = b.x - b.vx / Math.hypot(b.vx, b.vy) * 20, by = b.y - b.vy / Math.hypot(b.vx, b.vy) * 20;
        c.save(); c.fillStyle = '#d9a640'; c.beginPath(); c.arc(bx, by, 7, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#7a5418'; c.lineWidth = 1.5; c.beginPath(); c.arc(bx, by, 7, t * 9, t * 9 + 2); c.stroke(); c.restore();
      }
    },
  },
  // 4. 賽特｜沙暴掩埋：3～4 堆沙埋住武器（那幾把停火），在每堆沙上來回擦
  4: {
    cast(q) {
      const S = BOSS_QTE[4], ws = qshuffle(qAtk()).slice(0, qpick(S.piles));
      q.sand = ws.map(w => { const [x, y] = qpick(cellsOf(w)); return { w, x, y, v: 0, dir: null, turns: 0 }; });
      for (const f of q.sand) qOff(f.w, '沙埋');
    },
    end(q) { for (const f of q.sand) qOn(f.w, '沙埋'); },
    press(q, p, g) { q.drag = { prev: p }; this.move(q, p, g); },
    move(q, p, g) {
      const d = q.drag; if (!d) return;
      const a = d.prev; d.prev = p;
      for (const f of q.sand) {
        if (f.v >= 1) continue;
        const c0 = qCellPt(f.x, f.y, g); if (qdist(p, c0) > g.cs * 0.85) continue;
        const dx = p.x - a.x, dy = p.y - a.y, step = Math.hypot(dx, dy); if (step < 0.2) continue;
        const an = Math.atan2(dy, dx); if (f.dir != null && Math.abs(Math.atan2(Math.sin(an - f.dir), Math.cos(an - f.dir))) > 1.8) f.turns++;
        f.dir = an; f.v = Math.min(f.turns ? 1 : 0.66, f.v + Math.min(20, step) / (g.cs * 1.3));
        if (f.v >= 1) { qOn(f.w, '沙埋'); qGood(p); if (q.sand.every(f => f.v >= 1)) qteWin(); }
      }
    },
    release(q) { q.drag = null; },
    fail(q) {
      const left = q.sand.filter(f => f.v < 1 && G.items.includes(f.w)), S = BOSS_QTE[4];
      for (const f of left) { qOn(f.w, '沙埋'); weaponOff(f.w, S.pen, '沙硬化'); }
      return left.length ? `${left.length} 堆沙硬化，再停火 ${S.pen} 秒` : '沙暴過去了';
    },
    demo(q, u, g) { const f = q.sand.find(f => f.v < 1) || q.sand[0], p = qCellPt(f.x, f.y, g); return { x: p.x + Math.sin(u * Math.PI * 6) * g.cs * 0.45, y: p.y + 4 }; },
    draw(c, q, g, t) {
      for (const f of q.sand) {
        if (f.v >= 1) continue;
        const p = qCellPt(f.x, f.y, g), r = qItemRect(f.w, g), s = g.cs * 0.62;
        c.save(); c.fillStyle = 'rgba(246,38,48,.2)'; c.fillRect(r.x, r.y, r.w, r.h); c.strokeStyle = 'rgba(255,116,105,.9)'; c.lineWidth = 2; c.strokeRect(r.x, r.y, r.w, r.h);
        c.globalAlpha = 1 - f.v * 0.8;
        const gr = c.createLinearGradient(0, p.y - s, 0, p.y + s); gr.addColorStop(0, '#ffe1a0'); gr.addColorStop(1, '#ac5c21');
        c.fillStyle = gr; c.beginPath(); c.ellipse(p.x, p.y + 4, s * 1.1, s * 0.9, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#f59c3a'; c.lineWidth = 2; c.stroke();
        for (let j = 0; j < 26; j++) { c.fillStyle = j % 3 ? '#e9a553' : '#956932'; c.fillRect(p.x + s * Math.sin(j * 67) - 1, p.y + 4 + s * 0.8 * Math.sin(j * 41) - 1, 2.4, 2.4); }
        c.globalAlpha = 1;
        FXLIB.bossqte.txt(c, '擦', p.x, p.y, 17, QIVORY, 'center', 3);
        c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(p.x - s, p.y + s * 0.95, s * 2, 4); c.fillStyle = QMINT; c.fillRect(p.x - s, p.y + s * 0.95, s * 2 * f.v, 4);
        c.restore();
      }
    },
  },
};
// 羽毛、心臟、聖甲蟲（阿努比斯的天秤；之後換美術圖）
function qIcon(c, k, x, y, s, ghost) {
  c.save(); c.translate(x, y);
  const fill = ghost ? 'rgba(100,255,224,.55)' : null;
  if (k === 'feather') {
    c.rotate(-0.5); c.beginPath(); c.moveTo(0, -s * 0.5); c.quadraticCurveTo(s * 0.26, -s * 0.1, 0, s * 0.45); c.quadraticCurveTo(-s * 0.26, -s * 0.1, 0, -s * 0.5);
    c.fillStyle = fill || '#fff4c9'; c.fill(); c.strokeStyle = ghost ? QMINT : '#a8873e'; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.moveTo(0, -s * 0.45); c.lineTo(0, s * 0.5); c.stroke();
  } else if (k === 'heart') {
    c.beginPath(); c.moveTo(0, s * 0.38); c.bezierCurveTo(-s * 0.55, 0, -s * 0.38, -s * 0.42, 0, -s * 0.18); c.bezierCurveTo(s * 0.38, -s * 0.42, s * 0.55, 0, 0, s * 0.38);
    c.fillStyle = fill || '#d8323c'; c.fill(); c.strokeStyle = ghost ? QMINT : '#7a1018'; c.lineWidth = 2; c.stroke();
    if (!ghost) { c.strokeStyle = '#ff9aa0'; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * 0.16, -s * 0.28); c.lineTo(-s * 0.08, -s * 0.46); c.stroke(); }
  } else {
    const im = !ghost && artImg('m_scarab');
    if (!qDrawImg(c, im, 0, 0, s, s * 0.9)) { c.fillStyle = fill || '#2f8a6a'; c.beginPath(); c.ellipse(0, 2, s * 0.3, s * 0.36, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(0, -s * 0.36, s * 0.14, 0, Math.PI * 2); c.fill(); c.strokeStyle = ghost ? QMINT : '#123'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -s * 0.3); c.lineTo(0, s * 0.38); c.stroke(); }
  }
  c.restore();
}
// 凱布利：把武器滾到別格（先找空位，沒有就跟別把對調，都不行就停火）
function qRoll(w) {
  const { cols, rows } = packSize(), spots = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if ((x !== w.x || y !== w.y) && canPlace(x, y, w.cells, w.uid)) spots.push([x, y]);
  if (spots.length) { const [x, y] = qpick(spots); w.x = x; w.y = y; qStatsDirty(); return '移位'; }
  const o = qshuffle(G.items.filter(i => i !== w)).find(i => swapOk(w, i));
  if (o) { doSwap(w, o); return '對調'; }
  weaponOff(w, 3, '滾動'); return '停火';
}

/* ---------------- 流程 ---------------- */
function qteTip(t) { if (G.qte) { G.qte.tip = t; G.qte.tipT = 1.1; } }
const qTip = qteTip;
function qGood(p) { qSound('tap'); if (G.qte) G.qte.sparks.push({ x: p.x, y: p.y, e: 0 }); }
function qteStart(m) {
  const S = BOSS_QTE[m.ch]; if (!S) return;
  G.qte = { ch: m.ch, m, S, phase: 'scan', e: 0, rate: 1, tip: '', tipT: 0, sparks: [], q: {} };
}
function qteCast() {
  const Q = G.qte, g = qGeo();
  Q.phase = 'alert'; Q.e = 0; Q.left = Q.S.limit;
  if (!qAtk().length) { G.qte = null; return; } // 背包沒有武器：不放
  QTE_KIT[Q.ch].cast(Q.q, g);
  G.screenShake = Math.max(G.screenShake, 0.33);
  qSound('alert');
  bossText(Q.m, Q.S.name + '！', '#ff6a6a', 18);
}
function qteActivate() {
  const Q = G.qte;
  if (!META.qteSeen) META.qteSeen = {};
  if (!META.qteSeen[Q.ch]) { META.qteSeen[Q.ch] = 1; saveMeta(); }
  Q.phase = 'active'; Q.e = 0;
}
function qteWin() {
  const Q = G.qte; if (!Q || Q.phase !== 'active') return;
  QTE_KIT[Q.ch].end(Q.q);
  G.qteBonus = QR().bonusT;
  G.qteEnd = { kind: 'won', e: 0, m: Q.m };
  G.screenShake = Math.max(G.screenShake, 0.19);
  qSound('success');
  qteFinish(Q);
}
function qteFail() {
  const Q = G.qte; if (!Q) return;
  QTE_KIT[Q.ch].end(Q.q);
  const msg = QTE_KIT[Q.ch].fail(Q.q);
  G.qteEnd = { kind: 'lost', e: 0, msg, m: Q.m };
  qSound('fail');
  qteFinish(Q);
}
function qteAbort() { const Q = G.qte; if (!Q) return; if (Q.phase !== 'scan') QTE_KIT[Q.ch].end(Q.q); G.qte = null; }
function qteFinish(Q) {
  const m = Q.m; G.qte = null;
  m.qteT = qrand(QR().gap[0], QR().gap[1]);
  if (m.qteQ > 0) { m.qteQ--; m.qteT = 1.5; } // 中間有血量門檻被打穿：接著放
  G.qteStat = G.qteStat || { cast: 0, won: 0, lost: 0, cut: 0 };
  G.qteStat[G.qteEnd.kind === 'won' ? 'won' : 'lost']++;
}
// Ctrl+C：有王招在掃描就打斷王招；回傳 null＝沒有王招（照舊打斷蓄力）
function bossQteCtrlC() {
  const Q = G.qte; if (!Q || Q.phase !== 'scan') return null;
  const R = QR();
  if (Math.abs(Q.e - R.scan) <= R.grace) {
    const m = Q.m; G.qte = null;
    m.qteT = qrand(R.gap[0], R.gap[1]); if (m.qteQ > 0) { m.qteQ--; m.qteT = 1.5; }
    G.qteEnd = { kind: 'cut', e: 0, m };
    G.qteStat = G.qteStat || { cast: 0, won: 0, lost: 0, cut: 0 }; G.qteStat.cut++;
    bossText(m, '打斷！', '#7ff6ff', 20); qSound('err');
    fxSparks(G.particles, m.x, m.y - 20, 16, ['#7ff6ff', '#fff', '#45e6ff']);
    return true;
  }
  bossText(Q.m, Q.e < R.scan ? '太早了' : '太晚了', '#ffb099', 15);
  return true; // 按錯也算按過（冷卻照算）
}
// 這一章的王有沒有王招（有的話不放舊招式）
function bossHasQte(m) { return !!(m && BOSS_QTE[m.ch]); }

// 每一幀（主迴圈，真實時間 dt），回傳這一幀戰場跑幾倍（0＝教學暫停、slowK＝放招慢動作）
function bossQteTick(dt) {
  if (G.qteEnd) { G.qteEnd.e += dt; if (G.qteEnd.e > 1.6) G.qteEnd = null; }
  if (G.qteBonus > 0) G.qteBonus = Math.max(0, G.qteBonus - dt * (G.phase === 'fight' ? speedMul : 1));
  qTierTick(dt * (G.phase === 'fight' ? speedMul : 1));
  if (G.phase !== 'fight' || G.intro) { if (G.qte && G.phase !== 'fight') qteResetAll(); return 1; }
  const R = QR();
  const m = G.monsters.find(b => b.hp > 0 && isBossM(b) && bossHasQte(b));
  if (G.qte && (!G.monsters.includes(G.qte.m) || G.qte.m.hp <= 0)) qteAbort();
  if (m && !G.qte && m.x < FIELD_W - 30) {
    if (m.qteHp == null) { if (m.qteT == null) m.qteT = qrand(R.gap[0], R.gap[1]); m.qteHp = 0; m.qteQ = 0; }
    while (m.qteHp < R.hpAt.length && m.hp <= m.maxHp * R.hpAt[m.qteHp]) { m.qteHp++; m.qteQ++; }
    if (m.qteQ > 0 && m.qteT > 1.5) { m.qteQ--; m.qteT = 0; }
    m.qteT -= dt * speedMul;
    if (m.qteT <= 0) qteStart(m);
  } else if (m && G.qte) {
    while (m.qteHp < R.hpAt.length && m.hp <= m.maxHp * R.hpAt[m.qteHp]) { m.qteHp++; m.qteQ++; }
  }
  const Q = G.qte; if (!Q) return 1;
  Q.e += dt;
  if (Q.tipT > 0) Q.tipT -= dt;
  for (const s of Q.sparks) s.e += dt; Q.sparks = Q.sparks.filter(s => s.e < 0.5);
  const g = qGeo();
  if (Q.phase === 'scan') { if (Q.e >= R.scan + R.grace) { G.qteStat = G.qteStat || { cast: 0, won: 0, lost: 0, cut: 0 }; G.qteStat.cast++; qteCast(); } return 1; }
  if (G.qte && QTE_KIT[Q.ch].tick && Q.phase !== 'alert') QTE_KIT[Q.ch].tick(Q.q, dt, g);
  if (Q.phase === 'alert') {
    if (Q.e >= R.alert) { if (!(META.qteSeen && META.qteSeen[Q.ch])) { Q.phase = 'teach'; Q.e = 0; } else qteActivate(); }
    return Q.e < R.slowT ? R.slowK : 1;
  }
  if (Q.phase === 'teach') { if (Q.e >= R.demo + 0.5) qteActivate(); return 0; }
  if (Q.phase === 'active') { Q.left = Math.max(0, Q.left - dt * Q.rate); if (Q.left <= 0) qteFail(); }
  return 1;
}

/* ---------------- 手指 ---------------- */
function qteOn() { const Q = G && G.qte; return !!(Q && Q.phase === 'active'); }
function qtePtr(ev) { return toStage(ev.clientX, ev.clientY); }
if (qteCv) {
  qteCv.addEventListener('pointerdown', ev => {
    if (!qteOn()) return; ev.preventDefault(); ev.stopPropagation();
    try { qteCv.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ }
    const Q = G.qte, K = QTE_KIT[Q.ch]; Q.pid = ev.pointerId; Q.prev = qtePtr(ev);
    K.press && K.press(Q.q, Q.prev, qGeo());
  });
  qteCv.addEventListener('pointermove', ev => {
    if (!qteOn() || G.qte.pid !== ev.pointerId) return;
    const Q = G.qte, K = QTE_KIT[Q.ch], p = qtePtr(ev), a = Q.prev || p, g = qGeo();
    const n = Math.max(1, Math.ceil(qdist(a, p) / 6)); // 動很快時中間補點，才不會跳過
    for (let i = 1; i <= n && G.qte === Q && Q.phase === 'active'; i++) K.move && K.move(Q.q, { x: a.x + (p.x - a.x) * i / n, y: a.y + (p.y - a.y) * i / n }, g);
    Q.prev = p;
  });
  const up = ev => {
    if (!G || !G.qte || G.qte.pid !== ev.pointerId) return;
    const Q = G.qte, K = QTE_KIT[Q.ch]; Q.pid = null;
    if (Q.phase === 'active' && K.release) K.release(Q.q, qtePtr(ev), qGeo()); else Q.q.drag = null;
  };
  qteCv.addEventListener('pointerup', up);
  qteCv.addEventListener('pointercancel', ev => { if (G && G.qte && G.qte.pid === ev.pointerId) { G.qte.pid = null; G.qte.q.drag = null; } });
}

/* ---------------- 畫 ---------------- */
function bossQteDraw() {
  if (!qteCv || !G) return;
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * (stageK || 1) * 1.5);
  if (dpr !== qteDpr) { qteDpr = dpr; qteCv.width = Math.round(STAGE_W * dpr); qteCv.height = Math.round(STAGE_H * dpr); qteCv.style.width = `${STAGE_W}px`; qteCv.style.height = `${STAGE_H}px`; }
  const c = qteCx, Q = G.qte, E = G.qteEnd, F = QFX();
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, STAGE_W, STAGE_H);
  qteCv.classList.toggle('on', qteOn());
  if (!Q && !E && !(G.qteBonus > 0)) return;
  const g = qGeo(), t = G.time;
  if (Q) {
    const R = QR(), K = QTE_KIT[Q.ch];
    if (Q.phase === 'scan' && G.monsters.includes(Q.m)) { const b = qBossPt(Q.m); F.scan(c, b.x, b.y, b.r, Q.e / R.scan, Q.e); }
    if (Q.phase !== 'scan') {
      K.draw(c, Q.q, g, Q.e + t);
      if (Q.phase === 'alert') { F.alert(c, STAGE_W, STAGE_H, Q.e); if (G.monsters.includes(Q.m)) { const b = qBossPt(Q.m); F.bang(c, b.x, b.top - 30, Q.e); } }
      const teach = Q.phase === 'teach', by = Math.max(4, g.y - 62);
      const line = Q.tipT > 0 ? Q.tip : teach ? '看示範' : Q.S.say;
      F.bar(c, 8, by, STAGE_W - 16, Q.S.op, (teach ? '第一次：' : '') + Q.S.name, line, teach || Q.phase === 'alert' ? Q.S.limit : Q.left, Q.S.limit, QGOLD, t, Q.tipT > 0 ? '#ffb099' : '#d5edf5');
      if (Q.rate > 1) F.txt(c, `倒數 ×${Q.rate.toFixed(1)}`, STAGE_W - 70, by + 60, 12, '#ff9a8a', 'center', 3);
      if (teach) {
        const ty = Math.max(46, by - 96);
        F.teach(c, 20, ty, STAGE_W - 40, 80, `${Q.S.name}（${CHAPTERS[Q.ch] ? CHAPTERS[Q.ch].name : ''}）`, Q.S.say, t);
        const u = Math.max(0, Math.min(1, (Q.e - 0.2) / (R.demo - 0.4)));
        if (Q.e < R.demo) { const p = K.demo(Q.q, u, g); F.hand(c, p.x, p.y, Q.e > 0.2); } // 示範一次，手指消失才開始倒數
      }
      for (const s of Q.sparks) { c.save(); c.globalAlpha = 1 - s.e / 0.5; c.strokeStyle = QMINT; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, 10 + s.e * 60, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
  }
  if (E) {
    if (E.kind === 'won') F.success(c, g.o.x + g.o.w / 2, g.o.y + g.o.h / 2, E.e);
    if (E.kind === 'cut' && G.monsters.includes(E.m)) { const b = qBossPt(E.m); F.error(c, b.x, b.top - 34, E.e); }
    if (E.kind === 'lost' && E.e < 1.6) { c.save(); c.globalAlpha = Math.min(1, (1.6 - E.e) * 3); F.bar(c, 8, Math.max(4, g.y - 62), STAGE_W - 16, '✕', '破解失敗', E.msg, 0, 1, '#ffb295', t, '#ffd0c4'); c.restore(); }
  }
  if (G.qteBonus > 0) {
    const x = g.x + 6, y = g.y + 4, s = `全武器 +${Math.round(QR().bonus * 100)}%　${G.qteBonus.toFixed(1)}s`;
    c.save(); F.rr(c, x, y, 150, 22, 6); c.fillStyle = 'rgba(7,20,32,.9)'; c.fill(); c.strokeStyle = QMINT; c.lineWidth = 1.5; c.stroke(); F.txt(c, s, x + 75, y + 11, 12, QMINT, 'center', 0); c.restore();
  }
}

// 測試用：照現在的王招給一串手指動作（畫面座標），測試腳本用滑鼠照做，看手勢判定對不對
function qteSolvePlan() {
  const Q = G.qte; if (!Q) return [];
  const g = qGeo(), K = QTE_KIT[Q.ch], q = Q.q, line = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }));
  if (Q.ch === 1) return q.bands.map(f => { const s = K.pts(q, f, g); return { path: line(s.a, s.b, 16) }; });
  if (Q.ch === 2) { const G2 = K.geo(q, g), i = q.opts.findIndex(o => o.k === q.want); return [{ path: line(G2.opts[i], G2.empty, 10) }]; }
  if (Q.ch === 3) return [{ live: true }];
  if (Q.ch === 4) return q.sand.map(f => { const p = qCellPt(f.x, f.y, g), d = g.cs * 0.45, pts = []; for (let i = 0; i < 9; i++) pts.push({ x: p.x + (i % 2 ? d : -d), y: p.y + (i % 3) - 1 }); return { path: pts.flatMap((a, i) => i ? line(pts[i - 1], a, 2).slice(1) : [a]) }; });
  return [];
}
