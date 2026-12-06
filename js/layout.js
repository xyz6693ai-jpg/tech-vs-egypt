// 《金字塔駭客》排版模式：每一塊可以拖位置、兩指縮放；輸出參數、重設
'use strict';

(function () {
  const KEY = 'phk-layout-v1';
  // 正式版面（董事長輸出的參數貼回來後，改這裡）
  const DEFAULT = {
    stats: { x: 0, y: 0, s: 1 },
    field: { x: 0, y: 44, s: 1 },
    pack: { x: 0, y: 254, s: 1 },
    actions: { x: 0, y: 534, s: 1 },
    shop: { x: 0, y: 588, s: 1 },
  };
  const blocks = {};
  document.querySelectorAll('.block').forEach(el => { blocks[el.dataset.block] = el; });

  let L = load();
  let on = false;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.stats) return Object.assign(clone(DEFAULT), s);
    } catch (e) { /* 沒存過 */ }
    return clone(DEFAULT);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { /* 存不了就算了 */ } }

  function apply() {
    for (const [k, el] of Object.entries(blocks)) {
      const p = L[k];
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      el.style.transform = p.s === 1 ? '' : `scale(${p.s})`;
    }
  }

  function exportText() {
    const out = {};
    for (const k of Object.keys(DEFAULT)) {
      const p = L[k];
      out[k] = { x: Math.round(p.x), y: Math.round(p.y), s: Math.round(p.s * 100) / 100 };
    }
    return `金字塔駭客排版 ${JSON.stringify(out)}`;
  }

  // ---- 開關 ----
  const shields = [];
  function setOn(v) {
    on = v;
    document.body.classList.toggle('layout-on', on);
    $('layoutBar').classList.toggle('hidden', !on);
    $('exportBox').classList.add('hidden');
    G.paused = on;
    hideTip();
    if (on) {
      for (const el of Object.values(blocks)) {
        const sh = document.createElement('div');
        sh.className = 'layout-shield';
        el.appendChild(sh);
        shields.push(sh);
      }
    } else {
      while (shields.length) shields.pop().remove();
      save();
    }
  }
  $('layoutToggle').style.position = 'relative';
  $('layoutToggle').style.zIndex = 12;
  $('layoutToggle').addEventListener('click', () => setOn(!on));

  $('btnExport').addEventListener('click', () => {
    const txt = exportText();
    const box = $('exportBox');
    const ta = $('exportText');
    ta.value = txt;
    box.classList.remove('hidden');
    const done = ok => { $('exportMsg').textContent = ok ? '已複製，貼給 Claude 就好' : '請長按上面文字 → 全選 → 拷貝'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => done(true), () => done(fallbackCopy(ta)));
    } else done(fallbackCopy(ta));
  });
  function fallbackCopy(ta) {
    try { ta.focus(); ta.select(); return document.execCommand('copy'); } catch (e) { return false; }
  }

  $('btnResetLayout').addEventListener('click', () => {
    L = clone(DEFAULT);
    try { localStorage.removeItem(KEY); } catch (e) { /* 無 */ }
    $('exportBox').classList.add('hidden');
    apply();
  });

  // ---- 拖動與兩指縮放 ----
  const ptrs = new Map();
  let active = null; // { key, el, start }

  function stagePt(ev) { return toStage(ev.clientX, ev.clientY); }

  function snapshot() {
    const pts = [...ptrs.values()];
    const p = L[active.key];
    active.base = { x: p.x, y: p.y, s: p.s };
    if (pts.length >= 2) {
      active.d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      active.m0 = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    } else {
      active.m0 = { x: pts[0].x, y: pts[0].y };
      active.d0 = null;
    }
  }

  stageEl.addEventListener('pointerdown', ev => {
    if (!on) return;
    if (ev.target.closest('#layoutBar') || ev.target.closest('#exportBox') || ev.target.closest('#layoutToggle')) return;
    if (!active) {
      const el = ev.target.closest('.block');
      if (!el) return;
      active = { key: el.dataset.block, el };
      el.classList.add('grab');
    }
    ptrs.set(ev.pointerId, stagePt(ev));
    try { stageEl.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ }
    snapshot();
    ev.preventDefault();
  }, true);

  stageEl.addEventListener('pointermove', ev => {
    if (!on || !active || !ptrs.has(ev.pointerId)) return;
    ptrs.set(ev.pointerId, stagePt(ev));
    const pts = [...ptrs.values()];
    const p = L[active.key];
    const b = active.base;
    if (pts.length >= 2 && active.d0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const m = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const s = Math.max(0.4, Math.min(2.5, b.s * d / active.d0));
      const r = s / b.s;
      p.s = s;
      p.x = m.x - (active.m0.x - b.x) * r;
      p.y = m.y - (active.m0.y - b.y) * r;
    } else {
      p.x = b.x + (pts[0].x - active.m0.x);
      p.y = b.y + (pts[0].y - active.m0.y);
    }
    apply();
  });

  function up(ev) {
    if (!ptrs.has(ev.pointerId)) return;
    ptrs.delete(ev.pointerId);
    if (!active) return;
    if (ptrs.size === 0) {
      active.el.classList.remove('grab');
      active = null;
      save();
    } else snapshot();
  }
  stageEl.addEventListener('pointerup', up);
  stageEl.addEventListener('pointercancel', up);

  apply();
  window.PHK_LAYOUT = { setOn, exportText, get L() { return L; } };
})();
