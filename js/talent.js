// 《金字塔駭客》天賦樹（工單08b，原創）：盤面、點亮、重置、效果查詢、天賦畫面
// 內容和數字都在 js/data.js 的 TALENT_ 開頭的表格；這裡只管「怎麼排、怎麼點、怎麼畫」
'use strict';

/* ---------------- 盤面（工單14）：照 js/balance.js 的 TALENT_ROWS，137 格＋武器上限 4 格 ----------------
 * 位置照表上的「圈」當半徑，方向：五條流派順時針 冰、毒、詛咒、火、雷（最後接回冰），
 * 相鄰流派中間放組合格，正下方空出一塊給兩條削弱格（單數章一條、雙數章一條）；
 * 內圈和機率操控格放在它連到的格子中間（自動排開，不會疊在一起）
 */
// 工單27：天賦格 → 新圖示（ti_*.png）。看格子的效果字（eff 的 key）判斷是哪一種
const TAL_NEW_ICON = {
  inner: { atk: 'atk', rate: 'rate', lifePct: 'life', dmgReduce: 'life', eShield: 'life', startGold: 'gold', shardPct: 'shard', pickSlots: 'pick', rerollUnlock: 'shop', rerollMax: 'shop', shopSlot: 'shop', critUnlock: 'crit', crit: 'crit', packExpand: 'pack', packRow: 'pack', reservePack: 'pack2', weaponCap: 'wcap', lockN: 'lock', tierLuck: 'luck', sellUp: 'sell', maxTierUp: 'maxtier', compile: 'compile' },
  // 屬性：先比對第 2、3 種（看 key 有沒有含這些字），都不是就用基礎
  fire: [['fire2', /burnSpread/], ['fire3', /burnBoom|fireLv2|fireLv3|fireWave|meteor/]],
  ice: [['ice3', /shatter|iceLv3/], ['ice2', /freeze|frozen|iceLv2/]],
  poison: [['poison3', /doublePoison/], ['poison2', /poisonStack|poisonLv1|poisonVuln|poisonMaxBonus/]],
  bolt: [['bolt3', /strike|thunder|boltLv2|boltLv3/], ['bolt2', /boltJump|boltLv1|boltRange|boltArc|boltStun/]],
  curse: [['curse3', /curseBoom|curseLv2|curseBoss|curseExec/], ['curse2', /curseVuln|curseWeaken|curseSlow/]],
};
function talNewIcon(c) {
  const ks = Object.keys(c.def.eff).join('+'), T = TAL_NEW_ICON;
  if (c.def.eff.autoBest) return 'ti_pack'; // 平衡單18補：自動排最強
  if (c.id === 'T000') return 'ti_atk';
  if (c.sector === 'combo') return 'ti_combo';
  if (c.sector === 'weap') return /wmRate/.test(ks) ? 'ti_rate' : 'ti_atk'; // 工單50：武器改造
  if (c.id === 'CTLX') return 'ti_luck';
  if (c.sector === 'weak') return /ctrlc/.test(ks) ? 'ti_ctrlc' : /ctrlz/.test(ks) ? 'ti_ctrlz' : /bksp/.test(ks) ? 'ti_bksp' : 'ti_boss';
  if (c.sector === 'ctl') return /banElem/.test(ks) ? 'ti_lock' : /boostItem/.test(ks) ? 'ti_shop' : null; // 屬性專精池沒有對應的圖，照舊錢袋
  if (c.sector === 'inner') { const k = T.inner[Object.keys(c.def.eff)[0] || '']; return k ? 'ti_' + k : null; }
  const L = T[c.sector];
  if (!L) return null;
  for (const [n, re] of L) if (re.test(ks)) return 'ti_' + n;
  return `ti_${c.sector}1`;
}
const TAL_SECTOR = { ICE: { el: 'ice', a: 240 }, POI: { el: 'poison', a: 300 }, CUR: { el: 'curse', a: 0 }, FIR: { el: 'fire', a: 60 }, BLT: { el: 'bolt', a: 120 } };
// 工單28：新加的格子照路線決定顏色、圖示那一類
const TALENT_COLOR_ROUTE_SECTOR = { fire: 'fire', ice: 'ice', poison: 'poison', bolt: 'bolt', curse: 'curse', weak: 'weak', key: 'weak', ctl: 'ctl' };
const TAL_SPREAD = { minGap: 1.75, iters: 80, step: 0.6 }; // 工單61 F4：沒連線的兩格中心最少隔多遠（盤面單位；有線相連最近的是 1.2、一般 1.8）
// 工單72 §八：天賦盤線路整理
//   ctlGap：機率操控三排的間距（盤面單位，原本約 1.0～1.2，框會碰在一起）；ctlLabel：小標題放在每排第一格前面多遠
//   linkMin：有線相連的兩格中心最少隔多遠（格子含外圈半徑約 0.51，兩格 1.02 就碰到）
//   nodePad：線離別的格子中心最少多遠才不算「穿過」（格子外圈半徑的倍數）
const TAL_FIX = { ctlGap: 1.9, ctlLabel: 1.55, linkMin: 1.4, nodePad: 0.9, passes: 4,
  nextA: 0.75, nextW: 2.2, offA: 0.2, bgViaA: 0.3 }; // 線三種亮度：兩頭都亮＝亮（照舊）；一頭亮、另一頭點得到＝次亮 nextA／nextW；其他＝暗 offA。bgViaA：底紋焊點淡一點（不要看起來像路線轉角）
// 每條線有兩種走法（先直走再 45 度斜進去／先 45 度斜出去再直走）：挑「穿過別的格子」最少、再來交叉最少的那種
function talRouteFix(cells, lines) {
  const rOf = c => 0.4 /* TAL_NODE（下面才定義） */ * (c.id === "T000" ? 1.3 : c.big ? 1.375 : 1) * 1.02 * 1.25;
  const dSeg = (px, py, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1e-9; let t = ((px - a[0]) * vx + (py - a[1]) * vy) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy); };
  const ori = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const segX = (p1, p2, p3, p4) => { const d1 = ori(p3, p4, p1), d2 = ori(p3, p4, p2), d3 = ori(p1, p2, p3), d4 = ori(p1, p2, p4); return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9)); };
  const byId = new Map(cells.map(c => [c.id, c]));
  const variants = ln => {
    const A = byId.get(ln.a), B = byId.get(ln.b), x1 = A.px, y1 = A.py, x2 = B.px, y2 = B.py, dx = x2 - x1, dy = y2 - y1, sx = Math.sign(dx), sy = Math.sign(dy);
    if (ln.arc) return [ln.pcb];
    const v1 = Math.abs(dx) > Math.abs(dy) ? [[x1, y1], [x2 - sx * Math.abs(dy), y1], [x2, y2]] : [[x1, y1], [x1, y2 - sy * Math.abs(dx)], [x2, y2]];
    const v2 = Math.abs(dx) > Math.abs(dy) ? [[x1, y1], [x1 + sx * Math.abs(dy), y2], [x2, y2]] : [[x1, y1], [x2, y1 + sy * Math.abs(dx)], [x2, y2]];
    return [v1, v2, [[x1, y1], [x1, y2], [x2, y2]], [[x1, y1], [x2, y1], [x2, y2]]]; // 後兩種：直角 L 形（橫直走線，前兩種都會穿過格子時才用得到）
  };
  const thru = (ln, pts) => { let n = 0; for (const c of cells) { if (c.id === ln.a || c.id === ln.b) continue; const r = rOf(c) * TAL_FIX.nodePad; for (let i = 0; i + 1 < pts.length; i++) if (dSeg(c.px, c.py, pts[i], pts[i + 1]) < r) { n++; break; } } return n; };
  const xs = (ln, pts) => { let n = 0; for (const o of lines) { if (o === ln || o.a === ln.a || o.a === ln.b || o.b === ln.a || o.b === ln.b) continue; let hit = false; for (let i = 0; i + 1 < pts.length && !hit; i++) for (let j = 0; j + 1 < o.pcb.length && !hit; j++) if (segX(pts[i], pts[i + 1], o.pcb[j], o.pcb[j + 1])) hit = true; if (hit) n++; } return n; };
  for (const ln of lines) { ln.arc = ln.pcb === ln.pts; ln.pcb = variants(ln)[0]; } // 格子挪過：照新位置重算
  const pick = () => { for (let it = 0; it < TAL_FIX.passes; it++) {
    let changed = false;
    for (const ln of lines) {
      const vs = variants(ln); if (vs.length < 2) continue;
      const sc = vs.map((v, i) => thru(ln, v) * 100 + xs(ln, v) + (i >= 2 ? 0.5 : 0)), best = sc.indexOf(Math.min(...sc));
      if (vs[best] !== ln.pcb && sc[best] < (thru(ln, ln.pcb) * 100 + xs(ln, ln.pcb))) { ln.pcb = vs[best]; changed = true; }
    }
    if (!changed) break;
  } };
  pick();
  // 兩種走法都會穿過的：把被穿過的那格往旁邊推開一點（離線剛好讓出外圈），再挑一次走法
  let nudged = false;
  for (const ln of lines) for (const c of cells) {
    if (c.id === ln.a || c.id === ln.b || c.id === 'T000') continue;
    const r = rOf(c) * TAL_FIX.nodePad + 0.06, pts = ln.pcb;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1e-9; let t = ((c.px - a[0]) * vx + (c.py - a[1]) * vy) / L; t = Math.max(0, Math.min(1, t));
      const qx = a[0] + t * vx, qy = a[1] + t * vy; let dx = c.px - qx, dy = c.py - qy; const d = Math.hypot(dx, dy); if (d >= r) continue;
      if (d < 1e-6) { dx = -vy; dy = vx; } const k = Math.hypot(dx, dy); c.px = qx + dx / k * r; c.py = qy + dy / k * r; nudged = true;
    }
  }
  if (nudged) { for (const ln of lines) if (!ln.arc) { ln.pcb = variants(ln)[0]; const A = byId.get(ln.a), B = byId.get(ln.b); if (ln.pts.length === 2) ln.pts = [[A.px, A.py], [B.px, B.py]]; } pick(); }
}
// 機率操控小標題放哪：每排頭、尾、兩側找幾個位置，挑離格子和線最遠的（字框當成 寬＝字數×0.42、高 0.45 盤面單位）
function talCtlLabelPlace(rows, cells, lines, byId) {
  const segD = (px, py, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1e-9; let t = ((px - a[0]) * vx + (py - a[1]) * vy) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy); };
  for (const R of rows) {
    const cs = R.ids.map(id => byId.get(id)), f = cs[0], mid = byId.get(rows[1].ids[2]), w = R.label.length * 0.42, h = 0.45, cand = [];
    let nx = -R.uy, ny = R.ux; const me = cs[2]; if ((me.px - mid.px) * nx + (me.py - mid.py) * ny < 0) { nx = -nx; ny = -ny; } // n：從中間那排往這排外面
    for (const d of [1.2, 1.45, 1.7]) for (const e of [0, 0.35, -0.35]) cand.push([f.px - R.ux * d + nx * e, f.py - R.uy * d + ny * e]); // 排頭（可以往兩側挪一點）
    for (let d = 0.9; d <= 2.3; d += 0.1) for (let e = -0.7; e <= 0.71; e += 0.1) cand.push([f.px - R.ux * d + nx * e, f.py - R.uy * d + ny * e]); // 工單73 二.7：排頭附近細找（「指定武器」原本的位置碰到 PACK3 紅點）
    if (R.kind !== 'item') for (let i = 0; i + 1 < cs.length; i++) for (const e of [0.85, 1.0]) cand.push([(cs[i].px + cs[i + 1].px) / 2 + nx * e, (cs[i].py + cs[i + 1].py) / 2 + ny * e]); // 外側（不是夾在兩排中間）
    let best = null, bs = -1e9;
    for (const [x, y] of cand) {
      const pts = []; for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const v of [-0.5, 0, 0.5]) pts.push([x + R.ux * u * w - R.uy * v * h, y + R.uy * u * w + R.ux * v * h]); // 字框（跟著那排斜）上的取樣點
      let dc = 1e9, dl = 1e9;
      for (const c of cells) for (const [px, py] of pts) { const nk = c.big ? 1.375 : 1, o = 0.4 * nk - 0.03; dc = Math.min(dc, Math.hypot(c.px - px, c.py - py) - 0.51 * nk, Math.hypot(c.px + o - px, c.py - o - py) - 0.22); } // 工單73 二.7：格子右上角的紅點也算（不碰 PACK3 紅點）
      for (const o of rows) if (o !== R && o.x != null) for (const [px, py] of pts) dc = Math.min(dc, Math.hypot(o.x - px, o.y - py) - o.label.length * 0.24); // 已經放好的標題
      for (const ln of lines) for (let i = 0; i + 1 < ln.pcb.length; i++) for (const [px, py] of pts) dl = Math.min(dl, segD(px, py, ln.pcb[i], ln.pcb[i + 1]));
      const sc = Math.min(dc, 0.6) * 3 + Math.min(dl, 0.3) * 2 - Math.hypot(x - f.px, y - f.py) * 0.05; // 先不碰格子、再不壓線、再靠近那排開頭
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    R.x = best[0]; R.y = best[1]; R.ang = Math.atan2(R.uy, R.ux);
  }
}
const TALENT_BOARD = (() => {
  const cells = [], byId = new Map();
  for (const line of TALENT_ROWS.trim().split('\n')) {
    const [id, ring, branch, name, say, cost, links, key] = line.split('|');
    const eff = {}, later = [], todo = [];
    for (const kv of (key || '').split(';').filter(Boolean)) {
      const [k, v] = kv.split(':');
      if (TALENT_LATER_KEYS.some(p => k.startsWith(p))) later.push(k);
      else if (TALENT_TODO_KEYS.includes(k)) todo.push(k);
      else eff[k] = (eff[k] || 0) + Number(v);
    }
    const c = { id, ring: Number(ring), branch, def: { id, name, say, eff }, cost: Number(cost), links: links.split('/').filter(Boolean), later, todo, nb: [] };
    cells.push(c); byId.set(id, c);
  }
  // 工單28：排版工具新加的格子（還沒有效果程式：標「新效果待做」，畫灰色虛框、點不了）
  const D = typeof TALENT_DATA !== 'undefined' && TALENT_DATA ? TALENT_DATA : null;
  const RT = new Map(((D && D.routes) || []).map(r => [r.id, r]));
  for (const a of (D && D.added) || []) {
    if (byId.has(a.id)) continue;
    const R = RT.get(a.route) || {}, ring = Number(a.ring) || 1;
    const c = { id: a.id, ring, branch: `${R.name || a.route}/新加`, def: { id: a.id, name: a.name || '新天賦', say: a.say || '', eff: {} }, cost: (D.ringCost || [])[ring] || 0, links: (a.links || []).filter(n => n !== a.id), later: [], todo: ['新效果待做'], nb: [], added: true };
    cells.push(c); byId.set(c.id, c);
  }
  // 連線：兩邊任何一邊寫了就算連著
  for (const c of cells) for (const n of c.links) { const o = byId.get(n); if (!o) continue; if (!c.nb.includes(n)) c.nb.push(n); if (!o.nb.includes(c.id)) o.nb.push(c.id); }
  // 分類、顏色、圖示
  for (const c of cells) {
    const pre = c.id.replace(/[0-9a-c]+$/, '');
    if (c.added) { const r = (D.cells[c.id] || D.added.find(a => a.id === c.id) || {}).route; c.sector = TALENT_COLOR_ROUTE_SECTOR[r] || 'inner'; c.icon = (RT.get(r) || {}).icon || 'ic_gear'; continue; }
    if (c.id === 'T000') { c.sector = 'core'; c.icon = 'ic_weapon'; }
    else if (TAL_SECTOR[pre]) { c.sector = TAL_SECTOR[pre].el; c.icon = `ic_${c.sector}`; }
    else if (pre === 'C') c.sector = 'combo';
    else if (pre === 'W') { c.sector = 'weak'; c.icon = /ctrlc|ctrlz|bksp/.test(Object.keys(c.def.eff).join()) ? 'ic_hourglass' : 'ic_jackal'; c.chapter = Number(c.id.slice(1, 3)); } // 工單21：按鍵升級格用沙漏圖示
    else if (pre === 'CTL' || c.id === 'CTLX') { const ks = Object.keys(c.def.eff).join(); c.sector = 'ctl'; c.icon = /banElem/.test(ks) ? 'ic_lock' : /boostItem/.test(ks) ? 'ic_shop' : 'ic_moneybag'; }
    else if (pre === 'WCAP') { c.sector = 'inner'; c.icon = 'ic_weapon'; }
    else {
      c.sector = 'inner';
      const k = Object.keys(c.def.eff)[0] || '';
      c.icon = { atk: 'ic_weapon', rate: 'ic_gear', lifePct: 'ic_life', dmgReduce: 'ic_life', eShield: 'ic_life', startGold: 'ic_gold', shardPct: 'ic_shard', pickSlots: 'ic_blocks', packExpand: 'ic_pack', packRow: 'ic_pack', reservePack: 'ic_pack', rerollUnlock: 'ic_shop', rerollMax: 'ic_shop', lockN: 'ic_lock', shopSlot: 'ic_shop', critUnlock: 'ic_weapon', crit: 'ic_weapon', maxTierUp: 'ic_blocks', compile: 'ic_blocks' }[k] || 'ic_gear';
    }
  }
  // 組合格的「詛」：分支字是「組合/毒詛咒」這種，第二個屬性取最後一個字
  for (const c of cells) if (c.sector === 'combo') {
    const t = c.branch.split('/')[1], M = { 冰: 'ice', 毒: 'poison', 咒: 'curse', 火: 'fire', 雷: 'bolt' };
    c.combo = [M[t[0]] || 'curse', M[t[t.length - 1]]]; c.icon = `ic_${c.combo[0]}`;
  }
  // 工單27：美術單03 天賦圖示（A125～A129 切成 ti_*.png，36 個）照格子的效果換上；對不到的格子照舊用 ic_*
  for (const c of cells) { if (c.added) continue; const t = talNewIcon(c); if (t) c.icon = t; }
  // ---- 工單28：路線、大／小、改過的字、位置都照 talentlib/talents.js（talentlab.html 匯出的） ----
  // 效果數字和價錢照舊只看 balance.js；路線沒寫到的格子歸「其他」
  for (const c of cells) {
    const o = (D && D.cells && D.cells[c.id]) || (D && D.added && D.added.find(a => a.id === c.id)) || {};
    c.route = o.route || c.sector;
    if (c.route === 'weap') { c.sector = 'weap'; c.icon = talNewIcon(c); } // 工單50：破解王改用途的 18 格變「武器改造」
    c.big = !!o.big;
    if (o.name) c.def.name = o.name;
    if (o.say) c.def.say = o.say;
    if (o.pos) c.manual = o.pos;
  }
  const libCells = cells.map(c => ({ id: c.id, ring: c.ring, route: c.route, big: c.big, links: c.links, pos: c.manual || null }));
  let pos = D && D.layout && D.layout.pos, bends = D && D.layout && D.layout.bends;
  if (!pos || cells.some(c => !pos[c.id]) || typeof TALENTLIB === 'undefined') {
    // 資料裡沒有排好的位置（例如工具新加了格子還沒重排）：當場排一次
    const out = typeof TALENTLIB !== 'undefined' ? TALENTLIB.layout(libCells, (D && D.routes) || []) : { pos: {}, bends: {} };
    pos = out.pos; bends = out.bends;
  }
  for (const c of cells) if (c.manual) pos[c.id] = c.manual;
  const straight = !!(D && D.layout && D.layout.edges); // 工單50：第二版漏斗網＝直線（照預覽），雷＋冰組合兩條是繞外圈的弧（arcs 已取點）
  if (!straight && typeof TALENTLIB !== 'undefined' && (!bends || cells.some(c => c.manual))) bends = TALENTLIB.routeEdges(libCells, pos).bends;
  let maxR = 0;
  for (const c of cells) { const p = pos[c.id] || [0, 0]; c.px = p[0]; c.py = p[1]; }
  // 工單72 §八：機率操控區三排拉開（中間「指定武器」不動，「不要出」往裡、「多出」往外各推到 TAL_FIX.ctlGap），每排一個小標題
  const ctlRows = [];
  { const B = id => byId.get(id), ok = [1, 2, 3, 4, 5].every(i => B(`CTL0${i}`) && B(`CTL${i + 10}`) && B(`CTL${String(i + 5).padStart(2, '0')}`));
    if (ok) {
      for (let i = 1; i <= 5; i++) {
        const ban = B(`CTL0${i}`), it = B(`CTL${i + 10}`), el = B(`CTL${String(i + 5).padStart(2, '0')}`);
        let nx = el.px - ban.px, ny = el.py - ban.py; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
        ban.px = it.px - nx * TAL_FIX.ctlGap; ban.py = it.py - ny * TAL_FIX.ctlGap; el.px = it.px + nx * TAL_FIX.ctlGap; el.py = it.py + ny * TAL_FIX.ctlGap;
      }
      const a = B('CTL11'), z = B('CTL15'); let ux = z.px - a.px, uy = z.py - a.py; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
      for (const [ids, label, kind] of [[['CTL01', 'CTL02', 'CTL03', 'CTL04', 'CTL05'], '不要出', 'ban'], [['CTL11', 'CTL12', 'CTL13', 'CTL14', 'CTL15'], '指定武器', 'item'], [['CTL06', 'CTL07', 'CTL08', 'CTL09', 'CTL10'], '多出', 'elem']]) ctlRows.push({ label, kind, ids, ux, uy });
    }
  }
  { // 工單61 F4：沒有線相連的兩格離太近（看起來像連著）→ 互相推開到 TAL_SPREAD.minGap 以上；有線相連的不管。起點、繞弧線的兩端不動
    const fixed = new Set(['T000']); if (straight && D.layout.arcs) for (const k of Object.keys(D.layout.arcs)) for (const id of k.split('|')) fixed.add(id);
    const linked = (a, b) => a.nb.includes(b.id), G2 = TAL_SPREAD.minGap;
    for (let it = 0; it < TAL_SPREAD.iters; it++) {
      let moved = false;
      for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i], b = cells[j]; if (linked(a, b)) continue;
        let dx = b.px - a.px, dy = b.py - a.py, d = Math.hypot(dx, dy); if (d >= G2) continue;
        if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
        const fa = fixed.has(a.id), fb = fixed.has(b.id); if (fa && fb) continue;
        const push = (G2 - d) * 0.5 * TAL_SPREAD.step, ux = dx / d, uy = dy / d;
        if (!fa) { a.px -= ux * push * (fb ? 2 : 1); a.py -= uy * push * (fb ? 2 : 1); }
        if (!fb) { b.px += ux * push * (fa ? 2 : 1); b.py += uy * push * (fa ? 2 : 1); }
        moved = true;
      }
      if (!moved) break;
    }
  }
  { // 工單72 §八：有線相連、但離太近（框疊在一起）的兩格，外面那格沿著線往外推到 TAL_FIX.linkMin
    for (let it = 0; it < 6; it++) for (const c of cells) for (const n of c.nb) {
      const o = byId.get(n); if (!o || n < c.id) continue;
      let dx = o.px - c.px, dy = o.py - c.py; const d = Math.hypot(dx, dy); if (d >= TAL_FIX.linkMin || d < 1e-6) continue;
      const out = Math.hypot(o.px, o.py) >= Math.hypot(c.px, c.py) ? o : c, inn = out === o ? c : o;
      let ux = out.px - inn.px, uy = out.py - inn.py; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
      const mv = TAL_FIX.linkMin - d; out.px += ux * mv; out.py += uy * mv;
      for (const m of out.nb) { const q = byId.get(m); if (q !== inn && q.nb.length === 1) { q.px += ux * mv; q.py += uy * mv; } } // 後面只連它一格的（線的末端）跟著挪，不會被擠到
    }
  }
  for (const c of cells) maxR = Math.max(maxR, Math.hypot(c.px, c.py));
  // 每條線的走法（PCB 走線：一段直的＋一段 45 度斜的；點列是盤面座標）
  const lines = [];
  for (const c of cells) for (const n of c.nb) {
    if (n < c.id) continue;
    const o = byId.get(n), k = c.id < n ? c.id + '|' + n : n + '|' + c.id;
    const arc = straight && D.layout.arcs && D.layout.arcs[k];
    const pts = arc ? (arc[0][0] === c.px && arc[0][1] === c.py ? arc.slice() : arc.slice().reverse()) : straight ? [[c.px, c.py], [o.px, o.py]] : typeof TALENTLIB !== 'undefined' ? TALENTLIB.path([c.px, c.py], [o.px, o.py], (bends || {})[k] || 'a') : [[c.px, c.py], [o.px, c.py], [o.px, o.py]];
    // 工單54 T3：B 綠色電路板款的走線＝只走橫、直和 45 度（先直走、最後一段 45 度斜進去，轉角一個焊點）；弧線照舊
    const x1 = c.px, y1 = c.py, x2 = o.px, y2 = o.py, dx = x2 - x1, dy = y2 - y1;
    const pcb = arc ? pts : Math.abs(dx) > Math.abs(dy) ? [[x1, y1], [x2 - Math.sign(dx) * Math.abs(dy), y1], [x2, y2]] : [[x1, y1], [x1, y2 - Math.sign(dy) * Math.abs(dx)], [x2, y2]];
    lines.push({ a: c.id, b: n, pts, pcb, rev: Math.hypot(x1, y1) > Math.hypot(x2, y2) }); // rev：a 在外圈（畫光點要從裡往外流，倒過來畫）
  }
  talRouteFix(cells, lines);
  talCtlLabelPlace(ctlRows, cells, lines, byId);
  return { cells, byId, lines, maxR, routes: (D && D.routes) || [], ctlRows };
})();
const TALENT_COLOR = { weap: '#9aa8bc', fire: '#ff6a1a', ice: '#4fd8ff', poison: '#6aff3a', bolt: '#ffe81a', curse: '#b057ff', inner: '#ffffff', core: '#ffd34d', weak: '#ff2a4a', ctl: '#00f0b0', combo: '#ffffff' }; // 工單54 T2：跟 talentlib/talents.js 的 12 色同一套
const TALENT_SECTOR_NAME = { weap: '武器改造', fire: '火', ice: '冰', poison: '毒', bolt: '雷', curse: '詛咒', inner: '內圈', core: '起點', weak: '削弱', ctl: '機率操控', combo: '組合' };

/* ---------------- 點亮狀態（存在累積進度 META.talent） ---------------- */
// lit：點亮的格；seen：迷霧已揭開的格（洗點也保留）
function freshTalent() { return { v: 14, tree: TAL_TREE, lit: ['T000'], seen: ['T000', ...TALENT_BOARD.byId.get('T000').nb] }; }
const TAL_TREE = 18; // 天賦盤排法的版本（換連線就改）
function talState() {
  if (!META.talent || META.talent.v !== 14 || !Array.isArray(META.talent.lit)) META.talent = freshTalent();
  const t = META.talent;
  t.lit = t.lit.filter(id => TALENT_BOARD.byId.has(id));
  if (!t.lit.includes('T000')) t.lit.unshift('T000');
  if (!Array.isArray(t.seen)) t.seen = freshTalent().seen;
  if (t.tree !== TAL_TREE) { t.tree = TAL_TREE; for (const id of t.lit) for (const n of TALENT_BOARD.byId.get(id).nb) if (!t.seen.includes(n)) t.seen.push(n); } // 平衡單18：盤面換連線，舊存檔點亮的格子把新的鄰居揭開（不然會點不到）
  return t;
}
let talCacheKey = '', talCache = {};
// 天賦效果：同一種加在一起，例如 tal('fireDmg') → 0.15（不含留工單15、還沒做的效果）
function tal(key) { return talOnly(key) + runPickEff(key); }
// 工單23：一局進行中只看開局快照 G.talLit；沒在玩（輸了、通關、還沒開局）才看現在點亮的
function runTalLit() { return typeof G !== 'undefined' && G && Array.isArray(G.talLit) && !G.noSave && G.phase !== 'lost' && G.phase !== 'clear' ? G.talLit : null; }
function talNextRun(id) { const r = runTalLit(); return !!r && isLit(id) && !r.includes(id); } // 局中點的：下一局生效
function talOnly(key) {
  if (typeof META === 'undefined' || !META) return 0;
  const lit = runTalLit() || talState().lit;
  const k = lit.join(',');
  if (k !== talCacheKey) {
    talCacheKey = k; talCache = {};
    for (const id of lit) for (const [e, v] of Object.entries(TALENT_BOARD.byId.get(id).def.eff || {})) talCache[e] = (talCache[e] || 0) + v;
  }
  return talCache[key] || 0;
}
// 這一局三選一拿到的屬性特別選項（工單09），效果跟天賦疊在一起算
function runPickEff(key) {
  if (typeof G === 'undefined' || !G || !G.elemPicks) return 0;
  let v = 0;
  for (const [el, n] of Object.entries(G.elemPicks)) { const e = ELEM_PICKS[el] && ELEM_PICKS[el].eff[key]; if (e) v += e * n; }
  return v;
}
function isLit(id) { return talState().lit.includes(id); }
function isSeen(id) { const t = talState(); return t.lit.includes(id) || t.seen.includes(id); }
// 點亮上限：開局 10 格，每打倒一隻「新的」王 +6，最多 80（不含中心）
function talCap() { const ov = typeof CHEAT !== 'undefined' && CHEAT.capOv; if (ov) return ov; const n = (META.bossNew || []).length; return Math.min(TALENT_RULES.litMax, TALENT_RULES.litStart + TALENT_RULES.litPerBoss * n); } // 工單32：測試模式「天賦全開」才有 capOv
function talCount() { return talState().lit.length - 1; }
function talFull() { return talCount() >= talCap(); }
// 工單16 終極天賦：每條分支最後一顆（balance.js 的 ULT_TALENTS），主線通關（META.mainClear）才點得到
function isUlt(id) { return ULT_TALENTS.includes(id); }
// 工單18 紅點：晶片夠、點得到、還沒點過（點一下看過就消失；晶片不夠也不顯示）
const TAL_SHOW_PRICE = false;
// 工單57 B6：可以點的格子提示（呼吸：每 TAL_HINT.T 秒一亮一暗）
const TAL_HINT = { T: 1.6, lo: 0.3, hi: 1, glowA: 0.55, poor: 0.55, off: 0.22, miniR: 3.2 };
function talCanBuy(c) { return canReach(c.id) && !talFull() && META.shards >= c.cost; }
function talBreath(now) { return 0.5 - 0.5 * Math.cos(now * Math.PI * 2 / TAL_HINT.T); }
function talDot(id) {
  const c = TALENT_BOARD.byId.get(id);
  return !!c && canReach(id) && !talFull() && META.shards >= c.cost && !(META.dotSeen || []).includes(id);
}
function talAnyDot() { return TALENT_BOARD.cells.some(c => talDot(c.id) && !(META.dotHome || []).includes(c.id)); } // 工單52 D3：主畫面天賦鈕的紅點，打開天賦盤一次就消失，等有新的點得起的格子才再亮
function talDotHomeSeen() { if (!META.dotHome) META.dotHome = []; let ch = false; for (const c of TALENT_BOARD.cells) if (talDot(c.id) && !META.dotHome.includes(c.id)) { META.dotHome.push(c.id); ch = true; } if (ch) saveMeta(); }
function talDotSeen(id) { if (!META.dotSeen) META.dotSeen = []; if (!META.dotSeen.includes(id)) { META.dotSeen.push(id); saveMeta(); } }
function ultLocked(id) { return isUlt(id) && !(typeof META !== 'undefined' && META && META.mainClear) && !(typeof CHEAT !== 'undefined' && CHEAT.capOv); }
// 工單43：天賦按王分段開放（balance.js TAL_GATE）：要打倒第幾章的王才點得到；0＝開局就開
const TAL_GATE_OF = (() => { const m = new Map(); for (const [ch, ids] of Object.entries(TAL_GATE.ch)) for (const id of ids.split(/\s+/)) m.set(id, Number(ch)); return m; })();
function talGate(id) { if (id === 'T000') return 0; const g = TAL_GATE_OF.get(id); if (g != null) return g; const c = TALENT_BOARD.byId.get(id); return c ? TAL_GATE.ring[c.ring] || 0 : 0; }
function talGateCleared() { return Math.max(0, ...((typeof META !== 'undefined' && META && META.bossNew) || []).filter(c => c >= 1 && c <= CHAPTER_N)); }
function gateLocked(id) { return !TAL_GATE.off && talGate(id) > talGateCleared() && !(typeof CHEAT !== 'undefined' && CHEAT.capOv); }
function gateText(id) { const g = talGate(id); return `打倒第 ${g} 章「${bossFull(g)}」才開放`; }
// 工單69 七：解鎖跟著天賦走（取代工單43「洗點不收回」）：META.unlocked 只算「現在點亮」的解鎖格給的道具；
// 洗點後沒點亮的，商店就不賣（舊存檔每次讀都照現在點亮的重算，舊的「洗點不收回」清單會自動修正）。局內開局拍快照（G.unlocked），局中洗點下一局才生效
function itemUnlockIds(c) { return c ? Object.keys(c.def.eff).filter(k => k.startsWith('unlockItem_')).map(k => k.slice(11)) : []; }
function metaUnlocked() {
  if (typeof META === 'undefined' || !META) return [];
  const u = [];
  for (const id of talState().lit) for (const it of itemUnlockIds(TALENT_BOARD.byId.get(id))) if (!u.includes(it)) u.push(it);
  META.unlocked = u;
  return u;
}
// 點得到：看得到、還沒點、旁邊有已點亮的格子（終極天賦要先主線通關）
function canReach(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!c || c.added || isLit(id) || !isSeen(id) || ultLocked(id) || gateLocked(id)) return false; // 工單43：還沒打倒那章的王 // 工單28：新加還沒做效果的格子點不了
  return c.nb.some(isLit);
}
function lightTalent(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!canReach(id) || talFull() || META.shards < c.cost) return false;
  META.shards -= c.cost;
  const t = talState();
  const had = metaUnlocked().slice();
  t.lit.push(id);
  const got = itemUnlockIds(c).filter(it => !had.includes(it)); // 工單43：第一次解鎖的道具跳小卡
  metaUnlocked();
  if (got.length && typeof showUnlockCard === 'function') showUnlockCard(got);
  const fresh = [];
  for (const n of c.nb) if (!t.seen.includes(n)) { t.seen.push(n); fresh.push(n); } // 揭開旁邊的格子
  if (fresh.length) talSand = { from: id, cells: fresh, t0: performance.now() / 1000, parts: [] }; // 工單20（挑款④B）：沙浪推開
  saveMeta();
  return true;
}
// 工單20（pick5 細沙迷霧 B）：點亮後，新揭開的格子一圈沙浪往外推開（邊緣不規則），邊上的沙往外噴
let talSand = null;
const TAL_SAND_T = 1.0;
function talSandK(now) { if (!talSand) return null; const k = (now - talSand.t0) / TAL_SAND_T; return k >= 1.6 ? (talSand = null) : k; }
function talSandHash(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function talentSpent() { return talState().lit.reduce((a, id) => a + TALENT_BOARD.byId.get(id).cost, 0); }
// 免費洗點：全部退回晶片，迷霧保留已揭開的
function resetTalents() {
  const t = talState();
  const back = talentSpent();
  META.shards += back;
  t.lit = ['T000'];
  metaUnlocked(); // 工單69 七：洗點後解鎖跟著收回（下一局商店不賣）
  saveMeta();
  return back;
}
// 工單57 B2：Ctrl+Z 退一格——只能退這次進天賦頁剛點的格子（晶片全退、揭開的格子蓋回去），可以一直退到進來時的樣子；離開天賦頁就算定了
const talUndo = [];
function talUndoReset() { talUndo.length = 0; }
function talUndoOne() {
  const u = talUndo.pop();
  if (!u) { toast('這次進來還沒點新的格子'); return; }
  const t = talState(), i = t.lit.lastIndexOf(u.id);
  if (i < 0) { talUndoOne(); return; }
  t.lit.splice(i, 1);
  t.seen = u.seen;
  META.unlocked = u.unlocked;
  META.shards += u.cost;
  saveMeta();
  TV.sel = u.id; TV.glow = null; talSand = null;
  toast(`↩ ${TALENT_BOARD.byId.get(u.id).def.name} 退回，${iconHTML('ic_shard', '💎')} +${u.cost}`);
  renderTalents();
}
// 工單42（平衡單12 #6）：洗點價錢。前 3 次免費，第 4 次起 500、1000…最多 5000；主線通關後最多 2500（奇點編譯洗盤價），也能用洗盤券
function washPrice() {
  const n = META.washN || 0;
  if (n < TAL_WASH.free) return 0;
  const p = Math.min(TAL_WASH.max, TAL_WASH.step * (n - TAL_WASH.free + 1));
  return META.mainClear ? Math.min(p, SINGULARITY.washCost) : p;
}
function washTicket() { return !!META.mainClear && washPrice() > 0 && (META.tickets || 0) > 0; }
function washLabel() {
  const p = washPrice(), left = TAL_WASH.free - (META.washN || 0);
  // 工單57 B1：「免費洗點」改名「重灌天賦」，小字寫免費剩幾次；用完寫要幾晶片
  if (p <= 0) return `重灌天賦<small>免費剩 ${left} 次</small>`;
  return washTicket() ? '重灌天賦<small>🎟 用 1 張洗盤券</small>' : `重灌天賦<small>${iconHTML('ic_shard', '💎')} ${p} 晶片</small>`;
}
// 洗點（玩家按的）：退回晶片、扣洗點費、算次數；作弊面板的一鍵洗點直接用 resetTalents（不收費、不算次數）
function washTalents() {
  const p = washPrice(), tk = washTicket();
  if (!tk && META.shards + talentSpent() < p) return null; // 晶片不夠
  const back = resetTalents();
  if (tk) META.tickets -= 1; else META.shards -= p;
  META.washN = (META.washN || 0) + 1;
  saveMeta();
  return { back, p: tk ? 0 : p, tk };
}
// 舊存檔：拿掉舊的 5 個永久升級、舊的 61 格天賦樹，花掉的全部換成資料晶片退回
const OLD_TAL_COST = [0, 1, 3, 6, 10];
function oldTalentCost(id) {
  if (id === 'core') return 0;
  let m = /^(fire|ice|poison|bolt|curse|gold)(\d|Big)$/.exec(id);
  if (m) { if (m[2] === 'Big') return 20; const n = Number(m[2]); return OLD_TAL_COST[n === 1 ? 1 : n === 2 ? 2 : n <= 5 ? 3 : 4]; }
  if (/^gold[89]$/.test(id)) return OLD_TAL_COST[4];
  m = /^gen(\d+)$/.exec(id);
  if (m) return Number(m[1]) <= 6 ? OLD_TAL_COST[2] : OLD_TAL_COST[4];
  return 0;
}
// 平衡單18補 三：新天賦盤有些格子變便宜，重灌只退新價錢。舊存檔（還沒記 tree）第一次讀到新盤時，把點亮格子的「舊價 − 新價」加總，大於 0 就一次補成晶片。
// 每一頁天賦各算各的（每頁都是自己花晶片點的）；補過的那頁記 repriced，晶片和記號在同一份存檔一起存，不會重複領
const TAL_OLD_COST = (() => { const o = new Map(); for (const [p, ids] of Object.entries(TAL_COST_V72)) for (const id of ids.split(' ')) o.set(id, Number(p)); return o; })();
function talRepriceDiff(lit) { let d = 0; for (const id of new Set(lit)) { const c = TALENT_BOARD.byId.get(id); if (c && TAL_OLD_COST.has(id)) d += TAL_OLD_COST.get(id) - c.cost; } return d; }
function talReprice(m) {
  let back = 0;
  const P = m.talPages || {}, pages = (P.pages || []).filter((_, i) => i !== (P.cur || 0)); // 現在這頁在 pages 裡有一份舊副本，只算 m.talent 那份
  for (const t of [m.talent, ...pages]) {
    if (!t || t.v !== 14 || t.tree != null || t.repriced || !Array.isArray(t.lit)) continue;
    t.repriced = TAL_TREE; back += Math.max(0, talRepriceDiff(t.lit));
  }
  if (back > 0) { m.shards = (m.shards || 0) + back; m.repriceBack = (m.repriceBack || 0) + back; m.repriceNote = back; }
  if (m.repriceNote) setTimeout(() => { const n = META.repriceNote; if (!n) return; delete META.repriceNote; saveMeta(); toast(`天賦降價：補你差額 ${iconHTML('ic_shard', '💎')} ${n}`, 3500); }, 600);
  return back;
}
// 平衡單18補 五：「自動排最強」每局免費幾次＝點亮的格數（照開局快照）；這一局用掉幾次記在 G.autoUsed。免費用完、或一格都沒點＝看廣告（廣告單再接）
function autoBestFreeMax() { return tal('autoBest'); }
function autoBestFreeLeft() { return Math.max(0, autoBestFreeMax() - ((G && G.autoUsed) || 0)); }
function autoBestFreeUse() { if (autoBestFreeLeft() <= 0) return false; G.autoUsed = (G.autoUsed || 0) + 1; return true; } // 有免費就扣一次、回 true；沒有回 false（廣告單：false 就先看廣告）
function migrateMeta(m) {
  let refund = 0;
  if (m.upg && typeof m.upg === 'object') { refund = legacyRefund(m.upg); delete m.upg; }
  if (m.talent && m.talent.v !== 14 && Array.isArray(m.talent.lit)) { for (const id of m.talent.lit) refund += oldTalentCost(id); m.talent = null; }
  if (refund > 0) { m.shards = (m.shards || 0) + refund; m.refunded = (m.refunded || 0) + refund; m.refundNote = refund; }
  if (!m.talent) m.talent = freshTalent();
  talReprice(m);
  return refund;
}

/* ---------------- 工單15：天賦分頁（每頁存自己的配點，一鍵切換） ----------------
 * 第 1 頁免費；第 2 頁看廣告開（一天一次，開到當地午夜），每看一次累積 +1，30 次永久開；第 3 頁起付費（測試用假付款）
 * 頁數、30 次、價錢在 balance.js 的 TAL_PAGES */
function talPages() {
  if (!META.talPages) META.talPages = { cur: 0, pages: [], adCount: 0, adDay: '', owned: [] };
  return META.talPages;
}
function talDay() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function talPageOpen(i) {
  const P = talPages();
  if (i === 0) return true;
  if (i === 1) return P.adCount >= TAL_PAGES.adNeed || P.adDay === talDay();
  return !!P.owned[i];
}
// 看一次第 2 頁廣告（auto＝買了去除廣告，每天登入自動算一次）
function talPageAdMark() {
  const P = talPages();
  if (P.adDay === talDay()) return;
  P.adDay = talDay();
  P.adCount = Math.min(TAL_PAGES.adNeed, P.adCount + 1);
}
function talPageSwitch(i) {
  const P = talPages();
  if (i === P.cur) return;
  talUndo.length = 0; // 換配置就不能退了
  P.pages[P.cur] = META.talent;
  META.talent = P.pages[i] || freshTalent();
  P.cur = i;
  talCacheKey = '';
  TV.sel = null;
  saveMeta();
  renderTalents();
}
const TAL_PAGE_SAY = '可以多存一套天賦配點，隨時切換';
function talPageFix() { const P = talPages(); if (!talPageOpen(P.cur)) talPageSwitch(0); }
function talPageTap(i) {
  if (i === 1 && META.pg2Seen !== todayStr()) { META.pg2Seen = todayStr(); saveMeta(); renderTalPages(); } // 工單52 D3：紅點點過一次就消失
  if (talPageOpen(i)) { talPageSwitch(i); return; }
  if (i === 1 && typeof adFree === 'function' && adFree()) toast(TAL_PAGE_SAY); // 工單57 B5：跳一句說明（有視窗的寫在視窗裡）
  if (i === 1) showAd(`天賦配置 2（今天可以用）\n${TAL_PAGE_SAY}`, () => { talPageAdMark(); saveMeta(); talPageSwitch(1); });
  else showPay(`天賦配置 ${i + 1}（永久）\n${TAL_PAGE_SAY}`, TAL_PAGES.price, () => { talPages().owned[i] = true; saveMeta(); talPageSwitch(i); });
}
function renderTalPages() {
  const box = talEl('talPages');
  if (!box) return;
  const P = talPages();
  let h = '';
  for (let i = 0; i < TAL_PAGES.count; i++) {
    const open = talPageOpen(i);
    const tag = open ? '' : i === 1 ? (META.noAds ? ' 🔒' : ' 📺') : ' 🔒'; // 工單57 B5：電視＝看廣告、鎖＝購買
    const dot = i === 1 && !open && !META.noAds && META.pg2Seen !== todayStr() ? '<i class="rdot"></i>' : ''; // 工單18：第 2 頁今天還沒看廣告開；工單52 D3：點過一次今天就不再亮
    h += `<button type="button" data-p="${i}" class="${i === P.cur ? 'on' : ''}${open ? '' : ' shut'}">配置 ${i + 1}${tag}${dot}</button>`;
  }
  const perm = P.adCount >= TAL_PAGES.adNeed;
  h += `<span class="tp-note">${perm ? '配置 2 已永久開' : `已累積 ${P.adCount}/${TAL_PAGES.adNeed}`}</span>`;
  box.innerHTML = h;
}

/* ---------------- 天賦畫面：一指拖、兩指縮放、點一格跳小卡片 ---------------- */
const TV = { x: 0, y: 0, k: 1.9, sel: null, W: 390, H: 560, S: 27 };
let talCv = null, talCtx = null, talPtrs = new Map(), talPinch = null, talDown = null;
function talEl(id) { return document.getElementById(id); }
function talSetup() {
  talCv = talEl('talCanvas');
  if (!talCv || talCtx) return;
  talCtx = talCv.getContext('2d');
  talCv.addEventListener('pointerdown', ev => {
    talCv.setPointerCapture(ev.pointerId);
    talPtrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (talPtrs.size === 1) talDown = { x: ev.clientX, y: ev.clientY, vx: TV.x, vy: TV.y, moved: false };
    else if (talPtrs.size === 2) {
      const [a, b] = [...talPtrs.values()];
      talPinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: TV.k, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vx: TV.x, vy: TV.y };
      if (talDown) talDown.moved = true;
    }
  });
  talCv.addEventListener('pointermove', ev => {
    if (!talPtrs.has(ev.pointerId)) return;
    talPtrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const sc = talScale();
    if (talPtrs.size >= 2 && talPinch) {
      const [a, b] = [...talPtrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const k = Math.max(TAL_ZOOM[0], Math.min(TAL_ZOOM[1], talPinch.k * d / Math.max(1, talPinch.d)));
      const mx = (talPinch.mx - talRect().left) / sc - TV.W / 2, my = (talPinch.my - talRect().top) / sc - TV.H / 2;
      const nx = ((a.x + b.x) / 2 - talRect().left) / sc - TV.W / 2, ny = ((a.y + b.y) / 2 - talRect().top) / sc - TV.H / 2;
      TV.k = k;
      TV.x = nx - (mx - talPinch.vx) * (k / talPinch.k);
      TV.y = ny - (my - talPinch.vy) * (k / talPinch.k);
      talClamp(); drawTalents();
    } else if (talDown) {
      const dx = (ev.clientX - talDown.x) / sc, dy = (ev.clientY - talDown.y) / sc;
      if (Math.hypot(dx, dy) > 8) talDown.moved = true;
      if (talDown.moved) { TV.ty = null; TV.tx = null; TV.x = talDown.vx + dx; TV.y = talDown.vy + dy; talClamp(); drawTalents(); }
    }
  });
  const up = ev => {
    if (!talPtrs.has(ev.pointerId)) return;
    talPtrs.delete(ev.pointerId);
    if (talPtrs.size < 2) talPinch = null;
    if (talPtrs.size === 0) {
      if (talDown && !talDown.moved && ev.type === 'pointerup') talTap(ev.clientX, ev.clientY);
      talDown = null;
    }
  };
  talCv.addEventListener('pointerup', up);
  talCv.addEventListener('pointercancel', up);
  talCv.addEventListener('wheel', ev => { ev.preventDefault(); talZoom(ev.deltaY < 0 ? 1.1 : 0.9); }, { passive: false });
  // 工單18：上面的 ＋／－ 鈕（以畫面中間為準放大縮小）
  document.getElementById('talZoomIn').addEventListener('click', () => talZoom(1.25));
  document.getElementById('talZoomOut').addEventListener('click', () => talZoom(0.8));
  talEl('btnTalLight').addEventListener('click', () => {
    const id = TV.sel;
    if (!id) return;
    const c = TALENT_BOARD.byId.get(id);
    if (canReach(id) && talFull()) { toast('上限已滿'); return; }
    const snap = { id, cost: c.cost, seen: talState().seen.slice(), unlocked: metaUnlocked().slice() }; // 工單57 B2：Ctrl+Z 用
    if (lightTalent(id)) {
      talUndo.push(snap);
      toast(`${iconHTML(c.icon, '★')} ${c.def.name} 點亮！${runTalLit() ? '下一局生效' : ''}`); // 工單23
      TV.glow = { id, from: c.nb.find(n => n !== id && isLit(n)) || null, t: performance.now() }; // 工單19 通電 C：從旁邊已點亮的格劈過來
      renderTalents();
    } else if (canReach(id) && META.shards < c.cost) toast('資料晶片不夠');
  });
  talEl('btnTalUndo').addEventListener('click', talUndoOne); // 工單57 B2
  talEl('btnTalSum').addEventListener('click', () => { talEl('talSumBody').innerHTML = talSumHTML(); talEl('talSum').classList.remove('hidden'); }); // 工單52 D1
  talEl('talSum').addEventListener('click', ev => { if (ev.target.id === 'talSum' || ev.target.closest('#talSumClose')) talEl('talSum').classList.add('hidden'); });
  talEl('talPages').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) talPageTap(Number(b.dataset.p)); });
  talEl('btnTalReset').addEventListener('click', () => {
    if (talentSpent() <= 0) { toast('還沒有點亮任何天賦'); return; }
    const p = washPrice(), tk = washTicket();
    if (!tk && p > 0 && META.shards + talentSpent() < p) { toast('資料晶片不夠'); return; }
    const cost = p <= 0 ? `這是第 ${(META.washN || 0) + 1} 次，前 ${TAL_WASH.free} 次免費。` : tk ? '這次用掉 1 張洗盤券。' : `這次重灌要 ${p} 晶片。`;
    askBox({ title: '重灌天賦？', text: `點亮的天賦全部退回資料晶片（已揭開的格子還看得到）。${cost}`, ok: '重灌' }, () => {
      const r = washTalents();
      if (!r) { toast('資料晶片不夠'); return; }
      TV.sel = null; talUndo.length = 0;
      toast(`${iconHTML('ic_shard', '💎')} 退回 ${r.back}${r.p ? `，重灌費 −${r.p}` : r.tk ? '，用掉 1 張洗盤券' : ''}`);
      renderTalents();
    });
  });
  window.addEventListener('resize', () => { if (!talEl('talentScreen').classList.contains('hidden')) renderTalents(); });
}
function talRect() { return talCv.getBoundingClientRect(); }
const TAL_ZOOM = [0.4, 2.6]; // 最小（整個盤面看得到）、最大
function talZoom(f) {
  const k = Math.max(TAL_ZOOM[0], Math.min(TAL_ZOOM[1], TV.k * f));
  TV.x *= k / TV.k; TV.y *= k / TV.k; TV.k = k; TV.ty = null; TV.tx = null;
  talClamp(); drawTalents();
}
function talScale() { return talRect().width / TV.W; }
function talClamp() {
  const lim = TV.S * (TALENT_BOARD.maxR + 1.5) * TV.k; // 工單28：可以拖的範圍照盤面實際大小
  TV.x = Math.max(-lim, Math.min(lim, TV.x));
  TV.y = Math.max(-lim, Math.min(lim, TV.y));
}
function talPos(c) { return { x: TV.W / 2 + TV.x + c.px * TV.S * TV.k, y: TV.H / 2 + TV.y + c.py * TV.S * TV.k }; }
const TAL_NODE = 0.4; // 一格的半徑（一圈約 1）
// 工單28：大天賦大一號（跟 talentlib/lab.js 的 rBig 一樣：0.55／0.4）
function talNodeK(c) { return c.id === 'T000' ? 1.3 : c.big ? 1.375 : 1; }
function talTap(cx, cy) {
  const sc = talScale(), r = talRect();
  const x = (cx - r.left) / sc, y = (cy - r.top) / sc;
  let best = null, bd = 1e9;
  for (const c of TALENT_BOARD.cells) {
    const p = talPos(c), d = Math.hypot(p.x - x, p.y - y) / talNodeK(c); // 工單28：蓋著的格子也點得到（看是哪一類），大天賦好點一點
    if (d < bd) { bd = d; best = c; }
  }
  TV.sel = best && bd < TV.S * TV.k * TAL_NODE * 1.35 ? best.id : null;
  if (TV.sel && isSeen(TV.sel)) talDotSeen(TV.sel);
  if (TV.sel && talNextRun(TV.sel)) toast('這格是這局中點的：下一局生效'); // 工單23
  else if (TV.sel && isSeen(TV.sel) && !talState().lit.includes(TV.sel) && gateLocked(TV.sel)) toast(gateText(TV.sel)); // 工單43：上鎖的分段格點了直接說
  renderTalCard();
  talKeepVisible();
  drawTalents();
}
// 點的格子被下面的小卡片蓋住：盤面慢慢往上移，讓那一格露出來
function talKeepVisible() {
  TV.ty = null;
  if (!TV.sel) return;
  const card = talEl('talCard');
  const sc = talScale(), r = talRect();
  const cardTop = (card.getBoundingClientRect().top - r.top) / sc;
  const p = talPos(TALENT_BOARD.byId.get(TV.sel));
  const need = p.y + TV.S * TV.k * 0.9 - cardTop;
  if (need > 0) TV.ty = TV.y - need;
}
// 工單28：顏色照路線（talentlib/talents.js）：火橘紅、冰淡藍、毒綠、雷黃、詛咒紫、削弱粉紅、內圈／按鍵淡灰紫、機率操控銀白；組合格雙色
const TAL_ROUTE = new Map(TALENT_BOARD.routes.map(r => [r.id, r]));
/* 工單52 D1：天賦「加總」面板（董事長 12/17 定，算介面修）：已點亮的效果同一系放一起、用路線顏色、數字加總
   EFF_LABEL：能加總的效果怎麼寫（pct＝百分比、n＝數量、s＝秒、cut＝少幾秒）；其他特殊效果只列天賦名字 */
const EFF_LABEL = {
  autoBest: ['自動排最強每局免費', 'n', '次'], // 平衡單18補
  relicUp_ice: ['冰遺物效果', 'pct'], relicUp_poison: ['毒遺物效果', 'pct'], relicUp_curse: ['詛咒遺物效果', 'pct'], relicUp_fire: ['火遺物效果', 'pct'], relicUp_bolt: ['雷遺物效果', 'pct'], // 工單72 §十二
  atk: ['全部武器攻擊力', 'pct'], rate: ['全部武器攻速', 'pct'], crit: ['暴擊率', 'pct'], critDmg: ['暴擊傷害', 'pct'], lifePct: ['基地血量', 'pct'],
  shardPct: ['晶片掉落', 'pct'], startGold: ['開局算力', 'n'], dmgReduce: ['基地受到傷害減少', 'pct'], bossDmg: ['對王傷害', 'pct'],
  wmDmg: ['無屬性武器傷害', 'pct'], wmRate: ['無屬性武器攻速', 'pct'], wmDmg_drone: ['無人機傷害', 'pct'], wmDmg_dog: ['機械狗傷害', 'pct'], wmDmg_laser: ['機械蜘蛛傷害', 'pct'], wmDmg_drill: ['鑽頭傷害', 'pct'], wmDmg_sat: ['衛星傷害', 'pct'], wmRate_laser: ['機械蜘蛛攻速', 'pct'],
  fireDmg: ['火屬性傷害', 'pct'], fireProc: ['點燃機率', 'pct'], burnTime: ['燃燒時間', 's'], burnDmg: ['燃燒傷害', 'pct'], burnSpread: ['野火多傳', 'n', '隻'],
  iceDmg: ['冰屬性傷害', 'pct'], iceProc: ['寒霜機率', 'pct'], slowUp: ['減速', 'pct'], slowTime: ['減速時間', 's'], freezeProc: ['冰凍機率', 'pct'], freezeTime: ['冰凍時間', 's'],
  poisonDmg: ['毒屬性傷害', 'pct'], poisonProc: ['中毒機率', 'pct'], poisonStack: ['毒疊層上限', 'n', '層'], poisonTime: ['中毒時間', 's'], poisonSpread: ['毒霧多傳', 'n', '隻'],
  boltDmg: ['雷屬性傷害', 'pct'], boltProc: ['電弧機率', 'pct'], boltJump: ['電弧多跳', 'n', '隻'], strikeProc: ['落雷機率', 'pct'],
  curseDmg: ['詛咒屬性傷害', 'pct'], curseProc: ['詛咒機率', 'pct'], curseVuln: ['被詛咒的怪多受傷', 'pct'], curseTime: ['詛咒時間', 's'], mummyProc: ['小木乃伊機率', 'pct'], mummyCap: ['小木乃伊上限', 'n', '隻'],
  packRow: ['背包多開', 'n', '排'], reservePack: ['暫存區多開', 'n', '格'], weaponCap: ['武器上限', 'n', '把'], shopSlot: ['商店格數', 'n', '格'], lockN: ['商店鎖定次數', 'n', '次'],
  tierLuck: ['高階出現機率', 'pct'], pickSlots: ['補丁選項', 'n', '個'], rerollUnlock: ['每波刷新', 'n', '次'], rerollMax: ['每波刷新', 'n', '次'], rerollCut: ['刷新費', 'ncut', '算力'], maxTierUp: ['合成上限', 'n', '階'],
  ctrlcCd: ['Ctrl+C 冷卻', 'cut'], ctrlzCd: ['Ctrl+Z 冷卻', 'cut'], bkspCd: ['Backspace 冷卻', 'cut'], qteTime: ['王招限時', 's'], qteBuffTime: ['破解加成時間', 's'], qteFailCut: ['王招失敗懲罰時間', 'pctCut'],
};
function effFmt(v, f, unit) {
  const r = x => Math.round(x * 10) / 10;
  if (f === 'pct') return `+${r(v * 100)}%`;
  if (f === 'pctCut') return `−${r(v * 100)}%`;
  if (f === 's') return `+${r(v)} 秒`;
  if (f === 'cut') return `−${r(v)} 秒`;
  if (f === 'ncut') return `−${r(v)}${unit ? ' ' + unit : ''}`;
  return `+${r(v)}${unit ? ' ' + unit : ''}`;
}
function talSumHTML() {
  const groups = new Map(); // route → { name, color, sum: Map, other: [] }
  for (const id of talState().lit) {
    if (id === 'T000') continue;
    const c = TALENT_BOARD.byId.get(id); if (!c) continue;
    const key = c.route || c.sector;
    if (!groups.has(key)) groups.set(key, { name: talRouteName(c), color: talCellColor(c), sum: new Map(), other: [] });
    const g = groups.get(key);
    let special = false;
    for (const [k, v] of Object.entries(c.def.eff || {})) {
      if (EFF_LABEL[k] && typeof v === 'number') g.sum.set(k, (g.sum.get(k) || 0) + v);
      else if (k.startsWith('unlockItem_')) { const it = ITEMS[k.slice(11)]; if (it) g.other.push(`解鎖 <a class="item-link" data-item="${k.slice(11)}">${it.name}</a>`); }
      else special = true;
    }
    if (special) g.other.push(`${c.def.name}${c.big ? '（大天賦）' : ''}`);
  }
  if (!groups.size) return '<div class="ts-empty">還沒點亮任何天賦</div>';
  let h = '';
  for (const g of groups.values()) {
    h += `<div class="ts-grp" style="--rc:${g.color}"><div class="ts-name">${g.name}</div>`;
    const merged = new Map(); // 同一個字（例如「每波刷新」）合在一起
    for (const [k, v] of g.sum) { const [lab, f, u] = EFF_LABEL[k]; const mk = lab + f; const o = merged.get(mk) || { lab, f, u, v: 0 }; o.v += v; merged.set(mk, o); }
    for (const o of merged.values()) h += `<div class="ts-row"><span>${o.lab}</span><b>${effFmt(o.v, o.f, o.u)}</b></div>`;
    for (const t of g.other) h += `<div class="ts-row ts-other">${t}</div>`;
    h += '</div>';
  }
  return h;
}
const TAL_RING = { k: 1.13, onW: 3.6, offW: 2.6, glowW: 9 }; // 工單52 D2：路線色外框（離格子多遠、點亮／沒亮多粗、發光多寬）
function talCellColor(c) {
  if (c.sector === 'combo' && c.combo) return TALENT_COLOR[c.combo[0]];
  const old = !talPcb() && window.TALENTLIB_STYLES && TALENTLIB_STYLES.glass.routeColors[c.route]; // 工單54 T5：舊款（glass）用舊的路線顏色
  return old || (TAL_ROUTE.get(c.route) || {}).color || TALENT_COLOR[c.sector];
}
// 工單54：天賦盤款式（fxlib/game/talent.js P.style）：'pcbB' B 綠色舊電路板（現在）／'glass' 玻璃基板（工單28～53 那版，留著）
function talPcb() { return talLook().style !== 'glass'; }
function talLinePts(ln) { return talPcb() ? ln.pcb : ln.pts; }
// 線的顏色＝往外那格的路線（外面那格是核心／基礎時，看裡面那格）
function talLineCol(ln) {
  if (ln.col && ln.colStyle === talPcb()) return ln.col;
  const A = TALENT_BOARD.byId.get(ln.a), B = TALENT_BOARD.byId.get(ln.b);
  const o = Math.hypot(A.px, A.py) > Math.hypot(B.px, B.py) ? A : B, i = o === A ? B : A;
  const pick = (o.route === 'core' || o.route === 'hub') && i.route !== 'core' ? i : o;
  ln.colStyle = talPcb(); ln.col = pick.route === 'core' ? talCellColor(TALENT_BOARD.byId.get('I01') || pick) : talCellColor(pick);
  return ln.col;
}
// B 款底板：墨綠底＋暗線路（只走橫直 45 度）＋金色焊點；畫一張可以無縫重複的小圖，當 CSS 背景鋪
let talPcbTile = { key: '', url: '' };
function talPcbBgUrl() {
  const P = talLook().pcb, key = `${P.bg}|${P.tr}|${P.via}|${P.traces}`;
  if (talPcbTile.key === key) return talPcbTile.url;
  const N = 384, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'); g.fillStyle = P.bg; g.fillRect(0, 0, N, N);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paths = [];
  for (let i = 0; i < P.traces; i++) {
    let x = rnd() * N, y = rnd() * N; const pts = [[x, y]];
    for (let k = 0; k < 3; k++) { const d = 14 + rnd() * 46, a = Math.floor(rnd() * 8) * Math.PI / 4; x += Math.round(Math.cos(a)) * d; y += Math.round(Math.sin(a)) * d; pts.push([x, y]); }
    paths.push(pts);
  }
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { // 畫九次（往四邊錯開一張），接縫才對得上
    for (const pts of paths) {
      g.strokeStyle = P.tr; g.lineWidth = 2.2; g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy)); g.stroke();
      const [ex, ey] = pts[3]; g.globalAlpha = TAL_FIX.bgViaA; g.strokeStyle = P.via; g.lineWidth = 1.3; g.beginPath(); g.arc(ex + ox, ey + oy, 2.8, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    }
  }
  talPcbTile = { key, url: cv.toDataURL('image/png') };
  return talPcbTile.url;
}
// B 款走線：沒點亮＝暗、細；點亮＝路線色、淡淡的光暈（比參考頁暗：主角是格子不是線）＋光點沿線往外流；轉角金色焊點
function talTracePcb(ctx, pts, on, col, now) { // on：true 亮／'next' 次亮（工單72 §八）／false 暗
  const P = talLook().pcb, k = TV.k, nx = on === 'next'; if (nx) on = false;
  const w = on ? P.onW : nx ? TAL_FIX.nextW : P.offW;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.globalAlpha = 0.55; ctx.strokeStyle = '#000'; ctx.lineWidth = w * k + 3 * k; ctx.stroke();
  if (on) { ctx.globalAlpha = P.glowA; ctx.strokeStyle = col; ctx.lineWidth = P.glowW * k; ctx.stroke(); }
  ctx.globalAlpha = on ? 0.95 : nx ? TAL_FIX.nextA : Math.min(P.off, TAL_FIX.offA); ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.stroke();
  if (on) { // 光點往外流（線的點列是從裡往外排的）
    ctx.save(); ctx.globalAlpha = P.flowA; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, 1.6 * k);
    ctx.setLineDash([2.5 * k, P.flowGap * k]); ctx.lineDashOffset = -now * P.flowSpd * k; ctx.stroke(); ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (let i = 1; i + 1 < pts.length; i++) { // 轉角焊點
    const [x, y] = pts[i], r = P.pad * k * (on ? 1.2 : 1);
    ctx.fillStyle = on ? col : P.via; ctx.globalAlpha = on ? 1 : 0.8; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(0.6, 0.8 * k); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
// 工單72 §八：機率操控格圖示：不要出＝屬性顏色圓＋禁止記號；多出＝屬性顏色圓＋加號；指定武器＝武器小圖＋加號（CTLX 照舊用原圖示）
function talCtlKind(c) {
  const k = Object.keys(c.def.eff)[0] || '', m = k.match(/^(banElem|boostElem|boostItem)_(.+)$/);
  return m ? { kind: m[1], v: m[2] } : null;
}
function talCtlIcon(ctx, c, x, y, r, a) {
  const K = talCtlKind(c); if (!K) return false;
  const rr = r * 0.5, lw = Math.max(1.4, r * 0.13);
  ctx.save(); ctx.globalAlpha = a;
  const plus = (px, py, s) => { ctx.lineCap = 'round'; ctx.strokeStyle = '#06140e'; ctx.lineWidth = lw * 2.2; ctx.beginPath(); ctx.moveTo(px - s, py); ctx.lineTo(px + s, py); ctx.moveTo(px, py - s); ctx.lineTo(px, py + s); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = lw * 1.2; ctx.stroke(); };
  if (K.kind === 'boostItem') {
    const im = typeof artImg === 'function' && typeof ITEM_ART !== 'undefined' ? artImg(ITEM_ART[K.v]) : null;
    if (im) { const s = r * 1.15, iw = s * Math.min(1, im.naturalWidth / im.naturalHeight), ih = s * Math.min(1, im.naturalHeight / im.naturalWidth); ctx.drawImage(im, x - iw / 2, y - ih / 2 - r * 0.04, iw, ih); }
    else { ctx.fillStyle = '#c9d3df'; ctx.font = `900 ${Math.round(r * 0.8)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((ITEMS[K.v] || {}).name ? ITEMS[K.v].name[0] : '?', x, y); }
    plus(x + r * 0.5, y + r * 0.45, r * 0.2);
  } else {
    const col = (ELEMS[K.v] || {}).color || '#fff';
    ctx.fillStyle = col; ctx.strokeStyle = '#06140e'; ctx.lineWidth = lw * 0.8; ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (K.kind === 'banElem') { // 禁止記號：紅圈＋斜線
      ctx.strokeStyle = '#ff2a3a'; ctx.lineWidth = lw * 1.3; ctx.beginPath(); ctx.arc(x, y, rr * 1.12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - rr * 0.8, y - rr * 0.8); ctx.lineTo(x + rr * 0.8, y + rr * 0.8); ctx.stroke();
    } else plus(x, y, rr * 0.62);
  }
  ctx.restore(); return true;
}
// 機率操控區三排的小標題（「不要出」「多出」「指定武器」），那排第一格揭開了才寫
const TAL_CTL_LABEL = { ban: '#ff8f8f', elem: '#7dffd0', item: '#ffd36a', font: 11, minK: 0.45 };
function talCtlLabels(ctx) {
  if (TV.k < TAL_CTL_LABEL.minK) return;
  const first = { ban: 'CTL01', item: 'CTL11', elem: 'CTL06' };
  for (const L of TALENT_BOARD.ctlRows || []) {
    if (!isSeen(first[L.kind])) continue;
    const p = talPos({ px: L.x, py: L.y }), fs = Math.max(9, Math.round(TAL_CTL_LABEL.font * Math.min(1.6, TV.k)));
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(L.ang || 0); // 字跟著那排的方向斜放
    ctx.font = `900 ${fs}px ${typeof FONT_TITLE !== 'undefined' ? FONT_TITLE : 'sans-serif'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(L.label, 0, 0);
    ctx.fillStyle = TAL_CTL_LABEL[L.kind]; ctx.fillText(L.label, 0, 0); ctx.restore();
  }
}
// 平衡單18：每條路的盡頭寫這條路是什麼（迷霧裡也看得到，開局就知道往哪邊走會變什麼）
const TAL_ROUTE_END = { ICE10: '冰・冰凍', ICE14: '冰・碎冰', POI10: '毒・疊毒', POI14: '毒・毒霧', CUR10: '詛咒・破防', CUR14: '詛咒・木乃伊', FIR10: '火・燃燒', FIR14: '火・爆炎', BLT10: '雷・連鎖', BLT14: '雷・落雷', WCAP4: '武器上限', SELL4: '暫存區', W07b: '無人機', W08c: '機械狗', W10a: '蜘蛛', W11a: '鑽頭', W12b: '衛星', W03a: '打王', W12c: 'Ctrl+C', W11c: 'Ctrl+Z・自動排', LOCK4: '商店・鎖定', LUCK4: '商店・高階' };
const TAL_ROUTE_END_P = { off: 1.15, font: 13, minK: 0.3, fullK: 0.6, pad: 4 };
function talRouteEnds(ctx) {
  if (TV.k < TAL_ROUTE_END_P.minK) return;
  const far = TV.k < TAL_ROUTE_END_P.fullK; // 縮很小的時候：元素只寫後半（顏色認得出來）、武器和破解王那排太擠不寫
  for (const [id, full] of Object.entries(TAL_ROUTE_END)) {
    const c = TALENT_BOARD.byId.get(id); if (!c || (far && (c.sector === 'weap' || c.sector === 'weak'))) continue;
    const txt = far ? full.split('・').pop() : full;
    const r = Math.hypot(c.px, c.py) || 1, k = (r + TAL_ROUTE_END_P.off * (Math.abs(c.px) > Math.abs(c.py) * 2 ? 1.75 : 1)) / r;
    const p = talPos({ px: c.px * k, py: c.py * k }), fs = Math.max(10, Math.round(TAL_ROUTE_END_P.font * Math.min(1.4, TV.k)));
    ctx.save(); ctx.font = `900 ${fs}px ${typeof FONT_TITLE !== 'undefined' ? FONT_TITLE : 'sans-serif'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const hw = ctx.measureText(txt).width / 2 + TAL_ROUTE_END_P.pad; if (p.x > -hw && p.x < TV.W + hw) p.x = Math.max(hw, Math.min(TV.W - hw, p.x)); // 貼邊時往裡推，字不切掉
    ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(txt, p.x, p.y);
    ctx.fillStyle = (TAL_ROUTE.get(c.route) || {}).color || '#fff'; ctx.fillText(txt, p.x, p.y); ctx.restore();
  }
}
function talRouteName(c) { return (TAL_ROUTE.get(c.route) || {}).name || TALENT_SECTOR_NAME[c.sector] || ''; }
// 工單16（挑款 A）：黑底、晶片節點、直角青色電路線；還沒探索的地方用沙塵迷霧蓋住
// 終極天賦在迷霧裡透出一圈發光的輪廓（看不到內容）；揭開後標「通關後解鎖」
// 晶片節點：圓角方塊＋四邊小針腳
function talChip(ctx, x, y, r, fill, stroke, lw) {
  const k = TV.k, pin = r * 0.28;
  ctx.fillStyle = stroke;
  for (const d of [-0.45, 0, 0.45]) {
    ctx.fillRect(x + d * r - 1 * k, y - r - pin, 2 * k, pin); ctx.fillRect(x + d * r - 1 * k, y + r, 2 * k, pin);
    ctx.fillRect(x - r - pin, y + d * r - 1 * k, pin, 2 * k); ctx.fillRect(x + r, y + d * r - 1 * k, pin, 2 * k);
  }
  const rr = r * 0.28;
  ctx.beginPath();
  ctx.moveTo(x - r + rr, y - r); ctx.lineTo(x + r - rr, y - r); ctx.quadraticCurveTo(x + r, y - r, x + r, y - r + rr);
  ctx.lineTo(x + r, y + r - rr); ctx.quadraticCurveTo(x + r, y + r, x + r - rr, y + r);
  ctx.lineTo(x - r + rr, y + r); ctx.quadraticCurveTo(x - r, y + r, x - r, y + r - rr);
  ctx.lineTo(x - r, y - r + rr); ctx.quadraticCurveTo(x - r, y - r, x - r + rr, y - r); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
}
/* 工單19（挑款 4 接進遊戲）：①未點亮 B（去色、亮了用流派顏色發光）②通電 C（閃電沿線劈過去，之後淡淡的光像霧散開，沒有光圈）
   ③外框「六角形晶片」（邊上針腳、中間晶片紋路）；有舊六角框的圖示改用裁掉框的 tc_*.png
   ⑤底圖玻璃基板：工單28 接上 A114（素材編號表：玻璃基板，天賦盤底圖，可無縫重複；背包武器格也用它） */
const TAL_GLASS_ART = 'A114';
const TAL_CROP_ICON = { ic_fire: 'tc_fire', ic_ice: 'tc_ice', ic_bolt: 'tc_bolt', ic_poison: 'tc_poison', ic_curse: 'tc_curse', ic_weapon: 'tc_weapon', ic_life: 'tc_life' };
const talGrayCache = new Map(), talGlowCache = new Map();
function talIcon(name) { const k = TAL_CROP_ICON[name]; return (k && typeof artImg === 'function' && artImg(k)) || (typeof artImg === 'function' ? artImg(name) : null); }
// 去色版圖示：第一次用到時算一次，之後重複用（不用 ctx.filter，舊 iPhone 不支援）
function talGray(name, im) {
  let g = talGrayCache.get(name);
  if (g) return g;
  g = document.createElement('canvas'); g.width = im.naturalWidth; g.height = im.naturalHeight;
  const x = g.getContext('2d'); x.drawImage(im, 0, 0);
  try {
    const d = x.getImageData(0, 0, g.width, g.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const v = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = a[i + 1] = a[i + 2] = v * 0.85 + 20; }
    x.putImageData(d, 0, 0);
  } catch (e) { /* 讀不到像素（本機檔案）就用原圖 */ }
  talGrayCache.set(name, g);
  return g;
}
// 流派顏色的光暈（一種顏色畫一張，之後只縮放貼上）
function talGlow(col) {
  let g = talGlowCache.get(col);
  if (g) return g;
  g = document.createElement('canvas'); g.width = g.height = 64;
  const x = g.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, col + 'aa'); gr.addColorStop(0.45, col + '44'); gr.addColorStop(1, col + '00');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  talGlowCache.set(col, g);
  return g;
}
function talHexPath(ctx, x, y, r) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
// 六角形晶片：每條邊兩根針腳、裡面一圈細的內框＋三條短線路（晶片紋路）
function talHexChip(ctx, x, y, r, fill, stroke, lw, pin, inner) {
  const k = TV.k, pl = r * 0.2, pw = Math.max(1, 1.6 * k);
  ctx.strokeStyle = pin; ctx.lineWidth = pw;
  ctx.beginPath();
  for (let e = 0; e < 6; e++) {
    const a1 = Math.PI / 6 + e * Math.PI / 3, a2 = a1 + Math.PI / 3, nx = Math.cos(a1 + Math.PI / 6), ny = Math.sin(a1 + Math.PI / 6);
    for (const f of [0.33, 0.67]) { const px = x + Math.cos(a1) * r * (1 - f) + Math.cos(a2) * r * f, py = y + Math.sin(a1) * r * (1 - f) + Math.sin(a2) * r * f; ctx.moveTo(px, py); ctx.lineTo(px + nx * pl, py + ny * pl); }
  }
  ctx.stroke();
  talHexPath(ctx, x, y, r); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
  if (inner) {
    ctx.globalAlpha *= 0.55; ctx.lineWidth = Math.max(0.8, 1 * k); ctx.strokeStyle = inner;
    talHexPath(ctx, x, y, r * 0.78); ctx.stroke();
    ctx.beginPath();
    for (const a of [Math.PI / 6, Math.PI * 5 / 6, Math.PI * 1.5]) { const c1 = Math.cos(a), s1 = Math.sin(a); ctx.moveTo(x + c1 * r * 0.78, y + s1 * r * 0.78); ctx.lineTo(x + c1 * r * 0.92, y + s1 * r * 0.92); }
    ctx.stroke();
    ctx.globalAlpha /= 0.55;
  }
}
// 工單25：格框換 A131（銀框、金色針腳露在框外）。圖已轉成尖頭朝上；六角形頂點到中心＝圖寬的 0.3987，針腳伸到 1.09 倍
// mode：on 點亮（流派色光＋框內一圈流派色）／reach 點得到（框照原色、一圈淡流派色）／off 還不能點（去色、變淡）
const TAL_FRAME = { art: 'A131', vr: 0.3987, offA: 0.55, innerK: 0.7 };
// 工單26：圖示自帶的舊六角框，放進 A131 新框變「框中框」→ 用程式裁：只留舊框裡面的圖案（六角形遮罩），放大填滿新框內圈。圖檔不改。
// 每張圖：k＝留中間多大（圖寬一半的幾倍）、cx/cy＝中心在哪（0～1）。沒列的圖（齒輪、背包、商店…本來就沒有框）照舊畫。
const TAL_ICON_CUT = { tc_weapon: { k: 0.9 }, tc_life: { k: 0.86, cy: 0.47 }, tc_fire: { k: 0.9 }, tc_ice: { k: 0.9 }, tc_bolt: { k: 0.9 }, tc_poison: { k: 0.9 }, tc_curse: { k: 0.9 }, ic_gold: { k: 0.6, cy: 0.53 }, ic_shard: { k: 0.6, cy: 0.52 } };
const TAL_ICON_FILL = 0.97; // 裁好的圖填到新框內圈的幾成
const talCutCache = new Map();
function talIconCut(name, im, gray) {
  const key = TAL_CROP_ICON[name] && artImg(TAL_CROP_ICON[name]) ? TAL_CROP_ICON[name] : name, C = TAL_ICON_CUT[key];
  if (!C) return null;
  const ck = key + (gray ? '|g' : '');
  let cv = talCutCache.get(ck);
  if (cv) return cv;
  const src = gray ? talGray(key, im) : im, N = 128, iw = im.naturalWidth, ih = im.naturalHeight, half = Math.min(iw, ih) / 2 * C.k;
  cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  talHexPath(g, N / 2, N / 2, N / 2); g.clip();
  g.drawImage(src, iw * (C.cx == null ? 0.5 : C.cx) - half, ih * (C.cy == null ? 0.5 : C.cy) - half, half * 2, half * 2, 0, 0, N, N);
  talCutCache.set(ck, cv);
  return cv;
}
function talFrame(ctx, x, y, r, mode, col) {
  const im = typeof artImg === 'function' ? artImg(TAL_FRAME.art) : null;
  if (!im) return false;
  const w = r / TAL_FRAME.vr, k = TV.k;
  ctx.save();
  if (mode === 'off') { ctx.globalAlpha *= TAL_FRAME.offA; ctx.drawImage(talGray(TAL_FRAME.art, im), x - w / 2, y - w / 2, w, w); }
  else ctx.drawImage(im, x - w / 2, y - w / 2, w, w);
  if (col) { // 框裡面一圈流派色（點亮的實線、點得到的淡一點）
    ctx.globalAlpha *= mode === 'on' ? 0.95 : 0.5; ctx.strokeStyle = col; ctx.lineWidth = (mode === 'on' ? 2 : 1.3) * k;
    talHexPath(ctx, x, y, r * TAL_FRAME.innerK); ctx.stroke();
  }
  ctx.restore();
  return true;
}
// 工單28：天賦盤外觀的數字在 fxlib/game/talent.js（總控制台調）；沒載入就用這份
function talLook() { return (typeof FXLIB !== 'undefined' && FXLIB.talent && FXLIB.talent.P) || TAL_LOOK_DEF; }
const TAL_LOOK_DEF = { bg: { tile: 7, tint: '#0d2340', tintA: 0.42 }, line: { off: '#3f9aa6', on: '#35e0e8', edge: '#071318', hi: '#d8fbff', w: 2.0, wOn: 3.2, glow: 13, glowA: 0.5, pad: 2.4, hiA: 0.35 },
  cover: { glow: 1.25, glowR: 2.6, hexA: 0.6, qA: 0.85, lineA: 0.3, gold: '#ffd76a', goldA: 0.85 }, sand: { tileK: 6, a: 0.95, dark: 0.42, waveA: 1, grains: 4 }, legend: true };
function talPt(p) { return [TV.W / 2 + TV.x + p[0] * TV.S * TV.k, TV.H / 2 + TV.y + p[1] * TV.S * TV.k]; }
// 沿著點列走 s 的距離在哪裡（閃電用）
function talAlong(pts, s) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= L || i + 2 === pts.length) { const t = L ? Math.min(1, s / L) : 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1)]; }
    s -= L;
  }
  const e = pts[pts.length - 1]; return [e[0], e[1], 1, 0];
}
function talLineOf(a, b) { return TALENT_BOARD.lines.find(l => (l.a === a && l.b === b) || (l.a === b && l.b === a)); }
// ② 通電 C：從 from 格沿著走線劈一道閃電到新格（0～0.45 秒），之後淡淡的光像霧慢慢散開（～1.6 秒）
function talPowerFx(ctx) {
  const G = TV.glow;
  if (!G) return;
  const el = (performance.now() - G.t) / 1000;
  if (el > 1.7) { TV.glow = null; return; }
  const c = TALENT_BOARD.byId.get(G.id), col = talCellColor(c), q = talPos(c), k = TV.k;
  const ln = G.from && talLineOf(G.from, G.id);
  if (ln && el < 0.6) {
    let pts = talLinePts(ln).map(talPt); if (ln.a !== G.from) pts = pts.reverse();
    let L = 0; for (let i = 0; i + 1 < pts.length; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    const d = Math.min(1, el / 0.45) * L, seed = Math.floor(performance.now() / 50);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, a, cc] of [[5 * k, 0.25, col], [1.8 * k, 1, '#fff6c0']]) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 8 * k; s < d; s += 8 * k) { const [x, y, ux, uy] = talAlong(pts, s), j = (Math.sin((s + seed * 13.1) * 12.9898) * 43758.5453 % 1) * 7 * k; ctx.lineTo(x - uy * j, y + ux * j); }
      const e = talAlong(pts, d); ctx.lineTo(e[0], e[1]);
      ctx.globalAlpha = a * (el < 0.45 ? 1 : 1 - (el - 0.45) / 0.15); ctx.strokeStyle = cc; ctx.lineWidth = w; ctx.stroke();
    }
    ctx.restore();
  }
  if (el > 0.4) { // 淡色光，像霧一樣變大、變淡
    const f = (el - 0.4) / 1.3, R = TV.S * k * TAL_NODE * talNodeK(c) * (1.4 + f * 2.6);
    ctx.save(); ctx.globalAlpha = 0.55 * (1 - f) * Math.min(1, f * 6);
    const g = talGlow(col); ctx.drawImage(g, q.x - R, q.y - R, R * 2, R * 2);
    ctx.globalAlpha *= 0.6; ctx.drawImage(g, q.x - R * 0.7 + Math.sin(el * 3) * R * 0.15, q.y - R * 0.9, R * 1.6, R * 1.6);
    ctx.restore();
  }
}
// 質感 C：金屬走線（深色外緣＋金屬本體＋細亮線）＋轉角焊點；點亮的外面一圈強光
function talTrace(ctx, pts, on, a) {
  const L = talLook().line, k = TV.k;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.globalAlpha = a;
  if (on) { ctx.strokeStyle = `rgba(80,240,255,${L.glowA})`; ctx.lineWidth = L.glow * k; ctx.stroke(); ctx.globalAlpha = a * 0.5; ctx.lineWidth = L.glow * 0.5 * k; ctx.stroke(); ctx.globalAlpha = a; }
  const w = (on ? L.wOn : L.w) * k;
  ctx.strokeStyle = L.edge; ctx.lineWidth = w + 2 * k; ctx.stroke();
  ctx.strokeStyle = on ? L.on : L.off; ctx.lineWidth = w; ctx.stroke();
  ctx.globalAlpha = a * (on ? 0.9 : L.hiA); ctx.strokeStyle = L.hi; ctx.lineWidth = Math.max(0.6, w * 0.3); ctx.stroke();
  ctx.globalAlpha = a;
  for (let i = 1; i + 1 < pts.length; i++) { // 轉角焊點：外圈深色、裡面金屬、中間一個小孔
    const [x, y] = pts[i], r = L.pad * k * (on ? 1.15 : 1);
    ctx.fillStyle = L.edge; ctx.beginPath(); ctx.arc(x, y, r + k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = on ? L.on : L.off; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = on ? '#effeff' : L.edge; ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// 組合格：框外一圈六角形，一半一個屬性色
function talHalfHex(ctx, x, y, r, c1, c2, lw, a) {
  const pts = []; for (let k = 0; k < 6; k++) { const t = Math.PI / 6 + k * Math.PI / 3; pts.push([x + Math.cos(t) * r, y + Math.sin(t) * r]); }
  ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.lineJoin = 'round';
  // 頂點 k＝0 右下、1 下、2 左下、3 左上、4 上、5 右上 → 左半 1→2→3→4、右半 4→5→0→1
  for (const [col, seq] of [[c1, [1, 2, 3, 4]], [c2, [4, 5, 0, 1]]]) { ctx.strokeStyle = col; ctx.beginPath(); seq.forEach((i, j) => j ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1])); ctx.stroke(); }
  ctx.restore();
}
function drawTalents() {
  if (!talCtx) return;
  const ctx = talCtx, now = performance.now() / 1000, LK = talLook();
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
  if (talCv.width !== Math.round(TV.W * dpr) || talCv.height !== Math.round(TV.H * dpr)) { talCv.width = Math.round(TV.W * dpr); talCv.height = Math.round(TV.H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, TV.W, TV.H);
  const S = TV.S * TV.k, R = S * TAL_NODE;
  // 底板：A114 玻璃基板＋一層深藍（CSS 背景畫，這裡只跟著拖動、縮放挪位置）
  const gs = S * LK.bg.tile, o = talPos({ px: 0, py: 0 });
  const pcbOn = talPcb(), pgs = S * (LK.pcb ? LK.pcb.tile : 9);
  const bgk = pcbOn ? `pcb|${pgs.toFixed(2)}|${o.x.toFixed(1)}|${o.y.toFixed(1)}|${LK.pcb.bg}` : `${gs.toFixed(2)}|${o.x.toFixed(1)}|${o.y.toFixed(1)}|${LK.bg.tint}|${LK.bg.tintA}`;
  if (pcbOn && talCv.dataset.bg !== bgk) { // 工單54 T1：B 綠色舊電路板
    talCv.dataset.bg = bgk;
    talCv.style.backgroundColor = LK.pcb.bg;
    talCv.style.backgroundImage = `url(${talPcbBgUrl()})`;
    talCv.style.backgroundSize = `${pgs}px ${pgs}px`; talCv.style.backgroundPosition = `${o.x}px ${o.y}px`;
  }
  if (!pcbOn && talCv.dataset.bg !== bgk) {
    talCv.dataset.bg = bgk;
    const t = LK.bg.tint.replace('#', ''), rgb = [0, 2, 4].map(i => parseInt(t.slice(i, i + 2), 16)).join(',');
    talCv.style.backgroundImage = `linear-gradient(rgba(${rgb},${LK.bg.tintA}), rgba(${rgb},${LK.bg.tintA})), url(img/${TAL_GLASS_ART}.webp?v=${typeof ART_V !== 'undefined' ? ART_V : ''})`;
    talCv.style.backgroundSize = `100% 100%, ${gs}px ${gs}px`; talCv.style.backgroundPosition = `0 0, ${o.x}px ${o.y}px`;
  }
  // 走線：兩格都揭開才畫在這裡（蓋著的那些淡淡畫在沙上面，見 drawTalFog）
  const hotId = TV.glow && (performance.now() - TV.glow.t) < 450 ? TV.glow.id : null; // 工單19：閃電劈到之前，新格那條線先不亮
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const ln of TALENT_BOARD.lines) {
    if (!isSeen(ln.a) || !isSeen(ln.b)) continue;
    const both = isLit(ln.a) && isLit(ln.b) && ln.a !== hotId && ln.b !== hotId;
    const nxt = !both && !talFull() && ((isLit(ln.a) && !isLit(ln.b) && canReach(ln.b)) || (isLit(ln.b) && !isLit(ln.a) && canReach(ln.a))); // 工單72 §八：通往下一格的線次亮
    if (pcbOn) { const q = ln.pcb.map(talPt); talTracePcb(ctx, ln.rev ? q.reverse() : q, both || (nxt ? 'next' : false), talLineCol(ln), now); }
    else talTrace(ctx, ln.pts.map(talPt), both, 1);
  }
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const p = talPos(c);
    if (p.x < -R * 3 || p.y < -R * 3 || p.x > TV.W + R * 3 || p.y > TV.H + R * 3) continue;
    const lit = isLit(c.id), reach = canReach(c.id), col = talCellColor(c), lock = ultLocked(c.id) || gateLocked(c.id);
    const r = R * talNodeK(c) * 1.02; // 六角形比方塊瘦，半徑放大一點；工單28：大天賦大一號
    const hot = TV.glow && TV.glow.id === c.id && (performance.now() - TV.glow.t) < 450; // 閃電還沒劈到：先畫成還沒亮
    const on = lit && !hot, ccol = c.id === 'T000' ? LK.line.on : col;
    if (c.big && !on) { ctx.globalAlpha = 0.45; const gr = r * 2.2; ctx.drawImage(talGlow(col), p.x - gr, p.y - gr, gr * 2, gr * 2); ctx.globalAlpha = 1; } // 大天賦：還沒點也淡淡發光
    if (c.added) { // 工單28：工具新加、還沒有效果程式的格子：灰色虛框＋「待做」
      ctx.save(); ctx.setLineDash([4 * TV.k, 3 * TV.k]); ctx.strokeStyle = '#9aa1ad'; ctx.lineWidth = 1.6 * TV.k; ctx.fillStyle = 'rgba(30,34,42,.85)';
      talHexPath(ctx, p.x, p.y, r); ctx.fill(); ctx.stroke(); ctx.restore();
      if (TV.k >= 0.6) { ctx.font = `900 ${Math.round(8 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#c9ced6'; ctx.fillText('待做', p.x, p.y); }
      if (TV.sel === c.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; talHexPath(ctx, p.x, p.y, r + 5); ctx.stroke(); }
      continue;
    }
    if (on) {
      const gr = r * 2.3; ctx.drawImage(talGlow(ccol), p.x - gr, p.y - gr, gr * 2, gr * 2); // ① B：亮了用流派顏色發光
      if (!talFrame(ctx, p.x, p.y, r, 'on', ccol)) talHexChip(ctx, p.x, p.y, r, '#1a1424', ccol, 2.4 * TV.k, ccol, ccol);
    } else if (reach && !talFull()) {
      ctx.globalAlpha = 0.9; // 工單52 D3：不閃（一顆只用一種提示：點得起的用紅點）
      if (!talFrame(ctx, p.x, p.y, r, 'reach', col)) talHexChip(ctx, p.x, p.y, r, '#14161c', col, 1.6 * TV.k, '#556070', '#3a4450');
      ctx.globalAlpha = 1;
    } else if (!talFrame(ctx, p.x, p.y, r, 'off', lock ? '#b8902a' : null)) talHexChip(ctx, p.x, p.y, r, '#14161c', lock ? '#b8902a' : '#2e3440', 1.2 * TV.k, '#2a2e36', null);
    if (c.big) { ctx.save(); ctx.globalAlpha = on ? 1 : 0.85; ctx.strokeStyle = on ? '#fff6d0' : col; ctx.lineWidth = 2.2 * TV.k; talHexPath(ctx, p.x, p.y, r * 1.06); ctx.stroke(); ctx.restore(); } // 大天賦：框更亮
    // 工單52 D2：格框外圍一圈粗的路線顏色（火紅、冰藍…），點亮時發光；一眼看得出是哪條路線（取代原本左上角的小色點）
    if (c.id !== 'T000' && !(c.sector === 'combo' && c.combo)) {
      const rr = r * TAL_RING.k;
      ctx.save(); ctx.lineJoin = 'round';
      if (on) { ctx.globalAlpha = 0.35; ctx.strokeStyle = col; ctx.lineWidth = TAL_RING.glowW * TV.k; talHexPath(ctx, p.x, p.y, rr); ctx.stroke(); } // 假的發光：寬一點、半透明再描一次（不用 shadowBlur，手機比較順）
      // 工單57 B6：連得到、晶片夠 → 外框路線顏色一亮一暗呼吸（再加紅點）；連得到但晶片不夠 → 半亮不動；連不到 → 暗
      const can = !on && talCanBuy(c), br = can ? talBreath(now) : 0;
      if (can) { ctx.globalAlpha = TAL_HINT.glowA * br; ctx.strokeStyle = col; ctx.lineWidth = TAL_RING.glowW * 1.4 * TV.k; talHexPath(ctx, p.x, p.y, rr); ctx.stroke(); }
      ctx.globalAlpha = on ? 1 : can ? TAL_HINT.lo + (TAL_HINT.hi - TAL_HINT.lo) * br : reach && !talFull() ? TAL_HINT.poor : TAL_HINT.off;
      ctx.strokeStyle = col; ctx.lineWidth = (on || can ? TAL_RING.onW : TAL_RING.offW) * TV.k; talHexPath(ctx, p.x, p.y, rr); ctx.stroke();
      ctx.restore();
    }
    if (c.sector === 'combo' && c.combo) talHalfHex(ctx, p.x, p.y, r + 5 * TV.k, TALENT_COLOR[c.combo[0]], TALENT_COLOR[c.combo[1]], 2 * TV.k, on ? 1 : 0.6); // 工單28：組合格雙色框
    const im = c.sector === 'ctl' && talCtlIcon(ctx, c, p.x, p.y, r, on ? 1 : reach ? (pcbOn && LK.icon ? LK.icon.reachA : 0.6) : (pcbOn && LK.icon ? LK.icon.offA : 0.25)) ? null : talIcon(c.icon); // 工單72 §八：機率操控格用程式畫的圖示
    if (im) {
      const IC = pcbOn && LK.icon ? LK.icon : { fill: TAL_ICON_FILL, k: 1.28, offA: 0.25, reachA: 0.6, litBoost: 0 }; // 工單54 T4：B 款圖示放大、亮一點
      ctx.globalAlpha = on ? 1 : reach ? IC.reachA : IC.offA;
      const cut = artImg(TAL_FRAME.art) && talIconCut(c.icon, im, !on); // 工單26：有舊框的圖示裁掉舊框、放大填滿新框內圈
      const drawIc = () => {
        if (cut) { const R2 = r * TAL_FRAME.innerK * IC.fill; ctx.drawImage(cut, p.x - R2, p.y - R2, R2 * 2, R2 * 2); }
        else { const src = on ? im : talGray(c.icon, im), is = r * IC.k; const iw = is * im.naturalWidth / im.naturalHeight; ctx.drawImage(src, p.x - iw / 2, p.y - is / 2, iw, is); }
      };
      drawIc();
      if (on && IC.litBoost) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = IC.litBoost; drawIc(); ctx.restore(); } // 點亮的再疊一層，亮一點
      ctx.globalAlpha = 1;
    }
    if (talNextRun(c.id) && TV.k >= 0.55) { // 工單23：局中點的，下一局才生效（工單26：改成格子下緣一個小標籤，不超過格子寬，不疊到別格）
      const fs = Math.max(5, Math.min(7 * TV.k, r * 1.7 / 5)), tw = fs * 5 + 6 * TV.k, th = fs + 4 * TV.k, ty = p.y + r * 0.86;
      ctx.save(); ctx.fillStyle = 'rgba(20,14,4,.92)'; ctx.strokeStyle = '#ffe680'; ctx.lineWidth = Math.max(0.8, TV.k);
      roundRect(ctx, p.x - tw / 2, ty, tw, th, th / 2); ctx.fill(); ctx.stroke();
      ctx.font = `900 ${fs}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe680'; ctx.fillText('下一局生效', p.x, ty + th / 2 + 0.5); ctx.restore();
    }
    if (lock && !on && TV.k >= 0.7) { // 終極天賦：揭開了但還沒通關；工單43：還沒打倒那章的王
      const lt = ultLocked(c.id) ? '通關後解鎖' : `🔒打倒第${talGate(c.id)}章王`;
      ctx.font = `900 ${Math.round(8.5 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(lt, p.x, p.y + r + 4 * TV.k);
      ctx.fillStyle = '#f2c14e'; ctx.fillText(lt, p.x, p.y + r + 4 * TV.k);
    }
    if (talDot(c.id)) { // 工單18：紅點（右上角）
      const dr = Math.max(3.5, 4.5 * TV.k);
      ctx.fillStyle = '#ff3b4e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, 1.3 * TV.k);
      ctx.beginPath(); ctx.arc(p.x + r - dr * 0.2, p.y - r + dr * 0.2, dr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // 點得到的格子：下面寫價錢（工單46 董事長 12/16：拿掉，晶片夠只亮小紅點；價錢在點開的卡片裡看。TAL_SHOW_PRICE 改 true 可以叫回來）
    if (TAL_SHOW_PRICE && reach && !lit && TV.k >= 0.8) {
      ctx.font = `900 ${Math.round(9.5 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const txt = c.cost >= 1000 ? `${Math.round(c.cost / 100) / 10}k` : `${c.cost}`;
      const ty = p.y + r + 11 * TV.k;
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(txt, p.x, ty);
      ctx.fillStyle = '#9fe8ff'; ctx.fillText(txt, p.x, ty);
    }
    if (TV.sel === c.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; talHexPath(ctx, p.x, p.y, r + 5); ctx.stroke(); }
  }
  talCtlLabels(ctx);
  talRouteEnds(ctx);
  talPowerFx(ctx);
  drawTalFog(ctx, now, dpr);
}
// 細沙（A115）：還沒揭開的地方整片蓋住；已揭開的格子周圍挖洞。沒有圖就用沙色雜訊
const talFog = { cv: null, key: '', ox: 0, oy: 0, fk: 0.5 };
let talNoise = null, talSandPat = { key: '', pat: null };
function talSandPattern(g, size) {
  const im = typeof artImg === 'function' ? artImg('A115') : null;
  if (!im) return talNoisePattern(g);
  const n = Math.max(16, Math.round(size)), key = n + '|' + talLook().sand.dark;
  if (talSandPat.key === key && talSandPat.pat) return talSandPat.pat;
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const x = cv.getContext('2d'); x.drawImage(im, 0, 0, n, n);
  x.fillStyle = `rgba(38,22,8,${talLook().sand.dark})`; x.fillRect(0, 0, n, n); // 壓暗一點，透出來的光才看得清楚
  talSandPat = { key, pat: g.createPattern(cv, 'repeat') };
  return talSandPat.pat;
}
function talNoisePattern(ctx) {
  if (talNoise) return talNoise;
  const n = document.createElement('canvas'); n.width = n.height = 96;
  const g = n.getContext('2d'), im = g.createImageData(96, 96);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = Math.random();
    im.data[i] = 170 + v * 40 - 20; im.data[i + 1] = 140 + v * 34 - 17; im.data[i + 2] = 90 + v * 26 - 13; im.data[i + 3] = 215 + v * 40;
  }
  g.putImageData(im, 0, 0);
  talNoise = ctx.createPattern(n, 'repeat');
  return talNoise;
}
function talFogBuild() {
  const S = TV.S * TV.k, t = talState(), LK = talLook();
  const sk = talSandK(performance.now() / 1000);
  const key = `${t.seen.length}|${t.lit.length}|${TV.k.toFixed(3)}|${TV.W}|${TV.H}|${sk == null ? '' : Math.floor(Math.min(1, sk) * 40)}|${LK.sand.a}|${LK.sand.dark}|${LK.sand.tileK}|${typeof artImg === 'function' && artImg('A115') ? 1 : 0}|${talPcb() ? 'pcb' : 'glass'}`;
  if (talFog.key === key && talFog.cv) return;
  talFog.key = key;
  const lim = TV.S * (TALENT_BOARD.maxR + 1.5) * TV.k, hw = lim + TV.W, hh = lim + TV.H; // 拖到最邊也蓋得到
  const fk = Math.min(0.5, 1000 / Math.max(hw, hh) / 2);
  if (!talFog.cv) talFog.cv = document.createElement('canvas');
  const cv = talFog.cv; cv.width = Math.ceil(hw * 2 * fk); cv.height = Math.ceil(hh * 2 * fk);
  talFog.ox = hw; talFog.oy = hh; talFog.fk = fk;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, cv.width, cv.height);
  if (talPcb()) { g.globalAlpha = LK.pcb.fogA; g.fillStyle = LK.pcb.fog; g.fillRect(0, 0, cv.width, cv.height); g.globalAlpha = 1; } // 工單54：B 款蓋著的地方用暗墨綠（跟電路板同色系），不用黃沙
  else { g.globalAlpha = LK.sand.a; g.fillStyle = talSandPattern(g, S * LK.sand.tileK * fk); g.fillRect(0, 0, cv.width, cv.height); g.globalAlpha = 1; }
  g.globalCompositeOperation = 'destination-out';
  const hole = S * 1.9 * fk; // 工單28：格子排得比較密，洞小一點（不要把旁邊蓋著的也挖開）
  const src = talSand && TALENT_BOARD.byId.get(talSand.from);
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const x = (hw + c.px * S) * fk, y = (hh + c.py * S) * fk, hk = talNodeK(c);
    if (sk != null && sk < 1 && talSand.cells.includes(c.id)) { // 沙浪：從點亮的格子那邊往外推，洞一點一點撐開（邊緣不規則）
      const d = src ? Math.hypot(c.px - src.px, c.py - src.py) : 1, k = Math.max(0, Math.min(1, (sk - 0.1 * d) / 0.8));
      const e = 1 - Math.pow(1 - k, 3), R = hole * hk * e;
      if (R > 1) {
        g.fillStyle = '#000'; g.beginPath();
        for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI * 2, rr = R * (0.8 + 0.2 * talSandHash(i + c.px * 13 + c.py * 7)); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.86); }
        g.fill();
      }
      continue;
    }
    const gr = g.createRadialGradient(x, y, hole * hk * 0.5, x, y, hole * hk);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, hole * hk, 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}
// 霧畫在疊在上面的另一張 canvas（#talFog），畫面沒拖動、沒縮放、沒點新格子就不重畫
let talFogLayer = null, talFogView = '';
function drawTalFog(ctx0, now, dpr) {
  if (!talFogLayer) {
    talFogLayer = document.createElement('canvas'); talFogLayer.id = 'talFog';
    talCv.insertAdjacentElement('afterend', talFogLayer);
  }
  const W = TV.W, H = TV.H, S = TV.S * TV.k, LK = talLook(), CV = LK.cover;
  talFogBuild();
  dpr = Math.min(2, Math.max(1, dpr)); // 工單28：上面有「？」和六角形，解析度跟盤面一樣清楚（最多 2 倍）
  const sandOn = !!talSand;
  const view = `${talFog.key}|${TV.x.toFixed(1)}|${TV.y.toFixed(1)}|${dpr}|${TV.sel}|${JSON.stringify(CV)}`;
  if (view === talFogView && !sandOn) return;
  talFogView = view;
  const L = talFogLayer;
  if (L.width !== Math.round(W * dpr) || L.height !== Math.round(H * dpr)) { L.width = Math.round(W * dpr); L.height = Math.round(H * dpr); }
  const ctx = L.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const f = talFog, cx = W / 2 + TV.x, cy = H / 2 + TV.y; // 盤面中心在畫面上的位置
  // 只取畫面看得到的那一塊來畫
  const sx = (f.ox - cx) * f.fk, sy = (f.oy - cy) * f.fk;
  ctx.drawImage(f.cv, sx, sy, W * f.fk, H * f.fk, 0, 0, W, H);
  // 工單28「線看得到、內容先蓋著」：蓋著的路線淡淡畫在沙上面
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.setLineDash([5 * TV.k, 4 * TV.k]);
  ctx.strokeStyle = LK.line.off; ctx.globalAlpha = CV.lineA; ctx.lineWidth = Math.max(1, 1.6 * TV.k);
  for (const ln of TALENT_BOARD.lines) {
    if (isSeen(ln.a) && isSeen(ln.b)) continue;
    const pts = talLinePts(ln).map(talPt);
    if (pts.every(p => p[0] < -20 || p[0] > W + 20) || pts.every(p => p[1] < -20 || p[1] > H + 20)) continue;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
  }
  ctx.restore();
  // 沙下透光（挑款 B）：格子整個埋著，從沙底下透出流派顏色的光、隱約看到六角形和「？」；大天賦（和終極天賦）框大一號、發金光
  const R = S * TAL_NODE;
  for (const c of TALENT_BOARD.cells) {
    if (isSeen(c.id)) continue;
    const p = talPos(c), col = talCellColor(c), r = R * talNodeK(c) * 1.02, gold = c.big || isUlt(c.id);
    if (p.x < -R * 4 || p.y < -R * 4 || p.x > W + R * 4 || p.y > H + R * 4) continue;
    ctx.save();
    // 先一層流派色的光（蓋在沙上，顏色看得清楚），中間再一點點加亮（像從沙底下透上來）
    const gr = r * CV.glowR;
    if (gold) { ctx.globalAlpha = CV.goldA * 0.35; const g2 = gr * 1.1; ctx.drawImage(talGlow(CV.gold), p.x - g2, p.y - g2, g2 * 2, g2 * 2); }
    ctx.globalAlpha = Math.min(1, 0.8 * CV.glow); ctx.drawImage(talGlow(col), p.x - gr, p.y - gr, gr * 2, gr * 2);
    if (CV.glow > 1) { ctx.globalAlpha = Math.min(1, 0.7 * (CV.glow - 1)); ctx.drawImage(talGlow(col), p.x - gr * 0.65, p.y - gr * 0.65, gr * 1.3, gr * 1.3); }
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, 0.22 * CV.glow); ctx.drawImage(talGlow(col), p.x - gr * 0.5, p.y - gr * 0.5, gr, gr);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = CV.hexA; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.5 * TV.k); talHexPath(ctx, p.x, p.y, r); ctx.stroke();
    if (gold) { ctx.globalAlpha = CV.goldA; ctx.strokeStyle = CV.gold; ctx.lineWidth = Math.max(1.2, 2.2 * TV.k); talHexPath(ctx, p.x, p.y, r * 1.12); ctx.stroke(); }
    if (c.sector === 'combo' && c.combo) talHalfHex(ctx, p.x, p.y, r + 4 * TV.k, TALENT_COLOR[c.combo[0]], TALENT_COLOR[c.combo[1]], 1.6 * TV.k, CV.hexA);
    if (TV.k >= 0.5) {
      ctx.globalAlpha = CV.qA; ctx.font = `900 ${Math.round(r * 1.05)}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(1.5, 2.5 * TV.k); ctx.strokeStyle = 'rgba(30,16,4,.8)'; ctx.strokeText('?', p.x, p.y + r * 0.05);
      ctx.fillStyle = '#fff3dc'; ctx.fillText('?', p.x, p.y + r * 0.05);
    }
    if (TV.sel === c.id) { ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; talHexPath(ctx, p.x, p.y, r + 5); ctx.stroke(); }
    ctx.restore();
  }
  if (talSand) drawTalSand(ctx, now, S);
}
// 點亮的沙浪（A118 沙浪邊緣往外推開）＋噴出去的細沙粒（A116）。畫在霧那張 canvas 上，螢幕座標
const TAL_GRAIN = [[0, 0], [150, 0], [300, 0], [450, 0], [0, 150], [150, 150], [300, 150], [450, 150]]; // A116 一張圖 8 顆沙粒（600×300，每顆 150×150）
function drawTalSand(ctx, now, S) {
  const ts = talSand, k = (now - ts.t0) / TAL_SAND_T, src = TALENT_BOARD.byId.get(ts.from), SD = talLook().sand;
  const dt = Math.min(0.05, now - (ts.last || now)); ts.last = now;
  const wave = typeof artImg === 'function' ? artImg('A118') : null, grain = typeof artImg === 'function' ? artImg('A116') : null;
  for (const id of ts.cells) {
    const c = TALENT_BOARD.byId.get(id); if (!c) continue;
    const p = talPos(c), d = src ? Math.hypot(c.px - src.px, c.py - src.py) : 1, kk = Math.max(0, Math.min(1, (k - 0.1 * d) / 0.8));
    if (kk <= 0) continue;
    const R = S * 1.9 * talNodeK(c) * (1 - Math.pow(1 - kk, 3));
    if (wave && kk < 1 && SD.waveA > 0) { // 沙浪：一圈沙往外推，推到底慢慢淡掉
      const w = R * 2.5; ctx.save(); ctx.globalAlpha = SD.waveA * (kk < 0.75 ? 1 : 1 - (kk - 0.75) / 0.25); ctx.drawImage(wave, p.x - w / 2, p.y - w / 2 * 0.86, w, w * 0.86); ctx.restore();
    }
    if (k < 0.9 && kk < 1 && ts.parts.length < 320) for (let i = 0; i < SD.grains; i++) {
      const a = Math.random() * Math.PI * 2, sp = (60 + Math.random() * 90) * TV.k;
      ts.parts.push({ x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R * 0.86, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 50 * TV.k, life: 0.6 + Math.random() * 0.5, age: 0, r: (1.4 + Math.random() * 2) * Math.max(0.8, TV.k), g: Math.floor(Math.random() * 8), rot: Math.random() * 6.3, col: ['#c9a36a', '#b38a52', '#dcbc86'][Math.floor(Math.random() * 3)] });
    }
  }
  for (const q of ts.parts) {
    q.age += dt; if (q.age > q.life) continue;
    q.vy += 260 * TV.k * dt; q.x += q.vx * dt; q.y += q.vy * dt;
    ctx.globalAlpha = Math.max(0, 1 - q.age / q.life);
    if (grain) { const [gx, gy] = TAL_GRAIN[q.g], s = q.r * 2.4; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot + q.age * 4); ctx.drawImage(grain, gx, gy, 150, 150, -s / 2, -s / 2, s, s); ctx.restore(); }
    else { ctx.fillStyle = q.col; ctx.fillRect(q.x, q.y, q.r * 1.6, q.r * 1.6); }
  }
  ctx.globalAlpha = 1;
  ts.parts = ts.parts.filter(q => q.age <= q.life);
}
function renderTalCard() {
  const box = talEl('talCard');
  const id = TV.sel;
  if (!id) { box.classList.add('hidden'); return; }
  const c = TALENT_BOARD.byId.get(id);
  const lit = isLit(id), reach = canReach(id);
  box.classList.remove('hidden');
  box.style.setProperty('--tc', talCellColor(c));
  if (!isSeen(id)) { // 工單28：蓋著的格子：只看得到是哪一類
    talEl('talCardIcon').innerHTML = '<span class="tal-q">?</span>';
    talEl('talCardName').textContent = c.big || isUlt(id) ? '？？？（大天賦）' : '？？？';
    talEl('talCardTag').textContent = `${talRouteName(c)}｜第 ${c.ring + 1} 層`;
    talEl('talCardSay').textContent = '還埋在沙裡。點亮旁邊的格子，這格就會露出來。';
    const btn = talEl('btnTalLight'); btn.innerHTML = '還沒揭開'; btn.disabled = true; btn.classList.remove('poor');
    talEl('talShapes').classList.add('hidden');
    return;
  }
  talEl('talCardIcon').innerHTML = iconHTML(c.icon, '★');
  talEl('talCardName').textContent = c.def.name;
  talEl('talCardTag').textContent = `${talRouteName(c)}${(c.branch.split('/')[1] || '').replace(/^(主幹|基礎|解鎖)$/, '') ? '・' + c.branch.split('/')[1] : ''}${c.big ? '・大天賦' : ''}｜第 ${c.ring + 1} 層`;
  let say = c.def.say;
  if (c.added) say += '（新效果待做）';
  else if (c.todo.length) say += '（效果還沒做）';
  if (isUlt(id)) say += ultLocked(id) ? '（終極天賦：主線通關後解鎖）' : '（終極天賦）';
  if (!lit && gateLocked(id)) say += `（${gateText(id)}）`; // 工單43
  else if (c.sector === 'combo') say += '（背包裡要同時有這兩種屬性的武器才生效）';
  // 工單52 C3：這格解鎖的道具名字可以點（像超連結），點了開道具詳細頁（圖、效果、佔格）
  let sayH = say.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  for (const it of itemUnlockIds(c)) { const nm = ITEMS[it] && ITEMS[it].name; if (nm) sayH = sayH.split(nm).join(`<a class="item-link" data-item="${it}">${nm}</a>`); }
  talEl('talCardSay').innerHTML = sayH;
  const btn = talEl('btnTalLight');
  let label, ok = false;
  if (lit) label = id === 'T000' ? '起點' : talNextRun(id) ? '已點亮・下一局生效' : '已點亮';
  else if (ultLocked(id)) label = '🔒 通關後解鎖';
  else if (gateLocked(id)) label = `🔒 打倒第 ${talGate(id)} 章王才開放`; // 工單43
  else if (c.added) label = '新效果待做';
  else if (!reach) label = '要先點亮旁邊的格子';
  else if (talFull()) label = '上限已滿';
  else { ok = META.shards >= c.cost; label = `點亮要　${iconHTML('ic_shard', '💎')} ${c.cost} 資料晶片`; } // 工單65 #32
  btn.innerHTML = label;
  btn.disabled = !ok;
  btn.classList.toggle('poor', reach && !ok);
  talEl('talShapes').classList.add('hidden');
}
// 工單63 A1：天賦頁頂欄也用 A170-01（跟遊戲頂欄同一套）：「天賦＋點亮幾個」一個框、晶片一個框
function talTopBar() {
  const scr = talEl('talentScreen'), head = scr && scr.querySelector('.sub-head');
  if (!head || !window.TopBar || scr.classList.contains('hidden')) return;
  let cv = scr.querySelector('.topbar-cv');
  if (!cv) { cv = document.createElement('canvas'); cv.className = 'topbar-cv tal-topbar'; cv.setAttribute('aria-hidden', 'true'); scr.insertBefore(cv, scr.firstChild); }
  const W = scr.clientWidth || 390, top = head.offsetTop;
  TopBar.render(cv, W, top, () => {
    const r = cv.getBoundingClientRect(), k = r.width / W || 1;
    const g1 = [...head.querySelectorAll(':scope > span')].filter(e => !e.classList.contains('head-shards'));
    return TopBar.panelsOf([g1, [head.querySelector('.head-shards')]], r.left, [8, 8], W, k);
  });
}
function renderTalents() {
  talSetup();
  renderTalPages();
  talEl('talShards').textContent = META.shards;
  talEl('talCount').textContent = `點亮 ${talCount()} / 上限 ${talCap()}`;
  talEl('talCount').classList.toggle('full', talFull());
  talTopBar(); requestAnimationFrame(talTopBar);
  talEl('btnTalReset').innerHTML = washLabel(); // 工單42
  talEl('btnTalUndo').classList.toggle('off', !talUndo.length); // 工單57 B2
  const r = talCv.getBoundingClientRect(), sc = r.width / TV.W || 1;
  TV.H = Math.max(300, Math.round(r.height / sc)) || 560;
  renderTalCard();
  renderTalLegend();
  drawTalents();
  talMiniSetup();
}
const TAL_LEGEND_KEY = 'phk-tal-legend';
function talLegendOpen() { try { return localStorage.getItem(TAL_LEGEND_KEY) !== '0'; } catch (e) { return true; } }
// 工單28：角落小圖例（顏色＝哪一類）；同一個顏色的路線併成一條
function renderTalLegend() {
  let box = talEl('talLegend');
  if (!box) { box = document.createElement('div'); box.id = 'talLegend'; box.className = 'tal-legend'; talEl('talentScreen').appendChild(box); }
  // 工單57 B4：點一下縮成小鈕「顏色」，再點打開；記住上次選的（跟小地圖同一套：存在這台手機）
  let ic = talEl('talLegendShow');
  if (!ic) {
    ic = document.createElement('button'); ic.type = 'button'; ic.id = 'talLegendShow'; ic.className = 'tal-legend-ic cap-btn'; ic.innerHTML = '顏色'; // 工單63 B1：A169-06 圖例按鈕（圖示在按鈕上）
    talEl('talentScreen').appendChild(ic);
    const set = v => { try { localStorage.setItem(TAL_LEGEND_KEY, v ? '1' : '0'); } catch (e) { /* 無 */ } renderTalLegend(); };
    ic.addEventListener('click', () => set(true));
    box.addEventListener('click', () => set(false));
  }
  const show = talLook().legend, open = talLegendOpen();
  box.classList.toggle('hidden', !show || !open);
  ic.classList.toggle('hidden', !show || open);
  if (box.dataset.done) return;
  const by = new Map();
  for (const r of TALENT_BOARD.routes) { if (r.id === 'core') continue; if (r.id === 'combo') { by.set('combo', '<i class="lg-combo"></i>組合'); continue; } const k = r.color.toLowerCase(); by.set(k, (by.get(k) ? by.get(k) + '／' : `<i style="background:${r.color}"></i>`) + r.name); }
  // 淡灰紫那一條太長：寫成「內圈／按鍵」
  box.innerHTML = [...by.values()].map(h => `<span>${h.replace(/<\/i>基礎／經濟／背包／商店／編譯／按鍵/, '</i>內圈／按鍵')}</span>`).join('') + '<b class="lg-x" aria-label="收起">－</b>';
  box.dataset.done = '1';
}
let talAnim = 0;
function talLoop() {
  const scr = talEl('talentScreen');
  if (scr && !scr.classList.contains('hidden')) {
    if (TV.ty != null && !talDown) {
      TV.y += (TV.ty - TV.y) * 0.25;
      if (Math.abs(TV.ty - TV.y) < 0.5) { TV.y = TV.ty; TV.ty = null; }
    }
    if (TV.tx != null && !talDown) { // 工單55 M2：點小地圖，大盤平滑移過去
      TV.x += (TV.tx - TV.x) * 0.25;
      if (Math.abs(TV.tx - TV.x) < 0.5) { TV.x = TV.tx; TV.tx = null; }
    }
    drawTalents();
    talMiniDraw();
  }
  talAnim = requestAnimationFrame(talLoop);
}

/* ---------------- 工單55：天賦盤小地圖 ----------------
 * M1 角落一張整張盤的縮小版：只畫點和線、照路線顏色，點亮的亮、沒點的暗；框＝大盤現在看到的範圍
 * M2 點小地圖哪裡，大盤平滑移到那裡；在小地圖上拖也可以
 * M3 右上角小鈕收成一個小圖示，再點打開；記住玩家上次的選擇（localStorage）
 * M4 放在右邊縮放鈕下面，不擋免費洗點、加總、圖例、縮放鈕 */
const TAL_MINI = { size: 108, pad: 6, key: 'phk-talmini-v1', dim: 0.38 };
function talMiniOpen() { try { return localStorage.getItem(TAL_MINI.key) !== '0'; } catch (e) { return true; } }
function talMiniSetup() {
  const scr = talEl('talentScreen');
  let box = talEl('talMini');
  if (!box) {
    box = document.createElement('div'); box.id = 'talMini'; box.className = 'tal-mini';
    box.innerHTML = '<canvas id="talMiniCv"></canvas><button type="button" id="talMiniHide" class="tal-mini-x" aria-label="收起小地圖">－</button>';
    const ic = document.createElement('button'); ic.type = 'button'; ic.id = 'talMiniShow'; ic.className = 'tal-mini-ic'; ic.setAttribute('aria-label', '打開小地圖'); ic.innerHTML = '<i></i><i></i><i></i><i></i>';
    scr.appendChild(box); scr.appendChild(ic);
    const set = v => { try { localStorage.setItem(TAL_MINI.key, v ? '1' : '0'); } catch (e) { /* 無 */ } talMiniSetup(); };
    talEl('talMiniHide').addEventListener('click', ev => { ev.stopPropagation(); set(false); });
    ic.addEventListener('click', () => set(true));
    const cv = talEl('talMiniCv');
    let drag = false;
    const go = (ev, smooth) => {
      const r = cv.getBoundingClientRect(), M = talMiniMap(), sc = r.width / TAL_MINI.size;
      const u = ((ev.clientX - r.left) / sc - M.ox) / M.s, v = ((ev.clientY - r.top) / sc - M.oy) / M.s; // 小地圖上的位置 → 盤面座標
      const k = TV.S * TV.k, lim = TV.S * (TALENT_BOARD.maxR + 1.5) * TV.k, cl = q => Math.max(-lim, Math.min(lim, q));
      const nx = cl(-u * k), ny = cl(-v * k);
      if (smooth) { TV.tx = nx; TV.ty = ny; } else { TV.tx = null; TV.ty = null; TV.x = nx; TV.y = ny; }
    };
    cv.addEventListener('pointerdown', ev => { ev.stopPropagation(); drag = false; cv.setPointerCapture(ev.pointerId); cv._d = { x: ev.clientX, y: ev.clientY }; });
    cv.addEventListener('pointermove', ev => { if (!cv._d) return; if (!drag && Math.hypot(ev.clientX - cv._d.x, ev.clientY - cv._d.y) > 4) drag = true; if (drag) go(ev, false); });
    cv.addEventListener('pointerup', ev => { if (!cv._d) return; if (!drag) go(ev, true); cv._d = null; drag = false; });
    cv.addEventListener('pointercancel', () => { cv._d = null; drag = false; });
  }
  const open = talMiniOpen();
  box.classList.toggle('hidden', !open);
  talEl('talMiniShow').classList.toggle('hidden', open);
  talMiniDraw();
}
// 盤面座標（格子 px／py）→ 小地圖座標：整張盤塞進小地圖、置中
function talMiniMap() {
  if (TAL_MINI.map) return TAL_MINI.map;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const c of TALENT_BOARD.cells) { x0 = Math.min(x0, c.px); x1 = Math.max(x1, c.px); y0 = Math.min(y0, c.py); y1 = Math.max(y1, c.py); }
  const W = TAL_MINI.size - TAL_MINI.pad * 2, s = Math.min(W / (x1 - x0 || 1), W / (y1 - y0 || 1));
  TAL_MINI.map = { s, ox: TAL_MINI.size / 2 - (x0 + x1) / 2 * s, oy: TAL_MINI.size / 2 - (y0 + y1) / 2 * s };
  return TAL_MINI.map;
}
function talMiniDraw() {
  const cv = talEl('talMiniCv');
  if (!cv || talEl('talMini').classList.contains('hidden')) return;
  const N = TAL_MINI.size, dpr = Math.min(3, window.devicePixelRatio || 1) * (talScale() || 1);
  if (cv._dpr !== dpr) { cv._dpr = dpr; cv.width = Math.round(N * dpr); cv.height = Math.round(N * dpr); }
  const ctx = cv.getContext('2d'), M = talMiniMap(), lit = new Set(talState().lit);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, N, N);
  const P = c => [M.ox + c.px * M.s, M.oy + c.py * M.s];
  ctx.lineCap = 'round';
  for (const ln of TALENT_BOARD.lines) { // 線：兩頭都點亮才亮
    const A = TALENT_BOARD.byId.get(ln.a), B = TALENT_BOARD.byId.get(ln.b);
    if (!A || !B) continue;
    const on = lit.has(ln.a) && lit.has(ln.b), [ax, ay] = P(A), [bx, by] = P(B);
    ctx.globalAlpha = on ? 0.95 : TAL_MINI.dim * 0.8; ctx.strokeStyle = talLineCol(ln); ctx.lineWidth = on ? 1.3 : 0.7;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  const br = talBreath(performance.now() / 1000);
  for (const c of TALENT_BOARD.cells) { // 點：點亮的亮、大一點
    const on = lit.has(c.id), [x, y] = P(c), can = !on && talCanBuy(c);
    ctx.globalAlpha = on ? 1 : can ? 0.35 + 0.65 * br : TAL_MINI.dim; ctx.fillStyle = c.route === 'core' ? '#ffd34d' : talCellColor(c);
    ctx.beginPath(); ctx.arc(x, y, on ? 2.5 : can ? TAL_HINT.miniR : 1.7, 0, Math.PI * 2); ctx.fill();
    if (can) { ctx.globalAlpha = br; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, TAL_HINT.miniR + 1.6, 0, Math.PI * 2); ctx.stroke(); } // 工單57 B6：小地圖上可點的格子也一閃
  }
  // 框：大盤現在看到的範圍（螢幕四角換回盤面座標）
  const k = TV.S * TV.k, u0 = (-TV.W / 2 - TV.x) / k, u1 = (TV.W / 2 - TV.x) / k, v0 = (-TV.H / 2 - TV.y) / k, v1 = (TV.H / 2 - TV.y) / k;
  ctx.globalAlpha = 1; ctx.strokeStyle = '#ffe7a0'; ctx.lineWidth = 1.4;
  ctx.strokeRect(M.ox + u0 * M.s, M.oy + v0 * M.s, (u1 - u0) * M.s, (v1 - v0) * M.s);
}
