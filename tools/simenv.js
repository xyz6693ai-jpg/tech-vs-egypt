/* 平衡單18：不開瀏覽器跑真的遊戲碼。用 node vm 照 index.html 的載入順序把 js 載進來，畫面用假的 DOM 頂著。
   用法：const { load } = require('./simenv'); const ctx = load('/repo 路徑'); ctx.run('newGame()') */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

function fakeEl() {
  const store = Object.create(null);
  const cls = new Set();
  const classList = { add: (...a) => a.forEach(x => cls.add(x)), remove: (...a) => a.forEach(x => cls.delete(x)), toggle: (c, on) => { const v = on === undefined ? !cls.has(c) : !!on; v ? cls.add(c) : cls.delete(c); return v; }, contains: c => cls.has(c) };
  const style = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'setProperty' || k === 'removeProperty' ? () => {} : ''), set: (t, k, v) => { t[k] = v; return true; } });
  const base = {
    classList, style, dataset: {}, children: [], childNodes: [], textContent: '', innerHTML: '', value: '', width: 390, height: 844, offsetWidth: 390, offsetHeight: 844, clientWidth: 390, clientHeight: 844, scrollTop: 0, nodeType: 1, tagName: 'DIV', className: '',
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 390, bottom: 844, width: 390, height: 844, x: 0, y: 0 }),
    querySelector: () => el(), querySelectorAll: () => [], closest: () => null, matches: () => false, contains: () => false,
    appendChild: x => x, insertBefore: x => x, removeChild: x => x, append() {}, prepend() {}, remove() {}, replaceChildren() {}, insertAdjacentHTML() {}, cloneNode: () => fakeEl(),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, setAttribute() {}, getAttribute: () => null, removeAttribute() {}, hasAttribute: () => false, focus() {}, blur() {}, click() {}, animate: () => ({ cancel() {}, finished: Promise.resolve() }), scrollIntoView() {}, setPointerCapture() {}, releasePointerCapture() {},
    getContext: () => ctx2d, toDataURL: () => '', getAnimations: () => [], play: () => Promise.resolve(), pause() {}, load() {},
  };
  function el() { return fakeEl(); }
  let parent = null;
  return new Proxy(base, {
    get(t, k) {
      if (k in t) return t[k];
      if (k in store) return store[k];
      if (k === 'parentNode' || k === 'parentElement') return parent || (parent = fakeEl());
      if (k === 'offsetParent' || k === 'firstChild' || k === 'firstElementChild' || k === 'nextSibling' || k === 'nextElementSibling' || k === 'lastChild' || k === 'lastElementChild') return null;
      return undefined;
    },
    set(t, k, v) { if (k in t) t[k] = v; else store[k] = v; return true; },
  });
}
const ctx2d = new Proxy({ canvas: { width: 390, height: 844 } }, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'measureText') return s => ({ width: String(s).length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 8 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createConicGradient') return () => ({ addColorStop() {} });
    if (k === 'getImageData' || k === 'createImageData') return (a, b, w, h) => { w = w || a || 1; h = h || b || 1; return { data: new Uint8ClampedArray(4 * Math.max(1, w | 0) * Math.max(1, h | 0)), width: w, height: h }; };
    if (k === 'createPattern') return () => ({ setTransform() {} });
    if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    return () => {};
  }, set(t, k, v) { t[k] = v; return true; },
});

// 可重現的亂數（同一個種子＝同一場）
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function load(root, opt = {}) {
  const els = Object.create(null);
  const get = id => els[id] || (els[id] = fakeEl());
  const mem = new Map();
  const localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); }, clear: () => mem.clear(), key: i => [...mem.keys()][i] || null, get length() { return mem.size; } };
  const document = fakeEl();
  Object.assign(document, { hidden: false, readyState: 'complete' });
  document.getElementById = get; document.createElement = () => fakeEl(); document.createElementNS = () => fakeEl(); document.createTextNode = () => fakeEl(); document.createRange = () => ({ selectNodeContents() {}, getBoundingClientRect: () => ({ left: 0, right: 10, top: 0, bottom: 10, width: 10, height: 10 }) });
  document.querySelector = s => get('q:' + s); document.body = fakeEl(); document.documentElement = fakeEl(); document.head = fakeEl(); document.fonts = { ready: { then() {} }, load: () => new Promise(() => {}), addEventListener() {}, check: () => true };
  class Img { constructor() { return fakeEl(); } }
  const win = {
    document, localStorage, sessionStorage: localStorage, console: opt.quiet ? { log() {}, warn() {}, error() {}, info() {}, table() {} } : console, navigator: { userAgent: 'sim', vibrate() {}, language: 'zh-TW', maxTouchPoints: 1, clipboard: { writeText: () => Promise.resolve() } },
    location: { search: '', hash: '', href: 'http://sim/', pathname: '/', reload() {} }, history: { replaceState() {} }, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, devicePixelRatio: 1,
    performance: { now: opt.now || (() => performance.now()) }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), getComputedStyle: () => new Proxy({}, { get: (t, k) => k === 'getPropertyValue' ? () => '' : k === 'fontSize' ? '14px' : '' }),
    Image: Img, Audio: Img, ResizeObserver: class { observe() {} disconnect() {} }, MutationObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} }, NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 }, Node: { TEXT_NODE: 3 }, URLSearchParams, URL, Path2D: class { constructor() { return new Proxy({}, { get: () => () => {} }); } }, fetch: () => new Promise(() => {}), alert() {}, confirm: () => true, scrollTo() {}, visualViewport: null, VLOAD() {}, HTMLElement: class {}, Event: class {}, CustomEvent: class {}, OffscreenCanvas: class { constructor() { return fakeEl(); } }, structuredClone,
  };
  document.createTreeWalker = () => ({ nextNode: () => null });
  win.window = win; win.self = win; win.globalThis = win; document.defaultView = win;
  const ctx = vm.createContext(win);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const list = ['js/version.js']; const re = /VLOAD\(\[([^\]]+)\]\)/g; let m;
  while ((m = re.exec(html))) for (const s of m[1].matchAll(/'([^']+\.js)'/g)) if (!list.includes(s[1])) list.push(s[1]);
  const run = (code, name = 'sim') => vm.runInContext(code, ctx, { filename: name });
  if (opt.seed != null) ctx.Math.random = mulberry(opt.seed);
  run('Math.random = Math.random;');
  for (const f of list) {
    const p = path.join(root, f); if (!fs.existsSync(p)) continue;
    let src = fs.readFileSync(p, 'utf8');
    if (f === 'packlib/best.js') src = src.replace('function rotate(cells, rot) {', 'const RM = new WeakMap();\n  function rotate(cells, rot) { let a = RM.get(cells); if (!a) RM.set(cells, a = []); const k = ((rot % 4) + 4) % 4; return a[k] || (a[k] = rotate0(cells, rot)); }\n  function rotate0(cells, rot) {'); // 只是記住算過的轉向，結果一樣，比較快
    run(src, f);
    if (f === 'js/balance.js' && opt.afterBalance) run(opt.afterBalance, 'patch');
  }
  return { ctx, run, mem, seed: s => { run('Math').random = mulberry(s); } };
}
module.exports = { load, mulberry };
