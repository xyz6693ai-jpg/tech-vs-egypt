// 特效庫｜這款遊戲專用｜王身後圓盤＋象形文字牆被駭（工單28，董事長 12/13 定 B 駭客全息）
//   全部用程式畫，不用圖。只在「王出場過場」和「下一波王預告框」出現，戰鬥中不畫。
//   圓盤：中間是每隻王自己的符號，顏色跟著王的屬性，外圈象形文字像程式碼繞圈。五種風格可以切：
//     A 金色浮雕、B 駭客全息（預設）、C 一半被駭、D 星圖羅盤、E 紅色警報；每隻王可以各自選（per）。
//   牆：王出場前先是整面金褐色浮雕象形文字牆，王出現時文字一塊一塊變成青綠色發光的程式碼往下流。
// 用法：
//   FXLIB.bossdisc.draw(ctx, x, y, R, t, ch, P?)    ch＝第幾章的王（1～12），t＝出現後幾秒（前 P.inT 秒是進場動畫）
//   FXLIB.bossdisc.drawWall(ctx, x, y, W, H, t, hack, P?)  hack＝被駭進度 0～1（0＝整面浮雕、1＝全部變程式碼）
//   FXLIB.bossdisc.styleOf(ch, P?) → 'A'～'E'
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    style: 'B',        // 預設風格（A 金色浮雕／B 駭客全息／C 一半被駭／D 星圖羅盤／E 紅色警報）
    per: { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '', 7: '', 8: '', 9: '', 10: '', 11: '', 12: '' }, // 每隻王各自的風格（空的＝跟預設）
    preview: 7,        // 控制台預覽哪一隻（遊戲不用）
    size: 1,           // 大小（王身體高度的幾倍）
    spin: 1,           // 轉速
    glow: 1,           // 發光強度
    glyphN: 24,        // 外圈象形文字幾個
    scan: true,        // 掃描線
    code: true,        // 程式碼字繞圈
    inT: 0.7,          // 進場動畫幾秒
    alpha: 0.92,       // 整個圓盤多濃
    lineW: 1,          // 線粗細（倍數）
    bosses: {          // 每隻王：符號（施工線定）、顏色（跟著王的屬性／抗性）
      1: { sym: 'ankh', name: '安卡', col: '#c06bff' },       // 木乃伊王：生命之符
      2: { sym: 'scale', name: '天秤', col: '#c06bff' },      // 阿努比斯：秤亡者的心
      3: { sym: 'scarab', name: '凱布利', col: '#7dff5a' },   // 凱布利（工單37 改名）
      4: { sym: 'storm', name: '沙暴漩渦', col: '#ffe94d' },  // 賽特
      5: { sym: 'crook', name: '權杖與連枷', col: '#ff9a3c' }, // 甦醒的法老
      6: { sym: 'djed', name: '傑德柱', col: '#7dff5a' },     // 歐西里斯
      7: { sym: 'sun', name: '太陽圓盤', col: '#ff7a2e' },    // 太陽神拉
      8: { sym: 'eye', name: '荷魯斯之眼', col: '#7fd8ff' },  // 荷魯斯
      9: { sym: 'croc', name: '鱷魚眼', col: '#5fe0a0' },     // 索貝克
      10: { sym: 'moon', name: '月牙與筆', col: '#7fd8ff' },  // 托特
      11: { sym: 'snake', name: '盤蛇', col: '#c06bff' },     // 阿波菲斯
      12: { sym: 'gear', name: '齒輪核心', col: '#ff5a6a' },  // 遠古機械神
    },
    gold: '#e8b84a', goldDark: '#5a3c12',    // A 金色浮雕
    red: '#ff3040', alertTxt: '高威脅',       // E 紅色警報
    wall: { on: true, bright: 0.85, speed: 1, codeCol: '#3fffb0', cell: 26, relief: '#a8803e', base: '#2a1c0c' }, // 象形文字牆：亮度、被駭速度、程式碼顏色
  };
  const TAU = Math.PI * 2, cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  function styleOf(ch, p = P) { return (p.per && p.per[ch]) || p.style || 'B'; }
  function rgba(hex, a) { const h = hex.replace('#', ''); const f = h.length === 3 ? h.split('').map(x => x + x).join('') : h; return `rgba(${parseInt(f.slice(0, 2), 16)},${parseInt(f.slice(2, 4), 16)},${parseInt(f.slice(4, 6), 16)},${a})`; }

  /* ---------- 象形文字（10 個，程式畫的線條） ---------- */
  function glyph(c, i, x, y, s) {
    c.save(); c.translate(x, y); c.beginPath();
    switch (i % 10) {
      case 0: c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.8, s, 0); c.quadraticCurveTo(0, s * 0.6, -s, 0); c.moveTo(s * 0.25, 0); c.arc(0, 0, s * 0.25, 0, TAU); c.moveTo(-s * 0.2, s * 0.35); c.lineTo(-s * 0.4, s * 0.9); break; // 眼
      case 1: c.ellipse(0, -s * 0.5, s * 0.3, s * 0.4, 0, 0, TAU); c.moveTo(-s * 0.6, 0); c.lineTo(s * 0.6, 0); c.moveTo(0, -s * 0.1); c.lineTo(0, s); break; // 安卡
      case 2: c.moveTo(-s * 0.7, s * 0.6); c.lineTo(-s * 0.2, -s * 0.1); c.lineTo(s * 0.3, -s * 0.5); c.lineTo(s * 0.7, -s * 0.4); c.moveTo(-s * 0.2, -s * 0.1); c.lineTo(s * 0.5, s * 0.2); c.moveTo(-s * 0.3, s * 0.1); c.lineTo(-s * 0.4, s); break; // 鳥
      case 3: c.moveTo(-s, 0); for (let k = 0; k < 6; k++) c.lineTo(-s + (k + 1) * s / 3, k % 2 ? 0 : -s * 0.35); break; // 水
      case 4: c.moveTo(0, s); c.quadraticCurveTo(-s * 0.1, 0, 0, -s); c.quadraticCurveTo(s * 0.5, -s * 0.3, s * 0.1, s * 0.1); break; // 蘆葦
      case 5: c.arc(0, 0, s * 0.6, 0, TAU); c.moveTo(s * 0.15, 0); c.arc(0, 0, s * 0.15, 0, TAU); break; // 太陽
      case 6: c.moveTo(0, -s); c.lineTo(0, s); for (const yy of [-0.6, -0.35, -0.1]) { c.moveTo(-s * 0.45, yy * s); c.lineTo(s * 0.45, yy * s); } break; // 傑德
      case 7: c.moveTo(-s * 0.5, s); c.bezierCurveTo(s, s * 0.5, -s, -s * 0.3, s * 0.4, -s); break; // 蛇
      case 8: c.ellipse(0, 0, s * 0.45, s * 0.7, 0, 0, TAU); c.moveTo(0, -s * 0.7); c.lineTo(0, s * 0.7); c.moveTo(-s * 0.45, -s * 0.2); c.lineTo(-s * 0.85, -s * 0.5); c.moveTo(s * 0.45, -s * 0.2); c.lineTo(s * 0.85, -s * 0.5); break; // 甲蟲
      default: c.moveTo(0, s); c.quadraticCurveTo(s * 0.5, 0, 0, -s); c.quadraticCurveTo(-s * 0.2, 0, 0, s); break; // 羽毛
    }
    c.stroke(); c.restore();
  }

  /* ---------- 每隻王中間的符號 ---------- */
  function symbol(c, sym, s) {
    c.beginPath();
    switch (sym) {
      case 'ankh': c.ellipse(0, -s * 0.45, s * 0.28, s * 0.38, 0, 0, TAU); c.moveTo(-s * 0.6, 0); c.lineTo(s * 0.6, 0); c.moveTo(0, -s * 0.07); c.lineTo(0, s * 0.95); break;
      case 'scale': c.moveTo(0, -s * 0.8); c.lineTo(0, s * 0.8); c.moveTo(-s * 0.4, s * 0.8); c.lineTo(s * 0.4, s * 0.8); c.moveTo(-s * 0.8, -s * 0.5); c.lineTo(s * 0.8, -s * 0.5);
        for (const sx of [-1, 1]) { c.moveTo(sx * s * 0.8, -s * 0.5); c.lineTo(sx * s * 0.55, s * 0.05); c.moveTo(sx * s * 0.8, -s * 0.5); c.lineTo(sx * s * 1.05, s * 0.05); c.moveTo(sx * s * 0.5, s * 0.05); c.quadraticCurveTo(sx * s * 0.8, s * 0.35, sx * s * 1.1, s * 0.05); } break;
      case 'scarab': c.ellipse(0, s * 0.1, s * 0.42, s * 0.62, 0, 0, TAU); c.moveTo(0, -s * 0.52); c.lineTo(0, s * 0.72); c.moveTo(s * 0.25, -s * 0.62); c.arc(0, -s * 0.62, s * 0.25, 0, Math.PI, true);
        for (const sx of [-1, 1]) for (const yy of [-0.2, 0.15, 0.5]) { c.moveTo(sx * s * 0.42, yy * s); c.lineTo(sx * s * 0.85, (yy - 0.25) * s); } break;
      case 'storm': for (let k = 0; k <= 60; k++) { const a = k / 60 * TAU * 2.4, r = s * (0.08 + k / 60 * 0.9); k ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } break;
      case 'crook': c.moveTo(-s * 0.6, s * 0.9); c.lineTo(s * 0.4, -s * 0.5); c.arc(s * 0.6, -s * 0.5, s * 0.2, Math.PI, 0); c.lineTo(s * 0.8, -s * 0.35);
        c.moveTo(s * 0.6, s * 0.9); c.lineTo(-s * 0.4, -s * 0.5); for (let k = 0; k < 3; k++) { c.moveTo(-s * 0.4, -s * 0.5); c.lineTo(-s * (0.7 + k * 0.1), -s * (0.2 - k * 0.15)); } break;
      case 'djed': c.moveTo(-s * 0.25, s * 0.95); c.lineTo(-s * 0.25, -s * 0.3); c.moveTo(s * 0.25, s * 0.95); c.lineTo(s * 0.25, -s * 0.3); c.moveTo(-s * 0.5, s * 0.95); c.lineTo(s * 0.5, s * 0.95);
        for (const yy of [-0.85, -0.6, -0.35]) { c.moveTo(-s * 0.6, yy * s); c.lineTo(s * 0.6, yy * s); } c.moveTo(-s * 0.35, -s * 0.95); c.lineTo(s * 0.35, -s * 0.95); break;
      case 'sun': c.arc(0, 0, s * 0.45, 0, TAU); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; c.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6); c.lineTo(Math.cos(a) * s * (k % 2 ? 0.85 : 1), Math.sin(a) * s * (k % 2 ? 0.85 : 1)); } break;
      case 'eye': c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.75, s, 0); c.quadraticCurveTo(0, s * 0.55, -s, 0); c.moveTo(s * 0.28, 0); c.arc(0, 0, s * 0.28, 0, TAU);
        c.moveTo(-s * 0.15, s * 0.35); c.lineTo(-s * 0.2, s * 0.95); c.moveTo(s * 0.1, s * 0.38); c.quadraticCurveTo(s * 0.4, s * 0.9, s * 0.75, s * 0.7); c.moveTo(-s, -s * 0.45); c.quadraticCurveTo(0, -s * 0.95, s * 0.9, -s * 0.5); break;
      case 'croc': c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.7, s, 0); c.quadraticCurveTo(0, s * 0.7, -s, 0); c.moveTo(s * 0.12, -s * 0.38); c.quadraticCurveTo(s * 0.22, 0, s * 0.12, s * 0.38); c.quadraticCurveTo(0, 0, s * 0.12, -s * 0.38);
        for (let k = 0; k < 5; k++) { c.moveTo(-s * 0.9 + k * s * 0.42, -s * 0.62); c.lineTo(-s * 0.7 + k * s * 0.42, -s * 0.85); } break;
      case 'moon': c.arc(0, 0, s * 0.75, Math.PI * 0.6, Math.PI * 1.9); c.arc(s * 0.25, -s * 0.05, s * 0.55, Math.PI * 1.75, Math.PI * 0.75, true); c.moveTo(-s * 0.1, s * 0.9); c.lineTo(s * 0.55, -s * 0.2); c.lineTo(s * 0.65, -s * 0.05); break;
      case 'snake': c.moveTo(-s * 0.8, s * 0.8); c.bezierCurveTo(s * 0.9, s * 0.8, s * 0.9, -s * 0.1, 0, -s * 0.1); c.bezierCurveTo(-s * 0.9, -s * 0.1, -s * 0.6, -s * 0.85, s * 0.3, -s * 0.8); c.moveTo(s * 0.45, -s * 0.8); c.arc(s * 0.3, -s * 0.8, s * 0.15, 0, TAU); break;
      case 'gear': for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU, r = s * (k % 2 ? 0.7 : 0.9); const a2 = a + TAU / 32; k ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); } c.closePath(); c.moveTo(s * 0.3, 0); c.arc(0, 0, s * 0.3, 0, TAU); break;
      default: c.arc(0, 0, s * 0.6, 0, TAU);
    }
    c.stroke();
  }

  /* ---------- 圓盤 ---------- */
  const CODE = '01ABCDEF<>/{}#$%&01';
  function ringText(c, txt, R, a0, fs) { const n = txt.length; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; c.save(); c.rotate(a); c.translate(0, -R); c.fillText(txt[i], 0, 0); c.restore(); } }
  function codeStr(n, seed) { let s = ''; for (let i = 0; i < n; i++) s += CODE[Math.floor(hash(i * 7.3 + seed) * CODE.length)]; return s; }
  // B 駭客全息（也給 E 用，換顏色＋抖動）
  function holo(c, R, t, p, col, ch, alert) {
    const sp = t * p.spin, lw = Math.max(1, R * 0.018 * p.lineW), G = p.glow;
    const flick = alert ? (Math.floor(t * 20) % 7 === 0 ? 0.6 : 1) : 0.92 + 0.08 * Math.sin(t * 37);
    c.globalAlpha *= flick;
    const bg = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.15); bg.addColorStop(0, rgba(col, 0.28 * G)); bg.addColorStop(0.7, rgba(col, 0.1 * G)); bg.addColorStop(1, rgba(col, 0));
    c.fillStyle = bg; c.beginPath(); c.arc(0, 0, R * 1.15, 0, TAU); c.fill();
    c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round';
    // 外圈：一段一段的弧，轉
    c.lineWidth = lw * 2.2; const segs = alert ? 12 : 8;
    for (let i = 0; i < segs; i++) { const a = sp * 0.35 + i / segs * TAU; c.beginPath(); c.arc(0, 0, R, a, a + TAU / segs * (alert ? 0.5 : 0.72)); c.stroke(); }
    c.lineWidth = lw * 0.8; c.beginPath(); c.arc(0, 0, R * 1.06, 0, TAU); c.globalAlpha *= 0.5; c.stroke(); c.globalAlpha /= 0.5;
    // 象形文字繞圈（反方向）
    c.lineWidth = lw * 1.1; const n = Math.max(4, Math.round(p.glyphN));
    for (let i = 0; i < n; i++) { const a = -sp * 0.18 + i / n * TAU; c.save(); c.rotate(a); glyph(c, i + ch * 3, 0, -R * 0.86, R * 0.065); c.restore(); }
    // 程式碼繞圈 or 高威脅字
    if (p.code || alert) {
      const fs = Math.max(6, R * 0.075); c.font = `800 ${fs}px ui-monospace, Menlo, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.globalAlpha *= 0.85; ringText(c, alert ? (`▲${p.alertTxt}▲HIGH THREAT`).repeat(2) : codeStr(Math.round(R * 0.72 * TAU / (fs * 0.75)), Math.floor(t * 6) + ch), R * 0.73, sp * 0.45, fs); c.globalAlpha /= 0.85;
    }
    // 內圈＋刻度
    c.lineWidth = lw; c.beginPath(); c.arc(0, 0, R * 0.62, 0, TAU); c.stroke();
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU + sp * 0.1, r1 = R * 0.62, r2 = R * (i % 3 ? 0.66 : 0.69); c.beginPath(); c.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); c.stroke(); }
    // 中間符號：光暈＋白芯
    const s = R * 0.36, sym = (p.bosses[ch] || {}).sym;
    c.save(); c.lineJoin = 'round';
    c.globalAlpha *= 0.35 * G; c.lineWidth = lw * 7; symbol(c, sym, s); c.globalAlpha /= 0.35 * G;
    c.lineWidth = lw * 2.6; symbol(c, sym, s);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = lw * 0.9; symbol(c, sym, s);
    c.restore();
    // 掃描線
    if (p.scan) {
      c.save(); c.beginPath(); c.arc(0, 0, R * 1.02, 0, TAU); c.clip();
      const y = ((t * 0.6) % 1) * R * 2.4 - R * 1.2, gr = c.createLinearGradient(0, y - R * 0.12, 0, y + R * 0.02);
      gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, 0.45 * G)); c.fillStyle = gr; c.fillRect(-R * 1.2, y - R * 0.12, R * 2.4, R * 0.14);
      c.globalAlpha *= 0.12; for (let yy = -R; yy < R; yy += Math.max(2, R * 0.035)) c.fillRect(-R, yy, R * 2, 1);
      c.restore();
    }
  }
  // A 金色浮雕
  function relief(c, R, t, p, col, ch) {
    const sp = t * p.spin * 0.3, lw = Math.max(1, R * 0.018 * p.lineW);
    const g = c.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R * 1.08);
    g.addColorStop(0, '#fff0b8'); g.addColorStop(0.35, p.gold); g.addColorStop(1, p.goldDark);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.04, 0, TAU); c.fill();
    c.strokeStyle = p.goldDark; c.lineWidth = lw * 2; c.stroke();
    c.fillStyle = 'rgba(60,36,8,.35)'; c.beginPath(); c.arc(0, 0, R * 0.74, 0, TAU); c.arc(0, 0, R * 0.96, 0, TAU, true); c.fill();
    const emb = (fn) => { c.save(); c.translate(lw * 0.9, lw * 0.9); c.strokeStyle = 'rgba(50,30,6,.85)'; fn(); c.restore(); c.save(); c.translate(-lw * 0.6, -lw * 0.6); c.strokeStyle = 'rgba(255,246,210,.8)'; fn(); c.restore(); c.strokeStyle = p.gold; fn(); };
    c.lineWidth = lw * 1.3; const n = Math.max(4, Math.round(p.glyphN));
    emb(() => { for (let i = 0; i < n; i++) { const a = sp + i / n * TAU; c.save(); c.rotate(a); glyph(c, i + ch * 3, 0, -R * 0.85, R * 0.07); c.restore(); } });
    c.lineWidth = lw * 1.2; emb(() => { c.beginPath(); c.arc(0, 0, R * 0.7, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, R * 0.99, 0, TAU); c.stroke(); });
    c.lineJoin = 'round'; c.lineWidth = lw * 3; emb(() => symbol(c, (p.bosses[ch] || {}).sym, R * 0.38));
    c.strokeStyle = col; c.globalAlpha *= 0.55; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, R * 0.62, 0, TAU); c.stroke(); c.globalAlpha /= 0.55; // 一圈王的屬性色
    const sh = c.createLinearGradient(-R, -R, R, R), u = ((t * 0.25) % 1.6) - 0.3; // 金屬反光掃過
    sh.addColorStop(cl(u - 0.08, 0, 1), 'rgba(255,255,255,0)'); sh.addColorStop(cl(u, 0, 1), `rgba(255,250,220,${0.35 * p.glow})`); sh.addColorStop(cl(u + 0.08, 0, 1), 'rgba(255,255,255,0)');
    c.fillStyle = sh; c.beginPath(); c.arc(0, 0, R * 1.04, 0, TAU); c.fill();
  }
  // D 星圖羅盤
  function star(c, R, t, p, col, ch) {
    const sp = t * p.spin, lw = Math.max(0.8, R * 0.01 * p.lineW);
    const bg = c.createRadialGradient(0, 0, 0, 0, 0, R * 1.1); bg.addColorStop(0, rgba('#0a1430', 0.75)); bg.addColorStop(1, rgba('#0a1430', 0)); c.fillStyle = bg; c.beginPath(); c.arc(0, 0, R * 1.1, 0, TAU); c.fill();
    c.strokeStyle = col; c.fillStyle = col;
    for (const [r, k] of [[1, 0.2], [0.92, -0.12], [0.8, 0.08], [0.62, -0.05], [0.45, 0.15]]) {
      c.lineWidth = lw; c.globalAlpha *= 0.7; c.beginPath(); c.arc(0, 0, R * r, 0, TAU); c.stroke(); c.globalAlpha /= 0.7;
      const n = Math.round(24 * r); for (let i = 0; i < n; i++) { const a = sp * k + i / n * TAU, l = i % 4 ? 0.02 : 0.05; c.beginPath(); c.moveTo(Math.cos(a) * R * r, Math.sin(a) * R * r); c.lineTo(Math.cos(a) * R * (r - l), Math.sin(a) * R * (r - l)); c.stroke(); }
    }
    c.lineWidth = lw * 1.4; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + sp * 0.03, L = i % 2 ? 0.55 : 1.12; c.beginPath(); c.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2); c.lineTo(Math.cos(a) * R * L, Math.sin(a) * R * L); c.globalAlpha *= 0.5; c.stroke(); c.globalAlpha /= 0.5; }
    const pts = []; for (let i = 0; i < 9; i++) { const a = hash(ch * 31 + i) * TAU + sp * 0.06, r = R * (0.5 + hash(ch * 17 + i * 3) * 0.45); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    c.lineWidth = lw; c.globalAlpha *= 0.6; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); c.globalAlpha /= 0.6;
    pts.forEach((q, i) => { const tw = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7); c.globalAlpha *= tw; c.beginPath(); c.arc(q[0], q[1], R * 0.022 * p.glow + 1, 0, TAU); c.fill(); c.globalAlpha /= tw; });
    const n = Math.max(4, Math.round(p.glyphN)); c.lineWidth = lw; for (let i = 0; i < n; i++) { const a = -sp * 0.1 + i / n * TAU; c.save(); c.rotate(a); glyph(c, i + ch, 0, -R * 0.71, R * 0.045); c.restore(); }
    c.lineJoin = 'round'; c.lineWidth = lw * 2.2; symbol(c, (p.bosses[ch] || {}).sym, R * 0.3); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = lw * 0.8; symbol(c, (p.bosses[ch] || {}).sym, R * 0.3);
  }
  function draw(c, x, y, R, t, ch, p = P) {
    const st = styleOf(ch, p), col = ((p.bosses || P.bosses)[ch] || {}).col || '#3fe0e8';
    const k = p.inT > 0 ? cl(t / p.inT, 0, 1) : 1, e = easeOut(k);
    if (k <= 0) return;
    c.save(); c.translate(x, y); c.globalAlpha *= p.alpha * k;
    c.scale(0.55 + 0.45 * e, 0.55 + 0.45 * e); c.rotate((1 - e) * -1.2);
    if (st === 'A') relief(c, R, t, p, col, ch);
    else if (st === 'C') { // 一半被駭：左半金色浮雕、右半全息，中間一道會抖的裂縫
      const j = (Math.floor(t * 12) % 5 === 0 ? (hash(Math.floor(t * 12)) - 0.5) * R * 0.08 : 0);
      c.save(); c.beginPath(); c.rect(-R * 1.3, -R * 1.3, R * 1.3 + j, R * 2.6); c.clip(); relief(c, R, t, p, col, ch); c.restore();
      c.save(); c.beginPath(); c.rect(j, -R * 1.3, R * 1.3, R * 2.6); c.clip(); holo(c, R, t, p, col, ch, false); c.restore();
      c.strokeStyle = rgba(col, 0.9); c.lineWidth = Math.max(1, R * 0.012); c.beginPath();
      for (let i = 0; i <= 12; i++) { const yy = -R * 1.05 + i / 12 * R * 2.1; c.lineTo(j + (hash(i + Math.floor(t * 10)) - 0.5) * R * 0.06, yy); } c.stroke();
    } else if (st === 'D') star(c, R, t, p, col, ch);
    else if (st === 'E') { const jx = Math.floor(t * 15) % 4 === 0 ? (hash(Math.floor(t * 15)) - 0.5) * R * 0.06 : 0; c.translate(jx, 0); holo(c, R, t, p, p.red, ch, true); }
    else holo(c, R, t, p, col, ch, false);
    c.restore();
  }

  /* ---------- 象形文字牆被駭 ---------- */
  function drawWall(c, x0, y0, W, H, t, hack, p = P) {
    const Wp = p.wall, s = Math.max(10, Wp.cell), cols = Math.ceil(W / s) + 1, rows = Math.ceil(H / s) + 1, B = Wp.bright;
    c.save(); c.beginPath(); c.rect(x0, y0, W, H); c.clip();
    c.fillStyle = Wp.base; c.fillRect(x0, y0, W, H);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const n = i * 131 + j * 17, cx = x0 + i * s + s / 2, cy = y0 + j * s + s / 2;
      // 每塊被駭的時間：從左往右一欄一欄（加一點亂數）
      const th = (i / cols) * 0.7 + hash(n) * 0.3, on = hack * Wp.speed * 1.15 - th;
      if (on <= 0) { // 浮雕
        c.fillStyle = `rgba(0,0,0,${0.18})`; c.fillRect(cx - s / 2 + 1, cy - s / 2 + 1, s - 2, s - 2);
        c.lineWidth = Math.max(1, s * 0.07);
        c.strokeStyle = 'rgba(20,12,2,.9)'; glyph(c, n, cx + 1, cy + 1, s * 0.3);
        c.strokeStyle = rgba(Wp.relief, cl(B, 0, 1)); glyph(c, n, cx, cy, s * 0.3);
        c.strokeStyle = `rgba(255,236,190,${0.35 * B})`; glyph(c, n, cx - 0.6, cy - 0.6, s * 0.3);
      } else { // 程式碼往下流
        const a = cl(on * 4, 0, 1);
        c.fillStyle = `rgba(2,20,16,${0.85 * a})`; c.fillRect(cx - s / 2, cy - s / 2, s, s);
        const fs = s * 0.42, drop = (t * 2.2 * Wp.speed + hash(i) * 5) % 1;
        c.font = `700 ${fs}px ui-monospace, Menlo, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
        for (let k = 0; k < 2; k++) {
          const yy = cy - s / 2 + ((drop + k * 0.5) % 1) * s, ch = CODE[Math.floor(hash(n + Math.floor(t * 8) + k) * CODE.length)];
          c.fillStyle = rgba(Wp.codeCol, a * (k ? 0.55 : 1) * cl(B + 0.2, 0, 1)); c.fillText(ch, cx, yy);
        }
        if (on < 0.12) { c.fillStyle = rgba(Wp.codeCol, (0.12 - on) * 5); c.fillRect(cx - s / 2, cy - s / 2, s, s); } // 剛被駭：閃一下
      }
    }
    c.restore();
  }
  FXLIB.bossdisc = { P, draw, drawWall, styleOf, symbol, glyph };
})(typeof window !== 'undefined' ? window : globalThis);
