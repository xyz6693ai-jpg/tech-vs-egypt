// 王招還原＋不卡死＋存檔 自動檢查（工單75；以後每次改版都跑這支）
//
// 用法（在專案資料夾）：
//   node tools/bosscheck.js [遊戲資料夾]     （不寫＝檢查這個資料夾；要比對舊版就給舊版的資料夾）
// 用無頭瀏覽器開遊戲，真的用滑鼠點，檢查：
//   A. 12 隻王各打一場：王招故意失敗 → 馬上打贏 → 背包（位置、方向、階級、屬性、編譯邊）和開打前一樣，存檔裡也一樣；王招進行到一半就打贏也一樣
//   B. 體檢 01～03：教學和視窗同時出現不會卡死；重新整理按「繼續」也能玩
//   C. 體檢 04：基地到 0 就是輸，不會又判贏、不給算力；同一波只結束一次
//   D. 體檢 06：天賦「中斷當機」打斷王招後，王真的停住
//   E. 體檢 08：存檔壞掉用備份、兩份都壞才重來、存不進去提示一次
// 最後一行印「王招還原檢查：N 項」。有問題時 process.exitCode = 1。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
      const p = path.join(ROOT, f);
      if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
      fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}
// 共用起點：跳過開場、教學、提示（要測哪一段教學再把那個記號拿掉）
const BASE = (off = []) => {
  META = freshMeta();
  Object.assign(META, { cuts: ['intro'], tut: 1, tutDone: 1, tutRelic: 1, tutCtrlC: 1, tutDeath: 1, runs: 2, login: { day: todayStr(), n: 1, got: true }, hintSeen: { sync: 1, dps: 1, skill: 1, mlink: 1, more: 1, sell: 1, aimerge: 1 }, qteSeen: {} });
  for (let i = 1; i <= 12; i++) META.qteSeen[i] = 1;
  for (const k of off) delete META[k];
  saveMeta(); $('loginScreen').classList.add('hidden');
};

const bad = [], rows = [];
const jobs = []; let part = 0; // 每一段各開一個瀏覽器頁，4 段同時跑；結果照順序印
const job = fn => { const k = ++part; jobs.push(async () => { const out = []; await fn((id, ok, say) => { out.push([id, ok, say]); if (!ok) bad.push(id); }); rows[k] = out; }); };

(async () => {
  const srv = await serve(), URL0 = `http://127.0.0.1:${srv.address().port}/index.html`;
  const br = await chromium.launch(), errs = [];
  async function open(off, setup, arg) {
    const cx = await br.newContext({ viewport: { width: 390, height: 844 } }), p = await cx.newPage();
    p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.goto(URL0); await p.waitForFunction(() => typeof G !== 'undefined' && !!G && typeof bossQteTick === 'function');
    await p.evaluate(BASE, off || []);
    if (setup) await p.evaluate(setup, arg);
    return p;
  }
  const end = p => p.context().close();
  // 真的點：看得到、點得到才算（點元素中間）
  async function tap(p, sel) {
    const b = await p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, sel);
    if (!b) return false; await p.mouse.click(b.x, b.y); await sleep(120); return true;
  }
  const shut = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !e || e.classList.contains('hidden'); }, sel);
  const lock = p => p.evaluate(() => (tutLock ? tutLock.kind : null));

  /* ---------------- A. 12 隻王 ---------------- */
  for (const from of [1, 5, 9]) job(async note => {
    const p = await open([]);
    for (let ch = from; ch < from + 4; ch++) {
      const r = await p.evaluate(ch => {
        const NAME = BOSS_QTE[ch].name, out = { name: NAME, runs: 0, bad: [], hit: new Set() };
        const full = [...TALENT_BOARD.byId.keys()].filter(id => /^(T000|PACK|WCAP)/.test(id));
        const snap = () => { const lit = syncInfo().lit, o = {}; for (const w of G.items) o[w.uid] = JSON.stringify({ 位置: [w.x, w.y], 方向: w.rot, 階級: w.tier, 編譯邊: [w.edge || null, lit[w.uid] || null], 屬性: ITEMS[w.id].kind === 'atk' ? wstats(w).elem : null }); return o; };
        const diff = (a, b) => { const d = []; for (const k in a) { if (!b[k]) { d.push('少一件'); continue; } const x = JSON.parse(a[k]), y = JSON.parse(b[k]); for (const f in x) if (JSON.stringify(x[f]) !== JSON.stringify(y[f])) d.push(f); } if (Object.keys(b).length !== Object.keys(a).length) d.push('件數'); return [...new Set(d)]; };
        const N = ch === 3 || ch === 11 ? 12 : 4;
        for (let n = 0; n < N; n++) for (const how of ['失敗後打贏', '招到一半打贏']) {
          if (how === '招到一半打贏' && n > 1) continue;
          META.talent = freshTalent(); META.talent.lit = full.slice(); META.bossNew = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; META.cuts = [...Object.keys(CUTSCENES), 'intro'];
          beginRun((ch - 1) * CHAPTER_WAVES + CHAPTER_WAVES); showScreen(null); G.paused = true; // 主迴圈停住，下面自己一格一格跑
          document.querySelectorAll('#bossPreview,#bossTalk,#pickScreen,#loseScreen').forEach(e => e.classList.add('hidden'));
          G.items = []; const R0 = G.open.slice();
          for (const [id, t] of [['drone', 3], ['tesla', 3], ['cobra', 2], ['laser', 2], ['jar', 2], ['ankh', 2]]) { if (!ITEMS[id]) continue; const s = findSpot(id); if (s) G.items.push(makeItem(id, t, s.x, s.y, s.rot || 0)); }
          // 給一把武器編譯邊並貼上對的遺物（讓邊真的亮起來）
          edge: for (const w of G.items) { if (ITEMS[w.id].kind !== 'atk' || ITEMS[w.id].born) continue; for (let cell = 0; cell < w.cells.length; cell++) for (let dir = 0; dir < 4; dir++) { w.edge = { cell, dir, el: 'fire' }; const L = edgeLocal(w); if (!L) continue; const tx = w.x + L.x + EDGE_DIRS[L.dir][0], ty = w.y + L.y + EDGE_DIRS[L.dir][1], rel = makeItem(ELEM_RELIC.fire, 1, tx, ty); if (canPlace(tx, ty, rel.cells, rel.uid)) { G.items.push(rel); break edge; } } delete w.edge; }
          G.statCache = new Map(); G.teased = G.wave; G.gold = 100;
          const a = snap(), litN = Object.keys(syncInfo().lit).length; if (!litN) out.bad.push('（測試沒擺好：編譯邊沒亮）');
          startWave(); if (G.phase !== 'fight') { out.bad.push('沒開打'); continue; }
          G.life = G.maxLife = 1e9; G.queue = []; G.monsters = []; spawn(`boss${ch}`); const m = G.monsters[0]; m.x = 200; m.introDone = true; G.banner = null; G.intro = null;
          update(1 / 30); G.intro = null; m.charge = null; m.skCd = 99;
          qteStart(m); qteCast(); if (!G.qte) { out.bad.push('王招沒放出來'); continue; }
          if (G.qte.phase !== 'active') { G.qte.phase = 'alert'; qteActivate(); }
          if (how === '失敗後打贏') { qteFail(); qTierTick(0); }
          const mid = snap(); for (const d of diff(a, mid)) out.hit.add(d);
          for (const w of G.items) { if (w.offT > 0) out.hit.add('停火'); if (w.qteMissT > 0) out.hit.add('亂瞄準'); if (w.qteSlowT > 0) out.hit.add('攻速減半'); }
          const wave = G.wave; let g = 0; m.hp = 0; kill(m, null); while (G.phase === 'fight' && g++ < 60) update(1 / 30);
          if (G.phase === 'fight') { out.bad.push('打不贏'); continue; }
          // 三選一、通關等不影響背包；存檔裡的背包也要一樣
          const d1 = diff(a, snap()); for (const d of d1) out.bad.push(`${how}：${d}`);
          for (const w of G.items) if (w.offT > 0 || w.offLabel || (w.qteMul || 1) !== 1 || w.qteMissT > 0 || w.qteSlowT > 0 || w.qteElem || w.qteTier) out.bad.push(`${how}：懲罰沒清掉`);
          if (G.phase !== 'clear') { G.noSave = false; saveGame(); const s = JSON.parse(localStorage.getItem(SAVE_KEY)); const now = JSON.stringify(s.items.map(i => [i.id, i.tier, i.x, i.y, i.rot, i.edge || null])), was = JSON.stringify(G.rewindSnap.items.map(i => [i.id, i.tier, i.x, i.y, i.rot, i.edge || null])); if (now !== was) out.bad.push(`${how}：存檔裡的背包變了`); }
          if (G.wave !== wave + 1) out.bad.push(`波數多跳了（${wave}→${G.wave}）`);
          out.runs++;
          document.querySelectorAll('#bossTalk,#clearScreen,#adminScreen,#cutScreen').forEach(e => e.classList.add('hidden'));
        }
        const cnt = {}; for (const b of out.bad) cnt[b] = (cnt[b] || 0) + 1;
        return { name: out.name, runs: out.runs, hit: [...out.hit], bad: Object.entries(cnt).map(([k, v]) => `${k}×${v}`) };
      }, ch);
      note(`王${String(ch).padStart(2, '0')} ${r.name}`, !r.bad.length, `打 ${r.runs} 場，戰鬥中動到：${r.hit.join('、') || '（只扣王或全部復火）'}；打完${r.bad.length ? '不一樣：' + r.bad.join('、') : '跟開打前一樣'}`);
    }
    await end(p);
  });

  /* ---------------- B. 卡死 ---------------- */
  const FIGHT5 = () => { beginRun(5); showScreen(null); G.teased = 5; for (const [id, t] of [['tesla', 3], ['cobra', 2]]) { const s = findSpot(id); if (s) G.items.push(makeItem(id, t, s.x, s.y, s.rot || 0)); } G.life = G.maxLife = 1e6; G.paused = false; startWave(); G.queue = []; G.monsters = []; spawn('boss1'); const m = G.monsters[0]; m.hp = m.maxHp = 1e9; m.x = 260; m.introDone = true; G.banner = null; m.skCd = 99; m.qteT = 1.2; m.qteHp = 0; m.qteQ = 0; G.bossActT = null; };
  for (const [what, openIt, sel, closeSel] of [['輸出統計', () => openDmgPanel(), '#dmgPanel', '#dmgClose'], ['機率表', () => showOdds(), '#oddsPanel', '#oddsPanel .odds-close'], ['道具頁', () => showItemPage('drone'), '#itemPage', '#ipOk']]) job(async note => {
    const p = await open(['tutCtrlC'], FIGHT5); await p.evaluate(openIt);
    const was = !(await shut(p, sel));
    await p.waitForFunction(() => tutLock && tutLock.kind === 'ctrlc', null, { timeout: 20000 }).catch(() => {});
    const taught = await lock(p) === 'ctrlc', auto = await shut(p, sel);
    if (!auto) { await tap(p, closeSel); await p.mouse.click(5, 420); await sleep(100); }
    await tap(p, '#hk_c'); await sleep(1200);
    const ok = await shut(p, sel) && !(await lock(p));
    note(`體檢01 開著「${what}」時王第一次放招`, was && taught && auto && ok, !was ? '（測試沒擺好：視窗沒開）' : !taught ? '（教學沒出來）' : `視窗${auto ? '自動關掉' : '沒關'}，按 Ctrl+C ${ok ? '有反應，繼續打' : '後還是鎖住，整個畫面點不動'}`);
    await end(p);
  });
  // 02：第 4 波打贏進第 5 波、買得起遺物
  const SHOP5 = () => { META.bossNew = []; beginRun(4); showScreen(null); G.items = []; const s = findSpot('drone'); const w = makeItem('drone', 2, s.x, s.y); G.items.push(w);
    find: for (const o of G.open) { w.x = o % PACK_COLS; w.y = Math.floor(o / PACK_COLS); if (!canPlace(w.x, w.y, w.cells, w.uid)) continue; for (let cell = 0; cell < w.cells.length; cell++) for (let dir = 0; dir < 4; dir++) { w.edge = { cell, dir, el: 'fire' }; const L = edgeLocal(w); if (!L) continue; const tx = w.x + L.x + EDGE_DIRS[L.dir][0], ty = w.y + L.y + EDGE_DIRS[L.dir][1]; if (inGrid(tx, ty) && isOpen(tx, ty) && !itemAt(tx, ty)) break find; } }
    G.gold = 500; G.paused = false; startWave(); G.life = G.maxLife; G.queue = []; G.monsters = []; };
  const relicDo = async p => { // 真的照教學做：把商店那張拖到亮的格子
    const q = await p.evaluate(() => { if (!tutLock || tutLock.kind !== 'relic') return null; const h = tutHoles(), st = stageEl.getBoundingClientRect(), k = st.width / stageEl.offsetWidth; return h.slice(0, 2).map(r => ({ x: st.left + (r.x + r.w / 2) * k, y: st.top + (r.y + r.h / 2) * k })); });
    if (!q || q.length < 2) return false;
    await p.mouse.move(q[0].x, q[0].y); await p.mouse.down(); for (let i = 1; i <= 12; i++) { await p.mouse.move(q[0].x + (q[1].x - q[0].x) * i / 12, q[0].y + (q[1].y - q[0].y) * i / 12); await sleep(16); } await p.mouse.up(); await sleep(2200);
    return !(await lock(p));
  };
  job(async note => {
    const p = await open(['tutRelic'], SHOP5); await sleep(2500);
    const st = await p.evaluate(() => ({ bp: !$('bossPreview').classList.contains('hidden'), k: tutLock && tutLock.kind, wave: G.wave }));
    await tap(p, '#bpOk'); await sleep(900);
    const closed = await shut(p, '#bossPreview'), k2 = await lock(p), did = await relicDo(p);
    note('體檢02 第 5 波開始，王關預告＋遺物教學', st.wave === 5 && st.bp && closed && k2 === 'relic' && did, `預告${st.bp ? '有' : '沒'}跳、同時教學=${st.k || '等著'}；按「知道了」${closed ? '關得掉' : '關不掉'}；${closed ? `之後教學=${k2 || '沒出來'}，照著做${did ? '教完可以繼續玩' : '做不完'}` : '商店、返回也點不動'}`);
    await end(p);
  });
  job(async note => { // 02：已經卡住的存檔：重新整理 → 繼續
    const p = await open(['tutRelic'], SHOP5); await sleep(1500); await p.evaluate(() => { G.noSave = false; saveGame(); });
    await p.reload(); await p.waitForFunction(() => typeof G !== 'undefined' && !!G); await sleep(600);
    await tap(p, '#btnContinue'); await sleep(1500);
    const bp = !(await shut(p, '#bossPreview')); await tap(p, '#bpOk'); await sleep(900);
    const closed = await shut(p, '#bossPreview'), did = await lock(p) === 'relic' ? await relicDo(p) : closed;
    if (closed && !(await lock(p))) await tap(p, '#btnGo'); await sleep(300);
    const ph = await p.evaluate(() => G.phase);
    note('體檢02 卡住的存檔重新整理按「繼續」', closed && did && ph === 'fight', `預告${bp ? '又跳出來' : '沒跳'}，${closed ? '關得掉' : '關不掉、又卡住'}；按開戰${ph === 'fight' ? '能打' : '沒反應'}`);
    await end(p);
  });
  for (const [what, openIt, sel, closeSel] of [['機率表', () => showOdds(), '#oddsPanel', '#oddsPanel .odds-close'], ['基地數值', () => showStats(), '#statsPanel', '#statsPanel'], ['輸出統計', () => openDmgPanel(), '#dmgPanel', '#dmgClose'], ['道具頁', () => showItemPage('drone'), '#itemPage', '#ipOk']]) job(async note => {
    const p = await open([], SHOP5); await sleep(700); await p.evaluate(() => { $('bossPreview').classList.add('hidden'); G.teased = G.wave; $('pickScreen').classList.add('hidden'); });
    await p.evaluate(openIt); await p.evaluate(() => { delete META.tutRelic; }); await sleep(1200);
    const k1 = await lock(p); await tap(p, closeSel); await sleep(900);
    const closed = await shut(p, sel), k2 = await lock(p);
    note(`體檢02 開著「${what}」時遇到教學`, closed && !k1 && k2 === 'relic', `${k1 ? '教學直接蓋上來' : '教學先等'}；${what}${closed ? '關得掉' : '關不掉'}；關掉後教學=${k2 || '沒出來'}`);
    await end(p);
  });
  job(async note => { // 教學已經鎖住了視窗才開（保險）：關閉鈕要按得到
    const p = await open([], SHOP5); await sleep(700); await p.evaluate(() => { $('bossPreview').classList.add('hidden'); G.teased = G.wave; delete META.tutRelic; }); await sleep(900);
    const k1 = await lock(p); await p.evaluate(() => showOdds()); await sleep(200); await tap(p, '#oddsPanel .odds-close');
    const closed = await shut(p, '#oddsPanel'); await sleep(200); const k2 = await lock(p);
    note('一-3 教學鎖住時開著的視窗', k1 === 'relic' && closed && k2 === 'relic', `教學=${k1}；關閉鈕${closed ? '按得到，關掉後教學還在' : '按不到'}`);
    await end(p);
  });
  job(async note => { // 保險：找不到可以按的目標 → 自動解開；目標還在就算看很久也不解開
    const p = await open([], SHOP5); await sleep(700); await p.evaluate(() => { $('bossPreview').classList.add('hidden'); G.teased = G.wave; delete META.tutRelic; }); await sleep(900);
    const k0 = await lock(p); await sleep(8000); const k1 = await lock(p);
    await p.evaluate(() => { tutHoles = () => []; }); await sleep(4000); const k2 = await lock(p);
    note('一-4 教學的保險', k0 === 'relic' && k1 === 'relic' && !k2, `玩家慢慢看 8 秒：${k1 ? '不會解開' : '被解開了'}；目標不見：${k2 ? '一直鎖著' : '自動解開'}`);
    await end(p);
  });
  job(async note => { // 王招教學：不按「我懂了」就一直等
    const p = await open(['qteSeen'], FIGHT5); await p.waitForFunction(() => G.qte && G.qte.phase === 'teach', null, { timeout: 20000 }).catch(() => {}); await sleep(6000);
    const ph = await p.evaluate(() => G.qte && G.qte.phase); await tap(p, '#qteGotIt'); await sleep(100); const ph2 = await p.evaluate(() => G.qte && G.qte.phase);
    note('一-4 王招教學等「我懂了」', ph === 'teach' && ph2 === 'active', `停 6 秒＝${ph === 'teach' ? '還在等' : ph}；按「我懂了」＝${ph2 === 'active' ? '開始倒數' : ph2}`);
    await end(p);
  });
  job(async note => { // 03：第一次輸，0.7 秒內按回溯
    const p = await open(['tutDeath'], () => { beginRun(3); showScreen(null); G.paused = false; startWave(); G.life = 1; hurtBase({ type: 'scarab', x: 60, y: 300, curseT: 0 }, 1e6); });
    await tap(p, '#btnRewind'); await sleep(1500); const ad = !(await shut(p, '#adScreen')), k1 = await lock(p);
    await sleep(3000); await tap(p, '#adClose'); await sleep(800);
    const closed = await shut(p, '#adScreen'), s = await p.evaluate(() => ({ ph: G.phase, k: tutLock && tutLock.kind }));
    note('體檢03 第一次輸馬上按「回到這一波開打前」', ad && closed && s.ph === 'shop' && !s.k, `廣告播放時教學=${k1 || '等著'}；廣告${closed ? '關得掉' : '關不掉'}；結果=${s.ph === 'shop' ? '回到開打前' : '卡在輸的畫面'}`);
    // 接著再輸一次：教學這時才教，也教得完
    if (closed) {
      await p.evaluate(() => { startWave(); G.life = 1; hurtBase({ type: 'scarab', x: 60, y: 300, curseT: 0 }, 1e6); }); await sleep(1300); const k = await lock(p);
      const seen = []; for (let i = 0; i < 14 && await lock(p); i++) { const [sel, step] = await p.evaluate(() => [{ home: '#btnToHome', tal: '#btnUpg', light: '#btnTalLight', back: '#talentScreen [data-back]', start: '#btnStart' }[tutLock.step], tutLock.step]); if (seen[seen.length - 1] !== step) seen.push(step); if (sel) await tap(p, sel); else { const c = await p.evaluate(() => { const r = tutHoles()[0], st = stageEl.getBoundingClientRect(), k = st.width / stageEl.offsetWidth; return { x: st.left + (r.x + r.w / 2) * k, y: st.top + (r.y + r.h / 2) * k }; }); await p.mouse.click(c.x, c.y); } await sleep(450); }
      note('體檢03 之後再輸：教點天賦', k === 'death' && !(await lock(p)), `教學=${k || '沒出來'}，走過 ${seen.join('→')}，${await lock(p) ? '沒教完' : '教完'}`);
    }
    await end(p);
  });

  /* ---------------- C. 結算 ---------------- */
  const LAST = o => { // 最後一隻冥火木乃伊死在門口（被燒死，走真的 update），基地只剩一點血
    META.talent = freshTalent(); const tal0 = window.__tal = window.__tal || tal; tal = k => (k === 'hourglass' ? (o.hg ? 1 : 0) : tal0(k));
    beginRun(o.w); showScreen(null); for (const k of ['pickScreen', 'loseScreen', 'bossTalk']) $(k).classList.add('hidden'); G.teased = G.wave; G.noSave = false; G.paused = true; startWave(); G.queue = []; G.monsters = [];
    spawn(Object.keys(MONSTERS).find(k => MONSTERS[k].skill === 'deathBurn')); const m = G.monsters[0]; Object.assign(m, { x: MON_SKILL.deathBurn.x - 10, hp: 1, burnT: 2, burnTick: 0.99, burnDps: 1e6, burnSrc: null, hitT: 9 });
    const a = { g: G.gold, w: G.wave, sh: META.shards, runs: META.runs }; G.goldAcc = 0.99; G.shardAcc = 0.99; G.life = 0.5; for (let i = 0; i < 5; i++) update(1 / 30);
    return { ph: G.phase, life: G.life, dg: G.gold - a.g, dw: G.wave - a.w, dsh: META.shards - a.sh, druns: META.runs - a.runs, lose: !$('loseScreen').classList.contains('hidden'), save: localStorage.getItem(SAVE_KEY) !== null, rev: !!G.revived };
  };
  job(async note => {
    const p = await open([]); const r = await p.evaluate(LAST, { w: 12 });
    note('體檢04 最後一隻冥火木乃伊把基地炸到 0', r.ph === 'lost' && r.dw === 0 && r.dg === 0 && r.dsh === 0 && r.druns === 1 && r.lose && !r.save, `${r.druns ? '先記一次輸，' : ''}結果=${r.ph === 'lost' ? '輸' : '又判贏'}，算力 +${r.dg}、晶片 +${r.dsh}、波數 +${r.dw}、輸的畫面${r.lose ? '有' : '沒'}出來${r.save ? '、又存了一份過關的進度' : ''}`);
    const h = await p.evaluate(LAST, { w: 12, hg: 1 });
    note('體檢04 同樣情況但有黃金沙漏', h.rev && h.life > 0 && h.dw === 1 && !h.lose, `${h.rev ? '復活' : '沒復活'}，剩 ${h.life} 血，${h.dw === 1 ? '算過關一次' : `波數 +${h.dw}`}`);
    const w = await p.evaluate(() => { META.talent = freshTalent(); beginRun(2); showScreen(null); G.paused = true; startWave(); G.queue = []; G.monsters = []; const g = G.gold, w0 = G.wave; winWave(); const g1 = G.gold; winWave(); lose(); return { w: G.wave - w0, more: G.gold - g1, got: g1 - g, ph: G.phase }; });
    note('二-1 同一波只結束一次', w.w === 1 && w.more === 0 && w.got > 0 && w.ph !== 'lost', `連叫兩次過關＋一次輸：波數 +${w.w}、第二次多給 ${w.more}、狀態=${w.ph}`);
    await end(p);
  });

  /* ---------------- D. 中斷當機 ---------------- */
  for (const [ids, want] of [[[], 0], [['W05b'], 2], [['W05b', 'W12c'], 3]]) job(async note => {
    const p = await open([]); await p.evaluate(ids => { META.talent = freshTalent(); META.talent.lit.push(...ids); }, ids); await p.evaluate(FIGHT5);
    await p.waitForFunction(() => G.qte && G.qte.phase === 'scan' && G.qte.e >= BOSS_QTE_RULE.scan - 0.08, null, { timeout: 20000, polling: 8 }).catch(() => {});
    const r = await p.evaluate(() => { G.hk.c = 0; const m = G.monsters[0], t0 = G.time; useHotkey('c'); window.__m = m; window.__t0 = t0; return { cut: G.qteEnd && G.qteEnd.kind, stun: m.stunT || 0, txt: G.texts.map(t => t.txt).filter(t => /當機|打斷/.test(t)) }; });
    const x0 = await p.evaluate(() => window.__m.x); await sleep(1500); const moved = Math.max(0, x0 - await p.evaluate(() => window.__m.x)); // 往前走了多少（被打退不算）
    note(`體檢06 打斷王招（天賦 ${ids.join('＋') || '沒點'}）`, r.cut === 'cut' && Math.abs(r.stun - want) < 0.05 && (want ? moved < 0.5 : true), `王停 ${r.stun} 秒（應該 ${want}），1.5 秒內走了 ${moved.toFixed(1)}，跳字：${r.txt.join('、')}`);
    await end(p);
  });

  /* ---------------- E. 存檔 ---------------- */
  const reload = async p => { await p.reload(); await p.waitForFunction(() => typeof G !== 'undefined' && !!G); await sleep(700); await p.evaluate(() => $('loginScreen').classList.add('hidden')); await sleep(600); return p.evaluate(() => ({ sh: META.shards, lit: talState().lit.length, wave: G.wave, items: G.items.length, cont: !$('btnContinue').classList.contains('hidden'), toast: $('toast').classList.contains('hidden') ? '' : $('toast').textContent })); };
  const SAVED = () => { META.shards = 9999; META.talent.lit = [...TALENT_BOARD.byId.keys()].slice(0, 6); if (!META.talent.lit.includes('T000')) META.talent.lit.unshift('T000'); saveMeta(); saveMeta(); beginRun(7); showScreen(null); const s = findSpot('tesla'); if (s) G.items.push(makeItem('tesla', 2, s.x, s.y, s.rot || 0)); G.noSave = false; G.paused = true; saveGame(); saveGame(); return { lit: META.talent.lit.length, items: G.items.length }; };
  const cut = k => { G.noSave = true; const v = localStorage.getItem(k); localStorage.setItem(k, v.slice(0, Math.floor(v.length / 2))); };
  job(async note => {
    let p, a, r;
    p = await open([]); a = await p.evaluate(SAVED); await p.evaluate(cut, 'phk-meta-v1'); r = await reload(p);
    note('體檢08 累積進度壞掉', r.sh === 9999 && r.lit === a.lit && /恢復/.test(r.toast), `晶片 9999→${r.sh}、天賦 ${a.lit}→${r.lit} 格，提示：${r.toast || '沒有'}`); await end(p);
  });
  job(async note => {
    let p, a, r;
    p = await open([]); a = await p.evaluate(SAVED); await p.evaluate(cut, 'phk-save-v1'); r = await reload(p);
    note('體檢08 這一局的存檔壞掉', r.cont && r.wave === 7 && r.items === a.items && /恢復/.test(r.toast), `第 7 波→${r.cont ? `還能繼續第 ${r.wave} 波、道具 ${r.items}/${a.items}` : '沒有「繼續」'}，提示：${r.toast || '沒有'}`); await end(p);
  });
  job(async note => {
    let p, a, r;
    p = await open([]); await p.evaluate(SAVED); await p.evaluate(() => { G.noSave = true; for (const k of Object.keys(localStorage)) if (/^phk-(meta|save)-v1/.test(k)) localStorage.setItem(k, '{"壞'); }); r = await reload(p);
    note('四-2 兩份都壞', r.sh === 0 && !r.cont && !!r.toast, `重新開始（晶片 ${r.sh}），提示：${r.toast || '沒有'}`); await end(p);
  });
  job(async note => {
    let p, a, r;
    p = await open([]); await p.evaluate(SAVED); await p.evaluate(cut, 'phk-meta-v1'); await p.evaluate(() => saveMeta()); await p.evaluate(cut, 'phk-meta-v1'); r = await reload(p);
    note('四-1 壞的不會蓋掉備份', r.sh === 9999, `主存檔壞掉後又存一次再壞一次：晶片 ${r.sh}`); await end(p);
  });
  job(async note => {
    let p, a, r;
    p = await open([]); await p.evaluate(SAVED); r = await p.evaluate(async () => { let n = 0; const t0 = toast; toast = (...x) => { n++; window.__say = String(x[0]); return t0(...x); }; const real = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; for (let i = 0; i < 5; i++) { saveMeta(); saveGame(); } await new Promise(q => setTimeout(q, 300)); Storage.prototype.setItem = real; return { n, say: window.__say || '' }; });
    note('四-3 存不進去', r.n === 1, `連存 10 次都失敗：提示 ${r.n} 次（${r.say || '沒有'}）`); await end(p);
  });
  job(async note => {
    let p, a, r;
    p = await open([]); await p.evaluate(SAVED); await p.evaluate(() => { G.paused = false; startWave(); G.revived = true; G.life = 1; hurtBase({ type: 'scarab', x: 60, y: 300, curseT: 0 }, 1e6); }); r = await reload(p);
    note('四 輸掉的局不會從備份復活', !r.cont, r.cont ? '重新整理後又能繼續輸掉的局' : '重新整理後沒有「繼續」'); await end(p);
  });

  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));
  for (const out of rows) for (const [id, ok, say] of out || []) console.log(`${ok ? '過  ' : '沒過'} ${id}　${say}`);
  await br.close(); srv.close();
  for (const e of [...new Set(errs)]) { bad.push('程式錯誤'); console.log('程式錯誤：' + e); }
  console.log(`王招還原檢查：${bad.length} 項`);
  process.exitCode = bad.length ? 1 : 0;
})().catch(e => { console.error(e); process.exit(2); });
