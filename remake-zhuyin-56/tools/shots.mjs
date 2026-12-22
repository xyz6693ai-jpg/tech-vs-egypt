// 產生 shots/ 裡的 5 張手機截圖和畫風樣張。用法：node build.mjs && node tools/shots.mjs
import { execSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const url = new URL('../index.html', import.meta.url).href, out = new URL('../shots/', import.meta.url).pathname;
const b = await chromium.launch(), D = 864e5, today = new Date().toLocaleDateString('sv');
const base = { v: 1, nick: '球球', setup: true, buddy: 'bobo', mute: true, trial: true, fed: 9 };
async function open(st) { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(); await p.addInitScript(s => localStorage.setItem('kids-zhuyin-56', JSON.stringify(s)), { ...base, ...st }); await p.goto(url); return p; }
const tap = (p, s) => p.locator(s).first().dispatchEvent('click'), save = (p, n) => p.screenshot({ path: out + n + '.png' });
const grown = Object.fromEntries([...'ㄅㄆㄇㄉㄧㄠㄚㄨㄏㄊㄌ'].map(z => [z, 1]));
await Promise.all([
  (async () => { const p = await open({ grown, done: { '0-0': 1, '0-1': 1, '0-2': 1 }, outfit: 'scarf', fed: 11 }); await tap(p, '.btn.main'); await p.waitForTimeout(1800); await save(p, '1-home'); })(),
  (async () => { const p = await open({}); await tap(p, '.btn.main'); await tap(p, '.btn.main'); await p.evaluate(() => { KZ.G.i = 1; document.body.insertAdjacentHTML('beforeend', '<button hidden id="t" data-a="next"></button>'); }); await tap(p, '#t'); await p.waitForSelector('#foot [data-a=itap]'); await tap(p, '#foot [data-a=itap]'); await p.waitForSelector('#foot [data-a=next]'); await p.waitForTimeout(900); await save(p, '2-name'); })(),
  (async () => { const p = await open({ at: 2, buddy: 'nono' }); await tap(p, '.btn.main'); await tap(p, '.btn.main'); await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button hidden id="t" data-a="next"></button>')); await tap(p, '#t'); await p.waitForSelector('.earb'); await p.waitForTimeout(1200); await save(p, '3-monster'); })(),
  (async () => {
    const p = await open({ at: 3, buddy: 'dudu' }); await tap(p, '.btn.main'); await tap(p, '.btn.main'); await p.waitForTimeout(3200);
    const q = await p.evaluate(() => { const e = document.querySelector('#ink0'), L = e.getTotalLength(), r = document.querySelector('#tr').getBoundingClientRect(); return Array.from({ length: 14 }, (_, i) => { const a = e.getPointAtLength(L * i / 20); return [r.left + a.x * r.width / 100, r.top + a.y * r.height / 100]; }); });
    await p.mouse.move(...q[0]); await p.mouse.down(); for (const a of q) await p.mouse.move(...a); await save(p, '4-trace');
  })(),
  (async () => { const p = await open({ stickers: ['蘋果'], day: { d: today, secs: 500, budget: 480, learned: ['ㄅ', 'ㄆ', 'ㄇ'] } }); await tap(p, '.btn.main'); await tap(p, '[data-a=album]'); await tap(p, '[data-a=feed]'); await p.waitForSelector('.note'); await p.waitForTimeout(600); await save(p, '5-parents'); })(),
  (async () => {
    const c = await b.newContext({ viewport: { width: 1200, height: 620 }, deviceScaleFactor: 2 }), p = await c.newPage(); await p.addInitScript(s => localStorage.setItem('kids-zhuyin-56', JSON.stringify(s)), base); await p.goto(url); await tap(p, '.btn.main'); await tap(p, '[data-a=parent]');
    const x = await p.locator('#hold').boundingBox(); await p.mouse.move(x.x + 40, x.y + 30); await p.mouse.down(); await p.waitForTimeout(3150); await p.mouse.up(); await tap(p, '[data-a=settings]');
    await p.evaluate(() => { const s = document.querySelector('.styles'); document.querySelector('#wrap').outerHTML = '<div id="sh">' + s.innerHTML + '</div>'; document.head.insertAdjacentHTML('beforeend', '<style>body{background:#eef1f4!important}#sh{display:flex;gap:24px;padding:30px}.stylec{flex:1;padding:24px 18px}.stylec b{font-size:28px!important}.stylec small{font-size:18px;display:block;margin-top:14px}.stylec .row:first-of-type .art{width:230px!important;height:230px!important}.stylec i .art{width:92px!important;height:92px!important}.stylec i .zg{font-size:44px!important}.stylec.on{border-color:transparent!important}</style>'); });
    await p.waitForTimeout(300); await p.locator('#sh').screenshot({ path: out + 'styles.png' });
  })()
]);
await b.close();
