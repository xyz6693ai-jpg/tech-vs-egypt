// 自動試玩：用手機尺寸把每顆星球真的玩過一關，順便檢查有沒有錯誤、有沒有東西跑出畫面。
// 用法：node build.mjs && node tests/play.mjs [截圖資料夾]
import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium, devices } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const url = new URL('../index.html', import.meta.url).href, out = process.argv[2] || '', only = process.argv[3];   // 第二個參數：只跑哪幾顆，例如 0,1；環境變數 DEV 可換機型
if (out) fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch(); const bad = []; let ok = 0;
const check = (n, v) => { v ? ok++ : bad.push(n); };
export const seed = (o = {}) => ({ v: 1, nick: '球球', setup: true, buddy: 'bobo', mute: true, trial: true, fed: 3, ...o });
async function open(state, dev = 'iPhone 13') {
  const c = await browser.newContext({ ...devices[dev], deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => bad.push('JS 錯誤：' + e.message)); p.on('console', m => m.type() === 'error' && bad.push('console：' + m.text()));
  await p.addInitScript(s => { if (!localStorage.getItem('kids-zhuyin-56')) localStorage.setItem('kids-zhuyin-56', JSON.stringify(s)); }, state);
  await p.goto(url); return p;
}
const shot = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
const tap = (p, s) => p.locator(s).first().dispatchEvent('click');
const fits = async (p, n) => check(`${n}：有東西超出畫面`, await p.evaluate(() => { const a = document.querySelector('#app'); return (a.scrollWidth <= a.clientWidth + 1 || a.querySelector('.bye')) && a.scrollHeight <= a.clientHeight + 1 && [...a.querySelectorAll('button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= -2 && r.right <= innerWidth + 2; }); }));
async function trace(p) {
  for (let n = 0; n < 5; n++) {
    await p.waitForTimeout(450);
    const pts = await p.evaluate(() => { const svg = document.querySelector('#tr'), i = [...document.querySelectorAll('.ink path')].findIndex(e => parseFloat(e.style.strokeDashoffset) > .5); if (!svg || i < 0) return null; const e = document.querySelector('#ink' + i), L = e.getTotalLength(), r = svg.getBoundingClientRect(), a = []; for (let v = 0; v <= L; v += 5) { const q = e.getPointAtLength(v); a.push([r.left + q.x * r.width / 100, r.top + q.y * r.height / 100]); } const q = e.getPointAtLength(L); a.push([r.left + q.x * r.width / 100, r.top + q.y * r.height / 100]); return a; });
    if (!pts) return; await p.mouse.move(...pts[0]); await p.mouse.down(); for (const q of pts) await p.mouse.move(...q); await p.mouse.up();
  }
}
async function playLevel(p, name, wrong = false) {
  const seen = new Set(); await tap(p, '.btn.main');
  for (let guard = 0; guard < 40; guard++) {
    const s = await p.evaluate(() => { const g = KZ.G; if (!g) return null; const s = g.steps[g.i]; return { i: g.i, type: s.type, z: s.z, w: s.w, word: s.word, a: s.a, q: s.para && s.para.q }; });
    if (!s) return seen;
    const moved = () => p.waitForFunction(i => !KZ.G || KZ.G.i > i, s.i, { timeout: 15000 });
    const first = !seen.has(s.type); seen.add(s.type); await p.waitForTimeout(first ? 1500 : 300);
    if (first) { await shot(p, `${name}-${s.type}`); await fits(p, `${name}-${s.type}`); }
    const nxt = async () => { await p.waitForSelector('[data-a=next]', { timeout: 15000 }); if (first) { await shot(p, `${name}-${s.type}-ok`); await fits(p, `${name}-${s.type}-ok`); } await tap(p, '[data-a=next]'); };
    if (s.type === 'name') { await tap(p, '#foot [data-a=itap]'); await nxt(); }
    if (s.type === 'find') { if (wrong && first) { await tap(p, `.zbub:not([data-a="pop:${s.z}"])`); await p.waitForTimeout(400); } await tap(p, `[data-a="pop:${s.z}"]`); }
    if (s.type === 'trace') { await trace(p); await p.waitForSelector('[data-a=traced]', { timeout: 8000 }); if (first) await shot(p, `${name}-trace-ok`); await tap(p, '[data-a=traced]'); }
    if (s.type === 'mon') { await p.waitForSelector('.earb', { timeout: 15000 }); if (first) await shot(p, `${name}-mon-ears`); for (let i = 0; i < 3; i++) { if (await p.evaluate(() => KZ.G.steps[KZ.G.i].over)) break; await tap(p, `.e${i}`); await p.waitForTimeout(60); await tap(p, '[data-a=choose]'); await p.waitForTimeout(120); } await nxt(); }
    if (s.type === 'tone') { const t = [...s.w.z].find(c => 'ˊˇˋ'.includes(c)) || ''; await tap(p, `[data-a="slide:${t}"]`); await nxt(); }
    if (s.type === 'build') { for (const z of [...s.w.z].filter(c => !'ˊˇˋ˙'.includes(c))) { await tap(p, `[data-a="load:${z}"]:not(:disabled)`); await p.waitForTimeout(80); } await nxt(); }
    if (s.type === 'read') { await tap(p, `[data-a="pp:${s.word}"]`); await nxt(); }
    if (s.type === 'sent') { await p.waitForSelector('#foot [data-a=itap]', { timeout: 15000 }); await tap(p, '#foot [data-a=itap]'); await p.waitForSelector(`[data-a="pp:${s.a}"]`, { timeout: 9000 }); await tap(p, `[data-a="pp:${s.a}"]`); await nxt(); }
    if (s.type === 'para') { await tap(p, '[data-a=ask]'); await p.waitForTimeout(200); await shot(p, `${name}-ask`); await tap(p, `[data-a="ans:${s.q[1]}"]`); await nxt(); }
    await moved();
  }
  bad.push(name + '：玩不完'); return seen;
}
const jobs = [0, 1, 2, 3, 4, 5, 6].map(at => async () => {
  const p = await open(seed({ at, buddy: ['bobo', 'dudu', 'nono'][at % 3], fed: at * 4 }), process.env.DEV || (at % 2 ? 'Pixel 7' : 'iPhone 13'));
  await tap(p, '.btn.main'); await p.waitForTimeout(400); await shot(p, `p${at}-home0`); await fits(p, `p${at}-home`);
  await playLevel(p, `p${at}`, at === 1); await p.waitForTimeout(1800); await shot(p, `p${at}-finish`); await fits(p, `p${at}-finish`);
  const s = await p.evaluate(() => JSON.parse(JSON.stringify(KZ.S)));
  check(`p${at} 有記到過關`, s.done[`${at}-0`] === 1); check(`p${at} 有貼紙`, s.stickers.length === 1); check(`p${at} 月曆有貼`, Object.keys(s.days).length === 1);
  if (at < 2) check(`p${at} 今天學會了`, s.day.learned.length >= 2);
  if (at === 1) check('答錯的音會記住、排進複習', Object.values(s.mem).some(m => m.miss === 1));
  await tap(p, '[data-a=feed]'); await p.waitForTimeout(3200); await shot(p, `p${at}-fed`); await tap(p, '[data-a=home]'); await p.waitForTimeout(700); await shot(p, `p${at}-home1`);
  await p.context().close();
});
const run = only ? only.split(',').map(Number) : jobs.map((_, i) => i);
await Promise.all([0, 1, 2, 3].map(async k => { for (let i = k; i < run.length; i += 4) await jobs[run[i]]().catch(e => bad.push(`p${run[i]}：${e.message.split('\n')[0]}`)); }));
await browser.close();
console.log(`通過 ${ok} 項，失敗 ${bad.length} 項`); bad.forEach(b => console.log('  ✗', b)); process.exit(bad.length ? 1 : 0);
