// 《金字塔駭客》排版模式：每個小零件（按鈕、數字、商店卡片、戰場、背包）都能單獨拖位置、兩指縮放；輸出參數、重設
'use strict';

(function () {
  const KEY = 'phk-layout-v2';
  // 正式版面（董事長輸出的參數貼回來後，改這裡）。w、h 是零件本身的大小（不存，只看這裡）
  const BASE = {
    wave:   { x: 44, y: 7, w: 86, h: 30 }, // 工單18：左上角讓給返回鍵；工單56 B4：地點名兩行，寬一點
    life:   { x: 130, y: 7, w: 54, h: 30 },
    gold:   { x: 184, y: 7, w: 70, h: 30 },
    shards: { x: 258, y: 7, w: 62, h: 30 },
    odds:   { x: 349, y: 597, w: 24, h: 24 }, // 工單16：圓形金色小問號，掛在商店右上角（最右邊那張卡的右上角）
    wcap:   { x: 322, y: 7, w: 64, h: 30 },  // 工單14 追加：武器數量／上限
    field:  { x: 0, y: 44, w: 390, h: 210 },
    speed:  { x: 306, y: 52, w: 76, h: 36 },
    dmg:    { x: 306, y: 92, w: 76, h: 28 },   // 工單20：輸出統計按鈕（商店、戰鬥中都在）
    hotkeys: { x: 98, y: 92, w: 204, h: 44 }, // 工單20：三個按鍵（只在戰鬥中出現）
    sync:   { x: 4, y: 48, w: 46, h: 22 },    // 工單22：同頻欄（戰場左上，收起來一色一顆小圖示往下排）
    pack:   { x: 0, y: 254, w: 390, h: PACK_H }, // 工單39：背包畫布高一點（上面多一排暫放）
    rotate: { x: 10, y: 538, w: 64, h: 46 },
    sell:   { x: 80, y: 538, w: 64, h: 46 },
    merge:  { x: 150, y: 538, w: 76, h: 46 },
    tidy:   { x: 232, y: 538, w: 64, h: 46 },  // 工單17：整理背包（整理完變「復原」，可以還原一次）
    go:     { x: 302, y: 538, w: 78, h: 46 },
    reroll: { x: 100, y: 682, w: 276, h: 42 },
    lockleft: { x: 14, y: 682, w: 80, h: 42 }, // 工單17：商店鎖定還剩幾次（刷新按鈕左邊）
    console: { x: 0, y: 254, w: 390, h: 478 }, // 工單35：下方控制台底圖（皮膚，看 art.js CONSOLE_SKINS），鋪滿下半部
  };
  // 工單35：有控制台皮膚時，按鈕、商店照底圖上的位置排：右側一直排（旋轉、出售、AI合成、整理、開戰），商店卡片在下方那塊，刷新／鎖定在最下面
  const SHOP_ROW = { dy: -10, h: 34, cardCut: 10 }; // 工單36：鎖定刷新那排（離商店區底多少、多高）、商店卡片少多高
  const SK = typeof consoleSkin === 'function' ? consoleSkin() : null;
  const CON = BASE.console;
  const area = f => ({ x: CON.x + f[0] * CON.w, y: CON.y + f[1] * CON.h, w: (f[2] - f[0]) * CON.w, h: (f[3] - f[1]) * CON.h });
  let KEYS = null; // 工單39：打仗時 Ctrl+C／Ctrl+Z／Backspace／統計 四顆鍵放在右側按鈕區（跟旋轉、出售同一塊）
  if (SK) {
    const S = area(SK.side), pad = 4, gap = 7, bh = 40;
    const bx = S.x + pad, bw = S.w - pad * 2;
    ['rotate', 'sell', 'merge', 'tidy'].forEach((k, i) => { BASE[k] = { x: bx, y: S.y + pad + i * (bh + gap), w: bw, h: bh }; });
    const gy = S.y + pad + 4 * (bh + gap);
    BASE.go = { x: bx, y: gy, w: bw, h: S.y + S.h - pad - gy };
    const kg = 7, kh = (S.h - pad * 2 - kg * 3) / 4;
    KEYS = { x: bx, y: S.y + pad, w: bw, kh, gap: kg };
    const B = area(SK.bottom), by = B.y + B.h + SHOP_ROW.dy; // 工單36：鎖定／刷新那排往上移，不壓到主機圖下面那條青色框線（商店卡片矮一點讓位）
    BASE.lockleft = { x: B.x, y: by, w: 80, h: SHOP_ROW.h };
    BASE.reroll = { x: B.x + 86, y: by, w: B.w - 86, h: SHOP_ROW.h };
    BASE.odds = { x: B.x + B.w - 26, y: B.y - 8, w: 24, h: 24 };
  }
  // 商店卡片：預設照商店有幾格平均排一列
  function cardBase(i) {
    const n = (window.PHK && PHK.G && PHK.G.slots) || 3;
    if (SK) { const B = area(SK.bottom), pad = 4, gap = 6, w = (B.w - pad * 2 - gap * (n - 1)) / n; return { x: B.x + pad + i * (w + gap), y: B.y + pad, w, h: B.h - pad * 2 - SHOP_ROW.cardCut }; }
    const gap = 8, w = (362 - gap * (n - 1)) / n;
    return { x: 14 + i * (w + gap), y: 592, w, h: 84 };
  }
  // 工單35：背包縮放後放進控制台的格子區正中間（格子不能壓到外框）；box＝可以放的範圍
  // 工單52 A2：left＝靠左貼齊（不置中）、top＝靠上（往上吃掉空白）
  function packFit(box, left, top, grow) {
    const b = window.PHK && PHK.packBox ? PHK.packBox() : { l: 0, r: 390, t: 0, b: 280 };
    const s = Math.min(grow ? 9 : 1, box.w / (b.r - b.l), box.h / (b.b - b.t));
    if (grow && PHK.setPackExtra) PHK.setPackExtra(box.w / s - (b.r - b.l), box.h / s - (b.b - b.t)); // 工單53 B1：另一邊空的用電路板填滿金框
    const fx = left ? 0 : (box.w - (b.r - b.l) * s) / 2, fy = top ? 0 : (box.h - (b.b - b.t) * s) / 2;
    return { x: box.x + fx - b.l * s, y: box.y + fy - b.t * s, s, w: PACK_W, h: PACK_H };
  }
  // 工單52 A2：背包區（暫存 2×7＋主背包）放大到填滿：左邊貼齊畫面、往上吃到控制台頂條下面、往右到按鈕欄、往下到商店卡上面
  // 工單53 B1：背包嵌在控制台金屬框裡面（A148 金色內框，量出來的比例：左 20、上 52、右 296、下 333，控制台 390×478）
  const PACK_IN = [20 / 390, 52 / 478, 296 / 390, 333 / 478];
  function packGridBox() {
    const x = CON.x + CON.w * PACK_IN[0], y = CON.y + CON.h * PACK_IN[1];
    return { x, y, w: CON.x + CON.w * PACK_IN[2] - x, h: CON.y + CON.h * PACK_IN[3] - y };
  }
  function base(k) {
    if (k.startsWith('card')) return cardBase(Number(k.slice(4)));
    if (k === 'pack' && SK) return packFit(packGridBox(), true, true, true);
    if (k === 'hotkeys' && KEYS) return { x: KEYS.x, y: KEYS.y, w: KEYS.w, h: KEYS.kh * 3 + KEYS.gap * 2 }; // 工單53 F5：三顆鍵的原位＝右側按鈕欄（不是戰場上方）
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
    return { x: o ? o.x : b.x, y: o ? o.y : b.y, s: o ? o.s : b.s || 1, w: b.w, h: b.h };
  }

  // 戰鬥中（fk 從 0 到 1）：戰場往下長高、背包往下移；商店卡片、刷新、旋轉／出售／AI合成／開戰往下滑出去
  const GROW = FIELD_GROW; // 工單52 B1：150（開戰時戰場長高、控制台往下縮）
  const HIDE_IN_FIGHT = k => k.startsWith('card') || ['reroll', 'rotate', 'sell', 'merge', 'tidy', 'go', 'odds', 'lockleft'].includes(k);
  // 工單25（pick6 戰鬥時版面 B）：打仗時背包縮小靠左（只能看）；Ctrl+C／Ctrl+Z／Backspace／統計四顆大按鍵直排在右邊（右手單手好按）
  // 買東西時背包回正常大小、按鍵收起來（統計回到右上角）
  const FIGHT_B = { packL: 6, packW: 248, keyX: 262, keyY: 454, keyW: 122, keyH: 54, gap: 8 };
  const mix = (a, b, k) => a + (b - a) * k;
  function apply() {
    const fk = (layoutOn() ? 0 : window.PHK_FK) || 0;
    document.body.classList.toggle('fight-b', fk > 0.5 && !layoutOn());
    for (const [k, el] of Object.entries(parts)) {
      const p = pos(k);
      let x = p.x, y = p.y, w = p.w, h = p.h, op = '', s = p.s;
      if (fk > 0) {
        const F = FIGHT_B;
        if (k === 'field') h = p.h + GROW * fk;
        else if (k === 'console') y = p.y + GROW * fk; // 工單35：控制台跟著背包往下移
        else if (k === 'pack' && SK) { y = p.y + (GROW - (PHK.packResShift ? PHK.packResShift() : 0) * s) * fk; } // 工單52 B1：跟著控制台往下；暫存區收起來，主背包往上補到暫存區的位置
        else if (k === 'pack') {
          y = p.y + GROW * fk;
          const box = window.PHK && PHK.packBox ? PHK.packBox() : { l: 0, r: 390 };
          const sb = Math.min(1, F.packW / Math.max(1, box.r - box.l));
          s = mix(p.s, sb, fk); x = mix(p.x, F.packL - box.l * sb, fk);
        } else if (k === 'hotkeys' && KEYS) { x = p.x; y = p.y + GROW * fk; w = KEYS.w; h = KEYS.kh * 3 + KEYS.gap * 2; s = 1; }
        else if (k === 'dmg' && KEYS) { x = mix(p.x, KEYS.x, fk); y = mix(p.y, KEYS.y + GROW + 3 * (KEYS.kh + KEYS.gap), fk); w = mix(p.w, KEYS.w, fk); h = mix(p.h, KEYS.kh, fk); }
        else if (k === 'hotkeys') { x = F.keyX; y = F.keyY; w = F.keyW; h = F.keyH * 3 + F.gap * 2; s = 1; }
        else if (k === 'dmg') { x = mix(p.x, F.keyX, fk); y = mix(p.y, F.keyY + 3 * (F.keyH + F.gap), fk); w = mix(p.w, F.keyW, fk); h = mix(p.h, F.keyH, fk); }
        else if (HIDE_IN_FIGHT(k)) { if (!SK) y = p.y + 230 * fk; op = String(Math.max(0, 1 - fk * 1.6)); } // 工單39：有控制台皮膚時原地淡掉，不往下滑
      }
      if (k === 'hotkeys' && !layoutOn()) op = String(Math.min(1, fk * 1.6)); // 工單20：三個按鍵只在戰鬥中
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
  function exit() { if (on) setOn(false); } // 工單53 F5：按開戰時先自動退出排版模式（不然遊戲停著、卡在「戰鬥中」）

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
    if (typeof renderUI === 'function') renderUI();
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

  if (SK && typeof applyConsoleSkin === 'function') applyConsoleSkin(parts.console);
  apply();
  window.PHK_LAYOUT = { setOn, exit, exportText, apply, get L() { return L; } };
  if (window.G || (window.PHK && PHK.G)) renderUI(); // 卡片寬度定了之後重畫一次
})();
