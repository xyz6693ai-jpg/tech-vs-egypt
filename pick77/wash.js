/* 工單77 二、奇點編譯洗盤動畫三款：A 由內往外停／B 一條一條停／C 先小後大
   盤面全部讀遊戲：TALENT_BOARD（js/talent.js 從 TALENT_ROWS 算的）、TALENT_RULES.litMax；換了排列這頁自動跟著換 */
'use strict';
const $id = id => document.getElementById(id);
const KINDS = {
  A: { name: '由內往外', spin: 3.3 }, // spin：最後一格停在第幾秒；之後 0.9 秒把 80 格點亮
  B: { name: '一條一條', spin: 3.6 },
  C: { name: '先小後大', spin: 3.7 },
};
const FILL = .85;
const CELLS = TALENT_BOARD.cells.filter(c => !c.added), IDX = new Map(CELLS.map((c, i) => [c.id, i])), N = CELLS.length, HUB = CELLS.findIndex(c => c.id === 'T000');
const LINES = TALENT_BOARD.lines.filter(l => IDX.has(l.a) && IDX.has(l.b)).map(l => ({ a: IDX.get(l.a), b: IDX.get(l.b), p: l.pcb }));
const RT = new Map(TALENT_BOARD.routes.map(r => [r.id, r]));
const colOf = c => c.combo ? TALENT_COLOR[c.combo[0]] : (RT.get(c.route) || {}).color || TALENT_COLOR[c.sector] || '#ffffff';
const COL = CELLS.map(c => hex(colOf(c))), BIG = CELLS.map(c => !!c.big), RMAX = Math.max(...CELLS.map(c => c.ring));
const XS = CELLS.map(c => c.px), YS = CELLS.map(c => c.py), BOX = { x0: Math.min(...XS), x1: Math.max(...XS), y0: Math.min(...YS), y1: Math.max(...YS) };
const NB = CELLS.map(c => c.nb.map(n => IDX.get(n)).filter(n => n != null));
const NEEDLIT = Math.min(TALENT_RULES.litMax, N - 1);

/* ---------- 圖示：全部排進一張大圖（一次貼完，手機才順） ---------- */
const AT = { cell: 96, cols: 16 }, RL = { w: 40, h: 36, k: 3, n: 0 }; let ATLAS, SP = {}; // RL：轉輪長圖（圖示直的排一條，轉的時候往上取）
function buildAtlas() {
  const names = [...new Set(CELLS.map(c => c.icon))], K = AT.cell, tot = names.length + 13, rn = names.length, H = Math.max(Math.ceil(tot / AT.cols) * K, (rn + 1) * RL.h + 4); ATLAS = mk(AT.cols * K + (RL.w + 4) * RL.k, H); const x = ATLAS.getContext('2d'); let n = 0;
  const slot = (key, fn) => { const sx = n % AT.cols * K, sy = Math.floor(n / AT.cols) * K; n++; x.save(); x.beginPath(); x.rect(sx, sy, K, K); x.clip(); x.translate(sx + K / 2, sy + K / 2); fn(K); x.restore(); SP[key] = [sx + .5, sy + .5, K - 1, K - 1]; };
  const hexP = r => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); };
  const im = IMG.A131, fr = K * .93;
  slot('frame', () => x.drawImage(im, -fr / 2, -fr / 2, fr, fr)); // 遊戲的六角晶片框
  slot('frameOff', () => { x.globalAlpha = .9; x.drawImage(im, -fr / 2, -fr / 2, fr, fr); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(9,16,30,.62)'; x.fillRect(-K / 2, -K / 2, K, K); });
  slot('frameBig', () => { x.drawImage(im, -fr / 2, -fr / 2, fr, fr); x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, -K / 2, 0, K / 2); g.addColorStop(0, 'rgba(255,232,140,.78)'); g.addColorStop(.5, 'rgba(255,190,50,.72)'); g.addColorStop(1, 'rgba(200,110,20,.8)'); x.fillStyle = g; x.fillRect(-K / 2, -K / 2, K, K); x.globalCompositeOperation = 'source-over'; hexP(fr * .325); x.fillStyle = '#1a1206'; x.fill(); });
  slot('spin', () => { x.globalAlpha = .9; x.drawImage(im, -fr / 2, -fr / 2, fr, fr); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(9,16,30,.62)'; x.fillRect(-K / 2, -K / 2, K, K); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .2; hexP(fr * .37); x.strokeStyle = rgba(CYAN, 1); x.lineWidth = 4; x.stroke(); });
  slot('ring', () => { for (const [w, a] of [[9, .22], [5.5, .5], [2.6, 1]]) { hexP(fr * .37); x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; x.stroke(); } });
  slot('mask', () => { hexP(fr * .33); const g = x.createLinearGradient(0, -K * .3, 0, K * .3); g.addColorStop(0, 'rgba(3,8,18,.95)'); g.addColorStop(.28, 'rgba(3,8,18,.05)'); g.addColorStop(.72, 'rgba(3,8,18,.05)'); g.addColorStop(1, 'rgba(3,8,18,.95)'); x.fillStyle = g; x.fill(); }); // 轉輪上下暗、中間亮
  slot('glow', () => x.drawImage(glowSpr(WHITE), -K / 2, -K / 2, K, K));
  slot('haze', () => x.drawImage(hazeSpr(WHITE), -K / 2, -K / 2, K, K));
  slot('q', () => { x.font = `${K * .5}px "P77 Title", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(120,150,190,.75)'; x.fillText('?', 0, 2); });
  slot('dot', () => { x.fillStyle = '#fff'; x.fillRect(-K / 2, -K / 2, K, K); });
  slot('lock', () => { const l = IMG.ic_lock; if (l) x.drawImage(l, -K * .46, -K * .46, K * .92, K * .92); });
  slot('lockRing', () => { for (const [w, a] of [[10, .25], [6, .6], [3, 1]]) { hexP(fr * .43); x.strokeStyle = `rgba(255,211,77,${a})`; x.lineWidth = w; x.stroke(); } });
  const ic = nm => { const q = IMG[nm]; if (!q) return; const m = K * .6 / Math.max(q.width, q.height), w = q.width * m, h = q.height * m; x.drawImage(q, -w / 2, -h / 2, w, h); };
  for (const nm of names) slot('i_' + nm, () => ic(nm));
  for (let k = 0; k < RL.k; k++) { // 三條順序不同的轉輪；頭尾同一張，接得起來；上下拖影
    const o = shuffle(names.slice()), x0 = AT.cols * K + 2 + k * (RL.w + 4); x.save(); x.beginPath(); x.rect(x0, 0, RL.w, H); x.clip(); x.globalAlpha = .24;
    for (let j = -1; j <= rn + 1; j++) { const q = IMG[o[(j + rn) % rn]]; if (!q) continue; const m = 38 / Math.max(q.width, q.height), w = q.width * m, h = q.height * m; for (let i = -2; i <= 2; i++) x.drawImage(q, x0 + (RL.w - w) / 2, (j + .5) * RL.h - h / 2 + i * 3.4, w, h); } x.restore(); }
  RL.n = rn; ISP = CELLS.map(c => inner(SP['i_' + c.icon])); SP.mask = inner(SP.mask); SP.ring = inner(SP.ring, RC);
}
const RC = .8; let ISP; // RC：發光框只取有東西的部分

/* ---------- 盤面狀態 ---------- */
const W = { k: 'A', t: 99, prev: 99, run: false, res: null, from: null, stop: new Float32Array(N), lock: new Set(), useLock: false, lit: new Float32Array(N).fill(1e9), order: [], P: new Parts(140), shake: 0, n: 0, routeAt: [], T: 0, litN: -1 };
const S0 = { s: 12, x: 0, y: 0 };
V.onfit = () => { const top = 62, bot = 190, w = V.W - 22, h = V.H - top - bot, s = Math.min(w / (BOX.x1 - BOX.x0 + 1.5), h / (BOX.y1 - BOX.y0 + 1.5)); S0.s = s; S0.cx = V.W / 2; S0.cy = top + h / 2; S0.mx = (BOX.x0 + BOX.x1) / 2; S0.my = (BOX.y0 + BOX.y1) / 2; const id = V.W + 'x' + V.H; if (id !== W.bk) { W.bk = id; bakeLines(); } };
// 線先畫成一張（暗的），亮的線另外貼
let LN = null; function bakeLines() {
  if (LN && V.c.drop) V.c.drop(LN.s); const k = Math.min(64, S0.s * 2.6), pad = 1, w = (BOX.x1 - BOX.x0 + pad * 2) * k, h = (BOX.y1 - BOX.y0 + pad * 2) * k, s = mk(w, h), x = s.getContext('2d'); x.scale(k, k); x.translate(pad - BOX.x0, pad - BOX.y0); x.globalAlpha = .24; x.drawImage(hazeSpr(CYAN), XS[HUB] - 13, YS[HUB] - 13, 26, 26); x.globalAlpha = 1; x.lineJoin = 'round'; x.lineCap = 'round';
  for (const [lw, col] of [[.2, 'rgba(2,6,14,.9)'], [.085, 'rgba(70,120,160,.5)']]) { x.beginPath(); for (const l of LINES) l.p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.lineWidth = lw; x.strokeStyle = col; x.stroke(); }
  LN = { s, x: BOX.x0 - pad, y: BOX.y0 - pad, w: w / k, h: h / k };
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function roll() { // 大小格混著洗：同一批天賦重新發到每一格；中心不動、鎖住的不動
  const old = W.res, out = old ? old.slice() : CELLS.map((_, i) => i), free = [], pool = []; for (let i = 0; i < N; i++) if (i !== HUB && !W.lock.has(i)) { free.push(i); pool.push(out[i]); } shuffle(pool); free.forEach((c, k) => { out[c] = pool[k]; }); return out;
}
function pickLit(res) { // 洗好就點滿：從中心一路連出去，先往大天賦那邊長
  const on = new Set([HUB]), ord = [], dist = CELLS.map(() => 99), q = []; for (let i = 0; i < N; i++) if (BIG[res[i]]) { dist[i] = 0; q.push(i); } for (let h = 0; h < q.length; h++) for (const n of NB[q[h]]) if (dist[n] > dist[q[h]] + 1) { dist[n] = dist[q[h]] + 1; q.push(n); }
  while (ord.length < NEEDLIT) { let best = -1, bs = 1e9; for (const a of on) for (const n of NB[a]) if (!on.has(n)) { const v = dist[n] * 1.2 + CELLS[n].ring * .55 + (n * 7919 % 13) * .02; if (v < bs) { bs = v; best = n; } } if (best < 0) break; on.add(best); ord.push(best); } return ord;
}
function setLock(on) { W.useLock = on; W.lock.clear(); if (on) { const c = CELLS.map((_, i) => i).filter(i => i !== HUB && CELLS[i].ring >= 1), big = W.res ? c.filter(i => BIG[W.res[i]]) : c; W.lock.add(big[Math.floor(Math.random() * big.length)]); while (W.lock.size < Math.min(3, c.length)) W.lock.add(c[Math.floor(Math.random() * c.length)]); } $id('lk').textContent = `鎖定 3 格：${on ? '開' : '關'}`; $id('lk').classList.toggle('on', on); }

/* ---------- 每一款：哪一格第幾秒停 ---------- */
function plan(k) {
  const res = W.res, st = W.stop, end = KINDS[k].spin; W.routeAt = []; W.bigs = [];
  const free = CELLS.map((_, i) => i).filter(i => i !== HUB && !W.lock.has(i)); st.fill(-1);
  if (k === 'A') { // 由內往外：一圈一圈；最外圈的大天賦最後一顆一顆停
    const last = shuffle(free.filter(i => CELLS[i].ring === RMAX && BIG[res[i]])), t0 = .55, t1 = last.length ? 2.35 : end;
    for (const i of free) { const r = CELLS[i].ring; st[i] = t0 + (t1 - t0) * Math.pow((r - 1) / Math.max(1, RMAX - 1), .85) + (Math.atan2(YS[i], XS[i]) / TAU + .5) * .22; }
    last.sort((a, b) => Math.atan2(YS[a], XS[a]) - Math.atan2(YS[b], XS[b])); last.forEach((i, q) => { st[i] = last.length === 1 ? end : lerp(2.75, end, q / (last.length - 1)); });
  } else if (k === 'B') { // 一條一條：照位置的路線，繞一圈
    const rs = new Map(); for (const i of free) { const r = CELLS[i].route; if (!rs.has(r)) rs.set(r, []); rs.get(r).push(i); }
    const list = [...rs.entries()].map(([id, c]) => ({ id, c, a: Math.atan2(c.reduce((s, i) => s + YS[i], 0), c.reduce((s, i) => s + XS[i], 0)), d: Math.min(...c.map(i => CELLS[i].ring)) })).sort((a, b) => (a.id === 'hub' ? -1 : b.id === 'hub' ? 1 : a.id === 'combo' ? 1 : b.id === 'combo' ? -1 : a.a - b.a));
    const t0 = .45, step = (end - t0) / list.length; list.forEach((L, q) => { const s = t0 + step * q; L.c.sort((a, b) => Math.hypot(XS[a], YS[a]) - Math.hypot(XS[b], YS[b])); L.c.forEach((i, j) => { st[i] = s + step * (.15 + .85 * (j + 1) / L.c.length); }); W.routeAt.push({ t: s + step, s, id: L.id, col: hex((RT.get(L.id) || {}).color || '#ffffff'), cells: L.c, name: (RT.get(L.id) || {}).name || '' }); });
  } else { // 先小後大：小的很快停好，大的留到最後一格一格翻開
    const big = shuffle(free.filter(i => BIG[res[i]])), sm = free.filter(i => !BIG[res[i]]); for (const i of sm) st[i] = .4 + .75 * Math.random();
    big.sort((a, b) => CELLS[a].ring - CELLS[b].ring); big.forEach((i, q) => { st[i] = lerp(1.45, end, Math.pow((q + 1) / big.length, .92)); });
  }
  W.bigs = free.filter(i => BIG[res[i]]).sort((a, b) => st[a] - st[b]);
}
function wash() { // 按「洗盤」：還在轉也可以直接再按，馬上從頭洗一次
  W.n++; W.from = W.res; W.res = roll(); plan(W.k); W.order = pickLit(W.res); W.lit.fill(1e9); const e = KINDS[W.k].spin + .12; W.order.forEach((i, q) => { W.lit[i] = e + FILL * Math.pow(q / W.order.length, .8); }); W.lit[HUB] = e - .05; W.T = e + FILL + .2;
  W.t = W.prev = 0; W.run = true; W.P.clear(); W.shake = 0; W.hit = 0; $id('res').classList.remove('on'); W.litN = -1; document.body.classList.add('play');
}
function finish() { if (!W.run) return; W.t = W.T; W.prev = W.t; W.P.clear(); W.shake = 3; done(); } // 點一下直接看結果
function done() { W.run = false; document.body.classList.remove('play'); const b = W.order.filter(i => BIG[W.res[i]]).length; $id('res').innerHTML = `點滿 <b>${W.order.length}</b> 格，其中大天賦 <b>${b}</b> 格`; $id('res').classList.add('on'); }

/* ---------- 畫 ---------- */
function spr(c, s, x, y, w, col, a, lit) { // 貼一格圖：col 上色、lit＝疊亮
  if (a <= .004) return;
  if (c.quad) { const A = clamp(a) * 255 | 0, r = col ? col[0] * A / 255 | 0 : A, g = col ? col[1] * A / 255 | 0 : A, b = col ? col[2] * A / 255 | 0 : A, k = ((lit ? 0 : A) << 24 | b << 16 | g << 8 | r) >>> 0; c.quad(c.tex(ATLAS), s[0], s[1], s[2], s[3], x - w / 2, y - w / 2, w, w, k, k); return; }
  c.globalAlpha = Math.min(1, a); c.globalCompositeOperation = lit ? 'lighter' : 'source-over'; c.drawImage(col ? tinted(col) : ATLAS, s[0], s[1], s[2], s[3], x - w / 2, y - w / 2, w, w); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
const tinted = col => cached('t' + col, () => { const s = mk(ATLAS.width, ATLAS.height), x = s.getContext('2d'); x.drawImage(ATLAS, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = rgba(col, 1); x.fillRect(0, 0, s.width, s.height); return s; });
const inner = (s, f = .64) => [s[0] + s[2] * (1 - f) / 2, s[1] + s[3] * (1 - f) / 2, s[2] * f, s[3] * f]; // 只取中間那塊（外圍是空的，不要白畫）
function reel(c, k, ph, x, y, w, a) { // 轉輪：整條往下捲，窗口只有格子中間那段
  if (a <= .004) return; const sx = AT.cols * AT.cell + 2 + k * (RL.w + 4), sy = (RL.n - ph % RL.n) * RL.h, W0 = w * .62, H0 = w * .56; if (c.quad) { const A = clamp(a) * 255 | 0, q = (A << 24 | A << 16 | A << 8 | A) >>> 0; c.quad(c.tex(ATLAS), sx + .5, sy, RL.w - 1, RL.h, x - W0 / 2, y - H0 / 2, W0, H0, q, q); } else { c.globalAlpha = a; c.drawImage(ATLAS, sx, sy, RL.w, RL.h, x - W0 / 2, y - H0 / 2, W0, H0); c.globalAlpha = 1; } }
function bezel(c) { vgrad(c, 0, 0, V.W, V.H * .5, [5, 9, 22], [8, 22, 42]); vgrad(c, 0, V.H * .5, V.W, V.H * .5, [8, 22, 42], [4, 8, 18]); }
function frame(dt) {
  const c = V.c, t = W.t += dt, pv = W.prev, st = W.stop, res = W.res, P = W.P, k = W.k, run = W.run, end = KINDS[k].spin; W.prev = t;
  // 鏡頭：A 從中心拉遠；B 稍微靠向正在停的那條；C 大天賦翻開時輕推
  let z = 1, fx = S0.mx, fy = S0.my; if (run) { if (k === 'A') { const q = eio(seg(t, .3, 2.35)); z = lerp(2.5, 1, q); if (t < .3) z = lerp(1, 2.5, eio(seg(t, 0, .3))); const m = clamp((z - 1) / 1.5); fx = lerp(S0.mx, 0, m); fy = lerp(S0.my, 0, m); }
    else if (k === 'B') { const q = seg(t, .1, .5) * (1 - eio(seg(t, end - .15, end + .25))); const cur = W.routeAt.find(r => t < r.t); if (cur) { const mx = cur.cells.reduce((s, i) => s + XS[i], 0) / cur.cells.length, my = cur.cells.reduce((s, i) => s + YS[i], 0) / cur.cells.length; W.fx = lerp(W.fx || 0, mx, 1 - Math.exp(-9 * dt)); W.fy = lerp(W.fy || 0, my, 1 - Math.exp(-9 * dt)); } z = 1 + .28 * q; fx = lerp(S0.mx, W.fx || 0, q * .5); fy = lerp(S0.my, W.fy || 0, q * .5); }
    else z = 1 + .06 * Math.sin(Math.PI * seg(t, 1.3, end + .2)); }
  z *= 1 + .05 * Math.max(0, 1 - Math.abs(t - W.T + .1) * 4) * (run ? 1 : 0);
  W.shake *= Math.exp(-8 * dt); const sh = W.shake > .2 ? W.shake : 0, u = S0.s * z, ox = S0.cx - fx * u + rand(-1, 1) * sh, oy = S0.cy - fy * u + rand(-1, 1) * sh; P.step(dt);
  scr(c); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; bezel(c);
  const X = i => ox + XS[i] * u, Y = i => oy + YS[i] * u, spinA = run ? seg(t, 0, .25) * (1 - seg(t, end, end + .3)) : 0;
  const hz = run ? .3 * Math.max(0, 1 - Math.abs(t - end - .1) * 4) : 0; if (hz > 0) add(c, hazeSpr(CYAN), X(HUB), Y(HUB), u * 22, u * 22, hz); // 平常的中心光已經烘在線路圖裡
  c.drawImage(LN.s, ox + LN.x * u, oy + LN.y * u, LN.w * u, LN.h * u);
  // 亮的線：兩頭都點亮就通電（顏色照外面那格）
  if (res) for (const l of LINES) { const la = W.lit[l.a], lb = W.lit[l.b], tm = Math.max(la, lb); if (tm > 1e8 || t < tm) continue; const o = la > lb ? l.a : l.b, col = o === HUB ? CYAN : COL[res[o]], f = Math.exp(-(t - tm) * 5); wire(c, l.p, ox, oy, u, col, .62 + .38 * f, .15 + .16 * f); }
  if (k === 'B' && run) for (const r of W.routeAt) { const q = t - r.t; if (q < -.0 || t > end + .5) continue; const a = (1 - seg(t, end, end + .5)) * (.55 + .45 * Math.exp(-q * 4)); for (const l of LINES) if (CELLS[l.a].route === r.id && CELLS[l.b].route === r.id) wire(c, l.p, ox, oy, u, r.col, a * .8, .2 + .2 * Math.exp(-q * 5)); } // 停好的路線亮起自己的顏色
  // 格子
  const now = t * 1; const SZ = u * 1.62, m = 30;
  for (let i = 0; i < N; i++) {
    const x = X(i), y = Y(i); if (x < -m || y < -m || x > V.W + m || y > V.H + m) continue;
    if (i === HUB) { const a = res && t >= W.lit[HUB] ? 1 : .55 + .2 * Math.sin(now * 5) * spinA; spr(c, SP.haze, x, y, SZ * 3.4, CYAN, .7 * a, 1); spr(c, SP.frame, x, y, SZ * 1.25, null, 1); spr(c, ISP[HUB], x, y, SZ * 1.4 * .64, null, 1); spr(c, SP.ring, x, y, SZ * 1.3 * RC, CYAN, a, 1); continue; }
    if (!res) { spr(c, SP.frameOff, x, y, SZ, null, 1); spr(c, SP.q, x, y, SZ, null, .8); continue; } // 還沒洗過：空白
    const lk = W.lock.has(i), stopT = st[i], spinning = run && !lk && t < stopT, id = res[i], big = BIG[id], col = COL[id];
    if (spinning) { // 拉霸機：圖示往下捲，越接近停越慢
      const left = stopT - t, v = left > .42 ? 1 : lerp(.25, 1, left / .42), w = SZ, ph = (t * 13 + i * 3.71 + (left < .42 ? (1 - left / .42) * .8 : 0)) * v, a = seg(t, 0, .12);
      spr(c, SP.spin, x, y, w, null, 1); reel(c, i % RL.k, ph, x, y, w, a); if (u > 20) spr(c, SP.mask, x, y, w * .64, null, 1); // 格子小的時候上下明暗看不出來，不畫
      if ((i * 5 + Math.floor(t * 18)) % 7 === 0) spr(c, SP.ring, x, y, w * RC, WHITE, .55, 1); continue;
    }
    // 停好的
    const q = run && !lk ? t - stopT : 9, pop = q < .3 ? 1 + (big ? .75 : .32) * Math.pow(1 - q / .3, 2) : 1, sz = SZ * (big ? 1.22 : 1) * pop, litT = W.lit[i], lit = t >= litT, lq = lit ? t - litT : 9, done_ = !run || t > end + .1, dim = lit ? 1 : done_ ? .5 : .82;
    if (lit) spr(c, SP.haze, x, y, sz * (big ? 1.9 : 1.6) * (1 + .6 * Math.exp(-lq * 7)), col, (big ? .3 : .34) + .6 * Math.exp(-lq * 6), 1); else if (big) spr(c, SP.haze, x, y, sz * 1.8, GOLD, .22, 1);
    if (big && lit) spr(c, SP.haze, x, y, sz * 1.9, GOLD, .38 + .1 * Math.sin(now * 3 + i), 1);
    spr(c, big ? SP.frameBig : lit ? SP.frame : SP.frameOff, x, y, sz, null, 1); spr(c, ISP[id], x, y, sz * 1.12 * .64, null, dim); spr(c, SP.ring, x, y, sz * (big ? 1.02 : 1) * RC, big ? [255, 226, 130] : col, lit ? 1 : big ? .75 : .42, 1);
    if (q < .28) { spr(c, SP.glow, x, y, sz * (big ? 3.4 : 1.7) * (1.2 - q), big ? [255, 214, 110] : [150, 245, 255], (big ? 1 : .75) * Math.pow(1 - q / .28, 1.4), 1); }
    if (lk) { spr(c, SP.lockRing, x, y, sz * 1.18, null, 1); if (run) spr(c, SP.haze, x, y, sz * 2.2, GOLD, .3 + .12 * Math.sin(now * 8), 1); spr(c, SP.lock, x + sz * .34, y - sz * .34, sz * .62, null, 1); }
  }
  // 洗到大天賦：一道金色光柱往上＋火花（小格沒有）
  if (run) { const FX = []; for (const i of W.bigs) { const q = t - st[i]; if (q < 0) break; if (q > .75) continue; const x = X(i), y = Y(i), a = Math.pow(1 - q / .75, 1.5), h = V.H * .34 * eo(clamp(q / .16)), wd = u * (k === 'C' ? 3.4 : 2.6) * (1 - .5 * q); const rr = u * 9 * eo(q / .75); FX.push([x, y, wd, h, a, u * 7 * (1 - .4 * q), rr]); if (pv < st[i]) { W.shake = Math.max(W.shake, k === 'C' ? 4 : 2.4); burst(P, k === 'C' ? 7 : 5, { k: 'spark', col: [GOLD, WHITE], x, y, v0: 60, v1: 330, drag: 2.6, g: 260, l0: .3, l1: .75, r0: 1.3, r1: 2.8, len: 40 }); } }
    for (const f of FX) beamUp(c, f[0], f[1], f[2], f[3], f[4]); for (const f of FX) add(c, glowSpr(GOLD), f[0], f[1], f[5], u * 2.4, f[4]); for (const f of FX) add(c, ringSpr(GOLD), f[0], f[1], f[6], f[6], .7 * f[4]); // 同一種光一起畫，少換貼圖
    for (const r of W.routeAt) if (pv < r.t && t >= r.t) W.shake = Math.max(W.shake, 2.5);
    if (pv < end + .1 && t >= end + .1) { W.shake = 6; }
    const fin = seg(t, W.T - .28, W.T + .1); if (fin > 0) { add(c, ringSpr(CYAN), S0.cx, S0.cy, V.W * 2.4 * eo(fin), V.W * 2.4 * eo(fin), .9 * (1 - fin)); add(c, hazeSpr(CYAN), S0.cx, S0.cy, V.W * 1.6, V.W * 1.6, .5 * (1 - fin)); } }
  P.draw(c, 0);
  if (k === 'B' && run) { const cur = W.routeAt.find(r => t < r.t); label(cur ? cur.name : '', cur && cur.col); } else label('');
  const n = !res ? 0 : W.order.reduce((s, i) => s + (t >= W.lit[i] ? 1 : 0), 0); if (n !== W.litN) { W.litN = n; $id('nLit').textContent = `${n}／${NEEDLIT}`; }
  if (run && t >= W.T) done();
}
let lbOld = null; function label(s, col) { if (s === lbOld) return; lbOld = s; $id('nBig').innerHTML = s ? `<span style="color:rgb(${col})">${s}</span> 編譯中` : '&nbsp;'; }
function beamUp(c, x, y, w, h, a) { const b = cached('bu', () => { const s = mk(64, 128), g = s.getContext('2d'), d = g.createImageData(64, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const v = 1 - j / 127, q = Math.max(0, 1 - Math.abs(i - 31.5) / 31.5), al = Math.pow(q, 2) * Math.pow(1 - v, 1.3), hot = Math.pow(q, 5) * .9, o = (j * 64 + i) * 4; d.data[o] = 255; d.data[o + 1] = lerp(200, 255, hot); d.data[o + 2] = lerp(80, 240, hot); d.data[o + 3] = al * 255; } g.putImageData(d, 0, 0); return s; }); add(c, b, x, y - h / 2, w, h, a); }
function wire(c, p, ox, oy, u, col, a, w) { for (let i = 0; i + 1 < p.length; i++) { const x0 = ox + p[i][0] * u, y0 = oy + p[i][1] * u, x1 = ox + p[i + 1][0] * u, y1 = oy + p[i + 1][1] * u, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < .5) continue;
  if (c.quad) { const s = SP.glow, hw = Math.max(1.6, u * w), nx = -dy / L * hw, ny = dx / L * hw; line(c, s, x0 - dx / L * hw * .3, y0 - dy / L * hw * .3, x1 + dx / L * hw * .3, y1 + dy / L * hw * .3, nx, ny, col, a); }
  else { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (const [m, al] of [[1.6, .25], [.6, 1]]) { c.strokeStyle = rgba(col, a * al); c.lineWidth = Math.max(1, u * w * m); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.restore(); } } }
function line(c, s, x0, y0, x1, y1, nx, ny, col, a) { // 一段發光的線：只取光點中間那一直條，左右方向淡掉
  const D = V.dpr, m = c.m; c.m = [(x1 - x0) * D, (y1 - y0) * D, nx * 2 * D, ny * 2 * D, x0 * D, y0 * D]; const A = clamp(a) * 255, k = ((col[2] * A / 255 | 0) << 16 | (col[1] * A / 255 | 0) << 8 | (col[0] * A / 255 | 0)) >>> 0; c.quad(c.tex(ATLAS), s[0] + s[2] / 2, s[1], .01, s[3], 0, -.5, 1, 1, k, k); c.m = m;
}

/* ---------- 開始 ---------- */
let hold = false; const loopFrame = dt => { if (hold) return; const j = window.__pick.js, t0 = j && performance.now(); frame(dt); if (j) j.push([W.t, performance.now() - t0]); };
(async () => {
  const m = { A131: 'img/A131.webp', ic_lock: 'img/ic_lock.png' }; for (const n of new Set(CELLS.map(c => c.icon))) m[n] = `img/${n}.png`;
  await Promise.all([loadImgs(m), document.fonts.load('20px "P77 Title"', '洗').catch(() => 0), document.fonts.load('20px "PHK Num"', '1').catch(() => 0)]);
  buildAtlas(); initView($id('cv')); const h = pickBar(Object.entries(KINDS).map(([k, v]) => [k, v.name]), k => pick(k));
  const pick = k => { W.k = k; h(k); const u = new URL(location.href); u.hash = k; history.replaceState(null, '', u); wash(); };
  $id('go').onclick = e => { e.stopPropagation(); wash(); }; $id('lk').onclick = e => { e.stopPropagation(); setLock(!W.useLock); if (W.res) wash(); };
  document.body.addEventListener('pointerdown', e => { if (!e.target.closest('button')) finish(); });
  W.k = KINDS[location.hash.slice(1)] ? location.hash.slice(1) : 'A'; h(W.k); startLoop(loopFrame); $id('load').remove(); W.ready = true; if (!location.search.includes('blank')) setTimeout(() => { if (!W.n) wash(); }, 700); // 先看一眼空白盤，0.7 秒後自動洗第一次
})();
window.__pick = { W, V, KINDS, CELLS, BIG, COL, wash, finish, setLock, to(t) { hold = true; while (W.t < t) { if (V.c.begin) V.c.begin(); frame(1 / 60); } if (V.c.flush) V.c.flush(); }, free() { hold = false; } };
