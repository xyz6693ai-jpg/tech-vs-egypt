// 畫面自動檢查（工單69 二，12/19 新規矩；之後每張改畫面的工單都跑這支）
//
// 用法（在專案資料夾）：
//   npm i playwright        （第一次才要；雲端環境已裝好）
//   node tools/uicheck.js [截圖資料夾]
// 會自己開一個小網站讀這個資料夾的遊戲，用無頭瀏覽器在 375×667、390×844、430×932 三種尺寸各開
// 主畫面、商店（另加刷新已開的商店）、背包、戰鬥、打完一波回商店、王、王卡、道具卡、天賦盤、設定 10 個畫面，截圖存到截圖資料夾（預設系統暫存資料夾），
// 自動找下面 8 種問題，最後一行印「畫面自動檢查：N 項」。
//   1. 重疊：兩段字、或字和小圖示疊在一起；字被別的按鈕或字框蓋住
//   2. 超出／被切：字超出自己的框、被外框切掉、跑出畫面
//   3. 字太小：畫出來不到 11px
//   4. 圖太小：卡片裡的圖（畫出來有顏色的範圍）寬、高都不到卡的一半
//   5. 按鈕被蓋：按鈕中間點下去點到的是別的東西
//   6. 按鈕被擠扁／按鈕疊按鈕（工單70）：寬或高不到原本一半；兩顆按鈕疊在一起（戰鬥鍵留在商店鈕上）
//   7. 徽章蓋圖（工單70）：鎖頭、價錢蓋到道具圖；★ 蓋到圖中間
//   8. 王被切（工單70）：王有一部分在戰場外
//   9. 暫存圖太小（工單72 §九）：暫存區裡每件道具，畫出來的圖（扣掉 ★ 牌蓋住的部分）不到「同一件放主背包時佔的格子」一半
// 有問題時 process.exitCode = 1。
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'uicheck'));
const SIZES = [[375, 667], [390, 844], [430, 932]];
const MIN_PX = 11;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
      const p = path.join(ROOT, f);
      if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
      fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

// 進遊戲前的共用存檔：跳過開場、教學、提示泡泡
const BASE = () => {
  localStorage.clear(); META = freshMeta();
  META.cuts = ['intro']; META.tut = 1; META.tutDone = 1; META.tutRelic = 1; META.tutCtrlC = 1; META.tutDeath = 1; META.runs = 2;
  META.login = { day: todayStr(), n: 1, got: true };
  META.hintSeen = { sync: 1, dps: 1, skill: 1, mlink: 1, more: 1, sell: 1, aimerge: 1 };
  META.qteSeen = {}; for (let i = 1; i <= 12; i++) META.qteSeen[i] = 1;
  saveMeta(); $('loginScreen').classList.add('hidden');
  if (typeof G !== 'undefined' && G) G.talLit = null; // 工單72：上一個畫面留下的那一局（暫存開著）不要帶過來
  if (typeof fitStage === 'function') fitStage(); // 工單72：清完存檔，畫面大小重算一次
};
// 一局：3 格商店、背包放幾樣東西
const RUN = () => {
  beginRun(1); G.slots = 3; G.gold = 999;
  G.shop = [{ id: 'jar', tier: 2 }, { id: 'cobra', tier: 3 }, { id: 'mask', tier: 4 }];
  for (const [id, t] of [['drone', 2], ['tesla', 3], ['mortar', 1], ['ankh', 2]]) { const sp = findSpot(id); if (sp) G.items.push(makeItem(id, t, sp.x, sp.y, sp.rot || 0)); }
  renderUI();
};

// 8 個畫面：怎麼開、要檢查哪一塊（root：只看這塊裡面的東西）
const SCREENS = [
  { name: '主畫面', root: '#homeScreen', go: () => { showScreen('homeScreen'); } },
  { name: '商店', root: '#stage', go: () => { showScreen(null); } , run: true },
  { name: '商店刷新已開', root: '#stage', pre: () => { const s = talState(); if (!s.lit.includes('I10')) s.lit.push('I10'); saveMeta(); }, go: () => { showScreen(null); }, run: true },
  { name: '背包', root: '#pPack', go: () => { showScreen(null); }, run: true },
  { name: '戰鬥', root: '#stage', go: () => { showScreen(null); document.querySelectorAll('#bossPreview,#bossTalk,#pickScreen,#tip').forEach(e => e.classList.add('hidden')); startWave(); G.paused = false; }, run: true, wait: 1500, after: () => { G.paused = true; } },
  { name: '打完一波回商店', root: '#stage', go: () => { showScreen(null); document.querySelectorAll('#bossPreview,#bossTalk,#pickScreen,#tip').forEach(e => e.classList.add('hidden')); startWave(); G.paused = false; setTimeout(() => { G.monsters.length = 0; G.spawnQ && (G.spawnQ.length = 0); winWave(); }, 600); }, run: true, wait: 4000, after: () => { document.querySelectorAll('#pickScreen,#tip').forEach(e => e.classList.add('hidden')); } }, // 工單70 #1：戰鬥→商店之後右側按鈕
  { name: '王', root: '#stage', go: () => { showScreen(null); document.querySelectorAll('#bossPreview,#bossTalk,#pickScreen,#tip').forEach(e => e.classList.add('hidden')); G.wave = 5; G.teased = 5; startWave(); G.paused = false; }, run: true, wait: 3500, after: () => { G.paused = true; G.intro = null; } }, // 工單70 #2：王被切
  { name: '王卡', root: '#bossPreview', go: () => { showScreen(null); G.wave = 5; G.teased = 0; bossPreviewCheck(); }, run: true },
  { name: '道具卡', root: '#tip', go: () => { showScreen(null); showShopTip(1, $('card1')); }, run: true },
  { name: '暫存區', root: '#pPack', pre: () => { const s = talState(); if (!s.lit.includes('I09')) s.lit.push('I09'); saveMeta(); }, go: () => { showScreen(null); G.reserve = [makeItem('laser', 2, 0, 0), makeItem('cobra', 3, 2, 0)]; renderUI(); }, run: true }, // 工單72 §九
  { name: '天賦盤', root: '#talentScreen', go: () => { showScreen('talentScreen'); } },
  { name: '設定', root: '#setScreen', go: () => { showScreen('setScreen'); } },
];

// 在頁面裡跑：找 5 種問題（回傳 [{kind, what}]）
function inspect([rootSel, MIN_PX]) {
  const root = document.querySelector(rootSel); if (!root) return [{ kind: '找不到畫面', what: rootSel }];
  const VW = innerWidth, VH = innerHeight, out = [];
  const name = el => { const t = (el.textContent || el.getAttribute('aria-label') || el.alt || '').trim().replace(/\s+/g, ' ').slice(0, 14); return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : ''}${t ? '「' + t + '」' : ''}`; };
  const shown = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 || e.classList.contains('hidden')) return false; } const r = el.getBoundingClientRect(); return r.width > 0.5 && r.height > 0.5; };
  const skip = el => el.closest('[data-uicheck-skip],.dbg,.test-only,#cheatPanel,#bugBtn');
  const hit = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  // 字：每個有字的文字節點，量真正畫出來的範圍
  const texts = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement; if (!el || skip(el) || !shown(el) || el.closest('script,style,option,canvas')) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    const rs = [...rg.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5); if (!rs.length) continue;
    const k = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
    const px = parseFloat(getComputedStyle(el).fontSize) * (isFinite(k) && k > 0 ? k : 1);
    // 字的「墨水範圍」：一行的框比字高（上下留白），只取中間 1 個字高，避免上下兩行字框碰到就算重疊
    const ink = rs.map(r => { const hh = Math.min(r.height, px * 1.0), cy = r.top + r.height / 2; return { left: r.left, right: r.right, width: r.width, top: cy - hh / 2, bottom: cy + hh / 2, height: hh }; });
    texts.push({ el, rs, ink, px });
  }
  // 3. 字太小
  const seenSmall = new Set();
  for (const t of texts) if (t.px < MIN_PX - 0.05 && !seenSmall.has(t.el)) { seenSmall.add(t.el); out.push({ kind: '字太小', what: `${name(t.el)} ${t.px.toFixed(1)}px` }); }
  // 2. 超出／被切
  const clipOf = el => { const a = []; for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (/(hidden|clip|auto|scroll)/.test(cs.overflowX + cs.overflowY)) a.push(e); } return a; };
  for (const t of texts) {
    const r = t.rs.reduce((a, b) => ({ left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) }));
    if (r.left < -1 || r.right > VW + 1 || r.top < -1 || r.bottom > VH + 1) { out.push({ kind: '超出畫面', what: name(t.el) }); continue; }
    const cs = getComputedStyle(t.el);
    if (cs.textOverflow === 'ellipsis' && t.el.scrollWidth > t.el.clientWidth + 1) { out.push({ kind: '字被切（…）', what: name(t.el) }); continue; }
    for (const c of clipOf(t.el)) {
      const cr = c.getBoundingClientRect(), ccs = getComputedStyle(c);
      if (/(auto|scroll)/.test(ccs.overflowY) && c.scrollHeight > c.clientHeight + 1) continue; // 會捲動的框：捲得到就不算
      if (r.left < cr.left - 1 || r.right > cr.right + 1 || r.top < cr.top - 1 || r.bottom > cr.bottom + 1) { out.push({ kind: '字被框切掉', what: `${name(t.el)} 在 ${name(c)}` }); break; }
    }
  }
  // 1. 重疊：字和字（不同元素）、字和小圖示
  const icons = [...root.querySelectorAll('img, svg, .ic, canvas')].filter(e => !skip(e) && shown(e)).map(e => ({ el: e, r: e.getBoundingClientRect() })).filter(o => o.r.width <= 48 && o.r.height <= 48);
  const rel = (a, b) => a === b || a.contains(b) || b.contains(a);
  const pairs = new Set();
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const A = texts[i], B = texts[j]; if (rel(A.el, B.el)) continue;
    for (const a of A.ink) for (const b of B.ink) {
      const ov = hit(a, b), m = Math.min(a.width * a.height, b.width * b.height);
      if (ov > 4 && ov > m * 0.15) { const key = name(A.el) + '|' + name(B.el); if (!pairs.has(key)) { pairs.add(key); out.push({ kind: '字疊字', what: `${name(A.el)} × ${name(B.el)}` }); } }
    }
  }
  for (const t of texts) for (const ic of icons) {
    if (rel(t.el, ic.el) || ic.el.contains(t.el)) continue;
    for (const a of t.ink) { const ov = hit(a, ic.r), m = Math.min(a.width * a.height, ic.r.width * ic.r.height); if (ov > 6 && ov > m * 0.25) { const key = name(t.el) + '|' + name(ic.el); if (!pairs.has(key)) { pairs.add(key); out.push({ kind: '字疊圖示', what: `${name(t.el)} × ${name(ic.el)}` }); } break; } }
  }
  // 1b. 字被別的按鈕／字框蓋住：同一點由上往下看所有元素（不能點的透明特效層自動略過），碰到字自己或包著字的框之前，有別的按鈕／有字的框就算蓋住
  const boxy = e => e && (e.matches('button,[role=button],.btn,.part') || [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()));
  for (const t of texts) {
    let by = null; const own = t.el.closest('button'); const pe0 = t.el.style.pointerEvents; t.el.style.pointerEvents = 'auto'; // 不能點的字（純顯示）也要看得到自己
    for (const r of t.rs) for (const u of [0.15, 0.5, 0.85, -1, -2]) { // -1／-2：左右邊往內 1px（工單69：只壓到最後 2px 也要抓）
      const list = document.elementsFromPoint(u === -1 ? r.left + 1 : u === -2 ? r.right - 1 : r.left + r.width * u, r.top + r.height / 2);
      for (const e of list) {
        if (rel(t.el, e) || e.contains(t.el) || (own && own.contains(e))) break;
        if (!root.contains(e) || skip(e)) continue;
        let x = e; while (x && x !== root && !boxy(x)) x = x.parentElement; // 點到按鈕裡的小圖：算那顆按鈕
        if (x && x !== root && !x.contains(t.el) && !(own && own.contains(x))) { by = x; break; }
      }
    }
    t.el.style.pointerEvents = pe0;
    if (by) out.push({ kind: '字被蓋住', what: `${name(t.el)} 被 ${name(by)} 蓋住` });
  }
  // 4. 卡片裡的圖太小（看畫出來有顏色的範圍）
  for (const card of root.querySelectorAll('.card, .tt-top, .bp-card')) {
    if (skip(card) || !shown(card)) continue;
    const cr = card.getBoundingClientRect();
    for (const im of card.querySelectorAll('canvas, img:not(.ic)')) {
      if (!shown(im) || im.closest('button')) continue;
      const r = im.getBoundingClientRect(); let w = r.width, h = r.height;
      if (im.tagName === 'CANVAS' && im.width && im.height) {
        try { const d = im.getContext('2d').getImageData(0, 0, im.width, im.height).data; let x0 = im.width, x1 = -1, y0 = im.height, y1 = -1;
          for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (d[(y * im.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 < 0) continue; w = (x1 - x0 + 1) * r.width / im.width; h = (y1 - y0 + 1) * r.height / im.height; } catch (e) {}
      } else if (im.tagName === 'IMG' && im.naturalWidth) { const s = Math.min(r.width / im.naturalWidth, r.height / im.naturalHeight); if (getComputedStyle(im).objectFit === 'contain') { w = im.naturalWidth * s; h = im.naturalHeight * s; } }
      if (w < cr.width * 0.5 && h < cr.height * 0.5) out.push({ kind: '圖太小', what: `${name(card)} 裡的圖 ${Math.round(w)}×${Math.round(h)}，卡 ${Math.round(cr.width)}×${Math.round(cr.height)}` });
    }
  }
  // 5. 按鈕被蓋（中間、左右各 1/4 處點下去）
  for (const b of root.querySelectorAll('button, [role=button], .btn')) {
    if (skip(b) || !shown(b) || b.disabled && b.classList.contains('hidden')) continue;
    const r = b.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    const pts = [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5]].map(([u, v]) => [r.left + r.width * u, r.top + r.height * v]).filter(([x, y]) => x >= 0 && y >= 0 && x < VW && y < VH);
    let bad = 0, by = null;
    for (const [x, y] of pts) { const e = document.elementFromPoint(x, y); if (e && !(b === e || b.contains(e) || e.contains(b))) { bad++; by = e; } }
    if (pts.length && bad * 2 > pts.length) out.push({ kind: '按鈕被蓋', what: `${name(b)} 被 ${name(by)} 蓋住` });
  }
  // 6. 按鈕被擠扁（工單70 #2）：排版零件的按鈕畫出來的寬或高不到原本設計的一半；一般按鈕寬不到 20、高不到 16；兩顆按鈕疊在一起
  const L0 = window.PHK_LAYOUT;
  const btns = [...root.querySelectorAll('button, [role=button], .btn, .part.act, #hotkeys .key')].filter(b => !skip(b) && shown(b) && !b.closest('.hidden'));
  for (const b of btns) {
    const r = b.getBoundingClientRect(), part = b.dataset && b.dataset.part, k = typeof stageK !== 'undefined' ? stageK : 1;
    if (part && L0 && L0.base && L0.fk < 0.01) {
      const bs = L0.base(part), want = [bs.w * k, bs.h * k];
      if (r.width < want[0] * 0.5 || r.height < want[1] * 0.5) { out.push({ kind: '按鈕被擠扁', what: `${name(b)} ${Math.round(r.width)}×${Math.round(r.height)}，應該 ${Math.round(want[0])}×${Math.round(want[1])}` }); continue; }
    }
    if ((b.textContent || '').trim() && (r.width < 20 || r.height < 16)) out.push({ kind: '按鈕被擠扁', what: `${name(b)} ${Math.round(r.width)}×${Math.round(r.height)}` });
  }
  const tops = btns.filter(b => !btns.some(o => o !== b && o.contains(b)));
  for (let i = 0; i < tops.length; i++) for (let j = i + 1; j < tops.length; j++) {
    const A = tops[i], B = tops[j]; if (A.contains(B) || B.contains(A) || A.hasAttribute('data-inset') || B.hasAttribute('data-inset')) continue; // data-inset：故意放在別顆按鈕裡面的（免費刷新）
    const a = A.getBoundingClientRect(), b = B.getBoundingClientRect(), ov = hit(a, b), m = Math.min(a.width * a.height, b.width * b.height);
    if (m > 0 && ov > m * 0.3) out.push({ kind: '按鈕疊按鈕', what: `${name(A)} × ${name(B)}` });
  }
  // 7. 徽章蓋圖（工單70 #2）：商店卡、機率表的鎖頭、價錢蓋到道具圖；★ 牌蓋到圖的中間
  for (const cv of root.querySelectorAll('canvas[data-art]')) {
    if (skip(cv) || !shown(cv)) continue;
    const cr = cv.getBoundingClientRect(), sc = cr.width / (parseFloat(cv.style.width) || cr.width);
    const box = s => { const [x, y, w, h] = s.split(',').map(Number); return { left: cr.left + x * sc, top: cr.top + y * sc, right: cr.left + (x + w) * sc, bottom: cr.top + (y + h) * sc, width: w * sc, height: h * sc }; };
    const art = box(cv.dataset.art), host = cv.closest('.card, .odds-cell, [data-badges]') || cv.parentElement;
    for (const bd of host.querySelectorAll('.price, .card-lock, .badge, .odds-lock')) {
      if (!shown(bd)) continue; const r = bd.getBoundingClientRect(), ov = hit(r, art);
      if (ov > 2 && ov > r.width * r.height * 0.15) out.push({ kind: '徽章蓋圖', what: `${name(host)} 的 ${name(bd)} 蓋到圖` });
    }
    if (cv.dataset.star) { const st = box(cv.dataset.star), mid = { left: art.left + art.width * 0.25, right: art.right - art.width * 0.25, top: art.top + art.height * 0.25, bottom: art.bottom - art.height * 0.25 };
      if (hit(st, mid) > st.width * st.height * 0.2) out.push({ kind: '徽章蓋圖', what: `${name(host)} 的 ★ 蓋到圖中間` }); }
  }
  // 8. 王被切（工單70 #2）：戰場上的王整隻要在戰場畫面裡
  if (typeof G !== 'undefined' && G && G.monsters && typeof monsterBox === 'function' && typeof FIELD_W !== 'undefined') {
    for (const m of G.monsters) { if (!MONSTERS[m.type].boss || m.hp <= 0 || !m.introDone) continue;
      const b = monsterBox(m), x0 = m.x - b.dw / 2, x1 = m.x + b.dw / 2;
      if (x0 < -2 || x1 > FIELD_W + 2 || b.top < -2 || b.bottom > FIELD_H + 2) out.push({ kind: '王被切', what: `${MONSTERS[m.type].name} 左${Math.round(x0)} 右${Math.round(x1)} 上${Math.round(b.top)} 下${Math.round(b.bottom)}（戰場 ${FIELD_W}×${Math.round(FIELD_H)}）` }); }
  }
  // 9. 暫存圖太小（工單72 §九）：圖（不透明範圍，扣掉 ★ 牌）面積 < 主背包同一件佔格面積的一半
  if (typeof G !== 'undefined' && G && (G.reserve || []).length && typeof resShown === 'function' && resShown() && root.contains(document.getElementById('packCanvas'))) {
    for (const it of G.reserve) {
      const def = ITEMS[it.id], cells = it.cells || rotCells(def.cells, it.rot || 0), w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1, S = RCELL, K = 2;
      const cv = document.createElement('canvas'); cv.width = Math.ceil(w * S * K); cv.height = Math.ceil(h * S * K);
      const g = cv.getContext('2d'); g.scale(K, K); drawItemArt(g, it, 0, 0, S, true);
      const d = g.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) { out.push({ kind: '暫存圖太小', what: `${def.name} 沒畫出圖` }); continue; }
      const art = { left: x0 / K, right: (x1 + 1) / K, top: y0 / K, bottom: (y1 + 1) / K };
      let tl = cells[0]; for (const p of cells) if (p[1] < tl[1] || (p[1] === tl[1] && p[0] < tl[0])) tl = p;
      const fs = Math.max(8.5, Math.min(15, S * 0.3) * 0.78), bx = tl[0] * S + 3 * 0.78, by = tl[1] * S + 3 * 0.78, star = { left: bx, top: by, right: bx + fs * 2.3, bottom: by + fs * 1.2 };
      const vis = (art.right - art.left) * (art.bottom - art.top) - hit(art, star), need = 0.5 * cells.length * CELL * CELL;
      if (vis < need) out.push({ kind: '暫存圖太小', what: `${def.name} 圖 ${Math.round(vis)}，主背包佔格 ${Math.round(need * 2)}（不到一半）` });
    }
  }
  return out;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(), port = srv.address().port, url = `http://127.0.0.1:${port}/index.html`;
  const opts = process.env.CHROME ? { executablePath: process.env.CHROME } : {};
  const br = await chromium.launch(opts);
  const all = [];
  await Promise.all(SIZES.map(async ([w, h]) => { // 工單75：三種尺寸同時跑（原本一個接一個，要 2 分多鐘）
    const p = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    for (const sc of SCREENS) {
      await p.goto(url); await p.waitForTimeout(1500);
      await p.evaluate(BASE); if (sc.pre) await p.evaluate(sc.pre); if (sc.run) await p.evaluate(RUN); await p.waitForTimeout(300);
      await p.evaluate(sc.go); await p.waitForTimeout(sc.wait || 700);
      if (sc.after) await p.evaluate(sc.after);
      await p.evaluate(() => document.fonts && document.fonts.ready);
      const found = await p.evaluate(inspect, [sc.root, MIN_PX]);
      await p.screenshot({ path: path.join(OUT, `${w}x${h}_${sc.name}.png`) });
      for (const f of found) all.push(`${w}×${h} ${sc.name}｜${f.kind}：${f.what}`);
    }
    for (const e of errs) all.push(`${w}×${h} 頁面錯誤：${e}`);
    await p.close();
  }));
  await br.close(); srv.close();
  const uniq = [...new Set(all)];
  uniq.forEach(s => console.log(s));
  console.log(`截圖：${OUT}`);
  console.log(`畫面自動檢查：${uniq.length} 項`);
  if (uniq.length) process.exitCode = 1;
})();
