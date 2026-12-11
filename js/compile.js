/* 《金字塔駭客》工單22：編譯系統、色邊、同頻（屬性系統改版）
   - 數字、名字都在 js/balance.js：COMPILE（色邊機率、主副屬性倍率、名字）、SYNC（同頻分階）、FROST_SLOW
   - 武器本身全部無屬性；點了天賦「編譯系統」後，商店刷出的武器有機率在外框帶一段「色邊」
   - 屬性遺物貼在同色的色邊上＝主屬性（全額）；貼在其他邊＝副屬性（減半，一把最多一種）
   - 同頻：主屬性一樣的武器，所佔格數加起來分階加傷
   放在 talent.js 後面、game.js 前面載入 */
'use strict';

const EDGE_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 上、右、下、左（順時針轉一次＝方向 +1）
function compileOn() { return tal('compile') > 0; }

/* ---------------- 色邊：資料 ---------------- */
// 一件道具（沒轉的形狀）所有朝外的邊：{ cell: 第幾格（ITEMS[id].cells 的順序）, dir }
function outerEdges(id) {
  const cells = ITEMS[id].cells, set = new Set(cells.map(p => p.join(',')));
  const out = [];
  cells.forEach(([x, y], i) => EDGE_DIRS.forEach(([dx, dy], dir) => { if (!set.has(`${x + dx},${y + dy}`)) out.push({ cell: i, dir }); }));
  return out;
}
// 五色的機率權重：基本一樣，「X色編譯加速」×2.5；被 CTL 封鎖的屬性不出（那色遺物不會出現，色邊沒用）
function edgeColorW(el) { return tal(`banElem_${el}`) ? 0 : (COMPILE.colorW[el] || 0) * (tal(`edgeBias_${el}`) || 1); }
function edgeChance(el) { const tot = ELEM_KEYS.reduce((a, k) => a + edgeColorW(k), 0); return tot ? COMPILE.chance * edgeColorW(el) / tot : 0; }
// 商店刷出武器時抽色邊（沒點編譯系統就沒有）
function rollEdge(id) {
  if (ITEMS[id].kind !== 'atk' || !compileOn() || Math.random() >= COMPILE.chance) return null;
  const ws = ELEM_KEYS.map(edgeColorW), tot = ws.reduce((a, b) => a + b, 0);
  if (!tot) return null;
  let r = Math.random() * tot, el = ELEM_KEYS[ELEM_KEYS.length - 1];
  for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r < 0) { el = ELEM_KEYS[i]; break; } }
  const es = outerEdges(id), e = es[Math.floor(Math.random() * es.length)];
  return { cell: e.cell, dir: e.dir, el };
}
// 存檔讀回來：檢查色邊合不合法（不合法就當沒有）
function cleanEdge(id, e) {
  if (!e || !ITEMS[id] || ITEMS[id].kind !== 'atk' || !ELEMS[e.el]) return null;
  return outerEdges(id).some(o => o.cell === e.cell && o.dir === e.dir) ? { cell: e.cell, dir: e.dir, el: e.el } : null;
}
// 合成：留下來的那件（被疊上去的）有色邊就用它的；沒有才用另一件的
function mergeEdge(keep, other) { if (keep && !keep.edge && other && other.edge) keep.edge = Object.assign({}, other.edge); }
// 色邊轉向後在道具裡的位置（相對道具左上角）和朝向（跟 rotCells 同一個轉法）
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
// 遺物 b 有沒有貼在武器 w 的色邊上（色邊外面那一格是 b 的）
function onEdge(w, b) {
  const L = edgeLocal(w);
  if (!L) return false;
  const tx = w.x + L.x + EDGE_DIRS[L.dir][0], ty = w.y + L.y + EDGE_DIRS[L.dir][1];
  return cellsOf(b).some(([x, y]) => x === tx && y === ty);
}

/* ---------------- 主屬性／副屬性 ---------------- */
// 一把武器吃到的屬性。主屬性：同色遺物貼在色邊上（全額；同色遺物貼在別的邊也算進主屬性，但減半）
// 副屬性：其他顏色的屬性遺物（減半），最多 COMPILE.subMax 種：取貼著件數最多的，平手取先買的（uid 小的）
function weaponElems(w, lk) {
  const out = { elem: {}, relicElem: {}, prim: null, sub: null, edgeLit: false };
  const by = {};
  for (const [b, a] of lk) {
    if (a.uid !== w.uid) continue;
    const bd = ITEMS[b.id];
    if (bd.buff !== 'elem') continue;
    const el = bd.elemOf, v = bd.val[b.tier - 1], hit = !!(w.edge && w.edge.el === el && onEdge(w, b));
    const g = by[el] || (by[el] = { n: 0, first: b.uid, list: [], full: 0, half: 0 });
    g.n++; g.first = Math.min(g.first, b.uid); g.list.push(b);
    if (hit) { g.full += v; out.edgeLit = true; } else g.half += v;
  }
  for (const [el, g] of Object.entries(by)) if (g.full > 0) out.prim = el;
  if (out.prim) { const g = by[out.prim]; out.elem[out.prim] = g.full * COMPILE.mainMul + g.half * COMPILE.subMul; out.relicElem[out.prim] = g.list; }
  const rest = Object.entries(by).filter(([el]) => el !== out.prim).sort((a, b) => b[1].n - a[1].n || a[1].first - b[1].first).slice(0, COMPILE.subMax);
  for (const [el, g] of rest) { out.elem[el] = (g.full + g.half) * COMPILE.subMul; out.relicElem[el] = g.list; if (!out.sub) out.sub = el; }
  return out;
}

/* ---------------- 同頻 ---------------- */
let syncMemo = { key: '', v: null };
// 每種顏色：主屬性是它的武器，所佔格數加起來（n）；每把武器的主屬性（prim：uid → 屬性）
function syncInfo(items = G.items) {
  const key = items.map(i => `${i.uid}:${i.id}:${i.x},${i.y},${i.rot},${i.tier},${i.edge ? i.edge.el + i.edge.cell + i.edge.dir : ''}`).join('|');
  if (items === G.items && syncMemo.v && key === syncMemo.key) return syncMemo.v;
  const lk = linksOf(items), n = {}, prim = {}, sub = {}, lit = {};
  for (const w of items) if (ITEMS[w.id].kind === 'atk') {
    const r = weaponElems(w, lk);
    if (r.prim) { n[r.prim] = (n[r.prim] || 0) + w.cells.length; prim[w.uid] = r.prim; }
    if (r.sub) sub[w.uid] = r.sub;
    if (r.edgeLit) lit[w.uid] = true;
  }
  const v = { n, prim, sub, lit };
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

/* ---------------- 監看：色邊亮起來、同頻升階 ---------------- */
function compileWatch(dt) {
  if (!G) return;
  const info = syncInfo(), lit = new Set(Object.keys(info.lit).map(Number));
  if (G.edgeLitSet) {
    for (const uid of lit) if (!G.edgeLitSet.has(uid)) {
      const w = G.items.find(i => i.uid === uid);
      const big = !G.edgeFirst; G.edgeFirst = true;
      (G.edgeFx = G.edgeFx || []).push({ uid, t: big ? 1.6 : 0.7, max: big ? 1.6 : 0.7, big, el: w.edge.el, seed: Math.random() * 10 });
      if (big) toast(`${COMPILE.names.edge}亮了！${ITEMS[w.id].name}變成${ELEMS[w.edge.el].name}屬性（${COMPILE.names.main}，效果全額）`);
    }
  }
  G.edgeLitSet = lit;
  if (G.edgeFx) { for (const f of G.edgeFx) f.t -= dt; G.edgeFx = G.edgeFx.filter(f => f.t > 0); }
  // 同頻升階
  const n = info.n, tiers = {};
  for (const el of ELEM_KEYS) tiers[el] = syncTier(n[el]);
  if (G.syncTiers) for (const el of ELEM_KEYS) if (tiers[el] > (G.syncTiers[el] || 0)) {
    toast(`${ELEMS[el].name}${COMPILE.names.sync} ${tiers[el]} 階！${ELEMS[el].name}${COMPILE.names.main}武器傷害 +${Math.round(syncRates()[tiers[el] - 1] * 100)}%`);
    (G.syncPops = G.syncPops || []);
    for (const w of G.items) if (info.prim[w.uid] === el) G.syncPops.push({ uid: w.uid, el, t: 1.2 });
  }
  G.syncTiers = tiers;
  if (G.syncPops) { for (const p of G.syncPops) p.t -= dt; G.syncPops = G.syncPops.filter(p => p.t > 0); }
}

/* ---------------- 畫：色邊 ---------------- */
// drawItem 會叫：道具有色邊就在外框那一段畫一條。暗＝沒貼對色（只是裝飾）；亮＝主屬性
function drawEdgeSeg(ctx, it, x, y, u, lit) {
  const L = edgeLocal(it);
  if (!L) return;
  const col = ELEMS[L.el].color, ins = Math.max(2, u * 0.06), cut = Math.max(3, u * 0.14), lw = Math.max(3, u * 0.1);
  const cx = x + L.x * u, cy = y + L.y * u;
  const seg = [
    [cx + cut, cy + ins, cx + u - cut, cy + ins],
    [cx + u - ins, cy + cut, cx + u - ins, cy + u - cut],
    [cx + cut, cy + u - ins, cx + u - cut, cy + u - ins],
    [cx + ins, cy + cut, cx + ins, cy + u - cut],
  ][L.dir];
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const a0 = ctx.globalAlpha;
  const line = (w, st, a) => { ctx.globalAlpha = a0 * a; ctx.strokeStyle = st; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(seg[0], seg[1]); ctx.lineTo(seg[2], seg[3]); ctx.stroke(); };
  ctx.save();
  ctx.lineCap = 'round';
  if (lit) { // 亮：發光＋白芯
    ctx.shadowColor = col; ctx.shadowBlur = 10 + 4 * Math.sin(now * 5);
    line(lw + 2.5, col, 1);
    ctx.shadowBlur = 0;
    line(Math.max(1.5, lw * 0.35), 'rgba(255,255,255,.95)', 1);
  } else { // 暗：深色底＋顏色（不發光），看得出顏色但不搶眼
    line(lw + 2.5, 'rgba(10,8,16,.85)', 1);
    line(lw, col, 0.7);
    line(Math.max(1, lw * 0.3), 'rgba(0,0,0,.45)', 1);
  }
  ctx.restore();
}
// 背包上：色邊第一次亮起來的小火花（整局第一次更大、多一圈光、跳「主屬性！」）
function drawEdgeFx(c, gx, gy, cell) {
  for (const f of G.edgeFx || []) {
    const it = G.items.find(i => i.uid === f.uid);
    if (!it) continue;
    const L = edgeLocal(it);
    if (!L) continue;
    const [dx, dy] = EDGE_DIRS[L.dir];
    const mx = gx + (it.x + L.x + 0.5 + dx * 0.5) * cell, my = gy + (it.y + L.y + 0.5 + dy * 0.5) * cell;
    const p = 1 - f.t / f.max, col = ELEMS[f.el].color, n = f.big ? 16 : 8, R = (f.big ? 46 : 22) * (0.3 + p);
    c.save();
    c.globalAlpha = Math.min(1, f.t / f.max * 2);
    c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = f.big ? 2.5 : 1.8; c.shadowColor = col; c.shadowBlur = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + f.seed, r0 = R * 0.45, r1 = R * (0.8 + 0.3 * Math.sin(i * 7.1 + f.seed));
      c.beginPath(); c.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0); c.lineTo(mx + Math.cos(a) * r1, my + Math.sin(a) * r1); c.stroke();
    }
    if (f.big) {
      c.globalAlpha *= 0.6; c.lineWidth = 3; c.beginPath(); c.arc(mx, my, R * 1.1, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = Math.min(1, f.t / f.max * 2); c.shadowBlur = 0;
      c.font = '900 14px -apple-system, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const ty = Math.max(gy + 10, my - 18 - p * 16);
      c.lineWidth = 3.5; c.strokeStyle = '#000'; c.strokeText(`${COMPILE.names.main}！`, mx, ty); c.fillStyle = col; c.fillText(`${COMPILE.names.main}！`, mx, ty);
    }
    c.restore();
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
  const box = $('syncBar');
  if (!box) return;
  const rows = syncRows(), act = rows.filter(r => r.have > 0);
  const on = compileOn() || act.length > 0;
  const key = `${on}|${syncOpen}|${G.wave > CHAPTER_N * CHAPTER_WAVES}|` + rows.map(r => `${r.el}${r.have}`).join(',');
  if (key === syncKeyLast) return;
  syncKeyLast = key;
  box.classList.toggle('hidden', !on);
  if (!on) return;
  const nm = COMPILE.names;
  const chip = r => `<div class="sync-chip${r.t ? ' on' : ''}" style="--ec:${ELEMS[r.el].color}"><i></i><b>${r.have}</b><small>/${r.next != null ? r.next : SYNC.tiers[SYNC.tiers.length - 1]}</small></div>`;
  let h = `<button class="sync-head" type="button">${nm.sync}${syncOpen ? ' ▴' : ''}</button>`;
  if (!syncOpen) h += (act.length ? act : []).map(chip).join('') || '<div class="sync-none">—</div>';
  else {
    h += `<div class="sync-panel"><div class="sync-say">${nm.main}一樣的武器，格數加起來（1 格武器算 1、4 格算 4；${nm.sub}不算）。${SYNC.tiers.join('／')} 格進 1／2／3 階</div>`;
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
function initSyncUi() {
  const box = $('syncBar');
  if (!box) return;
  box.addEventListener('click', ev => { ev.stopPropagation(); syncOpen = !syncOpen; syncKeyLast = ''; renderSync(); });
}
