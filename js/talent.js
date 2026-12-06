// 《金字塔駭客》天賦樹（工單08b，原創）：盤面、點亮、重置、效果查詢、天賦畫面
// 內容和數字都在 js/data.js 的 TALENT_ 開頭的表格；這裡只管「怎麼排、怎麼點、怎麼畫」
'use strict';

/* ---------------- 盤面：六角形蜂巢 61 格（平頂六角形，正上方是火） ---------------- */
const TALENT_BOARD = (() => {
  const cells = [];
  const R = 4, S3 = Math.sqrt(3);
  for (let q = -R; q <= R; q++) {
    for (let r = -R; r <= R; r++) {
      const s = -q - r;
      if (Math.abs(s) > R) continue;
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      const px = 1.5 * q, py = S3 * (r + q / 2); // 一格半徑＝1 的位置
      let def, sector, big = false;
      if (ring === 0) { def = TALENT_CORE; sector = 'core'; }
      else {
        const a = ((Math.atan2(py, px) * 180) / Math.PI + 90 + 720) % 360; // 0＝正上方，順時針
        const k = Math.round(a / 60), off = a - k * 60;
        if (Math.abs(Math.abs(off) - 30) < 0.5) { // 塊和塊的交界
          const e = Math.floor(a / 60) % 6; // 第 e 塊和第 e+1 塊之間
          if (ring === 2) { def = TALENT_EDGE_R2[e]; sector = 'edge'; }
          else if (e === 4 || e === 5) { def = TALENT_GOLD_EDGE[e - 4]; sector = 'gold'; }
          else { def = TALENT_EDGE_R4[e]; sector = 'edge'; }
        } else {
          sector = TALENT_SECTORS[k % 6];
          const list = TALENT_SECTOR_CELLS[sector];
          const side = Math.abs(off) < 0.5 ? 0 : off < 0 ? -1 : 1;
          const idx = ring === 1 ? 0 : ring === 2 ? 1 : ring === 3 ? (side === 0 ? 2 : side < 0 ? 3 : 4) : (side === 0 ? 7 : side < 0 ? 5 : 6);
          def = list[idx];
          big = !!def.big;
        }
      }
      cells.push({
        id: def.id, def, q, r, ring, px, py, sector, big, soon: !!def.soon,
        cost: ring === 0 ? 0 : big ? TALENT_BIG_COST : TALENT_COST[ring],
        icon: def.icon || (sector === 'gold' ? 'ic_gold' : sector === 'edge' || sector === 'core' ? 'ic_weapon' : `ic_${sector}`),
      });
    }
  }
  const byId = new Map(cells.map(c => [c.id, c]));
  const at = new Map(cells.map(c => [`${c.q},${c.r}`, c]));
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  for (const c of cells) c.nb = DIRS.map(([dq, dr]) => at.get(`${c.q + dq},${c.r + dr}`)).filter(Boolean).map(n => n.id);
  return { cells, byId };
})();
const TALENT_COLOR = { fire: '#ff7a2e', ice: '#7fd8ff', poison: '#7dff5a', bolt: '#ffe94d', curse: '#c06bff', gold: '#ffd34d', edge: '#cfc6e6', core: '#f3ead7' };

/* ---------------- 點亮狀態（存在累積進度 META.talent） ---------------- */
function freshTalent() { return { lit: ['core'], day: '', resets: 0, shape: null }; }
function talState() {
  if (!META.talent || !Array.isArray(META.talent.lit)) META.talent = freshTalent();
  const t = META.talent;
  t.lit = t.lit.filter(id => TALENT_BOARD.byId.has(id) && !TALENT_BOARD.byId.get(id).soon);
  if (!t.lit.includes('core')) t.lit.unshift('core');
  return t;
}
let talCacheKey = '', talCache = {};
// 天賦效果：同一種加在一起，例如 tal('fireDmg') → 0.35
function tal(key) { return talOnly(key) + runPickEff(key); }
// 只算天賦（不含這局的屬性特別選項）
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
// 點得到：還沒點、不是「即將開放」、旁邊有已點亮的格子
function canReach(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!c || c.soon || isLit(id)) return false;
  return c.nb.some(isLit);
}
function lightTalent(id) {
  const c = TALENT_BOARD.byId.get(id);
  if (!canReach(id) || META.shards < c.cost) return false;
  META.shards -= c.cost;
  talState().lit.push(id);
  saveMeta();
  return true;
}
function talentSpent() { return talState().lit.reduce((a, id) => a + TALENT_BOARD.byId.get(id).cost, 0); }
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function freeResetsLeft() {
  const t = talState();
  if (t.day !== todayStr()) { t.day = todayStr(); t.resets = 0; }
  return Math.max(0, TALENT_RESET_FREE - t.resets);
}
// 重置：退回全部碎片。今天的免費次數用完要看廣告（廣告還沒接：按了直接重置）
function resetTalents() {
  const t = talState();
  freeResetsLeft();
  const back = talentSpent();
  META.shards += back;
  t.lit = ['core'];
  t.shape = null;
  t.resets++;
  saveMeta();
  return back;
}
// 舊存檔：拿掉舊的 5 個永久升級，花掉的碎片全部退回
function migrateMeta(m) {
  let refund = 0;
  if (m.upg && typeof m.upg === 'object') { refund = legacyRefund(m.upg); delete m.upg; }
  if (refund > 0) { m.shards = (m.shards || 0) + refund; m.refunded = (m.refunded || 0) + refund; m.refundNote = refund; }
  if (!m.talent || !Array.isArray(m.talent.lit)) m.talent = freshTalent();
  return refund;
}

/* ---------------- 天賦畫面：一指拖、兩指縮放、點一格跳小卡片 ---------------- */
const TV = { x: 0, y: 0, k: 1, sel: null, W: 390, H: 560, S: 27 };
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
      const k = Math.max(0.7, Math.min(2.4, talPinch.k * d / Math.max(1, talPinch.d)));
      // 以兩指中間為中心縮放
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
  talEl('btnTalLight').addEventListener('click', () => {
    const id = TV.sel;
    if (!id) return;
    const c = TALENT_BOARD.byId.get(id);
    if (lightTalent(id)) {
      toast(`${iconHTML(c.icon, '★')} ${c.def.name} 點亮！`);
      TV.glow = { id, t: performance.now() };
      renderTalents();
    } else if (canReach(id) && META.shards < c.cost) toast('碎片不夠');
  });
  talEl('btnTalReset').addEventListener('click', () => {
    if (talentSpent() <= 0) { toast('還沒有點亮任何天賦'); return; }
    const free = freeResetsLeft() > 0;
    if (!confirm(free ? '重置天賦？碎片全部退回（今天的免費次數）' : '今天的免費重置用完了。看一段廣告重置？（廣告還沒接，按確定直接重置）')) return;
    const back = resetTalents();
    TV.sel = null;
    toast(`${iconHTML('ic_shard', '💎')} 退回 ${back}`);
    renderTalents();
  });
  talEl('talShapes').addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    talState().shape = b.dataset.k;
    saveMeta();
    renderTalCard();
  });
  window.addEventListener('resize', () => { if (!talEl('talentScreen').classList.contains('hidden')) renderTalents(); });
}
function talRect() { return talCv.getBoundingClientRect(); }
function talScale() { return talRect().width / TV.W; }
function talClamp() {
  const lim = TV.S * 7 * TV.k;
  TV.x = Math.max(-lim, Math.min(lim, TV.x));
  TV.y = Math.max(-lim, Math.min(lim, TV.y));
}
function talPos(c) { return { x: TV.W / 2 + TV.x + c.px * TV.S * TV.k, y: TV.H / 2 + TV.y + c.py * TV.S * TV.k }; }
function talTap(cx, cy) {
  const sc = talScale(), r = talRect();
  const x = (cx - r.left) / sc, y = (cy - r.top) / sc;
  let best = null, bd = 1e9;
  for (const c of TALENT_BOARD.cells) {
    const p = talPos(c), d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = c; }
  }
  TV.sel = best && bd < TV.S * TV.k * (best.big ? 1.1 : 0.95) ? best.id : null;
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
  const need = p.y + TV.S * TV.k * 1.3 - cardTop;
  if (need > 0) TV.ty = TV.y - need;
}
function hexPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
  ctx.closePath();
}
function drawTalents() {
  if (!talCtx) return;
  const ctx = talCtx, now = performance.now() / 1000;
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
  if (talCv.width !== Math.round(TV.W * dpr)) { talCv.width = Math.round(TV.W * dpr); talCv.height = Math.round(TV.H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, TV.W, TV.H);
  const S = TV.S * TV.k;
  // 已點亮的格子之間連一條金線
  ctx.lineWidth = 3 * TV.k; ctx.strokeStyle = 'rgba(255,211,77,.55)';
  for (const c of TALENT_BOARD.cells) {
    if (!isLit(c.id)) continue;
    const p = talPos(c);
    for (const n of c.nb) {
      if (n < c.id || !isLit(n)) continue;
      const q = talPos(TALENT_BOARD.byId.get(n));
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
  }
  const order = [...TALENT_BOARD.cells].sort((a, b) => a.big - b.big); // 大天賦最後畫（比較大，蓋在上面）
  for (const c of order) {
    const p = talPos(c);
    const lit = isLit(c.id), reach = canReach(c.id), col = TALENT_COLOR[c.sector];
    const r = S * (c.big ? 1.12 : 0.92);
    ctx.save();
    hexPath(ctx, p.x, p.y, r);
    if (lit) { ctx.fillStyle = col; ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1; }
    else { ctx.fillStyle = reach ? '#2a2540' : '#16131f'; ctx.fill(); }
    if (c.big) { // 大天賦：金框發光
      ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 10 + 6 * Math.sin(now * 3);
      ctx.strokeStyle = c.soon ? '#8a7a4a' : '#ffd34d'; ctx.lineWidth = 3.5 * TV.k; ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (lit) { ctx.strokeStyle = col; ctx.lineWidth = 2.2 * TV.k; ctx.stroke(); }
    else if (reach) { // 點得到：邊框微微發光
      ctx.shadowColor = col; ctx.shadowBlur = 6 + 5 * (0.5 + 0.5 * Math.sin(now * 3.5));
      ctx.strokeStyle = col; ctx.globalAlpha = 0.65 + 0.35 * Math.sin(now * 3.5); ctx.lineWidth = 2 * TV.k; ctx.stroke();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    } else { ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.2 * TV.k; ctx.stroke(); }
    // 圖示：點不到的暗掉
    const im = typeof artImg === 'function' ? artImg(c.icon) : null;
    ctx.globalAlpha = lit ? 1 : reach ? 0.85 : 0.22;
    const is = r * (c.big ? 1.05 : 1.0);
    if (im) { const iw = is * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, p.x - iw / 2, p.y - is / 2 - (reach && !lit ? r * 0.12 : 0), iw, is); }
    ctx.globalAlpha = 1;
    // 點得到的格子：下面寫要幾碎片
    if (reach && !lit && TV.k >= 0.8) {
      ctx.font = `900 ${Math.round(10.5 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(`${c.cost}`, p.x, p.y + r * 0.72);
      ctx.fillStyle = '#9fe8ff'; ctx.fillText(`${c.cost}`, p.x, p.y + r * 0.72);
    }
    if (c.soon) {
      ctx.font = `900 ${Math.round(9 * TV.k)}px -apple-system, sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText('即將開放', p.x, p.y + r * 0.62);
      ctx.fillStyle = '#d8c48a'; ctx.fillText('即將開放', p.x, p.y + r * 0.62);
    }
    if (TV.sel === c.id) { hexPath(ctx, p.x, p.y, r + 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
    if (TV.glow && TV.glow.id === c.id) { // 剛點亮：閃一圈
      const a = 1 - (performance.now() - TV.glow.t) / 700;
      if (a > 0) { hexPath(ctx, p.x, p.y, r * (1 + (1 - a) * 0.5)); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 4; ctx.stroke(); }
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
  box.style.setProperty('--tc', TALENT_COLOR[c.sector]);
  talEl('talCardIcon').innerHTML = iconHTML(c.icon, '★');
  talEl('talCardName').textContent = c.def.name;
  talEl('talCardTag').textContent = c.big ? `大天賦｜${TALENT_SECTOR_NAME[c.sector]}` : TALENT_SECTOR_NAME[c.sector];
  talEl('talCardSay').textContent = c.def.say;
  const btn = talEl('btnTalLight');
  let label, ok = false;
  if (c.soon) label = '即將開放';
  else if (lit) label = '已點亮';
  else if (!reach) label = '要先點亮旁邊的格子';
  else { ok = META.shards >= c.cost; label = `點亮　${iconHTML('ic_shard', '💎')} ${c.cost}`; }
  btn.innerHTML = label;
  btn.disabled = !ok;
  btn.classList.toggle('poor', reach && !ok);
  const shapes = talEl('talShapes');
  const showShapes = lit && c.def.eff && c.def.eff.shapePick;
  shapes.classList.toggle('hidden', !showShapes);
  if (showShapes) {
    const cur = talState().shape;
    shapes.innerHTML = Object.entries(SHAPE_KINDS).map(([k, n]) => `<button type="button" data-k="${k}" class="${cur === k ? 'on' : ''}">${n}</button>`).join('');
  }
}
function renderTalents() {
  talSetup();
  const free = freeResetsLeft();
  talEl('talShards').textContent = META.shards;
  talEl('btnTalReset').innerHTML = free > 0 ? `重置<small>今天免費 ${free} 次</small>` : '看廣告重置<small>今天免費用完了</small>';
  // 畫布大小跟著畫面
  const r = talCv.getBoundingClientRect(), sc = r.width / TV.W || 1;
  TV.H = Math.max(300, Math.round(r.height / sc)) || 560;
  renderTalCard();
  drawTalents();
}
let talAnim = 0;
function talLoop() {
  const scr = talEl('talentScreen');
  if (scr && !scr.classList.contains('hidden')) {
    if (TV.ty != null && !talDown) { // 慢慢移過去
      TV.y += (TV.ty - TV.y) * 0.25;
      if (Math.abs(TV.ty - TV.y) < 0.5) { TV.y = TV.ty; TV.ty = null; }
    }
    drawTalents();
  }
  talAnim = requestAnimationFrame(talLoop);
}
