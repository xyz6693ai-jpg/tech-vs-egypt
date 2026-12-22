// 《金字塔駭客》排版模式：每個小零件（按鈕、數字、商店卡片、戰場、背包）都能單獨拖位置、兩指縮放；輸出參數、重設
'use strict';

(function () {
  const KEY = 'phk-layout-v3'; // 工單59：版面整個重排（鋪滿手機），舊的排版存檔不用了
  // 工單59 A1～A4：整支手機鋪滿。內容照 390 寬排在中間（OX＝左右多出來的一半）；ST／SB＝上下安全區（瀏海、底部橫條）
  // 控制台從戰場下面一路鋪到畫面最底；鎖定／刷新那排貼著控制台底邊；背包等比例放大到剛好塞滿金框的寬
  const CN = {
    top: 46,          // 控制台頂條（A148 上緣切下來，金字塔在中間）
    edge: 17,         // 左右銀邊
    frameX: 15, frameW: 297, pad: 2, // 金框（背包在裡面，左右各留 2）；工單63 C5：283 → 297（格子放大約 1.07 倍）
    sideX: 314, sideW: 57, btnGap: 7, btnMax: 52, // 右側按鈕欄；工單63 C5：301／70 → 314／57
    bandGap: 5, bandH: 70, cardCut: 2, // 商店卡片那塊（工單63：縫 8 → 5，格子放大後戰場高度不變）
    rowGap: 4, rowH: 36, rowPad: 4,   // 鎖定／刷新那排（工單63：縫 6 → 4）
    botMin: 8,        // 底下沒有安全區時，最底至少留多少
    keyGap: 7,        // 打仗時四顆鍵的間隔
  };
  const BASE = {
    // 工單63 A1：頂欄換 A170-01，三個框照這幾個零件的位置畫（地點波數／血＋算力／晶片），字往下 2～3 點放進框的正中間
    wave:   { x: 48, y: 7, w: 101, h: 36 }, // 工單59 B1：武器標籤搬走，頂欄字放大
    life:   { x: 163, y: 10, w: 56, h: 30 },
    gold:   { x: 221, y: 10, w: 76, h: 30 },
    shards: { x: 311, y: 10, w: 56, h: 30 },
    speed:  { x: 306, y: 52, w: 76, h: 36 },
    dmg:    { x: 306, y: 92, w: 76, h: 28 },
    sync:   { x: 4, y: 52, w: 46, h: 22 }, // 工單63：頂欄變高到 50，往下 4
  };
  const TOP_PARTS = ['wave', 'life', 'gold', 'shards', 'speed', 'dmg', 'sync'];
  const mix = (a, b, k) => a + (b - a) * k;
  const pb = () => (window.PHK && PHK.packBox ? PHK.packBox() : { l: 0, r: 390, t: 0, b: 280 });
  const shift = () => (window.PHK && PHK.packResShift ? PHK.packResShift() : 0);
  // 底下要留多高（安全區＋一點）
  const botH = () => Math.max(SAFE.b, CN.botMin) + 4;
  // 背包縮放、金框多高（只看背包大小，不看畫面）
  function packMetrics() {
    const b = pb(), sh = shift();
    const s = (CN.frameW - CN.pad * 2) / (b.r - b.l);
    const shopH = (b.b - b.t) * s, mainH = (b.b - b.t - sh) * s;
    const colH = 4 * (40 + CN.btnGap) + 50 + CN.pad * 2; // 右側五顆鍵最少要這麼高
    const frameS = Math.max(shopH + CN.pad * 2, colH);
    const frameF = Math.max(mainH + CN.pad * 2, 4 * 40 + 3 * CN.keyGap + CN.pad * 2);
    return { b, sh, s, shopH, mainH, frameS, frameF, sig: [b.l, b.r, b.t, b.b, sh].map(v => Math.round(v)).join(',') };
  }
  // 商店時控制台多高（不含最底的安全區）
  function conShopH(m) { return CN.top + m.frameS + CN.bandGap + CN.bandH + CN.rowGap + CN.rowH + CN.rowPad; }
  function needH() { const m = packMetrics(); return 44 + FIELD_H0 + conShopH(m) + CN.botMin + 4; }
  let GEO = null;
  function geo() {
    const m = packMetrics(), W = STAGE_W, H = STAGE_H, OX = STAGE_OX, ST = SAFE.t;
    const bot = botH();
    const conY = Math.max(ST + 44 + FIELD_H0, H - bot - conShopH(m));
    const conYF = Math.max(conY, H - bot - CN.top - m.frameF - CN.rowPad);
    FIELD_EXTRA = conY - (ST + 44) - FIELD_H0;
    FIELD_GROW_NOW = conYF - conY;
    FIELD_HMAX = FIELD_H0 + FIELD_EXTRA + FIELD_GROW_NOW;
    const frameYS = conY + CN.top, frameYF = conYF + CN.top;
    const bandY = frameYS + m.frameS + CN.bandGap;
    const rowY = H - bot - CN.rowPad - CN.rowH;
    GEO = { m, W, H, OX, ST, bot, conY, conYF, frameYS, frameYF, bandY, rowY, sig: m.sig };
    return GEO;
  }
  // 右側按鈕欄（商店）：旋轉、出售、AI合成、整理、開戰
  function sideBtns(G0) {
    const avail = G0.m.frameS - CN.pad * 2, bh = Math.min(CN.btnMax, (avail - 4 * CN.btnGap) / 5.4);
    const goH = Math.min(avail - 4 * (bh + CN.btnGap), bh * 1.7);
    const tot = 4 * (bh + CN.btnGap) + goH, y0 = G0.frameYS + CN.pad + (avail - tot) / 2;
    const x = G0.OX + CN.sideX + 3, w = CN.sideW - 6, out = {};
    ['rotate', 'sell', 'merge', 'tidy'].forEach((k, i) => { out[k] = { x, y: y0 + i * (bh + CN.btnGap), w, h: bh }; });
    out.go = { x, y: y0 + 4 * (bh + CN.btnGap), w, h: goH };
    return out;
  }
  function keyBox(G0) { // 打仗時三顆鍵（Ctrl+C／Ctrl+Z／統計）在右側欄；工單70 #23：拿掉 Backspace，三顆平均放大
    const avail = G0.m.frameF - CN.pad * 2, kh = (avail - 2 * CN.keyGap) / 3;
    return { x: G0.OX + CN.sideX + 3, y: G0.frameYF + CN.pad, w: CN.sideW - 6, kh, gap: CN.keyGap };
  }
  let cardN = null; // 工單68 #1：卡片最後一次照幾格排的（renderUI 對不上就重排）
  function cardBase(i) {
    const n = (window.PHK && PHK.G && PHK.G.slots) || 3, G0 = GEO;
    cardN = n;
    const x0 = G0.OX + CN.edge + 4, bw = 390 - (CN.edge + 4) * 2, gap = 6, w = (bw - gap * (n - 1)) / n;
    return { x: x0 + i * (w + gap), y: G0.bandY + 3, w, h: CN.bandH - 6 - CN.cardCut };
  }
  function base(k) {
    const G0 = GEO || geo(), OX = G0.OX, ST = G0.ST;
    if (k.startsWith('card')) return cardBase(Number(k.slice(4)));
    if (BASE[k]) { const b = BASE[k]; return { x: b.x + OX, y: b.y + ST, w: b.w, h: b.h }; }
    const sb = sideBtns(G0);
    if (sb[k]) return sb[k];
    const x0 = OX + CN.edge + 4, bw = 390 - (CN.edge + 4) * 2;
    switch (k) {
      case 'field': return { x: OX, y: ST + 44, w: 390, h: FIELD_H0 + FIELD_EXTRA };
      case 'console': return { x: 0, y: G0.conY, w: G0.W, h: G0.H - G0.conY };
      case 'pack': { const m = G0.m; return { x: OX + CN.frameX + CN.pad - m.b.l * m.s, y: G0.frameYS + CN.pad - m.b.t * m.s, w: PACK_W, h: PACK_H, s: m.s }; }
      case 'lockleft': return { x: x0, y: G0.rowY, w: 80, h: CN.rowH };
      case 'reroll': return { x: x0 + 86, y: G0.rowY, w: bw - 86 - 32, h: CN.rowH }; // 工單62：右邊讓 32 給「?」
      case 'odds': return { x: x0 + bw - 27, y: G0.rowY + (CN.rowH - 26) / 2, w: 26, h: 26 }; // 工單62 小修①：「?」從商店第 5 張卡右上角搬到刷新鈕右邊
      case 'wcap': return { x: OX + CN.frameX + 4, y: G0.frameYS - 25, w: 128, h: 24 }; // 工單59 B3：背包金框左上
      case 'hotkeys': { const kb = keyBox(G0); return { x: kb.x, y: kb.y, w: kb.w, h: kb.kh * 2 + kb.gap }; }
    }
    return { x: 0, y: 0, w: 10, h: 10 };
  }

  const parts = {};
  document.querySelectorAll('.part').forEach(el => { if (el.dataset.part !== 'sync') parts[el.dataset.part] = el; }); // 工單60 E2：同頻（舊的同頻小標，已經不用）不列進排版工具；同頻燈固定在控制台頂條上，不能拖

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

  // ---- 控制台底圖（工單59：程式畫，跟著畫面大小伸縮；頂條、銀邊、底條從 A148 切） ----
  const conCv = document.createElement('canvas');
  conCv.className = 'con-cv';
  if (parts.console) parts.console.appendChild(conCv);
  const SKF = typeof consoleSkin === 'function' ? consoleSkin() : null;
  const skImg = new Image();
  let conKey = '';
  if (SKF) { skImg.onload = () => { conKey = ''; apply(); }; skImg.src = `img/${SKF.file}?v=${typeof ART_V !== 'undefined' ? ART_V : ''}`; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // 橫向三段：左角、中間那塊（置中）、右角；中間空的用旁邊一條拉長補
  function band3(c, im, sy, sh, dy, dh, W, l, m0, m1) {
    const k = 0.5, lw = l * k, mw = (m1 - m0) * k, rw = (780 - m1) * k, mx = (W - mw) / 2;
    c.drawImage(im, 0, sy, l, sh, 0, dy, lw, dh);
    c.drawImage(im, 780 - (780 - m1), sy, 780 - m1, sh, W - rw, dy, rw, dh);
    if (mx > lw) c.drawImage(im, l - 8, sy, 8, sh, lw - 0.5, dy, mx - lw + 1, dh);
    if (W - rw > mx + mw) c.drawImage(im, m1, sy, 8, sh, mx + mw - 0.5, dy, W - rw - mx - mw + 1, dh);
    c.drawImage(im, m0, sy, m1 - m0, sh, mx, dy, mw, dh);
  }
  function drawConsole(fk, conY) {
    const G0 = GEO, w = G0.W, h = G0.H - conY;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
    const fh = mix(G0.m.frameS, G0.m.frameF, fk), bandA = Math.max(0, 1 - fk * 1.6);
    const key = [w, h, fh, bandA, dpr, skImg.complete && skImg.naturalWidth].map(v => Math.round(Number(v) * 10)).join(',');
    if (key === conKey) return;
    conKey = key;
    conCv.width = Math.round(w * dpr); conCv.height = Math.round(h * dpr);
    conCv.style.width = `${w}px`; conCv.style.height = `${h}px`;
    const c = conCv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b2a44'); g.addColorStop(1, '#111b2e');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const im = skImg.complete && skImg.naturalWidth ? skImg : null, OX = G0.OX, E = CN.edge;
    const bb = G0.bot;
    if (im) {
      // 左右銀邊（A148 左右邊緣，直向拉長）
      c.drawImage(im, 0, 110, 36, 740, 0, CN.top - 4, 18, Math.max(1, h - CN.top - bb + 6));
      c.drawImage(im, 744, 110, 36, 740, w - 18, CN.top - 4, 18, Math.max(1, h - CN.top - bb + 6));
      band3(c, im, 0, 92, 0, CN.top, w, 300, 300, 480); // 頂條（金字塔在中間）
      // 工單60 E2：頂條右邊底圖上原本畫的綠黃紅三顆燈，用控制台的底色蓋掉（同頻燈另外疊在同一個位置）
      if (typeof SYNC_LIGHT !== 'undefined') for (const sx of SYNC_LIGHT.sx) {
        const cx = w - (780 - sx) * 0.5, cy = SYNC_LIGHT.sy * CN.top / 92, r = SYNC_LIGHT.cover;
        const gg = c.createRadialGradient(cx, cy, 0, cx, cy, r); gg.addColorStop(0, '#2b3e59'); gg.addColorStop(0.8, '#26384f'); gg.addColorStop(1, 'rgba(38,56,79,0)');
        c.fillStyle = gg; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
      }
      if (bb >= 22) band3(c, im, 872, 103, h - bb, bb, w, 230, 230, 550); // 底條（有安全區時，有通風口那塊）
      else band3(c, im, 940, 35, h - bb, bb, w, 230, 230, 550);
    }
    // 金框（背包）
    const fx = OX + CN.frameX, fy = CN.top;
    rr(c, fx, fy, CN.frameW, fh, 9); c.fillStyle = '#0f1c30'; c.fill();
    c.lineWidth = 3.5; c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke();
    c.lineWidth = 2; c.strokeStyle = SKF ? SKF.cellEdge : '#F8BE33'; c.stroke();
    // 右側按鈕欄底
    rr(c, OX + CN.sideX, fy, CN.sideW, fh, 7); c.fillStyle = '#1f2e4a'; c.fill();
    c.lineWidth = 1; c.strokeStyle = 'rgba(74,240,255,.22)'; c.stroke();
    // 商店卡片那塊
    if (bandA > 0) {
      c.globalAlpha = bandA;
      const by = G0.bandY - conY;
      rr(c, OX + E + 2, by, 390 - (E + 2) * 2, CN.bandH, 8); c.fillStyle = '#1a2944'; c.fill();
      c.lineWidth = 1; c.strokeStyle = 'rgba(74,240,255,.18)'; c.stroke();
      c.globalAlpha = 1;
    }
  }

  // 戰鬥中（fk 從 0 到 1）：控制台往下縮到只包住背包＋四顆鍵，多出來的高度給戰場；商店卡片、刷新、旋轉／出售／AI合成／開戰原地淡掉
  const HIDE_IN_FIGHT = k => k.startsWith('card') || ['reroll', 'rotate', 'sell', 'merge', 'tidy', 'go', 'odds', 'lockleft', 'wcap'].includes(k);
  let applying = false, lastFk = -1;
  function apply() {
    if (!GEO || applying) return;
    if (packMetrics().sig !== GEO.sig && typeof fitStage === 'function') { applying = true; try { fitStage(); } finally { applying = false; } } // 背包大小變了（暫存區解鎖、列數）→ 整個重算
    // 工單70 #1：以前重算完就 return，fitStage 裡那次 apply 又被 applying 擋掉 → 這一格零件沒擺；剛好是戰鬥→商店最後一格時，
    //  Ctrl+C／Ctrl+Z／Backspace 三顆鍵停在半透明、疊在 AI合成／整理／開戰上（三根細直條、字擠成一團）。現在重算完接著擺。
    if (!GEO) return;
    const fk = (layoutOn() ? 0 : window.PHK_FK) || 0, G0 = GEO, m = G0.m;
    document.body.classList.toggle('fight-b', fk > 0.5 && !layoutOn());
    if (PHK.setPackExtra) PHK.setPackExtra(0, fk > 0.5 ? 0 : Math.max(0, (m.frameS - CN.pad * 2 - m.shopH) / m.s)); // 金框比背包高時，電路板往下延伸填滿
    const conY = mix(G0.conY, G0.conYF, fk);
    drawConsole(fk, conY);
    const kb = keyBox(G0);
    for (const [k, el] of Object.entries(parts)) {
      const p = pos(k);
      let x = p.x, y = p.y, w = p.w, h = p.h, op = '', s = p.s;
      if (k === 'field') h = FIELD_H0 + FIELD_EXTRA + FIELD_GROW_NOW * fk;
      else if (k === 'console') { y = conY; h = G0.H - conY; }
      if (fk > 0) {
        if (k === 'pack') {
          const yF = G0.frameYF + CN.pad + (m.frameF - CN.pad * 2 - m.mainH) / 2 - (m.b.t + m.sh) * m.s; // 戰鬥中背包在框裡置中
          y = mix(p.y, yF + (p.y - base('pack').y), fk);
        } else if (k === 'hotkeys') { x = kb.x; y = kb.y; w = kb.w; h = kb.kh * 2 + kb.gap; s = 1; }
        else if (k === 'dmg') { x = mix(p.x, kb.x, fk); y = mix(p.y, kb.y + 2 * (kb.kh + kb.gap), fk); w = mix(p.w, kb.w, fk); h = mix(p.h, kb.kh, fk); }
        else if (HIDE_IN_FIGHT(k)) op = String(Math.max(0, 1 - fk * 1.6));
      }
      if (k === 'hotkeys' && !layoutOn()) op = String(Math.min(1, fk * 1.6));
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.opacity = op;
      el.style.visibility = op === '0' ? 'hidden' : '';
      el.style.transform = s === 1 ? '' : `scale(${s})`;
    }
    lastFk = fk;
    drawTopBar();
  }
  // 工單63 A1：頂欄底圖（A170-01）：三個框包住 地點波數／血＋算力／晶片
  let topKey = '';
  function drawTopBar() {
    const cv = $('topBarCv'); if (!cv || !window.TopBar) return;
    const G0 = GEO, ps = ['wave', 'life', 'gold', 'shards'].map(pos);
    const R = p => [p.x, p.x + p.w * (p.s || 1)];
    const [w, l, g, sh] = ps.map(R);
    const panels = [[w[0] - 5, w[1] + 2], [l[0] - 5, g[1] + 3], [sh[0] - 5, sh[1] + 4]].map(q => [q[0], Math.min(G0.W - TOPBAR.cap + 1, q[1])]);
    const key = JSON.stringify([G0.W, G0.ST, panels.map(q => q.map(Math.round)), TopBar.ready(), window.devicePixelRatio, typeof stageK !== 'undefined' ? stageK : 1]);
    if (key === topKey) return;
    topKey = key;
    TopBar.render(cv, G0.W, G0.ST, () => { topKey = ''; return panels; });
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

  if (SKF && typeof applyConsoleSkin === 'function') { applyConsoleSkin(null); }
  window.PHK_LAYOUT = { setOn, exit, exportText, apply, geo, needH, CN, get GEO() { return GEO; }, get L() { return L; }, get cardN() { return cardN; }, get lastFk() { return lastFk; }, base, get fk() { return (layoutOn() ? 0 : window.PHK_FK) || 0; } };
  fitStage(); // 工單59：版面要的高度定了，整個畫面重新算一次（鋪滿手機）
})();
