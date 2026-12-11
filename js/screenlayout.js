/* 工單18：畫面排版模式（先做主畫面，之後別的畫面直接加一筆 SCREEN_LAYOUT_PARTS 就能用）
   - 只有測試模式看得到右上角的 ▦ 鈕；按了之後每個按鈕、數字框都能一指拖、兩指縮放
   - 「匯出」產生一段文字，貼回來給施工線，寫進下面的 SCREEN_LAYOUT（正式版就照這個排）
   - 「重設」回到 SCREEN_LAYOUT；「完成」關掉排版模式（自己的改動存在這台手機）
   位置用位移（dx、dy）和縮放（s）表示，原本的排法（flex）不動，改壞了按重設就回來 */
'use strict';
// 正式版的位移（匯出的文字貼回來改這裡）：{ 畫面: { 零件: { dx, dy, s } } }
const SCREEN_LAYOUT = { home: {} };
// 每個畫面有哪些零件可以動
const SCREEN_LAYOUT_PARTS = {
  home: {
    screen: 'homeScreen',
    parts: { title: '.home-title', best: '.home-tiles .tile:nth-child(1)', shards: '.home-tiles .tile:nth-child(2)', cont: '#btnContinue', start: '#btnStart', talent: '#btnUpg', endless: '#btnEndless', skin: '#btnSkin', noads: '#btnNoAds', settings: '#btnSettings', login: '#btnLogin' },
  },
};
const screenLayout = (() => {
  const KEY = 'phk-slayout-v1';
  let mine = {};
  try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { mine = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) { /* 無 */ } };
  const testOn = () => document.body.classList.contains('test-on');
  const posOf = (scr, k) => (testOn() && mine[scr] && mine[scr][k]) || (SCREEN_LAYOUT[scr] && SCREEN_LAYOUT[scr][k]) || { dx: 0, dy: 0, s: 1 };
  const els = {};
  function apply(scr) {
    const P = SCREEN_LAYOUT_PARTS[scr], root = document.getElementById(P.screen);
    if (!root) return;
    els[scr] = {};
    for (const [k, sel] of Object.entries(P.parts)) {
      const el = root.querySelector(sel);
      if (!el) continue;
      els[scr][k] = el; el.dataset.slay = k;
      const p = posOf(scr, k);
      el.style.transform = p.dx || p.dy || p.s !== 1 ? `translate(${p.dx}px, ${p.dy}px) scale(${p.s})` : '';
    }
  }
  let cur = null, bar = null;
  const ptrs = new Map();
  let act = null;
  function stagePt(ev) { return typeof toStage === 'function' ? toStage(ev.clientX, ev.clientY) : { x: ev.clientX, y: ev.clientY }; }
  function snap() {
    const pts = [...ptrs.values()], p = posOf(cur, act.k);
    act.b = { ...p };
    act.m0 = pts.length >= 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : { ...pts[0] };
    act.d0 = pts.length >= 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1 : null;
  }
  function down(ev) {
    if (!cur || ev.target.closest('.slay-bar') || ev.target.closest('.slay-toggle')) return;
    ev.preventDefault(); ev.stopPropagation();
    if (!act) {
      const el = ev.target.closest('[data-slay]');
      if (!el) return;
      act = { k: el.dataset.slay, el }; el.classList.add('slay-grab');
    }
    ptrs.set(ev.pointerId, stagePt(ev)); snap();
  }
  function move(ev) {
    if (!cur || !act || !ptrs.has(ev.pointerId)) return;
    ev.preventDefault();
    ptrs.set(ev.pointerId, stagePt(ev));
    const pts = [...ptrs.values()], b = act.b, p = { ...b };
    if (pts.length >= 2 && act.d0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), m = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      p.s = Math.round(Math.max(0.4, Math.min(2.5, b.s * d / act.d0)) * 100) / 100;
      p.dx = b.dx + m.x - act.m0.x; p.dy = b.dy + m.y - act.m0.y;
    } else { p.dx = b.dx + pts[0].x - act.m0.x; p.dy = b.dy + pts[0].y - act.m0.y; }
    p.dx = Math.round(p.dx); p.dy = Math.round(p.dy);
    (mine[cur] = mine[cur] || {})[act.k] = p;
    apply(cur);
  }
  function up(ev) {
    if (!ptrs.has(ev.pointerId)) return;
    ptrs.delete(ev.pointerId);
    if (!act) return;
    if (!ptrs.size) { act.el.classList.remove('slay-grab'); act = null; save(); } else snap();
  }
  function exportText(scr) {
    const out = {};
    for (const k of Object.keys(SCREEN_LAYOUT_PARTS[scr].parts)) { const p = posOf(scr, k); if (p.dx || p.dy || p.s !== 1) out[k] = p; }
    return `金字塔駭客排版-${scr} ${JSON.stringify(out)}`;
  }
  function setOn(scr) {
    const root = cur && document.getElementById(SCREEN_LAYOUT_PARTS[cur].screen);
    if (root) { root.classList.remove('slay-on'); root.removeEventListener('pointerdown', down, true); }
    if (bar) { bar.remove(); bar = null; }
    cur = scr;
    document.body.classList.toggle('slay-open', !!scr);
    if (!scr) return;
    const r = document.getElementById(SCREEN_LAYOUT_PARTS[scr].screen);
    r.classList.add('slay-on'); r.addEventListener('pointerdown', down, true);
    bar = document.createElement('div'); bar.className = 'slay-bar';
    bar.innerHTML = `<div class="slay-row"><b>排版模式</b><small>一指拖、兩指縮放</small><button type="button" data-a="exp">匯出</button><button type="button" data-a="reset">重設</button><button type="button" data-a="done" class="slay-done">完成</button></div><div class="slay-exp hidden"><textarea readonly></textarea><small class="slay-msg"></small></div>`;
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
    apply(scr);
  }
  return { apply, setOn, exportText, get cur() { return cur; } };
})();
// 測試模式開關時重排（關掉測試模式就回到正式版的位置）
function onTestChange() { if (typeof screenLayout !== 'undefined') for (const s of Object.keys(SCREEN_LAYOUT_PARTS)) screenLayout.apply(s); }
