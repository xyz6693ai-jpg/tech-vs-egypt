/* 工單57 主畫面
   A1：畫面大小變（切 App 回來、地址列收放、旋轉）時重算版面；測試模式的回報、工具鈕在主畫面搬到右上角排版鈕旁邊
   A5：主畫面動態——程式疊在背景圖 A108 上，不重畫背景：
       金字塔綠色電路線慢慢流光、頂端光柱一閃一閃、星星微閃、兩邊胡狼眼睛偶爾亮紅光、
       駭客筆電螢幕一行一行跑綠色程式碼、偶爾整個畫面小故障閃一下（抖一下＋一條雜訊線） */
'use strict';
const HOME_FX = {
  fps: 30, saverFps: 15,
  // 背景圖在主畫面裡的位置（跟 css：background-size auto 95%、position 10% bottom 一樣算）
  img: 'img/A108.jpg', imgW: 780, imgH: 1170, hK: 0.95, posX: 0.10,
  apex: { x: 247, y: 296 },                 // 金字塔頂（光柱底）
  beam: { x: 247, y0: 168, y1: 296, w: 5 }, // 頂端光柱
  circuit: { y0: 296, y1: 578, speed: 46, band: 34, gap: 150, a: 0.85 }, // 電路流光：從塔頂往下一圈一圈擴散
  starA: [0.15, 0.95], starMax: 46, skyY: 330,
  eyes: [{ x: 122.5, y: 492.5 }, { x: 299.5, y: 484.5 }], eyeEvery: [3.5, 8], eyeLen: 1.1, eyeR: 7,
  // 筆電螢幕（平行四邊形：左上、右上、左下）
  lap: { tl: [90, 585], tr: [182, 589], bl: [87, 629], w: 92, h: 44, rows: 5, rowH: 6.2, font: 5, speed: 1.6, a: 0.8 },
  glitchEvery: [9, 16], glitchLen: 0.16,
};
const homeFx = (() => {
  const W = typeof STAGE_W !== 'undefined' ? STAGE_W : 390, H = typeof STAGE_H !== 'undefined' ? STAGE_H : 732;
  const scr = document.getElementById('homeScreen'), cv = document.getElementById('homeFx');
  if (!scr || !cv) return { start() {}, stop() {} };
  const g = cv.getContext('2d');
  const F = HOME_FX;
  let mask = null, stars = [], ready = false, raf = 0, last = 0, t = 0, dpr = 1;
  let eyeAt = 3, eyeWho = 0, glitchAt = 6, glitchY = 0, glitchLen = F.glitchLen;
  const tmp = document.createElement('canvas'), tg = tmp.getContext('2d');
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 背景圖在畫面上的位置
  const bgH = H * F.hK, bgW = bgH * F.imgW / F.imgH, bgX = (W - bgW) * F.posX, bgY = H - bgH;
  function build(im) {
    const K = 2, c = document.createElement('canvas'); c.width = W * K; c.height = H * K;
    const cg = c.getContext('2d');
    cg.drawImage(im, bgX * K, bgY * K, bgW * K, bgH * K);
    let px;
    try { px = cg.getImageData(0, 0, c.width, c.height).data; } catch (e) { return; }
    // 電路線遮罩：金字塔範圍內偏綠、夠亮的點（避開筆電、天空的綠色數字雨）
    const m = document.createElement('canvas'); m.width = c.width; m.height = c.height;
    const mg = m.getContext('2d'), md = mg.createImageData(c.width, c.height), d = md.data;
    for (let y = F.circuit.y0 * K; y < F.circuit.y1 * K; y++) {
      for (let x = 0; x < c.width; x++) {
        const sx = x / K, sy = y / K;
        if (sx < 205 && sy > 560) continue; // 筆電和駭客
        const i = (y * c.width + x) * 4, r = px[i], gg = px[i + 1], b = px[i + 2];
        if (gg > 150 && gg > r + 45 && gg > b - 10) { const a = Math.min(255, (gg - Math.max(r, b * 0.8)) * 2.2); d[i] = 120; d[i + 1] = 255; d[i + 2] = 190; d[i + 3] = a; }
      }
    }
    mg.putImageData(md, 0, 0); mask = m;
    // 星星：天空裡小小的亮白點
    const seen = [];
    for (let y = 4 * K; y < F.skyY * K; y += 2) {
      for (let x = 0; x < c.width; x += 2) {
        const i = (y * c.width + x) * 4;
        if (px[i] > 200 && px[i + 1] > 200 && px[i + 2] > 200) {
          const sx = x / K, sy = y / K;
          if (Math.abs(sx - F.beam.x) < 10) continue;
          if (seen.some(s => Math.abs(s.x - sx) < 6 && Math.abs(s.y - sy) < 6)) continue;
          seen.push({ x: sx, y: sy, p: rnd(0, 6.28), v: rnd(1.2, 3.2), r: rnd(1.6, 2.8) });
        }
      }
    }
    stars = seen.slice(0, F.starMax);
    ready = true;
  }
  const im = new Image();
  im.onload = () => build(im);
  im.src = `${F.img}?v=${typeof ART_V !== 'undefined' ? ART_V : '1'}`;
  // 筆電程式碼（隨機假程式）
  const CODE = ['sudo pwn --pyramid', 'scan ra.gate :443', 'inject 0xDEAD', 'ssh anubis@tomb', 'decrypt seal[7]', 'rm -rf /curse', 'ping osiris.net', 'load exploit.ko', 'bypass firewall', 'grep -r "gold"', 'chmod +x key.sh', 'trace sobek()', 'while(true) hack', 'git push tomb'];
  const lines = []; for (let i = 0; i < 12; i++) lines.push(CODE[(Math.random() * CODE.length) | 0]);
  function size() {
    dpr = Math.min(2, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    tmp.width = cv.width; tmp.height = cv.height;
  }
  function drawCircuit() {
    if (!mask) return;
    const C = F.circuit, A = F.apex;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, tmp.width, tmp.height);
    tg.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R0 = (t * C.speed) % C.gap;
    for (let r = R0; r < 420; r += C.gap) {
      const gr = tg.createRadialGradient(A.x, A.y, Math.max(0, r - C.band), A.x, A.y, r + C.band);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${C.a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      tg.fillStyle = gr; tg.fillRect(0, C.y0, W, C.y1 - C.y0);
    }
    tg.globalCompositeOperation = 'destination-in';
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.drawImage(mask, 0, 0, tmp.width, tmp.height);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.drawImage(tmp, 0, 0); g.restore();
  }
  function drawBeam() {
    const B = F.beam, k = 0.45 + 0.35 * Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1) + (Math.random() < 0.04 ? 0.3 : 0);
    g.save(); g.globalCompositeOperation = 'lighter';
    const lg = g.createLinearGradient(0, B.y0, 0, B.y1);
    lg.addColorStop(0, 'rgba(120,255,180,0)'); lg.addColorStop(1, `rgba(150,255,200,${Math.max(0, Math.min(1, k))})`);
    g.fillStyle = lg; g.fillRect(B.x - B.w / 2, B.y0, B.w, B.y1 - B.y0);
    const rg = g.createRadialGradient(F.apex.x, F.apex.y, 0, F.apex.x, F.apex.y, 22);
    rg.addColorStop(0, `rgba(170,255,210,${0.55 * k})`); rg.addColorStop(1, 'rgba(170,255,210,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(F.apex.x, F.apex.y, 22, 0, 6.29); g.fill();
    g.restore();
  }
  function drawStars() {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const s of stars) {
      const a = F.starA[0] + (F.starA[1] - F.starA[0]) * (0.5 + 0.5 * Math.sin(t * s.v + s.p));
      const rg = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2);
      rg.addColorStop(0, `rgba(255,255,255,${a})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(s.x - s.r * 2, s.y - s.r * 2, s.r * 4, s.r * 4);
    }
    g.restore();
  }
  function drawEyes() {
    const u = (t - eyeAt) / F.eyeLen;
    if (u < 0 || u > 1) { if (u > 1) { eyeAt = t + rnd(F.eyeEvery[0], F.eyeEvery[1]); eyeWho = (Math.random() * 3) | 0; } return; }
    const a = Math.sin(u * Math.PI);
    g.save();
    F.eyes.forEach((e, i) => {
      if (eyeWho !== 2 && eyeWho !== i) return;
      const rg = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, F.eyeR); // 紅光暈（一般疊，黃色眼睛上也看得出紅）
      rg.addColorStop(0, `rgba(255,40,30,${0.95 * a})`); rg.addColorStop(0.4, `rgba(255,20,20,${0.55 * a})`); rg.addColorStop(1, 'rgba(255,0,0,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(e.x, e.y, F.eyeR, 0, 6.29); g.fill();
      g.fillStyle = `rgba(255,220,200,${a})`; g.beginPath(); g.ellipse(e.x, e.y, 1.8, 1, 0, 0, 6.29); g.fill(); // 眼睛中間一點亮
    });
    g.restore();
  }
  function drawLaptop() {
    const L = F.lap, a = (L.tr[0] - L.tl[0]) / L.w, b = (L.tr[1] - L.tl[1]) / L.w, c = (L.bl[0] - L.tl[0]) / L.h, d = (L.bl[1] - L.tl[1]) / L.h;
    g.save();
    g.transform(a, b, c, d, L.tl[0], L.tl[1]);
    g.beginPath(); g.rect(4, 3, L.w - 8, L.rows * L.rowH); g.clip();
    const rowH = L.rowH, off = (t * L.speed) % 1;
    const first = Math.floor(t * L.speed);
    g.font = `600 ${L.font}px ui-monospace, Menlo, monospace`; g.textBaseline = 'top';
    for (let i = 0; i < L.rows + 1; i++) {
      const n = first + i, y = 3 + (i - off) * rowH, txt = lines[n % lines.length];
      const isLast = i === L.rows - 1; // 最下面那行一個字一個字打出來
      const show = isLast ? txt.slice(0, Math.floor(off * txt.length) + 1) : txt;
      g.fillStyle = `rgba(150,255,190,${L.a * (i === 0 ? 1 - off : 1)})`;
      g.fillText(show, 6, y);
      if (n % 5 === 0 && i < L.rows - 1) lines[n % lines.length] = CODE[(Math.random() * CODE.length) | 0];
    }
    g.restore();
  }
  function drawGlitch() {
    if (t < glitchAt) return;
    const u = (t - glitchAt) / glitchLen;
    if (u === 0 || !scr.classList.contains('glitch')) { scr.classList.add('glitch'); glitchY = rnd(80, H - 120); }
    if (u > 1) { if (scr.classList.contains('glitch')) scr.classList.remove('glitch'); glitchAt = t + rnd(F.glitchEvery[0], F.glitchEvery[1]); glitchLen = F.glitchLen; return; }
    g.save();
    const hh = 3 + Math.random() * 3;
    for (let x = 0; x < W; x += 3) {
      const v = Math.random();
      g.fillStyle = v < 0.5 ? `rgba(255,255,255,${0.25 + v})` : `rgba(80,255,170,${v * 0.6})`;
      g.fillRect(x, glitchY + (Math.random() - 0.5) * 2, 3, hh);
    }
    g.fillStyle = 'rgba(255,40,90,.18)'; g.fillRect(0, glitchY - 6, W, 2);
    g.restore();
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const fps = typeof SETTINGS !== 'undefined' && SETTINGS.saver ? F.saverFps : F.fps;
    if (now - last < 1000 / fps - 2) return;
    const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; t += dt;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!ready) return;
    drawStars(); drawCircuit(); drawBeam(); drawEyes(); drawLaptop(); drawGlitch();
  }
  function start() { if (raf) return; size(); last = 0; raf = requestAnimationFrame(frame); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (scr.classList.contains('glitch')) scr.classList.remove('glitch'); } // 沒有才不動 class（不然會觸發監看，一直循環）
  const sync = () => { if (scr.classList.contains('hidden')) stop(); else start(); };
  new MutationObserver(sync).observe(scr, { attributes: true, attributeFilter: ['class'] });
  sync();
  // 測試用：跳到某個時間點（截圖看眼睛、故障）
  function at(o) { if (o.t != null) t = o.t; if (o.eye != null) { eyeAt = t - F.eyeLen / 2; eyeWho = o.eye; } if (o.glitch) { glitchAt = t; glitchLen = o.hold || F.glitchLen; } } // hold：截圖用，讓雜訊線停久一點
  return { start, stop, size, at, get stars() { return stars.length; }, get ready() { return ready; }, get glitchY() { return glitchY; } };
})();

/* A1：畫面大小變了就重算（iPhone 切 App 回來時 resize 有時候晚到、或只改 visualViewport） */
function homeToolsPlace() {
  const home = document.getElementById('homeScreen'), on = home && !home.classList.contains('hidden');
  const st = document.getElementById('stage'), r = st && st.getBoundingClientRect(), k = typeof stageK !== 'undefined' ? stageK : 1;
  const cb = document.getElementById('cheatBtn');
  if (cb) {
    if (on && r) { cb.style.left = `${r.left + 300 * k}px`; cb.style.top = `${r.top + 6 * k}px`; cb.style.right = 'auto'; cb.style.bottom = 'auto'; }
    else { cb.style.left = cb.style.top = cb.style.right = cb.style.bottom = ''; }
  }
  if (typeof testMode !== 'undefined' && testMode.place) testMode.place();
}
function refitAll() {
  if (typeof fitStage === 'function') fitStage();
  if (typeof screenLayout !== 'undefined') screenLayout.apply('home');
  homeFx.size();
  homeToolsPlace();
}
(() => {
  let tm = 0;
  const later = () => { refitAll(); clearTimeout(tm); tm = setTimeout(refitAll, 350); };
  if (window.visualViewport) visualViewport.addEventListener('resize', later);
  addEventListener('orientationchange', later);
  addEventListener('pageshow', later);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) later(); });
  addEventListener('resize', () => { clearTimeout(tm); tm = setTimeout(refitAll, 120); });
  const home = document.getElementById('homeScreen');
  if (home) new MutationObserver(homeToolsPlace).observe(home, { attributes: true, attributeFilter: ['class'] });
})();
