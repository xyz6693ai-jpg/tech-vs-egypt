// ===== 畫面工具 =====
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const ACT = {};
let scr = 0, onLeave = null;
const alive = t => t === scr;
function skin(p = S.at) {
  const b = document.body; b.className = 'st' + S.style; b.style.cssText = paletteCSS(S.style, p) + `;--bg:${PLANETS[p].bg};--on:${PLANETS[p].on}`;
  document.querySelector('meta[name=theme-color]').content = PLANETS[p].bg;
}
function show(html, { p = S.at, cls = '' } = {}) {
  scr++; stopSound(); stopListen(); if (onLeave) { onLeave(); onLeave = null; }
  skin(p); const a = $('#app'); a.className = cls; a.innerHTML = html; a.scrollTop = 0; return scr;
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const [n, ...r] = el.dataset.a.split(':'); if (ACT[n]) { ac(); ACT[n](r.join(':'), el); }
});
const ICON = {
  home: 'M4,12L12,5L20,12M7,10V19H17V10', back: 'M15,5L8,12L15,19', next: 'M9,5L16,12L9,19', play: 'M8,5L19,12L8,19Z', stop: 'M7,7H17V17H7Z',
  ear: 'M5,10H8L12,6V18L8,14H5ZM15,9Q17,12 15,15M18,7Q21,12 18,17', mic: 'M12,4A3,3 0 0 1 15,7V11A3,3 0 0 1 9,11V7A3,3 0 0 1 12,4ZM6,11A6,6 0 0 0 18,11M12,17V20',
  hand: 'M9,12V6A1.5,1.5 0 0 1 12,6V11M12,11V9.500A1.500,1.500 0 0 1 15,9.500V12M15,12V10.500A1.500,1.500 0 0 1 18,10.500V15Q18,20 13,20Q10,20 8.500,17.500L6,13.500Q6.500,11.500 9,13',
  book: 'M12,7Q8,4 4,6V18Q8,16 12,19Q16,16 20,18V6Q16,4 12,7V19', cal: 'M5,7H19V19H5ZM5,11H19M9,4V8M15,4V8', map: 'M12,20Q5,13 5,9A7,6 0 0 1 19,9Q19,13 12,20ZM12,7V11M10,9H14',
  lock: 'M7,11H17V19H7ZM9,11V8A3,3 0 0 1 15,8V11', pen: 'M5,19L6,15L15,6L18,9L9,18ZM13,8L16,11', moon: 'M18,14A7,7 0 1 1 10,5A6,6 0 0 0 18,14Z', heart: 'M12,19Q4,13 5,8Q7,4 12,8Q17,4 19,8Q20,13 12,19Z',
  trash: 'M5,7H19M9,7V5H15V7M7,7L8,20H16L17,7', check: 'M5,12L10,17L19,7', x: 'M6,6L18,18M18,6L6,18', star: 'M12,4L14.400,9.300L20,10L15.800,13.800L17,19.500L12,16.600L7,19.500L8.200,13.800L4,10L9.600,9.300Z', film: 'M4,6H20V18H4ZM10,9L15,12L10,15Z'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const btn = (a, label, cls = '', icon = '') => `<button class="btn ${cls}" data-a="${a}">${icon ? ic(icon) : ''}${label ? `<span>${label}</span>` : ''}</button>`;
const ibtn = (a, icon, label, cls = '') => `<button class="ib ${cls}" data-a="${a}" aria-label="${label}">${ic(icon)}</button>`;
const me = (o = {}) => buddy(S.buddy || 'bobo', o.stage ?? buddyStage(), { outfit: S.outfit, ...o });
// ---- 對話框 ----
function modal(html, cls = '') { closeModal(); const d = document.createElement('div'); d.id = 'modal'; d.className = cls; d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; $('#wrap').append(d); return d; }
function closeModal() { const m = $('#modal'); if (m) { m.remove(); if (m.done) m.done(false); } }
ACT.close = () => { stopSound(); closeModal(); };
// ---- 大人關卡：按住 3 秒，或一題數學 ----
function gate(math = false, why = '') {
  return new Promise(done => {
    const a = 6 + Math.floor(Math.random() * 4), b = 3 + Math.floor(Math.random() * 6);
    const opts = shuffle([a * b, a * b + a, a * b - b, a * b + 10]);
    const m = modal(`<h2>${ic('lock')}請大人來</h2><p>${why || '這裡是爸爸媽媽的地方。'}</p>
      ${math ? `<p class="sum">${a} × ${b} ＝ ？</p><div class="g2">${opts.map(o => `<button class="btn" data-g="${o}">${o}</button>`).join('')}</div>`
        : `<button class="hold" id="hold"><i></i><span>按住 3 秒</span></button>`}<button class="link" data-a="close">回去玩</button>`, 'gate');
    m.done = v => { m.done = null; done(v); };
    const pass = () => { m.done = null; closeModal(); done(true); };
    m.querySelectorAll('[data-g]').forEach(x => x.onclick = () => { if (+x.dataset.g === a * b) pass(); else { closeModal(); } });
    const h = m.querySelector('#hold');
    if (h) {
      let t; const off = () => { clearTimeout(t); h.classList.remove('on'); };
      h.onpointerdown = e => { e.preventDefault(); h.classList.add('on'); t = setTimeout(pass, 3000); };
      h.onpointerup = h.onpointerleave = h.onpointercancel = off; h.oncontextmenu = e => e.preventDefault();
    }
  });
}
// ---- 星球 ----
const DECO = {
  flower: (c = 'r') => P('M0,0C-2,-8 -2,-14 0,-20', 'g') + L('M0,0V-20', 4, 'g') + [0, 1, 2, 3, 4].map(i => { const a = i * 1.257; return C(+(8 * Math.sin(a)).toFixed(1), +(-28 - 8 * Math.cos(a)).toFixed(1), 6.5, c); }).join('') + C(0, -28, 5, 'y'),
  grass: () => P('M-14,0Q-12,-16 -16,-22Q-4,-14 -3,-4Q-2,-22 4,-28Q6,-12 5,-4Q10,-14 16,-18Q12,-8 13,0Z', 'g'),
  tree: () => R(-5, -22, 10, 24, 3, 'n') + C(0, -44, 24, 'g') + D(-8, -48, 4, 'r') + D(8, -40, 4, 'r') + D(3, -56, 4, 'r'),
  pine: () => R(-4, -14, 8, 16, 2, 'n') + P('M0,-74L22,-40H-22Z', 'g') + P('M0,-54L27,-12H-27Z', 'g'),
  shroom: () => R(-7, -20, 14, 22, 5, 'w') + P('M-22,-18Q-20,-42 0,-42Q20,-42 22,-18Z', 'r') + D(-8, -28, 4, 'w') + D(7, -32, 4, 'w'),
  shell: () => P('M-20,0Q-24,-30 0,-32Q24,-30 20,0Z', 'p') + L('M0,-28V-2M-10,-26L-6,-2M10,-26L6,-2', 3),
  house: () => R(-18, -34, 36, 36, 3, 'w') + P('M-26,-32L0,-58L26,-32Z', 'r') + R(-6, -18, 12, 20, 3, 'b'),
  tower: () => R(-14, -66, 28, 68, 4, 'o') + R(-7, -56, 14, 12, 2, 'w') + R(-7, -36, 14, 12, 2, 'w') + P('M-18,-64L0,-84L18,-64Z', 'v'),
  books: () => R(-22, -12, 44, 13, 3, 'b', 0) + R(-18, -25, 38, 13, 3, 'y') + R(-20, -38, 36, 13, 3, 'p'),
  rocket: () => P('M0,-76Q18,-56 14,-16H-14Q-18,-56 0,-76Z', 'w') + P('M-14,-30L-26,-6L-12,-14ZM14,-30L26,-6L12,-14Z', 'r') + C(0, -46, 7, 'b') + P('M-7,-14L0,6L7,-14Z', 'o'),
  star: () => P('M0,-52L6,-39L20,-37L10,-27L12,-13L0,-20L-12,-13L-10,-27L-20,-37L-6,-39Z', 'y') + L('M0,-18V0', 4)
};
const DECO_SET = [['flower', 'grass'], ['tree', 'flower', 'grass'], ['shell', 'grass', 'flower', 'tree'], ['pine', 'shroom', 'flower', 'grass'], ['house', 'tower', 'tree', 'flower'], ['books', 'flower', 'house', 'tree', 'star'], ['rocket', 'star', 'house', 'tree', 'books']];
// 每學會一樣東西就多長一株花草，星球也跟著變大
const itemsOf = p => p < 2 ? [...PLANETS[p].levels.join('')] : p < 5 ? PLANETS[p].levels.flatMap(parseRuby).map(o => 'w:' + o.c + o.z) : PLANETS[p].levels.flatMap((_, l) => [l, l, l]);
function growth(p) { const it = itemsOf(p); return Math.max(doneCount(p) / PLANETS[p].levels.length, it.filter(k => S.grown[k]).length / it.length); }
function planetSVG(p, { mini = false } = {}) {
  const g = growth(p), r = mini ? 62 + p * 3 : 92 + g * 38, cx = 200, cy = mini ? 110 : 396 - r, set = DECO_SET[p];
  const n = Math.min(24, Math.ceil(g * itemsOf(p).length));
  let d = '';
  for (let i = 0; i < n; i++) d += `<g transform="rotate(${(24 + i * 137.5 % 312).toFixed(0)} ${cx} ${cy}) translate(${cx} ${(cy - r + 3).toFixed(1)}) scale(${mini ? .4 : .72})"><g class="grow" style="animation-delay:${i * .06}s">${DECO[set[i % set.length]](['r', 'y', 'p', 'v'][i % (p ? 4 : 2)])}</g></g>`;
  const b = PLANETS[p].body, dot = [[-.45, .1, .2], [.35, -.2, .13], [.2, .45, .24], [-.15, -.45, .1]].map(q => `<circle cx="${cx + q[0] * r}" cy="${cy + q[1] * r}" r="${q[2] * r}" fill="var(--w)" opacity=".28"/>`).join('');
  return `<svg class="art planet" viewBox="${mini ? '100 20 200 180' : '0 0 400 400'}" aria-hidden="true">${d}<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" ${f_(b)}/>${dot}</svg>`;
}
const planetTop = p => (396 - 2 * (92 + growth(p) * 38)) / 4;
