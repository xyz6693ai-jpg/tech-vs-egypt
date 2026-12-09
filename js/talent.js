// 《金字塔駭客》天賦樹（工單08b，原創）：盤面、點亮、重置、效果查詢、天賦畫面
// 內容和數字都在 js/data.js 的 TALENT_ 開頭的表格；這裡只管「怎麼排、怎麼點、怎麼畫」
'use strict';

/* ---------------- 盤面（工單14）：照 js/balance.js 的 TALENT_ROWS，137 格＋武器上限 4 格 ----------------
 * 位置照表上的「圈」當半徑，方向：五條流派順時針 冰、毒、詛咒、火、雷（最後接回冰），
 * 相鄰流派中間放組合格，正下方空出一塊給兩條削弱格（單數章一條、雙數章一條）；
 * 內圈和機率操控格放在它連到的格子中間（自動排開，不會疊在一起）
 */
const TAL_SECTOR = { ICE: { el: 'ice', a: 240 }, POI: { el: 'poison', a: 300 }, CUR: { el: 'curse', a: 0 }, FIR: { el: 'fire', a: 60 }, BLT: { el: 'bolt', a: 120 } };
const TAL_R = [0, 1.65, 3.4, 5.0, 6.6, 8.1, 9.6, 10.9]; // 第 0～6 圈的半徑（一格約 1）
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
    else if (pre === 'W') { c.sector = 'weak'; c.icon = 'ic_jackal'; c.chapter = Number(c.id.slice(1, 3)); }
    else if (pre === 'CTL') { const ks = Object.keys(c.def.eff).join(); c.sector = 'ctl'; c.icon = /banElem/.test(ks) ? 'ic_lock' : /boostItem/.test(ks) ? 'ic_shop' : 'ic_moneybag'; }
    else if (pre === 'WCAP') { c.sector = 'inner'; c.icon = 'ic_weapon'; }
    else {
      c.sector = 'inner';
      const k = Object.keys(c.def.eff)[0] || '';
      c.icon = { atk: 'ic_weapon', rate: 'ic_gear', lifePct: 'ic_life', dmgReduce: 'ic_life', startGold: 'ic_gold', shardPct: 'ic_shard', pickSlots: 'ic_blocks', packExpand: 'ic_pack', packRow: 'ic_pack', reservePack: 'ic_pack', rerollUnlock: 'ic_shop', rerollMax: 'ic_shop', shopSlot: 'ic_shop', critUnlock: 'ic_weapon', crit: 'ic_weapon', maxTierUp: 'ic_blocks' }[k] || 'ic_gear';
    }
  }
  // 組合格的「詛」：分支字是「組合/毒詛咒」這種，第二個屬性取最後一個字
  for (const c of cells) if (c.sector === 'combo') {
    const t = c.branch.split('/')[1], M = { 冰: 'ice', 毒: 'poison', 咒: 'curse', 火: 'fire', 雷: 'bolt' };
    c.combo = [M[t[0]] || 'curse', M[t[t.length - 1]]]; c.icon = `ic_${c.combo[0]}`;
  }
  // ---- 位置 ----
  const ang = new Map(), rad = new Map(), fixed = new Set();
  const fix = (id, a, r) => { if (!byId.has(id)) return; ang.set(id, a); rad.set(id, r); fixed.add(id); };
  fix('T000', 0, 0);
  for (const [pre, S] of Object.entries(TAL_SECTOR)) {
    const t = S.a, P = n => `${pre}${String(n).padStart(2, '0')}`;
    fix(P(1), t, TAL_R[3]); fix(P(2), t - 9, TAL_R[3]); fix(P(3), t + 9, TAL_R[3]);
    fix(P(4), t, TAL_R[4]); fix(P(5), t - 10, TAL_R[4]); fix(P(6), t + 10, TAL_R[4]);
    fix(P(7), t - 8, TAL_R[5]); fix(P(8), t - 17, TAL_R[5]); fix(P(11), t + 8, TAL_R[5]); fix(P(12), t + 17, TAL_R[5]);
    fix(P(9), t - 11, TAL_R[6]); fix(P(10), t - 22, TAL_R[6]); fix(P(13), t + 11, TAL_R[6]); fix(P(14), t + 22, TAL_R[6]);
  }
  fix('C01', 270, TAL_R[6]); fix('C02', 330, TAL_R[6]); fix('C03', 30, TAL_R[6]); fix('C04', 90, TAL_R[6]); fix('C05', 180, TAL_R[7]);
  // 削弱格：單數章一條（左下）、雙數章一條（右下），同一圈有幾格就左右排開
  for (const [odd, base] of [[1, 166], [0, 194]]) {
    const arm = cells.filter(c => c.sector === 'weak' && (c.chapter % 2 === 1) === !!odd);
    const byRing = {};
    for (const c of arm) (byRing[c.ring] = byRing[c.ring] || []).push(c);
    for (const [r, list] of Object.entries(byRing)) {
      const R = TAL_R[r], d = (0.95 / R) * 180 / Math.PI;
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
      const g = (1.0 / Number(R)) * 180 / Math.PI;
      for (let k = 0; k < 60; k++) {
        list.sort((a, b) => ang.get(a.id) - ang.get(b.id));
        let moved = false;
        for (let i = 0; i < list.length; i++) {
          const a = list[i], b = list[(i + 1) % list.length];
          const d = (ang.get(b.id) - ang.get(a.id) + 360) % 360;
          if (d >= g) continue;
          const need = (g - d) / 2 + 0.01;
          ang.set(a.id, (ang.get(a.id) - need + 360) % 360);
          ang.set(b.id, (ang.get(b.id) + need) % 360);
          moved = true;
        }
        if (!moved) break;
      }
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
function talOnly(key) {
  if (typeof META === 'undefined' || !META) return 0;
  const lit = talState().lit;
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
// 點得到：看得到、還沒點、旁邊有已點亮的格子
function canReach(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!c || isLit(id) || !isSeen(id)) return false;
  return c.nb.some(isLit);
}
function lightTalent(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!canReach(id) || talFull() || META.shards < c.cost) return false;
  META.shards -= c.cost;
  const t = talState();
  t.lit.push(id);
  for (const n of c.nb) if (!t.seen.includes(n)) t.seen.push(n); // 揭開旁邊的格子
  saveMeta();
  return true;
}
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
    h += `<button type="button" data-p="${i}" class="${i === P.cur ? 'on' : ''}${open ? '' : ' shut'}">第${i + 1}頁${tag}</button>`;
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
      const k = Math.max(0.5, Math.min(2.6, talPinch.k * d / Math.max(1, talPinch.d)));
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
  talCv.addEventListener('wheel', ev => { ev.preventDefault(); TV.k = Math.max(0.5, Math.min(2.6, TV.k * (ev.deltaY < 0 ? 1.1 : 0.9))); talClamp(); drawTalents(); }, { passive: false });
  talEl('btnTalLight').addEventListener('click', () => {
    const id = TV.sel;
    if (!id) return;
    const c = TALENT_BOARD.byId.get(id);
    if (canReach(id) && talFull()) { toast('上限已滿'); return; }
    if (lightTalent(id)) {
      toast(`${iconHTML(c.icon, '★')} ${c.def.name} 點亮！`);
      TV.glow = { id, t: performance.now() };
      renderTalents();
    } else if (canReach(id) && META.shards < c.cost) toast('資料晶片不夠');
  });
  talEl('talPages').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) talPageTap(Number(b.dataset.p)); });
  talEl('btnTalReset').addEventListener('click', () => {
    if (talentSpent() <= 0) { toast('還沒有點亮任何天賦'); return; }
    if (!confirm('免費洗點：全部退回資料晶片（已揭開的格子還看得到）？')) return;
    const back = resetTalents();
    TV.sel = null;
    toast(`${iconHTML('ic_shard', '💎')} 退回 ${back}`);
    renderTalents();
  });
  window.addEventListener('resize', () => { if (!talEl('talentScreen').classList.contains('hidden')) renderTalents(); });
}
function talRect() { return talCv.getBoundingClientRect(); }
function talScale() { return talRect().width / TV.W; }
function talClamp() {
  const lim = TV.S * 9.5 * TV.k;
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
function drawTalents() {
  if (!talCtx) return;
  const ctx = talCtx, now = performance.now() / 1000;
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
  if (talCv.width !== Math.round(TV.W * dpr) || talCv.height !== Math.round(TV.H * dpr)) { talCv.width = Math.round(TV.W * dpr); talCv.height = Math.round(TV.H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, TV.W, TV.H);
  const S = TV.S * TV.k, R = S * TAL_NODE;
  // 連線：兩格都看得到才畫；兩格都點亮是金線
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const p = talPos(c);
    for (const n of c.nb) {
      if (n < c.id || !isSeen(n)) continue;
      const q = talPos(TALENT_BOARD.byId.get(n));
      const both = isLit(c.id) && isLit(n);
      ctx.strokeStyle = both ? 'rgba(255,211,77,.8)' : 'rgba(255,255,255,.16)';
      ctx.lineWidth = (both ? 2.6 : 1.2) * TV.k;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
  }
  for (const c of TALENT_BOARD.cells) {
    if (!isSeen(c.id)) continue;
    const p = talPos(c);
    if (p.x < -R * 2 || p.y < -R * 2 || p.x > TV.W + R * 2 || p.y > TV.H + R * 2) continue;
    const lit = isLit(c.id), reach = canReach(c.id), col = talCellColor(c);
    const r = c.id === 'T000' ? R * 1.3 : R;
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#2b2540' : reach ? '#1d1930' : '#121019'; ctx.fill();
    if (lit) { ctx.strokeStyle = col; ctx.lineWidth = 2.6 * TV.k; ctx.stroke(); }
    else if (reach && !talFull()) {
      ctx.shadowColor = col; ctx.shadowBlur = 5 + 4 * (0.5 + 0.5 * Math.sin(now * 3.5));
      ctx.strokeStyle = col; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now * 3.5); ctx.lineWidth = 1.8 * TV.k; ctx.stroke();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    } else { ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1 * TV.k; ctx.stroke(); }
    if (c.sector === 'combo') { // 組合格：外圈第二個屬性的顏色
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 2.5 * TV.k, 0, Math.PI * 2); ctx.strokeStyle = TALENT_COLOR[c.combo[1]]; ctx.globalAlpha = lit ? 1 : 0.5; ctx.lineWidth = 1.6 * TV.k; ctx.stroke(); ctx.globalAlpha = 1;
    }
    const im = typeof artImg === 'function' ? artImg(c.icon) : null;
    ctx.globalAlpha = lit ? 1 : reach ? 0.85 : 0.35;
    const is = r * 1.55;
    if (im) { const iw = is * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, p.x - iw / 2, p.y - is / 2, iw, is); }
    ctx.globalAlpha = 1;
    // 點得到的格子：下面寫價錢
    if (reach && !lit && TV.k >= 0.8) {
      ctx.font = `900 ${Math.round(9.5 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const txt = c.cost >= 1000 ? `${Math.round(c.cost / 100) / 10}k` : `${c.cost}`;
      const ty = p.y + r + 3 * TV.k; // 價錢貼在圓圈下緣
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(txt, p.x, ty);
      ctx.fillStyle = '#9fe8ff'; ctx.fillText(txt, p.x, ty);
    }
    if (TV.sel === c.id) { ctx.beginPath(); ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    if (TV.glow && TV.glow.id === c.id) {
      const a = 1 - (performance.now() - TV.glow.t) / 700;
      if (a > 0) { ctx.beginPath(); ctx.arc(p.x, p.y, r * (1 + (1 - a) * 0.6), 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 4; ctx.stroke(); }
    }
    ctx.restore();
  }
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
  else if (c.sector === 'combo') say += '（背包裡要同時有這兩種屬性的武器才生效）';
  talEl('talCardSay').textContent = say;
  const btn = talEl('btnTalLight');
  let label, ok = false;
  if (lit) label = id === 'T000' ? '起點' : '已點亮';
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
