/* 工單16：測試模式 —— 一般玩家看不到
   開法：網址加 ?test=1（?test=0 關掉），或設定後台「測試模式：開」
   畫面上一顆半透明、可以拖的 📸 按鈕：點一下 → 截目前的畫面 → 錄一句話（再點「停止」或 TEST_MODE.recSec 秒自動停）
   截圖和錄音一起存，檔名帶時間和第幾波：test_20261210-143005_wave12.png / .webm */
const TEST_MODE = { key: 'phk-test', posKey: 'phk-test-pos2', recSec: 8 };
const testMode = (() => {
  const q = new URLSearchParams(location.search).get('test');
  try { if (q === '1') localStorage.setItem(TEST_MODE.key, '1'); if (q === '0') localStorage.removeItem(TEST_MODE.key); } catch (e) { /* 無 */ }
  let on = false;
  try { on = localStorage.getItem(TEST_MODE.key) === '1'; } catch (e) { /* 無 */ }
  let btn = null, rec = null;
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
  // 整個畫面（#stage：canvas＋文字按鈕）畫成一張 PNG；瀏覽器不讓的話，退回只合成 canvas
  async function shot() {
    const st = document.getElementById('stage');
    const W = st.offsetWidth, H = st.offsetHeight, k = 2;
    const out = document.createElement('canvas'); out.width = W * k; out.height = H * k;
    const g = out.getContext('2d'); g.scale(k, k);
    try {
      const clone = st.cloneNode(true);
      clone.style.cssText = `position:relative;left:0;top:0;transform:none;width:${W}px;height:${H}px;`;
      const src = st.querySelectorAll('canvas'), dst = clone.querySelectorAll('canvas');
      src.forEach((c, i) => { const im = document.createElement('img'); im.src = c.toDataURL(); im.setAttribute('style', c.getAttribute('style') || ''); im.className = c.className; if (c.id) im.id = c.id; im.width = c.offsetWidth; im.height = c.offsetHeight; dst[i].replaceWith(im); });
      for (const im of clone.querySelectorAll('img')) { const s = im.getAttribute('src'); if (s && !s.startsWith('data:')) im.src = await toData(new URL(s, location.href).href); }
      clone.querySelectorAll('script').forEach(s => s.remove());
      const css = await pageCss();
      const html = new XMLSerializer().serializeToString(clone);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;height:${H}px;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'PingFang TC','Noto Sans TC',sans-serif;"><style>${css.replace(/<\/style/gi, '')}</style>${html}</div></foreignObject></svg>`;
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
      g.drawImage(img, 0, 0, W, H);
      return await new Promise((res, rej) => out.toBlob(b => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
    } catch (e) {
      g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#120f1a'; g.fillRect(0, 0, W, H);
      const sr = st.getBoundingClientRect(), sk = sr.width / W || 1;
      for (const c of st.querySelectorAll('canvas')) {
        if (!c.offsetParent || !c.width) continue;
        const r = c.getBoundingClientRect();
        g.drawImage(c, (r.left - sr.left) / sk, (r.top - sr.top) / sk, r.width / sk, r.height / sk);
      }
      return new Promise(res => out.toBlob(res, 'image/png'));
    }
  }
  function say(t) { if (typeof toast === 'function') toast(t); }
  async function record(name) {
    if (!navigator.mediaDevices || !window.MediaRecorder) { say('這台不能錄音，只存了截圖'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { say('沒有麥克風權限，只存了截圖'); return; }
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined), parts = [];
    mr.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    mr.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      btn.classList.remove('rec'); btn.textContent = '📸'; rec = null;
      const mt = mr.mimeType || type || 'audio/webm';
      const ext = mt.includes('mp4') ? 'm4a' : mt.includes('ogg') ? 'ogg' : 'webm';
      if (parts.length) { save(new Blob(parts, { type: mt }), `${name}.${ext}`); say('截圖和錄音都存好了'); }
    };
    rec = { mr, timer: setTimeout(() => { if (mr.state === 'recording') mr.stop(); }, TEST_MODE.recSec * 1000) };
    btn.classList.add('rec'); btn.textContent = '■';
    say(`錄音中，說一句話（${TEST_MODE.recSec} 秒內，再點一下停止）`);
    mr.start();
  }
  async function tap() {
    if (rec) { clearTimeout(rec.timer); if (rec.mr.state === 'recording') rec.mr.stop(); return; }
    const name = stamp();
    btn.style.visibility = 'hidden';
    let blob = null;
    try { blob = await shot(); } catch (e) { /* 無 */ }
    btn.style.visibility = '';
    if (blob) save(blob, `${name}.png`);
    await record(name);
  }
  function mount() {
    if (btn || !on) return;
    btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'testBtn'; btn.className = 'test-btn'; btn.textContent = '📸'; btn.setAttribute('aria-label', '測試：截圖＋錄音');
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
    renderSeg(); bodyFlag();
  }
  function renderSeg() { const s = document.getElementById('segTest'); if (s) for (const b of s.children) b.classList.toggle('on', (b.dataset.v === '1') === on); }
  const seg = document.getElementById('segTest');
  if (seg) seg.addEventListener('click', ev => { if (ev.target.dataset.v) set(ev.target.dataset.v === '1'); });
  const sb = document.getElementById('btnSettings');
  if (sb) sb.addEventListener('click', renderSeg);
  mount(); renderSeg(); bodyFlag();
  return { get on() { return on; }, set, shot, stamp };
})();


// GPT isolated preview: explicit query + home button, never replaces an existing run.
(function mountWeaponPreview() {
  const query = new URLSearchParams(location.search);
  if (query.get('weaponPreview') !== '1' || !testMode.on) return;
  const home = document.getElementById('homeScreen');
  const start = document.getElementById('btnStart');
  if (!home || !start || document.getElementById('gptWeaponTest')) return;
  const btn = document.createElement('button');
  btn.id = 'gptWeaponTest'; btn.type = 'button'; btn.className = 'home-sub';
  btn.textContent = '三武器試玩（測試局）';
  btn.addEventListener('click', function () {
    if (hasRun() || !G || !G.noSave || G.phase !== 'shop' || G.gptWeaponTest) {
      toast('請使用獨立測試網址的全新空白存檔；不覆蓋既有進度。'); return;
    }
    if (weaponCap() < 3 || G.slots < 1) { toast('目前武器或商店格數不足，不能建立測試局。'); return; }
    const before = G.items; G.items = [];
    for (const id of ['mortar', 'swarm', 'tesla']) {
      const sp = findSpot(id);
      if (!sp) { G.items = before; toast('背包空間不足，已取消測試配置。'); return; }
      G.items.push(makeItem(id, 1, sp.x, sp.y, sp.rot));
    }
    G.gptWeaponTest = true; G.noSave = true;
    G.shop[0] = {id:'mortar',tier:1};
    G.locks[0] = false; G.lockPaid[0] = false; G.shopSel = -1;
    G.gold = Math.max(G.gold, 100);
    resume();
    toast('三把武器已就位；商店另有一階魔方可購買合成。');
  });
  start.insertAdjacentElement('afterend',btn);
})();
