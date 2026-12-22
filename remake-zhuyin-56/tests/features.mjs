// 功能測試：語音辨識比對、聽不懂不算錯、錄音、克隆流程刪原始錄音、時間到休息、離線可玩。
// 用法：node build.mjs && node tests/features.mjs
import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs';
const { chromium, devices } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const root = new URL('..', import.meta.url).pathname;
const srv = http.createServer((q, r) => { const f = root + (q.url === '/' ? 'index.html' : q.url.slice(1)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f)); }).listen(0);
const url = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const bad = []; let ok = 0; const check = (n, v) => { v ? ok++ : bad.push(n); };
const seed = { v: 1, nick: '球球', setup: true, buddy: 'nono', mute: true, trial: true, fed: 3 };
async function open(st = {}, says) {
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, permissions: ['microphone'] }), p = await c.newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => bad.push('JS 錯誤：' + e.message));
  await p.addInitScript(([s, says]) => {
    if (!localStorage.getItem('kids-zhuyin-56')) localStorage.setItem('kids-zhuyin-56', JSON.stringify(s));
    window.heardCount = 0;                                                       // 假的語音辨識：照劇本回話
    window.SpeechRecognition = window.webkitSpeechRecognition = says && class { start() { const t = says[Math.min(window.heardCount++, says.length - 1)]; this.t = setTimeout(() => { if (t.startsWith('!')) return this.onerror({ error: t.slice(1) }); if (t) this.onresult({ results: [[{ transcript: t }]] }); setTimeout(() => this.onend && this.onend(), 50); }, 120); } stop() {} abort() { clearTimeout(this.t); } };
  }, [{ ...seed, ...st }, says]);
  await p.goto(url); return p;
}
const tap = (p, s) => p.locator(s).first().dispatchEvent('click');
const hold = async p => { const x = await p.locator('#hold').boundingBox(); await p.mouse.move(x.x + 40, x.y + 30); await p.mouse.down(); await p.waitForTimeout(3150); await p.mouse.up(); };
const S = p => p.evaluate(() => JSON.parse(JSON.stringify(KZ.S)));
const T = {
  async 比對() {
    const p = await open(); const r = await p.evaluate(() => ({
      a: ['蘋果', '平果', '蘋果蘋果', '這是蘋果', '貧果'].map(t => KZ.hitWord(t, 'ㄆ')), n: ['香蕉', '狗狗', '你好', ''].map(t => KZ.hitWord(t, 'ㄆ')),
      d: ['小狗', '狗', '狗狗', '汪汪'].map(t => KZ.hitWord(t, 'ㄍ')), dn: ['貓咪', '大象'].map(t => KZ.hitWord(t, 'ㄍ')),
      s: ['八', '吧', '爸爸'].map(t => KZ.hitSyl(t, 'ㄅㄚ')), sn: ['他', '波'].map(t => KZ.hitSyl(t, 'ㄅㄚ')), say: KZ.hitSay('我愛媽媽', ['ㄨㄛˇ', 'ㄞˋ', 'ㄇㄚ', 'ㄇㄚ˙']), miss: KZ.hitSay('今天下雨', ['ㄨㄛˇ', 'ㄞˋ', 'ㄇㄚ', 'ㄇㄚ˙'])
    }));
    check('同音、連講都算對', r.a.every(Boolean)); check('別的東西不算', !r.n.some(Boolean)); check('小狗／狗／汪汪都算', r.d.every(Boolean)); check('貓不是狗', !r.dn.some(Boolean)); check('拼音對', r.s.every(Boolean)); check('拼音錯', !r.sn.some(Boolean)); check('句子', r.say && !r.miss);
  },
  async 叫對() { const p = await open({ asr: true }, ['把拔']); await tap(p, '.btn.main'); await tap(p, '.btn.main'); await p.waitForSelector('.bigz'); check('叫對名字，圖卡跳起來、浮出注音', await p.locator('.card.up').count() === 1); },
  async 聽不懂() { const p = await open({ asr: true }, ['', '嘎嘎嘎', '']); await tap(p, '.btn.main'); await tap(p, '.btn.main'); await p.waitForSelector('.bigz', { timeout: 15000 }); const s = await S(p); check('示範後照樣往前，不算錯', !(s.mem['ㄅ'] || {}).miss); check('有再給機會', await p.evaluate(() => heardCount) === 3); },
  async 麥克風被擋() { const p = await open({ asr: true }, ['!network']); await tap(p, '.btn.main'); await tap(p, '.btn.main'); await p.waitForSelector('#foot .btn.main'); await tap(p, '#foot [data-a=itap]'); await p.waitForSelector('.bigz'); check('沒網路或沒麥克風，改用點的', true); },
  async 怪物用唸的() { const p = await open({ asr: true, at: 2, traced: {} }, ['八']); await tap(p, '.btn.main'); await tap(p, '.btn.main'); await p.evaluate(() => { KZ.G.steps.splice(0, 1); KZ.G.i = -1; }); await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button data-a="next" id="t"></button>')); await tap(p, '#t'); await p.waitForSelector('.mon.bye', { timeout: 12000 }); check('唸對打退怪物', true); },
  async 錄音() {
    const p = await open(); await tap(p, '.btn.main'); await tap(p, '[data-a=parent]'); await hold(p); await tap(p, '[data-a=studio]'); await tap(p, '[data-a="rec:z:ㄅ"]'); await p.waitForTimeout(900); await tap(p, '[data-a="rec:z:ㄅ"]'); await p.waitForSelector('[data-a="rplay:z:ㄅ"]');
    const size = await p.evaluate(() => new Promise(r => { const q = indexedDB.open('kids-zhuyin-56', 1); q.onsuccess = () => { const g = q.result.transaction('a').objectStore('a').get('z:ㄅ'); g.onsuccess = () => r(g.result ? g.result.size : 0); }; })); check('注音錄音存在手機裡', size > 500);
    await p.reload(); check('重開還在', !!(await S(p)).recs['z:ㄅ']);
  },
  async 克隆() {
    const p = await open(); await tap(p, '.btn.main'); await tap(p, '[data-a=parent]'); await hold(p); await tap(p, '[data-a=clone]'); await tap(p, '[data-a=cagree]'); check('沒勾同意不能開始', await p.locator('.chk.need').count() === 1);
    await p.locator('#agree').check(); await tap(p, '[data-a=cagree]'); const [a, c] = (await p.locator('.sum').innerText()).match(/\d+/g).map(Number); await p.locator(`[data-g="${a * c}"]`).click();
    for (let i = 0; i < 2; i++) { await tap(p, '#recb'); await p.waitForTimeout(700); await tap(p, '#recb'); await p.waitForFunction(n => KZ.S.clone.got.length === n, i + 1); }
    let s = await S(p); check('可以分次錄、小名同時留用', !!s.recs['raw:0'] && !!s.recs.name && !!s.recs.p0); await tap(p, '[data-a=cskip]'); await tap(p, '[data-a=cgen]'); await p.waitForSelector('[data-a=cdel]', { timeout: 12000 });
    s = await S(p); check('生成後刪掉原始錄音', !Object.keys(s.recs).some(k => k.startsWith('raw:'))); await tap(p, '[data-a=cdel]'); await tap(p, '[data-a=cdel2]'); check('隨時可以刪', (await S(p)).clone.status === 'none');
  },
  async 故事錄音() { const p = await open(); await tap(p, '.btn.main'); await tap(p, '[data-a=cupboard]'); await tap(p, '[data-a="story:0"]'); await tap(p, '[data-a="srec:0"]'); await hold(p); await p.waitForSelector('[data-a="sstop:0"]'); await p.waitForTimeout(1200); await tap(p, '[data-a="sstop:0"]'); await p.waitForSelector('[data-a="sdel:story:0"]'); await tap(p, '[data-a="bed:0"]'); await p.waitForSelector('.bed.off', { timeout: 9000 }); check('故事錄好、睡前模式播完自動變黑', true); },
  async 時間到() {
    const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const p = await open({ stickers: ['蘋果'], day: { d: k, secs: 500, budget: 480, learned: ['ㄅ', 'ㄆ', 'ㄇ'] } }); await tap(p, '.btn.main'); await tap(p, '[data-a=album]'); await tap(p, '[data-a=feed]'); await p.waitForSelector('.note'); check('今天學會了 ㄅㄆㄇ', (await p.locator('.note').innerText()).includes('今天學會了 ㄅㄆㄇ')); await tap(p, '[data-a=home]'); check('主畫面變成休息', await p.locator('[data-a=more]').count() === 1); await tap(p, '[data-a=more]'); check('要大人同意才能再玩', await p.locator('#hold').count() === 1);
  },
  async 關卡() { const p = await open({ trial: false, done: {} }); await tap(p, '.btn.main'); await tap(p, '[data-a=map]'); check('第三顆起上鎖', await p.locator('[data-a="locked:2"]').count() === 1); await tap(p, '[data-a=home]'); await tap(p, '[data-a=parent]'); const x = await p.locator('#hold').boundingBox(); await p.mouse.move(x.x + 40, x.y + 30); await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up(); check('按不滿 3 秒進不去', await p.locator('.menu').count() === 0); await tap(p, '[data-a=close]'); await tap(p, '[data-a=zbook]'); await tap(p, '[data-a="zpage:ㄅ"]'); check('前兩顆星球沒有描紅', await p.locator('.zpage').count() === 1 && await p.locator('[data-a^=ftrace]').count() === 0); },
  async 小名安全() { const p = await open({ nick: '<img src=x onerror=alert(1)>' }); await tap(p, '.btn.main'); check('小名不會變成程式碼', await p.locator('#app img').count() === 0); },
  async 離線() { const p = await open(); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(600); await p.context().setOffline(true); await p.reload(); await tap(p, '.btn.main'); check('斷網重開還能玩', await p.locator('.world').count() === 1); }
};
await Promise.all(Object.entries(T).map(([n, f]) => f().catch(e => bad.push(`${n}：${e.message.split('\n')[0]}`))));
await b.close(); srv.close(); console.log(`通過 ${ok} 項，失敗 ${bad.length} 項`); bad.forEach(x => console.log('  ✗', x)); process.exit(bad.length ? 1 : 0);
