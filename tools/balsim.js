/* 平衡單18 機器人跑場工具：node tools/balsim.js 工作單.json 輸出.json
   工作單＝{ root, runs:[{ tag, el, list|lit, n, bossNew, clear, start, cap, count, seed0 }] }；4 核心同時跑，每場都有固定種子（遊戲裡有用到真實時鐘，重跑會有一點不同，要看多場平均） */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
if (process.argv[2] === '--worker') {
  const { load } = require('./simenv.js'); let g = null, root = null, clk = 0;
  process.on('message', j => {
    if (j.root !== root) { root = j.root; g = load(root, { now: () => ++clk, quiet: true }); g.run(fs.readFileSync(path.join(__dirname, 'balbot.js'), 'utf8'), 'balbot'); if (j.patch) g.run(j.patch, 'patch'); }
    g.seed(j.seed); let r;
    try {
      if (j.career) r = g.run(`BOT.career(${JSON.stringify(j)})`);
      else { const lit = (j.lit || g.run(`BOT.route(${JSON.stringify(j.list || [])},${j.n || 0})`)).concat(j.extra || []); r = g.run(`BOT.run(${JSON.stringify({ el: j.el, lit, bossNew: j.bossNew, clear: j.clear, start: j.start, cap: j.cap, pure: j.pure, fav: j.fav, hand: j.hand })})`); r.route = lit; r.cost = g.run(`BOT.cost(${JSON.stringify(lit)})`); }
    } catch (e) { r = { error: String(e && e.stack || e).slice(0, 600) }; }
    r.tag = j.tag; r.seed = j.seed; process.send(JSON.parse(JSON.stringify(r)));
  });
} else {
  const W = JSON.parse(fs.readFileSync(process.argv[2])), jobs = [], out = [], t0 = Date.now();
  for (const r of W.runs) for (let i = 0; i < r.count; i++) jobs.push(Object.assign({ root: W.root, patch: W.patch }, r, { seed: (r.seed0 || 1000) + i }));
  jobs.sort((a, b) => a.seed - b.seed);
  let live = 0; const total = jobs.length;
  for (let k = 0; k < Math.min(4, total); k++) {
    const c = cp.fork(__filename, ['--worker']); live++;
    const next = () => { const j = jobs.shift(); if (j) c.send(j); else c.kill(); };
    c.on('message', r => { out.push(r); next(); }); c.on('exit', () => { if (--live === 0) { fs.writeFileSync(process.argv[3], JSON.stringify(out)); console.log(`${out.length}/${total} 場 ${(Date.now() - t0) / 1000 | 0}s 錯誤 ${out.filter(r => r.error || r.bug).length}`); } });
    next();
  }
}
