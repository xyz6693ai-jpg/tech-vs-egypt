// 37 個注音的筆畫（自己重畫的圓線版本；筆順與方向比照教育部標準）。
// 座標 0–100；「|」分筆，每筆是一串 x,y 點；轉角會自動修圓。
const STROKES = {
'ㄅ':'36,12 22,40 78,40 73,72 62,87 47,80','ㄆ':'42,12 28,36 76,36 54,66 22,88|32,52 82,88',
'ㄇ':'20,24 20,86|20,24 80,24 80,86','ㄈ':'16,20 84,20|22,20 22,82 86,82',
'ㄉ':'36,12 22,38 80,38 75,72 64,88 50,82|50,38 42,62 20,87','ㄊ':'14,38 86,38|52,12 44,42 28,82 70,77|64,60 80,89',
'ㄋ':'24,17 70,17 46,43 80,43 73,74 61,88 44,81','ㄌ':'28,16 20,38 82,38 78,72 68,88 54,82|56,10 48,48 20,89',
'ㄍ':'40,12 16,50 42,88|82,12 58,50 84,88','ㄎ':'14,16 86,16|46,16 34,45 78,45 72,76 61,90 46,84',
'ㄏ':'24,20 86,20|30,20 28,56 13,88','ㄐ':'28,14 28,66 72,54|72,10 72,91','ㄑ':'68,11 30,50 72,89','ㄒ':'14,18 86,18|50,18 50,90',
'ㄓ':'20,26 20,60 80,60|80,26 80,60|50,10 50,86|12,86 88,86','ㄔ':'62,10 30,38|72,32 28,68|54,49 54,92',
'ㄕ':'28,16 80,16 80,42|30,42 80,42|30,42 27,66 13,90','ㄖ':'22,14 22,86|22,14 78,14 78,86|40,40 60,60|22,86 78,86',
'ㄗ':'16,18 80,18 74,50 63,59 50,52|38,18 38,91','ㄘ':'12,32 88,32|46,10 36,56 76,56 69,80 50,93',
'ㄙ':'52,12 18,83 78,76|68,54 87,90','ㄚ':'20,13 50,50|80,13 50,50|50,50 50,91',
'ㄛ':'12,16 88,16|54,16 54,42 34,48 24,64 31,82 52,89 73,84 86,71','ㄜ':'12,32 88,32|52,11 52,46 33,51 24,66 31,83 52,89 73,84 86,72',
'ㄝ':'10,46 90,42|70,12 68,64|28,14 28,74 38,86 84,86','ㄞ':'12,14 88,14|24,28 17,49 82,46 78,72 63,91|50,14 45,54 17,89',
'ㄟ':'12,26 36,17 58,60 90,87','ㄠ':'50,9 22,42 46,57|74,30 20,87 74,81|67,63 85,93',
'ㄡ':'20,18 78,18 55,58 16,87|26,36 86,87','ㄢ':'18,16 76,16 59,35|30,26 20,52 80,50 56,92',
'ㄣ':'20,12 14,48 84,46 54,91','ㄤ':'16,36 84,36|50,11 46,48 13,89|58,46 56,85 89,84',
'ㄥ':'50,12 16,84 86,80','ㄦ':'32,16 30,56 13,89|60,13 60,84 89,82','ㄧ':'10,50 90,50',
'ㄨ':'76,12 56,52 17,87|22,22 86,87','ㄩ':'18,22 18,82 80,80|82,15 82,87'
};
const strokePts = z => STROKES[z].split('|').map(s => s.split(' ').map(p => p.split(',').map(Number)));
// 圓角折線 → SVG path
function roundPath(pts, r = 9) {
  let d = `M${pts[0]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const cut = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, l / 2) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k].map(n => +n.toFixed(1)); };
    d += `L${cut(b, a)}Q${b} ${cut(b, c)}`;
  }
  return d + `L${pts[pts.length - 1]}`;
}
const strokePaths = z => strokePts(z).map(p => roundPath(p, p.length > 6 ? 14 : 8));
const TONE_PATH = { 'ˊ': 'M22,70L74,34', 'ˇ': 'M18,38L46,68L78,34', 'ˋ': 'M24,34L76,70' };
// 注音字形（跟描紅同一套筆畫，所以每台手機看到的ㄧ、ㄓ都一樣）
function zg(z, cls = '', w = 12) {
  if (z === '˙') return `<svg class="zg ${cls}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="56" r="15" fill="currentColor"/></svg>`;
  const ps = TONE_PATH[z] ? [TONE_PATH[z]] : strokePaths(z);
  return `<svg class="zg ${cls}" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ps.map(p => `<path d="${p}"/>`).join('')}</g></svg>`;
}
const isTone = c => 'ˊˇˋ˙'.includes(c);
const isZ = c => c in STROKES;
// 一個音節：直排注音，聲調在右邊，輕聲點在最上面
function zyStack(zy) {
  const body = [...zy].filter(isZ), tone = [...zy].find(isTone) || '';
  return `<span class="zy n${body.length}" role="img" aria-label="${zy}">${tone === '˙' ? `<i class="dot">${zg('˙')}</i>` : ''}<span class="zb">${body.map(z => zg(z)).join('')}</span>${tone && tone !== '˙' ? `<i class="tn">${zg(tone, '', 16)}</i>` : ''}</span>`;
}
// 「蘋ㄆㄧㄥˊ果ㄍㄨㄛˇ。」→ [{c,z}]
function parseRuby(s) {
  const out = [];
  for (const ch of s) {
    if (isZ(ch) || isTone(ch)) out[out.length - 1].z += ch; else out.push({ c: ch, z: '' });
  }
  return out;
}
const plain = s => parseRuby(s).map(o => o.c).join('');
const sylls = s => parseRuby(s).filter(o => o.z).map(o => o.z);
// 標點跟著前一個字、上引號跟著後一個字，不會自己掉到下一行
function ruby(s, cls = '') {
  const g = []; let lead = '';
  for (const o of parseRuby(s)) {
    if (o.z) { g.push(`${lead}<span class="rb"><b>${o.c}</b>${zyStack(o.z)}</span>`); lead = ''; }
    else if (o.c === '「' || !g.length) lead += `<span class="pt">${o.c}</span>`;
    else g[g.length - 1] += `<span class="pt">${o.c}</span>`;
  }
  return `<span class="ruby ${cls}">${g.map(x => `<span class="nw">${x}</span>`).join('')}</span>`;
}
