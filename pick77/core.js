/* 工單77 挑款頁共用：畫布、時間、光（一律漸層）、粒子、鏡頭、下面那排按鈕。只給 clearpick.html／washpick.html 用，跟遊戲無關 */
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));           // t 在 a～b 走到幾成
const eo = k => 1 - Math.pow(1 - k, 3), eo5 = k => 1 - Math.pow(1 - k, 5), ei = k => k * k * k, eio = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const back = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const rand = (a, b) => a + Math.random() * (b - a);
const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/* ---------- 圖 ---------- */
const IMG = {};
function loadImgs(map) { return Promise.all(Object.entries(map).map(([k, src]) => new Promise(res => { const im = new Image(); if (location.protocol !== 'file:') im.crossOrigin = 'anonymous'; /* 預覽站會把圖當外站圖，不加這行畫布會被鎖 */ im.onload = () => { IMG[k] = im; res(); }; im.onerror = () => { console.error('圖沒載到', src); res(); }; im.src = src; }))); }

/* ---------- 光：全部先畫成漸層小圖，之後只貼圖（不用 shadowBlur、不用 filter） ---------- */
const _spr = new Map();
function cached(key, make) { let s = _spr.get(key); if (!s) { s = make(); _spr.set(key, s); } return s; }
const CYAN = [53, 224, 232], GOLD = [255, 196, 74], WHITE = [255, 255, 255], EMBER = [255, 138, 40], VIOLET = [176, 87, 255];
function glowSpr(c) { return cached('g' + c, () => { const s = mk(128, 128), x = s.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); const hot = c.map(v => Math.round(v + (255 - v) * .75)); g.addColorStop(0, rgba(hot, 1)); g.addColorStop(.12, rgba(hot, .8)); g.addColorStop(.32, rgba(c, .36)); g.addColorStop(.62, rgba(c, .1)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return s; }); }
function hazeSpr(c) { return cached('h' + c, () => { const s = mk(128, 128), x = s.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, rgba(c, Math.pow(Math.cos(i / 8 * Math.PI / 2), 2).toFixed(3))); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return s; }); } // 沒有白心的一大片淡光
function ringSpr(c) { return cached('r' + c, () => { const s = mk(256, 256), x = s.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, rgba(c, 0)); g.addColorStop(.36, rgba(c, .03)); g.addColorStop(.62, rgba(c, .16)); g.addColorStop(.78, rgba(c.map(v => Math.round(v + (255 - v) * .5)), .5)); g.addColorStop(.88, rgba(c, .16)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return s; }); }
function raySpr(c) { // 從左邊中間射出去的一道光：左亮右淡、上下也淡掉
  return cached('y' + c, () => { const W = 256, H = 64, s = mk(W, H), x = s.getContext('2d'), d = x.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i / W, half = .06 + .94 * u, v = Math.abs(j - H / 2 + .5) / (H / 2) / half, a = v >= 1 ? 0 : Math.pow(1 - v, 1.8) * Math.pow(1 - u, 1.5), hot = Math.max(0, 1 - u * 2.2) * .7, o = (j * W + i) * 4; for (let k = 0; k < 3; k++) d.data[o + k] = c[k] + (255 - c[k]) * hot; d.data[o + 3] = a * 255; } x.putImageData(d, 0, 0); return s; });
}
function beamSpr(c, core = .1) { // 直的光柱：中間白、往兩側變淡（左右方向的漸層）
  return cached('b' + c + core, () => { const s = mk(128, 4), x = s.getContext('2d'), g = x.createLinearGradient(0, 0, 128, 0); const hot = c.map(v => Math.round(v + (255 - v) * .85)); for (const [p, a, h] of [[0, 0], [.18, .05], [.34, .22], [.5 - core, .7], [.5, 1, 1], [.5 + core, .7], [.66, .22], [.82, .05], [1, 0]]) g.addColorStop(p, rgba(h ? hot : c, a)); x.fillStyle = g; x.fillRect(0, 0, 128, 4); return s; });
}
function streakSpr(c) { return cached('s' + c, () => { const s = mk(64, 16), x = s.getContext('2d'); const d = x.createImageData(64, 16); for (let j = 0; j < 16; j++) for (let i = 0; i < 64; i++) { const u = i / 63, v = Math.abs(j - 7.5) / 7.5, a = Math.pow(u, 1.6) * Math.pow(Math.max(0, 1 - v / (.25 + .75 * u)), 1.5) * (1 - Math.max(0, (u - .9) * 10)), hot = Math.pow(u, 4) * .8, o = (j * 64 + i) * 4; for (let k = 0; k < 3; k++) d.data[o + k] = c[k] + (255 - c[k]) * hot; d.data[o + 3] = a * 255; } x.putImageData(d, 0, 0); return s; }); }
function puffSpr(c) { return cached('p' + c, () => { const s = mk(128, 128), x = s.getContext('2d'), R = mulberry(c[0] * 7 + c[2]); for (let i = 0; i < 9; i++) { const a = R() * TAU, d = R() * 26, r = 24 + R() * 14, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d, g = x.createRadialGradient(px - r * .2, py - r * .3, 0, px, py, r); const k = c.map(v => Math.min(255, Math.round(v * (.85 + R() * .3)))); g.addColorStop(0, rgba(k, .42)); g.addColorStop(.5, rgba(k, .2)); g.addColorStop(1, rgba(k, 0)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return s; }); }
function add(c, spr, x, y, w, h, a, rot = 0) { if (a <= .004) return; const o = c.globalAlpha; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a) * o; if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(spr, -w / 2, -h / 2, w, h); c.restore(); } else c.drawImage(spr, x - w / 2, y - h / 2, w, h); c.globalAlpha = o; c.globalCompositeOperation = 'source-over'; }
const glow = (c, col, x, y, r, a) => add(c, glowSpr(col), x, y, r * 2, r * 2, a);
function ray(c, col, x, y, ang, len, wid, a) { if (a <= .004) return; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a); c.translate(x, y); c.rotate(ang); c.drawImage(raySpr(col), 0, -wid / 2, len, wid); c.restore(); }

/* ---------- 粒子：大小、速度、壽命都有變化；上限 220 顆 ---------- */
class Parts {
  constructor(max = 220) { this.a = []; this.max = max; }
  clear() { this.a.length = 0; }
  add(p) { if (this.a.length >= this.max) return; p.t = -(p.delay || 0); p.vx = p.vx || 0; p.vy = p.vy || 0; p.g = p.g || 0; p.drag = p.drag || 0; p.rot = p.rot || 0; p.vr = p.vr || 0; p.al = p.al == null ? 1 : p.al; this.a.push(p); }
  step(dt) { let n = 0; for (const p of this.a) { p.t += dt; if (p.t >= p.life) continue; if (p.t > 0) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; } this.a[n++] = p; } this.a.length = n; }
  draw(c, layer = 0) {
    for (const p of this.a) { if (p.t < 0 || (p.layer || 0) !== layer) continue; const k = p.t / p.life, a = p.al * (p.fin ? Math.min(1, k / p.fin) : 1) * Math.pow(1 - k, p.fade || 1.2), r = p.r * (1 + (p.grow || 0) * eo(k));
      if (p.k === 'spark') { const v = Math.hypot(p.vx, p.vy), L = Math.min(p.len || 60, 6 + v * .09); add(c, streakSpr(p.col), p.x - p.vx / (v || 1) * L * .4, p.y - p.vy / (v || 1) * L * .4, L, r * 2, a, Math.atan2(p.vy, p.vx)); }
      else if (p.k === 'glow') glow(c, p.col, p.x, p.y, r, a);
      else if (p.k === 'puff') { const o = c.globalAlpha; c.globalAlpha = Math.min(1, a) * o; c.drawImage(puffSpr(p.col), p.x - r, p.y - r, r * 2, r * 2); c.globalAlpha = o; }
      else if (p.k === 'img') { c.save(); c.globalAlpha *= Math.min(1, a * 3); c.translate(p.x, p.y); c.rotate(p.rot); const s = r; c.drawImage(p.im, -p.im.width / 2 * s, -p.im.height / 2 * s, p.im.width * s, p.im.height * s); c.restore(); }
    } }
}
function burst(P, n, o) { for (let i = 0; i < n; i++) { const a = o.a0 == null ? Math.random() * TAU : rand(o.a0, o.a1), v = lerp(o.v0, o.v1, Math.pow(Math.random(), o.pw || 1.4)); P.add({ k: o.k, col: Array.isArray(o.col[0]) ? o.col[i % o.col.length] : o.col, x: o.x + rand(-1, 1) * (o.dx || 0), y: o.y + rand(-1, 1) * (o.dy || 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g, drag: o.drag, life: rand(o.l0, o.l1), r: rand(o.r0, o.r1), grow: o.grow, al: o.al, fade: o.fade, fin: o.fin, len: o.len, layer: o.layer, delay: o.delay ? Math.random() * o.delay : 0 }); } }

/* ---------- 用顯示卡貼圖（WebGL）：只做這兩頁用到的那幾個 canvas 指令，寫法跟一般畫布一樣；沒有 WebGL 的瀏覽器自動退回一般畫布 ---------- */
class GL2D {
  constructor(cv) {
    const gl = this.gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p,u;attribute vec4 k;uniform vec2 r;varying vec2 v;varying vec4 c;void main(){v=u;c=k;gl_Position=vec4(p.x*r.x-1.,1.-p.y*r.y,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;varying vec4 c;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v)*c;}'));
    gl.linkProgram(pr); gl.useProgram(pr); this.ur = gl.getUniformLocation(pr, 'r');
    this.N = 1500; this.buf = new ArrayBuffer(this.N * 80); this.f = new Float32Array(this.buf); this.i = new Uint32Array(this.buf); this.n = 0;
    const ix = new Uint16Array(this.N * 6); for (let q = 0; q < this.N; q++) ix.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);
    ['p', 'u', 'k'].forEach((n, j) => { const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, j < 2 ? 2 : 4, j < 2 ? gl.FLOAT : gl.UNSIGNED_BYTE, j === 2, 20, j * 8); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.tx = new Map(); const w = mk(2, 2); w.getContext('2d').fillStyle = '#fff'; w.getContext('2d').fillRect(0, 0, 2, 2); this.white = w; this.st = []; this.m = [1, 0, 0, 1, 0, 0]; this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.fillStyle = '#000'; this.cur = null; this.sc = null; this.cv = cv; this.tint = 1;
    cv.addEventListener('webglcontextlost', () => location.reload());
  }
  tex(im) { let t = this.tx.get(im); if (t) return t; const gl = this.gl; this.flush(); t = { t: gl.createTexture(), w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }; gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); this.cur = null; this.tx.set(im, t); return t; }
  drop(im) { const t = this.tx.get(im); if (t) { this.flush(); this.gl.deleteTexture(t.t); this.tx.delete(im); this.cur = null; } }
  begin() { this.gl.viewport(0, 0, this.cv.width, this.cv.height); this.gl.uniform2f(this.ur, 2 / this.cv.width, 2 / this.cv.height); this.st.length = 0; this.scissor(null); }
  flush() { if (!this.n) return; const gl = this.gl; gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(this.buf, 0, this.n * 20)); gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_SHORT, 0); this.n = 0; }
  quad(t, sx, sy, sw, sh, x, y, w, h, c0, c1) {
    if (this.cur !== t) { this.flush(); this.gl.bindTexture(this.gl.TEXTURE_2D, t.t); this.cur = t; } else if (this.n >= this.N) this.flush();
    const [a, b, c, d, e, g] = this.m, f = this.f, i = this.i; let o = this.n++ * 20; const u0 = sx / t.w, v0 = sy / t.h, u1 = (sx + sw) / t.w, v1 = (sy + sh) / t.h, X = x + w, Y = y + h;
    f[o] = a * x + c * y + e; f[o + 1] = b * x + d * y + g; f[o + 2] = u0; f[o + 3] = v0; i[o + 4] = c0; o += 5;
    f[o] = a * X + c * y + e; f[o + 1] = b * X + d * y + g; f[o + 2] = u1; f[o + 3] = v0; i[o + 4] = c0; o += 5;
    f[o] = a * X + c * Y + e; f[o + 1] = b * X + d * Y + g; f[o + 2] = u1; f[o + 3] = v1; i[o + 4] = c1; o += 5;
    f[o] = a * x + c * Y + e; f[o + 1] = b * x + d * Y + g; f[o + 2] = u0; f[o + 3] = v1; i[o + 4] = c1;
  }
  drawImage(im, ...r) { const t = this.tex(im), A = clamp(this.globalAlpha) * 255 | 0; if (!A) return; const T = this.tint, k = ((this.globalCompositeOperation === 'lighter' ? 0 : A) << 24 | A * T << 16 | A * T << 8 | A * T) >>> 0; if (r.length === 8) this.quad(t, ...r, k, k); else this.quad(t, 0, 0, t.w, t.h, r[0], r[1], r[2] == null ? t.w : r[2], r[3] == null ? t.h : r[3], k, k); }
  pack(c, a) { a = clamp(a * this.globalAlpha); return ((a * 255 | 0) << 24 | (c[2] * a | 0) << 16 | (c[1] * a | 0) << 8 | (c[0] * a | 0)) >>> 0; }
  fillRect(x, y, w, h) { const c = parseCol(this.fillStyle), k = this.pack(c, c[3]); this.quad(this.tex(this.white), .5, .5, 1, 1, x, y, w, h, k, k); }
  vgrad(x, y, w, h, c0, c1) { this.quad(this.tex(this.white), .5, .5, 1, 1, x, y, w, h, this.pack(c0, c0[3] == null ? 1 : c0[3]), this.pack(c1, c1[3] == null ? 1 : c1[3])); }
  setTransform(...m) { this.m = m; }
  translate(x, y) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  scale(x, y) { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(r) { const s = Math.sin(r), k = Math.cos(r), [a, b, c, d] = this.m, m = this.m; m[0] = a * k + c * s; m[1] = b * k + d * s; m[2] = c * k - a * s; m[3] = d * k - b * s; }
  save() { this.st.push([this.m.slice(), this.globalAlpha, this.globalCompositeOperation, this.sc]); }
  restore() { const q = this.st.pop(); if (!q) return; this.m = q[0]; this.globalAlpha = q[1]; this.globalCompositeOperation = q[2]; if (q[3] !== this.sc) this.scissor(q[3]); }
  scissor(r) { this.flush(); this.sc = r; const gl = this.gl; if (r) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...r); } else gl.disable(gl.SCISSOR_TEST); }
  clipRect(x, y, w, h) { const m = this.m, H = this.cv.height; const X = Math.round(m[0] * x + m[4]), Y = Math.round(m[3] * y + m[5]), W = Math.max(0, Math.round(m[0] * w)), Q = Math.max(0, Math.round(m[3] * h)); this.scissor([X, H - Y - Q, W, Q]); }
  grab() { const gl = this.gl; this.flush(); if (!this.g || this.g.w !== this.cv.width || this.g.h !== this.cv.height) { if (this.g) gl.deleteTexture(this.g.t); this.g = { t: gl.createTexture(), w: this.cv.width, h: this.cv.height }; } gl.bindTexture(gl.TEXTURE_2D, this.g.t); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, this.g.w, this.g.h, 0); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); this.cur = null; return this.g; }
  still(z) { const g = this.g, w = this.cv.width, h = this.cv.height; this.m = [1, 0, 0, 1, 0, 0]; this.quad(g, 0, g.h, g.w, -g.h, w * (1 - z) / 2, h * (1 - z) * .62, w * z, h * z, 0xffffffff, 0xffffffff); } // 把停住的那張整張貼回來
  strip(g, y, h, dx) { this.quad(g, 0, g.h - y, g.w, -h, dx, y, g.w, h, 0xffffffff, 0xffffffff); }
}
const _col = new Map(); function parseCol(s) { let c = _col.get(s); if (c) return c; if (s[0] === '#') { if (s.length === 4) s = '#' + [...s.slice(1)].map(q => q + q).join(''); c = [...hex(s), 1]; } else { c = s.match(/[\d.]+/g).map(Number); if (c.length < 4) c.push(1); } if (_col.size > 3000) _col.clear(); _col.set(s, c); return c; }
function vgrad(c, x, y, w, h, c0, c1) { if (c.vgrad) return c.vgrad(x, y, w, h, c0, c1); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, rgba(c0, c0[3] == null ? 1 : c0[3])); g.addColorStop(1, rgba(c1, c1[3] == null ? 1 : c1[3])); c.fillStyle = g; c.fillRect(x, y, w, h); }
function clipRect(c, x, y, w, h) { if (c.clipRect) return c.clipRect(x, y, w, h); c.beginPath(); c.rect(x, y, w, h); c.clip(); }

// 只畫圖的第 y0～y1 列（上下透明的地方不要送去畫）；dim＝亮度 0～1（1＝原色）
function rows(c, im, y0, y1, dx = 0, dim = 1, w = im.width, x0 = 0) { if (dim >= .995 || c.tint != null) { if (c.tint != null) c.tint = dim; c.drawImage(im, 0, y0, im.width, y1 - y0, x0 + dx, y0, w, y1 - y0); if (c.tint != null) c.tint = 1; } else { const o = c.globalAlpha; c.drawImage(im, 0, y0, im.width, y1 - y0, x0 + dx, y0, w, y1 - y0); c.globalAlpha = o * (1 - dim); c.drawImage(im._dk || (im._dk = darkOf(im)), 0, y0, im.width, y1 - y0, x0 + dx, y0, w, y1 - y0); c.globalAlpha = o; } }
function darkOf(im) { const s = mk(im.width, im.height), x = s.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#04060f'; x.fillRect(0, 0, s.width, s.height); return s; }

/* ---------- 畫布和時間 ---------- */
const V = { cv: null, c: null, W: 390, H: 844, dpr: 2, ms: 16, slow: 0 };
function fit() { V.W = innerWidth; V.H = innerHeight; V.cv.width = Math.round(V.W * V.dpr); V.cv.height = Math.round(V.H * V.dpr); if (V.onfit) V.onfit(); }
function initView(cv) { V.cv = cv; const g = new GL2D(cv); V.c = g.gl ? g : cv.getContext('2d', { alpha: false }); V.dpr = Math.min(2, Math.max(1.5, devicePixelRatio || 1)); fit(); addEventListener('resize', fit); }
function startLoop(frame) {
  let last = performance.now();
  const tick = now => { const raw = now - last; last = now; if (raw < 200) { V.ms += (raw - V.ms) * .08; V.slow = raw > 27 ? V.slow + 1 : Math.max(0, V.slow - 1); if (V.slow > 10 && V.dpr > 1.5) { V.dpr = 1.5; V.slow = 0; fit(); } } // 手機跟不上就把解析度降到 1.5 倍（遊戲規定的最低畫質）
    if (V.c.begin) V.c.begin(); frame(Math.min(.1, raw / 1000)); if (V.c.flush) V.c.flush(); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
const scr = c => c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);

/* ---------- 下面那排按鈕 ---------- */
function pickBar(kinds, on) {
  const bar = document.getElementById('bar'); bar.innerHTML = '';
  for (const [k, name] of kinds) { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.innerHTML = `<b>${k}</b>${name}`; b.onclick = e => { e.stopPropagation(); on(k); }; bar.appendChild(b); }
  return k => bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
}
