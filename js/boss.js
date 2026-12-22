/* 工單20（12/11）：王技能、按鍵（Ctrl+C／Ctrl+Z；工單70 拿掉 Backspace）、共鳴、輸出統計
   - 數字全部在 js/balance.js：BOSS_SKILL、HOTKEYS、HOTKEY_UPG、RESONANCE
   - 這個檔只放規則和畫面；game.js 在 spawn、damage、update、kill、winWave、lose、畫戰場、畫背包的地方呼叫這裡
   - 一定要放在 game.js 前面載入（這裡只定義函式，真正用到時 game.js 已經載好了） */
'use strict';
const BK = id => document.getElementById(id);

/* ---------------- 王的技能 ---------------- */
const BOSS_AREA_FIRE = ['shell', 'ring', 'sky', 'drill']; // 縮殼時照打的「範圍」武器（迫擊砲、聲波、衛星、電漿鑽）
const BOSS_PIERCE_FIRE = ['pierce', 'drill'];             // 直接穿過沙牆（雷射砲、電漿鑽頭）
function isBossM(m) { return !!(m && MONSTERS[m.type] && MONSTERS[m.type].boss); }
function bossCfg(m) { return BOSS_SKILL[m.ch] || null; }
// 這一段用哪一招：{ kind, every, charge, ctrlC, name }
function bossMove(m) {
  const S = bossCfg(m);
  if (!S || bossHasQte(m)) return null; // 工單36：有王招的章不放舊招式
  switch (S.kind) {
    case 'summon': return m.summoned || m.hp > m.maxHp * S.atHp ? null : { kind: 'summon', every: 0, charge: S.charge, name: S.skill };
    case 'pharaoh': return m.p2 ? { kind: 'pbeam', every: S.p2.every, charge: S.p2.charge, name: '核心光束' } : null;
    case 'swap': return { kind: 'swap', every: S.every[m.seg || 0], charge: S.charge, name: S.skill };
    case 'god': {
      if (m.gph === 1) return Object.assign(bossMove1(BOSS_SKILL[S.p1]), { god: true });
      if (m.gph === 2) return Object.assign(bossMove1(BOSS_SKILL[S.p2]), { god: true });
      return { kind: 'format', every: S.format.every, charge: S.format.charge, ctrlC: S.format.ctrlC, name: '全盤格式化' };
    }
    default: return bossMove1(S);
  }
}
function bossMove1(S) { return { kind: S.kind, every: S.every, charge: S.charge, name: S.skill }; }
function bossSay(m, txt, t = 3) { m.sayTxt = txt; m.sayT = t; }
function bossText(m, txt, color = '#ffe08a', size = 15) {
  if (G.texts.length < 44) G.texts.push({ x: Math.max(40, Math.min(FIELD_W - 40, m.x)), y: monsterBox(m).top - 62, txt, color, size, t: 1.1, max: 1.1, pop: 0.12, bossLine: true }); // 工單72 六-2：王招教學框開著時先不畫（教學時戰場暫停，關掉框後才出現）
}

// spawn 時呼叫
function bossInit(m) {
  const S = bossCfg(m);
  if (!S) return;
  m.seg = 0; m.gph = S.kind === 'god' ? 1 : 0;
  const mv = bossMove(m);
  m.skCd = mv ? Math.min(mv.every || 0, 6) : 0; // 進場後第一招：最多等 6 秒（不會一進場就放）
  m.kShieldT = 0; m.kShield = 0;
  bossSay(m, S.open, 3.4); m.sayDelay = 1.6; // 等「首領來了」大字過去再講
  G.bossM = m;
}
// 戰鬥中每一格（update 的怪物迴圈裡，冰凍、咬停檢查之前）
function bossTick(m, dt) {
  const S = bossCfg(m);
  if (!S) return;
  if (m.sayDelay > 0) m.sayDelay -= dt; else if (m.sayT > 0) m.sayT -= dt;
  if (m.shellT > 0) m.shellT -= dt;
  if (m.eyeT > 0) m.eyeT -= dt;
  if (m.wallHit > 0) m.wallHit -= dt;
  // 被動：分段、階段
  if (S.kind === 'pharaoh' && !m.p2 && m.hp <= m.maxHp * S.p2At) {
    m.p2 = true; m.skCd = 3; bossText(m, '外殼碎裂！核心暴走', '#ff6a4d', 17);
    G.screenShake = Math.max(G.screenShake, 0.3);
  }
  if (S.kind === 'swap') {
    const seg = Math.min(S.seg - 1, Math.floor((1 - m.hp / m.maxHp) * S.seg));
    if (seg > (m.seg || 0)) { m.seg = seg; bossText(m, `蛇身斷了一段！加速 +${Math.round(S.segUp * 100 * seg)}%`, '#c99bff', 15); }
  }
  if (S.kind === 'god') {
    const ph = m.hp > m.maxHp * 2 / 3 ? 1 : m.hp > m.maxHp / 3 ? 2 : 3;
    if (ph > m.gph) {
      m.gph = ph; m.charge = null; m.skCd = ph === 3 ? 2 : 3;
      bossSay(m, ph === 2 ? '切換模組：知識庫。' : bossHasQte(m) ? '最終權限：時間倒轉。' : '最終權限：全盤格式化。', 2.6); // 工單38：有王招就不放格式化
      G.screenShake = Math.max(G.screenShake, 0.3);
    }
  }
  // 托特（和機械神第二段）的知識護盾：每 20 秒長一層
  const shieldOn = S.kind === 'delete' || (S.kind === 'god' && m.gph === 2);
  if (shieldOn) {
    const sh = BOSS_SKILL[10].shield;
    m.kShieldT += dt;
    if (m.kShieldT >= sh.every) { // 平衡單10：最多 maxStacks 層（3 層＝30% 王血），滿了就不再長
      m.kShieldT = 0;
      const cap = m.maxHp * sh.pct * (sh.maxStacks || Infinity), was = m.kShield || 0;
      if (was < cap - 1) { m.kShield = Math.min(cap, was + m.maxHp * sh.pct); bossText(m, m.kShield >= cap - 1 ? `知識護盾 滿 ${sh.maxStacks} 層` : '知識護盾 +1 層', '#7fc8ff'); }
    }
  }
  // 招式：冷卻 → 蓄力 → 放
  if (m.charge) {
    m.charge.t += dt;
    if (m.charge.t >= m.charge.len) { const c = m.charge; m.charge = null; bossDo(m, c); m.skCd = c.every || 0; }
    return;
  }
  const mv = bossMove(m);
  if (!mv) return;
  if (m.x > FIELD_W - 30) return; // 還沒走進畫面不出招
  m.skCd -= dt;
  if (m.skCd > 0) return;
  if (G.qte || bossGapLeft() > 0) return; // 工單70 #20：王招進行中、或離上一招不到 8 秒：先排隊
  bossStartCharge(m, mv);
}
// 工單70 #20：王的招式（蓄力技能）和王招（要手指操作的）共用一個間隔：任何一招開始、或王招結束後 8 秒內不再放別的招；
//  血量門檻（75／50／25%）到了也一樣排隊，等間隔過了才放（不會兩招疊在一起）
const BOSS_GAP = 8;
function bossGapLeft() { return G.bossActT == null ? 0 : Math.max(0, BOSS_GAP - (G.time - G.bossActT)); }
function bossActMark() { G.bossActT = G.time; }
function bossStartCharge(m, mv) {
  bossActMark(); // 工單70 #20
  m.charge = { kind: mv.kind, t: 0, len: mv.charge, every: mv.every, ctrlC: mv.ctrlC !== false, name: mv.name, dealt: 0 };
  if (mv.kind === 'absorb') m.absorbed = 0;
  if (mv.kind === 'delete' || mv.kind === 'freezeTop') m.charge.target = topWeapon();
  if (mv.kind === 'bite') { m.charge.target = frontMost() || topWeapon(); } // 工單23：咬自動排好後最前面（最右邊）那把地上的武器
  if (mv.kind === 'swap') m.charge.pair = swapPair();
  // 第一次看到王蓄力：教 Ctrl+C
  if (m.charge.ctrlC && !META.tutCtrlC && hotkeyOn('c')) { META.tutCtrlC = true; saveMeta(); G.banner = { text: '王在蓄力！按 Ctrl+C 打斷', t: 2.4, boss: true }; }
}
// 打斷（Ctrl+C）：剩下的蓄力時間補回冷卻
function bossInterrupt(m) {
  const c = m.charge;
  if (!c || !c.ctrlC) return false;
  m.skCd = (c.every || 0) + (c.len - c.t);
  if (c.kind === 'summon') m.skCd = Math.max(m.skCd, c.len - c.t + 3);
  m.charge = null;
  bossText(m, '打斷！', '#7ff6ff', 20); if (typeof sfx === 'function') sfx('ctrlcOk'); // 工單66
  bossStun(m);
  fxSparks(G.particles, m.x, m.y - 20, 16, ['#7ff6ff', '#fff', '#45e6ff']);
  return true;
}
// 天賦「中斷當機」：打斷成功王當機幾秒（工單75：蓄力招和王招 bossQteCtrlC 都走這裡）
function bossStun(m) {
  const stun = tal('ctrlcStun') + (HOTKEY_UPG.ctrlcStun || 0);
  if (stun > 0) { m.stunT = Math.max(m.stunT || 0, stun); bossText(m, `當機 ${stun} 秒`, '#7ff6ff', 14); const tt = G.texts[G.texts.length - 1]; if (tt && tt.txt.startsWith('當機')) tt.y += 22; }
}
// 招式放出來
function bossDo(m, c) {
  const S = bossCfg(m);
  if (typeof hitStop === 'function') hitStop('heavy'); // 工單26：王放招：打擊停頓
  const atkMul = 1; // 王的攻擊（m.atk）已經含章節、波數
  switch (c.kind) {
    case 'summon': {
      m.summoned = true;
      for (let i = 0; i < S.n; i++) {
        spawn('mummy', { x: m.x + rand(-10, 20), lane: Math.max(0, Math.min(1, m.lane + (i - 1) * 0.22)) });
        const mm = G.monsters[G.monsters.length - 1];
        mm.hp = mm.maxHp = Math.max(1, Math.round(m.maxHp * S.hpPct)); mm.noDrop = true;
      }
      bossText(m, '喚醒！', '#ff6a6a', 17);
      break;
    }
    case 'freezeTop': case 'delete': {
      const w = (c.target && G.items.includes(c.target) && c.target) || topWeapon();
      const S2 = BOSS_SKILL[c.kind === 'delete' ? 10 : 2];
      if (w) { weaponOff(w, S2.time, c.kind === 'delete' ? '刪除' : '定住'); bossText(m, c.kind === 'delete' ? `刪除：${ITEMS[w.id].name}` : `審判：${ITEMS[w.id].name}`, c.kind === 'delete' ? '#7fc8ff' : '#ffd34d'); }
      break;
    }
    case 'shell': m.shellT = S.time; bossText(m, '縮殼！', '#ffd34d'); break;
    case 'wall': m.wallHp = m.wallMax = Math.round(m.maxHp * S.hpPct); m.wallUp = 0; bossText(m, '沙牆！', '#ffd98a', 22); break; // 工單69：字放大
    case 'pbeam': {
      const P = S.p2;
      bossBeam(m, m.atk * P.beam * atkMul, '#ffcf4d');
      for (const w of G.items) if (ITEMS[w.id].kind === 'atk') weaponOff(w, P.stop, null);
      bossText(m, '核心光束！全部武器當機', '#ff8a4d');
      break;
    }
    case 'revive': {
      const now = G.time, list = (G.recentDead || []).filter(d => now - d.t <= S.recent).slice(-S.n);
      for (const d of list) {
        spawn(d.type, { x: d.x, lane: d.lane });
        const mm = G.monsters[G.monsters.length - 1];
        mm.hp = Math.max(1, Math.round(mm.maxHp * S.hp)); mm.noDrop = true; mm.revived = 1;
        fxSparks(G.particles, d.x, laneY(d.lane) - 10, 10, ['#6dff8e', '#c8ffd0', '#1fbf5a']);
      }
      G.recentDead = (G.recentDead || []).filter(d => !list.includes(d));
      bossText(m, list.length ? `修復 ${list.length} 隻` : '修復程序：沒有目標', '#6dff8e');
      break;
    }
    case 'absorb': {
      const f = Math.min(1, (m.absorbed || 0) / (m.maxHp * S.full));
      const mul = S.beam[0] + (S.beam[1] - S.beam[0]) * f, heal = Math.round(m.maxHp * (S.heal[0] + (S.heal[1] - S.heal[0]) * f));
      m.hp = Math.min(m.maxHp, m.hp + heal);
      bossBeam(m, m.atk * mul * atkMul, '#ffb020');
      bossText(m, `烈日光束 ×${mul.toFixed(1)}　回血 +${fmtNum(heal)}`, '#ffb020');
      m.absorbed = 0;
      break;
    }
    case 'eye': {
      m.eyeEl = topElement(); m.eyeT = S.time;
      if (m.eyeEl) bossText(m, `全知之眼：${ELEMS[m.eyeEl].name}抗性 ${Math.round(S.resist * 100)}%`, ELEMS[m.eyeEl].color);
      break;
    }
    case 'bite': {
      const w = (c.target && G.items.includes(c.target) && c.target) || topWeapon();
      if (w) { weaponOff(w, BOSS_SKILL[9].time, '咬住'); bossText(m, `咬住：${ITEMS[w.id].name}`, '#ffb347'); }
      break;
    }
    case 'swap': {
      const p = c.pair && c.pair.every(x => G.items.includes(x)) ? c.pair : swapPair();
      if (p && doSwap(p[0], p[1])) { G.swapBack = { a: p[0], b: p[1], t: S.time }; bossText(m, `混亂：${ITEMS[p[0].id].name} ⇄ ${ITEMS[p[1].id].name}`, '#c99bff'); }
      break;
    }
    case 'format': {
      for (const w of G.items) if (ITEMS[w.id].kind === 'atk') weaponOff(w, BOSS_SKILL[12].format.stop, '格式化');
      G.screenShake = Math.max(G.screenShake, 0.5);
      G.banner = { text: '全盤格式化！背包停機', t: 1.8, boss: true };
      break;
    }
  }
}
// 光束打基地（走 hurtBase：天賦減傷、緊急護盾照算）
function bossBeam(m, raw, color) {
  G.beams.push({ kind: 'bossbeam', x1: m.x - 10, y1: monsterBox(m).top + 20, x2: PLAYER_X + 10, y2: PLAYER_Y - 30, t: 0.5, max: 0.5, color });
  hurtBase(m, raw);
}
// 讓一件武器停 t 秒
function weaponOff(w, t, label) {
  w.offT = Math.max(w.offT || 0, t); w.offMax = Math.max(w.offT, w.offMax && w.offT > 0 ? w.offMax : 0);
  if (label) w.offLabel = label;
}
function weaponOffTick(dt) {
  for (const w of G.items) if (w.offT > 0) { w.offT -= dt; if (w.offT <= 0) { w.offT = 0; w.offMax = 0; w.offLabel = null; } }
  if (G.swapBack) { G.swapBack.t -= dt; if (G.swapBack.t <= 0) swapBackNow(); }
}
// 輸出最高的武器（看輸出統計：這一波＋上一波），還沒有數字就看每秒傷害
function topWeapon() {
  const atk = G.items.filter(w => ITEMS[w.id].kind === 'atk' && !(w.offT > 0));
  if (!atk.length) return null;
  const sc = w => ((G.dmgWave && G.dmgWave[w.uid]) || 0) + ((G.dmgLast && G.dmgLast[w.uid]) || 0) * 0.5;
  let best = null, bv = -1;
  for (const w of atk) { const v = sc(w); if (v > bv) { bv = v; best = w; } }
  if (bv <= 0) { bv = -1; for (const w of atk) { const v = weaponDpsRaw(w, wstats(w)); if (v > bv) { bv = v; best = w; } } }
  return best;
}
// 你現在傷害最高的屬性（荷魯斯的眼）
function topElement() {
  const e = Object.assign({}, (G.dmgLast && G.dmgLast.el) || {});
  for (const [k, v] of Object.entries((G.dmgWave && G.dmgWave.el) || {})) e[k] = (e[k] || 0) + v * 2;
  let best = null, bv = 0;
  for (const k of ELEM_KEYS) if ((e[k] || 0) > bv) { bv = e[k]; best = k; }
  if (!best) { const pr = Object.values(syncInfo().prim); if (pr.length) return pr[0]; }
  return best || pick(ELEM_KEYS); // 還沒有任何屬性傷害：隨便挑一種
}
// 阿波菲斯：挑兩件換得過去的道具（換完兩件都要放得下）
function swapPair() {
  const its = G.items.slice().sort(() => Math.random() - 0.5);
  for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) {
    const a = its[i], b = its[j];
    if (ITEMS[a.id].kind !== 'atk' && ITEMS[b.id].kind !== 'atk') continue; // 至少一件是武器
    if (swapOk(a, b)) return [a, b];
  }
  return null;
}
function swapOk(a, b) {
  const others = new Set();
  for (const it of G.items) if (it !== a && it !== b) for (const [x, y] of cellsOf(it)) others.add(cellKey(x, y));
  const ca = cellsOf(a, b.x, b.y), cb = cellsOf(b, a.x, a.y);
  const all = [...ca, ...cb], seen = new Set();
  for (const [x, y] of all) { const k = cellKey(x, y); if (!inGrid(x, y) || !isOpen(x, y) || others.has(k) || seen.has(k)) return false; seen.add(k); }
  return true;
}
function doSwap(a, b) {
  if (!swapOk(a, b)) return false;
  [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y];
  G.statCache = new Map(); wspotKey = '';
  G.elemItems = countElemItems();
  return true;
}
function swapBackNow() {
  const s = G.swapBack; G.swapBack = null;
  if (!s || !G.items.includes(s.a) || !G.items.includes(s.b)) return;
  doSwap(s.a, s.b);
}

// 王受傷（damage() 裡，四捨五入之後、扣血之前）；回傳真正扣多少
function bossTakeDamage(m, dmg, src, dot, el) {
  const S = bossCfg(m);
  if (!S) return dmg;
  const fireKind = src && ITEMS[src.id] ? ITEMS[src.id].fire : null;
  const c = m.charge;
  if (c && c.kind === 'absorb') { // 拉：蓄力中打他沒傷害，反而幫他充能
    m.absorbed = (m.absorbed || 0) + dmg;
    if (!dot && G.time - (m.absTxt || -9) > 0.6) { m.absTxt = G.time; bossText(m, '吸收', '#ffcf4d', 13); }
    return 0;
  }
  if (S.kind === 'pharaoh') dmg *= m.p2 ? S.p2.taken : el === 'curse' ? S.p1.curse : S.p1.taken;
  if (m.eyeT > 0 && el && el === m.eyeEl) dmg *= 1 - BOSS_SKILL[8].resist;
  if (m.shellT > 0 && !dot && !BOSS_AREA_FIRE.includes(fireKind)) dmg *= BOSS_SKILL[3].single;
  const armor = S.kind === 'bite' || (S.kind === 'god' && m.gph === 1);
  if (armor && !dot) dmg = Math.max(1, dmg - BOSS_SKILL[9].armor);
  dmg = Math.max(dot ? 0 : 1, Math.round(dmg));
  if (m.wallHp > 0 && !dot && !BOSS_PIERCE_FIRE.includes(fireKind)) { // 沙牆先吃
    const a = Math.min(m.wallHp, dmg); m.wallHp -= a; dmg -= a;
    const bw = monsterBox(m), wx = m.x - bw.dw * 0.5 - 34, wy = (bw.top + bw.bottom) / 2;
    if (!(m.wallHit > 0.05)) fxSparks(G.particles, wx + 4, wy + rand(-14, 14), 3, ['#e8c77d', '#c79a4f']); // 工單69：打到掉沙
    m.wallHit = 0.15;
    if (m.wallHp <= 0) { bossText(m, '沙牆破了', '#ffd98a', 18); fxSparks(G.particles, wx + 15, wy - 10, 22, ['#e8c77d', '#d4a95a', '#fff']); fxSparks(G.particles, wx + 15, wy + 14, 18, ['#b8893f', '#8a6430', '#e8c77d']); if (typeof shake === 'function') shake(4); }
  }
  if (m.kShield > 0 && dmg > 0) { // 知識護盾：詛咒 ×2、其他 ×0.35
    const sh = BOSS_SKILL[10].shield, k = el === 'curse' ? sh.curse : sh.other;
    const eff = dmg * k, a = Math.min(m.kShield, eff);
    m.kShield -= a; dmg = Math.round((eff - a) / k); m.wallHit = 0.15;
    if (m.kShield <= 0) bossText(m, '護盾破了', '#7fc8ff');
  }
  if (c && c.kind === 'format' && dmg > 0) { // 機械神：蓄力時打掉最大血 14% 就中斷
    c.dealt += dmg;
    if (c.dealt >= m.maxHp * BOSS_SKILL[12].format.breakPct) {
      m.charge = null; m.skCd = BOSS_SKILL[12].format.every;
      G.banner = { text: '格式化中斷！', t: 1.6, gold: true };
      fxSparks(G.particles, m.x, m.y - 30, 30, ['#ff4d6a', '#fff', '#ffd34d']);
    }
  }
  return dmg;
}
// 王的移速、攻速倍率（阿波菲斯每段 +15%；法老暴走攻速兩倍）
function bossSpdMul(m) { const S = bossCfg(m); return S && S.kind === 'swap' ? 1 + S.segUp * (m.seg || 0) : 1; }
function bossHitMul(m) {
  const S = bossCfg(m);
  if (!S) return 1;
  if (S.kind === 'swap') return 1 / (1 + S.segUp * (m.seg || 0));
  if (S.kind === 'pharaoh' && m.p2) return 1 / S.p2.rate;
  return 1;
}
// 剛死的小怪（歐西里斯要救）
function noteDead(m) {
  if (isBossM(m) || m.revived || MONSTERS[m.type].summon) return;
  if (!G.recentDead) G.recentDead = [];
  G.recentDead.push({ type: m.type, x: Math.min(FIELD_W - 20, m.x), lane: m.lane, t: G.time });
  if (G.recentDead.length > 20) G.recentDead.shift();
}

/* ---------------- 畫王：蓄力條、預兆、狀態 ---------------- */
function drawBossFx(c) {
  for (const m of G.monsters) if (m.hp > 0 && isBossM(m) && bossCfg(m)) drawBossOne(c, m);
  // 機械神格式化：畫面一圈圈變紅、倒數
  const gm = G.monsters.find(m => m.charge && m.charge.kind === 'format');
  if (gm) {
    const f = gm.charge.t / gm.charge.len, t = G.time;
    c.save();
    for (let i = 0; i < 4; i++) {
      const r = ((t * 70 + i * 90) % 360);
      c.strokeStyle = `rgba(255,40,60,${(0.15 + 0.35 * f) * (1 - r / 360)})`; c.lineWidth = 4 + 6 * f;
      c.beginPath(); c.arc(FIELD_W / 2, FIELD_H / 2, r, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = `rgba(255,0,30,${0.05 + 0.12 * f})`; c.fillRect(0, 0, FIELD_W, FIELD_H);
    const left = Math.ceil(gm.charge.len - gm.charge.t), sz = 26 + 20 * f + (left <= 5 ? Math.sin(t * 20) * 4 : 0);
    c.font = `900 ${sz}px ${FONT_NUM}`; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#000';
    c.strokeText(`格式化 ${left}`, FIELD_W / 2, 118); c.fillStyle = '#ff4d6a'; c.fillText(`格式化 ${left}`, FIELD_W / 2, 118);
    const need = gm.maxHp * BOSS_SKILL[12].format.breakPct, got = Math.min(1, gm.charge.dealt / need);
    c.font = `800 12px -apple-system, sans-serif`; c.lineWidth = 3;
    const tx = `打掉 ${Math.round(got * 100)}% / 100% 中斷`;
    c.strokeText(tx, FIELD_W / 2, 136); elemFillText(c, tx, FIELD_W / 2, 136, '#ffd0d6');
    c.restore();
  }
}
const WARN_ON_PACK = new Set(['bite', 'freezeTop', 'delete', 'swap']); // 工單26：這幾招的目標是背包裡的武器，紅圈畫在格子上
function drawBossOne(c, m) {
  const S = bossCfg(m), b = monsterBox(m), t = G.time;
  const top = b.top - 6, x = m.x;
  c.save();
  // 狀態：縮殼金殼、沙牆、知識護盾、全知之眼、暴走紅光
  if (m.shellT > 0) {
    c.globalAlpha = 0.45 + 0.2 * Math.sin(t * 10);
    c.strokeStyle = '#ffd34d'; c.lineWidth = 4; c.shadowColor = '#ffb000'; c.shadowBlur = 14;
    c.beginPath(); c.ellipse(x, (b.top + b.bottom) / 2, b.dw * 0.55, (b.bottom - b.top) * 0.55, 0, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1; c.shadowBlur = 0;
  }
  if (m.wallHp > 0) { // 工單69：沙牆擋在王前面，升起動畫、受擊抖、血越少裂越多
    m.wallUp = Math.min(1, (m.wallUp || 0) + 1 / 20);
    const up = 1 - Math.pow(1 - m.wallUp, 3), ww = 30, fullH = b.bottom - b.top + 22, wh = fullH * up;
    const wx = x - b.dw * 0.5 - 34 + (m.wallHit > 0 ? Math.sin(t * 90) * 1.5 : 0), wy = b.bottom + 4 - wh;
    const gr = c.createLinearGradient(wx, 0, wx + ww, 0); gr.addColorStop(0, '#9a6d2e'); gr.addColorStop(0.5, '#e3c27e'); gr.addColorStop(1, '#b8893f');
    c.fillStyle = gr; c.globalAlpha = 1;
    c.beginPath(); c.moveTo(wx, b.bottom + 4); c.lineTo(wx, wy + 5); c.lineTo(wx + 5, wy); c.lineTo(wx + ww - 5, wy + 2); c.lineTo(wx + ww, wy + 6); c.lineTo(wx + ww, b.bottom + 4); c.closePath(); c.fill();
    c.shadowColor = '#ffcf6a'; c.shadowBlur = 8; c.strokeStyle = '#5c3f17'; c.lineWidth = 2; c.stroke(); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(92,63,23,.55)'; c.lineWidth = 1; c.beginPath(); // 磚縫
    for (let yy = b.bottom + 4 - 12; yy > wy + 6; yy -= 12) { c.moveTo(wx + 1, yy); c.lineTo(wx + ww - 1, yy); const o = ((b.bottom - yy) / 12 | 0) % 2 ? 10 : 20; c.moveTo(wx + o, yy); c.lineTo(wx + o, yy + 12); }
    c.stroke();
    const f = m.wallHp / m.wallMax; // 裂痕
    if (f < 0.7) { c.strokeStyle = '#2b1c08'; c.lineWidth = 1.6; c.beginPath(); const cy = wy + wh * 0.3; c.moveTo(wx + 4, cy); c.lineTo(wx + 14, cy + 8); c.lineTo(wx + 9, cy + 16); c.lineTo(wx + 20, cy + 24); c.lineTo(wx + 26, cy + 20); c.stroke(); }
    if (f < 0.4) { c.beginPath(); const cy = wy + wh * 0.6; c.moveTo(wx + ww - 3, cy); c.lineTo(wx + 16, cy + 6); c.lineTo(wx + 21, cy + 13); c.lineTo(wx + 8, cy + 22); c.moveTo(wx + 16, cy + 6); c.lineTo(wx + 4, cy + 3); c.stroke(); }
    if (m.wallHit > 0) { c.globalAlpha = m.wallHit / 0.15 * 0.5; c.fillStyle = '#fff3d0'; c.fillRect(wx, wy + 4, ww, wh - 4); c.globalAlpha = 1; }
    c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(wx - 3, wy - 10, ww + 6, 5);
    c.fillStyle = '#ffd98a'; c.fillRect(wx - 2, wy - 9, (ww + 4) * f, 3);
  }
  if (m.kShield > 0) {
    c.globalAlpha = 0.25 + 0.1 * Math.sin(t * 4) + (m.wallHit > 0 ? 0.3 : 0);
    c.fillStyle = '#7fc8ff'; c.beginPath(); c.ellipse(x, (b.top + b.bottom) / 2, b.dw * 0.62, (b.bottom - b.top) * 0.62, 0, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 0.9; c.strokeStyle = '#bfe6ff'; c.lineWidth = 2; c.stroke();
    c.globalAlpha = 1;
    // 工單21：護盾層數小格（最多 3 層），在王腳下
    const sh = BOSS_SKILL[10].shield, per = m.maxHp * sh.pct, n = sh.maxStacks || 3, have = m.kShield / per;
    const pw = 12, gap = 4, px0 = x - (n * pw + (n - 1) * gap) / 2, py = b.bottom + 6;
    c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(px0 - 3, py - 3, n * pw + (n - 1) * gap + 6, 12);
    for (let i = 0; i < n; i++) {
      const f = Math.max(0, Math.min(1, have - i));
      c.strokeStyle = '#bfe6ff'; c.lineWidth = 1; c.strokeRect(px0 + i * (pw + gap) + 0.5, py + 0.5, pw - 1, 5);
      if (f > 0) { c.fillStyle = '#7fc8ff'; c.fillRect(px0 + i * (pw + gap) + 1, py + 1, (pw - 2) * f, 4); }
    }
  }
  if (m.eyeT > 0 && m.eyeEl) {
    c.fillStyle = ELEMS[m.eyeEl].color; c.strokeStyle = '#000'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(x + b.dw * 0.42, b.top + 8, 9, 5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#000'; c.beginPath(); c.arc(x + b.dw * 0.42, b.top + 8, 2.5, 0, Math.PI * 2); c.fill();
  }
  if (S.kind === 'pharaoh' && m.p2) {
    c.globalAlpha = 0.25 + 0.15 * Math.sin(t * 9); c.fillStyle = '#ff4d2e';
    c.beginPath(); c.arc(x, (b.top + b.bottom) / 2, b.dw * 0.5, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  }
  // 預兆
  const ch = m.charge;
  if (ch) { // 工單26：大招蓄力：王身上越來越亮；目標底下紅色預警圈（打背包格子的畫在背包上）
    const f = Math.min(1, ch.t / ch.len);
    FXLIB.boss.drawGlow(c, x, (b.top + b.bottom) / 2, b.dh * 0.5, f, t);
    if (ch.kind === 'pbeam' || ch.kind === 'absorb' || ch.kind === 'format') FXLIB.boss.drawWarn(c, PLAYER_X + 4, PLAYER_Y + 24, 46, null, f, t);
    else if (!WARN_ON_PACK.has(ch.kind)) FXLIB.boss.drawWarn(c, x, b.bottom, b.dw * 0.55, null, f, t);
  }
  if (ch) bossOmen(c, m, b, ch, t);
  // 蓄力條
  if (ch) {
    const hint = ch.ctrlC && hotkeyOn('c') ? 44 : !ch.ctrlC ? 50 : 0;
    const bw = 92, bh = 7, bx = Math.max(6, Math.min(FIELD_W - bw - hint - 34, x - bw / 2)), by = top - 40;
    const f = Math.min(1, ch.t / ch.len);
    c.fillStyle = 'rgba(0,0,0,.7)'; roundRect(c, bx - 2, by - 2, bw + 4, bh + 4, 4); c.fill();
    const col = ch.kind === 'format' ? '#ff2e4d' : '#ffb020';
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 8; c.fillRect(bx, by, bw * f, bh); c.shadowBlur = 0;
    c.font = `900 12px -apple-system, sans-serif`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000';
    c.strokeText(ch.name, bx + bw / 2, by - 4); c.fillStyle = '#fff'; c.fillText(ch.name, bx + bw / 2, by - 4);
    if (ch.ctrlC && hotkeyOn('c')) { // 可以打斷：閃 Ctrl+C
      const ready = !(G.hk && G.hk.c > 0);
      c.globalAlpha = ready ? 0.65 + 0.35 * Math.sin(t * 10) : 0.45;
      c.globalAlpha = 1; c.font = `900 11px ${FONT_NUM}`; c.textAlign = 'left';
      const tw = c.measureText('Ctrl+C').width;
      c.fillStyle = ready ? `rgba(10,40,60,${0.75 + 0.25 * Math.sin(t * 10)})` : 'rgba(0,0,0,.6)'; roundRect(c, bx + bw + 3, by - 6, tw + 8, 17, 5); c.fill();
      c.strokeStyle = ready ? '#7ff6ff' : '#667'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = ready ? '#bffbff' : '#9aa'; c.fillText('Ctrl+C', bx + bw + 7, by + bh);
      c.globalAlpha = 1;
    } else if (!ch.ctrlC) {
      c.font = `800 11px -apple-system, sans-serif`; c.textAlign = 'left'; c.strokeText('不能打斷', bx + bw + 5, by + bh); c.fillStyle = '#ffb0b8'; c.fillText('不能打斷', bx + bw + 5, by + bh);
    }
  }
  // 開場白、喊話（對話泡泡）
  // 工單41：王招教學框出現時先不畫泡泡（教學時遊戲暫停，泡泡時間不會走），教學框收掉後泡泡再出來，不會被蓋住下半
  if (m.sayT > 0 && m.sayTxt && !(m.sayDelay > 0) && !(G.qte && G.qte.phase === 'teach')) {
    c.globalAlpha = Math.min(1, m.sayT * 2);
    c.font = `800 12px -apple-system, sans-serif`;
    const lines = wrapTxt(c, m.sayTxt, 170), lh = 15, w = Math.max(...lines.map(l => c.measureText(l).width)) + 16, h = lines.length * lh + 10;
    // 泡泡放在王的左邊（上面留給蓄力條和招式字），尾巴指向王
    const bx = Math.max(6, x - b.dw * 0.45 - w - 10), by = Math.max(70, b.top + 4);
    c.fillStyle = 'rgba(16,10,24,.92)'; c.strokeStyle = '#ffd34d'; c.lineWidth = 1.5;
    roundRect(c, bx, by, w, h, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(bx + w, by + 8); c.lineTo(bx + w + 8, by + 13); c.lineTo(bx + w, by + 18); c.closePath(); c.fillStyle = 'rgba(16,10,24,.92)'; c.fill();
    c.fillStyle = '#fff4c8'; c.textAlign = 'left';
    lines.forEach((l, i) => elemFillText(c, l, bx + 8, by + 17 + i * lh)); // 工單39：屬性字上色
  }
  c.restore();
}
function wrapTxt(c, s, maxW) {
  const out = []; let cur = '';
  // 標點不放行首（工單21：「。」不會自己一行）
  for (const ch of s) { if (c.measureText(cur + ch).width > maxW && cur && !/[。，、！？…）」』：；]/.test(ch)) { out.push(cur); cur = ch; } else cur += ch; }
  if (cur) out.push(cur);
  return out;
}
// 各王的預兆動畫（蓄力時）
function bossOmen(c, m, b, ch, t) {
  const f = Math.min(1, ch.t / ch.len), x = m.x, cy = (b.top + b.bottom) / 2;
  c.save();
  switch (ch.kind) {
    case 'summon': // 繃帶飄起、眼睛發紅光
      c.strokeStyle = 'rgba(232,220,190,.8)'; c.lineWidth = 3;
      for (let i = 0; i < 4; i++) { c.beginPath(); const sx = x - 18 + i * 12; c.moveTo(sx, b.top + 20); for (let k = 1; k <= 6; k++) c.lineTo(sx + Math.sin(t * 6 + k + i) * 4, b.top + 20 - k * 6 * f); c.stroke(); }
      c.fillStyle = '#ff2020'; c.shadowColor = '#ff0000'; c.shadowBlur = 12 * f + 4;
      c.beginPath(); c.arc(x - 7, b.top + 16, 2.5 + 2 * f, 0, Math.PI * 2); c.arc(x + 5, b.top + 16, 2.5 + 2 * f, 0, Math.PI * 2); c.fill();
      break;
    case 'freezeTop': { // 金色天秤晃一晃
      const sx = x, sy = b.top - 16, a = Math.sin(t * 6) * 0.3;
      c.strokeStyle = '#ffd34d'; c.lineWidth = 2.5; c.shadowColor = '#ffb000'; c.shadowBlur = 10;
      c.beginPath(); c.moveTo(sx, sy - 12); c.lineTo(sx, sy + 6); c.stroke();
      c.save(); c.translate(sx, sy - 10); c.rotate(a);
      c.beginPath(); c.moveTo(-18, 0); c.lineTo(18, 0); c.stroke();
      for (const s of [-18, 18]) { c.beginPath(); c.moveTo(s, 0); c.lineTo(s - 6, 10); c.lineTo(s + 6, 10); c.closePath(); c.stroke(); }
      c.restore();
      break;
    }
    case 'shell': // 殼閃金光
      c.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 12)); c.fillStyle = '#ffd34d';
      c.beginPath(); c.ellipse(x, cy, b.dw * 0.45, (b.bottom - b.top) * 0.4, 0, 0, Math.PI * 2); c.fill();
      break;
    case 'wall': // 地上捲起一圈沙
      for (let i = 0; i < 14; i++) { const a = t * 5 + i * 0.45, r = 18 + 22 * f; c.fillStyle = i % 2 ? '#e8c77d' : '#b8893f'; c.fillRect(x - 30 + Math.cos(a) * r * 0.5, b.bottom - 4 + Math.sin(a) * r * 0.25 - f * 10 * (i % 3), 3, 3); }
      break;
    case 'pbeam': case 'absorb': { // 胸口光／頭頂太陽圓盤越來越亮
      const sy = ch.kind === 'absorb' ? b.top - 8 : cy - 6, r = 6 + 12 * f;
      const gr = c.createRadialGradient(x, sy, 1, x, sy, r * 2); gr.addColorStop(0, `rgba(255,255,220,${0.6 + 0.4 * f})`); gr.addColorStop(0.5, `rgba(255,190,40,${0.4 + 0.5 * f})`); gr.addColorStop(1, 'rgba(255,120,0,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(x, sy, r * 2, 0, Math.PI * 2); c.fill();
      if (ch.kind === 'absorb') { c.font = `800 10px -apple-system, sans-serif`; c.textAlign = 'center'; c.fillStyle = '#ffe08a'; c.fillText(`充能 ${Math.round(Math.min(1, (m.absorbed || 0) / (m.maxHp * BOSS_SKILL[7].full)) * 100)}%`, x, sy + r * 2 + 10); }
      break;
    }
    case 'revive': // 倒下的小怪冒綠光
      for (const d of (G.recentDead || []).filter(d => G.time - d.t <= BOSS_SKILL[6].recent)) {
        c.fillStyle = `rgba(80,255,130,${0.25 + 0.35 * f})`; c.beginPath(); c.ellipse(d.x, laneY(d.lane) + 8, 12, 5, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(160,255,180,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(d.x, laneY(d.lane) + 6); c.lineTo(d.x, laneY(d.lane) - 18 * f); c.stroke();
      }
      break;
    case 'eye': // 額頭射出掃描光線
      c.strokeStyle = `rgba(120,230,255,${0.4 + 0.4 * f})`; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const yy = b.top + 10, ang = Math.sin(t * 3 + i * 2) * 0.25; c.beginPath(); c.moveTo(x - 6, yy); c.lineTo(x - 300, yy + Math.tan(ang) * 300 + 60); c.stroke(); }
      break;
    case 'bite': // 嘴張開、牙齒發金光
      c.fillStyle = '#ffd34d'; c.shadowColor = '#ffb000'; c.shadowBlur = 8;
      for (let i = 0; i < 4; i++) { const tx = x - b.dw * 0.45 + i * 7; c.beginPath(); c.moveTo(tx, cy - 6 - 6 * f); c.lineTo(tx + 3, cy + 2); c.lineTo(tx + 6, cy - 6 - 6 * f); c.fill(); }
      break;
    case 'delete': // 書翻開
      c.fillStyle = '#e8f6ff'; c.strokeStyle = '#3aa0ff'; c.lineWidth = 2;
      c.save(); c.translate(x - b.dw * 0.4, cy); c.beginPath(); c.moveTo(0, 0); c.lineTo(-12 * f - 4, -6); c.lineTo(-12 * f - 4, 8); c.lineTo(0, 12); c.lineTo(12 * f + 4, 8); c.lineTo(12 * f + 4, -6); c.closePath(); c.fill(); c.stroke(); c.restore();
      break;
    case 'swap': // 紫色交叉箭頭（背包裡也畫）
      c.strokeStyle = '#c99bff'; c.lineWidth = 3; c.shadowColor = '#9b4dff'; c.shadowBlur = 10;
      c.beginPath(); c.moveTo(x - 14, b.top - 4); c.lineTo(x + 14, b.top - 22); c.moveTo(x - 14, b.top - 22); c.lineTo(x + 14, b.top - 4); c.stroke();
      break;
    case 'format': { // 核心、日輪越轉越亮越紅
      for (let i = 0; i < 2; i++) {
        c.strokeStyle = `rgba(255,${120 - 100 * f},${80 - 70 * f},${0.5 + 0.5 * f})`; c.lineWidth = 3; c.shadowColor = '#ff2e4d'; c.shadowBlur = 8 + 14 * f;
        c.save(); c.translate(x, i ? b.top + 4 : cy); c.rotate(t * (2 + 8 * f) * (i ? -1 : 1));
        c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); c.lineTo(Math.cos(a) * (14 + 6 * f), Math.sin(a) * (14 + 6 * f)); } c.stroke(); c.restore();
      }
      break;
    }
  }
  c.restore();
}
// 戰場上被定住／咬住／刪除的武器：蓋灰＋鎖鏈
function drawWeaponOff(c, p) {
  const w = p.it;
  if (!(w.offT > 0)) return;
  const s = p.size || 30;
  c.save();
  c.globalAlpha = 0.55; c.fillStyle = '#30343c';
  c.beginPath(); c.arc(p.x, p.y - s * 0.35, s * 0.55, 0, Math.PI * 2); c.fill();
  c.globalAlpha = 1; c.strokeStyle = '#c8d0dc'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(p.x - s * 0.4, p.y - s * 0.75); c.lineTo(p.x + s * 0.4, p.y + s * 0.05); c.moveTo(p.x + s * 0.4, p.y - s * 0.75); c.lineTo(p.x - s * 0.4, p.y + s * 0.05); c.stroke();
  c.font = `900 11px ${FONT_NUM}`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000';
  const tx = w.offT > 99 ? (w.offLabel || '') : `${w.offT.toFixed(1)}`; // 工單36：王招封印、沙埋不顯示秒數（解開才復火）
  c.strokeText(tx, p.x, p.y - s * 0.35 + 4); elemFillText(c, tx, p.x, p.y - s * 0.35 + 4, '#fff');
  c.restore();
}
// 鎖鏈：格子對角兩條，一節一節的環
function packChains(c, r) {
  c.save(); c.lineWidth = 2;
  for (const [x0, y0, x1, y1] of [[r.x + 4, r.y + 4, r.x + r.w - 4, r.y + r.h - 4], [r.x + r.w - 4, r.y + 4, r.x + 4, r.y + r.h - 4]]) {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(L / 9)), a = Math.atan2(y1 - y0, x1 - x0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      c.save(); c.translate(x, y); c.rotate(a + (i % 2 ? Math.PI / 2 : 0));
      c.strokeStyle = '#2a2e36'; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, 5.5, 3, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#c8d0dc'; c.lineWidth = 2; c.stroke(); c.restore();
    }
  }
  c.restore();
}
// 背包上的覆蓋：停掉的道具、托特鎖定框、阿波菲斯交叉箭頭、共鳴光框
function drawPackBossFx(c, gx, gy, cell) {
  const t = G.time;
  const box = it => ({ x: gx + it.x * cell, y: gy + it.y * cell, w: it.w * cell, h: it.h * cell });
  // 工單22：同頻（取代共鳴光框）：主屬性有進階的武器，外框內側一圈該色的光（外框留給編譯邊）
  const si = syncInfo();
  for (const it of G.items) {
    const el = si.prim[it.uid];
    if (!el || !syncTier(si.n[el])) continue;
    const r = box(it);
    c.save(); c.strokeStyle = ELEMS[el].color; c.shadowColor = ELEMS[el].color; c.shadowBlur = 8 + 3 * Math.sin(t * 4);
    c.globalAlpha = 0.55 + 0.2 * Math.sin(t * 4); c.lineWidth = 2; shapePath(c, it.cells, r.x, r.y, cell, 5, 6); c.stroke(); c.restore(); // 工單63 D1：照道具形狀畫（L 形的蜂群不再框到空的那格）
  }
  drawEdgeFx(c, gx, gy, cell);
  if (G.phase !== 'fight') return;
  for (const it of G.items) {
    if (!(it.offT > 0)) continue;
    const r = box(it);
    c.save(); c.fillStyle = 'rgba(20,22,30,.62)'; shapePath(c, it.cells, r.x, r.y, cell, 2, 7); c.fill(); // 工單63 D1：照道具形狀
    if (it.offLabel === '咬住') { packChains(c, r); } // 工單26：索貝克咬住一個塔格子：格子變灰＋鎖鏈
    else {
      c.strokeStyle = '#c8d0dc'; c.lineWidth = 2; c.setLineDash([5, 3]);
      c.beginPath(); c.moveTo(r.x + 6, r.y + 6); c.lineTo(r.x + r.w - 6, r.y + r.h - 6); c.moveTo(r.x + r.w - 6, r.y + 6); c.lineTo(r.x + 6, r.y + r.h - 6); c.stroke(); c.setLineDash([]);
    }
    c.font = '900 11px -apple-system, sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000';
    const tx = it.offT > 99 ? `${it.offLabel || '停機'}` : `${it.offLabel || '停機'} ${it.offT.toFixed(1)}`; c.strokeText(tx, r.x + r.w / 2, r.y + r.h / 2 + 4); c.fillStyle = '#fff'; c.fillText(tx, r.x + r.w / 2, r.y + r.h / 2 + 4);
    c.restore();
  }
  for (const m of G.monsters) {
    const ch = m.charge; if (!ch || m.hp <= 0) continue;
    if ((ch.kind === 'delete' || ch.kind === 'freezeTop' || ch.kind === 'bite') && ch.target && G.items.includes(ch.target)) { // 托特：藍色掃描線框住
      const r = box(ch.target), col = ch.kind === 'delete' ? '#3aa0ff' : ch.kind === 'bite' ? '#ffb347' : '#ffd34d';
      c.save(); c.strokeStyle = col; c.lineWidth = 2.5; c.shadowColor = col; c.shadowBlur = 10;
      c.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      const sy = r.y + ((t * 1.6) % 1) * r.h; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(r.x, sy); c.lineTo(r.x + r.w, sy); c.stroke();
      c.restore();
      FXLIB.boss.drawWarn(c, r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.48, 1, Math.min(1, ch.t / ch.len), t); // 工單26：紅色預警圈
    }
    if (ch.kind === 'swap' && ch.pair && ch.pair.every(i => G.items.includes(i))) for (const it of ch.pair) { const r = box(it); FXLIB.boss.drawWarn(c, r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.48, 1, Math.min(1, ch.t / ch.len), t); }
    if (ch.kind === 'swap' && ch.pair && ch.pair.every(i => G.items.includes(i))) { // 阿波菲斯：紫色交叉箭頭
      const [a, b] = ch.pair.map(box), ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
      c.save(); c.strokeStyle = '#c99bff'; c.lineWidth = 3; c.shadowColor = '#9b4dff'; c.shadowBlur = 12; c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 8);
      const mx = (ax + bx) / 2, my = (ay + by) / 2 - 24;
      c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(mx, my, bx, by); c.stroke();
      c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(mx, my + 48, ax, ay); c.stroke();
      for (const [px, py] of [[ax, ay], [bx, by]]) { c.fillStyle = '#c99bff'; c.beginPath(); c.arc(px, py, 5, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
  }
  if (G.swapBack) {
    for (const it of [G.swapBack.a, G.swapBack.b]) {
      if (!G.items.includes(it)) continue;
      const r = box(it); c.save(); c.strokeStyle = '#c99bff'; c.lineWidth = 2; c.setLineDash([4, 3]); c.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      c.font = '900 10px -apple-system, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#e3ccff'; c.fillText(`換回 ${Math.ceil(G.swapBack.t)}`, r.x + r.w / 2, r.y + 12); c.restore();
    }
  }
}

/* ---------------- 王關預告、進場 ---------------- */
function bossPreviewCheck() {
  if (!G || G.phase !== 'shop' || !isBossWave(G.wave) || G.teased === G.wave) return;
  if (tutLock) return; // 工單75：教學正在教：教完再跳預告
  if (['pickScreen', 'bossTalk', 'loseScreen', 'clearScreen', 'homeScreen', 'startScreen', 'adminScreen', 'cutScreen', 'talentScreen'].some(id => BK(id) && !BK(id).classList.contains('hidden'))) return;
  G.teased = G.wave;
  const c = bossChapter(G.wave), C = CHAPTERS[c], S = BOSS_SKILL[c];
  if (!S) return;
  BK('bpImg').src = `img/${C.art}.png?v=${ART_V}`;
  BK('bpHead').textContent = `下一波：第 ${c} 章的王`;
  BK('bpName').textContent = bossFull(c); // 工單54 N1：稱號＋名字
  BK('bpTease').textContent = `「${S.tease}」`;
  const res = Object.keys(C.resist || {});
  // 工單60 A5：預告框用同一張王卡（怎麼破解＋血／攻／速＋弱點／抗性＋王招名）；點王招名換成技能說明，再點「回王卡」回來
  BK('bpWeak').innerHTML = '';
  const QS = BOSS_QTE[c];
  const card = () => { BK('bpSkill').innerHTML = QS ? bossCardBody(c, bossCardVals(c)) : `<b>${S.skill}</b>：${S.say}`; };
  card();
  BK('bpSkill').onclick = ev => {
    const b = ev.target.closest && ev.target.closest('.mc-skill'); if (!b) return; ev.stopPropagation();
    if (b.dataset.back) card(); else BK('bpSkill').innerHTML = bossSkillHTML(c);
  };
  BK('bossPreview').classList.remove('hidden');
  bpDiscRun(c);
}
function bpDiscRun(ch) { // 工單28：預告框裡王身後的圓盤（框開著才畫）
  const cv = BK('bpDisc'); if (!cv || !window.FXLIB || !FXLIB.bossdisc) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = 190, H = 150; cv.width = W * dpr; cv.height = H * dpr;
  const x = cv.getContext('2d'), t0 = performance.now();
  const loop = now => {
    if (BK('bossPreview').classList.contains('hidden')) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    FXLIB.bossdisc.draw(x, W / 2, H / 2, 64 * FXLIB.bossdisc.P.size, (now - t0) / 1000, ch, FXLIB.bossdisc.P);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function initBossUi() {
  const bp = BK('bossPreview');
  if (bp) BK('bpOk').addEventListener('click', () => bp.classList.add('hidden'));
}

/* ---------------- 三個按鍵 ---------------- */
const HK_RED_LEAD = 0.3; // 工單52 B3：Ctrl+C 提早幾秒開始閃紅光（王招寬容前後各 0.15 秒）
function hotkeyOn(k) {
  const H = HOTKEYS[k];
  if (!H) return false;
  if (!H.unlock) return true;
  return chaptersCleared() >= H.unlock || (G && G.wave > CHAPTER_N * CHAPTER_WAVES);
}
function hotkeyCd(k) { const H = HOTKEYS[k]; return Math.max(H.min || HOTKEY_UPG.cdMin, H.cd - tal(H.key) - (HOTKEY_UPG[H.key] || 0)); }
function useHotkey(k) {
  if (!G || G.phase !== 'fight' || G.paused) return;
  if (!hotkeyOn(k)) { toast(`${HOTKEYS[k].name} 打倒第 ${HOTKEYS[k].unlock} 章的王後解鎖`); return; }
  if (!G.hk) G.hk = { c: 0, z: 0, b: 0 };
  if (G.hk[k] > 0) return;
  let ok = false;
  const qc = k === 'c' ? bossQteCtrlC() : null; // 工單36：王招掃描中按 Ctrl+C
  if (qc !== null) ok = qc;
  else if (k === 'c') {
    const bs = G.monsters.filter(m => m.hp > 0 && m.charge);
    for (const m of bs) if (bossInterrupt(m)) ok = true;
    if (!ok) { if (typeof sfx === 'function') sfx('ctrlcFail'); toast(bs.length ? '這招不能用 Ctrl+C 打斷' : '現在沒有王在蓄力'); return; } // 工單66
  } else if (k === 'z') ok = rewindField();
  if (!ok) return;
  G.hk[k] = hotkeyCd(k);
  const el = BK(`hk_${k}`); if (el) { el.classList.remove('press'); void el.offsetWidth; el.classList.add('press'); }
}
// Ctrl+Z：場上活著的怪回到 10 秒前的位置、基地血量回到 10 秒前（打死的、掉的東西都保留）
function rewindField() {
  const h = G.hist || [];
  if (!h.length) return false;
  const want = G.time - HOTKEYS.z.back;
  let s = h[0];
  for (const e of h) if (e.t <= want) s = e;
  for (const m of G.monsters) {
    if (m.hp <= 0) continue;
    const old = s.mons.get(m);
    m.x = old != null ? old : FIELD_W + 24;
    m.attacking = false; m.waiting = false;
  }
  G.life = Math.min(G.maxLife, Math.max(G.life, s.life));
  G.waveStartLife = Math.max(G.waveStartLife, G.life);
  G.rewindFx = 0.6;
  G.banner = { text: '⟲ Ctrl+Z 倒回 10 秒', t: 1.2, gold: true };
  return true;
}
// Backspace：所有怪往回拉 2 秒的路（工單70 #23：按鍵拿掉了，程式留著不會被叫到）
function pushBack() {
  let n = 0;
  for (const m of G.monsters) {
    if (m.hp <= 0) continue;
    m.x = Math.min(FIELD_W + 10, m.x + m.spd * (HOTKEYS.b ? HOTKEYS.b.back : 2)); m.attacking = false; m.waiting = false; n++;
    fxSparks(G.particles, m.x, m.y - 6, 3, ['#9ff6ff', '#fff']);
  }
  if (!n) { toast('場上沒有怪'); return false; }
  G.pushFx = 0.5;
  return true;
}
// 每格：冷卻、記錄 10 秒內的位置
function hotkeyTick(dt) {
  if (!G.hk) G.hk = { c: 0, z: 0, b: 0 };
  for (const k of ['c', 'z']) if (G.hk[k] > 0) G.hk[k] = Math.max(0, G.hk[k] - dt);
  G.histT = (G.histT || 0) + dt;
  if (G.histT >= 0.5) {
    G.histT = 0;
    if (!G.hist) G.hist = [];
    const mons = new Map();
    for (const m of G.monsters) if (m.hp > 0) mons.set(m, m.x);
    G.hist.push({ t: G.time, life: G.life, mons });
    while (G.hist.length && G.hist[0].t < G.time - HOTKEYS.z.back - 1) G.hist.shift();
  }
  if (G.rewindFx > 0) G.rewindFx -= dt;
  if (G.pushFx > 0) G.pushFx -= dt;
}
function renderHotkeys() {
  const box = BK('hotkeys');
  if (!box || !G) return;
  for (const k of ['c', 'z']) {
    const el = BK(`hk_${k}`); if (!el) continue;
    const on = hotkeyOn(k), cd = (G.hk && G.hk[k]) || 0;
    el.classList.toggle('locked', !on);
    el.classList.toggle('cool', on && cd > 0);
    // 工單52 B3：平常不動、不閃；只有「現在按下去打得斷」的那一下才閃紅光
    // 王招：掃描框縮到底前 HK_RED_LEAD 秒～寬容時間結束；舊蓄力招：放出來前最後 1 秒
    const R = typeof BOSS_QTE_RULE !== 'undefined' ? BOSS_QTE_RULE : { scan: 1, grace: 0.15 };
    const can = !!(k === 'c' && on && cd <= 0) && !!(G.monsters.some(m => m.hp > 0 && m.charge && m.charge.ctrlC && m.charge.len - m.charge.t <= 1)
      || (G.qte && G.qte.phase === 'scan' && G.qte.e >= R.scan - HK_RED_LEAD && G.qte.e <= R.scan + R.grace));
    el.classList.toggle('hot', can); // 工單52 B3：can 一定要是 true/false（以前沒有王招時是 undefined → toggle 每一幀切換一次 → 按鈕一直閃，就是「一直震動」的原因）
    const sub = el.querySelector('small');
    const txt = !on ? `第${HOTKEYS[k].unlock}章<br>解鎖` : cd > 0 ? `${Math.ceil(cd)}s` : ''; // 工單65 #22：「第 3 章解鎖」窄按鈕分兩行
    if (sub.innerHTML !== txt) sub.innerHTML = txt;
    const f = on && cd > 0 ? cd / hotkeyCd(k) : 0;
    el.style.setProperty('--cd', f.toFixed(3));
  }
}
function initHotkeys() {
  for (const k of ['c', 'z']) { const el = BK(`hk_${k}`); if (el) el.addEventListener('click', ev => { ev.stopPropagation(); useHotkey(k); }); }
  document.addEventListener('keydown', ev => {
    const tg = ev.target && ev.target.tagName;
    if (tg === 'INPUT' || tg === 'TEXTAREA') return;
    if (!G || G.phase !== 'fight') return;
    const key = (ev.key || '').toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && key === 'c') { ev.preventDefault(); useHotkey('c'); }
    else if ((ev.ctrlKey || ev.metaKey) && key === 'z') { ev.preventDefault(); useHotkey('z'); }
  });
}

/* ---------------- 共鳴（工單22 拿掉，改成 js/compile.js 的「同頻」） ---------------- */
// 舊名字留著給測試用：resonance() 現在回傳每種顏色同頻的格數
function resonance(items = G.items) { return syncCount(items); }

/* ---------------- 輸出統計 ---------------- */
function dmgRecord(src, amount, el) {
  if (!(amount > 0)) return;
  if (!G.dmgWave) G.dmgWave = { el: {} };
  if (!G.dmgRun) G.dmgRun = { el: {} };
  if (!G.dmgMeta) G.dmgMeta = {};
  const key = src && src.uid != null ? src.uid : 'other';
  const atk = src && src.uid != null && ITEMS[src.id] && ITEMS[src.id].kind === 'atk';
  const st = atk && G.phase === 'fight' && G.statCache ? wstats(src) : null;
  const e = el || (st ? st.main : null) || 'none';
  // 工單59 C8：無屬性武器貼了屬性遺物（沒對上編譯邊也算）：這把打出去的傷害算那個屬性的；貼了好幾種就平分
  const parts = e === 'none' && st && st.relEls && st.relEls.length ? st.relEls.map(k => [k, amount / st.relEls.length]) : [[e, amount]];
  if (src && src.uid != null) { const mt = G.dmgMeta[key] || (G.dmgMeta[key] = { els: {} }); mt.id = src.id; mt.tier = src.tier; for (const [k, v] of parts) mt.els[k] = (mt.els[k] || 0) + v; }
  for (const D of [G.dmgWave, G.dmgRun]) { D[key] = (D[key] || 0) + amount; for (const [k, v] of parts) D.el[k] = (D.el[k] || 0) + v; }
}
function dmgWaveEnd() { G.dmgLast = G.dmgWave || { el: {} }; G.dmgWave = { el: {} }; }
function dmgRows(D) {
  if (!D) return [];
  const rows = [];
  for (const [k, v] of Object.entries(D)) {
    if (k === 'el' || !(v > 0)) continue;
    const meta = k === 'other' ? null : G.dmgMeta && G.dmgMeta[k];
    const it = meta ? G.items.find(i => String(i.uid) === String(k)) : null;
    const id = meta ? meta.id : null;
    const els = (meta && meta.els) || {}, mainEl = Object.keys(els).sort((a, b) => els[b] - els[a])[0]; // 長條顏色＝這件打出去最多的屬性
    rows.push({ k, v, name: id ? `${ITEMS[id].name}${(it || meta).tier > 1 ? ` ${(it || meta).tier}階` : ''}${it ? '' : '（已賣）'}` : '天賦、其他', el: mainEl && mainEl !== 'none' ? mainEl : null, els, id, tier: it ? it.tier : meta ? meta.tier : 1 });
  }
  rows.sort((a, b) => b.v - a.v);
  return rows;
}
function dmgHtml(D, max = 10) {
  const rows = dmgRows(D), tot = rows.reduce((a, r) => a + r.v, 0);
  if (!tot) return '<div class="dmg-empty">還沒有數字（打一波就有）</div>';
  const top = rows[0].v;
  let h = `<div class="dmg-row dmg-hd"><span class="dmg-rank">#</span><span class="dmg-name">道具</span><span class="dmg-bar"></span><span class="dmg-num">總傷害</span><span class="dmg-pct">佔比</span></div>`; // 工單65 A7（#20）：數字加標題
  h += rows.slice(0, max).map((r, i) => {
    // 工單59 C8：名字跟長條都用屬性色；好幾種屬性就照各自打出去的傷害分段
    const col = r.el ? ELEMS[r.el].color : '#c8d0dc';
    const es = Object.entries(r.els || {}).filter(([, v]) => v > 0), et = es.reduce((a, [, v]) => a + v, 0);
    const bar = es.length > 1 && et > 0
      ? `<i class="dmg-seg" style="width:${(r.v / top * 100).toFixed(1)}%">${es.sort((a, b) => b[1] - a[1]).map(([k, v]) => `<b style="width:${(v / et * 100).toFixed(2)}%;background:${k === 'none' ? '#8a93a3' : ELEMS[k].color}"></b>`).join('')}</i>`
      : `<i style="width:${(r.v / top * 100).toFixed(1)}%;background:${col}"></i>`;
    return `<div class="dmg-row"><span class="dmg-rank">${i + 1}</span><span class="dmg-name"${r.el ? ` style="color:${col}"` : ''}>${r.name}</span><span class="dmg-bar">${bar}</span><span class="dmg-num">${fmtNum(Math.round(r.v))}</span><span class="dmg-pct">${Math.round(r.v / tot * 100)}%</span></div>`;
  }).join('');
  if (rows.length > max) h += `<div class="dmg-more">還有 ${rows.length - max} 件</div>`;
  return h + elemBarHtml(D);
}
function elemBarHtml(D) {
  const E = (D && D.el) || {}, tot = Object.values(E).reduce((a, b) => a + b, 0);
  if (!tot) return '';
  const keys = [...ELEM_KEYS, 'none'].filter(k => E[k] > 0).sort((a, b) => E[b] - E[a]);
  const seg = keys.map(k => `<i style="width:${(E[k] / tot * 100).toFixed(2)}%;background:${k === 'none' ? '#8a93a3' : ELEMS[k].color}"></i>`).join('');
  const lab = keys.map(k => `<span><b style="color:${k === 'none' ? '#c8d0dc' : ELEMS[k].color}">${k === 'none' ? '無屬性' : ELEMS[k].name}</b> ${Math.round(E[k] / tot * 100)}%</span>`).join('');
  return `<div class="dmg-elem-title">屬性比例</div><div class="dmg-elem">${seg}</div><div class="dmg-elem-lab">${lab}</div>`;
}
let dmgTab = 'wave';
function openDmgPanel() {
  const p = BK('dmgPanel'); if (!p || !G) return;
  p.classList.remove('hidden');
  renderDmgPanel();
}
function renderDmgPanel() {
  const p = BK('dmgPanel'); if (!p || p.classList.contains('hidden')) return;
  const fight = G.phase === 'fight';
  BK('dmgTabWave').textContent = fight ? '這一波' : '上一波';
  BK('dmgTabWave').classList.toggle('on', dmgTab === 'wave');
  BK('dmgTabRun').classList.toggle('on', dmgTab === 'run');
  const D = dmgTab === 'run' ? G.dmgRun : fight ? G.dmgWave : G.dmgLast;
  BK('dmgList').innerHTML = dmgHtml(D);
}
function initDmgUi() {
  // 工單65 A7（#19）：同一顆按鈕：買東西時叫「基地數值」（開基地數值），打仗時叫「輸出統計」（開輸出統計）
  const b = BK('btnDmg'); if (b) b.addEventListener('click', ev => { ev.stopPropagation(); if (G && G.phase !== 'fight' && typeof showStats === 'function') showStats(); else openDmgPanel(); });
  if (b) setInterval(() => { // 窄按鈕（戰鬥中排在背包右邊）分兩行：輸出／統計
    const f = G && G.phase === 'fight', t = f ? '輸出統計' : '基地數值', h = document.body.classList.contains('fight-b') ? `${t.slice(0, 2)}<br>${t.slice(2)}` : t;
    if (b.innerHTML !== h) b.innerHTML = h;
  }, 250);
  const cl = BK('dmgClose'); if (cl) cl.addEventListener('click', () => BK('dmgPanel').classList.add('hidden'));
  const p = BK('dmgPanel'); if (p) p.addEventListener('click', ev => { if (ev.target === p) p.classList.add('hidden'); });
  for (const [id, tab] of [['dmgTabWave', 'wave'], ['dmgTabRun', 'run']]) { const e = BK(id); if (e) e.addEventListener('click', () => { dmgTab = tab; renderDmgPanel(); }); }
}
// 結算畫面（輸了、通關）：整局排行＋屬性比例
function runDmgHtml() { return `<div class="dmg-res-title">這局誰打最多</div>${dmgHtml(G.dmgRun, 5)}`; }

/* ---------------- 冥界：鎖定碼 ---------------- */
function lockCodeDrop(m) {
  if (!isBossM(m) || G.wave <= CHAPTER_N * CHAPTER_WAVES) return;
  const L = G.wave - CHAPTER_N * CHAPTER_WAVES, H = HELL.lockCode;
  if (L < H.from) return;
  if (Math.random() < Math.min(H.max, H.base + H.per * (L - H.from))) {
    META.lockCodes = (META.lockCodes || 0) + 1; saveMeta();
    if (G.texts.length < 44) G.texts.push({ x: m.x, y: monsterBox(m).top - 50, txt: '鎖定碼 +1', color: '#ffd34d', size: 18, t: 1.6, max: 1.6, pop: 0.15 });
  }
}

function initBossModule() { initBossUi(); initHotkeys(); initDmgUi(); initSyncUi(); }

/* ---------------- 掉落動畫（pick5 掉落 B）：沙先鼓起來 → 晶片轉著衝出來（翻面）→ 落地揚起一圈沙塵 → 晃兩下 ---------------- */
const DROP_FX = { bulge: 0.18, up: 0.5, hold: 0.55, fade: 0.25, h: 56, dx: 18, max: 8 };
function dropFx(m, n) {
  if (!G.drops) G.drops = [];
  if (G.drops.length >= DROP_FX.max) return;
  const d = MONSTERS[m.type], gy = m.y + d.size * (MONSTER_FIT[m.type] ? MONSTER_FIT[m.type].foot : 1);
  G.drops.push({ x: m.x, gy, t: 0, n, big: !!d.boss, dir: Math.random() < 0.5 ? -1 : 1 });
}
function tickDrops(dt) {
  if (!G.drops || !G.drops.length) return;
  const D = DROP_FX, end = D.bulge + D.up + D.hold + D.fade;
  for (const p of G.drops) {
    const before = p.t; p.t += dt;
    const sand = ['#c9a36a', '#b38a52', '#dcbc86'];
    if (before < D.bulge && p.t >= D.bulge) { p.gr = []; for (let i = 0; i < 7; i++) { const an = -Math.PI * (0.15 + Math.random() * 0.7); p.gr.push({ x: p.x, y: p.gy, vx: Math.cos(an) * rand(40, 110), vy: Math.sin(an) * rand(90, 180), g: Math.floor(Math.random() * 8), r: Math.random() * 6.3, s: rand(4, 7), life: rand(0.5, 0.8), age: 0 }); } } // 工單28：A116 細沙粒（縮很小）
    if (p.gr) for (const q of p.gr) { q.age += dt; q.vy += 420 * dt; q.x += q.vx * dt; q.y = Math.min(p.gy + 2, q.y + q.vy * dt); }
    if (before < D.bulge && p.t >= D.bulge) for (let i = 0; i < 16; i++) { const an = -Math.PI * (0.1 + Math.random() * 0.8); G.particles.push({ x: p.x, y: p.gy, vx: Math.cos(an) * rand(30, 120), vy: Math.sin(an) * rand(80, 190), life: rand(0.5, 0.9), color: pick(sand), floor: p.gy + 2 }); }
    if (before < D.bulge + D.up && p.t >= D.bulge + D.up) for (let i = 0; i < 8; i++) G.particles.push({ x: p.x + p.dir * D.dx, y: p.gy - 2, vx: (i < 4 ? -1 : 1) * rand(30, 80), vy: rand(-30, -10), life: 0.6, color: '#d8b880', floor: p.gy + 2 });
  }
  G.drops = G.drops.filter(p => p.t < end);
}
function drawDrops(c) {
  if (!G.drops || !G.drops.length) return;
  const D = DROP_FX, ic = artImg('ic_shard');
  const grain = artImg('A116');
  for (const p of G.drops) {
    const s = p.t, h = (p.big ? 1.4 : 1) * 22;
    if (grain && p.gr) for (const q of p.gr) { if (q.age > q.life) continue; c.save(); c.globalAlpha = 1 - q.age / q.life; c.translate(q.x, q.y); c.rotate(q.r + q.age * 6); c.drawImage(grain, (q.g % 4) * 150, Math.floor(q.g / 4) * 150, 150, 150, -q.s / 2, -q.s / 2, q.s, q.s); c.restore(); }
    c.save();
    if (s < D.bulge) { const k = s / D.bulge; c.fillStyle = '#b38a52'; c.beginPath(); c.ellipse(p.x, p.gy, 14 * k + 3, 7 * k, 0, Math.PI, 0); c.fill(); c.restore(); continue; }
    let x = p.x + p.dir * D.dx, y = p.gy, sx = 1, rot = 0, a = 1;
    if (s < D.bulge + D.up) { const k = (s - D.bulge) / D.up; y = p.gy - Math.sin(k * Math.PI) * D.h; sx = Math.cos(k * Math.PI * 4); x = p.x + p.dir * D.dx * k; }
    else {
      const k = s - D.bulge - D.up; rot = k < 0.45 ? Math.sin(k * 26) * 0.18 * (1 - k / 0.45) : 0;
      if (k < 0.45) { // 落地揚起一圈沙塵：工單28 換成 A117 沙塵團（沒圖照舊畫一圈）
        const q = k / 0.45, dust = artImg('A117');
        if (dust) { const w = (p.big ? 1.4 : 1) * (26 + q * 40), hh = w * 300 / 370; c.globalAlpha = 0.9 * (1 - q * q); c.drawImage(dust, 220, 0, 370, 300, x - w / 2, p.gy + 4 - hh * 0.8, w, hh); }
        else if (k < 0.35) { const q2 = k / 0.35; c.globalAlpha = 1 - q2; c.strokeStyle = '#d8b880'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, p.gy + 1, 8 + q2 * 26, 2.5 + q2 * 5, 0, 0, Math.PI * 2); c.stroke(); }
        c.globalAlpha = 1;
      }
      if (k > D.hold) { const q = (k - D.hold) / D.fade; a = 1 - q; y -= q * 14; }
    }
    c.globalAlpha = a;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, p.gy + 1, h * 0.4, h * 0.12, 0, 0, Math.PI * 2); c.fill();
    c.translate(x, y - h / 2); c.rotate(rot); c.scale(Math.abs(sx) < 0.15 ? 0.15 * Math.sign(sx || 1) : sx, 1);
    if (ic) { const w = h * ic.naturalWidth / ic.naturalHeight; c.drawImage(ic, -w / 2, -h / 2, w, h); }
    else { c.fillStyle = '#9fe8ff'; c.beginPath(); c.moveTo(0, -h / 2); c.lineTo(h / 2, 0); c.lineTo(0, h / 2); c.lineTo(-h / 2, 0); c.fill(); }
    c.restore();
  }
}
