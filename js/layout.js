// 《金字塔駭客》排版模式：每個小零件（按鈕、數字、商店卡片、戰場、背包）都能單獨拖位置、兩指縮放；輸出參數、重設
'use strict';

(function () {
  const KEY = 'phk-layout-v2';
  // 正式版面（董事長輸出的參數貼回來後，改這裡）。w、h 是零件本身的大小（不存，只看這裡）
  const BASE = {
    wave:   { x: 196, y: 47, w: 94, h: 24 },
    life:   { x: 51, y: 6, w: 66, h: 33 },
    gold:   { x: 120, y: 6, w: 86, h: 33 },
    shards: { x: 209, y: 6, w: 92, h: 33 },
    odds:   { x: 8, y: 681, w: 36, h: 42 },
    wcap:   { x: 304, y: 6, w: 79, h: 33 },
    field:  { x: 0, y: 44, w: 390, h: 210 },
    speed:  { x: 299, y: 47, w: 84, h: 34 },
    dmg:    { x: 306, y: 96, w: 76, h: 34 },
    hotkeys: { x: 98, y: 92, w: 204, h: 44 }, // 工單20：三個按鍵（只在戰鬥中出現）
    sync:   { x: 7, y: 92, w: 48, h: 25 },
    pack:   { x: 0, y: 254, w: 390, h: 280 },
    rotate: { x: 10, y: 538, w: 64, h: 46 },
    sell:   { x: 80, y: 538, w: 64, h: 46 },
    merge:  { x: 150, y: 538, w: 76, h: 46 },
    tidy:   { x: 232, y: 538, w: 64, h: 46 },  // 工單17：整理背包（整理完變「復原」，可以還原一次）
    go:     { x: 302, y: 538, w: 78, h: 46 },
    reroll: { x: 118, y: 681, w: 263, h: 42 },
    lockleft: { x: 49, y: 681, w: 64, h: 42 },
  };
  // 商店卡片：預設照商店有幾格平均排一列
  function cardBase(i) {
    const n = (window.PHK && PHK.G && PHK.G.slots) || 3;
    const gap = 6, w = (372 - gap * (n - 1)) / n;
    return { x: 9 + i * (w + gap), y: 592, w, h: 82 };
  }
  function base(k) {
    if (k.startsWith('card')) return cardBase(Number(k.slice(4)));
    return BASE[k];
  }

  const parts = {};
  document.querySelectorAll('.part').forEach(el => { parts[el.dataset.part] = el; });

  // L 只記玩家動過的零件（沒動過的跟著預設走）
  let L = load();
  let on = false;

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') return s;
    } catch (e) { /* 沒存過 */ }
    return {};
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { /* 存不了就算了 */ } }
  function pos(k) {
    const b = base(k);
    const o = L[k];
    return { x: o ? o.x : b.x, y: o ? o.y : b.y, s: o ? o.s : 1, w: b.w, h: b.h };
  }

  // 戰鬥中（fk 從 0 到 1）：戰場往下長高、背包往下移；商店卡片、刷新、旋轉／出售／AI合成／開戰往下滑出去
  const GROW = 194;
  const HIDE_IN_FIGHT = k => k.startsWith('card') || ['reroll', 'rotate', 'sell', 'merge', 'tidy', 'go', 'odds', 'lockleft'].includes(k);
  // 工單25（pick6 戰鬥時版面 B）：打仗時背包縮小靠左（只能看）；Ctrl+C／Ctrl+Z／Backspace／統計四顆大按鍵直排在右邊（右手單手好按）
  // 買東西時背包回正常大小、按鍵收起來（統計回到右上角）
  const FIGHT_B = { packL: 6, packW: 248, keyX: 263, keyY: 454, keyW: 119, keyH: 54, gap: 8 };
  const mix = (a, b, k) => a + (b - a) * k;
  function apply() {
    const fk = (layoutOn() ? 0 : window.PHK_FK) || 0;
    const air = Visual.air;
    const offset = Math.round(air * .57);
    stageEl.style.setProperty('--deck-y', (254 + offset + GROW * fk) + 'px');
    document.body.classList.toggle('fight-b', fk > 0.5 && !layoutOn());
    for (const [k, el] of Object.entries(parts)) {
      const p = pos(k);
      let x = p.x, y = p.y, w = p.w, h = p.h, op = '', s = p.s;
      if (fk > 0) {
        const F = FIGHT_B;
        if (k === 'field') h = p.h + GROW * fk;
        else if (k === 'pack') {
          y = p.y + GROW * fk;
          const box = window.PHK && PHK.packBox ? PHK.packBox() : { l: 0, r: 390 };
          const sb = Math.min(1, F.packW / Math.max(1, box.r - box.l));
          // 7×7 的背包較高，剩餘敵數不可蓋到格子或同頻列。
          const footY = Math.max(667 + Math.round(air * .68), 454 + offset + Math.ceil(box.b * sb));
          stageEl.style.setProperty('--foot-y', footY + 'px');
          stageEl.classList.toggle('compact-foot', footY + 29 > 697 + air);
          s = mix(p.s, sb, fk); x = mix(p.x, F.packL - box.l * sb, fk);
        } else if (k === 'hotkeys') { x = F.keyX; y = F.keyY; w = F.keyW; h = F.keyH * 3 + F.gap * 2; s = 1; }
        else if (k === 'dmg') { x = mix(p.x, F.keyX, fk); y = mix(p.y, F.keyY + 3 * (F.keyH + F.gap), fk); w = mix(p.w, F.keyW, fk); h = mix(p.h, F.keyH, fk); }
        else if (HIDE_IN_FIGHT(k)) { y = p.y + 230 * fk; op = String(Math.max(0, 1 - fk * 1.6)); }
      }
      if (k === 'hotkeys' && !layoutOn()) op = String(Math.min(1, fk * 1.6)); // 工單20：三個按鍵只在戰鬥中
      // 戰場與格子一起位移，避免改變從背包射出的起點。
      if (k === 'field' || k === 'pack') y += offset;
      else if (['life', 'gold', 'shards', 'wcap'].includes(k)) y += Math.round(air * .10);
      else if (k === 'wave' || k === 'speed') y += Math.round(air * .33);
      else if (k === 'sync') {
        y += offset;
        if (fk > .5) { y = 697 + air; x = 8; }
        else if (!layoutOn()) { y = 220 + offset; x = 86; }
      } else if (k === 'dmg' || k === 'hotkeys') y += offset;
      else if (k.startsWith('card')) y += Math.round(air * .83);
      else if (['odds', 'reroll', 'lockleft'].includes(k)) y += air;
      else if (HIDE_IN_FIGHT(k)) y += Math.round(air * .71);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.opacity = op;
      el.style.visibility = op === '0' ? 'hidden' : '';
      el.style.transform = s === 1 ? '' : `scale(${s})`;
    }
  }
  function layoutOn() { return document.body.classList.contains('layout-on'); }

  function exportText() {
    const out = {};
    for (const k of Object.keys(parts)) {
      const p = pos(k);
      out[k] = { x: Math.round(p.x), y: Math.round(p.y), s: Math.round(p.s * 100) / 100 };
    }
    return `金字塔駭客排版v2 ${JSON.stringify(out)}`;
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
      for (const el of Object.values(parts)) {
        const sh = document.createElement('div');
        sh.className = 'layout-shield';
        el.appendChild(sh);
        shields.push(sh);
      }
    } else {
      while (shields.length) shields.pop().remove();
      save();
      renderUI();
    }
  }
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
    L = {};
    try { localStorage.removeItem(KEY); } catch (e) { /* 無 */ }
    $('exportBox').classList.add('hidden');
    apply();
  });

  // ---- 拖動與兩指縮放（一次動一個零件）----
  const ptrs = new Map();
  let active = null; // { key, el }

  function stagePt(ev) { return toStage(ev.clientX, ev.clientY); }

  function snapshot() {
    const pts = [...ptrs.values()];
    const p = pos(active.key);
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
      const el = ev.target.closest('.part');
      if (!el) return;
      active = { key: el.dataset.part, el };
      el.classList.add('grab');
    }
    ptrs.set(ev.pointerId, stagePt(ev));
    try { stageEl.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ }
    snapshot();
    ev.preventDefault();
    ev.stopPropagation();
  }, true);

  stageEl.addEventListener('pointermove', ev => {
    if (!on || !active || !ptrs.has(ev.pointerId)) return;
    ptrs.set(ev.pointerId, stagePt(ev));
    const pts = [...ptrs.values()];
    const b = active.base;
    const p = { x: b.x, y: b.y, s: b.s };
    if (pts.length >= 2 && active.d0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const m = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const s = Math.max(0.3, Math.min(3, b.s * d / active.d0));
      const r = s / b.s;
      p.s = s;
      p.x = m.x - (active.m0.x - b.x) * r;
      p.y = m.y - (active.m0.y - b.y) * r;
    } else {
      p.x = b.x + (pts[0].x - active.m0.x);
      p.y = b.y + (pts[0].y - active.m0.y);
    }
    L[active.key] = p;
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
  window.PHK_LAYOUT = { setOn, exportText, apply, get L() { return L; } };
  if (window.G || (window.PHK && PHK.G)) renderUI(); // 卡片寬度定了之後重畫一次
})();
