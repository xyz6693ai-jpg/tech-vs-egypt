/* 《金字塔駭客》工單22：編譯系統、編譯邊、同頻（屬性系統改版）
   - 數字、名字都在 js/balance.js：COMPILE（編譯邊機率、主屬性倍率、非編譯邊純傷害、名字）、SYNC（同頻分階）、FROST_SLOW
   - 武器本身全部無屬性；點了天賦「編譯系統」後，商店刷出的武器有機率在外框帶一段「編譯邊」
   - 屬性遺物貼在同色的編譯邊上＝主屬性（全額、出特效）；其他貼在旁邊的屬性遺物只加純傷害（工單23，副屬性拿掉）
   - 同頻：主屬性一樣的武器，所佔格數加起來分階加傷
   放在 talent.js 後面、game.js 前面載入 */
'use strict';

const EDGE_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 上、右、下、左（順時針轉一次＝方向 +1）
function compileOn() { return tal('compile') > 0; }

/* ---------------- 編譯邊：資料 ---------------- */
// 一件道具（沒轉的形狀）所有朝外的邊：{ cell: 第幾格（ITEMS[id].cells 的順序）, dir }
function outerEdges(id) {
  const cells = ITEMS[id].cells, set = new Set(cells.map(p => p.join(',')));
  const out = [];
  cells.forEach(([x, y], i) => EDGE_DIRS.forEach(([dx, dy], dir) => { if (!set.has(`${x + dx},${y + dy}`)) out.push({ cell: i, dir }); }));
  return out;
}
// 五色的機率權重：基本一樣，「X色編譯加速」×2.5；被 CTL 封鎖的屬性不出（那色遺物不會出現，編譯邊沒用）
function edgeColorW(el) { return tal(`banElem_${el}`) ? 0 : (COMPILE.colorW[el] || 0) * (tal(`edgeBias_${el}`) || 1); }
function edgeChance(el) { const tot = ELEM_KEYS.reduce((a, k) => a + edgeColorW(k), 0); return tot ? COMPILE.chance * edgeColorW(el) / tot : 0; }
// 商店刷出武器時抽編譯邊（沒點編譯系統就沒有）
function rollEdge(id) {
  if (ITEMS[id].kind !== 'atk' || !compileOn() || Math.random() >= COMPILE.chance) return null;
  const ws = ELEM_KEYS.map(edgeColorW), tot = ws.reduce((a, b) => a + b, 0);
  if (!tot) return null;
  let r = Math.random() * tot, el = ELEM_KEYS[ELEM_KEYS.length - 1];
  for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r < 0) { el = ELEM_KEYS[i]; break; } }
  const es = outerEdges(id), e = es[Math.floor(Math.random() * es.length)];
  return { cell: e.cell, dir: e.dir, el: ITEMS[id].born || el }; // 工單33：天生屬性的武器，編譯邊一定是自己的顏色（只能加強、不能改）
}
// 存檔讀回來：檢查編譯邊合不合法（不合法就當沒有）
function cleanEdge(id, e) {
  if (!e || !ITEMS[id] || ITEMS[id].kind !== 'atk' || !ELEMS[e.el]) return null;
  return outerEdges(id).some(o => o.cell === e.cell && o.dir === e.dir) ? { cell: e.cell, dir: e.dir, el: ITEMS[id].born || e.el } : null;
}
// 合成：留下來的那件（被疊上去的）有編譯邊就用它的；沒有才用另一件的
// 工單60 C3：合成時兩把都有編譯邊、而且位置或顏色不一樣 → 跳出選邊（背景變暗、武器放大在中間、兩條邊一起閃，點一條留下）
//  同一邊同顏色、或只有一把有邊：直接合，不問。天生屬性武器兩條都是天生色，只有位置不同才問。選好之前不能開打。
//  ask=false（AI 自動合成）：照舊留原本那條
function mergeEdge(keep, other, ask = true) {
  if (!keep || !other || !other.edge) return;
  const b = Object.assign({}, other.edge, ITEMS[keep.id].born ? { el: ITEMS[keep.id].born } : {});
  if (!keep.edge) { keep.edge = b; return; }
  const a = keep.edge;
  if (a.cell === b.cell && a.dir === b.dir && a.el === b.el) return;
  if (!ask || typeof document === 'undefined') return;
  G.edgePick = { uid: keep.uid, opts: [Object.assign({}, a), b], t0: performance.now() };
  showEdgePick();
}
const EDGE_PICK = { dim: 0.68, zoomT: 0.3, blinkHz: 0.7, maxU: 110, fitW: 0.5, fitH: 0.42, label: 18, title: 24 };
let edgePickEl = null, edgePickZones = [];
function showEdgePick() {
  if (!G.edgePick) return;
  if (!edgePickEl) {
    edgePickEl = document.createElement('div'); edgePickEl.id = 'edgePick'; edgePickEl.className = 'overlay edge-pick';
    edgePickEl.innerHTML = '<canvas></canvas>';
    $('stage').appendChild(edgePickEl);
    edgePickEl.addEventListener('pointerdown', ev => {
      const cv = edgePickEl.firstChild, r = cv.getBoundingClientRect(), k = $('stage').clientWidth / r.width; // 換成舞台座標（點）
      const px = (ev.clientX - r.left) * k, py = (ev.clientY - r.top) * k;
      let best = null, bd = 1e9;
      for (const z of edgePickZones) { const d = segDist(px, py, z.p); if (d < z.pad && d < bd) { bd = d; best = z; } }
      if (best) edgePickChoose(best.i); else toast('點在發光的那條邊上');
    });
  }
  edgePickEl.classList.remove('hidden');
  requestAnimationFrame(drawEdgePick);
}
function edgePickChoose(i) {
  const P = G.edgePick; if (!P) return;
  const w = G.items.find(o => o.uid === P.uid) || (G.reserve || []).find(o => o && o.uid === P.uid);
  if (w) w.edge = P.opts[i];
  G.edgePick = null; edgePickZones = [];
  if (edgePickEl) edgePickEl.classList.add('hidden');
  toast(`留下${ELEMS[P.opts[i].el].name}${COMPILE.names.edge}`);
  if (typeof renderUI === 'function') renderUI();
}
function segDist(px, py, [x1, y1, x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
// 一格某一邊（框裡面）的線段，f0～f1 是沿著那一邊的比例
function edgePts(L, x, y, u, f0 = 0.05, f1 = 0.95) {
  const ins = u * EDGE_GLOW.inset, cx = x + L.x * u, cy = y + L.y * u, a = u * f0, b = u * f1;
  return [[cx + a, cy + ins, cx + b, cy + ins], [cx + u - ins, cy + a, cx + u - ins, cy + b], [cx + a, cy + u - ins, cx + b, cy + u - ins], [cx + ins, cy + a, cx + ins, cy + b]][L.dir];
}
function edgeGlowLine(ctx, p, col, k, lw, blur) {
  const rgb = hexRgb(col), core = rgb.map(v => Math.round(255 * 0.55 + v * 0.45)), F = EDGE_GLOW.fade;
  const g = ctx.createLinearGradient(p[0], p[1], p[2], p[3]);
  g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(F, `rgba(${core},${0.95 * k})`); g.addColorStop(1 - F, `rgba(${core},${0.95 * k})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = g; ctx.lineWidth = lw; ctx.shadowColor = `rgba(${rgb},${Math.min(1, 1.2 * k)})`;
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]);
  ctx.shadowBlur = blur; ctx.stroke(); ctx.shadowBlur = blur * 1.55; ctx.stroke(); ctx.restore();
}
function drawEdgePick() {
  const P = G.edgePick; if (!P || !edgePickEl) return;
  const w = G.items.find(o => o.uid === P.uid) || (G.reserve || []).find(o => o && o.uid === P.uid);
  if (!w) { G.edgePick = null; edgePickEl.classList.add('hidden'); return; }
  const E = EDGE_PICK, cv = edgePickEl.firstChild, st = $('stage'), dpr = Math.min(3, window.devicePixelRatio || 1);
  const SW = st.clientWidth, SH = st.clientHeight;
  if (cv.width !== Math.round(SW * dpr)) { cv.width = Math.round(SW * dpr); cv.height = Math.round(SH * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, SW, SH);
  const T = (performance.now() - P.t0) / 1000, z = Math.min(1, T / E.zoomT), ez = 1 - Math.pow(1 - z, 3);
  edgePickEl.style.background = `rgba(0,0,0,${E.dim * ez})`;
  const cells = rotCells(ITEMS[w.id].cells, w.rot || 0), cw = Math.max(...cells.map(q => q[0])) + 1, chh = Math.max(...cells.map(q => q[1])) + 1;
  const u = Math.min(E.maxU, SW * E.fitW / cw, SH * E.fitH / chh) * (0.6 + 0.4 * ez);
  const X = (SW - cw * u) / 2, Y = (SH - chh * u) / 2 + SH * 0.04;
  drawItem(c, Object.assign({}, w, { edge: null, cells }), X, Y, u, {});
  const Ls = P.opts.map(e => edgeLocal({ id: w.id, rot: w.rot, edge: e })), same = Ls[0].x === Ls[1].x && Ls[0].y === Ls[1].y && Ls[0].dir === Ls[1].dir;
  const bl = 0.7 + 0.3 * Math.sin(T * Math.PI * 2 * E.blinkHz);
  edgePickZones = [];
  let topY = Y; // 最上面的字到哪（標題放在它上面）
  P.opts.forEach((e, i) => {
    const L = Ls[i], p = same ? edgePts(L, X, Y, u, i ? 0.53 : 0.05, i ? 0.95 : 0.47) : edgePts(L, X, Y, u), col = ELEMS[e.el].color;
    edgeGlowLine(c, p, col, 0.35 * bl * ez, Math.max(8, u * 0.16), Math.max(14, u * 0.3)); // 外面一層淡淡的寬光
    edgeGlowLine(c, p, col, bl * ez, Math.max(3, u * 0.06), Math.max(10, u * 0.2));
    edgePickZones.push({ i, p, pad: Math.max(26, u * 0.4) });
    // 字放在那條邊外側；同一邊切兩半時，兩個字往兩邊錯開（左半的字靠右對齊、右半的字靠左對齊）
    const [dx, dy] = EDGE_DIRS[L.dir], mx = (p[0] + p[2]) / 2, my = (p[1] + p[3]) / 2, gap = u * 0.12 + (dy ? E.label * 0.8 : 8);
    let lx = mx + dx * gap, ly = my + dy * gap, al = dx > 0 ? 'left' : dx < 0 ? 'right' : 'center';
    if (same && dy) { al = i ? 'left' : 'right'; lx += i ? -u * 0.08 : u * 0.08; }
    if (same && dx) ly += (i ? 1 : -1) * 2;
    const txt = `${ELEMS[e.el].name}${COMPILE.names.edge}`;
    c.save(); c.globalAlpha = ez; c.font = `900 ${E.label}px sans-serif`; c.textAlign = al; c.textBaseline = 'middle';
    const tw = c.measureText(txt).width, x0 = al === 'left' ? lx : al === 'right' ? lx - tw : lx - tw / 2;
    lx += Math.max(0, 6 - x0) - Math.max(0, x0 + tw - (SW - 6)); // 不要出畫面
    // 工單65 #29：字掉在武器圖裡面時推到圖外，再墊一塊深色底
    const bx0 = X, bx1 = X + cw * u, by0 = Y, by1 = Y + chh * u, xa = al === 'left' ? lx : al === 'right' ? lx - tw : lx - tw / 2;
    if (xa + tw > bx0 && xa < bx1 && ly + E.label / 2 > by0 && ly - E.label / 2 < by1) {
      if (dy > 0) ly = by1 + E.label * 0.9; else if (dy < 0) ly = by0 - E.label * 0.9;
      else if (dx > 0) { al = 'left'; lx = bx1 + 8; } else { al = 'right'; lx = bx0 - 8; }
      c.textAlign = al;
    }
    const xb = al === 'left' ? lx : al === 'right' ? lx - tw : lx - tw / 2;
    c.fillStyle = 'rgba(6,10,18,.85)'; c.beginPath(); c.roundRect(xb - 7, ly - E.label * 0.68, tw + 14, E.label * 1.36, 8); c.fill();
    c.lineWidth = 4; c.strokeStyle = '#000'; c.lineJoin = 'round'; c.strokeText(txt, lx, ly); c.fillStyle = col; c.fillText(txt, lx, ly);
    c.restore();
    topY = Math.min(topY, ly - E.label * 0.7);
  });
  c.save(); c.globalAlpha = ez; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const ty = Math.max(E.title, topY - E.title * 2.1);
  c.font = `900 ${E.title}px sans-serif`; c.lineWidth = 5; c.strokeStyle = '#000'; c.strokeText('點一條留下', SW / 2, ty); c.fillStyle = '#fff'; c.fillText('點一條留下', SW / 2, ty);
  c.font = '700 14px sans-serif'; c.lineWidth = 3; const sub = '兩把合成只能留一條編譯邊，另一條會消失'; c.strokeText(sub, SW / 2, ty + E.title * 0.95); c.fillStyle = '#d8e2f0'; c.fillText(sub, SW / 2, ty + E.title * 0.95);
  c.restore();
  requestAnimationFrame(drawEdgePick);
}
// 工單33：天生屬性的強度＝同屬性、同階的屬性遺物 ×BORN.mul（balance.js）
const ELEM_RELIC = {};
for (const k of Object.keys(ITEMS)) if (ITEMS[k].buff === 'elem') ELEM_RELIC[ITEMS[k].elemOf] = k;
function bornVal(el, tier) { const r = ITEMS[ELEM_RELIC[el]]; return r ? r.val[Math.max(0, Math.min(r.val.length, tier) - 1)] * BORN.mul : 0; }
// 編譯邊轉向後在道具裡的位置（相對道具左上角）和朝向（跟 rotCells 同一個轉法）
function edgeLocal(it) {
  const e = it.edge;
  if (!e) return null;
  const rot = (((it.rot || 0) % 4) + 4) % 4;
  let c = ITEMS[it.id].cells.map(p => p.slice());
  for (let i = 0; i < rot; i++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
  const [x, y] = c[e.cell];
  return { x: x - mx, y: y - my, dir: (e.dir + rot) % 4, el: e.el };
}
// 遺物 b 有沒有貼在武器 w 的編譯邊上（編譯邊外面那一格是 b 的）
function onEdge(w, b) {
  const L = edgeLocal(w);
  if (!L) return false;
  const tx = w.x + L.x + EDGE_DIRS[L.dir][0], ty = w.y + L.y + EDGE_DIRS[L.dir][1];
  return cellsOf(b).some(([x, y]) => x === tx && y === ty);
}

/* ---------------- 主屬性（工單23 定案） ---------------- */
// 一把武器只有一個主屬性：同色屬性遺物貼在它的編譯邊上、編譯邊亮起來才算（全額，出特效、算同頻／弱點抗性、吃屬性天賦）
// 其他貼在旁邊的屬性遺物（不在編譯邊上、或顏色不對）：只加純傷害 COMPILE.flatDmg（沒有特效）
// 工單33：天生屬性的武器主屬性就是它（不用編譯邊）；同色編譯（遺物貼在它的編譯邊上）＝加強，數字跟一般編譯一樣；
//   別的屬性貼在它的編譯邊上＝加不上去（blocked，畫面提示「這把是〇屬性，只能加強」），只算純傷害
function weaponElems(w, lk) {
  const born = ITEMS[w.id].born || null;
  const out = { elem: {}, relicElem: {}, prim: born, born, edgeLit: false, flat: 0, flatN: 0, blocked: null };
  for (const [b, a] of lk) {
    if (a.uid !== w.uid) continue;
    const bd = ITEMS[b.id];
    if (bd.buff !== 'elem') continue;
    const el = bd.elemOf;
    if (w.edge && w.edge.el === el && onEdge(w, b)) {
      out.prim = el; out.edgeLit = true;
      out.elem[el] = (out.elem[el] || 0) + bd.val[b.tier - 1] * COMPILE.mainMul * (1 + tal(`relicUp_${el}`)); // 工單72 §十二：ICE02 等「該屬性遺物效果 +15%」
      (out.relicElem[el] = out.relicElem[el] || []).push(b);
    } else {
      if (born && el !== born && w.edge && onEdge(w, b)) out.blocked = el;
      out.flat += COMPILE.flatDmg[b.tier - 1] * (1 + tal(`relicUp_${el}`)); out.flatN++;
    }
  }
  return out;
}

/* ---------------- 同頻 ---------------- */
let syncMemo = { key: '', v: null };
// 每種顏色：主屬性是它的武器，所佔格數加起來（n）；每把武器的主屬性（prim：uid → 屬性）
function syncInfo(items = G.items) {
  const key = items.map(i => `${i.uid}:${i.id}:${i.x},${i.y},${i.rot},${i.tier},${i.edge ? i.edge.el + i.edge.cell + i.edge.dir : ''}`).join('|');
  if (items === G.items && syncMemo.v && key === syncMemo.key) return syncMemo.v;
  const lk = linksOf(items), n = {}, prim = {}, lit = {};
  let blocked = null;
  for (const w of items) if (ITEMS[w.id].kind === 'atk') {
    const r = weaponElems(w, lk);
    if (r.prim) { n[r.prim] = (n[r.prim] || 0) + w.cells.length; prim[w.uid] = r.prim; }
    if (r.edgeLit) lit[w.uid] = true;
    if (r.blocked) (blocked = blocked || {})[w.uid] = r.blocked;
  }
  const v = { n, prim, lit, blocked };
  if (items === G.items) syncMemo = { key, v };
  return v;
}
function syncCount(items = G.items) { return syncInfo(items).n; }
function syncTier(n) { let t = 0; for (const need of SYNC.tiers) if ((n || 0) >= need) t++; return t; }
function syncRates() { return G && G.wave > CHAPTER_N * CHAPTER_WAVES ? SYNC.hell : SYNC.main; }
// weaponStats 用：這把武器（主屬性 prim）吃不吃同頻
function syncMul(prim) {
  if (!prim) return 1;
  const t = syncTier(syncCount()[prim]);
  return t ? 1 + syncRates()[t - 1] : 1;
}

/* ---------------- 監看：編譯邊亮起來、同頻升階 ---------------- */
function compileWatch(dt) {
  if (!G) return;
  const info = syncInfo(), lit = new Set(Object.keys(info.lit).map(Number));
  if (G.edgeArmT > 0) G.edgeArmT -= dt;
  if (G.edgeLitSet) {
    for (const uid of lit) if (!G.edgeLitSet.has(uid)) {
      if (!(G.edgeArmT > 0)) continue; // 工單58：只有玩家剛放上去那一下爆；讀檔、合成、自動排列後重算都不爆
      const w = G.items.find(i => i.uid === uid);
      const big = !G.edgeFirst; G.edgeFirst = true;
      const max = Math.max(big ? 1.6 : 0, EDGE_HIT.icon);
      (G.edgeFx = G.edgeFx || []).push({ uid, t: max, max, big, el: w.edge.el, seed: Math.random() * 10 });
      if (typeof sfx === 'function') sfx('edge'); // 工單66
      if (big) toast(ITEMS[w.id].born ? `${COMPILE.names.edge}亮了！${ITEMS[w.id].name}的${ELEMS[w.edge.el].name}屬性加強了` : `${COMPILE.names.edge}亮了！${ITEMS[w.id].name}變成${ELEMS[w.edge.el].name}屬性（${COMPILE.names.main}，效果全額）`);
    }
  }
  G.edgeLitSet = lit;
  // 工單33：別的屬性貼到天生屬性武器的編譯邊上：加不上去，提示一次
  const bk = new Set();
  for (const [uid, el] of Object.entries(info.blocked || {})) {
    const k = `${uid}:${el}`; bk.add(k);
    if (G.bornWarn && !G.bornWarn.has(k)) { const w = G.items.find(i => String(i.uid) === uid); if (w) toast(`這把是${ELEMS[ITEMS[w.id].born].name}屬性，只能加強（${ELEMS[el].name}加不上去）`); }
  }
  G.bornWarn = bk;
  if (G.edgeFx) { for (const f of G.edgeFx) f.t -= dt; G.edgeFx = G.edgeFx.filter(f => f.t > 0); }
  // 同頻升階
  const n = info.n, tiers = {};
  for (const el of ELEM_KEYS) tiers[el] = syncTier(n[el]);
  // 工單66：同頻燈一格亮一聲、升階（3／6／9 格）響和弦；只在買東西、排背包時響
  if (G.syncN && G.phase === 'shop' && typeof sfx === 'function') for (const el of ELEM_KEYS) if ((n[el] || 0) > (G.syncN[el] || 0)) {
    if (tiers[el] > ((G.syncTiers && G.syncTiers[el]) || 0)) sfx('syncFull'); else sfx('sync', { step: (n[el] || 0) - 1 });
    break;
  }
  G.syncN = Object.assign({}, n);
  if (G.syncTiers) for (const el of ELEM_KEYS) if (tiers[el] > (G.syncTiers[el] || 0)) {
    toast(`${ELEMS[el].name}${COMPILE.names.sync} ${tiers[el]} 階！${ELEMS[el].name}${COMPILE.names.main}武器傷害 +${Math.round(syncRates()[tiers[el] - 1] * 100)}%`);
    (G.syncPops = G.syncPops || []);
    for (const w of G.items) if (info.prim[w.uid] === el) G.syncPops.push({ uid: w.uid, el, t: 1.2 });
  }
  G.syncTiers = tiers;
  if (G.syncPops) { for (const p of G.syncPops) p.t -= dt; G.syncPops = G.syncPops.filter(p => p.t > 0); }
}

/* ---------------- 畫：編譯邊 ---------------- */
// drawItem 會叫：道具有編譯邊就在外框那一段畫一條。暗＝沒貼對色（只是裝飾）；亮＝主屬性
// 工單60 C2：改成試看頁 B 款（artifact 8bxowL7yQ3YyB863nGUh38，預設值 粗細 5／亮度 7／光暈 6）：
//  外框裡面一條細亮芯（白混屬性色）＋兩側柔光暈，中間亮、兩頭淡掉；不再有實色粗條、不再有三角形。
//  lit＝拿著同色遺物拖過來時（或已經貼上）：光更亮、光暈更大
const EDGE_GLOW = { w: 5, a: 7, g: 6, ref: 180, wMin: 2.2, blurMin: 8, inset: 0.07, fade: 0.2 };
function drawEdgeSeg(ctx, it, x, y, u, lit) {
  const L = edgeLocal(it);
  if (!L) return;
  const E = EDGE_GLOW, c = ELEMS[L.el].color, sc = u / E.ref;
  const k = Math.min(1, (lit ? 1 : 0.62) * (0.4 + E.a * 0.12)), wf = 0.4 + E.w * 0.12, gf = 0.4 + E.g * 0.12;
  const ins = u * E.inset, e0 = u * 0.05, e1 = u * 0.95, cx = x + L.x * u, cy = y + L.y * u;
  const seg = [
    [cx + e0, cy + ins, cx + e1, cy + ins],
    [cx + u - ins, cy + e0, cx + u - ins, cy + e1],
    [cx + e0, cy + u - ins, cx + e1, cy + u - ins],
    [cx + ins, cy + e0, cx + ins, cy + e1],
  ][L.dir];
  // 背包格子只有試看頁的 4 成大：照比例縮會太淡，所以芯最細 2.2 點、光暈最少 8 點，底下再墊一層淡淡的寬光（不是實色條）
  const lw = Math.max(E.wMin, 5 * wf * sc), blur = Math.max(E.blurMin, (lit ? 26 : 16) * gf * sc * 2);
  ctx.save();
  if (typeof edgeGlowLine === 'function') {
    edgeGlowLine(ctx, seg, c, k * (lit ? 0.55 : 0.4), lw * 3.2, blur * 1.2);
    edgeGlowLine(ctx, seg, c, k, lw, blur);
  }
  ctx.restore();
}
function hexRgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, m => m + m); const n = parseInt(h.slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
const EDGE_BOLD = 2; // 工單56 A4：編譯邊粗細＝CELL_LOOK.edgeW 的幾倍
// 工單56 A4：編譯邊外側一個小箭頭，指向「從這邊貼」（ox,oy＝背包左上角）
function drawEdgeArrow(ctx, it, ox, oy, u, k = 1) {
  const L = edgeLocal(it);
  if (!L) return;
  const [dx, dy] = EDGE_DIRS[L.dir], col = ELEMS[L.el].color;
  const mx = ox + (it.x + L.x + 0.5 + dx * 0.5) * u, my = oy + (it.y + L.y + 0.5 + dy * 0.5) * u; // 邊的中點
  const r = u * 0.15 * k, tx = mx + dx * u * 0.04, ty = my + dy * u * 0.04, bxp = mx + dx * (u * 0.04 + r * 1.5), byp = my + dy * (u * 0.04 + r * 1.5);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bxp - dy * r, byp + dx * r); ctx.lineTo(bxp + dy * r, byp - dx * r); ctx.closePath();
  ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.fill();
  ctx.shadowBlur = 0; ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.stroke();
  ctx.restore();
}
/* 工單58：編譯邊對上反饋 B 款（董事長 12/18 在試看頁選 B；試看頁 artifact 61cVnchN3LJhLgph56mATq）
   玩家剛把屬性遺物貼上、對上武器同色編譯邊那一刻：接縫爆一圈火花（屬性色夾亮黃）、武器整個閃屬性色、浮出屬性小圖示；
   之後只要還對著：武器外框一直帶屬性色、角落留屬性小圖示（拿開遺物就恢復）。時間、大小都在這裡 */
const EDGE_HIT = {
  arm: 0.5,       // 玩家放下／買進／轉向後幾秒內新亮的編譯邊才爆（合成、讀檔、自動排列不爆）
  burst: 0.75,    // 接縫火花圈散開淡掉幾秒
  dots: 18,       // 火花顆數（單數顆屬性色、雙數顆亮黃）
  spark: '#ffd34d', // 夾的亮黃
  r0: 0.15, r1: 1.0, dotR: 3, // 火花圈從幾格半徑散到幾格、每顆多大（點）
  flash: 0.45,    // 武器整個閃屬性色幾秒淡掉
  flashA: 0.7,    // 閃的最亮透明度
  icon: 1.0,      // 浮出的屬性小圖示幾秒
  iconS: 0.62, iconRise: 0.45, // 圖示多大（格）、往上浮幾格
  keepW: 2.5, keepGlow: 7, // 之後外框：粗細、發光
  keepIcon: 0.3,  // 之後角落小圖示多大（格）
};
function edgeArm() { if (G) G.edgeArmT = EDGE_HIT.arm; }
function edgeDisarm() { if (G) G.edgeArmT = 0; }
function elemIconImg(el) { return typeof artImg === 'function' ? artImg(`ic_${el}`) : null; }
function drawElemIcon(c, el, x, y, s) { // 中心 x,y、邊長 s
  const im = elemIconImg(el);
  if (im) { c.drawImage(im, x - s / 2, y - s / 2, s, s); return; }
  c.beginPath(); c.arc(x, y, s * 0.3, 0, Math.PI * 2); c.fillStyle = ELEMS[el].color; c.fill();
}
// 對著的時候一直畫：外框屬性色＋角落小圖示（畫在道具上面、火花下面）
function drawEdgeKeep(c, gx, gy, cell) {
  const si = syncInfo();
  for (const it of G.items) {
    if (!si.lit[it.uid] || !it.edge) continue;
    if (typeof drag !== 'undefined' && drag && drag.moved && drag.it === it) continue;
    const el = it.edge.el, col = ELEMS[el].color, x = gx + it.x * cell, y = gy + it.y * cell;
    c.save();
    shapePath(c, it.cells, x, y, cell, 1.5, cell * 0.22);
    c.lineWidth = EDGE_HIT.keepW; c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = EDGE_HIT.keepGlow; c.stroke();
    c.restore();
    // 角落小圖示：最下面一排最左邊那格的左下角（左上角是★階數）
    let bl = it.cells[0];
    for (const p of it.cells) if (p[1] > bl[1] || (p[1] === bl[1] && p[0] < bl[0])) bl = p;
    const s = cell * EDGE_HIT.keepIcon;
    c.save(); c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 3;
    drawElemIcon(c, el, x + bl[0] * cell + s * 0.5 + 4, y + (bl[1] + 1) * cell - s * 0.5 - 4, s);
    c.restore();
  }
}
// 背包上：剛對上那一下（整局第一次另外多一圈光、跳「主屬性！」）
function drawEdgeFx(c, gx, gy, cell) {
  drawEdgeKeep(c, gx, gy, cell);
  for (const f of G.edgeFx || []) {
    const it = G.items.find(i => i.uid === f.uid);
    if (!it) continue;
    const L = edgeLocal(it);
    if (!L) continue;
    const [dx, dy] = EDGE_DIRS[L.dir];
    const mx = gx + (it.x + L.x + 0.5 + dx * 0.5) * cell, my = gy + (it.y + L.y + 0.5 + dy * 0.5) * cell;
    const age = f.max - f.t, col = ELEMS[f.el].color, x = gx + it.x * cell, y = gy + it.y * cell;
    // 武器整個閃一下屬性色
    if (age < EDGE_HIT.flash) {
      c.save(); c.globalAlpha = EDGE_HIT.flashA * (1 - age / EDGE_HIT.flash);
      shapePath(c, it.cells, x, y, cell, 3, 10); c.fillStyle = col; c.fill(); c.restore();
    }
    // 接縫爆一圈火花
    if (age < EDGE_HIT.burst) {
      const q = age / EDGE_HIT.burst, r = cell * (EDGE_HIT.r0 + (EDGE_HIT.r1 - EDGE_HIT.r0) * (1 - (1 - q) * (1 - q)));
      c.save(); c.globalAlpha = 1 - q; c.shadowBlur = 6;
      for (let i = 0; i < EDGE_HIT.dots; i++) {
        const a = (i / EDGE_HIT.dots) * Math.PI * 2 + f.seed, rr = r * (0.85 + 0.2 * Math.sin(i * 7.1 + f.seed));
        c.fillStyle = c.shadowColor = i % 2 ? EDGE_HIT.spark : col;
        c.beginPath(); c.arc(mx + Math.cos(a) * rr, my + Math.sin(a) * rr, EDGE_HIT.dotR * (1 - q * 0.4), 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    // 武器格上浮出屬性小圖示
    if (age < EDGE_HIT.icon) {
      const q = age / EDGE_HIT.icon, s = cell * EDGE_HIT.iconS;
      c.save(); c.globalAlpha = q < 0.7 ? 1 : (1 - q) / 0.3; c.shadowColor = col; c.shadowBlur = 10;
      drawElemIcon(c, f.el, x + it.w * cell / 2, y + it.h * cell / 2 - q * cell * EDGE_HIT.iconRise, s * (0.8 + 0.2 * Math.min(1, q * 4)));
      c.restore();
    }
    if (f.big) {
      const p = age / f.max;
      c.save(); c.globalAlpha = Math.min(1, f.t / f.max * 2);
      c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 8; c.lineWidth = 3;
      c.globalAlpha *= 0.6; c.beginPath(); c.arc(mx, my, 46 * (0.3 + p) * 1.1, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = Math.min(1, f.t / f.max * 2); c.shadowBlur = 0;
      c.font = '900 14px -apple-system, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const tx = x + it.w * cell / 2, ty = Math.max(gy + 10, y - 8 - p * 10); // 工單58：字移到武器正上方（原本在接縫上，會壓到遺物的★階級）
      c.lineWidth = 3.5; c.strokeStyle = '#000'; c.strokeText(`${COMPILE.names.main}！`, tx, ty); c.fillStyle = col; c.fillText(`${COMPILE.names.main}！`, tx, ty);
      c.restore();
    }
  }
  // 同頻升階：那幾把武器上跳「同頻」
  for (const p of G.syncPops || []) {
    const it = G.items.find(i => i.uid === p.uid); if (!it) continue;
    const x = gx + (it.x + it.w / 2) * cell, y = gy + it.y * cell + 8 - (1.2 - p.t) * 14;
    c.save(); c.globalAlpha = Math.min(1, p.t / 0.4); c.font = '900 13px -apple-system, sans-serif'; c.textAlign = 'center';
    c.lineWidth = 3; c.strokeStyle = '#000'; c.strokeText(COMPILE.names.sync, x, y); c.fillStyle = ELEMS[p.el].color; c.fillText(COMPILE.names.sync, x, y);
    c.restore();
  }
}

/* ---------------- 同頻欄（像羈絆一排：平常收成小圖示，點開看細節） ---------------- */
let syncOpen = false, syncKeyLast = '';
function syncRows() {
  const n = syncCount(), R = syncRates();
  return ELEM_KEYS.map(el => {
    const have = n[el] || 0, t = syncTier(have), next = SYNC.tiers[t];
    return { el, have, t, next, nextUp: next != null ? R[t] : null, cur: t ? R[t - 1] : 0 };
  });
}
function renderSync() {
  renderSideFlow(); // 工單56 B3
  const box = $('syncBar');
  if (!box) return;
  const rows = syncRows(), act = rows.filter(r => r.have > 0);
  const on = compileOn() || act.length > 0;
  const key = `${on}|${syncOpen}|${G.wave > CHAPTER_N * CHAPTER_WAVES}|` + rows.map(r => `${r.el}${r.have}`).join(',');
  if (key === syncKeyLast) return;
  syncKeyLast = key;
  renderSyncLights(rows);
  box.classList.add('hidden'); // 工單56 B2：戰場左上角「同頻」小標拿掉，改成控制台右上角三顆同頻燈
  if (SYNC_LIGHT.on) return;
  box.classList.toggle('hidden', !on);
  if (!on) return;
  const nm = COMPILE.names;
  const chip = r => `<div class="sync-chip${r.t ? ' on' : ''}" style="--ec:${ELEMS[r.el].color}"><i></i><b>${r.have}</b><small>/${r.next != null ? r.next : SYNC.tiers[SYNC.tiers.length - 1]}</small></div>`;
  let h = `<button class="sync-head" type="button">${nm.sync}${syncOpen ? ' ▴' : ''}</button>`;
  if (!syncOpen) h += (act.length ? act : []).map(chip).join('') || '<div class="sync-none">—</div>';
  else {
    h += `<div class="sync-panel"><div class="sync-say">${nm.main}一樣的武器，格數加起來（1 格武器算 1、4 格算 4；沒亮編譯邊的不算）。${SYNC.tiers.join('／')} 格進 1／2／3 階</div>`;
    h += rows.map(r => {
      const pips = SYNC.tiers.map((_, i) => `<i class="${i < r.t ? 'on' : ''}"></i>`).join('');
      const now = r.t ? `現在 +${Math.round(r.cur * 100)}%` : '還沒有';
      const nx = r.next != null ? `再 ${r.next - r.have} 格 → +${Math.round(r.nextUp * 100)}%` : '已滿階';
      return `<div class="sync-row" style="--ec:${ELEMS[r.el].color}"><span class="sync-el">${ELEMS[r.el].name}</span><span class="sync-n">${r.have} 格</span><span class="sync-pips">${pips}</span><span class="sync-next">${now}｜${nx}</span></div>`;
    }).join('');
    h += '</div>';
  }
  box.innerHTML = h;
}
/* ---------------- 工單56 B2：同頻燈（控制台右上角三顆燈，「旋轉」鈕上方） ----------------
   平常三顆白色暗著；同屬性的格子滿 3／6／9 格亮一／二／三顆（亮的顏色＝那個屬性色）。點燈跳小視窗 */
// 工單60 E2：燈的位置改成固定在頂條右角（A148 原圖座標 sx／sy，頂條縮一半畫、靠右對齊），不再用控制台寬高的比例（寬手機上會跑掉、露出底圖舊燈）
const SYNC_LIGHT = { on: true, sx: [624, 660, 696], sy: 61, d: 12.5, cover: 8.5 }; // 原圖上三顆燈中心 x、y（A148 像素）、燈直徑（點）、蓋舊燈的半徑（點）
// 工單56 B3：控制台兩側青藍發光條：光點沿著流過（商店慢、打仗快），王放招時變紅（CSS：.side-flow）
const SIDE_FLOW = [[0.0244, 0.2133, 0.3256], [0.0244, 0.5364, 0.6492], [0.9641, 0.2123, 0.3267], [0.9641, 0.5354, 0.6497]]; // 底圖上四段光條：x 中心、y 上、y 下（佔寬高的比例）
let sideFlowRed = null;
function renderSideFlow() {
  const host = document.getElementById('pConsole');
  if (!host) return;
  if (!document.getElementById('sideFlow')) {
    const box = document.createElement('div'); box.id = 'sideFlow'; box.className = 'side-flows';
    SIDE_FLOW.forEach(([x, y0, y1], i) => {
      const d = document.createElement('i'); d.className = 'side-flow';
      d.style.left = `${x * 100}%`; d.style.top = `${y0 * 100}%`; d.style.height = `${(y1 - y0) * 100}%`; d.style.animationDelay = `${-i * 0.7}s`;
      box.appendChild(d);
    });
    host.appendChild(box);
  }
  const red = !!(G && G.qte);
  if (red !== sideFlowRed) { sideFlowRed = red; document.body.classList.toggle('qte-red', red); }
}
// 工單60 E1：三顆燈只顯示一種屬性：格子最多的那個；一樣多看現在傷害最高的（那色主屬性武器每秒傷害加起來）
function syncElemDps() {
  const out = {}, si = syncInfo(), lk = typeof links === 'function' ? links() : null;
  for (const w of G.items) { const el = si.prim && si.prim[w.uid]; if (!el || ITEMS[w.id].kind !== 'atk') continue; out[el] = (out[el] || 0) + (weaponDps(w, weaponStats(w, lk)) || 0); }
  return out;
}
function syncBest(rows) {
  let b = null, dps = null;
  for (const r of rows) {
    if (r.have <= 0) continue;
    if (!b || r.have > b.have) { b = r; continue; }
    if (r.have === b.have) { dps = dps || syncElemDps(); if ((dps[r.el] || 0) > (dps[b.el] || 0)) b = r; }
  }
  return b;
}
function renderSyncLights(rows) {
  const host = document.getElementById('pConsole');
  if (!host) return;
  let box = document.getElementById('syncLights');
  if (!box) {
    box = document.createElement('div'); box.id = 'syncLights'; box.className = 'sync-lights';
    for (let i = 0; i < 3; i++) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sync-light'; b.setAttribute('aria-label', '同頻燈');
      b.style.left = `calc(100% - ${(780 - SYNC_LIGHT.sx[i]) * 0.5}px)`; b.style.top = `${SYNC_LIGHT.sy * 0.5}px`; b.style.width = `${SYNC_LIGHT.d}px`;
      b.addEventListener('click', ev => { ev.stopPropagation(); showSyncPop(b); });
      box.appendChild(b);
    }
    host.appendChild(box);
  }
  const best = syncBest(rows), n = best ? best.t : 0, col = best ? ELEMS[best.el].color : '';
  [...box.children].forEach((b, i) => { b.classList.toggle('on', i < n); b.style.setProperty('--lc', i < n ? col : '#ffffff'); });
}
function showSyncPop(btn) {
  const rows = syncRows(), act = rows.filter(r => r.have > 0), nm = COMPILE.names;
  // 工單65 A4：只加同屬性的武器（寫清楚「火武器傷害 +10%（別的屬性不加）」），原本寫「全部武器加傷」是錯的
  const line = r => { const en = ELEMS[r.el].name; return `<div class="tt-row"><span style="color:${ELEMS[r.el].color};font-weight:900">${en}</span><span>現在 ${r.have} 格${r.next != null ? `／下一級要 ${r.next} 格` : '（已滿）'}，${r.t ? `${en}武器傷害 ${UP('+' + Math.round(r.cur * 100) + '%')}（別的屬性不加）` : '還沒加傷'}</span></div>`; };
  tipEl.innerHTML = `<b>${kw('sync', `${nm.sync}燈`)}</b>${rows.slice().sort((a, b) => b.have - a.have).map(line).join('')}<div class="tt-say" style="margin-top:6px">同屬性武器的格子湊滿 ${SYNC.tiers.join('／')} 格，那個屬性的武器加傷（別的屬性不加）</div>`;
  const r = btn.getBoundingClientRect(), p = toStage(r.left + r.width / 2, r.bottom);
  placeTip(p.x, p.y, true);
}
function initSyncUi() {
  const box = $('syncBar');
  if (!box) return;
  box.addEventListener('click', ev => { ev.stopPropagation(); syncOpen = !syncOpen; syncKeyLast = ''; renderSync(); });
}
