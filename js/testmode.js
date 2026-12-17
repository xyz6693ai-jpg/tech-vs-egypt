/* 工單16：測試模式 —— 一般玩家看不到
   開法：網址加 ?test=1（?test=0 關掉）、首頁右下角版本號連點 5 下（再點 5 下關），或設定後台「測試模式：開」
   工單32：畫面上一顆半透明、可以拖的「回報」圓鈕：點一下 → 暫停、截圖鋪滿 → 紅筆畫圈＋打字 → 分享（合成一張圖）
   測試模式打開時「測試加速」也一起開；左上角顯示每秒畫面數（30 以下變紅）；戰鬥中右下有「跳過」鈕 */
const TEST_MODE = { key: 'phk-test', posKey: 'phk-test-pos2', taps: 5, tapGap: 0.8, fpsLow: 30 };
const testMode = (() => {
  const q = new URLSearchParams(location.search).get('test');
  try { if (q === '1') localStorage.setItem(TEST_MODE.key, '1'); if (q === '0') localStorage.removeItem(TEST_MODE.key); } catch (e) { /* 無 */ }
  let on = false;
  try { on = localStorage.getItem(TEST_MODE.key) === '1'; } catch (e) { /* 無 */ }
  let btn = null;
  const pad = n => String(n).padStart(2, '0');
  function stamp() {
    const d = new Date();
    const w = typeof G !== 'undefined' && G ? G.wave : 0;
    return `test_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}_wave${w}`; // 中文檔名有的瀏覽器會變成 download，用英數
  }
  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // 把圖片、CSS 裡的 url() 換成 data:，才能塞進 SVG 畫成圖
  const dataCache = new Map();
  function toData(url) {
    if (dataCache.has(url)) return dataCache.get(url);
    const p = fetch(url).then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(''); fr.readAsDataURL(b); })).catch(() => '');
    dataCache.set(url, p);
    return p;
  }
  let cssText = null;
  async function pageCss() {
    if (cssText) return cssText;
    const link = document.querySelector('link[rel=stylesheet]');
    let css = await fetch(link.href).then(r => r.text()).catch(() => '');
    const urls = [...new Set([...css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(m => m[2]).filter(u => !u.startsWith('data:')))];
    for (const u of urls) { const d = await toData(new URL(u, link.href).href); if (d) css = css.split(u).join(d); }
    cssText = css;
    return css;
  }
  // 整個畫面（#stage：canvas＋文字按鈕）畫成一張 PNG（工單32：外層用 body＋同樣的 class，戰鬥版面的 CSS 才對得上）；瀏覽器不讓的話，退回只合成 canvas
  // 工單52 B4：戰場常常拍不到（全黑或只有一半）——canvas 轉成圖片塞進 SVG，手機 Safari 常來不及解碼。改成三層合成：
  //   ① 底層 SVG（戰場框、控制台底圖；canvas 不放）→ ② 戰場、背包 canvas 直接畫上去（一定拍得到）→ ③ 上層 SVG（數字、按鈕、商店卡、彈出視窗）→ ④ 特效層 canvas
  const DIRECT = ['fieldCanvas', 'packCanvas'], TOP = ['fxTop', 'qteCanvas'];
  async function inlineBg(root) { // 行內 style 的 background-image（例如控制台底圖）也換成 data:，不然 SVG 裡讀不到
    for (const el of [root, ...root.querySelectorAll('[style]')]) {
      const bg = el.style && el.style.backgroundImage; const m = bg && bg.match(/url\((['"]?)([^'")]+)\1\)/);
      if (m && !m[2].startsWith('data:')) { const d = await toData(new URL(m[2], location.href).href); if (d) el.style.backgroundImage = `url("${d}")`; }
    }
  }
  async function svgLayer(clone, W, H) {
    for (const im of clone.querySelectorAll('img')) { const s = im.getAttribute('src'); if (s && !s.startsWith('data:')) im.src = await toData(new URL(s, location.href).href); }
    await inlineBg(clone);
    clone.querySelectorAll('script').forEach(s => s.remove());
    const css = await pageCss();
    const html = new XMLSerializer().serializeToString(clone);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><body xmlns="http://www.w3.org/1999/xhtml" class="${document.body.className.replace(/\b(rep-open|cheat-open)\b/g, '')}" style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:transparent;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'PingFang TC','Noto Sans TC',sans-serif;"><style>${css.replace(/<\/style/gi, '')}</style>${html}</body></foreignObject></svg>`;
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    try { if (img.decode) await img.decode(); } catch (e) { /* 無 */ }
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); // Safari：等兩幀，SVG 裡的圖才畫得出來
    return img;
  }
  function cloneStage(st, W, H) {
    const clone = st.cloneNode(true);
    clone.style.cssText = `position:relative;left:0;top:0;transform:none;width:${W}px;height:${H}px;`;
    return clone;
  }
  function drawCanvasAt(g, c, sr, sk) {
    if (!c || !c.width || !c.offsetParent || getComputedStyle(c).visibility === 'hidden') return;
    const r = c.getBoundingClientRect(), part = c.closest('.part'), pr = part ? part.getBoundingClientRect() : sr;
    if (part && (part.style.visibility === 'hidden' || part.classList.contains('hidden'))) return;
    const L = Math.max(r.left, pr.left), T = Math.max(r.top, pr.top), R = Math.min(r.right, pr.right), B = Math.min(r.bottom, pr.bottom);
    if (R <= L || B <= T) return;
    g.save(); g.beginPath(); g.rect((L - sr.left) / sk, (T - sr.top) / sk, (R - L) / sk, (B - T) / sk); g.clip();
    g.drawImage(c, (r.left - sr.left) / sk, (r.top - sr.top) / sk, r.width / sk, r.height / sk);
    g.restore();
  }
  async function shot() {
    const st = document.getElementById('stage');
    const W = st.offsetWidth, H = st.offsetHeight, k = 2;
    const out = document.createElement('canvas'); out.width = W * k; out.height = H * k;
    const g = out.getContext('2d'); g.scale(k, k);
    const sr = st.getBoundingClientRect(), sk = sr.width / W || 1;
    g.fillStyle = '#120f1a'; g.fillRect(0, 0, W, H);
    const kids = [...st.children], cut = kids.indexOf(document.getElementById('pPack'));
    try {
      // ① 底層：#pPack（含）以前的零件，canvas 先拿掉
      const A = cloneStage(st, W, H);
      [...A.children].forEach((el, i) => { if (i > cut) el.style.visibility = 'hidden'; });
      A.querySelectorAll('canvas').forEach(c => { c.style.visibility = 'hidden'; });
      g.drawImage(await svgLayer(A, W, H), 0, 0, W, H);
    } catch (e) { /* 底層畫不出來：只剩底色，canvas 照樣直接畫 */ }
    // ② 戰場、背包 canvas 直接畫（不經過 SVG，一定拍得到）
    for (const id of DIRECT) drawCanvasAt(g, document.getElementById(id), sr, sk);
    try {
      // ③ 上層：#pPack 以後的零件（文字、按鈕、商店卡、彈出視窗）；彈出視窗裡的 canvas 轉成圖片放進去
      const B = cloneStage(st, W, H); B.style.background = 'transparent';
      [...B.children].forEach((el, i) => { if (i <= cut) el.style.visibility = 'hidden'; });
      const src = st.querySelectorAll('canvas'), dst = B.querySelectorAll('canvas');
      src.forEach((c, i) => {
        if (DIRECT.includes(c.id) || TOP.includes(c.id)) { dst[i].style.visibility = 'hidden'; return; }
        const im = document.createElement('img'); im.src = c.toDataURL(); im.setAttribute('style', c.getAttribute('style') || ''); im.className = c.className; if (c.id) im.id = c.id; im.width = c.offsetWidth; im.height = c.offsetHeight; dst[i].replaceWith(im);
      });
      g.drawImage(await svgLayer(B, W, H), 0, 0, W, H);
    } catch (e) { /* 上層畫不出來：至少有戰場和背包 */ }
    // ④ 特效層（王招、飄字）
    for (const id of TOP) drawCanvasAt(g, document.getElementById(id), sr, sk);
    return new Promise((res, rej) => out.toBlob(b => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
  }
  function say(t) { if (typeof toast === 'function') toast(t); }
  /* 工單32：回報畫面 —— 暫停、截圖鋪滿、紅筆畫圈、打字（iPhone 鍵盤麥克風可講話）、分享（navigator.share 帶圖；不行就下載） */
  let rep = null;
  function where() {
    if (typeof G === 'undefined' || !G) return '主畫面';
    const scr = typeof SCREENS !== 'undefined' ? SCREENS.find(k => { const e = document.getElementById(k); return e && !e.classList.contains('hidden'); }) : null;
    const nm = { homeScreen: '主畫面', talentScreen: '天賦盤', startScreen: '選章節', setScreen: '設定' };
    const w = G.wave || 1, ch = Math.ceil(w / CHAPTER_WAVES), wi = ((w - 1) % CHAPTER_WAVES) + 1;
    const ph = { shop: '商店', fight: '戰鬥中', pick: '三選一', lost: '輸了', clear: '通關' }[G.phase] || G.phase;
    return `${scr ? nm[scr] + '（背景那局：' : ''}第 ${ch} 章 第 ${wi} 波（全部第 ${w} 波）・${ph}${scr ? '）' : ''}`;
  }
  function nowText() { const d = new Date(); return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; }
  async function openReport() {
    if (rep) return;
    const paused = typeof G !== 'undefined' && G ? G.paused : false;
    if (typeof G !== 'undefined' && G) G.paused = true;
    const info = { where: where(), time: nowText(), ver: window.GAME_V || '' };
    btn.style.visibility = 'hidden';
    let blob = null;
    try { blob = await shot(); } catch (e) { /* 無 */ }
    btn.style.visibility = '';
    if (!blob) { if (typeof G !== 'undefined' && G) G.paused = paused; say('截圖失敗'); return; }
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await new Promise(res => { img.onload = res; img.onerror = res; });
    const el = document.createElement('div');
    el.id = 'repScreen'; el.className = 'rep-screen';
    el.innerHTML = `<div class="rep-top"><b>回報</b><span class="rep-tip">用手指把問題圈起來</span><button type="button" data-r="undo">上一步</button><button type="button" data-r="clear">清除</button></div>
      <div class="rep-pic"><div class="rep-wrap"><img alt=""><canvas></canvas></div></div>
      <div class="rep-info">v${info.ver}｜${info.where}｜${info.time}</div>
      <textarea rows="3" placeholder="哪裡怪？打字，或按鍵盤上的麥克風直接講"></textarea>
      <div class="rep-foot"><button type="button" data-r="back">回遊戲</button><button type="button" data-r="share" class="rep-share">分享</button></div>`;
    document.body.appendChild(el);
    document.body.classList.add('rep-open');
    const wrap = el.querySelector('.rep-wrap'), pic = el.querySelector('.rep-pic'), cv = el.querySelector('canvas'), ta = el.querySelector('textarea');
    el.querySelector('img').src = img.src;
    const strokes = []; // 每一筆：點的位置用 0～1（跟截圖一樣比例）
    const PEN = 0.018; // 筆的粗細＝截圖寬的 1.8%
    let cw = 0, ch = 0;
    function fit() {
      const r = pic.getBoundingClientRect(), ar = img.naturalWidth / img.naturalHeight || 1;
      cw = Math.min(r.width, r.height * ar); ch = cw / ar;
      wrap.style.width = `${cw}px`; wrap.style.height = `${ch}px`;
      const k = devicePixelRatio || 1;
      cv.width = Math.round(cw * k); cv.height = Math.round(ch * k);
      paint();
    }
    function drawStrokes(g, W, H) {
      g.save(); g.strokeStyle = '#ff2a2a'; g.fillStyle = '#ff2a2a'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = PEN * W;
      for (const s of strokes) {
        if (s.length === 1) { g.beginPath(); g.arc(s[0][0] * W, s[0][1] * H, PEN * W / 2, 0, Math.PI * 2); g.fill(); continue; }
        g.beginPath(); g.moveTo(s[0][0] * W, s[0][1] * H);
        for (let i = 1; i < s.length; i++) g.lineTo(s[i][0] * W, s[i][1] * H);
        g.stroke();
      }
      g.restore();
    }
    function paint() { const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); drawStrokes(g, cv.width, cv.height); }
    let cur = null;
    const pt = ev => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))]; };
    cv.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); ta.blur(); cur = { id: ev.pointerId, s: [pt(ev)] }; strokes.push(cur.s); try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ } paint(); });
    cv.addEventListener('pointermove', ev => { if (!cur || cur.id !== ev.pointerId) return; ev.preventDefault(); cur.s.push(pt(ev)); paint(); });
    const end = () => { cur = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    // 合成一張圖：截圖＋紅圈，下面印版本、第幾章第幾波、時間、打的字
    function merged() {
      const W = img.naturalWidth, H = img.naturalHeight, pad2 = Math.round(W * 0.04), fs = Math.round(W * 0.042), lh = Math.round(fs * 1.4);
      const tmp = document.createElement('canvas').getContext('2d');
      tmp.font = `${fs}px -apple-system,BlinkMacSystemFont,'PingFang TC','Noto Sans TC',sans-serif`;
      const wrapText = (t, maxW) => {
        const out = [];
        for (const para of String(t).split('\n')) {
          let line = '';
          for (const chx of para) { if (tmp.measureText(line + chx).width > maxW && line) { out.push(line); line = chx; } else line += chx; }
          out.push(line);
        }
        return out;
      };
      const maxW = W - pad2 * 2;
      const head = wrapText(`金字塔駭客 v${info.ver}｜${info.where}｜${info.time}`, maxW);
      const body = ta.value.trim() ? wrapText(ta.value.trim(), maxW) : ['（沒有打字）'];
      const TH = pad2 * 2 + (head.length + body.length) * lh + Math.round(lh * 0.4);
      const c = document.createElement('canvas'); c.width = W; c.height = H + TH;
      const g = c.getContext('2d');
      g.fillStyle = '#120f1a'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, W, H);
      drawStrokes(g, W, H);
      g.fillStyle = '#ff2a2a'; g.fillRect(0, H, W, Math.max(2, Math.round(W * 0.006)));
      g.font = tmp.font; g.textBaseline = 'top';
      let y = H + pad2;
      g.fillStyle = '#b9ae94'; for (const l of head) { g.fillText(l, pad2, y); y += lh; }
      y += Math.round(lh * 0.4);
      g.fillStyle = '#ffffff'; for (const l of body) { g.fillText(l, pad2, y); y += lh; }
      return c;
    }
    // 同步把圖做成檔案（iPhone 的分享選單要在按下去的同一刻叫，中間不能等）
    function fileOf(c, name) {
      const u = c.toDataURL('image/png'), bin = atob(u.split(',')[1]), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new File([arr], name, { type: 'image/png' });
    }
    function close() {
      removeEventListener('resize', fit);
      el.remove(); document.body.classList.remove('rep-open'); rep = null;
      URL.revokeObjectURL(img.src);
      if (typeof G !== 'undefined' && G) G.paused = paused;
    }
    el.addEventListener('pointerdown', ev => ev.stopPropagation());
    el.addEventListener('click', ev => {
      ev.stopPropagation();
      const r = ev.target.dataset && ev.target.dataset.r;
      if (r === 'undo') { strokes.pop(); paint(); }
      if (r === 'clear') { strokes.length = 0; paint(); }
      if (r === 'back') close();
      if (r === 'share') {
        const name = `report_${stamp().slice(5)}.png`;
        const file = fileOf(merged(), name);
        const text = ta.value.trim();
        if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: '金字塔駭客回報', text: text ? `金字塔駭客回報：${text}` : '金字塔駭客回報' })
            .then(() => say('分享出去了'))
            .catch(e => { if (e && e.name === 'AbortError') return; save(file, name); say('分享選單打不開，改成下載圖片'); });
        } else { save(file, name); say('這台不能分享，已下載圖片'); }
      }
    });
    addEventListener('resize', fit);
    fit();
    rep = { el, merged, strokes, fit, close };
  }
  function tap() { openReport(); }
  function mount() {
    if (btn || !on) return;
    btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'testBtn'; btn.className = 'test-btn'; btn.textContent = '回報'; btn.setAttribute('aria-label', '測試：回報問題');
    let pos = { x: innerWidth - 102, y: innerHeight - 50 }; // 工單20：預設放右下角（原本左上會蓋到天賦「第1頁」和進度條）
    try { pos = Object.assign(pos, JSON.parse(localStorage.getItem(TEST_MODE.posKey)) || {}); } catch (e) { /* 無 */ }
    const place = () => { btn.style.left = `${Math.max(0, Math.min(innerWidth - 48, pos.x))}px`; btn.style.top = `${Math.max(0, Math.min(innerHeight - 48, pos.y))}px`; };
    place();
    let drag = null;
    btn.addEventListener('pointerdown', ev => { ev.stopPropagation(); drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, x: pos.x, y: pos.y, moved: false }; try { btn.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ } });
    btn.addEventListener('pointermove', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 8) return;
      drag.moved = true; pos.x = drag.x + dx; pos.y = drag.y + dy; place();
    });
    btn.addEventListener('pointerup', ev => {
      if (!drag) return;
      const moved = drag.moved; drag = null;
      if (moved) { try { localStorage.setItem(TEST_MODE.posKey, JSON.stringify(pos)); } catch (e) { /* 無 */ } return; }
      tap();
    });
    btn.addEventListener('click', ev => ev.stopPropagation());
    document.body.appendChild(btn);
    addEventListener('resize', place);
  }
  function unmount() { if (btn) { btn.remove(); btn = null; } }
  function bodyFlag() { document.body.classList.toggle('test-on', on); if (typeof onTestChange === 'function') onTestChange(on); if (on && typeof cheatMount === 'function') cheatMount(); } // 工單18：測試模式才看得到的東西（.test-only）
  function set(v) {
    on = !!v;
    try { if (on) localStorage.setItem(TEST_MODE.key, '1'); else localStorage.removeItem(TEST_MODE.key); } catch (e) { /* 無 */ }
    if (on) mount(); else unmount();
    if (on) fastOn();
    renderSeg(); bodyFlag();
  }
  // 測試模式打開時「測試加速」也跟著開（加速鍵 1、2、3、5、10 倍）
  function fastOn() {
    if (typeof SETTINGS === 'undefined' || SETTINGS.fastTest) return;
    SETTINGS.fastTest = true;
    try { saveSettings(); if (typeof G !== 'undefined' && G) renderUI(); } catch (e) { /* 無 */ }
  }
  // 首頁右下角（和設定頁）的版本號連點 5 下：開／關測試模式
  let taps = 0, tapT = 0;
  document.addEventListener('click', ev => {
    const v = ev.target.closest && ev.target.closest('[data-ver]');
    if (!v) return;
    ev.stopPropagation();
    const t = performance.now() / 1000;
    taps = t - tapT < TEST_MODE.tapGap ? taps + 1 : 1; tapT = t;
    if (taps >= TEST_MODE.taps) { taps = 0; set(!on); say(on ? '測試模式：開（再連點 5 下關掉）' : '測試模式：關'); }
  }, true);
  // 每秒畫面數（左上角）＋戰鬥中的「跳過」鈕
  const fps = document.createElement('div'); fps.id = 'fpsTag'; fps.className = 'fps-tag test-only';
  const skip = document.createElement('button'); skip.type = 'button'; skip.id = 'skipBtn'; skip.className = 'skip-btn test-only'; skip.textContent = '跳過'; skip.setAttribute('aria-label', '測試：直接打完這一波');
  skip.addEventListener('pointerdown', ev => ev.stopPropagation());
  skip.addEventListener('click', ev => { ev.stopPropagation(); skipWave(); });
  document.body.append(fps, skip);
  let fN = 0, fT = performance.now();
  (function tick(now) {
    fN++;
    if (now - fT >= 500) {
      const f = Math.round(fN * 1000 / (now - fT)); fN = 0; fT = now;
      if (on) { fps.textContent = `每秒畫面 ${f}`; fps.classList.toggle('low', f < TEST_MODE.fpsLow); }
    }
    skip.classList.toggle('show', on && typeof G !== 'undefined' && !!G && G.phase === 'fight' && !rep && !document.body.classList.contains('cheat-open'));
    requestAnimationFrame(tick);
  })(fT);
  // 直接打完這一波：用 simWave 快速算完輸贏和獎勵（不畫圖）
  function skipWave() {
    if (typeof G === 'undefined' || !G || G.phase !== 'fight') { say('戰鬥中才能跳過'); return; }
    const w = G.wave;
    G.intro = null; G.hitStop = 0;
    const r = simWave(900);
    try { renderUI(); } catch (e) { /* 無 */ }
    say(r === 'lost' ? `第 ${w} 波：輸了` : r === 'fight' ? `第 ${w} 波：900 秒還沒打完` : `第 ${w} 波：打完了`);
    return r;
  }
  function renderSeg() { const s = document.getElementById('segTest'); if (s) for (const b of s.children) b.classList.toggle('on', (b.dataset.v === '1') === on); }
  const seg = document.getElementById('segTest');
  if (seg) seg.addEventListener('click', ev => { if (ev.target.dataset.v) set(ev.target.dataset.v === '1'); });
  const sb = document.getElementById('btnSettings');
  if (sb) sb.addEventListener('click', renderSeg);
  mount(); if (on) fastOn(); renderSeg(); bodyFlag();
  return { get on() { return on; }, set, shot, stamp, openReport, skipWave, get rep() { return rep; } };
})();
