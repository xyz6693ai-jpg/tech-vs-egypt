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
  const top = typeof packBox === 'function' ? oy + packBox().t * pk : Y; // 工單53：暫存區沒開時收起來，提示條跟著背包上緣 // 工單41：背包上面多了暫存區，提示條放在暫存區上面（不蓋到 Ctrl+C 鍵）
  return { x: X, y: Y, top, cs, cols, rows, w: cols * cs, h: rows * cs, o: { x: X + x0 * cs, y: Y + y0 * cs, w: (x1 - x0 + 1) * cs, h: (y1 - y0 + 1) * cs } };
}
function qItemRect(it, g = qGeo()) {
  const x = g.x + it.x * g.cs, y = g.y + it.y * g.cs, cells = it.cells || [[0, 0]];
  // 工單61 F5：非方形道具（蜂群 L 形等）：底色、框照實際形狀畫（不是整個長方形）
  const path = (c, i = 0) => { if (typeof shapePath === 'function') shapePath(c, cells, x, y, g.cs, i, Math.min(8, g.cs * 0.18)); else { c.beginPath(); c.rect(x + i, y + i, it.w * g.cs - i * 2, it.h * g.cs - i * 2); } };
  return { x, y, w: it.w * g.cs, h: it.h * g.cs, cx: g.x + (it.x + it.w / 2) * g.cs, cy: g.y + (it.y + it.h / 2) * g.cs,
    fillS(c, i = 0) { path(c, i); c.fill(); }, strokeS(c, i = 0) { path(c, i); c.stroke(); }, clip(c) { path(c, 0); c.clip(); } };
}
function qCellPt(x, y, g = qGeo()) { return { x: g.x + (x + 0.5) * g.cs, y: g.y + (y + 0.5) * g.cs }; }
function qBossPt(m) {
  const st = stageEl.getBoundingClientRect(), k = stageK || 1, fr = fieldCanvas.getBoundingClientRect(), kf = fr.width / k / FIELD_W, b = monsterBox(m);
  return { x: (fr.left - st.left) / k + m.x * kf, y: (fr.top - st.top) / k + (b.top + b.bottom) / 2 * kf, r: Math.max(26, (b.bottom - b.top) * kf * 0.42), top: (fr.top - st.top) / k + b.top * kf };
}
const qAtk = () => G.items.filter(w => ITEMS[w.id].kind === 'atk');
// 工單53 F4：「點背包上東西」的王招（裹布、滾動、沙暴…）同一套：招進行中背包道具變灰、點不到（手指只給王招），要點的東西可點範圍放大
const QTE_PACK_TAP = { kits: [1, 3, 4, 6, 7, 8, 10, 11], bugR: 46, featherR: 34, grey: 'rgba(28,32,40,.62)' }; // kits＝招的東西在背包上的王；bugR 凱布利甲蟲（原 34）；featherR 荷魯斯羽毛（原 28）
function qtePackLock() { const Q = G && G.qte; return !!(Q && Q.phase !== 'scan'); } // 王招畫面出來後（示範、進行中）：背包道具不接手指
function qGreyPack(c, g) { c.save(); c.fillStyle = QTE_PACK_TAP.grey; for (const w of G.items) { const r = qItemRect(w, g); r.fillS(c, 1); } c.restore(); }
function qArt(w) { return artImg(itemArtName(w.id, w.tier)); }
// 工單56 C1～C4：王招提示：整個畫面變暗多少、紅箭頭大小
const QTE_HINT = { dim: 'rgba(4,6,12,.62)', arrow: 34, arrowCol: '#ff2a2a', bob: 7 }; // 工單60 A3：箭頭加大（26→34）、不透明亮紅
// 工單60 A3：所有王招的紅箭頭同一套：不透明亮紅＋白色粗描邊＋外發光；沿路線一個接一個流（跑馬燈），起點到終點 period 秒，同時 n 個
const QTE_FLOW = { size: 22, period: 1.75, n: 3, col: '#ff2a2a', edge: '#ffffff', edgeW: 4, glow: 'rgba(255,40,40,.95)', glowBlur: 14 };
function qArrowShape(c, A) { c.beginPath(); c.moveTo(A, 0); c.lineTo(-A * 0.55, -A * 0.78); c.lineTo(-A * 0.2, 0); c.lineTo(-A * 0.55, A * 0.78); c.closePath(); }
// pts：路線上的點（畫面座標），t：時間
function qFlow(c, pts, t, opt = {}) {
  const F = Object.assign({}, QTE_FLOW, opt);
  if (!pts || pts.length < 2) return;
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); L += d; }
  if (L < 4) return;
  const at = s => { let i = 0; while (i < seg.length - 1 && s > seg[i]) { s -= seg[i]; i++; } const a = pts[i], b = pts[i + 1], k = Math.max(0, Math.min(1, s / (seg[i] || 1))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, an: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const ph = (t / F.period) % 1;
  c.save(); c.lineJoin = 'round';
  for (let i = 0; i < F.n; i++) {
    const k = (ph + i / F.n) % 1, p = at(L * (0.04 + k * 0.92)), a = Math.min(1, k * 8, (1 - k) * 8); // 頭尾淡入淡出，中間全不透明
    c.globalAlpha = a; c.save(); c.translate(p.x, p.y); c.rotate(p.an);
    qArrowShape(c, F.size); c.shadowColor = F.glow; c.shadowBlur = F.glowBlur; c.lineWidth = F.edgeW; c.strokeStyle = F.edge; c.stroke();
    c.shadowBlur = 0; c.fillStyle = F.col; c.fill();
    c.restore();
  }
  c.restore();
}
// 工單72 六-4/5/6：12 招統一的引導（取代紅箭頭）
//   畫線的招（繃帶、安卡、蛇）：整條蓋一層柔和紅光＝要畫的就是這條；一道流光從起點跑到終點、跑完再來＝方向；畫過的地方變亮白／金
//   其他招：要操作的地方一圈柔和紅光（不再用紅箭頭）
//   第一次遇到：多一隻示範小手（放大、白色外發光、後面拖淡淡的軌跡）；畫線的招小手放慢、從頭畫到尾
const QTE_GUIDE = { glow: 'rgba(255,60,60,.22)', glowW: 26, glowBlur: 14, lit: '#fff3c4', litGlow: '#ffd76a', litW: 11, streak: 'rgba(255,255,255,.85)', streakW: 7, streakLen: 0.18, period: 1.7, handK: 1.55, handGlow: 18, trailN: 16, trail: 'rgba(255,255,255,.35)', lineDemo: 3.4 };
function qRun(P) { let L = 0; const out = P.map((p, i) => { if (i) L += Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y); return { x: p.x, y: p.y, s: L }; }); out.L = L; return out; }
function qSub(c, R, s0, s1) { // 路線上 s0～s1 那一段
  const at = s => { let i = 1; while (i < R.length - 1 && R[i].s < s) i++; const a = R[i - 1], b = R[i], k = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };
  s0 = Math.max(0, s0); s1 = Math.min(R.L, s1); if (s1 <= s0) return false;
  const a = at(s0); c.beginPath(); c.moveTo(a.x, a.y);
  for (const p of R) if (p.s > s0 && p.s < s1) c.lineTo(p.x, p.y);
  const b = at(s1); c.lineTo(b.x, b.y); return true;
}
function qLineGuide(c, P, done, t, opt = {}) { // done：從起點畫到哪（長度）；opt.done2：從終點倒著畫了多長（繃帶兩頭都能劃）
  const Gd = Object.assign({}, QTE_GUIDE, opt), R = P.L != null && P[0].s != null ? P : qRun(P); if (!(R.L > 4)) return;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (!opt.noGlow) { qSub(c, R, 0, R.L); c.strokeStyle = Gd.glow; c.lineWidth = Gd.glowW; c.shadowColor = 'rgba(255,40,40,.9)'; c.shadowBlur = Gd.glowBlur; c.stroke(); c.shadowBlur = 0; }
  const k = ((t / Gd.period) % 1 + 1) % 1, head = k * R.L * (1 + Gd.streakLen), len = R.L * Gd.streakLen;
  if (qSub(c, R, head - len, head)) { c.strokeStyle = Gd.streak; c.lineWidth = Gd.streakW; c.shadowColor = '#fff'; c.shadowBlur = 12; c.globalAlpha = Math.min(1, (1 - k) * 6, k * 10); c.stroke(); c.globalAlpha = 1; c.shadowBlur = 0; }
  c.shadowColor = Gd.litGlow; c.shadowBlur = 12; c.strokeStyle = Gd.lit; c.lineWidth = Gd.litW;
  if (done > 0 && qSub(c, R, 0, done)) c.stroke();
  if (opt.done2 > 0 && qSub(c, R, R.L - opt.done2, R.L)) c.stroke();
  c.restore();
}
function qTargetGlow(c, x, y, t) { // 非畫線的招：要操作的地方一圈柔和紅光
  const k = 0.5 + 0.5 * Math.sin(t * 5), r = 26 + 5 * k;
  c.save(); const gr = c.createRadialGradient(x, y, 4, x, y, r + 12); gr.addColorStop(0, 'rgba(255,70,70,0)'); gr.addColorStop(0.55, `rgba(255,70,70,${0.18 + 0.12 * k})`); gr.addColorStop(1, 'rgba(255,70,70,0)');
  c.fillStyle = gr; c.beginPath(); c.arc(x, y, r + 12, 0, Math.PI * 2); c.fill();
  c.strokeStyle = `rgba(255,110,110,${0.45 + 0.3 * k})`; c.lineWidth = 2.5; c.shadowColor = '#ff4040'; c.shadowBlur = 12; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); c.restore();
}
function qHandDemo(c, Q, p, press) { // 示範小手：放大、白色外發光、後面拖淡淡的軌跡（美術單10 新手圖到了換 FXLIB.bossqte.hand 的畫法）
  const T = Q.handTrail || (Q.handTrail = []); const last = T[T.length - 1];
  if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 2) { T.push({ x: p.x, y: p.y }); if (T.length > QTE_GUIDE.trailN) T.shift(); }
  if (last && Math.hypot(last.x - p.x, last.y - p.y) > 80) T.length = 0; // 重播從頭開始：軌跡清掉
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (T.length > 1) { c.beginPath(); c.moveTo(T[0].x, T[0].y); for (const a of T) c.lineTo(a.x, a.y); c.strokeStyle = QTE_GUIDE.trail; c.lineWidth = 6; c.stroke(); }
  c.translate(p.x, p.y); c.scale(QTE_GUIDE.handK, QTE_GUIDE.handK); c.shadowColor = '#fff'; c.shadowBlur = QTE_GUIDE.handGlow;
  FXLIB.bossqte.hand(c, 0, 0, press); FXLIB.bossqte.hand(c, 0, 0, press); // 畫兩次：外發光更亮
  c.restore();
}
function qAffectMarks(c, g) {
  c.save();
  for (const w of G.items) {
    if (ITEMS[w.id].kind !== 'atk') continue;
    const r = qItemRect(w, g), off = w.offT > 0, half = (w.qteMul && w.qteMul < 1) || w.qteSlowT > 0 || w.qteMissT > 0;
    if (off) { c.fillStyle = 'rgba(120,126,136,.55)'; r.fillS(c, 2); }
    else if (half) { c.strokeStyle = QRED; c.lineWidth = 3; c.shadowColor = QRED; c.shadowBlur = 8; r.strokeS(c, 2.5); c.shadowBlur = 0; }
  }
  c.restore();
}
function qPlateHint(c, x, y, t) { // 工單56 C3：空盤：閃的圈＋紅箭頭「放這裡」
  const k = 0.5 + 0.5 * Math.sin(t * 6);
  c.save(); c.strokeStyle = `rgba(100,255,224,${0.55 + 0.45 * k})`; c.lineWidth = 3; c.shadowColor = QMINT; c.shadowBlur = 10 + 8 * k;
  c.beginPath(); c.arc(x, y, 34 + 4 * k, 0, Math.PI * 2); c.stroke(); c.restore();
  // 工單72 六-5：紅箭頭拿掉（空盤本身的亮圈就是目標）
}
function qHintArrow(c, x, y, t, say) { // 紅箭頭從上往下指著（上下輕輕跳），旁邊可以寫一兩個字
  const A = QTE_HINT.arrow, b = Math.sin(t * 7) * QTE_HINT.bob, top = y - A * 0.55 - A * 1.5 + b, up = top < 6; // 上面沒位置就從下面往上指
  c.save(); c.translate(x, up ? y + A * 0.55 - b : top); if (up) c.scale(1, -1);
  c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-A * 0.28, 0); c.lineTo(A * 0.28, 0); c.lineTo(A * 0.28, A * 0.8); c.lineTo(A * 0.6, A * 0.8); c.lineTo(0, A * 1.5); c.lineTo(-A * 0.6, A * 0.8); c.lineTo(-A * 0.28, A * 0.8); c.closePath();
  c.shadowColor = QTE_FLOW.glow; c.shadowBlur = QTE_FLOW.glowBlur; c.strokeStyle = QTE_FLOW.edge; c.lineWidth = QTE_FLOW.edgeW; c.stroke(); c.shadowBlur = 0; c.fillStyle = QTE_HINT.arrowCol; c.fill();
  c.restore();
  if (say) { // 工單60 A4：「從這裡劃」放大（14→18px）、加深色底板，不貼在金屬框上
    const F = FXLIB.bossqte, sx = x + A * 0.75, sy = up ? y + A * 1.4 : top + A * 0.6, fs = 18;
    c.save(); c.font = `900 ${fs}px -apple-system, "PingFang TC", "Noto Sans TC", sans-serif`;
    const tw = c.measureText(say).width, bx = Math.min(sx - 8, STAGE_W - tw - 22), bw = tw + 16;
    F.rr(c, bx, sy - fs * 0.75, bw, fs * 1.5, 7); c.fillStyle = 'rgba(10,6,8,.88)'; c.fill(); c.strokeStyle = 'rgba(255,90,90,.85)'; c.lineWidth = 1.5; c.stroke();
    c.restore();
    F.txt(c, say, bx + 8, sy, fs, '#ffe94a', 'left', 4);
  }
}
function qDrawImg(c, im, x, y, w, h, rot = 0, a = 1) {
  const nw = im && (im.naturalWidth || im.width), nh = im && (im.naturalHeight || im.height); // 工單49：也能畫上色過的剪影（canvas）
  if (!nw) return false;
  const s = Math.min(w / nw, h / nh), dw = nw * s, dh = nh * s;
  c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(im, -dw / 2, -dh / 2, dw, dh); c.restore();
  return true;
}

/* ---------------- 工單49：王招道具換美術圖（美術單07 A155～A166，切好放在 img/qte/，檔名＝素材編號_道具） ---------------- */
// 掃描鎖定框、錯誤彈窗、驚嘆號、成功金光、示範手指、✕ 照舊用程式畫（fxlib/game/bossqte.js）
const QTE_ART = ['A155_band', 'A156_scale', 'A156_feather', 'A156_heart', 'A156_scarab', 'A157_beetle', 'A158_sand', 'A159_chain', 'A159_seize',
  'A160_ankhStone', 'A160_ankhGold', 'A160_death', 'A161_sun1', 'A161_sun2', 'A161_sun3', 'A161_moon1', 'A161_moon2', 'A161_moon3',
  'A162_fea1', 'A162_fea2', 'A162_fea3', 'A162_fea4', 'A162_fea5', 'A162_fea6', 'A163_leverBase', 'A163_leverHandle', 'A163_water',
  'A164_gAnkh', 'A164_gEye', 'A164_gWave', 'A164_gPillar', 'A164_gBird', 'A164_gName', 'A165_snTail', 'A165_snBody', 'A165_snHead',
  'A166_dial', 'A166_needle', 'A166_zone'];
if (typeof artLoad === 'function') for (const n of QTE_ART) artLoad('qte/' + n, `qte/${n}.webp`);
const qI = n => artImg('qte/' + n);
// 圖的剪影上色（天秤空盤上的影子、太陽中間要的月亮影子）：每張圖、每個顏色只做一次
const qTintCache = new Map();
function qTint(im, col) {
  if (!im) return null;
  const key = im.src + col; let cv = qTintCache.get(key);
  if (!cv) { cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height); qTintCache.set(key, cv); }
  return cv;
}
// 工單70 #22：荷魯斯假羽毛變灰變暗（每張圖做一次存起來）
const qGreyCache = new Map();
function qGrey(im) {
  if (!im || !im.naturalWidth) return null;
  let cv = qGreyCache.get(im.src);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
    try { const d = g.getImageData(0, 0, cv.width, cv.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const l = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11, k = 0.18; a[i] = (a[i] * k + l * (1 - k)) * 0.72; a[i + 1] = (a[i + 1] * k + l * (1 - k)) * 0.72; a[i + 2] = (a[i + 2] * k + l * (1 - k)) * 0.78; } g.putImageData(d, 0, 0); } catch (e) { /* 讀不到像素就照原圖 */ }
    qGreyCache.set(im.src, cv);
  }
  return cv;
}
// 畫一根羽毛：真的＝原色金＋金色光暈；假的＝灰暗＋頂端大缺口（深色 V 字）
function qFeatherArt(c, img, real, x, y, size, rot) {
  const im = qI(`A162_fea${img}`); if (!im || !im.naturalWidth) return false;
  const nw = im.naturalWidth, nh = im.naturalHeight, k = Math.min(size / nw, size / nh), dw = nw * k, dh = nh * k;
  c.save(); c.translate(x, y); c.rotate(rot);
  if (real) { c.shadowColor = 'rgba(255,214,90,.95)'; c.shadowBlur = 12; c.drawImage(im, -dw / 2, -dh / 2, dw, dh); c.shadowBlur = 0; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.18; c.drawImage(qTint(im, '#ffd45a'), -dw / 2, -dh / 2, dw, dh); }
  else {
    c.drawImage(qGrey(im) || im, -dw / 2, -dh / 2, dw, dh);
    const tx = -dw / 2 + dw * 0.8, ty = -dh / 2 + dh * 0.08, nwk = dw * 0.34, nd = dh * 0.17; // 頂端缺口（圖本來的小缺口放大）
    c.fillStyle = '#0d1522'; c.strokeStyle = '#8a8f99'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(tx - nwk * 0.6, ty - 2); c.lineTo(tx - nwk * 0.1, ty + nd); c.lineTo(tx + nwk * 0.5, ty - 2); c.closePath(); c.fill(); c.stroke();
  }
  c.restore(); return true;
}
// 把一張橫的圖從 (ax,ay) 拉到 (bx,by)（繃帶、鎖鏈）：長度照兩點距離拉長，粗細 th
function qStrip(c, im, ax, ay, bx, by, th, pad = 0) {
  if (!im) return false;
  const L = Math.hypot(bx - ax, by - ay); c.save(); c.translate(ax, ay); c.rotate(Math.atan2(by - ay, bx - ax)); c.drawImage(im, -pad, -th / 2, L + pad * 2, th); c.restore();
  return true;
}

/* ---------------- 聲音（工單66：改走 js/sfx.js 的音效，跟著設定的音量、靜音、限流） ---------------- */
const Q_SFX = { tap: 'qteTap', alert: 'qteAlert', success: 'qteWin', fail: 'qteFail', err: 'ctrlcOk', cut: 'ctrlcOk' };
function qSound(type) { if (typeof sfx === 'function' && Q_SFX[type]) sfx(Q_SFX[type]); }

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
const QTE_TEACH = { // 工單72 六-1：第二行一律「失敗：哪一把／什麼東西　怎樣　幾秒」
  1: S => ['沿著發紅光的繃帶{動:劃斷兩條}', `失敗：全部武器　{敗:停火到時間到}（繃帶自己鬆開）`],
  2: S => ['{動:按住}跟空盤影子一樣的那個，{動:拖到空盤}放手', // 工單71：舊「把天秤要的東西{動:拖上空盤}，拖錯倒數變快」
      `失敗：傷害最高的武器　{敗:掉一階 ${qPen(S.pen)} 秒}`],
  3: S => [`{動:點掉 ${S.n} 隻亂跑的蟲}`, '失敗：蟲盯上的武器　{敗:被滾到別格}'],
  4: S => ['在沙上{動:來回擦}', `失敗：沒擦完的那幾把　{敗:再停火 ${qPen(S.pen)} 秒}`],
  5: S => ['{動:連點}把鎖鏈扯回來', `失敗：傷害最高的 ${S.n} 把　{敗:被沒收 ${qPen(S.pen)} 秒}`],
  6: S => [`{動:按住沿安卡虛線描}，描到 ${qPct(S.need)}`, // 工單71：舊「把安卡{動:塗滿 90%}」
      `失敗：傷害最高的武器　{敗:停火 ${qPen(S.pen)} 秒}`],
  7: S => ['把月亮{動:拖去遮形狀一樣的太陽}', `失敗：沒遮住的太陽旁邊那幾把　{敗:停火 ${qPen(S.pen)} 秒}`],
  8: S => ['{動:點頂端完整、沒有缺口的}真羽毛，點錯扣時間', `失敗：真羽插住的那幾把　{敗:亂瞄準 ${qPen(S.pen)} 秒}`],
  9: S => [`{動:長按拉桿 ${S.hold} 秒}，放手會掉回去`, `失敗：被水淹的那幾排　{敗:攻速減半 ${qPen(S.pen)} 秒}`],
  10: S => ['{動:點跟真名牌一樣的} 2 格，牌子變粉紅就{動:點不一樣的}', // 工單71：舊「先{動:點相同的}，規則改了就{動:點不同的}」
      `失敗：全部武器　{敗:變成王抗的屬性 ${qPen(S.pen)} 秒}`],
  11: S => ['從蛇尾{動:一筆劃到蛇頭}', `失敗：傷害最高的武器　{敗:停火 ${qPen(S.pen)} 秒}`],
  12: S => [`指針進金色區時{動:點}，要{動:連中 ${S.hits} 次}`, `失敗：王的血　{敗:倒回 ${qPen(S.back)} 秒前}`],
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
    arrowSay() { return '從這裡劃'; },
    lineGuide: true, // 工單72 六-5
    pts(q, f, g) { const o = g.o, P = ([x, y]) => ({ x: o.x - 6 + x * (o.w + 12), y: o.y - 6 + y * (o.h + 12) }); return { a: P(f.a), b: P(f.b) }; },
    press(q, p, g) { // 工單61 F14：兩頭都能開始；也能從上次斷掉的地方接著劃（劃過的不歸零）
      const S = BOSS_QTE[1];
      let best = null;
      for (const f of q.bands) if (!f.done) {
        const s = this.pts(q, f, g), at = u => ({ x: s.a.x + (s.b.x - s.a.x) * u, y: s.a.y + (s.b.y - s.a.y) * u });
        const c = [{ dir: 1, pt: at(f.pa || 0) }];
        if (S.bothEnds) c.push({ dir: -1, pt: at(1 - (f.pb || 0)) });
        for (const k of c) { const d = qdist(p, k.pt); if (d < S.startR && (!best || d < best.d)) best = { d, band: f, dir: k.dir }; }
      }
      if (best) { q.drag = { band: best.band, dir: best.dir }; return; }
      qTip('從繃帶的一頭開始劃');
    },
    move(q, p, g) {
      const d = q.drag; if (!d || !d.band) return;
      const S = BOSS_QTE[1], f = d.band;
      const { a, b } = this.pts(q, f, g), vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2)), off = Math.abs((p.x - a.x) * vy - (p.y - a.y) * vx) / Math.sqrt(L2);
      if (off > S.offR) { q.drag = null; qTip('偏離繃帶了，從斷掉的地方接著劃'); return; }
      if (d.dir > 0) { if (t <= (f.pa || 0) + 0.3) f.pa = Math.max(f.pa || 0, t); } // 一次最多往前跳 3 成（不能抄近路）
      else if (1 - t <= (f.pb || 0) + 0.3) f.pb = Math.max(f.pb || 0, 1 - t);
      if ((f.pa || 0) + (f.pb || 0) >= S.cut) { f.done = true; q.drag = null; qGood(p); if (q.bands.every(x => x.done)) qteWin(); }
    },
    demo(q, u, g) { const f = q.bands.find(f => !f.done) || q.bands[0], s = this.pts(q, f, g); return { x: s.a.x + (s.b.x - s.a.x) * u, y: s.a.y + (s.b.y - s.a.y) * u }; },
    draw(c, q, g, t) {
      const o = g.o; c.save(); c.fillStyle = 'rgba(14,18,26,.5)'; c.fillRect(o.x, o.y, o.w, o.h); c.strokeStyle = 'rgba(150,160,175,.6)'; c.lineWidth = 2; c.strokeRect(o.x, o.y, o.w, o.h); c.restore(); // 工單60 A3：背包底從紅改暗灰，讓紅箭頭跳出來
      for (const f of q.bands) {
        if (f.done) continue;
        const { a, b } = this.pts(q, f, g), L = qdist(a, b), an = Math.atan2(b.y - a.y, b.x - a.x);
        c.save(); c.translate(a.x, a.y); c.rotate(an);
        const bd = qI('A155_band'); // 工單49：繃帶換 A155（照兩點距離拉長）
        if (bd) c.drawImage(bd, -14, -19, L + 28, 38);
        else { const gr = c.createLinearGradient(0, -15, 0, 15); gr.addColorStop(0, '#fce6a2'); gr.addColorStop(1, '#b78959'); FXLIB.bossqte.rr(c, -6, -15, L + 12, 30, 7); c.fillStyle = gr; c.fill(); c.strokeStyle = '#593217'; c.lineWidth = 3; c.stroke(); }
        c.fillStyle = 'rgba(100,255,224,.55)'; // 工單61 F14：劃過的（兩頭）都留著
        if (f.pa > 0) c.fillRect(0, -6, L * f.pa, 12);
        if (f.pb > 0) c.fillRect(L * (1 - f.pb), -6, L * f.pb, 12);
        { const teachBand = G.qte && G.qte.phase === 'teach' && f === (q.bands.find(x => !x.done) || q.bands[0]); // 工單72 六-5：箭頭拿掉，改紅光＋流光；畫過的（兩頭）變亮
          qLineGuide(c, [{ x: 0, y: 0 }, { x: L, y: 0 }], L * Math.max(f.pa || 0, teachBand ? q.demoU || 0 : 0), t + (f === q.bands[1] ? QTE_GUIDE.period / 2 : 0), { done2: L * (f.pb || 0) }); }
        { const pr = 18 + Math.sin(t * 6) * 3; // 工單56 C2：起點圓圈大一點、一直脈動
          c.fillStyle = 'rgba(100,255,224,.22)'; c.beginPath(); c.arc(0, 0, pr + 8, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#122c38'; c.beginPath(); c.arc(0, 0, 17, 0, Math.PI * 2); c.fill(); c.strokeStyle = QMINT; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, pr * 0.72, 0, Math.PI * 2); c.stroke(); } // 箭尾圓點
        c.restore();
      }
    },
  },
  // 2. 阿努比斯｜審判天秤：天秤一邊放著你最強的武器，空盤上亮出要秤的東西的影子；羽毛、心臟、聖甲蟲三選一拖上空盤
  2: {
    cast(q) { q.w = topWeapon() || qAtk()[0]; q.want = qpick(['feather', 'heart', 'scarab']); q.opts = qshuffle(['feather', 'heart', 'scarab']).map(k => ({ k, back: null })); q.side = qpick([-1, 1]); q.tilt = 0; },
    end() {},
    geo(q, g) {
      // 工單49：天秤換 A156 整張圖（跟著歪）；盤的位置照圖算：橫桿兩端在圖寬 ±33%、盤面在橫桿下面圖高 34%
      const cx = g.x + g.w / 2, top = g.y + 8, tilt = (0.22 + 0.12 * q.tilt) * q.side, optY = g.y + g.h - 34;
      const H = Math.min(g.w * 0.9, 150), beamY = optY - 32 - H * 0.66, arm = H * 0.33, hang = H * 0.34; // 底座剛好在三個選項上面
      const pan = s => ({ x: cx + s * arm * Math.cos(tilt) - hang * Math.sin(tilt), y: beamY + s * arm * Math.sin(tilt) + hang * Math.cos(tilt) });
      const opts = q.opts.map((o, i) => ({ x: g.x + g.w * (0.16 + 0.34 * i), y: optY })); // 工單56 C3：三個選項拉開
      return { cx, top, beamY, arm, tilt, H, empty: pan(q.side), full: pan(-q.side), opts };
    },
    press(q, p, g) {
      const G2 = this.geo(q, g);
      q.opts.forEach((o, i) => { if (!q.drag && !o.used && qdist(p, G2.opts[i]) < 42) q.drag = { i, p }; });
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
      if (w.tier > 1) { w.qteTier = { back: w.tier, t: qPen(S.pen) }; w.tier--; qStatsDirty(); return `失敗：${ITEMS[w.id].name}　掉到 ${w.tier} 階 ${qPen(S.pen)} 秒`; }
      weaponOff(w, qPen(S.lowStop), '審判'); return `失敗：${ITEMS[w.id].name}（已經 1 階）　停火 ${qPen(S.lowStop)} 秒`;
    },
    noArrow: true, // 工單56 C3：紅箭頭指空盤（不指答案），在 qPlateHint 畫
    demo(q, u, g) { const G2 = this.geo(q, g), i = q.opts.findIndex(o => o.k === q.want), a = G2.opts[i], b = G2.empty; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; },
    draw(c, q, g, t) {
      const G2 = this.geo(q, g), W = q.w && G.items.includes(q.w) ? qItemRect(q.w, g) : null;
      c.save(); c.fillStyle = 'rgba(4,16,34,.72)'; c.fillRect(g.x - 4, g.y - 4, g.w + 8, g.h + 8);
      if (W) { c.fillStyle = 'rgba(252,39,41,.25)'; W.fillS(c); c.strokeStyle = QRED; c.lineWidth = 2.5; W.strokeS(c); }
      // 天秤：柱子、橫桿、兩個盤（工單49：有 A156 圖就畫圖，整張跟著歪；沒有就照舊用程式畫）
      const sc = qI('A156_scale');
      if (sc) { c.save(); c.translate(G2.cx, G2.beamY); c.rotate(G2.tilt); c.drawImage(sc, -G2.H * 0.5, -G2.H * 0.32, G2.H * sc.naturalWidth / sc.naturalHeight, G2.H); c.restore(); }
      c.strokeStyle = QGOLD; c.lineCap = 'round';
      if (!sc) {
      c.lineWidth = 8; c.beginPath(); c.moveTo(G2.cx, G2.top); c.lineTo(G2.cx, G2.beamY + 110); c.stroke();
      c.lineWidth = 7; c.beginPath(); c.moveTo(G2.cx - 34, G2.beamY + 110); c.lineTo(G2.cx + 34, G2.beamY + 110); c.stroke();
      const ex = Math.cos(G2.tilt) * G2.arm, ey = Math.sin(G2.tilt) * G2.arm;
      c.strokeStyle = '#5e3517'; c.lineWidth = 12; c.beginPath(); c.moveTo(G2.cx - ex, G2.beamY - ey); c.lineTo(G2.cx + ex, G2.beamY + ey); c.stroke();
      c.strokeStyle = QGOLD; c.lineWidth = 6; c.stroke();
      c.fillStyle = '#855021'; c.beginPath(); c.arc(G2.cx, G2.beamY, 14, 0, Math.PI * 2); c.fill(); c.strokeStyle = QGOLD; c.lineWidth = 3; c.stroke();
      FXLIB.bossqte.txt(c, '☥', G2.cx, G2.beamY + 1, 15, QIVORY, 'center', 0);
      }
      for (const [P, empty] of [[G2.empty, true], [G2.full, false]]) {
        const hx = P.x, hy = P.y - 52;
        if (sc) { // 工單49：盤是圖上的，這裡只放東西
          if (empty) { qPlateHint(c, hx, P.y - 22, t); c.globalAlpha = 0.7 + 0.3 * Math.sin(t * 6); qIcon(c, q.want, hx, P.y - 22, 54, true); c.globalAlpha = 1; c.strokeStyle = QMINT; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(hx, P.y - 20, 26, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
          else if (q.w) qDrawImg(c, qArt(q.w), hx, P.y - 22, 50, 40);
          continue;
        }
        c.strokeStyle = QGOLD; c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx - 38, P.y - 2); c.lineTo(hx, hy); c.lineTo(hx + 38, P.y - 2); c.stroke();
        c.beginPath(); c.moveTo(hx - 44, P.y - 2); c.lineTo(hx + 44, P.y - 2); c.lineTo(hx + 28, P.y + 12); c.lineTo(hx - 28, P.y + 12); c.closePath(); c.fillStyle = '#b87325'; c.fill(); c.strokeStyle = QGOLD; c.lineWidth = 2.5; c.stroke();
        if (empty) { // 空盤：亮出要秤的東西的影子
          qPlateHint(c, hx, P.y - 24, t); c.globalAlpha = 0.7 + 0.3 * Math.sin(t * 6); qIcon(c, q.want, hx, P.y - 24, 56, true); c.globalAlpha = 1;
          c.strokeStyle = QMINT; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(hx, P.y - 22, 30, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        } else if (q.w) qDrawImg(c, qArt(q.w), hx, P.y - 26, 56, 48);
      }
      // 三個選項
      q.opts.forEach((o, i) => {
        const P = q.drag && q.drag.i === i ? q.drag.p : G2.opts[i];
        c.fillStyle = 'rgba(7,20,32,.9)'; c.beginPath(); c.arc(G2.opts[i].x, G2.opts[i].y, 36, 0, Math.PI * 2); c.fill(); c.strokeStyle = QGOLD; c.lineWidth = 2.5; c.stroke(); // 工單56 C3：選項大一點（三個一樣，不提示哪個對）
        qIcon(c, o.k, P.x, P.y, 54, false);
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
    press(q, p) { // 工單53 F4：蟲的可點範圍 34 → 46（QTE_PACK_TAP.bugR）
      const b = q.bugs.filter(b => !b.done).sort((a, b2) => qdist(a, p) - qdist(b2, p))[0];
      if (b && qdist(b, p) < QTE_PACK_TAP.bugR) { b.done = true; if (b.w) b.w.qteMul = 1; qGood(p); if (q.bugs.every(b => b.done)) qteWin(); }
    },
    fail(q) {
      const left = q.bugs.filter(b => !b.done && b.w && G.items.includes(b.w));
      const res = left.map(b => qRoll(b.w));
      return left.length ? `失敗：${[...new Set(res)].join('、')}　被滾到別格` : '甲蟲跑掉了';
    },
    demo(q) { const b = q.bugs.find(b => !b.done) || q.bugs[0]; return { x: b.x, y: b.y }; },
    draw(c, q, g, t) {
      const sc = qI('A157_beetle') || artImg('m_scarab'); // 工單49：換 A157 甲蟲（圖是頭朝上）
      for (const b of q.bugs) {
        if (b.done) continue;
        if (b.w && G.items.includes(b.w)) { const r = qItemRect(b.w, g); c.save(); c.fillStyle = 'rgba(255,60,50,.18)'; r.fillS(c); c.strokeStyle = 'rgba(255,87,85,.8)'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(r.cx, r.cy); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); c.restore(); }
        c.save(); c.fillStyle = 'rgba(90,28,18,.75)'; c.beginPath(); c.arc(b.x, b.y, 24, 0, Math.PI * 2); c.fill(); c.strokeStyle = QRED; c.lineWidth = 2.5; c.stroke(); c.restore();
        const rot = Math.atan2(b.vy, b.vx) + Math.PI, wob = Math.sin(t * 22 + b.x) * 0.12; // 圖是臉朝左
        if (!qDrawImg(c, sc, b.x, b.y, 42, 42, sc === qI('A157_beetle') ? Math.atan2(b.vy, b.vx) + Math.PI / 2 + wob : wob, 1)) { c.fillStyle = '#3a6a3a'; c.beginPath(); c.ellipse(b.x, b.y, 16, 12, rot, 0, Math.PI * 2); c.fill(); }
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
      for (const f of left) { qOn(f.w, '沙埋'); weaponOff(f.w, qPen(S.pen), '沙硬化'); }
      return left.length ? `失敗：${left.length} 把被沙埋住　再停火 ${qPen(S.pen)} 秒` : '沙暴過去了';
    },
    demo(q, u, g) { const f = q.sand.find(f => f.v < 1) || q.sand[0], p = qCellPt(f.x, f.y, g); return { x: p.x + Math.sin(u * Math.PI * 6) * g.cs * 0.45, y: p.y + 4 }; },
    draw(c, q, g, t) {
      for (const f of q.sand) {
        if (f.v >= 1) continue;
        const p = qCellPt(f.x, f.y, g), r = qItemRect(f.w, g), s = g.cs * 0.62;
        c.save(); c.fillStyle = 'rgba(246,38,48,.2)'; r.fillS(c); c.strokeStyle = 'rgba(255,116,105,.9)'; c.lineWidth = 2; r.strokeS(c);
        c.globalAlpha = 1 - f.v * 0.8;
        if (!qDrawImg(c, qI('A158_sand'), p.x, p.y + 2, s * 2.6, s * 2.0)) { // 工單49：沙堆換 A158
          const gr = c.createLinearGradient(0, p.y - s, 0, p.y + s); gr.addColorStop(0, '#ffe1a0'); gr.addColorStop(1, '#ac5c21');
          c.fillStyle = gr; c.beginPath(); c.ellipse(p.x, p.y + 4, s * 1.1, s * 0.9, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#f59c3a'; c.lineWidth = 2; c.stroke();
        }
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
      q.d = Math.min(1, q.d + dt * G.qte.rate / (G.qte.lim || S.limit)); // 沒人扯：剛好時間到拖到底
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
      for (const w of ws) weaponOff(w, qPen(S.pen), '沒收');
      return ws.length ? `失敗：${ws.map(w => ITEMS[w.id].name).join('、')}　被沒收 ${qPen(S.pen)} 秒` : '王權徵收落空';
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
        c.save(); c.fillStyle = `rgba(8,14,24,${0.25 + 0.6 * q.d})`; r.fillS(c); c.strokeStyle = QGOLD; c.lineWidth = 2; c.setLineDash([5, 4]); r.strokeS(c); c.setLineDash([]); c.restore();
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
  // 6. 歐西里斯｜死亡與重生：你最強的那把武器死掉；手指沿安卡虛線描到九成就復活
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
      qOn(w, '死亡'); weaponOff(w, qPen(S.pen), '死亡');
      return `失敗：${ITEMS[w.id].name}　停火 ${qPen(S.pen)} 秒`;
    },
    demo(q, u, g) { const P = this.pts(g), i = Math.min(P.length - 1, Math.floor(u * P.length)); return P[i]; },
    lineGuide: true, // 工單72 六-5
    guide(c, q, P, t) { // 安卡三筆（圈、直、橫）各自紅光＋流光；示範時小手畫到哪亮到哪
      const runs = [[]]; P.forEach((a, i) => { if (i && qdist(a, P[i - 1]) > 10) runs.push([]); runs[runs.length - 1].push(a); });
      let n = 0; const upto = G.qte && G.qte.phase === 'teach' ? Math.floor((q.demoU || 0) * P.length) : 0;
      runs.forEach((r, j) => { const R = qRun(r), lit = Math.max(0, Math.min(r.length - 1, upto - n)); qLineGuide(c, R, upto > n ? R[lit].s : 0, t + j * 0.4, { glowW: 20 }); n += r.length; });
    },
    draw(c, q, g, t) {
      const P = this.pts(g), o = g.o;
      c.save(); c.fillStyle = 'rgba(4,22,18,.62)'; c.fillRect(o.x, o.y, o.w, o.h);
      if (q.w && G.items.includes(q.w)) { const r = qItemRect(q.w, g); c.fillStyle = 'rgba(40,46,52,.65)'; r.fillS(c); c.strokeStyle = '#53ffb6'; c.lineWidth = 2; r.strokeS(c); if (!qDrawImg(c, qI('A160_death'), r.cx, r.cy, Math.min(r.w, r.h) * 0.9, Math.min(r.w, r.h) * 0.9)) FXLIB.bossqte.txt(c, '亡', r.cx, r.cy, 18, '#cfe', 'center', 3); } // 工單49：亡標記換 A160
      // 安卡的粗線（暗金，等著塗）
      c.lineCap = 'round'; c.lineJoin = 'round';
      const path = () => { c.beginPath(); P.forEach((a, i) => { const b = P[i - 1]; if (!i || qdist(a, b) > 10) c.moveTo(a.x, a.y); else c.lineTo(a.x, a.y); }); };
      // 工單49：安卡換 A160 石安卡（等著塗）＋金安卡（塗到的地方露出來）；圖蓋住檢查點的範圍
      const st = qI('A160_ankhStone'), au = qI('A160_ankhGold');
      if (st && au) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const a of P) { x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y); x1 = Math.max(x1, a.x); y1 = Math.max(y1, a.y); }
        const bx = x0 - 16, by = y0 - 16, bw = x1 - x0 + 32, bh = y1 - y0 + 30;
        c.drawImage(st, bx, by, bw, bh);
        this.guide(c, q, P, t); // 工單72 六-5
        if (q.paint.size) { c.save(); c.beginPath(); for (const i of q.paint) { const a = P[i]; c.moveTo(a.x + 15, a.y); c.arc(a.x, a.y, 15, 0, Math.PI * 2); } c.clip(); c.shadowColor = '#ffd76a'; c.shadowBlur = 10; c.drawImage(au, bx, by, bw, bh); c.restore(); }
        const k = q.paint.size / P.length;
        FXLIB.bossqte.txt(c, `${Math.floor(k * 100)}%／${Math.round(BOSS_QTE[6].need * 100)}%`, o.x + o.w - 34, o.y + 16, 13, k >= BOSS_QTE[6].need ? QMINT : QIVORY, 'center', 3);
        c.restore(); return;
      }
      path(); c.strokeStyle = 'rgba(20,40,30,.9)'; c.lineWidth = 30; c.stroke();
      path(); c.strokeStyle = 'rgba(83,255,182,.35)'; c.lineWidth = 24; c.stroke();
      this.guide(c, q, P, t); // 工單72 六-5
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
      for (const w of hit) weaponOff(w, qPen(S.pen), '過熱');
      return hit.size ? `失敗：${hit.size} 把武器　停火 ${qPen(S.pen)} 秒` : '太陽下山了';
    },
    demo(q, u, g) { const H = this.homes(q, g), f = q.suns.find(f => !f.done) || q.suns[0], i = q.moons.findIndex(m => !m.used && m.k === f.k), a = H[Math.max(0, i)], b = qCellPt(f.x, f.y, g); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; },
    draw(c, q, g, t) {
      const MC = ['#eef4ff', '#7fe3ff', '#d6a8ff'];
      c.save(); c.fillStyle = 'rgba(60,18,4,.35)'; c.fillRect(g.o.x, g.o.y, g.o.w, g.o.h);
      for (const f of q.suns) {
        const p = qCellPt(f.x, f.y, g), r = g.cs * 0.42;
        if (f.done) { qMoon(c, f.k, p.x, p.y, r * 0.95, MC[f.k], false); continue; }
        const R = qItemRect(f.w, g); c.fillStyle = 'rgba(255,110,30,.22)'; R.fillS(c);
        const su = qI(`A161_sun${f.k + 1}`); // 工單49：太陽換 A161 上排（慢慢轉），中間疊要的月亮影子
        if (su) { qDrawImg(c, su, p.x, p.y, r * 2.7, r * 2.7, t * 0.5); qMoon(c, f.k, p.x, p.y, r * 0.62, 'rgba(60,20,0,.75)', true); c.strokeStyle = MC[f.k]; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, r * 1.38, 0, Math.PI * 2); c.stroke(); continue; }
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
      const im = { true: qshuffle([1, 3, 5]), false: qshuffle([2, 4, 6]) }; // 工單49：A162 第 1、3、5 根真、第 2、4、6 根假（頂端有缺口），打亂順序
      q.fs = qshuffle(spots).map((f, i) => Object.assign(f, { ph: qrand(0, 6.28), done: false, x: 0, y: 0, img: im[f.real][i % 3] }));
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
      if (!f || qdist(f, p) > QTE_PACK_TAP.featherR) return; // 工單53 F4：可點範圍 28 → 34
      f.done = true;
      if (f.real) { qGood(p); if (q.fs.every(f => !f.real || f.done)) qteWin(); return; }
      f.wrong = 0.5; G.qte.left = Math.max(0, G.qte.left - S.wrongCost); qTip(`假的！扣 ${S.wrongCost} 秒`); qSound('fail');
    },
    fail(q) {
      const S = BOSS_QTE[8], ws = q.fs.filter(f => f.real && !f.done && f.w && G.items.includes(f.w)).map(f => f.w);
      for (const w of ws) w.qteMissT = qPen(S.pen);
      return ws.length ? `失敗：${ws.length} 把武器　亂瞄準 ${qPen(S.pen)} 秒（一半打空）` : '鷹羽散了';
    },
    demo(q) { const f = q.fs.find(f => f.real && !f.done) || q.fs[0]; return { x: f.x, y: f.y }; },
    teachExtra: { h: 104, draw(c, x, y, w) { // 工單70 #22：教學框裡並排一根真、一根假
      const F = FXLIB.bossqte, cx1 = x + w * 0.3, cx2 = x + w * 0.7, fy = y + 40;
      c.save(); c.globalAlpha = 0.9; c.fillStyle = 'rgba(255,214,90,.10)'; c.fillRect(cx1 - 62, y, 124, 100); c.fillStyle = 'rgba(255,90,90,.08)'; c.fillRect(cx2 - 62, y, 124, 100); c.restore();
      qFeatherArt(c, 1, true, cx1, fy, 66, -0.2); qFeatherArt(c, 2, false, cx2, fy, 66, -0.2);
      F.txt(c, '✓ 點這種', cx1, y + 88, 15, '#ffd45a', 'center', 3); F.txt(c, '✕ 不要點這種', cx2, y + 88, 15, '#ff8a8a', 'center', 3);
    } },
    draw(c, q, g, t) {
      c.save(); c.fillStyle = 'rgba(6,20,40,.4)'; c.fillRect(g.o.x, g.o.y, g.o.w, g.o.h); c.restore();
      for (const f of q.fs) {
        if (f.done) { if (f.wrong > 0) { f.wrong -= 1 / 60; c.save(); c.globalAlpha = Math.max(0, f.wrong * 2); FXLIB.bossqte.txt(c, '✕', f.x, f.y, 26, QRED, 'center', 3); c.restore(); } continue; }
        if (!qFeatherArt(c, f.img, f.real, f.x, f.y, g.cs * 1.05, (f.rot || 0) - 0.25)) qFeather(c, f.x, f.y, g.cs * 0.95, f.real, f.rot || 0); // 工單49：鷹羽換 A162；工單70 #22：真金假灰、假的缺口放大
      }
    },
  },
  // 9. 索貝克｜水閘：長按拉桿 2 秒關水閘；水從背包最下面一排一排往上淹（拖越久淹越高，最多兩排）；關上時已經淹滿的排，那排的武器攻速減半
  9: {
    cast(q) { q.hold = 0; q.on = false; q.e = 0; },
    end(q) { q.on = false; },
    lever(g) { const o = g.o; return { x: o.x + o.w / 2, y: o.y + Math.min(o.h * 0.34, g.cs * 1.5) }; },
    level(q) { const S = BOSS_QTE[9], LM = (G.qte && G.qte.lim) || S.limit, r1 = LM * S.rise[0], r2 = LM * S.rise[1]; return q.e <= r1 ? q.e / r1 : Math.min(S.rows, 1 + (q.e - r1) / Math.max(0.01, r2 - r1)); },
    rowsY(n, g) { const y1 = Math.round((g.o.y + g.o.h - g.y) / g.cs) - 1; return Array.from({ length: n }, (_, i) => y1 - i); },
    flood(n, g) {
      if (n <= 0) return 0;
      const S = BOSS_QTE[9], ys = new Set(this.rowsY(n, g)), ws = qAtk().filter(w => cellsOf(w).some(([, y]) => ys.has(y)));
      for (const w of ws) w.qteSlowT = qPen(S.pen);
      return ws.length;
    },
    tick(q, dt, g) {
      if (!G.qte || G.qte.phase !== 'active') return;
      const S = BOSS_QTE[9]; q.e += dt * G.qte.rate;
      q.hold = q.on ? q.hold + dt : Math.max(0, q.hold - dt * S.drain);
      if (q.hold >= S.hold) {
        const n = Math.floor(this.level(q) + 1e-6), k = this.flood(n, g);
        if (n > 0) bossText(G.qte.m, `水淹 ${n} 排：${k} 把攻速減半 ${qPen(S.pen)} 秒`, '#7fd8ff', 14);
        qGood(this.lever(g)); qteWin();
      }
    },
    press(q, p, g) { if (qdist(p, this.lever(g)) < 48) q.on = true; else qTip('按住中間的拉桿'); },
    release(q) { if (q.on && q.hold < BOSS_QTE[9].hold) qTip('放手了，拉桿退回去'); q.on = false; },
    fail(q) {
      const S = BOSS_QTE[9], k = this.flood(S.rows, qGeo());
      return `失敗：${k} 把武器　攻速減半 ${qPen(S.pen)} 秒`;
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
        const wa = qI('A163_water'); // 工單49：水面換 A163（橫向接長、慢慢往旁邊流）
        if (wa) { const h = 14, w = h * wa.naturalWidth / wa.naturalHeight, off = (t * 18) % w; c.save(); c.beginPath(); c.rect(o.x, top - h, o.w, h * 2); c.clip(); for (let x = o.x - off; x < o.x + o.w; x += w - 1) c.drawImage(wa, x, top - h * 0.55 + Math.sin(x * 0.05 + t * 3) * 1.5, w, h); c.restore(); }
        else { c.strokeStyle = 'rgba(220,250,255,.8)'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= o.w; x += 6) { const y = top + Math.sin(x * 0.09 + t * 5) * 3; if (!x) c.moveTo(o.x + x, y); else c.lineTo(o.x + x, y); } c.stroke(); }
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
      const lb = qI('A163_leverBase'), lh = qI('A163_leverHandle');
      if (lb && lh) { // 工單49：拉桿換 A163（底座＋桿子兩張；按住慢慢往右扳下去，桿子的軸在圖上 53%、64%）
        const S2 = 52, W2 = S2 * lb.naturalWidth / lb.naturalHeight, x0 = L.x - W2 * 0.5, y0 = L.y - S2 * 0.5, px = x0 + W2 * 0.53, py = y0 + S2 * 0.64;
        c.drawImage(lb, x0, y0, W2, S2);
        c.save(); c.translate(px, py); c.rotate(k * 0.75); if (q.on) { c.shadowColor = QMINT; c.shadowBlur = 10; } c.drawImage(lh, -W2 * 0.53, -S2 * 0.64, W2, S2); c.restore();
        c.save(); c.beginPath(); c.rect(x0, y0 + S2 * 0.6, W2, S2 * 0.4); c.clip(); c.drawImage(lb, x0, y0, W2, S2); c.restore();
      } else {
      c.fillStyle = '#8a7350'; FXLIB.bossqte.rr(c, L.x - 16, L.y + 4, 32, 12, 3); c.fill(); c.strokeStyle = '#3a2a14'; c.lineWidth = 2; c.stroke();
      c.save(); c.translate(L.x, L.y + 8); c.rotate(an); c.strokeStyle = '#d8c08a'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -24); c.stroke();
      c.fillStyle = q.on ? QMINT : '#ff8a3c'; c.beginPath(); c.arc(0, -26, 6, 0, Math.PI * 2); c.fill(); c.restore();
      }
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
      for (const w of ws) { w.qteElem = el; w.qteElemT = qPen(S.pen); }
      qStatsDirty();
      return `失敗：${ws.length} 把武器　變成${ELEMS[el].name}屬性 ${qPen(S.pen)} 秒（托特抗${ELEMS[el].name}）`;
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
        const gi = qI(QGLYPH_ART[f.k]); // 工單49：符號格換 A164（石板＋符號一張圖）
        if (gi) { qDrawImg(c, gi, p.x, p.y, s * 1.08, s * 1.08); if (f.wrong > 0) { F.rr(c, p.x - s / 2, p.y - s / 2, s, s, 6); c.strokeStyle = QRED; c.lineWidth = 3; c.stroke(); } }
        else { F.rr(c, p.x - s / 2, p.y - s / 2, s, s, 6); c.fillStyle = '#e6d3a3'; c.fill(); c.strokeStyle = f.wrong > 0 ? QRED : '#6b4a22'; c.lineWidth = f.wrong > 0 ? 3 : 2; c.stroke(); qGlyph(c, f.k, p.x, p.y, s * 0.62, '#3a2410'); }
        c.globalAlpha = 1;
        if (f.done) F.txt(c, '✓', p.x, p.y, 20, QMINT, 'center', 3);
        if (f.wrong > 0) F.txt(c, '✕', p.x, p.y, 24, QRED, 'center', 3);
      }
      // 真名牌（框的顏色跟著規則變）
      const K = this.card(g);
      F.rr(c, K.x - K.w / 2, K.y - K.h / 2, K.w, K.h, 10); c.fillStyle = 'rgba(7,20,32,.94)'; c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
      if (K.h > 60) {
        F.txt(c, '真名', K.x, K.y - K.h / 2 + 12, 11, col, 'center', 0);
        if (qI('A164_gName') && qI(QGLYPH_ART[q.T])) { qDrawImg(c, qI('A164_gName'), K.x, K.y + 2, K.w - 8, 56); qDrawImg(c, qI(QGLYPH_ART[q.T]), K.x, K.y + 2, 34, 34); } // 工單49：真名牌換 A164，中間放真名那個符號
        else { c.fillStyle = '#e6d3a3'; c.beginPath(); c.ellipse(K.x, K.y + 2, 26, 22, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#c9a24e'; c.lineWidth = 3; c.stroke(); qGlyph(c, q.T, K.x, K.y + 2, 30, '#3a2410'); }
        F.txt(c, q.stage === 2 ? '點不一樣的' : '點一樣的', K.x, K.y + K.h / 2 - 12, 13, col, 'center', 3); // 工單71：舊「點相同的／點不同的」
      } else { if (!qDrawImg(c, qI(QGLYPH_ART[q.T]), K.x - 30, K.y, 30, 30)) qGlyph(c, q.T, K.x - 30, K.y, 24, '#e6d3a3'); F.txt(c, q.stage === 2 ? '點不一樣的' : '點一樣的', K.x + 16, K.y, 13, col, 'center', 3); }
      // 改規則：全畫面閃一下＋大字
      if (q.flash > 0) { c.fillStyle = `rgba(255,255,255,${q.flash * 1.6})`; c.fillRect(0, 0, STAGE_W, STAGE_H); }
      if (q.stage === 2 && q.flipT > -0.5) {
        const a = Math.min(1, (q.flipT + 0.5) * 2);
        const bw = Math.min(300, STAGE_W - 20), bx = STAGE_W / 2;
        c.globalAlpha = a; F.rr(c, bx - bw / 2, o.y + o.h / 2 - 26, bw, 52, 10); c.fillStyle = 'rgba(40,4,30,.92)'; c.fill(); c.strokeStyle = '#ff7ad9'; c.lineWidth = 3; c.stroke();
        F.txt(c, '規則改了：點不一樣的', bx, o.y + o.h / 2, 22, '#ffd0f2', 'center', 4); c.globalAlpha = 1;
      }
      c.restore();
    },
  },
  // 11. 阿波菲斯｜混沌纏繞：混沌巨蛇盤在背包上；從蛇尾一筆劃到蛇頭（放手、偏出蛇身就從頭來）；沒有雜訊
  11: {
    cast(q) { q.dir = Math.random() < 0.5 ? 1 : -1; q.ph = qrand(0, 6.28); q.prog = 0; q.drag = false; q.w = topWeapon() || qAtk()[0]; },
    end(q) { q.drag = false; },
    pts(q, g) {
      const o = g.o, n = 120, A = Math.min(o.h * 0.3, g.cs * 1.3), pad = 20, out = []; // 工單72：60→120 點（同一條正弦，只是更平滑）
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
    press(q, p, g) { const P = this.pts(q, g); if (qdist(p, P[0]) < BOSS_QTE[11].startR) { q.drag = true; q.prog = 0; } else qTip('從蛇尾的圓圈開始劃'); },
    move(q, p, g) {
      if (!q.drag) return;
      const S = BOSS_QTE[11], P = this.pts(q, g), n = this.near(P, p, q.prog - 40, q.prog + 46);
      if (n.d > S.offR) { q.drag = false; q.prog = 0; qTip('偏出蛇身了，從蛇尾重劃'); qSound('fail'); return; }
      q.prog = Math.max(q.prog, n.s);
      if (q.prog >= P.L * S.done) { q.drag = false; qGood(p); qteWin(); }
    },
    release(q) { if (q.drag) { q.drag = false; q.prog = 0; qTip('不能放手，從蛇尾重劃'); } },
    fail(q) {
      const S = BOSS_QTE[11], w = q.w; if (!w || !G.items.includes(w)) return '混沌退去了';
      weaponOff(w, qPen(S.pen), '吞噬');
      return `失敗：${ITEMS[w.id].name}　停火 ${qPen(S.pen)} 秒`;
    },
    demo(q, u, g) { const P = this.pts(q, g); return P[Math.min(P.length - 1, Math.round(u * (P.length - 1)))]; },
    lineGuide: true, // 工單72 六-5
    draw(c, q, g, t) {
      const o = g.o, P = this.pts(q, g), F = FXLIB.bossqte;
      c.save(); c.fillStyle = 'rgba(20,4,30,.5)'; c.fillRect(o.x, o.y, o.w, o.h);
      if (q.w && G.items.includes(q.w)) { const r = qItemRect(q.w, g); c.strokeStyle = '#c06bff'; c.lineWidth = 2; c.setLineDash([4, 3]); r.strokeS(c); c.setLineDash([]); F.txt(c, '吞', r.x + 9, r.y + 9, 11, '#e2b8ff', 'center', 3); }
      c.lineCap = 'round'; c.lineJoin = 'round';
      const path = (s1 = Infinity) => { c.beginPath(); c.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length; i++) { if (P[i].s > s1) { const a = P[i - 1], k = (s1 - a.s) / (P[i].s - a.s); c.lineTo(a.x + (P[i].x - a.x) * k, a.y + (P[i].y - a.y) * k); break; } c.lineTo(P[i].x, P[i].y); } };
      // 工單72 六-3：蛇改用平滑曲線畫（120 點正弦）：由尾到頭漸粗、深色描邊、背上鱗片、腹側流動紋、頭上有眼睛（判定寬度、限時不動）
      const at = s0 => { let i = 1; while (i < P.length - 1 && P[i].s < s0) i++; const a = P[i - 1], b = P[i], k = Math.max(0, Math.min(1, (s0 - a.s) / ((b.s - a.s) || 1))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, an: Math.atan2(b.y - a.y, b.x - a.x) }; };
      const wAt = u => 6 + 20 * Math.pow(u, 0.8);
      { const R0 = qRun(P); c.save(); c.lineCap = 'round'; qSub(c, R0, 0, R0.L); c.strokeStyle = 'rgba(255,60,60,.5)'; c.lineWidth = 40; c.shadowColor = '#ff2a2a'; c.shadowBlur = 22; c.stroke(); c.restore(); } // 工單72 六-5：整條蛇底下一圈柔和紅光
      for (const pass of [0, 1]) for (let i = 1; i < P.length; i++) {
        const u = i / (P.length - 1), w = wAt(u);
        c.strokeStyle = pass ? (Math.floor(P[i].s / 9) % 2 ? '#6d2a94' : '#7c34a6') : '#1e0830'; c.lineWidth = pass ? w : w + 5;
        c.beginPath(); c.moveTo(P[i - 1].x, P[i - 1].y); c.lineTo(P[i].x, P[i].y); c.stroke();
      }
      // 鱗片：沿著身體每 9 像素一片小弧（尾巴小、頭大）
      c.strokeStyle = 'rgba(214,160,255,.55)'; c.lineWidth = 1.4;
      for (let s0 = 6; s0 < P.L - 10; s0 += 9) { const m = at(s0), u = s0 / P.L, w = wAt(u); c.save(); c.translate(m.x, m.y); c.rotate(m.an); c.beginPath(); c.arc(-w * 0.12, 0, w * 0.34, -1.1, 1.1); c.stroke(); c.restore(); }
      // 腹側流動紋（往頭的方向慢慢流）
      path(); c.save(); c.strokeStyle = 'rgba(255,214,120,.45)'; c.lineWidth = 2; c.setLineDash([6, 10]); c.lineDashOffset = -t * 26; c.stroke(); c.restore(); c.setLineDash([]);
      // 工單72 六-5：紅箭頭拿掉 → 整條蛇柔和紅光＋流光從尾到頭；劃過的（示範時小手劃過的）變亮金
      qLineGuide(c, P, Math.max(q.prog || 0, G.qte && G.qte.phase === 'teach' ? (q.demoU || 0) * P.L : 0), t, { noGlow: true });
      // 蛇頭（橢圓頭＋兩隻黃眼直瞳＋吐信）
      const H = P[P.length - 1], H2 = P[P.length - 4], an = Math.atan2(H.y - H2.y, H.x - H2.x);
      c.save(); c.translate(H.x, H.y); c.rotate(an);
      c.fillStyle = '#7c34a6'; c.strokeStyle = '#1e0830'; c.lineWidth = 3; c.beginPath(); c.ellipse(6, 0, 21, 15, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = 'rgba(214,160,255,.35)'; c.beginPath(); c.ellipse(9, 0, 10, 6, 0, 0, Math.PI * 2); c.fill();
      for (const sd of [-1, 1]) { c.fillStyle = '#ffe14d'; c.strokeStyle = '#1e0830'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(11, sd * 7, 4.6, 3.4, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = '#120414'; c.beginPath(); c.ellipse(12, sd * 7, 1.1, 2.8, 0, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = '#ff5a7a'; c.lineWidth = 2; const fl = 6 + 4 * Math.sin(t * 14); c.beginPath(); c.moveTo(26, 0); c.lineTo(26 + fl, 0); c.lineTo(30 + fl, -4); c.moveTo(26 + fl, 0); c.lineTo(30 + fl, 4); c.stroke();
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
      const log = m.hpLog || [], tt = G.time - qPen(S.back); let hp0 = null;
      for (const e of log) if (e.t <= tt) hp0 = e.hp;
      if (hp0 == null && log.length) hp0 = log[0].hp;
      if (hp0 == null || hp0 <= m.hp) return '時間倒轉：王的血沒變';
      const add = hp0 - m.hp; m.hp = Math.min(m.maxHp, hp0); m.hpBig = Math.max(m.hpBig || 0, m.hp / m.maxHp);
      bossText(m, `時間倒轉 +${Math.round(add / m.maxHp * 100)}%`, '#ffcf62', 17);
      return `失敗：王的血　倒回 ${qPen(S.back)} 秒前（+${Math.round(add / m.maxHp * 100)}%）`;
    },
    demo(q, u, g) { const C = this.clock(g); return { x: C.x + C.r * 0.62, y: C.y + C.r * 0.62 }; }, // 點哪裡都算；手指放右下，不蓋住指針
    draw(c, q, g, t) {
      const S = BOSS_QTE[12], o = g.o, C = this.clock(g), F = FXLIB.bossqte;
      c.save(); c.fillStyle = 'rgba(30,18,4,.5)'; c.fillRect(o.x, o.y, o.w, o.h);
      // 錶面（工單49：換 A166 錶面、指針、金色扇形；金色區的大小照舊跟著變，扇形圖裁成那個角度）
      const di = qI('A166_dial'), ne = qI('A166_needle'), zo = qI('A166_zone');
      if (di && ne && zo) {
        const DW = C.r * 2 / 0.76, DH = DW * di.naturalHeight / di.naturalWidth;
        if (q.miss > 0) { c.save(); c.shadowColor = QRED; c.shadowBlur = 18; } c.drawImage(di, C.x - DW / 2, C.y - DH * 0.525, DW, DH); if (q.miss > 0) c.restore();
        c.save(); c.beginPath(); c.moveTo(C.x, C.y); c.arc(C.x, C.y, C.r * 0.96, q.zc - q.zw / 2, q.zc + q.zw / 2); c.closePath(); c.clip();
        c.globalAlpha = this.inZone(q) ? 1 : 0.7; c.translate(C.x, C.y); c.rotate(q.zc + Math.PI / 2); const ZH = C.r * 0.96, ZW = ZH * zo.naturalWidth / zo.naturalHeight; c.drawImage(zo, -ZW / 2, -ZH, ZW, ZH); c.restore();
        c.save(); c.translate(C.x, C.y); c.rotate(q.a + Math.PI / 2); if (q.hitF > 0) { c.shadowColor = QMINT; c.shadowBlur = 12; } const NH = C.r * 1.02, NW = NH * ne.naturalWidth / ne.naturalHeight; c.drawImage(ne, -NW / 2, -NH * 0.86, NW, NH); c.restore();
        for (let i = 0; i < S.hits; i++) { const x = C.x + (i - (S.hits - 1) / 2) * 22, y = C.y + DH * 0.475 + 10; c.fillStyle = i < q.n ? QMINT : 'rgba(7,20,32,.9)'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); c.strokeStyle = QMINT; c.lineWidth = 2; c.stroke(); }
        if (q.miss > 0) F.txt(c, '重來', C.x, C.y - C.r * 0.35, 16, QRED, 'center', 3);
        c.restore(); return;
      }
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
  const im = qI({ feather: 'A156_feather', heart: 'A156_heart', scarab: 'A156_scarab' }[k]); // 工單49：換 A156 的羽毛、心臟、聖甲蟲；影子＝同一張圖的青色剪影
  if (im) { qDrawImg(c, ghost ? qTint(im, 'rgba(100,255,224,.8)') : im, x, y, s, s); return; }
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
function wDps(w) { const sc = ((G.dmgWave && G.dmgWave[w.uid]) || 0) + ((G.dmgLast && G.dmgLast[w.uid]) || 0) * 0.5; return sc > 0 ? 1e9 + sc : weaponDpsRaw(w, wstats(w)); } // 跟 topWeapon 一樣：先看輸出統計，沒有就看每秒傷害
// 金鎖鏈（法老；程式特效）：一節一節的金環，從 a 拉到 b
function qChain(c, ax, ay, bx, by, t, snap) {
  const ch = qI('A159_chain'); // 工單49：鎖鏈換 A159（照兩點距離拉長；扯的那一下抖）
  if (ch) { const j = snap ? Math.sin(t * 40) * 2 : 0; return void qStrip(c, ch, ax, ay + j, bx, by - j, 14, 4); }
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
  const mi = qI(`A161_moon${k + 1}`); // 工單49：月亮換 A161 下排（跟上面同一欄的太陽是一對）；影子＝同一張圖的剪影
  if (mi) { const im = shadow ? qTint(mi, col) : mi; c.save(); c.translate(x, y); if (!shadow) { c.shadowColor = col; c.shadowBlur = 8; } const s = r * 2.2, k2 = s / Math.max(mi.naturalWidth, mi.naturalHeight); c.drawImage(im, -mi.naturalWidth * k2 / 2, -mi.naturalHeight * k2 / 2, mi.naturalWidth * k2, mi.naturalHeight * k2); c.restore(); return; }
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
// 象形文字（托特的真名）：0 安卡、1 眼睛、2 水波、3 傑德柱、4 鳥（工單49：有 A164 圖就畫圖，見 QGLYPH_ART；這裡留著沒圖時用）
const QGLYPH_ART = ['A164_gAnkh', 'A164_gEye', 'A164_gWave', 'A164_gPillar', 'A164_gBird'];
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
// 工單50：破解王「沉著應對」：王招失敗的懲罰時間打折（WEAPON_MOD.boss.failCut）
function qPen(v) { return Math.round(v * (1 - (typeof tal === 'function' ? tal('qteFailCut') : 0)) * 10) / 10; }
function qteTip(t) { if (G.qte) { G.qte.tip = t; G.qte.tipT = 1.1; } }
const qTip = qteTip;
function qGood(p) { qSound('tap'); if (G.qte) G.qte.sparks.push({ x: p.x, y: p.y, e: 0 }); }
// 工單70 #21：每個王招第一次出現：整個戰場停住，教學框（做什麼＋手指示範一直重播＋失敗會怎樣）不會自己消失，按「我懂了」才開始倒數
const QTE_FIRST_MUL = 1.5;
function qFirstLim(Q) { return Math.round((Q.lim || Q.S.limit) * QTE_FIRST_MUL * 10) / 10; } // 教學框上先寫第一次的秒數
const qteGotEl = document.getElementById('qteGotIt');
function qteGotBtn(pos) {
  if (!qteGotEl) return;
  if (!pos) { if (!qteGotEl.classList.contains('hidden')) qteGotEl.classList.add('hidden'); return; }
  qteGotEl.classList.remove('hidden'); qteGotEl.style.left = `${pos.x}px`; qteGotEl.style.top = `${pos.y}px`;
}
if (qteGotEl) qteGotEl.addEventListener('click', ev => { ev.stopPropagation(); if (G && G.qte && G.qte.phase === 'teach') qteActivate(); });
function qteStart(m) {
  const S = BOSS_QTE[m.ch]; if (!S) return;
  if (typeof closeInfoPops === 'function') closeInfoPops(); // 工單75：統計、機率表、道具頁開著會蓋住戰場，先關掉
  G.qte = { ch: m.ch, m, S, phase: 'scan', e: 0, rate: 1, tip: '', tipT: 0, sparks: [], q: {} };
  if (typeof sfx === 'function') sfx('scan'); // 工單66：掃描鎖定
}
function qteCast() {
  const Q = G.qte, g = qGeo();
  Q.phase = 'alert'; Q.e = 0; Q.lim = Q.S.limit + tal('qteTime'); Q.left = Q.lim; // 工單50：破解王「破解時間」加限時
  if (!qAtk().length) { G.qte = null; return; } // 背包沒有武器：不放
  QTE_KIT[Q.ch].cast(Q.q, g);
  G.screenShake = Math.max(G.screenShake, 0.33);
  qSound('alert');
  bossText(Q.m, Q.S.name + '！', '#ff6a6a', 18);
}
function qteActivate() {
  const Q = G.qte;
  if (Q.phase === 'teach') { Q.lim = qFirstLim(Q); Q.left = Q.lim; Q.firstBonus = true; } // 工單70 #21：第一次倒數多給 50%
  qteGotBtn(null);
  if (!META.qteSeen) META.qteSeen = {};
  if (!META.qteSeen[Q.ch]) { META.qteSeen[Q.ch] = 1; saveMeta(); }
  Q.phase = 'active'; Q.e = 0;
}
function qteWin() {
  const Q = G.qte; if (!Q || Q.phase !== 'active') return;
  QTE_KIT[Q.ch].end(Q.q);
  G.qteBonus = QR().bonusT + tal('qteBuffTime'); // 工單50：破解王「破解餘威」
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
  if (G.why && BOSS_QTE[Q.ch] && BOSS_QTE[Q.ch].pen) G.why.qte += qPen(BOSS_QTE[Q.ch].pen); // 工單69：輸掉原因
  qSound('fail');
  qteFinish(Q);
}
function qteAbort() { qteGotBtn(null); const Q = G.qte; if (!Q) return; if (Q.phase !== 'scan') QTE_KIT[Q.ch].end(Q.q); G.qte = null; }
function qteFinish(Q) {
  const m = Q.m; G.qte = null;
  bossActMark(); // 工單70 #20：王招結束後也要隔 8 秒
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
    const m = Q.m; G.qte = null; bossActMark(); // 工單70 #20
    m.qteT = qrand(R.gap[0], R.gap[1]); if (m.qteQ > 0) { m.qteQ--; m.qteT = 1.5; }
    G.qteEnd = { kind: 'cut', e: 0, m };
    G.qteStat = G.qteStat || { cast: 0, won: 0, lost: 0, cut: 0 }; G.qteStat.cut++;
    bossText(m, '打斷！', '#7ff6ff', 20); qSound('cut');
    bossStun(m); // 工單75：天賦「中斷當機」對王招也有效
    fxSparks(G.particles, m.x, m.y - 20, 16, ['#7ff6ff', '#fff', '#45e6ff']);
    return true;
  }
  bossText(Q.m, Q.e < R.scan ? '太早了' : '太晚了', '#ffb099', 15); if (typeof sfx === 'function') sfx('ctrlcFail'); // 工單66
  return true; // 按錯也算按過（冷卻照算）
}
// 這一章的王有沒有王招（有的話不放舊招式）
function bossHasQte(m) { return !!(m && BOSS_QTE[m.ch]); }

// 每一幀（主迴圈，真實時間 dt），回傳這一幀戰場跑幾倍（0＝教學暫停、slowK＝放招慢動作）
function bossQteTick(dt) {
  if (G.qteEnd) { G.qteEnd.e += dt; if (G.qteEnd.e > 1.6) G.qteEnd = null; }
  if (G.qteBonus > 0) G.qteBonus = Math.max(0, G.qteBonus - dt * runSpeed()); // 工單53 F1：王招中 1 倍速
  qTierTick(dt * runSpeed());
  if (G.phase !== 'fight' || G.intro) { if (G.qte && G.phase !== 'fight') qteResetAll(); return 1; }
  const R = QR();
  const m = G.monsters.find(b => b.hp > 0 && isBossM(b) && bossHasQte(b));
  if (G.qte && (!G.monsters.includes(G.qte.m) || G.qte.m.hp <= 0)) qteAbort();
  if (m && !G.qte && m.x < FIELD_W - 30) {
    if (m.qteHp == null) { if (m.qteT == null) m.qteT = qrand(R.gap[0], R.gap[1]); m.qteHp = 0; m.qteQ = 0; }
    while (m.qteHp < R.hpAt.length && m.hp <= m.maxHp * R.hpAt[m.qteHp]) { m.qteHp++; m.qteQ++; }
    if (m.qteQ > 0 && m.qteT > 1.5) { m.qteQ--; m.qteT = 0; }
    m.qteT -= dt * runSpeed(); // 工單72 §七：王招倒數跟著實際倍速（王在場上＝1 倍），不再用玩家按的倍速
    if (m.qteT <= 0 && !(G.banner && G.banner.boss) && !G.intro && !m.charge && bossGapLeft() <= 0) { qteStart(m); bossActMark(); } // 工單70 #20：王在蓄力、或離上一招不到 8 秒：排隊 // 工單37：等「王來了！」大字走完才出招，教學框和大字不疊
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
  if (Q.phase === 'scan' && Q.e >= R.scan && typeof tutCtrlCWant === 'function' && tutCtrlCWant()) { Q.e = R.scan; tutCtrlCStart(); return 0; } // 工單67：第一次王招掃描：框縮到底那一下停住，教按 Ctrl+C
  if (Q.phase === 'scan') { if (Q.e >= R.scan + R.grace) { G.qteStat = G.qteStat || { cast: 0, won: 0, lost: 0, cut: 0 }; G.qteStat.cast++; qteCast(); } return 1; }
  if (G.qte && QTE_KIT[Q.ch].tick && Q.phase !== 'alert') QTE_KIT[Q.ch].tick(Q.q, dt, g);
  if (Q.phase === 'alert') {
    if (Q.e >= R.alert) { if (!(META.qteSeen && META.qteSeen[Q.ch])) { Q.phase = 'teach'; Q.e = 0; Q.firstEver = !META.qteSeen || !Object.keys(META.qteSeen).length; } else qteActivate(); }
    return Q.e < R.slowT ? R.slowK : 1;
  }
  if (Q.phase === 'teach') return 0; // 工單70 #21：等按「我懂了」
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
let qteDirty = true;
function bossQteDraw() {
  if (!qteCv || !G) return;
  const dpr = Math.min(typeof PERF !== 'undefined' ? PERF.dprMax : 3, (window.devicePixelRatio || 1) * (stageK || 1) * 1.5);
  if (dpr !== qteDpr) { qteDpr = dpr; qteCv.width = Math.round(STAGE_W * dpr); qteCv.height = Math.round(STAGE_H * dpr); qteCv.style.width = `${STAGE_W}px`; qteCv.style.height = `${STAGE_H}px`; }
  const c = qteCx, Q = G.qte, E = G.qteEnd, F = QFX();
  if (!Q || Q.phase !== 'teach' || G.phase !== 'fight') qteGotBtn(null); // 工單70 #21
  qteCv.classList.toggle('on', qteOn());
  const gone = G.items.filter(w => w.offLabel === '沒收' && w.offT > 0), marks = G.phase === 'fight' ? G.items.filter(w => w.qteSlowT > 0 || w.qteElemT > 0) : [];
  if (!Q && !E && !(G.qteBonus > 0) && !gone.length && !marks.length) { // 工單61 D3：沒東西要畫：清一次就把整張藏起來，不再每格清、不用合成
    if (qteDirty) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, STAGE_W, STAGE_H); qteDirty = false; }
    if (qteCv.style.visibility !== 'hidden') qteCv.style.visibility = 'hidden';
    return;
  }
  qteDirty = true; if (qteCv.style.visibility) qteCv.style.visibility = '';
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, STAGE_W, STAGE_H);
  const g = qGeo(), t = G.time;
  for (const w of marks) { // 工單38：被淹（攻速減半）、屬性被改寫的武器，格子上標出來
    const r = qItemRect(w, g); c.save();
    if (w.qteSlowT > 0) { c.save(); r.clip(c); c.fillStyle = 'rgba(40,140,230,.28)'; c.fillRect(r.x, r.y + r.h * 0.45, r.w, r.h * 0.55); c.restore(); F.txt(c, `慢 ${w.qteSlowT.toFixed(1)}`, r.cx, r.y + r.h - 9, 10, '#bfeeff', 'center', 3); }
    if (w.qteElemT > 0 && w.qteElem) { c.strokeStyle = ELEMS[w.qteElem].color; c.lineWidth = 2; c.setLineDash([3, 3]); r.strokeS(c, 2); c.setLineDash([]); F.txt(c, `${ELEMS[w.qteElem].name} ${w.qteElemT.toFixed(1)}`, r.cx, r.y + 9, 10, ELEMS[w.qteElem].color, 'center', 3); }
    c.restore();
  }
  for (const w of gone) { // 工單37：法老沒收的武器：格子變空（蓋一層格子底色＋金鎖、秒數）
    const r = qItemRect(w, g); c.save(); c.fillStyle = '#0b1726'; r.fillS(c, 1); c.strokeStyle = 'rgba(255,207,98,.7)'; c.lineWidth = 1.5; c.setLineDash([4, 4]); r.strokeS(c, 2); c.setLineDash([]);
    const sz = qI('A159_seize'); if (sz) for (const [x, y] of cellsOf(w)) { const p = qCellPt(x, y, g); qDrawImg(c, sz, p.x, p.y, g.cs * 0.86, g.cs * 0.86, 0, 0.9); } // 工單49：沒收的格子蓋 A159 沒收格
    F.txt(c, `沒收 ${w.offT.toFixed(1)}`, r.cx, r.cy, 11, QGOLD, 'center', 3); c.restore();
  }
  if (Q) {
    const R = QR(), K = QTE_KIT[Q.ch];
    if (Q.phase === 'scan' && G.monsters.includes(Q.m)) { const b = qBossPt(Q.m); if (FXLIB.hackScan) FXLIB.hackScan.draw(c, b.x, b.y, b.r, Q.e / R.scan, Q.e, F.txt, F.rr); else F.scan(c, b.x, b.y, b.r, Q.e / R.scan, Q.e); } // 工單62 B1：掃描鎖定框改用特效庫「駭客・掃描鎖定」（ele:16）
    if (Q.phase !== 'scan') {
      c.save(); c.fillStyle = QTE_HINT.dim; c.fillRect(0, 0, STAGE_W, STAGE_H); c.restore(); // 工單56 C1：王招一出來整個畫面（戰場、背包、按鈕）變暗，只有要操作的東西亮（取代工單53 F4 的背包變灰）
      qAffectMarks(c, g); // 工單56 C6：受影響的武器：停火＝灰、減半＝紅框
      K.draw(c, Q.q, g, Q.e + t);
      if (Q.phase === 'active' && K.demo && !K.noArrow && !K.lineGuide) { const a = K.demo(Q.q, 0, g); if (a) qTargetGlow(c, a.x, a.y, t); } // 工單72 六-5：紅箭頭改成一圈柔和紅光（畫線的招自己畫紅光＋流光） // 工單56 C4：要操作的地方一個紅箭頭（從哪裡開始）
      if (Q.phase === 'alert') { F.alert(c, STAGE_W, STAGE_H, Q.e); if (G.monsters.includes(Q.m)) { const b = qBossPt(Q.m); F.bang(c, b.x, b.top - 30, Q.e); } }
      const teach = Q.phase === 'teach', by = Math.max(4, g.top - 70);
      const line = Q.tipT > 0 ? Q.tip : teach ? `看小手示範，等一下換你${Q.S.op === '劃' ? '畫' : Q.S.op}` : K.say ? K.say(Q.q) : qteTeach(Q.ch)[0], // 工單40：上方提示條寫教學第一行（要做的動作，上色）
            bcol = (K.barCol && K.barCol(Q.q)) || QGOLD; // 工單38：托特改規則時框換顏色、換那句話
      F.bar(c, 8, by, STAGE_W - 16, Q.S.op, (teach ? '第一次：' : '') + Q.S.name, line, teach ? qFirstLim(Q) : Q.phase === 'alert' ? (Q.lim || Q.S.limit) : Q.left, teach ? qFirstLim(Q) : Q.lim || Q.S.limit, bcol, t, Q.tipT > 0 ? '#ffb099' : bcol !== QGOLD ? '#ffd0f2' : '#d5edf5');
      if (Q.rate > 1) F.txt(c, `倒數 ×${Q.rate.toFixed(1)}`, STAGE_W - 70, by + 76, 12, '#ff9a8a', 'center', 3);
      if (teach) {
        const lines = qteTeach(Q.ch).slice(); if (Q.ch === 1) lines.push(QTE_TEACH_CUT); // 工單60 A5：Ctrl+C 打斷改成第一次打木乃伊王時在教學教一次（王招詳細卡不再寫）；工單40：兩行（做什麼／失敗會怎樣），第一次遇到王招多一行 Ctrl+C
        const BTN = 52, EX = K.teachExtra ? K.teachExtra.h : 0, th = 44 + lines.length * (F.P.teach.lineGap || 27) + EX + BTN, ty = Math.max(46, by - th - 14); // 工單70 #21：框下面留「我懂了」的位置
        F.teach(c, 16, ty, STAGE_W - 32, th, `${Q.S.name}（${CHAPTERS[Q.ch] ? bossFull(Q.ch) : ''}）`, lines, t);
        if (EX) K.teachExtra.draw(c, 16, ty + th - BTN - EX, STAGE_W - 32); // 工單70 #22
        qteGotBtn({ x: STAGE_W / 2, y: ty + th - BTN + 4 });
        const DM = K.lineGuide ? QTE_GUIDE.lineDemo : R.demo, L = DM + 0.6, e = Q.e % L, u = Math.max(0, Math.min(1, (e - 0.2) / (DM - 0.4))); // 工單70 #21：手指示範一直重播，直到按「我懂了」；工單72：畫線的招小手放慢
        Q.q.demoU = e < DM ? u : 0; // 畫線的招：小手畫到哪，那段就亮
        if (e < DM) { const p = K.demo(Q.q, u, g); qHandDemo(c, Q, p, e > 0.2); } else Q.handTrail = [];
      }
      for (const s of Q.sparks) { c.save(); c.globalAlpha = 1 - s.e / 0.5; c.strokeStyle = QMINT; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, 10 + s.e * 60, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
  }
  if (E) {
    if (E.kind === 'won') F.success(c, g.o.x + g.o.w / 2, g.o.y + g.o.h / 2, E.e);
    if (E.kind === 'cut' && G.monsters.includes(E.m)) { const b = qBossPt(E.m); if (FXLIB.hackError) { if (!E.hx) E.hx = FXLIB.hackError.start(Math.random()); FXLIB.hackError.draw(c, E.hx, b.x, b.y, b.r / 0.42, E.e, F.txt); } else F.error(c, b.x, b.top - 34, E.e); } // 工單62 B2：打斷成功改跳「駭客・錯誤彈窗」（ele:17）
    if (E.kind === 'lost' && E.e < 1.6) { c.save(); c.globalAlpha = Math.min(1, (1.6 - E.e) * 3); F.bar(c, 8, Math.max(4, g.top - 70), STAGE_W - 16, '✕', '破解失敗', `{敗:${E.msg}}`, 0, 1, '#ffb295', t, '#ffd0c4'); c.restore(); } // 工單40：失敗那句紅色、數字黃色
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
