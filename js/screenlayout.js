/* 工單18：畫面排版模式（先做主畫面，之後別的畫面直接加一筆 SCREEN_LAYOUT_PARTS 就能用）
   - 只有測試模式看得到右上角的 ▦ 鈕；按了之後每個按鈕、數字框都能一指拖、兩指縮放
   - 「匯出」產生一段文字，貼回來給施工線，寫進下面的 SCREEN_LAYOUT（正式版就照這個排）
   - 「重設」回到 SCREEN_LAYOUT；「完成」關掉排版模式（自己的改動存在這台手機）
   位置用位移（dx、dy）和縮放（s）表示，原本的排法（flex）不動，改壞了按重設就回來 */
'use strict';
// 正式版的位移（匯出的文字貼回來改這裡）：{ 畫面: { 零件: { fx, fy, s } } }
// 工單57 A1：位移改存「畫面比例」（fx＝往右移幾成畫面寬、fy＝往下移幾成畫面高），不存像素；
// 預設版面改過就把 SCREEN_LAYOUT_VER 加 1，手機上存的舊自訂位置會自動作廢
const SCREEN_LAYOUT_VER = 57;
const SCREEN_LAYOUT = { home: {} };
const SCREEN_LAYOUT_SNAP = { dist: 6 }; // A6：離對齊線幾點以內就吸過去
// 每個畫面有哪些零件可以動
const SCREEN_LAYOUT_PARTS = {
  home: {
    screen: 'homeScreen',
    parts: { title: '.home-title', shards: '#tileShards', best: '#tileBest', door: '#btnDoor', cont: '#btnContinue', start: '#btnStart', talent: '#btnUpg', endless: '#btnEndless', login: '#btnLogin', skin: '#btnSkin', noads: '#btnNoAds', settings: '#btnSettings' },
  },
};
const screenLayout = (() => {
  const KEY = 'phk-slayout-v2';
  const SW = () => (typeof STAGE_W !== 'undefined' ? STAGE_W : 390), SH = () => (typeof STAGE_H !== 'undefined' ? STAGE_H : 732);
  let mine = {};
  try { const sv = JSON.parse(localStorage.getItem(KEY)); if (sv && sv.ver === SCREEN_LAYOUT_VER) mine = sv.scr || {}; } catch (e) { mine = {}; }
  try { localStorage.removeItem('phk-slayout-v1'); } catch (e) { /* 無 */ } // 舊的像素版自訂位置作廢
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ver: SCREEN_LAYOUT_VER, scr: mine })); } catch (e) { /* 無 */ } };
  const testOn = () => document.body.classList.contains('test-on');
  const posOf = (scr, k) => (testOn() && mine[scr] && mine[scr][k]) || (SCREEN_LAYOUT[scr] && SCREEN_LAYOUT[scr][k]) || { fx: 0, fy: 0, s: 1 };
  const els = {}, base = {};
  const k0 = () => (typeof stageK !== 'undefined' && stageK) || 1;
  function stageRect() { const st = document.getElementById('stage'); return st ? st.getBoundingClientRect() : { left: 0, top: 0 }; }
  // 零件沒有位移時在畫面上的框（畫面座標）
  function baseBox(el) {
    // 工單69 四.2：按鈕有 transform 過場動畫，直接拿掉 transform 量到的是動畫中（還帶著位移）的位置，下一次拖就會跳：量的時候先關掉動畫
    const keep = el.style.transform, kt = el.style.transition; el.style.transition = 'none'; el.style.transform = 'none';
    const r = el.getBoundingClientRect(), sr = stageRect(), k = k0();
    el.style.transform = keep; void el.offsetWidth; el.style.transition = kt;
    return { x: (r.left - sr.left) / k, y: (r.top - sr.top) / k, w: r.width / k, h: r.height / k };
  }
  // 不能拖到畫面外：縮放以中心為準，夾在畫面裡
  function clampPos(b, p) {
    const w = b.w * p.s, h = b.h * p.s, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let dx = p.fx * SW(), dy = p.fy * SH();
    dx = Math.max(w / 2 - cx, Math.min(SW() - w / 2 - cx, dx));
    dy = Math.max(h / 2 - cy, Math.min(SH() - h / 2 - cy, dy));
    return { dx, dy };
  }
  function apply(scr) {
    const P = SCREEN_LAYOUT_PARTS[scr], root = document.getElementById(P.screen);
    if (!root) return;
    els[scr] = {}; base[scr] = {};
    const hid = root.classList.contains('hidden');
    for (const [k, sel] of Object.entries(P.parts)) {
      const el = root.querySelector(sel);
      if (!el) continue;
      els[scr][k] = el; el.dataset.slay = k;
      const p = posOf(scr, k);
      if (!p.fx && !p.fy && p.s === 1) { el.style.transform = ''; continue; }
      let d = { dx: p.fx * SW(), dy: p.fy * SH() };
      if (!hid && el.offsetParent) { const b = baseBox(el); base[scr][k] = b; d = clampPos(b, p); }
      el.style.transform = `translate(${d.dx.toFixed(1)}px, ${d.dy.toFixed(1)}px) scale(${p.s})`;
    }
  }
  let cur = null, bar = null, guides = null;
  const ptrs = new Map();
  let act = null;
  function stagePt(ev) { return typeof toStage === 'function' ? toStage(ev.clientX, ev.clientY) : { x: ev.clientX, y: ev.clientY }; }
  function snap() {
    const pts = [...ptrs.values()], p = posOf(cur, act.k);
    act.b = { ...p };
    act.m0 = pts.length >= 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : { ...pts[0] };
    act.d0 = pts.length >= 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1 : null;
  }
  // A6：別的零件的左右邊、中線，和畫面中線
  function snapLines(scr, k) {
    const xs = [SW() / 2], ys = [SH() / 2];
    for (const [kk, el] of Object.entries(els[scr] || {})) {
      if (kk === k || !el.offsetParent) continue;
      const r = el.getBoundingClientRect(), sr = stageRect(), q = k0();
      const x = (r.left - sr.left) / q, y = (r.top - sr.top) / q, w = r.width / q, h = r.height / q;
      xs.push(x, x + w, x + w / 2); ys.push(y, y + h, y + h / 2);
    }
    return { xs, ys };
  }
  function showGuides(gx, gy) {
    if (!guides) return;
    guides.v.style.display = gx == null ? 'none' : 'block'; if (gx != null) guides.v.style.left = `${gx}px`;
    guides.h.style.display = gy == null ? 'none' : 'block'; if (gy != null) guides.h.style.top = `${gy}px`;
  }
  function down(ev) {
    if (!cur || ev.target.closest('.slay-bar') || ev.target.closest('.slay-toggle')) return;
    ev.preventDefault(); ev.stopPropagation();
    if (!act) {
      const el = ev.target.closest('[data-slay]');
      if (!el) return;
      act = { k: el.dataset.slay, el, box: baseBox(el) }; el.classList.add('slay-grab');
      act.lines = snapLines(cur, act.k);
    }
    ptrs.set(ev.pointerId, stagePt(ev)); snap();
  }
  function move(ev) {
    if (!cur || !act || !ptrs.has(ev.pointerId)) return;
    ev.preventDefault();
    ptrs.set(ev.pointerId, stagePt(ev));
    const pts = [...ptrs.values()], b = act.b, p = { ...b };
    let dx = b.fx * SW(), dy = b.fy * SH();
    if (pts.length >= 2 && act.d0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), m = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      p.s = Math.round(Math.max(0.4, Math.min(2.5, b.s * d / act.d0)) * 100) / 100;
      dx += m.x - act.m0.x; dy += m.y - act.m0.y;
    } else { dx += pts[0].x - act.m0.x; dy += pts[0].y - act.m0.y; }
    // 吸附：零件的左、中、右（上、中、下）靠近對齊線就吸過去，顯示細線
    const B = act.box, w = B.w * p.s, h = B.h * p.s, cx = B.x + B.w / 2 + dx, cy = B.y + B.h / 2 + dy;
    let gx = null, gy = null, sx = 0, sy = 0, best = SCREEN_LAYOUT_SNAP.dist + 0.01;
    for (const L of act.lines.xs) for (const e of [cx - w / 2, cx, cx + w / 2]) { const dd = Math.abs(L - e); if (dd < best) { best = dd; gx = L; sx = L - e; } }
    best = SCREEN_LAYOUT_SNAP.dist + 0.01;
    for (const L of act.lines.ys) for (const e of [cy - h / 2, cy, cy + h / 2]) { const dd = Math.abs(L - e); if (dd < best) { best = dd; gy = L; sy = L - e; } }
    dx += sx; dy += sy;
    showGuides(gx, gy);
    p.fx = dx / SW(); p.fy = dy / SH();
    const c = clampPos(B, p); p.fx = Math.round(c.dx / SW() * 10000) / 10000; p.fy = Math.round(c.dy / SH() * 10000) / 10000;
    (mine[cur] = mine[cur] || {})[act.k] = p;
    apply(cur);
  }
  function up(ev) {
    if (!ptrs.has(ev.pointerId)) return;
    ptrs.delete(ev.pointerId);
    if (!act) return;
    if (!ptrs.size) { act.el.classList.remove('slay-grab'); act = null; showGuides(null, null); save(); } else snap();
  }
  function exportText(scr) {
    const out = {};
    for (const k of Object.keys(SCREEN_LAYOUT_PARTS[scr].parts)) { const p = posOf(scr, k); if (p.fx || p.fy || p.s !== 1) out[k] = p; }
    return `金字塔駭客排版-${scr}-v${SCREEN_LAYOUT_VER} ${JSON.stringify(out)}`;
  }
  function setOn(scr) {
    const root = cur && document.getElementById(SCREEN_LAYOUT_PARTS[cur].screen);
    if (root) { root.classList.remove('slay-on'); root.removeEventListener('pointerdown', down, true); }
    if (bar) { bar.remove(); bar = null; }
    if (guides) { guides.v.remove(); guides.h.remove(); guides = null; }
    cur = scr;
    document.body.classList.toggle('slay-open', !!scr);
    if (!scr) return;
    const r = document.getElementById(SCREEN_LAYOUT_PARTS[scr].screen);
    r.classList.add('slay-on'); r.addEventListener('pointerdown', down, true);
    guides = { v: document.createElement('i'), h: document.createElement('i') };
    guides.v.className = 'slay-guide slay-gv'; guides.h.className = 'slay-guide slay-gh';
    r.appendChild(guides.v); r.appendChild(guides.h); showGuides(null, null);
    bar = document.createElement('div'); bar.className = 'slay-bar';
    bar.innerHTML = `<div class="slay-row"><b>排版模式</b><small>一指拖、兩指縮放；靠近會自動對齊</small><button type="button" data-a="exp">匯出</button><button type="button" data-a="reset">重設</button><button type="button" data-a="done" class="slay-done">完成</button></div><div class="slay-exp hidden"><textarea readonly></textarea><small class="slay-msg"></small></div>`;
    r.appendChild(bar);
    bar.addEventListener('click', ev => {
      const a = ev.target.dataset.a;
      if (a === 'done') setOn(null);
      if (a === 'reset') { delete mine[scr]; save(); apply(scr); bar.querySelector('.slay-exp').classList.add('hidden'); }
      if (a === 'exp') {
        const txt = exportText(scr), box = bar.querySelector('.slay-exp'), ta = box.querySelector('textarea'), msg = box.querySelector('.slay-msg');
        ta.value = txt; box.classList.remove('hidden');
        const done = ok => { msg.textContent = ok ? '已複製，貼給施工線就好' : '請長按上面文字 → 全選 → 拷貝'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(false));
        else done(false);
      }
    });
  }
  addEventListener('pointermove', move, { passive: false });
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // 每個畫面右上角一顆 ▦（.test-only：測試模式才看得到）
  for (const [scr, P] of Object.entries(SCREEN_LAYOUT_PARTS)) {
    const r = document.getElementById(P.screen);
    if (!r) continue;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'slay-toggle test-only'; b.textContent = '▦'; b.setAttribute('aria-label', '排版模式');
    b.addEventListener('click', ev => { ev.stopPropagation(); setOn(cur === scr ? null : scr); });
    r.appendChild(b);
    // 排版模式中，點按鈕不要真的按下去
    r.addEventListener('click', ev => { if (cur === scr && !ev.target.closest('.slay-bar') && !ev.target.closest('.slay-toggle')) { ev.preventDefault(); ev.stopPropagation(); } }, true);
    // 畫面打開時才量得到零件位置：打開就重算一次（夾回畫面裡）
    new MutationObserver(() => { if (!r.classList.contains('hidden')) requestAnimationFrame(() => apply(scr)); }).observe(r, { attributes: true, attributeFilter: ['class'] });
    apply(scr);
  }
  return { apply, setOn, exportText, get cur() { return cur; }, get mine() { return mine; } };
})();
// 測試模式開關時重排（關掉測試模式就回到正式版的位置）
function onTestChange() { if (typeof screenLayout !== 'undefined') for (const s of Object.keys(SCREEN_LAYOUT_PARTS)) screenLayout.apply(s); if (typeof homeToolsPlace === 'function') setTimeout(homeToolsPlace, 0); }
