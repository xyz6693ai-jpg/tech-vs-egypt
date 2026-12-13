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
  inner: { atk: 'atk', rate: 'rate', lifePct: 'life', dmgReduce: 'life', startGold: 'gold', shardPct: 'shard', pickSlots: 'pick', rerollUnlock: 'shop', rerollMax: 'shop', shopSlot: 'shop', critUnlock: 'crit', crit: 'crit', packExpand: 'pack', packRow: 'pack', reservePack: 'pack2', weaponCap: 'wcap', lockN: 'lock', tierLuck: 'luck', sellUp: 'sell', maxTierUp: 'maxtier', compile: 'compile' },
  // 屬性：先比對第 2、3 種（看 key 有沒有含這些字），都不是就用基礎
  fire: [['fire2', /burnSpread/], ['fire3', /burnBoom|fireLv2|fireLv3|fireWave|meteor/]],
  ice: [['ice3', /shatter|iceLv3/], ['ice2', /freeze|frozen|iceLv2/]],
  poison: [['poison3', /doublePoison/], ['poison2', /poisonStack|poisonLv1|poisonVuln|poisonMaxBonus/]],
  bolt: [['bolt3', /strike|thunder|boltLv2|boltLv3/], ['bolt2', /boltJump|boltLv1|boltRange|boltArc|boltStun/]],
  curse: [['curse3', /curseBoom|curseLv2|curseBoss|curseExec/], ['curse2', /curseVuln|curseWeaken|curseSlow/]],
};
function talNewIcon(c) {
  const ks = Object.keys(c.def.eff).join('+'), T = TAL_NEW_ICON;
  if (c.id === 'T000') return 'ti_atk';
  if (c.sector === 'combo') return 'ti_combo';
  if (c.sector === 'weak') return /ctrlc/.test(ks) ? 'ti_ctrlc' : /ctrlz/.test(ks) ? 'ti_ctrlz' : /bksp/.test(ks) ? 'ti_bksp' : 'ti_boss';
  if (c.sector === 'ctl') return /banElem/.test(ks) ? 'ti_lock' : /boostItem/.test(ks) ? 'ti_shop' : null; // 屬性專精池沒有對應的圖，照舊錢袋
  if (c.sector === 'inner') { const k = T.inner[Object.keys(c.def.eff)[0] || '']; return k ? 'ti_' + k : null; }
  const L = T[c.sector];
  if (!L) return null;
  for (const [n, re] of L) if (re.test(ks)) return 'ti_' + n;
  return `ti_${c.sector}1`;
}
const TAL_SECTOR = { ICE: { el: 'ice', a: 240 }, POI: { el: 'poison', a: 300 }, CUR: { el: 'curse', a: 0 }, FIR: { el: 'fire', a: 60 }, BLT: { el: 'bolt', a: 120 } };
const TAL_R = [0, 3.0, 6.0, 9.2, 11.0, 12.8, 14.6, 16.3]; // 第 0～6 圈的半徑（一格約 1）。工單18：整體拉開 1.35 倍，價錢字不再壓到隔壁
const TAL_GAP = 1.6; // 工單18：同一圈兩格中心最少隔多遠（格子 0.8＋價錢字的寬度）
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
  // 連線：兩邊任何一邊寫了就算連著
  for (const c of cells) for (const n of c.links) { const o = byId.get(n); if (!o) continue; if (!c.nb.includes(n)) c.nb.push(n); if (!o.nb.includes(c.id)) o.nb.push(c.id); }
  // 分類、顏色、圖示
  for (const c of cells) {
    const pre = c.id.replace(/[0-9a-c]+$/, '');
    if (c.id === 'T000') { c.sector = 'core'; c.icon = 'ic_weapon'; }
    else if (TAL_SECTOR[pre]) { c.sector = TAL_SECTOR[pre].el; c.icon = `ic_${c.sector}`; }
    else if (pre === 'C') c.sector = 'combo';
    else if (pre === 'W') { c.sector = 'weak'; c.icon = /ctrlc|ctrlz|bksp/.test(Object.keys(c.def.eff).join()) ? 'ic_hourglass' : 'ic_jackal'; c.chapter = Number(c.id.slice(1, 3)); } // 工單21：按鍵升級格用沙漏圖示
    else if (pre === 'CTL') { const ks = Object.keys(c.def.eff).join(); c.sector = 'ctl'; c.icon = /banElem/.test(ks) ? 'ic_lock' : /boostItem/.test(ks) ? 'ic_shop' : 'ic_moneybag'; }
    else if (pre === 'WCAP') { c.sector = 'inner'; c.icon = 'ic_weapon'; }
    else {
      c.sector = 'inner';
      const k = Object.keys(c.def.eff)[0] || '';
      c.icon = { atk: 'ic_weapon', rate: 'ic_gear', lifePct: 'ic_life', dmgReduce: 'ic_life', startGold: 'ic_gold', shardPct: 'ic_shard', pickSlots: 'ic_blocks', packExpand: 'ic_pack', packRow: 'ic_pack', reservePack: 'ic_pack', rerollUnlock: 'ic_shop', rerollMax: 'ic_shop', lockN: 'ic_lock', shopSlot: 'ic_shop', critUnlock: 'ic_weapon', crit: 'ic_weapon', maxTierUp: 'ic_blocks', compile: 'ic_blocks' }[k] || 'ic_gear';
    }
  }
  // 組合格的「詛」：分支字是「組合/毒詛咒」這種，第二個屬性取最後一個字
  for (const c of cells) if (c.sector === 'combo') {
    const t = c.branch.split('/')[1], M = { 冰: 'ice', 毒: 'poison', 咒: 'curse', 火: 'fire', 雷: 'bolt' };
    c.combo = [M[t[0]] || 'curse', M[t[t.length - 1]]]; c.icon = `ic_${c.combo[0]}`;
  }
  // 工單27：美術單03 天賦圖示（A125～A129 切成 ti_*.png，36 個）照格子的效果換上；對不到的格子照舊用 ic_*
  for (const c of cells) { const t = talNewIcon(c); if (t) c.icon = t; }
  // ---- 位置 ----
  const ang = new Map(), rad = new Map(), fixed = new Set();
  const fix = (id, a, r) => { if (!byId.has(id)) return; ang.set(id, a); rad.set(id, r); fixed.add(id); };
  fix('T000', 0, 0);
  for (const [pre, S] of Object.entries(TAL_SECTOR)) {
    const t = S.a, P = n => `${pre}${String(n).padStart(2, '0')}`;
    // 工單18：照「弧長」排（不是照角度），每格左右間隔 TAL_GAP；外兩圈跟第 5 圈同一條放射線，排起來是對齊的
    const at = (n, u, ring) => fix(P(n), t + (u * TAL_GAP / TAL_R[ring]) * 180 / Math.PI, TAL_R[ring]);
    at(1, 0, 3); at(2, -1, 3); at(3, 1, 3);
    at(4, 0, 4); at(5, -1, 4); at(6, 1, 4);
    at(7, -0.5, 5); at(8, -1.5, 5); at(11, 0.5, 5); at(12, 1.5, 5);
    at(9, -0.5, 6); at(10, -1.5, 6); at(13, 0.5, 6); at(14, 1.5, 6);
  }
  fix('C01', 270, TAL_R[6]); fix('C02', 330, TAL_R[6]); fix('C03', 30, TAL_R[6]); fix('C04', 90, TAL_R[6]); fix('C05', 180, TAL_R[7]);
  // 削弱格：單數章一條（左下）、雙數章一條（右下），同一圈有幾格就左右排開
  for (const [odd, base] of [[1, 166], [0, 194]]) {
    const arm = cells.filter(c => c.sector === 'weak' && (c.chapter % 2 === 1) === !!odd);
    const byRing = {};
    for (const c of arm) (byRing[c.ring] = byRing[c.ring] || []).push(c);
    for (const [r, list] of Object.entries(byRing)) {
      const R = TAL_R[r], d = (TAL_GAP / R) * 180 / Math.PI;
      list.forEach((c, j) => fix(c.id, base + (odd ? -1 : 1) * (j - (list.length - 1) / 2) * d, R));
    }
  }
  // 其他格（內圈、機率操控、武器上限）：放在連到的格子的平均方向；每一圈再互相推開（所有格都可以稍微移動）
  const target = new Map(ang);
  const free = cells.filter(c => !fixed.has(c.id));
  free.filter(c => c.ring === 1).forEach((c, i) => ang.set(c.id, i * 60));
  for (const c of free) { if (!ang.has(c.id)) ang.set(c.id, 0); rad.set(c.id, TAL_R[c.ring]); }
  const xy = id => { const a = ang.get(id) * Math.PI / 180, r = rad.get(id); return [r * Math.sin(a), -r * Math.cos(a)]; };
  const rings = {};
  for (const c of cells) if (c.id !== 'T000') (rings[rad.get(c.id)] = rings[rad.get(c.id)] || []).push(c);
  for (let it = 0; it < 60; it++) {
    for (const [id, a] of target) if (id !== 'T000') ang.set(id, a);
    for (const c of free) {
      let sx = 0, sy = 0;
      for (const n of c.nb) { if (n === 'T000') continue; const [x, y] = xy(n); const r = Math.hypot(x, y) || 1; sx += x / r; sy += y / r; }
      if (sx || sy) ang.set(c.id, (Math.atan2(sx, -sy) * 180 / Math.PI + 360) % 360);
    }
    for (const [R, list0] of Object.entries(rings)) {
      const list = list0.slice();
      if (list.length < 2) continue;
      const g = (TAL_GAP / Number(R)) * 180 / Math.PI;
      for (let k = 0; k < 120; k++) {
        list.sort((a, b) => ang.get(a.id) - ang.get(b.id));
        let moved = false;
        for (let i = 0; i < list.length; i++) {
          const a = list[i], b = list[(i + 1) % list.length];
          const d = (ang.get(b.id) - ang.get(a.id) + 360) % 360;
          if (d >= g) continue;
          // 工單18：固定位置的格不動，只推自由格（以前兩邊各推一半，固定格下一輪又拉回來，FIR01／CTL04 才會疊在一起）
          const fa = fixed.has(a.id), fb = fixed.has(b.id), need = g - d + 0.01;
          const ma = fa && !fb ? 0 : fb && !fa ? need : need / 2, mb = need - ma;
          ang.set(a.id, (ang.get(a.id) - ma + 360) % 360);
          ang.set(b.id, (ang.get(b.id) + mb) % 360);
          moved = true;
        }
        if (!moved) break;
      }
    }
  }
  // 工單18：最後再檢查一次：自由格如果還跟別格太近（夾在兩個固定格中間推不開），就往兩邊找最近的空位放
  for (const [R, list] of Object.entries(rings)) {
    const g = (TAL_GAP / Number(R)) * 180 / Math.PI, placed = list.filter(c => fixed.has(c.id)).map(c => ang.get(c.id));
    const ok = a => placed.every(b => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d >= g - 0.01; });
    for (const c of list.filter(c => !fixed.has(c.id)).sort((a, b) => ang.get(a.id) - ang.get(b.id))) {
      const a0 = ang.get(c.id);
      let best = a0;
      for (let s = 0; s <= 180; s += 0.5) { if (ok(a0 + s)) { best = a0 + s; break; } if (ok(a0 - s)) { best = a0 - s; break; } }
      best = (best + 360) % 360; ang.set(c.id, best); placed.push(best);
    }
  }
  for (const c of cells) { const [x, y] = xy(c.id); c.px = x; c.py = y; }
  return { cells, byId };
})();
const TALENT_COLOR = { fire: '#ff7a2e', ice: '#7fd8ff', poison: '#7dff5a', bolt: '#ffe94d', curse: '#c06bff', inner: '#cfc6e6', core: '#f3ead7', weak: '#ff8a9a', ctl: '#ffd34d', combo: '#ffffff' };
const TALENT_SECTOR_NAME = { fire: '火', ice: '冰', poison: '毒', bolt: '雷', curse: '詛咒', inner: '內圈', core: '起點', weak: '削弱', ctl: '機率操控', combo: '組合' };

/* ---------------- 點亮狀態（存在累積進度 META.talent） ---------------- */
// lit：點亮的格；seen：迷霧已揭開的格（洗點也保留）
function freshTalent() { return { v: 14, lit: ['T000'], seen: ['T000', ...TALENT_BOARD.byId.get('T000').nb] }; }
function talState() {
  if (!META.talent || META.talent.v !== 14 || !Array.isArray(META.talent.lit)) META.talent = freshTalent();
  const t = META.talent;
  t.lit = t.lit.filter(id => TALENT_BOARD.byId.has(id));
  if (!t.lit.includes('T000')) t.lit.unshift('T000');
  if (!Array.isArray(t.seen)) t.seen = freshTalent().seen;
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
function talCap() { const n = (META.bossNew || []).length; return Math.min(TALENT_RULES.litMax, TALENT_RULES.litStart + TALENT_RULES.litPerBoss * n); }
function talCount() { return talState().lit.length - 1; }
function talFull() { return talCount() >= talCap(); }
// 工單16 終極天賦：每條分支最後一顆（balance.js 的 ULT_TALENTS），主線通關（META.mainClear）才點得到
function isUlt(id) { return ULT_TALENTS.includes(id); }
// 工單18 紅點：晶片夠、點得到、還沒點過（點一下看過就消失；晶片不夠也不顯示）
function talDot(id) {
  const c = TALENT_BOARD.byId.get(id);
  return !!c && canReach(id) && !talFull() && META.shards >= c.cost && !(META.dotSeen || []).includes(id);
}
function talAnyDot() { return TALENT_BOARD.cells.some(c => talDot(c.id)); }
function talDotSeen(id) { if (!META.dotSeen) META.dotSeen = []; if (!META.dotSeen.includes(id)) { META.dotSeen.push(id); saveMeta(); } }
function ultLocked(id) { return isUlt(id) && !(typeof META !== 'undefined' && META && META.mainClear); }
// 明確功能升級必須先解鎖前一級；其他格仍可沿任意相鄰路線點亮。
const TALENT_PREREQUISITES = Object.freeze({
  I08: 'PACK1', I11: 'I10', I14: 'I13', I16: 'I15',
});
function talMissingPrerequisite(id) {
  const prior = TALENT_PREREQUISITES[id];
  return prior && !isLit(prior) ? prior : null;
}
// 屬性池至少保留一種，否則編譯色邊和屬性特別選項都無法產生。
const TALENT_ELEMENT_BANS = Object.freeze(['CTL01', 'CTL02', 'CTL03', 'CTL04', 'CTL05']);
function talLastElementBlocked(id) {
  return TALENT_ELEMENT_BANS.includes(id) && !isLit(id) &&
    TALENT_ELEMENT_BANS.every(other => other === id || isLit(other));
}
// 點得到：看得到、還沒點、有已點亮的鄰格，且符合明確前置條件。
function canReach(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!c || isLit(id) || !isSeen(id) || ultLocked(id) || talMissingPrerequisite(id) || talLastElementBlocked(id)) return false;
  return c.nb.some(isLit);
}
function lightTalent(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!canReach(id) || talFull() || META.shards < c.cost) return false;
  META.shards -= c.cost;
  const t = talState();
  t.lit.push(id);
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
  saveMeta();
  return back;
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
function migrateMeta(m) {
  let refund = 0;
  if (m.upg && typeof m.upg === 'object') { refund = legacyRefund(m.upg); delete m.upg; }
  if (m.talent && m.talent.v !== 14 && Array.isArray(m.talent.lit)) { for (const id of m.talent.lit) refund += oldTalentCost(id); m.talent = null; }
  if (refund > 0) { m.shards = (m.shards || 0) + refund; m.refunded = (m.refunded || 0) + refund; m.refundNote = refund; }
  if (!m.talent) m.talent = freshTalent();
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
  P.pages[P.cur] = META.talent;
  META.talent = P.pages[i] || freshTalent();
  P.cur = i;
  talCacheKey = '';
  TV.sel = null;
  saveMeta();
  renderTalents();
}
function talPageFix() { const P = talPages(); if (!talPageOpen(P.cur)) talPageSwitch(0); }
function talPageTap(i) {
  if (talPageOpen(i)) { talPageSwitch(i); return; }
  if (i === 1) showAd('天賦第 2 頁（今天可以用）', () => { talPageAdMark(); saveMeta(); talPageSwitch(1); });
  else showPay(`天賦第 ${i + 1} 頁（永久）`, TAL_PAGES.price, () => { talPages().owned[i] = true; saveMeta(); talPageSwitch(i); });
}
function renderTalPages() {
  const box = talEl('talPages');
  if (!box) return;
  const P = talPages();
  let h = '';
  for (let i = 0; i < TAL_PAGES.count; i++) {
    const open = talPageOpen(i);
    const tag = open ? '' : i === 1 ? (META.noAds ? ' 🔒' : ' 📺') : ' 購買';
    const dot = i === 1 && !open && !META.noAds ? '<i class="rdot"></i>' : ''; // 工單18：第 2 頁今天還沒看廣告開
    h += `<button type="button" data-p="${i}" class="${i === P.cur ? 'on' : ''}${open ? '' : ' shut'}">第${i + 1}頁${tag}${dot}</button>`;
  }
  const perm = P.adCount >= TAL_PAGES.adNeed;
  h += `<span class="tp-note">${perm ? '第2頁已永久開' : `已累積 ${P.adCount}/${TAL_PAGES.adNeed}`}</span>`;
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
      if (talDown.moved) { TV.ty = null; TV.x = talDown.vx + dx; TV.y = talDown.vy + dy; talClamp(); drawTalents(); }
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
    if (lightTalent(id)) {
      toast(`${iconHTML(c.icon, '★')} ${c.def.name} 點亮！${runTalLit() ? '下一局生效' : ''}`); // 工單23
      TV.glow = { id, from: c.nb.find(n => n !== id && isLit(n)) || null, t: performance.now() }; // 工單19 通電 C：從旁邊已點亮的格劈過來
      renderTalents();
    } else if (canReach(id) && META.shards < c.cost) toast('資料晶片不夠');
  });
  talEl('talPages').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) talPageTap(Number(b.dataset.p)); });
  talEl('btnTalReset').addEventListener('click', () => {
    if (talentSpent() <= 0) { toast('還沒有點亮任何天賦'); return; }
    askBox({ title: '免費洗點？', text: '點亮的天賦全部退回資料晶片（已揭開的格子還看得到）。', ok: '洗點' }, () => {
      const back = resetTalents();
      TV.sel = null;
      toast(`${iconHTML('ic_shard', '💎')} 退回 ${back}`);
      renderTalents();
    });
  });
  window.addEventListener('resize', () => { if (!talEl('talentScreen').classList.contains('hidden')) renderTalents(); });
}
function talRect() { return talCv.getBoundingClientRect(); }
const TAL_ZOOM = [0.4, 2.6]; // 最小（整個盤面看得到）、最大
function talZoom(f) {
  const k = Math.max(TAL_ZOOM[0], Math.min(TAL_ZOOM[1], TV.k * f));
  TV.x *= k / TV.k; TV.y *= k / TV.k; TV.k = k; TV.ty = null;
  talClamp(); drawTalents();
}
function talScale() { return talRect().width / TV.W; }
function talClamp() {
  const lim = TV.S * 15.5 * TV.k; // 工單18：盤面拉開了，可以拖的範圍跟著放大
  TV.x = Math.max(-lim, Math.min(lim, TV.x));
  TV.y = Math.max(-lim, Math.min(lim, TV.y));
}
function talPos(c) { return { x: TV.W / 2 + TV.x + c.px * TV.S * TV.k, y: TV.H / 2 + TV.y + c.py * TV.S * TV.k }; }
const TAL_NODE = 0.4; // 一格的半徑（一圈約 1）
function talTap(cx, cy) {
  const sc = talScale(), r = talRect();
  const x = (cx - r.left) / sc, y = (cy - r.top) / sc;
  let best = null, bd = 1e9;
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const p = talPos(c), d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = c; }
  }
  TV.sel = best && bd < TV.S * TV.k * TAL_NODE * 1.35 ? best.id : null;
  if (TV.sel) talDotSeen(TV.sel);
  if (TV.sel && talNextRun(TV.sel)) toast('這格是這局中點的：下一局生效'); // 工單23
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
function talCellColor(c) { return c.sector === 'combo' ? TALENT_COLOR[c.combo[0]] : TALENT_COLOR[c.sector]; }
// 工單16（挑款 A）：黑底、晶片節點、直角青色電路線；還沒探索的地方用沙塵迷霧蓋住
// 終極天賦在迷霧裡透出一圈發光的輪廓（看不到內容）；揭開後標「通關後解鎖」
const TAL_LOOK = { line: '#24606a', lineOn: '#35e0e8', node: '#111821', nodeOn: '#14323a', edge: '#2c3850', fog: [170, 140, 90] };
let talNoise = null;
function talNoisePattern(ctx) {
  if (talNoise) return talNoise;
  const n = document.createElement('canvas'); n.width = n.height = 96;
  const g = n.getContext('2d'), im = g.createImageData(96, 96);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = Math.random();
    im.data[i] = TAL_LOOK.fog[0] + v * 40 - 20; im.data[i + 1] = TAL_LOOK.fog[1] + v * 34 - 17; im.data[i + 2] = TAL_LOOK.fog[2] + v * 26 - 13; im.data[i + 3] = 215 + v * 40;
  }
  g.putImageData(im, 0, 0);
  talNoise = ctx.createPattern(n, 'repeat');
  return talNoise;
}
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
   ⑤底圖玻璃基板：等美術交圖，檔名填進 TAL_GLASS_ART 就會換（現在是 null，照舊黑底格線） */
const TAL_GLASS_ART = null;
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
// ② 通電 C：從 from 格沿著直角線劈一道閃電到新格（0～0.45 秒），之後淡淡的光像霧慢慢散開（～1.6 秒）
function talPowerFx(ctx) {
  const G = TV.glow;
  if (!G) return;
  const el = (performance.now() - G.t) / 1000;
  if (el > 1.7) { TV.glow = null; return; }
  const c = TALENT_BOARD.byId.get(G.id), col = talCellColor(c), q = talPos(c), k = TV.k;
  const fromC = G.from && TALENT_BOARD.byId.get(G.from);
  if (fromC && el < 0.6) {
    const p = talPos(fromC), L1 = Math.abs(q.x - p.x), L = L1 + Math.abs(q.y - p.y), d = Math.min(1, el / 0.45) * L;
    const at = s => s <= L1 ? [p.x + Math.sign(q.x - p.x) * s, p.y] : [q.x, p.y + Math.sign(q.y - p.y) * (s - L1)];
    const seed = Math.floor(performance.now() / 50);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, a, cc] of [[5 * k, 0.25, col], [1.8 * k, 1, '#fff6c0']]) {
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      for (let s = 8 * k; s < d; s += 8 * k) { const [x, y] = at(s), j = (Math.sin((s + seed * 13.1) * 12.9898) * 43758.5453 % 1) * 7 * k; ctx.lineTo(x + (s <= L1 ? 0 : j), y + (s <= L1 ? j : 0)); }
      const e = at(d); ctx.lineTo(e[0], e[1]);
      ctx.globalAlpha = a * (el < 0.45 ? 1 : 1 - (el - 0.45) / 0.15); ctx.strokeStyle = cc; ctx.lineWidth = w; ctx.stroke();
    }
    ctx.restore();
  }
  if (el > 0.4) { // 淡色光，像霧一樣變大、變淡
    const f = (el - 0.4) / 1.3, R = TV.S * k * TAL_NODE * (1.4 + f * 2.6);
    ctx.save(); ctx.globalAlpha = 0.55 * (1 - f) * Math.min(1, f * 6);
    const g = talGlow(col); ctx.drawImage(g, q.x - R, q.y - R, R * 2, R * 2);
    ctx.globalAlpha *= 0.6; ctx.drawImage(g, q.x - R * 0.7 + Math.sin(el * 3) * R * 0.15, q.y - R * 0.9, R * 1.6, R * 1.6);
    ctx.restore();
  }
}
function drawTalents() {
  if (!talCtx) return;
  const ctx = talCtx, now = performance.now() / 1000;
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
  if (talCv.width !== Math.round(TV.W * dpr) || talCv.height !== Math.round(TV.H * dpr)) { talCv.width = Math.round(TV.W * dpr); talCv.height = Math.round(TV.H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, TV.W, TV.H);
  const S = TV.S * TV.k, R = S * TAL_NODE;
  // 黑底＋淡淡的電路板格線：用 CSS 背景畫（#talCanvas），這裡只跟著拖動、縮放挪位置，不用每格重畫
  const gs = S * 0.5, o = talPos({ px: 0, py: 0 });
  const bgk = `${gs.toFixed(2)}|${o.x.toFixed(1)}|${o.y.toFixed(1)}`;
  if (talCv.dataset.bg !== bgk) { talCv.dataset.bg = bgk; talCv.style.backgroundSize = `${gs}px ${gs}px`; talCv.style.backgroundPosition = `${o.x}px ${o.y}px`; }
  // 連線：直角電路線（先橫再直）；兩格都看得到才畫；兩格都點亮是亮青色
  ctx.lineJoin = 'miter';
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const p = talPos(c);
    for (const n of c.nb) {
      if (n < c.id || !isSeen(n)) continue;
      const q = talPos(TALENT_BOARD.byId.get(n));
      const hotId = TV.glow && (performance.now() - TV.glow.t) < 450 ? TV.glow.id : null; // 工單19：閃電劈到之前，新格那條線先不亮
      const both = isLit(c.id) && isLit(n) && c.id !== hotId && n !== hotId;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, p.y); ctx.lineTo(q.x, q.y);
      if (both) { ctx.strokeStyle = 'rgba(53,224,232,.22)'; ctx.lineWidth = 7 * TV.k; ctx.stroke(); } // 光暈（不用 shadowBlur，手機比較不卡）
      ctx.strokeStyle = both ? TAL_LOOK.lineOn : TAL_LOOK.line;
      ctx.lineWidth = (both ? 2.6 : 1.4) * TV.k;
      ctx.stroke();
      if (both) { ctx.fillStyle = TAL_LOOK.lineOn; ctx.beginPath(); ctx.arc(q.x, p.y, 1.8 * TV.k, 0, Math.PI * 2); ctx.fill(); } // 轉角的焊點
    }
  }
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const p = talPos(c);
    if (p.x < -R * 2 || p.y < -R * 2 || p.x > TV.W + R * 2 || p.y > TV.H + R * 2) continue;
    const lit = isLit(c.id), reach = canReach(c.id), col = talCellColor(c), lock = ultLocked(c.id);
    const r = (c.id === 'T000' ? R * 1.3 : R) * 1.02; // 六角形比方塊瘦，半徑放大一點
    const hot = TV.glow && TV.glow.id === c.id && (performance.now() - TV.glow.t) < 450; // 閃電還沒劈到：先畫成還沒亮
    const on = lit && !hot, ccol = c.id === 'T000' ? TAL_LOOK.lineOn : col;
    if (on) {
      const gr = r * 2.3; ctx.drawImage(talGlow(ccol), p.x - gr, p.y - gr, gr * 2, gr * 2); // ① B：亮了用流派顏色發光
      if (!talFrame(ctx, p.x, p.y, r, 'on', ccol)) talHexChip(ctx, p.x, p.y, r, '#1a1424', ccol, 2.4 * TV.k, ccol, ccol);
    } else if (reach && !talFull()) {
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(now * 3.5);
      if (!talFrame(ctx, p.x, p.y, r, 'reach', col)) talHexChip(ctx, p.x, p.y, r, '#14161c', col, 1.6 * TV.k, '#556070', '#3a4450');
      ctx.globalAlpha = 1;
    } else if (!talFrame(ctx, p.x, p.y, r, 'off', lock ? '#b8902a' : null)) talHexChip(ctx, p.x, p.y, r, '#14161c', lock ? '#b8902a' : '#2e3440', 1.2 * TV.k, '#2a2e36', null);
    // 流派小色點（沒亮的時候去色，看這顆知道是哪一派）
    if (c.id !== 'T000' && !on) { ctx.fillStyle = col; ctx.globalAlpha = reach ? 0.8 : 0.45; ctx.beginPath(); ctx.arc(p.x - r * 0.62, p.y - r * 0.62, 2.2 * TV.k, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    if (c.sector === 'combo') { ctx.strokeStyle = TALENT_COLOR[c.combo[1]]; ctx.globalAlpha = on ? 1 : 0.5; ctx.lineWidth = 1.4 * TV.k; talHexPath(ctx, p.x, p.y, r + 5 * TV.k); ctx.stroke(); ctx.globalAlpha = 1; }
    const im = talIcon(c.icon);
    if (im) {
      ctx.globalAlpha = on ? 1 : reach ? 0.6 : 0.25;
      const cut = artImg(TAL_FRAME.art) && talIconCut(c.icon, im, !on); // 工單26：有舊框的圖示裁掉舊框、放大填滿新框內圈
      if (cut) { const R = r * TAL_FRAME.innerK * TAL_ICON_FILL; ctx.drawImage(cut, p.x - R, p.y - R, R * 2, R * 2); }
      else {
        const src = on ? im : talGray(c.icon, im), is = r * 1.28;
        const iw = is * im.naturalWidth / im.naturalHeight; ctx.drawImage(src, p.x - iw / 2, p.y - is / 2, iw, is);
      }
      ctx.globalAlpha = 1;
    }
    if (talNextRun(c.id) && TV.k >= 0.55) { // 工單23：局中點的，下一局才生效（工單26：改成格子下緣一個小標籤，不超過格子寬，不疊到別格）
      const fs = Math.max(5, Math.min(7 * TV.k, r * 1.7 / 5)), tw = fs * 5 + 6 * TV.k, th = fs + 4 * TV.k, ty = p.y + r * 0.86;
      ctx.save(); ctx.fillStyle = 'rgba(20,14,4,.92)'; ctx.strokeStyle = '#ffe680'; ctx.lineWidth = Math.max(0.8, TV.k);
      roundRect(ctx, p.x - tw / 2, ty, tw, th, th / 2); ctx.fill(); ctx.stroke();
      ctx.font = `900 ${fs}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe680'; ctx.fillText('下一局生效', p.x, ty + th / 2 + 0.5); ctx.restore();
    }
    if (lock && TV.k >= 0.7) { // 終極天賦：揭開了但還沒通關
      ctx.font = `900 ${Math.round(8.5 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText('通關後解鎖', p.x, p.y + r + 4 * TV.k);
      ctx.fillStyle = '#f2c14e'; ctx.fillText('通關後解鎖', p.x, p.y + r + 4 * TV.k);
    }
    if (talDot(c.id)) { // 工單18：紅點（右上角）
      const dr = Math.max(3.5, 4.5 * TV.k);
      ctx.fillStyle = '#ff3b4e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, 1.3 * TV.k);
      ctx.beginPath(); ctx.arc(p.x + r - dr * 0.2, p.y - r + dr * 0.2, dr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // 點得到的格子：下面寫價錢
    if (reach && !lit && TV.k >= 0.8) {
      ctx.font = `900 ${Math.round(9.5 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const txt = c.cost >= 1000 ? `${Math.round(c.cost / 100) / 10}k` : `${c.cost}`;
      const ty = p.y + r + 11 * TV.k;
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(txt, p.x, ty);
      ctx.fillStyle = '#9fe8ff'; ctx.fillText(txt, p.x, ty);
    }
    if (TV.sel === c.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; talHexPath(ctx, p.x, p.y, r + 5); ctx.stroke(); }
    ctx.restore();
  }
  talPowerFx(ctx);
  drawTalFog(ctx, now, dpr);
}
// 沙塵迷霧：整張蓋上沙色雜訊，已揭開的格子周圍挖洞；終極天賦在霧裡透出發光的輪廓
// 霧只在「揭開的格子變了／縮放變了」時重畫一次（畫在盤面座標、低解析度），拖動時只是挪位置，手機比較不卡
const talFog = { cv: null, key: '', ox: 0, oy: 0, fk: 0.5 };
function talFogBuild() {
  const S = TV.S * TV.k, t = talState();
  const sk = talSandK(performance.now() / 1000);
  const key = `${t.seen.length}|${t.lit.length}|${TV.k.toFixed(3)}|${TV.W}|${TV.H}|${sk == null ? '' : Math.floor(Math.min(1, sk) * 40)}`;
  if (talFog.key === key && talFog.cv) return;
  talFog.key = key;
  const lim = TV.S * 15.5 * TV.k, hw = lim + TV.W, hh = lim + TV.H; // 拖到最邊也蓋得到
  const fk = Math.min(0.5, 1000 / Math.max(hw, hh) / 2);
  if (!talFog.cv) talFog.cv = document.createElement('canvas');
  const cv = talFog.cv; cv.width = Math.ceil(hw * 2 * fk); cv.height = Math.ceil(hh * 2 * fk);
  talFog.ox = hw; talFog.oy = hh; talFog.fk = fk;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = talNoisePattern(g); g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'destination-out';
  const hole = S * 2.2 * fk; // 工單18：格子拉開了，揭霧的洞跟著大一點
  const src = talSand && TALENT_BOARD.byId.get(talSand.from);
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const x = (hw + c.px * S) * fk, y = (hh + c.py * S) * fk;
    if (sk != null && sk < 1 && talSand.cells.includes(c.id)) { // 沙浪：從點亮的格子那邊往外推，洞一點一點撐開（邊緣不規則）
      const d = src ? Math.hypot(c.px - src.px, c.py - src.py) : 1, k = Math.max(0, Math.min(1, (sk - 0.1 * d) / 0.8));
      const e = 1 - Math.pow(1 - k, 3), R = hole * e;
      if (R > 1) {
        g.fillStyle = '#000'; g.beginPath();
        for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI * 2, rr = R * (0.8 + 0.2 * talSandHash(i + c.px * 13 + c.py * 7)); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.86); }
        g.fill();
      }
      continue;
    }
    const gr = g.createRadialGradient(x, y, hole * 0.45, x, y, hole);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, hole, 0, Math.PI * 2); g.fill();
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
  const W = TV.W, H = TV.H, S = TV.S * TV.k;
  talFogBuild();
  dpr = 1; // 霧本來就是模糊的沙塵，用 1 倍解析度就好（手機比較不卡）
  const sandOn = !!talSand;
  const view = `${talFog.key}|${TV.x.toFixed(1)}|${TV.y.toFixed(1)}|${dpr}`;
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
  // 終極天賦：還沒揭開時，在霧裡透出一圈發光的輪廓（幾層半透明的圈，不用 shadowBlur）
  const R = S * TAL_NODE * 0.9, pulse = 1;
  ctx.save();
  ctx.strokeStyle = '#ffd76a';
  for (const id of ULT_TALENTS) {
    if (isSeen(id)) continue;
    const c = TALENT_BOARD.byId.get(id);
    if (!c) continue;
    const p = talPos(c);
    if (p.x < -R * 3 || p.y < -R * 3 || p.x > W + R * 3 || p.y > H + R * 3) continue;
    ctx.globalAlpha = 0.12 + 0.12 * pulse; ctx.lineWidth = 10 * TV.k; ctx.beginPath(); ctx.arc(p.x, p.y, R * 1.45, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.5 + 0.4 * pulse; ctx.lineWidth = 2.2 * TV.k; ctx.beginPath(); ctx.arc(p.x, p.y, R * 1.35, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  if (talSand) drawTalSand(ctx, now, S);
}
// 噴出去的沙粒（畫在霧那張 canvas 上，螢幕座標）
function drawTalSand(ctx, now, S) {
  const ts = talSand, k = (now - ts.t0) / TAL_SAND_T, src = TALENT_BOARD.byId.get(ts.from);
  const dt = Math.min(0.05, now - (ts.last || now)); ts.last = now;
  if (k < 0.9 && ts.parts.length < 320) for (const id of ts.cells) {
    const c = TALENT_BOARD.byId.get(id); if (!c) continue;
    const p = talPos(c), d = src ? Math.hypot(c.px - src.px, c.py - src.py) : 1, kk = Math.max(0, Math.min(1, (k - 0.1 * d) / 0.8));
    if (kk <= 0 || kk >= 1) continue;
    const R = S * 2.2 * (1 - Math.pow(1 - kk, 3));
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2, sp = (60 + Math.random() * 90) * TV.k;
      ts.parts.push({ x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R * 0.86, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 50 * TV.k, life: 0.6 + Math.random() * 0.5, age: 0, r: (1 + Math.random() * 1.6) * Math.max(0.8, TV.k), col: ['#c9a36a', '#b38a52', '#dcbc86'][Math.floor(Math.random() * 3)] });
    }
  }
  for (const q of ts.parts) {
    q.age += dt; if (q.age > q.life) continue;
    q.vy += 260 * TV.k * dt; q.x += q.vx * dt; q.y += q.vy * dt;
    ctx.globalAlpha = Math.max(0, 1 - q.age / q.life); ctx.fillStyle = q.col; ctx.fillRect(q.x, q.y, q.r * 1.6, q.r * 1.6);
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
  talEl('talCardIcon').innerHTML = iconHTML(c.icon, '★');
  talEl('talCardName').textContent = c.def.name;
  talEl('talCardTag').textContent = `${c.branch}｜第 ${c.ring} 圈`;
  let say = c.def.say;
  if (c.todo.length) say += '（效果還沒做）';
  if (TALENT_ELEMENT_BANS.includes(id)) {
    say += '（至少須保留一種屬性；封鎖也會停止該色編譯色邊）';
    if (lit && TALENT_ELEMENT_BANS.every(isLit)) say += '（舊配置已封鎖全部屬性，可免費洗點恢復）';
  }
  if (isUlt(id)) say += ultLocked(id) ? '（終極天賦：主線通關後解鎖）' : '（終極天賦）';
  else if (c.sector === 'combo') say += '（背包裡要同時有這兩種屬性的武器才生效）';
  talEl('talCardSay').textContent = say;
  const btn = talEl('btnTalLight');
  let label, ok = false;
  if (lit) label = id === 'T000' ? '起點' : talNextRun(id) ? '已點亮・下一局生效' : '已點亮';
  else if (ultLocked(id)) label = '🔒 通關後解鎖';
  else if (talMissingPrerequisite(id)) label = '需先點亮：' + TALENT_BOARD.byId.get(talMissingPrerequisite(id)).def.name;
  else if (talLastElementBlocked(id)) label = '至少須保留一種屬性';
  else if (!reach) label = '要先點亮旁邊的格子';
  else if (talFull()) label = '上限已滿';
  else { ok = META.shards >= c.cost; label = `點亮　${iconHTML('ic_shard', '💎')} ${c.cost}`; }
  btn.innerHTML = label;
  btn.disabled = !ok;
  btn.classList.toggle('poor', reach && !ok);
  talEl('talShapes').classList.add('hidden');
}
function renderTalents() {
  talSetup();
  renderTalPages();
  talEl('talShards').textContent = META.shards;
  talEl('talCount').textContent = `點亮 ${talCount()} / 上限 ${talCap()}`;
  talEl('talCount').classList.toggle('full', talFull());
  talEl('btnTalReset').innerHTML = '免費洗點';
  const r = talCv.getBoundingClientRect(), sc = r.width / TV.W || 1;
  TV.H = Math.max(300, Math.round(r.height / sc)) || 560;
  renderTalCard();
  drawTalents();
}
let talAnim = 0;
function talLoop() {
  const scr = talEl('talentScreen');
  if (scr && !scr.classList.contains('hidden')) {
    if (TV.ty != null && !talDown) {
      TV.y += (TV.ty - TV.y) * 0.25;
      if (Math.abs(TV.ty - TV.y) < 0.5) { TV.y = TV.ty; TV.ty = null; }
    }
    drawTalents();
  }
  talAnim = requestAnimationFrame(talLoop);
}
