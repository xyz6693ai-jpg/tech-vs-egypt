/* 平衡單18 平衡機器人（在遊戲的執行環境裡跑，不碰畫面）。給 tools/balsim.js 用。
   規則：照真的商店、背包、三選一、王招玩；五個屬性各走一條「流派」（同屬性的武器、遺物優先），不看廣告、不讀檔重來。 */
/* global G, META */
'use strict';
{ // 畫面、聲音、存檔換成空的；戰鬥規則一行都不動
  const no = () => {};
  const names = ['renderUI', 'toast', 'hideTip', 'showItemTip', 'renderSync', 'compileWatch', 'fxDamageText', 'fxSparks', 'coinDrop', 'cheer', 'sellFly', 'goldCubes', 'mergeFx', 'edgeArm', 'edgeDisarm', 'sfx', 'saveMeta', 'saveGame', 'clearSave', 'saveRunLog', 'renderHotkeys', 'renderSpeedBtn', 'bossText', 'bossSay', 'hitStop', 'showPick', 'showClear', 'renderLoseAds', 'renderShardBreak', 'hideMonCard', 'tutDone', 'fxBaseHit', 'fxMiss', 'fxIceBreak', 'flashRelic', 'flashRelics', 'sandBurst', 'edgeFirstTip', 'showUnlockCard', 'setNick', 'renderDmgPanel', 'showEdgePick', 'boom', 'qSound', 'bossStepFx'];
  for (const n of names) if (typeof globalThis[n] === 'function') globalThis[n] = no;
  globalThis.showBossTalk = (c, isNew, then) => { if (then) then(); };
  globalThis.playCutscene = (k, then) => { if (then) then(); };
  globalThis.saveData = () => null;
  globalThis.runDmgHtml = () => ''; globalThis.loseWhy = () => '';
  globalThis.runSpeed = () => 1;
  globalThis.fxLite = () => true;
  { // tal() 每次都把點亮清單接成字串，太慢：清單沒換就用上次的（結果一樣）
    let last = null, len = -1, C = {};
    globalThis.talOnly = key => {
      const lit = runTalLit() || talState().lit;
      if (lit !== last || lit.length !== len) { last = lit; len = lit.length; C = {}; for (const id of lit) for (const [e, v] of Object.entries(TALENT_BOARD.byId.get(id).def.eff || {})) C[e] = (C[e] || 0) + v; }
      return C[key] || 0;
    };
  }
}
{ // 只為了快：同樣的規則、同樣的結果
  const RC = new WeakMap(), rc0 = rotCells;
  globalThis.rotCells = (cells, rot) => { let a = RC.get(cells); if (!a) RC.set(cells, a = []); const k = ((rot % 4) + 4) % 4; return a[k] || (a[k] = rc0(cells, rot)); };
  globalThis.touching = (a, b) => {
    const A = a.cells, B = b.cells, ox = a.x - b.x, oy = a.y - b.y;
    if (ox > b.w || oy > b.h || -ox > a.w || -oy > a.h) return false;
    for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) { const dx = A[i][0] + ox - B[j][0], dy = A[i][1] + oy - B[j][1]; if ((dx === 0 && (dy === 1 || dy === -1)) || (dy === 0 && (dx === 1 || dx === -1))) return true; }
    return false;
  };
  globalThis.canPlace = (x, y, cells, ignoreUid) => {
    for (let i = 0; i < cells.length; i++) { const cx = x + cells[i][0], cy = y + cells[i][1]; if (!inGrid(cx, cy) || !isOpen(cx, cy)) return false; for (const it of G.items) { if (it.uid === ignoreUid) continue; const px = cx - it.x, py = cy - it.y; if (px < 0 || py < 0 || px >= it.w || py >= it.h) continue; for (const c of it.cells) if (c[0] === px && c[1] === py) return false; } }
    return true;
  };
}
const BOT = {
  el: 'fire', qteP: 0.65, cutP: 0.5, noise: 0.6, pure: false, // pure＝純流派：幾乎只拿自己屬性的武器和遺物（平衡單17 的打法）
  // 天賦：照優先順序一格一格點（中間沒路就補最便宜的路），點到 n 格
  route(list, n) {
    const lit = new Set(['T000']), out = ['T000'];
    const go = target => {
      if (lit.has(target)) return;
      const D = new Map(), Q = [];
      for (const id of lit) { D.set(id, { d: 0, p: null }); Q.push(id); }
      while (Q.length) {
        Q.sort((a, b) => D.get(a).d - D.get(b).d); const id = Q.shift(); if (id === target) break;
        for (const nb of TALENT_BOARD.byId.get(id).nb) { const c = TALENT_BOARD.byId.get(nb); if (!c || c.added || ULT_TALENTS.includes(nb) && !BOT.ult) continue; const d = D.get(id).d + 1 + c.cost / 1e6; if (!D.has(nb) || d < D.get(nb).d - 1e-12) { D.set(nb, { d, p: id }); Q.push(nb); } }
      }
      if (!D.has(target)) return;
      const path = []; for (let k = target; k && !lit.has(k); k = D.get(k).p) path.unshift(k);
      for (const k of path) { if (out.length - 1 >= n) return; lit.add(k); out.push(k); }
    };
    for (const t of list) { if (out.length - 1 >= n) break; if (TALENT_BOARD.byId.has(t)) go(t); }
    return out;
  },
  cost(lit) { return lit.reduce((a, id) => a + (id === 'T000' ? 0 : TALENT_BOARD.byId.get(id).cost), 0); },
  setup(o) {
    META = freshMeta(); talState(); META.talent.lit = o.lit.slice(); META.talent.seen = [...TALENT_BOARD.byId.keys()];
    META.bossNew = (o.bossNew || []).slice(); META.runs = 1; META.mainClear = !!o.clear;
    META.qteSeen = {}; for (let i = 1; i <= 12; i++) META.qteSeen[i] = 1;
    META.tutCtrlC = true; META.edgeTip = 1; META.best = 1; if (o.clear) META.bossBest = 60;
    BOT.el = o.el; BOT.pure = !!o.pure; BOT.fav = o.fav || null; BOT.hand = !!o.hand; metaUnlocked(); // hand＝買來就放好位置、之後不重排
    CHEAT.on = false;
  },
  pref(o) {
    const d = ITEMS[o.id], E = BOT.el; let k = 1;
    if (BOT.fav && d.kind === 'atk') return (o.id === BOT.fav ? 3 : 0.3) * (o.edge && o.edge.el === E ? 1.4 : 1); // 指定主力武器（例：火＋機械蜘蛛）
    if (E === 'none') return d.elemOf ? 0.8 : 1;
    if (d.kind === 'atk') { k = BOT.pure ? (d.born === E ? 3 : d.born ? 0.02 : 0.12) : d.born ? (d.born === E ? 2.4 : 0.3) : 0.75; if (o.edge) k *= o.edge.el === E ? 1.4 : 0.9; } else if (d.elemOf) k = d.elemOf === E ? 1.8 : BOT.pure ? 0.15 : 0.35;
    if (d.buff === 'gold') k = 1;
    return k;
  },
  edges(it) { const o = {}; return o; },
  // 這件放哪裡最強：試每個空位、每個方向
  place(it) {
    let best = null; const seen = new Set(), step = 1;
    G.items.push(it);
    for (let r = 0; r < 4; r++) {
      const c = rotCells(ITEMS[it.id].cells, r), k = cellsKey(c); if (!it.edge && seen.has(k)) continue; seen.add(k);
      setRot(it, r);
      for (let y = 0; y < SETTINGS.rows; y += step) for (let x = 0; x < PACK_COLS; x++) {
        if (!canPlace(x, y, it.cells, it.uid)) continue;
        it.x = x; it.y = y; const v = BOT.score(); if (!best || v > best.v) best = { v, x, y, rot: r };
      }
    }
    G.items.pop();
    return best;
  },
  score() { let v = layoutDps(); for (const w of G.items) if (ITEMS[w.id].buff === 'gold' || ITEMS[w.id].buff === 'heal') v *= 1.02; return v; },
  // 一件商店貨：買了之後總輸出多多少（買不下回 null）
  judge(o, base) {
    const price = shopPrice(o), d = ITEMS[o.id];
    if (o.free ? false : G.gold < price) return null;
    const twin = twinOf(o.id, o.tier), res = [];
    if (twin) { twin.tier++; const had = twin.edge; const v = BOT.score(); twin.tier--; twin.edge = had; res.push({ how: 'merge', v }); }
    const full = d.kind === 'atk' && weaponCount() >= weaponCap();
    const it = makeItem(o.id, o.tier, 0, 0); if (o.edge) it.edge = Object.assign({}, o.edge);
    if (!full) { const p = BOT.place(it); if (p) res.push({ how: 'place', v: p.v, p }); }
    if (!res.length || (full && !twin)) { // 換掉最弱的
      const cand = G.items.filter(i => full ? ITEMS[i.id].kind === 'atk' : true).filter(i => i.tier <= o.tier + 1).map(i => { G.items = G.items.filter(j => j !== i); const v = BOT.score(); G.items.push(i); return { i, v: v * (BOT.pref(i) < 1 ? 1.1 : 1) }; }).sort((a, b) => b.v - a.v).slice(0, 3);
      for (const { i } of cand) {
        const keep = G.items; G.items = keep.filter(j => j !== i);
        const p = (d.kind === 'atk' || weaponCount() > 0) ? BOT.place(it) : null; G.items = keep;
        if (p) res.push({ how: 'swap', v: p.v, p, out: i });
      }
    }
    BOT.climb(o, it, base, res);
    if (!res.length) return null;
    const b = res.sort((a, c) => c.v - a.v)[0];
    b.gain = (b.v - base) / Math.max(1, base) * BOT.pref(o);
    if (b.how === 'bench') { b.gain = b.pot; b.price = price; return b; }
    b.gain *= 1 + (Math.random() - 0.5) * BOT.noise; // 看走眼
    if (b.how === 'merge') b.gain += 0.02;
    if (b.how === 'swap') b.gain -= 0.03;
    if (b.how === 'place') b.gain += 0.015 * (BOT.pref(o) > 1 ? 2 : BOT.pref(o)); // 之後能合成
    b.price = price; return b;
  },
  // 高階的已經有了：再買低一階的來疊（先放暫存區，沒有就放背包空位）。價值＝升一階能多的輸出 ÷ 還差幾件
  climb(o, it, base, res) {
    if (o.free) return;
    if ((G.reserve || []).some(r => r.id === o.id && r.tier === o.tier)) { res.push({ how: 'bench', v: base * 9, pot: 0.2 }); return; } // 暫存區有一樣的：買來直接合
    const big = G.items.filter(j => j.id === o.id && j.tier > o.tier && j.tier < maxTier() && j.tier - o.tier <= 2).sort((a, b) => a.tier - b.tier)[0];
    if (!big) return;
    big.tier++; const up = BOT.score() / base - 1; big.tier--;
    const pot = up / Math.pow(2, big.tier - o.tier) * BOT.pref(o) * 0.8;
    if (pot > 0.004 && resFits(it)) res.push({ how: 'bench', v: base * (1 + pot), pot });
  },
  merge() { // 背包＋暫存區一起合
    for (let again = true; again;) {
      again = false; autoMerge();
      for (const r of G.reserve || []) {
        const t = G.items.find(i => i.id === r.id && i.tier === r.tier && i.tier < maxTier()) || G.reserve.find(i => i !== r && i.id === r.id && i.tier === r.tier && i.tier < maxTier());
        if (t) { t.tier++; mergeEdge(t, r, false); G.reserve = G.reserve.filter(i => i !== r); again = true; break; }
      }
    }
  },
  // 暫存區滿了：賣掉最沒希望的
  tidyBench() {
    for (const r of [...(G.reserve || [])]) if (!G.items.some(j => j.id === r.id && j.tier > r.tier && j.tier < maxTier())) { G.reserve = G.reserve.filter(i => i !== r); G.gold += sellPrice(r.id, r.tier); BOT.st.sold++; }
  },
  take(i, b) {
    const o = G.shop[i], cost = shopPrice(o);
    if (b.how === 'bench') { G.gold -= cost; const r = makeItem(o.id, o.tier, 0, 0); if (o.edge) r.edge = Object.assign({}, o.edge); if (!resPut(r)) G.reserve.push(r); }
    else if (b.how === 'merge') { const t = twinOf(o.id, o.tier); G.gold -= cost; t.tier++; mergeEdge(t, o, false); }
    else {
      if (b.how === 'swap') { G.items = G.items.filter(j => j !== b.out); G.gold += sellPrice(b.out.id, b.out.tier); BOT.st.sold++; }
      G.gold -= cost;
      const it = makeItem(o.id, o.tier, b.p.x, b.p.y, b.p.rot); if (o.edge) it.edge = Object.assign({}, o.edge); G.items.push(it);
    }
    BOT.st.spent += cost; BOT.st.bought++; BOT.st.tiers[o.tier] = (BOT.st.tiers[o.tier] || 0) + 1;
    G.shop[i] = null; G.locks[i] = false; G.lockPaid[i] = false;
    BOT.merge(); BOT.dirty = b.how !== 'bench' || BOT.dirty;
  },
  shopPhase() {
    BOT.merge(); BOT.tidyBench();
    for (let guard = 0; guard < 60; guard++) {
      for (let g2 = 0; g2 < 6; g2++) {
        const base = BOT.score(); let best = null;
        for (let i = 0; i < G.shop.length; i++) { const o = G.shop[i]; if (!o) continue; const b = BOT.judge(o, base); if (b && b.gain > 0.005 && (!best || b.gain > best.b.gain)) best = { i, b }; }
        if (!best) break; BOT.take(best.i, best.b);
      }
      const rp = rerollPrice();
      if (!tal('rerollUnlock') || G.rerolls >= rerollMax()) break;
      const avg = shopPriceAvg(); // 刷出來至少買得起一件一般貨才刷
      if (G.gold - rp < avg) break;
      G.gold -= rp; G.rerolls++; G.rrN = (G.rrN || 0) + 1; G.rrGold = (G.rrGold || 0) + rp; rollShop(true);
    }
    if (BOT.dirty) { BOT.dirty = false; if (!BOT.hand) BOT.pack(isBossWave(G.wave) || G.wave % 5 === 4 ? 1 : 0.4); }
    // 平衡單18補：天賦「自動排最強」的免費次數。每局最多 3 次，留到第 9、24、39 波之後才各用一次（想得比平常久）；舊版沒有這個天賦就跳過
    if (typeof autoBestFreeLeft === 'function' && autoBestFreeLeft() > 0 && G.wave >= [9, 24, 39][G.autoUsed || 0] && G.items.length > 3) { G.autoUndo = null; AUTO_BEST.ms = 800; AUTO_BEST.polishMs = 300; const n = G.autoUsed || 0; autoBestPack(); G.autoUndo = null; G.autoUsed = n + 1; BOT.st.auto = (BOT.st.auto || 0) + 1; }
  },
  pack(k) {
    G.autoUndo = null; AUTO_BEST.ms = Math.round(110 * k); AUTO_BEST.polishMs = Math.round(26 * k); // 用「次數」當時間（見 balsim 的假時鐘），每次都一樣
    const n = G.autoUsed; autoBestPack(); G.autoUndo = null; G.autoUsed = n; // 這是模擬玩家自己慢慢排，不算用掉免費次數
  },
  pickPhase() {
    const base = BOT.score(); let bi = 0, bv = -1;
    G.picks.forEach((o, i) => {
      let v = 0; const save = Object.assign({}, G.bonus);
      if (o.k === 'atk') { G.bonus.dmg += rewardAmt(o); v = BOT.score() / base - 1; }
      else if (o.k === 'rate') { G.bonus.rate += rewardAmt(o); v = BOT.score() / base - 1; }
      else if (o.k === 'crit') { G.bonus.crit += rewardAmt(o); v = BOT.score() / base - 1; }
      else if (o.k === 'life') v = G.life < G.maxLife * 0.45 ? 0.6 : G.life < G.maxLife * 0.75 ? 0.08 : 0;
      else if (o.k === 'elem') { if (o.el === BOT.el) { G.elemPicks[o.el] = (G.elemPicks[o.el] || 0) + 1; v = Math.max(0.1, BOT.score() / base - 1); G.elemPicks[o.el]--; } else v = 0.01; }
      else if (o.k === 'gold') v = 0.04;
      else if (o.k === 'relic') { const b = BOT.judge({ id: o.id, tier: o.tier, free: true }, base); v = b && b.how !== 'swap' ? b.gain : 0.02; }
      G.bonus = save; if (v > bv) { bv = v; bi = i; }
    });
    choosePick(bi); BOT.dirty = true;
  },
  qte(dt) {
    const Q = G.qte; if (!Q) { BOT.q = null; return; }
    if (!BOT.q || BOT.q.Q !== Q) BOT.q = { Q, cut: Math.random() < BOT.cutP, win: Math.random() < BOT.qteP, done: false };
    if (Q.phase === 'scan' && BOT.q.cut && !BOT.q.done && Math.abs(Q.e - QR().scan) <= QR().grace && hotkeyOn('c')) { BOT.q.done = true; useHotkey('c'); }
    else if (Q.phase === 'teach') qteActivate();
    else if (Q.phase === 'active' && BOT.q.win && Q.e > Math.min(3.2, Q.lim * 0.6)) qteWin();
  },
  // 一整個帳號：從新存檔一直玩到主線通關（晶片照拿、天賦照買），看要幾場、幾小時。看廣告：結算晶片加倍、2 倍速（董事長定的基準）；noAd＝都不看。買東西每波算 25 秒、每場之間 40 秒；看廣告本身的時間沒算進去
  career(o) {
    let lit = ['T000'], chips = 0, beaten = [], log = [], sec = 0, noAd = o.noAd;
    const buy = () => { for (let more = true; more;) { more = false; const cap = Math.min(TALENT_RULES.litMax, TALENT_RULES.litStart + TALENT_RULES.litPerBoss * beaten.length); const want = BOT.route(o.list, 200).filter(id => !lit.includes(id)); if (!want.length || lit.length - 1 >= cap) return; const id = want[0], c = TALENT_BOARD.byId.get(id).cost; if (chips >= c) { chips -= c; lit.push(id); more = true; } } };
    for (let n = 1; n <= (o.max || 60); n++) {
      buy();
      const first = beaten.length, r = BOT.run({ el: o.el, lit, bossNew: beaten, pure: o.pure });
      if (r.bug) return { bug: r.bug, log };
      const got = Math.max(n === 1 && r.wave >= FORMULA.firstRunFloor.wave ? FORMULA.firstRunFloor.chips : 0, r.chips) * (noAd ? 1 : 2) + r.first;
      chips += got; beaten = META.bossNew.slice(); sec += r.sec / (o.speed || (noAd ? 1 : 2)) + r.hist.length * 25 + 40;
      log.push([n, r.wave, lit.length - 1, Math.round(got), beaten.length, Math.round(sec / 60)]);
      if (r.clear) return { clear: true, n, hours: sec / 3600, lit: lit.length - 1, log };
    }
    return { clear: false, n: o.max, hours: sec / 3600, lit: lit.length - 1, log };
  },
  run(o) {
    BOT.setup(o); BOT.st = { spent: 0, bought: 0, sold: 0, tiers: {}, goldAt: {}, hist: [] }; BOT.dirty = true;
    newGame(o.start || 1); G.noSave = false;
    const dt = 1 / 30, cap = o.cap || 60; let steps = 0;
    while (G.phase !== 'lost' && G.phase !== 'clear' && G.wave <= cap) {
      if (G.phase === 'pick') { BOT.pickPhase(); continue; }
      const inc = G.gold; BOT.shopPhase();
      const w = G.wave, d0 = layoutDps(), lf = G.life; startWave(); if (G.phase !== 'fight') { BOT.st.bug = 'cannot start ' + w; break; }
      G.intro = null; let t = 0;
      while (G.phase === 'fight' && t < 400) {
        BOT.qte(dt); G.intro = null; G.hitStop = 0;
        const qk = bossQteTick(dt); if (qk > 0) update(dt * qk); t += dt; steps++;
        if (G.texts.length > 5) G.texts.length = 0; if (G.particles.length > 5) G.particles.length = 0;
        if (hotkeyOn('z') && G.life < G.maxLife * 0.35 && G.phase === 'fight' && !(G.hk.z > 0)) useHotkey('z');
      }
      if (t >= 400) { BOT.st.bug = 'timeout ' + w; break; }
      if (!Number.isFinite(G.gold) || !Number.isFinite(G.life)) { BOT.st.bug = 'NaN ' + w; break; }
      BOT.st.hist.push([w, Math.round(d0), Math.round(t), Math.round(inc), Math.round(lf / G.maxLife * 100)]);
    }
    if (G.phase !== 'lost' && G.phase !== 'clear') G.phase = 'end';
    const share = {}, el = {}; let tot = 0;
    for (const r of dmgRows(G.dmgRun)) { const k = r.id || 'tal'; share[k] = (share[k] || 0) + r.v; tot += r.v; }
    for (const k in share) share[k] = Math.round(share[k] / tot * 1000) / 10;
    for (const [k, v] of Object.entries((G.dmgRun && G.dmgRun.el) || {})) el[k] = Math.round(v / tot * 1000) / 10;
    return { wave: G.wave, clear: G.phase === 'clear', bossSec: (G.bossSec || []).map(b => [b.ch, b.s, b.won ? 1 : 0, b.w]), share, el, chips: G.runShards || 0, first: G.firstChips || 0, rrN: G.rrN || 0, rrGold: G.rrGold || 0, spent: BOT.st.spent, bought: BOT.st.bought, tiers: BOT.st.tiers, qte: G.qteStat || null, bug: BOT.st.bug || null, hist: BOT.st.hist, items: G.items.map(i => i.id + i.tier + (i.edge ? '/' + i.edge.el : '')), killer: G.killer || null, auto: BOT.st.auto || 0, sec: Math.round(steps / 30), lit: o.lit.length - 1 };
  },
};
function shopPriceAvg() { const od = shopOdds(); let t = 1; if (od[1] > 0.3) t = 2; return itemPrice('dog', 1) * (t > 1 ? 1.3 : 1); }
globalThis.BOT = BOT;
