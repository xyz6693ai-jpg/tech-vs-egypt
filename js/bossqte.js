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
  const top = typeof resH === 'function' ? oy + (gy - resH() - RES_TAG - 5) * pk : Y; // 工單41：背包上面多了暫存區，提示條放在暫存區上面（不蓋到 Ctrl+C 鍵）
  return { x: X, y: Y, top, cs, cols, rows, w: cols * cs, h: rows * cs, o: { x: X + x0 * cs, y: Y + y0 * cs, w: (x1 - x0 + 1) * cs, h: (y1 - y0 + 1) * cs } };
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
  for (const w of G.items) if (w.qteMissT > 0) w.qteMissT = G.phase === 'fight' ? w.qteMissT - dt : 0; // 工單37：荷魯斯「奪目」亂瞄準
  for (const w of G.items) if (w.qteSlowT > 0) w.qteSlowT = G.phase === 'fight' ? w.qteSlowT - dt : 0; // 工單38：索貝克「水閘」被淹的武器攻速減半
  for (const w of G.items) if (w.qteElemT > 0) { w.qteElemT = G.phase === 'fight' ? w.qteElemT - dt : 0; if (w.qteElemT <= 0) { w.qteElem = null; dirty = true; } } // 工單38：托特「真名」屬性被改寫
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
    w.qteMul = 1; w.qteMissT = 0; w.qteSlowT = 0;
    if (w.qteElem) { w.qteElem = null; w.qteElemT = 0; dirty = true; }
    for (const L of ['封印', '沙埋', '死亡', '過熱']) qOn(w, L);
  }
  if (dirty) qStatsDirty();
}

/* ---------------- 每隻王：放招時擺好、破解手勢、懲罰、畫 ---------------- */
/* 工單40：12 招的教學句（每招兩行：第一行做什麼、第二行失敗會怎樣）。數字從 BOSS_QTE 表帶進來，不寫死。
   上色寫法：{動:要做的動作} 青色、{敗:失敗會怎樣} 紅色，數字＋秒／次／% 自動黃色、屬性字屬性色（data.js 的 richSegs） */
const qPct = v => `${Math.round(v * 100)}%`;
const QTE_TEACH = {
  1: S => ['沿箭頭{動:劃斷兩條繃帶}', `不劃也會自己鬆開，但這段時間{敗:全部停火}`],
  2: S => ['把天秤要的東西{動:拖上空盤}，拖錯倒數變快', `失敗：一把武器{敗:掉一階 ${S.pen} 秒}`],
  3: S => [`{動:點掉 ${S.n} 隻亂跑的聖甲蟲}`, '失敗：武器被{敗:滾到別格}'],
  4: S => ['在沙上{動:來回擦}', `失敗：沙硬化，{敗:再停火 ${S.pen} 秒}`],
  5: S => ['{動:連點}把鎖鏈扯回來', `失敗：最強的 ${S.n} 把{敗:被沒收 ${S.pen} 秒}`],
  6: S => [`把安卡{動:塗滿 ${qPct(S.need)}}`, `失敗：最強的那把{敗:死 ${S.pen} 秒}`],
  7: S => ['把月亮{動:拖去遮形狀一樣的太陽}', `失敗：過熱蔓延，{敗:停火 ${S.pen} 秒}`],
  8: S => ['{動:點頭是圓的、有眼睛的}真羽毛，點錯扣時間', `失敗：{敗:亂瞄準 ${S.pen} 秒}`],
  9: S => [`{動:長按拉桿 ${S.hold} 秒}，放手會掉回去`, `拖越久水淹越高，被淹的{敗:攻速減半 ${S.pen} 秒}`],
  10: S => ['先{動:點相同的}，規則改了就{動:點不同的}', `失敗：全部武器變成{敗:王抗的屬性 ${S.pen} 秒}`],
  11: S => ['從蛇尾{動:一筆劃到蛇頭}', `失敗：最強的那把{敗:被吞 ${S.pen} 秒}`],
  12: S => [`指針進金色區時{動:點}，要{動:連中 ${S.hits} 次}`, `失敗：王的血{敗:倒回 ${S.back} 秒前}`],
};
const QTE_TEACH_CUT = '看到掃描框{動:縮到底那一下按 Ctrl+C}就能打斷這招'; // 第一次遇到王招時多教這一句
function qteTeach(ch) { const f = QTE_TEACH[ch], S = BOSS_QTE[ch]; return f && S ? f(S) : [S ? S.say : '']; }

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
  // 5. 甦醒的法老｜王權徵收：金鎖鏈從法老手上伸出來纏住你最強的兩把武器往回拖（武器一點一點滑出格子）；連點往回扯
  5: {
    cast(q) {
      const S = BOSS_QTE[5], top = qAtk().slice().sort((a, b) => wDps(b) - wDps(a));
      q.ws = top.slice(0, S.n); q.d = 0; q.taps = 0; q.snap = 0;
    },
    end(q) { for (const w of q.ws) w.qteMul = 1; },
    tick(q, dt) {
      if (!G.qte || G.qte.phase !== 'active') return;
      const S = BOSS_QTE[5];
      q.d = Math.min(1, q.d + dt * G.qte.rate / S.limit); // 沒人扯：剛好時間到拖到底
      for (const w of q.ws) w.qteMul = 1 - S.weak * q.d; // 拖越遠越弱
      if (q.snap > 0) q.snap -= dt;
      if (q.d >= 1) qteFail();
    },
    press(q, p) {
      const S = BOSS_QTE[5]; q.taps++; q.d = Math.max(0, q.d - S.back); q.snap = 0.12; qGood(p);
      if (q.taps >= S.taps) qteWin();
    },
    fail(q) {
      const S = BOSS_QTE[5], ws = q.ws.filter(w => G.items.includes(w));
      for (const w of ws) weaponOff(w, S.pen, '沒收');
      return ws.length ? `${ws.map(w => ITEMS[w.id].name).join('、')}被沒收 ${S.pen} 秒` : '王權徵收落空';
    },
    bar(g) { const o = g.o, w = Math.min(o.w * 0.86, 240); return { x: o.x + o.w / 2 - w / 2, y: o.y + o.h / 2 - 9, w, h: 18 }; },
    demo(q, u, g) { const b = this.bar(g), k = (u * 4) % 1; return { x: b.x + b.w * 0.5, y: b.y + b.h / 2 + (k < 0.5 ? 0 : 6) }; },
    draw(c, q, g, t) {
      const S = BOSS_QTE[5], m = G.qte && G.qte.m, B = m && G.monsters.includes(m) ? qBossPt(m) : { x: STAGE_W - 40, y: g.y - 80, r: 30 };
      const hand = { x: B.x - B.r * 0.55, y: B.y + B.r * 0.1 };
      c.save(); c.fillStyle = 'rgba(40,24,4,.45)'; c.fillRect(g.o.x, g.o.y, g.o.w, g.o.h); c.restore();
      for (const w of q.ws) {
        if (!G.items.includes(w)) continue;
        const r = qItemRect(w, g), vx = hand.x - r.cx, vy = hand.y - r.cy, L = Math.hypot(vx, vy) || 1, slide = Math.min(L * 0.5, g.cs * 2.2) * q.d;
        const px = r.cx + vx / L * slide, py = r.cy + vy / L * slide;
        // 格子越來越空：蓋一層暗色，武器圖往法老那邊滑
        c.save(); c.fillStyle = `rgba(8,14,24,${0.25 + 0.6 * q.d})`; c.fillRect(r.x, r.y, r.w, r.h); c.strokeStyle = QGOLD; c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeRect(r.x, r.y, r.w, r.h); c.setLineDash([]); c.restore();
        qDrawImg(c, qArt(w), px, py, r.w * 0.9, r.h * 0.9, Math.sin(t * 9 + w.uid) * 0.05 * (0.4 + q.d), 1 - q.d * 0.35);
        qChain(c, hand.x, hand.y, px, py, t, q.snap > 0);
        c.save(); c.strokeStyle = QGOLD; c.lineWidth = 3; c.beginPath(); c.ellipse(px, py, r.w * 0.42, r.h * 0.18, 0.3, 0, Math.PI * 2); c.stroke(); c.restore(); // 纏住的那一圈
      }
      // 拔河力量條：左邊是你、右邊是法老
      const b = this.bar(g), F = FXLIB.bossqte;
      c.save(); F.rr(c, b.x - 3, b.y - 3, b.w + 6, b.h + 6, 8); c.fillStyle = 'rgba(7,20,32,.92)'; c.fill(); c.strokeStyle = QGOLD; c.lineWidth = 2; c.stroke();
      const gr = c.createLinearGradient(b.x, 0, b.x + b.w, 0); gr.addColorStop(0, QMINT); gr.addColorStop(0.5, '#e8e09a'); gr.addColorStop(1, '#ff8a3c');
      c.fillStyle = gr; c.globalAlpha = 0.85; c.fillRect(b.x, b.y, b.w, b.h); c.globalAlpha = 1;
      const mx = b.x + b.w * q.d; c.fillStyle = '#fff'; c.fillRect(mx - 3, b.y - 5, 6, b.h + 10); c.strokeStyle = '#3a2208'; c.lineWidth = 1.5; c.strokeRect(mx - 3, b.y - 5, 6, b.h + 10);
      F.txt(c, '你', b.x - 14, b.y + b.h / 2, 12, QMINT, 'center', 3); F.txt(c, '王', b.x + b.w + 14, b.y + b.h / 2, 12, '#ffb070', 'center', 3);
      F.txt(c, `連點扯回　${q.taps}/${S.taps}`, b.x + b.w / 2, b.y + b.h + 16, 13, QIVORY, 'center', 3);
      c.restore();
    },
  },
  // 6. 歐西里斯｜死亡與重生：你最強的那把武器死掉；順著安卡塗金，塗滿九成就復活
  6: {
    cast(q) { q.w = topWeapon() || qAtk()[0]; q.paint = new Set(); if (q.w) qOff(q.w, '死亡'); },
    end(q) { if (q.w) qOn(q.w, '死亡'); },
    pts(g) { // 安卡：上面一個圈、中間一條直的、一條橫的（每 6 點一個檢查點）
      const o = g.o, cx = o.x + o.w / 2, R = Math.min(o.w, o.h) * 0.16, cy = o.y + o.h * 0.1 + R, out = [];
      const n = Math.round(2 * Math.PI * R / 6); for (let i = 0; i < n; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / n; out.push({ x: cx + Math.cos(a) * R * 0.82, y: cy + Math.sin(a) * R }); }
      const y0 = cy + R, y1 = o.y + o.h * 0.94; for (let y = y0; y <= y1; y += 6) out.push({ x: cx, y });
      const by = y0 + (y1 - y0) * 0.18, hw = Math.min(o.w * 0.36, R * 2.4); for (let x = cx - hw; x <= cx + hw; x += 6) if (Math.abs(x - cx) > 5) out.push({ x, y: by });
      return out;
    },
    press(q, p, g) { this.move(q, p, g); },
    move(q, p, g) {
      const P = this.pts(g); let hit = false;
      P.forEach((a, i) => { if (!q.paint.has(i) && qdist(a, p) < 21) { q.paint.add(i); hit = true; } });
      if (hit && q.paint.size / P.length >= BOSS_QTE[6].need) { qGood(p); qteWin(); }
    },
    fail(q) {
      const S = BOSS_QTE[6], w = q.w; if (!w || !G.items.includes(w)) return '復活失敗';
      qOn(w, '死亡'); weaponOff(w, S.pen, '死亡');
      return `復活失敗，${ITEMS[w.id].name}死 ${S.pen} 秒`;
    },
    demo(q, u, g) { const P = this.pts(g), i = Math.min(P.length - 1, Math.floor(u * P.length)); return P[i]; },
    draw(c, q, g, t) {
      const P = this.pts(g), o = g.o;
      c.save(); c.fillStyle = 'rgba(4,22,18,.62)'; c.fillRect(o.x, o.y, o.w, o.h);
      if (q.w && G.items.includes(q.w)) { const r = qItemRect(q.w, g); c.fillStyle = 'rgba(40,46,52,.65)'; c.fillRect(r.x, r.y, r.w, r.h); c.strokeStyle = '#53ffb6'; c.lineWidth = 2; c.strokeRect(r.x, r.y, r.w, r.h); FXLIB.bossqte.txt(c, '亡', r.cx, r.cy, 18, '#cfe', 'center', 3); }
      // 安卡的粗線（暗金，等著塗）
      c.lineCap = 'round'; c.lineJoin = 'round';
      const path = () => { c.beginPath(); P.forEach((a, i) => { const b = P[i - 1]; if (!i || qdist(a, b) > 10) c.moveTo(a.x, a.y); else c.lineTo(a.x, a.y); }); };
      path(); c.strokeStyle = 'rgba(20,40,30,.9)'; c.lineWidth = 30; c.stroke();
      path(); c.strokeStyle = 'rgba(83,255,182,.35)'; c.lineWidth = 24; c.stroke();
      path(); c.strokeStyle = `rgba(83,255,182,${0.5 + 0.3 * Math.sin(t * 6)})`; c.lineWidth = 2; c.setLineDash([4, 6]); c.stroke(); c.setLineDash([]);
      // 塗上去的金
      c.fillStyle = QGOLD; c.shadowColor = '#ffd76a'; c.shadowBlur = 8;
      for (const i of q.paint) { const a = P[i]; c.beginPath(); c.arc(a.x, a.y, 11, 0, Math.PI * 2); c.fill(); }
      c.shadowBlur = 0;
      const k = q.paint.size / P.length;
      FXLIB.bossqte.txt(c, `${Math.floor(k * 100)}%／${Math.round(BOSS_QTE[6].need * 100)}%`, o.x + o.w - 34, o.y + 16, 13, k >= BOSS_QTE[6].need ? QMINT : QIVORY, 'center', 3);
      c.restore();
    },
  },
  // 7. 太陽神拉｜過熱：三顆太陽烤著三把武器（停火）；三個不一樣的月亮各自拖去遮形狀一樣的太陽（配錯不算，碰到就算）
  7: {
    cast(q, g) {
      const S = BOSS_QTE[7], ws = qshuffle(qAtk()).slice(0, S.n), ks = qshuffle([0, 1, 2]);
      q.suns = ws.map((w, i) => { const [x, y] = qpick(cellsOf(w)); return { w, x, y, k: ks[i], done: false }; });
      q.moons = qshuffle(q.suns.map(f => f.k)).map(k => ({ k, used: false }));
      for (const f of q.suns) qOff(f.w, '過熱');
    },
    end(q) { for (const f of q.suns) qOn(f.w, '過熱'); },
    homes(q, g) {
      const o = g.o, below = o.y + o.h + g.cs * 0.5, y = below <= g.y + g.h - g.cs * 0.3 ? below : g.y + g.h - 30;
      return q.moons.map((m, i) => ({ x: g.x + g.w * (0.22 + 0.28 * i), y }));
    },
    press(q, p, g) { const H = this.homes(q, g); q.moons.forEach((m, i) => { if (!q.drag && !m.used && qdist(p, H[i]) < 30) q.drag = { i, p }; }); },
    move(q, p, g) {
      const d = q.drag; if (!d) return; d.p = p;
      const m = q.moons[d.i];
      for (const f of q.suns) {
        if (f.done) continue;
        const c0 = qCellPt(f.x, f.y, g); if (qdist(p, c0) > g.cs * 0.5 + 14) continue;
        if (f.k !== m.k) { if (!d.warned) { d.warned = 1; qTip('形狀不對！找一樣的太陽'); } continue; }
        f.done = true; m.used = true; q.drag = null; qGood(c0);
        if (!q.suns.some(s => !s.done && s.w === f.w)) qOn(f.w, '過熱');
        if (q.suns.every(s => s.done)) qteWin();
        return;
      }
    },
    release(q) { q.drag = null; },
    fail(q) {
      const S = BOSS_QTE[7], hit = new Set();
      for (const f of q.suns) if (!f.done) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = qOwner(f.x + dx, f.y + dy); if (w && ITEMS[w.id].kind === 'atk') hit.add(w); }
      for (const f of q.suns) qOn(f.w, '過熱');
      for (const w of hit) weaponOff(w, S.pen, '過熱');
      return hit.size ? `過熱蔓延，${hit.size} 把武器停火 ${S.pen} 秒` : '太陽下山了';
    },
    demo(q, u, g) { const H = this.homes(q, g), f = q.suns.find(f => !f.done) || q.suns[0], i = q.moons.findIndex(m => !m.used && m.k === f.k), a = H[Math.max(0, i)], b = qCellPt(f.x, f.y, g); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; },
    draw(c, q, g, t) {
      const MC = ['#eef4ff', '#7fe3ff', '#d6a8ff'];
      c.save(); c.fillStyle = 'rgba(60,18,4,.35)'; c.fillRect(g.o.x, g.o.y, g.o.w, g.o.h);
      for (const f of q.suns) {
        const p = qCellPt(f.x, f.y, g), r = g.cs * 0.42;
        if (f.done) { qMoon(c, f.k, p.x, p.y, r * 0.95, MC[f.k], false); continue; }
        const R = qItemRect(f.w, g); c.fillStyle = 'rgba(255,110,30,.22)'; c.fillRect(R.x, R.y, R.w, R.h);
        c.save(); c.translate(p.x, p.y); c.rotate(t * 0.8); c.strokeStyle = '#ffb347'; c.lineWidth = 3;
        for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.beginPath(); c.moveTo(r * 1.05, 0); c.lineTo(r * (1.35 + 0.12 * Math.sin(t * 9 + i)), 0); c.stroke(); }
        c.restore();
        const gr = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, r); gr.addColorStop(0, '#fff6b0'); gr.addColorStop(0.6, '#ffb030'); gr.addColorStop(1, '#ff6a1a');
        c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
        c.strokeStyle = MC[f.k]; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, r + 2, 0, Math.PI * 2); c.stroke();
        qMoon(c, f.k, p.x, p.y, r * 0.62, 'rgba(60,20,0,.7)', true); // 太陽中間：要的月亮影子
      }
      const H = this.homes(q, g);
      q.moons.forEach((m, i) => {
        if (m.used) return;
        const P = q.drag && q.drag.i === i ? q.drag.p : H[i];
        c.fillStyle = 'rgba(7,20,32,.9)'; c.beginPath(); c.arc(H[i].x, H[i].y, 27, 0, Math.PI * 2); c.fill(); c.strokeStyle = MC[m.k]; c.lineWidth = 2; c.stroke();
        qMoon(c, m.k, P.x, P.y, 19, MC[m.k], false);
      });
      c.restore();
    },
  },
  // 8. 荷魯斯｜奪目：6 根羽毛飄在 6 格上，3 真 3 假（差在羽毛的頭：真的圓頭有眼睛、假的頭分岔）；只點真的，點錯扣時間；不標紅光
  8: {
    cast(q, g) {
      const S = BOSS_QTE[8], atk = qshuffle(qAtk()), real = atk.slice(0, S.real), used = new Set(real);
      const others = qshuffle(G.items.filter(w => !used.has(w))).slice(0, S.n - real.length);
      const spots = real.map(w => ({ w, real: true })).concat(others.map(w => ({ w, real: false })));
      const free = qshuffle([...G.open].filter(k => !qOwner(k % PACK_COLS, Math.floor(k / PACK_COLS))));
      while (spots.length < S.n && free.length) { const k = free.pop(); spots.push({ cell: [k % PACK_COLS, Math.floor(k / PACK_COLS)], real: false }); }
      q.fs = qshuffle(spots).map(f => Object.assign(f, { ph: qrand(0, 6.28), done: false, x: 0, y: 0 }));
      q.t = 0; this.tick(q, 0, g);
    },
    end() {},
    tick(q, dt, g) {
      q.t += dt;
      for (const f of q.fs) {
        const b = f.w && G.items.includes(f.w) ? qItemRect(f.w, g) : f.cell ? qCellPt(f.cell[0], f.cell[1], g) : null; if (!b) continue;
        const bx = b.cx != null ? b.cx : b.x, by = b.cy != null ? b.cy : b.y, drop = Math.max(0, 1 - q.t / 0.45);
        f.x = bx + Math.cos(q.t * 1.3 + f.ph) * g.cs * 0.22; f.y = by - drop * 60 + Math.sin(q.t * 2.1 + f.ph) * 5; f.rot = 0.35 * Math.sin(q.t * 1.7 + f.ph);
      }
    },
    press(q, p) {
      const S = BOSS_QTE[8], f = q.fs.filter(f => !f.done).sort((a, b) => qdist(a, p) - qdist(b, p))[0];
      if (!f || qdist(f, p) > 28) return;
      f.done = true;
      if (f.real) { qGood(p); if (q.fs.every(f => !f.real || f.done)) qteWin(); return; }
      f.wrong = 0.5; G.qte.left = Math.max(0, G.qte.left - S.wrongCost); qTip(`假的！扣 ${S.wrongCost} 秒`); qSound('fail');
    },
    fail(q) {
      const S = BOSS_QTE[8], ws = q.fs.filter(f => f.real && !f.done && f.w && G.items.includes(f.w)).map(f => f.w);
      for (const w of ws) w.qteMissT = S.pen;
      return ws.length ? `奪目：${ws.length} 把武器亂瞄準 ${S.pen} 秒（一半打空）` : '鷹羽散了';
    },
    demo(q) { const f = q.fs.find(f => f.real && !f.done) || q.fs[0]; return { x: f.x, y: f.y }; },
    draw(c, q, g, t) {
      c.save(); c.fillStyle = 'rgba(6,20,40,.4)'; c.fillRect(g.o.x, g.o.y, g.o.w, g.o.h); c.restore();
      for (const f of q.fs) {
        if (f.done) { if (f.wrong > 0) { f.wrong -= 1 / 60; c.save(); c.globalAlpha = Math.max(0, f.wrong * 2); FXLIB.bossqte.txt(c, '✕', f.x, f.y, 26, QRED, 'center', 3); c.restore(); } continue; }
        qFeather(c, f.x, f.y, g.cs * 0.95, f.real, f.rot || 0);
      }
    },
  },
  // 9. 索貝克｜水閘：長按拉桿 2 秒關水閘；水從背包最下面一排一排往上淹（拖越久淹越高，最多兩排）；關上時已經淹滿的排，那排的武器攻速減半
  9: {
    cast(q) { q.hold = 0; q.on = false; q.e = 0; },
    end(q) { q.on = false; },
    lever(g) { const o = g.o; return { x: o.x + o.w / 2, y: o.y + Math.min(o.h * 0.34, g.cs * 1.5) }; },
    level(q) { const S = BOSS_QTE[9], r1 = S.limit * S.rise[0], r2 = S.limit * S.rise[1]; return q.e <= r1 ? q.e / r1 : Math.min(S.rows, 1 + (q.e - r1) / Math.max(0.01, r2 - r1)); },
    rowsY(n, g) { const y1 = Math.round((g.o.y + g.o.h - g.y) / g.cs) - 1; return Array.from({ length: n }, (_, i) => y1 - i); },
    flood(n, g) {
      if (n <= 0) return 0;
      const S = BOSS_QTE[9], ys = new Set(this.rowsY(n, g)), ws = qAtk().filter(w => cellsOf(w).some(([, y]) => ys.has(y)));
      for (const w of ws) w.qteSlowT = S.pen;
      return ws.length;
    },
    tick(q, dt, g) {
      if (!G.qte || G.qte.phase !== 'active') return;
      const S = BOSS_QTE[9]; q.e += dt * G.qte.rate;
      q.hold = q.on ? q.hold + dt : Math.max(0, q.hold - dt * S.drain);
      if (q.hold >= S.hold) {
        const n = Math.floor(this.level(q) + 1e-6), k = this.flood(n, g);
        if (n > 0) bossText(G.qte.m, `水淹 ${n} 排：${k} 把攻速減半 ${S.pen} 秒`, '#7fd8ff', 14);
        qGood(this.lever(g)); qteWin();
      }
    },
    press(q, p, g) { if (qdist(p, this.lever(g)) < 48) q.on = true; else qTip('按住中間的拉桿'); },
    release(q) { if (q.on && q.hold < BOSS_QTE[9].hold) qTip('放手了，拉桿退回去'); q.on = false; },
    fail(q) {
      const S = BOSS_QTE[9], k = this.flood(S.rows, qGeo());
      return `水淹 ${S.rows} 排，${k} 把武器攻速減半 ${S.pen} 秒`;
    },
    demo(q, u, g) { const L = this.lever(g); return { x: L.x + 22, y: L.y + 20 }; }, // 手指按在拉桿右下，不蓋住拉桿
    draw(c, q, g, t) {
      const S = BOSS_QTE[9], o = g.o, lv = this.level(q), bottom = o.y + o.h;
      c.save(); c.fillStyle = 'rgba(4,22,30,.35)'; c.fillRect(o.x, o.y, o.w, o.h);
      // 水：從最下面往上，上緣有波浪；淹滿的那排顏色深一點
      const top = bottom - lv * g.cs;
      if (lv > 0.01) {
        c.beginPath(); c.moveTo(o.x, bottom);
        for (let x = 0; x <= o.w; x += 6) c.lineTo(o.x + x, top + Math.sin(x * 0.09 + t * 5) * 3);
        c.lineTo(o.x + o.w, bottom); c.closePath();
        const gr = c.createLinearGradient(0, top, 0, bottom); gr.addColorStop(0, 'rgba(90,200,255,.55)'); gr.addColorStop(1, 'rgba(20,80,160,.75)');
        c.fillStyle = gr; c.fill();
        c.strokeStyle = 'rgba(220,250,255,.8)'; c.lineWidth = 2; c.beginPath();
        for (let x = 0; x <= o.w; x += 6) { const y = top + Math.sin(x * 0.09 + t * 5) * 3; if (!x) c.moveTo(o.x + x, y); else c.lineTo(o.x + x, y); } c.stroke();
      }
      // 第 1、2 排的水位線
      for (let i = 1; i <= S.rows; i++) {
        const y = bottom - i * g.cs, full = lv >= i;
        c.strokeStyle = full ? '#ff8a6a' : 'rgba(127,216,255,.7)'; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(o.x, y); c.lineTo(o.x + o.w, y); c.stroke(); c.setLineDash([]);
        FXLIB.bossqte.txt(c, full ? `淹滿 ${i} 排` : `第 ${i} 排`, o.x + 4, y + g.cs / 2, 10, full ? '#ffb39a' : '#bfeeff', 'left', 3);
      }
      // 拉桿（之後換美術圖）：石座＋拉桿，按住慢慢扳下去
      const L = this.lever(g), k = Math.min(1, q.hold / S.hold), an = -1.0 + 2.0 * k;
      c.fillStyle = 'rgba(7,20,32,.9)'; c.beginPath(); c.arc(L.x, L.y, 34, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(100,255,224,.25)'; c.lineWidth = 6; c.beginPath(); c.arc(L.x, L.y, 30, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = QMINT; c.beginPath(); c.arc(L.x, L.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke();
      c.fillStyle = '#8a7350'; FXLIB.bossqte.rr(c, L.x - 16, L.y + 4, 32, 12, 3); c.fill(); c.strokeStyle = '#3a2a14'; c.lineWidth = 2; c.stroke();
      c.save(); c.translate(L.x, L.y + 8); c.rotate(an); c.strokeStyle = '#d8c08a'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -24); c.stroke();
      c.fillStyle = q.on ? QMINT : '#ff8a3c'; c.beginPath(); c.arc(0, -26, 6, 0, Math.PI * 2); c.fill(); c.restore();
      FXLIB.bossqte.txt(c, `長按 ${Math.min(S.hold, q.hold).toFixed(1)}／${S.hold.toFixed(1)}`, L.x, L.y + 46, 12, q.on ? QMINT : QIVORY, 'center', 3);
      c.restore();
    },
  },
  // 10. 托特｜真名：先點和真名一樣的；點完規則改成點不一樣的（畫面閃、框變色、大字，倒數暫停一下）；點錯扣時間
  10: {
    cast(q) { q.stage = 1; q.flipT = 0; q.flash = 0; this.deal(q, null); },
    end() {},
    deal(q, old) {
      const S = BOSS_QTE[10], ks = qshuffle([0, 1, 2, 3, 4].filter(k => k !== old)), T = ks[0], others = ks.slice(1);
      const { rows } = packSize(), cells = qshuffle([...G.open].filter(k => Math.floor(k / PACK_COLS) < rows)).slice(0, S.tiles);
      const kinds = [];
      if (q.stage === 1) { for (let i = 0; i < S.same; i++) kinds.push(T); while (kinds.length < cells.length) kinds.push(qpick(others)); }
      else { for (let i = 0; i < S.diff; i++) kinds.push(others[i % others.length]); while (kinds.length < cells.length) kinds.push(T); }
      const kk = qshuffle(kinds);
      q.T = T; q.tiles = cells.map((k, i) => ({ x: k % PACK_COLS, y: Math.floor(k / PACK_COLS), k: kk[i], done: false, wrong: 0 }));
    },
    good(q, f) { return q.stage === 1 ? f.k === q.T : f.k !== q.T; },
    tick(q, dt) {
      if (q.flash > 0) q.flash -= dt;
      if (q.flipT > 0) { q.flipT -= dt; if (G.qte && G.qte.phase === 'active') G.qte.left += dt * G.qte.rate; } // 改規則那一下倒數暫停
      for (const f of q.tiles) if (f.wrong > 0) f.wrong -= dt;
    },
    press(q, p, g) {
      if (q.flipT > 0) return;
      const S = BOSS_QTE[10], f = q.tiles.find(f => !f.done && qdist(qCellPt(f.x, f.y, g), p) < g.cs * 0.5 + 4); if (!f) return;
      if (!this.good(q, f)) { f.wrong = 0.5; G.qte.left = Math.max(0, G.qte.left - S.wrongCost); qTip(`點錯了！扣 ${S.wrongCost} 秒`); qSound('fail'); return; }
      f.done = true; qGood(p);
      if (q.tiles.some(t => !t.done && this.good(q, t))) return;
      if (q.stage === 1) { q.stage = 2; q.flipT = S.flip; q.flash = 0.4; G.screenShake = Math.max(G.screenShake, 0.2); qSound('alert'); this.deal(q, q.T); return; }
      qteWin();
    },
    fail(q) {
      const S = BOSS_QTE[10], m = G.qte && G.qte.m, res = Object.entries((m && m.res) || CHAPTERS[10].resist).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
      const el = res.length ? res[0][0] : Object.keys(CHAPTERS[10].resist)[0], ws = qAtk();
      for (const w of ws) { w.qteElem = el; w.qteElemT = S.pen; }
      qStatsDirty();
      return `真名被改寫：${ws.length} 把武器變成${ELEMS[el].name}屬性 ${S.pen} 秒（托特抗${ELEMS[el].name}）`;
    },
    barCol(q) { return q.stage === 2 ? '#ff7ad9' : null; },
    say(q) { return q.stage === 2 ? '規則改了：{動:點跟真名不一樣的}！' : '{動:點跟真名一樣的}'; }, // 工單40：重點上色
    card(g) { const x0 = g.x + g.w + 6, w = STAGE_W - x0 - 6; return w >= 70 ? { x: x0 + w / 2, y: g.o.y + 48, w: Math.min(w, 110), h: 96 } : { x: g.o.x + g.o.w / 2, y: g.o.y - 26, w: 120, h: 44 }; },
    demo(q, u, g) { const f = q.tiles.find(f => !f.done && this.good(q, f)) || q.tiles[0]; return qCellPt(f.x, f.y, g); },
    draw(c, q, g, t) {
      const o = g.o, F = FXLIB.bossqte, col = q.stage === 2 ? '#ff7ad9' : QMINT;
      c.save(); c.fillStyle = q.stage === 2 ? 'rgba(40,6,34,.5)' : 'rgba(4,20,34,.45)'; c.fillRect(o.x, o.y, o.w, o.h);
      for (const f of q.tiles) {
        const p = qCellPt(f.x, f.y, g), s = g.cs * 0.86;
        if (f.done) { c.globalAlpha = 0.35; }
        F.rr(c, p.x - s / 2, p.y - s / 2, s, s, 6); c.fillStyle = '#e6d3a3'; c.fill(); c.strokeStyle = f.wrong > 0 ? QRED : '#6b4a22'; c.lineWidth = f.wrong > 0 ? 3 : 2; c.stroke();
        qGlyph(c, f.k, p.x, p.y, s * 0.62, '#3a2410');
        c.globalAlpha = 1;
        if (f.done) F.txt(c, '✓', p.x, p.y, 20, QMINT, 'center', 3);
        if (f.wrong > 0) F.txt(c, '✕', p.x, p.y, 24, QRED, 'center', 3);
      }
      // 真名牌（框的顏色跟著規則變）
      const K = this.card(g);
      F.rr(c, K.x - K.w / 2, K.y - K.h / 2, K.w, K.h, 10); c.fillStyle = 'rgba(7,20,32,.94)'; c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
      if (K.h > 60) {
        F.txt(c, '真名', K.x, K.y - K.h / 2 + 12, 11, col, 'center', 0);
        c.fillStyle = '#e6d3a3'; c.beginPath(); c.ellipse(K.x, K.y + 2, 26, 22, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#c9a24e'; c.lineWidth = 3; c.stroke();
        qGlyph(c, q.T, K.x, K.y + 2, 30, '#3a2410');
        F.txt(c, q.stage === 2 ? '點不同的' : '點相同的', K.x, K.y + K.h / 2 - 12, 13, col, 'center', 3);
      } else { qGlyph(c, q.T, K.x - 30, K.y, 24, '#e6d3a3'); F.txt(c, q.stage === 2 ? '點不同的' : '點相同的', K.x + 16, K.y, 13, col, 'center', 3); }
      // 改規則：全畫面閃一下＋大字
      if (q.flash > 0) { c.fillStyle = `rgba(255,255,255,${q.flash * 1.6})`; c.fillRect(0, 0, STAGE_W, STAGE_H); }
      if (q.stage === 2 && q.flipT > -0.5) {
        const a = Math.min(1, (q.flipT + 0.5) * 2);
        const bw = Math.min(300, STAGE_W - 20), bx = STAGE_W / 2;
        c.globalAlpha = a; F.rr(c, bx - bw / 2, o.y + o.h / 2 - 26, bw, 52, 10); c.fillStyle = 'rgba(40,4,30,.92)'; c.fill(); c.strokeStyle = '#ff7ad9'; c.lineWidth = 3; c.stroke();
        F.txt(c, '規則改了：點不同的', bx, o.y + o.h / 2, 22, '#ffd0f2', 'center', 4); c.globalAlpha = 1;
      }
      c.restore();
    },
  },
  // 11. 阿波菲斯｜混沌纏繞：混沌巨蛇盤在背包上；從蛇尾一筆劃到蛇頭（放手、偏出蛇身就從頭來）；沒有雜訊
  11: {
    cast(q) { q.dir = Math.random() < 0.5 ? 1 : -1; q.ph = qrand(0, 6.28); q.prog = 0; q.drag = false; q.w = topWeapon() || qAtk()[0]; },
    end(q) { q.drag = false; },
    pts(q, g) {
      const o = g.o, n = 60, A = Math.min(o.h * 0.3, g.cs * 1.3), pad = 20, out = [];
      for (let i = 0; i <= n; i++) { const u = i / n; out.push({ x: o.x + pad + (o.w - pad * 2) * (q.dir > 0 ? u : 1 - u), y: o.y + o.h / 2 + A * Math.sin(u * Math.PI * 3 + q.ph) }); }
      let L = 0; out[0].s = 0; for (let i = 1; i < out.length; i++) { L += qdist(out[i], out[i - 1]); out[i].s = L; }
      out.L = L; return out;
    },
    near(P, p, s0, s1) { // 只看 s0～s1 這一段蛇身（不能抄近路跳到前面）
      let best = { d: 1e9, s: 0 };
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1], b = P[i]; if (b.s < s0 || a.s > s1) continue;
        const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1, k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2));
        const d = Math.hypot(p.x - a.x - vx * k, p.y - a.y - vy * k); if (d < best.d) best = { d, s: a.s + (b.s - a.s) * k };
      }
      return best;
    },
    press(q, p, g) { const P = this.pts(q, g); if (qdist(p, P[0]) < 34) { q.drag = true; q.prog = 0; } else qTip('從蛇尾的圓圈開始劃'); },
    move(q, p, g) {
      if (!q.drag) return;
      const P = this.pts(q, g), n = this.near(P, p, q.prog - 40, q.prog + 46);
      if (n.d > 30) { q.drag = false; q.prog = 0; qTip('偏出蛇身了，從蛇尾重劃'); qSound('fail'); return; }
      q.prog = Math.max(q.prog, n.s);
      if (q.prog >= P.L * 0.96) { q.drag = false; qGood(p); qteWin(); }
    },
    release(q) { if (q.drag) { q.drag = false; q.prog = 0; qTip('不能放手，從蛇尾重劃'); } },
    fail(q) {
      const S = BOSS_QTE[11], w = q.w; if (!w || !G.items.includes(w)) return '混沌退去了';
      weaponOff(w, S.pen, '吞噬');
      return `${ITEMS[w.id].name}被巨蛇吞了 ${S.pen} 秒`;
    },
    demo(q, u, g) { const P = this.pts(q, g); return P[Math.min(P.length - 1, Math.round(u * (P.length - 1)))]; },
    draw(c, q, g, t) {
      const o = g.o, P = this.pts(q, g), F = FXLIB.bossqte;
      c.save(); c.fillStyle = 'rgba(20,4,30,.5)'; c.fillRect(o.x, o.y, o.w, o.h);
      if (q.w && G.items.includes(q.w)) { const r = qItemRect(q.w, g); c.strokeStyle = '#c06bff'; c.lineWidth = 2; c.setLineDash([4, 3]); c.strokeRect(r.x, r.y, r.w, r.h); c.setLineDash([]); F.txt(c, '吞', r.x + 9, r.y + 9, 11, '#e2b8ff', 'center', 3); }
      c.lineCap = 'round'; c.lineJoin = 'round';
      const path = (s1 = Infinity) => { c.beginPath(); c.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length; i++) { if (P[i].s > s1) { const a = P[i - 1], k = (s1 - a.s) / (P[i].s - a.s); c.lineTo(a.x + (P[i].x - a.x) * k, a.y + (P[i].y - a.y) * k); break; } c.lineTo(P[i].x, P[i].y); } };
      // 蛇身（尾巴細、往頭越粗）
      for (let i = 1; i < P.length; i++) { const u = i / (P.length - 1), w = 10 + 16 * u; c.strokeStyle = '#2a0c3a'; c.lineWidth = w + 6; c.beginPath(); c.moveTo(P[i - 1].x, P[i - 1].y); c.lineTo(P[i].x, P[i].y); c.stroke(); }
      for (let i = 1; i < P.length; i++) { const u = i / (P.length - 1), w = 10 + 16 * u; c.strokeStyle = i % 4 < 2 ? '#7a2fa0' : '#5c2180'; c.lineWidth = w; c.beginPath(); c.moveTo(P[i - 1].x, P[i - 1].y); c.lineTo(P[i].x, P[i].y); c.stroke(); }
      path(); c.strokeStyle = `rgba(255,190,90,${0.35 + 0.2 * Math.sin(t * 6)})`; c.lineWidth = 2; c.setLineDash([3, 7]); c.stroke(); c.setLineDash([]); // 背上的紋路＝要劃的路線
      if (q.prog > 0) { path(q.prog); c.strokeStyle = QGOLD; c.shadowColor = '#ffd76a'; c.shadowBlur = 10; c.lineWidth = 9; c.stroke(); c.shadowBlur = 0; }
      // 蛇頭
      const H = P[P.length - 1], H2 = P[P.length - 4], an = Math.atan2(H.y - H2.y, H.x - H2.x);
      c.save(); c.translate(H.x, H.y); c.rotate(an);
      c.fillStyle = '#5c2180'; c.strokeStyle = '#2a0c3a'; c.lineWidth = 3; c.beginPath(); c.ellipse(4, 0, 19, 14, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#ff3355'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(8, s * 6, 3.5, 2.2, 0, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = '#ff6a8a'; c.lineWidth = 2; const fl = 6 + 4 * Math.sin(t * 14); c.beginPath(); c.moveTo(22, 0); c.lineTo(22 + fl, 0); c.lineTo(26 + fl, -4); c.moveTo(22 + fl, 0); c.lineTo(26 + fl, 4); c.stroke();
      c.restore();
      F.txt(c, '頭', H.x, H.y - 24, 11, '#ffb0c4', 'center', 3);
      // 蛇尾：起點圓圈
      c.fillStyle = '#122c38'; c.beginPath(); c.arc(P[0].x, P[0].y, 13, 0, Math.PI * 2); c.fill(); c.strokeStyle = QMINT; c.lineWidth = 3; c.beginPath(); c.arc(P[0].x, P[0].y, 9 + Math.sin(t * 8) * 1.5, 0, Math.PI * 2); c.stroke();
      F.txt(c, '尾', P[0].x, P[0].y - 22, 11, QMINT, 'center', 3);
      c.restore();
    },
  },
  // 12. 遠古機械神｜時間倒轉：時鐘指針倒著轉，轉進金色區那一瞬間點；連中 3 次（每中一次區域換位置、變小、指針變快）；點錯從第 1 次重來
  12: {
    cast(q) { q.n = 0; q.a = -Math.PI / 2; q.miss = 0; q.hitF = 0; this.zone(q); },
    end() {},
    zone(q) { const S = BOSS_QTE[12]; q.zw = S.zone[q.n] * Math.PI / 180; q.zc = q.a - qrand(Math.PI * 0.6, Math.PI * 1.4); }, // 新區域放在指針前面 108°～252°（倒著轉）
    inZone(q) { let d = (q.a - q.zc) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) <= q.zw / 2; },
    tick(q, dt) {
      if (!G.qte || G.qte.phase === 'alert') return;
      const S = BOSS_QTE[12]; q.a -= dt * Math.PI * 2 / S.spin[Math.min(q.n, S.spin.length - 1)];
      if (q.miss > 0) q.miss -= dt; if (q.hitF > 0) q.hitF -= dt;
    },
    clock(g) { const o = g.o; return { x: o.x + o.w / 2, y: o.y + o.h / 2 - 6, r: Math.min(78, Math.min(o.w, o.h) * 0.4) }; },
    press(q, p, g) {
      const S = BOSS_QTE[12], C = this.clock(g);
      if (this.inZone(q)) {
        q.n++; q.hitF = 0.3; qGood({ x: C.x + Math.cos(q.a) * C.r * 0.8, y: C.y + Math.sin(q.a) * C.r * 0.8 });
        if (q.n >= S.hits) { qteWin(); return; }
        this.zone(q); return;
      }
      q.n = 0; q.miss = 0.45; this.zone(q); qTip('沒點中！從第 1 次重來'); qSound('fail');
    },
    fail(q) {
      const S = BOSS_QTE[12], m = G.qte && G.qte.m; if (!m || !G.monsters.includes(m)) return '時間倒轉落空';
      const log = m.hpLog || [], tt = G.time - S.back; let hp0 = null;
      for (const e of log) if (e.t <= tt) hp0 = e.hp;
      if (hp0 == null && log.length) hp0 = log[0].hp;
      if (hp0 == null || hp0 <= m.hp) return '時間倒轉：王的血沒變';
      const add = hp0 - m.hp; m.hp = Math.min(m.maxHp, hp0); m.hpBig = Math.max(m.hpBig || 0, m.hp / m.maxHp);
      bossText(m, `時間倒轉 +${Math.round(add / m.maxHp * 100)}%`, '#ffcf62', 17);
      return `時間倒轉：王的血回到 ${S.back} 秒前（+${Math.round(add / m.maxHp * 100)}%）`;
    },
    demo(q, u, g) { const C = this.clock(g); return { x: C.x + C.r * 0.62, y: C.y + C.r * 0.62 }; }, // 點哪裡都算；手指放右下，不蓋住指針
    draw(c, q, g, t) {
      const S = BOSS_QTE[12], o = g.o, C = this.clock(g), F = FXLIB.bossqte;
      c.save(); c.fillStyle = 'rgba(30,18,4,.5)'; c.fillRect(o.x, o.y, o.w, o.h);
      // 錶面（之後換美術圖）
      const gr = c.createRadialGradient(C.x, C.y, 4, C.x, C.y, C.r); gr.addColorStop(0, '#2a2216'); gr.addColorStop(1, '#14100a');
      c.fillStyle = gr; c.beginPath(); c.arc(C.x, C.y, C.r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = q.miss > 0 ? QRED : '#b08a3e'; c.lineWidth = 4; c.stroke();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r1 = C.r * (i % 3 ? 0.86 : 0.78); c.strokeStyle = '#8a6a30'; c.lineWidth = i % 3 ? 2 : 3; c.beginPath(); c.moveTo(C.x + Math.cos(a) * r1, C.y + Math.sin(a) * r1); c.lineTo(C.x + Math.cos(a) * C.r * 0.94, C.y + Math.sin(a) * C.r * 0.94); c.stroke(); }
      // 金色區
      c.fillStyle = `rgba(255,207,98,${this.inZone(q) ? 0.75 : 0.45})`; c.beginPath(); c.moveTo(C.x, C.y); c.arc(C.x, C.y, C.r * 0.92, q.zc - q.zw / 2, q.zc + q.zw / 2); c.closePath(); c.fill();
      c.strokeStyle = QGOLD; c.lineWidth = 2; c.stroke();
      // 指針（倒著轉）
      c.strokeStyle = q.hitF > 0 ? QMINT : '#fff2cf'; c.lineWidth = 4; c.lineCap = 'round'; c.shadowColor = '#fff'; c.shadowBlur = 8;
      c.beginPath(); c.moveTo(C.x, C.y); c.lineTo(C.x + Math.cos(q.a) * C.r * 0.88, C.y + Math.sin(q.a) * C.r * 0.88); c.stroke(); c.shadowBlur = 0;
      c.fillStyle = '#b08a3e'; c.beginPath(); c.arc(C.x, C.y, 6, 0, Math.PI * 2); c.fill();
      F.txt(c, '↺', C.x + C.r * 0.42, C.y - C.r * 0.42, 14, '#d9b45e', 'center', 0);
      // 連中幾次
      for (let i = 0; i < S.hits; i++) { const x = C.x + (i - (S.hits - 1) / 2) * 22, y = C.y + C.r + 14; c.fillStyle = i < q.n ? QMINT : 'rgba(7,20,32,.9)'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); c.strokeStyle = QMINT; c.lineWidth = 2; c.stroke(); }
      if (q.miss > 0) F.txt(c, '重來', C.x, C.y - C.r * 0.35, 16, QRED, 'center', 3);
      c.restore();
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

// 背包 (x, y) 那一格是哪一件
function qOwner(x, y) { return G.items.find(w => cellsOf(w).some(([a, b]) => a === x && b === y)) || null; }
function wDps(w) { const sc = ((G.dmgWave && G.dmgWave[w.uid]) || 0) + ((G.dmgLast && G.dmgLast[w.uid]) || 0) * 0.5; return sc > 0 ? 1e9 + sc : weaponDps(w, wstats(w)); } // 跟 topWeapon 一樣：先看輸出統計，沒有就看每秒傷害
// 金鎖鏈（法老；程式特效）：一節一節的金環，從 a 拉到 b
function qChain(c, ax, ay, bx, by, t, snap) {
  const L = Math.hypot(bx - ax, by - ay), an = Math.atan2(by - ay, bx - ax), n = Math.max(3, Math.floor(L / 11));
  c.save(); c.translate(ax, ay); c.rotate(an);
  for (let i = 0; i <= n; i++) {
    const x = L * i / n, sag = Math.sin(i / n * Math.PI) * 6 * (snap ? 0.3 : 1), y = sag + (snap ? Math.sin(i * 2.1 + t * 40) * 2 : 0);
    c.save(); c.translate(x, y); if (i % 2) c.scale(1, 0.45);
    c.strokeStyle = '#5a3208'; c.lineWidth = 4.5; c.beginPath(); c.ellipse(0, 0, 6.5, 4.2, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = i % 3 ? '#ffd257' : '#fff0b0'; c.lineWidth = 2.5; c.stroke();
    c.restore();
  }
  c.restore();
}
// 月亮（拉）：0 彎月、1 半月、2 滿月（有坑）；shadow＝畫成影子（太陽中間的形狀提示）
function qMoon(c, k, x, y, r, col, shadow) {
  c.save(); c.translate(x, y); c.fillStyle = col;
  if (!shadow) { c.shadowColor = col; c.shadowBlur = 8; }
  c.beginPath();
  if (k === 0) { c.arc(0, 0, r, Math.PI * 0.3, Math.PI * 1.7); c.arc(r * 0.45, 0, r * 0.82, Math.PI * 1.62, Math.PI * 0.38, true); c.closePath(); }
  else if (k === 1) { c.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5); c.closePath(); }
  else c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill(); c.shadowBlur = 0;
  if (k === 2 && !shadow) { c.fillStyle = 'rgba(90,60,140,.45)'; for (const [a, b, s2] of [[-0.3, -0.25, 0.22], [0.35, 0.1, 0.16], [-0.1, 0.4, 0.13]]) { c.beginPath(); c.arc(a * r, b * r, s2 * r, 0, Math.PI * 2); c.fill(); } }
  if (!shadow) { c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.5; c.stroke(); }
  c.restore();
}
// 鷹羽（荷魯斯）：真的＝圓頭＋頭上一顆眼睛；假的＝頭分岔（V 形缺口）；身體一樣
function qFeather(c, x, y, s, real, rot) {
  c.save(); c.translate(x, y); c.rotate(rot - 0.25);
  const h = s * 0.5, w = s * 0.17;
  c.beginPath();
  c.moveTo(0, h);
  c.quadraticCurveTo(-w * 1.4, h * 0.1, -w, -h * 0.62);
  if (real) c.quadraticCurveTo(-w * 0.9, -h * 1.02, 0, -h * 1.02), c.quadraticCurveTo(w * 0.9, -h * 1.02, w, -h * 0.62);
  else c.lineTo(-w * 0.75, -h * 1.0), c.lineTo(0, -h * 0.72), c.lineTo(w * 0.75, -h * 1.0), c.lineTo(w, -h * 0.62);
  c.quadraticCurveTo(w * 1.4, h * 0.1, 0, h);
  const gr = c.createLinearGradient(0, -h, 0, h); gr.addColorStop(0, '#fff3cf'); gr.addColorStop(0.55, '#d9a24c'); gr.addColorStop(1, '#7a4a1c');
  c.fillStyle = gr; c.fill(); c.strokeStyle = '#4a2a0c'; c.lineWidth = 1.6; c.stroke();
  c.strokeStyle = 'rgba(80,44,12,.55)'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { const yy = -h * 0.55 + i * h * 0.24; c.beginPath(); c.moveTo(0, yy - 3); c.lineTo(-w * 1.1, yy + 3); c.moveTo(0, yy - 3); c.lineTo(w * 1.1, yy + 3); c.stroke(); }
  c.strokeStyle = '#5a3410'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, h * 1.12); c.lineTo(0, -h * 0.7); c.stroke(); // 羽軸
  if (real) { c.fillStyle = '#1b2f5c'; c.beginPath(); c.ellipse(0, -h * 0.74, w * 0.46, w * 0.3, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.12, -h * 0.77, w * 0.1, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/* ---------------- 流程 ---------------- */
// 象形文字（托特的真名；之後換美術圖）：0 安卡、1 眼睛、2 水波、3 傑德柱、4 鳥
function qGlyph(c, k, x, y, s, col) {
  c.save(); c.translate(x, y); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = Math.max(2, s * 0.1); c.lineCap = 'round'; c.lineJoin = 'round';
  const h = s / 2;
  if (k === 0) { c.beginPath(); c.ellipse(0, -h * 0.5, h * 0.3, h * 0.38, 0, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(0, -h * 0.12); c.lineTo(0, h); c.moveTo(-h * 0.55, h * 0.12); c.lineTo(h * 0.55, h * 0.12); c.stroke(); }
  else if (k === 1) { c.beginPath(); c.moveTo(-h, 0); c.quadraticCurveTo(0, -h * 0.75, h, 0); c.quadraticCurveTo(0, h * 0.55, -h, 0); c.stroke(); c.beginPath(); c.arc(0, -h * 0.05, h * 0.22, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(-h * 0.2, h * 0.3); c.lineTo(-h * 0.35, h * 0.9); c.moveTo(h * 0.15, h * 0.3); c.quadraticCurveTo(h * 0.5, h * 0.95, h * 0.8, h * 0.6); c.stroke(); }
  else if (k === 2) { for (const dy of [-0.45, 0, 0.45]) { c.beginPath(); for (let i = 0; i <= 8; i++) { const xx = -h + i * h / 4, yy = dy * h + (i % 2 ? -h * 0.16 : h * 0.16); if (!i) c.moveTo(xx, yy); else c.lineTo(xx, yy); } c.stroke(); } }
  else if (k === 3) { c.beginPath(); c.moveTo(0, -h); c.lineTo(0, h); c.stroke(); for (const dy of [-0.75, -0.5, -0.25]) { c.beginPath(); c.moveTo(-h * 0.5, dy * h); c.lineTo(h * 0.5, dy * h); c.stroke(); } c.beginPath(); c.moveTo(-h * 0.45, h); c.lineTo(h * 0.45, h); c.stroke(); }
  else { c.beginPath(); c.ellipse(0, h * 0.05, h * 0.55, h * 0.35, -0.2, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(h * 0.45, -h * 0.45, h * 0.22, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(h * 0.65, -h * 0.45); c.lineTo(h * 0.95, -h * 0.35); c.moveTo(-h * 0.5, h * 0.1); c.lineTo(-h, h * 0.3); c.moveTo(-h * 0.05, h * 0.4); c.lineTo(-h * 0.1, h); c.moveTo(h * 0.2, h * 0.38); c.lineTo(h * 0.25, h); c.stroke(); }
  c.restore();
}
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
    if (m.qteT <= 0 && !(G.banner && G.banner.boss) && !G.intro) qteStart(m); // 工單37：等「首領來了！」大字走完才出招，教學框和大字不疊
  } else if (m && G.qte) {
    while (m.qteHp < R.hpAt.length && m.hp <= m.maxHp * R.hpAt[m.qteHp]) { m.qteHp++; m.qteQ++; }
  }
  if (m && BOSS_QTE[m.ch] && BOSS_QTE[m.ch].back) { // 工單38：時間倒轉要知道王 10 秒前的血（每 0.2 秒記一次）
    const L = m.hpLog || (m.hpLog = []), last = L[L.length - 1];
    if (!last || G.time - last.t >= 0.2) L.push({ t: G.time, hp: m.hp });
    while (L.length && L[0].t < G.time - BOSS_QTE[m.ch].back - 2) L.shift();
  }
  const Q = G.qte; if (!Q) return 1;
  Q.e += dt;
  if (Q.tipT > 0) Q.tipT -= dt;
  for (const s of Q.sparks) s.e += dt; Q.sparks = Q.sparks.filter(s => s.e < 0.5);
  const g = qGeo();
  if (Q.phase === 'scan') { if (Q.e >= R.scan + R.grace) { G.qteStat = G.qteStat || { cast: 0, won: 0, lost: 0, cut: 0 }; G.qteStat.cast++; qteCast(); } return 1; }
  if (G.qte && QTE_KIT[Q.ch].tick && Q.phase !== 'alert') QTE_KIT[Q.ch].tick(Q.q, dt, g);
  if (Q.phase === 'alert') {
    if (Q.e >= R.alert) { if (!(META.qteSeen && META.qteSeen[Q.ch])) { Q.phase = 'teach'; Q.e = 0; Q.firstEver = !META.qteSeen || !Object.keys(META.qteSeen).length; } else qteActivate(); }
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
  const gone = G.items.filter(w => w.offLabel === '沒收' && w.offT > 0), marks = G.phase === 'fight' ? G.items.filter(w => w.qteSlowT > 0 || w.qteElemT > 0) : [];
  if (!Q && !E && !(G.qteBonus > 0) && !gone.length && !marks.length) return;
  const g = qGeo(), t = G.time;
  for (const w of marks) { // 工單38：被淹（攻速減半）、屬性被改寫的武器，格子上標出來
    const r = qItemRect(w, g); c.save();
    if (w.qteSlowT > 0) { c.fillStyle = 'rgba(40,140,230,.28)'; c.fillRect(r.x, r.y + r.h * 0.45, r.w, r.h * 0.55); F.txt(c, `慢 ${w.qteSlowT.toFixed(1)}`, r.cx, r.y + r.h - 9, 10, '#bfeeff', 'center', 3); }
    if (w.qteElemT > 0 && w.qteElem) { c.strokeStyle = ELEMS[w.qteElem].color; c.lineWidth = 2; c.setLineDash([3, 3]); c.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); c.setLineDash([]); F.txt(c, `${ELEMS[w.qteElem].name} ${w.qteElemT.toFixed(1)}`, r.cx, r.y + 9, 10, ELEMS[w.qteElem].color, 'center', 3); }
    c.restore();
  }
  for (const w of gone) { // 工單37：法老沒收的武器：格子變空（蓋一層格子底色＋金鎖、秒數）
    const r = qItemRect(w, g); c.save(); c.fillStyle = '#0b1726'; c.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); c.strokeStyle = 'rgba(255,207,98,.7)'; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); c.setLineDash([]);
    F.txt(c, `沒收 ${w.offT.toFixed(1)}`, r.cx, r.cy, 11, QGOLD, 'center', 3); c.restore();
  }
  if (Q) {
    const R = QR(), K = QTE_KIT[Q.ch];
    if (Q.phase === 'scan' && G.monsters.includes(Q.m)) { const b = qBossPt(Q.m); F.scan(c, b.x, b.y, b.r, Q.e / R.scan, Q.e); }
    if (Q.phase !== 'scan') {
      K.draw(c, Q.q, g, Q.e + t);
      if (Q.phase === 'alert') { F.alert(c, STAGE_W, STAGE_H, Q.e); if (G.monsters.includes(Q.m)) { const b = qBossPt(Q.m); F.bang(c, b.x, b.top - 30, Q.e); } }
      const teach = Q.phase === 'teach', by = Math.max(4, g.top - 58);
      const line = Q.tipT > 0 ? Q.tip : teach ? '看示範' : K.say ? K.say(Q.q) : qteTeach(Q.ch)[0], // 工單40：上方提示條寫教學第一行（要做的動作，上色）
            bcol = (K.barCol && K.barCol(Q.q)) || QGOLD; // 工單38：托特改規則時框換顏色、換那句話
      F.bar(c, 8, by, STAGE_W - 16, Q.S.op, (teach ? '第一次：' : '') + Q.S.name, line, teach || Q.phase === 'alert' ? Q.S.limit : Q.left, Q.S.limit, bcol, t, Q.tipT > 0 ? '#ffb099' : bcol !== QGOLD ? '#ffd0f2' : '#d5edf5');
      if (Q.rate > 1) F.txt(c, `倒數 ×${Q.rate.toFixed(1)}`, STAGE_W - 70, by + 60, 12, '#ff9a8a', 'center', 3);
      if (teach) {
        const lines = qteTeach(Q.ch).slice(); if (Q.firstEver) lines.push(QTE_TEACH_CUT); // 工單40：兩行（做什麼／失敗會怎樣），第一次遇到王招多一行 Ctrl+C
        const th = 44 + lines.length * (F.P.teach.lineGap || 27), ty = Math.max(46, by - th - 14);
        F.teach(c, 16, ty, STAGE_W - 32, th, `${Q.S.name}（${CHAPTERS[Q.ch] ? CHAPTERS[Q.ch].name : ''}）`, lines, t);
        const u = Math.max(0, Math.min(1, (Q.e - 0.2) / (R.demo - 0.4)));
        if (Q.e < R.demo) { const p = K.demo(Q.q, u, g); F.hand(c, p.x, p.y, Q.e > 0.2); } // 示範一次，手指消失才開始倒數
      }
      for (const s of Q.sparks) { c.save(); c.globalAlpha = 1 - s.e / 0.5; c.strokeStyle = QMINT; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, 10 + s.e * 60, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
  }
  if (E) {
    if (E.kind === 'won') F.success(c, g.o.x + g.o.w / 2, g.o.y + g.o.h / 2, E.e);
    if (E.kind === 'cut' && G.monsters.includes(E.m)) { const b = qBossPt(E.m); F.error(c, b.x, b.top - 34, E.e); }
    if (E.kind === 'lost' && E.e < 1.6) { c.save(); c.globalAlpha = Math.min(1, (1.6 - E.e) * 3); F.bar(c, 8, Math.max(4, g.top - 58), STAGE_W - 16, '✕', '破解失敗', `{敗:${E.msg}}`, 0, 1, '#ffb295', t, '#ffd0c4'); c.restore(); } // 工單40：失敗那句紅色、數字黃色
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
  if (Q.ch === 5) return Array.from({ length: BOSS_QTE[5].taps }, () => ({ tap: K.bar(g) && { x: K.bar(g).x + K.bar(g).w / 2, y: K.bar(g).y } }));
  if (Q.ch === 6) { const P = K.pts(g), out = [], seg = [P[0]]; for (let i = 1; i < P.length; i++) { if (qdist(P[i], P[i - 1]) > 10) { out.push({ path: seg.slice(), sparse: 1 }); seg.length = 0; } seg.push(P[i]); } out.push({ path: seg, sparse: 1 }); return out; }
  if (Q.ch === 7) { const H = K.homes(q, g); return q.suns.map(f => { const i = q.moons.findIndex(m => m.k === f.k); return { path: line(H[i], qCellPt(f.x, f.y, g), 10) }; }); }
  if (Q.ch === 8) return [{ live8: true }];
  if (Q.ch === 9) return [{ hold: K.lever(g), ms: BOSS_QTE[9].hold * 1000 + 250 }];
  if (Q.ch === 10) return [{ live10: true }];
  if (Q.ch === 11) return [{ path: K.pts(q, g).map(a => ({ x: a.x, y: a.y })), sparse: 1 }];
  if (Q.ch === 12) return [{ live12: true }];
  return [];
}
