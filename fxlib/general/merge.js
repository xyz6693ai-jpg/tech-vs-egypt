// 特效庫｜通用｜合成（兩件一樣的合成一件，挑款 5 合成 C）：
//   發光的程式碼字從四周被吸進道具中間 → 「砰」白／青／金分層強光＋光芒條 → 六角形衝擊波往外擴 → 小碎光
// 獨立檔案，不靠遊戲的任何東西。遊戲：js/fx.js 的 fxDrawMerge（款 4）改成叫這裡。
// e＝{ x, y, w, h 道具框, tier 合成後幾階, t 還剩幾秒, max 總秒數, seed 亂數種子, el 屬性（fire/ice/poison/bolt/curse，沒有就照青／金）}
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    time: [0, 0, 1.05, 1.15, 1.3, 1.6],  // 合成到 1～5 階各演多久（秒）
    size: [0, 0, 1, 1.15, 1.35, 1.7],    // 合成到 1～5 階的大小倍數
    scale: 1.05,                          // 全部再放大幾倍（工單26：董事長 16:44）
    timeMul: 1.25,                        // 工單26：整段慢幾倍（董事長 16:44 要遊戲裡也慢 25%；遊戲真的吃這個）
    pull: 0.5,                            // 前面幾秒在「吸」（照 2 階的長度算）
    glyphs: '01{}<>/#=;$&*[]()=>!?%01010110xA3F9C',
    glyphN: 39, glyphPerTier: 4,          // 字的數量：14＋每階 4 個
    glyphSize: [7, 14],                   // 字多大
    glyphCols: ['#7ff4ff', '#35e0e8', '#ffffff'], glyphMix: [0.7, 0.88], // 字的顏色（七成淡青、兩成青、一成白；工單36：綠 #7dff9a 改青）
    trail: 4,                             // 字的拖尾幾段
    core: 'rgba(53,224,232,.5)',          // 吸的時候中間越來越亮的顏色
    layers: [['255,215,106', 1.6, 1.4, 0.55], ['53,224,232', 1.1, 1, 0.7], ['255,255,255', 0.7, 0.4, 0.9]], // 砰的三層光：顏色、大小、變大、濃度
    rays: 10, rayCol: '#fff6c0', rayLen: 90, // 光芒條
    hexCol: '#4af0ff', hexGlow: '#35e0e8', hexReach: 95, hexWidth: 3, hex2At: 4, // 六角形衝擊波（4 階起兩圈；工單35：綠 #96d35f 改駭客青 #4af0ff，免得跟毒的綠搞混）
    sparks: 12, sparkCol: '#fff6c0', sparkReach: 120, // 小碎光    // 工單62 C1：道具有屬性（天生屬性、帶編譯邊的武器、屬性遺物）時整套換屬性色；沒屬性照上面的青／金
    // 每個屬性：字三色、中間吸光、砰的外兩層光（RGB）、光芒條、六角形衝擊波＋光暈、小碎光
    elem: {
      fire:   { glyphCols: ['#ffb07a', '#ff6a2a', '#ffffff'], core: 'rgba(255,106,42,.5)',  layers: ['255,150,60', '255,90,40'],  rayCol: '#ffe0b0', hexCol: '#ff7a3a', hexGlow: '#ff4a1d', sparkCol: '#ffd0a0' },
      ice:    { glyphCols: ['#bff0ff', '#5fd0ff', '#ffffff'], core: 'rgba(95,208,255,.5)',  layers: ['170,230,255', '80,180,255'], rayCol: '#e6fbff', hexCol: '#7fe0ff', hexGlow: '#3aa6ff', sparkCol: '#e6fbff' },
      poison: { glyphCols: ['#c8ff9a', '#5dff6a', '#ffffff'], core: 'rgba(93,255,106,.45)', layers: ['200,255,120', '90,230,80'], rayCol: '#eaffc8', hexCol: '#7de84a', hexGlow: '#2fae3a', sparkCol: '#d8ff7a' },
      bolt:   { glyphCols: ['#fff3a0', '#ffe14a', '#ffffff'], core: 'rgba(255,225,74,.5)',  layers: ['255,240,150', '255,200,40'], rayCol: '#fffbd0', hexCol: '#ffe14a', hexGlow: '#ffb800', sparkCol: '#fffbd0' },
      curse:  { glyphCols: ['#e0b0ff', '#b45cff', '#ffffff'], core: 'rgba(180,92,255,.5)',  layers: ['230,170,255', '170,80,255'], rayCol: '#f0c8ff', hexCol: '#c264ff', hexGlow: '#7a2cff', sparkCol: '#f0c8ff' },
    },
  };
  const ELM = {}; // 屬性版的 P（做一次就留著）
  function elemP(el) {
    if (!el || !P.elem[el]) return P;
    if (ELM[el]) return ELM[el];
    const X = P.elem[el], M = Object.assign({}, P, X);
    M.layers = [[X.layers[0], P.layers[0][1], P.layers[0][2], P.layers[0][3]], [X.layers[1], P.layers[1][1], P.layers[1][2], P.layers[1][3]], P.layers[2]]; // 最裡面那層照舊白
    return (ELM[el] = M);
  }
  function hash(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  function hexPath(c, x, y, r) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
  function draw(c, e, M = P) {
    if (M === P && e.el) M = elemP(e.el); // 工單62 C1
    const T = Math.min(5, e.tier), k = (M.size[T] || 1) * M.scale, lt = e.max - e.t, Pt = M.pull * e.max / M.time[2];
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, R0 = Math.max(e.w, e.h) * 0.5, sd = Math.floor((e.seed || 0) * 100);
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (lt < Pt + 0.04) { // 1) 程式碼從四周被吸進來（有拖尾）
      const n = M.glyphN + T * M.glyphPerTier;
      for (let i = 0; i < n; i++) {
        const h = j => hash(i * 7 + sd + j);
        const ch = M.glyphs[Math.floor(h(1) * M.glyphs.length)], size = M.glyphSize[0] + h(2) * (M.glyphSize[1] - M.glyphSize[0]), sp = 0.7 + h(3) * 0.6, a0 = h(4) * Math.PI * 2;
        const col = h(5) < M.glyphMix[0] ? M.glyphCols[0] : h(5) < M.glyphMix[1] ? M.glyphCols[1] : M.glyphCols[2];
        c.font = `900 ${size}px ui-monospace, Menlo, monospace`;
        for (let j = M.trail; j >= 0; j--) {
          const u = Math.max(0, Math.min(1, (lt - j * 0.025) / Pt * sp * 1.15 - h(6) * 0.25));
          if (u <= 0 || u >= 1) continue;
          const R = (1 - u * u) * (R0 * 1.6 + 40 * k + h(7) * 30), a = a0 + u * 1.5;
          c.globalAlpha = j ? (M.trail + 1 - j) / (M.trail + 1) * 0.22 : 0.95; c.fillStyle = col;
          c.fillText(ch, cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.75);
        }
      }
      const g = Math.min(1, lt / Pt); // 中間越來越亮
      c.globalAlpha = 0.25 + 0.45 * g; c.fillStyle = M.core; c.beginPath(); c.arc(cx, cy, R0 * (0.6 + 0.4 * g), 0, Math.PI * 2); c.fill();
    }
    const b = lt - Pt;
    if (b > -0.06) { // 2) 砰：分層強光＋光芒條
      const q = Math.max(0, Math.min(1, b / (e.max - Pt))), pre = b < 0 ? (b + 0.06) / 0.06 : 1;
      c.globalCompositeOperation = 'lighter';
      for (const [col, r0, rg, al] of M.layers) {
        const RR = R0 * (r0 + q * rg) * k, gr = c.createRadialGradient(cx, cy, 0, cx, cy, RR);
        gr.addColorStop(0, `rgba(${col},${al * (1 - q) * pre})`); gr.addColorStop(1, `rgba(${col},0)`);
        c.globalAlpha = 1; c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, RR, 0, Math.PI * 2); c.fill();
      }
      if (q < 0.5) { c.save(); c.translate(cx, cy); c.globalAlpha = (1 - q * 2) * pre; c.fillStyle = M.rayCol; for (let i = 0; i < M.rays; i++) { c.rotate(Math.PI * 2 / M.rays); const L = (R0 * 0.8 + q * M.rayLen * (0.6 + hash(i + sd) * 0.6)) * k; c.beginPath(); c.moveTo(0, -2); c.lineTo(L, 0); c.lineTo(0, 2); c.fill(); } c.restore(); }
      c.globalCompositeOperation = 'source-over';
      if (b > 0) { // 3) 六角形衝擊波
        for (let i = 0; i < (T >= M.hex2At ? 2 : 1); i++) {
          const qq = Math.max(0, Math.min(1, q - i * 0.15)); if (qq <= 0 || qq >= 1) continue;
          c.globalAlpha = 1 - qq; c.strokeStyle = M.hexCol; c.lineWidth = M.hexWidth * (1 - qq) + 0.6; c.shadowColor = M.hexGlow; c.shadowBlur = 10;
          hexPath(c, cx, cy, (R0 * 0.5 + qq * M.hexReach) * k); c.stroke(); c.shadowBlur = 0;
        }
        if (q < 0.6) { c.fillStyle = M.sparkCol; for (let i = 0; i < M.sparks; i++) { const a = i / M.sparks * Math.PI * 2 + hash(i + sd), d = R0 * 0.4 + q * M.sparkReach * (0.5 + hash(i + 3 + sd)) * k; c.globalAlpha = 1 - q / 0.6; c.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 2, 2); } }
      }
    }
    c.restore();
  }
  FXLIB.merge = {
    P, draw, hash, hexPath, elemP,
    time(tier, p = P) { return (p.time[Math.min(5, tier)] || 0.7) * (p.timeMul || 1); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
