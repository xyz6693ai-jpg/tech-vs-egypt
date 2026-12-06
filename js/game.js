// 《金字塔駭客》主程式（原創）
'use strict';

const STAGE_W = 390, STAGE_H = 732;
const FIELD_W = 390, FIELD_H = 210;
const PACK_W = 390, PACK_H = 280;
let CELL = 44; // 背包一格多大：看背包有幾列自動算（7×6 → 44、7×7 → 37）
const PLAYER_X = 40, PLAYER_Y = 168;
const STOP_X = 74;
const BG_DIM = 0.4; // 背景調暗多少（0.4＝暗 40%）
const RANGE_X = 320;
const GATE = 2; // 玩家門口同時能打人的怪物數 // 怪物走進這條線以內，武器才打得到

const $ = id => document.getElementById(id);
const stageEl = $('stage');
const fieldCanvas = $('fieldCanvas');
const packCanvas = $('packCanvas');
const fctx = fieldCanvas.getContext('2d');
const pctx = packCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const SPEED = Math.min(8, Math.max(1, Number(params.get('speed')) || 1)); // 測試用
const SAVE_KEY = 'phk-save-v1';
const SPEED_KEY = 'phk-speed-v1';
let speedMul = 1; // 玩家的加速按鈕：1、2、3 倍
try { speedMul = [1, 2, 3, 5, 10].includes(Number(localStorage.getItem(SPEED_KEY))) ? Number(localStorage.getItem(SPEED_KEY)) : 1; } catch (e) { /* 無 */ }
// 加速按鈕輪流的倍數：一般玩家最多 3 倍；設定後台打開「測試加速」多 5、10 倍
function speedSteps() { return SETTINGS.fastTest ? [1, 2, 3, 5, 10] : [1, 2, 3]; }

/* ---------------- 累積資料（輸了也帶得走）與設定後台 ---------------- */
const META_KEY = 'phk-meta-v1';
const SET_KEY = 'phk-settings-v1';
function freshMeta() { return { shards: 0, upg: { gold: 0, life: 0, pack: 0, slot: 0, luck: 0 }, best: 0, bossBest: 0, runs: 0 }; }
let META = freshMeta();
try {
  const m = JSON.parse(localStorage.getItem(META_KEY));
  if (m && typeof m.shards === 'number') META = Object.assign(freshMeta(), m, { upg: Object.assign(freshMeta().upg, m.upg) });
} catch (e) { /* 沒存過 */ }
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(META)); } catch (e) { /* 無 */ } }
let SETTINGS = { rows: PACK_ROWS_DEFAULT, pressure: true };
try { SETTINGS = Object.assign(SETTINGS, JSON.parse(localStorage.getItem(SET_KEY)) || {}); } catch (e) { /* 無 */ }
if (!speedSteps().includes(speedMul)) speedMul = 3;
function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(SETTINGS)); } catch (e) { /* 無 */ } }
function upgLv(k) { return META.upg[k] || 0; }
function luck() { return upgVal('luck', upgLv('luck')); }
function setCellSize() { CELL = Math.floor(Math.min((PACK_W - 16) / PACK_COLS, (PACK_H - 16) / SETTINGS.rows)); }
setCellSize();

let G;
let uidSeq = 1;
let stageK = 1;

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

/* ---------------- 開局 ---------------- */
function startOpenCells() {
  const open = [];
  for (let y = 0; y < START_OPEN.h; y++) for (let x = 0; x < START_OPEN.w; x++) open.push(cellKey(START_OPEN.x + x, START_OPEN.y + y));
  const extra = upgVal('pack', upgLv('pack'));
  for (let i = 0; i < extra && i < EXTRA_OPEN.length; i++) open.push(cellKey(EXTRA_OPEN[i][0], EXTRA_OPEN[i][1]));
  return open;
}
function cellKey(x, y) { return y * PACK_COLS + x; }

function newGame(startWave = 1) {
  const life = ECON.startLife + upgVal('life', upgLv('life'));
  G = {
    wave: startWave,
    startWave,
    life,
    maxLife: life,
    gold: ECON.startGold + upgVal('gold', upgLv('gold')) + jumpGold(startWave),
    phase: 'shop',
    open: startOpenCells(), // 開了的格子
    cellsBought: 0, // 這局用金幣開了幾格（越開越貴）
    slots: ECON.shopSlots + upgVal('slot', upgLv('slot')),
    runShards: 0,
    startBest: META.best, // 開局時的最高紀錄（破了要慶祝）
    cheered: false,
    items: [],
    selected: null,
    shop: [],
    shopSel: -1,
    rerolls: 0,
    monsters: [],
    shots: [],
    shells: [],
    beams: [],
    particles: [],
    texts: [],
    queue: [],
    spawnT: 0,
    hurt: 0,
    banner: null,
    time: 0,
    paused: false,
    kills: 0,
    bonus: { dmg: 0, rate: 0, crit: 0 }, // 三選一拿到的本局加成
    healAcc: 0,
    pressure: PRESSURE.start, // 壓力調整倍率
    waveStartLife: 0,
    picks: null, // 三選一的選項
    goldAcc: 0, // 聖甲蟲的小數金幣
    statCache: new Map(),
  };
  G.items.push(makeItem('drone', 1, START_OPEN.x, START_OPEN.y + 1));
  rollShop();
  hideTip();
  $('loseScreen').classList.add('hidden');
  $('pickScreen').classList.add('hidden');
  renderUI();
}

/* ---------------- 存進度 ---------------- */
// 在商店和三選一時存；戰鬥中關掉，下次從這一波開戰前接著玩
function saveGame() {
  if (!G || G.phase === 'lost' || G.phase === 'fight' || G.noSave) return;
  const data = {
    v: 2, wave: G.wave, startWave: G.startWave, life: G.life, maxLife: G.maxLife, gold: G.gold, phase: G.phase,
    open: G.open, cellsBought: G.cellsBought, slots: G.slots, runShards: G.runShards, startBest: G.startBest, cheered: G.cheered,
    rerolls: G.rerolls, kills: G.kills, healAcc: G.healAcc, pressure: G.pressure,
    bonus: G.bonus, picks: G.picks, shop: G.shop,
    items: G.items.map(i => ({ id: i.id, tier: i.tier, x: i.x, y: i.y, rot: i.rot })),
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* 存不了就算了 */ }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 無 */ } }
function loadGame() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { d = null; }
  if (!d || !Array.isArray(d.items) || (d.v !== 1 && d.v !== 2)) return false;
  if (d.v === 1) {
    // 工單03 的舊存檔：舊背包大小換成「左上角那一塊已開」
    const [c, r] = [[4, 3], [5, 3], [5, 4], [6, 4], [6, 5], [7, 5]][d.packStep || 0] || [4, 3];
    d.open = [];
    for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) d.open.push(cellKey(x, y));
    d.cellsBought = Math.max(0, d.open.length - 12);
  }
  newGame();
  Object.assign(G, {
    wave: d.wave, startWave: d.startWave || 1, life: d.life, maxLife: d.maxLife, gold: d.gold,
    open: d.open || G.open, cellsBought: d.cellsBought || 0, slots: d.slots || G.slots, runShards: d.runShards || 0,
    startBest: d.startBest || 0, cheered: !!d.cheered,
    rerolls: d.rerolls || 0, kills: d.kills || 0, healAcc: d.healAcc || 0, pressure: d.pressure || PRESSURE.start,
    bonus: Object.assign({ dmg: 0, rate: 0, crit: 0 }, d.bonus), shop: d.shop || [],
  });
  // 工單04 以前的存檔記的是寬高：寬高跟原本相反＝轉過
  G.items = d.items.filter(i => ITEMS[i.id]).map(i => makeItem(i.id, Math.min(TIER_MAX, i.tier), i.x, i.y, i.rot != null ? i.rot : (i.w != null && i.w !== ITEMS[i.id].w ? 1 : 0)));
  if (d.phase === 'pick' && d.picks) { G.phase = 'pick'; G.picks = d.picks; } else G.phase = 'shop';
  fitRows();
  renderUI();
  return true;
}

function makeItem(id, tier, x, y, rot = 0) {
  const it = { uid: uidSeq++, id, tier, x, y, rot: 0, cd: rand(0, 0.4), flash: 0, shotN: 0 };
  setRot(it, rot);
  return it;
}
// 道具轉向：重算佔哪些格子（相對位置）和寬高
function setRot(it, rot) {
  it.rot = ((rot % 4) + 4) % 4;
  it.cells = rotCells(ITEMS[it.id].cells, it.rot);
  it.w = Math.max(...it.cells.map(p => p[0])) + 1;
  it.h = Math.max(...it.cells.map(p => p[1])) + 1;
}

function packSize() { return { cols: PACK_COLS, rows: SETTINGS.rows }; }
function isOpen(x, y) { return G.open.includes(cellKey(x, y)); }
function inGrid(x, y) { return x >= 0 && y >= 0 && x < PACK_COLS && y < SETTINGS.rows; }
// 鎖著、而且貼著已開格子的，才能解鎖
function canUnlock(x, y) {
  if (!inGrid(x, y) || isOpen(x, y)) return false;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inGrid(x + dx, y + dy) && isOpen(x + dx, y + dy));
}
function unlockCost() { return cellPrice(G.cellsBought); }
function unlock(x, y) {
  if (G.phase !== 'shop') return false;
  if (!canUnlock(x, y)) { toast(isOpen(x, y) ? '已經開了' : '要貼著已開的格子'); return false; }
  const c = unlockCost();
  if (G.gold < c) { toast('金幣不夠'); return false; }
  G.gold -= c;
  G.cellsBought++;
  G.open.push(cellKey(x, y));
  G.unlockFx = { x, y, t: 0.6 };
  hideTip();
  renderUI();
  return true;
}
// 設定後台切 7×6／7×7 後：超出的格子收掉（花的錢退回、道具搬走，搬不下就換成錢）
function fitRows() {
  setCellSize();
  if (!G) return;
  const rows = SETTINGS.rows;
  const gone = G.open.filter(k => Math.floor(k / PACK_COLS) >= rows);
  if (gone.length) {
    G.open = G.open.filter(k => Math.floor(k / PACK_COLS) < rows);
    for (let i = 0; i < gone.length && G.cellsBought > 0; i++) { G.cellsBought--; G.gold += cellPrice(G.cellsBought); }
  }
  for (const it of [...G.items]) {
    if (it.y + it.h <= rows && cellsOf(it).every(([x, y]) => isOpen(x, y))) continue;
    G.items = G.items.filter(i => i !== it);
    const sp = findSpot(it.id);
    if (sp) { it.x = sp.x; it.y = sp.y; setRot(it, sp.rot); G.items.push(it); }
    else G.gold += sellPrice(it.id, it.tier);
  }
}

/* ---------------- 背包格子 ---------------- */
// 道具實際佔的格子（背包座標）
function cellsOf(it, x = it.x, y = it.y, cells = it.cells) {
  return cells.map(([dx, dy]) => [x + dx, y + dy]);
}

// cells：相對格子（看轉向），放在 (x,y) 放得下嗎
function canPlace(x, y, cells, ignoreUid) {
  const used = new Set();
  for (const it of G.items) if (it.uid !== ignoreUid) for (const [a, b] of cellsOf(it)) used.add(cellKey(a, b));
  for (const [dx, dy] of cells) {
    const cx = x + dx, cy = y + dy;
    if (!inGrid(cx, cy) || !isOpen(cx, cy) || used.has(cellKey(cx, cy))) return false;
  }
  return true;
}

// 找一個放得下的位置（四個方向都試）
function findSpot(id) {
  const { cols, rows } = packSize();
  const seen = new Set();
  for (let rot = 0; rot < 4; rot++) {
    const cells = rotCells(ITEMS[id].cells, rot);
    const k = cellsKey(cells);
    if (seen.has(k)) continue;
    seen.add(k);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (canPlace(x, y, cells)) return { x, y, rot };
    }
  }
  return null;
}

function itemAt(cx, cy) {
  return G.items.find(it => it.cells.some(([dx, dy]) => it.x + dx === cx && it.y + dy === cy));
}

function touching(a, b) {
  const ca = cellsOf(a), cb = cellsOf(b);
  for (const [x1, y1] of ca) for (const [x2, y2] of cb) {
    if (Math.abs(x1 - x2) + Math.abs(y1 - y2) === 1) return true;
  }
  return false;
}

// 找出所有「加強道具 → 武器」的連線
function links() {
  const out = [];
  for (const b of G.items) {
    if (ITEMS[b.id].kind !== 'buf') continue;
    for (const a of G.items) {
      if (ITEMS[a.id].kind !== 'atk') continue;
      if (touching(a, b)) out.push([b, a]);
    }
  }
  return out;
}

// 一把武器現在的實際數字
function weaponStats(w, lk = links()) {
  const d = ITEMS[w.id];
  const s = { dmgUp: 0, rateUp: 0, crit: 0, heal: 0, critMult: CRIT_MULT, gold: 0, areaUp: 0, dmgDown: 0, obMult: 0, elem: {} };
  for (const [el, p] of Object.entries(d.elem || {})) s.elem[el] = p;
  for (const [b, a] of lk) {
    if (a !== w) continue;
    const bd = ITEMS[b.id];
    const v = bd.val[b.tier - 1];
    if (bd.elemOf) { s.elem[bd.elemOf] = (s.elem[bd.elemOf] || 0) + v; continue; }
    if (b.id === 'sun') s.dmgUp += v;
    if (b.id === 'jar') s.rateUp += v;
    if (b.id === 'eye') { s.crit += v; s.critMult = Math.max(s.critMult, ITEMS.eye.critMult[b.tier - 1]); }
    if (b.id === 'ankh') s.heal += v;
    if (b.id === 'beetle') s.gold += v;
    if (b.id === 'mask') s.areaUp += v;
    if (b.id === 'papyrus') { s.rateUp += v; s.dmgDown += bd.dmgDown; }
    if (b.id === 'obelisk') s.obMult = Math.max(s.obMult, v);
  }
  const bo = G.bonus || { dmg: 0, rate: 0, crit: 0 };
  s.dmg = d.dmg[w.tier - 1] * (1 + s.dmgUp + bo.dmg) * Math.max(0.3, 1 - s.dmgDown);
  s.every = d.every / (1 + s.rateUp + bo.rate);
  s.crit = Math.min(0.9, s.crit + bo.crit);
  s.chain = d.chain ? d.chain[w.tier - 1] : 1;
  s.area = Math.min(3, 1 + s.areaUp); // 範圍倍數（法老面具）
  s.radius = d.radius ? d.radius[w.tier - 1] * s.area : 0;
  const baseX = d.range === 'melee' ? MELEE_X : RANGE_X;
  s.rangeX = Math.min(FIELD_W + 20, baseX * (1 + s.areaUp * 0.5));
  return s;
}
// 戰鬥中道具不會動，數字算一次就好
function wstats(w) {
  if (G.phase !== 'fight') return weaponStats(w);
  let st = G.statCache.get(w.uid);
  if (!st) { st = weaponStats(w); G.statCache.set(w.uid, st); }
  return st;
}

/* ---------------- 商店 ---------------- */
function rollOne() {
  const id = pickWeighted(Math.random() < SHOP_ODDS.atkShare ? ATK_IDS : BUF_IDS, G.wave);
  const odds = tierOdds(G.wave, luck());
  let r = Math.random(), tier = 1;
  for (let t = 0; t < odds.length; t++) { if (r < odds[t]) { tier = t + 1; break; } r -= odds[t]; }
  return { id, tier };
}
function rollShop() {
  G.shop = [];
  for (let i = 0; i < G.slots; i++) G.shop.push(rollOne());
  G.shopSel = -1;
}

function buy(i) {
  const o = G.shop[i];
  if (!o || G.phase !== 'shop') return false;
  const cost = itemPrice(o.id, o.tier);
  if (G.gold < cost) { toast('金幣不夠'); return false; }
  const d = ITEMS[o.id];
  const spot = findSpot(o.id);
  let it;
  if (!spot) {
    // 背包滿了：如果有同名同階的，直接買下來合成
    const twin = G.items.find(i => i.id === o.id && i.tier === o.tier && i.tier < TIER_MAX);
    if (!twin) { toast('背包放不下'); return false; }
    G.gold -= cost;
    twin.tier++;
    twin.flash = 1.5;
    it = twin;
    toast(`買來直接合成！${d.name} ${tierTxt(twin.tier)}`);
  } else {
    G.gold -= cost;
    it = makeItem(o.id, o.tier, spot.x, spot.y, spot.rot);
    G.items.push(it);
  }
  G.shop[i] = null;
  G.shopSel = -1;
  G.selected = it.uid;
  it.flash = 1;
  hideTip();
  renderUI();
  return true;
}

// 刷新價錢；跳關開局的那一波固定 1 金（讓起始金幣花得出去）
function rerollPrice() { return G.startWave > 1 && G.wave === G.startWave ? 1 : ECON.rerollCost(G.rerolls); }
function reroll() {
  if (G.phase !== 'shop') return;
  const cost = rerollPrice();
  if (G.gold < cost) { toast('金幣不夠'); return; }
  G.gold -= cost;
  G.rerolls++;
  rollShop();
  hideTip();
  renderUI();
}

function selectedItem() { return G.items.find(i => i.uid === G.selected); }

function sell() {
  const it = selectedItem();
  if (!it || G.phase !== 'shop') return;
  G.gold += sellPrice(it.id, it.tier);
  G.items = G.items.filter(i => i !== it);
  G.selected = null;
  hideTip();
  renderUI();
}

function rotate() { rotateItem(selectedItem()); }
function rotateItem(it) {
  if (!it || G.phase !== 'shop') return false;
  const nr = (it.rot + 1) % 4;
  const nc = rotCells(ITEMS[it.id].cells, nr);
  if (cellsKey(nc) === cellsKey(it.cells)) { toast('這個轉了一樣'); return false; }
  // 先試原地轉，不行就在旁邊找，再不行整個背包找
  let spot = null;
  for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1]]) {
    if (canPlace(it.x + dx, it.y + dy, nc, it.uid)) { spot = { x: it.x + dx, y: it.y + dy }; break; }
  }
  if (!spot) {
    const { cols, rows } = packSize();
    for (let y = 0; y < rows && !spot; y++) for (let x = 0; x < cols && !spot; x++) if (canPlace(x, y, nc, it.uid)) spot = { x, y };
  }
  if (!spot) { toast('空間不夠轉'); return false; }
  it.x = spot.x; it.y = spot.y;
  setRot(it, nr);
  it.flash = Math.max(it.flash, 0.6);
  G.selected = it.uid;
  showItemTip(it);
  renderUI();
  return true;
}

// AI 合成：把所有同名同階的兩兩合起來（合完還能再合就繼續）
function autoMerge() {
  if (G.phase !== 'shop') return 0;
  let n = 0, found = true;
  while (found) {
    found = false;
    for (const a of G.items) {
      if (a.tier >= TIER_MAX) continue;
      const b = G.items.find(c => c !== a && c.id === a.id && c.tier === a.tier);
      if (b) { a.tier++; a.flash = 1.5; G.items = G.items.filter(i => i !== b); n++; found = true; break; }
    }
  }
  G.selected = null;
  hideTip();
  toast(n ? `合成了 ${n} 次` : '沒有可以合的');
  renderUI();
  return n;
}

function tryMerge(src, dst) {
  if (src === dst || src.id !== dst.id || src.tier !== dst.tier) return false;
  if (dst.tier >= TIER_MAX) { toast('已經是最高階'); return false; }
  dst.tier++;
  dst.flash = 1.5;
  G.items = G.items.filter(i => i !== src);
  G.selected = dst.uid;
  toast(`合成！${ITEMS[dst.id].name} ${tierTxt(dst.tier)}`);
  return true;
}

/* ---------------- 戰鬥 ---------------- */
function startWave() {
  if (G.phase !== 'shop') return;
  if (!G.items.some(i => ITEMS[i.id].kind === 'atk')) { toast('背包裡要有武器'); return; }
  G.phase = 'fight';
  G.statCache = new Map();
  G.waveStartLife = G.life;
  G.closestX = FIELD_W;
  G.selected = null;
  hideTip();
  const w = G.wave;
  const n = isBossWave(w) ? Math.ceil(waveCount(w) * 0.6) : waveCount(w);
  const mix = waveMix(w);
  const q = [];
  for (let i = 0; i < n; i++) {
    let r = Math.random(), type = 'scarab';
    for (const [k, p] of Object.entries(mix)) { if (r < p) { type = k; break; } r -= p; }
    q.push(type);
  }
  if (isBossWave(w)) q.splice(Math.floor(q.length / 2), 0, 'anubis');
  G.queue = q;
  G.spawnT = 0.6;
  G.banner = { text: isBossWave(w) ? '首領來了！' : `第 ${w} 波`, t: 1.6, boss: isBossWave(w) };
  for (const it of G.items) it.cd = rand(0.1, 0.5);
  renderUI();
}

function spawn(type) {
  const d = MONSTERS[type];
  const hp = Math.round(d.hp * hpScale(G.wave) * (d.boss ? Math.sqrt(G.pressure) : G.pressure)); // 首領只吃一部分壓力（它是單體）
  G.monsters.push({
    type, hp, maxHp: hp,
    x: FIELD_W + 24, y: d.boss ? 160 : rand(134, 196),
    spd: d.spd * spdScale(G.wave) * rand(0.92, 1.08),
    atk: d.atk + atkBonus(G.wave),
    hitT: 0.15, // 一到門口馬上打第一下
    flash: 0, attacking: false, seed: Math.random() * 10, lungeT: 0, shakeT: 0, zapT: 0,
    stopX: STOP_X + d.size + rand(0, 26),
  });
}

function aliveTargets(rangeX = RANGE_X) {
  return G.monsters.filter(m => m.hp > 0 && m.x < rangeX).sort((a, b) => a.x - b.x);
}

/* ---------------- 打擊感（只管畫面，不動數字） ---------------- */
function ensureFx() {
  if (!G.corpses) G.corpses = [];
  if (!G.puddles) G.puddles = [];
  if (!G.wfx) G.wfx = new Map();
  if (G.screenShake == null) { G.screenShake = 0; G.baseShake = 0; }
}
// 傷害數字：同一隻怪 0.3 秒內同顏色的數字合在一起（畫面不會被數字蓋滿）
function fxDamageText(m, dmg, crit, color) {
  const b = monsterBox(m);
  if (crit) {
    const near = G.texts.filter(t => t.crit && Math.abs(t.x - m.x) < 46);
    if (near.length >= 2 || G.texts.filter(t => t.crit).length >= 4) return; // 暴擊數字最多 4 個，同一個地方最多 2 個（錯開，不疊在一起）
    G.texts.push({ x: Math.min(FIELD_W - 30, m.x + (near.length ? 22 : rand(-4, 4))), y: b.top - 24 - near.length * 22, txt: `${dmg}`, color: '#ffd34d', size: MONSTERS[m.type].boss ? 28 : 24, t: 0.9, max: 0.9, crit: true });
    return;
  }
  const old = G.texts.find(t => t.mon === m && t.color === color && t.max - t.t < 0.3);
  if (old) { old.val += dmg; old.txt = `${old.val}`; old.pop = 0.12; return; }
  if (G.texts.length >= 40) return;
  G.texts.push({ x: Math.min(FIELD_W - 14, m.x + rand(-7, 7)), y: b.top - 13, txt: `${dmg}`, val: dmg, mon: m, color, size: 14, t: 0.7, max: 0.7 });
}
// 武器在戰場上的位置（背包換了才重排）
let wspotKey = '', wspotMap = new Map();
function weaponSpots() {
  const key = G.items.filter(i => ITEMS[i.id].kind === 'atk').map(i => i.uid + i.id).join(',');
  if (key !== wspotKey) {
    wspotKey = key; wspotMap = new Map();
    for (const p of fxWeaponLayout(G.items, PLAYER_X, PLAYER_Y + 24)) wspotMap.set(p.it.uid, p);
  }
  return wspotMap;
}
// 子彈從武器身上射出去
function muzzle(w) {
  const p = weaponSpots().get(w.uid);
  if (!p) return { x: PLAYER_X + 18, y: PLAYER_Y - 40 };
  ensureFx();
  const f = G.wfx.get(w.uid); if (f) f.kick = 1;
  return p.fly ? { x: p.x + p.size * 0.35, y: p.y + Math.sin(G.time * 2.4 + w.uid) * 3 } : { x: p.x + p.size * 0.35, y: p.y - p.size * 0.55 };
}
// 基地被打：抖一下＋閃紅＋小火花；首領打到整個畫面輕輕震
function fxBaseHit(m, blocked) {
  ensureFx();
  G.baseShake = 0.22;
  m.lungeT = 0.4;
  fxSparks(G.particles, PLAYER_X + 14, PLAYER_Y - 30, blocked ? 4 : 7, blocked ? ['#8ff4ff', '#fff'] : ['#ffd34d', '#ff7a2e', '#fff']);
  if (MONSTERS[m.type].boss) G.screenShake = 0.25;
}

// 直接扣血（詛咒會放大）；dot＝燒、毒這種持續傷害（不會擊退、不會再觸發屬性）
function damage(m, dmg, crit, src, dot = false, color = null) {
  if (m.hp <= 0) return;
  if (m.curseT > 0) dmg *= 1 + m.curseP;
  dmg = Math.max(1, Math.round(dmg));
  m.hp -= dmg;
  const def = MONSTERS[m.type];
  if (!dot) {
    m.flash = 0.16; m.shakeT = 0.18;
    const kb = def.boss ? 1.5 : Math.min(14, (dmg / m.maxHp) * 26); // 打得越痛退越多；小傷害幾乎不退（避免怪被一直推回去）
    m.x = Math.min(FIELD_W + 10, m.x + kb);
    m.attacking = false;
  }
  fxDamageText(m, dmg, crit && !dot, color || (src && ITEMS[src.id].kind === 'atk' ? DMG_COLOR[fxMainElem(wstats(src).elem)] : '#fff'));
  if (m.hp <= 0) kill(m, src);
}

// 武器打中一隻怪：算屬性（火、冰、毒、雷、詛咒），抗性只剩 1/4
function elemP(m, s, el) {
  const p = s.elem[el] || 0;
  return MONSTERS[m.type].resist === el ? p * ELEM_RULE.resist : p;
}
function hit(m, dmg, crit, w, s, noJump = false) {
  if (m.hp <= 0) return;
  const R = ELEM_RULE;
  if (s.elem.ice && (m.slowT > 0 || m.frozenT > 0)) dmg *= 1 + elemP(m, s, 'ice');
  // 雷：先找好要跳的怪（這隻可能被打死）
  const pb = s.elem.bolt || 0;
  const jumps = [];
  if (pb > 0 && !noJump) {
    const others = G.monsters.filter(o => o !== m && o.hp > 0 && Math.hypot(o.x - m.x, o.y - m.y) <= R.boltRange * s.area)
      .sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y));
    jumps.push(...others.slice(0, boltJumps(pb)));
  }
  damage(m, dmg, crit, w);
  let last = m;
  for (const j of jumps) {
    G.beams.push({ kind: 'zap', x1: last.x, y1: last.y - 10, x2: j.x, y2: j.y - 10, t: 0.24, max: 0.24 });
    m.zapT = 0.5; j.zapT = 0.5;
    last = j;
    damage(j, dmg * elemP(j, s, 'bolt'), false, w, true, ELEMS.bolt.color);
  }
  if (m.hp <= 0) return;
  const pf = elemP(m, s, 'fire');
  if (pf > 0) { m.burnDps = Math.max(m.burnT > 0 ? m.burnDps : 0, dmg * pf); m.burnT = R.burnTime; m.burnSrc = w; }
  if (s.elem.ice) {
    const res = MONSTERS[m.type].resist === 'ice';
    m.slowT = Math.max(m.slowT || 0, R.slowTime * (res ? R.resist : 1));
    if (!MONSTERS[m.type].boss && Math.random() < Math.min(R.freezeMax, elemP(m, s, 'ice') * R.freezePer)) m.frozenT = R.freezeTime;
  }
  const pp = elemP(m, s, 'poison');
  if (pp > 0) {
    m.poison = m.poison || [];
    m.poison.push({ dps: dmg * pp, t: R.poisonTime });
    if (m.poison.length > R.poisonStacks) { m.poison.sort((a, b) => b.dps - a.dps); m.poison.length = R.poisonStacks; }
    m.poisonSrc = w;
  }
  const pc = elemP(m, s, 'curse');
  if (pc > 0) { m.curseP = Math.max(m.curseT > 0 ? m.curseP : 0, pc); m.curseT = R.curseTime; }
}

function kill(m, src) {
  const def = MONSTERS[m.type];
  G.gold += def.gold;
  G.kills++;
  const sh = def.boss ? bossShards(G.wave) : (SHARDS[m.type] || 0);
  if (sh > 0) {
    G.runShards += sh; META.shards += sh;
    const os = !def.boss && G.texts.find(t => t.shardSum && t.t > 0.6);
    if (os) { os.val += sh; os.txt = `+${os.val}`; os.pop = 0.1; }
    else if (def.boss || G.texts.length < 30) G.texts.push({ x: m.x + 12, y: m.y - 18, txt: `+${sh}`, val: sh, shardSum: !def.boss, icon: 'ic_shard', emoji: '💎', color: '#9fe8ff', size: def.boss ? 20 : 13, t: 1 });
  }
  if (def.gold > 0) { // 金幣：短時間內打死很多隻，合成一個數字（不擋畫面）
    const og = G.texts.find(t => t.goldSum && t.t > 0.5);
    if (og) { og.val += def.gold; og.txt = `+${og.val}`; og.pop = 0.1; }
    else G.texts.push({ x: m.x, y: m.y - 4, txt: `+${def.gold}`, val: def.gold, goldSum: true, color: '#ffd34d', size: 14, t: 0.9, icon: 'ic_gold' });
  }
  // 散成沙（照預覽頁）：有圖就整隻一層一層變沙，太多同時死就用簡單的沙粒
  ensureFx();
  if (artImg(MONSTER_ART[m.type]) && G.corpses.length < 14) {
    const b = monsterBox(m);
    G.corpses.push({ type: m.type, x: b.x, top: b.top, bottom: b.bottom, dw: b.dw, dh: b.dh, y: m.y, t: CORPSE_T });
  }
  const n = def.boss ? 40 : (G.particles.length > 500 || G.corpses.length < 14 ? 4 : 14);
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: m.x + rand(-def.size, def.size), y: m.y + rand(-def.size * 1.2, def.size * 0.6),
      vx: rand(-60, 90), vy: rand(-140, -20), life: rand(0.7, 1.4),
      color: pick(['#e8c77d', '#d4a95a', '#f3dba0', '#b8893f']), floor: m.y + def.size + rand(0, 8),
    });
  }
  if (src && ITEMS[src.id].kind === 'atk') {
    const st = wstats(src);
    if (st.heal > 0 && G.life < G.maxLife) {
      G.healAcc += st.heal;
      const h = Math.floor(G.healAcc);
      if (h > 0) {
        G.healAcc -= h;
        G.life = Math.min(G.maxLife, G.life + h);
        G.texts.push({ x: PLAYER_X, y: PLAYER_Y - 70, txt: `+${h}`, icon: 'ic_life', emoji: '♥', color: '#7dffb0', size: 16, t: 0.9 });
      }
    }
    // 聖甲蟲：多拿金幣
    if (st.gold > 0) {
      G.goldAcc += st.gold;
      const g = Math.floor(G.goldAcc);
      if (g > 0) {
        G.goldAcc -= g; G.gold += g;
        const og = G.texts.find(t => t.goldSum && t.t > 0.5);
        if (og) { og.val += g; og.txt = `+${og.val}`; og.pop = 0.1; }
        else if (G.texts.length < 36) G.texts.push({ x: m.x + 10, y: m.y - 22, txt: `+${g}`, val: g, goldSum: true, icon: 'ic_gold', emoji: '🪲', color: '#ffd34d', size: 13, t: 0.9 });
      }
    }
  }
}

function fire(w) {
  const s = wstats(w);
  const d = ITEMS[w.id];
  const targets = aliveTargets(s.rangeX);
  if (!targets.length) return false;
  w.shotN = (w.shotN || 0) + 1;
  // 方尖碑：每第 5 發必定暴擊
  const ob = s.obMult > 0 && w.shotN % ITEMS.obelisk.every === 0;
  const crit = ob || Math.random() < s.crit;
  const dmg = s.dmg * (crit ? Math.max(s.critMult, ob ? s.obMult : 0) : 1);
  const t = targets[0];
  const mz = muzzle(w), fromY = mz.y;
  w.flash = 0.6;
  switch (w.id) {
    case 'drone': // 單體連射
      G.shots.push({ x: mz.x, y: fromY + rand(-2, 2), target: t, dmg, crit, src: w, st: s, spd: 620 });
      break;
    case 'frost': // 冰彈
      G.shots.push({ x: mz.x, y: fromY + rand(-2, 2), target: t, dmg, crit, src: w, st: s, spd: 520, kind: 'ice' });
      break;
    case 'swarm': { // 三架小無人機各追一隻
      for (let i = 0; i < d.count; i++) {
        const tg = targets[i % targets.length];
        G.shots.push({ x: mz.x - 4, y: fromY - 6 + i * 6, target: tg, dmg, crit, src: w, st: s, spd: 380, kind: 'mini', wob: rand(0, 6) });
      }
      break;
    }
    case 'dog': // 重咬（自帶火）
      G.beams.push({ kind: 'bite', x1: t.x, y1: t.y, x2: t.x, y2: t.y, t: 0.25, max: 0.25 });
      hit(t, dmg, crit, w, s);
      break;
    case 'laser': { // 貫穿整排
      const band = d.band * s.area;
      G.beams.push({ kind: 'laser', x1: mz.x, y1: t.y, y0: mz.y, x2: FIELD_W, y2: t.y, w: band, t: 0.2, max: 0.2 });
      for (const m of targets) if (Math.abs(m.y - t.y) <= band) hit(m, dmg, crit, w, s);
      break;
    }
    case 'tesla': { // 連鎖
      let last = { x: mz.x, y: fromY };
      const hitList = [t];
      let cur = t;
      while (hitList.length < s.chain) {
        let best = null, bd = 1e9;
        for (const m of targets) {
          if (hitList.includes(m)) continue;
          const dd = Math.hypot(m.x - cur.x, m.y - cur.y);
          if (dd < bd) { bd = dd; best = m; }
        }
        if (!best) break;
        hitList.push(best); cur = best;
      }
      for (const m of hitList) {
        G.beams.push({ kind: 'arc', x1: last.x, y1: last.y, x2: m.x, y2: m.y - 8, t: 0.24, max: 0.24 });
        m.zapT = 0.5;
        last = m;
        hit(m, dmg, crit, w, s);
      }
      break;
    }
    case 'mortar': // 範圍爆炸：砲彈飛過去落地才炸
      G.shells.push({ x0: mz.x, y0: fromY - 4, x1: t.x - 10, y1: t.y, f: 0, dmg, crit, src: w, st: s, r: s.radius });
      break;
    case 'sonic': { // 震一圈，前排往後推
      const r = (t.x - PLAYER_X) + d.reach * s.area;
      G.beams.push({ kind: 'ring', x1: mz.x, y1: mz.y, x2: 0, y2: 0, r: Math.max(20, r - (mz.x - PLAYER_X)), t: 0.45, max: 0.45 });
      for (const m of [...G.monsters]) {
        if (m.hp <= 0 || m.x - PLAYER_X > r) continue;
        hit(m, dmg, crit, w, s);
        const push = d.push * s.area * (MONSTERS[m.type].boss ? 0.15 : 1);
        m.x = Math.min(FIELD_W + 10, m.x + push);
        m.attacking = false;
      }
      break;
    }
    case 'drill': { // 鑽住同一隻越鑽越痛
      if (w.drillT === t) w.drillN++; else { w.drillT = t; w.drillN = 0; }
      const mul = Math.min(d.rampMax, 1 + d.ramp * w.drillN);
      G.beams.push({ kind: 'drill', x1: mz.x, y1: fromY, x2: t.x, y2: t.y, heat: mul / d.rampMax, t: 0.28, max: 0.28 });
      hit(t, dmg * mul, crit, w, s);
      break;
    }
    case 'sat': { // 全場一起扣血
      for (const m of [...G.monsters]) {
        if (m.hp <= 0 || m.x > FIELD_W + 4) continue;
        G.beams.push({ kind: 'sky', x1: m.x, y1: m.y, x2: m.x, y2: m.y, t: 0.5, max: 0.5 });
        hit(m, dmg, crit, w, s);
      }
      G.flashSky = 0.35;
      break;
    }
  }
  return true;
}

function update(dt) {
  G.time += dt;
  ensureFx();
  G.screenShake = Math.max(0, G.screenShake - dt); G.baseShake = Math.max(0, G.baseShake - dt);
  for (const f of G.wfx.values()) f.kick = Math.max(0, f.kick - dt * 6);
  for (const c of G.corpses) c.t -= dt;
  G.corpses = G.corpses.filter(c => c.t > 0);
  for (const p of G.puddles) p.t -= dt;
  G.puddles = G.puddles.filter(p => p.t > 0);
  for (const m of G.monsters) {
    if (m.lungeT > 0) m.lungeT -= dt;
    if (m.shakeT > 0) m.shakeT -= dt;
    if (m.zapT > 0) m.zapT -= dt;
    // 中毒：腳下留一灘毒液
    if (m.poison && m.poison.length && m.hp > 0) {
      m.puddleT = (m.puddleT || 0) - dt;
      if (m.puddleT <= 0 && G.puddles.length < 30) { m.puddleT = 0.6; G.puddles.push({ x: m.x + rand(-3, 3), y: m.y + MONSTERS[m.type].size * MONSTER_FIT[m.type].foot - 1, r: MONSTERS[m.type].size * rand(0.6, 0.9), t: 2.4 }); }
    }
  }
  for (const it of G.items) it.flash = Math.max(0, it.flash - dt * 2.5);
  G.hurt = Math.max(0, G.hurt - dt);
  G.shield = Math.max(0, (G.shield || 0) - dt);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }

  if (G.phase === 'fight') {
    // 出怪
    G.spawnT -= dt;
    if (G.queue.length && G.spawnT <= 0) {
      spawn(G.queue.shift());
      G.spawnT = spawnGap(G.wave) * rand(0.7, 1.3);
    }
    // 武器自動開火
    for (const w of G.items) {
      if (ITEMS[w.id].kind !== 'atk') continue;
      w.cd -= dt;
      if (w.cd <= 0) {
        if (fire(w)) w.cd = wstats(w).every;
        else w.cd = 0.1;
      }
    }
    // 怪物走路／打人：玩家門口一次只擠得下 GATE 隻，其他在後面排隊
    let attackers = G.monsters.filter(m => m.hp > 0 && m.attacking).length;
    for (const m of G.monsters) {
      if (m.hp <= 0) continue;
      const def = MONSTERS[m.type];
      m.flash = Math.max(0, m.flash - dt);
      if (m.burnT > 0) {
        m.burnT -= dt;
        m.burnTick = (m.burnTick || 0) + dt;
        if (m.burnTick >= 1) { m.burnTick -= 1; damage(m, m.burnDps, false, m.burnSrc, true, ELEMS.fire.color); if (m.hp <= 0) continue; }
      }
      if (m.poison && m.poison.length) {
        m.poisonTick = (m.poisonTick || 0) + dt;
        if (m.poisonTick >= 1) {
          m.poisonTick -= 1;
          damage(m, m.poison.reduce((a, p) => a + p.dps, 0), false, m.poisonSrc, true, ELEMS.poison.color);
          if (m.hp <= 0) continue;
        }
        for (const p of m.poison) p.t -= dt;
        m.poison = m.poison.filter(p => p.t > 0);
      }
      if (m.curseT > 0) m.curseT -= dt;
      if (m.slowT > 0) m.slowT -= dt;
      if (m.frozenT > 0) { m.frozenT -= dt; continue; } // 冰凍：不走也不打
      if (m.x < G.closestX) G.closestX = m.x;
      if (m.x > m.stopX) {
        if (m.attacking) attackers--;
        m.x -= m.spd * (m.slowT > 0 ? ELEM_RULE.slowMul : 1) * dt;
        m.attacking = false;
      } else if (!m.attacking && attackers >= GATE) {
        m.waiting = true; // 排隊等
      } else {
        if (!m.attacking) attackers++;
        m.attacking = true;
        m.waiting = false;
        m.hitT -= dt;
        if (m.hitT <= 0) {
          m.hitT = def.hit;
          m.x -= 6; // 撲上去
          const cap = Math.ceil(G.maxLife * SHIELD_SHARE);
          if (G.waveStartLife - G.life >= cap) {
            // 緊急護盾擋下
            G.shield = 0.4;
            fxBaseHit(m, true);
            if (G.texts.length < 40) G.texts.push({ x: PLAYER_X + rand(-8, 8), y: PLAYER_Y - 56, txt: '擋', color: '#8ff4ff', size: 16, t: 0.6 });
          } else {
            G.life -= m.atk;
            G.hurt = 0.25;
            fxBaseHit(m, false);
            G.texts.push({ x: PLAYER_X + rand(-8, 8), y: PLAYER_Y - 72, txt: `-${m.atk}`, color: '#ff4d6a', size: 20, t: 0.8, max: 0.8, pop: 0.12 });
            if (G.life <= 0) { lose(); return; }
          }
        }
      }
    }
    G.monsters = G.monsters.filter(m => m.hp > 0);
    if (!G.queue.length && !G.monsters.length) winWave();
  }

  // 子彈
  for (const s of G.shots) {
    const tx = s.target.x, ty = s.target.y;
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    const step = s.spd * dt;
    if (d <= step || s.target.hp <= 0) {
      s.done = true;
      if (s.target.hp > 0) hit(s.target, s.dmg, s.crit, s.src, s.st);
    } else { s.x += (dx / d) * step; s.y += (dy / d) * step + (s.kind === 'mini' ? Math.sin(G.time * 14 + s.wob) * 40 * dt : 0); }
  }
  G.shots = G.shots.filter(s => !s.done);
  for (const sh of G.shells) {
    sh.f += dt / 0.55;
    if (sh.f >= 1) {
      sh.done = true;
      const r = sh.r;
      G.beams.push({ kind: 'boom', x1: sh.x1, y1: sh.y1, x2: sh.x1, y2: sh.y1, r, t: 0.3, max: 0.3 });
      for (const m of [...G.monsters]) if (m.hp > 0 && Math.hypot(m.x - sh.x1, m.y - sh.y1) <= r) hit(m, sh.dmg, sh.crit, sh.src, sh.st);
    }
  }
  G.shells = G.shells.filter(s => !s.done);
  G.flashSky = Math.max(0, (G.flashSky || 0) - dt);
  for (const b of G.beams) b.t -= dt;
  G.beams = G.beams.filter(b => b.t > 0);
  for (const p of G.particles) {
    p.life -= dt;
    if (p.confetti) { p.vy = Math.min(p.vy + 90 * dt, 70); p.vx += Math.sin((p.life + p.x) * 6) * 60 * dt; }
    else p.vy += 420 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.8; }
  }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const t of G.texts) { t.t -= dt; t.y -= (t.crit ? 18 : 34) * dt; if (t.pop > 0) t.pop -= dt; }
  G.texts = G.texts.filter(t => t.t > 0);
}

function winWave() {
  if (SETTINGS.pressure) G.pressure = nextPressure(G.pressure, G.wave, Math.max(0, G.waveStartLife - G.life), G.closestX);
  else G.pressure = PRESSURE.start;
  if (isBossWave(G.wave)) META.bossBest = Math.max(META.bossBest, G.wave);
  const bonus = ECON.waveBonus(G.wave);
  G.gold += bonus;
  G.banner = { text: `過關 +${bonus}`, t: 1.6, gold: true };
  G.wave++;
  if (G.wave > META.best) {
    META.best = G.wave;
    if (!G.cheered && G.startBest > 0) { G.cheered = true; cheer(); }
  }
  saveMeta();
  G.rerolls = 0;
  G.shots = [];
  G.shells = [];
  rollShop();
  // 三選一
  const keys = Object.keys(REWARDS);
  const picks = [];
  while (picks.length < 3) { const k = pick(keys); if (!picks.includes(k)) picks.push(k); }
  G.picks = picks.map(k => (k === 'relic' ? { k, id: pickWeighted(BUF_IDS, G.wave), tier: relicTier(G.wave) } : { k }));
  G.phase = 'pick';
  showPick();
  renderUI();
}

function choosePick(i) {
  if (G.phase !== 'pick' || !G.picks || !G.picks[i]) return;
  const o = G.picks[i];
  if (o.k === 'relic') {
    const d = ITEMS[o.id];
    const spot = findSpot(o.id);
    const twin = G.items.find(x => x.id === o.id && x.tier === o.tier && x.tier < TIER_MAX);
    if (spot) { const it = makeItem(o.id, o.tier, spot.x, spot.y, spot.rot); it.flash = 1.5; G.items.push(it); G.selected = it.uid; }
    else if (twin) { twin.tier++; twin.flash = 1.5; toast(`直接合成！${d.name} ${tierTxt(twin.tier)}`); }
    else { const g = itemPrice(o.id, o.tier); G.gold += g; toast(`背包滿了，換成 ${g} 金`); }
  } else REWARDS[o.k].apply(G);
  G.picks = null;
  G.phase = 'shop';
  $('pickScreen').classList.add('hidden');
  renderUI();
}

function pickLabel(o) {
  if (o.k === 'relic') return tierTxt(o.tier);
  if (o.k === 'gold') return `+${rewardGold(G.wave)}`;
  return REWARDS[o.k].label.replace(/^[^+]*/, '');
}

function showPick() {
  const box = $('pickCards');
  box.innerHTML = '';
  G.picks.forEach((o, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pick-card';
    if (o.k === 'relic') {
      const d = ITEMS[o.id];
      const unit = Math.min(46, 92 / d.w, 92 / d.h);
      const cv = document.createElement('canvas');
      const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK);
      cv.width = d.w * unit * dpr; cv.height = d.h * unit * dpr;
      cv.style.width = `${d.w * unit}px`; cv.style.height = `${d.h * unit}px`;
      const cx = cv.getContext('2d');
      cx.scale(dpr, dpr);
      drawItem(cx, { id: o.id, tier: o.tier }, 0, 0, unit);
      b.appendChild(cv);
    } else {
      const ic = document.createElement('div');
      ic.className = 'pick-icon';
      if (REWARDS[o.k].art) ic.innerHTML = iconHTML(REWARDS[o.k].art, REWARDS[o.k].icon); else ic.textContent = REWARDS[o.k].icon;
      b.appendChild(ic);
    }
    const lb = document.createElement('div');
    lb.className = 'pick-label';
    lb.textContent = pickLabel(o);
    b.appendChild(lb);
    b.addEventListener('click', () => choosePick(i));
    box.appendChild(b);
  });
  $('pickScreen').classList.remove('hidden');
}

// 破紀錄：戰場上噴彩色紙片＋大字
function cheer() {
  G.banner = { text: '新紀錄！', t: 2.2, gold: true };
  const cols = ['#ffd34d', '#ff3dd8', '#45e6ff', '#7dffb0', '#ff4d6a', '#fff'];
  for (let i = 0; i < 90; i++) {
    G.particles.push({ x: rand(20, FIELD_W - 20), y: rand(-40, 10), vx: rand(-40, 40), vy: rand(-60, 60), life: rand(1.6, 2.6), color: pick(cols), floor: FIELD_H - rand(4, 30), confetti: true });
  }
}

function lose() {
  clearSave();
  G.phase = 'lost';
  G.life = 0;
  META.best = Math.max(META.best, G.wave);
  META.runs++;
  saveMeta();
  const record = G.wave > G.startBest && G.startBest > 0;
  $('loseSub').textContent = `撐到第 ${G.wave} 波`;
  $('loseShards').textContent = `+${G.runShards}`;
  $('loseRecord').classList.toggle('hidden', !record);
  $('loseScreen').classList.remove('hidden');
  hideTip();
  renderUI();
}

/* ---------------- 畫戰場 ---------------- */
let bgCache = { key: '', cv: null };
function fieldBg(bg, k) {
  const key = bg.src + '|' + k;
  if (bgCache.key === key) return bgCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(FIELD_W * k); cv.height = Math.round(FIELD_H * k);
  const c = cv.getContext('2d'); c.scale(k, k);
  // 正式背景：整張蓋滿，地板那條線對到 y≈118（下面三分之一是地面，怪走在地上）；調暗讓怪和子彈顯眼
  const kk = FIELD_W / bg.naturalWidth, dh = bg.naturalHeight * kk;
  c.drawImage(bg, 0, 118 - 0.645 * dh, FIELD_W, dh);
  c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,.35)'; c.fillRect(0, 0, FIELD_W, FIELD_H); c.restore(); // 顏色淡一點，金色的怪才不會跟金色牆混在一起
  c.fillStyle = `rgba(6,4,10,${BG_DIM})`; c.fillRect(0, 0, FIELD_W, FIELD_H);
  const fade = c.createLinearGradient(0, 0, 0, 60);
  fade.addColorStop(0, 'rgba(6,4,10,.35)'); fade.addColorStop(1, 'rgba(6,4,10,0)');
  c.fillStyle = fade; c.fillRect(0, 0, FIELD_W, 60);
  bgCache = { key, cv };
  return cv;
}
function drawField() {
  const c = fctx;
  ensureFx();
  c.clearRect(0, 0, FIELD_W, FIELD_H);
  c.save();
  if (G.screenShake > 0) { const k = G.screenShake / 0.25; c.translate(rand(-2.2, 2.2) * k, rand(-1.6, 1.6) * k); } // 首領打到基地：畫面輕輕震
  const bg = artImg(bgForWave(G.wave)) || artImg('bg1');
  if (bg) c.drawImage(fieldBg(bg, c.getTransform().a), 0, 0, FIELD_W, FIELD_H); // 背景先調暗、調淡畫好一張存起來（每一格不用重算，手機比較順）
  if (!bg) {
  // 夜空
  const sky = c.createLinearGradient(0, 0, 0, 115);
  sky.addColorStop(0, '#1a1030'); sky.addColorStop(1, '#4a2a3a');
  c.fillStyle = sky; c.fillRect(0, 0, FIELD_W, 115);
  // 月亮
  c.fillStyle = '#f6e7b5'; c.beginPath(); c.arc(282, 36, 14, 0, Math.PI * 2); c.fill();
  // 金字塔
  c.fillStyle = '#2b1c2a';
  for (const [x, w, h] of [[250, 120, 66], [330, 90, 46], [170, 70, 34]]) {
    c.beginPath(); c.moveTo(x - w / 2, 115); c.lineTo(x, 115 - h); c.lineTo(x + w / 2, 115); c.fill();
  }
  // 沙地
  const sand = c.createLinearGradient(0, 115, 0, FIELD_H);
  sand.addColorStop(0, '#7a5530'); sand.addColorStop(1, '#4a321c');
  c.fillStyle = sand; c.fillRect(0, 115, FIELD_W, FIELD_H - 115);
  }
  // 防線
  c.strokeStyle = 'rgba(108,199,255,.35)'; c.setLineDash([6, 6]); c.lineWidth = 2;
  c.beginPath(); c.moveTo(STOP_X, 120); c.lineTo(STOP_X, FIELD_H - 4); c.stroke(); c.setLineDash([]);

  fxDrawPuddles(c, G.puddles, FX.STATUS_STYLE.poison);
  drawPlayer(c, PLAYER_X + Math.sin(G.time * 70) * 3 * (G.baseShake / 0.22), PLAYER_Y, G.time, G.hurt);
  if (artImg('base')) fxBaseBar(c, PLAYER_X, PLAYER_Y + 24 - 84 - 10, G.life, G.maxLife, G.time);
  // 緊急護盾（這一波已經扣到上限）
  if (G.phase === 'fight' && G.waveStartLife - G.life >= Math.ceil(G.maxLife * SHIELD_SHARE)) {
    c.save();
    c.globalAlpha = 0.35 + 0.25 * Math.sin(G.time * 6) + (G.shield || 0);
    c.strokeStyle = '#8ff4ff'; c.lineWidth = 4; c.shadowColor = '#45e6ff'; c.shadowBlur = 16;
    c.fillStyle = 'rgba(69,230,255,.12)';
    c.beginPath(); c.arc(PLAYER_X + 4, PLAYER_Y - 14, 50, 0, Math.PI * 2); c.fill(); c.stroke();
    c.restore();
  }
  if (G.flashSky > 0) { c.fillStyle = `rgba(200,240,255,${G.flashSky})`; c.fillRect(0, 0, FIELD_W, FIELD_H); }
  // 戰場上的武器：飛的在上面；地上的和怪、變沙的屍體一起照腳的高低排（前面的蓋後面的）
  const spots = weaponSpots();
  for (const uid of [...G.wfx.keys()]) if (!spots.has(uid)) G.wfx.delete(uid);
  for (const [uid] of spots) if (!G.wfx.has(uid)) G.wfx.set(uid, { born: G.wfxReady ? G.time : -9, kick: 0 });
  G.wfxReady = true;
  const ents = [];
  for (const p of spots.values()) {
    if (!artImg(ITEM_ART[p.it.id])) continue;
    if (p.fly) fxDrawWeapon(c, p, G.time, G.wfx.get(p.it.uid).born, G.wfx.get(p.it.uid).kick);
    else ents.push({ y: p.y, w: p });
  }
  for (const m of G.monsters) { const d = MONSTERS[m.type]; ents.push({ y: m.y + d.size * (MONSTER_FIT[m.type] ? MONSTER_FIT[m.type].foot : 1), m }); }
  for (const cp of G.corpses) ents.push({ y: cp.bottom, cp });
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) {
    if (e.m) { e.m.statusList = null; drawMonster(c, e.m, G.time); }
    else if (e.w) fxDrawWeapon(c, e.w, G.time, G.wfx.get(e.w.it.uid).born, G.wfx.get(e.w.it.uid).kick);
    else fxDrawCorpse(c, e.cp);
  }

  // 光束、電弧
  for (const b of G.beams) {
    const a = b.t / b.max;
    c.save();
    c.globalAlpha = a;
    if (b.kind === 'laser') {
      c.strokeStyle = '#7ff6ff'; c.lineWidth = (4 + 10 * a) * Math.min(2, (b.w || 26) / 26); c.shadowColor = '#18c6d6'; c.shadowBlur = 14;
      c.beginPath(); if (b.y0 != null) { c.moveTo(b.x1, b.y0); c.lineTo(b.x1 + 24, b.y1); } else c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    } else if (b.kind === 'bite') {
      c.strokeStyle = '#ff9a3c'; c.lineWidth = 3; c.shadowColor = '#ff6a00'; c.shadowBlur = 10;
      for (let i = -1; i <= 1; i++) {
        c.beginPath(); c.moveTo(b.x1 - 12 + i * 6, b.y1 - 14); c.lineTo(b.x1 + 6 + i * 6, b.y1 + 12); c.stroke();
      }
    } else if (b.kind === 'boom') {
      const rr = b.r * (1.2 - a * 0.5);
      c.fillStyle = `rgba(255,170,60,${0.45 * a})`;
      c.beginPath(); c.arc(b.x1, b.y1, rr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffe08a'; c.lineWidth = 3; c.stroke();
    } else if (b.kind === 'ring') { // 聲波
      const rr = b.r * (1.05 - a * 0.6);
      c.strokeStyle = '#9ff6ff'; c.lineWidth = 3 + 5 * a; c.shadowColor = '#45e6ff'; c.shadowBlur = 12;
      c.beginPath(); c.arc(b.x1, b.y1, rr, -1.1, 1.1); c.stroke();
      c.beginPath(); c.arc(b.x1, b.y1, rr * 0.8, -1.0, 1.0); c.stroke();
    } else if (b.kind === 'drill') { // 電漿鑽：越鑽越紅
      const col = b.heat > 0.6 ? '#ff5ad1' : '#8fb4ff';
      c.strokeStyle = col; c.lineWidth = 3 + 4 * b.heat; c.shadowColor = col; c.shadowBlur = 12;
      c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x2, b.y2, 4 + 5 * b.heat, 0, Math.PI * 2); c.fill();
    } else if (b.kind === 'sky') { // 天上打下來的光
      const grd = c.createLinearGradient(0, 0, 0, b.y1);
      grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(180,240,255,.95)');
      c.fillStyle = grd; c.fillRect(b.x1 - 7 * a, 0, 14 * a, b.y1 + 6);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x1, b.y1, 10 * a, 0, Math.PI * 2); c.fill();
    } else if (b.kind === 'zap') { // 雷屬性電跳（黃色）：白芯＋黃光，看得清楚
      fxDrawArc(c, b.x1, b.y1, b.x2, b.y2, 1, ELEMS.bolt.color);
    } else { // 特斯拉電弧（紫）
      fxDrawArc(c, b.x1, b.y1, b.x2, b.y2, 1, '#b9a6ff');
    }
    c.restore();
  }
  // 無人機子彈
  for (const s of G.shots) {
    if (s.kind === 'mini') { // 小無人機
      c.fillStyle = '#7fc8ff'; c.beginPath(); c.moveTo(s.x + 6, s.y); c.lineTo(s.x - 4, s.y - 4); c.lineTo(s.x - 4, s.y + 4); c.closePath(); c.fill();
    } else if (s.kind === 'ice') {
      c.fillStyle = ELEMS.ice.color; c.shadowColor = '#bff'; c.shadowBlur = 8;
      c.beginPath(); c.arc(s.x, s.y, 4.5, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
    } else { c.fillStyle = '#bfe6ff'; c.beginPath(); c.arc(s.x, s.y, 3.5, 0, Math.PI * 2); c.fill(); }
  }
  c.fillStyle = '#2b2b2b';
  for (const sh of G.shells) {
    const x = sh.x0 + (sh.x1 - sh.x0) * sh.f;
    const y = sh.y0 + (sh.y1 - sh.y0) * sh.f - Math.sin(sh.f * Math.PI) * 90;
    c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ffd34d'; c.lineWidth = 1.5; c.stroke();
  }
  // 沙粒
  for (const p of G.particles) {
    c.globalAlpha = Math.min(1, p.life * 1.5);
    c.fillStyle = p.color;
    if (p.confetti) c.fillRect(p.x, p.y, 6, 4); else c.fillRect(p.x, p.y, 3, 3);
  }
  c.globalAlpha = 1;
  // 數字
  c.textAlign = 'center';
  for (const t of G.texts) {
    c.globalAlpha = Math.min(1, t.t * 2);
    c.font = `900 ${t.size}px -apple-system, sans-serif`;
    if (t.crit) { fxCritText(c, FX.CRIT_STYLE, t.txt, t.x, t.y, t.max - t.t, t.size); continue; } // 暴擊：金色大字（樣式在 js/fx.js 的 CRIT_STYLE）
    if (t.pop > 0) c.font = `900 ${t.size * (1 + t.pop * 3)}px -apple-system, sans-serif`; // 合併／基地扣血：跳一下
    const ic = t.icon ? artImg(t.icon) : null;
    const txt = t.icon && !ic && t.emoji ? t.txt + t.emoji : t.txt;
    const tx = ic ? t.x - t.size * 0.45 : t.x;
    c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.8)';
    c.strokeText(txt, tx, t.y); c.fillStyle = t.color; c.fillText(txt, tx, t.y);
    if (ic) { // 碎片、金幣、生命：數字後面放小圖
      const ih = t.size * 1.05, iw = ih * ic.naturalWidth / ic.naturalHeight;
      c.drawImage(ic, tx + c.measureText(txt).width / 2 + 1, t.y - ih * 0.82, iw, ih);
    }
  }
  c.globalAlpha = 1;
  // 大字
  const bannerText = G.banner ? G.banner.text : (G.phase === 'shop' ? `第 ${G.wave} 波` : null);
  if (bannerText) {
    c.save();
    c.globalAlpha = G.banner ? Math.min(1, G.banner.t * 2) : 0.35;
    c.font = '900 34px -apple-system, sans-serif';
    c.lineWidth = 6; c.strokeStyle = '#000';
    c.strokeText(bannerText, FIELD_W / 2 + 20, 70);
    c.fillStyle = G.banner && G.banner.boss ? '#ff4d6a' : G.banner && G.banner.gold ? '#ffd34d' : '#fff';
    c.fillText(bannerText, FIELD_W / 2 + 20, 70);
    c.restore();
  }
  c.restore();
}

/* ---------------- 畫背包 ---------------- */
let drag = null; // { it, offX, offY, px, py, moved, sx, sy }

function gridOrigin() {
  const { cols, rows } = packSize();
  return { gx: Math.round((PACK_W - cols * CELL) / 2), gy: Math.round((PACK_H - rows * CELL) / 2) };
}

function drawLock(c, cx, cy, r, alpha) {
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = '#c9b98f'; c.lineWidth = Math.max(2, r * 0.28);
  c.beginPath(); c.arc(cx, cy - r * 0.35, r * 0.55, Math.PI, 0); c.stroke();
  roundRect(c, cx - r * 0.85, cy - r * 0.35, r * 1.7, r * 1.25, r * 0.25);
  c.fillStyle = '#c9b98f'; c.fill();
  c.fillStyle = '#100d16'; c.beginPath(); c.arc(cx, cy + r * 0.2, r * 0.2, 0, Math.PI * 2); c.fill();
  c.restore();
}

function drawPack() {
  const c = pctx;
  c.clearRect(0, 0, PACK_W, PACK_H);
  const { cols, rows } = packSize();
  const { gx, gy } = gridOrigin();
  // 外框
  roundRect(c, gx - 8, gy - 8, cols * CELL + 16, rows * CELL + 16, 14);
  c.fillStyle = '#0d0b14'; c.fill();
  c.strokeStyle = '#3b3350'; c.lineWidth = 2; c.stroke();
  // 格子：開了的是空格；鎖著的畫鎖頭，能解鎖的（貼著已開格子）標價錢
  const price = unlockCost();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = gx + x * CELL, py = gy + y * CELL;
    if (isOpen(x, y)) {
      roundRect(c, px + 3, py + 3, CELL - 6, CELL - 6, 7);
      c.fillStyle = '#1d1828'; c.fill();
      continue;
    }
    const can = G.phase === 'shop' && canUnlock(x, y);
    const sel = G.lockSel && G.lockSel.x === x && G.lockSel.y === y;
    const lockIm = artImg('cell_locked');
    if (lockIm) { // A36 背包上鎖格
      c.save(); c.globalAlpha = sel ? 1 : can ? 0.85 : 0.4;
      c.drawImage(lockIm, px + 1.5, py + 1.5, CELL - 3, CELL - 3); c.restore();
      if (can) { roundRect(c, px + 2, py + 2, CELL - 4, CELL - 4, 7); c.strokeStyle = sel ? '#ffd34d' : 'rgba(255,211,77,.45)'; c.lineWidth = sel ? 2.5 : 1.5; c.setLineDash(sel ? [] : [4, 3]); c.stroke(); c.setLineDash([]); }
    } else {
    roundRect(c, px + 3, py + 3, CELL - 6, CELL - 6, 7);
    c.fillStyle = sel ? '#3a3020' : can ? '#17131f' : '#100d16'; c.fill();
    if (can) { c.strokeStyle = sel ? '#ffd34d' : 'rgba(255,211,77,.35)'; c.lineWidth = sel ? 2.5 : 1.5; c.setLineDash(sel ? [] : [4, 3]); c.stroke(); c.setLineDash([]); }
    drawLock(c, px + CELL / 2, py + CELL / 2 - (can ? 5 : 0), CELL * 0.26, can ? 0.75 : 0.3);
    }
    if (can) {
      c.font = `800 ${Math.round(CELL * 0.27)}px sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(price, px + CELL / 2, py + CELL * 0.8);
      c.fillStyle = G.gold >= price ? '#ffd34d' : '#ff6b6b';
      c.fillText(price, px + CELL / 2, py + CELL * 0.8);
    }
  }
  if (G.unlockFx) {
    const f = G.unlockFx;
    roundRect(c, gx + f.x * CELL + 1, gy + f.y * CELL + 1, CELL - 2, CELL - 2, 8);
    c.strokeStyle = `rgba(255,211,77,${f.t / 0.6})`; c.lineWidth = 4; c.stroke();
    f.t -= 1 / 60; if (f.t <= 0) G.unlockFx = null;
  }
  // 放置預覽
  if (drag && drag.moved) {
    const tgt = dropTarget();
    if (tgt.merge) {
      c.fillStyle = 'rgba(255,92,240,.35)';
      for (const [x, y] of cellsOf(tgt.merge)) c.fillRect(gx + x * CELL + 2, gy + y * CELL + 2, CELL - 4, CELL - 4);
    } else {
      const ok = canPlace(tgt.x, tgt.y, drag.it.cells, drag.it.uid);
      c.fillStyle = ok ? 'rgba(61,255,140,.28)' : 'rgba(255,77,106,.28)';
      for (const [x, y] of cellsOf(drag.it, tgt.x, tgt.y)) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        c.fillRect(gx + x * CELL + 2, gy + y * CELL + 2, CELL - 4, CELL - 4);
      }
    }
  }
  // 道具
  const lk = drag && drag.moved ? [] : links();
  const linked = new Set();
  for (const [b, a] of lk) { linked.add(a.uid); linked.add(b.uid); }
  for (const it of G.items) {
    if (drag && drag.moved && drag.it === it) continue;
    drawItem(c, it, gx + it.x * CELL, gy + it.y * CELL, CELL, {
      selected: G.selected === it.uid,
      flash: it.flash > 0 ? Math.min(0.6, it.flash) : 0,
      glow: linked.has(it.uid) ? (ITEMS[it.id].kind === 'buf' ? '#ffe680' : '#8ff4ff') : null,
    });
  }
  // 發光連線（加強 → 武器）
  const pulse = 0.55 + 0.45 * Math.sin(G.time * 5);
  for (const [b, a] of lk) {
    // 找出貼在一起的那一對格子，在交界處畫一段發光的連線
    let pair = null;
    for (const [x1, y1] of cellsOf(b)) {
      for (const [x2, y2] of cellsOf(a)) if (Math.abs(x1 - x2) + Math.abs(y1 - y2) === 1) { pair = [x1, y1, x2, y2]; break; }
      if (pair) break;
    }
    const [x1, y1, x2, y2] = pair;
    const bx = gx + (x1 + 0.5) * CELL, by = gy + (y1 + 0.5) * CELL;
    const ax = gx + (x2 + 0.5) * CELL, ay = gy + (y2 + 0.5) * CELL;
    const sx = bx + (ax - bx) * 0.25, sy = by + (ay - by) * 0.25;
    const ex = bx + (ax - bx) * 0.75, ey = by + (ay - by) * 0.75;
    c.save();
    c.shadowColor = '#ffd34d'; c.shadowBlur = 16;
    c.lineCap = 'round';
    c.strokeStyle = `rgba(255,220,90,${0.6 + 0.4 * pulse})`;
    c.lineWidth = 9;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
    // 從加強道具流向武器的光點
    const f = (G.time * 1.5) % 1;
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(sx + (ex - sx) * f, sy + (ey - sy) * f, 4.5, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  // 拖曳中的道具
  if (drag && drag.moved) {
    drawItem(c, drag.it, drag.px - drag.offX, drag.py - drag.offY, CELL, { alpha: 0.85, glow: '#fff' });
  }
}

function packLocal(ev) {
  const r = packCanvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (PACK_W / r.width), y: (ev.clientY - r.top) * (PACK_H / r.height) };
}

function dropTarget() {
  const { gx, gy } = gridOrigin();
  const x = Math.round((drag.px - drag.offX - gx) / CELL);
  const y = Math.round((drag.py - drag.offY - gy) / CELL);
  const under = itemAt(Math.floor((drag.px - gx) / CELL), Math.floor((drag.py - gy) / CELL));
  if (under && under !== drag.it && under.id === drag.it.id && under.tier === drag.it.tier && under.tier < TIER_MAX) {
    return { x, y, merge: under };
  }
  return { x, y };
}

// 兩指旋轉：兩根手指放在背包上轉動，超過約 40 度就把道具轉 90 度
const packPtrs = new Map();
let twist = null; // { it, a0 }
function ptrAngle() {
  const [a, b] = [...packPtrs.values()];
  return Math.atan2(b.y - a.y, b.x - a.x);
}
packCanvas.addEventListener('pointerdown', ev => {
  if (G.paused || G.phase === 'lost') return;
  packPtrs.set(ev.pointerId, packLocal(ev));
  try { packCanvas.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ }
  if (packPtrs.size === 2) {
    if (G.phase !== 'shop') return;
    const [a, b] = [...packPtrs.values()];
    const { gx, gy } = gridOrigin();
    const it = (drag && drag.it) || itemAt(Math.floor(((a.x + b.x) / 2 - gx) / CELL), Math.floor(((a.y + b.y) / 2 - gy) / CELL)) ||
      itemAt(Math.floor((a.x - gx) / CELL), Math.floor((a.y - gy) / CELL)) || selectedItem();
    drag = null;
    twist = it ? { it, a0: ptrAngle() } : null;
    if (it) { G.selected = it.uid; hideTip(); }
    return;
  }
  if (packPtrs.size > 2) return;
  const p = packLocal(ev);
  const { gx, gy } = gridOrigin();
  const cx = Math.floor((p.x - gx) / CELL), cy = Math.floor((p.y - gy) / CELL);
  const it = itemAt(cx, cy);
  if (!it) {
    G.selected = null;
    if (G.phase === 'shop' && inGrid(cx, cy) && !isOpen(cx, cy)) showLockTip(cx, cy);
    else { G.lockSel = null; hideTip(); }
    renderUI();
    return;
  }
  G.lockSel = null;
  drag = { it, offX: p.x - (gx + it.x * CELL), offY: p.y - (gy + it.y * CELL), px: p.x, py: p.y, sx: p.x, sy: p.y, moved: false };
});
packCanvas.addEventListener('pointermove', ev => {
  if (packPtrs.has(ev.pointerId)) packPtrs.set(ev.pointerId, packLocal(ev));
  if (twist && packPtrs.size === 2) {
    let d = ptrAngle() - twist.a0;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) > 0.7) { rotateItem(twist.it); twist.a0 = ptrAngle(); }
    return;
  }
  if (!drag) return;
  const p = packLocal(ev);
  drag.px = p.x; drag.py = p.y;
  if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 8 && G.phase === 'shop') {
    drag.moved = true;
    hideTip();
  }
});
function endPackDrag() {
  if (!drag) return;
  const d = drag;
  if (d.moved) {
    const tgt = dropTarget();
    drag = null;
    if (tgt.merge) tryMerge(d.it, tgt.merge);
    else if (canPlace(tgt.x, tgt.y, d.it.cells, d.it.uid)) { d.it.x = tgt.x; d.it.y = tgt.y; G.selected = d.it.uid; }
    else if (tgt.x !== d.it.x || tgt.y !== d.it.y) toast('放不下');
  } else {
    drag = null;
    G.selected = d.it.uid;
    G.shopSel = -1;
    showItemTip(d.it);
  }
  renderUI();
}
packCanvas.addEventListener('pointerup', ev => {
  packPtrs.delete(ev.pointerId);
  if (twist) { if (packPtrs.size === 0) twist = null; drag = null; return; }
  endPackDrag();
});
packCanvas.addEventListener('pointercancel', ev => { packPtrs.delete(ev.pointerId); drag = null; if (!packPtrs.size) twist = null; });

/* ---------------- 說明小框 ---------------- */
const tipEl = $('tip');
function pct(v) { return `${Math.round(v * 100)}%`; }
function tierTxt(t) { return ['一', '二', '三', '四', '五'][t - 1] + '階'; }

function elemTxt(elem) {
  const out = [];
  for (const [el, p] of Object.entries(elem || {})) out.push(`<span style="color:${ELEMS[el].color}">${ELEMS[el].name}${Math.round(p * 100)}</span>`);
  return out.join(' ');
}
function itemTipHTML(id, tier, it) {
  const d = ITEMS[id];
  let h = `<b class="${d.kind === 'atk' ? 'k-atk' : 'k-buf'}">${d.name}</b> ${tierTxt(tier)}　${shapeName(id)}　${d.cells.length}格<br>`;
  if (d.kind === 'atk') {
    const s = it ? weaponStats(it) : { dmg: d.dmg[tier - 1], every: d.every, chain: d.chain ? d.chain[tier - 1] : 1, crit: 0, heal: 0, dmgUp: 0, rateUp: 0, gold: 0, areaUp: 0, obMult: 0, elem: Object.assign({}, d.elem) };
    h += `<span style="opacity:.8">${d.range === 'melee' ? '近戰' : '遠程'}・${d.area === 'area' ? '範圍' : '單體'}</span>　${d.style}：每 ${s.every.toFixed(2)} 秒打 ${Math.round(s.dmg)}`;
    if (d.chain) h += `，連 ${s.chain} 隻`;
    if (d.count) h += ` ×${d.count} 架`;
    h += `<br>${d.note}`;
    const extra = [];
    if (s.dmgUp) extra.push(`傷害+${pct(s.dmgUp)}`);
    if (s.rateUp) extra.push(`攻速+${pct(s.rateUp)}`);
    if (s.crit) extra.push(`暴擊${pct(s.crit)}`);
    if (s.obMult) extra.push(`每5發必暴擊×${s.obMult}`);
    if (s.heal) extra.push(`殺怪回${s.heal}血`);
    if (s.gold) extra.push(`殺怪多${s.gold}金`);
    if (s.areaUp) extra.push(`射程範圍+${pct(s.areaUp)}`);
    if (extra.length) h += `<br><span class="k-buf">加成：${extra.join('、')}</span>`;
    if (Object.keys(s.elem).length) h += `<br>屬性：${elemTxt(s.elem)}`;
  } else {
    const v = d.val[tier - 1];
    const cm = d.critMult ? d.critMult[tier - 1] : CRIT_MULT;
    const map = {
      sun: `傷害 +${pct(v)}`, jar: `攻速 +${pct(v)}`, eye: `暴擊率 +${pct(v)}，暴擊 ×${cm}`, ankh: `殺一隻回 ${v} 血`,
      beetle: `殺一隻多 ${v} 金`, mask: `射程、範圍 +${pct(v)}`, papyrus: `攻速 +${pct(v)}，傷害 −${pct(d.dmgDown)}`, obelisk: `每第 5 發必暴擊，暴擊 ×${v}`,
    };
    h += `${d.note}<br>貼著的武器：${d.elemOf ? `帶<span style="color:${ELEMS[d.elemOf].color}">${ELEMS[d.elemOf].name}</span>，強度 +${Math.round(v * 100)}` : map[id]}`;
  }
  return h;
}

function placeTip(stageX, stageY, below) {
  tipEl.classList.remove('hidden');
  const w = tipEl.offsetWidth, hgt = tipEl.offsetHeight;
  let x = Math.max(6, Math.min(STAGE_W - w - 6, stageX - w / 2));
  let y = below ? stageY + 8 : stageY - hgt - 8;
  if (y < 4) y = stageY + 8;
  if (y + hgt > STAGE_H - 4) y = STAGE_H - hgt - 4;
  tipEl.style.left = `${x}px`; tipEl.style.top = `${y}px`;
}

function toStage(clientX, clientY) {
  const r = stageEl.getBoundingClientRect();
  return { x: (clientX - r.left) / stageK, y: (clientY - r.top) / stageK };
}

function showItemTip(it) {
  tipEl.innerHTML = `${itemTipHTML(it.id, it.tier, it)}<br><span style="opacity:.7">出售拿回 ${sellPrice(it.id, it.tier)} 金</span>`;
  const r = packCanvas.getBoundingClientRect();
  const { gx, gy } = gridOrigin();
  const sx = r.width / PACK_W;
  const cx = r.left + (gx + (it.x + it.w / 2) * CELL) * sx;
  const top = r.top + (gy + it.y * CELL) * sx;
  const p = toStage(cx, top);
  placeTip(p.x, p.y, false);
}

function showShopTip(i, cardEl) {
  const o = G.shop[i];
  if (!o) return;
  const cost = itemPrice(o.id, o.tier);
  tipEl.innerHTML = `${itemTipHTML(o.id, o.tier, null)}<button type="button" id="tipBuy" class="go" ${G.gold < cost ? 'disabled' : ''}>${G.gold < cost ? '金幣不夠' : `買　${cost} 金`}</button>`;
  const r = cardEl.getBoundingClientRect();
  const p = toStage(r.left + r.width / 2, r.top);
  placeTip(p.x, p.y, false);
  $('tipBuy').addEventListener('click', () => buy(i));
}

// 點鎖著的格子：跳出「解鎖」按鈕（避免一碰就花錢）
function showLockTip(x, y) {
  G.lockSel = { x, y };
  const r = packCanvas.getBoundingClientRect();
  const { gx, gy } = gridOrigin();
  const sx = r.width / PACK_W;
  const p = toStage(r.left + (gx + (x + 0.5) * CELL) * sx, r.top + (gy + y * CELL) * sx);
  if (!canUnlock(x, y)) {
    tipEl.innerHTML = `${iconHTML('ic_lock', '🔒')} 要貼著已開的格子才能開`;
  } else {
    const c = unlockCost();
    tipEl.innerHTML = `${iconHTML('ic_lock', '🔒')} <button type="button" id="tipUnlock" class="go" ${G.gold < c ? 'disabled' : ''}>${G.gold < c ? '金幣不夠' : `解鎖　${c} 金`}</button>`;
    $('tipUnlock').addEventListener('click', () => { G.lockSel = null; unlock(x, y); });
  }
  placeTip(p.x, p.y, false);
}

function hideTip() { tipEl.classList.add('hidden'); if (G) G.lockSel = null; }

let toastTimer = 0;
// 小圖示（HTML 用）：圖載不到就顯示原本的符號
function iconHTML(name, alt) { return `<img class="ic" src="img/${name}.png?v=${ART_V}" alt="${alt || ''}">`; }
function toast(msg) {
  const t = $('toast');
  t.innerHTML = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 1300);
}

/* ---------------- 介面 ---------------- */
let lastSlots = -1;
function renderUI() {
  $('sWave').textContent = `第${G.wave}波`;
  $('sLife').textContent = Math.max(0, G.life);
  $('sGold').textContent = G.gold;
  $('sShards').textContent = G.runShards;
  document.body.classList.toggle('fighting', G.phase !== 'shop');
  const sel = selectedItem();
  $('btnRotate').disabled = !sel || G.phase !== 'shop';
  $('btnSell').disabled = !sel || G.phase !== 'shop';
  $('btnMerge').disabled = G.phase !== 'shop' || !G.items.some(a => a.tier < TIER_MAX && G.items.some(b => b !== a && b.id === a.id && b.tier === a.tier));
  $('btnSpeed').textContent = `▶${speedMul}倍`;
  $('btnSpeed').classList.toggle('on', speedMul > 1);
  $('btnGo').disabled = G.phase !== 'shop';
  $('btnGo').textContent = G.phase === 'fight' ? '戰鬥中' : '開戰';
  const rc = rerollPrice();
  $('rerollCost').textContent = rc;
  $('btnReroll').disabled = G.gold < rc;
  // 商店格數變了（永久升級），通知排版重排卡片
  if (lastSlots !== G.slots) { lastSlots = G.slots; if (window.PHK_LAYOUT) PHK_LAYOUT.apply(); }
  // 商店卡片：每張是一個獨立零件
  for (let i = 0; i < 5; i++) {
    const card = $(`card${i}`);
    const shield = card.querySelector('.layout-shield');
    card.innerHTML = '';
    if (shield) card.appendChild(shield);
    card.className = 'part card shop-part';
    if (i >= G.slots) { card.classList.add('hidden'); continue; }
    const o = G.shop[i];
    if (!o) { card.classList.add('empty'); continue; }
    card.classList.add(ITEMS[o.id].kind === 'atk' ? 'k-atk' : 'k-buf');
    // 背包滿了但有同名同階的：標「合」
    if (!findSpot(o.id) && G.items.some(x => x.id === o.id && x.tier === o.tier && x.tier < TIER_MAX)) card.classList.add('can-merge');
    const cost = itemPrice(o.id, o.tier);
    if (G.gold < cost) card.classList.add('poor');
    if (G.shopSel === i) card.classList.add('sel');
    const d = ITEMS[o.id];
    const cwMax = (parseFloat(card.style.width) || 110) - 12;
    const unit = Math.min(34, cwMax / d.w, 70 / d.h);
    const cw = d.w * unit, ch = d.h * unit;
    const cv = document.createElement('canvas');
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK);
    cv.width = cw * dpr; cv.height = ch * dpr;
    cv.style.width = `${cw}px`; cv.style.height = `${ch}px`;
    const cx = cv.getContext('2d');
    cx.scale(dpr, dpr);
    drawItem(cx, { id: o.id, tier: o.tier }, 0, 0, unit);
    card.appendChild(cv);
    const pr = document.createElement('span');
    pr.className = 'price';
    pr.textContent = cost;
    card.appendChild(pr);
  }
  saveGame();
}
for (let i = 0; i < 5; i++) {
  $(`card${i}`).addEventListener('click', () => {
    if (G.paused || !G.shop[i] || i >= G.slots) return;
    G.shopSel = i;
    G.selected = null;
    renderUI();
    showShopTip(i, $(`card${i}`));
  });
}

$('btnRotate').addEventListener('click', rotate);
$('btnSell').addEventListener('click', sell);
$('btnGo').addEventListener('click', startWave);
$('btnReroll').addEventListener('click', reroll);
$('btnMerge').addEventListener('click', autoMerge);
$('btnSpeed').addEventListener('click', ev => {
  ev.stopPropagation();
  const st = speedSteps();
  speedMul = st[(st.indexOf(speedMul) + 1) % st.length] || 1;
  try { localStorage.setItem(SPEED_KEY, String(speedMul)); } catch (e) { /* 無 */ }
  renderUI();
});

/* ---------------- 主畫面、永久升級、選起點、設定後台 ---------------- */
const SCREENS = ['homeScreen', 'upgScreen', 'startScreen', 'setScreen'];
function showScreen(id) {
  for (const k of SCREENS) $(k).classList.toggle('hidden', k !== id);
  hideTip();
  if (id) {
    G.paused = true;
    $('pickScreen').classList.add('hidden');
    $('loseScreen').classList.add('hidden');
  }
  if (id === 'homeScreen') renderHome();
  if (id === 'upgScreen') renderUpg();
  if (id === 'startScreen') renderStart();
  if (id === 'setScreen') renderSettings();
}
function hasRun() {
  let saved = null;
  try { saved = localStorage.getItem(SAVE_KEY); } catch (e) { /* 無 */ }
  return !!G && G.phase !== 'lost' && saved !== null;
}
function renderHome() {
  $('homeBest').textContent = META.best ? `第 ${META.best} 波` : '—';
  $('homeShards').textContent = META.shards;
  const cont = hasRun();
  $('btnContinue').classList.toggle('hidden', !cont);
  $('contWave').textContent = cont ? `第${G.wave}波` : '';
  $('btnStart').textContent = cont ? '新的一局' : '▶ 開始';
  $('btnStart').classList.toggle('go', !cont);
  $('btnStart').classList.toggle('home-main', !cont);
  $('btnStart').classList.toggle('home-sub', cont);
}
function resume() {
  showScreen(null);
  G.paused = false;
  if (G.phase === 'pick' && G.picks) showPick();
  renderUI();
}
// 可以選的起點：第 1 波，和打過的每個首領波
function startChoices() {
  const out = [1];
  for (let w = 5; w <= META.bossBest; w += 5) out.push(w);
  return out;
}
function beginRun(w) {
  clearSave();
  newGame(w);
  resume();
}
function startPressed() {
  if (hasRun() && !confirm('放棄現在這一局，開新的？')) return;
  if (startChoices().length > 1) showScreen('startScreen');
  else beginRun(1);
}
function renderStart() {
  const box = $('startList');
  box.innerHTML = '';
  const base = ECON.startGold + upgVal('gold', upgLv('gold'));
  for (const w of startChoices()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'start-btn' + (w > 1 ? ' boss' : '');
    b.innerHTML = `<b>${w > 1 ? '👑' : '▶'} ${w}</b><em><i class="coin"></i>${base + jumpGold(w)}</em>`;
    b.addEventListener('click', () => beginRun(w));
    box.appendChild(b);
  }
}
function buyUpgrade(k) {
  const lv = upgLv(k), u = UPGRADES[k];
  if (lv >= u.max) return false;
  const c = upgCost(k, lv);
  if (META.shards < c) return false;
  META.shards -= c;
  META.upg[k] = lv + 1;
  saveMeta();
  return true;
}
function renderUpg() {
  $('upgShards').textContent = META.shards;
  const box = $('upgList');
  box.innerHTML = '';
  for (const k of UPG_KEYS) {
    const u = UPGRADES[k], lv = upgLv(k);
    const row = document.createElement('div');
    row.className = 'upg-row';
    let dots = '';
    for (let i = 0; i < u.max; i++) dots += `<i class="${i < lv ? 'on' : ''}"></i>`;
    const full = lv >= u.max;
    const c = full ? 0 : upgCost(k, lv);
    row.innerHTML = `<span class="upg-icon">${u.art ? iconHTML(u.art, u.icon) : u.icon}</span><div class="upg-mid"><b>${u.name}</b><div class="dots">${dots}</div><small>${lv ? u.txt(upgVal(k, lv)) : '—'}${full ? '' : ` → ${u.txt(upgVal(k, lv + 1))}`}</small></div>`;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'upg-buy';
    b.disabled = full || META.shards < c;
    b.innerHTML = full ? '滿' : `${iconHTML('ic_shard', '💎')}${c}`;
    b.addEventListener('click', () => { if (buyUpgrade(k)) { renderUpg(); toast(`${u.art ? iconHTML(u.art, u.icon) : u.icon} 升級！`); } });
    row.appendChild(b);
    box.appendChild(row);
  }
}
function renderSettings() {
  for (const b of $('segRows').children) b.classList.toggle('on', Number(b.dataset.v) === SETTINGS.rows);
  for (const b of $('segPressure').children) b.classList.toggle('on', (b.dataset.v === '1') === SETTINGS.pressure);
  for (const b of $('segFast').children) b.classList.toggle('on', (b.dataset.v === '1') === !!SETTINGS.fastTest);
}
$('btnStart').addEventListener('click', startPressed);
$('btnContinue').addEventListener('click', resume);
$('btnUpg').addEventListener('click', () => showScreen('upgScreen'));
$('btnSettings').addEventListener('click', () => showScreen('setScreen'));
$('btnSetClose').addEventListener('click', () => showScreen('homeScreen'));
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => showScreen('homeScreen')));
$('btnHome').addEventListener('click', () => { if (G.phase === 'fight') { toast('打完這一波再回去'); return; } showScreen('homeScreen'); });
$('btnToHome').addEventListener('click', () => showScreen('homeScreen'));
$('segRows').addEventListener('click', ev => {
  const v = Number(ev.target.dataset.v);
  if (!v || v === SETTINGS.rows) return;
  SETTINGS.rows = v; saveSettings(); fitRows(); renderSettings(); renderUI();
});
$('segPressure').addEventListener('click', ev => {
  if (!ev.target.dataset.v) return;
  SETTINGS.pressure = ev.target.dataset.v === '1'; saveSettings(); renderSettings();
});
$('segFast').addEventListener('click', ev => {
  if (!ev.target.dataset.v) return;
  SETTINGS.fastTest = ev.target.dataset.v === '1';
  if (!speedSteps().includes(speedMul)) { speedMul = 3; try { localStorage.setItem(SPEED_KEY, '3'); } catch (e) { /* 無 */ } }
  saveSettings(); renderSettings(); renderUI();
});
$('btnGiveShards').addEventListener('click', () => { META.shards += 500; saveMeta(); toast(`${iconHTML('ic_shard', '💎')} +500`); });
$('btnWipe').addEventListener('click', () => {
  if (!confirm('清空碎片、永久升級、最高紀錄？')) return;
  META = freshMeta(); saveMeta(); toast('已清空');
});

/* ---------------- 機率查看 ---------------- */
function showOdds() {
  if (G.paused) return;
  hideTip();
  const odds = tierOdds(G.wave, luck());
  let h = `<div class="odds-title">第${G.wave}波 商店</div><div class="odds-tiers">`;
  odds.forEach((p, i) => {
    h += `<div class="odds-tier${p > 0 ? '' : ' zero'}"><span class="tb t${i + 1}">${i + 1}</span>${(p * 100).toFixed(p > 0 && p < 0.1 ? 1 : 0)}%</div>`;
  });
  h += '</div><div class="odds-items" id="oddsItems"></div>';
  $('oddsBody').innerHTML = h;
  const grid = $('oddsItems');
  for (const id of [...ATK_IDS, ...BUF_IDS]) {
    const d = ITEMS[id];
    const p = itemOdds(id, G.wave);
    const cell = document.createElement('div');
    cell.className = 'odds-item';
    const cv = document.createElement('canvas');
    const u = 30, sz = 40;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK);
    cv.width = sz * dpr; cv.height = sz * dpr; cv.style.width = `${sz}px`; cv.style.height = `${sz}px`;
    const cx = cv.getContext('2d'); cx.scale(dpr, dpr);
    const k = Math.min(sz / (d.w * u), sz / (d.h * u), 1);
    const ww = d.w * u * k, hh = d.h * u * k;
    drawItem(cx, { id, tier: 1 }, (sz - ww) / 2, (sz - hh) / 2, u * k, { noTier: true });
    cell.appendChild(cv);
    const t = document.createElement('div');
    t.textContent = `${Math.round(p * 1000) / 10}%`;
    cell.appendChild(t);
    grid.appendChild(cell);
  }
  $('oddsPanel').classList.remove('hidden');
}
$('btnOdds').addEventListener('click', ev => { ev.stopPropagation(); showOdds(); });
$('oddsPanel').addEventListener('click', () => $('oddsPanel').classList.add('hidden'));

/* ---------------- 鎖住整頁縮放（iPhone Safari 不聽 user-scalable=no） ---------------- */
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || e.scale && e.scale !== 1) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => {
  const now = Date.now();
  if (now - lastTouchEnd < 320) e.preventDefault(); // 連點兩下不放大
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
// 點空白處關掉小框
stageEl.addEventListener('pointerdown', ev => {
  if (ev.target.closest('#tip') || ev.target.closest('.card') || ev.target === packCanvas || ev.target.closest('.act')) return;
  hideTip();
  if (G.shopSel !== -1) { G.shopSel = -1; renderUI(); }
});

/* ---------------- 畫面大小 ---------------- */
function fitStage() {
  const vw = window.innerWidth, vh = window.innerHeight;
  stageK = Math.min(vw / STAGE_W, vh / STAGE_H);
  stageEl.style.transform = `scale(${stageK})`;
  stageEl.style.left = `${(vw - STAGE_W * stageK) / 2}px`;
  stageEl.style.top = `${(vh - STAGE_H * stageK) / 2}px`;
  setupCanvas(fieldCanvas, fctx, FIELD_W, FIELD_H);
  setupCanvas(packCanvas, pctx, PACK_W, PACK_H);
  if (G) renderUI();
}
function setupCanvas(cv, ctx, w, h) {
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK * 1.5);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = `${w}px`; cv.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitStage);

/* ---------------- 主迴圈 ---------------- */
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (!G.paused) {
    const steps = SPEED * (G.phase === 'fight' ? speedMul : 1);
    for (let i = 0; i < steps && G.phase !== 'lost'; i++) update(dt);
    if (G.phase === 'lost') update(0); // 讓沙粒等停住
  }
  drawField();
  drawPack();
  const life = $('sLife');
  if (life.textContent !== String(Math.max(0, G.life))) { life.textContent = Math.max(0, G.life); }
  const gold = $('sGold');
  if (gold.textContent !== String(G.gold)) renderUI();
  requestAnimationFrame(loop);
}

fitStage();
if (!loadGame()) { newGame(); G.noSave = true; clearSave(); } // 沒有存檔：背景先擺一局空的，不算正在玩
fitStage();
showScreen('homeScreen'); // 一打開先到主畫面
ART.onReady.push(() => { if (G) renderUI(); }); // 圖載好了：商店卡片重畫一次
requestAnimationFrame(loop);

// 給測試用：sim() 不畫圖，直接把這一波快轉打完
function simWave(maxSec = 400) {
  let t = 0;
  while (G.phase === 'fight' && t < maxSec) { update(1 / 30); t += 1 / 30; }
  return G.phase;
}
window.PHK = { get G() { return G; }, showItemTip, renderUI, get META() { return META; }, set META(m) { META = m; }, SETTINGS, buy, reroll, rerollPrice, unlock, canUnlock, unlockCost, isOpen, fitRows, buyUpgrade, beginRun, startChoices, showScreen, resume, saveMeta, sell, rotate, startWave, tryMerge, autoMerge, choosePick, findSpot, links, weaponStats, newGame, simWave, saveGame, loadGame, clearSave, showOdds, get speedMul() { return speedMul; } };
