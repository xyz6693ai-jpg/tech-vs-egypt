/* 工單57 主畫面
   A1：畫面大小變（切 App 回來、地址列收放、旋轉）時重算版面；測試模式的回報、工具鈕在主畫面搬到右上角排版鈕旁邊
   A5：主畫面動態——程式疊在背景圖 A108 上，不重畫背景：
       金字塔綠色電路線慢慢流光、頂端光柱一閃一閃、星星微閃、兩邊胡狼眼睛偶爾亮紅光、
       駭客筆電螢幕一行一行跑綠色程式碼、偶爾整個畫面小故障閃一下（抖一下＋一條雜訊線） */
'use strict';
// 工單61 D／E2／F1～F3：主畫面全部照「背景圖 A108 上的座標」（780×1170 圖的像素）算，跟著真的畫面大小（全螢幕）換算，不再寫死 390×732
//   背景圖：上緣貼齊畫面頂（沒有深色帶）、下緣停在底下兩顆大按鈕上面（主角整個露出來），按鈕那條用深色漸層接上
const HOME_FX = {
  fps: 30, saverFps: 15,
  img: 'img/A108.jpg', imgW: 780, imgH: 1170, posX: 0.10, btnGap: 4, fadeH: 34, // 圖下緣離按鈕多遠、下緣淡出多高
  apex: { x: 428, y: 436 },                    // 金字塔頂（光柱底）
  beam: { x: 428, y0: 150, y1: 436, w: 8 },    // 頂端光柱：從標題底下一路接到塔頂（F3）
  circuit: { y0: 436, y1: 911, speed: 77, band: 57, gap: 252, a: 0.85, lowK: 0.5 }, // 電路流光（lowK：用一半解析度畫再放大）
  starA: [0.15, 0.95], starMax: 46, skyY: 494,
  eyes: [{ x: 218, y: 767 }, { x: 516, y: 754 }], eyeEvery: [3.5, 8], eyeLen: 1.1, eyeR: 12,
  // 筆電螢幕四個角（照圖上螢幕的斜面變形，D1）：左上、右上、右下、左下；手擋住的左下角不寫字（rowsK）
  lap: { q: [[183, 935], [305, 935], [294, 1010], [167, 993]], rows: 6, font: 9.5, speed: 1.6, rowsK: 0.86, glow: 'rgba(130,255,180,', a: 0.85 },
  door: { x: 364, y: 822, w: 150, h: 142, lab: 36 }, // 金字塔入口（新的一局）：工單69 四.1 框蓋住整個門（點門任何地方都開新局）；lab：上面留給「新的一局」字的高度（畫面點數）
  glitchEvery: [9, 16], glitchLen: [0.2, 0.3], // D2：小故障每 9～16 秒一次、一次 0.2～0.3 秒
};
// 背景圖現在在畫面上的位置（畫面座標）；homeGeom().p(x, y) 把圖上座標換成畫面座標
function homeGeom() {
  const F = HOME_FX, W = typeof STAGE_W !== 'undefined' ? STAGE_W : 390, H = typeof STAGE_H !== 'undefined' ? STAGE_H : 732;
  const btn = document.getElementById('btnUpg'), bh = btn && btn.offsetHeight ? btn.offsetHeight : 64;
  const bottom = btn && btn.offsetParent ? parseFloat(getComputedStyle(btn).bottom) || 16 : 16;
  const btnTop = H - bottom - bh;
  const bgH = Math.max(H * 0.72, btnTop - F.btnGap), bgW = bgH * F.imgW / F.imgH, bgX = (W - bgW) * F.posX, bgY = 0, k = bgW / F.imgW;
  return { W, H, bgX, bgY, bgW, bgH, k, btnTop, p: (x, y) => [bgX + x * k, bgY + y * k] };
}
function homeBgApply() { // 背景圖照 homeGeom 擺；下緣淡出接深色（按鈕那一條）
  const scr = document.getElementById('homeScreen');
  if (!scr) return null;
  const g = homeGeom(), F = HOME_FX, v = typeof ART_V !== 'undefined' ? ART_V : '20261212c';
  const f0 = Math.max(0, g.bgH - F.fadeH);
  scr.style.background = `linear-gradient(to bottom, rgba(9,8,14,0) ${f0}px, rgba(9,8,14,.88) ${g.bgH}px, #09080e ${g.bgH + 1}px) no-repeat, url(img/A108.jpg?v=${v}) ${g.bgX}px ${g.bgY}px / ${g.bgW}px ${g.bgH}px no-repeat, #09080e`;
  const door = document.getElementById('btnDoor');
  if (door) { const [x, y] = g.p(F.door.x - F.door.w / 2, F.door.y - F.door.h / 2), L = F.door.lab || 0; door.style.left = `${x}px`; door.style.top = `${y - L}px`; door.style.width = `${F.door.w * g.k}px`; door.style.height = `${F.door.h * g.k + L}px`; door.style.setProperty('--lab', `${L}px`); } // 字和門在同一個框裡，排版模式一起拖
  return g;
}
const homeFx = (() => {
  const scr = document.getElementById('homeScreen'), cv = document.getElementById('homeFx');
  if (!scr || !cv) return { start() {}, stop() {}, size() {} };
  const F = HOME_FX, g = cv.getContext('2d');
  // 筆電另外一張小畫布（字要清楚，用高解析度；只蓋筆電那一小塊）、小故障另外一張最上層畫布（平常空著，故障時才畫，不整頁重畫）
  const lapCv = document.createElement('canvas'); lapCv.className = 'home-lap'; lapCv.setAttribute('aria-hidden', 'true'); scr.insertBefore(lapCv, cv.nextSibling);
  const glCv = document.createElement('canvas'); glCv.className = 'home-glitch'; glCv.setAttribute('aria-hidden', 'true'); scr.appendChild(glCv);
  const lg = lapCv.getContext('2d'), gg = glCv.getContext('2d');
  let G0 = null, img = null, mask = null, maskLow = null, starsImg = [], ready = false, raf = 0, last = 0, t = 0, dpr = 1, frames = 0;
  let eyeAt = 3, eyeWho = 0, glitchAt = 6, glitchLen = 0.25, glitchOn = false, gSeed = [];
  const low = document.createElement('canvas'), lowG = low.getContext('2d'); // 電路流光：小尺寸畫再放大（D3）
  const starSpr = document.createElement('canvas'); // 星星：一顆畫好重複用（D3）
  const lapTxt = document.createElement('canvas'), lapTg = lapTxt.getContext('2d'); // 筆電字先畫成長方形，再照四個角貼上去
  const rnd = (a, b) => a + Math.random() * (b - a);
  function build(im) { // 從背景圖找電路線（遮罩，圖的座標）、天空星星（圖的座標）：只做一次
    const c = document.createElement('canvas'); c.width = F.imgW; c.height = F.imgH;
    const cg = c.getContext('2d'); cg.drawImage(im, 0, 0);
    let px; try { px = cg.getImageData(0, 0, c.width, c.height).data; } catch (e) { return; }
    const m = document.createElement('canvas'); m.width = c.width; m.height = c.height;
    const mg = m.getContext('2d'), md = mg.createImageData(c.width, c.height), d = md.data;
    for (let y = F.circuit.y0; y < F.circuit.y1; y++) for (let x = 0; x < c.width; x++) {
      if (x < 357 && y > 881) continue; // 筆電和駭客
      const i = (y * c.width + x) * 4, r = px[i], gg2 = px[i + 1], b = px[i + 2];
      if (gg2 > 150 && gg2 > r + 45 && gg2 > b - 10) { d[i] = 120; d[i + 1] = 255; d[i + 2] = 190; d[i + 3] = Math.min(255, (gg2 - Math.max(r, b * 0.8)) * 2.2); }
    }
    mg.putImageData(md, 0, 0); mask = m;
    const seen = [];
    for (let y = 6; y < F.skyY; y += 3) for (let x = 0; x < c.width; x += 3) {
      const i = (y * c.width + x) * 4;
      if (px[i] > 200 && px[i + 1] > 200 && px[i + 2] > 200 && Math.abs(x - F.beam.x) > 17 && !seen.some(s => Math.abs(s.x - x) < 10 && Math.abs(s.y - y) < 10)) seen.push({ x, y, p: rnd(0, 6.28), v: rnd(1.2, 3.2), r: rnd(2.7, 4.7) });
    }
    starsImg = seen.slice(0, F.starMax);
    img = im; ready = true; size();
  }
  const im = new Image(); im.onload = () => build(im); im.src = `${F.img}?v=${typeof ART_V !== 'undefined' ? ART_V : '1'}`;
  const CODE = ['sudo pwn --pyramid', 'scan ra.gate :443', 'inject 0xDEAD', 'ssh anubis@tomb', 'decrypt seal[7]', 'rm -rf /curse', 'ping osiris.net', 'load exploit.ko', 'bypass firewall', 'grep -r "gold"', 'chmod +x key.sh', 'trace sobek()', 'while(true) hack', 'git push tomb'];
  const lines = []; for (let i = 0; i < 12; i++) lines.push(CODE[(Math.random() * CODE.length) | 0]);
  function size() {
    G0 = homeBgApply() || homeGeom();
    const W = G0.W, H = G0.H;
    dpr = Math.min(2, (window.devicePixelRatio || 1) * (typeof stageK !== 'undefined' ? stageK : 1));
    const fxK = 1; // 工單69 效能：柔光用 1 倍就好（原本 1.25）。星星、光柱、眼睛都是柔光：不用到 2 倍（D3）
    cv.style.width = `${W}px`; cv.style.height = `${H}px`; cv.width = Math.round(W * fxK); cv.height = Math.round(H * fxK); cv.dataset.k = fxK;
    glCv.style.width = `${W}px`; glCv.style.height = `${H}px`; glCv.width = Math.round(W * Math.min(1.5, dpr)); glCv.height = Math.round(H * Math.min(1.5, dpr));
    // 筆電小畫布：螢幕四個角的外框
    const Q = F.lap.q.map(([x, y]) => G0.p(x, y)), xs = Q.map(q => q[0]), ys = Q.map(q => q[1]);
    const bx = Math.floor(Math.min(...xs)) - 2, by = Math.floor(Math.min(...ys)) - 2, bw = Math.ceil(Math.max(...xs)) - bx + 4, bh = Math.ceil(Math.max(...ys)) - by + 4;
    Object.assign(lapCv.style, { left: `${bx}px`, top: `${by}px`, width: `${bw}px`, height: `${bh}px` });
    lapCv.width = Math.round(bw * Math.min(1.5, dpr)); lapCv.height = Math.round(bh * Math.min(1.5, dpr)); lapCv.box = { bx, by, Q }; lapCv.scrBg = null;
    lapTxt.width = 256; lapTxt.height = 160;
    // 流光的小畫布：只蓋電路那一段
    const C = F.circuit, [, cy0] = G0.p(0, C.y0), [, cy1] = G0.p(0, C.y1);
    low.width = Math.max(1, Math.round(W * C.lowK)); low.height = Math.max(1, Math.round((cy1 - cy0) * C.lowK)); low.y0 = cy0; low.h = cy1 - cy0;
    circCache = []; if (mask) { maskLow = document.createElement('canvas'); maskLow.width = low.width; maskLow.height = low.height; const mg = maskLow.getContext('2d'); mg.drawImage(mask, G0.bgX * C.lowK, (G0.bgY - cy0) * C.lowK, G0.bgW * C.lowK, G0.bgH * C.lowK); }
    const sr = 4.7 * G0.k * 2; starSpr.width = starSpr.height = Math.max(4, Math.ceil(sr * 2 * fxK));
    const sg = starSpr.getContext('2d'), rg = sg.createRadialGradient(starSpr.width / 2, starSpr.height / 2, 0, starSpr.width / 2, starSpr.height / 2, starSpr.width / 2);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, starSpr.width, starSpr.height);
  }
  // 工單69 效能：流光是一圈一圈往外跑、每隔 gap 就重複，所以先把 CIRC_N 個相位各畫一張存起來，之後每格只貼一張
  const CIRC_N = 32; let circCache = [];
  function circFrame(i) {
    if (circCache[i]) return circCache[i];
    const C = F.circuit, k = C.lowK, [ax, ay] = G0.p(F.apex.x, F.apex.y), gap = C.gap * G0.k, band = C.band * G0.k;
    const c = document.createElement('canvas'); c.width = low.width; c.height = low.height; const cg = c.getContext('2d');
    cg.setTransform(k, 0, 0, k, 0, -low.y0 * k);
    for (let r = (i / CIRC_N) * gap; r < 700 * G0.k; r += gap) {
      const gr = cg.createRadialGradient(ax, ay, Math.max(0, r - band), ax, ay, r + band);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${C.a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      cg.fillStyle = gr; cg.fillRect(0, low.y0, G0.W, low.h);
    }
    cg.setTransform(1, 0, 0, 1, 0, 0); cg.globalCompositeOperation = 'destination-in'; cg.drawImage(maskLow, 0, 0);
    return (circCache[i] = c);
  }
  function drawCircuit() {
    if (!maskLow) return;
    const C = F.circuit, sc = G0.k / 0.5944, gap = C.gap * G0.k; // 0.5944：工單57 調的時候圖的縮放
    const R0 = (t * C.speed * sc * 0.5944) % gap, i = Math.floor(R0 / gap * CIRC_N) % CIRC_N;
    g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(circFrame(i), 0, low.y0, G0.W, low.h); g.restore();
  }
  function drawBeam() {
    const B = F.beam, k = 0.45 + 0.35 * Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1) + (Math.random() < 0.04 ? 0.3 : 0);
    const [x, y0] = G0.p(B.x, B.y0), [, y1] = G0.p(B.x, B.y1), w = B.w * G0.k, [ax, ay] = G0.p(F.apex.x, F.apex.y);
    g.save(); g.globalCompositeOperation = 'lighter';
    const lgd = g.createLinearGradient(0, y0, 0, y1);
    lgd.addColorStop(0, `rgba(150,255,200,${Math.max(0, Math.min(1, k)) * 0.55})`); lgd.addColorStop(1, `rgba(150,255,200,${Math.max(0, Math.min(1, k))})`);
    g.fillStyle = lgd; g.fillRect(x - w / 2, y0, w, y1 - y0);
    g.fillStyle = `rgba(220,255,235,${0.5 * Math.max(0, Math.min(1, k))})`; g.fillRect(x - w / 6, y0, w / 3, y1 - y0); // 中間一條亮芯
    const R = 36 * G0.k, rg = g.createRadialGradient(ax, ay, 0, ax, ay, R);
    rg.addColorStop(0, `rgba(170,255,210,${0.55 * k})`); rg.addColorStop(1, 'rgba(170,255,210,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(ax, ay, R, 0, 6.29); g.fill();
    g.restore();
  }
  function drawStars() {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const s of starsImg) {
      const [x, y] = G0.p(s.x, s.y), r = s.r * G0.k * 2;
      g.globalAlpha = F.starA[0] + (F.starA[1] - F.starA[0]) * (0.5 + 0.5 * Math.sin(t * s.v + s.p));
      g.drawImage(starSpr, x - r, y - r, r * 2, r * 2);
    }
    g.restore();
  }
  function drawEyes() {
    const u = (t - eyeAt) / F.eyeLen;
    if (u < 0 || u > 1) { if (u > 1) { eyeAt = t + rnd(F.eyeEvery[0], F.eyeEvery[1]); eyeWho = (Math.random() * 3) | 0; } return; }
    const a = Math.sin(u * Math.PI), R = F.eyeR * G0.k;
    g.save();
    F.eyes.forEach((e, i) => {
      if (eyeWho !== 2 && eyeWho !== i) return;
      const [x, y] = G0.p(e.x, e.y), rg = g.createRadialGradient(x, y, 0, x, y, R);
      rg.addColorStop(0, `rgba(255,40,30,${0.95 * a})`); rg.addColorStop(0.4, `rgba(255,20,20,${0.55 * a})`); rg.addColorStop(1, 'rgba(255,0,0,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, R, 0, 6.29); g.fill();
      g.fillStyle = `rgba(255,220,200,${a})`; g.beginPath(); g.ellipse(x, y, 1.8, 1, 0, 0, 6.29); g.fill();
    });
    g.restore();
  }
  // D1：筆電程式碼：先在長方形小畫布上寫字，再一條一條（每條 2 像素高）照螢幕四個角的斜面貼上去；疊加發光、不畫底色、只在螢幕裡
  const lapLines = new Map();
  function lapLine(txt, rowH) {
    const key = txt + '|' + rowH;
    let o = lapLines.get(key);
    if (o) return o;
    const c = document.createElement('canvas'), x = c.getContext('2d'), font = `700 ${rowH * 0.72}px ui-monospace, Menlo, Consolas, monospace`, pad = 10;
    x.font = font; const cw = []; for (let i = 0; i <= txt.length; i++) cw.push(Math.ceil(x.measureText(txt.slice(0, i)).width));
    c.width = cw[txt.length] + pad * 2; c.height = Math.ceil(rowH + pad * 2);
    x.font = font; x.textBaseline = 'middle'; x.shadowColor = 'rgba(80,255,160,.9)'; x.shadowBlur = 6; x.fillStyle = `${F.lap.glow}${F.lap.a})`; x.fillText(txt, pad, c.height / 2);
    o = { cv: c, pad, cw };
    if (lapLines.size > 60) lapLines.clear();
    lapLines.set(key, o);
    return o;
  }
  function drawLaptop() {
    const L = F.lap, TW = lapTxt.width, TH = lapTxt.height, rows = L.rows, rowH = TH / rows;
    lapTg.setTransform(1, 0, 0, 1, 0, 0); lapTg.clearRect(0, 0, TW, TH);
    const off = (t * L.speed) % 1, first = Math.floor(t * L.speed);
    lapTg.font = `700 ${rowH * 0.72}px ui-monospace, Menlo, Consolas, monospace`; lapTg.textBaseline = 'middle';
    for (let i = 0; i < rows + 1; i++) {
      const n = first + i, y = (i - off + 0.5) * rowH, txt = lines[n % lines.length], isLast = i === rows - 1;
      const a = L.a * (i === 0 ? 1 - off : 1);
      // 工單69 效能：每行字連發光先畫好存起來（shadowBlur 每格畫 7 行很吃），打字中的最後一行用裁切顯示前幾個字
      const sp = lapLine(txt, rowH), shown = isLast ? Math.floor(off * txt.length) + 1 : txt.length;
      const cw = shown >= txt.length ? sp.cv.width : Math.min(sp.cv.width, sp.pad + sp.cw[shown]);
      lapTg.globalAlpha = a / L.a; lapTg.drawImage(sp.cv, 0, 0, cw, sp.cv.height, 8 - sp.pad, y - sp.cv.height / 2, cw, sp.cv.height); lapTg.globalAlpha = 1;
      if (n % 5 === 0 && i < rows - 1) lines[n % lines.length] = CODE[(Math.random() * CODE.length) | 0];
    }
    const box = lapCv.box, Q = box.Q.map(([x, y]) => [(x - box.bx) * lapCv.width / (+lapCv.style.width.replace("px", "")), (y - box.by) * lapCv.width / (+lapCv.style.width.replace("px", ""))]);
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, lapCv.width, lapCv.height);
    lg.save();
    lg.beginPath(); lg.moveTo(...Q[0]); Q.slice(1).forEach(q => lg.lineTo(...q)); lg.closePath(); lg.clip(); // 只在螢幕範圍
    // 工單69 四.3：先鋪一塊深綠螢幕蓋住背景圖上原本印的字（原圖不改），再畫捲動的程式碼
    if (!lapCv.scrBg) { const gr = lg.createLinearGradient(Q[0][0], Q[0][1], Q[2][0], Q[2][1]); gr.addColorStop(0, '#062b17'); gr.addColorStop(1, '#021409'); lapCv.scrBg = gr; }
    lg.fillStyle = lapCv.scrBg; lg.fill();
    lg.globalCompositeOperation = 'lighter';
    const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const S = 12, maxV = L.rowsK; // 工單69 效能：一條 12 像素（原本 2）：每條各自照斜面貼，看不出折角，少畫六分之五次
    for (let sy = 0; sy < TH * maxV; sy += S) {
      const v0 = sy / TH, v1 = (sy + S) / TH;
      const l0 = lerp(Q[0], Q[3], v0), r0 = lerp(Q[1], Q[2], v0), l1 = lerp(Q[0], Q[3], v1);
      // 這一條：原圖 (0,sy)-(TW,sy+S) → 左上 l0、右上 r0、左下 l1（仿射）
      lg.setTransform((r0[0] - l0[0]) / TW, (r0[1] - l0[1]) / TW, (l1[0] - l0[0]) / S, (l1[1] - l0[1]) / S, l0[0], l0[1]);
      lg.drawImage(lapTxt, 0, sy, TW, S, 0, 0, TW, S + 0.6);
    }
    lg.restore();
  }
  // D2：小故障像被駭：紅／青分離錯位、幾條橫向切片左右亂跳、一閃的掃描線雜訊、標題「駭」字閃一下；只畫在最上層小故障畫布（不整頁重畫）
  let glTitle = null;
  function drawGlitch() {
    if (t < glitchAt) { if (glitchOn) { gg.setTransform(1, 0, 0, 1, 0, 0); gg.clearRect(0, 0, glCv.width, glCv.height); glitchOn = false; } return; }
    const u = (t - glitchAt) / glitchLen;
    if (u > 1) { gg.setTransform(1, 0, 0, 1, 0, 0); gg.clearRect(0, 0, glCv.width, glCv.height); glitchOn = false; glitchAt = t + rnd(F.glitchEvery[0], F.glitchEvery[1]); glitchLen = rnd(F.glitchLen[0], F.glitchLen[1]); return; }
    if (!glitchOn) { glitchOn = true; gSeed = []; const n = 3 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) gSeed.push({ y: rnd(40, G0.H - 140), h: rnd(6, 26) }); }
    const K = glCv.width / G0.W, W = G0.W, H = G0.H;
    gg.setTransform(1, 0, 0, 1, 0, 0); gg.clearRect(0, 0, glCv.width, glCv.height); gg.setTransform(K, 0, 0, K, 0, 0);
    const ph = Math.floor(u * 6); // 一次故障裡跳 6 下
    // 1. 橫向切片左右亂跳（拿背景圖那一條往旁邊挪）
    for (const s of gSeed) {
      const dx = (((ph * 7 + s.y) % 5) - 2) * rnd(4, 10);
      const sy = (s.y - G0.bgY) / G0.k;
      gg.drawImage(img, 0, sy, F.imgW, s.h / G0.k, G0.bgX + dx, s.y, G0.bgW, s.h);
      // 2. 紅／青分離：同一條再疊一張紅、一張青，往兩邊錯開
      gg.save(); gg.globalCompositeOperation = 'lighter'; gg.globalAlpha = 0.55;
      gg.fillStyle = 'rgba(255,0,60,.35)'; gg.fillRect(dx + 4, s.y, W, s.h);
      gg.fillStyle = 'rgba(0,255,255,.3)'; gg.fillRect(dx - 4, s.y + 1, W, s.h);
      gg.restore();
    }
    // 3. 掃描線雜訊：細橫線一閃
    gg.save(); gg.globalAlpha = ph % 2 ? 0.28 : 0.14; gg.fillStyle = '#b8ffd8';
    for (let y = (ph * 3) % 4; y < H; y += 4) gg.fillRect(0, y, W, 1);
    gg.restore();
    for (let i = 0; i < 2; i++) { const y = rnd(0, H); gg.fillStyle = `rgba(255,255,255,${rnd(0.25, 0.6)})`; gg.fillRect(0, y, W, rnd(1, 3)); }
    // 4. 標題「駭」字閃一下：標題圖「駭」那一塊紅／青錯開
    const tEl = scr.querySelector('.home-title img');
    if (tEl && tEl.complete && tEl.naturalWidth) {
      const sr = scr.getBoundingClientRect(), r = tEl.getBoundingClientRect(), k = typeof stageK !== 'undefined' ? stageK : 1;
      const x = (r.left - sr.left) / k, y = (r.top - sr.top) / k, w = r.width / k, h = r.height / k;
      const cx0 = 0.6, cx1 = 0.8, nx = tEl.naturalWidth, ny = tEl.naturalHeight; // 「駭」大約在標題寬的 60%～80%
      const sx = nx * cx0, sw = nx * (cx1 - cx0), dx = x + w * cx0, dw = w * (cx1 - cx0), j = (ph % 2 ? 1 : -1) * 3;
      // 工單69 效能：變色濾鏡很吃（慢手機每格都套一次），改成第一次做好兩張變色小圖存起來
      if (!glTitle || glTitle.src !== tEl.src) {
        const mk = f => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw)); c.height = Math.max(1, Math.round(ny * 0.5)); const x = c.getContext('2d'); x.filter = f; x.drawImage(tEl, sx, ny * 0.25, sw, ny * 0.5, 0, 0, c.width, c.height); return c; };
        glTitle = { src: tEl.src, a: mk('hue-rotate(-60deg) saturate(3)'), b: mk('hue-rotate(120deg) saturate(3)') };
      }
      gg.save(); gg.globalCompositeOperation = 'lighter';
      gg.globalAlpha = 0.85; gg.drawImage(glTitle.a, dx + j, y + h * 0.25, dw, h * 0.5);
      gg.drawImage(glTitle.b, dx - j, y + h * 0.25 + 1, dw, h * 0.5);
      gg.restore();
    }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const fps = typeof SETTINGS !== 'undefined' && SETTINGS.saver ? F.saverFps : F.fps;
    if (now - last < 1000 / fps - 2) return;
    const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; t += dt;
    if (!ready || !G0) return;
    frames++;
    const fk = +cv.dataset.k || 1;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(fk, 0, 0, fk, 0, 0);
    const off = F.off || {}; // 測試用：F.off.stars＝1 就不畫星星（量效能用）
    if (!off.stars) drawStars(); if (!off.circuit) drawCircuit(); if (!off.beam) drawBeam(); if (!off.eyes) drawEyes(); if (!off.lap && frames % 2 === 0) drawLaptop(); // 工單69 效能：筆電字一秒更新 15 次就夠順 if (!off.glitch) drawGlitch();
  }
  function start() { if (raf) return; size(); last = 0; raf = requestAnimationFrame(frame); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const sync = () => { if (scr.classList.contains('hidden')) stop(); else start(); };
  new MutationObserver(sync).observe(scr, { attributes: true, attributeFilter: ['class'] });
  sync();
  // 測試用：跳到某個時間點（截圖看眼睛、故障）
  function at(o) { if (o.t != null) t = o.t; if (o.eye != null) { eyeAt = t - F.eyeLen / 2; eyeWho = o.eye; } if (o.glitch) { glitchAt = t; glitchLen = o.hold || 0.25; glitchOn = false; } }
  return { start, stop, size, at, get frames() { return frames; }, get stars() { return starsImg.length; }, get ready() { return ready; }, get geom() { return G0; } };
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
