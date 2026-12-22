/* 工單77 一、通關動畫三款：A 崩解／B 駭入成功／C 升空，最後都接同一段（成績＋兩個解鎖）
   時間點全部在各款的 CUES（有聲音的點也在這裡，之後接音效直接照這張表） */
'use strict';
const $ = id => document.getElementById(id);
const FIN = 3.0; // 共用結尾幾秒
const KINDS = {
  A: { name: '崩解', T: 8.2, cues: [[0, '王倒下前低鳴（漸強）'], [.35, '第一道裂痕'], [1.0, '第二批裂痕'], [1.65, '第三批裂痕、光漏出來'], [2.35, '頓一下（全部靜音 0.12 秒）'], [2.47, '大爆炸'], [2.85, '第二次爆炸、碎片落地'], [3.55, '切到外面，風聲'], [3.85, '第 1 層亮（之後 9 層一層比一層快、音一層比一層高）'], [6.05, '尖頂蓄力'], [6.4, '光柱衝天（最大聲）'], [8.2, '接共用結尾']] },
  B: { name: '駭入成功', T: 8.4, cues: [[0, '王倒下前低鳴'], [.45, '掃描線（往上刷）'], [1.3, '程式碼雨蓋滿（打字聲變密）'], [2.55, '鏡頭開始拉遠（吸氣聲）'], [4.3, '金字塔變電路、電流往上跑'], [5.3, '打字「管理員權限」'], [6.05, '「已取得」重擊'], [6.7, '「新管理員：駭客」'], [7.4, '雜訊閃一下（上一位管理員）'], [8.4, '接共用結尾']] },
  C: { name: '升空', T: 8.6, cues: [[0, '王斷電（往下掉的音）'], [.25, '「重新開機中」提示音'], [1.2, '切到外面，風聲'], [1.6, '地震（漸強）'], [3.3, '脫離地面（重擊）'], [3.4, '引擎點火、持續低音'], [5.4, '穿過雲層'], [6.7, '進太空，全部安靜，剩一個長音'], [8.6, '接共用結尾']] },
};
const FIN_CUES = [[0, '「主線通關」'], [.3, '成績一行一行（短滴聲×3）'], [.75, '總傷害數字往上跳'], [1.45, '「無盡冥界」砸下'], [1.72, '「解鎖」蓋章'], [2.1, '「奇點編譯」砸下'], [2.37, '「解鎖」蓋章']];

/* ================= 事先做好的圖 ================= */
const PIC = {};
const IW = 780, IH = 1170;
// 金字塔一層一層的分界（原圖座標）：左邊、轉角、右邊的高度。由下往上 9 層
const RIDGE = y => y < 550 ? lerp(429, 500, (y - 430) / 120) : lerp(500, 612, (y - 550) / 212);
const LV = [930, 842, 780, 724, 672, 624, 584, 551, 523, 424].map((y, i) => { const k = i / 9, rx = RIDGE(Math.min(y, 800)); return { y, rx, l: y + rx * lerp(.03, .13, k), r: y + (IW - rx) * lerp(.10, .40, k) }; });
function layerPath(x, i) { const a = LV[i], b = LV[i + 1]; x.beginPath(); x.moveTo(-5, a.l + 1); x.lineTo(a.rx, a.y + 1); x.lineTo(IW + 5, a.r + 1); x.lineTo(IW + 5, b.r); x.lineTo(b.rx, b.y); x.lineTo(-5, b.l); x.closePath(); }
function layers(im) { const out = []; for (let i = 0; i < 9; i++) { const y0 = Math.floor(LV[i + 1].y) - 2, y1 = Math.min(IH, Math.ceil(Math.max(LV[i].l, LV[i].r)) + 2), s = mk(IW, y1 - y0), x = s.getContext('2d'); x.translate(0, -y0); layerPath(x, i); x.clip(); x.drawImage(im, 0, 0); out.push({ s, y0, h: y1 - y0 }); } return out; }
const HIER = [ // 小象形記號（自己畫的線條，不靠手機字型）
  x => { x.arc(0, -3, 2.4, 0, TAU); x.moveTo(0, -.5); x.lineTo(0, 6); x.moveTo(-3.4, 1.6); x.lineTo(3.4, 1.6); }, // 安卡
  x => { x.moveTo(-5, 0); x.quadraticCurveTo(0, -5, 5, 0); x.quadraticCurveTo(0, 4, -5, 0); x.moveTo(1.6, 0); x.arc(0, 0, 1.6, 0, TAU); x.moveTo(-1, 3); x.lineTo(-2, 6); },
  x => { for (const y of [-3, 1, 5]) { x.moveTo(-5, y); x.lineTo(-2.5, y - 2); x.lineTo(0, y); x.lineTo(2.5, y - 2); x.lineTo(5, y); } },
  x => { x.moveTo(-5, 5); x.lineTo(0, -5); x.lineTo(5, 5); x.closePath(); x.moveTo(-2.4, 0); x.lineTo(2.4, 0); },
  x => { x.moveTo(4.4, 0); x.arc(0, 0, 4.4, 0, TAU); x.moveTo(1, 0); x.arc(0, 0, 1, 0, TAU); },
];
const CODE = '0123456789ABCDEF<>{}[]/=+*#$;:';
function glyph(x, R, px, py, s, col) { const n = Math.floor(R() * (CODE.length + 12)); x.globalAlpha = 1; if (n < CODE.length) { x.fillStyle = col; x.fillText(CODE[n], px, py); } else { x.save(); x.translate(px, py); x.scale(s / 15, s / 15); x.strokeStyle = col; x.lineWidth = 1.5; x.beginPath(); HIER[n % HIER.length](x); x.stroke(); x.restore(); } }
// 一整張程式碼雨（上下可以接起來），之後只要捲動
function codeSheet(seed, cw, ch, dens, bright) {
  const W = V.W, rows = Math.ceil(V.H / ch), H = rows * ch, d = 1.5, s = mk(W * d, H * d), x = s.getContext('2d'), R = mulberry(seed); x.scale(d, d);
  x.font = `700 ${Math.round(ch * .86)}px ui-monospace, Menlo, Consolas, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < W / cw; i++) { const drops = R() < dens ? 2 : 1, len = 12 + R() * 22; for (let q = 0; q < drops; q++) { const head = Math.floor(R() * rows); for (let j = 0; j < len; j++) { const k = 1 - j / len, y = ((head - j + rows * 2) % rows + .5) * ch, a = Math.pow(k, 1.5) * bright; glyph(x, R, (i + .5) * cw, y, ch, j === 0 ? `rgba(238,255,255,${bright})` : j < 3 ? `rgba(170,250,255,${a})` : `rgba(${Math.round(30 + 40 * k)},${Math.round(170 + 60 * k)},${Math.round(200 + 45 * k)},${a})`); } } }
  return { s, H };
}
function prep() {
  PIC.on = layers(IMG.pyr); PIC.ln = layers(IMG.pyr_line);
  // 王：程式碼版（一格一個字，亮度照原圖）
  const B = 420, n = 46, cs = B / n, tiny = mk(n, n), tx = tiny.getContext('2d', { willReadFrequently: true }); tx.drawImage(IMG.boss, 0, 0, n, n); const px = tx.getImageData(0, 0, n, n).data;
  PIC.code = [1, 2].map(sd => { const s = mk(B, B), x = s.getContext('2d'), R = mulberry(sd * 91); x.font = `800 ${cs * 1.15}px ui-monospace, Menlo, Consolas, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; if (px[o + 3] < 110) continue; const v = (px[o] * .3 + px[o + 1] * .59 + px[o + 2] * .11) / 255, gold = px[o] > px[o + 2] * 1.4; const k = .32 + v * .95; x.fillStyle = gold ? `rgba(${Math.round(120 + 135 * v)},${Math.round(200 + 50 * v)},${Math.round(190 + 40 * v)},${Math.min(1, k)})` : `rgba(${Math.round(30 + 110 * v)},${Math.round(150 + 100 * v)},${Math.round(200 + 55 * v)},${Math.min(1, k)})`; x.fillText(CODE[Math.floor(R() * CODE.length)], (i + .5) * cs, (j + .5) * cs); } return s; });
  // 王：白色剪影（頓一下時用）
  { const s = PIC.white = mk(384, 384), x = s.getContext('2d'); x.drawImage(IMG.boss, 0, 0, 384, 384); x.globalCompositeOperation = 'source-in'; const g = x.createRadialGradient(162, 178, 10, 162, 178, 230); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#fff6d8'); g.addColorStop(1, '#ffc85a'); x.fillStyle = g; x.fillRect(0, 0, 384, 384); }
  makeCracks(); makeShip(); makeEarth(); makeCloud();
  { const s = PIC.space = mk(128, 256), x = s.getContext('2d'); x.fillStyle = '#01030c'; x.fillRect(0, 0, 128, 256); for (const [px, py, q, col] of [[106, 50, 120, '78,52,170'], [4, 116, 110, '24,80,170'], [70, 236, 90, '20,60,120']]) { const g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, `rgba(${col},.42)`); g.addColorStop(.5, `rgba(${col},.15)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 256); } }
}
/* ---- A：裂痕、碎片 ---- */
const CORE = [.422, .452]; // 王胸口核心在圖上的位置
let CRK = [];
function makeCracks() {
  const R = mulberry(77), S = 384, cx = CORE[0] * S, cy = CORE[1] * S; CRK = [];
  const walk = (x, y, a, n, st, t0, wd) => { const p = [[x, y, t0]]; let t = t0; for (let i = 0; i < n; i++) { a += (R() - .5) * 1.15; const L = st * (.6 + R() * .8); x += Math.cos(a) * L; y += Math.sin(a) * L; t += .05 + R() * .03; p.push([x, y, t]); if (wd > .8 && R() < .42) walk(x, y, a + (R() < .5 ? -1 : 1) * (.7 + R() * .5), 3 + Math.floor(R() * 4), st * .75, t, .55); } CRK.push({ p, wd }); };
  [0, .35, .95, 1.45].forEach((t0, w) => { for (let i = 0; i < [2, 3, 4, 4][w]; i++) walk(cx, cy, R() * TAU / 12 + (i + w * .37) * TAU / [2, 3, 4, 4][w], 8 + w, 22, t0, 1); });
  // 碎片：抖過的格子切塊
  const N = 7, pt = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pt.push([(i + (i % N ? (R() - .5) * .7 : 0)) * S / N, (j + (j % N ? (R() - .5) * .7 : 0)) * S / N]);
  const src = mk(S, S), sx = src.getContext('2d'); sx.drawImage(IMG.boss, 0, 0, S, S); drawCracks(sx, 9, true);
  PIC.shards = [];
  const chk = mk(12, 12), kx = chk.getContext('2d', { willReadFrequently: true });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const tri of [[0, 1, 2], [2, 3, 0]]) {
    const q = [pt[j * (N + 1) + i], pt[j * (N + 1) + i + 1], pt[(j + 1) * (N + 1) + i + 1], pt[(j + 1) * (N + 1) + i]], v = tri.map(k => q[k]);
    const x0 = Math.min(...v.map(a => a[0])), y0 = Math.min(...v.map(a => a[1])), w = Math.max(...v.map(a => a[0])) - x0, h = Math.max(...v.map(a => a[1])) - y0, s = mk(w, h), x = s.getContext('2d');
    x.beginPath(); v.forEach((a, k) => k ? x.lineTo(a[0] - x0, a[1] - y0) : x.moveTo(a[0] - x0, a[1] - y0)); x.closePath(); x.clip(); x.drawImage(src, -x0, -y0);
    kx.clearRect(0, 0, 12, 12); kx.drawImage(s, 0, 0, 12, 12); const d = kx.getImageData(0, 0, 12, 12).data; let n = 0; for (let k = 3; k < d.length; k += 4) n += d[k] > 60; if (n < 16) continue;
    PIC.shards.push({ s, x: x0 + w / 2, y: y0 + h / 2 });
  }
  PIC.crk = []; for (let i = 0; i < 18; i++) { const k = mk(S, S), x = k.getContext('2d'); x.drawImage(IMG.boss, 0, 0, S, S); drawCracks(x, .06 + i * .115, true); PIC.crk.push(k); }
}
function drawCracks(x, t, still) {
  x.save(); x.globalCompositeOperation = 'source-atop'; x.lineJoin = x.lineCap = 'round';
  x.beginPath(); for (const c of CRK) { const p = c.p; if (t < p[0][2]) continue; x.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) { if (t >= p[i][2]) x.lineTo(p[i][0], p[i][1]); else { const k = clamp((t - p[i - 1][2]) / (p[i][2] - p[i - 1][2])); x.lineTo(lerp(p[i - 1][0], p[i][0], k), lerp(p[i - 1][1], p[i][1], k)); break; } } }
  const h = still ? 1 : .8 + .2 * Math.sin(t * 34);
  for (const [w, col] of [[26, `rgba(255,150,40,${.10 * h})`], [17, `rgba(255,170,60,${.16 * h})`], [10, `rgba(255,196,90,${.34 * h})`], [5.4, `rgba(255,228,150,${.8 * h})`], [2.2, '#fff']]) { x.lineWidth = w; x.strokeStyle = col; x.stroke(); }
  x.restore();
}
/* ---- C：船身、地球、雲 ---- */
const CUT = { L: [84, 725], R: [592, 689], S: [750, 722] }; // 金字塔從這條線切開，下面接船身
function makeShip() {
  const s = PIC.ship = mk(IW + 40, 560), x = s.getContext('2d'), oy = 420; PIC.shipY = oy; x.translate(20, -oy); x.lineJoin = 'round';
  const top = (im, a = 1) => { x.save(); x.globalAlpha = a; x.beginPath(); x.moveTo(-20, 400); x.lineTo(820, 400); x.lineTo(820, CUT.S[1] + 6); x.lineTo(CUT.S[0], CUT.S[1] + 6); x.lineTo(CUT.R[0], CUT.R[1] + 8); x.lineTo(CUT.L[0], CUT.L[1] + 8); x.lineTo(-20, CUT.L[1] + 8); x.closePath(); x.clip(); x.drawImage(im, 0, 0); x.restore(); };
  const P = (pts, f, lw = 5) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fillStyle = f; x.fill(); if (lw) { x.strokeStyle = '#0d0a10'; x.lineWidth = lw; x.stroke(); } };
  const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  const lin = (y0, y1, a, b) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const [L, R, S] = [CUT.L, CUT.R, CUT.S];
  const L2 = [124, 812], R2 = [590, 782], S2 = [720, 804], L3 = [206, 900], R3 = [560, 882], S3 = [654, 894];
  // 噴嘴（先畫，在船身後面）
  PIC.noz = [[268, 902, 74], [404, 898, 84], [532, 890, 74], [616, 888, 50]];
  for (const [nx, ny, w] of PIC.noz) { P([[nx - w * .36, ny - 14], [nx + w * .36, ny - 14], [nx + w * .5, ny + 30], [nx - w * .5, ny + 30]], lin(ny, ny + 30, '#59637a', '#262c3b')); P([[nx - w * .5, ny + 24], [nx + w * .5, ny + 24], [nx + w * .46, ny + 36], [nx - w * .46, ny + 36]], '#e0a030', 4); const g = x.createRadialGradient(nx, ny + 32, 0, nx, ny + 32, w * .5); g.addColorStop(0, 'rgba(230,255,255,1)'); g.addColorStop(.5, 'rgba(53,224,232,.7)'); g.addColorStop(1, 'rgba(53,224,232,0)'); x.fillStyle = g; x.fillRect(nx - w * .5, ny + 26, w, 14); }
  P([L2, R2, R3, L3], lin(800, 900, '#4b566f', '#262e42')); P([R2, S2, S3, R3], lin(800, 900, '#323b52', '#191f30'));
  // 船身直的分隔線、青色燈條（中間亮兩端淡）
  x.strokeStyle = 'rgba(10,10,18,.75)'; x.lineWidth = 3; for (const k of [.2, .4, .6, .8]) { const a = mix(L2, R2, k), b = mix(L3, R3, k); x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); } { const a = mix(R2, S2, .5), b = mix(R3, S3, .5); x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
  const bar = (a, b, w) => { for (const [lw, al] of [[w * 3.2, .12], [w * 2, .25], [w, .95]]) { const g = x.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, 'rgba(53,224,232,0)'); g.addColorStop(.12, `rgba(53,224,232,${al})`); g.addColorStop(.5, `rgba(${lw === w ? '215,255,255' : '53,224,232'},${al})`); g.addColorStop(.88, `rgba(53,224,232,${al})`); g.addColorStop(1, 'rgba(53,224,232,0)'); x.strokeStyle = g; x.lineWidth = lw; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); } };
  for (let i = 0; i < 5; i++) { const y = .46, a = mix(mix(L2, L3, y), mix(R2, R3, y), i / 5 + .035), b = mix(mix(L2, L3, y), mix(R2, R3, y), (i + 1) / 5 - .035); bar(a, b, 6); }
  bar(mix(mix(R2, R3, .46), mix(S2, S3, .46), .08), mix(mix(R2, R3, .46), mix(S2, S3, .46), .92), 5);
  // 金邊＋藍格（跟塔頂那圈一樣）
  P([[L[0] - 8, L[1]], [R[0], R[1]], [R2[0] + 4, R2[1] + 4], [L2[0] - 12, L2[1] + 4]], lin(715, 825, '#ffcf55', '#d98a22'), 6); P([[R[0], R[1]], [S[0] + 8, S[1]], [S2[0] + 12, S2[1] + 4], [R2[0] + 4, R2[1] + 4]], lin(715, 825, '#d08a2c', '#8f5418'), 6);
  const quad = (A, B, C, D, u0, u1, v0, v1) => { const t = (u, v) => mix(mix(A, B, u), mix(D, C, u), v); return [t(u0, v0), t(u1, v0), t(u1, v1), t(u0, v1)]; };
  for (let i = 0; i < 9; i++) P(quad(L, R, [R2[0] + 4, R2[1] + 4], [L2[0] - 12, L2[1] + 4], .04 + i * .106, .04 + i * .106 + .066, .27, .75), i % 2 ? '#2b57c4' : '#1c3c96', 3.5);
  for (let i = 0; i < 4; i++) P(quad(R, S, [S2[0] + 12, S2[1] + 4], [R2[0] + 4, R2[1] + 4], .08 + i * .23, .08 + i * .23 + .14, .27, .75), '#152c70', 3.5);
  top(IMG.pyr); x.save(); x.globalCompositeOperation = 'lighter'; top(IMG.traces, .55); x.restore();
  { const d = PIC.shipDark = mk(s.width, s.height), y = d.getContext('2d'); y.drawImage(s, 0, 0); y.globalCompositeOperation = 'source-atop'; y.fillStyle = 'rgba(8,12,40,.42)'; y.fillRect(0, 0, d.width, d.height); }
  { const h = PIC.shell = mk(IW, 270), y = h.getContext('2d'); y.translate(0, -680); y.beginPath(); y.moveTo(-10, 729); y.lineTo(84, 725); y.lineTo(592, 689); y.lineTo(790, 722); y.lineTo(790, 960); y.lineTo(-10, 960); y.closePath(); y.clip(); y.drawImage(IMG.pyr, 0, 0); }
  PIC.flame = { s: mk(64, 256) }; const fx = PIC.flame.s.getContext('2d'), d = fx.createImageData(64, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 64; i++) { const v = j / 255, u = Math.abs(i - 31.5) / 31.5, w = lerp(.72, .16, Math.pow(v, .7)), q = Math.max(0, 1 - u / w), a = Math.pow(q, 1.3) * Math.pow(1 - v, 1.35), hot = Math.pow(q, 1.6) * Math.pow(1 - v, 2), o = (j * 64 + i) * 4; d.data[o] = lerp(40, 255, hot); d.data[o + 1] = lerp(200, 255, hot); d.data[o + 2] = lerp(236, 255, hot); d.data[o + 3] = a * 255; } fx.putImageData(d, 0, 0);
}
function makeEarth() { // 夜晚的地球：金色城市燈、青色網路線，邊緣一圈大氣（漸層）
  const N = 1000, s = PIC.earth = mk(N, N * .46), x = s.getContext('2d'), r = 450, cx = N / 2, cy = r + 46, R = mulberry(12);
  let g = x.createRadialGradient(cx, cy, r - 24, cx, cy, r + 44); g.addColorStop(0, 'rgba(53,224,232,.0)'); g.addColorStop(.34, 'rgba(90,232,245,.62)'); g.addColorStop(.42, 'rgba(53,200,232,.34)'); g.addColorStop(1, 'rgba(40,120,232,0)'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip(); g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, '#071128'); g.addColorStop(.72, '#0a1c40'); g.addColorStop(.93, '#123a6c'); g.addColorStop(1, '#4fc4e4'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  const at = (lon, lat) => [cx + r * Math.cos(lat) * Math.sin(lon), cy - r * Math.sin(lat)], cities = [];
  for (let k = 0; k < 15; k++) { const lo = rnd(R, -1.2, 1.2), la = rnd(R, .28, 1.35), n = 10 + R() * 9, pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = (.10 + R() * .10); pts.push(at(lo + Math.cos(a) * q * 1.8, la + Math.sin(a) * q)); } x.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? x.quadraticCurveTo(p[0], p[1], m[0], m[1]) : x.moveTo(m[0], m[1]); }); x.closePath(); x.fillStyle = 'rgba(46,58,72,.55)'; x.fill(); for (let i = 0; i < 9; i++) { const c = at(lo + (R() - .5) * .3, la + (R() - .5) * .18); if (i < 2) cities.push(c); const q = 2 + R() * 7; x.globalCompositeOperation = 'lighter'; x.globalAlpha = .9; x.drawImage(glowSpr(GOLD), c[0] - q, c[1] - q * .7, q * 2, q * 1.4); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; } }
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < cities.length; i++) { const a = cities[i], b = cities[(i * 7 + 5) % cities.length], g2 = x.createLinearGradient(a[0], a[1], b[0], b[1]); g2.addColorStop(0, 'rgba(53,224,232,.7)'); g2.addColorStop(.5, 'rgba(53,224,232,.16)'); g2.addColorStop(1, 'rgba(53,224,232,.7)'); x.strokeStyle = g2; x.lineWidth = 1.6; x.beginPath(); x.moveTo(...a); x.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 16, ...b); x.stroke(); }
  x.restore();
}
const rnd = (R, a, b) => a + (b - a) * R();
function makeCloud() { // 跟首頁圖一樣的雲：一塊一塊的圓弧、上亮下暗兩色，底下漸漸淡掉
  const R = mulberry(8); PIC.cloud = [0, 1].map(k => { const s = mk(640, 260), x = s.getContext('2d'), n = 7 + k, b = []; for (let i = 0; i < n; i++) { const u = (i + .5) / n, q = Math.sin(Math.PI * u); b.push([60 + u * 520, 176 - q * 34 - R() * 14, 26 + q * 48 + R() * 16]); }
    const blob = (dx, dy, m, f) => { x.fillStyle = f; x.beginPath(); for (const [px, py, r] of b) { x.moveTo(px + dx + r * m, py + dy); x.arc(px + dx, py + dy, r * m, 0, TAU); } x.fill(); };
    blob(0, 0, 1, '#5d83d6'); x.globalCompositeOperation = 'source-atop'; blob(10, 20, .96, '#3d5fb4'); blob(22, 44, .94, '#2c4794'); x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(0, 150, 0, 226); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(0, 150, 640, 110); return s; }); }

/* ================= 播放 ================= */
let hold = false;
const ST = { k: 'A', t: 0, prev: 0, fin: -1, P: new Parts(220), shake: 0, once: new Set(), stars: [] };
let hiTab;
const SCORE = { time: 1938, dmg: 48.6e6 }; // 示範數字（32 分 18 秒、48.6M）
function mark() { const u = new URL(location.href); u.hash = ST.k; history.replaceState(null, '', u); }
function play(k) {
  ST.k = k; ST.t = ST.prev = ST.still = 0; ST.fin = -1; ST.P.clear(); ST.shake = 0; ST.once.clear(); ST.dust = 0; mark();
  hiTab(k); document.body.classList.add('play'); $('flash').style.opacity = 0; say(''); $('big').style.opacity = 0; $('big').classList.remove('hit');
  finReset();
}
function skip() { // 點一下跳過：直接到結尾最後的樣子
  if (ST.fin >= FIN) return; ST.still = 0;
  ST.t = KINDS[ST.k].T + FIN; ST.prev = ST.t; ST.fin = FIN; ST.P.clear(); ST.shake = 0; $('flash').style.opacity = 0; say(''); $('big').style.opacity = 0; finShow(FIN, true);
}
const at = (t, fn, id) => { if (ST.t >= t && ST.prev < t || (ST.t >= t && t === 0 && !ST.once.has(id || t))) { const q = id || t; if (ST.once.has(q)) return; ST.once.add(q); fn(); } };
let sayTxt = null; function say(s, a = 1) { if (s !== sayTxt) { sayTxt = s; $('term').innerHTML = s ? `<i>${s}</i>` : ''; } $('term').style.opacity = s ? a : 0; }
const flash = a => { $('flash').style.opacity = a <= .003 ? 0 : a.toFixed(3); };
const kick = v => { ST.shake = Math.max(ST.shake, v); };

/* ---- 共用結尾 ---- */
const finEls = () => { const f = $('fin'); return { h: f.querySelector('h1'), sc: f.querySelector('.score'), p: [...f.querySelectorAll('.score p')], u: [...f.querySelectorAll('.unl')], e: [...f.querySelectorAll('.unl em')] }; };
let FE; let finDone = {};
function finReset() { $('fin').className = ''; FE = FE || finEls(); for (const e of [FE.h, FE.sc, ...FE.p, ...FE.u, ...FE.e]) e.classList.remove('s1', 's2', 's3', 's4'); finDone = {}; }
const mmss = s => `${Math.floor(s / 60)} 分 ${String(Math.floor(s % 60)).padStart(2, '0')} 秒`;
function finShow(t, now) {
  const f = $('fin'); if (!f.classList.contains('on')) f.classList.add('on'); if (now) f.classList.add('now');
  const on = (k, tt, el, cls, fn) => { if (!finDone[k] && t >= tt) { finDone[k] = 1; el.classList.add(cls); if (fn && !now) fn(); } };
  on('h', 0, FE.h, 's1'); on('sc', .22, FE.sc, 's2'); FE.p.forEach((p, i) => on('p' + i, .3 + i * .2, p, 's2'));
  on('u0', 1.45, FE.u[0], 's3', () => { kick(9); finBoom(0, VIOLET); }); on('e0', 1.72, FE.e[0], 's4', () => kick(5)); on('u1', 2.1, FE.u[1], 's3', () => { kick(9); finBoom(1, CYAN); }); on('e1', 2.37, FE.e[1], 's4', () => kick(5));
  const tk = eo(seg(t, .3, .7)), dk = eo(seg(t, .72, 1.4)); setTx('vT', mmss(SCORE.time * tk)); setTx('vD', (SCORE.dmg * dk / 1e6).toFixed(1) + 'M');
  if (t >= FIN) document.body.classList.remove('play');
}
const txOld = {}; function setTx(id, s) { if (txOld[id] !== s) { txOld[id] = s; $(id).textContent = s; } }
function finBoom(i, col) { const r = FE.u[i].getBoundingClientRect(), y = r.top + r.height / 2; burst(ST.P, 26, { k: 'spark', col: [col, GOLD], x: V.W / 2, y, dx: r.width / 2, dy: r.height / 2, v0: 120, v1: 460, drag: 2.4, g: 160, l0: .4, l1: .9, r0: 1.6, r1: 3.4, layer: 2 }); ST.ping = { x: V.W / 2, y, t: 0, col }; }

/* ---- 王的房間 ---- */
function hall(c, z, sx, sy, dim) { const im = IMG.hall, s = Math.max(V.W / 420, V.H / im.height) * z, w = im.width * s, h = im.height * s; if (c.tint != null) { c.tint = 1 - dim; c.drawImage(im, V.W / 2 - w / 2 + sx, (V.H - h) * .5 + sy, w, h); c.tint = 1; } else { c.drawImage(im, V.W / 2 - w / 2 + sx, (V.H - h) * .5 + sy, w, h); if (dim > 0) { c.fillStyle = `rgba(4,6,18,${dim})`; c.fillRect(0, 0, V.W, V.H); } } }
const BS = () => Math.min(V.W * .96, V.H * .5); // 王畫多大
const BX = () => V.W / 2 + BS() * .03, BY = () => V.H * .60;
function bossShadow(c, a = 1) { const w = BS() * 1.1, o = c.globalAlpha; c.globalAlpha = .7 * a; c.drawImage(hazeSpr([0, 0, 0]), BX() - w / 2, BY() + BS() * .46 - w * .13, w, w * .26); c.globalAlpha = o; }
/* ---- 外面：世界座標＝首頁原圖 780×1170 ---- */
function cam(c, x, y, s, shx = 0, shy = 0) { const d = V.dpr; c.setTransform(d * s, 0, 0, d * s, d * (V.W / 2 - x * s + shx), d * (V.H / 2 - y * s + shy)); }
const smin = () => V.W / IW;
const camBottom = s => IH - V.H / 2 / s; // 鏡頭最低只能到圖的底
const SKY0 = [5, 13, 46];
function skyUp(c, top, d) { vgrad(c, -400, top, IW + 800, -top + 2, [1, 3, 14], SKY0.map(v => v * d)); }
function stars(c, W, H, t, a, off = 0) { if (!ST.stars.length) { const R = mulberry(3); for (let i = 0; i < 90; i++) ST.stars.push([R(), R(), .5 + R() * R() * 2.4, R() * TAU, .5 + R() * 2]); } for (const [x, y, r, p, w] of ST.stars) { const k = a * (.55 + .45 * Math.sin(t * w + p)); if (r > 1.5) glow(c, [190, 220, 255], x * W, ((y * H + off) % H + H) % H, r * 3.4, k); else { c.fillStyle = `rgba(215,230,255,${k * .8})`; c.fillRect(x * W, ((y * H + off) % H + H) % H, r, r); } } }

const trace = (c, dx, a) => { if (a <= .01) return; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a); rows(c, IMG.traces, 440, 910, dx); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
/* ================= A 崩解 ================= */
const LT = (() => { let t = 3.85, g = .36; const a = []; for (let i = 0; i < 9; i++) { a.push(t); t += g; g *= .87; } return a; })(); // 每一層幾秒亮，越來越快
function drawA(c, t, dt, sh) {
  const P = ST.P, X = BX(), Y = BY(), S = BS(), cx = X + (CORE[0] - .5) * S, cy = Y + (CORE[1] - .5) * S;
  if (t < 3.45) {
    const HIT = 2.35, BOOM = 2.47, pre = seg(t, .2, HIT), z = 1 + .07 * eio(pre) - .05 * eo(seg(t, BOOM, BOOM + .4));
    hall(c, z, sh[0] * .5, sh[1] * .5, .18 + .34 * pre * (t < BOOM ? 1 : 0));
    if (t < BOOM) {
      const frz = t >= HIT, jit = frz ? 0 : pre * pre * 7, bx = rand(-1, 1) * jit, by = rand(-1, 1) * jit - 8 * ei(pre); bossShadow(c);
      glow(c, GOLD, cx, cy, S * (.3 + .5 * pre), .5 * pre);
      if (frz) { c.drawImage(PIC.white, X - S / 2, Y - S / 2 + by, S, S); glow(c, WHITE, cx, cy, S * .5, .9); }
      else {
        const ci = Math.floor((t - .35) / .115); c.drawImage(ci < 0 ? IMG.boss : PIC.crk[Math.min(17, ci)], X - S / 2 + bx, Y - S / 2 + by, S, S);
        glow(c, GOLD, cx + bx, cy + by, S * (.12 + .26 * pre), .55 + .45 * pre);
        for (let i = 0; i < 9; i++) { const s0 = [.35, .35, 1, 1, 1, 1.65, 1.65, 1.65, 1.65][i], k = eo(seg(t, s0, s0 + .5)); if (k > 0) ray(c, i % 3 ? GOLD : WHITE, cx + bx, cy + by, i * TAU / 9 + .3 + t * .22 * (i % 2 ? 1 : -1), S * (.55 + .5 * (i % 4) / 3) * k * (1 + .3 * pre), S * (.10 + .05 * (i % 3)), (.34 + .4 * pre) * k); }
      }
      for (const s of [.35, 1.0, 1.65]) at(s, () => { kick(4 + s * 3); burst(P, 14, { k: 'spark', col: [GOLD, WHITE], x: cx, y: cy, v0: 90, v1: 420, drag: 2.6, g: 300, l0: .3, l1: .8, r0: 1.4, r1: 3, layer: 1 }); });
      if (pre > .5 && Math.random() < .4) P.add({ k: 'glow', col: GOLD, x: cx + rand(-.4, .4) * S, y: cy + rand(0, .5) * S, vx: 0, vy: -rand(40, 130), life: rand(.4, .8), r: rand(3, 7), layer: 1 });
    }
    at(BOOM, () => {
      kick(26); P.clear();
      for (const q of PIC.shards) { const dx = q.x / 384 - CORE[0], dy = q.y / 384 - CORE[1], L = Math.hypot(dx, dy) || .1, v = rand(260, 760) * (1.15 - L * .6), near = Math.random() < .18; P.add({ k: 'img', im: q.s, x: X + (q.x / 384 - .5) * S, y: Y + (q.y / 384 - .5) * S, vx: dx / L * v + rand(-60, 60), vy: dy / L * v - rand(60, 240), g: 760, drag: .9, vr: rand(-9, 9), life: rand(.9, 1.5), r: S / 384, grow: near ? 1.5 : rand(-.35, .1), layer: 1 }); }
      burst(P, 52, { k: 'spark', col: [GOLD, WHITE, EMBER], x: cx, y: cy, v0: 260, v1: 1250, drag: 2.7, g: 260, l0: .35, l1: 1.15, r0: 2, r1: 5, len: 110, layer: 1 });
      burst(P, 16, { k: 'puff', col: [[120, 88, 74], [84, 66, 82]], x: cx, y: cy, dx: 40, dy: 40, v0: 40, v1: 230, drag: 1.8, g: -40, l0: .7, l1: 1.3, r0: S * .14, r1: S * .28, grow: 1, al: .7, fin: .1 });
      burst(P, 16, { k: 'glow', col: [EMBER, GOLD], x: cx, y: cy, dx: 70, dy: 80, v0: 20, v1: 200, drag: 2, l0: .25, l1: .7, r0: S * .12, r1: S * .3, grow: .5, al: .8, layer: 1 });
    });
    at(2.85, () => { kick(12); burst(P, 20, { k: 'spark', col: [GOLD, EMBER], x: cx + S * .16, y: cy + S * .2, v0: 120, v1: 700, drag: 2.6, g: 300, l0: .3, l1: .8, r0: 1.6, r1: 4, layer: 1 }); });
    P.draw(c, 0);
    if (t >= BOOM) { const k = seg(t, BOOM, BOOM + .8); if (k < .75) glow(c, GOLD, cx, cy, S * lerp(.7, 1.15, eo(k)), 1.1 * (1 - k)); glow(c, WHITE, cx, cy, S * lerp(.75, .2, k), 1 * Math.pow(1 - k, 2)); add(c, ringSpr(GOLD), cx, cy, S * 3.6 * eo5(k), S * 3.6 * eo5(k), .95 * Math.pow(1 - k, 1.5)); for (let i = 0; i < 12; i++) ray(c, i % 2 ? GOLD : EMBER, cx, cy, i * TAU / 12 + (i % 3) * .13, S * (1.2 + (i * 37 % 10) / 9) * eo(seg(t, BOOM, BOOM + .25)), S * .2, .75 * Math.pow(1 - k, 1.6)); const k2 = seg(t, 2.85, 3.4); if (k2 > 0) glow(c, EMBER, cx + S * .16, cy + S * .2, S * lerp(.3, .9, eo(k2)), .9 * (1 - k2)); }
    P.draw(c, 1);
    flash(t < BOOM ? 0 : Math.max(.92 * Math.pow(1 - seg(t, BOOM, BOOM + .42), 2), ei(seg(t, 2.98, 3.42))));
    return;
  }
  at(3.45, () => P.clear());
  // 外面：金字塔一層一層亮
  const S0 = smin(), zk = eio(seg(t, 3.45, 6.5)), z2 = eo(seg(t, 6.4, 7.7)), s = lerp(lerp(S0 * 2.0, S0 * 1.42, zk), S0 * 1.05, z2), n = LT.filter(q => t >= q).length;
  const fy = lerp(lerp(815, 590, zk), camBottom(s), z2), x = lerp(lerp(420, 432, zk), 390, z2), all = seg(t, 6.4, 6.75), lit = seg(t, 3.85, 6.4);
  cam(c, x, Math.min(fy, camBottom(s)), s, sh[0], sh[1]);
  skyUp(c, -1200, lerp(.5, 1, all)); rows(c, IMG.sky, 0, 905, 0, lerp(.5, 1, all), 828, -24);
  // 光柱（在金字塔後面往上衝）
  const bk = eo(seg(t, 6.4, 6.72)), ax = 429, ay = 432;
  const fat = 1 + 1.6 * Math.pow(1 - seg(t, 6.4, 7.0), 2); if (bk > 0) { const y1 = 925, h = y1 + 1150, my = y1 - h / 2, fl = 1 + .07 * Math.sin(t * 41) + .05 * Math.sin(t * 67); add(c, beamSpr(GOLD), ax, my, 330 * fat * fl, h, .5 * bk); add(c, beamSpr([255, 226, 160]), ax, my, 150 * fat * fl, h, .85 * bk); add(c, beamSpr(WHITE, .16), ax, my, 46 * fat, h, 1); } // 光柱在金字塔後面：底邊藏在塔後，不會切出一條平的邊
  const full = n >= 9 && t > LT[8] + .5; if (!full) rows(c, IMG.pyr_off, 424, n > 1 ? Math.ceil(Math.max(LV[n - 1].l, LV[n - 1].r)) : 930);
  if (full) rows(c, IMG.pyr, 424, 930); else for (let i = 0; i < n; i++) { const L = PIC.on[i], k = seg(t, LT[i], LT[i] + .14); c.globalAlpha = k; c.drawImage(L.s, 0, L.y0); c.globalAlpha = 1; }
  for (let i = 0; i < 9; i++) { // 每一層剛亮時：整層過亮＋一條橫的光往兩邊散
    const k = seg(t, LT[i], LT[i] + .5); if (k > 0 && k < 1) { const L = PIC.on[i], q = LV[i], yy = (LV[i].y + LV[i + 1].y) / 2; add(c, L.s, IW / 2, L.y0 + L.h / 2, IW, L.h, .85 * Math.pow(1 - k, 1.6)); const half = Math.max(60, (yy - 425) * .86); add(c, glowSpr(GOLD), 429 + (yy - 430) * .02, yy + 26, half * 3 * (.5 + .7 * eo(k)), 120, .85 * (1 - k)); }
    at(LT[i], () => { kick(3 + i * .55); const y = LV[i + 1].y + 30, h = (y - 425); for (const d of [-1, 1]) burst(P, 5, { k: 'spark', col: [GOLD, CYAN], x: 429 + d * h * (d < 0 ? .98 : 1.02), y: y, dx: 12, dy: 14, a0: d < 0 ? Math.PI * .95 : -Math.PI * .35, a1: d < 0 ? Math.PI * 1.35 : .05, v0: 90, v1: 420, drag: 2.2, g: 180, l0: .4, l1: .9, r0: 2.4, r1: 5, layer: 1 }); }, 'L' + i);
  }
  if (lit > 0) { const p = all ? .55 + .18 * Math.sin(t * 5) : .3 * seg(t, LT[8], 6.4); trace(c, 0, p); }
  // 尖頂蓄力 → 光柱
  const ch = seg(t, 6.05, 6.4); if (ch > 0 && t < 6.4) { glow(c, WHITE, ax, ay + 10, 40 + 90 * ch, ch); glow(c, GOLD, ax, ay + 10, 260 * (1.3 - ch), .9 * ch); for (let i = 0; i < 8; i++) { const q = (ch * 1.6 + i / 8) % 1; glow(c, GOLD, ax + Math.cos(i * 2.4) * 210 * (1 - q), ay + Math.sin(i * 2.4) * 170 * (1 - q), 13, ch * q); } }
  if (all > 0) add(c, hazeSpr([220, 170, 130]), ax, 330, 1000, 1150, .3 * all); // 柱子照亮四周：蓋在金字塔上面畫，才不會在交界留一條線
  if (bk > 0) { glow(c, WHITE, ax, ay + 4, 130 * fat, .95); glow(c, GOLD, ax, ay + 20, 330 * fat, .6);
    for (let i = 0; i < 4; i++) { const q = ((t - 6.4) * .75 + i / 4) % 1, w = 260 + 620 * q; if (t - 6.4 > i * .2) add(c, ringSpr(i % 2 ? CYAN : GOLD), ax, ay - 60 - 760 * q, w, w * .2, .7 * Math.sin(Math.PI * q)); }
    if (Math.random() < dt * 34) P.add({ k: 'glow', col: Math.random() < .5 ? GOLD : CYAN, x: ax + rand(-70, 70), y: ay - rand(-10, 60), vx: rand(-14, 14), vy: -rand(300, 760), life: rand(.7, 1.5), r: rand(5, 13), layer: 1 }); }
  at(6.4, () => { kick(22); burst(P, 40, { k: 'spark', col: [GOLD, WHITE, CYAN], x: ax, y: ay, a0: Math.PI * 1.02, a1: Math.PI * 1.98, v0: 200, v1: 1150, drag: 1.9, g: 420, l0: .6, l1: 1.5, r0: 3, r1: 7, len: 120, layer: 1 }); });
  // 前景：駭客看著，被照亮
  rows(c, IMG.fg, 770, IH, 0, lerp(.42, 1, Math.max(all, n / 9 * .55))); if (all > 0) add(c, glowSpr(GOLD), 470, 960, 900, 240, .3 * all);
  P.draw(c, 1);
  flash(Math.max(Math.pow(1 - seg(t, 3.45, 3.95), 2), .8 * Math.pow(1 - seg(t, 6.4, 6.85), 2) * (t >= 6.4 ? 1 : 0)));
}

/* ================= B 駭入成功 ================= */
const DOOR = [366, 846];
function codeLayers(c, t, a) { const S = PIC.sheet; if (!S) return; const sp = [190, 400]; for (let i = 0; i < 2; i++) { const q = S[i], y = (t * sp[i]) % q.H; c.globalAlpha = Math.min(1, a * [.75, 1][i]); c.drawImage(q.s, 0, y - q.H, V.W, q.H); c.drawImage(q.s, 0, y, V.W, q.H); } c.globalAlpha = 1; }
function drawB(c, t, dt, sh) {
  const P = ST.P, X = BX(), Y = BY(), S = BS();
  if (t < 2.55) {
    const sc = eio(seg(t, .45, 1.35)), fill = eo(seg(t, 1.1, 1.9)), push = ei(seg(t, 1.5, 2.55));
    if (fill < .97) { hall(c, 1 + .1 * push, sh[0], sh[1], .2 + .72 * Math.max(sc * .6, fill)); bossShadow(c, 1 - fill); } else { c.fillStyle = '#030b14'; c.fillRect(0, 0, V.W, V.H); }
    const x0 = X - S / 2 + (t < .45 ? rand(-1, 1) * 2 : 0), y0 = Y - S / 2, ySc = 1 - sc, im = IMG.boss, h = im.height; // 掃描線從腳刷到頭：下面變成程式碼
    if (ySc > 0) c.drawImage(im, 0, 0, im.width, h * ySc, x0, y0, S, S * ySc);
    if (sc > 0) { const code = PIC.code[Math.floor(t * 11) % 2], ch = code.height, a = 1 - ei(seg(t, 1.9, 2.5)) * .8; c.globalAlpha = a; c.drawImage(code, 0, ch * ySc, code.width, ch * sc, x0, y0 + S * ySc, S, S * sc); c.globalAlpha = 1; if (sc < 1) { const ly = y0 + S * ySc; add(c, glowSpr(CYAN), X, ly, S * 1.5, 90, 1); add(c, glowSpr(WHITE), X, ly, S * 1.25, 14, .95); } }
    at(.45, () => kick(5)); at(1.3, () => kick(7));
    codeLayers(c, t, fill * (.75 + .25 * push)); add(c, hazeSpr(CYAN), V.W / 2, V.H * .55, V.W * 2.4, V.H * 1.4, .12 * fill + .16 * push);
    if (t > .5 && t < 2.2) glitch(c, t, .6);
    if (t < .45) flash(0);
    return;
  }
  // 拉遠：整個畫面的程式碼其實是金字塔門裡的光
  const s1 = smin() * 1.05, s0 = 7 * V.W / 390, k = eio(seg(t, 2.55, 4.5)), s = s0 * Math.pow(s1 / s0, k), m = clamp((1 / s - 1 / s0) / (1 / s1 - 1 / s0)), fy = camBottom(s1), x = lerp(DOOR[0], 390, m), y = lerp(DOOR[1], fy, m), rev = seg(t, 2.6, 3.3), lit = seg(t, 4.0, 5.2);
  cam(c, x, y, s, sh[0], sh[1]);
  vgrad(c, -60, -900, IW + 120, 1220, [2, 6, 15], [5, 19, 39]); vgrad(c, -60, 320, IW + 120, 900, [5, 19, 39], [10, 54, 76]);
  if (s < 1.6) { cam(c, 390, fy, s1); stars(c, IW, 700, t, .8 * seg(t, 3.6, 4.4), -200); cam(c, x, y, s, sh[0], sh[1]); }
  glow(c, CYAN, 429, 700, 640, .35 * rev + .15 * lit);
  // 送往全世界的線
  const ak = eo(seg(t, 4.5, 5.6)); if (ak > 0) [[-60, 60], [40, -330], [260, -520], [610, -500], [760, -260], [850, 90]].forEach(([ex, ey], i) => {
    const mx = (429 + ex) / 2 + (ex - 429) * .06, my = Math.min(ey, 200) - 60, at = u => [(1 - u) * (1 - u) * 429 + 2 * u * (1 - u) * mx + u * u * ex, (1 - u) * (1 - u) * 432 + 2 * u * (1 - u) * my + u * u * ey], N = 16;
    for (let q = 0; q < N * ak; q++) { const p = at(q / N), n = at((q + 1) / N), L = Math.hypot(n[0] - p[0], n[1] - p[1]), an = Math.atan2(n[1] - p[1], n[0] - p[0]) + Math.PI / 2; add(c, beamSpr(CYAN), (p[0] + n[0]) / 2, (p[1] + n[1]) / 2, 15, L + 1, .8 * (1 - q / N), an); }
    const u = (t * .55 + i * .23) % 1; if (u < ak) glow(c, CYAN, ...at(u), 26, 1 - u * .6);
  });
  rows(c, IMG.pyr_line, 424, 922);
  if (t > 4.0) for (let i = 0; i < 9; i++) { const q = ((t - 4.0) / 1.25 - i * .085); if (q < 0) continue; const f = q % 1, a = Math.pow(Math.max(0, 1 - f * 2.6), 1.4); if (a > .02) { const L = PIC.ln[i]; add(c, L.s, IW / 2, L.y0 + L.h / 2, IW, L.h, a * (q < 1 ? 1 : .6)); } }
  if (lit > 0) { const f = ((t - 4.0) / 1.25) % 1, hit = Math.max(0, 1 - Math.abs(f - .78) * 5); glow(c, CYAN, 412, 484, 90 + 60 * hit, .5 * lit + .5 * hit); glow(c, WHITE, 429, 434, 70 + 60 * hit, .8 * lit); }
  // 門裡的程式碼畫面（一開始＝整個螢幕）
  { const pw = V.W / s0, ph = V.H / s0, px = DOOR[0] - pw / 2, py = DOOR[1] - ph / 2, d = V.dpr; c.save(); clipRect(c, px, py, pw, ph); const kx = s / s0; c.setTransform(d * kx, 0, 0, d * kx, d * ((px - x) * s + V.W / 2 + sh[0]), d * ((py - y) * s + V.H / 2 + sh[1])); c.fillStyle = 'rgba(2,14,24,.96)'; c.fillRect(0, 0, V.W, V.H); codeLayers(c, t, 1); add(c, hazeSpr(CYAN), V.W / 2, V.H * .6, V.W * 2, V.H * 1.3, .22 + .5 * k); c.restore(); }
  rows(c, IMG.fg_line, 770, IH);
  add(c, hazeSpr(CYAN), DOOR[0], DOOR[1] + 10, 260, 230, .5 * rev); add(c, glowSpr(CYAN), DOOR[0] + 20, 925, 620, 120, .35 * rev);
  // 大字
  const T1 = '管理員權限', T2 = '已取得', tn = Math.floor(seg(t, 5.3, 5.85) * T1.length + .001), b = $('big');
  if (t >= 5.3) { b.style.opacity = t > 8.15 ? 1 - seg(t, 8.15, 8.4) : 1; txt('.b1', T1.slice(0, tn) + (tn < 5 ? '▌' : '')); txt('.b2', t >= 6.05 ? T2 : ''); const egg = t >= 7.4 && t < 8.1; txt('.b3', t < 6.7 ? '' : egg ? '上一位管理員：駭客（登入時間：未來）' : '新管理員：駭客'); b.lastElementChild.classList.toggle('egg', egg); if (egg && t < 7.55) { scr(c); glitch(c, t, 1); } }
  at(6.05, () => { kick(13); b.classList.add('hit'); ST.ping = { x: V.W / 2, y: V.H * .28, t: 0, col: CYAN }; burst(P, 30, { k: 'spark', col: [CYAN, GOLD], x: V.W / 2, y: V.H * .27, dx: V.W * .35, dy: 20, v0: 100, v1: 520, drag: 2.4, g: 140, l0: .4, l1: 1, r0: 1.6, r1: 3.6, layer: 2 }); });
  at(7.4, () => kick(3));
  flash(0);
}
const bigOld = {}; function txt(sel, s) { if (bigOld[sel] !== s) { bigOld[sel] = s; $('big').querySelector(sel).textContent = s; } }
function glitch(c, t, a) { const R = mulberry(Math.floor(t * 18)); if (R() > .55 * a) return; const d = V.dpr; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const gr = c.grab ? c.grab() : null; for (let i = 0; i < 4; i++) { const y = Math.floor(R() * V.H * d), h = Math.floor((4 + R() * 26) * d), dx = Math.floor((R() - .5) * 40 * d); if (gr) c.strip(gr, y, h, dx); else c.drawImage(V.cv, 0, y, V.cv.width, h, dx, y, V.cv.width, h); } c.restore(); }

/* ================= C 升空 ================= */
function lift(t) { const k = Math.max(0, t - 3.3); return 34 * eo(seg(t, 3.3, 3.75)) + (k < .35 ? 0 : 215 * Math.pow(k - .35, 2.35)); }
function drawShip(c, x, y, s, rot, pow, t) { // x,y＝船身底邊中間（世界座標 404,890 對到這裡）
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.translate(-404, -890);
  if (pow > 0) { glow(c, CYAN, 404, 940, 300, .6 * pow); PIC.noz.forEach(([nx, ny, w], i) => { const f = pow * (1 + .1 * Math.sin(t * 47 + i * 2) + .07 * Math.sin(t * 83 + i)); add(c, PIC.flame.s, nx, ny + 34 + 230 * f, w * 2.3, 460 * f, .75); add(c, PIC.flame.s, nx, ny + 30 + 150 * f, w * 1.2, 300 * f, 1); glow(c, WHITE, nx, ny + 38, w * .75, .9 * pow); }); }
  c.drawImage(PIC.ship, -20, PIC.shipY); c.restore();
}
function drawC(c, t, dt, sh) {
  const P = ST.P, X = BX(), Y = BY(), S = BS();
  if (t < 1.2) { // 王斷電
    const off = seg(t, .1, .75), blink = t < .55 && Math.floor(t * 15) % 3 === 0 ? .5 : 0;
    const dk = Math.min(.8, .7 * off + blink); hall(c, 1, 0, 0, .15 + .85 * dk * .9); bossShadow(c); const tilt = .075 * eio(off), dn = 16 * eio(off);
    c.save(); c.translate(X, Y + S * .48); c.rotate(tilt); if (c.tint != null) c.tint = 1 - dk * .8; c.drawImage(IMG.boss, -S / 2, -S * .98 + dn, S, S); if (c.tint != null) c.tint = 1; c.restore();
 glow(c, CYAN, X + (CORE[0] - .5) * S + tilt * S * .4, Y + (CORE[1] - .5) * S + dn, S * .2 * (1 - off) + 14, .9 * (1 - off) + .1);
    say(t > .25 ? '重新開機中' + '…'.repeat(1 + Math.floor((t - .25) * 4) % 2) : '', 1);
    at(.1, () => kick(6));
    const cl = ei(seg(t, 1.0, 1.2)); if (cl > 0) { c.fillStyle = '#000'; const h = V.H / 2 * cl; c.fillRect(0, 0, V.W, h); c.fillRect(0, V.H - h, V.W, h); add(c, glowSpr(CYAN), V.W / 2, V.H / 2, V.W * 1.6, 60, cl); }
    flash(0); return;
  }
  say(''); at(1.2, () => P.clear());
  const S0 = smin(), L = lift(t), sp = seg(t, 6.35, 6.75), sEnd = S0 * 1.05, shipX = V.W / 2 + (404 - 392) * sEnd, shipY = V.H / 2 + (890 - 40 - (lerp(Math.min(760, camBottom(sEnd)), camBottom(sEnd) - 40, .5))) * sEnd; // 上升時船固定在螢幕上的位置
  if (sp < 1) {
    const q = seg(t, 1.6, 3.3), quake = q > 0 && t < 3.3 ? q * q : 0; if (quake) kick(1 + 9 * quake); else if (t > 3.3 && t < 6.4) kick(4.5 - 2 * seg(t, 4, 6));
    const z = eio(seg(t, 1.2, 3.2)), z2 = eio(seg(t, 3.3, 4.8)), s = lerp(lerp(S0 * 1.35, S0 * 1.2, z), S0 * 1.05, z2), base = Math.min(lerp(700, 760, z), camBottom(s)), follow = Math.max(0, L - 40) * seg(t, 3.7, 4.7), y = lerp(base, camBottom(s) - 40, z2 * .5) - follow, x = lerp(430, 392, z2);
    cam(c, x, y, s, sh[0], sh[1]);
    const top = y - V.H / 2 / s - 60, bot = y + V.H / 2 / s; { // 天空：越高越黑
      const alt = clamp(follow / 2600); const cA = [lerp(3, 0, alt), lerp(8, 1, alt), lerp(32, 6, alt)], sd = lerp(.5, 1, Math.max(quake * .5, t > 3.3 ? 1 - seg(L, 200, 1500) : 0)), cB = [lerp(5 * sd, 1, alt), lerp(13 * sd, 4, alt), lerp(46 * sd, 18, alt)]; if (top < 8) vgrad(c, -500, top, IW + 1000, Math.min(bot, 2) - top, cA, cB);
    }
    if (bot > 0) {  rows(c, IMG.sky, 0, 905, 0, lerp(.5, 1, Math.max(quake * .5, t > 3.3 ? 1 - seg(L, 200, 1500) : 0)), 828, -24); }
    if (follow > 100) { scr(c); stars(c, V.W, V.H, t, seg(follow, 200, 1400), follow * s * .10); cam(c, x, y, s, sh[0], sh[1]); }
    if (t > 3.3) glow(c, CYAN, 404, 900, 400, .7 * (1 - seg(L, 300, 1700)));
    // 雲（後面一層）
    const clouds = (front) => { for (let i = 0; i < 7; i++) { if ((i % 2 === 0) !== front) continue; const cy = -520 - i * 330, px = [40, 640, 250, 760, 90, 520, 330][i], im = PIC.cloud[i % 2], w = front ? 900 : 640; if (cy > y + V.H / s || cy < y - V.H / s) continue; c.globalAlpha = front ? .85 : .7; c.drawImage(im, px - w / 2, cy - w * .2, w, w * .41); c.globalAlpha = 1; } };
    clouds(false);
    if (t < 3.3) { // 還在地上
      const jx = rand(-1, 1) * 3 * quake; const qp = seg(q, 0, .7); if (qp < 1) rows(c, IMG.pyr_off, 424, 930, jx); if (qp > 0) { c.globalAlpha = qp; rows(c, IMG.pyr, 424, 930, jx); c.globalAlpha = 1; trace(c, jx, q * (.45 + .35 * Math.sin(t * 22))); }
      if (q > .3) { const a = seg(q, .3, 1); add(c, glowSpr(CYAN), 400, 900, 980, 170, .8 * a); add(c, glowSpr(WHITE), 400, 902, 760, 44, .6 * a * (.7 + .3 * Math.sin(t * 40))); }
      if (q > 0 && Math.random() < dt * (14 + 46 * q)) { const u = rand(0, 1), side = Math.random() < .5 ? -1 : 1; P.add({ k: 'puff', col: [206, 150, 84], x: 429 + side * u * 330, y: 440 + u * 310, vx: side * rand(10, 70), vy: rand(40, 160), g: 260, life: rand(.5, 1), r: rand(10, 26), grow: 1.1, al: .8, fin: .15 }); }
      if (q > .1 && Math.random() < dt * 24 * q) P.add({ k: 'puff', col: [196, 138, 78], x: rand(60, 760), y: rand(880, 905), vx: rand(-80, 80), vy: -rand(20, 120), drag: 1.2, life: rand(.7, 1.3), r: rand(30, 70), grow: .9, al: .75, fin: .2, layer: 1 });
    } else {
      const fall = Math.pow(t - 3.3, 2) * 520; if (fall < 330) { c.drawImage(PIC.shell, 0, 680 + fall); } // 外層的石頭（門、狗像）往下塌
      if (sp <= 0) drawShip(c, 404 + (t < 4 ? rand(-1, 1) * 3 : 0), 890 - L, 1, 0, eo(seg(t, 3.35, 3.8)) * (1 + .4 * seg(t, 4, 5.5)), t);
      if (t < 4.7 && Math.random() < dt * 24) { const d = Math.random() < .5 ? -1 : 1; P.add({ k: 'puff', col: [214, 160, 96], x: 404 + d * rand(0, 200), y: rand(880, 930), vx: d * rand(160, 620), vy: -rand(0, 90), drag: 1.6, life: rand(.7, 1.4), r: rand(46, 100), grow: 1, al: .8, fin: .12, layer: 1 }); }
    }
    at(3.3, () => { kick(24); burst(P, 20, { k: 'puff', col: [[218, 164, 98], [176, 118, 70]], x: 404, y: 850, dx: 330, dy: 50, a0: Math.PI, a1: TAU, v0: 60, v1: 420, drag: 1.5, g: 40, l0: .8, l1: 1.7, r0: 66, r1: 120, grow: .8, al: 1, fin: .06, layer: 1 }); burst(P, 34, { k: 'spark', col: [CYAN, GOLD, WHITE], x: 404, y: 880, dx: 300, a0: Math.PI * 1.05, a1: Math.PI * 1.95, v0: 200, v1: 900, drag: 1.8, g: 600, l0: .5, l1: 1.2, r0: 3, r1: 6, layer: 1 }); });
    if (bot > 840) { P.draw(c, 0); rows(c, IMG.fg, 770, IH, 0, lerp(.42, 1, Math.max(q * .5, t > 3.3 ? 1 - seg(L, 500, 1800) * .6 : 0))); if (t > 3.3) add(c, glowSpr(CYAN), 404, 930, 1000, 300, .55 * (1 - seg(L, 200, 1600))); if (bot > IH - 2) { c.fillStyle = '#1d1420'; c.fillRect(-500, IH - 2, IW + 1000, 300); } P.draw(c, 1); }
    clouds(true);
    // 往下掠過的光線
    if (t > 4.7) { scr(c); const a = seg(t, 4.7, 5.6) * (1 - sp); for (let i = 0; i < 14; i++) { const px = (i * 83 % 100) / 100 * V.W, v = 900 + (i * 47 % 60) * 16, py = (t * v + i * 170) % (V.H * 1.5) - V.H * .25; add(c, streakSpr([170, 220, 255]), px, py, 120 + (i % 4) * 40, 5, .5 * a, Math.PI / 2); } }
    const wv = seg(t, 5.35, 5.6) * (1 - seg(t, 5.75, 6.05)); if (wv > 0) { scr(c); for (const [px, py, r] of [[.2, .35, .8], [.8, .6, .9], [.5, .1, .8]]) { c.globalAlpha = .8 * wv; const R2 = V.W * r; c.drawImage(puffSpr([150, 186, 240]), px * V.W - R2, py * V.H - R2 + (t - 5.6) * 900, R2 * 2, R2 * 2); } c.globalAlpha = 1; }
  }
  if (sp > 0) { // 太空
    scr(c); const u = eo(seg(t, 6.35, 8.6)), dr = t - 6.35; c.globalAlpha = sp; c.drawImage(PIC.space, 0, 0, V.W, V.H); c.globalAlpha = 1; at(6.4, () => P.clear());
    stars(c, V.W, V.H, t, sp, dr * 7);
    const ew = V.W * lerp(3.4, 1.9, u), ey = V.H * lerp(.9, .74, u); c.globalAlpha = sp; c.drawImage(PIC.earth, V.W / 2 - ew / 2, ey - ew * .046, ew, ew * .46); c.globalAlpha = 1; add(c, glowSpr(CYAN), V.W / 2, ey, V.W * 1.7, 150, .4 * sp);
    const ss = lerp(sEnd, S0 * .6, u), px = lerp(shipX, V.W / 2, u) + Math.sin(dr * .7) * 5 * u, py = lerp(shipY, V.H * .56, u) + Math.sin(dr * 1.1) * 5 * u; add(c, hazeSpr(GOLD), px, py - 230 * ss, 1100 * ss, 900 * ss, .16 * sp);
    drawShip(c, px, py, ss, lerp(0, -.06, u), lerp(1.4, .5, u), t); c.globalAlpha = 1; const tw = Math.pow(Math.max(0, Math.sin((t - 7.0) * 1.6)), 8) * sp; glow(c, WHITE, px + 24 * ss, py - 456 * ss, 60 * tw + 4, tw); for (const a of [0, Math.PI]) ray(c, WHITE, px + 24 * ss, py - 456 * ss, a, 90 * tw, 12, tw);
  }
  flash(t >= 3.3 && t < 3.8 ? .55 * Math.pow(1 - seg(t, 3.3, 3.75), 2) : 0);
}

/* ================= 主迴圈 ================= */
const DRAW = { A: drawA, B: drawB, C: drawC };
function frame(dt) {
  if (!ST.ready) return;
  ST.prev = ST.t; ST.t += dt; const c = V.c, T = KINDS[ST.k].T, a = ST.shake, sh = a > .2 ? [rand(-1, 1) * a, rand(-1, 1) * a] : [0, 0]; ST.shake *= Math.exp(-7 * dt);
  if (hold && c.begin) c.begin(); scr(c); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; ST.P.step(dt);
  if (ST.still && c.still) { c.still(1 + .05 * (1 - Math.exp(-(ST.t - ST.still) * .12))); scr(c); if (ST.fin > FIN && Math.random() < dt * 5) ST.P.add({ k: 'glow', col: ST.k === 'B' ? CYAN : GOLD, x: rand(0, V.W), y: V.H * rand(.35, 1), vx: rand(-8, 8), vy: -rand(20, 60), life: rand(1.6, 3), r: rand(3, 8), al: .6, fin: .3, layer: 2 }); }
  else { DRAW[ST.k](c, ST.t, dt, ST.t >= T ? [0, 0] : sh); scr(c); if (ST.t >= T + .1 && c.grab) { c.grab(); ST.still = ST.t; } }
  if (ST.t >= T) { ST.fin = ST.t - T; finShow(ST.fin, false); if (ST.k !== 'B') say(''); flash(0); }
  if (ST.ping) { const q = ST.ping; q.t += dt; const k = q.t / .55; if (k >= 1) ST.ping = null; else { add(c, ringSpr(q.col), q.x, q.y, V.W * 2.6 * eo(k), V.W * 1.3 * eo(k), .8 * (1 - k)); glow(c, q.col, q.x, q.y, V.W * .8, .5 * (1 - k)); } }
  ST.P.draw(c, 2);
  if (ST.t >= T) { const f = $('fin').querySelector('.col'); f.style.transform = a > .4 ? `translate(${(sh[0] * .5).toFixed(1)}px,${(sh[1] * .5).toFixed(1)}px)` : ''; }
}
V.onfit = () => { if (!ST.ready) return; ST.still = 0; if (PIC.sheet && V.c.drop) PIC.sheet.forEach(q => V.c.drop(q.s)); PIC.sheet = [codeSheet(1, 12, 14, .7, .75), codeSheet(3, 18, 22, .45, 1)]; };
(async () => {
  const names = ['fg', 'pyr', 'pyr_off', 'pyr_line', 'fg_line', 'traces', 'sky'], m = { boss: 'img/b_machinegod.png', hall: 'img/A112.jpg' }; for (const n of names) m[n] = `pick77/${n}.webp`;
  await Promise.all([loadImgs(m), document.fonts.load('20px "P77 Title"', '主').catch(() => 0), document.fonts.load('20px "PHK Num"', '1').catch(() => 0)]);
  $('vW').textContent = typeof ITEMS !== 'undefined' && ITEMS.laser ? `${ITEMS.laser.name} 5 階` : '機械蜘蛛 5 階';
  hiTab = pickBar(Object.entries(KINDS).map(([k, v]) => [k, v.name]), play);
  prep(); initView($('cv')); ST.ready = true; V.onfit(); if (V.c.tex) for (const o of [...Object.values(IMG), ...Object.values(PIC).flat()]) { const im = o.s || o; if (im.width) V.c.tex(im); } // 圖先送進顯示卡，播到一半才不會頓
  startLoop(loopFrame);
  $('again').onclick = e => { e.stopPropagation(); play(ST.k); };
  document.body.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; skip(); });
  $('load').remove(); play(KINDS[location.hash.slice(1)] ? location.hash.slice(1) : 'A');
})();
const loopFrame = dt => { if (hold) return; const j = window.__pick.js, t0 = j && performance.now(); frame(dt); if (j) j.push([ST.t, performance.now() - t0]); };
window.__pick = { ST, V, KINDS, FIN, play, skip, to(t) { hold = true; while (ST.t < t) frame(1 / 60); if (V.c.flush) V.c.flush(); }, free() { hold = false; } }; // 檢查用：to(秒) 直接演到那一刻停住
