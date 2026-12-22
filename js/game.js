// 《金字塔駭客》主程式（原創）
'use strict';
// 工單19 字型 B：戰場大字用甜圓體、數字用 Russo One（子集在 fonts/；沒有的字自動退回系統字）
const FONT_TITLE = "'PHK Title', -apple-system, \"PingFang TC\", sans-serif";
const FONT_NUM = "'PHK Num', -apple-system, \"PingFang TC\", sans-serif";
if (document.fonts && document.fonts.load) { document.fonts.load(`900 20px ${FONT_TITLE}`).catch(() => {}); document.fonts.load(`900 20px ${FONT_NUM}`).catch(() => {}); }

// 工單59 A1：畫面鋪滿整支手機。內容照 390 寬排（STAGE_OX＝左右多出來的一半），STAGE_W／STAGE_H 是整個畫面（≥390×732，fitStage 算）
// SAFE：瀏海、狀態列、底部橫條佔掉多少（畫面座標）；按鈕和字放在它裡面，背景鋪到外面
let STAGE_W = 390, STAGE_H = 732, STAGE_OX = 0;
const SAFE = { t: 0, b: 0, l: 0, r: 0 };
const FIELD_W = 390;
// 工單59：商店時戰場至少 210 高（畫面高出來的給戰場 FIELD_EXTRA）；戰鬥中再長高 FIELD_GROW_NOW（控制台縮到剛好包住背包＋四顆鍵，空出來的全給戰場）
const FIELD_H0 = 210;
let FIELD_EXTRA = 0, FIELD_GROW_NOW = FIELD_GROW, FIELD_HMAX = 210 + FIELD_GROW;
const PACK_W = 390, PACK_H = 400, PACK_GRID_H = 280; // 工單53：畫布 380→400 高，暫存區＋主背包＋外框才不會被切到 // 工單39：畫布高一點，上面放一排暫放區（格子大小還是照 280 算）
let CELL = 44; // 背包一格多大：看背包有幾列自動算（7×6 → 44、7×7 → 37）
const PLAYER_X = 40;
const BG_DIM = 0.4; // 背景調暗多少（0.4＝暗 40%）
const RANGE_X = BAL.rangeX, STOP_X = BAL.stopX;
// 戰場的高度跟著「放大程度」fk（0＝商店、1＝戰鬥）走：地板線、怪走的路、基地、飛的武器的位置
let FIELD_H = FIELD_H0, GROUND_Y = 118, LANE_T = 134, LANE_B = 196, PLAYER_Y = 168, FLY_Y = 66, BG_ZOOM = 1;
let fieldK = 0, fieldP = 0, fieldG = 0; // fieldG：戰場真的長高多少（0～1；工單39 FIELD_GROW 0 → 一直 0）
function setGeom(k) {
  fieldK = k;
  const g = fieldG = k * Math.min(FIELD_EXTRA + FIELD_GROW_NOW, FIELD_GEO_MAX) / 194; // 下面這些位置是照戰場長高 194 調的；工單59：長高多少看手機（最多 FIELD_GEO_MAX，再高只是地板變大）
  FIELD_H = FIELD_H0 + FIELD_EXTRA + FIELD_GROW_NOW * k;
  GROUND_Y = 118 + 90 * g;
  LANE_T = 134 + 110 * g;
  LANE_B = 196 + 178 * g;
  PLAYER_Y = 168 + 143 * g;
  FLY_Y = 114 + 95 * g; // 工單25：商店時無人機那排往下移，不蓋到「下一波」預告框（戰鬥時一樣 209）
  BG_ZOOM = 1 + 0.35 * g;
}
// 怪物在路上的高低：lane 0～1。畫的時候換成戰場上的 y；算範圍、距離用原本 62 點寬的那條路（戰場放大不影響數值）
function laneY(lane) { return LANE_T + lane * (LANE_B - LANE_T); }
function ly(m) { return BAL.lane[0] + m.lane * (BAL.lane[1] - BAL.lane[0]); }
function laneK() { return (LANE_B - LANE_T) / (BAL.lane[1] - BAL.lane[0]); }

const $ = id => document.getElementById(id);
const stageEl = $('stage');
const fieldCanvas = $('fieldCanvas');
const packCanvas = $('packCanvas');
const fctx = fieldCanvas.getContext('2d');
// 工單37：王血條的名字從「同頻」小圓章右邊開始寫，不被蓋住（半秒量一次）
let bossNameXC = { t: -1, x: null };
function bossNameX() {
  const now = performance.now();
  if (now - bossNameXC.t < 500) return bossNameXC.x;
  const sb = document.getElementById('syncBar'); let x = null;
  if (sb && !sb.classList.contains('hidden') && sb.offsetParent !== null) {
    const fr = fieldCanvas.getBoundingClientRect(); let right = 0;
    for (const el of sb.children) { const r = el.getBoundingClientRect(); if (r.width > 0) right = Math.max(right, r.right); }
    if (right > 0 && fr.width > 0) x = (right - fr.left) * FIELD_W / fr.width + 6;
  }
  bossNameXC = { t: now, x: x == null ? (FXLIB.boss.P.bar.side + 4) : x };
  return bossNameXC.x;
}
const pctx = packCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const SPEED = Math.min(8, Math.max(1, Number(params.get('speed')) || 1)); // 測試用
const SAVE_KEY = 'phk-save-v1'; // 存檔的格式版本寫在存檔裡面（v），舊的也讀得懂
const SPEED_KEY = 'phk-speed-v1';
let speedMul = 1; // 玩家的加速按鈕：1、2、3 倍
// 工單53 F1：王放招（可以打斷／要操作的那幾秒）自動變回 1 倍速，招放完回到原本的倍速（speedMul 本身不動）
function bossSkillLive() { return !!G && G.phase === 'fight' && (!!G.qte || G.monsters.some(m => m.hp > 0 && m.charge && m.charge.ctrlC)); }
// 工單61 F9：王一出場（王在場上、還活著）就變 1 倍速，王死或王關打完回到原本倍速（一樣不動 speedMul，所以會自己回來）
function bossOnField() { return !!G && G.phase === 'fight' && G.monsters.some(m => m.hp > 0 && MONSTERS[m.type].boss); }
// 工單72 §七：王關一開打（王還在排隊、還沒走出來）就 1 倍速，到王死為止；王死了回到玩家自己按的倍速（speedMul 本身不動）
function bossWaveLive() { return bossOnField() || (!!G && G.phase === 'fight' && (G.queue || []).some(t => MONSTERS[t] && MONSTERS[t].boss)); }
function runSpeed() { return G && G.phase === 'fight' ? (bossSkillLive() || bossWaveLive() ? 1 : speedMul) : 1; }
let speedBtnKey = '';
function renderSpeedBtn() {
  const skill = speedMul > 1 && bossSkillLive(), live = speedMul > 1 && (skill || bossWaveLive()), key = [speedSteps().length, speedMul, live, skill, adFree()].join('|');
  const sb = $('btnSpeed');
  if (key === speedBtnKey) { if (!sb.dataset.fit && sb.offsetParent) { fitBtnText(sb, 11); sb.dataset.fit = '1'; } return; }
  speedBtnKey = key; delete sb.dataset.fit;
  $('btnSpeed').innerHTML = speedSteps().length === 1 ? `${adFree() ? '' : '<small class="sp-tv">📺</small>'}▶▶ 2倍速` : live ? (skill ? `▶ 王招 1倍` : `▶ 王 1倍`) : `${speedMul > 1 ? '▶▶' : '▶'} ${speedMul}倍速`;
  $('btnSpeed').classList.toggle('on', speedMul > 1 && !live);
  if (sb.offsetParent) { fitBtnText(sb, 11); sb.dataset.fit = '1'; }
}
try { speedMul = [1, 2, 3, 5, 10].includes(Number(localStorage.getItem(SPEED_KEY))) ? Number(localStorage.getItem(SPEED_KEY)) : 1; } catch (e) { /* 無 */ }
// 加速按鈕輪流的倍數：一般玩家最多 3 倍；設定後台打開「測試加速」多 5、10 倍
// 工單15：一般 1 倍；這一局看過廣告可以切 2 倍；設定後台「測試加速」1、2、3、5、10 倍
function runAdSpeed() { try { return !!(G && G.adSpeed); } catch (e) { return false; } } // G 還沒宣告時（一打開）當作沒有
function speedSteps() { return SETTINGS.fastTest ? [1, 2, 3, 5, 10] : runAdSpeed() ? [1, ADS.adSpeed] : [1]; }

/* ---------------- 累積資料（輸了也帶得走）與設定後台 ---------------- */
const META_KEY = 'phk-meta-v1';
const SET_KEY = 'phk-settings-v1';
// bossNew：打倒過的章節王（每打倒一隻「新的」王，天賦點亮上限 +6；也用來判斷首通）；endlessBest：無盡模式最高波數
function freshMeta() { return { shards: 0, best: 0, bossBest: 0, runs: 0, talent: freshTalent(), bossNew: [], endlessBest: 0 }; }
// 工單75 四：累積進度和這一局都多留一份「上次正常」（鑰匙後面加 -bak）。
// 存之前先看現在的主存檔讀不讀得出來，讀得出來才拿它蓋掉備份（壞的不會蓋掉好的）；讀到壞檔就用備份
const BAK = '-bak';
const SAVE_GOOD = { [META_KEY]: m => typeof m.shards === 'number', [SAVE_KEY]: d => Array.isArray(d.items) && [1, 2, 3, 4, 5, 6].includes(d.v) };
function saveText(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function saveParse(k, txt) { try { const o = JSON.parse(txt); return o && typeof o === 'object' && SAVE_GOOD[k](o) ? o : null; } catch (e) { return null; } }
let saveFailTold = false;
function savePut(k, txt) {
  const cur = saveText(k);
  if (cur !== null && saveParse(k, cur)) try { localStorage.setItem(k + BAK, cur); } catch (e) { /* 備份存不下：主存檔照存 */ }
  try { localStorage.setItem(k, txt); return true; } catch (e) { // 空間滿了：這次打開只提示一次
    if (!saveFailTold) { saveFailTold = true; setTimeout(() => toast('手機空間滿了，進度<b>存不進去</b>。清一點空間再玩', 5000), 0); }
    return false;
  }
}
function saveDrop(k) { for (const n of [k, k + BAK]) try { localStorage.removeItem(n); } catch (e) { /* 無 */ } }
const SAVE_SAY = { bak: '存檔有問題，已用上一份恢復', run: '這一局的存檔壞掉了，備份也讀不出來，要重新開一局（晶片、天賦都還在）', all: '存檔壞掉了，備份也讀不出來，只能重新開始' };
let saveNote = ''; // 開遊戲時讀到壞檔要說哪一句（SAVE_SAY）
function saveNoteShow() { // 等畫面上的視窗（登入獎勵等）關掉才跳，不然會被蓋住
  if (!saveNote) return;
  if (tutPop()) { setTimeout(saveNoteShow, 300); return; }
  toast(SAVE_SAY[saveNote], 5000); saveNote = '';
}
let META = freshMeta();
{
  const main = saveText(META_KEY);
  for (const k of main === null ? [] : [META_KEY, META_KEY + BAK]) {
    const m = saveParse(META_KEY, saveText(k)); if (!m) continue;
    try {
      migrateMeta(m); // 工單08b：舊的永久升級拿掉，花掉的碎片全部退回
      META = Object.assign(freshMeta(), m);
    } catch (e) { continue; }
    if (k !== META_KEY) saveNote = 'bak';
    if (m.refundNote || k !== META_KEY) saveMeta();
    break;
  }
  if (main !== null && !saveNote && !saveParse(META_KEY, main)) saveNote = 'all';
}
function saveMeta() { savePut(META_KEY, JSON.stringify(META)); }
// 工單46：玩家暱稱。預設「駭客＋4 位數字」（第一次玩不跳視窗），設定裡可以改；戰鬥血條旁的「主角」換成暱稱
function nickName() {
  if (!META.nick) { META.nick = NICK.prefix + String(1000 + Math.floor(Math.random() * 9000)) /* 工單65 #21：不補 0 */; saveMeta(); }
  return META.nick;
}
function setNick(v) {
  v = String(v || '').replace(/[\s<>&"']/g, '').slice(0, NICK.max);
  if (!v) return false;
  META.nick = v; saveMeta(); return true;
}
let SETTINGS = { rows: PACK_ROWS_DEFAULT };
try { SETTINGS = Object.assign(SETTINGS, JSON.parse(localStorage.getItem(SET_KEY)) || {}); } catch (e) { /* 無 */ }
delete SETTINGS.pressure; // 工單08：壓力調整拿掉了
if (!speedSteps().includes(speedMul)) speedMul = 1;
function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(SETTINGS)); } catch (e) { /* 無 */ } }
function setCellSize() { CELL = Math.floor(Math.min((PACK_W - 16) / PACK_COLS, (PACK_GRID_H - 16) / SETTINGS.rows)); }
setCellSize();

let G;
let uidSeq = 1;
let stageK = 1;

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
// 工單14：天賦解鎖的局內上限
function maxTier() { return Math.min(TIER_MAX, FORMULA.maxTier + tal('maxTierUp')); }       // 合成上限（開局 3 階）
function weaponCap() { return Math.min(FORMULA.weaponCapMax, FORMULA.weaponCap + tal('weaponCap')); } // 武器數量上限（開局 4 把）
function weaponCount(items = G.items) { return items.filter(i => ITEMS[i.id].kind === 'atk').length; }
function critOn() { return tal('critUnlock') > 0; } // 暴擊要先點天賦「暴擊模組」
// 這把武器現在能不能直接合成（同名同階、還沒到上限）
function twinOf(id, tier, skip) { return G.items.find(i => i !== skip && i.id === id && i.tier === tier && i.tier < maxTier()); }
// 這一章的抗性（扣掉削弱格）：回傳 { 屬性: 剩下的抗性 }
function chResist(c) {
  const C = CHAPTERS[c], out = {};
  if (!C) return out;
  const cut = tal(`chResistCut_${c}`);
  for (const [el, v] of Object.entries(C.resist)) out[el] = Math.max(0, Math.min(FORMULA.resistMax, v) - cut);
  return out;
}

/* ---------------- 開局 ---------------- */
// 工單15：背包只靠天賦擴格（開局 5×4，每點一格 packRow 加一整排，最大 7×6），局內不買格子
function packStep() { if (typeof CHEAT !== 'undefined' && CHEAT.packStep != null) return CHEAT.packStep; return Math.min(PACK_STEPS.length - 1, tal('packRow')); } // 工單18：作弊面板可以直接指定背包大小
function startOpenCells() {
  const R = packRect(packStep()), open = [];
  for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) open.push(cellKey(R.x + x, R.y + y));
  return open;
}
// 工單41：暫存區（後備背包）改成 2 排 × 7 格、照形狀擺：道具佔它真正的形狀，自己擺位置、可以轉（跟主背包一樣）
// 放這裡不上戰場、沒有相鄰加成。G.reserve 裡的道具 x, y 是暫存區自己的座標（0～6, 0～1）
// 開幾直排：天賦 reservePack 格數 ÷ 2（I09＝4 格＝左邊 2 直排；之後的天賦每 +2 格往右開一直排）；作弊面板可以直接指定 0～7 直排
const RES_COLS = RESERVE.cols, RES_ROWS = RESERVE.rows;
function resCols() { if (typeof CHEAT !== 'undefined' && CHEAT.resCols != null) return Math.max(0, Math.min(RES_COLS, CHEAT.resCols)); return Math.max(0, Math.min(RES_COLS, Math.floor(tal('reservePack') / RES_ROWS))); }
function reserveN() { return resCols() * RES_ROWS; }
function resOpenCell(x, y) { return x >= 0 && y >= 0 && x < resCols() && y < RES_ROWS; }
function resItemAt(cx, cy) { return (G.reserve || []).find(it => it.cells.some(([dx, dy]) => it.x + dx === cx && it.y + dy === cy)) || null; }
function resCanPlace(x, y, cells, ignoreUid) {
  const used = new Set();
  for (const it of G.reserve || []) if (it.uid !== ignoreUid) for (const [a, b] of cellsOf(it)) used.add(b * RES_COLS + a);
  return cells.every(([dx, dy]) => resOpenCell(x + dx, y + dy) && !used.has((y + dy) * RES_COLS + x + dx));
}
// 暫存區裡找放得下的位置（四個方向都試）：有 near 就找離 near 最近的，沒有就從左邊開始塞
function resSpot(it, near) {
  let best = null; const seen = new Set();
  for (let r = 0; r < 4; r++) {
    const rot = (it.rot + r) % 4, nc = rotCells(ITEMS[it.id].cells, rot), k = cellsKey(nc);
    if (seen.has(k)) continue;
    seen.add(k);
    for (let y = 0; y < RES_ROWS; y++) for (let x = 0; x < RES_COLS; x++) {
      if (!resCanPlace(x, y, nc, it.uid)) continue;
      const d = (near ? Math.abs(x - near.x) + Math.abs(y - near.y) : x * RES_ROWS + y) + r * 0.1;
      if (!best || d < best.d) best = { x, y, rot, d };
    }
  }
  return best;
}
function resFits(it) { return !!resSpot(it); }
// 放進暫存區（自己找位置、可以轉）；放不下回傳 false、什麼都沒動
function resPut(it, near) {
  const sp = resSpot(it, near);
  if (!sp) return false;
  takeOut(it);
  if (sp.rot !== it.rot) setRot(it, sp.rot);
  it.x = sp.x; it.y = sp.y; G.reserve.push(it);
  return true;
}
function resFullMsg(it) { return reserveN() ? '暫存區放不下這件' : '背包放不下'; }
// 回溯（看廣告）：主線每局 1 次、無盡每局 1 次（工單72）
function rewindMax() { return G.wave > CHAPTER_N * CHAPTER_WAVES ? ADS.rewindEndless : ADS.rewindMain; }
function cellKey(x, y) { return y * PACK_COLS + x; }

function newGame(startWave = 1) {
  // 工單23：開局把點亮的天賦拍一張快照，這一局只用快照（局中點的下一局才生效）
  const talLit = talState().lit.slice();
  G = { talLit };
  const life = Math.round(ECON.startLife * (1 + tal('lifePct'))); // 天賦「基地加固」（工單14：最大血量只靠天賦）
  G = {
    wave: startWave,
    startWave,
    talLit,
    life,
    maxLife: life,
    gold: startWave > CHAPTER_N * CHAPTER_WAVES ? HELL.startGold + tal('startGold') : ECON.startGold + tal('startGold') + jumpGold(startWave), // 天賦「開局算力」；工單20 冥界開局 3,200（平衡單08）
    phase: 'shop',
    open: startOpenCells(), // 開了的格子
    cellsBought: 0, // 工單15 起不再用（局內不買格子），留著讀舊存檔
    reserve: [], // 後備背包（工單15）：放這裡的道具不上戰場
    rewinds: 0, // 這局看廣告回溯了幾次
    adSpeed: false, // 這局看過廣告開 2 倍速
    freeReroll: 0, // 這一波看廣告免費刷新用了幾次
    slots: shopSlotN(), // 工單50：開局 1 格，天賦「商店擴充 I／II」各 +1（最多 3 格）
    locks: [], // 商店鎖定：哪幾格鎖住
    lockPaid: [], lockUsed: 0, // 工單17：鎖定次數（這格扣過了沒、這局用了幾次）
    revived: false, // 黃金沙漏用過了沒
    runShards: 0,
    shardAcc: 0, // 資料晶片的小數（累積到 1 才進帳）
    startBest: META.best, // 開局時的最高紀錄（破了要慶祝）
    cheered: false,
    items: [],
    selected: null,
    shop: [],
    shopSel: -1,
    rerolls: 0,
    monsters: [],
    shots: [],
    mshots: [], rfx: [], leechRun: 0, // 工單47：這局安卡回了多少血 // 工單46：遠程怪的子彈、砲口閃光／打中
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
    elemPicks: {}, // 三選一拿到的屬性特別選項：{ fire: 1, bolt: 2 … }（工單09）
    gains: {}, // 這局拿到的加成（三選一、首領獎勵），同類合併：{ atk: 0.6, life: 10, gold: 80, relic: 2 … }
    healAcc: 0,
    waveStartLife: 0,
    waveT: 0, // 這一波打了幾秒（超過 60 秒狂暴）
    picks: null, // 三選一的選項
    pickKind: null, // 'pick' 一般三選一／'boss' 首領獎勵
    goldAcc: 0, // 聖甲蟲、殺怪金幣的小數
    statCache: new Map(),
    next: null, // 下一波要出的怪（先排好，買東西時可以預告）
    dmgWave: { el: {} }, dmgLast: { el: {} }, dmgRun: { el: {} }, dmgMeta: {}, burnRun: 0, // 工單73 三：這局燒傷（火每秒那一跳）打了多少 // 工單20：輸出統計
    hk: { c: 0, z: 0, b: 0 }, hist: [], recentDead: [],                     // 工單20：三個按鍵、歐西里斯
  };
  if (startWave > CHAPTER_N * CHAPTER_WAVES) { // 工單42（平衡單12 #7）：冥界開局送本局加成，補前 60 波的三選一
    G.bonus.dmg += HELL.startBonus.dmg; G.bonus.rate += HELL.startBonus.rate;
    G.gains.atk = HELL.startBonus.dmg; G.gains.rate = HELL.startBonus.rate;
  }
  G.unlocked = metaUnlocked().slice(); // 工單43：這一局解鎖了哪些道具（開局拍快照，局中點的下一局才生效）
  const R0 = packRect(packStep());
  G.items.push(makeItem('drone', 1, R0.x, R0.y + 1));
  rollShop();
  planWave();
  hideTip();
  $('loseScreen').classList.add('hidden');
  $('pickScreen').classList.add('hidden');
  renderUI();
}

/* ---------------- 存進度 ---------------- */
// 在商店和三選一時存；戰鬥中關掉，下次從這一波開戰前接著玩
// 存檔格式（第 3 版）：{ v, wave, startWave, life, maxLife, gold, phase, open, cellsBought, slots, runShards, startBest, cheered,
//   rerolls, kills, healAcc, goldAcc, bonus, gains, picks, pickKind, shop, next, items:[{id,tier,x,y,rot}] }
function saveGame() {
  if (!G || G.phase === 'lost' || G.phase === 'clear' || G.phase === 'fight' || G.noSave || saveHold) return;
  savePut(SAVE_KEY, JSON.stringify(saveData()));
}
let saveHold = false; // 工單75：讀檔讀到一半先不存（不然會拿還沒讀完的空局蓋掉存檔和備份）
function saveData() {
  return {
    v: SAVE_VERSION, wave: G.wave, startWave: G.startWave, life: G.life, maxLife: G.maxLife, gold: G.gold, phase: G.phase,
    open: G.open, cellsBought: G.cellsBought, slots: G.slots, runShards: G.runShards, startBest: G.startBest, cheered: G.cheered,
    talLit: G.talLit, unlocked: G.unlocked, talShard: G.talShard || 0, rerolls: G.rerolls, kills: G.kills, healAcc: G.healAcc, goldAcc: G.goldAcc,
    bonus: G.bonus, gains: G.gains, shardAcc: G.shardAcc, elemPicks: G.elemPicks, picks: G.picks, pickKind: G.pickKind, shop: G.shop, next: G.next, locks: G.locks, lockPaid: G.lockPaid, lockUsed: G.lockUsed, revived: G.revived,
    items: G.items.map(i => ({ id: i.id, tier: i.tier, x: i.x, y: i.y, rot: i.rot, edge: i.edge || undefined })),
    reserve: G.reserve.map(i => ({ id: i.id, tier: i.tier, rot: i.rot, x: i.x, y: i.y, edge: i.edge || undefined })), table: (G.table || []).map(i => ({ id: i.id, tier: i.tier, rot: i.rot, edge: i.edge || undefined })), rewinds: G.rewinds, adSpeed: G.adSpeed, freeReroll: G.freeReroll, doubled: G.doubled, dblAdd: G.dblAdd || 0, firstChips: G.firstChips || 0, bossDps: G.bossDps || [],
    rs: runStatSave(), // 工單70 #26：每局紀錄要的（王關秒數、刷新、輸出、王招、玩了多久）
  };
}
function clearSave() { saveDrop(SAVE_KEY); } // 工單75：備份一起清，輸掉的局不會又跑回來
const num = (v, def) => (typeof v === 'number' && isFinite(v) ? v : def);
// 讀存檔：認得第 1～5 版；讀不懂或資料壞掉就用備份（工單75），備份也壞才當作沒存過（開新的一局），不會卡住
function loadGame() {
  const main = saveText(SAVE_KEY), bak = saveText(SAVE_KEY + BAK);
  if (main === null) return false;
  if (applySave(saveParse(SAVE_KEY, main))) return true;
  if (applySave(saveParse(SAVE_KEY, bak))) { saveNote = saveNote || 'bak'; return true; }
  if (saveNote !== 'all') saveNote = 'run';
  clearSave();
  return false;
}
function applySave(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.items) || ![1, 2, 3, 4, 5, 6].includes(d.v)) return false;
  saveHold = true;
  try {
    if (d.v === 1) {
      // 工單03 的舊存檔：舊背包大小換成「左上角那一塊已開」
      const [c, r] = [[4, 3], [5, 3], [5, 4], [6, 4], [6, 5], [7, 5]][d.packStep || 0] || [4, 3];
      d.open = [];
      for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) d.open.push(cellKey(x, y));
      d.cellsBought = Math.max(0, d.open.length - 12);
    }
    newGame();
    G.talShard = num(d.talShard, 0);
    if (Array.isArray(d.talLit)) G.talLit = d.talLit.filter(id => TALENT_BOARD.byId.has(id)); // 工單23：這一局開局時的天賦快照
    if (Array.isArray(d.unlocked)) G.unlocked = d.unlocked.filter(id => ITEMS[id]); // 工單43：舊存檔沒有這欄就用現在的解鎖
    const wave = Math.max(1, Math.floor(num(d.wave, 1)));
    const maxLife = Math.max(1, num(d.maxLife, G.maxLife));
    Object.assign(G, {
      wave, startWave: num(d.startWave, 1), life: Math.min(maxLife, Math.max(1, num(d.life, maxLife))), maxLife, gold: Math.max(0, num(d.gold, G.gold)),
      open: Array.isArray(d.open) ? d.open.filter(k => typeof k === 'number') : G.open, cellsBought: num(d.cellsBought, 0), slots: Math.min(SHOP_SLOTS_HARD, SHOP_SLOTS.max, num(d.slots, G.slots)) /* 工單50：最多 3 格 */, runShards: num(d.runShards, 0),
      startBest: num(d.startBest, 0), cheered: !!d.cheered,
      rerolls: num(d.rerolls, 0), kills: num(d.kills, 0), healAcc: num(d.healAcc, 0), goldAcc: num(d.goldAcc, 0),
      bonus: Object.assign({ dmg: 0, rate: 0, crit: 0 }, d.bonus), gains: Object.assign({}, d.gains),
      shop: Array.isArray(d.shop) ? d.shop.map(o => (o && ITEMS[o.id] ? { id: o.id, tier: Math.min(TIER_MAX, Math.max(1, o.tier | 0)), edge: cleanEdge(o.id, o.edge) || undefined } : null)) : [], shardAcc: num(d.shardAcc, 0),
    });
    while (G.shop.length < G.slots) G.shop.push(null);
    G.shop.length = G.slots; // 工單70 #10：舊存檔多出來的格子丟掉
    G.locks = Array.isArray(d.locks) ? G.shop.map((o, i) => !!(o && d.locks[i])) : [];
    G.lockPaid = Array.isArray(d.lockPaid) ? G.locks.map((l, i) => l && !!d.lockPaid[i]) : G.locks.slice(); // 舊存檔：鎖住的當作已經扣過
    G.lockUsed = num(d.lockUsed, G.lockPaid.filter(Boolean).length);
    G.revived = !!d.revived;
    G.elemPicks = {};
    if (d.elemPicks && typeof d.elemPicks === 'object') for (const el of Object.keys(ELEM_PICKS)) { const n = num(d.elemPicks[el], 0) | 0; if (n > 0) G.elemPicks[el] = n; }
    // 工單04 以前的存檔記的是寬高：寬高跟原本相反＝轉過
    G.items = d.items.filter(i => i && ITEMS[i.id]).map(i => makeItem(i.id, Math.min(TIER_MAX, Math.max(1, i.tier | 0)), i.x | 0, i.y | 0, i.rot != null ? i.rot : (i.w != null && i.w !== ITEMS[i.id].w ? 1 : 0)));
    d.items.filter(i => i && ITEMS[i.id]).forEach((i, k) => { const e = cleanEdge(i.id, i.edge); if (e && G.items[k]) G.items[k].edge = e; }); // 工單22 編譯邊
    if (!G.items.length) { const R0 = packRect(packStep()); G.items.push(makeItem('drone', 1, R0.x, R0.y + 1)); }
    // 工單15：背包格子改成看天賦（舊存檔用金幣開的格子收掉、錢退回；放不下的道具先放後備背包，再放不下換成算力）
    G.open = startOpenCells();
    // 工單41：暫存區照形狀擺。存的位置放得下就放回去；舊存檔（沒有位置）照放得下的位置搬過去；
    // 暫存區放不下的先塞回背包，再放不下退回商店價錢
    G.reserve = [];
    for (const o of Array.isArray(d.reserve) ? d.reserve : []) {
      if (!o || !ITEMS[o.id]) continue;
      const it = makeItem(o.id, Math.min(TIER_MAX, Math.max(1, o.tier | 0)), o.x | 0, o.y | 0, o.rot | 0);
      const e = cleanEdge(o.id, o.edge); if (e) it.edge = e;
      if (o.x != null && o.y != null && resCanPlace(it.x, it.y, it.cells, it.uid)) { G.reserve.push(it); continue; }
      if (resPut(it)) continue;
      const sp = findSpot(it.id);
      if (sp && !(ITEMS[it.id].kind === 'atk' && weaponCount() >= weaponCap())) { it.x = sp.x; it.y = sp.y; setRot(it, sp.rot); G.items.push(it); }
      else G.gold += shopPrice({ id: it.id, tier: it.tier });
    }
    G.table = []; // 工單61 F11：「全部拿出」攤在桌上還沒放回的
    for (const o of Array.isArray(d.table) ? d.table : []) { if (!o || !ITEMS[o.id]) continue; const it = makeItem(o.id, Math.min(TIER_MAX, Math.max(1, o.tier | 0)), 0, 0, o.rot | 0); const e = cleanEdge(o.id, o.edge); if (e) it.edge = e; G.table.push(it); }
    if (d.v < 6 && G.cellsBought > 0) { for (let k = 0; k < G.cellsBought; k++) G.gold += cellPrice(k); G.cellsBought = 0; }
    G.rewinds = num(d.rewinds, 0); G.adSpeed = !!d.adSpeed; G.freeReroll = num(d.freeReroll, 0); G.doubled = !!d.doubled; G.dblAdd = num(d.dblAdd, 0); G.firstChips = num(d.firstChips, 0); G.bossDps = Array.isArray(d.bossDps) ? d.bossDps : [];
    runStatLoad(d.rs);
    if (d.next && Array.isArray(d.next.queue) && d.next.wave === G.wave && d.next.queue.every(k => MONSTERS[k])) G.next = d.next; else planWave();
    if (d.phase === 'pick' && Array.isArray(d.picks) && d.picks.length && d.picks.every(o => o && (o.k === 'elem' ? ELEM_PICKS[o.el] : o.k === 'relic' ? ITEMS[o.id] : REWARDS[o.k]))) { G.phase = 'pick'; G.picks = d.picks; G.pickKind = d.pickKind || 'pick'; } else G.phase = 'shop';
    fitRows();
    saveHold = false;
    renderUI();
    return true;
  } catch (e) {
    newGame();
    return false;
  } finally { saveHold = false; }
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
// 工單15：局內不買格子了（只靠天賦擴格）。留著名字給測試和舊程式用
function canUnlock() { return false; }
function unlockCost() { return 0; }
function unlock() { toast('背包要點天賦「背包擴充」才會變大'); return false; }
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
    else if (G.reserve && resPut(it)) { /* 放不下：先放暫存區（工單41：照形狀找位置） */ }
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
function links() { return linksOf(G.items); }
function linksOf(items) {
  const out = [];
  for (const b of items) {
    if (ITEMS[b.id].kind !== 'buf') continue;
    for (const a of items) {
      if (ITEMS[a.id].kind !== 'atk') continue;
      if (touching(a, b)) out.push([b, a]);
    }
  }
  return out;
}

// 一把武器現在的實際數字。tier：算「合成之後」用；bonus：算「三選一選了之後」用
// 每一種遺物做什麼看 ITEMS 裡的 buff（dmg 傷害、rate 攻速、crit 暴擊、heal 回血、gold 金幣、area 範圍、rateDown 攻速＋傷害稍低、obelisk 必暴擊、elem 屬性）
function weaponStats(w, lk = links(), tier = w.tier, bonus = G.bonus) {
  const d = ITEMS[w.id];
  const s = { dmgUp: 0, rateUp: 0, crit: 0, heal: 0, leech: 0, critMult: CRIT_MULT, gold: 0, areaUp: 0, dmgDown: 0, obMult: 0, elem: {}, relics: [], relicElem: {}, absorbed: {} };
  for (const [el, p] of Object.entries(d.elem || {})) s.elem[el] = p;
  if (d.born) s.elem[d.born] = (s.elem[d.born] || 0) + bornVal(d.born, tier); // 工單33：天生屬性
  // 工單23：屬性遺物貼在同色編譯邊上＝主屬性（全額、出特效）；其他貼在旁邊的屬性遺物只加純傷害（沒有特效）
  const ce = weaponElems(w, lk);
  for (const [el, p] of Object.entries(ce.elem)) { s.elem[el] = (s.elem[el] || 0) + p; s.absorbed[el] = true; }
  s.relicElem = ce.relicElem; s.prim = ce.prim; s.edgeLit = ce.edgeLit; s.elemFlat = ce.flat; s.dmgUp += ce.flat; s.born = ce.born; s.blocked = ce.blocked;
  for (const [b, a] of lk) {
    if (a.uid !== w.uid) continue;
    const bd = ITEMS[b.id];
    const v = bd.val[b.tier - 1];
    s.relics.push(b);
    switch (bd.buff) {
      case 'elem': if (!s.relEls) s.relEls = []; if (!s.relEls.includes(bd.elemOf)) s.relEls.push(bd.elemOf); break; // 工單23：屬性遺物在上面 weaponElems 算（主屬性／純傷害）；工單59 C8：記下貼著哪幾種屬性（輸出統計上色用）
      case 'dmg': s.dmgUp += v; break;
      case 'rate': s.rateUp += v; break;
      case 'crit': s.crit += v; s.critMult = Math.max(s.critMult, bd.critMult[b.tier - 1]); break;
      case 'heal': s.leech += v; break; // 工單47：安卡改吸血（天賦「殺一隻回血」還是 s.heal）
      case 'gold': s.gold += v; break;
      case 'area': s.areaUp += v; break;
      case 'rateDown': s.rateUp += v; s.dmgDown += bd.dmgDown; break;
      case 'obelisk': s.obMult = Math.max(s.obMult, v); break;
    }
  }
  // 天賦：攻擊、攻速、暴擊、暴擊傷害、五種屬性傷害、殺怪回血
  s.talDmg = tal('atk'); s.talRate = tal('rate'); s.talCrit = tal('crit');
  // 工單50：天賦「武器改造」（WEAPON_MOD）：無屬性 5 把吃主幹＋自己那條
  if (WEAPON_MOD.mech.includes(w.id)) { s.talDmg += tal('wmDmg') + tal(`wmDmg_${w.id}`); s.talRate += tal('wmRate') + tal(`wmRate_${w.id}`); }
  s.bossUp = tal('bossDmg'); // 工單50：破解王「打王傷害」
  // 工單14：暴擊要先點「暴擊模組」；暴擊倍率 = max(2.0, 遺物暴傷) ＋ 天賦暴傷
  s.critMult += tal('critDmg');
  const bo = Object.assign({ dmg: 0, rate: 0, crit: 0 }, bonus || {});
  if (!critOn()) { s.crit = 0; s.obMult = 0; s.talCrit = 0; bo.crit = 0; }
  // 這把武器的主屬性（屬性傷害 +%、弱點、抗性都看它）
  // 工單23：主屬性只看亮起來的編譯邊（沒有就沒有主屬性：沒有特效、不算弱點抗性、不吃屬性天賦）
  s.main = s.prim;
  if (w.qteElemT > 0 && w.qteElem) s.main = w.qteElem; // 工單38：托特「真名」失敗：主屬性被改寫成王抗的那種（弱點抗性照這個算）
  s.heal += tal('killHeal');
  s.base = d.dmg[tier - 1];
  s.dmg = d.dmg[tier - 1] * (1 + s.dmgUp + bo.dmg + s.talDmg + (s.main ? tal(`${s.main}Dmg`) : 0)) * Math.max(BAL.dmgDownFloor, 1 - s.dmgDown);
  s.reso = syncMul(s.prim); s.dmg *= s.reso; // 工單22：同頻（主屬性一樣的武器格數 4／8／12 分階）
  s.every = d.every / (1 + s.rateUp + bo.rate + s.talRate);
  if (w.id === 'sat') s.every *= Math.max(0.2, 1 - tal('wmCd_sat')); // 工單50：衛星：快速冷卻
  s.relicCrit = s.crit;
  s.crit = Math.min(BAL.critCap, s.crit + bo.crit + s.talCrit);
  s.chain = d.chain ? d.chain[tier - 1] : 1;
  s.area = Math.min(BAL.areaCap, 1 + s.areaUp); // 範圍倍數（法老面具）
  s.radius = d.radius ? d.radius[tier - 1] * s.area : 0;
  s.rangeX = hitX(); // 工單60 B1／工單61 G1：怪要走到戰場寬度 88%（FIGHT60.hitLine）才打得到（工單33 原本整個畫面都打得到）
  return s;
}
// 武器屬於哪一系（CTL 專精池看它）：工單33 起＝天生屬性（迫擊砲火、冷凍砲冰、特斯拉雷、蜂群毒、聲波塔詛咒），其他是通用武器（null）
function weaponFam(id) { const d = ITEMS[id]; return d.born || Object.keys(d.elem || {})[0] || null; }
// 組合天賦（C01～C05）要背包裡同時有兩種屬性的武器才生效（開打時算一次）
const COMBO_ELEMS = { combo_ice_poison: ['ice', 'poison'], combo_poison_curse: ['poison', 'curse'], combo_curse_fire: ['curse', 'fire'], combo_fire_bolt: ['fire', 'bolt'], combo_bolt_ice: ['bolt', 'ice'] };
function packElems(items = G.items) {
  const lk = linksOf(items), out = {};
  for (const w of items) if (ITEMS[w.id].kind === 'atk') { const st = weaponStats(w, lk); for (const e of ELEM_KEYS) if ((st.elem[e] || 0) > 0) out[e] = true; }
  return out;
}
function comboOk(key) {
  if (!tal(key)) return false;
  const h = G.phase === 'fight' && G.comboHas ? G.comboHas : packElems();
  return COMBO_ELEMS[key].every(e => h[e]);
}
// 每秒傷害（說明卡、總戰力用）：打「一隻」怪每秒扣多少血，含暴擊、屬性；蜂群算 3 架、特斯拉算連到的每一隻
// 範圍武器（雷射、迫擊砲、聲波、衛星）同時打很多隻，這裡只算一隻
function weaponDpsRaw(w, s, one = false) { // 工單65 A1：舊算法（每發都當觸發）留給遊戲本身用（FIR10 火浪、雷暴、王挑最強武器），不動平衡；卡上顯示改用下面的 weaponDps
  const d = ITEMS[w.id];
  const rate = 1 / s.every;
  const cm = s.critMult;
  let critF = 1 + s.crit * (cm - 1);
  if (s.obMult > 0) critF = critF * (1 - 1 / ITEMS.obelisk.every) + Math.max(cm, s.obMult) / ITEMS.obelisk.every;
  let hit = s.dmg * critF;
  if (d.fire === 'drill') hit *= (1 + d.rampMax) / 2; // 鑽頭：平均大約鑽到一半
  const E = s.elem;
  if (E.curse) hit *= 1 + E.curse;
  if (E.ice) hit *= 1 + E.ice;
  let dps = hit * rate;
  if (E.fire) dps += hit * E.fire * Math.min(1, ELEM_RULE.burnTime * rate);
  if (E.poison) dps += hit * E.poison * Math.min(ELEM_RULE.poisonStacks, ELEM_RULE.poisonTime * rate);
  // 工單55 F2：雷跳照戰鬥實際算：打中時 procP('bolt') 機率，多跳 TALENT_RULE.boltJumps＋天賦 隻，每隻扣 這發×雷強度×arcBase×(1＋天賦)（只改顯示）
  if (E.bolt && !one) dps += hit * E.bolt * FORMULA.arcBase * (1 + tal('boltArcDmg')) * procP('bolt') * (TALENT_RULE.boltJumps + tal('boltJump')) * rate;
  const n = (d.count || 1) * (d.fire === 'chain' && !one ? s.chain : 1);
  return dps * n;
}
// 工單65 A1：卡上、頂欄、基地數值的每秒傷害照戰鬥實際算：火、毒、冰、詛咒照觸發機率（procP＝15%＋天賦＋每件同屬性 5%）；
// 持續傷害（燒、毒）每秒跳一次，每跳照實扣（取整數、最少 1）；迫擊砲被動地上火、蜂群毒圈也算進去
function upTime(p, T, rate) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), Math.max(0, T * rate)); } // 打中機率 p、效果 T 秒、一秒打 rate 下 → 怪身上有這個效果的時間比例
function tick1(v) { return v > 0 ? Math.max(1, Math.round(v)) : 0; }
function poisonExp(lam, maxSt, d) { // 身上平均疊幾層（λ）→ 每秒扣多少
  if (lam <= 0 || d <= 0) return 0;
  let p = Math.exp(-lam), out = 0;
  for (let k = 1; k <= 60; k++) { p *= lam / k; out += p * tick1(Math.min(k, maxSt) * d); }
  return out;
}
function weaponDpsParts(w, s, one = false) {
  const d = ITEMS[w.id], rate = 1 / s.every, cm = s.critMult, E = s.elem, TR = TALENT_RULE;
  let critF = 1 + s.crit * (cm - 1);
  if (s.obMult > 0) critF = critF * (1 - 1 / ITEMS.obelisk.every) + Math.max(cm, s.obMult) / ITEMS.obelisk.every;
  let base = s.dmg * critF;
  if (d.fire === 'drill') base *= (1 + d.rampMax) / 2;
  const uc = E.curse ? upTime(procNow('curse'), TR.curseTime + tal('curseTime'), rate) : 0;
  const cmul = 1 + uc * (E.curse ? FORMULA.elemBase.curseVuln + tal('curseVuln') + E.curse : 0); // 詛咒：被詛咒的時間比例 × 易傷
  const ui = E.ice ? upTime(procNow('ice'), TR.iceSlowTime + tal('slowTime'), rate) : 0;               // 冰：打到減速中的怪才多
  const hitAvg = base * (1 + ui * (E.ice || 0));
  const o = { none: base * rate, ice: base * ui * (E.ice || 0) * rate, curse: hitAvg * (cmul - 1) * rate, fire: 0, poison: 0, bolt: 0 };
  // 火：點燃的時間比例 × 每跳；迫擊砲被動地上火也會燒（兩個取大的那個在燒）
  const bt = ELEM_RULE.burnTime + tal('burnTime'), src = [];
  if (E.fire) src.push({ u: upTime(procNow('fire'), bt, rate), t: tick1(hitAvg * E.fire * (1 + tal('burnDmg')) * cmul) });
  let keep = false;
  if (w.id === 'mortar' && d.born === 'fire') { const MP = WEAPON_PASSIVE.mortar, u = Math.min(1, (MP.fireT + bt) * rate); src.push({ u, t: tick1(base * MP.burn * cmul) }); keep = u >= 1; } // 地上火一直接得上：怪站在火裡，身上最大的那團火一直續著
  src.sort((a, b) => b.t - a.t);
  if (src[0]) o.fire = keep ? src[0].t : src[0].u * src[0].t + (src[1] ? (1 - src[0].u) * src[1].u * src[1].t : 0);
  weaponDpsParts.fireU = !src[0] ? 0 : keep ? 1 : 1 - (1 - src[0].u) * (1 - (src[1] ? src[1].u : 0)); // 工單73 二.4：這把讓一隻怪身上「有火」的時間比例（給 layoutDpsCore 算火不疊用）
  // 毒：身上平均疊幾層 × 每層；蜂群每發都爆毒圈（一定上一層）
  const swarmP = d.splash === 'swarm' ? WEAPON_AREA.swarm.poison : 0;
  if (E.poison || swarmP) {
    const T = ELEM_RULE.poisonTime + tal('poisonTime'), maxSt = TR.poisonStacks + tal('poisonStack');
    let lam = 0, sum = 0;
    if (E.poison) { const l = procNow('poison') * rate * T; lam += l; sum += l * hitAvg * E.poison; }
    if (swarmP) { const l = rate * T; lam += l; sum += l * base * swarmP; }
    o.poison = poisonExp(lam, maxSt, sum / lam * (1 + tal('poisonDmg')) * cmul);
  }
  if (E.bolt && !one) o.bolt = hitAvg * cmul * E.bolt * FORMULA.arcBase * (1 + tal('boltArcDmg')) * procNow('bolt') * (TR.boltJumps + tal('boltJump')) * rate;
  const n = (d.count || 1) * (d.fire === 'chain' && !one ? s.chain : 1);
  for (const k in o) o[k] *= n;
  return o;
}
function weaponDps(w, s, one = false) { const o = weaponDpsParts(w, s, one); let t = 0; for (const k in o) t += o[k]; return t; }
// 工單54 C6：每秒傷害寫「最小～最大」：最小＝只打一隻，最大＝連鎖／雷跳打滿；兩個一樣（只打一隻的武器）就只寫一個數字
// 工單55 F1：範圍武器「打滿」算 AREA_FULL 隻：多打到的每隻照這把的濺射比例算（無人機 5 成、機械狗 6 成，其他整發）
const AREA_FULL = 3;
const AREA_FULL_IDS = ['drone', 'mortar', 'laser', 'sonic', 'drill', 'sat', 'dog', 'frost']; // 無人機、迫擊砲、機械蜘蛛、聲波塔、鑽頭、衛星、機械狗；工單56 E3 加冷凍砲（扇形）
function areaFullMul(id) {
  if (!AREA_FULL_IDS.includes(id)) return 1; // 只算工單55 列的 7 把；特斯拉（連鎖）、蜂群本來就算好了，冷凍砲工單沒列
  const d = ITEMS[id];
  const mul = d.fire === 'bite' ? WEAPON_AREA.dog.mul : d.splash && WEAPON_AREA[d.splash] && WEAPON_AREA[d.splash].mul != null ? WEAPON_AREA[d.splash].mul : 1;
  return 1 + (AREA_FULL - 1) * mul;
}
function dpsTxt(w, s, wrap = v => v) {
  const lo = fmtNum(weaponDps(w, s, true)), hi = fmtNum(weaponDps(w, s) * areaFullMul(w.id));
  return lo === hi ? wrap(hi) : `${wrap(lo)}～${wrap(hi)}`;
}
// 總戰力：背包裡所有武器每秒傷害加起來
function totalPower(items = G.items, bonus = G.bonus, raw = false) { // raw：遊戲本身用的舊算法（工單65 A1 不動平衡）
  const lk = linksOf(items);
  let t = 0;
  for (const w of items) if (ITEMS[w.id].kind === 'atk') t += (raw ? weaponDpsRaw : weaponDps)(w, weaponStats(w, lk, w.tier, bonus));
  return t;
}
// 戰鬥中道具不會動，數字算一次就好
function wstats(w) {
  if (G.phase !== 'fight') return weaponStats(w);
  let st = G.statCache.get(w.uid);
  if (!st) { st = weaponStats(w); G.statCache.set(w.uid, st); }
  return st;
}

/* ---------------- 商店 ---------------- */
// 商店權重：天賦「挑形狀」讓選的那種形狀比較常出現
// 工單15 機率操控（CTL）：封鎖某屬性 → 那屬性的遺物不出現；加權 → 那屬性的遺物（和那一系的武器）×2.2；武器訂單 → 那把武器 ×2.5
const CRIT_RELICS = ['eye', 'obelisk']; // 荷魯斯之眼、方尖碑
function ctlWeight(id) {
  const d = ITEMS[id];
  const el = d.kind === 'buf' ? d.elemOf : weaponFam(id);
  if (d.kind === 'buf' && el && tal(`banElem_${el}`)) return 0;
  if (CRIT_RELICS.includes(id) && !critOn()) return 0; // 工單30：還沒點 I13 暴擊模組，不抽暴擊遺物（沒點時暴擊被歸零，買了沒用）
  let k = 1;
  if (el && tal(`boostElem_${el}`)) k *= tal(`boostElem_${el}`);
  if (tal(`boostItem_${id}`)) k *= tal(`boostItem_${id}`);
  return k;
}
function shopWeight(id, w) {
  const base = itemWeight(id, w) * ctlWeight(id);
  const sk = tal('shapePick') ? talState().shape : null;
  return sk && shapeKind(id) === sk ? base * TALENT_RULE.shapeBoost : base;
}
// 商店售價：天賦「老主顧」二階以上便宜
function shopPrice(o) {
  const p = itemPrice(o.id, o.tier);
  return o.tier >= 2 ? Math.max(1, Math.round(p * (1 - tal('tierCut')))) : p;
}
// 商店鎖定（工單17：改成次數）：鎖不用錢；每局次數＝1＋天賦「鎖定次數 +1」（最多 5）
// 鎖住後第一次刷新或進下一波（真的留住東西）才扣 1 次；之後再刷新不再扣；還沒扣就打開鎖，次數退回
function lockMax() { return Math.min(SHOP_LOCK.max, SHOP_LOCK.start + tal('lockN')); }
function lockPending() { return (G.locks || []).filter((l, i) => l && !(G.lockPaid && G.lockPaid[i])).length; }
function lockLeft() { return Math.max(0, lockMax() - (G.lockUsed || 0) - lockPending()); }
function allLocked() { return G.slots > 0 && G.shop.slice(0, G.slots).every((o, i) => o && G.locks[i]); }
function toggleLock(i) {
  if (G.phase !== 'shop' || !G.shop[i]) return false;
  if (!G.lockPaid) G.lockPaid = [];
  if (G.locks[i]) { G.locks[i] = false; G.lockPaid[i] = false; typeof sfx === 'function' && sfx('lock'); renderUI(); return true; } // 打開鎖：還沒扣的次數退回
  if (lockLeft() <= 0) { toast(`這一局的鎖定次數用完了（${lockMax()} 次，點天賦「鎖定次數」可以加）`); return false; }
  G.locks[i] = true; G.lockPaid[i] = false;
  typeof sfx === 'function' && sfx('lock'); // 工單66
  toast(`${iconHTML('ic_lock', '🔒')} 鎖住了，刷新和下一波都還在（剩 ${lockLeft()} 次）`);
  renderUI();
  return true;
}
function rollOne() {
  const first = Math.random() < SHOP_ODDS.atkShare ? ATK_IDS : BUF_IDS;
  const id = pickWeighted(first, G.wave, shopWeight) || pickWeighted(first === ATK_IDS ? BUF_IDS : ATK_IDS, G.wave, shopWeight); // 工單30：那一類全部是 0 就換另一類
  if (!id) return null; // 兩類都抽不到：這格空著
  const odds = shopOdds(); // 工單15：1～5 階基本機率表，天賦 tierLuck 可調高高階；工單42：冥界開局那一波用 HELL.startTierOdds
  let r = Math.random(), tier = 1;
  for (let t = 0; t < odds.length; t++) { if (r < odds[t]) { tier = t + 1; break; } r -= odds[t]; }
  const edge = rollEdge(id); // 工單22：點了編譯系統，武器有機率帶編譯邊
  return edge ? { id, tier, edge } : { id, tier };
}
// 工單70 #10：「5 格商店」來源＝測試模式作弊面板可以改 SHOP_SLOTS（start／max），改過的數字存在手機裡、每次開測試模式都套用。
//  正常玩最多 3 格（工單50），程式寫死上限 3，作弊面板改了也不會超過；舊存檔的格數也照這個上限
const SHOP_SLOTS_HARD = 3;
function shopSlotN() { return Math.min(SHOP_SLOTS_HARD, SHOP_SLOTS.max, ECON.shopSlots + tal('shopSlot')); }
// 工單50：機率操控大天賦 CTLX「越級刷新」：刷新商店時每格有機率直接高一階（最高 5 階）
function tierUpRoll(o) {
  const up = tal('shopTierUp');
  if (!o || !up || o.tier >= TIER_MAX || Math.random() >= up) return o;
  return Object.assign({}, o, { tier: o.tier + 1, tierUp: true });
}
function rollShop(re = false) {
  const old = G.shop || [];
  if (!G.locks) G.locks = [];
  if (!G.lockPaid) G.lockPaid = [];
  G.shop = [];
  for (let i = 0; i < G.slots; i++) {
    if (G.locks[i] && old[i]) { // 鎖住的那格不換；第一次真的留住才扣 1 次
      G.shop.push(old[i]);
      if (!G.lockPaid[i]) { G.lockPaid[i] = true; G.lockUsed = (G.lockUsed || 0) + 1; }
    } else { G.locks[i] = false; G.lockPaid[i] = false; G.shop.push(re ? tierUpRoll(rollOne()) : rollOne()); }
  }
  G.shopSel = -1;
  edgeFirstTip();
}
// 工單54 C2：玩家第一次看到編譯邊（商店刷出帶編譯邊的武器）跳一次短提示；看過就記在 META，之後不再跳
function edgeFirstTip() {
  if (META.edgeTip || !G.shop.some(o => o && o.edge)) return;
  META.edgeTip = 1; saveMeta();
  setTimeout(() => toast('<b>新東西：編譯邊！</b><br>武器外框上那一段彩色的邊<br>貼上同屬性的遺物，武器就帶那個屬性', 4200), 400);
}

// 工單59 B3：武器滿了還拿武器：武器標籤閃一下、跳一句說明
function wcapWarn() {
  const el = document.querySelector('[data-part="wcap"]');
  if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  toast(`武器已滿，點天賦「武器上限」可以加`, 2200);
}
// 工單14 追加：武器數量上限。到上限時武器不能買，但買了能直接合成的還是可以買。回傳不能買的原因（能買回傳 null）
function cantBuy(o) {
  if (ITEMS[o.id].kind === 'atk' && weaponCount() >= weaponCap() && !twinOf(o.id, o.tier)) return `武器已滿 ${weaponCount()}/${weaponCap()} 把（點天賦「武器上限」可以加）`;
  return null;
}
function buy(i) {
  const o = G.shop[i];
  if (!o || G.phase !== 'shop') return false;
  const cost = shopPrice(o);
  if (G.gold < cost) { toast('算力不夠'); return false; }
  const d = ITEMS[o.id];
  const why = cantBuy(o);
  if (why) { wcapWarn(); return false; } // 工單59 B3
  const capFull = d.kind === 'atk' && weaponCount() >= weaponCap();
  const spot = capFull ? null : findSpot(o.id);
  let it;
  if (!spot) {
    // 背包滿了（或武器到上限）：如果有同名同階的，直接買下來合成
    const twin = twinOf(o.id, o.tier);
    const probe = makeItem(o.id, o.tier, 0, 0);
    if (!twin && resFits(probe)) { // 工單15：背包放不下就放暫存區（工單41：照形狀找位置）
      G.gold -= cost;
      it = probe;
      if (o.edge) it.edge = Object.assign({}, o.edge);
      resPut(it);
      G.shop[i] = null; if (G.locks) G.locks[i] = false; if (G.lockPaid) G.lockPaid[i] = false; G.shopSel = -1;
      typeof sfx === 'function' && sfx('buy'); // 工單66
      toast('背包滿了，先放進暫存區');
      hideTip(); renderUI();
      return true;
    }
    if (!twin) { toast(resFullMsg(probe)); return false; }
    G.gold -= cost;
    twin.tier++;
    twin.flash = FXLIB.tierup.P.start;
    mergeFx(twin);
    mergeEdge(twin, o); // 工單22：合成時留下來的那件沒編譯邊，才拿另一件的
    it = twin;
    toast(`買來直接合成！${d.name} ${tierTxt(twin.tier)}`);
  } else {
    G.gold -= cost;
    it = makeItem(o.id, o.tier, spot.x, spot.y, spot.rot);
    if (o.edge) it.edge = Object.assign({}, o.edge);
    G.items.push(it); edgeArm(); // 工單58：玩家放上去那一下，編譯邊對上才爆
    typeof sfx === 'function' && sfx('buy'); // 工單66
  }
  G.shop[i] = null;
  if (G.locks) G.locks[i] = false;
  if (G.lockPaid) G.lockPaid[i] = false;
  G.shopSel = -1;
  G.selected = it.uid;
  it.flash = 1;
  hideTip();
  renderUI();
  return true;
}

// 刷新價錢：同一波第 n 次刷新照 REROLL07，再扣天賦「商店刷新 II」；工單71：拿掉「從章節進場那一波固定 1 算力」，跟平常一樣算
function rerollPrice() { return Math.max(0, ECON.rerollCost(G.rerolls) - tal('rerollCut')); } // 天賦「商店刷新 II」便宜 1 算力
// 工單14：刷新要先點「商店刷新 I」（每波 3 次），「商店刷新 II」再 +3 次
function rerollMax() { return tal('rerollUnlock') + tal('rerollMax') + (hellStart() ? HELL.startRerollBonus : 0); } // 工單42：冥界開局那一波多 24 次
// 工單42（平衡單12 #7）：冥界開局那一波（第 61 波）
function hellStart() { return !!G && G.startWave > CHAPTER_N * CHAPTER_WAVES && G.wave === G.startWave; }
function shopOdds() { return hellStart() ? HELL.startTierOdds.slice() : tierOdds(G.wave, tal('tierLuck')); }
function reroll() {
  if (G.phase !== 'shop') return;
  if (!tal('rerollUnlock')) { toast('要先點天賦「商店刷新 I」'); return; }
  if (G.rerolls >= rerollMax()) { toast(`這一波刷新 ${rerollMax()} 次用完了`); return; }
  if (allLocked()) { toast(G.slots > 1 ? '格子都鎖住了，先打開一格才能刷新' : '這格鎖住了，先打開才能刷新'); return; }
  const cost = rerollPrice();
  if (G.gold < cost) { toast('算力不夠'); return; }
  G.gold -= cost;
  G.rerolls++;
  G.rrN = (G.rrN || 0) + 1; G.rrGold = (G.rrGold || 0) + cost; // 工單70 #26：整局刷新幾次、花多少
  rollShop(true);
  typeof sfx === 'function' && sfx('reroll'); // 工單66
  hideTip();
  renderUI();
}

function selectedItem() { return G.items.find(i => i.uid === G.selected) || (G.reserve || []).find(i => i && i.uid === G.selected); }

function sell(it0) {
  const it = it0 && it0.uid ? it0 : selectedItem();
  if (!it || G.phase !== 'shop') return;
  const v = sellPrice(it.id, it.tier);
  G.gold += v;
  sellFly(v);
  typeof sfx === 'function' && sfx('sell'); // 工單66
  takeOut(it);
  G.selected = null;
  G.statCache = new Map();
  hideTip();
  renderUI();
}

// 工單61 F12：賣掉那一下：從「出售」鈕飛一個「+N 算力」到頂欄的算力
function sellFly(v) {
  const b = $('btnSell'), g = $('sGold'); if (!b || !g) return;
  const st = $('stage').getBoundingClientRect(), rb = b.getBoundingClientRect(), rg = g.getBoundingClientRect();
  const P = r => ({ x: (r.left + r.width / 2 - st.left) / stageK, y: (r.top + r.height / 2 - st.top) / stageK });
  const a = P(rb), z = P(rg);
  const el = document.createElement('div'); el.className = 'sell-fly';
  el.innerHTML = `+${v}<img class="ic" src="img/A102.png" alt="算力">`;
  el.style.left = `${a.x}px`; el.style.top = `${a.y}px`;
  $('stage').appendChild(el);
  el.animate([{ transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1, offset: 0.25 }, { transform: `translate(calc(-50% + ${z.x - a.x}px), calc(-50% + ${z.y - a.y}px)) scale(.8)`, opacity: 0.9 }], { duration: 750, easing: 'cubic-bezier(.5,0,.6,1)' }).onfinish = () => { el.remove(); const gp = g.parentElement; gp.classList.remove('bump'); void gp.offsetWidth; gp.classList.add('bump'); };
}
function rotate() { rotateItem(selectedItem()); }
function rotateItem(it) {
  if (!it || G.phase !== 'shop') return false;
  if (!G.items.includes(it)) { // 工單41：暫存區裡的也照形狀轉：原地或旁邊放得下才轉
    const nr = (it.rot + 1) % 4, nc = rotCells(ITEMS[it.id].cells, nr);
    if (cellsKey(nc) === cellsKey(it.cells)) { toast('這個轉了一樣'); return false; }
    for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1], [1, -1], [-1, 1]]) {
      if (resCanPlace(it.x + dx, it.y + dy, nc, it.uid)) { setRot(it, nr); it.x += dx; it.y += dy; it.flash = 0.4; renderUI(); return true; }
    }
    toast('暫存區空間不夠轉'); return false;
  }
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
  edgeArm(); // 工單58：轉向也是玩家放的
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
      if (a.tier >= maxTier()) continue;
      const b = G.items.find(c => c !== a && c.id === a.id && c.tier === a.tier);
      if (b) { a.tier++; a.flash = FXLIB.tierup.P.start; mergeFx(a); mergeEdge(a, b, false); G.items = G.items.filter(i => i !== b); n++; found = true; break; }
    }
  }
  G.selected = null;
  hideTip();
  toast(n ? `合成了 ${n} 次` : '沒有可以合的');
  renderUI();
  return n;
}

// 工單10：五種屬性特效現在第幾級（看背包這個屬性的總加成、拿過的特別選項、點了的屬性天賦；門檻在 data.js 的 ELEM_FX_LV）
function elemFxScore() {
  const L = ELEM_FX_LV, sum = {}, out = {};
  for (const k of ELEM_KEYS) sum[k] = 0;
  const lk = links();
  for (const w of G.items) if (ITEMS[w.id].kind === 'atk') { const s = weaponStats(w, lk); for (const k of ELEM_KEYS) sum[k] += s.elem[k] || 0; }
  const lit = typeof talState === 'function' && typeof META !== 'undefined' && META ? talState().lit : [];
  for (const k of ELEM_KEYS) {
    const re = new RegExp(`^${{ fire: 'FIR', ice: 'ICE', poison: 'POI', bolt: 'BLT', curse: 'CUR' }[k]}\\d+$`);
    const nt = lit.filter(id => re.test(id)).length;
    out[k] = sum[k] / L.unit[k] + ((G.elemPicks || {})[k] || 0) * L.pick + nt * L.talent;
  }
  return out;
}
function calcElemLv() {
  const sc = elemFxScore(), L = ELEM_FX_LV, out = {};
  const F = FXLIB.aura.P.force; // 工單26：控制台可以強制幾級（0＝照算的）
  for (const k of ELEM_KEYS) out[k] = F ? F : G.elemLvForce && G.elemLvForce[k] ? G.elemLvForce[k] : sc[k] >= L.lv3 ? 3 : sc[k] >= L.lv2 ? 2 : 1;
  G.elemScore = sc;
  FX.ELEM_LV = out;
  return out;
}
let elemLvT = 0;
function tickElemLv(dt) {
  FX.busyN = G.monsters.length;
  elemLvT -= dt;
  if (elemLvT <= 0) { elemLvT = 0.5; calcElemLv(); }
}
// 合成升階特效（工單09）：背包上畫閃光＋光圈；合到 5 階整個畫面亮一下
// 工單62 C1：合成特效用哪個屬性色：天生屬性 → 編譯邊的屬性 → 屬性遺物；都沒有＝null（青／金）
function itemFxElem(it) { const d = ITEMS[it.id]; return d.born || (it.edge && it.edge.el) || (d.buff === 'elem' ? d.elemOf : null) || null; }
function mergeFx(it) {
  if (!G.mergeFx) G.mergeFx = [];
  const t = fxMergeTime(it.tier, FX.MERGE_STYLE);
  G.mergeFx.push({ uid: it.uid, tier: it.tier, t, max: t, style: FX.MERGE_STYLE, seed: Math.random() * 6 });
  typeof sfx === 'function' && sfx('merge', { big: it.tier >= TIER_MAX }); // 工單66：合成（合到最高階多一聲鈴）
  if (it.tier >= TIER_MAX) {
    FXLIB.tierup.screenCss($('mergeFlash')); // 工單24：升到最高階整個畫面亮一下（fxlib/general/tierup.js）
  }
}
function tickMergeFx(dt) {
  if (!G.mergeFx || !G.mergeFx.length) return;
  for (const e of G.mergeFx) e.t -= dt;
  G.mergeFx = G.mergeFx.filter(e => e.t > 0);
}
function tryMerge(src, dst) {
  if (src === dst || src.id !== dst.id || src.tier !== dst.tier) return false;
  if (dst.tier >= maxTier()) { toast(maxTier() < TIER_MAX ? `合成上限 ${maxTier()} 階（點天賦可以解鎖）` : '已經是最高階'); return false; }
  dst.tier++;
  dst.flash = FXLIB.tierup.P.start;
  mergeFx(dst);
  mergeEdge(dst, src); // 工單22：留下來的（被疊上去的）有編譯邊用它的，沒有才拿拖過來那件的
  edgeDisarm(); // 工單58：合成後重算不爆
  takeOut(src);
  G.selected = dst.uid;
  toast(`合成！${ITEMS[dst.id].name} ${tierTxt(dst.tier)}`);
  return true;
}

/* ---------------- 戰鬥 ---------------- */
// 先把下一波的怪排好（買東西的時候可以預告：有哪些怪、各幾隻）
function planWave() {
  const w = G.wave;
  const n = isBossWave(w) ? Math.ceil(waveCount(w) * BAL.bossCount) : waveCount(w);
  const mix = waveMix(w);
  const q = [];
  for (let i = 0; i < n; i++) {
    let r = Math.random(), type = 'scarab';
    for (const [k, p] of Object.entries(mix)) { if (r < p) { type = k; break; } r -= p; }
    q.push(type);
  }
  if (isBossWave(w)) { const A = FIGHT60.bossAfter; q.splice(Math.min(q.length, A[0] + Math.floor(Math.random() * (A[1] - A[0] + 1))), 0, `boss${bossChapter(w)}`); } // 工單60 A1：王排在前 2～3 隻小怪後面（以前插在正中間，打到一半才出來）
  G.next = { wave: w, queue: q };
}
function startWave() {
  if (G.phase !== 'shop') return;
  if (G.edgePick) { showEdgePick(); toast('先點一條編譯邊留下，才能開打'); return; } // 工單60 C3
  if (window.PHK_LAYOUT && PHK_LAYOUT.exit) PHK_LAYOUT.exit(); // 工單53 F5：排版模式開著就先退出
  if (G.table && G.table.length) tableFlush(); // 工單61 F11：桌上沒放回的：先塞暫存區 → 再自動放回背包 → 還放不下的留在桌上（這波不上場）
  if (!G.items.some(i => ITEMS[i.id].kind === 'atk')) { toast('背包裡要有武器'); return; }
  if (isBossWave(G.wave)) { // 工單61 C2：每章王關開打時的每秒傷害（跟排背包看到的同一套算法；重打同一關只記最後一次）
    G.bossDps = (G.bossDps || []).filter(o => o.w !== G.wave); G.bossDps.push({ w: G.wave, ch: bossChapter(G.wave), dps: Math.round(layoutDps()) });
  }
  G.rewindSnap = saveData(); // 工單15 廣告回溯：記住開打前的樣子
  G.packSnap = new Map(G.items.map(w => [w.uid, { x: w.x, y: w.y, rot: w.rot, tier: w.tier, edge: w.edge ? Object.assign({}, w.edge) : null }])); // 工單75：開打時每件道具的樣子，打完照這個還原
  G.waveDone = false;
  tutDone();
  G.phase = 'fight';
  G.bossActT = null; // 工單70 #20
  G.eShieldUsed = false; G.eShieldT = 0; // 工單70 #24：緊急護盾每波一次
  // 工單60 A2：王相關的暫存狀態每波開打都清乾淨（死掉→回到開打前重打時，不留上一場的王招、登場特寫、血條）
  if (G.qte && typeof qteAbort === 'function') qteAbort();
  G.qte = null; G.qteEnd = null; G.qteBonus = 0; G.intro = null; G.bossM = null; G.hitStop = 0;
  G.statCache = new Map();
  G.waveStartLife = G.life;
  G.waveT = 0;
  G.why = { base: {}, qte: 0, dmg: [] }; // 工單69：輸掉原因（這波誰打基地、王招停火、每秒輸出）
  G.berserk = false;
  G.closestX = FIELD_W;
  G.selected = null;
  G.healWin = 0; G.healUsed = 0; G.leechUsed = 0; G.leechShow = 0; G.leechT = 0; G.healFx = [];
  G.dogs = new Map(); G.spiders = new Map(); G.wormPops = []; G.drills = []; G.sweeps = []; G.toxic = []; G.fires = [];
  G.launchT0 = G.time; // 工單34：召喚物從背包格子飛出去
  G.elemItems = countElemItems(); // 每件這個屬性的裝備 +5% 觸發機率
  G.comboHas = packElems(); // 組合天賦看這一波背包裡有哪幾種屬性的武器
  G.allies = []; G.fireWaveT = 0; G.fireWaves = []; G.burnSecs = 0;
  { // 全隊火 DPS（FIR10 火浪、FIR14 隕石用）、我方平均武器單發傷（CUR13 木乃伊撲咬用）
    const lk = links(); let fd = 0, hs = 0, hn = 0, br = 0;
    for (const w of G.items) if (ITEMS[w.id].kind === 'atk') { const st = weaponStats(w, lk); hs += st.dmg; hn++; if ((st.elem.fire || 0) > 0) { fd += weaponDpsRaw(w, st); br = Math.max(br, st.dmg * st.elem.fire * (1 + tal('burnDmg'))); } }
    G.fireDps = fd; G.fireBurnRef = br; G.avgHit = hn ? hs / hn : 0;
  }
  // 天賦「零錢」：每波開始多拿金幣
  if (tal('waveGold')) G.gold += tal('waveGold');
  // 天賦 BLT14「沙暴雷霆」：每 6 秒劈血最多的 3 隻（各吃 1.6× 總DPS，跟著這一波開打時的總戰力）
  G.stormT = 0; G.stormDmg = tal('thunderStorm') ? totalPower(G.items, G.bonus, true) * TALENT_RULE.thunderStorm.mul : 0;
  hideTip();
  const w = G.wave;
  if (!G.next || G.next.wave !== w) planWave();
  G.queue = G.next.queue.slice();
  G.spawnT = 0.6;
  G.sandT = 0; G.fogT = 0; G.sandUids = null;
  const ent = isBossWave(w) && CHAPTERS[bossChapter(w)] && CHAPTERS[bossChapter(w)].enter;
  G.banner = { text: ent || (isBossWave(w) ? '王來了！' : waveName(w)), t: ent ? 2.6 : 1.6, boss: isBossWave(w), sub: ent ? `${bossFull(bossChapter(w))} 登場` : null };
  for (const it of G.items) it.cd = rand(0.1, 0.5);
  typeof sfx === 'function' && sfx('wave'); // 工單66
  renderUI();
}

// 工單14：血量＝基礎 × 波數倍率；王再乘首通倍率（打過該章回 1.35）；第 1 章削弱格扣血量；抗性、弱點看章節
function monHp(type, w) {
  const d = MONSTERS[type], c = bossChapter(w);
  let hp = d.hp * hpScale(w);
  if (d.boss) hp *= (META.bossNew || []).includes(c) ? FORMULA.bossRepeat : FORMULA.bossFirst[c];
  if (w > CHAPTER_N * CHAPTER_WAVES) hp *= HELL.hpMul; // 工單42：無盡血量係數
  const cut = tal(`bossHpCut_${c}`);
  if (cut && (d.boss || d.ch === c || c === 1)) hp *= Math.max(0.1, 1 - cut); // 第 1 章的「同章新怪」就是甲蟲、胡狼、木乃伊
  return Math.max(1, Math.round(hp));
}
function monAtk(type, w) { return Math.round(MONSTERS[type].atk * atkScale(w) * 10) / 10; }
// 工單27：怪停在哪：身體前緣（圖寬的 front 成）頂到防火牆，再前後隨機錯開一點
function stopAt(m) {
  const H = FXLIB.hero.P;
  if (m.halfW == null) m.halfW = monsterBox(m).dw;
  return H.fwX + m.halfW * H.front + (m.sj || 0) * H.jit;
}
function spawn(type, at = null) {
  const d = MONSTERS[type];
  const hp = monHp(type, G.wave);
  const c = bossChapter(G.wave), res = d.nmon ? d.resist : chResist(c); // 工單17：新怪的弱點、抗性看自己
  const lane = at ? at.lane : d.boss ? (BAL.bossLane - BAL.lane[0]) / (BAL.lane[1] - BAL.lane[0]) : Math.random();
  G.monsters.push({
    type, hp, maxHp: hp, lane, skT: 0, skN: 0, age: 0, hitN: 0, bornT: G.time, // bornT：工單70 #26 王打幾秒
    x: at ? at.x : FIELD_W + 24, y: laneY(lane),
    spd: d.spd * spdScale(G.wave) * rand(0.92, 1.08),
    atk: monAtk(type, G.wave), ch: c, res, weak: d.nmon ? d.weak : CHAPTERS[c].weak,
    res1: Object.keys(res).sort((a, b) => res[b] - res[a]).find(k => res[k] > 0) || null,
    hitT: 0.15, // 一到門口馬上打第一下
    flash: 0, attacking: false, seed: Math.random() * 10, lungeT: 0, shakeT: 0, zapT: 0,
    stopX: STOP_X + d.size + rand(0, 26), sj: Math.random(), // 工單27：停的位置改成每幀照防火牆算（stopAt）
  });
  if (d.stay != null && !at) { // 工單60 B4：噬魂蟲巢不走進場，直接在要站的位置從沙裡升起，之後完全不動
    const hm = G.monsters[G.monsters.length - 1];
    hm.standX = FXLIB.hero.P.fwX + d.stay + (hm.sj - 0.5) * d.stayJit; hm.x = hm.standX;
    hm.riseT = hm.riseMax = FIGHT60.hiveRise;
    sandBurst(hm, 22);
  }
  if (d.boss) {
    const bm = G.monsters[G.monsters.length - 1];
    if (!at) { // 工單60 A1：登場特寫一出來就播；王排在前面那幾隻小怪後面（不會跑到剛進場的小怪前面）
      const behind = G.monsters.reduce((mx, o) => o !== bm && o.hp > 0 && !MONSTERS[o.type].stay ? Math.max(mx, o.x + 14) : mx, 0);
      const inX = FIELD_W - monsterBox(bm).dw * 0.5 - 8; // 工單70 #14：整隻在畫面裡（以前 0.46 → 身體右邊 4 成在畫面外）
      bm.x = Math.max(inX, behind);
      const I = FXLIB.boss.P.intro;
      if (I.on && G.phase === 'fight' && !bm.introDone && bm.x <= inX + 0.5) { bm.introDone = true; G.intro = { m: bm, e: 0 }; typeof sfx === 'function' && sfx('bossIn'); } // 工單66：王登場
    }
    bossInit(bm); // 工單20：王的技能
  }
}

/* ---------------- 工單46：遠程怪（數字在 balance.js 的 MON_RANGED，子彈特效 fxlib/game/ranged.js） ---------------- */
// 走到防火牆右邊 stand 像素就停（不排隊、不被防火牆擋），每 every 秒射一發；打到主角才扣血（照 hurtBase，減傷、緊急護盾都算）
function rangedStep(m, dt) {
  const R = MON_RANGED[m.type];
  if (m.standX == null) m.standX = FXLIB.hero.P.fwX + R.stand + (m.sj - 0.5) * R.jit;
  m.attacking = false; m.waiting = false; m.qRank = null;
  if (m.x > m.standX) {
    const slow = Math.min(m.slowT > 0 ? Math.max(0.1, 1 - TALENT_RULE.iceSlow - tal('slowUp')) : 1, m.fslowT > 0 ? 1 - FROST_SLOW.pct : 1);
    const cslow = m.curseT > 0 && !G.berserk ? 1 - tal('curseSlow') : 1;
    m.x = Math.max(m.standX, m.x - m.spd * lineSpd(m) * slow * cslow * (G.berserk ? BAL.berserk.spd : 1) * dt);
    m.shootIn = R.first; // 剛站好：砲口先亮 first 秒再射第一發
    return false;
  }
  m.shootIn = (m.shootIn == null ? R.first : m.shootIn) - dt;
  if (m.shootIn > 0) return false;
  m.shootIn = R.every * (G.berserk ? BAL.berserk.hit : 1);
  const mz = rangedMuzzle(m), B = BAL.berserk;
  const atk = m.atk * (G.berserk ? B.atk + B.atkUp * Math.floor((G.waveT - BAL.berserkAt) / B.every) : 1);
  if (!G.mshots) G.mshots = [];
  G.mshots.push({ m, x: mz.x, y: mz.y, atk, col: R.shotCol });
  m.lungeT = 0.4; // 射的時候往前頓一下（跟近戰撲上去同一個動作）
  if (!G.rfx) G.rfx = [];
  if (G.rfx.length < 40) G.rfx.push({ kind: 'muzzle', x: mz.x, y: mz.y, col: R.shotCol, t: 0.18, max: 0.18 });
  return false;
}
function rangedMuzzle(m) { const b = monsterBox(m); return { x: m.x - b.dw * 0.38, y: b.top + b.dh * 0.45 }; }
function rangedHitPt() { return { x: PLAYER_X + 8, y: PLAYER_Y - 34 }; }
function stepMonShots(dt) {
  const T = rangedHitPt(), v = MON_RANGED.shotSpd;
  for (const sh of G.mshots) {
    const dx = T.x - sh.x, dy = T.y - sh.y, d = Math.hypot(dx, dy), step = v * dt;
    sh.vx = dx; sh.vy = dy;
    if (d > step) { sh.x += dx / d * step; sh.y += dy / d * step; continue; }
    sh.done = true;
    if (!G.rfx) G.rfx = [];
    if (G.rfx.length < 40) G.rfx.push({ kind: 'hit', x: T.x, y: T.y, col: sh.col, t: 0.3, max: 0.3 });
    if (G.phase === 'fight' && hurtBase(sh.m, sh.atk)) { G.mshots = []; return true; }
  }
  G.mshots = G.mshots.filter(s => !s.done);
  return false;
}
function drawRanged(c) {
  const FX = FXLIB.ranged;
  for (const m of G.monsters) { // 快射之前砲口蓄力發光
    if (m.hp <= 0 || !MONSTERS[m.type].ranged || m.x > m.standX + 0.5 || m.shootIn == null || m.shootIn > FX.P.aimT || (m.frozenT > 0) || (m.stunT > 0)) continue;
    const mz = rangedMuzzle(m);
    FX.aim(c, mz.x, mz.y, 1 - m.shootIn / FX.P.aimT, MON_RANGED[m.type].shotCol);
  }
  if (G.mshots) for (const sh of G.mshots) FX.shot(c, sh.x, sh.y, sh.vx || -1, sh.vy || 0, G.time, sh.col);
  if (G.rfx) for (const f of G.rfx) FX[f.kind](c, f.x, f.y, 1 - f.t / f.max, f.col);
}
// 空中武器（無人機）先打遠程怪：畫面裡有遠程怪就挑最前面那隻
function airTarget(list) {
  let f = null;
  for (const m of list) if (m.hp > 0 && MONSTERS[m.type].ranged && m.x <= hitX() && (!f || m.x < f.x)) f = m;
  return f;
}
// 工單60 B2：擊退霸體：被擊退一次（退 1 像素以上才算）後 FIGHT60.kbImmune 秒內不會再被擊退，傷害照吃；所有會擊退的武器都走這裡
function knockBack(m, px) {
  if (m.kbUntil > G.time || MONSTERS[m.type].stay != null) return false; // 蟲巢站著完全不動
  m.x = Math.min(FIELD_W + 10, m.x + px); m.attacking = false;
  if (px >= 1) m.kbUntil = G.time + FIGHT60.kbImmune;
  return true;
}
function sandBurst(m, n) { // 工單60 B4：蟲巢腳下噴一圈沙粒
  if (G.particles.length > 380) return;
  const b = monsterBox(m);
  for (let i = 0; i < n; i++) { const a = rand(Math.PI * 1.05, Math.PI * 1.95); G.particles.push({ x: m.x + rand(-b.dw * 0.4, b.dw * 0.4), y: b.bottom - 2, vx: Math.cos(a) * rand(30, 90), vy: Math.sin(a) * rand(40, 120), life: rand(0.4, 0.8), color: pick(['#d9b36a', '#c49a52', '#e8cf95', '#a8803f']), floor: b.bottom + 3, dust: rand(3, 6) }); }
}
function hitX() { return FIELD_W * FIGHT60.hitLine; } // 工單60 B1／工單61 G1：紅線（從左邊算戰場寬度 88%）：怪的中心走過這條線才能被打
function lineSpd(m) { return m.x > hitX() ? FIGHT60.outSpd : FIGHT60.inSpd; } // 工單61 G2：紅線外走快、線內照 inSpd
function aliveTargets(rangeX = hitX()) {
  return G.monsters.filter(m => m.hp > 0 && m.x < rangeX).sort((a, b) => a.x - b.x);
}

/* ---------------- 打擊感（只管畫面，不動數字） ---------------- */
function ensureFx() {
  if (!G.corpses) G.corpses = [];
  if (!G.puddles) G.puddles = [];
  if (!G.wfx) G.wfx = new Map();
  if (G.screenShake == null) { G.screenShake = 0; G.baseShake = 0; }
}
// 傷害數字（工單72 二）：數字一律過 fmtNum；同一隻怪 0.2 秒內同色合成一個；同一隻怪的數字往上、左右錯開；
//  畫面上數字最多 DMG_TXT.max 個，滿了先丟最小的；顏色＝屬性色（沒屬性白字），暴擊變大加框、顏色也跟屬性
const DMG_TXT = { merge: 0.2, max: 30, stepY: 14, dx: [0, -22, 22, -11, 11, 0], tries: 12 }; // 工單72 二-2：同色 0.2 秒內合併、畫面最多 30 個、往上一格 14、左右錯開、最多找 12 個位置
function dmgTxtRoom(v) { // 滿了：丟掉畫面上最小的那個（比這個還小才丟），回傳有沒有位子
  const nums = G.texts.filter(t => t.val != null && !t.shardSum);
  if (nums.length < DMG_TXT.max) return true;
  let lo = null; for (const t of nums) if (!lo || t.val < lo.val) lo = t;
  if (!lo || lo.val >= v) return false;
  G.texts.splice(G.texts.indexOf(lo), 1); return true;
}
// 工單72 二-2：這個位置（中心 x,y、寬 w、高 h）有沒有被畫面上的字佔掉
function txtBox(t) { const n = `${t.txt}`.length, sz = t.size || 14; if (t.crit) return { x: t.x, y: t.y, w: n * sz * 0.62 + 22, h: sz + 16 }; const top = t.y - sz * 0.9 - (t.hk === 'weak' ? 13 : 0), bot = t.y + 3; return { x: t.x, y: (top + bot) / 2, w: Math.max(n * sz * 0.62 + 6, t.hk === 'weak' ? 30 : 0), h: bot - top }; } // 一般數字：字底在 y（上面多一行「弱點」小字）；暴擊：中心在 y
function txtFree(x, y, w, h) { return !G.texts.some(t => { if (t.shardSum) return false; const o = txtBox(t); return Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < (o.h + h) / 2; }); }
function fxDamageText(m, dmg, crit, color, hk = null) {
  if (SETTINGS.dmgNum === false) return; // 工單70 #18：設定「傷害數字」關掉就不跳（預設開）
  if (!(dmg > 0)) return;
  const b = monsterBox(m);
  if (crit) {
    // 暴擊數字同時最多 3 個；找一個不會跟別的暴擊數字（連同爆炸星）重疊的位置，找不到就不顯示
    const crits = G.texts.filter(t => t.crit);
    if (crits.length >= 3) return;
    const txt = fmtNum(dmg), size = MONSTERS[m.type].boss ? 28 : 24;
    const halfW = s => (s.txt.length * s.size * 0.62 + 22) / 2, halfH = s => (s.size + 16) / 2;
    const me = { txt, size };
    const y0 = b.top - 24;
    for (const [dx, dy] of [[0, 0], [0, -34], [-48, -16], [48, -16], [0, -68]]) {
      const x = Math.min(FIELD_W - halfW(me), Math.max(halfW(me), m.x + dx)), y = y0 + dy;
      if (G.texts.some(t => { if (t.shardSum) return false; const o = txtBox(t); return Math.abs(o.x - x) < o.w / 2 + halfW(me) && Math.abs(o.y - y) < o.h / 2 + halfH(me); })) continue; // 工單72 二-2：也避開一般數字、護盾字
      if (!dmgTxtRoom(dmg)) return;
      G.texts.push({ x, y, txt, val: dmg, color: '#ffd34d', ecol: color && color !== '#fff' && color !== '#ffffff' && color !== DMG_RES_COLOR ? color : null, size, t: 0.9, max: 0.9, crit: true });
      return;
    }
    return;
  }
  const old = G.texts.find(t => t.mon === m && t.color === color && t.hk === hk && t.max - t.t < DMG_TXT.merge);
  if (old) { old.val += dmg; old.txt = fmtNum(old.val); old.pop = 0.12; if (hk === 'weak') old.shake = 0.3; return; }
  if (!dmgTxtRoom(dmg)) return;
  const size = hk === 'weak' ? 20 : hk === 'res' ? 11 : 14, txt = fmtNum(dmg);
  // 工單72 二-2：找空位：同一隻怪往上疊、左右錯開；撞到畫面上別的字（別隻怪的數字、護盾字）就換下一個位置；都撞到就不跳（數字太多時小的先不顯示）
  const y0 = b.top - (hk === 'weak' ? 16 : 13), k0 = G.texts.filter(t => t.mon === m).length;
  const near = G.texts.filter(t => !t.shardSum && Math.abs(t.x - m.x) < 120 && Math.abs(t.y - y0) < 160).map(txtBox);
  let spot = null;
  for (let n = 0; n < DMG_TXT.tries && !spot; n++) {
    const k = (k0 + n) % DMG_TXT.dx.length, row = Math.floor((k0 + n) / DMG_TXT.dx.length) % 2;
    const x = Math.max(14, Math.min(FIELD_W - 18, m.x + DMG_TXT.dx[k] * (1 + row) + rand(-2, 2))), y = y0 - k * DMG_TXT.stepY;
    const me = txtBox({ x, y, txt, size, hk });
    if (!near.some(o => Math.abs(o.x - me.x) < (o.w + me.w) / 2 && Math.abs(o.y - me.y) < (o.h + me.h) / 2)) spot = { x, y };
  }
  if (!spot) return; // 都被佔了：這個數字不跳（數字太多時，小的、晚來的先不顯示）
  G.texts.push({ x: spot.x, y: spot.y, txt, val: dmg, mon: m, color, size, hk, shake: hk === 'weak' ? 0.3 : 0, t: hk === 'weak' ? 0.85 : 0.7, max: hk === 'weak' ? 0.85 : 0.7 });
}
// 工單72 二-1：飄字裡的長小數、很長的整數一律換成 fmtNum（安全網：每個字只換一次）
function fxTxtNum(t) {
  if (t._raw === t.txt) return t._out;
  t._raw = t.txt; t._out = typeof t.txt === 'string' ? t.txt.replace(/\d+\.\d+|\d{5,}/g, n => fmtNum(+n)) : `${t.txt}`;
  return t._out;
}
// 武器在戰場上的位置（背包換了才重排）
let wspotKey = '', wspotMap = new Map();
function weaponSpots() {
  const key = G.items.filter(i => ITEMS[i.id].kind === 'atk').map(i => `${i.uid}${i.id}@${i.x},${i.y},${i.rot}`).join(',') + '|' + Math.round(PLAYER_Y); // 工單16：照背包排法，搬動了就重排
  if (key !== wspotKey) {
    wspotKey = key; wspotMap = new Map();
    for (const p of fxWeaponLayout(G.items.filter(i => !isTower(i)), PLAYER_X, PLAYER_Y + 24, FLY_Y)) wspotMap.set(p.it.uid, p); // 工單56 B1：留在背包當塔的（特斯拉、迫擊砲…）不佔戰場的位置
  }
  return wspotMap;
}
// 蜂群：這台現在有幾隻小蜂飛在外面（母機旁邊就少畫幾隻）
function swarmOut(it) {
  let n = 0;
  for (const s of G.shots) if (s.kind === 'mini' && s.src === it && !s.bee) n++;
  return Math.min(3, n);
}
// 子彈從武器身上射出去
function muzzle(w) {
  if (isTower(w)) { w.popT = FXLIB.cooldown.P.pop.t; return w.id === 'swarm' ? cellArtPt(w, SWARM_RAIL[0], SWARM_RAIL[1]) : cellMuzzle(w); } // 工單26：塔在背包格子裡：子彈從那格射出去，格子亮一下（工單49：蜂群從機櫃右上的發射軌道口射出去）
  const p0 = weaponSpots().get(w.uid);
  if (!p0) return { x: PLAYER_X + 18, y: PLAYER_Y - 40 };
  if (w.id === 'laser') { ensureFx(); const f = G.wfx.get(w.uid); if (f) f.kick = 1; return spiderEye(spiderDrawSpot(p0) || p0); } // 工單49：光束從蜘蛛的雷射眼射出去
  const p = (p0.it.id === 'drone' && droneSpot(p0)) || satBase(p0); // 工單25：無人機在怪頭上、衛星在巡航
  ensureFx();
  const f = G.wfx.get(w.uid); if (f) f.kick = 1;
  return p.fly ? { x: p.x + p.size * 0.35, y: p.y + Math.sin(G.time * 2.4 + w.uid) * 3 } : { x: p.x + p.size * 0.35, y: p.y - p.size * 0.55 };
}
// 工單26：主角（駭客）畫多高：商店 84，戰鬥時放大（塔不站戰場了，主角放大一點）
function heroH() { const H = FXLIB.scene.P.hero; return H.h * (1 + (H.fightK - 1) * fieldG); } // 工單39：戰場不長高，主角也不放大
/* ---------------- 工單26：塔改成背包格子（挑款頁 A：冷卻畫在戰鬥時縮小的背包格子上） ---------------- */
function isTower(it) { return ITEMS[it.id].kind === 'atk' && (!FLY_WEAPONS.has(it.id) || it.id === 'swarm') && !FIELD_WALKERS.has(it.id); }
// 工單49：上戰場會跑、會走、會鑽的（機械狗、雷射蜘蛛、鑽地蠕蟲）；蜂群換成發射機櫃，留在格子裡當塔
const FIELD_WALKERS = new Set(['dog', 'laser', 'drill']);
// 那件武器在背包格子上的位置（換成戰場座標；在戰場下面，子彈從下面飛進戰場）
function cellMuzzle(w) {
  const { gx, gy } = gridOrigin(), cs = cellsOf(w);
  const x0 = Math.min(...cs.map(c => c[0])), x1 = Math.max(...cs.map(c => c[0])) + 1, y0 = Math.min(...cs.map(c => c[1]));
  const lx = gx + (x0 + x1) / 2 * CELL, ly0 = gy + y0 * CELL;
  const pr = packCanvas.getBoundingClientRect(), fr = fieldCanvas.getBoundingClientRect();
  if (!pr.width || !fr.width) return { x: PLAYER_X + 18, y: FIELD_H + 10 };
  const kx = FIELD_W / fr.width;
  return { x: (pr.left + lx * pr.width / PACK_W - fr.left) * kx, y: (pr.top + ly0 * pr.height / PACK_H - fr.top) * kx, cell: true };
}
// 工單49：A154 毒蜂發射機櫃的發射軌道口（佔圖寬、圖高的幾成；圖沒轉時：右上那格的右邊）
const SWARM_RAIL = [0.95, 0.27];
// 工單49：道具圖上某一點（沒轉之前佔圖的幾成）在戰場上的位置（跟著道具在背包裡轉的方向轉；算法跟 art.js drawItemArt 一樣）
function cellArtPt(w, fx, fy) {
  const pr = packCanvas.getBoundingClientRect(), fr = fieldCanvas.getBoundingClientRect();
  if (!pr.width || !fr.width) return cellMuzzle(w);
  const { gx, gy } = gridOrigin(), d = ITEMS[w.id], rot = ((w.rot || 0) % 4 + 4) % 4;
  const W = rot % 2 ? d.h : d.w, H = rot % 2 ? d.w : d.h, pad = CELL * (1 - CELL_LOOK.artPct) / 2;
  let lx = (fx - 0.5) * (d.w * CELL - pad * 2), lyy = (fy - 0.5) * (d.h * CELL - pad * 2);
  for (let i = 0; i < rot; i++) [lx, lyy] = [-lyy, lx]; // 順時針轉 90 度
  const px = gx + (w.x + W / 2) * CELL + lx, py = gy + (w.y + H / 2) * CELL + lyy, kx = FIELD_W / fr.width;
  return { x: (pr.left + px * pr.width / PACK_W - fr.left) * kx, y: (pr.top + py * pr.height / PACK_H - fr.top) * kx, cell: true };
}
// 子彈顏色：預設色；有主屬性（亮的編譯邊）換屬性色（工單26 二之二）
function wColor(w) { const s = wstats(w); return FXLIB.wcol.of(w.id, fxMainElem(s.elem), ELEMS); }
// 冷卻造型：設定裡選的；沒解鎖就用灰轉彩（測試模式全開）
function cdSkin() { const k = SETTINGS.cdSkin || 'gray'; return cdSkinOpen(k) ? k : 'gray'; }
// 工單26：冷卻造型照順序解鎖，每種累積看 10 次廣告（圓圈 10、能量格 20、掃描填滿 30、邊框跑光 40；遊戲裡任何廣告都算，是原本獎勵之外額外送的）；測試模式全開
function cdSkinNeed(k) { return Math.max(0, FXLIB.cooldown.P.styles.indexOf(k)) * FXLIB.cooldown.P.adUnlock; }
function cdSkinOpen(k) { return k === 'gray' || (typeof testMode !== 'undefined' && testMode.on) || (META.adSeen || 0) >= cdSkinNeed(k); }
// 背包上的塔：冷卻（灰轉彩等）、蓄力、開火閃；drawItem 之前／之後各叫一次
function towerCdBox(it, gx, gy) { return { x: gx + it.x * CELL, y: gy + it.y * CELL, w: it.w * CELL, h: it.h * CELL }; }
function towerCdP(it) { if (!(fieldK > 0.5 && G.phase === 'fight') || !isTower(it) || it.offT > 0) return null; const ev = wstats(it).every; return Math.max(0, Math.min(1, 1 - Math.max(0, it.cd) / ev)); }

// 基地被打：抖一下＋閃紅＋小火花；首領打到整個畫面輕輕震
function fxBaseHit(m, blocked) {
  ensureFx();
  G.baseShake = 0.22;
  m.lungeT = 0.4;
  fxSparks(G.particles, PLAYER_X + 14, PLAYER_Y - 30, blocked ? 4 : 7, blocked ? ['#8ff4ff', '#fff'] : ['#ffd34d', '#ff7a2e', '#fff']);
  if (MONSTERS[m.type].boss) G.screenShake = 0.25;
}

// 遺物發揮作用：背包裡那件遺物閃一下、連線亮一下（同一件最多每秒一次）
function flashRelic(b) {
  if (!b) return;
  ensureFx();
  if (!G.relicFx) G.relicFx = new Map();
  const f = G.relicFx.get(b.uid);
  if (f && G.time - f.at < 1) return;
  G.relicFx.set(b.uid, { at: G.time, t: 0.5 });
}
function flashRelics(list) { if (list) for (const b of list) flashRelic(b); }
// 工單47：安卡吸血：旁邊連著的武器打出的傷害 × 吸血比例 → 主角回血（每秒上限 ANKH_LEECH.capPerSec × 最大血量；跟殺怪回血分開算）
function ankhLeech(src, dealt) {
  if (!src || dealt <= 0 || G.phase !== 'fight' || G.life >= G.maxLife || ITEMS[src.id].kind !== 'atk') return;
  const st = wstats(src);
  if (!(st.leech > 0)) return;
  const room = G.maxLife * ANKH_LEECH.capPerSec - (G.leechUsed || 0);
  const add = Math.min(dealt * st.leech, room, G.maxLife - G.life);
  if (add <= 0) return;
  G.leechUsed = (G.leechUsed || 0) + add;
  G.life += add;
  G.leechShow = (G.leechShow || 0) + add;
  G.leechRun = (G.leechRun || 0) + add; // 這局安卡總共回了多少（統計、機器人用）
  if (!G.leechFlashT) { flashRelics(st.relics.filter(b => ITEMS[b.id].buff === 'heal')); G.leechFlashT = 0.5; }
}
// 回血跳字（累積 show 秒一起跳）＋主角身上冒金色小十字（fxlib/general/heal.js）
function stepLeech(dt) {
  if (G.leechFlashT > 0) G.leechFlashT = Math.max(0, G.leechFlashT - dt);
  G.leechT = (G.leechT || 0) + dt;
  if (G.leechT >= ANKH_LEECH.show) {
    G.leechT = 0;
    const v = Math.round((G.leechShow || 0) * 10) / 10;
    if (v >= 0.1) {
      G.leechShow = 0;
      if (G.texts.length < 40) G.texts.push({ x: PLAYER_X + 16, y: PLAYER_Y - 52, txt: `+${fmtNum(v)}`, color: FXLIB.heal.P.col, size: 16, t: 0.9 });
      if (!G.healFx) G.healFx = [];
      if (!fxLite() || G.healFx.length < 3) FXLIB.heal.burst(G.healFx, PLAYER_X + 4, PLAYER_Y - 30);
    }
  }
  if (G.healFx && G.healFx.length) { for (const f of G.healFx) f.t += dt; G.healFx = G.healFx.filter(f => f.t < f.life); }
}
// 直接扣血（詛咒會放大）；dot＝燒、毒這種持續傷害（不會擊退、不會再觸發屬性）
function damage(m, dmg, crit, src, dot = false, color = null) {
  if (m.hp <= 0 || G.phase === 'lost') return; // 工單75：同一格裡基地先倒了，後面的子彈不再打死怪拿獎勵
  if (m.x > hitX()) return; // 工單60 B1：還沒走過紅線的怪打不到（爆炸、連鎖、掃射也一樣）
  const ps = m.poison ? m.poison.length : 0;
  if (m.curseT > 0) {
    let v = m.curseP;
    if (ps && comboOk('combo_poison_curse')) v += Math.min(12, ps) * 0.015; // C02 瘟疫咒怨：每層毒 +1.5% 詛咒易傷（上限 12 層）
    dmg *= 1 + v;
    if (MONSTERS[m.type].boss) dmg *= 1 + tal('curseBoss'); // CUR10 弒王審判
  }
  if (m.frozenT > 0) dmg *= 1 + tal('frozenDmg');                          // ICE10 絕對零度
  if (ps) dmg *= 1 + ps * tal('poisonVulnPerStack');                      // POI09 蝕骨腐化
  const def = MONSTERS[m.type];
  // 工單17 新怪技能：護甲／守護光環減傷（燒、毒無視）、黃金飛鷹近戰 -20%、眼鏡蛇毒霧武器 -12%
  if (!dot) {
    const ar = (def.armor || 0) + (m.drT > 0 ? MON_SKILL.aura.dr : 0);
    if (ar > 0) dmg *= 1 - Math.min(ARMOR_CAP, ar);
    if (def.skill === 'dive' && src && ITEMS[src.id].range === 'melee') dmg *= 1 - MON_SKILL.dive.meleeDown;
  }
  if (G.fogT > 0 && src && ITEMS[src.id].kind === 'atk') dmg *= 1 - MON_SKILL.fog.dmgDown;
  dmg *= qteDmgMul(src); // 工單36：王招破解成功全武器加成、甲蟲盯上的武器減半
  if (!dot && src && src.qteMissT > 0 && BOSS_QTE[8] && Math.random() < BOSS_QTE[8].miss) { fxMiss(m); return; } // 工單37：荷魯斯「奪目」：被真羽插住的武器一半打空
  dmg = Math.max(1, Math.round(dmg));
  // 工單18（挑款 3C）：這一下是什麼屬性（弱點、抗性的字；工單20 王技能、輸出統計也看它）
  let el = null;
  if (color) el = ELEM_KEYS.find(k => ELEMS[k].color === color) || null;
  else if (src && ITEMS[src.id].kind === 'atk') { const me = fxMainElem(wstats(src).elem); el = me === 'none' ? null : me; }
  if (def.boss) { dmg = bossTakeDamage(m, dmg, src, dot, el); if (dmg <= 0) { if (!dot) m.flash = 0.08; return; } } // 工單20：縮殼、沙牆、護盾、裝甲、吸能…
  if (m.shieldHp > 0) { // 石像護盾先吃傷害
    const a = Math.min(m.shieldHp, dmg);
    m.shieldHp -= a; dmg -= a; m.shieldHit = 0.15;
    if (dmg <= 0) { if (!dot) m.flash = 0.08; return; }
  }
  dmgRecord(src, Math.min(dmg, m.hp), el);
  if (dot && el === 'fire') G.burnRun = (G.burnRun || 0) + Math.min(dmg, m.hp); // 工單73 三：燒傷另外記（火武器直接打的不算）
  if (G.why) { const k = Math.floor(G.waveT || 0); G.why.dmg[k] = (G.why.dmg[k] || 0) + Math.min(dmg, m.hp); } // 工單20：輸出統計
  ankhLeech(src, Math.min(dmg, m.hp)); // 工單47：安卡吸血
  m.hitShow = FXLIB.hero.P.hpShow; // 工單27：被打才顯示頭上血條
  m.hp -= dmg;
  if (def.skill === 'shield' && !m.shieldUsed && m.hp > 0 && m.hp < m.maxHp * MON_SKILL.shield.at) { // 第一次掉到半血：開一次護盾
    m.shieldUsed = true; m.shieldHp = m.maxHp * MON_SKILL.shield.hp; m.shieldPop = 0.4;
    if (G.texts.length < 40 && !G.texts.some(t => t.shieldOf === m)) { // 工單72 二-2：「護盾」一隻怪同時只一個，放在怪左邊找空位，不疊到數字
      const top = monsterBox(m).top;
      for (const [dx, dy] of [[-34, -8], [-34, 8], [-56, -8], [-34, -24], [-56, 10]]) { const x = Math.max(30, m.x + dx), y = top + dy; if (txtFree(x, y, 32, 16)) { G.texts.push({ x, y, txt: '護盾', color: '#9fd8ff', size: 14, t: 0.8, max: 0.8, shieldOf: m }); break; } }
    }
  }
  // CUR10：被詛咒的小怪血低於 12% 直接斬殺
  if (m.hp > 0 && m.curseT > 0 && !def.boss && tal('curseExec') && m.hp < m.maxHp * tal('curseExec')) m.hp = 0;
  if (!dot) {
    if (el && FXLIB.noise && FXLIB.noise.hit(m, el)) m.shakeT = FXLIB.hit.P.shakeDur; // 工單27：屬性攻擊改播「屬性受擊・閃一下」（美術單04）
    else FXLIB.hit.start(m); // 工單24：受擊（閃白＋抖）在特效庫 fxlib/general/hit.js；沒有屬性的攻擊維持閃白
    const kb = def.boss ? 1.5 : Math.min(14, (dmg / m.maxHp) * 26); // 打得越痛退越多；小傷害幾乎不退（避免怪被一直推回去）
    if (!G.berserk) knockBack(m, kb); // 狂暴的怪不會被擊退
  }
  // 工單18（挑款 3C）：打到弱點變大＋「弱點」＋抖一下；打到抗性變灰、縮小
  const hk = el && m.weak === el ? 'weak' : el && m.res && m.res[el] > 0 ? 'res' : null;
  fxDamageText(m, dmg, crit && !dot, hk === 'res' ? DMG_RES_COLOR : el ? DMG_COLOR[el] : (color || '#fff'), hk);
  if (m.hp <= 0) kill(m, src);
}

// 工單14：打中弱點 ×1.5；打中抗性 ×(1 − 剩下的抗性)
function elemMul(m, el) {
  if (!el) return 1;
  if (m.weak === el) return FORMULA.weak;
  return 1 - ((m.res && m.res[el]) || 0);
}
// 屬性強度（遺物、武器自帶）
function elemP(m, s, el) { return s.elem[el] || 0; }
// 屬性特效觸發機率（工單15）：開局就有 15% ＋ 天賦 ＋ 背包每件這個屬性的裝備 +5%
function procP(el) { return FORMULA.elemBase.proc + tal(`${el}Proc`) + FORMULA.elemItemProc * ((G.elemItems && G.elemItems[el]) || 0); }
function countElemItems() {
  const out = {};
  for (const it of G.items) { const d = ITEMS[it.id]; const els = new Set([...(d.elemOf ? [d.elemOf] : []), ...Object.keys(d.elem || {})]); for (const e of els) out[e] = (out[e] || 0) + 1; }
  return out;
}
// 燃燒（FIR06 延燒不息多燒 1 秒）
function setBurn(m, dps, src) {
  m.burnDps = Math.max(m.burnT > 0 ? m.burnDps : 0, dps);
  m.burnT = ELEM_RULE.burnTime + tal('burnTime');
  m.burnSrc = src;
}
function addPoison(m, dps, src, n = 1) {
  m.poison = m.poison || [];
  for (let i = 0; i < n; i++) m.poison.push({ dps, t: ELEM_RULE.poisonTime + tal('poisonTime') });
  const maxSt = TALENT_RULE.poisonStacks + tal('poisonStack'); // POI04 可疊 4 層、POI07 +2
  if (m.poison.length > maxSt) { m.poison.sort((a, b) => b.dps - a.dps); m.poison.length = maxSt; }
  m.poisonSrc = m.poisonSrc || src;
}
// 旁邊最近的另一隻怪（燃燒、詛咒傳過去用）
function nearestOther(m, r, ok = () => true) {
  let best = null, bd = r;
  for (const o of G.monsters) {
    if (o === m || o.hp <= 0 || !ok(o)) continue;
    const d = Math.hypot(o.x - m.x, ly(o) - ly(m));
    if (d <= bd) { bd = d; best = o; }
  }
  return best;
}
function nearestList(m, r, n, ok = () => true) {
  return G.monsters.filter(o => o !== m && o.hp > 0 && ok(o) && Math.hypot(o.x - m.x, ly(o) - ly(m)) <= r)
    .sort((a, b) => Math.hypot(a.x - m.x, ly(a) - ly(m)) - Math.hypot(b.x - m.x, ly(b) - ly(m))).slice(0, n);
}
function within(x, y, r, fn) {
  for (const o of [...G.monsters]) if (o.hp > 0 && Math.hypot(o.x - x, ly(o) - y) <= r) fn(o);
}
// 冰凍的怪：解凍或死掉時冰晶碎掉
function fxIceBreak(m) {
  const b = monsterBox(m);
  const n = fxLv('ice', m.seed) >= 3 ? 20 : 12; // 工單10：冰 3 級碎得更大
  for (let i = 0; i < n; i++) G.particles.push({ x: b.x + rand(-b.w * 0.5, b.w * 0.5), y: b.bottom - rand(0, b.dh * 0.8), vx: rand(-110, 110), vy: rand(-190, -50), life: rand(0.35, 0.7), color: pick(['#e6fbff', '#bfefff', '#ffffff', '#8fe3ff']), floor: b.bottom + 4, ice: true });
}
function boom(kind, x, y, r, t = 0.3) { G.beams.push({ kind, x1: x, y1: y, x2: x, y2: y, r, ry: r * laneK(), t, max: t }); }
// 天賦：怪死掉時的效果（火 2 級焚爆、冰 3 級碎冰、毒 2 級毒霧、毒 3 級毒池、組合格）
function talentOnDeath(m) {
  const x = m.x, y = ly(m), TR = TALENT_RULE;
  if (m.burnT > 0) {
    if (tal('fireLv2')) { // FIR11 焚屍爆炎：2× 燃燒秒傷（FIR12 範圍、FIR13 傷害）
      const r = TR.burnBoom.r * (1 + tal('burnBoomArea'));
      boom('fireboom', x, m.y, r);
      within(x, y, r, o => damage(o, m.burnDps * tal('burnBoom') * (1 + tal('burnBoomDmg')) * elemMul(o, 'fire'), false, m.burnSrc, true, ELEMS.fire.color));
    }
    if (comboOk('combo_curse_fire') && m.curseT > 0) { // C03 冥火焚魂：死亡必爆 1.8× 燃燒範圍傷
      boom('fireboom', x, m.y, FORMULA.comboR.C03);
      within(x, y, FORMULA.comboR.C03, o => damage(o, m.burnDps * FORMULA.c03Mul, false, m.burnSrc, true, ELEMS.curse.color));
    }
  }
  curseOnDeath(m);
  if (m.frozenT > 0) fxIceBreak(m);
  if ((m.slowT > 0 || m.frozenT > 0) && tal('iceLv3')) { // ICE11 碎冰濺射：最大血量 18% 冰傷（ICE12 範圍/隻數、ICE13 傷害、ICE14 傳霜）
    const r = TR.iceShatter.r * (1 + tal('shatterArea'));
    for (const o of nearestList(m, r, TR.iceShatter.n + tal('shatterTargets'))) {
      G.beams.push({ kind: 'shard', x1: x, y1: m.y - 10, x2: o.x, y2: o.y - 10, t: 0.25, max: 0.25 });
      damage(o, m.maxHp * tal('iceShatter') * (1 + tal('shatterDmg')) * (1 + tal('iceDmg')) * elemMul(o, 'ice'), false, null, true, ELEMS.ice.color);
      if (tal('shatterSlow')) o.slowT = Math.max(o.slowT || 0, TR.iceSlowTime + tal('slowTime'));
    }
  }
  if (!G.toxic) G.toxic = [];
  if (m.poison && m.poison.length) {
    const avg = m.poison.reduce((a, p) => a + p.dps, 0) / m.poison.length;
    if (tal('poisonLv2')) { // POI11 毒霧：把半數毒層傳給旁邊 2 隻（POI12 範圍 +30%、+1 隻）
      const half = Math.max(1, Math.ceil(m.poison.length / 2));
      for (const o of nearestList(m, TR.poisonSpreadR * (1 + tal('poisonSpreadArea')), tal('poisonSpread'))) {
        G.beams.push({ kind: 'curse', x1: x, y1: m.y - 10, x2: o.x, y2: o.y - 10, t: 0.3, max: 0.3 });
        addPoison(o, avg, m.poisonSrc, half);
      }
    }
    if (tal('poisonLv3') && G.toxic.length < 12) { // POI13 毒池 3 秒（POI14 傷害 +35%、+1.5 秒）
      const t = tal('poisonPuddle') + tal('puddleTime');
      G.toxic.push({ x, y, r: TR.puddle.r, t, dps: avg * TR.puddle.part * (1 + tal('puddleDmg')), src: m.poisonSrc });
      G.puddles.push({ x, y: m.y + MONSTERS[m.type].size * MONSTER_FIT[m.type].foot - 1, r: TR.puddle.r * 1.1, t, toxic: true });
    }
    if (comboOk('combo_ice_poison')) { // C01 霜毒結晶：死亡引爆 60% 剩餘毒傷
      const left = m.poison.reduce((a, p) => a + p.dps * Math.max(0, p.t), 0) * FORMULA.c01Left;
      if (left > 0) { boom('boom', x, m.y, FORMULA.comboR.C01); within(x, y, FORMULA.comboR.C01, o => damage(o, left, false, m.poisonSrc, true, ELEMS.poison.color)); }
    }
  }
}
// CUR08 詛咒爆發（詛咒 2 級）、CUR11 亡靈喚醒（詛咒 3 級）：被詛咒的怪死掉時
function curseOnDeath(m) {
  if (!(m.curseT > 0)) return;
  const x = m.x, y = ly(m), F = FORMULA;
  if (tal('curseLv2')) {
    const r = F.curseBoomR;
    boom('curseboom', x, m.y - 10, r, 0.4);
    for (const o of nearestList(m, r, F.curseBoomN)) {
      damage(o, m.maxHp * tal('curseBoomHp') * (MONSTERS[o.type].boss ? F.curseBoomBoss : 1) * elemMul(o, 'curse'), false, null, true, ELEMS.curse.color);
    }
    for (const o of nearestList(m, r, tal('curseSpread'), q => !(q.curseT > 0))) {
      G.beams.push({ kind: 'curse', x1: x, y1: m.y - 10, x2: o.x, y2: o.y - 10, t: 0.3, max: 0.3 });
      o.curseP = m.curseP; o.curseT = TALENT_RULE.curseTime + tal('curseTime');
    }
  }
  if (tal('curseLv3') && G.allies && G.allies.length < tal('mummyCap') && Math.random() < tal('mummyProc')) {
    const hp = (tal('mummyBaseHp') + G.wave * tal('mummyWaveHp')) * (1 + tal('mummyHp'));
    G.allies.push({ x: Math.max(PLAYER_X + 40, x), y: m.y + MONSTERS[m.type].size * (MONSTER_FIT[m.type] ? MONSTER_FIT[m.type].foot : 1), ly: y, hp, maxHp: hp, t: tal('mummyLifeSec'), biteT: tal('mummyBiteCd') || 0, born: G.time });
    G.texts.push({ x, y: m.y - 30, txt: '木乃伊！', color: '#d8b4ff', size: 14, t: 0.8 });
  }
}
// 小木乃伊（我方）：擋路、被怪打、CUR13 撲咬、CUR14 死掉爆炸
function updateAllies(dt) {
  if (!G.allies || !G.allies.length) return;
  for (const a of G.allies) {
    a.t -= dt;
    if (tal('mummyBite')) {
      a.biteT -= dt;
      if (a.biteT <= 0) {
        const tg = G.monsters.filter(o => o.hp > 0 && Math.abs(o.x - a.x) < 46 && Math.abs(ly(o) - a.ly) < 34).sort((p, q) => p.x - q.x)[0];
        if (tg) {
          a.biteT = tal('mummyBiteCd');
          G.beams.push({ kind: 'bite', x1: tg.x, y1: tg.y, x2: tg.x, y2: tg.y, t: 0.25, max: 0.25 });
          damage(tg, G.avgHit * tal('mummyBiteMul') * (1 + tal('curseDmg')) * elemMul(tg, 'curse'), false, null, true, ELEMS.curse.color);
        }
      }
    }
  }
  const dead = G.allies.filter(a => a.hp <= 0 || a.t <= 0);
  if (!dead.length) return;
  G.allies = G.allies.filter(a => a.hp > 0 && a.t > 0);
  for (const a of dead) {
    fxSparks(G.particles, a.x, a.y - 20, 8, ['#e8dcc0', '#c9b48a', '#b07dff']);
    if (tal('mummyBoom')) {
      const r = tal('mummyBoomRadius');
      boom('curseboom', a.x, a.y - 14, r, 0.4);
      within(a.x, a.ly, r, o => {
        damage(o, a.maxHp * tal('mummyBoomHpMul') * (1 + tal('curseDmg')) * elemMul(o, 'curse'), false, null, true, ELEMS.curse.color);
        if (o.hp > 0) { o.curseP = Math.max(o.curseT > 0 ? o.curseP : 0, FORMULA.elemBase.curseVuln + tal('curseVuln')); o.curseT = Math.max(o.curseT || 0, FORMULA.mummyBoomCurse); }
      });
    }
  }
}
// 畫小木乃伊（我方）：怪物木乃伊的圖左右翻過來、蓋一層紫色，頭上一條血
function drawAlly(c, al) {
  const im = artImg('m_mummy'), h = 44, w = im ? h * im.width / im.height : 26;
  c.save();
  c.globalAlpha = Math.min(1, (G.time - al.born) * 4) * (al.t < 1 ? 0.5 + 0.5 * Math.sin(G.time * 20) : 1);
  c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(al.x, al.y - 1, w * 0.35, 4, 0, 0, Math.PI * 2); c.fill();
  c.translate(al.x, al.y); c.scale(-1, 1);
  if (im) { c.drawImage(im, -w / 2, -h, w, h); const tc = tinted('m_mummy', '#b07dff'); if (tc) { c.globalAlpha *= 0.45; c.drawImage(tc, -w / 2, -h, w, h); } }
  else { c.fillStyle = '#e8dcc0'; c.fillRect(-10, -h, 20, h); }
  c.restore();
  c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(al.x - 14, al.y - h - 8, 28, 4);
  c.fillStyle = '#c99bff'; c.fillRect(al.x - 14, al.y - h - 8, 28 * Math.max(0, al.hp / al.maxHp), 4);
}
// FIR10 太陽火浪（火 3 級）、FIR14 隕石天降：跟著全隊火 DPS
function updateFireTalents(dt) {
  if (!(G.fireDps > 0)) return;
  if (tal('fireWave')) {
    G.fireWaveT += dt;
    if (G.fireWaveT >= tal('fireWaveCd') && G.monsters.some(o => o.hp > 0 && o.x < PLAYER_X + tal('fireWaveRange'))) {
      G.fireWaveT = 0;
      G.fireWaves.push({ x: PLAYER_X + 20, hit: new Set() });
    }
  }
  for (const fw of G.fireWaves) {
    fw.x += 520 * dt;
    for (const o of G.monsters) {
      if (o.hp <= 0 || fw.hit.has(o) || o.x > fw.x) continue;
      fw.hit.add(o);
      damage(o, G.fireDps * tal('fireWaveMul') * elemMul(o, 'fire'), false, null, true, ELEMS.fire.color);
      if (o.hp > 0) { setBurn(o, Math.max(o.burnT > 0 ? o.burnDps : 0, G.fireBurnRef), null); o.burnT = FORMULA.fireWaveBurn; }
    }
  }
  G.fireWaves = G.fireWaves.filter(fw => fw.x < PLAYER_X + tal('fireWaveRange'));
  if (tal('meteor')) {
    const burning = G.monsters.filter(o => o.hp > 0 && o.burnT > 0);
    G.burnSecs += burning.length * dt;
    if (G.burnSecs >= tal('meteorBurnSecs') && burning.length) {
      G.burnSecs = 0;
      const tg = burning[Math.floor(Math.random() * burning.length)], r = tal('meteorRadius');
      G.beams.push({ kind: 'meteor', x1: tg.x, y1: tg.y, x2: tg.x, y2: tg.y, r, ry: r * laneK(), t: 0.5, max: 0.5 });
      G.screenShake = Math.max(G.screenShake, 0.15);
      within(tg.x, ly(tg), r, o => {
        damage(o, G.fireDps * tal('meteorMul') * elemMul(o, 'fire'), false, null, true, ELEMS.fire.color);
        if (o.hp > 0) { setBurn(o, Math.max(o.burnT > 0 ? o.burnDps : 0, G.fireBurnRef), null); o.burnT = FORMULA.meteorBurn; }
      });
    }
  }
}
function hit(m, dmg, crit, w, s, noJump = false) {
  if (m.hp <= 0) return;
  if (MONSTERS[m.type].evade && Math.random() < MONSTERS[m.type].evade) { fxMiss(m); return; } // 工單17 N08 冥界黑貓：20% 閃避
  // 工單44 冷凍砲被動：被它打到的怪記 3 秒；其他武器打這隻暴擊率 +10%（本來沒暴擊的再擲一次，合起來剛好多 10%）
  if (w && w.id === 'frost') m.frostMarkTo = G.time + WEAPON_PASSIVE.frost.time;
  else if (!crit && w && s && m.frostMarkTo > G.time && ITEMS[w.id].kind === 'atk' && Math.random() < WEAPON_PASSIVE.frost.crit / Math.max(0.05, 1 - s.crit)) { crit = true; dmg *= s.critMult; }
  if (crit) hitStop('crit'); // 工單26：暴擊時戰場停一下（打擊停頓，只是畫面）
  const R = ELEM_RULE, TR = TALENT_RULE;
  const slowed = m.slowT > 0 || m.frozenT > 0;
  const wd = w && ITEMS[w.id];
  if (wd && wd.slow && !G.berserk) m.fslowT = Math.max(m.fslowT || 0, wd.slow.time); // 工單22 冷凍砲：自己的減速（不算冰屬性）
  dmg *= elemMul(m, s.main); // 弱點 ×1.5、抗性扣
  if (s.elem.ice && slowed) dmg *= 1 + elemP(m, s, 'ice'); // 冰：打減速中的怪多受冰的強度
  if (comboOk('combo_ice_poison') && slowed && m.poison && m.poison.length && (s.main === 'ice' || s.main === 'poison')) dmg *= 1.4; // C01
  // 工單15：五種屬性的基本效果開局就有（15%），天賦只升級。雷：電弧跳到旁邊（基本 1 隻）（先找好要跳的怪，這隻可能被打死）
  const pb = s.elem.bolt || 0;
  const jumps = [];
  if (pb > 0 && !noJump && Math.random() < procP('bolt')) {
    const n = TR.boltJumps + tal('boltJump') + (comboOk('combo_bolt_ice') && slowed ? 1 : 0); // C05 打寒霜怪多跳 1 隻
    const r = R.boltRange * s.area * (1 + tal('boltRange'));
    jumps.push(...nearestList(m, r, n));
    if (jumps.length) { flashRelics(s.relicElem.bolt); typeof sfx === 'function' && sfx('e_bolt'); } // 工單66
    jumps.full = jumps.length >= n;
  }
  if (s.bossUp && MONSTERS[m.type].boss) dmg *= 1 + s.bossUp; // 工單50：打王傷害
  damage(m, dmg, crit, w);
  let last = m;
  jumps.forEach((j, i) => {
    G.beams.push({ kind: 'zap', x1: last.x, y1: last.y - 10, x2: j.x, y2: j.y - 10, t: 0.24, max: 0.24 });
    m.zapT = 0.5; j.zapT = 0.5;
    last = j;
    let ad = dmg * pb * FORMULA.arcBase * (1 + tal('boltArcDmg')) * elemMul(j, 'bolt');
    if (comboOk('combo_bolt_ice') && (j.slowT > 0 || j.frozenT > 0)) ad *= FORMULA.c05Mul; // C05（平衡單06：×1.20）
    if (comboOk('combo_fire_bolt') && j.burnT > 0) { boom('boom', j.x, j.y, TR.overloadR); within(j.x, ly(j), TR.overloadR, o => damage(o, ad * FORMULA.overloadMul, false, w, true, '#fff')); } // C04 超載電漿
    damage(j, ad, false, w, true, ELEMS.bolt.color);
    if (jumps.full && i === jumps.length - 1 && tal('boltStun') && !G.berserk) j.stunT = Math.max(j.stunT || 0, tal('boltStun')); // BLT10
  });
  // 雷 2 級：天降落雷
  if (pb > 0 && tal('boltLv2') && Math.random() < tal('strikeProc')) {
    const r = TR.strike.r * (1 + tal('strikeArea'));
    G.beams.push({ kind: 'storm', x1: m.x, y1: m.y, x2: m.x, y2: m.y, t: 0.4, max: 0.4 });
    within(m.x, ly(m), r, o => damage(o, dmg * TR.strike.mul * (1 + tal('strikeDmg')) * elemMul(o, 'bolt'), false, w, true, ELEMS.bolt.color));
  }
  if (m.hp <= 0) return;
  // 火 1 級：點燃
  const pf = elemP(m, s, 'fire');
  if (pf > 0 && Math.random() < procP('fire')) {
    flashRelics(s.relicElem.fire); typeof sfx === 'function' && sfx('e_fire'); // 工單66
    const bd = dmg * pf * (1 + tal('burnDmg')) * (comboOk('combo_curse_fire') && m.curseT > 0 ? 1.2 : 1); // FIR08、C03
    setBurn(m, bd, w);
    if (tal('burnSpread')) for (const o of nearestList(m, TALENT_RULE.burnSpreadR * (1 + tal('burnSpreadArea')), tal('burnSpread'), x => !(x.burnT > 0))) setBurn(o, bd, w); // FIR07、FIR09
  }
  // 冰 1 級：寒霜減速；2 級：寒霜中的怪有機率冰凍
  if (s.elem.ice) {
    if (slowed && tal('iceLv2') && !G.berserk && Math.random() < tal('freezeProc')) m.frozenT = (TR.freezeTime + tal('freezeTime')) * (MONSTERS[m.type].boss ? 0.5 : 1);
    if (Math.random() < procP('ice')) { flashRelics(s.relicElem.ice); typeof sfx === 'function' && sfx('e_ice'); m.slowT = Math.max(m.slowT || 0, TR.iceSlowTime + tal('slowTime')); }
  }
  // 毒 1 級：上毒（POI08 有機率一次疊 2 層）
  const pp = elemP(m, s, 'poison');
  if (pp > 0 && Math.random() < procP('poison')) {
    flashRelics(s.relicElem.poison); typeof sfx === 'function' && sfx('e_poison'); // 工單66
    addPoison(m, dmg * pp * (comboOk('combo_ice_poison') ? 1.45 : 1), w, Math.random() < tal('doublePoison') ? 2 : 1);
  }
  // 詛咒 1 級：易傷
  const pc = elemP(m, s, 'curse');
  if (pc > 0 && Math.random() < procP('curse')) {
    flashRelics(s.relicElem.curse); typeof sfx === 'function' && sfx('e_curse'); // 工單66
    m.curseP = Math.max(m.curseT > 0 ? m.curseP : 0, (FORMULA.elemBase.curseVuln + tal('curseVuln') + pc) * elemMul(m, 'curse'));
    m.curseT = TR.curseTime + tal('curseTime');
  }
}

// 打基地（受傷 ×(1 − 天賦減傷)；CUR09 被詛咒的怪 -10%）；有天賦「緊急護盾」：血掉到 30% 以下無敵 2.5 秒（每波一次）；回傳 true＝基地死了
function hurtBase(m, raw) {
  if (G.phase === 'lost') return true; // 工單75：已經輸了，後面的不再算
  const atk = Math.round(raw * (1 - tal('dmgReduce')) * (m.curseT > 0 ? 1 - tal('curseWeakenAtk') : 1) * 10) / 10;
  // 工單70 #24：拿掉白送的「第 6 波起每波最多扣 50%」；改成天賦「緊急護盾」：血掉到 30% 以下無敵 2.5 秒（每波一次）
  if (G.eShieldT > 0) {
    G.shield = 0.4;
    fxBaseHit(m, true);
    if (G.texts.length < 40) G.texts.push({ x: PLAYER_X + rand(-8, 8), y: PLAYER_Y - 56, txt: '擋', color: '#8ff4ff', size: 16, t: 0.6 });
    return false;
  }
  G.life -= atk;
  if (G.why) G.why.base[m.type] = (G.why.base[m.type] || 0) + atk;
  G.killer = m.type; // 工單23：每局紀錄「被誰打倒」
  G.hurt = FXLIB.base.P.hurtT;
  fxBaseHit(m, false);
  if (typeof sfx === 'function') { sfx('hurt'); sfxLife(); } // 工單66：受傷一聲；快沒血響一次警告
  G.texts.push({ x: PLAYER_X + 14 + rand(-6, 6), y: PLAYER_Y + 24 - heroH() + rand(-4, 10), txt: `-${fmtNum(atk)}`, color: '#ff3b52', size: 22, t: 0.9, max: 0.9, pop: 0.14, baseHit: true }); // 工單53 F2：怪打到基地跳紅色扣血數字（大一點、貼在基地上）
  if (G.life <= 0) { lose(); return G.phase !== 'fight'; }
  if (tal('eShield') && !G.eShieldUsed && G.life < G.maxLife * E_SHIELD.at) { // 工單70 #24：緊急護盾啟動
    G.eShieldUsed = true; G.eShieldT = E_SHIELD.t;
    G.banner = { text: '緊急護盾啟動', t: 1.6 };
    if (typeof sfx === 'function') sfx('ctrlcOk');
  }
  return false;
}
// 工單17：MISS 字（同一隻怪每秒最多一次）
function fxMiss(m) {
  if (G.time - (m.missAt == null ? -9 : m.missAt) < MON_SKILL.missGap || G.texts.length >= 40) return;
  m.missAt = G.time;
  const mx = Math.max(20, Math.min(FIELD_W - 24, m.x - 16)), my = monsterBox(m).top - 32;
  if (G.texts.some(t => t.miss && t.t > 0.4 && Math.abs(t.x - mx) < 40 && Math.abs(t.y - my) < 18)) return; // 旁邊已經有一個 MISS：不疊
  G.texts.push({ x: Math.max(20, Math.min(FIELD_W - 24, m.x - 16)), y: monsterBox(m).top - 32, txt: 'MISS', color: '#e8f0ff', size: 16, t: 0.75, max: 0.75, pop: 0.14, miss: true });
}
// 沙暴打到的：戰場最前排（最靠右）那幾件武器
// 工單23：自動排好後最前面（最右邊）那把；地上的優先，沒有才算飛的
// 工單56 B1：戰場排位改了（塔不佔位、放寬），沙暴挑「最前排」照舊用原本的排法算，玩法不變
let logicSpotKey = '', logicSpotList = [];
function logicSpots() {
  const key = wspotKey;
  weaponSpots();
  if (key !== logicSpotKey || logicSpotKey !== wspotKey) { logicSpotKey = wspotKey; logicSpotList = fxWeaponLayout(G.items, PLAYER_X, PLAYER_Y + 24, FLY_Y, true); }
  return logicSpotList;
}
function frontMost() {
  const all = logicSpots(), gr = all.filter(p => !p.fly), list = gr.length ? gr : all;
  if (!list.length) return null;
  return list.reduce((a, b) => (b.x > a.x ? b : a)).it;
}
function frontWeapons() {
  const sp = logicSpots().filter(p => !p.fly);
  const list = sp.length ? sp : logicSpots();
  if (!list.length) return new Set();
  const mx = Math.max(...list.map(p => p.x));
  return new Set(list.filter(p => p.x >= mx - 22).map(p => p.it.uid));
}
// 工單17：新小怪的技能（數字在 balance.js 的 MON_SKILL）
function monSkill(m, def, dt) {
  const S = MON_SKILL;
  m.age += dt;
  if (m.drT > 0) m.drT -= dt;
  if (m.dashT > 0) m.dashT -= dt;
  if (m.fxT > 0) m.fxT -= dt;
  const onField = m.x < FIELD_W - 10;
  if (!onField) return;
  m.skT += dt;
  switch (def.skill) {
    case 'hatch': // 噬魂蟲巢：每 7 秒孵 2 隻小蟲，最多 3 次（工單53：蟲巢站著不走）
      if (m.skN < S.hatch.max && m.skT >= S.hatch.every) {
        m.skT = 0; m.skN++; m.fxT = 0.5; m.fxKind = 'hatch';
        for (let i = 0; i < S.hatch.n; i++) spawn('bug', { x: m.x + rand(-4, 14), lane: Math.max(0, Math.min(1, m.lane + (i ? 0.16 : -0.16))) });
        fxSparks(G.particles, m.x, m.y - 12, 12, ['#d86bff', '#ffb0ff', '#7a2cff']);
        if (G.texts.length < 40) G.texts.push({ x: m.x, y: monsterBox(m).top - 14, txt: '孵化', color: '#e7a0ff', size: 14, t: 0.8, max: 0.8 });
      }
      break;
    case 'sand': // 沙暴巨蛇：每 8 秒讓前排武器攻速 -20%，2.5 秒，不疊加
      if (m.skT >= S.sand.every) {
        m.skT = 0;
        if (!(G.sandT > 0)) { G.sandT = S.sand.time; G.sandUids = frontWeapons(); m.fxT = 0.6; m.fxKind = 'sand'; }
      }
      break;
    case 'dash': { // 雷紋胡狼：每 6 秒衝刺 1.5 秒（+40% 速度，最多 2 次）；減速、冰凍會打斷
      const slowed = m.slowT > 0 || m.frozenT > 0;
      if (slowed) m.dashT = 0;
      else if (m.skN < S.dash.max && m.skT >= S.dash.every && !m.attacking) { m.skT = 0; m.skN++; m.dashT = S.dash.time; }
      break;
    }
    case 'aura': // 詛咒石棺：每 7 秒讓旁邊 2 隻怪減傷 10%，3 秒
      if (m.skT >= S.aura.every) {
        m.skT = 0; m.fxT = 0.6; m.fxKind = 'aura';
        for (const o of nearestList(m, S.aura.r, S.aura.n)) o.drT = S.aura.time;
      }
      break;
    case 'heal': // 尼羅河巨鱷：每 6 秒回 6% 血（最多 3 次；燒、毒中減半）
      if (m.skN < S.heal.max && m.skT >= S.heal.every && m.hp < m.maxHp) {
        m.skT = 0; m.skN++;
        const h = Math.round(m.maxHp * S.heal.pct * (m.burnT > 0 || (m.poison && m.poison.length) ? S.heal.dotHalf : 1));
        m.hp = Math.min(m.maxHp, m.hp + h); m.fxT = 0.6; m.fxKind = 'heal';
        if (G.texts.length < 40) G.texts.push({ x: m.x, y: monsterBox(m).top - 14, txt: `+${fmtNum(h)}`, color: '#6dff8e', size: 14, t: 0.8, max: 0.8 });
      }
      break;
    case 'fog': // 青金石眼鏡蛇：每 8 秒噴毒霧，全部武器傷害 -12%，2.5 秒
      if (m.skT >= S.fog.every) { m.skT = 0; G.fogT = S.fog.time; m.fxT = 0.6; m.fxKind = 'fog'; }
      break;
  }
}

// 工單18（挑款 1B）：算力掉落＝青色發光小方塊從怪那裡直線飛到上面的算力數字（帶光尾巴），到了數字跳一下
function goldCubes(x, y, n) {
  if (!G.cubes) G.cubes = [];
  const k = Math.min(GOLD_CUBE.max, n);
  for (let i = 0; i < k && G.cubes.length < GOLD_CUBE.cap; i++) G.cubes.push({ fx: x, fy: y, t: -i * 0.05, wob: rand(0, 6) });
}
function tickCubes(dt) {
  if (!G.cubes || !G.cubes.length) return;
  for (const c of G.cubes) c.t += dt;
  const before = G.cubes.length;
  G.cubes = G.cubes.filter(c => c.t < GOLD_CUBE.flyT);
  if (G.cubes.length < before) { const el = $('sGold').parentElement; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
}
const fxTop = document.getElementById('fxTop'), fxTopCtx = fxTop.getContext('2d');
let fxTopDirty = false;
function drawFxTop() {
  const g = fxTopCtx;
  if (!G.cubes || !G.cubes.length) { if (fxTopDirty) { g.clearRect(0, 0, STAGE_W, 320); fxTopDirty = false; fxTop.style.visibility = 'hidden'; } return; } // 工單61 D3：沒方塊在飛就藏起來
  if (!fxTopDirty) fxTop.style.visibility = '';
  fxTopDirty = true;
  g.clearRect(0, 0, STAGE_W, 320);
  const pf = $('pField'), ox = pf.offsetLeft, oy = pf.offsetTop;
  const gi = $('sGold'), tx = gi.parentElement.offsetLeft + gi.offsetLeft + 8, ty = gi.parentElement.offsetTop + gi.offsetTop + gi.offsetHeight / 2;
  for (const c of G.cubes) {
    if (c.t < 0) continue;
    const sx = c.fx + ox, sy = c.fy + oy;
    const P = q => { const e = q * q; return [sx + (tx - sx) * e + Math.sin(c.wob) * 12 * (1 - q), sy + (ty - sy) * e + Math.cos(c.wob) * 8 * (1 - q)]; };
    const f = Math.min(1, c.t / GOLD_CUBE.flyT), [x, y] = P(f), [x0, y0] = P(Math.max(0, f - 0.25));
    const gr = g.createLinearGradient(x0, y0, x, y); gr.addColorStop(0, 'rgba(69,230,255,0)'); gr.addColorStop(1, 'rgba(140,245,255,.9)');
    g.strokeStyle = gr; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
    g.save(); g.translate(x, y); g.rotate(0.785);
    g.fillStyle = 'rgba(69,230,255,.3)'; g.fillRect(-5, -5, 10, 10);
    g.fillStyle = '#45e6ff'; g.fillRect(-3, -3, 6, 6); g.fillStyle = '#e6feff'; g.fillRect(-3, -3, 2.5, 2.5);
    g.restore();
  }
}

function kill(m, src) {
  const def = MONSTERS[m.type];
  if (def.boss && typeof sfx === 'function') sfx('bossDie'); // 工單66：王死
  if (def.boss && !m.noDrop) runStatBoss(m, true); // 工單70 #26：這隻王打了幾秒
  talentOnDeath(m);
  swarmBee(m); // 工單44 蜂群被動：中毒的怪死掉放出小蜂
  noteDead(m); // 工單20：歐西里斯要救的
  if (m.noDrop) { G.kills++; fxSparks(G.particles, m.x, m.y - 8, 8, ['#e8c77d', '#d4a95a']); return; } // 王叫出來、救起來的：不掉東西
  lockCodeDrop(m); // 工單20：冥界第 10 層起打倒王掉鎖定碼
  if (def.skill === 'deathBurn' && m.x <= MON_SKILL.deathBurn.x && G.phase === 'fight' && G.life > 0) { // 工單17 N04 冥火木乃伊：死在門口炸基地
    G.beams.push({ kind: 'boom', x1: m.x, y1: m.y, x2: m.x, y2: m.y, r: 34, ry: 34 * laneK(), t: 0.35, max: 0.35 });
    fxSparks(G.particles, m.x, m.y - 10, 10, ['#ff7a2e', '#ffd34d', '#7a2cff']);
    if (hurtBase(m, m.atk * MON_SKILL.deathBurn.mul)) return; // 工單75：炸到基地 0＝輸了，不再給算力、晶片
  }
  // 殺怪算力：越後面的波數給得越少（小數累積起來）；ICE02／POI02／FIR02／BLT02：死前有那個狀態的多 15%
  const gUp = (m.slowT > 0 || m.frozenT > 0 ? tal('iceGold') : 0) + (m.poison && m.poison.length ? tal('poisonGold') : 0) + (m.burnT > 0 ? tal('fireGold') : 0) + (m.zapT > 0 ? tal('boltGold') : 0);
  G.goldAcc += def.gold * ECON.killGold(G.wave) * (1 + gUp);
  const kg = Math.floor(G.goldAcc);
  G.goldAcc -= kg; G.gold += kg;
  G.kills++;
  // 資料晶片：基礎 × 1.045^(波數−3) × 0.55 ×（1＋天賦晶片%）；CUR02 被詛咒的多 15%；小數累積
  G.shardAcc = (G.shardAcc || 0) + (def.boss ? bossShards(G.wave) : (def.shard || 0)) * shardMul(G.wave) * (1 + tal('shardPct') + (m.curseT > 0 ? tal('curseShard') : 0));
  G.talShard = (G.talShard || 0) + (def.boss ? bossShards(G.wave) : (def.shard || 0)) * shardMul(G.wave) * talOnly('shardPct'); // 工單23：天賦多拿的（結算顯示）
  const sh = Math.floor(G.shardAcc);
  G.shardAcc -= sh;
  if (def.boss) bossDown(m);
  if (sh > 0) {
    G.runShards += sh; META.shards += sh;
    dropFx(m, sh); // 工單20（pick5 掉落 B）：晶片從沙裡轉著衝出來
    const os = !def.boss && G.texts.find(t => t.shardSum && t.t > 0.6);
    if (os) { os.val += sh; os.txt = `+${os.val}`; os.pop = 0.1; }
    else if (def.boss || G.texts.length < 30) G.texts.push({ x: m.x + 12, y: m.y - 18, txt: `+${sh}`, val: sh, shardSum: !def.boss, icon: 'ic_shard', emoji: '💎', color: '#9fe8ff', size: def.boss ? 20 : 13, t: 1 });
  }
  if (kg > 0) goldCubes(m.x, m.y - 10, kg); // 工單18（挑款 1B）：青色小方塊直線飛進算力數字
  // 散成沙（照預覽頁）：有圖就整隻一層一層變沙，太多同時死就用簡單的沙粒
  ensureFx();
  if (artImg(MONSTER_ART[m.type]) && G.corpses.length < 14) {
    const b = monsterBox(m);
    G.corpses.push({ type: m.type, x: b.x, top: b.top, bottom: b.bottom, dw: b.dw, dh: b.dh, y: m.y, t: CORPSE_T });
  }
  const DB = FXLIB.death.P.burst; // 工單24：死亡噴沙在特效庫 fxlib/general/death.js
  FXLIB.death.burst(G.particles, m.x, m.y, def.size, def.boss ? DB.nBoss : (G.particles.length > 500 || G.corpses.length >= 14 ? DB.nBusy : DB.n));
  if (src && ITEMS[src.id].kind === 'atk') {
    const st = wstats(src);
    if (st.heal > 0 && G.life < G.maxLife) {
      // 殺怪回血有上限：每秒最多回「基地最大血量」的一小部分（不能把扣的血全部補回來）
      const cap = G.maxLife * BAL.healCap;
      const room = Math.max(0, cap - (G.healUsed || 0));
      const add = Math.min(st.heal, room);
      G.healUsed = (G.healUsed || 0) + add;
      G.healAcc += add;
      const h = Math.floor(G.healAcc);
      if (add > 0) flashRelics(st.relics.filter(b => ITEMS[b.id].buff === 'heal'));
      if (h > 0) {
        G.healAcc -= h;
        G.life = Math.min(G.maxLife, G.life + h);
        G.texts.push({ x: PLAYER_X, y: PLAYER_Y - 70, txt: `+${fmtNum(h)}`, icon: 'ic_life', emoji: '♥', color: '#7dffb0', size: 16, t: 0.9 });
      }
    }
    // 聖甲蟲：多拿金幣
    if (st.gold > 0) {
      flashRelics(st.relics.filter(b => ITEMS[b.id].buff === 'gold'));
      G.goldAcc += st.gold * ECON.killGold(G.wave);
      const g = Math.floor(G.goldAcc);
      if (g > 0) {
        G.goldAcc -= g; G.gold += g;
        goldCubes(m.x + 6, m.y - 16, g);
      }
    }
  }
}

// 工單44：打一群（數字在 balance.js 的 WEAPON_AREA）。t＝先被打到的那隻（已經打過了），o＝{ dmg, crit, src, st }
function areaHit(kind, t, o) {
  const A = WEAPON_AREA[kind], lite = fxLite(), K = laneK();
  if (!A) return;
  const fx = G.beams.length < (lite ? 50 : 120);
  if (kind === 'frost') { // 扇形冰錐：從被打那隻稍微往回一點當尖端，往右開
    const ax = t.x - A.back, ay = ly(t), half = A.half * Math.PI / 180;
    for (const m of [...G.monsters]) {
      if (m === t || m.hp <= 0) continue;
      const dx = m.x - ax, dy = ly(m) - ay, d = Math.hypot(dx, dy);
      if (d <= A.r && Math.abs(Math.atan2(dy, dx)) <= half) hit(m, o.dmg, o.crit, o.src, o.st, true);
    }
    if (fx) G.beams.push({ kind: 'cone', x1: ax, y1: t.y, x2: ax, y2: t.y, r: A.r, half, t: 0.32, max: 0.32, col: o.col });
  } else if (kind === 'drone') { // 命中點小濺射
    const r = A.r * (1 + tal('wmSplash_drone')); // 工單50：無人機：擴散彈
    within(t.x, ly(t), r, m => { if (m !== t) hit(m, o.dmg * A.mul, o.crit, o.src, o.st, true); });
    if (fx) G.beams.push({ kind: 'splash', x1: t.x, y1: t.y, x2: t.x, y2: t.y, r, t: 0.25, max: 0.25, col: o.col });
  } else if (kind === 'dog') { // 撲咬順劈＋暈
    const stun = A.stun, r = A.r * (1 + tal('wmCleave_dog')); // 工單50：機械狗：大口咬
    within(t.x, ly(t), r, m => {
      if (m === t) return;
      if (!G.berserk) m.stunT = Math.max(m.stunT || 0, stun * (MONSTERS[m.type].boss ? 0.5 : 1));
      hit(m, o.dmg * A.mul, o.crit, o.src, o.st, true);
    });
    if (fx) G.beams.push({ kind: 'cleave', x1: t.x, y1: t.y - 6, x2: t.x, y2: t.y, r, t: 0.28, max: 0.28, col: wColor(o.src) });
  } else if (kind === 'swarm') { // 每隻小蜂命中爆小毒圈：旁邊的吃 70%，圈裡每隻疊一層毒
    const pd = o.dmg * A.poison;
    within(t.x, ly(t), A.r, m => {
      if (m !== t) hit(m, o.dmg * A.mul, o.crit, o.src, o.st, true);
      if (m.hp > 0) addPoison(m, pd, o.src);
    });
    if (fx) G.beams.push({ kind: 'cloud', x1: t.x, y1: t.y - 4, x2: t.x, y2: t.y, r: A.r, t: 0.45, max: 0.45 });
  }
}
// 工單44 蜂群被動：中毒的怪死掉，從屍體放出 1 隻小蜂去打旁邊最近的怪（傷害＝背包裡蜂群一發；一隻蜂群都沒有就不放）
function swarmBee(m) {
  if (!(m.poison && m.poison.length) || G.phase !== 'fight') return;
  const sw = (m.poisonSrc && m.poisonSrc.id === 'swarm' && G.items.includes(m.poisonSrc)) ? m.poisonSrc : G.items.find(it => it.id === 'swarm');
  if (!sw) return;
  if (G.shots.filter(s => s.kind === 'mini').length > 40) return; // 太多了先不放（手機）
  const tg = nearestList(m, 9999, WEAPON_PASSIVE.swarm.bees);
  const st = wstats(sw);
  for (const t of tg) G.shots.push({ x: m.x, y: m.y - 14, target: t, dmg: st.dmg, crit: Math.random() < st.crit, src: sw, st, spd: 380, kind: 'mini', wob: rand(0, 6), oy: 0, col: wColor(sw), bee: true });
}

// 武器開火：打法看 ITEMS 裡的 fire（shot 子彈、bite 咬、pierce 貫穿、chain 連鎖、shell 砲彈、swarm 蜂群、ring 震波、drill 鑽、sky 全場）
function fire(w) {
  const s = wstats(w);
  const d = ITEMS[w.id];
  const targets = aliveTargets(s.rangeX);
  if (!targets.length) return false;
  w.shotN = (w.shotN || 0) + 1;
  if (typeof sfxFire === 'function') sfxFire(w.id); // 工單66：開火聲（很多一起響自動變小聲）
  // 方尖碑：每第 5 發必定暴擊
  const ob = s.obMult > 0 && w.shotN % ITEMS.obelisk.every === 0;
  const crit = ob || Math.random() < s.crit;
  const dmg = s.dmg * (crit ? Math.max(s.critMult, ob ? s.obMult : 0) : 1);
  // 遺物閃光：暴擊時荷魯斯之眼、方尖碑閃；一般加成（太陽、卡諾卜、面具、莎草紙）開火時閃（每件最多每秒一次）
  if (s.relics.length) for (const b of s.relics) {
    const bf = ITEMS[b.id].buff;
    if ((bf === 'crit' && crit && !ob) || (bf === 'obelisk' && ob) || bf === 'dmg' || bf === 'rate' || bf === 'area' || bf === 'rateDown') flashRelic(b);
  }
  const t = (w.id === 'drone' && airTarget(targets)) || targets[0]; // 工單46：無人機先打遠程怪
  const mz = muzzle(w), fromY = mz.y;
  w.flash = 0.6;
  const col = wColor(w); // 工單26：子彈顏色（有主屬性就換屬性色，形狀不變）
  switch (d.fire) {
    case 'shot': // 單體子彈（無人機連射、冷凍砲冰彈）
      G.shots.push({ x: mz.x, y: fromY + rand(-2, 2), target: t, dmg, crit, src: w, st: s, spd: d.shotSpd || 600, kind: d.shotKind, col });
      if (w.id === 'drone' && tal('wmWing_drone')) { // 工單50：無人機：僚機（小一號跟在旁邊，一起打）
        const wp = wingSpot(w);
        if (wp) G.shots.push({ x: wp.x + wp.size * 0.3, y: wp.y + 2, target: (targets[1] && Math.random() < 0.5 ? targets[1] : t), dmg: dmg * tal('wmWing_drone'), crit, src: w, st: s, spd: d.shotSpd || 600, kind: d.shotKind, col, wing: 1 });
      }
      break;
    case 'swarm': { // 三架小無人機各追一隻
      // 工單14 追加：3 隻小蜂飛到後排，各打不同的怪（從最後面的往前挑）
      // 工單61 F6：三隻各找不同的怪：先挑還沒被別隻小蜂盯上的（從後排往前），怪不夠三隻才重複
      const busy = new Set(G.shots.filter(o => o.kind === 'mini' && o.target).map(o => o.target)), pool = [...targets].reverse(), fresh = pool.filter(m => !busy.has(m)), pick = [];
      for (let i = 0; i < d.count; i++) pick.push(fresh[i] || pool[(i - fresh.length) % pool.length] || pool[0]);
      for (let i = 0; i < d.count; i++) {
        const tg = pick[i];
        G.shots.push({ x: mz.x - 4, y: fromY - 6 + i * 6, target: tg, dmg, crit, src: w, st: s, spd: 380, kind: 'mini', wob: rand(0, 6), oy: (i - (d.count - 1) / 2) * 26, col });
      }
      break;
    }
    case 'bite': { // 機械狗：從基地前跑出去撲咬（跑到了才咬下去）
      const dg = dogOf(w);
      dg.bites.push({ dmg, crit, s });
      if (tal('wmBite_dog')) for (let i = 1; i < WEAPON_MOD.dog.bites; i++) dg.bites.push({ dmg, crit, s, extra: true }); // 工單50：機械狗：連咬
      if (!dogLive(dg.target)) dg.target = dogNearest(dg) || t; // 工單60 B3：咬離狗自己最近的那隻
      dg.idle = 0;
      break;
    }
    case 'pierce': { // 貫穿整排
      const band = d.band * s.area;
      // 工單23：光束從砲口一直線打向那隻怪，延長到戰場右邊（不再拐直角彎）
      const ex = FIELD_W + 10, ey = mz.y + (t.y - mz.y) * (ex - mz.x) / Math.max(20, t.x - mz.x);
      const el = fxMainElem(s.elem) || 'none'; // 工單69 六.2：光束外層照屬性上色
      const hitL = targets.filter(m => Math.abs(ly(m) - ly(t)) <= band);
      G.beams.push({ kind: 'laser', x1: mz.x, y1: mz.y, x2: ex, y2: ey, w: band * laneK(), t: 0.2, max: 0.2, col, el, hits: hitL.slice(0, 6).map(m => ({ x: m.x, y: m.y - 14, s: Math.random() * 6 })) });
      for (const m of hitL) hit(m, dmg, crit, w, s);
      if (tal('wmRefract_laser') && hitL.length) { // 工單50：雷射：折射——打到的最後一隻（最遠那隻）再折一道光到旁邊最近、還沒打到的那隻，一路上的都打
        const last = hitL.reduce((a, b) => (b.x > a.x ? b : a));
        const nx = targets.filter(m => m.hp > 0 && !hitL.includes(m)).sort((a, b) => Math.hypot(a.x - last.x, ly(a) - ly(last)) - Math.hypot(b.x - last.x, ly(b) - ly(last)))[0];
        if (nx) {
          const ax = last.x, ay = ly(last), dx = nx.x - ax, dy = ly(nx) - ay, L2 = Math.max(1, dx * dx + dy * dy);
          G.beams.push({ kind: 'laser', x1: last.x, y1: last.y - 8, x2: nx.x, y2: nx.y - 8, w: band * laneK() * 0.7, t: 0.2, max: 0.2, col, el, hits: [{ x: nx.x, y: nx.y - 14, s: 1 }] });
          for (const m of targets) {
            if (m.hp <= 0 || hitL.includes(m)) continue;
            const u = Math.max(0, Math.min(1, ((m.x - ax) * dx + (ly(m) - ay) * dy) / L2));
            if (Math.hypot(m.x - (ax + u * dx), ly(m) - (ay + u * dy)) <= band) hit(m, dmg, crit, w, s);
          }
        }
      }
      break;
    }
    case 'chain': { // 連鎖
      let last = { x: mz.x, y: fromY };
      const hitList = [t];
      let cur = t;
      const first = d.born === 'bolt' && w._chainWave !== G.wave && targets.length > s.chain; // 工單44 特斯拉被動：每波開戰第一擊一定跳滿最大隻數（射程內的怪不比平常跳的多時先不算，留給跳得滿的那一擊）
      if (first) w._chainWave = G.wave;
      const nMax = first ? Math.max(s.chain, WEAPON_PASSIVE.tesla.firstMax) : s.chain;
      while (hitList.length < nMax) {
        let best = null, bd = 1e9;
        for (const m of targets) {
          if (hitList.includes(m)) continue;
          const dd = Math.hypot(m.x - cur.x, ly(m) - ly(cur));
          if (dd < bd) { bd = dd; best = m; }
        }
        if (!best) break;
        hitList.push(best); cur = best;
      }
      if (first && hitList.length > 1 && G.texts.length < 40) G.texts.push({ x: t.x - 10, y: monsterBox(t).top - 26, txt: `滿跳 ×${hitList.length}`, color: '#c9b8ff', size: 15, t: 0.8, max: 0.8, pop: 0.12 });
      for (const m of hitList) {
        G.beams.push({ kind: 'arc', x1: last.x, y1: last.y, x2: m.x, y2: m.y - 8, t: first ? 0.4 : 0.24, max: first ? 0.4 : 0.24, col, w: first ? 2 : 1 });
        m.zapT = 0.5;
        last = m;
        hit(m, dmg, crit, w, s);
      }
      break;
    }
    case 'shell': // 範圍爆炸：砲彈飛過去落地才炸
      G.shells.push({ x0: mz.x, y0: fromY - 4, x1: t.x - 10, y1: t.y, ly1: ly(t), f: 0, dmg, crit, src: w, st: s, r: s.radius, col });
      break;
    case 'ring': { // 震一圈，前排往後推
      const r = (t.x - PLAYER_X) + d.reach * s.area;
      G.beams.push({ kind: 'ring', x1: mz.x, y1: mz.y, x2: 0, y2: 0, r: Math.max(20, r - (mz.x - PLAYER_X)), t: 0.45, max: 0.45, col });
      for (const m of [...G.monsters]) {
        if (m.hp <= 0 || m.x - PLAYER_X > r) continue;
        hit(m, dmg, crit, w, s);
        if (G.berserk) continue; // 狂暴的怪不會被震退
        const SP = WEAPON_PASSIVE.sonic, push = SP.push * s.area * (MONSTERS[m.type].boss ? SP.boss : 1); // 工單44：數字在 WEAPON_PASSIVE.sonic
        if (!knockBack(m, push)) continue; // 工單60 B2：霸體中不退（傷害上面已經吃了）
        if (push > 3 && G.beams.length < 120) G.beams.push({ kind: 'push', x1: m.x, y1: m.y, x2: m.x, y2: m.y, len: push, t: 0.35, max: 0.35, col }); // 工單44：推回去的拖痕
      }
      break;
    }
    case 'drill': { // 電漿鑽頭：射出一根電漿鑽，沿著最前面那隻怪的那一排直直往前衝，穿過去的每隻都打
      const sp = weaponSpots().get(w.uid);
      const lane = t.lane;
      if (!G.drills) G.drills = [];
      // 工單13 補做：塔上的鑽頭飛出去，底座上再長一顆（工單27 換 A09 切出來的鑽頭；格子上 drawItemArt、戰場上 fxDrawDrillWeapon 看 _drillShot）
      w._drillShot = G.time; w._drillEvery = s.every;
      const dm = isTower(w) ? muzzle(w) : null; // 工單26：鑽頭從背包格子飛出去（工單49：蠕蟲上戰場了，從蠕蟲的頭鑽進地底）
      const x0 = dm ? dm.x : sp ? sp.x + sp.size * 0.9 : PLAYER_X + 30;
      G.drills.push({ x: x0, x0, lane, ly: ly(t), y0: dm ? dm.y : sp ? sp.y : PLAYER_Y, f: 0, dmg, crit, src: w, st: s, done: new Set(), spin: rand(0, 6) });
      break;
    }
    case 'sky': { // 全場一起扣血
      const list = G.monsters.filter(m => m.hp > 0 && m.x <= hitX()); // 工單60 B1
      w.skyN = (w.skyN || 0) + 1;
      // 工單13 補做：每打 sweepEvery 次，換成 A98-1 飛下來從左往右橫掃一次（傷害一樣，雷射掃到才扣）
      if (d.sweepEvery && w.skyN % d.sweepEvery === 0 && !G.sweeps.some(q => q.w === w)) {
        G.sweeps.push({ w, t0: G.time, list, dmg, crit, st: s, done: new Set() });
        break;
      }
      const sm = satMuzzle(w); // 砲口朝下：光從砲口打下去
      for (const m of list) {
        G.beams.push({ kind: 'sky', x0: sm.x, y0: sm.y, x1: m.x, y1: m.y, x2: m.x, y2: m.y, t: 0.5, max: 0.5, col });
        hit(m, dmg, crit, w, s);
      }
      G.flashSky = 0.2;
      if (tal('wmBeam_sat') && w.skyN % WEAPON_MOD.sat.every === 0 && list.length) { // 工單50：衛星：雙光柱——多一道打血最多的那隻
        const big = list.filter(m => m.hp > 0).sort((a, b) => b.hp - a.hp)[0];
        if (big) { G.beams.push({ kind: 'sky', x0: sm.x + 18, y0: sm.y, x1: big.x, y1: big.y, x2: big.x, y2: big.y, t: 0.6, max: 0.6, col }); hit(big, dmg, crit, w, s); }
      }
      break;
    }
  }
  return true;
}

/* ---------------- 機械狗：跑出去咬、咬完換下一隻或跑回來 ---------------- */
function dogOf(w) {
  if (!G.dogs) G.dogs = new Map();
  let dg = G.dogs.get(w.uid);
  if (!dg) {
    const sp = weaponSpots().get(w.uid);
    dg = { w, x: sp ? sp.x : PLAYER_X + 20, fy: sp ? sp.y : PLAYER_Y + 38, bites: [], target: null, idle: 0, dir: 1, run: 0, biteT: 0 };
    G.dogs.set(w.uid, dg);
  }
  return dg;
}
function dogLive(m) { return !!(m && m.hp > 0 && G.monsters.includes(m) && m.x <= hitX()); }
function dogNearest(dg) { // 工單60 B3：離狗自己最近的怪（紅線內）
  let best = null, bd = Infinity;
  for (const m of aliveTargets()) { const d = Math.hypot(m.x - dg.x, monsterBox(m).bottom - dg.fy); if (d < bd) { bd = d; best = m; } }
  return best;
}
function updateDogs(dt) {
  if (!G.dogs) return;
  for (const [uid, dg] of G.dogs) {
    const w = dg.w, d = ITEMS[w.id];
    const sp = weaponSpots().get(uid);
    if (!sp || !G.items.includes(w)) { G.dogs.delete(uid); continue; }
    dg.biteT = Math.max(0, dg.biteT - dt);
    // 工單60 B3：咬完不回待命位：這隻死了／走出紅線就跳去離狗最近的下一隻；紅線內沒怪（或波結束）才跑回去
    if (!dogLive(dg.target)) dg.target = dogNearest(dg);
    let tx, tfy;
    if (dg.target) { const b = monsterBox(dg.target); tx = dg.target.x - b.dw * 0.35 - 6; tfy = b.bottom; dg.idle = 0; }
    else { tx = sp.x; tfy = sp.y; dg.bites.length = 0; }
    const dx = tx - dg.x, dy = tfy - dg.fy, dist = Math.hypot(dx, dy);
    const step = d.run * dt;
    if (dist > step) { dg.x += (dx / dist) * step; dg.fy += (dy / dist) * step; dg.run += dt; dg.dir = dx >= 0 ? 1 : -1; dogDust(dg, sp, dt); }
    else { dg.x = tx; dg.fy = tfy; dg.dir = 1; }
    if (dg.bites.length && dg.target && dist <= step + 4 && !(dg.bites[0].extra && dg.biteT > 0.22 - WEAPON_MOD.dog.gap)) { // 工單50：連咬的第二口隔一下
      const b = dg.bites.shift();
      const m = dg.target;
      dg.biteT = 0.22;
      G.beams.push({ kind: 'bite', x1: m.x, y1: m.y, x2: m.x, y2: m.y, t: 0.25, max: 0.25, col: wColor(w) }); // 工單34：咬的爪痕跟屬性色
      if (!G.berserk) m.stunT = Math.max(m.stunT || 0, d.stun * (MONSTERS[m.type].boss ? 0.5 : 1)); // 被咬到停一下（首領停一半）
      hit(m, b.dmg, b.crit, w, b.s);
      areaHit('dog', m, { dmg: b.dmg, crit: b.crit, src: w, st: b.s }); // 工單44：撲咬順劈
    }
  }
}
// 戰場上機械狗現在畫在哪（沒跑出去就是 null，照原本的位置畫）
function dogDrawSpot(p) {
  const dg = G.phase === 'fight' && G.dogs && G.dogs.get(p.it.uid); // 工單70 #13：不在打就畫在家
  if (!dg) return null;
  if (Math.hypot(dg.x - p.x, dg.fy - p.y) < 1 && !dg.biteT) return null;
  return Object.assign({}, p, { x: dg.x, y: dg.fy, run: dg.run > 0 && Math.hypot(dg.x - p.x, dg.fy - p.y) > 2 && !dg.biteT, flip: dg.dir < 0, bite: dg.biteT });
}
// 工單34：機械狗跑的時候腳下揚起一點沙（省電畫質：少一點）
function dogDust(dg, sp, dt) {
  const S = FXLIB.summon; if (!S) return;
  const D = S.P.dog, L = S.P.lite, lite = fxLite();
  dg.dustT = (dg.dustT || 0) + dt;
  if (dg.dustT < (lite ? L.dustEvery : D.dustEvery)) return;
  dg.dustT = 0;
  if (G.particles.length > (lite ? L.maxParticles : 300)) return;
  const n = lite ? L.dustN : D.dustN, w = sp ? sp.size * 0.8 : 26;
  for (let i = 0; i < n; i++) G.particles.push({ x: dg.x - dg.dir * w * rand(0.15, 0.45), y: dg.fy - rand(0, 3), vx: -dg.dir * rand(15, 45), vy: rand(-28, -8), life: rand(0.3, 0.5), color: D.dustCol, floor: dg.fy + 2, dust: rand(D.dustSize[0], D.dustSize[1]) });
}
/* ---------------- 雷射蜘蛛（A152）：工單52 B2（董事長 12/17 定，取代工單49「走到最前面」）它是遠程，站在後排（主角前面一點）上下來回走、邊走邊射，不衝到怪前面
   鑽地蠕蟲（A153）鑽的時候沉在地底 ---------------- */
// 數字都在 fxlib/weapon/crawler.js（FXLIB.crawler.P.spider）
function updateSpiders(dt) {
  if (!G.spiders) G.spiders = new Map();
  const S = FXLIB.crawler.P.spider, spots = weaponSpots();
  for (const uid of [...G.spiders.keys()]) if (!spots.has(uid) || spots.get(uid).it.id !== 'laser') G.spiders.delete(uid);
  const age = G.time - (G.launchT0 == null ? -99 : G.launchT0), go = G.phase === 'fight' && age >= FXLIB.summon.P.launch.t;
  let idx = 0;
  for (const p0 of [...spots.values()].sort((a, b) => a.x - b.x)) {
    if (p0.it.id !== 'laser') continue;
    let sd = G.spiders.get(p0.it.uid);
    if (!sd) { sd = { x: p0.x, y: p0.y, dir: idx % 2 ? -1 : 1, walk: false, dustT: 0 }; G.spiders.set(p0.it.uid, sd); }
    idx++;
    if (G.phase !== 'fight') { sd.x = p0.x; sd.y = p0.y; sd.walk = false; continue; }
    // 後排：主角前面一點（不超過 backX）；上下在路的範圍裡來回走
    const tx = go ? Math.min(Math.max(p0.x, PLAYER_X + S.backFwd), FIELD_W * S.backX) : p0.x;
    const yT = LANE_T + (LANE_B - LANE_T) * S.patrol[0], yB = LANE_T + (LANE_B - LANE_T) * S.patrol[1];
    const dx = tx - sd.x, step = S.spd * dt;
    sd.x = Math.abs(dx) <= step ? tx : sd.x + Math.sign(dx) * step;
    if (go) {
      sd.y += sd.dir * S.patrolSpd * dt;
      if (sd.y < yT) { sd.y = yT; sd.dir = 1; }
      if (sd.y > yB) { sd.y = yB; sd.dir = -1; }
    } else { const dy = p0.y - sd.y; sd.y = Math.abs(dy) <= step ? p0.y : sd.y + Math.sign(dy) * step; }
    sd.walk = go || Math.abs(dx) > 0.5;
    if (sd.walk && (sd.dustT += dt) >= S.dustEvery && G.particles.length < (fxLite() ? 90 : 300)) {
      sd.dustT = 0;
      for (let i = 0; i < S.dustN; i++) G.particles.push({ x: sd.x - p0.size * rand(-0.4, 0.4), y: sd.y - rand(0, 3), vx: rand(-20, 20), vy: rand(-22, -6), life: rand(0.25, 0.45), color: S.dustCol, floor: sd.y + 2, dust: rand(S.dustSize[0], S.dustSize[1]) });
    }
  }
}
function spiderDrawSpot(p0) {
  const sd = G.phase === 'fight' && G.spiders && G.spiders.get(p0.it.uid); // 工單70 #13
  if (!sd) return null;
  return Object.assign({}, p0, { x: sd.x, y: sd.y != null ? sd.y : p0.y, walk: sd.walk });
}
// 蜘蛛的雷射眼在戰場上哪裡（圖怎麼畫見 js/fx.js fxDrawWeapon：地上的武器腳底在 p.y、寬最多 maxW）
function spiderEye(p) {
  const im = artImg(fieldArtName('laser', p.it.tier)), E = FXLIB.crawler.P.spider.eye;
  if (!im) return { x: p.x + p.size * 0.35, y: p.y - p.size * 0.55 };
  const ar = im.naturalWidth / im.naturalHeight;
  let h = p.size, w = h * ar;
  if (p.maxW && w > p.maxW) { w = p.maxW; h = w / ar; }
  return { x: p.x - w / 2 + w * E[0], y: p.y - h + h * E[1] };
}
// 蠕蟲沉多深（0＝站在地上、1＝整隻在地底）：開火就沉下去，最後一根鑽完等一下再冒回來
function wormSink(it) { return G.phase === 'fight' ? it._sinkK || 0 : 0; }
function updateWorms(dt) {
  const W = FXLIB.crawler.P.worm;
  for (const it of G.items) {
    if (it.id !== 'drill') continue;
    const busy = G.drills && G.drills.some(q => q.src === it), waited = it._wormEnd == null || G.time - it._wormEnd >= W.wait;
    it._sinkK = busy ? Math.min(1, (it._sinkK || 0) + dt / W.sink) : waited ? Math.max(0, (it._sinkK || 0) - dt / W.rise) : it._sinkK || 0;
  }
}
// 工單34：召喚物（會飛出去、跑出去的）＝無人機、機械狗、衛星（工單49：加雷射蜘蛛、鑽地蠕蟲；蜂群拿掉）
const SUMMONS = new Set(['drone', 'dog', 'sat', 'laser', 'drill']); // 工單49：雷射蜘蛛、鑽地蠕蟲也從格子跳出去；蜂群改成留在格子裡的機櫃
// 這件在背包格子正中間的位置（換成戰場座標；背包在戰場下面）
function summonCellPt(it, pr, fr) {
  if (!pr.width || !fr.width) return null;
  const { gx, gy } = gridOrigin(), cs = cellsOf(it);
  const xs = cs.map(q => q[0]), ys = cs.map(q => q[1]);
  const lx = gx + (Math.min(...xs) + Math.max(...xs) + 1) / 2 * CELL, lyy = gy + (Math.min(...ys) + Math.max(...ys) + 1) / 2 * CELL;
  const kx = FIELD_W / fr.width;
  return { x: (pr.left + lx * pr.width / PACK_W - fr.left) * kx, y: (pr.top + lyy * pr.height / PACK_H - fr.top) * kx, lx, ly: lyy };
}
/* ---------------- 工單25（pick6 選定）：無人機飛到最前面那隻怪頭上打；1 台繞小圈（B）、2 台以上散開圍一圈（C） ---------------- */
// 特效、飛法的數字都在 fxlib/weapon/drone.js（fxlib.html 可以調）
function frontMonster() {
  let f = null;
  for (const m of G.monsters) if (m.hp > 0 && m.x <= FIELD_W - 6 && (!f || m.x < f.x)) f = m;
  return f;
}
function updateDrones(dt) {
  if (!G.droneFx) G.droneFx = new Map();
  const ds = [...weaponSpots().values()].filter(p => p.it.id === 'drone');
  const f = G.phase === 'fight' ? airTarget(G.monsters) || frontMonster() : null; // 工單46：有遠程怪就飛去牠頭上
  const top = f ? monsterBox(f).top : 0; // 停在那隻怪的頭頂上面
  ds.forEach((p, i) => {
    let st = G.droneFx.get(p.it.uid);
    if (!st) { st = { x: p.x, y: p.y, tilt: 0 }; G.droneFx.set(p.it.uid, st); }
    const g = f ? FXLIB.drone.goal(f.x, top, i, ds.length, G.time + (ds.length > 1 ? 0 : p.it.uid * 0.7)) : { x: p.x, y: p.y };
    FXLIB.drone.step(st, g.x, g.y, dt);
  });
  if (G.droneFx.size > ds.length) for (const k of [...G.droneFx.keys()]) if (!ds.some(p => p.it.uid === k)) G.droneFx.delete(k);
}
// 工單50：無人機「僚機」：小一號跟在本體左後方（本體不在戰場上就沒有）
function wingSpot(w) {
  const p0 = weaponSpots().get(w.uid), p = p0 && droneSpot(p0);
  if (!p) return null;
  return Object.assign({}, p, { x: p.x - p.size * 0.75, y: p.y + p.size * 0.15 + Math.sin(G.time * 3.1 + w.uid) * 3, size: p.size * 0.55, wing: true });
}
function droneSpot(p) {
  const st = G.phase === 'fight' && G.droneFx && G.droneFx.get(p.it.uid); // 工單70 #13
  return st ? Object.assign({}, p, { x: st.x, y: st.y, tilt: st.tilt }) : null;
}
/* ---------------- 工單25（pick6 選定 B）：衛星沿著天空慢慢左右巡航（商店時停在左上角，不蓋預告框） ---------------- */
function satBase(p) {
  if (!p || p.it.id !== 'sat') return p;
  const sats = [...weaponSpots().values()].filter(q => q.it.id === 'sat'), i = Math.max(0, sats.indexOf(p));
  const home = SAT_HOME.x + i * SAT_HOME.gap, cx = FXLIB.sat.cruiseX(FIELD_W * 0.5, FIELD_W, G.time, i * 2.1);
  return Object.assign({}, p, { x: home + (cx - home) * fieldK, y: p.y + SAT_HOME.dy * (1 - fieldK) }); // 工單26：商店時往左下挪開「第1波／共60波」
}
const SAT_HOME = { x: 30, gap: 30, dy: 16 };
/* ---------------- 衛星光炮（工單13 補做）：A98 平常從砲口往下射；每幾次換 A98-1 橫掃 ---------------- */
const SWEEP_T = { down: 0.3, beam: 0.75, hold: 0.95, end: 1.3 }; // 幾秒時：飛到低處、雷射掃到底、掃完、飛回原位
// 武器在戰場上畫多大（跟 fxDrawWeapon 同一個算法）
function wBox(p, art) {
  const im = artImg(art);
  if (!im) return { w: p.size, h: p.size };
  const ar = im.naturalWidth / im.naturalHeight;
  let h = p.size, w = h * ar;
  if (p.maxW && w > p.maxW) { w = p.maxW; h = w / ar; }
  return { w, h };
}
// 衛星現在在哪、長什麼樣（橫掃中會飛下來、換成 A98-1）
function satSpot(w, p) {
  const q = G.sweeps && G.sweeps.find(z => z.w === w);
  if (!q) return null;
  const a = G.time - q.t0;
  const BIG = 1.6; // 飛下來時放大一點，看得出是 A98-1
  const size = p.size * BIG;
  const art = a < SWEEP_T.hold ? 'A98-1' : fieldArtName(w.id, w.tier); // 工單58：飛回去時用自己那階的圖
  const b = wBox({ size, maxW: p.maxW * BIG }, art);
  // 低處：砲口對齊路的中間
  const lowY = (LANE_T + LANE_B) / 2 - b.h * (ART_PT.sweepMuzzle[1] - 0.5);
  const lowX = Math.max(PLAYER_X + 10, p.x);
  let k;
  if (a < SWEEP_T.down) k = a / SWEEP_T.down;
  else if (a < SWEEP_T.hold) k = 1;
  else k = Math.max(0, 1 - (a - SWEEP_T.hold) / (SWEEP_T.end - SWEEP_T.hold));
  k = k * k * (3 - 2 * k);
  return Object.assign({}, p, { x: p.x + (lowX - p.x) * k, y: p.y + (lowY - p.y) * k, size: p.size + (size - p.size) * k, maxW: p.maxW * (1 + (BIG - 1) * k), art, sweepA: a });
}
function satMuzzle(w) {
  const p0 = satBase(weaponSpots().get(w.uid));
  muzzle(w); // 開火閃一下
  if (!p0) return { x: PLAYER_X + 40, y: FLY_Y };
  const p = satSpot(w, p0) || p0;
  const b = wBox(p, p.art || fieldArtName(w.id, w.tier));
  const y = p.y + Math.sin(G.time * 2.4 + w.uid) * 3;
  return { x: p.x, y: y - b.h / 2 + b.h * ART_PT.satMuzzle[1] };
}
function sweepMuzzle(p) {
  const b = wBox(p, 'A98-1');
  const y = p.y + Math.sin(G.time * 2.4 + p.it.uid) * 3;
  return { x: p.x - b.w / 2 + b.w * ART_PT.sweepMuzzle[0], y: y - b.h / 2 + b.h * ART_PT.sweepMuzzle[1] };
}
// 雷射頭現在掃到哪（x）；沒在掃就回 null
function sweepFront(q, mx) {
  const a = G.time - q.t0;
  if (a < SWEEP_T.down || a > SWEEP_T.hold) return null;
  const f = Math.min(1, (a - SWEEP_T.down) / (SWEEP_T.beam - SWEEP_T.down));
  return mx + (FIELD_W + 20 - mx) * f;
}
function updateSweeps() {
  if (!G.sweeps || !G.sweeps.length) return;
  for (const q of G.sweeps) {
    const p0 = satBase(weaponSpots().get(q.w.uid));
    const a = G.time - q.t0;
    const p = p0 && satSpot(q.w, p0);
    const fx = p ? sweepFront(q, sweepMuzzle(p).x) : null;
    for (const m of q.list) {
      if (q.done.has(m) || m.hp <= 0) continue;
      // 雷射頭掃到就扣；掃完還沒扣到的（衛星不見了之類）一起扣
      if ((fx != null && fx >= m.x - 8) || a >= SWEEP_T.hold) { q.done.add(m); hit(m, q.dmg, q.crit, q.w, q.st); }
    }
    if (a >= SWEEP_T.end || !p0) q.gone = true;
  }
  G.sweeps = G.sweeps.filter(q => !q.gone);
}
/* ---------------- 電漿鑽頭：射出去的電漿鑽 ---------------- */
function updateDrills(dt) {
  if (G.wormPops && G.wormPops.length) { for (const q of G.wormPops) q.t += dt; G.wormPops = G.wormPops.filter(q => q.t < FXLIB.crawler.P.worm.pop.t); }
  if (!G.drills || !G.drills.length) return;
  for (const p of G.drills) {
    const d = ITEMS[p.src.id];
    p.f += dt;
    const yy = laneY(p.lane);
    p.y = p.f < 0.12 ? p.y0 + (yy - p.y0) * (p.f / 0.12) : yy; // 先從鑽頭身上落到那一排
    p.x += d.boltSpd * dt;
    const band = d.band * p.st.area * (1 + tal('wmPop_drill')); // 工單50：鑽頭：鑽得更寬（從地底冒出的範圍）
    for (const m of G.monsters) {
      if (m.hp <= 0 || p.done.has(m) || Math.abs(ly(m) - p.ly) > band || Math.abs(m.x - p.x) > 16) continue;
      p.done.add(m);
      // 同一隻一直被鑽：越鑽越痛（最多 3 倍），1 秒沒被鑽到重算
      if (m.drillW === p.src.uid && G.time - m.drillAt < d.rampReset) m.drillN++; else m.drillN = 0;
      m.drillW = p.src.uid; m.drillAt = G.time;
      const mul = Math.min(d.rampMax, 1 + d.ramp * m.drillN);
      hit(m, p.dmg * mul, p.crit, p.src, p.st);
      p.heat = mul / d.rampMax;
      // 工單49：蠕蟲從怪腳下竄出來（只是畫面；同一隻怪竄完才會再竄）
      const PO = FXLIB.crawler.P.worm.pop;
      if (!G.wormPops) G.wormPops = [];
      if (!(m.wormPopT > G.time) && G.wormPops.length < PO.max) { m.wormPopT = G.time + PO.t; G.wormPops.push({ x: m.x, y: monsterBox(m).bottom, t: 0, it: p.src }); }
      const ks = tal('wmStun_drill'); // 工單50：鑽頭：頂飛（同一隻 1 秒內只頂一次；王暈一半；狂暴不暈）
      if (ks && m.hp > 0 && !(m.knockAt > G.time - 1)) { m.knockAt = G.time; m.knockT = 0.35; if (!G.berserk) m.stunT = Math.max(m.stunT || 0, ks * (MONSTERS[m.type].boss ? 0.5 : 1)); }
    }
    if (p.x > FIELD_W + 30) { p.gone = true; p.src._wormEnd = G.time; }
  }
  G.drills = G.drills.filter(p => !p.gone);
}

function update(dt) {
  G.time += dt;
  ensureFx();
  if (G.phase !== 'fight' && G.dogs && G.dogs.size) updateDogs(dt); // 工單61 F10：一波打完、排背包時，機械狗跑回主角旁邊坐好
  G.screenShake = Math.max(0, G.screenShake - dt); G.baseShake = Math.max(0, G.baseShake - dt);
  if (G.stepShake > 0) G.stepShake -= dt;
  for (const f of G.wfx.values()) f.kick = Math.max(0, f.kick - dt * 6);
  for (const c of G.corpses) c.t -= dt;
  G.corpses = G.corpses.filter(c => c.t > 0);
  for (const p of G.puddles) p.t -= dt;
  G.puddles = G.puddles.filter(p => p.t > 0);
  if (G.relicFx) for (const [k, f] of G.relicFx) { f.t -= dt; if (f.t <= -2) G.relicFx.delete(k); }
  for (const m of G.monsters) {
    m.y = laneY(m.lane); // 戰場放大縮小時，怪跟著路走
    if (m.lungeT > 0) m.lungeT -= dt;
    if (m.knockT > 0) m.knockT -= dt; // 工單50：鑽頭頂飛
    if (m.shakeT > 0) m.shakeT -= dt;
    if (m.zapT > 0) m.zapT -= dt;
    // 中毒：腳下留一灘毒液
    if (m.poison && m.poison.length && m.hp > 0) {
      m.puddleT = (m.puddleT || 0) - dt;
      if (m.puddleT <= 0 && G.puddles.length < 30) { m.puddleT = 0.6; G.puddles.push({ x: m.x + rand(-3, 3), y: m.y + MONSTERS[m.type].size * MONSTER_FIT[m.type].foot - 1, r: MONSTERS[m.type].size * rand(0.6, 0.9), t: 2.4 + tal('puddleTime') }); }
    }
  }
  for (const it of G.items) { it.flash = FXLIB.tierup.tick(it.flash, dt); if (it.popT > 0) it.popT -= dt; } // 工單24：升階閃白在特效庫 fxlib/general/tierup.js
  G.hurt = Math.max(0, G.hurt - dt);
  G.shield = Math.max(0, (G.shield || 0) - dt);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  compileWatch(dt); // 工單22：編譯邊亮起、同頻升階
  renderSync();      // 工單22：同頻欄（背包有變才重畫）

  if (G.phase === 'fight') {
    G.waveT += dt;
    // 殺怪回血上限：每秒重算
    G.healWin = (G.healWin || 0) + dt;
    if (G.healWin >= 1) { G.healWin -= 1; G.healUsed = 0; G.leechUsed = 0; }
    stepLeech(dt); // 工單47：安卡吸血跳字、小十字
    // 一波打太久：怪物狂暴（走快、打更痛）
    if (!G.berserk && G.waveT >= BAL.berserkAt) {
      G.berserk = true;
      G.banner = { text: '狂暴！怪物變強', t: 2.2, boss: true };
      G.texts.push({ x: PLAYER_X + 30, y: PLAYER_Y - 96, txt: '護盾失效', color: '#ff8a9a', size: 15, t: 2 });
    }
    // 出怪
    G.spawnT -= dt;
    if (G.queue.length && G.spawnT <= 0) {
      spawn(G.queue.shift());
      G.spawnT = spawnGap(G.wave) * rand(0.7, 1.3);
    }
    if (G.sandT > 0) G.sandT -= dt;
    if (G.fogT > 0) G.fogT -= dt;
    // 武器自動開火
    weaponOffTick(dt); hotkeyTick(dt); // 工單20：被王停掉的武器、三個按鍵冷卻
    for (const w of G.items) {
      if (ITEMS[w.id].kind !== 'atk') continue;
      if (w.offT > 0) continue; // 工單20：被定住、咬住、刪除、格式化
      w.cd -= dt * (G.sandT > 0 && G.sandUids && G.sandUids.has(w.uid) ? 1 - MON_SKILL.sand.rateDown : 1); // 工單17 沙暴：前排武器攻速 -20%
      if (w.qteSlowT > 0) w.cd += dt * (1 - BOSS_QTE[9].slow); // 工單38：索貝克「水閘」被淹的武器攻速減半
      if (w.cd <= 0) {
        if (fire(w)) w.cd = wstats(w).every;
        else w.cd = 0.1;
      }
    }
    updateDogs(dt);
    updateSpiders(dt); // 工單49
    updateWorms(dt); // 工單49
    updateDrills(dt);
    updateAllies(dt);
    updateFireTalents(dt);
    updateSweeps();
    updateDrones(dt); // 工單25
    if (G.eShieldT > 0) G.eShieldT = Math.max(0, G.eShieldT - dt); // 工單70 #24
    // 工單44 迫擊砲地上火：圈裡的怪一直燒（燒的時間照火屬性規則）
    if (G.fires && G.fires.length) {
      for (const f of G.fires) { f.t -= dt; within(f.x, f.ly, f.r, o => setBurn(o, f.dps, f.src)); }
      G.fires = G.fires.filter(f => f.t > 0);
    }
    // 天賦「毒沼」：走過毒液的怪疊一層毒
    if (G.toxic && G.toxic.length) {
      for (const p of G.toxic) {
        p.t -= dt;
        within(p.x, p.y, p.r, o => {
          if ((o.toxicCd || 0) > G.time) return;
          o.toxicCd = G.time + 1;
          addPoison(o, p.dps, p.src);
        });
      }
      G.toxic = G.toxic.filter(p => p.t > 0);
    }
    // BLT14 沙暴雷霆（雷 3 級）：每 6 秒劈場上血最多的 3 隻
    if (G.stormDmg > 0) {
      G.stormT += dt;
      const TS = TALENT_RULE.thunderStorm;
      if (G.stormT >= TS.every) {
        const list = G.monsters.filter(m => m.hp > 0 && m.x < hitX()).sort((a, b) => b.hp - a.hp).slice(0, TS.n); // 工單60 B1
        if (list.length) {
          G.stormT = 0;
          G.screenShake = Math.max(G.screenShake, 0.12);
          for (const tg of list) {
            G.beams.push({ kind: 'storm', x1: tg.x, y1: tg.y, x2: tg.x, y2: tg.y, t: 0.55, max: 0.55 });
            tg.zapT = 0.6;
            damage(tg, G.stormDmg * elemMul(tg, 'bolt'), false, null, false, ELEMS.bolt.color);
          }
        }
      }
    }
    // 怪物走路／打人：玩家門口一次只擠得下 BAL.gate 隻，其他在後面排隊
    let attackers = G.monsters.filter(m => m.hp > 0 && m.attacking).length;
    for (const m of G.monsters) {
      if (m.hp <= 0) continue;
      const def = MONSTERS[m.type];
      m.flash = Math.max(0, m.flash - dt);
      if (m.hitShow > 0) m.hitShow -= dt; // 工單27：頭上血條被打後顯示幾秒
      m.stopX = stopAt(m); // 工單27：怪的身體前緣頂到防火牆就停（fxlib/game/hero.js）
      if (m.burnT > 0) {
        m.burnT -= dt;
        m.burnTick = (m.burnTick || 0) + dt;
        if (m.burnTick >= 1) { m.burnTick -= 1; damage(m, m.burnDps * elemMul(m, 'fire'), false, m.burnSrc, true, ELEMS.fire.color); if (m.hp <= 0) continue; }
      }
      if (m.poison && m.poison.length) {
        m.poisonTick = (m.poisonTick || 0) + dt;
        if (m.poisonTick >= 1) {
          m.poisonTick -= 1;
          const full = m.poison.length >= TALENT_RULE.poisonStacks + tal('poisonStack'); // POI10 疊滿層毒傷 +35%
          damage(m, m.poison.reduce((a, p) => a + p.dps, 0) * elemMul(m, 'poison') * (1 + tal('poisonDmg')) * (full ? 1 + tal('poisonMaxBonus') : 1), false, m.poisonSrc, true, ELEMS.poison.color);
          if (m.hp <= 0) continue;
        }
        for (const p of m.poison) p.t -= dt;
        m.poison = m.poison.filter(p => p.t > 0);
      }
      if (m.curseT > 0) m.curseT -= dt;
      if (m.slowT > 0) m.slowT -= dt;
      if (m.fslowT > 0) m.fslowT -= dt;
      if (def.boss) bossStepFx(m);
      if (def.boss) bossTick(m, dt); // 工單20：王的蓄力、招式（冰住、咬住也照樣蓄力）
      if (G.berserk) { if (m.frozenT > 0) fxIceBreak(m); m.slowT = 0; m.fslowT = 0; m.frozenT = 0; m.stunT = 0; } // 狂暴的怪不怕變慢、冰凍、被咬停
      if (m.frozenT > 0) { m.frozenT -= dt; if (m.frozenT <= 0) { fxIceBreak(m); if (tal('frozenDmg')) m.slowT = TALENT_RULE.iceSlowTime + tal('slowTime'); } continue; } // 冰凍：不走也不打；解凍時冰晶碎掉（ICE10 解凍後減速重置）
      if (m.stunT > 0) { m.stunT -= dt; continue; } // 被機械狗咬到：停一下
      if (def.skill || m.drT > 0) monSkill(m, def, dt);
      if (m.x < G.closestX) G.closestX = m.x;
      if (def.ranged) { if (rangedStep(m, dt)) return; continue; } // 工單46：遠程怪站在後面射，不排隊、不被防火牆擋
      if (def.stay != null) { // 工單53 M2：噬魂蟲巢走進來就站住不動，只孵小蟲（不排隊、不咬人）
        if (m.standX == null) m.standX = FXLIB.hero.P.fwX + def.stay + (m.sj - 0.5) * def.stayJit;
        m.attacking = false; m.qRank = null; m.waiting = true;
        if (m.x > m.standX) m.x = Math.max(m.standX, m.x - m.spd * (m.slowT > 0 ? 0.6 : 1) * dt); // 召喚、Backspace 拉到後面的才會走回來
        if (m.riseT > 0) { m.riseT = Math.max(0, m.riseT - dt); if (Math.random() < dt * 14) sandBurst(m, 2); } // 工單60 B4：升起時一直噴一點沙
        continue;
      }
      const blk = G.allies && G.allies.length ? G.allies.find(a => a.hp > 0 && m.x > a.x - 4 && m.x - a.x < 26 && Math.abs(ly(m) - a.ly) < 30) : null;
      if (blk && m.x > m.stopX) { // 被小木乃伊擋住：停下來打木乃伊
        m.hitT -= dt;
        if (m.hitT <= 0) { m.hitT = def.hit; m.x -= 4; blk.hp -= m.atk; G.beams.push({ kind: 'bite', x1: blk.x, y1: blk.y - 20, x2: blk.x, y2: blk.y, t: 0.2, max: 0.2 }); }
        continue;
      }
      const qd = !m.attacking && attackers >= BAL.gate; // 工單27：前面擠滿了：在後面排隊（往後退一點、上下錯開）
      if (qd && m.qRank == null) m.qRank = (G.qN = ((G.qN || 0) + 1) % 4);
      if (!qd) m.qRank = null;
      const HQ = FXLIB.hero.P, qOff = qd ? HQ.back * (1 + (m.qRank >> 1) * 0.7) : 0;
      m.qyv = (m.qyv || 0) + ((qd ? (m.qRank % 2 ? 1 : -1) * HQ.qy : 0) - (m.qyv || 0)) * Math.min(1, dt * 4);
      if (m.x > m.stopX + qOff) {
        if (m.attacking) attackers--;
        const slow = Math.min(m.slowT > 0 ? Math.max(0.1, 1 - TALENT_RULE.iceSlow - tal('slowUp')) : 1, m.fslowT > 0 ? 1 - FROST_SLOW.pct : 1); // ICE04 寒霜減速 35%（ICE06 再 +5%）；冷凍砲自己的減速 25%（取比較慢的）
        const cslow = m.curseT > 0 && !G.berserk ? 1 - tal('curseSlow') : 1;             // CUR09 沉重枷鎖
        m.x -= m.spd * lineSpd(m) * slow * cslow * (G.berserk ? BAL.berserk.spd : 1) * (m.dashT > 0 ? 1 + MON_SKILL.dash.spdUp : 1) * (def.skill === 'dive' && m.age < MON_SKILL.dive.time ? 1 + MON_SKILL.dive.spdUp : 1) * (def.boss ? bossSpdMul(m) : 1) * dt;
        m.attacking = false;
        m.waiting = false; // 工單26：排過隊、被擊退後又往前走，要清掉「排隊中」，不然 fxPose 以為沒在走（滑行、沒有走路動作）
      } else if (!m.attacking && attackers >= BAL.gate) {
        m.waiting = true; // 排隊等
      } else {
        if (!m.attacking) attackers++;
        m.attacking = true;
        m.waiting = false;
        m.hitT -= dt;
        if (m.hitT <= 0) {
          m.hitT = def.hit * (G.berserk ? BAL.berserk.hit : 1) * (def.boss ? bossHitMul(m) : 1);
          m.x = Math.max(m.stopX - 6, m.x - 6); // 撲上去（工單27：最多撲過防火牆 6 像素，不會一直往前擠到主角身上）
          const B = BAL.berserk;
          // 受傷 ×(1 − 天賦減傷)；CUR09 被詛咒的怪打基地 -10%
          let mul = 1;
          if (def.skill === 'smash' && ++m.hitN % 3 === 0) { // 工單17 N01 黑曜石巨蠍：每第 3 下重擊 ×1.5
            mul = MON_SKILL.smash.mul; hitStop('heavy');
            if (G.texts.length < 40) G.texts.push({ x: m.x - 6, y: monsterBox(m).top - 14, txt: '重擊', color: '#ff5a5a', size: 15, t: 0.7, max: 0.7, pop: 0.12 });
          }
          if (hurtBase(m, m.atk * mul * (G.berserk ? B.atk + B.atkUp * Math.floor((G.waveT - BAL.berserkAt) / B.every) : 1))) return;
        }
      }
    }
    G.monsters = G.monsters.filter(m => m.hp > 0);
    if (G.phase === 'fight' && !G.queue.length && !G.monsters.length) winWave(); // 工單75：這一格裡已經輸了就不再判贏
  }

  // 子彈
  for (const s of G.shots) {
    const tx = s.target.x;
    let ty = s.target.y;
    if (s.oy) ty += s.oy * Math.min(1, Math.abs(tx - s.x) / 140); // 小蜂分開飛：離怪越近才越靠攏
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    const step = s.spd * dt;
    if (s.kind === 'mini') { s.tr = s.tr || []; s.tr.push(s.x, s.y); if (s.tr.length > FXLIB.swarm.P.trail * 2) s.tr.splice(0, 2); } // 工單61 F6：毒綠尾巴
    if (s.kind === 'mini' && s.target.hp <= 0 && !s.re) { // 工單61 F6：盯的怪先死了：改追另一隻（優先沒人盯的），不要整群撞同一隻
      const busy = new Set(G.shots.filter(o => o !== s && o.kind === 'mini').map(o => o.target)), alive = G.monsters.filter(m => m.hp > 0 && m.x < hitX());
      const nt = alive.filter(m => !busy.has(m)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0] || alive[0];
      if (nt) { s.target = nt; s.re = 1; continue; }
    }
    if (d <= step || s.target.hp <= 0) {
      s.done = true;
      const tg = s.target, wasAlive = tg.hp > 0;
      if (wasAlive) hit(tg, s.dmg, s.crit, s.src, s.st);
      if (wasAlive && s.src && ITEMS[s.src.id].splash) areaHit(ITEMS[s.src.id].splash, tg, s); // 工單44：打一群（扇形、濺射、毒圈）
      if (s.src && s.src.id === 'drone' && !fxLite() && G.particles.length < 220) FXLIB.drone.spark(G.particles, s.x, s.y); // 工單25
    } else { s.x += (dx / d) * step; s.y += (dy / d) * step + (s.kind === 'mini' ? Math.sin(G.time * 14 + s.wob) * 40 * dt : 0); }
  }
  G.shots = G.shots.filter(s => !s.done);
  if (G.mshots && G.mshots.length && stepMonShots(dt)) return; // 工單46：遠程怪的子彈
  for (const sh of G.shells) {
    sh.f += dt / 0.55;
    if (sh.f >= 1) {
      sh.done = true;
      const r = sh.r;
      // 工單25（pick6 選定 A）：火球＋沙土噴起＋地上淡淡一圈光圈（fxlib/weapon/mortar.js）
      G.beams.push({ kind: 'mboom', x1: sh.x1, y1: sh.y1, x2: sh.x1, y2: sh.y1, r, ry: laneK(), t: FXLIB.mortar.P.boomT, max: FXLIB.mortar.P.boomT });
      if (!(sh.src && ITEMS[sh.src.id].born === 'fire')) G.beams.push({ kind: 'mfire', x1: sh.x1, y1: sh.y1, x2: sh.x1, y2: sh.y1, r, ry: laneK(), t: FXLIB.mortar.P.fireT, max: FXLIB.mortar.P.fireT }); // 工單69 六.1：地上一排小火（只是畫面；火屬性迫擊砲本來就留真的火）
      FXLIB.mortar.debris(G.particles, sh.x1, sh.y1 - 4, FXLIB.mortar.P, G.particles.length > 220 ? 4 : FXLIB.mortar.P.debrisN);
      for (const m of [...G.monsters]) if (m.hp > 0 && Math.hypot(m.x - sh.x1, ly(m) - sh.ly1) <= r) hit(m, sh.dmg, sh.crit, sh.src, sh.st);
      if (sh.src && ITEMS[sh.src.id].born === 'fire') { // 工單44 迫擊砲被動：落地處留一灘火，怪走過去會燒
        const MP = WEAPON_PASSIVE.mortar;
        if (!G.fires) G.fires = [];
        if (G.fires.length >= 10) G.fires.shift();
        G.fires.push({ x: sh.x1, y: sh.y1, ly: sh.ly1, r: r * MP.rK, t: MP.fireT, max: MP.fireT, dps: sh.dmg * MP.burn, src: sh.src });
      }
    }
  }
  G.shells = G.shells.filter(s => !s.done);
  G.flashSky = Math.max(0, (G.flashSky || 0) - dt);
  for (const b of G.beams) b.t -= dt;
  if (G.rfx && G.rfx.length) { for (const f of G.rfx) f.t -= dt; G.rfx = G.rfx.filter(f => f.t > 0); }
  G.beams = G.beams.filter(b => b.t > 0);
  for (const p of G.particles) {
    p.life -= dt;
    if (p.confetti) { p.vy = Math.min(p.vy + 90 * dt, 70); p.vx += Math.sin((p.life + p.x) * 6) * 60 * dt; }
    else if (p.dust) { p.vy *= 0.9; p.vx *= 0.9; }
    else p.vy += 420 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.8; }
  }
  G.particles = G.particles.filter(p => p.life > 0);
  if (fxLite() && FXLIB.summon && G.particles.length > FXLIB.summon.P.lite.maxParticles) G.particles.splice(0, G.particles.length - FXLIB.summon.P.lite.maxParticles); // 工單34 省電畫質：粒子減量
  tickDrops(dt);
  for (const t of G.texts) { t.t -= dt; t.y -= (t.crit ? 18 : 34) * dt; if (t.pop > 0) t.pop -= dt; if (t.shake > 0) t.shake -= dt; }
  G.texts = G.texts.filter(t => t.t > 0);
}

// 打倒王：記下這一章打過了（新的王 → 天賦點亮上限 +6）；打完跳王的台詞
function bossDown(m) {
  const c = MONSTERS[m.type].ch;
  if (!c) return;
  if (!META.bossNew) META.bossNew = [];
  const isNew = !META.bossNew.includes(c);
  let chips = 0;
  if (isNew) { META.bossNew.push(c); chips = firstClearChips(c); META.shards += chips; G.firstChips = (G.firstChips || 0) + chips; }
  G.bossTalk = { c, isNew, chips };
  saveMeta();
}
// 王的對話框：一句一句，點一下換下一句；點「跳過」全部關掉
function showBossTalk(c, isNew, then, chips = 0) {
  const lines = BOSS_LINES[c];
  const C = CHAPTERS[c];
  if (!lines) { if (then) then(); return; }
  let i = 0;
  const box = $('bossTalk');
  const draw = () => {
    const [who, say] = lines[i];
    const im = C.deadArt || C.art;
    $('btImg').src = `img/${im}.png?v=${ART_V}`;
    $('btHead').textContent = `第 ${c} 章　${bossFull(c)}　被打倒了`; // 工單54 N1
    $('btWho').textContent = who === C.name ? bossFull(c) : who; // 工單54 N1：王說話時寫稱號＋名字
    $('btSay').textContent = say;
    $('btWho').classList.toggle('me', who === '駭客');
    $('btNew').textContent = isNew ? `新的王！天賦點亮上限 +${TALENT_RULES.litPerBoss}${chips ? `｜首通獎勵 +${chips} 資料晶片` : ''}` : '';
    $('btNext').textContent = i < lines.length - 1 ? `點一下繼續（${i + 1}/${lines.length}）` : '點一下關閉';
  };
  const close = () => { box.classList.add('hidden'); box.onclick = null; $('btSkip').onclick = null; if (then) then(); };
  box.onclick = ev => { if (ev.target.id === 'btSkip') return; i++; if (i >= lines.length) close(); else draw(); };
  $('btSkip').onclick = ev => { ev.stopPropagation(); close(); };
  draw();
  box.classList.remove('hidden');
}
// 工單56 B5：過關掉算力幣：幾顆幣掉在戰場上彈一彈、停一下，再吸到頂欄算力數字（數字跳一下）。算力是馬上加的，只是頂欄晚一點才顯示
const COIN_DROP = { max: 8, base: 3, per: 5, size: 22, fall: 0.45, wait: 0.45, fly: 0.5, gap: 0.06 };
function goldShown() { return Math.max(0, G.gold - (G.goldHold || 0)); }
function coinDrop(bonus) {
  const st = $('stage'); if (!st || bonus <= 0) return;
  const F = COIN_DROP, n = Math.min(F.max, F.base + Math.floor(bonus / F.per));
  const gp = $('sGold').parentElement, gx = gp.offsetLeft + 16, gy = gp.offsetTop + gp.offsetHeight / 2;
  const fe = document.querySelector('[data-part="field"]'), fl = fe ? { x: fe.offsetLeft, y: fe.offsetTop, w: fe.offsetWidth, h: fe.offsetHeight } : { x: 0, y: 44, w: 390, h: 210 };
  G.goldHold = (G.goldHold || 0) + bonus;
  let left = bonus;
  const coins = [];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('img'); el.className = 'coin-drop'; el.src = 'img/A102.png'; el.alt = ''; // 工單58：掉地上的幣改 A102 資料方塊
    el.style.width = el.style.height = F.size + 'px';
    st.appendChild(el);
    const share = i === n - 1 ? left : Math.round(bonus / n); left -= share;
    coins.push({ el, share, x0: fl.x + fl.w * (0.35 + Math.random() * 0.4), y0: fl.y + 40 + Math.random() * 30, gy: fl.y + fl.h * 0.62 + Math.random() * 18, vx: (Math.random() - 0.5) * 60, d: i * F.gap, done: false });
  }
  const t0 = performance.now();
  (function tick(now) {
    const t = (now - t0) / 1000; let alive = 0;
    for (const c of coins) {
      if (c.done) continue; alive++;
      const tt = t - c.d; let x = c.x0, y = c.y0, sc = 1;
      if (tt < 0) { c.el.style.opacity = 0; continue; }
      c.el.style.opacity = 1;
      if (tt < F.fall + F.wait) { // 掉下來彈兩下
        const k = Math.min(1, tt / F.fall), b = Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k);
        x = c.x0 + c.vx * Math.min(tt, F.fall); y = c.gy - (c.gy - c.y0) * (k < 0.34 ? 1 - (k / 0.34) ** 2 : b * 0.6);
        c.fx = x; c.fy = y;
      } else {
        const k = Math.min(1, (tt - F.fall - F.wait) / F.fly), e = k * k;
        x = c.fx + (gx - c.fx) * e; y = c.fy + (gy - c.fy) * e - Math.sin(k * Math.PI) * 40; sc = 1 - 0.35 * k;
        if (k >= 1) {
          c.done = true; c.el.remove(); G.goldHold = Math.max(0, (G.goldHold || 0) - c.share);
          $('sGold').textContent = fmtNum(goldShown()); statFit($('sGold'));
          gp.classList.remove('bump'); void gp.offsetWidth; gp.classList.add('bump');
        }
      }
      c.el.style.transform = `translate(${x - F.size / 2}px, ${y - F.size / 2}px) scale(${sc})`;
    }
    if (alive) requestAnimationFrame(tick); else { G.goldHold = 0; $('sGold').textContent = fmtNum(goldShown()); statFit($('sGold')); }
  })(t0);
}
/* 工單75 二：一波結束只有這一個入口，順序固定：還原王招效果 → 判輸贏 → 存檔。winWave()、lose() 都走這裡，同一波只結束一次。
   基地到 0 一定是輸；黃金沙漏復活不算結束，繼續打 */
function endWave(lost) {
  if (!G || G.phase !== 'fight' || G.waveDone) return false;
  lost = lost || G.life <= 0;
  if (lost && hourglassUse()) return false;
  G.waveDone = true;
  packRestore();
  if (lost) waveLost(); else waveWon();
  return true;
}
function winWave() { return endWave(false); }
function lose() { return endWave(true); }
// 王招動過背包的全部還原：停火、傷害、攻速、亂瞄準、改屬性清掉；位置、方向、階級、編譯邊照開打時記的擺回去
function packRestore() {
  qteResetAll(); swapBackNow();
  const S = G.packSnap; G.packSnap = null;
  for (const w of G.items) {
    w.offT = 0; w.offMax = 0; w.offLabel = null;
    const p = S && S.get(w.uid); if (!p) continue;
    if (w.rot !== p.rot) setRot(w, p.rot);
    w.x = p.x; w.y = p.y; w.tier = p.tier;
    if (p.edge) w.edge = Object.assign({}, p.edge); else delete w.edge;
  }
  qStatsDirty();
}
function waveWon() {
  if (isBossWave(G.wave)) META.bossBest = Math.max(META.bossBest, G.wave);
  if (G.wave > CHAPTER_N * CHAPTER_WAVES) META.endlessBest = Math.max(META.endlessBest || 0, G.wave); // 無盡模式：記最高波數
  dmgWaveEnd(); // 工單20：輸出統計換波（阿波菲斯換回來、停火清掉：工單75 移到 packRestore）
  G.hist = []; G.recentDead = []; G.hk = { c: 0, z: 0, b: 0 };
  const bonus = ECON.waveBonus(G.wave);
  G.gold += bonus;
  G.banner = { text: isBossWave(G.wave) ? '破解封印' : '入侵下一層', t: 1.6, gold: true };
  typeof sfx === 'function' && sfx(isBossWave(G.wave) ? 'win' : 'clear'); // 工單66：打完一波／過關 // 工單56 B4/B5：不寫「過關 +N」，改掉算力幣
  coinDrop(bonus);
  const done = G.wave;
  G.wave++;
  if (G.wave > META.best) {
    META.best = G.wave;
    if (!G.cheered && G.startBest > 0) { G.cheered = true; cheer(); }
  }
  saveMeta();
  G.rerolls = 0; G.freeReroll = 0;
  G.shots = [];
  G.mshots = []; G.rfx = [];
  G.shells = [];
  G.drills = []; G.sweeps = []; G.wormPops = []; G.spiders = new Map(); for (const it of G.items) { it._sinkK = 0; it._wormEnd = null; } // 工單49
  G.toxic = []; G.fires = [];
  if (G.dogs) for (const dg of G.dogs.values()) { dg.bites.length = 0; dg.target = null; } // 狗跑回家
  G.dogs = new Map(); G.droneFx = new Map(); // 工單70 #13：進商店時狗、無人機都回自己的位置（以前無人機停在右下角、狗停在半路）
  G.berserk = false;
  G.shrinkHold = 0.9; // 戰場等一下再縮回去（讓最後的沙和數字跑完）
  rollShop();
  planWave();
  // 三選一：每三波一次；打完第 10、20、30…波的首領有首領獎勵；其他波直接進買東西
  const kind = pickAfter(done);
  if (kind) {
    G.picks = rollPicks(kind);
    G.pickKind = kind;
    G.phase = G.picks.length ? 'pick' : 'shop'; // 工單30：一張都抽不到就直接回商店，不卡住
  } else {
    G.phase = 'shop';
  }
  // 工單16：打倒第 12 章的王 = 主線通關（不再直接接無盡）：對話 → 結局動畫＋《起點》彩蛋 → 成績單 → 管理員動畫 → 主畫面
  const isClear = done === CHAPTER_N * CHAPTER_WAVES;
  if (isClear) { G.phase = 'clear'; G.picks = null; G.banner = { text: '主線通關！', t: 3, gold: true }; clearSave(); }
  const talk = G.bossTalk;
  G.bossTalk = null;
  const after = isClear ? showClear : () => { if (G.phase === 'pick') showPick(); renderUI(); };
  // 工單15 過場動畫：第 4 章（賽特）、第 8 章（荷魯斯）、第 12 章（結局）第一次打倒王、對話講完後播
  const cut = talk && talk.isNew ? Object.keys(CUTSCENES).find(k => CUTSCENES[k].after === talk.c) : null;
  const afterTalk = cut ? () => playCutscene(cut, after) : after;
  if (talk) { renderUI(); showBossTalk(talk.c, talk.isNew, afterTalk, talk.chips); } else after();
}

// 三選一的三張：三種不一樣的；有 ELEM_PICK_CHANCE 的機率其中一張換成屬性特別選項（工單09）
// 工單14：開局 2 個選項，天賦「戰術視野」→ 3 個；還沒解鎖暴擊時不出「暴擊提升」
function pickCount() { return FORMULA.pickSlots + tal('pickSlots'); }
function rollPicks(kind) {
  const keys = Object.keys(REWARDS).filter(k => k !== 'crit' || critOn());
  const n = Math.min(keys.length, pickCount());
  const picks = [];
  while (picks.length < n) { const k = pick(keys); if (!picks.includes(k)) picks.push(k); }
  const boss = kind === 'boss';
  const out = picks.map(k => (k === 'relic' ? { k, id: pickWeighted(BUF_IDS, G.wave, (id, w) => itemWeight(id, w) * ctlWeight(id)), tier: Math.min(maxTier(), relicTier(G.wave) + (boss ? 1 : 0)) } : { k, boss })).filter(o => o.k !== 'relic' || o.id); // 工單30：遺物池全部是 0 就不出遺物卡
  const el = rollElemPick();
  if (el && Math.random() < ELEM_PICK_CHANCE) { if (out.length) out[Math.floor(Math.random() * out.length)] = { k: 'elem', el, boss }; else out.push({ k: 'elem', el, boss }); }
  return out;
}
// 屬性特別選項抽哪一個屬性：背包裡已經有這個屬性（武器自帶或屬性遺物）的，機會變 ELEM_PICK_HAVE 倍
function buildElems() {
  const have = new Set();
  for (const it of G.items) { const d = ITEMS[it.id]; if (d.elemOf) have.add(d.elemOf); if (d.elem) for (const e of Object.keys(d.elem)) have.add(e); }
  return have;
}
function rollElemPick() {
  const have = buildElems();
  const els = Object.keys(ELEM_PICKS).filter(e => !tal(`banElem_${e}`)); // CTL 封鎖的屬性不出特別選項
  if (!els.length) return null;
  const w = els.map(e => (have.has(e) ? ELEM_PICK_HAVE : 1) * (tal(`pickBias_${e}`) || 1) * (tal(`boostElem_${e}`) || 1)); // ICE03 等「導向」×2.5、CTL 加權 ×2.2
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < els.length; i++) { r -= w[i]; if (r < 0) return els[i]; }
  return els[0];
}
// 三選一每一張卡的數字：boss（首領獎勵）多給一半
function rewardAmt(o) {
  const R = REWARDS[o.k];
  const m = o.boss ? 1.5 : 1;
  if (o.k === 'gold') return Math.round(rewardGold(G.wave) * m);
  if (o.k === 'life') return { max: 0, heal: Math.round(G.maxLife * Math.min(1, R.heal * m) * 10) / 10 }; // 補一半的血（首領獎勵多一半＝補 75%）
  return R.val * m;
}
function applyReward(o) {
  const v = rewardAmt(o);
  const g = G.gains;
  if (o.k === 'atk') { G.bonus.dmg += v; g.atk = (g.atk || 0) + v; }
  if (o.k === 'rate') { G.bonus.rate += v; g.rate = (g.rate || 0) + v; }
  if (o.k === 'crit') { G.bonus.crit += v; g.crit = (g.crit || 0) + v; }
  if (o.k === 'life') { G.life = Math.min(G.maxLife, G.life + v.heal); g.heal = (g.heal || 0) + v.heal; }
  if (o.k === 'gold') { G.gold += v; g.gold = (g.gold || 0) + v; }
}

function choosePick(i) {
  if (G.phase !== 'pick' || !G.picks || !G.picks[i]) return;
  const o = G.picks[i];
  if (o.k === 'relic') {
    const d = ITEMS[o.id];
    const spot = findSpot(o.id);
    const twin = twinOf(o.id, o.tier);
    if (spot) { const it = makeItem(o.id, o.tier, spot.x, spot.y, spot.rot); it.flash = FXLIB.tierup.P.start; G.items.push(it); G.selected = it.uid; }
    else if (twin) { twin.tier++; twin.flash = FXLIB.tierup.P.start; mergeFx(twin); toast(`直接合成！${d.name} ${tierTxt(twin.tier)}`); }
    else { const g = itemPrice(o.id, o.tier); G.gold += g; toast(`背包滿了，換成 ${g} 算力`); }
    G.gains.relic = (G.gains.relic || 0) + 1;
  } else if (o.k === 'elem' && ELEM_PICKS[o.el]) {
    G.elemPicks[o.el] = (G.elemPicks[o.el] || 0) + 1;
    G.gains.elem = (G.gains.elem || 0) + 1;
  } else if (REWARDS[o.k]) applyReward(o);
  G.picks = null;
  G.pickKind = null;
  G.phase = 'shop';
  $('pickScreen').classList.add('hidden');
  renderUI();
}

// 三選一卡片上的字：名字、一句白話、「現在 → 選了之後」、總戰力 A → B
function pickInfo(o) {
  const R = REWARDS[o.k];
  const pw = Math.round(totalPower());
  const pwN = (a, b) => { const fa = fmtNum(a), fb = fmtNum(b); return fa === fb ? [`${a}`, `${b}`] : [fa, fb]; }; // 工單70 #16：大數字縮寫（14635 → 14.6K），縮寫後看不出差別才寫原數字
  const up = (a, b) => { const [x, y] = pwN(a, b); return `${x} → <b class="up">${y}</b>`; };
  if (o.k === 'elem') {
    const E = ELEM_PICKS[o.el];
    const n = G.elemPicks[o.el] || 0;
    G.elemPicks[o.el] = n + 1; // 先假裝拿了，算選了之後的總戰力
    const after = Math.round(totalPower());
    if (n) G.elemPicks[o.el] = n; else delete G.elemPicks[o.el];
    const has = buildElems().has(o.el);
    return { name: E.name, say: E.say, now: n ? `已拿 ${n} 次，再疊` : has ? `${ELEMS[o.el].name}屬性變強` : `還沒有${ELEMS[o.el].name}屬性`, pw: after !== pw ? up(pw, after) : fmtNum(pw), kind: `elem el-${o.el}`, el: o.el };
  }
  if (o.k === 'relic') {
    const d = ITEMS[o.id];
    // 先假裝放進背包（跟拿到時一樣找空位），算出選了之後的總戰力
    let after = pw;
    const spot = findSpot(o.id);
    if (spot) {
      const tmp = makeItem(o.id, o.tier, spot.x, spot.y, spot.rot);
      after = Math.round(totalPower([...G.items, tmp]));
    }
    return { name: `${d.short}${tierTxt(o.tier)}`, // 工單70 #16：拿掉中間的全形空格
      say: relicMain(o.id, o.tier), now: spot ? '放進背包空位' : '背包滿了：換成算力', pw: up(pw, after), kind: 'buf' };
  }
  const v = rewardAmt(o);
  let now = '';
  if (o.k === 'atk') now = `傷害 ${up(sgnPct(G.bonus.dmg), sgnPct(G.bonus.dmg + v))}`;
  if (o.k === 'rate') now = `攻速 ${up(sgnPct(G.bonus.rate), sgnPct(G.bonus.rate + v))}`;
  if (o.k === 'crit') now = `暴擊 ${up(sgnPct(G.bonus.crit), sgnPct(G.bonus.crit + v))}`;
  if (o.k === 'life') now = `基地血量 ${up(fmtNum(Math.ceil(G.life)), fmtNum(Math.ceil(Math.min(G.maxLife, G.life + v.heal))))} / ${fmtNum(G.maxLife)}`;
  if (o.k === 'gold') now = `算力 ${up(fmtNum(G.gold), fmtNum(G.gold + v))}`;
  let after = pw;
  if (o.k === 'atk' || o.k === 'rate' || o.k === 'crit') {
    const b = Object.assign({}, G.bonus);
    b[o.k === 'atk' ? 'dmg' : o.k] += v;
    after = Math.round(totalPower(G.items, b));
  }
  const say = R.say;
  const note = o.k === 'rate' && burnShare() >= BURN_NOTE.share ? BURN_NOTE.txt : ''; // 工單73 三：燒傷不吃攻速，火流選攻速秒傷幾乎不動，寫一行讓玩家看懂
  return { name: R.name, say, now, pw: after !== pw ? up(pw, after) : fmtNum(pw), kind: 'bonus', note };
}
function sgnPct(v) { return `+${Math.round(v * 100)}%`; }
// 工單73 三：這局燒傷佔總傷害幾成（打過才有；還沒打過就用背包現在的秒傷估：layoutDpsParts 的火）
const BURN_NOTE = { share: 0.8, txt: '你的傷害大多是燒傷，攻速加成效果有限' };
function burnShare() {
  let tot = 0; for (const [k, v] of Object.entries(G.dmgRun || {})) if (k !== 'el') tot += v;
  if (tot > 0) return Math.min(1, (G.burnRun || 0) / tot);
  const o = layoutDpsParts(), t = Object.values(o).reduce((a, b) => a + b, 0);
  return t > 0 ? o.fire / t : 0;
}

function showPick() {
  const box = $('pickCards');
  box.innerHTML = '';
  $('pickTitle').textContent = G.pickKind === 'boss' ? '王的補丁' : '選一個補丁'; // 工單54 N2
  G.picks.forEach((o, i) => {
    const info = pickInfo(o);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `pick-card ${info.kind}`;
    if (info.el) { b.style.setProperty('--el', ELEMS[info.el].color); b.insertAdjacentHTML('beforeend', '<div class="pick-tag">特別</div>'); }
    const art = document.createElement('div');
    art.className = 'pick-art';
    const sz = 56;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK);
    const cv = document.createElement('canvas');
    cv.width = sz * dpr; cv.height = sz * dpr; cv.style.width = `${sz}px`; cv.style.height = `${sz}px`;
    const cx = cv.getContext('2d');
    cx.scale(dpr, dpr);
    if (o.k === 'relic') {
      const d = ITEMS[o.id];
      const unit = Math.min(28, sz / d.w, sz / d.h);
      drawItem(cx, { id: o.id, tier: o.tier }, (sz - d.w * unit) / 2, (sz - d.h * unit) / 2, unit);
    } else if (o.k === 'elem') drawElemPickIcon(cx, o.el, sz);
    else drawPickIcon(cx, o.k, sz);
    art.appendChild(cv);
    b.appendChild(art);
    b.insertAdjacentHTML('beforeend', `<div class="pick-name">${info.name}</div><div class="pick-say">${info.say}</div><div class="pick-now">${info.now}</div>${info.note ? `<div class="pick-note">${info.note}</div>` : ''}<div class="pick-pw">每秒傷害 ${info.pw}</div>`);
    b.addEventListener('click', () => choosePick(i));
    box.appendChild(b);
  });
  $('pickScreen').classList.remove('hidden');
}
// 三選一的圖示：只用圖示中間那一塊（圓形裁切，不要天賦的六角形框），框是卡片自己的
function drawPickIcon(cx, k, sz) {
  const R = REWARDS[k];
  const im = R.art ? artImg(R.art) : null;
  if (im) {
    const hexFramed = R.art !== 'ic_hourglass'; // 沙漏本來就沒有框
    cx.save();
    if (hexFramed) { cx.beginPath(); cx.arc(sz / 2, sz / 2, sz * 0.45, 0, Math.PI * 2); cx.clip(); }
    const k2 = hexFramed ? 1.55 : 1;
    const h = sz * k2, w = h * im.naturalWidth / im.naturalHeight;
    cx.drawImage(im, (sz - w) / 2, (sz - h) / 2 + (hexFramed ? sz * 0.04 : 0), w, h);
    cx.restore();
  } else {
    cx.font = `${sz * 0.75}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(R.icon, sz / 2, sz / 2 + 2);
  }
}

// 屬性特別選項的圖示：用 A01 的屬性圖示（本來就有六角框，整張畫）
function drawElemPickIcon(cx, el, sz) {
  const im = artImg(ELEM_PICKS[el].art);
  if (im) { const h = sz, w = h * im.naturalWidth / im.naturalHeight; cx.drawImage(im, (sz - w) / 2, 0, w, h); }
  else { cx.fillStyle = ELEMS[el].color; cx.beginPath(); cx.arc(sz / 2, sz / 2, sz * 0.4, 0, Math.PI * 2); cx.fill(); }
}

// 破紀錄：戰場上噴彩色紙片＋大字
function cheer() {
  G.banner = { text: '新紀錄！', t: 2.2, gold: true };
  const cols = ['#ffd34d', '#ff3dd8', '#45e6ff', '#7dffb0', '#ff4d6a', '#fff'];
  for (let i = 0; i < 90; i++) {
    G.particles.push({ x: rand(20, FIELD_W - 20), y: rand(-40, 10), vx: rand(-40, 40), vy: rand(-60, 60), life: rand(1.6, 2.6), color: pick(cols), floor: FIELD_H - rand(4, 30), confetti: true });
  }
}

/* ---------------- 工單23：每局紀錄（每局結束自動存一筆，最多留 30 筆；設定後台／作弊面板「匯出最近 10 局」一鍵複製） ---------------- */
const RUNLOG_KEY = 'phk-runlog-v1', RUNLOG_MAX = 30;
// 工單70 #26（給平衡單16）：王關打幾秒（王出場到倒下，遊戲秒）、整局刷新次數和花的算力、武器傷害前 5 名佔比、王招破解／失敗、整局實際玩了幾分鐘
function runStatBoss(m, won) {
  G.bossSec = (G.bossSec || []).filter(o => o.w !== G.wave);
  G.bossSec.push({ w: G.wave, ch: bossChapter(G.wave), s: Math.round(Math.max(0, G.time - (m.bornT != null ? m.bornT : G.time)) * 10) / 10, won });
}
function runStatSave() {
  return { rrN: G.rrN || 0, rrGold: G.rrGold || 0, bossSec: G.bossSec || [], playSec: Math.round(G.playSec || 0), qte: G.qteStat || null, dmgRun: G.dmgRun || null, dmgMeta: G.dmgMeta || null, burnRun: Math.round(G.burnRun || 0) };
}
function runStatLoad(r) {
  if (!r || typeof r !== 'object') return;
  G.rrN = num(r.rrN, 0); G.rrGold = num(r.rrGold, 0); G.bossSec = Array.isArray(r.bossSec) ? r.bossSec : []; G.playSec = num(r.playSec, 0);
  if (r.qte && typeof r.qte === 'object') G.qteStat = r.qte;
  if (r.dmgRun && typeof r.dmgRun === 'object') G.dmgRun = Object.assign({ el: {} }, r.dmgRun);
  if (r.dmgMeta && typeof r.dmgMeta === 'object') G.dmgMeta = Object.assign({}, r.dmgMeta, G.dmgMeta || {});
  G.burnRun = num(r.burnRun, 0);
}
function runTop5() { // 整局每把武器打了多少（同一把合成升階算同一把），前 5 名＋佔比
  const by = {}; let tot = 0;
  for (const r of dmgRows(G.dmgRun)) { const nm = r.id ? ITEMS[r.id].name : '天賦、其他'; by[nm] = (by[nm] || 0) + r.v; tot += r.v; }
  return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([nm, v]) => ({ nm, pct: tot ? Math.round(v / tot * 1000) / 10 : 0 }));
}
function runLogs() { try { const a = JSON.parse(localStorage.getItem(RUNLOG_KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function saveRunLog(end) {
  try {
    if (G.noSave || G.logged) return;
    G.logged = true;
    const it = i => ({ id: i.id, tier: i.tier, edge: i.edge ? i.edge.el : null });
    const rec = {
      at: Date.now(), ver: typeof ART_V !== 'undefined' ? ART_V : '', end, wave: G.wave, startWave: G.startWave,
      killer: end === 'lost' && G.killer ? G.killer : null, items: G.items.map(it), reserve: (G.reserve || []).map(it),
      talents: (G.talLit || []).filter(id => id !== 'T000'), gold: Math.floor(G.gold), chips: G.runShards || 0, firstChips: G.firstChips || 0, talShard: Math.round(G.talShard || 0),
      bossDps: G.bossDps || [], dieDps: end === 'lost' ? Math.round(layoutDps()) : null,
      bossSec: G.bossSec || [], rrN: G.rrN || 0, rrGold: G.rrGold || 0, top5: runTop5(), qte: Object.assign({ cast: 0, won: 0, lost: 0, cut: 0 }, G.qteStat || {}), min: Math.round((G.playSec || 0) / 6) / 10, // 工單70 #26
      test: typeof testBakHas === 'function' && testBakHas(), // 工單61 C1／C2
    };
    const a = runLogs(); a.push(rec);
    localStorage.setItem(RUNLOG_KEY, JSON.stringify(a.slice(-RUNLOG_MAX)));
  } catch (e) { /* 存不下就算了 */ }
}
function runLogText(n = 10) {
  const a = runLogs().slice(-n).reverse();
  if (!a.length) return '還沒有紀錄（打完一局會自動存）';
  const pad = v => String(v).padStart(2, '0');
  const itTxt = o => `${ITEMS[o.id] ? ITEMS[o.id].name : o.id}${o.tier}階${o.edge && ELEMS[o.edge] ? `（${ELEMS[o.edge].name}編譯邊）` : ''}`;
  const talName = id => { const c = TALENT_BOARD.byId.get(id); return c ? `${id}${c.def.name}` : id; };
  return `法老被駭了 最近 ${a.length} 局（新的在上面）\n` + a.map((r, k) => {
    const d = new Date(r.at);
    const ch = Math.min(CHAPTER_N, chapterOf(r.wave));
    return [
      `#${k + 1}${r.test ? '【測試】' : ''}　${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}　版本 ${r.ver}`,
      `打到：第 ${r.wave} 波（第 ${ch} 章${r.startWave > 1 ? `，從第 ${r.startWave} 波開局` : ''}）　${r.end === 'clear' ? '主線通關' : `被 ${r.killer && MONSTERS[r.killer] ? MONSTERS[r.killer].name : '—'} 打倒`}`,
      `背包：${r.items.length ? r.items.map(itTxt).join('、') : '沒有'}`,
      ...(r.reserve && r.reserve.length ? [`暫放區：${r.reserve.map(itTxt).join('、')}`] : []),
      `天賦（${r.talents.length} 格）：${r.talents.length ? r.talents.map(talName).join('、') : '沒點'}`,
      `剩算力：${r.gold}　晶片：+${r.chips}（其中首通獎勵 +${r.firstChips}、天賦多拿 ${r.talShard}）`,
      ...(r.min != null ? [ // 工單70 #26：舊紀錄沒有這些欄位就不印
        `王關打幾秒：${r.bossSec.length ? r.bossSec.map(o => `第 ${o.ch} 章 ${o.s} 秒${o.won ? '' : '（沒打倒）'}`).join('、') : '沒打到王'}`,
        `刷新：${r.rrN} 次，花 ${r.rrGold} 算力`,
        `武器傷害佔比（前 5）：${r.top5.length ? r.top5.map(o => `${o.nm} ${o.pct}%`).join('、') : '沒有'}`,
        `王招：破解 ${r.qte.won} 次、失敗 ${r.qte.lost} 次、Ctrl+C 打斷 ${r.qte.cut} 次`,
        `整局玩了：${r.min} 分鐘（切走、暫停、主畫面不算）`,
      ] : []),
      `每秒傷害：${r.bossDps && r.bossDps.length ? r.bossDps.map(o => `第 ${o.ch} 章王關開打 ${fmtNum(o.dps)}`).join('、') : '沒打到王關'}${r.dieDps != null ? `；死掉時 ${fmtNum(r.dieDps)}` : ''}`,
    ].join('\n');
  }).join('\n\n');
}
function copyText(t) {
  const ok = () => toast('已複製最近 10 局，貼給總工就可以');
  const fb = () => { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;left:-999px;top:0'; document.body.appendChild(ta); ta.select(); let r = false; try { r = document.execCommand('copy'); } catch (e) { r = false; } ta.remove(); if (r) ok(); else toast('這台複製不了，請長按選取'); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fb); else fb(); } catch (e) { fb(); }
}
function exportRunLog() { copyText(runLogText(10)); }
// 工單23：結算頁一行「天賦多拿了 X 個晶片」（天賦「資料萃取」那 20%）
function talShardLine() { return `天賦多拿了 ${Math.round(G.talShard || 0)} 個晶片`; }
// 工單52 E2：結算晶片拆開寫——這局拿到＋天賦多拿＋首通王＋廣告加倍＝總共（大數字＝總共）
function shardParts() {
  const dbl = G.doubled ? (G.dblAdd || Math.floor(G.runShards / 2)) : 0;
  const run = G.runShards - dbl; // 翻倍前這局進帳（含天賦多拿、第一局保底）
  const tal = Math.min(run, Math.round(G.talShard || 0));
  const first = G.firstChips || 0;
  return { base: run - tal, tal, first, dbl, total: run + first + dbl };
}
function shardBreakHTML() {
  const p = shardParts(), row = (k, v, c = '') => `<div class="sb-row ${c}"><span>${k}</span><b>${v}</b></div>`;
  return row(G.floored ? '這局拿到（含第一局保底）' : '這局拿到', p.base)
    + row('天賦多拿', `+${p.tal}`)
    + (p.first ? row('第一次打倒王', `+${p.first}`) : '')
    + row('看廣告加倍', G.doubled ? `+${p.dbl}` : '還沒看', G.doubled ? '' : 'off')
    + row('總共', p.total, 'sum');
}
function renderShardBreak(pre) {
  $(pre + 'Shards').textContent = `+${shardParts().total}`;
  $(pre + 'TalShard').innerHTML = shardBreakHTML();
  $(pre + 'Note').innerHTML = `${pre === 'lose' && G.floored ? '第一局保底 10 資料晶片｜' : ''}身上共 ${META.shards} 資料晶片${pre === 'lose' ? '<br>回主畫面點「天賦」變強' : ''}`;  // 工單65 #38：斷在句子中間改成換行
}
// 工單69：輸掉的主要原因（一行）：王招失敗停火 ＞ 輸出不夠 ＞ 被哪種怪打穿
function loseWhy() {
  const W = G.why; if (!W) return '';
  if (W.qte > 0) return `王招失敗，停火 ${Math.round(W.qte * 10) / 10} 秒`;
  const now = Math.floor(G.waveT || 0); let d10 = 0;
  for (let k = Math.max(0, now - 9); k <= now; k++) d10 += W.dmg[k] || 0;
  const left = G.monsters.reduce((a, m) => a + Math.max(0, m.hp || 0) + (m.wallHp || 0) + (m.kShield || 0), 0);
  const span = Math.min(10, Math.max(1, G.waveT || 1)), dps = d10 / span, need = (d10 + left) / span;
  if (left > 0 && need > dps * 1.25) return `最後 ${Math.round(span)} 秒每秒傷害 ${fmtNum(Math.round(dps))}，需要約 ${fmtNum(Math.round(need))}`;
  let top = null, v = 0; for (const k in W.base) if (W.base[k] > v) { v = W.base[k]; top = k; }
  return top && MONSTERS[top] ? `基地被${MONSTERS[top].name}打穿` : '';
}
// 天賦「黃金沙漏」：每局第一次死掉，基地回一半血復活（回傳 true＝復活了，這一波還沒結束）
function hourglassUse() {
  if (tal('hourglass') && !G.revived) {
    G.revived = true;
    G.life = Math.max(1, Math.ceil(G.maxLife * TALENT_RULE.hourglass));
    G.waveStartLife = G.life; // 護盾重新算
    G.banner = { text: '黃金沙漏！復活', t: 2, gold: true };
    for (let i = 0; i < 30; i++) G.particles.push({ x: PLAYER_X + rand(-30, 30), y: PLAYER_Y - rand(0, 80), vx: rand(-40, 40), vy: rand(-160, -40), life: rand(0.6, 1.2), color: pick(['#ffd34d', '#fff6b0', '#ffb321']), floor: PLAYER_Y + 30 });
    return true;
  }
  return false;
}
function waveLost() {
  clearSave();
  { const bm = G.monsters.find(m => isBossM(m) && m.hp > 0); if (bm) runStatBoss(bm, false); } // 工單70 #26：死在王關也記王打了幾秒
  G.phase = 'lost';
  G.life = 0;
  typeof sfx === 'function' && sfx('lose'); // 工單66
  G.banner = null; // 工單65 #37：死掉先收「王來了！」橫幅，不跟「輸了」疊
  // 第一局打到第 3 波以上倒下：保底至少 10 資料晶片（剛好點得起第 1 圈天賦）
  const F = FORMULA.firstRunFloor;
  if (META.runs === 0 && G.wave >= F.wave && G.runShards < F.chips) { META.shards += F.chips - G.runShards; G.runShards = F.chips; G.floored = true; }
  META.best = Math.max(META.best, G.wave);
  META.runs++;
  saveMeta();
  saveRunLog('lost'); // 工單23
  hideMonCard();
  const record = G.wave > G.startBest && G.startBest > 0;
  $('loseSub').textContent = `撐到 ${waveName(G.wave)}（全部第 ${G.wave} 波）`; // 工單56 B4
  $('loseWhy').textContent = loseWhy(); // 工單69：主要輸掉原因一行
  renderShardBreak('lose'); // 工單52 E2
  $('loseDmg').innerHTML = runDmgHtml(); // 工單20：整局輸出排行＋屬性比例
  $('loseRecord').classList.toggle('hidden', !record);
  renderLoseAds();
  $('loseScreen').classList.remove('hidden');
  hideTip();
  renderUI();
  if (!META.tutDeath) setTimeout(tutDeathStart, 700); // 工單67：第一次輸教點天賦
}

/* ---------------- 畫戰場 ---------------- */
let bgCache = { key: '', cv: null };
function fieldBg(bg, k) {
  const H = Math.round(FIELD_H / 2) * 2;
  const key = bg.src + '|' + k + '|' + H;
  if (bgCache.key === key) return bgCache.cv;
  const cv = bgCache.cv && bgCache.cv.width === Math.round(FIELD_W * k) && bgCache.cv.height === Math.round(FIELD_HMAX * k) ? bgCache.cv : document.createElement('canvas');
  cv.width = Math.round(FIELD_W * k); cv.height = Math.round(FIELD_HMAX * k);
  const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0);
  // 正式背景：上面的牆壓到地板線（GROUND_Y），下面的地板拉長蓋到戰場底（戰鬥中戰場放大時地板跟著變大）
  const iw = bg.naturalWidth, ih = bg.naturalHeight, g = 0.645;
  const W = FIELD_W * BG_ZOOM, Hd = W * ih / iw, x0 = (FIELD_W - W) / 2;
  c.drawImage(bg, 0, 0, iw, ih * g, x0, GROUND_Y - Hd * g, W, Hd * g);
  c.drawImage(bg, 0, ih * g, iw, ih * (1 - g), x0, GROUND_Y, W, Math.max(1, H - GROUND_Y));
  c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,.35)'; c.fillRect(0, 0, FIELD_W, H); c.restore(); // 顏色淡一點，金色的怪才不會跟金色牆混在一起
  c.fillStyle = `rgba(6,4,10,${BG_DIM})`; c.fillRect(0, 0, FIELD_W, H);
  const fade = c.createLinearGradient(0, 0, 0, 60);
  fade.addColorStop(0, 'rgba(6,4,10,.35)'); fade.addColorStop(1, 'rgba(6,4,10,0)');
  c.fillStyle = fade; c.fillRect(0, 0, FIELD_W, 60);
  bgCache = { key, cv };
  return cv;
}
// 工單59 A1：戰場背景鋪到整個畫面（狀態列後面、頂欄後面、左右多出來的地方）：跟戰場同一張調暗好的背景，
// 往上、往左右用鏡射接過去（接縫看不出來），上面再壓暗一點讓頂欄的字清楚。背景或位置變了才重畫
const BLEED = { topDim: 0.55, topFade: 70 }; // 頂欄後面最暗多少、從戰場頂往上多長變暗
const bleedCv = document.getElementById('bleedCv'), bleedCtx = bleedCv ? bleedCv.getContext('2d') : null;
let bleedKey = '';
function drawBleed(bgCv) {
  if (!bleedCtx) return;
  const fe = $('pField'), fy = fe ? parseFloat(fe.style.top) || 0 : 44, fx = STAGE_OX;
  const dpr = Math.min(2, (window.devicePixelRatio || 1) * stageK);
  const key = `${bgCache.key}|${STAGE_W}|${STAGE_H}|${fy}|${dpr}`;
  if (key === bleedKey) return;
  bleedKey = key;
  const W = STAGE_W, H = STAGE_H;
  bleedCv.width = Math.round(W * dpr); bleedCv.height = Math.round(H * dpr);
  bleedCv.style.width = `${W}px`; bleedCv.style.height = `${H}px`;
  const c = bleedCtx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#07060b'; c.fillRect(0, 0, W, H);
  if (!bgCv) return;
  const fw = FIELD_W, fh = FIELD_HMAX;
  const tile = (x, y, flipX, flipY) => { c.save(); c.translate(x + (flipX ? fw : 0), y + (flipY ? fh : 0)); c.scale(flipX ? -1 : 1, flipY ? -1 : 1); c.drawImage(bgCv, 0, 0, fw, fh); c.restore(); };
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0]) {
    const x = fx + dx * fw, y = fy + dy * fh;
    if (x + fw < 0 || x > W || y + fh < 0) continue;
    tile(x, y, dx !== 0, dy !== 0);
  }
  // 頂欄、狀態列後面壓暗（從戰場頂往上越來越暗）
  const g = c.createLinearGradient(0, Math.max(0, fy - BLEED.topFade), 0, fy);
  g.addColorStop(0, `rgba(6,4,10,${BLEED.topDim})`); g.addColorStop(1, 'rgba(6,4,10,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, fy);
  c.fillStyle = `rgba(6,4,10,${BLEED.topDim})`; c.fillRect(0, 0, W, Math.max(0, fy - BLEED.topFade));
}
const BOSS_FOCUS = { minionA: 0.3 }; // 工單56 C5
/* ---------------- 工單61 A1：排背包看得到秒傷（主角頭上總數、挪道具跳 +／-、點了展開各屬性） ---------------- */
const DPS_HUD = { x: 4, font: 12, pop: 1.4, rowH: 17 };
let dpsHud = { key: null, v: 0, parts: null, pops: [], open: false, hit: null };
function dpsHudKey() { return G.items.map(i => `${i.uid}:${i.id}${i.tier}@${i.x},${i.y},${i.rot}${i.edge ? JSON.stringify(i.edge) : ''}`).sort().join('|') + `#${G.wave}`; }
function dpsHudUpdate() {
  if (drag) return; // 拿在手上的時候不算，放下才算
  const k = dpsHudKey();
  if (k === dpsHud.key) return;
  const parts = layoutDpsParts(), v = Object.values(parts).reduce((a, b) => a + b, 0);
  const sameWave = dpsHud.key && dpsHud.key.split('#')[1] === k.split('#')[1];
  if (sameWave) { const dv = Math.round(v) - Math.round(dpsHud.v); if (dv) dpsHud.pops.push({ dv, t0: G.time }); }
  dpsHud.key = k; dpsHud.v = v; dpsHud.parts = parts; dpsHud.lo = layoutDpsLo();
}
function drawDpsHud(c, yMid) {
  dpsHudUpdate();
  const H = DPS_HUD, txt = dpsRangeTxt(dpsHud.lo || 0, dpsHud.v); // 工單65 A7：寫 A～B（跟基地數值同一套）
  c.save();
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = `900 ${H.font - 1}px ${FONT_TITLE}`; const lw = c.measureText('每秒傷害').width;
  c.font = `900 ${H.font + 2}px ${FONT_NUM}`; const nw = c.measureText(txt).width;
  // 工單65：A～B 太寬會壓到「下一波」框：改兩行（上「每秒傷害」、下數字）
  // 工單70 #12a：一律兩行：上「每秒傷害　點我看輸出」、下數字；點框打開輸出統計（上一波），點右邊箭頭開關左側即時排行
  const two = true;
  c.font = `800 ${H.font - 2}px ${FONT_TITLE}`; const cw = c.measureText('點我看輸出').width;
  yMid -= 13; // 工單68 #5：框往上長（下緣跟一行時一樣），不壓到主角血量「20/20」
  const w = Math.max(lw, cw, nw) + 30, h = 46, x = H.x, y = yMid - h / 2;
  c.fillStyle = 'rgba(8,14,22,.82)'; c.strokeStyle = 'rgba(255,214,107,.75)'; c.lineWidth = 1.2;
  c.beginPath(); c.roundRect(x, y, w, h, 6); c.fill(); c.stroke();
  c.font = `900 ${H.font - 1}px ${FONT_TITLE}`; c.fillStyle = '#e8eef5'; c.fillText('每秒傷害', x + 6, two ? y + 9.5 : yMid + 0.5);
  c.font = `900 ${H.font + 2}px ${FONT_NUM}`; c.fillStyle = '#ffd66b'; c.fillText(txt, x + 6, y + 24.5);
  c.font = `800 ${H.font - 2}px ${FONT_TITLE}`; c.fillStyle = 'rgba(200,214,230,.8)'; c.fillText('點我看輸出', x + 6, y + 38.5);
  c.strokeStyle = 'rgba(255,214,107,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + w - 18, y + 4); c.lineTo(x + w - 18, y + h - 4); c.stroke();
  c.fillStyle = 'rgba(255,214,107,.95)'; c.beginPath(); const ax = x + w - 9, ay = y + h / 2; // 下拉箭頭：開關即時排行
  if (SETTINGS.dpsRank) { c.moveTo(ax - 4, ay + 2); c.lineTo(ax + 4, ay + 2); c.lineTo(ax, ay - 3); } else { c.moveTo(ax - 4, ay - 2); c.lineTo(ax + 4, ay - 2); c.lineTo(ax, ay + 3); }
  c.fill();
  dpsHud.hit = { x0: x - 4, y0: y - 6, x1: x + w + 4, y1: y + h + 6, ax: x + w - 20 };
  if (typeof hintNow !== 'undefined' && hintNow && hintNow.canvas) { // 工單61 B1：第一次出現：外框輕輕閃
    const k = (performance.now() - hintNow.t0) / 1000, a = Math.max(0, Math.sin(k * Math.PI * 2 / 0.9)) * Math.max(0, 1 - k / HINTS.show);
    c.save(); c.globalAlpha = a; c.strokeStyle = '#fff3b0'; c.lineWidth = 2.5; c.shadowColor = '#ffd66b'; c.shadowBlur = 12;
    c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, h + 4, 8); c.stroke(); c.restore();
  }
  // 挪道具跳 +120（綠）／-80（紅），往上飄 1.4 秒
  dpsHud.pops = dpsHud.pops.filter(p => G.time - p.t0 < H.pop);
  for (const p of dpsHud.pops) {
    const k = (G.time - p.t0) / H.pop, up = p.dv > 0;
    c.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    c.font = `900 ${H.font + 3}px ${FONT_NUM}`; c.textAlign = 'left';
    const s = `${up ? '+' : '-'}${fmtNum(Math.abs(p.dv))}`, px = x + w + 6, py = yMid - 2 - k * 16;
    c.lineWidth = 3.5; c.strokeStyle = 'rgba(0,0,0,.9)'; c.strokeText(s, px, py);
    c.fillStyle = up ? '#5dff8a' : '#ff5a5a'; c.fillText(s, px, py);
  }
  c.globalAlpha = 1;
  if (false && dpsHud.open && dpsHud.parts) { // 工單70 #12：舊的「展開各屬性」改成輸出統計＋即時排行
    const rows = [['none', '無屬性', '#d8e2ec'], ...ELEM_KEYS.map(k => [k, ELEMS[k].name, ELEMS[k].color])];
    const pw = Math.max(w, 128), ph = rows.length * H.rowH + 10, py0 = y + h + 4;
    c.fillStyle = 'rgba(8,14,22,.9)'; c.strokeStyle = 'rgba(255,214,107,.6)'; c.lineWidth = 1;
    c.beginPath(); c.roundRect(x, py0, pw, ph, 6); c.fill(); c.stroke();
    rows.forEach(([k, name, col], i) => {
      const ry = py0 + 5 + H.rowH * (i + 0.5), v = Math.round(dpsHud.parts[k] || 0);
      c.globalAlpha = v > 0 ? 1 : 0.45;
      c.fillStyle = col; c.beginPath(); c.arc(x + 10, ry, 4, 0, Math.PI * 2); c.fill();
      c.textAlign = 'left'; c.font = `900 ${H.font}px ${FONT_TITLE}`; c.fillStyle = col; c.fillText(name, x + 19, ry + 0.5);
      c.textAlign = 'right'; c.font = `900 ${H.font + 1}px ${FONT_NUM}`; c.fillStyle = '#fff'; c.fillText(fmtNum(v), x + pw - 8, ry + 0.5);
    });
    c.globalAlpha = 1;
    dpsHud.hit.y1 = py0 + ph;
  }
  c.restore();
}
// 工單70 #12b：左側即時排行（前 5 把武器＋佔比條）；打仗時看這一波、買東西時看上一波；開關記在設定（下一場照樣開著）
function drawDpsRank(c) {
  if (!SETTINGS.dpsRank || typeof dmgRows !== 'function') return;
  const fight = G.phase === 'fight', D = fight ? G.dmgWave : G.dmgLast, rows = dmgRows(D).slice(0, 5), tot = dmgRows(D).reduce((a, r) => a + r.v, 0);
  const shop = G.phase === 'shop' && fieldK < 0.05; // 選補丁時不畫（會被補丁卡蓋到）
  if (!fight && !shop) return;
  const W = 132, rh = 15, x = shop ? Math.max(PLAYER_X + 44, nextWaveX0) : 4, y = shop ? 40 + 56 + 6 : FXLIB.hero.P.barY + FXLIB.hero.P.barH + 10; // 打仗時左上、主角血條下面（主角、怪都在下面）；買東西時在主角右邊
  const n = Math.max(1, rows.length), h = 18 + n * rh + 4;
  c.save(); c.globalAlpha = 0.92;
  c.fillStyle = 'rgba(8,14,22,.78)'; c.strokeStyle = 'rgba(255,214,107,.5)'; c.lineWidth = 1; c.beginPath(); c.roundRect(x, y, W, h, 6); c.fill(); c.stroke();
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `900 11px ${FONT_TITLE}`; c.fillStyle = '#ffd66b'; c.fillText(fight ? '這一波輸出' : '上一波輸出', x + 6, y + 10);
  if (!tot) { c.fillStyle = 'rgba(220,230,240,.7)'; c.font = `800 11px ${FONT_TITLE}`; c.fillText('打一波就有', x + 6, y + 18 + rh / 2); }
  else rows.forEach((r, i) => {
    const ry = y + 18 + i * rh, f = r.v / tot, col = r.el ? ELEMS[r.el].color : '#c8d0dc';
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x + 6, ry + 2, W - 12, rh - 4);
    c.fillStyle = col; c.globalAlpha = 0.55; c.fillRect(x + 6, ry + 2, (W - 12) * f, rh - 4); c.globalAlpha = 0.92;
    c.font = `800 11px ${FONT_TITLE}`; c.fillStyle = '#fff'; c.fillText(`${i + 1} ${r.name}`, x + 9, ry + rh / 2);
    c.textAlign = 'right'; c.font = `900 11px ${FONT_NUM}`; c.fillText(`${Math.round(f * 100)}%`, x + W - 8, ry + rh / 2); c.textAlign = 'left';
  });
  c.restore();
}
function drawField() {
  const c = fctx;
  ensureFx();
  c.clearRect(0, 0, FIELD_W, FIELD_HMAX);
  c.save();
  c.beginPath(); c.rect(0, 0, FIELD_W, FIELD_H); c.clip();
  const camBase = c.getTransform();
  if (G.screenShake > 0) { const k = G.screenShake / 0.25; c.translate(rand(-2.2, 2.2) * k, rand(-1.6, 1.6) * k); } // 首領打到基地：畫面輕輕震
  if (G.stepShake > 0) { const k = G.stepShake / FXLIB.walk.P.boss.shakeT, a = FXLIB.walk.P.boss.shake * k; c.translate(rand(-a, a), rand(-a, a) * 0.6); } // 工單26：王每踩一步震一下（遞減）
  if (G.intro) { // 工單26：王出場特寫：鏡頭推近王
    const z = FXLIB.boss.intro.zoom(G.intro.e), m = G.intro.m, b = monsterBox(m), Z = FXLIB.boss.P.intro.zoom, u = Z > 1 ? (z - 1) / (Z - 1) : 0;
    const tx = Math.max(FIELD_W / (2 * z), Math.min(FIELD_W - FIELD_W / (2 * z), m.x)), ty = Math.max(FIELD_H / (2 * z), Math.min(FIELD_H - FIELD_H / (2 * z), b.bottom - b.dh * FXLIB.boss.P.intro.lookUp));
    const cx = FIELD_W / 2 + (tx - FIELD_W / 2) * u, cy = FIELD_H / 2 + (ty - FIELD_H / 2) * u;
    c.translate(FIELD_W / 2, FIELD_H / 2); c.scale(z, z); c.translate(-cx, -cy);
  }
  const bg = artImg(bgForWave(G.wave)) || artImg('bg1');
  // 工單69 效能：背景已經畫在最底下那張整頁背景（bleedCv，同一張圖、同一個位置），戰場畫布不用每格再貼一次整張大圖；
  //  只有鏡頭在動（震動、王出場推近）時才自己畫（不然背景不會跟著動）
  if (bg) { const bc = fieldBg(bg, c.getTransform().a); drawBleed(bc); if (!PERF.bgLayer || !bleedOk() || G.intro || G.screenShake > 0 || G.stepShake > 0) c.drawImage(bc, 0, 0, FIELD_W, FIELD_HMAX); } // 背景先調暗、調淡畫好一張存起來（每一格不用重算，手機比較順）；工單59 A1：同一張鋪到整個畫面
  if (!bg) {
  // 夜空
  const sky = c.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#1a1030'); sky.addColorStop(1, '#4a2a3a');
  c.fillStyle = sky; c.fillRect(0, 0, FIELD_W, GROUND_Y);
  // 沙地
  const sand = c.createLinearGradient(0, GROUND_Y, 0, FIELD_H);
  sand.addColorStop(0, '#7a5530'); sand.addColorStop(1, '#4a321c');
  c.fillStyle = sand; c.fillRect(0, GROUND_Y, FIELD_W, FIELD_H - GROUND_Y);
  }
  if (bg && FXLIB.torch && FXLIB.torch.draw && !fxLite()) { // 工單34 省電畫質：背景火把不動（背景圖本來就畫了火） // 工單27：火把換成美術單04 會動的火焰，疊在背景畫的火上（舊的「科技火把」拿掉）
    const iw = bg.naturalWidth, ih = bg.naturalHeight, W = FIELD_W * BG_ZOOM, Hd = W * ih / iw, x0 = (FIELD_W - W) / 2;
    FXLIB.torch.draw(c, G.time, bgForWave(G.wave), (rx, ry) => [x0 + rx * W, GROUND_Y - Hd * 0.645 + ry * Hd], Hd);
  }
  if (G.intro && FXLIB.bossdisc) { // 工單28：王出場時，背景變成「象形文字牆被駭」＋王身後的圓盤（只在過場）
    const BD = FXLIB.bossdisc, e = G.intro.e, T = FXLIB.boss.intro.total(), m = G.intro.m, ch = MONSTERS[m.type].ch, b = monsterBox(m);
    const env = Math.min(1, e / 0.25, Math.max(0, (T - e) / 0.35));
    if (BD.P.wall.on) { c.save(); c.setTransform(camBase); c.globalAlpha = env * 0.9; BD.drawWall(c, 0, 0, FIELD_W, FIELD_H, e, Math.min(1, e / (T * 0.55)), BD.P); c.restore(); }
    c.save(); c.globalAlpha = env; BD.draw(c, m.x, b.bottom - b.dh * 0.52, b.dh * 0.62 * BD.P.size, e, ch, BD.P); c.restore();
  }
  // 防線（工單27：改成防火牆光牆，怪停在這條線）
  FXLIB.hero.drawWall(c, FXLIB.hero.P.fwX, GROUND_Y + 2, FIELD_H - 4, G.time);

  fxDrawPuddles(c, G.puddles, FX.STATUS_STYLE.poison, FX.busyN > ELEM_FX_LV.busy2 ? 1 : FX.ELEM_LV.poison); // 怪非常多時毒液不放大
  for (const f of G.fires || []) FXLIB.mortar.drawFireRow(c, f.x, f.y, f.r, laneK(), f.t / f.max, G.time, fxLite()); // 工單44 迫擊砲地上火；工單69 六.1：改成一排小火（拿掉焦黑底、外圈、三角火舌）
  const drawHero = () => { // 工單27：主角（畫在最上層，怪蓋不到）
    drawPlayer(c, PLAYER_X + Math.sin(G.time * 70) * FXLIB.base.P.shake * (G.baseShake / 0.22), PLAYER_Y, G.time, G.hurt);
    if (G.phase !== 'fight' && (artImg(baseArtName()) || artImg('base'))) fxBaseBar(c, PLAYER_X, PLAYER_Y + 24 - heroH() - 10, G.life, G.maxLife, G.time); // 買東西時頭上小血條照舊；打仗時改看上方血條
    if (G.phase === 'shop' && fieldK < 0.05) drawDpsHud(c, PLAYER_Y + 24 - heroH() - 10 - 26); // 工單61 A1：買東西時主角頭上每秒傷害總數（打仗時收起）
    drawDpsRank(c); // 工單70 #12b
    // 緊急護盾（工單70 #24：天賦觸發後無敵的時候）
    if (G.phase === 'fight' && G.eShieldT > 0) { // 工單70 #24：天賦「緊急護盾」無敵的 2.5 秒
      c.save();
      c.globalAlpha = 0.35 + 0.25 * Math.sin(G.time * 6) + (G.shield || 0);
      c.strokeStyle = '#8ff4ff'; c.lineWidth = 4; c.shadowColor = '#45e6ff'; c.shadowBlur = 16;
      c.fillStyle = 'rgba(69,230,255,.12)';
      c.beginPath(); c.arc(PLAYER_X + 4, PLAYER_Y - 14, 50, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
    }
  };
  if (!FXLIB.hero.P.heroTop) drawHero();
  if (G.flashSky > 0) { c.fillStyle = `rgba(200,240,255,${G.flashSky})`; c.fillRect(0, 0, FIELD_W, FIELD_H); }
  // 戰場上的武器：飛的在上面；地上的和怪、變沙的屍體一起照腳的高低排（前面的蓋後面的）
  const spots = weaponSpots();
  for (const uid of [...G.wfx.keys()]) if (!spots.has(uid)) G.wfx.delete(uid);
  for (const [uid] of spots) if (!G.wfx.has(uid)) G.wfx.set(uid, { born: G.wfxReady ? G.time : -9, kick: 0 });
  G.wfxReady = true;
  const ents = [];
  if (FXLIB.noise) FXLIB.noise.tick(G.monsters.length * (fxLite() || G.bossLive ? BOSS_PERF.noiseK : 1)); // 工單72 §三：王在場上時屬性特效也減半（王關卡頓第 1 名） // 工單34 省電畫質：纏著的特效減半 // 工單27：這一幀最多幾隻怪播「纏著」；怪多、畫不動時自動減量
  // 工單34：召喚物先算好位置（開戰時從背包格子飛出去），訊號線畫在最底下
  const SUM = FXLIB.summon, lite = fxLite(), sumPos = new Map();
  G.linkPts = [];
  if (SUM) {
    const fr = fieldCanvas.getBoundingClientRect(), pr = packCanvas.getBoundingClientRect(), live = G.phase === 'fight' && fieldK > 0.5, age = G.time - (G.launchT0 == null ? -99 : G.launchT0);
    for (const p0 of spots.values()) {
      if (!SUMMONS.has(p0.it.id) || !artImg(fieldArtName(p0.it.id))) continue;
      let p = (p0.it.id === 'dog' && dogDrawSpot(p0)) || (p0.it.id === 'laser' && spiderDrawSpot(p0)) || (p0.it.id === 'sat' && (satSpot(p0.it, satBase(p0)) || satBase(p0))) || (p0.it.id === 'drone' && droneSpot(p0)) || p0;
      const cp = live ? summonCellPt(p0.it, pr, fr) : null;
      if (cp && age < SUM.P.launch.t) p = Object.assign({}, p, SUM.launch(cp, p, age / SUM.P.launch.t), { flying: true });
      const me = fxMainElem(wstats(p0.it).elem), el = me === 'none' ? null : me, cy = p.fly ? p.y : p.y - p.size * 0.5;
      sumPos.set(p0.it.uid, { p, el, cy });
      if (cp && !p.flying) G.linkPts.push({ cp, x: p.x, y: cy, col: el ? ELEMS[el].color : null });
    }
    for (const L of G.linkPts) SUM.drawLink(c, L.cp.x, L.cp.y, L.x, L.y, L.col, G.time, lite);
  }
  for (const p0 of spots.values()) {
    if (isTower(p0.it)) continue; // 工單26：不會動的塔不放戰場，改成背包格子上的冷卻（子彈從格子射出去）
    if (!artImg(fieldArtName(p0.it.id))) continue;
    const sp = sumPos.get(p0.it.uid);
    let p = sp ? sp.p : (p0.it.id === 'dog' && dogDrawSpot(p0)) || (p0.it.id === 'laser' && spiderDrawSpot(p0)) || (p0.it.id === 'sat' && (satSpot(p0.it, satBase(p0)) || satBase(p0))) || (p0.it.id === 'drone' && droneSpot(p0)) || p0; // 機械狗跑出去了：畫在牠現在的位置；衛星巡航、橫掃時飛下來；無人機飛到怪頭上（工單25）
    if (p0.it.id === 'drill' && !p.flying) p = Object.assign({}, p, { sink: wormSink(p0.it) }); // 工單49：蠕蟲鑽的時候沉在地底
    if (sp && sp.el) p = Object.assign({}, p, { auraCol: ELEMS[sp.el].color }); // 工單36：屬性光改成沿輪廓發光（fxDrawWeapon 畫，跟身體同一個動作），不畫圓、不帶粒子
    if (p.it.id === 'sat') FXLIB.sat.drawHalo(c, p.x, p.y, G.time); // 工單25：衛星後面淡淡的光暈（表示在天上）
    if (p.fly) {
      if (p.it.id === 'drone' && !p.flying && G.phase === 'fight' && tal('wmWing_drone')) { const wp = wingSpot(p.it); if (wp) fxDrawWeapon(c, wp, G.time + 0.4, -9, G.wfx.get(p.it.uid).kick); } // 工單50：僚機
      fxDrawWeapon(c, p, G.time, G.wfx.get(p.it.uid).born, G.wfx.get(p.it.uid).kick); fxWeaponDebuff(c, p, G.time); drawWeaponOff(c, p);
    }
    else ents.push({ y: p.y, w: p });
  }
  for (const m of G.monsters) { const d = MONSTERS[m.type]; ents.push({ y: m.y + d.size * (MONSTER_FIT[m.type] ? MONSTER_FIT[m.type].foot : 1), m }); }
  for (const cp of G.corpses) ents.push({ y: cp.bottom, cp });
  for (const al of G.allies || []) ents.push({ y: al.y, al });
  ents.sort((a, b) => a.y - b.y);
  const focusM = G.intro ? G.intro.m : (G.qte && G.qte.phase === 'alert' ? G.qte.m : null); // 工單56 C5：王出場特寫／放招那一下：小怪半透明變暗，王最後畫（最上層、亮）
  for (const e of ents) {
    if (e.m && focusM) { if (e.m !== focusM) { c.save(); c.globalAlpha = BOSS_FOCUS.minionA; e.m.statusList = null; drawMonster(c, e.m, G.time); c.restore(); } continue; }
    if (e.m) { e.m.statusList = null; drawMonster(c, e.m, G.time); }
    else if (e.w) { fxDrawWeapon(c, e.w, G.time, G.wfx.get(e.w.it.uid).born, G.wfx.get(e.w.it.uid).kick); fxWeaponDebuff(c, e.w, G.time); drawWeaponOff(c, e.w); }
    else if (e.al) drawAlly(c, e.al);
    else fxDrawCorpse(c, e.cp);
  }
  if (focusM && G.monsters.includes(focusM)) { focusM.statusList = null; drawMonster(c, focusM, G.time); }
  if (FXLIB.hero.P.heroTop) drawHero();

  // 工單25（pick6 衛星 B）：衛星快開火時，要打的怪腳下先閃紅色瞄準圈
  if (G.phase === 'fight') for (const it of G.items) {
    if (it.id !== 'sat' || !(it.cd <= FXLIB.sat.P.aimT)) continue;
    let n = 0;
    for (const m of G.monsters) { if (m.hp <= 0 || m.x > FIELD_W + 4 || ++n > 6) continue; FXLIB.sat.drawAim(c, m.x, m.y + 2, it.cd, G.time); }
  }
  // 工單15 FIR10 太陽火浪
  for (const fw of G.fireWaves || []) {
    c.save(); const gr = c.createLinearGradient(fw.x - 40, 0, fw.x + 8, 0);
    gr.addColorStop(0, 'rgba(255,90,0,0)'); gr.addColorStop(0.7, 'rgba(255,120,20,.45)'); gr.addColorStop(1, 'rgba(255,230,140,.85)');
    c.fillStyle = gr; c.fillRect(fw.x - 40, LANE_T - 50, 48, LANE_B - LANE_T + 70); c.restore();
  }
  // 工單69 六.2：機械蜘蛛開火前砲口蓄光（只是畫面：照冷卻剩多少畫，不改攻速、不改傷害）
  if (G.phase === 'fight' && G.monsters.length) for (const p0 of weaponSpots().values()) {
    const w = p0.it; if (!w || w.id !== 'laser' || !(w.cd > 0)) continue;
    const st = wstats(w), ct = Math.min(SPIDER_BEAM.chargeT, st.every * 0.4);
    if (w.cd < ct) { const e = spiderEye(spiderDrawSpot(p0) || p0); fxSpiderCharge(c, e.x, e.y, 1 - w.cd / ct, fxMainElem(st.elem) || 'none', G.time); }
  }
  // 光束、電弧
  for (const b of G.beams) {
    const a = b.t / b.max;
    c.save();
    c.globalAlpha = a;
    if (b.kind === 'bossbeam') { // 工單20：王的光束打基地
      c.strokeStyle = b.color; c.lineWidth = 6 + 14 * a; c.shadowColor = b.color; c.shadowBlur = 22; c.lineCap = 'round';
      c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 3 + 4 * a; c.stroke();
    } else if (b.kind === 'laser') {
      fxSpiderBeam(c, b, a, G.time); // 工單69 六.2：白芯光束＋屬性色外層＋命中火花（拿掉粗的實心橘色帶子）
    } else if (b.kind === 'bite') {
      const D = FXLIB.dog.P; c.strokeStyle = b.col || D.col; c.lineWidth = D.w; c.shadowColor = D.glow; c.shadowBlur = D.blur;
      for (let i = -1; i <= 1; i++) {
        c.beginPath(); c.moveTo(b.x1 - 12 + i * D.gap, b.y1 - 14); c.lineTo(b.x1 + 6 + i * D.gap, b.y1 + 12); c.stroke();
      }
    } else if (b.kind === 'fireboom' || b.kind === 'firering') { // 天賦：燒死小爆炸／太陽之怒火圈
      const ring = b.kind === 'firering';
      const rr = b.r * (ring ? 1.15 - a * 0.75 : 1.2 - a * 0.5);
      c.fillStyle = ring ? `rgba(255,110,20,${0.25 * a})` : `rgba(255,120,30,${0.5 * a})`;
      c.beginPath(); c.ellipse(b.x1, b.y1, rr, rr * (b.ry || b.r) / b.r, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = ring ? '#ffb347' : '#ffe08a'; c.lineWidth = ring ? 5 : 3; c.shadowColor = '#ff6a00'; c.shadowBlur = 12; c.stroke();
    } else if (b.kind === 'shard') { // 天賦：冰片飛出去
      const f = 1 - a, x = b.x1 + (b.x2 - b.x1) * f, y = b.y1 + (b.y2 - b.y1) * f;
      c.fillStyle = '#e6fbff'; c.strokeStyle = '#7fd8ff'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x, y - 3); c.lineTo(x - 6, y); c.lineTo(x, y + 3); c.closePath(); c.fill(); c.stroke();
    } else if (b.kind === 'curse') { // 天賦：詛咒傳過去
      c.strokeStyle = '#c06bff'; c.lineWidth = 3; c.setLineDash([4, 4]); c.shadowColor = '#c06bff'; c.shadowBlur = 8;
      c.beginPath(); c.moveTo(b.x1, b.y1); c.quadraticCurveTo((b.x1 + b.x2) / 2, Math.min(b.y1, b.y2) - 24, b.x2, b.y2); c.stroke(); c.setLineDash([]);
    } else if (b.kind === 'curseboom') { // 工單15 CUR08 詛咒爆發、CUR14 木乃伊爆炸
      const rr = b.r * (1.15 - a * 0.6);
      c.fillStyle = `rgba(150,60,230,${0.38 * a})`;
      c.beginPath(); c.ellipse(b.x1, b.y1, rr, rr * (b.ry || b.r) / b.r, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#d8a8ff'; c.lineWidth = 3; c.shadowColor = '#9b4dff'; c.shadowBlur = 14; c.stroke();
    } else if (b.kind === 'meteor') { // 工單15 FIR14 隕石
      const f = 1 - a;
      if (f < 0.4) { const k = f / 0.4, mx = b.x1 + 60 * (1 - k), my = b.y1 - 260 * (1 - k); c.fillStyle = '#ffcf6a'; c.shadowColor = '#ff6a00'; c.shadowBlur = 18; c.beginPath(); c.arc(mx, my, 11, 0, Math.PI * 2); c.fill(); c.strokeStyle = 'rgba(255,140,40,.8)'; c.lineWidth = 6; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + 30, my - 60); c.stroke(); }
      else { const rr = b.r * (0.6 + (f - 0.4) * 1.2); c.fillStyle = `rgba(255,110,20,${0.55 * a / 0.6})`; c.beginPath(); c.ellipse(b.x1, b.y1, rr, rr * (b.ry || b.r) / b.r, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#ffe08a'; c.lineWidth = 4; c.stroke(); }
    } else if (b.kind === 'storm') { // 天賦：沙暴雷霆落雷
      fxBolt(c, b.x1 + rand(-10, 10), 0, b.x1, b.y1 - 10, 9, 10, 'rgba(255,233,77,.9)', 9);
      fxBolt(c, b.x1 + rand(-6, 6), 0, b.x1, b.y1 - 10, 9, 6, '#ffffff', 3);
      c.fillStyle = `rgba(255,250,200,${a * 0.8})`; c.beginPath(); c.ellipse(b.x1, b.y1, 34 * (1.3 - a * 0.3), 12, 0, 0, Math.PI * 2); c.fill();
    } else if (b.kind === 'mboom') { // 工單25 迫擊砲落地：地上光圈＋火球
      const k = 1 - a; c.globalAlpha = 1;
      FXLIB.mortar.drawBoom(c, b.x1, b.y1, b.r, k); // 工單69：拿掉地上橢圓圈，只剩閃光
    } else if (b.kind === 'mfire') { // 工單69 六.1：落地後地上一排小火
      c.globalAlpha = 1; FXLIB.mortar.drawFireRow(c, b.x1, b.y1, b.r, b.ry, b.t / b.max, G.time, fxLite());
    } else if (b.kind === 'boom') {
      const rr = b.r * (1.2 - a * 0.5);
      c.fillStyle = `rgba(255,170,60,${0.45 * a})`;
      c.beginPath(); c.ellipse(b.x1, b.y1, rr, rr * (b.ry || b.r) / b.r, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffe08a'; c.lineWidth = 3; c.stroke();
    } else if (b.kind === 'cone') { // 工單44 冷凍砲扇形冰錐
      c.globalAlpha = 1; FXLIB.area.cone(c, b.x1, b.y1, b.r, b.half, laneK(), 1 - a, b.col);
    } else if (b.kind === 'splash') { // 工單44 無人機濺射圈
      c.globalAlpha = 1; FXLIB.area.splash(c, b.x1, b.y1, b.r, laneK(), 1 - a, b.col);
    } else if (b.kind === 'cleave') { // 工單44 機械狗順劈弧
      c.globalAlpha = 1; FXLIB.area.cleave(c, b.x1, b.y1, b.r, laneK(), 1 - a, b.col);
    } else if (b.kind === 'cloud') { // 工單44 蜂群小毒圈
      c.globalAlpha = 1; FXLIB.area.cloud(c, b.x1, b.y1, b.r, laneK(), 1 - a);
    } else if (b.kind === 'push') { // 工單44 聲波推怪拖痕
      c.globalAlpha = 1; FXLIB.area.push(c, b.x1, b.y1, b.len, 1 - a, b.col);
    } else if (b.kind === 'ring') { // 聲波
      const rr = b.r * (1.05 - a * 0.6);
      const SP = FXLIB.sonic.P, rc = b.col || FXLIB.wcol.P.col.sonic; c.strokeStyle = rc; c.lineWidth = SP.w + SP.wGrow * a; c.shadowColor = rc === FXLIB.wcol.P.col.sonic ? SP.glow : rc; c.shadowBlur = SP.blur;
      c.beginPath(); c.arc(b.x1, b.y1, rr, -SP.spread, SP.spread); c.stroke();
      c.beginPath(); c.arc(b.x1, b.y1, rr * SP.inner, -SP.spread + 0.1, SP.spread - 0.1); c.stroke();
    } else if (b.kind === 'drill') { // 電漿鑽：越鑽越紅
      const DR = FXLIB.drill.P, col = b.heat > DR.hotAt ? DR.hot : (b.col || FXLIB.wcol.P.col.drill);
      c.strokeStyle = col; c.lineWidth = DR.w + DR.wHeat * b.heat; c.shadowColor = col; c.shadowBlur = DR.blur;
      c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x2, b.y2, DR.tip + DR.tipHeat * b.heat, 0, Math.PI * 2); c.fill();
    } else if (b.kind === 'sky' && b.x0 != null && FXLIB.sat) { // 工單25：衛星光束（fxlib/weapon/sat.js）
      c.globalAlpha = 1; FXLIB.sat.drawBeam(c, b.x0, b.y0, b.x1, b.y1, a, b.col && b.col !== FXLIB.wcol.P.col.sat ? Object.assign({}, FXLIB.sat.P, { beamCol: b.col }) : undefined);
    } else if (b.kind === 'sky' && b.x0 != null) { // 衛星砲口往下打的光（工單13 補做）
      const grd = c.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
      grd.addColorStop(0, 'rgba(220,255,255,.95)'); grd.addColorStop(1, 'rgba(120,230,255,.85)');
      c.strokeStyle = grd; c.lineCap = 'round'; c.shadowColor = '#5ff0ff'; c.shadowBlur = 12;
      c.lineWidth = 7 * a; c.beginPath(); c.moveTo(b.x0, b.y0); c.lineTo(b.x1, b.y1); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 2.2 * a; c.beginPath(); c.moveTo(b.x0, b.y0); c.lineTo(b.x1, b.y1); c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x1, b.y1, 9 * a, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(200,250,255,.9)'; c.beginPath(); c.arc(b.x0, b.y0, 5 * a, 0, Math.PI * 2); c.fill();
    } else if (b.kind === 'sky') { // 天上打下來的光
      const grd = c.createLinearGradient(0, 0, 0, b.y1);
      grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(180,240,255,.95)');
      c.fillStyle = grd; c.fillRect(b.x1 - 7 * a, 0, 14 * a, b.y1 + 6);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x1, b.y1, 10 * a, 0, Math.PI * 2); c.fill();
    } else if (b.kind === 'zap') { // 雷屬性電跳（黃色）：白芯＋黃光，看得清楚
      fxDrawArc(c, b.x1, b.y1, b.x2, b.y2, 1, ELEMS.bolt.color, FX.busyN > ELEM_FX_LV.busy ? Math.min(2, FX.ELEM_LV.bolt) : FX.ELEM_LV.bolt, 1 - b.t / b.max, ((Math.round(b.x1 + b.y2) & 1) ? 1 : -1) * 0.22); // 工單69 六.3：彎曲閃電線
    } else { // 特斯拉電弧（紫；有主屬性換屬性色）
      fxDrawArc(c, b.x1, b.y1, b.x2, b.y2, 1, b.col || '#b9a6ff', b.w === 2 ? 2 : 0); // 工單44：特斯拉每波第一擊滿跳，電弧粗一號
    }
    c.restore();
  }
  drawRanged(c); // 工單46：遠程怪的子彈
  if (G.healFx && G.healFx.length) FXLIB.heal.draw(c, G.healFx); // 工單47：安卡回血小十字
  // 無人機子彈
  for (const s of G.shots) {
    if (s.kind === 'mini') { // 蜂群的小蜂（工單13；工單35 換成那一階的 A97s-0N）；圖沒載到就畫小三角
      const bee = artImg(beeArt(s.src && s.src.tier));
      if (s.tr && s.tr.length >= 4) { // 工單61 F6：後面一小段毒綠光尾巴（越後面越細越淡）
        const SP = FXLIB.swarm.P; c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.strokeStyle = SP.trailCol; c.shadowColor = SP.trailCol; c.shadowBlur = 6;
        const n = s.tr.length / 2;
        for (let i = 1; i < n; i++) { c.globalAlpha = 0.55 * i / n; c.lineWidth = SP.trailW * i / n; c.beginPath(); c.moveTo(s.tr[i * 2 - 2], s.tr[i * 2 - 1]); c.lineTo(i === n - 1 ? s.x : s.tr[i * 2], i === n - 1 ? s.y : s.tr[i * 2 + 1]); c.stroke(); }
        c.restore();
      }
      if (bee) {
        const bh = FXLIB.swarm.P.h, bw = bh * bee.naturalWidth / bee.naturalHeight;
        const left = s.target && s.target.x < s.x;
        c.save(); c.translate(s.x, s.y); if (left) c.scale(-1, 1);
        if (s.col && s.col !== FXLIB.wcol.P.col.swarm) { const sil = tinted(beeArt(s.src && s.src.tier), s.col), A = FXLIB.summon.P.glow; if (sil) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = A.a * 0.85; c.shadowColor = s.col; c.shadowBlur = A.blur * 0.6; c.drawImage(sil, -bw * A.k / 2, -bh * A.k / 2, bw * A.k, bh * A.k); c.restore(); } } // 工單36：帶屬性的小蜂沿輪廓發光（不再畫圓）
        c.drawImage(bee, -bw / 2, -bh / 2, bw, bh); c.restore();
      } else { c.fillStyle = '#7fc8ff'; c.beginPath(); c.moveTo(s.x + 6, s.y); c.lineTo(s.x - 4, s.y - 4); c.lineTo(s.x - 4, s.y + 4); c.closePath(); c.fill(); }
    } else if (s.kind === 'ice') {
      const FR = FXLIB.frost.P; c.fillStyle = s.col || ELEMS.ice.color; c.shadowColor = FR.glow; c.shadowBlur = FR.blur;
      c.beginPath(); c.arc(s.x, s.y, FR.r, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
    } else if (s.src && s.src.id === 'drone') FXLIB.drone.drawShot(c, s.x, s.y, s.target.x, s.target.y, s.col && s.col !== FXLIB.wcol.P.col.drone ? Object.assign({}, FXLIB.drone.P, { shotCol: s.col }) : undefined); // 工單25：無人機往下射的光彈
    else { c.fillStyle = '#bfe6ff'; c.beginPath(); c.arc(s.x, s.y, 3.5, 0, Math.PI * 2); c.fill(); }
  }
  for (const sh of G.shells) FXLIB.mortar.drawShell(c, sh.x0, sh.y0, sh.x1, sh.y1, Math.min(1, sh.f), sh.col && sh.col !== FXLIB.wcol.P.col.mortar ? Object.assign({}, FXLIB.mortar.P, { shellCol: sh.col, trailCol: sh.col }) : undefined); // 工單25：拋物線火球＋拖尾（工單26 實心、屬性變色）
  // 電漿鑽（往右衝，一路穿過整排）
  // 工單49：鑽頭改成地底的蠕蟲：地面一條土痕往前推，鑽到的怪腳下竄出來再縮回去（判定照舊，只換畫法）
  if (G.drills) for (const p of G.drills) FXLIB.crawler.drawTrail(c, p.x0 != null ? p.x0 : p.x, p.x, p.y, G.time + p.spin, p.heat || 0);
  if (G.wormPops) for (const q of G.wormPops) { const im = artImg(itemArtName('drill', q.it.tier)); if (im) FXLIB.crawler.drawPop(c, im, q.x, q.y, FIELD_PACK.size * 2.6 * FXLIB.crawler.P.worm.pop.h * 0.5, q.t / FXLIB.crawler.P.worm.pop.t, 0); }
  // 衛星 A98-1 橫掃的雷射
  if (G.sweeps) for (const q of G.sweeps) {
    const p0 = satBase(weaponSpots().get(q.w.uid)), p = p0 && satSpot(q.w, p0);
    if (!p) continue;
    const mz = sweepMuzzle(p), fx = sweepFront(q, mz.x);
    if (fx == null) continue;
    const a = G.time - q.t0, fade = a > SWEEP_T.beam ? 1 - (a - SWEEP_T.beam) / (SWEEP_T.hold - SWEEP_T.beam) : 1;
    fxDrawSweep(c, mz.x, mz.y, fx, LANE_T - 4, LANE_B + 10, Math.max(0, fade), G.time);
  }
  // 沙粒（冰晶是小菱形）
  for (const p of G.particles) {
    c.globalAlpha = Math.min(1, p.life * 1.5);
    c.fillStyle = p.color;
    if (p.ice) { c.beginPath(); c.moveTo(p.x, p.y - 4); c.lineTo(p.x + 2.5, p.y); c.lineTo(p.x, p.y + 4); c.lineTo(p.x - 2.5, p.y); c.closePath(); c.fill(); }
    else if (p.confetti) c.fillRect(p.x, p.y, 6, 4);
    else if (p.dust) { c.globalAlpha = Math.min(0.5, p.life); c.beginPath(); c.arc(p.x, p.y, p.dust * (1.3 - p.life), 0, Math.PI * 2); c.fill(); } // 王踩地揚灰
    else if (p.mspark) { c.save(); c.globalCompositeOperation = 'lighter'; FXLIB.mortar.drawSpark(c, p); c.restore(); } // 工單69：迫擊砲火花畫成短亮線
    else c.fillRect(p.x, p.y, 3, 3);
  }
  c.globalAlpha = 1;
  drawDrops(c); // 工單20：掉落動畫
  drawBossFx(c); // 工單20：王的蓄力條、預兆、狀態、開場白
  if (G.rewindFx > 0 || G.pushFx > 0) { c.save(); c.fillStyle = G.rewindFx > 0 ? `rgba(120,220,255,${G.rewindFx * 0.35})` : `rgba(200,250,255,${G.pushFx * 0.3})`; c.fillRect(0, 0, FIELD_W, FIELD_H); c.restore(); }
  // 數字
  c.textAlign = 'center';
  const qTeachOn = G.qte && (G.qte.phase === 'teach' || G.qte.phase === 'alert');
  for (const t of G.texts) {
    if (t.bossLine && qTeachOn) continue; // 工單72 六-2：「蛇身斷了一段」等王的台詞不被教學框蓋住：框開著時先不畫
    c.globalAlpha = Math.min(1, t.t * 2);
    c.font = `900 ${t.size}px ${FONT_NUM}`;
    if (t.crit) { fxCritText(c, FX.CRIT_STYLE, fxTxtNum(t), t.x, t.y, t.max - t.t, t.size, t.ecol); continue; } // 暴擊：金色大字（樣式在 js/fx.js 的 CRIT_STYLE）
    if (t.pop > 0) c.font = `900 ${t.size * (1 + t.pop * FXLIB.dmg.P.popK)}px ${FONT_NUM}`; // 合併／基地扣血：跳一下
    const ic = t.icon ? artImg(t.icon) : null;
    const txt = t.icon && !ic && t.emoji ? fxTxtNum(t) + t.emoji : fxTxtNum(t); // 工單72：一律過 fmtNum
    const tx = (ic ? t.x - t.size * 0.45 : t.x) + (t.shake > 0 ? Math.sin(t.shake * 80) * 3 * (t.shake / 0.3) : 0); // 弱點：剛出來左右抖一下
    if (t.hk === 'weak') { // 「弱點」小字在數字上面
      c.save(); c.font = '900 11px -apple-system, sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.85)';
      c.strokeText('弱點', tx, t.y - t.size * 0.85); c.fillStyle = '#fff'; c.fillText('弱點', tx, t.y - t.size * 0.85); c.restore();
    }
    c.lineWidth = FXLIB.dmg.P.stroke; c.strokeStyle = FXLIB.dmg.P.strokeCol;
    c.strokeText(txt, tx, t.y); elemFillText(c, txt, tx, t.y, t.color); // 工單39：屬性字上色
    if (ic) { // 碎片、金幣、生命：數字後面放小圖
      const ih = t.size * 1.05, iw = ih * ic.naturalWidth / ic.naturalHeight;
      c.drawImage(ic, tx + c.measureText(txt).width / 2 + 1, t.y - ih * 0.82, iw, ih);
    }
  }
  c.globalAlpha = 1;
  if (G.intro) { // 工單26：王出場：名字＋一行小字（鏡頭以外的字不跟著放大）
    c.setTransform(camBase);
    const m = G.intro.m, ch = MONSTERS[m.type].ch;
    FXLIB.boss.intro.drawText(c, FIELD_W, FIELD_H, G.intro.e, CHAPTERS[ch] ? bossFull(ch) : MONSTERS[m.type].name, CHAPTERS[ch] ? `第 ${ch} 章的王${BOSS_QTE[ch] ? `・招式：${BOSS_QTE[ch].name}` : ''}` : ''); // 工單55 F3：小字改寫這隻王的王招名（不再跟稱號重複）
    c.restore(); return;
  }
  const bossBar = G.phase === 'fight' && G.monsters.find(m => m.hp > 0 && MONSTERS[m.type].boss && (m.barOn || m.introDone)); // 工單53 F3
  if (bossBar) { // 工單26：畫面上方大血條（寫王的名字）
    const pct = Math.max(0, bossBar.hp / bossBar.maxHp); bossBar.hpBig = bossBar.hpBig == null ? pct : Math.max(pct, bossBar.hpBig - 0.006);
    bossBar.barK = Math.min(1, (bossBar.barK || 0) + 1 / 60 / FXLIB.boss.P.bar.slideT);
    const ch = MONSTERS[bossBar.type].ch;
    FXLIB.boss.drawBar(c, FIELD_W, FXLIB.boss.P.bar.y, CHAPTERS[ch] ? bossFull(ch) : MONSTERS[bossBar.type].name, pct, bossBar.hpBig, bossBar.barK, undefined, bossNameX());
  }
  if (G.phase === 'fight') { // 工單27：主角血條固定在上方（王大血條下面）；血少四邊發紅
    FXLIB.hero.drawEdge(c, FIELD_W, FIELD_H, G.life, G.maxLife, G.time);
    FXLIB.hero.drawBar(c, FIELD_W, G.life, G.maxLife, G.time, Object.assign({}, FXLIB.hero.P, { label: nickName() })); // 工單46：血條旁寫暱稱
  }
  // 狂暴提示：畫面四周紅色脈動＋左上角小字
  if (G.berserk && G.phase === 'fight') {
    const a = 0.25 + 0.2 * Math.sin(G.time * 8);
    c.save();
    c.strokeStyle = `rgba(255,40,60,${a})`; c.lineWidth = 8; c.strokeRect(4, 4, FIELD_W - 8, FIELD_H - 8);
    c.font = '900 18px -apple-system, sans-serif'; c.textAlign = 'left';
    const ky = FXLIB.hero.P.barY + FXLIB.hero.P.barH + 20; // 工單26：有王大血條時再往下讓；工單27：在主角血條下面
    c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText('🔥 狂暴', 10, ky);
    c.fillStyle = '#ff4d6a'; c.fillText('🔥 狂暴', 10, ky); // 工單17：讓開上面的進度條
    c.restore();
  }
  fxProgressC(c, G.wave); // 工單17：戰場最上面的進度條（progress.html 的 C 款）
  // 大字
  const bannerText = G.banner ? G.banner.text : null;
  if (bannerText) {
    c.save();
    c.globalAlpha = Math.min(1, G.banner.t * 2);
    c.font = `900 34px ${FONT_TITLE}`;
    const fs = Math.min(34, Math.floor(34 * (FIELD_W - 40) / c.measureText(bannerText).width)); // 太長就縮小（遠古機械神登場那句）
    c.font = `900 ${fs}px ${FONT_TITLE}`;
    c.textAlign = 'center';
    c.lineWidth = 6; c.strokeStyle = '#000';
    const by = Math.min(70 + 60 * fieldG, GROUND_Y - 20);
    const bx = fs < 34 ? FIELD_W / 2 : FIELD_W / 2 + 20;
    c.strokeText(bannerText, bx, by);
    c.fillStyle = G.banner.boss ? '#ff4d6a' : G.banner.gold ? '#ffd34d' : '#fff';
    elemFillText(c, bannerText, bx, by); // 工單39：屬性字上色
    if (G.banner.sub) { c.font = `800 16px ${FONT_TITLE}`; c.lineWidth = 4; c.strokeText(G.banner.sub, bx, by + 24); c.fillStyle = '#ffd34d'; c.fillText(G.banner.sub, bx, by + 24); }
    c.restore();
  }
  // 下一波預告（買東西的時候）
  if ((G.phase === 'shop' || G.phase === 'pick') && !G.banner && fieldK < 0.05) drawNextWave(c);
  c.restore();
}

// 下一波預告：只放怪物小圖＋數量（工單23：拿掉金幣數字、抗性，框變小）；點一下跳詳細（掉多少算力、怕什麼、抗什麼）；首領波紅框
function nextWaveTypes() {
  if (!G.next || G.next.wave !== G.wave) planWave();
  const cnt = {};
  for (const k of G.next.queue) cnt[k] = (cnt[k] || 0) + 1;
  const all = MONSTER_IDS.filter(k => cnt[k]).sort((a, b) => (MONSTERS[b].boss ? 1e9 : cnt[b]) - (MONSTERS[a].boss ? 1e9 : cnt[a]));
  return { cnt, all };
}
let nextWaveX0 = 112;
function drawNextWave(c) {
  const { cnt, all } = nextWaveTypes();
  // 工單17：一波最多可能 10 種：照數量多的先放（王一定放），其他寫「+N」；工單69 五.3：框固定寬，最多 3 種（原本 5 種，怪多時框變寬蓋到秒傷框和主角血量）
  const types = all.slice(0, 3);
  const more = all.length - types.length;
  const boss = isBossWave(G.wave);
  const colW = 44, y0 = 40, h = 56; // 工單17：上面讓給進度條
  const chn = chapterOf(G.wave);
  const title = boss ? '下一波：王' : '下一波'; // 工單59 B2：地點只在頂欄
  c.save();
  c.font = '900 12px -apple-system, sans-serif'; const tw = c.measureText(title).width;
  c.font = '800 10px -apple-system, sans-serif'; const hw = c.measureText('點看詳細 ⓘ').width;
  // 工單70 #15：「+N」接在最後一個「×數量」後面（以前固定位置，數量兩位數時跟「+3」疊在一起）；放不下就把框加寬
  c.font = '900 12px -apple-system, sans-serif';
  const lastEnd = types.length ? 6 + (types.length - 1) * colW + colW / 2 + 3 + c.measureText(`×${cnt[types[types.length - 1]]}`).width : 6;
  const moreX = lastEnd + 5, moreW = more > 0 ? c.measureText(`+${more}`).width : 0;
  const w = Math.min(FIELD_W - 8, Math.max(tw + hw + 22, 3 * colW + 12 + 26, more > 0 ? moreX + moreW + 8 : 0)), x0 = Math.max(4, Math.min(112, FIELD_W - w - 90)); // 右邊讓開加速鈕
  nextWaveX0 = x0; // 工單65：主角頭上秒傷框不要壓到這格
  roundRect(c, x0, y0, w, h, 9);
  c.fillStyle = 'rgba(10,8,16,.72)'; c.fill();
  c.lineWidth = boss ? 2.5 : 1.2; c.strokeStyle = boss ? '#ff4d6a' : 'rgba(255,255,255,.25)'; c.stroke();
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.font = '900 12px -apple-system, sans-serif';
  c.fillStyle = boss ? '#ff4d6a' : '#ffd34d';
  c.fillText(title, x0 + 7, y0 + 10);
  c.font = '800 10px -apple-system, sans-serif'; c.fillStyle = 'rgba(255,255,255,.6)'; c.textAlign = 'right';
  c.fillText('點看詳細 ⓘ', x0 + w - 7, y0 + 10); c.textAlign = 'left';
  G.nextHits = [{ x0, x1: x0 + w, y0, y1: y0 + h }]; // 點框裡任何地方：跳詳細
  types.forEach((k, i) => {
    const d = MONSTERS[k];
    const cx = x0 + 6 + i * colW + colW / 2;
    const im = artImg(MONSTER_ART[k]);
    const ih = d.boss ? 30 : 24;
    if (im) { const iw = Math.min(30, ih * im.naturalWidth / im.naturalHeight); c.drawImage(im, cx - iw / 2 - 7, y0 + 38 - ih / 2, iw, ih); }
    c.font = '900 12px -apple-system, sans-serif'; c.textAlign = 'left';
    c.lineWidth = 3; c.strokeStyle = '#000';
    c.strokeText(`×${cnt[k]}`, cx + 3, y0 + 44); c.fillStyle = '#fff'; c.fillText(`×${cnt[k]}`, cx + 3, y0 + 44);
  });
  if (more > 0) { c.font = '900 12px -apple-system, sans-serif'; c.fillStyle = 'rgba(255,255,255,.8)'; c.textAlign = 'left'; c.fillText(`+${more}`, x0 + moreX, y0 + 44); }
  c.restore();
}
// 點預告框：這一波每種怪的掉落、怕什麼、抗什麼（工單23）
function nextWaveHTML() {
  const { cnt, all } = nextWaveTypes(), w = G.wave;
  const chn = chapterOf(w);
  let h = `<div class="mc-head"><div><b>${waveName(w)}</b><small class="nw-ch">全部第 ${w} 波・共 ${G.next.queue.length} 隻</small></div></div>`;
  for (const k of all) {
    const d = MONSTERS[k], ch = bossChapter(w);
    const res = d.nmon ? d.resist : chResist(ch), wk = d.nmon ? d.weak : CHAPTERS[ch].weak;
    const im = MONSTER_ART[k] ? `<img class="nw-img" src="img/${MONSTER_ART[k]}.png?v=${ART_V}" alt="">` : '';
    // 工單53 M3：拿掉「掉多少算力」；加血量、攻擊（打一下扣多少）、速度、技能一句話；點一行打開這隻怪的完整怪物卡
    const hp = monHp(k, w), atk = monAtk(k, w), spd = d.spd * spdScale(w);
    if (d.boss && BOSS_QTE[d.ch || ch]) { // 工單60 A5：王那一行＝王卡外面那張
      h += `<div class="nw-row nw-boss" data-mon="${k}">${im}<div class="nw-txt"><span class="nw-name"><b class="no-ec">${d.name.replace('（王）', '')}</b><span class="mc-boss">王</span><i class="nw-more">›</i></span>${bossCardBody(d.ch || ch, bossCardVals(d.ch || ch, w))}</div></div>`;
      continue;
    }
    h += `<div class="nw-row" data-mon="${k}">${im}<div class="nw-txt"><span class="nw-name"><b>${d.name.replace('（王）', '')}</b> ×${cnt[k]}<i class="nw-more">›</i></span>`
      + `<span><span class="mc-k">血量</span> <b>${fmtHp(hp)}</b>　${monStays(d) ? '<b>不會攻擊基地</b>　<span class="mc-k">速度</span> <b>不移動</b>' : `<span class="mc-k">攻擊</span> <b>${Math.round(atk * 10) / 10}</b>　<span class="mc-k">速度</span> <b>${monSpeedWord(spd)}</b>`}</span>` // 工單56 D1；工單59 C5
      + (d.boss && BOSS_QTE[d.ch || ch] ? `<span class="nw-sk">怎麼破解：${BOSS_QTE[d.ch || ch].say}</span>` : `<span class="nw-sk">技能：${monSkillLine(d)}</span>`) // 工單56 C6
      + `<span>${monElLine(wk, res)}</span></div></div>`; // 工單59 C5
  }
  h += '<div class="nw-hint">點一隻看完整怪物卡</div>';
  return h;
}
// 工單53 M3：技能一句話（完整的在怪物卡）
function monSkillLine(d) {
  const say = monSay(d).split(/[；。]/)[0];
  if (say) return say;
  if (d.boss) return (d.moves || '王招式').split(/[；。<]/)[0];
  if (d.ranged) return '遠程（站遠遠的打基地）';
  return '沒有';
}
function showNextWave() {
  hideTip();
  monCardOf = { m: null, type: null, wave: true };
  monCard.innerHTML = nextWaveHTML();
  monCard.style.left = ''; monCard.style.right = '8px';
  monCard.style.top = `${SAFE.t + BAL.monCardShopTop - 44}px`; // 工單59 A1：往下讓開瀏海
  monCard.style.maxHeight = `${STAGE_H - SAFE.t - (BAL.monCardShopTop - 44) - 8}px`; // 工單53 M3：怪多時彈窗不超出畫面（裡面可以捲）
  monCard.classList.remove('hidden');
}

/* ---------------- 畫背包 ---------------- */
let drag = null; // { it, offX, offY, px, py, moved, sx, sy }

// 工單15：後備背包（放著不上戰場）
// 工單41：改成 2 排 × 7 格、照形狀擺，放在主背包正上方（格子跟主背包一樣大）；沒開的直排照樣畫出來、上鎖
// 樣子跟主背包分得出來：虛線格、底色暗一點、左上角小標籤「暫存」＋小箱子；工單72 §九：道具不再變灰變暗、★小一點
const RES_GAP = 4; // 工單63 C4：暫存條（A172 外殼）跟主背包電路板中間的縫
// 工單63 C4：暫存區外殼換 A172 墨綠電路板（1518×409，透明底）；格子 2 排 × 7 放在圖上的格子區（x 258～1268、y 64～340）；
// 外殼寬＝主背包電路板寬（等比例，不變形），所以暫存格比主背包格小一點（RCELL）
const RES_ART = { w: 1518, h: 409, slot: [258, 64, 1268, 340], tag: [68, 22, 243, 72] }; // 工單72 §九 起外殼改程式畫，這組數字留著不用
let RCELL = 30; // 暫存區一格多大（畫布座標，跟著主背包格子算）
// 工單72 §九：暫存格改成跟主背包格一樣大（RCELL＝CELL）。A172 外殼要等比例放大才裝得下，會比背包寬，所以外殼改程式畫的墨綠電路板，
// 上面一條小字「暫存（不上戰場）」；寬＝主背包電路板寬（7×CELL＋邊），7 直排剛好放得下，不用捲動
const RES_FRAME = { pad: 3, tagH: 15, font: 11 };
function resGeo() {
  const bw = packSize().cols * CELL + PCB_PAD * 2, F = RES_FRAME, rc = CELL;
  const sx = 1, sy = 1, h = F.tagH + RES_ROWS * rc + F.pad * 2; // 外殼左上（跟主背包電路板左邊對齊）
  RCELL = rc;
  return { sx, sy, w: bw, h, rc, rx: sx + (bw - rc * RES_COLS) / 2, ry: sy + F.tagH + F.pad };
}
function resH() { const g = resGeo(); return g.sy + g.h + RES_GAP; } // 暫存區（含外殼）佔多高
// 工單53 B2：暫存區還沒解鎖（一格都沒開）＝整塊收起來，只留一條小字；空出來的高度給背包（排版那邊會等比例放大）
const RES_LOCK_H = 15; // 收起來時那條小字的高度（畫布座標）；工單63：20 → 15（格子放大後戰場高度不變）
function resLocked() { return resCols() === 0; }
// 工單73 二.1：375 寬小手機（畫面短邊 < 390）暫存區預設收起來，只留一條「暫存 N 件 ▼」，點了才展開（G.resOpen）；390 以上照舊
const RES_SMALL = 390;
function resSmall() { return Math.min(window.innerWidth || 9999, window.innerHeight || 9999) < RES_SMALL; }
function resFolded() { return !resLocked() && resSmall() && !(G && G.resOpen); }
function resBar() { return resLocked() || resFolded(); } // 只留一條小字（還沒開，或小手機收起來）
function resToggle(open) { G.resOpen = open; G.statCache = new Map(); if (typeof fitStage === 'function') fitStage(); renderUI(); }
function gridOrigin() {
  const top = resBar() ? RES_LOCK_H : resH();
  // 工單53 B1：靠左排（右邊／下面留給電路板延伸，填滿控制台金框）；工單63 C5：左邊、上面的空白縮小（格子放大）
  return { gx: PCB_PAD + 1, gy: top + PCB_PAD + 1 };
}
// rx, ry：暫存區第 (0,0) 格左上角
function resOrigin() { const g = resGeo(); return { rx: g.rx, ry: g.ry }; }
// 手指在暫存區哪一格（不在暫存區就 null）
function resShown() { return G.phase !== 'fight' && !resBar(); } // 工單52 B1：打仗時暫存區收起來（不畫、點不到）；工單53 B2：還沒解鎖也收起來
function resCellAt(p) {
  if (!resShown()) return null;
  const { rx, ry } = resOrigin();
  const x = Math.floor((p.x - rx) / RCELL), y = Math.floor((p.y - ry) / RCELL);
  return x >= 0 && y >= 0 && x < RES_COLS && y < RES_ROWS ? { x, y } : null;
}
// 拖到暫存區時，道具左上角落在哪一格
function resDropCell(px, py, offX, offY) { const { rx, ry } = resOrigin(), q = RCELL / CELL; return { x: Math.round((px - offX * q - rx) / RCELL), y: Math.round((py - offY * q - ry) / RCELL) }; } // 工單63：offX／offY 一律是主背包格子的比例
// 手指底下的道具（主背包或暫存區）
function itemAtPt(p) {
  const rc = resCellAt(p);
  if (rc) return resItemAt(rc.x, rc.y);
  const { gx, gy } = gridOrigin();
  return itemAt(Math.floor((p.x - gx) / CELL), Math.floor((p.y - gy) / CELL));
}
function drawResBox(c, x, y, s) { // 小箱子圖示（程式畫）
  c.save(); c.lineWidth = 1.3; c.strokeStyle = '#e8d6a0'; c.fillStyle = 'rgba(232,214,160,.25)';
  c.beginPath(); c.rect(x, y + s * 0.32, s, s * 0.68); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x - 1, y + s * 0.32); c.lineTo(x + s * 0.18, y); c.lineTo(x + s * 0.82, y); c.lineTo(x + s + 1, y + s * 0.32); c.stroke();
  c.beginPath(); c.moveTo(x + s * 0.35, y + s * 0.55); c.lineTo(x + s * 0.65, y + s * 0.55); c.stroke();
  c.restore();
}
function drawResTag(c) { // 左上角小標籤「暫存」＋小箱子（畫在道具上面，不被蓋住）
  const { rx, ry } = resOrigin();
  c.save(); c.font = '900 15px sans-serif'; c.textBaseline = 'middle';
  const tw = 26 + c.measureText('暫存').width + 9, th = 21, tx = rx + 4, ty = ry - RES_TAG - 5;
  roundRect(c, tx, ty, tw, th, 7); c.fillStyle = '#16233a'; c.fill(); c.strokeStyle = 'rgba(232,214,160,.85)'; c.lineWidth = 1.4; c.stroke();
  drawResBox(c, tx + 7, ty + 4, 13);
  c.fillStyle = '#f1e2b4'; c.fillText('暫存', tx + 26, ty + th / 2 + 0.5); c.restore();
}
// 工單52 A3：電路板外框。old＝暫存區：舊舊的墨綠／灰綠電路板（低飽和、不發光）；new＝主背包：黑底電路板、駭客青線微微發光
const PCB_PAD = 3; // 工單63 C5：5 → 3（格子放大）
// 工單53 B1：格子是正方形，等比例放大到寬或高先頂到控制台金框；另一邊空出來的地方，電路板延伸過去填滿（排版算好後設定）
let PCB_EXTRA_R = 0, PCB_EXTRA_B = 0;
function setPackExtra(r, b) {
  const { cols, rows } = packSize(), { gx, gy } = gridOrigin();
  r = Math.max(0, Math.min(r, PACK_W - (gx + cols * CELL + PCB_PAD) - 1)); b = Math.max(0, Math.min(b, PACK_H - (gy + rows * CELL + PCB_PAD) - 1));
  if (Math.abs(r - PCB_EXTRA_R) > 0.5 || Math.abs(b - PCB_EXTRA_B) > 0.5) { PCB_EXTRA_R = r; PCB_EXTRA_B = b; packBg.key = ''; }
}
const PCB_STYLE = {
  old: { bg: '#26332a', bg2: '#1d2921', edge: '#4d5e48', trace: 'rgba(138,158,118,.55)', pad: '#9a9a72', glow: 0 },
  new: { bg: '#05070a', bg2: '#0a1016', edge: '#1d5866', trace: 'rgba(74,240,255,.55)', pad: '#7ff6ff', glow: 6 },
};
function drawPcb(c, x, y, w, h, kind, seed) {
  const S = PCB_STYLE[kind];
  let r = seed || 7; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  c.save();
  roundRect(c, x, y, w, h, 8);
  const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, S.bg); g.addColorStop(1, S.bg2);
  c.fillStyle = g; c.fill();
  c.lineWidth = 2; c.strokeStyle = S.edge; c.stroke();
  c.clip();
  // 線路：沿著四邊和格子縫走的直角線，終點一顆焊點
  if (S.glow) { c.shadowColor = '#4AF0FF'; c.shadowBlur = S.glow; }
  c.strokeStyle = S.trace; c.lineWidth = 1.2; c.lineCap = 'round';
  const n = Math.round((w + h) / 26);
  for (let i = 0; i < n; i++) {
    const side = i % 4, t = rnd();
    let px, py, dx, dy;
    if (side === 0) { px = x + 8 + t * (w - 16); py = y + 2.5; dx = 0; dy = 1; }
    else if (side === 1) { px = x + 8 + t * (w - 16); py = y + h - 2.5; dx = 0; dy = -1; }
    else if (side === 2) { px = x + 2.5; py = y + 8 + t * (h - 16); dx = 1; dy = 0; }
    else { px = x + w - 2.5; py = y + 8 + t * (h - 16); dx = -1; dy = 0; }
    const a = 3 + rnd() * 6, b = 6 + rnd() * 18, turn = rnd() < 0.5 ? 1 : -1;
    const qx = px + dx * a, qy = py + dy * a, ex = qx + (dy ? turn * b : 0) + dx * b * 0.4, ey = qy + (dx ? turn * b : 0) + dy * b * 0.4;
    c.beginPath(); c.moveTo(px - dy * b * 0.6 * turn, py - dx * b * 0.6 * turn); c.lineTo(px, py); c.lineTo(qx, qy); c.lineTo(ex, ey); c.stroke();
    c.fillStyle = S.pad; c.beginPath(); c.arc(ex, ey, 1.7, 0, Math.PI * 2); c.fill();
  }
  c.shadowBlur = 0;
  // 角落的螺絲孔
  c.fillStyle = S.pad; c.globalAlpha = 0.55;
  for (const [cx, cy] of [[x + 4.5, y + 4.5], [x + w - 4.5, y + 4.5], [x + 4.5, y + h - 4.5], [x + w - 4.5, y + h - 4.5]]) { c.beginPath(); c.arc(cx, cy, 2, 0, Math.PI * 2); c.fill(); }
  c.restore();
}
function drawReserve(c, bgOnly) {
  if (!resShown()) return;
  const g = resGeo(), { rx, ry } = g, n = resCols(), S = RCELL, W = RES_COLS * S, H = RES_ROWS * S;
  if (!bgOnly) { // 底圖在快取裡：這裡只畫道具（變灰變暗＝放這裡不能用）
    for (const it of G.reserve || []) {
      if (drag && drag.moved && drag.it === it) continue;
      drawItem(c, it, rx + it.x * S, ry + it.y * S, S, { selected: G.selected === it.uid, flash: FXLIB.tierup.alpha(it.flash), tierK: 0.78 }); // 工單72 §九：不變灰變暗、★小一點
    }
    return;
  }
  // 工單72 §九：外殼＝程式畫墨綠電路板（舊的 A172 圖等比例放大會比背包寬），上面一條小字
  drawPcb(c, g.sx, g.sy, g.w, g.h, 'old', 11);
  { const F = RES_FRAME; c.save(); c.font = `900 ${F.font}px ${FONT_TITLE}`; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = '#e6eef7'; c.fillText('暫存', g.sx + 8, g.sy + F.tagH / 2 + 2);
    const tw = c.measureText('暫存').width; c.font = `700 ${F.font - 1.5}px ${FONT_TITLE}`; c.fillStyle = 'rgba(214,232,200,.7)'; c.fillText('（放這裡不上戰場）', g.sx + 8 + tw + 2, g.sy + F.tagH / 2 + 2.5);
    if (resSmall()) { c.font = `900 ${F.font}px ${FONT_TITLE}`; c.textAlign = 'right'; c.fillStyle = '#d6e8c8'; c.fillText('收起 ▲', g.sx + g.w - 8, g.sy + F.tagH / 2 + 2); } // 工單73 二.1：小手機展開後可以再收起
    c.restore(); }
  for (let y = 0; y < RES_ROWS; y++) for (let x = 0; x < RES_COLS; x++) {
    const px = rx + x * S, py = ry + y * S, open = x < n;
    roundRect(c, px + 1.5, py + 1.5, S - 3, S - 3, 4);
    c.fillStyle = open ? 'rgba(4,16,9,.55)' : 'rgba(2,8,5,.42)'; c.fill();
    c.save(); c.setLineDash([3, 2.5]); c.lineWidth = 1; c.strokeStyle = open ? 'rgba(196,230,170,.62)' : 'rgba(196,230,170,.3)'; c.stroke(); c.restore();
    if (!open) drawLock(c, px + S / 2, py + S / 2, S * 0.2, 0.5); // 鎖著：小鎖頭（比以前亮一點）
  }
}
// 把道具從背包或後備背包拿出來
function takeOut(it) { G.items = G.items.filter(i => i !== it); if (G.reserve) G.reserve = G.reserve.filter(o => o !== it); if (G.table) G.table = G.table.filter(o => o !== it); }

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

// 工單56：拿起或點一個道具時的提示（透明綠）
//  A1 相鄰：會吃到它效果（或給它效果）的相鄰道具輕輕閃
//  A3 合成：背包、暫存區、商店裡同名同階、可以合成的那件一閃一閃＋「合」字
//  A4 編譯邊：每條沒亮的編譯邊外面一個小箭頭（從這邊貼）；拿著同色遺物拖時，同色編譯邊一起閃、邊外可以貼的空格蓋透明綠
// 工單60 C1：相鄰／合成／可以貼的空格，一律改成沿著道具外框的柔綠光（裡面不填色），約 1.5 秒呼吸一次
const HINT = { green: '61,255,140', period: 1.5, inset: 2.5, glow: [[11, 0.10], [6, 0.2], [2.2, 0.85]], blur: 10, sp: 1, mergeSp: 1 };
function hintFocus() {
  if (G.phase === 'lost') return null;
  if (drag && drag.it) return { it: drag.it, moving: !!drag.moved, shop: drag.fromShop != null };
  const s = selectedItem();
  if (s) return { it: s, res: (G.reserve || []).includes(s) };
  if (G.phase === 'shop' && G.shopSel != null && G.shop[G.shopSel]) return { it: G.shop[G.shopSel], shop: true };
  return null;
}
function hintOutline(cells, ox, oy, S = CELL) { // 這組格子的外框線段（相鄰格之間的線不畫），往內縮一點、轉角接好
  const has = new Set(cells.map(([x, y]) => x + ',' + y)), H = (x, y) => has.has(x + ',' + y), I = HINT.inset, segs = [];
  for (const [x, y] of cells) {
    const L = ox + x * S, T = oy + y * S, R = L + S, B = T + S;
    if (!H(x, y - 1)) segs.push([L + (H(x - 1, y) ? 0 : I), T + I, R - (H(x + 1, y) ? 0 : I), T + I]);
    if (!H(x, y + 1)) segs.push([L + (H(x - 1, y) ? 0 : I), B - I, R - (H(x + 1, y) ? 0 : I), B - I]);
    if (!H(x - 1, y)) segs.push([L + I, T + (H(x, y - 1) ? 0 : I), L + I, B - (H(x, y + 1) ? 0 : I)]);
    if (!H(x + 1, y)) segs.push([R - I, T + (H(x, y - 1) ? 0 : I), R - I, B - (H(x, y + 1) ? 0 : I)]);
  }
  return segs;
}
function hintPulse() { return 0.5 + 0.5 * Math.sin(performance.now() / 1000 * Math.PI * 2 / HINT.period); }
function hintFill(c, cells, ox, oy, k, label, S = CELL) {
  const p = 0.55 + 0.45 * hintPulse(), segs = hintOutline(cells, ox, oy, S);
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); for (const [x1, y1, x2, y2] of segs) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
  for (const [w, a] of HINT.glow) { // 由寬到窄疊：外面淡、貼著外框最亮
    c.lineWidth = w; c.strokeStyle = `rgba(${HINT.green},${a * p})`;
    c.shadowColor = `rgba(${HINT.green},${0.8 * p})`; c.shadowBlur = w < 3 ? HINT.blur : 0; c.stroke();
  }
  if (label) { // 「合」：深色小圓底＋同一種綠光圈＋綠字
    const [lx, ly] = cells.reduce((m, q) => (q[1] < m[1] || (q[1] === m[1] && q[0] > m[0]) ? q : m), cells[0]); // 右上角那一格
    const cx = ox + (lx + 1) * S - S * 0.24, cy = oy + ly * S + S * 0.24, r = S * 0.2;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
    c.shadowBlur = 0; c.fillStyle = 'rgba(6,22,14,.82)'; c.fill();
    c.shadowColor = `rgba(${HINT.green},${p})`; c.shadowBlur = HINT.blur; c.lineWidth = 1.6; c.strokeStyle = `rgba(${HINT.green},${0.9 * p})`; c.stroke();
    c.shadowBlur = 0; c.font = `900 ${Math.round(r * 1.25)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = `rgb(${HINT.green})`; c.fillText(label, cx, cy + 1);
  }
  c.restore();
}
function drawPackHints(c, gx, gy) {
  // A4：沒亮的編譯邊外面一個小箭頭（主背包）
  // 工單60 C2：編譯邊外面的小三角形拿掉（邊本身會發光）
  const F = hintFocus();
  shopMergeHint(F);
  if (!F) return;
  const it = F.it, d = ITEMS[it.id], { rx, ry } = resOrigin();
  // A1 相鄰
  let cs = null;
  if (F.moving && !F.shop) { const tg = dropTarget(); if (!tg.merge && !resCellAt({ x: drag.px, y: drag.py })) cs = cellsOf(it, tg.x, tg.y); }
  else if (F.moving && F.shop && drag.px > -900) { const tg = dropTarget(); if (!tg.merge && !resCellAt({ x: drag.px, y: drag.py })) cs = cellsOf(it, tg.x, tg.y); }
  else if (!F.moving && !F.shop && !F.res) cs = cellsOf(it);
  if (cs) {
    const want = d.kind === 'buf' ? 'atk' : d.kind === 'atk' ? 'buf' : null;
    for (const o of G.items) {
      if (o === it || ITEMS[o.id].kind !== want) continue;
      const oc = cellsOf(o);
      if (oc.some(([x1, y1]) => cs.some(([x2, y2]) => Math.abs(x1 - x2) + Math.abs(y1 - y2) === 1))) hintFill(c, oc, gx, gy, HINT.sp);
    }
  }
  // A3 合成
  if (it.tier < maxTier()) {
    for (const o of G.items) if (o !== it && o.id === it.id && o.tier === it.tier) hintFill(c, cellsOf(o), gx, gy, HINT.mergeSp, '合');
    if (resShown()) for (const o of G.reserve || []) if (o && o !== it && o.id === it.id && o.tier === it.tier) hintFill(c, cellsOf(o), rx, ry, HINT.mergeSp, '合', RCELL);
  }
  // A4 拿著屬性遺物拖：同色編譯邊一起閃＋邊外可以貼的空格
  if (F.moving && d.kind === 'buf' && d.elemOf) {
    const now = performance.now() / 1000;
    for (const w of G.items) {
      if (!w.edge || w.edge.el !== d.elemOf) continue;
      const L = edgeLocal(w);
      if (!L) continue;
      c.save(); c.globalAlpha = 0.75 + 0.25 * Math.sin(now * 8.3); drawEdgeSeg(c, w, gx + w.x * CELL, gy + w.y * CELL, CELL, true); c.restore(); // 工單60 C2：拿著同色遺物＝邊變亮、閃（照試看頁）
      const [dx, dy] = EDGE_DIRS[L.dir], ex = w.x + L.x + dx, ey = w.y + L.y + dy, under = itemAt(ex, ey);
      if (isOpen(ex, ey) && (!under || under === it)) hintFill(c, [[ex, ey]], gx, gy, HINT.mergeSp);
    }
  }
}
// A3：商店卡片同名同階的加 class（閃＋「合」）
let shopHintKey = '';
function shopMergeHint(F) {
  const key = F && F.it.tier < maxTier() ? `${F.it.id}|${F.it.tier}|${F.shop && !F.moving ? G.shopSel : ''}` : '';
  if (key === shopHintKey) return;
  shopHintKey = key;
  for (let i = 0; i < 5; i++) {
    const card = $(`card${i}`), o = G.shop[i];
    const on = !!(key && o && i < G.slots && o.id === F.it.id && o.tier === F.it.tier && !(F.shop && !F.moving && i === G.shopSel) && !(drag && drag.fromShop === i));
    card.classList.toggle('merge-hint', on);
  }
}

let packFitKey = '';
function drawPack() {
  const c = pctx;
  const plk = `${CELL}`; // 工單35：背包大小變了（暫放區出現、格子變大小），重新放進控制台格子區
  if (plk !== packFitKey) { packFitKey = plk; if (window.PHK_LAYOUT) PHK_LAYOUT.apply(); }
  c.clearRect(0, 0, PACK_W, PACK_H);
  const { cols, rows } = packSize();
  const { gx, gy } = gridOrigin();
  // 工單15 卡頓：格子底圖（外框、空格、鎖格）不常變，畫一次存起來，之後每幀直接貼
  const k = Math.abs(c.getTransform().a) || 1;
  const bgKey = [cols, rows, CELL, k, G.open.join(','), G.phase === 'shop', G.lockSel ? G.lockSel.x + ':' + G.lockSel.y : '', resCols(), resShown(), resFolded(), resFolded() ? (G.reserve || []).length : '', PCB_EXTRA_R, PCB_EXTRA_B, [...packOccupied()].sort().join(';')].join('|'); // 工單63：有道具的格子通電（底圖跟著重畫）
  if (packBg.key !== bgKey) {
    const cv = packBg.cv || document.createElement('canvas');
    cv.width = Math.round(PACK_W * k); cv.height = Math.round(PACK_H * k);
    const cc = cv.getContext('2d'); cc.setTransform(k, 0, 0, k, 0, 0); cc.clearRect(0, 0, PACK_W, PACK_H);
    drawPackGrid(cc, cols, rows, gx, gy);
    drawReserve(cc, true);
    packBg.key = bgKey; packBg.cv = cv;
  }
  if (PERF.packLayer && packBgCv) { // 工單69 效能：底圖貼在下面那張，只有變了才貼（不用每格把整張大圖再畫一次）
    const want = `${packBg.key}|${packCanvas.width}x${packCanvas.height}|${packCanvas.style.width}`;
    if (packBgShown !== want) {
      packBgShown = want;
      packBgCv.width = packCanvas.width; packBgCv.height = packCanvas.height;
      packBgCv.style.width = packCanvas.style.width; packBgCv.style.height = packCanvas.style.height;
      const g = packBgCv.getContext('2d'); g.clearRect(0, 0, packBgCv.width, packBgCv.height); g.drawImage(packBg.cv, 0, 0);
    }
  } else { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(packBg.cv, 0, 0); c.restore(); }
  drawPackRest(c, cols, rows, gx, gy);
  drawPackLinks(c);
}
// 工單34：召喚物的訊號線在背包這邊接上（同一條線，從格子往上連到戰場上的召喚物）＋格子淡淡亮一圈
function drawPackLinks(c) {
  const S = FXLIB.summon;
  if (!S || !G.linkPts || !G.linkPts.length || G.phase !== 'fight') return;
  const fr = fieldCanvas.getBoundingClientRect(), pr = packCanvas.getBoundingClientRect();
  if (!fr.width || !pr.width) return;
  const kf = fr.width / FIELD_W, kp = PACK_W / pr.width, lite = fxLite();
  for (const L of G.linkPts) {
    const tx = (fr.left + L.x * kf - pr.left) * kp, ty = (fr.top + L.y * kf - pr.top) * kp;
    S.drawLink(c, L.cp.lx, L.cp.ly, tx, ty, L.col, G.time, lite);
    c.save(); c.globalAlpha = (lite ? 0.25 : 0.2 + 0.15 * Math.sin(G.time * 4)); c.fillStyle = L.col || S.P.link.col;
    c.beginPath(); c.arc(L.cp.lx, L.cp.ly, CELL * 0.22, 0, Math.PI * 2); c.fill(); c.restore();
  }
}
const packBg = { key: '', cv: null };
const packBgCv = document.getElementById('packBgCv');
let packBgShown = '';
// 工單63 C1～C3：主背包＝主機板，每一格是一顆晶片（全部程式畫）：深藍底、細框、上緣淡淡金屬反光、左上小圓點、中間淡淡「MIT」＋一條短線、
// 四邊各 6 隻細腳（小焊墊＋金屬腳＋一條亮線）；格子之間細細的電路線。有道具＝通電：周圍的線、旁邊晶片朝它那邊的腳亮青色發光；
// 旁邊的空格框也微微亮；鎖著的格子＝暗晶片＋小鎖頭（比以前亮一點，但還是比能用的暗）
const CHIP = {
  body: 0.2,          // 晶片本體離格子邊多遠（×格子）
  pinN: 6, pinLen: 0.1, pinW: 0.032,
  bg: ['#17243a', '#0e1828'], edge: '#30476a', hi: 'rgba(170,200,240,.28)',
  pin: '#53657e', pad: '#7d8fa8', pinHi: 'rgba(255,255,255,.35)',
  mit: 'rgba(150,175,210,.3)',
  trace: 'rgba(74,170,210,.2)', lit: '#4af0ff', litGlow: 7,
  lockBg: ['#0b1220', '#080d17'], lockEdge: '#1d2a40', lockPin: '#2c3749', lockA: 0.5,
};
function drawChip(c, px, py, S, st) {
  // st：{ lock, near（旁邊有道具：框微亮）, lit: [上,右,下,左]（朝那邊的腳通電） }
  const C = CHIP, b = S * C.body, x0 = px + b, y0 = py + b, w = S - 2 * b, L = S * C.pinLen, pw = Math.max(1, S * C.pinW);
  const pins = (side, on) => {
    for (let i = 0; i < C.pinN; i++) {
      const t = (i + 0.5) / C.pinN;
      let ax, ay, dx, dy;
      if (side === 0) { ax = x0 + w * t; ay = y0; dx = 0; dy = -1; }
      else if (side === 1) { ax = x0 + w; ay = y0 + w * t; dx = 1; dy = 0; }
      else if (side === 2) { ax = x0 + w * t; ay = y0 + w; dx = 0; dy = 1; }
      else { ax = x0; ay = y0 + w * t; dx = -1; dy = 0; }
      const ex = ax + dx * L, ey = ay + dy * L;
      c.strokeStyle = on ? C.lit : st.lock ? C.lockPin : C.pin; c.lineWidth = pw;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(ex, ey); c.stroke();
      c.fillStyle = on ? '#b8fbff' : st.lock ? C.lockPin : C.pad; // 小焊墊
      c.fillRect(ex - (dy ? pw * 0.85 : (dx > 0 ? 0 : pw * 1.4)), ey - (dx ? pw * 0.85 : (dy > 0 ? 0 : pw * 1.4)), dy ? pw * 1.7 : pw * 1.4, dx ? pw * 1.7 : pw * 1.4);
      if (!st.lock) { c.strokeStyle = on ? 'rgba(255,255,255,.75)' : C.pinHi; c.lineWidth = Math.max(0.5, pw * 0.35); c.beginPath(); c.moveTo(ax + dy * pw * 0.25, ay + dx * pw * 0.25); c.lineTo(ex + dy * pw * 0.25, ey + dx * pw * 0.25); c.stroke(); }
    }
  };
  const lit = st.lit || [0, 0, 0, 0];
  c.save();
  for (let sd = 0; sd < 4; sd++) if (!lit[sd]) pins(sd, false);
  if (lit.some(Boolean)) { c.shadowColor = C.lit; c.shadowBlur = C.litGlow; for (let sd = 0; sd < 4; sd++) if (lit[sd]) pins(sd, true); c.shadowBlur = 0; }
  // 本體
  roundRect(c, x0, y0, w, w, S * 0.06);
  const g = c.createLinearGradient(x0, y0, x0, y0 + w), bg = st.lock ? C.lockBg : C.bg;
  g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); c.fillStyle = g; c.fill();
  c.lineWidth = st.near ? 1.4 : 1; c.strokeStyle = st.near ? 'rgba(74,240,255,.55)' : st.lock ? C.lockEdge : C.edge;
  if (st.near) { c.shadowColor = C.lit; c.shadowBlur = 4; }
  c.stroke(); c.shadowBlur = 0;
  if (!st.lock) {
    c.strokeStyle = C.hi; c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + S * 0.06, y0 + 1.2); c.lineTo(x0 + w - S * 0.06, y0 + 1.2); c.stroke(); // 上緣金屬反光
    c.fillStyle = 'rgba(120,145,180,.55)'; c.beginPath(); c.arc(x0 + w * 0.17, y0 + w * 0.17, Math.max(0.9, S * 0.022), 0, Math.PI * 2); c.fill(); // 左上小圓點
    c.font = `800 ${Math.max(5, S * 0.13)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = C.mit;
    c.fillText('MIT', x0 + w / 2, y0 + w * 0.46);
    c.fillStyle = 'rgba(150,175,210,.22)'; c.fillRect(x0 + w * 0.32, y0 + w * 0.66, w * 0.36, Math.max(0.8, S * 0.018)); // 短線
  }
  c.restore();
}
function packOccupied() { // 主背包哪幾格有道具（拿在手上拖的不算）
  const occ = new Set();
  for (const it of G.items) { if (drag && drag.moved && drag.it === it) continue; for (const [x, y] of cellsOf(it)) occ.add(x + ',' + y); }
  return occ;
}
function drawPackGrid(c, cols, rows, gx, gy) {
  drawPcb(c, gx - PCB_PAD, gy - PCB_PAD, cols * CELL + PCB_PAD * 2 + PCB_EXTRA_R, rows * CELL + PCB_PAD * 2 + PCB_EXTRA_B, 'new', 5);
  if (resLocked() && G.phase !== 'fight') { // 工單53 B2：暫存區還沒開：只留一條小字
    c.save(); c.font = '800 12.5px sans-serif'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(232,214,160,.85)';
    c.fillText('▸ 暫存區：點天賦「備用背包」開啟', gx, gy - PCB_PAD - RES_LOCK_H / 2); c.restore();
  } else if (resFolded() && G.phase !== 'fight') { // 工單73 二.1：小手機收起來：「暫存 N 件 ▼」點了展開
    c.save(); c.font = '800 12.5px sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#d6e8c8';
    c.fillText(`暫存 ${(G.reserve || []).length} 件 ▼`, gx, gy - PCB_PAD - RES_LOCK_H / 2); c.restore();
  } // 工單52 A3：主背包黑底電路板、青色線路微微發光
  const occ = packOccupied(), O = (x, y) => occ.has(x + ',' + y), inG = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
  // 格子之間的電路線（相鄰兩顆晶片對著的腳連起來）；有一邊有道具＝通電，亮青色
  const b = CELL * CHIP.body, tip = b - CELL * CHIP.pinLen;
  c.save(); c.lineCap = 'round';
  for (const lit of [false, true]) {
    if (lit) { c.shadowColor = CHIP.lit; c.shadowBlur = CHIP.litGlow; c.strokeStyle = 'rgba(74,240,255,.85)'; c.lineWidth = 1.3; }
    else { c.strokeStyle = CHIP.trace; c.lineWidth = 1; }
    c.beginPath();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const x2 = x + dx, y2 = y + dy;
        if (!inG(x2, y2)) continue;
        const on = (O(x, y) || O(x2, y2)) && isOpen(x, y) && isOpen(x2, y2);
        if (on !== lit) continue;
        for (const t of [1.5 / 6, 4.5 / 6]) {
          if (dx) { const yy = gy + y * CELL + b + (CELL - 2 * b) * t, xa = gx + (x + 1) * CELL - tip; c.moveTo(xa, yy); c.lineTo(xa + tip * 2, yy); }
          else { const xx = gx + x * CELL + b + (CELL - 2 * b) * t, ya = gy + (y + 1) * CELL - tip; c.moveTo(xx, ya); c.lineTo(xx, ya + tip * 2); }
        }
      }
    }
    c.stroke();
  }
  c.restore();
  // 格子：開了的是晶片；鎖著的畫暗晶片＋小鎖頭，能解鎖的（貼著已開格子）標價錢
  const price = unlockCost();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = gx + x * CELL, py = gy + y * CELL;
    if (isOpen(x, y)) {
      if (O(x, y)) { drawChip(c, px, py, CELL, { lit: [1, 1, 1, 1] }); continue; } // 道具會蓋在上面，露出來的腳亮
      const nb = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => O(x + dx, y + dy) ? 1 : 0);
      drawChip(c, px, py, CELL, { near: nb.some(Boolean), lit: nb });
      continue;
    }
    const can = G.phase === 'shop' && canUnlock(x, y);
    const sel = G.lockSel && G.lockSel.x === x && G.lockSel.y === y;
    drawChip(c, px, py, CELL, { lock: true });
    if (can) { roundRect(c, px + 2, py + 2, CELL - 4, CELL - 4, 7); c.strokeStyle = sel ? '#ffd34d' : 'rgba(255,211,77,.5)'; c.lineWidth = sel ? 2.5 : 1.5; c.setLineDash(sel ? [] : [4, 3]); c.stroke(); c.setLineDash([]); }
    drawLock(c, px + CELL / 2, py + CELL / 2 - (can ? 5 : 0), CELL * 0.17, sel ? 0.95 : can ? 0.8 : CHIP.lockA);
    if (can) {
      c.font = `800 ${Math.round(CELL * 0.27)}px sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const icS = CELL * 0.26, pw = c.measureText(String(price)).width, tx = px + CELL / 2 + icS / 2; // 工單56 B6：數字前面放算力圖示
      { const gi = artImg('A102'); // 工單58：商店價錢的算力圖示改 A102
      if (gi) c.drawImage(gi, tx - pw / 2 - icS - 1, py + CELL * 0.8 - icS / 2, icS, icS); }
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(price, tx, py + CELL * 0.8);
      c.fillStyle = G.gold >= price ? '#ffd34d' : '#ff6b6b';
      c.fillText(price, tx, py + CELL * 0.8);
    }
  }
}
// 工單63 C2：道具放進背包那一下：電流沿著格子之間的線跑進去（約 0.22 秒），然後道具外框亮一下青光（到 0.45 秒）
const POWER_FX = { run: 0.22, end: 0.45, dot: 0.07 };
const powerFx = { g: null, prev: null, list: [] };
function powerTrack() {
  if (powerFx.g !== G) { powerFx.g = G; powerFx.prev = null; powerFx.list = []; }
  if (drag && drag.moved) return;
  const now = performance.now() / 1000, cur = new Map(G.items.map(i => [i.uid, `${i.x},${i.y},${i.rot}`]));
  if (powerFx.prev) for (const it of G.items) if (powerFx.prev.get(it.uid) !== cur.get(it.uid)) { powerFx.list = powerFx.list.filter(f => f.it !== it); powerFx.list.push({ it, t0: now }); }
  powerFx.prev = cur;
}
function drawPowerFx(c, cols, rows, gx, gy) {
  powerTrack();
  if (!powerFx.list.length) return;
  const now = performance.now() / 1000, P = POWER_FX, b = CELL * CHIP.body;
  powerFx.list = powerFx.list.filter(f => now - f.t0 < P.end && G.items.includes(f.it));
  c.save(); c.lineCap = 'round';
  for (const f of powerFx.list) {
    const a = now - f.t0, cs = cellsOf(f.it), has = new Set(cs.map(([x, y]) => x + ',' + y));
    if (a < P.run) { // 電流：從旁邊的格子沿線跑進來
      const k = a / P.run, d = (1 - k) * CELL * 0.95;
      c.shadowColor = CHIP.lit; c.shadowBlur = 8;
      for (const [x, y] of cs) for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (has.has(nx + ',' + ny) || nx < 0 || ny < 0 || nx >= cols || ny >= rows || !isOpen(nx, ny)) continue;
        for (const t of [1.5 / 6, 4.5 / 6]) {
          // 格子邊上的進入點（照那兩條線的位置），電流從外面 d 遠的地方往裡跑
          const ex = gx + (dx > 0 ? (x + 1) * CELL : dx < 0 ? x * CELL : x * CELL + b + (CELL - 2 * b) * t);
          const ey = gy + (dy > 0 ? (y + 1) * CELL : dy < 0 ? y * CELL : y * CELL + b + (CELL - 2 * b) * t);
          const sx = ex + dx * d, sy = ey + dy * d, tl = CELL * 0.22;
          const gr = c.createLinearGradient(sx + dx * tl, sy + dy * tl, sx, sy); gr.addColorStop(0, 'rgba(74,240,255,0)'); gr.addColorStop(1, 'rgba(200,255,255,.95)');
          c.strokeStyle = gr; c.lineWidth = 2; c.beginPath(); c.moveTo(sx + dx * tl, sy + dy * tl); c.lineTo(sx, sy); c.stroke();
          c.fillStyle = '#e8ffff'; c.beginPath(); c.arc(sx, sy, CELL * P.dot * 0.5, 0, Math.PI * 2); c.fill();
        }
      }
      c.shadowBlur = 0;
    } else { // 亮起來：道具外框青光，慢慢退
      const k = 1 - (a - P.run) / (P.end - P.run), segs = hintOutline(cs, gx, gy);
      c.beginPath(); for (const [x1, y1, x2, y2] of segs) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
      c.shadowColor = CHIP.lit; c.shadowBlur = 14 * k;
      c.strokeStyle = `rgba(74,240,255,${0.35 * k})`; c.lineWidth = 7; c.stroke();
      c.strokeStyle = `rgba(210,255,255,${0.95 * k})`; c.lineWidth = 2.2; c.stroke();
      c.shadowBlur = 0;
    }
  }
  c.restore();
}
function drawPackRest(c, cols, rows, gx, gy) {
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
      // 工單52 A1：影子先顯示轉好後的樣子（放得下＝亮綠、放不下＝紅）
      const rc = resCellAt({ x: drag.px, y: drag.py });
      const onRes = !!rc, t = onRes ? resDropCell(drag.px, drag.py, drag.offX, drag.offY) : tgt;
      const plan = autoFit(drag.it, t, onRes ? resCanPlace : canPlace);
      drag.plan = plan ? { rot: plan.rot } : null;
      const cells = plan ? rotCells(ITEMS[drag.it.id].cells, plan.rot).map(([a, b]) => [plan.x + a, plan.y + b]) : cellsOf(drag.it, t.x, t.y);
      const { rx, ry } = resOrigin(), ox = onRes ? rx : gx, oy = onRes ? ry : gy, mx = onRes ? RES_COLS : cols, my = onRes ? RES_ROWS : rows, S = onRes ? RCELL : CELL;
      c.save();
      c.fillStyle = plan ? 'rgba(61,255,140,.42)' : 'rgba(255,77,106,.32)';
      if (plan) { c.shadowColor = '#3dff8c'; c.shadowBlur = 10; }
      for (const [x, y] of cells) {
        if (x < 0 || y < 0 || x >= mx || y >= my) continue;
        c.fillRect(ox + x * S + 2, oy + y * S + 2, S - 4, S - 4);
      }
      c.restore();
    }
  }
  // 道具
  const lk = drag && drag.moved ? [] : links();
  const linked = new Set();
  for (const [b, a] of lk) { linked.add(a.uid); linked.add(b.uid); }
  const si = drag && drag.moved ? { prim: {}, lit: {} } : syncInfo(); // 工單24：主屬性小圓點拿掉了，只剩編譯邊亮不亮
  // 工單18：拖著遺物時，算出放在那裡會影響哪幾件武器
  let hotSet = null, hotCol = null;
  if (false && drag && drag.moved && ITEMS[drag.it.id].kind === 'buf') { // 工單56 A1：改成 drawPackHints 的透明綠（不分屬性色）
    const tg = dropTarget(), d0 = ITEMS[drag.it.id];
    const cs = drag.it.cells.map(([a, b]) => [tg.x + a, tg.y + b]);
    hotCol = d0.elemOf ? paleElem(d0.elemOf, 1, 0.2) : '#ffe680';
    hotSet = new Set(G.items.filter(o => o !== drag.it && ITEMS[o.id].kind === 'atk' && cellsOf(o).some(([x1, y1]) => cs.some(([x2, y2]) => Math.abs(x1 - x2) + Math.abs(y1 - y2) === 1))).map(o => o.uid));
  }
  for (const it of G.items) {
    if (drag && drag.moved && drag.it === it) continue;
    const rf = G.relicFx && G.relicFx.get(it.uid);
    const rfl = rf && rf.t > 0 ? rf.t / 0.5 : 0; // 遺物發揮作用：閃一下光
    const cdp = towerCdP(it), cbox = cdp != null ? towerCdBox(it, gx, gy) : null, tcol = cbox ? wColor(it) : null;
    const shapeClip = () => { c.save(); shapePath(c, it.cells, gx + it.x * CELL, gy + it.y * CELL, CELL, 0, 10); c.clip(); }; // 工單61 F5：格子上的特效照道具實際形狀（L 形不畫到空的那格）
    if (cbox) { shapeClip(); FXLIB.cooldown.drawCharge(c, cbox, cdp, tcol); c.restore(); } // 工單26：蓄力光（冷卻最後 25%）
    drawItem(c, it, gx + it.x * CELL, gy + it.y * CELL, CELL, {
      artK: cbox ? FXLIB.cooldown.artK(cdp, it.popT) : 1, // 蓄力時圖縮一點、開火彈大一下
      selected: G.selected === it.uid,
      flash: Math.max(FXLIB.tierup.alpha(it.flash), rfl * 0.55),
      edgeLit: !!si.lit[it.uid], // 工單22：編譯邊亮
      hot: hotSet && hotSet.has(it.uid) ? hotCol : null,  // 拖著遺物經過：會被影響的武器格子裡面亮（工單24）
    });
    if (cbox) { // 工單26：冷卻（灰轉彩等）＋開火時格子閃亮
      const clip = g => shapePath(g, it.cells, gx + it.x * CELL, gy + it.y * CELL, CELL, 3, 10);
      const sk = cdSkin(), CQ = FXLIB.cooldown.P, ak = FXLIB.cooldown.artK(cdp, it.popT); // 工單69：灰轉彩貼預先灰好的圖（蓄力縮放時照舊）
      FXLIB.cooldown.draw(c, sk, cbox, cdp, tcol, G.time, clip, CQ, sk === 'gray' && ak === 1 && typeof itemGray === 'function' ? itemGray(c, it, gx + it.x * CELL, gy + it.y * CELL, CELL, !!si.lit[it.uid], CQ.gray) : null);
      FXLIB.cooldown.drawPop(c, cbox, it.popT, tcol, clip);
    }
    if (G.phase === 'fight') { shapeClip(); fxPackDebuff(c, it, gx + it.x * CELL, gy + it.y * CELL, it.w * CELL, it.h * CELL, G.time); c.restore(); } // 工單17 沙暴、毒霧
  }
  // 合成升階特效（畫在道具上面）
  if (G.mergeFx) for (const e of G.mergeFx) {
    const it = G.items.find(i => i.uid === e.uid);
    if (it) { c.save(); if (it.cells.length < it.w * it.h) { shapePath(c, it.cells, gx + it.x * CELL, gy + it.y * CELL, CELL, -10, 14); c.clip(); } fxDrawMerge(c, Object.assign({ x: gx + it.x * CELL, y: gy + it.y * CELL, w: it.w * CELL, h: it.h * CELL, el: itemFxElem(it) }, e)); c.restore(); } // 工單61 F5：非方形的照形狀（外面留一點給光）
  }
  // 加成線（遺物 → 武器）：細細的半透明黃線，光點沿著線慢慢流向被加成的武器；遺物發揮作用時線亮一下
  for (const [b, a] of lk) {
    // 找出貼在一起的那一對格子
    let pair = null;
    for (const [x1, y1] of cellsOf(b)) {
      for (const [x2, y2] of cellsOf(a)) if (Math.abs(x1 - x2) + Math.abs(y1 - y2) === 1) { pair = [x1, y1, x2, y2]; break; }
      if (pair) break;
    }
    const [x1, y1, x2, y2] = pair;
    const bx = gx + (x1 + 0.5) * CELL, by = gy + (y1 + 0.5) * CELL;
    const ax = gx + (x2 + 0.5) * CELL, ay = gy + (y2 + 0.5) * CELL;
    const sx = bx + (ax - bx) * 0.2, sy = by + (ay - by) * 0.2;
    const ex = bx + (ax - bx) * 0.8, ey = by + (ay - by) * 0.8;
    const rf = G.relicFx && G.relicFx.get(b.uid);
    const lit = rf && rf.t > 0 ? rf.t / 0.5 : 0;
    c.save();
    c.lineCap = 'round';
    if (lit > 0) { c.shadowColor = '#ffd34d'; c.shadowBlur = 12 * lit; }
    c.strokeStyle = `rgba(255,220,90,${0.38 + 0.55 * lit})`;
    c.lineWidth = 3 + 2 * lit;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
    c.shadowBlur = 0;
    // 光點：慢慢流向武器（兩顆，錯開）
    for (let k = 0; k < 2; k++) {
      const f = ((G.time * 0.55 + k * 0.5 + (b.uid % 7) * 0.13) % 1);
      const al = Math.sin(f * Math.PI);
      c.fillStyle = `rgba(255,250,220,${0.35 + 0.6 * al})`;
      c.beginPath(); c.arc(sx + (ex - sx) * f, sy + (ey - sy) * f, 2 + 1.2 * al, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  drawPowerFx(c, cols, rows, gx, gy); // 工單63 C2：放進去那一下通電
  drawPackHints(c, gx, gy); // 工單56 A1／A3／A4
  drawPackBossFx(c, gx, gy, CELL); // 工單20：共鳴光框、被停掉的道具、托特鎖定框、阿波菲斯交叉箭頭
  drawReserve(c);
  // 拖曳中的道具
  if (drag && drag.moved) {
    const pr = drag.plan && drag.plan.rot !== drag.it.rot ? drag.plan.rot : null;
    if (pr == null) drawItem(c, drag.it, drag.px - drag.offX, drag.py - drag.offY, CELL, { alpha: 0.85, glow: '#fff' });
    else { // 工單52 A1：會自動轉 → 拿在手上的也先畫成轉好的樣子（以手指為中心）
      const tmp = Object.assign({}, drag.it); setRot(tmp, pr);
      drawItem(c, tmp, drag.px - tmp.w * CELL / 2, drag.py - tmp.h * CELL / 2, CELL, { alpha: 0.85, glow: '#fff' });
    }
  }
}

function packLocal(ev) {
  const r = packCanvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (PACK_W / r.width), y: (ev.clientY - r.top) * (PACK_H / r.height) };
}

// 工單52 A1：拖曳自動轉方向。放下時原方向放不下、轉一下放得下 → 自動轉好放進去
// 找「跟影子原本蓋到的格子重疊最多、離原位置最近」的轉法（至少要蓋到一格影子，才算放在手指那裡）。canFn 換成 resCanPlace 就是暫存區
function autoFit(it, tgt, canFn = canPlace) {
  if (!tgt || tgt.merge) return null;
  if (canFn(tgt.x, tgt.y, it.cells, it.uid)) return { x: tgt.x, y: tgt.y, rot: it.rot };
  const foot = new Set(it.cells.map(([a, b]) => `${tgt.x + a},${tgt.y + b}`));
  const ccx = tgt.x + it.w / 2, ccy = tgt.y + it.h / 2;
  const seen = new Set([cellsKey(it.cells)]);
  let best = null;
  for (let r = 1; r < 4; r++) {
    const rot = (it.rot + r) % 4, nc = rotCells(ITEMS[it.id].cells, rot), k = cellsKey(nc);
    if (seen.has(k)) continue;
    seen.add(k);
    const w = Math.max(...nc.map(p => p[0])) + 1, h = Math.max(...nc.map(p => p[1])) + 1;
    for (let y = tgt.y - 4; y <= tgt.y + 4; y++) for (let x = tgt.x - 4; x <= tgt.x + 4; x++) {
      let ov = 0;
      for (const [a, b] of nc) if (foot.has(`${x + a},${y + b}`)) ov++;
      if (!ov || !canFn(x, y, nc, it.uid)) continue;
      const score = -ov * 10 + Math.hypot(x + w / 2 - ccx, y + h / 2 - ccy) + r * 0.01;
      if (!best || score < best.score) best = { x, y, rot, score };
    }
  }
  return best;
}
// 舊名字留著（PHK 測試用）：轉了才放得下的放法
function fitRotated(it, tgt) { const p = autoFit(it, tgt); return p && p.rot !== it.rot ? p : null; }
// 工單29：背包對調。放下的位置只被「一件」擋住 → 把那件搬到拖過來那件的舊位置（可以自動轉向），放得下就兩件對調
// fromRes：從後備背包拿回來的，被擋住的那件換進後備背包。成功回傳 true（已經換好）；不行回傳 false（什麼都沒動）
function swapBlocker(it, tgt, fromRes) {
  const cells = it.cells.map(([a, b]) => [tgt.x + a, tgt.y + b]);
  if (cells.some(([x, y]) => !inGrid(x, y) || !isOpen(x, y))) return false;
  const blk = new Set();
  for (const [x, y] of cells) { const o = itemAt(x, y); if (o && o !== it) blk.add(o); }
  if (blk.size !== 1) return false; // 擋住超過一件（或其實沒擋）：不對調
  const B = [...blk][0];
  const keep = G.items.slice(), old = { x: it.x, y: it.y };
  G.items = G.items.filter(o => o !== B);
  if (!canPlace(tgt.x, tgt.y, it.cells, it.uid)) { G.items = keep; return false; }
  if (fromRes) {
    const isAtk = o => ITEMS[o.id].kind === 'atk';
    if (isAtk(it) && !isAtk(B) && weaponCount() - (G.items.includes(it) ? 1 : 0) >= weaponCap()) { G.items = keep; return false; }
    const keepRes = G.reserve.slice(), oldR = { x: it.x, y: it.y };
    G.reserve = G.reserve.filter(o => o !== it);
    const sp = resSpot(B, oldR); // 工單41：被擋的那件照形狀放進暫存區（盡量放在拖出來那件的舊位置）
    if (!sp) { G.reserve = keepRes; G.items = keep; return false; }
    if (sp.rot !== B.rot) setRot(B, sp.rot);
    B.x = sp.x; B.y = sp.y; G.reserve.push(B);
    it.x = tgt.x; it.y = tgt.y; G.items.push(it);
    return true;
  }
  // 背包裡對調：拖過來那件先放到新位置，再找被擋的那件放進舊位置（盡量蓋在舊位置上，可以轉）
  it.x = tgt.x; it.y = tgt.y;
  const oldSet = new Set(cellsOf({ x: old.x, y: old.y, cells: it.cells }).map(([a, b]) => cellKey(a, b)));
  let best = null;
  for (let r = 0; r < 4; r++) {
    const rot = (B.rot + r) % 4, nc = rotCells(ITEMS[B.id].cells, rot);
    for (let y = old.y - 3; y <= old.y + 3; y++) for (let x = old.x - 3; x <= old.x + 3; x++) {
      const inOld = nc.filter(([a, b]) => oldSet.has(cellKey(x + a, y + b))).length;
      if (!inOld || !canPlace(x, y, nc, B.uid)) continue;
      const score = (nc.length - inOld) * 10 + Math.abs(x - old.x) + Math.abs(y - old.y) + r * 0.1;
      if (!best || score < best.score) best = { x, y, rot, score };
    }
  }
  if (!best) { it.x = old.x; it.y = old.y; G.items = keep; return false; }
  if (best.rot !== B.rot) setRot(B, best.rot);
  B.x = best.x; B.y = best.y; B.flash = 0.6; G.items.push(B);
  return true;
}
// 工單70 #7：同形狀（含轉向）直接對調：A 拿 B 的位置和方向，B 拿 A 的舊位置和方向（例：橫的 1 階法老詛咒拖到直的 4 階上）
function shapeRotFor(it, cells) { const k = cellsKey(cells); for (let r = 0; r < 4; r++) if (cellsKey(rotCells(ITEMS[it.id].cells, r)) === k) return r; return -1; }
function swapSameShape(A, B, fromRes) {
  const ra = shapeRotFor(A, B.cells), rb = shapeRotFor(B, A.cells);
  if (ra < 0 || rb < 0) return false;
  const a0 = { x: A.x, y: A.y, rot: A.rot }, b0 = { x: B.x, y: B.y, rot: B.rot };
  if (fromRes) { // 暫存區那件換進背包、背包那件換進暫存區（同一個位置、同一個方向）
    const isAtk = o => ITEMS[o.id].kind === 'atk';
    if (isAtk(A) && !isAtk(B) && weaponCount() >= weaponCap()) return false;
    G.reserve = G.reserve.filter(o => o !== A); G.items = G.items.filter(o => o !== B);
    setRot(A, ra); A.x = b0.x; A.y = b0.y; setRot(B, rb); B.x = a0.x; B.y = a0.y;
    G.items.push(A); G.reserve.push(B);
  } else { setRot(A, ra); A.x = b0.x; A.y = b0.y; setRot(B, rb); B.x = a0.x; B.y = a0.y; }
  B.flash = 0.6; A.flash = 0.6;
  return true;
}
// 工單17：整理背包——把東西緊緊排好、空出整塊位置；整理前的樣子記住，可以「復原」一次
function packLayoutKey() { return G.items.map(i => `${i.uid}@${i.x},${i.y},${i.rot}`).sort().join('|'); }
function tryPack(order) {
  const cols = PACK_COLS, rows = SETTINGS.rows;
  const saved = G.items.map(i => ({ it: i, x: i.x, y: i.y, rot: i.rot }));
  const placed = [];
  const keep = G.items;
  G.items = [];
  let ok = true;
  for (const it of order) {
    let spot = null;
    const seen = new Set();
    for (let y = 0; y < rows && !spot; y++) for (let x = 0; x < cols && !spot; x++) {
      for (let r = 0; r < 4; r++) {
        const rot = (it.rot + r) % 4, nc = rotCells(ITEMS[it.id].cells, rot), k = cellsKey(nc) + x + ',' + y;
        if (seen.has(k)) continue; seen.add(k);
        if (canPlace(x, y, nc)) { spot = { x, y, rot }; break; }
      }
    }
    if (!spot) { ok = false; break; }
    setRot(it, spot.rot); it.x = spot.x; it.y = spot.y; G.items.push(it);
    placed.push({ uid: it.uid, x: it.x, y: it.y, rot: it.rot });
  }
  G.items = keep;
  for (const s of saved) { setRot(s.it, s.rot); s.it.x = s.x; s.it.y = s.y; }
  return ok ? placed : null;
}
// 空出來最大的一整塊長方形有幾格（越大越好）
function biggestHole(placed) {
  const cols = PACK_COLS, rows = SETTINGS.rows;
  const used = new Set();
  for (const p of placed) { const it = G.items.find(i => i.uid === p.uid); for (const [a, b] of rotCells(ITEMS[it.id].cells, p.rot)) used.add(cellKey(p.x + a, p.y + b)); }
  const free = (x, y) => inGrid(x, y) && isOpen(x, y) && !used.has(cellKey(x, y));
  let best = 0;
  for (let y0 = 0; y0 < rows; y0++) for (let x0 = 0; x0 < cols; x0++) for (let y1 = y0; y1 < rows; y1++) for (let x1 = x0; x1 < cols; x1++) {
    let ok = true;
    for (let y = y0; y <= y1 && ok; y++) for (let x = x0; x <= x1 && ok; x++) if (!free(x, y)) ok = false;
    if (!ok) break;
    best = Math.max(best, (x1 - x0 + 1) * (y1 - y0 + 1));
  }
  return best;
}
function tidyPack() {
  if (G.phase !== 'shop' || !G.items.length) return false;
  if (G.tidyUndo && G.tidyUndo.key === packLayoutKey()) return undoTidy();
  const n = it => it.cells.length;
  const orders = [
    G.items.slice().sort((a, b) => n(b) - n(a) || b.h - a.h),
    G.items.slice().sort((a, b) => b.w * b.h - a.w * a.h || n(b) - n(a)),
    G.items.slice().sort((a, b) => a.y - b.y || a.x - b.x),
    G.items.slice().sort((a, b) => b.h - a.h || n(b) - n(a)),
  ];
  let best = null, bestScore = -1;
  for (const o of orders) { const pl = tryPack(o); if (!pl) continue; const sc = biggestHole(pl); if (sc > bestScore) { best = pl; bestScore = sc; } }
  if (!best) { toast('整理不了'); return false; }
  const before = G.items.map(i => ({ uid: i.uid, x: i.x, y: i.y, rot: i.rot }));
  for (const p of best) { const it = G.items.find(i => i.uid === p.uid); setRot(it, p.rot); it.x = p.x; it.y = p.y; it.flash = 0.5; }
  G.tidyUndo = { before, key: packLayoutKey() };
  toast(`整理好了，空出 ${bestScore} 格（不滿意按「復原」）`);
  renderUI();
  return true;
}
function undoTidy() {
  const u = G.tidyUndo;
  G.tidyUndo = null;
  if (!u || u.key !== packLayoutKey()) return false;
  for (const p of u.before) { const it = G.items.find(i => i.uid === p.uid); if (it) { setRot(it, p.rot); it.x = p.x; it.y = p.y; it.flash = 0.5; } }
  toast('已經復原成整理前的樣子');
  renderUI();
  return true;
}
// 工單56 G1：測試模式才有的「自動排最強」：試很多種排法（隨機重排＋兩兩換順序＋轉向），挑總每秒傷害最高的（含編譯邊、遺物相鄰、同頻）；1 秒內跑完，可以復原一次
const AUTO_BEST = { ms: 500, polishMs: 400 }; // 工單72 §五：亂排 500 毫秒＋收尾（單件搬位置、兩件互換）400 毫秒 // 最多想幾毫秒（加上畫面更新，1 秒內）
// 工單73 二.4：秒傷框（A～B、各屬性）、自動排最強、王關紀錄全部走這一個：每把 weaponDps×範圍打滿，
// 但燒傷「不疊」：怪身上同時只燒最大那團火（setBurn 取大的），所以火傷照每把火大小排，小的那把只算「大火沒在燒」的時間
// （以前每把火直接加起來＝當成每團火都一直在燒，火流會被高估）
function layoutDpsCore(one = false) {
  const lk = links(), o = { none: 0, fire: 0, ice: 0, poison: 0, bolt: 0, curse: 0 }, fires = [];
  for (const w of G.items) if (ITEMS[w.id].kind === 'atk') {
    const pt = weaponDpsParts(w, weaponStats(w, lk), one), am = one ? 1 : areaFullMul(w.id), u = weaponDpsParts.fireU;
    for (const k in pt) if (k !== 'fire') o[k] += pt[k] * am;
    if (pt.fire > 0) fires.push({ v: pt.fire * am, u, t: u > 0 ? pt.fire / u : 0 });
  }
  fires.sort((a, b) => b.t - a.t);
  let free = 1; // 怪身上還沒有更大的火在燒的時間比例
  for (const f of fires) { o.fire += f.v * free; free *= 1 - Math.min(1, f.u); }
  if (o.fire > 0) { let non = 0; for (const k in o) if (k !== 'fire') non += o[k]; o.fire *= burnLifeK(one ? non : non / AREA_FULL); }
  return o;
}
// 工單73 二.4：燒傷「不是一直燒」：火點著後過 1 秒才跳第一下，怪先被別的傷害打死就沒燒到。
// 下一波每隻怪：活多久 L＝血量 ÷ 打在牠身上的非火每秒傷害（範圍打滿時 3 隻分），燒到的比例＝1 − 1/L（L ≤ 1 秒＝燒不到）；照血量加權平均
// 王血多活得久 → 燒傷幾乎全算；小怪一下就死 → 燒傷幾乎不算（實測 v0.71 火蜘蛛第 30 波：舊算法火佔 31～48%，實際燒傷只佔 8～12%）
let burnHpMemo = { key: '', hp: [] };
function burnLifeK(dNon) {
  if (!(dNon > 0) || !G || !G.next || !G.next.queue || !G.next.queue.length) return 1;
  const key = G.next.wave + '|' + G.next.queue.length + '|' + (META.bossNew || []).length;
  if (burnHpMemo.key !== key) burnHpMemo = { key, hp: G.next.queue.map(k => monHp(k, G.next.wave)) };
  let sh = 0, sf = 0;
  for (const hp of burnHpMemo.hp) { const L = hp / dNon; sh += hp; sf += hp * (L <= 1 ? 0 : 1 - 1 / L); }
  return sh > 0 ? sf / sh : 1;
}
const sumParts = o => { let t = 0; for (const k in o) t += o[k]; return t; };
function layoutDps() { return sumParts(layoutDpsCore(false)); }
// 工單65 A7：頂欄（主角頭上）和基地數值用同一套：A＝每把只打 1 隻加起來，B＝範圍打滿（layoutDps）
function layoutDpsLo() { return sumParts(layoutDpsCore(true)); }
function dpsRangeTxt(lo, hi) { const a = fmtNum(lo), b = fmtNum(hi); return a === b ? b : `${a}～${b}`; }
// 工單61 A1：排背包時各屬性每秒傷害（跟 layoutDps、統計、自動排最強同一套）
function layoutDpsParts() { return layoutDpsCore(false); }
function autoBestPack() {
  if (G.phase !== 'shop' || !G.items.length) return false;
  if (G.autoUndo && G.autoUndo.key === packLayoutKey()) { // 復原一次
    for (const p of G.autoUndo.before) { const it = G.items.find(i => i.uid === p.uid); if (it) { setRot(it, p.rot); it.x = p.x; it.y = p.y; it.flash = 0.5; } }
    G.autoUndo = null; G.statCache = new Map(); toast('已經復原'); renderUI(); return true;
  }
  // 工單61 C3：排法改用通用小庫 packlib/best.js（PACKLIB.best）；這款只給它「哪些格子能放」和「怎樣算強＝總每秒傷害」
  const before = G.items.map(i => ({ uid: i.uid, x: i.x, y: i.y, rot: i.rot }));
  const restore = () => { for (const p of before) { const it = G.items.find(i => i.uid === p.uid); setRot(it, p.rot); it.x = p.x; it.y = p.y; } };
  const apply = pl => { for (const p of pl) { const it = G.items.find(i => i.uid === p.uid); setRot(it, p.rot); it.x = p.x; it.y = p.y; } };
  const toPl = L => L.map(s => ({ uid: s.key, x: s.x, y: s.y, rot: s.rot }));
  const r = PACKLIB.best({
    cols: PACK_COLS, rows: SETTINGS.rows, free: (x, y) => isOpen(x, y), ms: AUTO_BEST.ms, polishMs: AUTO_BEST.polishMs,
    items: G.items.map(i => ({ key: i.uid, cells: ITEMS[i.id].cells, rot: i.rot, x: i.x, y: i.y })),
    score: L => { apply(toPl(L)); const sc = layoutDps(); restore(); return sc; },
  });
  restore();
  const base = r.base, tries = r.tries, best = { sc: r.score };
  if (!r.better) { toast(`試了 ${tries} 種，現在就是最強（${fmtNum(base)}/秒）`); return false; }
  apply(toPl(r.layout)); for (const it of G.items) it.flash = 0.5;
  G.statCache = new Map(); G.autoUndo = { before, key: packLayoutKey() };
  toast(`試了 ${tries} 種：每秒傷害 ${fmtNum(base)} → ${fmtNum(best.sc)}（再按一次復原）`);
  G.autoLast = { tries, base, best: best.sc };
  renderUI();
  return true;
}
function renderAutoBest() { // 測試模式＋買東西時才出現
  let b = document.getElementById('btnAutoBest');
  const on = typeof testMode !== 'undefined' && testMode.on && G && G.phase === 'shop';
  if (!b) { if (!on) return; b = document.createElement('button'); b.id = 'btnAutoBest'; b.type = 'button'; b.className = 'auto-best'; b.addEventListener('click', ev => { ev.stopPropagation(); autoBestPack(); }); $('stage').appendChild(b); }
  b.classList.toggle('hidden', !on);
  b.textContent = G.autoUndo && G.autoUndo.key === packLayoutKey() ? '復原排列' : '自動排最強';
}
function dropTarget() {
  const { gx, gy } = gridOrigin();
  const x = Math.round((drag.px - drag.offX - gx) / CELL);
  const y = Math.round((drag.py - drag.offY - gy) / CELL);
  const under = itemAt(Math.floor((drag.px - gx) / CELL), Math.floor((drag.py - gy) / CELL));
  if (under && under !== drag.it && under.id === drag.it.id && under.tier === drag.it.tier && under.tier < TIER_MAX) {
    return { x, y, merge: under };
  }
  return { x, y, under: under && under !== drag.it ? under : null }; // 工單70 #7：手指底下那件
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
  if (typeof qtePackLock === 'function' && qtePackLock()) return; // 工單53 F4：王招進行中背包道具點不到
  packPtrs.set(ev.pointerId, packLocal(ev));
  try { packCanvas.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ }
  if (packPtrs.size === 2) {
    if (G.phase !== 'shop') return;
    const [a, b] = [...packPtrs.values()];
    const it = (drag && drag.it) || itemAtPt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) || itemAtPt(a) || selectedItem();
    drag = null;
    twist = it ? { it, a0: ptrAngle() } : null;
    if (it) { G.selected = it.uid; hideTip(); }
    return;
  }
  if (packPtrs.size > 2) return;
  const p = packLocal(ev);
  const { gx, gy } = gridOrigin();
  if (G.phase !== 'fight' && !resLocked() && resSmall()) { // 工單73 二.1：小手機：點「暫存 N 件 ▼」展開、點「收起 ▲」那條收起來
    if (resFolded() && p.y < gy - PCB_PAD && p.y >= gy - PCB_PAD - RES_LOCK_H - 6) { resToggle(true); return; }
    if (!resFolded()) { const g = resGeo(); if (p.y >= g.sy && p.y < g.sy + RES_FRAME.tagH && p.x > g.sx + g.w * 0.6) { resToggle(false); return; } }
  }
  const rc = resCellAt(p);
  if (rc) { // 暫存區（工單41：照形狀擺）
    const rit = resItemAt(rc.x, rc.y);
    G.lockSel = null;
    if (!rit) {
      G.selected = null; hideTip();
      if (G.phase === 'shop' && !resOpenCell(rc.x, rc.y)) toast(resCols() ? '這一排暫存區還沒開（點天賦開）' : '暫存區要點天賦「備用背包」才會開');
      renderUI();
      return;
    }
    const { rx, ry } = resOrigin();
    const q = CELL / RCELL; // 工單63：拿起來的位置換成主背包格子比例
    drag = { it: rit, fromRes: true, offX: (p.x - (rx + rit.x * RCELL)) * q, offY: (p.y - (ry + rit.y * RCELL)) * q, px: p.x, py: p.y, sx: p.x, sy: p.y, moved: false };
    return;
  }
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
  if (G.phase === 'shop' && drag.moved) { // 工單61 F12：拖到「出售」鈕上：鈕亮起來、跳「+N」，放開就賣
    const r = $('btnSell').getBoundingClientRect(), on = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    if (on !== !!drag.overSell) {
      drag.overSell = on; const b = $('btnSell');
      b.classList.toggle('sell-hot', on);
      b.innerHTML = on ? `出售<b class="sell-v">+${sellPrice(drag.it.id, drag.it.tier)}</b>` : (selectedItem() ? `出售<b class="sell-v">+${sellPrice(selectedItem().id, selectedItem().tier)}</b>` : '出售');
      if (on) { b.disabled = false; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    }
  }
  if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 8 && G.phase === 'shop') {
    drag.moved = true; typeof sfx === 'function' && sfx('pick'); // 工單66
    hideTip();
  }
});
function endPackDrag() {
  if (!drag || drag.fromShop != null) return; // 工單23：商店拖過來的由 shopDragEnd 處理
  const d = drag;
  if (d.moved && d.overSell) { drag = null; $('btnSell').classList.remove('sell-hot'); G.selected = d.it.uid; sell(d.it); return; } // 工單61 F12：拖到出售鈕放開＝賣掉
  if (d.moved) {
    const tgt = dropTarget();
    const rc = resCellAt({ x: d.px, y: d.py });
    drag = null;
    const s0 = typeof sfxSnap === 'function' ? sfxSnap(d.it) : ''; // 工單66：放下後位置有變＝放下聲，沒變＝彈回聲
    edgeArm(); // 工單58：玩家剛放上去那一下，編譯邊對上才爆（合成會在 tryMerge 取消）
    if (rc) { // 工單41：放進暫存區（照形狀擺在手指的位置；擺不下就找最近、可以轉的空位）
      const twin = resItemAt(rc.x, rc.y), t = resDropCell(d.px, d.py, d.offX, d.offY);
      if (twin && twin !== d.it && twin.id === d.it.id && twin.tier === d.it.tier) tryMerge(d.it, twin);
      else if (resCanPlace(t.x, t.y, d.it.cells, d.it.uid)) { takeOut(d.it); d.it.x = t.x; d.it.y = t.y; G.reserve.push(d.it); G.selected = d.it.uid; }
      else {
        const r0 = d.it.rot, sp = autoFit(d.it, t, resCanPlace); // 工單52 A1：手指那裡轉了放得下就轉
        if (sp) { takeOut(d.it); setRot(d.it, sp.rot); d.it.x = sp.x; d.it.y = sp.y; G.reserve.push(d.it); G.selected = d.it.uid; d.it.flash = 0.4; toast('自動轉向放進去了'); }
        else if (resPut(d.it, t)) { G.selected = d.it.uid; d.it.flash = 0.4; if (d.it.rot !== r0) toast('自動轉向放進去了'); }
        else toast(resFullMsg(d.it));
      }
    } else if (tgt.merge) tryMerge(d.it, tgt.merge);
    else if (tgt.under && G.items.includes(tgt.under) && swapSameShape(d.it, tgt.under, d.fromRes != null)) { G.selected = d.it.uid; toast('對調了'); } // 工單70 #7：同形狀直接對調（位置＋方向）
    else if (d.fromRes != null) { // 從後備背包拿回背包
      if (!autoFit(d.it, tgt) && swapBlocker(d.it, tgt, true)) { G.selected = d.it.uid; d.it.flash = 0.6; toast('對調了'); } // 工單29：被擋住的那件換進後備背包（工單52：轉得進去就先轉，不對調）
      else if (ITEMS[d.it.id].kind === 'atk' && weaponCount() >= weaponCap()) wcapWarn(); // 工單59 B3
      else {
        const sp = autoFit(d.it, tgt); // 工單52 A1：原方向放不下、轉了放得下就自動轉
        if (sp) { takeOut(d.it); if (sp.rot !== d.it.rot) { setRot(d.it, sp.rot); d.it.flash = 0.6; toast('自動轉向放進去了'); } d.it.x = sp.x; d.it.y = sp.y; G.items.push(d.it); G.selected = d.it.uid; }
        else toast('放不下');
      }
    }
    else if (canPlace(tgt.x, tgt.y, d.it.cells, d.it.uid)) { d.it.x = tgt.x; d.it.y = tgt.y; G.selected = d.it.uid; }
    else if (tgt.x !== d.it.x || tgt.y !== d.it.y) { // 工單52 A1：原方向放不下、轉一下放得下 → 先自動轉；轉了也放不下、只被一件擋住才對調（工單29）
      const sp = autoFit(d.it, tgt);
      if (sp) { setRot(d.it, sp.rot); d.it.x = sp.x; d.it.y = sp.y; G.selected = d.it.uid; d.it.flash = Math.max(d.it.flash || 0, 0.6); toast('自動轉向放進去了'); }
      else if (swapBlocker(d.it, tgt, false)) { G.selected = d.it.uid; d.it.flash = 0.6; toast('對調了'); }
      else toast('放不下');
    }
    if (typeof sfxDropEnd === 'function') sfxDropEnd(d.it, s0);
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
packCanvas.addEventListener('pointercancel', ev => { packPtrs.delete(ev.pointerId); if (!drag || drag.fromShop == null) drag = null; if (!packPtrs.size) twist = null; });

/* ---------------- 說明小框 ---------------- */
const tipEl = $('tip');
tipEl.addEventListener('click', toggleTipDetail);
function pct(v) { return `${Math.round(v * 100)}%`; }
function pct1(v) { return `${Math.round(v * 1000) / 10}%`; } // 工單47：小數一位（安卡 1.5%）
function tierTxt(t) { return ['一', '二', '三', '四', '五'][t - 1] + '階'; }

// 大數字縮寫：5909 → 5.9K、12500 → 12.5K
function fmtNum(v) {
  v = Math.round(v);
  const a = Math.abs(v);
  if (a < 1000) return `${v}`;
  if (a < 1e6) return `${(v / 1000).toFixed(a < 1e5 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `${(v / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
}
// 工單70 #17：聖甲蟲「殺一隻多 0.11 算力」不寫兩位小數：不到 1 就寫「殺 10 隻多 1.1 算力」，1 以上四捨五入到 1 位小數
function killGoldTxt(g, bold) {
  const per10 = g < 1, n = Math.round((per10 ? g * 10 : g) * 10) / 10, B = t => bold ? `<b>${t}</b>` : t;
  return per10 ? `殺 10 隻多 ${MONEY(`${B(n)} 算力`)}` : `殺一隻多 ${MONEY(`${B(n)} 算力`)}`;
}
// 一秒幾下（白話，不用算）
function perSec(every) { const r = 1 / every; return r >= 10 ? `${Math.round(r)}` : `${(Math.round(r * 10) / 10)}`; }
const UP = t => `<span class="up">${t}</span>`, DOWN = t => `<span class="down">${t}</span>`;
const ELEM_SPAN = (el, t) => `<span style="color:${ELEMS[el].color}">${t}</span>`;
// 這件武器怎麼打（一句白話）。工單52 C4：上面這句只寫怎麼打，數字只在下面寫一次
function weaponSay(id, s, noPv) {
  const d = ITEMS[id];
  const say = {
    shot: d.shotKind === 'ice' ? '冰錐往後炸開扇形，扇形裡全部吃傷、變慢' : '打最前面的怪，旁邊的吃一半',
    bite: '跑出去撲咬，順劈旁邊的怪（吃 6 成），都停一下',
    pierce: '光束貫穿，那一排全部打到',
    chain: `電弧從一隻跳到下一隻，跳 ${s.chain} 隻`,
    shell: '砲彈落地爆炸，炸到一圈的怪',
    swarm: `一次放出 ${d.count} 架小蜂，各打不同的怪，打到爆一小圈毒`,
    ring: '震一圈，把前排的怪推回去',
    drill: `電漿鑽穿過整排，每隻都打到（同一隻一直被鑽最多 ${d.rampMax} 倍）`,
    sky: '從天上打一道光，全場的怪一起扣血',
  }[d.fire];
  const pv = !noPv && WEAPON_PASSIVE[id] && d.born ? weaponPvHTML(id) : ''; // 工單44；工單54 C4：被動獨立一行＋金底黑字小標籤
  return `${say}${pv}`;
}
// 工單65 B1：卡上被動寫短一點（一行），數字照 WEAPON_PASSIVE；沒列的照原句
const PV_SHORT = {
  frost: P => `打到的怪 ${P.time} 秒內被暴擊率 +${pct(P.crit)}`,
  sonic: P => `把前排的怪往後推（王只推 ${pct(P.boss)}）`,
};
// 工單66 B1：冷凍砲被動的暴擊要先點天賦「暴擊模組」才有用；還沒點時卡上加一句（跟荷魯斯之眼同一套）
//  收起的卡只有 6 行：寫成一行「暴擊率 +10%（要先點天賦「暴擊模組」）」；詳細、道具頁寫完整一句再加這句
const PV_NEED = '（要先點天賦「暴擊模組」）';
function pvNeedOn(id) { return id === 'frost' && typeof critOn === 'function' && !critOn(); }
function pvNeedCrit(id) { return pvNeedOn(id) ? `<span class="pv-need">${PV_NEED}</span>` : ''; }
function weaponPvHTML(id) {
  const P = WEAPON_PASSIVE[id];
  const txt = pvNeedOn(id) ? (SETTINGS.tipDetail ? `${PV_SHORT[id](P)}<br>${pvNeedCrit(id)}` : `${kw('crit', '暴擊率')} +${pct(P.crit)}${pvNeedCrit(id)}`) : PV_SHORT[id] ? PV_SHORT[id](P) : P.say;
  return `<span class="pv-line">${kw('passive', '被動', 'pv-tag')}${txt}</span>`;
} // 工單65 B2：「被動」可以點
// 工單52 C4：範圍只寫「範圍：小／中／大」，所有有範圍的武器用同一套尺（打到的那一圈半徑，戰場座標）；被法老面具加大時字變金色
const AREA_SCALE = { mid: 35, big: 80 }; // 半徑 < 35 小、< 80 中、其他大
function weaponAreaR(id, tier) {
  const d = ITEMS[id];
  if (d.fire === 'shell') return d.radius[tier - 1];
  if (d.fire === 'ring') return d.reach;
  if (d.splash && WEAPON_AREA[d.splash]) return WEAPON_AREA[d.splash].r;
  if (d.fire === 'bite') return WEAPON_AREA.dog.r;
  return 0; // 貫穿一整排、連鎖、全場：不寫範圍
}
function areaWord(r) { return r < AREA_SCALE.mid ? '小' : r < AREA_SCALE.big ? '中' : '大'; }
// 工單65 B（濃縮 A，董事長 12/19 挑）：編譯邊、天生屬性合成一行（放「詳細」）；同頻、被動、屬性觸發放外面
function edgeTipHTML(w, s, more) {
  const N = COMPILE.names, out = [], mo = more || [];
  if (s.born) {
    const el = s.born, nm = ELEMS[el].name;
    mo.push(`${kw('born', `天生${nm}屬性`)}${w.edge ? `；${kw('edge', `${nm}${N.edge}`)}${s.edgeLit ? `亮了：貼著${nm}遺物，${UP('更強了')}` : `：貼${nm}遺物變更強`}` : '（不能換）'}`);
  }
  if (s.blocked) out.push(`${ELEM_SPAN(s.blocked, `${ELEMS[s.blocked].name}遺物`)}貼在${kw('edge')}上：${DOWN(`這把是${ELEMS[s.born].name}屬性，只能貼${ELEMS[s.born].name}遺物`)}`);
  if (w.edge && !s.born) {
    const el = w.edge.el, nm = ELEMS[el].name;
    mo.push(s.prim === el ? `${kw('edge', `${nm}${N.edge}`)}亮了：這把變${kw(el, `${nm}屬性`)}` : `有${kw('edge', `${nm}${N.edge}`)}：貼${nm}遺物變${kw(el, `${nm}屬性`)}`);
  }
  if (s.elemFlat) mo.push(`沒貼在${kw('edge')}上的屬性遺物：傷害 ${UP(`+${pct(s.elemFlat)}`)}（沒有特效）`);
  if (s.prim && s.reso > 1) { const nm = ELEMS[s.prim].name; mo.push(`${kw('sync', `${nm}同頻`)} ${syncTier(syncCount()[s.prim])} 階：${nm}武器傷害 ${UP(`+${pct(s.reso - 1)}`)}（別的屬性不加）`); } // 工單65 B1：收起 ≤6 行，同頻收進詳細
  return out.length ? `<div class="tt-say">${out.join('<br>')}</div>` : '';
}
// 工單61 F15：小於 10 的數字寫到小數一位
function fmtSmall(v) { return Math.abs(v) < 10 ? (Math.round(v * 10) / 10).toString() : fmtNum(v); }
// 工單65 A1／A2／B3：屬性觸發寫在卡外面：機率、秒數、層數都從規則讀；燒、毒每跳照實扣（取整數、最少 1）
function elemLines(s) {
  const out = [], h = s.dmg, E = s.elem, R = ELEM_RULE, TR = TALENT_RULE, P = el => pct(procNow(el));
  if (E.fire) out.push(['fire', `${P('fire')} 機會${kw('fire', '燒')} ${kwSec(R.burnTime + tal('burnTime'))} 秒，每秒 <b>${fmtNum(tick1(h * E.fire * (1 + tal('burnDmg'))))}</b>`]);
  if (E.ice) out.push(['ice', `${P('ice')} 機會${kw('ice', '變慢')} ${pct(TR.iceSlow + tal('slowUp'))}（${kwSec(TR.iceSlowTime + tal('slowTime'))} 秒）；打變慢的怪多 <b>${pct(E.ice)}</b> 傷害`]);
  if (E.poison) {
    const pm = TR.poisonStacks + tal('poisonStack'), per = h * E.poison * (1 + tal('poisonDmg'));
    out.push(['poison', `${P('poison')} 機會上${kw('poison', '毒')}：每秒 <b>${fmtNum(tick1(per))}</b>，疊 ${pm} 層 <b>${fmtNum(tick1(per * pm * (1 + tal('poisonMaxBonus'))))}</b>`]);
  }
  if (E.bolt) out.push(['bolt', `${P('bolt')} 機會${kw('bolt', '電')}再跳 ${TR.boltJumps + tal('boltJump')} 隻，每隻扣 <b>${fmtNum(tick1(h * E.bolt * FORMULA.arcBase * (1 + tal('boltArcDmg'))))}</b>`]);
  if (E.curse) out.push(['curse', `${P('curse')} 機會${kw('curse', '詛咒')} ${kwSec(TR.curseTime + tal('curseTime'))} 秒：怪受傷 <b>+${pct(FORMULA.elemBase.curseVuln + tal('curseVuln') + E.curse)}</b>`]);
  return out.map(([el, t]) => `<div class="tt-proc" style="border-color:${ELEMS[el].color}">${t}</div>`);
}
// 遺物的主要效果（一句）
function relicVal(id, tier) { return ITEMS[id].val[tier - 1]; }
const MONEY = t => `<span class="money">${t}</span>`; // 工單65：錢綠色
function relicMain(id, tier) {
  const d = ITEMS[id];
  const v = relicVal(id, tier);
  switch (d.buff) {
    case 'dmg': return `旁邊武器傷害 ${UP(`<b>+${pct(v)}</b>`)}`;
    case 'rate': return `旁邊武器攻速 ${UP(`<b>+${pct(v)}</b>`)}`;
    case 'crit': return `旁邊武器${kw('crit')}率 ${UP(`<b>+${pct(v)}</b>`)}，暴擊打 ${UP(`×${d.critMult[tier - 1]}`)}${critOn() ? '' : '<br><span class="dim">要先點天賦「暴擊模組」才有用</span>'}`;
    case 'heal': return `旁邊武器打出的傷害 ${UP(`<b>${pct1(v)}</b>`)} 變成回血（每秒最多回最大血量 ${pct1(ANKH_LEECH.capPerSec)}）`; // 工單47
    case 'gold': return `旁邊武器${killGoldTxt(v * ECON.killGold(G.wave), true)}`;
    case 'area': return `旁邊武器${kw('area')} ${UP(`<b>+${pct(v)}</b>`)}`;
    case 'rateDown': return `旁邊武器攻速 ${UP(`<b>+${pct(v)}</b>`)}，傷害 ${DOWN(`−${pct(d.dmgDown)}`)}`;
    case 'obelisk': return `旁邊武器每第 5 發必${kw('crit')} ${UP(`<b>×${v}</b>`)}`;
    case 'elem': {
      const el = d.elemOf, nm = ELEMS[el].name;
      const t = { fire: `每秒燒掉這一發的 ${UP(`<b>${pct(v)}</b>`)}`, ice: `打變慢的怪多 ${UP(`<b>${pct(v)}</b>`)} 傷害`, poison: `每層毒每秒扣這一發的 ${UP(`<b>${pct(v)}</b>`)}`, bolt: `電跳過去扣這一發的 ${UP(`<b>${pct(v * FORMULA.arcBase)}</b>`)}`, curse: `怪受傷 ${UP(`<b>+${pct(v)}</b>`)}` }[el];
      return `貼在${kw('edge', `${nm}${COMPILE.names.edge}`)}上的武器帶${kw(el, nm)}：${t}`;
    }
  }
  return d.note;
}
// 遺物合成後的比較（只比數字那一段）
function relicNum(id, tier) {
  const d = ITEMS[id], v = relicVal(id, tier);
  if (d.buff === 'heal') return `吸血 ${pct1(v)}`;
  if (d.buff === 'gold') return `${Math.round(v * ECON.killGold(G.wave) * 10) / 10} 算力`; // 工單70 #17：最多 1 位小數
  if (d.buff === 'obelisk') return `×${v}`;
  return `+${pct(v)}`;
}
const RELIC_WORD = { dmg: '傷害', rate: '攻速', crit: '暴擊率', heal: '吸血', gold: '殺一隻多拿', area: '攻擊範圍', rateDown: '攻速', obelisk: '必暴擊', elem: '' };
// 工單59 C1：說明卡右邊的「道具圖＋佔格形狀」：淡淡的格線（整個外框）、佔的格子描出來，一格跟背包一樣大，★ 階級色
const SHAPE_CARD = { maxW: 118, maxH: 132, tipMax: 70, pad: 3, padEdge: 12, grid: 'rgba(255,255,255,.10)', cell: 'rgba(15,26,42,.92)', cellEdge: 'rgba(130,160,200,.40)' };
function packCellPx() { const g = window.PHK_LAYOUT && PHK_LAYOUT.GEO; return CELL * (g ? g.m.s : 0.85); } // 背包一格在畫面上多大
function paintShape(cv, item, uWant, maxS) { // maxS：圖最大邊長（道具卡用小一點，工單65 B1）
  if (!cv || !ITEMS[item.id]) return;
  const d = ITEMS[item.id], cells = item.cells || rotCells(d.cells, item.rot || 0);
  const w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1, P = item.edge ? SHAPE_CARD.padEdge : SHAPE_CARD.pad; // 工單65 B6：有編譯邊留位置給外面的小箭頭
  const u = Math.min(uWant || packCellPx(), ((maxS || SHAPE_CARD.maxW) - P * 2) / w, ((maxS || SHAPE_CARD.maxH) - P * 2) / h);
  const W = w * u + P * 2, H = h * u + P * 2, dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  c.lineWidth = 1; c.strokeStyle = SHAPE_CARD.grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c.strokeRect(P + x * u + 0.5, P + y * u + 0.5, u - 1, u - 1);
  for (const [x, y] of cells) { roundRect(c, P + x * u + 1, P + y * u + 1, u - 2, u - 2, 4); c.fillStyle = SHAPE_CARD.cell; c.fill(); c.strokeStyle = SHAPE_CARD.cellEdge; c.stroke(); }
  // 工單65 B6：有編譯邊的武器，小圖上照背包裡的位置畫出那條屬性色的邊（跟背包同樣式）＋外面的小箭頭；貼上同色遺物亮起來時卡上也亮
  const lit = !!(item.edge && G && G.items && G.items.includes(item) && weaponStats(item).edgeLit);
  const one = { id: item.id, tier: item.tier || 1, rot: item.rot || 0, cells, edge: item.edge, x: 0, y: 0 };
  drawItem(c, one, P, P, u, { edgeLit: lit });
  if (item.edge && typeof drawEdgeArrow === 'function') drawEdgeArrow(c, one, P, P, u, 1.1);
}
// 道具說明卡：最上面大字（名字＋階＋每秒傷害／主要效果）、一句白話、加成來源、合成之後
// 道具說明卡（工單09 分兩層）：簡單卡＝名字、第幾階、大字每秒傷害（遺物寫主要效果）、一句白話；
// 「詳細」按了才展開＝攻速、單發傷害、暴擊、加成從哪裡來、合成到下一階、賣多少錢。記住上次有沒有打開。
function itemTipHTML(id, tier, it, sell, edge) {
  const d = ITEMS[id];
  const lk = it ? links() : [];
  const fake = it || { uid: -1, id, tier, edge };
  let simple, more = '';
  if (d.kind === 'atk') {
    const s = weaponStats(fake, lk, tier);
    // 工單65 B1（濃縮 A）：外面＝名字、每秒傷害、一句怎麼打、屬性觸發、被動、同頻；「詳細」＝單發／攻速／範圍一行、天生屬性＋編譯邊一行、暴擊、加成、合成
    // 顏色規矩（董事長 12/19）：名字白色；每秒傷害大數字金色；加成金色；錢綠色；只有屬性關鍵字用屬性色；紅色只給警告
    const el = s.prim || s.born;
    simple = `<div class="tt-head"><b class="k-name">${d.name}</b> <span class="tt-tier">${tierTxt(tier)}</span>${el ? ` ${kw(el, `${ELEMS[el].name}屬性`, 'tt-el')}` : ''}</div>`;
    const speedUp = s.rateUp + G.bonus.rate + s.talRate;
    simple += `<div class="tt-dps">${kw('dps', '每秒傷害', 'kw-lab')} <b>${dpsTxt(fake, s)}</b></div>`; // 工單54 C6；工單65 A3：放不下就把範圍換到第二行（fitTipDps）
    simple += `<div class="tt-say">${weaponSay(id, s, true)}</div>`;
    simple += elemLines(s).join('');
    if (WEAPON_PASSIVE[id] && d.born) simple += `<div class="tt-say">${weaponPvHTML(id)}</div>`;
    const edgeMore = []; simple += edgeTipHTML(fake, s, edgeMore);
    const dmgTxt = fmtNum(Math.round(s.dmg * 10) / 10);
    const r0 = weaponAreaR(id, tier), stat = [`單發 <b>${s.dmg > s.base ? UP(dmgTxt) : s.dmg < s.base ? DOWN(dmgTxt) : dmgTxt}</b>`, `一秒 <b>${speedUp > 0 ? UP(perSec(s.every)) : speedUp < 0 ? DOWN(perSec(s.every)) : perSec(s.every)}</b> 下`];
    if (r0) { const w1 = areaWord(r0 * (s.area || 1)); stat.push(`${kw('area', '範圍')} <b>${s.area > 1 ? UP(w1) : w1}</b>`); }
    // 工單70 #9：展開區固定 4 行：單發、暴擊、屬性（3 行）＋「總加成」1 行；加成從哪來、合成到下一階點「總加成」才看
    more += `<div class="tt-stat">${stat.join('・')}</div>`;
    more += `<div class="tt-src">${kw('crit')} ${s.crit > 0 ? `<b>${pct(s.crit)}</b> 機率，打 ×${Math.round(s.critMult * 10) / 10}` : '<b>0%</b>'}</div>`;
    const elW = edgeMore.length ? edgeMore.join('、') : el ? `${kw(el, `${ELEMS[el].name}屬性`)}` : '沒有屬性';
    more += `<div class="tt-src tt-elline">屬性：${elW}</div>`;
    const src = [], rl = [];
    if (s.dmgUp - (s.elemFlat || 0) > 1e-9) rl.push(UP(`傷害 +${pct(s.dmgUp - (s.elemFlat || 0))}`));
    if (s.rateUp) rl.push(UP(`攻速 +${pct(s.rateUp)}`));
    if (s.dmgDown) rl.push(DOWN(`傷害 −${pct(s.dmgDown)}`));
    if (s.relicCrit) rl.push(UP(`暴擊 +${pct(s.relicCrit)}`));
    if (s.obMult) rl.push(UP(`每 5 發必暴擊 ×${s.obMult}`));
    if (s.leech) rl.push(UP(`吸血 ${pct1(s.leech)}`));
    if (s.heal) rl.push(UP(`殺一隻回 ${Math.round(s.heal * 10) / 10} 血`)); // 工單70 #17：1 位小數
    if (s.gold) rl.push(killGoldTxt(s.gold * ECON.killGold(G.wave)));
    if (s.areaUp) rl.push(UP(`範圍 +${pct(s.areaUp)}`));
    if (rl.length) src.push(`遺物：${rl.join('、')}`);
    const bo = G.bonus, bl = [];
    if (bo.dmg) bl.push(UP(`傷害 +${pct(bo.dmg)}`));
    if (bo.rate) bl.push(UP(`攻速 +${pct(bo.rate)}`));
    if (bo.crit) bl.push(UP(`暴擊 +${pct(bo.crit)}`));
    if (bl.length) src.push(`補丁：${bl.join('、')}`);
    const tl = [];
    if (s.talDmg) tl.push(UP(`傷害 +${pct(s.talDmg)}`));
    if (s.talRate) tl.push(UP(`攻速 +${pct(s.talRate)}`));
    if (s.talCrit) tl.push(UP(`暴擊 +${pct(s.talCrit)}`));
    if (tl.length) src.push(`天賦：${tl.join('、')}`);
    const totD = (s.dmgUp - (s.elemFlat || 0)) + (bo.dmg || 0) + (s.talDmg || 0) - (s.dmgDown || 0), totR = (s.rateUp || 0) + (bo.rate || 0) + (s.talRate || 0), totC = (s.relicCrit || 0) + (bo.crit || 0) + (s.talCrit || 0);
    const tot = [totD ? (totD > 0 ? UP : DOWN)(`傷害 ${totD > 0 ? '+' : '−'}${pct(Math.abs(totD))}`) : '', totR ? UP(`攻速 +${pct(totR)}`) : '', totC ? UP(`暴擊 +${pct(totC)}`) : ''].filter(Boolean);
    let x = src.length ? `<div class="tt-src">${src.join('<br>')}</div>` : '';
    if (tier >= maxTier()) x += `<div class="tt-next">${tier >= TIER_MAX ? '已滿階' : `合成上限 ${maxTier()} 階（點天賦解鎖）`}</div>`;
    else {
      const s2 = weaponStats(fake, lk, tier + 1);
      x += `<div class="tt-next">合成到${tierTxt(tier + 1)}：每秒傷害 ${dpsTxt(fake, s)} → ${UP(`<b>${dpsTxt(fake, s2)}</b>`)}</div>`;
    }
    more += `<button type="button" class="tt-src tt-tot" data-srcx>總加成：${tot.length ? tot.join('・') : '沒有'} <i>▾</i></button><div class="tt-srcx hidden">${x}</div>`;
  } else {
    const el = d.elemOf;
    simple = `<div class="tt-head"><b class="k-name">${d.name}</b> <span class="tt-tier">${tierTxt(tier)}</span>${el ? ` ${kw(el, `${ELEMS[el].name}屬性`, 'tt-el')}` : ''}</div>`;
    // 工單65 B5：遺物第一行先寫放哪裡（貼著武器才有用）
    let place = `${kw('adj', '貼著')}武器才有用`;
    if (it) { const n = lk.filter(([b]) => b === it).length; place = n ? `${kw('adj', '貼著')} <b>${n}</b> 把武器，有用中` : `${kw('adj', '貼著')}武器才有用（現在沒貼著）`; }
    simple += `<div class="tt-say tt-place">${place}</div><div class="tt-big2">${relicMain(id, tier)}</div>`;
    if (d.buff === 'elem') more += `<div class="tt-src">${d.note.replace(`${ELEMS[el].name}${COMPILE.names.edge}`, kw('edge', `${ELEMS[el].name}${COMPILE.names.edge}`)).replace('只加傷害', `只加傷害 ${UP(`+${pct(COMPILE.flatDmg[tier - 1])}`)}`)}</div>`; // 工單65 B4（#14）：長說明收進詳細
    if (tier >= maxTier()) more += `<div class="tt-next">${tier >= TIER_MAX ? '已滿階' : `合成上限 ${maxTier()} 階（點天賦解鎖）`}</div>`;
    else if (d.buff === 'gold') { // 工單70 #17：不寫兩位小數（不到 1 就改「殺 10 隻」）
      const k = ECON.killGold(G.wave), g1 = relicVal(id, tier) * k, g2 = relicVal(id, tier + 1) * k, p10 = g1 < 1, r = v => Math.round((p10 ? v * 10 : v) * 10) / 10;
      more += `<div class="tt-next">合成到${tierTxt(tier + 1)}：${p10 ? '殺 10 隻多拿' : '殺一隻多拿'} ${r(g1)} → ${UP(`<b>${r(g2)}</b>`)} 算力</div>`;
    }
    else more += `<div class="tt-next">合成到${tierTxt(tier + 1)}：${RELIC_WORD[d.buff]}${d.buff === 'elem' ? ELEMS[el].name + ' ' : ' '}${relicNum(id, tier)} → ${UP(`<b>${relicNum(id, tier + 1)}</b>`)}</div>`;
  }
  const open = !!SETTINGS.tipDetail;
  simple = `<div class="tt-top tt-float"><canvas class="tt-shape"></canvas>${simple}</div>`; // 工單65 B1：圖浮在右上，圖下面的字用整行寬（收起 ≤6 行）
  const sb = sell && it ? `<div class="tt-sellb">出售<img class="ic" src="img/A102.png" alt="算力"><b>${sellPrice(id, tier)}</b></div>` : '';
  return `${simple}<div class="tt-foot"><button type="button" class="tt-more-btn${open ? ' on' : ''}" data-more>${open ? '收起 ▴' : '詳細 ▾'}</button>${sb}</div><div class="tt-more${open ? '' : ' hidden'}">${more}</div>`;
}
// 工單70 #9：點「總加成」才看加成從哪來
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-srcx]'); if (!b) return; ev.stopPropagation(); const x = b.nextElementSibling; if (!x) return; const op = x.classList.toggle('hidden'); b.querySelector('i').textContent = op ? '▾' : '▴'; if (tipPlace) placeTip(tipPlace.x, tipPlace.y, tipPlace.below); }, true);
// 「詳細」按鈕：展開／收起，並記住（下次打開說明卡照樣）
function toggleTipDetail(ev) {
  const btn = ev.target.closest('[data-more]');
  if (!btn) return;
  ev.stopPropagation();
  SETTINGS.tipDetail = !SETTINGS.tipDetail;
  saveSettings();
  btn.classList.toggle('on', SETTINGS.tipDetail);
  btn.textContent = SETTINGS.tipDetail ? '收起 ▴' : '詳細 ▾';
  const box = btn.parentElement.querySelector('.tt-more');
  if (box) box.classList.toggle('hidden', !SETTINGS.tipDetail);
  if (tipPlace) placeTip(tipPlace.x, tipPlace.y, tipPlace.below); // 變高了：重新擺位置，不要超出畫面
}

let tipPlace = null;
function placeTip(stageX, stageY, below) {
  tipPlace = { x: stageX, y: stageY, below };
  tipEl.classList.remove('hidden');
  if (typeof hintNow !== 'undefined' && hintNow && typeof hintClose === 'function') hintClose(); // 工單65 C（#31）：道具卡打開時提示泡泡先收
  const w = tipEl.offsetWidth, hgt = tipEl.offsetHeight;
  let x = Math.max(6, Math.min(STAGE_W - w - 6, stageX - w / 2));
  let y = below ? stageY + 8 : stageY - hgt - 8;
  const top = SAFE.t + 4, bot = STAGE_H - SAFE.b - 4; // 工單59 A1：不蓋到瀏海、底部橫條
  if (y < top) y = stageY + 8;
  if (y + hgt > bot) y = bot - hgt;
  if (y < top) y = top;
  tipEl.style.left = `${x}px`; tipEl.style.top = `${y}px`;
}

function toStage(clientX, clientY) {
  const r = stageEl.getBoundingClientRect();
  return { x: (clientX - r.left) / stageK, y: (clientY - r.top) / stageK };
}

// 工單61 E1：「每秒傷害 69～206」一定一行：不換行，放不下就把數字縮小（最小 15px）
// 工單69 三：這一排商店卡共用的「一格多大」：每張卡可放圖的範圍 R，取最大道具剛好塞滿的那個大小
// 工單70 #3：道具上的淡細格線：相鄰兩格中間畫一條（外框不畫），商店卡、機率表共用
function cellGrid(c, cells, x, y, u) {
  const set = new Set(cells.map(p => p.join(','))), ins = u * 0.16;
  c.save(); c.setLineDash([u * 0.12, u * 0.08]); c.beginPath();
  for (const [cx, cy] of cells) {
    if (set.has(`${cx + 1},${cy}`)) { const X = x + (cx + 1) * u; c.moveTo(X, y + cy * u + ins); c.lineTo(X, y + (cy + 1) * u - ins); }
    if (set.has(`${cx},${cy + 1}`)) { const Y = y + (cy + 1) * u; c.moveTo(x + cx * u + ins, Y); c.lineTo(x + (cx + 1) * u - ins, Y); }
  }
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2.2; c.stroke(); // 暗邊（亮的圖上也看得到）
  c.strokeStyle = 'rgba(225,242,255,.55)'; c.lineWidth = 1; c.stroke(); c.restore();
}
// 工單70 #2：把「圖畫在哪」「★ 牌在哪」記在畫布上（tools/uicheck.js 拿來查徽章有沒有蓋到圖）
function artMarks(cv, c, o, u, ox) {
  const d = ITEMS[o.id], cells = rotCells(d.cells, o.rot || 0), pad = u * (1 - CELL_LOOK.artPct) / 2;
  const w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1;
  cv.dataset.art = [ox + pad, pad, w * u - pad * 2, h * u - pad * 2].map(v => v.toFixed(1)).join(',');
  let tl = cells[0]; for (const p of cells) if (p[1] < tl[1] || (p[1] === tl[1] && p[0] < tl[0])) tl = p;
  const fs = Math.max(10, Math.min(15, u * 0.3)); c.save(); c.font = `900 ${fs}px -apple-system, sans-serif`; const tw = c.measureText('★' + o.tier).width; c.restore();
  cv.dataset.star = [ox + tl[0] * u + 3, tl[1] * u + 3, tw + fs * 0.5, fs * 1.2].map(v => v.toFixed(1)).join(',');
}
function shopUnit(R, cW) {
  let u = Infinity;
  for (const o of G.shop || []) { if (!o || !ITEMS[o.id]) continue; const d = ITEMS[o.id]; u = Math.min(u, R.aw / d.w, R.ah / d.h); }
  return isFinite(u) ? u : Math.min(R.aw, R.ah);
}
const CARD_ART = { pad: 3, lockW: 30, lockH: 24, colLock: 0.75 }; // 工單63 小修①：鎖頭一律在左下（直排的卡，圖往上讓出鎖頭高度的 0.75） // 工單61 E3／F13：商店小卡：邊距、鎖頭大小（圖要讓出鎖頭和價錢的位置）
// 工單61 F8：字先放大，超框才一點一點縮（最小 minPx）
if (document.fonts) document.fonts.ready.then(() => { const b = $('btnSpeed'); if (b) delete b.dataset.fit; });
function fitBtnText(el, minPx) {
  if (!el || !el.offsetParent) return;
  el.style.fontSize = '';
  let fs = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 1 && fs > minPx) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
}
function fitTipDps() {
  const el = tipEl.querySelector('.tt-dps'); if (!el) return;
  const b = el.querySelector('b'); if (!b) return;
  b.style.fontSize = '';
  el.classList.remove('wrap');
  for (let fs = 26; fs > 15 && el.scrollWidth > el.clientWidth + 0.5; fs--) b.style.fontSize = `${fs - 1}px`;
  if (el.scrollWidth > el.clientWidth + 0.5) { b.style.fontSize = ''; el.classList.add('wrap'); } // 工單65 A3：縮到 15 還放不下：數字換到第二行，不切字
}
function showItemTip(it) {
  tipEl.innerHTML = itemTipHTML(it.id, it.tier, it, true);
  paintShape(tipEl.querySelector('.tt-shape'), it, 0, SHAPE_CARD.tipMax);
  const r = packCanvas.getBoundingClientRect();
  const inRes = (G.reserve || []).includes(it), o = inRes ? resOrigin() : null, { gx, gy } = inRes ? { gx: o.rx, gy: o.ry } : gridOrigin(), S = inRes ? RCELL : CELL; // 工單72 §九：點暫存裡的道具，詳細卡對準暫存那一格
  const sx = r.width / PACK_W;
  const cx = r.left + (gx + (it.x + it.w / 2) * S) * sx;
  const top = r.top + (gy + it.y * S) * sx;
  const p = toStage(cx, top);
  placeTip(p.x, p.y, false);
  fitTipDps(); placeTip(p.x, p.y, false); // 工單65 A3：卡先擺出來才量得到寬度（原本藏著時量＝0，大數字沒縮到）
}

function showShopTip(i, cardEl) {
  const o = G.shop[i];
  if (!o) return;
  const cost = shopPrice(o);
  tipEl.innerHTML = `${itemTipHTML(o.id, o.tier, null, true, o.edge)}<button type="button" id="tipBuy" class="go" ${G.gold < cost ? 'disabled' : ''}>${G.gold < cost ? '算力不夠' : `買　${cost} 算力`}</button>`;
  paintShape(tipEl.querySelector('.tt-shape'), { id: o.id, tier: o.tier, edge: o.edge }, 0, SHAPE_CARD.tipMax); // 先畫好圖再量高度
  const r = cardEl.getBoundingClientRect();
  const p = toStage(r.left + r.width / 2, r.top);
  placeTip(p.x, p.y, false);
  fitTipDps(); placeTip(p.x, p.y, false); // 工單65 A3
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
    tipEl.innerHTML = `${iconHTML('ic_lock', '🔒')} <button type="button" id="tipUnlock" class="go" ${G.gold < c ? 'disabled' : ''}>${G.gold < c ? '算力不夠' : `解鎖　${c} 算力`}</button>`;
    $('tipUnlock').addEventListener('click', () => { G.lockSel = null; unlock(x, y); });
  }
  placeTip(p.x, p.y, false);
}

function hideTip() { tipEl.classList.add('hidden'); if (G) G.lockSel = null; }

let toastTimer = 0;
// 小圖示（HTML 用）：圖載不到就顯示原本的符號
function iconHTML(name, alt) { return `<img class="ic" src="img/${name}.png?v=${ART_V}" alt="${alt || ''}">`; }
function toast(msg, ms) {
  const t = $('toast');
  t.innerHTML = msg;
  t.classList.remove('hidden');
  if (typeof sfxToast === 'function') sfxToast(msg); // 工單66：錯誤類提示響錯誤聲
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), ms || 1300);
}

/* ---------------- 介面 ---------------- */
let lastSlots = -1;
function renderUI() {
  { const nm = waveName(G.wave), m = nm.match(/^(\S+?)(?:[ ・](.+))?$/); // 工單56 B4：頂欄兩行：地點／幾之幾＋灰色全部第 N 波
    const endless = chapterOf(G.wave) > CHAPTER_N; // 工單73 二.5：無盡「第 N 波＋全部第 N 波」一行太長超出框：改上行「無盡 第 N 波」、下行灰字「全部第 N 波」
    $('sWave').innerHTML = endless
      ? `<b class="wv-sc">無盡 第${G.wave - CHAPTER_N * CHAPTER_WAVES}波</b><span class="wv-n"><small class="wv-all wv-all-only">全部第${G.wave}波</small></span>`
      : `<b class="wv-sc">${m[1]}</b><span class="wv-n">${m[2] || ''}<small class="wv-all">全部第${G.wave}波</small></span>`; }
  $('sLife').textContent = lifeTxt(G.life); lifeFit();
  $('sGold').textContent = fmtNum(goldShown()); statFit($('sGold'));
  renderAutoBest(); // 工單56 G1
  $('sShards').textContent = fmtNum(G.runShards); statFit($('sShards'));
  document.body.classList.toggle('fighting', G.phase !== 'shop');
  const sel = selectedItem();
  $('btnRotate').disabled = !sel || G.phase !== 'shop';
  { // 工單17：整理／復原（復原只在整理完、背包還沒動過的時候能按一次）
    const canUndo = !!(G.tidyUndo && G.tidyUndo.key === packLayoutKey());
    if (G.tidyUndo && !canUndo) G.tidyUndo = null;
    $('btnTidy').textContent = canUndo ? '復原' : '整理';
    $('btnTidy').classList.toggle('undo', canUndo);
    $('btnTidy').disabled = G.phase !== 'shop' || !G.items.length;
  }
  $('btnSell').disabled = !sel || G.phase !== 'shop';
  { const sv = sel && G.phase === 'shop' ? sellPrice(sel.id, sel.tier) : 0; $('btnSell').innerHTML = sv ? `出售<b class="sell-v">+${sv}</b>` : '出售'; } // 工單61 F12：選了道具，出售鈕寫賣多少
  $('btnMerge').disabled = G.phase !== 'shop' || !G.items.some(a => a.tier < maxTier() && G.items.some(b => b !== a && b.id === a.id && b.tier === a.tier));
  if (!speedSteps().includes(speedMul)) speedMul = 1;
  // 工單23：字寫清楚「▶▶ 2倍速」；要看廣告才有的，前面一個小電視
  renderSpeedBtn(); fitBtnText($('btnSpeed'), 11);
  $('btnGo').disabled = G.phase !== 'shop';
  $('btnGo').textContent = G.phase === 'fight' ? '戰鬥中' : '開戰';
  const rc = rerollPrice();
  $('rerollCost').textContent = rc;
  const rOn = tal('rerollUnlock') > 0;
  const aLk = G.phase === 'shop' && allLocked();
  $('btnReroll').disabled = !rOn || G.gold < rc || G.rerolls >= rerollMax() || aLk; // 工單17：全部鎖住就不能刷新
  $('btnReroll').classList.toggle('all-locked', aLk);
  $('btnReroll').classList.toggle('poor', rOn && G.gold < rc); // 工單61 F7：真的不夠錢才紅字＋灰
  $('lockLeft').innerHTML = `<span>鎖定</span><span>剩 <b>${lockLeft()}</b>/${lockMax()}</span>`; // 工單63 B1：鎖頭圖示在 A169-07 按鈕上，字不再放鎖頭
  $('btnReroll').classList.toggle('locked-feat', !rOn);
  $('rerollLeft').textContent = rOn ? `${Math.max(0, rerollMax() - G.rerolls)}次` : '天賦解鎖';
  { const n = weaponCount(), cap = weaponCap(); $('sWcap').innerHTML = `<img class="ic" data-v="img/ic_weapon.png" src="img/ic_weapon.png" alt="">武器 <b>${n}／${cap}</b>`; document.querySelector('[data-part="wcap"]').classList.toggle('full', n >= cap); } // 工單59 B3：搬到背包金框左上、加圖示、滿了變紅
  // 商店格數變了（永久升級），通知排版重排卡片
  if (lastSlots !== G.slots || (window.PHK_LAYOUT && PHK_LAYOUT.cardN != null && PHK_LAYOUT.cardN !== G.slots)) { lastSlots = G.slots; if (window.PHK_LAYOUT) PHK_LAYOUT.apply(); } // 工單68 #1：排版當下格數跟現在不一樣（七日登入彈窗時排的）也重排，不然 375 寬第 2、3 張卡會被推出右邊
  // 商店卡片：每張是一個獨立零件
  shopHintKey = ''; // 工單56 A3：卡片重畫了，合成提示重新套
  for (let i = 0; i < 5; i++) {
    const card = $(`card${i}`);
    const shield = card.querySelector('.layout-shield');
    card.innerHTML = '';
    if (shield) card.appendChild(shield);
    card.className = 'part card shop-part';
    if (i >= G.slots) { card.classList.add('hidden'); continue; }
    const o = G.shop[i];
    if (!o) { // 工單41：買走的那格不空一塊：放一張變暗的「已售出」卡
      card.classList.add('empty', 'sold');
      const st = document.createElement('span'); st.className = 'card-sold'; st.textContent = '已售出'; card.appendChild(st);
      continue;
    }
    card.classList.add(ITEMS[o.id].kind === 'atk' ? 'k-atk' : 'k-buf');
    // 背包滿了但有同名同階的：標「合」
    if (!findSpot(o.id) && twinOf(o.id, o.tier)) card.classList.add('can-merge');
    const why = cantBuy(o);
    if (why) card.classList.add('blocked'); // 工單61 E3：武器已滿：卡片變暗，價錢那格改成紅色小字「武器已滿」（不再蓋在圖中間）
    else if (ITEMS[o.id].kind === 'atk' && weaponCount() >= weaponCap()) card.classList.add('can-merge'); // 到上限但能直接合成
    const cost = shopPrice(o);
    if (G.gold < cost) card.classList.add('poor');
    if (G.locks && G.locks[i]) card.classList.add('locked');
    if (G.shopSel === i) card.classList.add('sel');
    const d = ITEMS[o.id];
    // 工單61 E3＋F13：小卡不寫名字（點開卡片看），價錢放大加粗；圖不被字蓋：鎖頭、價錢放一欄（右邊直排）或一排（底下橫排），哪種能讓圖比較大就用哪種
    const cW = parseFloat(card.style.width) || 110, cH = parseFloat(card.style.height) || 84;
    if (d.born) { card.classList.add('born'); card.style.setProperty('--ec', ELEMS[d.born].color); } // 天生屬性：卡片外框＋圖的外框用屬性色（小卡不再放屬性小圖示，空出位置給圖）
    const pr = document.createElement('span');
    pr.className = 'price';
    pr.textContent = why ? '已滿' : cost;
    if (why) pr.classList.add('full');
    card.classList.toggle('narrow', cW < 90); // 窄卡（商店 5 格）：價錢不放小方塊圖示，省寬度給圖
    card.appendChild(pr);
    {
      // 工單69 三：圖照卡片高度等比例放到最大、置中；鎖頭和價錢疊在右邊一欄（鎖頭右上、價錢右下），不再佔圖的高度
      // 同一排商店卡用同一個「一格多大」（12/17 決定）：以這排裡最大（最難塞）的道具剛好塞滿卡為準
      const A = CARD_ART, pw = Math.max(pr.offsetWidth, A.lockW), ph = Math.max(pr.offsetHeight, A.lockH), narrow = cW < 90; // 窄卡（商店 5 格）：圖在上面、鎖頭和價錢在下面一排
      const R = narrow ? { aw: cW - A.pad * 2, ah: cH - ph - A.pad * 3 } : { aw: cW - pw - A.pad * 3, ah: cH - A.pad * 2 };
      const unit = Math.min(R.aw / d.w, R.ah / d.h); // 工單70 #3（定案）：每張卡的圖各自放到最大、置中（所有卡的圖一樣大；格數看圖上的細格線）
      const cw = d.w * unit, ch = d.h * unit;
      const fs = Math.max(10, Math.min(15, unit * 0.3)), ex = Math.max(0, Math.ceil(fs * 2.4 + 6 - cw)); // 1 格寬的道具：「★階」小牌子比圖寬，畫布左右多留一點，牌子不被切
      card.classList.toggle('col', !narrow);
      const cv = document.createElement('canvas');
      const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK);
      cv.width = Math.round((cw + ex) * dpr); cv.height = Math.round(ch * dpr);
      cv.style.width = `${cw + ex}px`; cv.style.height = `${ch}px`;
      const cx = cv.getContext('2d');
      cx.scale(dpr, dpr); cx.translate(ex / 2, 0);
      drawItem(cx, { id: o.id, tier: o.tier, edge: o.edge }, 0, 0, unit, { noLayer: true });
      cellGrid(cx, rotCells(d.cells, 0), 0, 0, unit); // 工單70 #3：道具上畫淡淡的細格線（像背包），一看就知道幾格
      artMarks(cv, cx, o, unit, ex / 2);
      card.appendChild(cv);
      cv.style.position = 'absolute'; cv.style.left = `${A.pad + (R.aw - cw - ex) / 2}px`; cv.style.top = `${A.pad + (R.ah - ch) / 2}px`;
    }
    // 商店鎖定：小鎖頭（點了鎖住／打開）；工單61 F13 加亮
    {
      const lk = document.createElement('button');
      lk.type = 'button';
      lk.className = 'card-lock' + (G.locks[i] ? ' on' : '');
      lk.innerHTML = iconHTML('ic_lock', '🔒');
      if (!G.locks[i] && lockLeft() <= 0) lk.classList.add('empty');
      lk.setAttribute('aria-label', G.locks[i] ? '打開鎖' : '鎖住');
      lk.addEventListener('click', ev => { ev.stopPropagation(); if (!G.paused) toggleLock(i); });
      card.appendChild(lk);
    }
  }
  placeAdReroll();
  renderTable(); // 工單61 F11
  saveGame();
}
for (let i = 0; i < 5; i++) {
  $(`card${i}`).addEventListener('click', () => {
    if (G.paused || !G.shop[i] || i >= G.slots) return;
    if (lastShopDrag && lastShopDrag.noClick) { lastShopDrag = null; return; } // 工單23：剛拖完不算點
    G.shopSel = i;
    G.selected = null;
    renderUI();
    showShopTip(i, $(`card${i}`));
  });
}

// 工單23：商店商品直接拖到背包想放的位置，放下就買並放在那裡（點一下購買保留）
// 拖的時候另一隻手指點一下（或按 R）轉方向；算力不夠、放不下、武器滿了：彈回商品格並跳提示
let shopDrag = null; // { i, pid, sx, sy, on, ghost }
function buyPlace(i, it, tgt, toRes) {
  const o = G.shop[i];
  if (!o || G.phase !== 'shop') return '';
  const cost = shopPrice(o), d = ITEMS[o.id];
  if (G.gold < cost) return '算力不夠';
  if (tgt && tgt.merge) {
    const tw = tgt.merge;
    if (tw.tier >= maxTier()) return maxTier() < TIER_MAX ? `合成上限 ${maxTier()} 階（點天賦可以解鎖）` : '已經是最高階';
    G.gold -= cost; tw.tier++; tw.flash = FXLIB.tierup.P.start; mergeFx(tw); mergeEdge(tw, o); G.selected = tw.uid;
    toast(`買來直接合成！${d.name} ${tierTxt(tw.tier)}`);
  } else {
    if (o.edge) it.edge = Object.assign({}, o.edge);
    if (toRes) { // 工單41：照形狀擺在手指的位置（擺不下就找最近、可以轉的空位）
      const sp = (tgt && autoFit(it, tgt, resCanPlace)) || resSpot(it, tgt); // 工單52 A1
      if (!sp) return resFullMsg(it);
      if (sp.rot !== it.rot) { setRot(it, sp.rot); toast('自動轉向放進去了'); }
      G.gold -= cost; it.x = sp.x; it.y = sp.y; G.reserve.push(it); G.selected = it.uid; it.flash = 1;
    } else {
      if (d.kind === 'atk' && weaponCount() >= weaponCap()) { wcapWarn(); return ''; } // 工單59 B3
      let p = autoFit(it, tgt); // 工單52 A1：原方向放不下、轉了放得下就自動轉
      if (!p) return '放不下';
      if (p.rot !== it.rot) toast('自動轉向放進去了');
      G.gold -= cost; setRot(it, p.rot); it.x = p.x; it.y = p.y; G.items.push(it); G.selected = it.uid; it.flash = 1; edgeArm(); // 工單58
    }
  }
  if (!(tgt && tgt.merge) && typeof sfx === 'function') sfx('buy'); // 工單66（合成的在 mergeFx 響）
  G.shop[i] = null;
  if (G.locks) G.locks[i] = false;
  if (G.lockPaid) G.lockPaid[i] = false;
  G.shopSel = -1;
  hideTip();
  return null;
}
function shopGhostDraw() {
  const g = shopDrag && shopDrag.ghost; if (!g) return;
  const it = drag.it, k = packCanvas.getBoundingClientRect().width / PACK_W, u = CELL * k * 0.9;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  g.width = it.w * u * dpr; g.height = it.h * u * dpr; g.style.width = `${it.w * u}px`; g.style.height = `${it.h * u}px`;
  const cx = g.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, it.w * u, it.h * u);
  drawItem(cx, it, 0, 0, u, { alpha: 0.9, glow: '#fff' });
}
function shopGhostMove(ev) {
  const g = shopDrag.ghost, it = drag.it, k = packCanvas.getBoundingClientRect().width / PACK_W, u = CELL * k * 0.9;
  g.style.left = `${ev.clientX - it.w * u / 2}px`; g.style.top = `${ev.clientY - it.h * u / 2}px`;
  const r = packCanvas.getBoundingClientRect();
  g.style.opacity = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom ? '0' : '1'; // 在背包上：背包自己畫
}
function shopDragRotate() {
  if (!shopDrag || !shopDrag.on) return;
  setRot(drag.it, drag.it.rot + 1);
  drag.offX = drag.it.w * CELL / 2; drag.offY = drag.it.h * CELL / 2;
  shopGhostDraw();
}
function shopDragEnd(ev, cancel) {
  const sd = shopDrag; shopDrag = null;
  if (!sd || !sd.on) return;
  sd.noClick = true; lastShopDrag = sd;
  const p = packLocal(ev);
  drag.px = p.x; drag.py = p.y;
  const r = packCanvas.getBoundingClientRect();
  const inPack = !cancel && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
  let why = '放到背包格子上才會買';
  if (inPack) {
    const rc = resCellAt(p);
    if (rc && tutLock) why = '疊到背包那台無人機上（兩個一樣的疊起來＝合成）';
    else if (rc) { const tw = resItemAt(rc.x, rc.y), m = tw && tw.id === drag.it.id && tw.tier === drag.it.tier; why = buyPlace(sd.i, drag.it, m ? { merge: tw } : resDropCell(p.x, p.y, drag.offX, drag.offY), !m); }
    else { const tg = dropTarget(); why = tutLock && tutLock.step === 1 && !tg.merge ? '疊到背包那台無人機上（兩個一樣的疊起來＝合成）' : buyPlace(sd.i, drag.it, tg, false); } // 工單52 E1：教學第 1 步只能合成
  }
  drag = null;
  const g = sd.ghost;
  if (why == null) { g.remove(); renderUI(); return; }
  typeof sfx === 'function' && sfx('bounce'); // 工單66：彈回商品格
  if (why) toast(why);
  // 彈回商品格
  const cr = $(`card${sd.i}`).getBoundingClientRect();
  g.style.opacity = '1'; g.style.transition = 'left .22s ease-out, top .22s ease-out, opacity .22s';
  requestAnimationFrame(() => { g.style.left = `${cr.left + cr.width / 2 - g.offsetWidth / 2}px`; g.style.top = `${cr.top + cr.height / 2 - g.offsetHeight / 2}px`; g.style.opacity = '0.2'; });
  setTimeout(() => g.remove(), 260);
  renderUI();
}
let lastShopDrag = null;
for (let i = 0; i < 5; i++) {
  const card = $(`card${i}`);
  card.addEventListener('pointerdown', ev => {
    if (G.paused || G.phase !== 'shop' || !G.shop[i] || i >= G.slots || shopDrag) return;
    if (ev.target.closest && ev.target.closest('.card-lock')) return;
    shopDrag = { i, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, on: false };
    lastShopDrag = null;
  });
}
window.addEventListener('pointerdown', ev => { // 拖著商品時另一隻手指點一下：轉方向
  if (shopDrag && shopDrag.on && ev.pointerId !== shopDrag.pid) { ev.stopPropagation(); ev.preventDefault(); shopDragRotate(); }
}, true);
window.addEventListener('keydown', ev => { if (shopDrag && shopDrag.on && (ev.key === 'r' || ev.key === 'R')) shopDragRotate(); });
window.addEventListener('pointermove', ev => {
  if (!shopDrag || ev.pointerId !== shopDrag.pid) return;
  if (!shopDrag.on) {
    if (Math.hypot(ev.clientX - shopDrag.sx, ev.clientY - shopDrag.sy) < 10 || drag || G.phase !== 'shop') return;
    const o = G.shop[shopDrag.i]; if (!o) { shopDrag = null; return; }
    const it = makeItem(o.id, o.tier, 0, 0); if (o.edge) it.edge = Object.assign({}, o.edge);
    drag = { it, fromShop: shopDrag.i, offX: it.w * CELL / 2, offY: it.h * CELL / 2, px: -999, py: -999, sx: 0, sy: 0, moved: true };
    const g = document.createElement('canvas'); g.className = 'shop-ghost'; document.body.appendChild(g);
    typeof sfx === 'function' && sfx('pick'); // 工單66
    shopDrag.on = true; shopDrag.ghost = g; G.shopSel = -1; G.selected = null; hideTip();
    shopGhostDraw();
    if (cantBuy(o)) wcapWarn(); // 工單59 B3：武器滿了還拿起武器 → 背包左上的武器標籤閃一下＋說明
    else toast('拖到背包放下就買；另一隻手指點一下可以轉方向');
  }
  const p = packLocal(ev); drag.px = p.x; drag.py = p.y;
  shopGhostMove(ev);
});
window.addEventListener('pointerup', ev => { if (shopDrag && ev.pointerId === shopDrag.pid) { if (shopDrag.on) shopDragEnd(ev); else shopDrag = null; } });
window.addEventListener('pointercancel', ev => { if (shopDrag && ev.pointerId === shopDrag.pid) { if (shopDrag.on) shopDragEnd(ev, true); else shopDrag = null; } });

$('btnRotate').addEventListener('click', rotate);
$('btnTidy').addEventListener('click', () => { if (tidyHold.fired) { tidyHold.fired = false; return; } if (!G.paused) tidyPack(); });
/* ---------------- 工單61 F11：長按「整理」＝全部拿出：背包道具攤在戰場上（變暗當桌面），一個一個拖回背包 ---------------- */
const TABLE = { holdMs: 550, maxU: 34 }; // 長按多久算、桌上道具一格最大幾點
const tidyHold = { t: null, fired: false };
$('btnTidy').addEventListener('pointerdown', () => {
  clearTimeout(tidyHold.t); tidyHold.fired = false;
  if (G.paused || G.phase !== 'shop' || !G.items.length) return;
  tidyHold.t = setTimeout(() => { tidyHold.fired = true; takeAllOut(); }, TABLE.holdMs);
});
for (const e of ['pointerup', 'pointerleave', 'pointercancel']) $('btnTidy').addEventListener(e, () => clearTimeout(tidyHold.t));
function takeAllOut() {
  if (G.phase !== 'shop' || !G.items.length) return;
  if (!G.table) G.table = [];
  G.table.push(...G.items); G.items = []; G.selected = null; G.tidyUndo = null; hideTip();
  typeof sfx === 'function' && sfx('takeAll'); // 工單66
  toast('全部拿出來了，一件一件拖回背包', 2200);
  renderUI();
}
let tableKey = '';
function renderTable() {
  let box = $('packTable');
  const on = G && G.phase === 'shop' && G.table && G.table.length > 0;
  if (!box) { if (!on) return; box = document.createElement('div'); box.id = 'packTable'; box.className = 'pack-table'; $('stage').appendChild(box); }
  box.classList.toggle('hidden', !on);
  if (!on) { tableKey = ''; return; }
  { // 蓋住整個看得到的戰場（頂欄下面到背包上面）
    const pf = $('pField'), pk = packCanvas.closest('.part') || packCanvas.parentElement, top = pf.offsetTop, bot = pk ? pk.offsetTop : top + pf.offsetHeight;
    box.style.top = `${top}px`; box.style.height = `${Math.max(120, bot - top)}px`;
  }
  const key = G.table.map(i => `${i.uid}:${i.tier}:${i.rot}`).join('|') + `#${$('pField').offsetWidth}`;
  if (key === tableKey) return; tableKey = key;
  box.innerHTML = '<div class="tb-head">桌面：拖回背包重排（開戰時沒放回的先進暫存區）</div><div class="tb-items"></div>';
  const wrap = box.lastChild, dpr = Math.min(2, (window.devicePixelRatio || 1) * stageK);
  const u = Math.min(TABLE.maxU, CELL * 0.8);
  G.table.forEach((it, k) => {
    const cv = document.createElement('canvas'); cv.className = 'tb-item'; cv.dataset.k = k;
    cv.width = it.w * u * dpr; cv.height = it.h * u * dpr; cv.style.width = `${it.w * u}px`; cv.style.height = `${it.h * u}px`;
    const cx = cv.getContext('2d'); cx.scale(dpr, dpr); drawItem(cx, it, 0, 0, u);
    cv.addEventListener('pointerdown', ev => { if (G.paused || G.phase !== 'shop' || drag) return; ev.preventDefault(); tableDrag = { it, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, on: false, el: cv }; });
    wrap.appendChild(cv);
  });
}
let tableDrag = null;
window.addEventListener('pointermove', ev => {
  if (!tableDrag || ev.pointerId !== tableDrag.pid) return;
  if (!tableDrag.on) {
    if (Math.hypot(ev.clientX - tableDrag.sx, ev.clientY - tableDrag.sy) < 8) return;
    const it = tableDrag.it;
    drag = { it, fromShop: -1, fromTable: true, offX: it.w * CELL / 2, offY: it.h * CELL / 2, px: -999, py: -999, sx: 0, sy: 0, moved: true };
    const g = document.createElement('canvas'); g.className = 'shop-ghost'; document.body.appendChild(g);
    typeof sfx === 'function' && sfx('pick'); // 工單66
    tableDrag.on = true; shopDrag = { ghost: g, table: true }; shopGhostDraw(); shopDrag = null; tableDrag.ghost = g; tableDrag.el.style.opacity = '0.25';
  }
  const p = packLocal(ev); drag.px = p.x; drag.py = p.y;
  shopDrag = { ghost: tableDrag.ghost }; shopGhostMove(ev); shopDrag = null;
});
function tableDrop(ev, cancel) {
  const td = tableDrag; tableDrag = null;
  if (!td || !td.on) return;
  td.ghost.remove(); td.el.style.opacity = '';
  const it = td.it, r = packCanvas.getBoundingClientRect(), p = packLocal(ev);
  drag.px = p.x; drag.py = p.y;
  const inPack = !cancel && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
  let ok = false;
  if (inPack) {
    const rc = resCellAt(p);
    if (rc) { const sp = autoFit(it, resDropCell(p.x, p.y, drag.offX, drag.offY), resCanPlace) || resSpot(it); if (sp) { takeOut(it); setRot(it, sp.rot); it.x = sp.x; it.y = sp.y; G.reserve.push(it); ok = true; } else toast(resFullMsg(it)); }
    else {
      const tg = dropTarget();
      if (tg.merge) { ok = tryMerge(it, tg.merge); }
      else if (ITEMS[it.id].kind === 'atk' && weaponCount() >= weaponCap()) wcapWarn();
      else { const sp = autoFit(it, tg); if (sp) { takeOut(it); if (sp.rot !== it.rot) toast('自動轉向放進去了'); setRot(it, sp.rot); it.x = sp.x; it.y = sp.y; G.items.push(it); G.selected = it.uid; it.flash = 0.6; edgeArm(); ok = true; } else toast('放不下'); }
    }
  }
  drag = null;
  if (typeof sfx === 'function' && !sfxRecent(0.1)) sfx(ok ? 'drop' : 'bounce'); // 工單66
  if (ok && !G.table.length) toast('桌上的都放回去了');
  renderUI();
}
window.addEventListener('pointerup', ev => { if (tableDrag && ev.pointerId === tableDrag.pid) { if (tableDrag.on) tableDrop(ev); else tableDrag = null; } });
window.addEventListener('pointercancel', ev => { if (tableDrag && ev.pointerId === tableDrag.pid) { if (tableDrag.on) tableDrop(ev, true); else tableDrag = null; } });
// 開戰時桌上還有：1 先塞暫存區 2 暫存滿了照背包空位自動放（會轉方向、武器上限照算）3 還放不下就留在桌上（不上場，下一次排背包還在）
function tableFlush() {
  const left = [];
  let toRes = 0, toPack = 0;
  for (const it of [...G.table]) {
    if (resPut(it)) { toRes++; continue; }
    const sp = !(ITEMS[it.id].kind === 'atk' && weaponCount() >= weaponCap()) && findSpot(it.id);
    if (sp) { takeOut(it); setRot(it, sp.rot); it.x = sp.x; it.y = sp.y; G.items.push(it); toPack++; continue; }
    left.push(it);
  }
  G.table = left;
  toast(`桌上的道具：${toRes} 件進暫存區、${toPack} 件自動放回背包${left.length ? `、${left.length} 件放不下留在桌上（這波不上場）` : ''}`, 3000);
}
$('btnSell').addEventListener('click', () => sell());
$('btnGo').addEventListener('click', startWave);
$('btnReroll').addEventListener('click', reroll);
$('btnMerge').addEventListener('click', autoMerge);
$('btnSpeed').addEventListener('click', ev => {
  ev.stopPropagation();
  const st = speedSteps();
  if (st.length === 1) { showAd('這一局開 2 倍速', () => { G.adSpeed = true; speedMul = ADS.adSpeed; saveGame(); renderUI(); }); return; }
  speedMul = st[(st.indexOf(speedMul) + 1) % st.length] || 1;
  try { localStorage.setItem(SPEED_KEY, String(speedMul)); } catch (e) { /* 無 */ }
  renderUI();
});

/* ---------------- 工單15：廣告（測試用假廣告）、購買（測試用假付款） ---------------- */
// 去除廣告買過了：五種廣告獎勵都直接給，不用看（次數限制一樣）
function adFree() { return !!META.noAds; }
function showAd(what, done) {
  if (adFree()) { done(); return; }
  const box = $('adScreen'), btn = $('adClose');
  const was = G.paused; G.paused = true;
  let left = ADS.seconds;
  $('adWhat').textContent = what;
  const tick = () => { btn.textContent = left > 0 ? `${left} 秒後可以關` : '關閉，拿獎勵 ✓'; btn.disabled = left > 0; };
  tick();
  box.classList.remove('hidden');
  const iv = setInterval(() => { left--; tick(); if (left <= 0) clearInterval(iv); }, 1000);
  const close = ok => { clearInterval(iv); box.classList.add('hidden'); btn.onclick = null; $('adSkip').onclick = null; G.paused = was; if (ok) { adSeenAdd(); done(); } };
  btn.onclick = () => { if (left <= 0) close(true); };
  $('adSkip').onclick = () => close(false);
}
// 工單26：看完一次廣告就累積一次（冷卻造型解鎖用），解鎖了跳一句
function adSeenAdd() {
  const before = FXLIB.cooldown.P.styles.filter(cdSkinOpen).length;
  META.adSeen = (META.adSeen || 0) + 1; saveMeta();
  const k = FXLIB.cooldown.P.styles.find(s => cdSkinNeed(s) === META.adSeen);
  if (k && FXLIB.cooldown.P.styles.filter(cdSkinOpen).length > before) toast(`解鎖冷卻造型「${FXLIB.cooldown.P.names[k]}」，到設定裡換`);
}
function showPay(what, price, done) {
  $('payWhat').textContent = what; $('payPrice').textContent = price;
  $('payScreen').classList.remove('hidden');
  $('payOk').onclick = () => { $('payScreen').classList.add('hidden'); done(); };
  $('payNo').onclick = () => $('payScreen').classList.add('hidden');
}
// 首通獎勵：工單51（平衡單14）改成固定表 FIRST_CLEAR_CHIPS（第 c 章王）
function firstClearChips(c) { return FIRST_CLEAR_CHIPS[c - 1] || 0; }
/* ---------------- 工單16：主線通關成績單、管理員權限動畫、無盡冥界 ---------------- */
function showClear() {
  G.phase = 'clear'; G.paused = true;
  clearSave();
  const first = !META.mainClear;
  META.mainClear = true;
  META.best = Math.max(META.best, G.wave);
  META.runs++;
  saveMeta();
  saveRunLog('clear'); // 工單23
  $('clearName').textContent = `稱號：${CLEAR_TITLE}`;
  $('clearSub').textContent = `打倒第 ${CHAPTER_N} 章的王${first ? '・第一次通關' : ''}`;
  renderShardBreak('clear'); // 工單52 E2
  $('clearDmg').innerHTML = runDmgHtml(); // 工單20
  renderClearAds();
  $('clearScreen').classList.remove('hidden');
  hideTip();
  renderUI();
}
function renderClearAds() {
  $('btnClearDouble').classList.toggle('hidden', !!G.doubled || !(G.runShards > 0));
  $('btnClearDouble').innerHTML = `${adFree() ? '' : '📺 '}資料晶片翻倍<small>+${G.runShards}</small>`;
}
$('btnClearDouble').addEventListener('click', () => showAd('資料晶片翻倍', () => {
  if (G.doubled) return;
  META.shards += G.runShards; G.dblAdd = G.runShards; G.runShards *= 2; G.doubled = true; saveMeta();
  renderShardBreak('clear');
  renderClearAds();
}));
$('btnClearOk').addEventListener('click', () => { $('clearScreen').classList.add('hidden'); playAdmin(() => showScreen('homeScreen')); });
// 管理員權限動畫：一行一行打字；第二行（奇點編譯）顯示上鎖；沒有選擇，打完點一下回主畫面
let adminTimer = 0;
function playAdmin(then) {
  const box = $('adminScreen'), head = $('adminHead'), list = $('adminLines'), nx = $('adminNext');
  head.textContent = ''; list.innerHTML = ''; nx.textContent = '';
  box.classList.remove('hidden');
  const steps = [{ el: head, txt: ADMIN_ANIM.head }].concat(ADMIN_ANIM.lines.map(l => {
    const p = document.createElement('p'); p.className = `al ${l.open ? 'open' : 'lock'}`; list.appendChild(p);
    return { el: p, txt: `> ${l.txt}`, tail: l.open ? '  ✔' : '  🔒 未解鎖' };
  }));
  let si = 0, ci = 0, done = false;
  const tick = () => {
    const s = steps[si];
    if (!s) { done = true; nx.textContent = '點一下回主畫面'; return; }
    ci++;
    s.el.textContent = s.txt.slice(0, ci);
    if (ci >= s.txt.length) {
      if (s.tail) { const t = document.createElement('span'); t.className = 'tail'; t.textContent = s.tail; s.el.appendChild(t); }
      si++; ci = 0; adminTimer = setTimeout(tick, ADMIN_ANIM.lineGap * 1000); return;
    }
    adminTimer = setTimeout(tick, 70);
  };
  clearTimeout(adminTimer);
  adminTimer = setTimeout(tick, 400);
  box.onclick = () => {
    if (!done) { // 點一下直接打完
      clearTimeout(adminTimer);
      for (; si < steps.length; si++) { const s = steps[si]; s.el.textContent = s.txt; if (s.tail) { const t = document.createElement('span'); t.className = 'tail'; t.textContent = s.tail; s.el.appendChild(t); } }
      done = true; nx.textContent = '點一下回主畫面'; return;
    }
    box.classList.add('hidden'); box.onclick = null;
    if (then) then();
  };
}
// 無盡冥界：主線通關後在主畫面開，第 61 波起的另一局，分開結算
function endlessOn() { return !!META.mainClear; }
function beginEndless() {
  if (!endlessOn()) return;
  if (hasRun()) { askBox({ title: '開新的一局？', text: '現在這一局會放棄，不能再繼續。', ok: '開新的一局', danger: true }, () => beginRun(CHAPTER_N * CHAPTER_WAVES + 1)); return; }
  beginRun(CHAPTER_N * CHAPTER_WAVES + 1);
}
// 工單43：第一次解鎖新武器／遺物跳小卡（程式畫：用 drawItem 畫 1 階的樣子）；一次解鎖好幾件就一張一張跳
let unlockQ = [];
function unlockOddsPct(id) {
  const open = k => ITEM_START.includes(k) || (RELIC_ALL_OPEN && ITEMS[k].kind === 'buf') || metaUnlocked().includes(k) || k === id; // 工單72 §十二
  return Math.round(itemOdds(id, 1, k => (open(k) ? 1 : 0)) * 1000) / 10;
}
function showUnlockCard(ids) {
  unlockQ.push(...ids);
  if ($('unlockScreen').classList.contains('hidden')) nextUnlockCard();
}
function nextUnlockCard() {
  const id = unlockQ.shift();
  if (!id) { $('unlockScreen').classList.add('hidden'); return; }
  const d = ITEMS[id], atk = d.kind === 'atk';
  $('unlockKind').textContent = atk ? '新武器解鎖！' : '新遺物解鎖！';
  $('unlockName').textContent = d.name;
  // 工單52 C2：寫它是幹嘛的＋「商店有 X% 機率出現」（X 照現在已解鎖的數量算，商店每一格）
  $('unlockText').innerHTML = `<div class="ul-what">${d.note}</div><div class="ul-odds">下一局開始，商店每一格有 <b>${unlockOddsPct(id)}%</b> 機率出現${d.name}</div>`;
  const cv = $('unlockArt');
  paintShape(cv, { id, tier: 1, rot: 0 }); // 工單59 C1：圖＋佔格形狀（格線、★）
  $('unlockScreen').classList.remove('hidden');
}
$('unlockOk').addEventListener('click', nextUnlockCard);
// 工單52 C3：道具詳細頁（天賦卡、解鎖卡、機率圖表裡的道具名字點了開這頁）：圖、名字、怎麼打／做什麼、一階數字、佔幾格（形狀）
function itemPageHTML(id) {
  const d = ITEMS[id], atk = d.kind === 'atk', el = d.born || d.elemOf;
  // 工單65 B：名字一律白色；屬性字可點
  let h = `<div class="ip-head"><div><b class="k-name no-ec">${d.name}</b><small>${atk ? '武器' : '遺物'}${el ? `・${kw(el, `${ELEMS[el].name}屬性`)}` : ''}</small></div></div>`;
  h += `<div class="ip-say">${d.note || ''}</div>`;
  const rows = [];
  if (atk) {
    rows.push(['單發', `<b>${fmtNum(d.dmg[0])}</b>（一階）`]);
    rows.push(['攻速', `一秒 <b>${perSec(d.every)}</b> 下`]);
    const r0 = weaponAreaR(id, 1); if (r0) rows.push([`<span class="nowrap">${kw('area', '範圍')}</span>`, `<b>${areaWord(r0)}</b>`]); // 工單65 #13：不折行
    if (WEAPON_PASSIVE[id] && d.born) rows.push([kw('passive', '被動', 'pv-tag'), WEAPON_PASSIVE[id].say + pvNeedCrit(id)]); // 工單66 B1 // 工單54 C4
  } else {
    let m = ''; try { m = relicMain(id, 1); } catch (e) { m = ''; }
    rows.push(['放哪', `${kw('adj', '貼著')}武器才有用`]); // 工單65 B5：遺物第一行寫放哪
    if (m) rows.push(['效果', `${m}（一階）`]);
  }
  rows.push(['佔格', `<span class="ip-shape">${d.cells.length} 格</span>`]);
  if (!itemOpen(id)) { // 工單70 #6：還沒解鎖的道具：寫要點哪個天賦
    const tc = typeof TALENT_BOARD !== 'undefined' ? [...TALENT_BOARD.byId.values()].find(c => itemUnlockIds(c).includes(id)) : null;
    if (tc) h += `<div class="ip-lockline">${iconHTML('ic_lock', '🔒')} 點「${tc.def.name}」天賦解鎖</div>`;
  }
  h += rows.map(([k, v]) => `<div class="ip-row"><span>${k}</span><span>${v}</span></div>`).join('');
  h = `<div class="tt-top"><div class="tt-l">${h}</div><canvas class="tt-shape" id="ipShape"></canvas></div>`; // 工單59 C1：字在左、圖＋佔格在右（原本上面大圖、下面形狀合成一張）
  h += '<button type="button" class="go ip-ok" id="ipOk">知道了</button>';
  return h;
}
function showItemPage(id) {
  if (!ITEMS[id]) return;
  let ov = $('itemPage');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'itemPage'; ov.className = 'overlay item-page hidden';
    ov.innerHTML = '<div class="ad-box ip-box" id="ipBox"></div>';
    stageEl.appendChild(ov);
    ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.closest('#ipOk')) ov.classList.add('hidden'); });
  }
  $('ipBox').innerHTML = itemPageHTML(id);
  paintShape($('ipShape'), { id, tier: 1, rot: 0 });
  ov.classList.remove('hidden');
}
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('.item-link'); if (a) { ev.stopPropagation(); showItemPage(a.dataset.item); } }, true);
// 工單18：遊戲自己的確認視窗（全遊戲不用瀏覽器的 alert／confirm／prompt）
function askBox(o, onOk, onNo) {
  $('askTitle').textContent = o.title || '確定嗎？';
  $('askText').textContent = o.text || '';
  $('askOk').textContent = o.ok || '確定';
  $('askNo').textContent = o.no || '取消';
  $('askOk').classList.toggle('danger', !!o.danger);
  $('askScreen').classList.remove('hidden');
  const close = () => { $('askScreen').classList.add('hidden'); $('askOk').onclick = null; $('askNo').onclick = null; };
  $('askOk').onclick = () => { close(); if (onOk) onOk(); };
  $('askNo').onclick = () => { close(); if (onNo) onNo(); };
}
window.alert = msg => toast(String(msg)); // 萬一還有地方呼叫，也不跳瀏覽器視窗
window.confirm = () => false;
window.prompt = () => null;
$('btnEndless').addEventListener('click', beginEndless);
// 基地造型：預設 A103 駭客；工單46：七日登入第 3 天 A106 睡衣宅宅、第 7 天 A104 埃及祭司
function ownedSkins() { return Object.keys(SKINS).filter(k => SKINS[k].open || (META.skins || []).includes(k)); }
function renderSkinBtn() {
  const k = SKINS[META.skin] && ownedSkins().includes(META.skin) ? META.skin : 'A103';
  $('skinImg').src = `img/${SKINS[k].img}.png?v=${ART_V}`;
  $('skinName').textContent = '造型'; $('btnSkin').title = `造型：${SKINS[k].name}`; // 工單53 V2：直排小按鈕只寫「造型」
}
$('btnSkin').addEventListener('click', () => {
  if (META.skinNew) { META.skinNew = false; saveMeta(); renderDots(); }
  const own = ownedSkins();
  if (own.length < 2) { toast('目前只有這一款造型'); return; }
  const i = own.indexOf(META.skin || 'A103');
  META.skin = own[(i + 1) % own.length]; saveMeta();
  renderSkinBtn();
  toast(`基地造型：${SKINS[META.skin].name}`);
});
// 輸了的畫面：看廣告回溯（回到這一波開打前、基地回半血）、看廣告晶片翻倍
function renderLoseAds() {
  const canRw = !!G.rewindSnap && G.rewinds < rewindMax();
  $('btnRewind').classList.toggle('hidden', !canRw);
  $('btnRewind').innerHTML = `${adFree() ? '' : '📺 '}回到這一波開打前<small>基地回半血・這局還剩 ${rewindMax() - G.rewinds} 次</small>`;
  $('btnDouble').classList.toggle('hidden', !!G.doubled || !(G.runShards > 0));
  $('btnDouble').innerHTML = `${adFree() ? '' : '📺 '}資料晶片翻倍<small>+${G.runShards}</small>`;
}
function rewind() {
  const snap = G.rewindSnap;
  if (!snap || G.phase !== 'lost' || G.rewinds >= rewindMax()) return;
  const n = G.rewinds + 1, shards = G.runShards, doubled = G.doubled;
  applySave(JSON.parse(JSON.stringify(snap)));
  G.rewinds = n; G.runShards = Math.max(G.runShards, shards); G.doubled = doubled;
  G.life = Math.min(G.maxLife, G.life + Math.ceil(G.maxLife * ADS.rewindHeal));
  META.runs = Math.max(0, META.runs - 1); saveMeta();
  $('loseScreen').classList.add('hidden');
  G.paused = false;
  saveGame();
  G.banner = { text: '回到開打前', t: 1.6, gold: true };
  renderUI();
}
$('btnRewind').addEventListener('click', () => showAd('回到這一波開打前', rewind));
$('btnDouble').addEventListener('click', () => showAd('資料晶片翻倍', () => {
  if (G.doubled) return;
  META.shards += G.runShards; G.dblAdd = G.runShards; G.runShards *= 2; G.doubled = true; saveMeta();
  renderShardBreak('lose');
  renderLoseAds();
}));
// 每一波一次：看廣告免費刷新商店（不算在刷新次數裡）
function adReroll() {
  if (G.phase !== 'shop' || G.freeReroll >= ADS.freeRerollPerWave || allLocked()) return;
  showAd('免費刷新商店', () => { G.freeReroll++; rollShop(true); hideTip(); renderUI(); });
}
$('btnAdReroll').addEventListener('click', ev => { ev.stopPropagation(); adReroll(); });
function placeAdReroll() {
  const b = $('btnAdReroll'), r = $('btnReroll');
  const show = G && G.phase === 'shop' && !G.paused && G.freeReroll < ADS.freeRerollPerWave && !r.classList.contains('hidden') && r.offsetParent;
  b.classList.toggle('hidden', !show);
  b.disabled = !!(G && G.phase === 'shop' && allLocked());
  if (!show) { r.style.removeProperty('padding-right'); fitReroll(r); return; }
  const st = $('stage').getBoundingClientRect(), rr = r.getBoundingClientRect(), k = st.width / $('stage').offsetWidth || 1;
  const bw = Math.min(118, rr.width / k * 0.4), bh = Math.min(34, rr.height / k - 8); // 放在刷新按鈕裡面的右邊
  r.style.setProperty('padding-right', `${bw + 14}px`, 'important'); // 工單63：按鈕外觀（A169）的 padding 有 !important；工單17：免費刷新蓋在右邊，「刷新／天賦解鎖」字移到左邊那塊，不會被蓋住
  b.style.width = `${bw}px`; b.style.height = `${bh}px`; b.style.left = `${(rr.right - st.left) / k - bw - 6}px`; b.style.top = `${(rr.top - st.top) / k + (rr.height / k - bh) / 2 - 2}px`;  fitReroll(r); // 工單63：往上 2，對齊膠囊亮面（底下 15% 是深色底座）
}
// 工單62：「?」搬到刷新鈕右邊後刷新鈕變窄：字（刷新、價錢、天賦解鎖）一起等比例縮到放得下（最小 0.7 倍）
function fitReroll(r) {
  const kids = [...r.querySelectorAll('small, .price')];
  r.style.fontSize = ''; kids.forEach(e => { e.style.fontSize = ''; });
  if (!r.offsetParent) return;
  const base = [parseFloat(getComputedStyle(r).fontSize), ...kids.map(e => parseFloat(getComputedStyle(e).fontSize))];
  const over = () => { const g = document.createRange(); g.selectNodeContents(r); const a = g.getBoundingClientRect(), b = r.getBoundingClientRect(); const kk = b.width / (r.offsetWidth || b.width) || 1; const ad = $('btnAdReroll'), adL = ad && !ad.classList.contains('hidden') ? ad.getBoundingClientRect().left - 4 * kk : Infinity; return a.right > Math.min(adL, b.right - parseFloat(getComputedStyle(r).paddingRight) * kk + 1) || r.scrollWidth > r.clientWidth + 1; }; // 工單69 五.1：字最右邊要在免費刷新鈕左邊 4px 以前 // 工單68 #4：右邊留白要乘畫面縮放（430 大手機原本少算、字被免費刷新蓋到）
  const minS = 12; // 工單68 #4：「剩幾次／天賦解鎖」小字最小 12（375 小手機約 11.4 像素），其他字照舊縮；縮到底還放不下：小字前面的空隙縮小（class stack），再縮其他字
  r.classList.remove('stack', 'noprice');
  for (let q = 0.95; over() && q >= 0.599; q -= 0.05) { r.style.fontSize = Math.max(minS, base[0] * q) + 'px'; kids.forEach((e, i) => { e.style.fontSize = Math.max(minS, base[i + 1] * q) + 'px'; }); } // 工單69：每個字都不小於 12（畫面自動檢查：375 寬也要 11px 以上） // 工單63：圖示佔掉左邊，最小放寬到 0.6 倍
  if (over()) { r.classList.add('stack'); r.style.fontSize = ''; kids.forEach((e, i) => { e.style.fontSize = e.tagName === 'SMALL' ? minS + 'px' : ''; }); for (let q = 0.95; over() && q >= 0.599; q -= 0.05) { r.style.fontSize = Math.max(minS, base[0] * q) + 'px'; kids.forEach((e, i) => { if (e.tagName !== 'SMALL') e.style.fontSize = Math.max(minS, base[i + 1] * q) + 'px'; }); } }
  if (over() && r.classList.contains('locked-feat')) r.classList.add('noprice'); // 工單69：還沒解鎖、字還是壓到免費刷新：價錢先藏（沒解鎖本來也不能刷）
}
// 去除廣告：一次買斷
$('btnNoAds').addEventListener('click', () => showPay('去除廣告（一次買斷）', NO_ADS_PRICE, () => { META.noAds = true; saveMeta(); toast('已去除廣告，獎勵直接給'); renderHome(); }));

/* ---------------- 工單15：7 天登入（斷掉不歸零，第 7 天後再從第 1 天） ----------------
   工單19：第 1～6 天晶片、第 7 天奇點編譯洗盤券；主畫面有小按鈕（有東西可以領亮紅點），點進去看後面幾天
   META.login = { day: 哪天輪到的, n: 第幾天, got: 這天領了沒 } */
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
const LOGIN_DAYS = LOGIN_CHIPS.length + 1;
function loginCanClaim() { return !!(META.login && META.login.n && META.login.got === false); }
function checkLogin() {
  const t = todayStr();
  if (!META.login) META.login = { day: '', n: 0 };
  if (META.login.got === undefined) META.login.got = true; // 舊存檔：以前一跳出來就自動給了
  if (META.login.day === t) return false;
  META.login.day = t;
  META.login.n = (META.login.n % LOGIN_DAYS) + 1;
  META.login.got = false;
  // 買了去除廣告的：每天登入自動算看過一次「天賦第 2 頁」廣告
  if (META.noAds) talPageAdMark(true);
  saveMeta();
  openLogin();
  return true;
}
// 工單46：那天送的造型（已經有了就回 null，照舊送晶片）
function loginSkinOf(d) { const k = LOGIN_SKIN[d]; return k && SKINS[k] && !(META.skins || []).includes(k) ? k : null; }
function loginSkinHTML(k) { return `<img class="ld-skin" src="img/${SKINS[k].img}.png?v=${ART_V}" alt="">${SKINS[k].name}`; }
function loginRewardHTML(i) {
  const d = i + 1, sk = loginSkinOf(d);
  if (d === LOGIN_DAYS) return `${sk ? loginSkinHTML(sk) + '<i>＋</i>' : ''}<span class="ld-ticket">🎟</span>${LOGIN_DAY7.short}`;
  return sk ? loginSkinHTML(sk) : iconHTML('ic_shard', '💎') + LOGIN_CHIPS[i];
}
function loginRewardText(d) {
  const sk = loginSkinOf(d);
  if (d === LOGIN_DAYS) return `${sk ? `${SKINS[sk].name}造型＋` : ''}${LOGIN_DAY7.name}`;
  return sk ? `${SKINS[sk].name}造型` : `${LOGIN_CHIPS[d - 1]} 晶片`;
}
function openLogin() {
  if (!META.login) META.login = { day: '', n: 0, got: true };
  const n = META.login.n || 0, can = loginCanClaim();
  $('loginDays').innerHTML = Array.from({ length: LOGIN_DAYS }, (_, i) => {
    const d = i + 1, got = d < n || (d === n && !can), now = d === n && can;
    return `<div class="ld${got ? ' got' : now ? ' now' : ''}${i === LOGIN_CHIPS.length ? ' big' : ''}${loginSkinOf(d) ? ' has-skin' : ''}"><small>第${d}天</small><b>${loginRewardHTML(i)}</b></div>`;
  }).join('');
  const next = (n % LOGIN_DAYS) + 1;
  $('loginSub').textContent = can
    ? `今天是第 ${n} 天：${loginRewardText(n)}${n === LOGIN_DAYS ? `（洗盤券${LOGIN_DAY7.note}）` : '（斷掉不歸零）'}`
    : `今天的已經領了。明天是第 ${next} 天（${loginRewardText(next)}）`;
  $('loginNote').textContent = `第 7 天大獎：${loginRewardText(LOGIN_DAYS)}（洗盤券${LOGIN_DAY7.note}）・洗盤券你有 ${META.tickets || 0} 張`;
  $('btnLoginOk').textContent = can ? '領取' : '關閉';
  $('loginScreen').classList.remove('hidden');
}
function claimLogin() {
  if (!loginCanClaim()) return;
  const n = META.login.n;
  const sk = loginSkinOf(n); // 工單46：送造型（已經有的不重發）
  if (sk) { META.skins = (META.skins || []).concat(sk); META.skinNew = true; }
  if (n === LOGIN_DAYS) { META.tickets = (META.tickets || 0) + LOGIN_DAY7.ticket; toast(`拿到 ${sk ? `${SKINS[sk].name}造型＋` : ''}${LOGIN_DAY7.name} ×${LOGIN_DAY7.ticket}（${LOGIN_DAY7.note}）`); }
  else if (sk) toast(`拿到新造型：${SKINS[sk].name}（主畫面「造型」按鈕換）`);
  else { META.shards += LOGIN_CHIPS[n - 1]; toast(`拿到 ${LOGIN_CHIPS[n - 1]} 資料晶片`); }
  META.login.got = true;
  saveMeta();
}
$('btnLoginOk').addEventListener('click', () => { claimLogin(); $('loginScreen').classList.add('hidden'); renderHome(); });
$('loginClose').addEventListener('click', () => { $('loginScreen').classList.add('hidden'); renderHome(); });
$('btnLogin').addEventListener('click', openLogin);

/* ---------------- 工單15：過場動畫（文字＋簡單畫面，可以跳過） ---------------- */
function playCutscene(key, then) {
  const S = CUTSCENES[key];
  if (!S) { if (then) then(); return; }
  if (!META.cuts) META.cuts = [];
  if (!META.cuts.includes(key)) { META.cuts.push(key); saveMeta(); }
  const box = $('cutScreen'), txt = $('cutText');
  const was = G.paused; G.paused = true;
  box.className = `overlay cut scene-${S.scene}${S.pic ? ' has-pic' : ''}`;
  // 工單27：過場插圖（上半部放圖、慢慢推近；字幕在下面）
  $('cutPic').classList.toggle('hidden', !S.pic);
  if (S.pic) { const im = $('cutPicImg'); im.src = `img/${S.pic}.jpg?v=${ART_V}`; im.style.animation = 'none'; void im.offsetWidth; im.style.animation = ''; }
  let i = 0, stage = 0;
  const draw = () => {
    if (stage === 0) {
      txt.innerHTML = S.lines.slice(0, i + 1).map((l, k) => `<p class="${k === i ? 'new' : ''}${l.startsWith('駭客') ? ' me' : ''}">${l}</p>`).join('');
      $('cutNext').textContent = i < S.lines.length - 1 || S.admin ? '點一下繼續' : '點一下開始';
    } else {
      txt.innerHTML = `<p class="admin">${S.admin}</p>`;
      $('cutNext').textContent = '點一下關閉';
    }
  };
  const close = () => { box.classList.add('hidden'); box.onclick = null; $('cutSkip').onclick = null; G.paused = was; if (then) then(); };
  const flashEgg = () => { // 《起點》彩蛋：閃 1 秒「上一位管理員」
    txt.innerHTML = `<p class="admin egg">${S.egg}</p>`;
    setTimeout(() => { if (!box.classList.contains('hidden')) draw(); }, 1000);
  };
  box.onclick = ev => {
    if (ev.target.id === 'cutSkip') return;
    if (stage === 0 && i < S.lines.length - 1) { i++; draw(); return; }
    if (stage === 0 && S.admin) { stage = 1; draw(); if (S.egg) setTimeout(() => { if (stage === 1 && !box.classList.contains('hidden')) flashEgg(); }, 900); return; }
    close();
  };
  $('cutSkip').onclick = ev => { ev.stopPropagation(); close(); };
  draw();
  box.classList.remove('hidden');
}

/* ---------------- 工單15：新手教學（只教「拖武器進背包」和「兩個一樣的疊起來合成」，手指提示一次約 10 秒） ---------------- */
function tutOn() { return !META.tut && (META.runs === 0 || !!META.tutReplay); } // 工單67：設定「重看教學」後下一局再教一次
// 工單52 E1（董事長 12/17 定）：教學每一步完全鎖住——其他地方變暗、只亮要操作的東西、手指示範，沒做完這一步別的都點不了
//   第 1 步：把商店的無人機拖到背包那台無人機上（疊起來＝合成）；第 2 步：按「開戰」
// 工單67：同一套框架再教三件事（每件只教一次，記在 META）：
//   relic  遺物貼編譯邊（tutRelic）：背包有帶編譯邊、還沒亮的武器時，商店放一件同色屬性遺物（沒有就換一格保底），手指從遺物拖到邊外那格
//   death  第一次輸（tutDeath）：主畫面 → 天賦 → 點一格（晶片不夠送一次，tutGift）→ 點亮 → 返回 → 開始
//   ctrlc  第一次王招掃描（tutCtrlC）：掃描框縮到底那一下停住，只亮 Ctrl+C
//   讀舊存檔、狀態對不上：那一步直接跳過（記成教過了）
let tutLock = null; // { kind, step, ... }
const TUT_AC = t => `<b class="ac">${t}</b>`; // 動作青、數字黃（b）、屬性字屬性色
const TUT_EL = el => `<b style="color:${ELEMS[el] ? ELEMS[el].color : '#ffd34d'}">${ELEMS[el] ? ELEMS[el].name : ''}</b>`;
const TUT_SAY = ['', '把商店的<b>無人機</b><br>拖到背包裡的<b>無人機</b>上<br>兩個一樣的疊在一起＝<b>合成</b>', '合成好了！按<b>開戰</b>'];
const TUT_TXT = {
  relic: L => `把${TUT_EL(L.el)}<b>遺物</b>${TUT_AC('貼')}在同色的<b>邊</b>上<br>武器就會帶上${TUT_EL(L.el)}屬性`,
  relicOk: () => `${TUT_AC('屬性上身！')}`,
  home: () => `晶片可以點<b>天賦</b>，越點越強<br>先回${TUT_AC('主畫面')}`,
  tal: () => `晶片可以點<b>天賦</b>，越點越強<br>按${TUT_AC('天賦')}`,
  cell: L => `${TUT_AC('點這格')}（<b>${L.cost}</b> 晶片）`,
  light: L => `按${TUT_AC('點亮')}（<b>${L.cost}</b> 晶片）`,
  back: () => `變強了！按${TUT_AC('返回')}`,
  start: () => `變強了！${TUT_AC('再打一次')}`,
  ctrlc: () => `王要放招了！<br>現在按 ${TUT_AC('Ctrl+C')} 打斷`,
};
const TUT_HI = ['home', 'tal', 'cell', 'light', 'back', 'start']; // 這幾步在主畫面／天賦盤上：遮罩要蓋在那些畫面上面
// 工單75 一：現在開著的跳出視窗（王關預告、廣告、機率表、統計、道具頁…全部算；主畫面、天賦頁、設定、輸的畫面這種整頁的不算）。
// 規則：有視窗開著，教學先不開始；教學已經鎖住時，視窗照樣關得掉、遮罩先讓開
const TUT_PAGES = ['homeScreen', 'talentScreen', 'startScreen', 'setScreen', 'loseScreen'];
function tutPop() { for (const e of document.querySelectorAll('.overlay:not(.hidden)')) if (!TUT_PAGES.includes(e.id) && e.getClientRects().length) return e; return null; }
let tutPopT = 0;
function tutWait(fn) { if (!tutPop()) return false; clearTimeout(tutPopT); tutPopT = setTimeout(fn, 200); return true; } // 有視窗：等一下再試
// 王招一開始：會蓋住戰場的資料視窗自動關掉（bossqte.js qteStart 呼叫）
function closeInfoPops() { for (const id of ['dmgPanel', 'oddsPanel', 'itemPage']) { const e = $(id); if (e) e.classList.add('hidden'); } if (!$('statsPanel').classList.contains('hidden')) hideStats(); }
// 保險：教學鎖住、又連續 TUT_LOST 秒找不到可以按的目標 → 自動解開。目標還在、玩家只是慢慢看，不會解開
const TUT_LOST = 3;
let tutLostT = 0, tutLastT = 0;
function tutLost(holes) {
  const now = performance.now(), dt = Math.min(0.1, (now - tutLastT) / 1000), L = tutLock; tutLastT = now;
  let ok = !!L.ok || !!(drag && drag.it) || !!tutPop();
  if (!ok && holes.length) { // 目標中間真的點得到
    const r = holes[0], st = stageEl.getBoundingClientRect(), k = st.width / stageEl.offsetWidth || 1;
    const clientX = st.left + (r.x + r.w / 2) * k, clientY = st.top + (r.y + r.h / 2) * k, target = document.elementFromPoint(clientX, clientY);
    ok = !!target && tutAllowed({ target, type: 'pointerdown', clientX, clientY });
    if (ok && L.kind === 'relic' && target.closest(`#card${L.i}`)) ok = !!G.shop[L.i]; // 卡片空了＝沒東西可以拖
  }
  tutLostT = ok ? 0 : tutLostT + dt;
  return tutLostT > TUT_LOST;
}
function tutFree() { const k = tutLock.kind; if (k === 'first') tutDone(); else tutEnd({ relic: 'tutRelic', death: 'tutDeath', ctrlc: 'tutCtrlC' }[k]); }
function tutStart() {
  if (tutLock || !tutOn() || G.phase !== 'shop') return;
  if (tutWait(tutStart)) return;
  if (!G.shop[0] || G.shop[0].id !== 'drone' || !G.items.some(i => i.id === 'drone' && i.tier === 1)) { tutDone(); return; } // 狀態對不上（讀檔等）：不教
  tutLock = { kind: 'first', step: 1 };
  tutShow();
}
function tutShow() { tutLostT = 0; tutLastT = performance.now(); $('tutHint').classList.remove('hidden'); tutTick(); }
function tutStageRect(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  return tutClientRect(r.left, r.top, r.width, r.height);
}
function tutClientRect(x, y, w, h) {
  const st = stageEl.getBoundingClientRect(), k = st.width / stageEl.offsetWidth || 1;
  return { x: (x - st.left) / k, y: (y - st.top) / k, w: w / k, h: h / k };
}
function tutPackRect(cx, cy, cw = 1, ch = 1) { // 背包格子（cx, cy）→ 舞台座標
  const b = packCanvas.getBoundingClientRect(), sc = b.width / PACK_W, { gx, gy } = gridOrigin();
  return tutClientRect(b.left + (gx + cx * CELL) * sc, b.top + (gy + cy * CELL) * sc, cw * CELL * sc, ch * CELL * sc);
}
function tutDroneRect() {
  const it = G.items.find(i => i.id === 'drone'); if (!it) return null;
  return tutPackRect(it.x, it.y, it.w, it.h);
}
function tutTalRect(id) { // 天賦盤上那一格（圓）→ 舞台座標的方框
  const c = TALENT_BOARD.byId.get(id); if (!c) return null;
  const sc = talScale(), r = talRect(), p = talPos(c), R = TV.S * TV.k * TAL_NODE * talNodeK(c) * 1.25;
  return tutClientRect(r.left + (p.x - R) * sc, r.top + (p.y - R) * sc, 2 * R * sc, 2 * R * sc);
}
function tutPackPt(ev) { const b = packCanvas.getBoundingClientRect(), sc = b.width / PACK_W; return { x: (ev.clientX - b.left) / sc, y: (ev.clientY - b.top) / sc }; }
function tutHoles() {
  const L = tutLock;
  if (!L) return [];
  if (L.kind === 'first') return L.step === 1 ? [tutStageRect($('card0')), tutDroneRect()].filter(Boolean) : [tutStageRect($('btnGo'))].filter(Boolean);
  if (L.kind === 'relic') {
    const w = G.items.find(i => i.uid === L.w);
    if (L.ok) return w ? [tutPackRect(w.x, w.y, w.w, w.h)] : [];
    const rel = G.items.find(i => ITEMS[i.id].elemOf === L.el); // 已經買進背包（放錯位置）：從它拖
    const from = rel ? tutPackRect(rel.x, rel.y, rel.w, rel.h) : tutStageRect($(`card${L.i}`));
    return [from, tutPackRect(L.tx, L.ty)].filter(Boolean);
  }
  if (L.kind === 'ctrlc') return [tutStageRect($('hk_c'))].filter(Boolean);
  const at = { home: () => tutStageRect($('btnToHome')), tal: () => tutStageRect($('btnUpg')), cell: () => tutTalRect(L.id), light: () => tutStageRect($('btnTalLight')), back: () => tutStageRect(document.querySelector('#talentScreen [data-back]')), start: () => tutStageRect($('btnStart')) }[L.step];
  return at ? [at()].filter(Boolean) : [];
}
function tutText(L) {
  if (L.kind === 'first') return TUT_SAY[L.step];
  if (L.kind === 'relic') return L.ok ? TUT_TXT.relicOk() : TUT_TXT.relic(L);
  if (L.kind === 'ctrlc') return TUT_TXT.ctrlc();
  return TUT_TXT[L.step](L);
}
// 每一幀：換步驟、畫遮罩和手指；狀態對不上就跳過
function tutStep() {
  const L = tutLock;
  if (L.kind === 'first') {
    if (L.step === 1 && G.items.some(i => i.id === 'drone' && i.tier >= 2)) L.step = 2; // 合成好了 → 下一步
    if (G.phase !== 'shop') return tutDone();
  } else if (L.kind === 'relic') {
    const w = G.items.find(i => i.uid === L.w);
    if (G.phase !== 'shop' || !w || !w.edge) return tutEnd('tutRelic');
    if (!L.ok && syncInfo().lit[w.uid]) { L.ok = performance.now(); if (typeof sfx === 'function') sfx('edge'); }
    if (L.ok && performance.now() - L.ok > 1300) return tutEnd('tutRelic');
    const has = G.shop[L.i] && ITEMS[G.shop[L.i].id].elemOf === L.el || [...G.items, ...(G.reserve || [])].some(i => i && ITEMS[i.id].elemOf === L.el);
    if (!L.ok && !has) return tutEnd('tutRelic'); // 遺物不見了（賣掉等）：不教了
  } else if (L.kind === 'ctrlc') {
    if (!G.qte || G.qte.phase !== 'scan' || G.phase !== 'fight') return tutEnd('tutCtrlC');
  } else if (L.kind === 'death') {
    const vis = id => !$(id).classList.contains('hidden');
    if (L.step === 'home' && vis('homeScreen')) L.step = 'tal';
    if (L.step === 'tal') {
      if (vis('talentScreen')) { L.step = 'cell'; tutTalFocus(L); }
      else if (!vis('homeScreen')) return tutEnd('tutDeath');
    }
    if (L.step === 'cell' || L.step === 'light') {
      if (!vis('talentScreen')) return tutEnd('tutDeath');
      if (isLit(L.id)) L.step = 'back';
      else L.step = TV.sel === L.id ? 'light' : 'cell';
    }
    if (L.step === 'back' && !vis('talentScreen')) L.step = vis('homeScreen') ? 'start' : 'done';
    if (L.step === 'start' && !vis('homeScreen')) L.step = 'done';
    if (L.step === 'done') return tutEnd('tutDeath');
  }
  return true;
}
function tutTick() {
  if (!tutLock) return;
  if (tutStep() !== true) return;
  const L = tutLock, hi = L.kind === 'death', pop = tutPop();
  let cv = $('tutMask');
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'tutMask'; cv.className = 'tut-mask'; stageEl.appendChild(cv); }
  const h = $('tutHint');
  cv.classList.toggle('hi', hi); h.classList.toggle('hi', hi);
  cv.style.display = h.style.display = pop ? 'none' : ''; // 有小視窗（登入獎勵、解鎖卡、問答）：先讓玩家關掉，教學等一下再出來
  const W = STAGE_W, H = STAGE_H, dpr = Math.min(2, (window.devicePixelRatio || 1) * stageK);
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(0, 0, W, H);
  const holes = tutHoles(), t = performance.now() / 1000;
  if (tutLost(holes)) return tutFree(); // 工單75：保險
  c.globalCompositeOperation = 'destination-out';
  for (const r of holes) { roundRect(c, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10); c.fill(); }
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = L.ok ? 'rgba(61,255,140,.95)' : `rgba(255,211,77,${0.7 + 0.3 * Math.sin(t * 5)})`; c.lineWidth = 3;
  for (const r of holes) { roundRect(c, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10); c.stroke(); }
  // 手指示範：拖曳＝從第一個洞拖到第二個；只有一個洞＝點它
  const [A, B] = holes.length > 1 ? holes : [holes[0], holes[0]];
  const say = h.querySelector('.tut-say'), key = `${L.kind}|${L.step}|${L.ok ? 1 : 0}`;
  if (say.dataset.step !== key) { say.dataset.step = key; say.innerHTML = tutText(L); }
  h.classList.toggle('tap', holes.length < 2); h.classList.toggle('no-hand', !!L.ok || !A);
  if (A && B) {
    h.style.setProperty('--ax', `${A.x + A.w / 2}px`); h.style.setProperty('--ay', `${A.y + A.h / 2}px`);
    h.style.setProperty('--bx', `${B.x + B.w / 2}px`); h.style.setProperty('--by', `${B.y + B.h / 2}px`);
  }
  tutSayPlace(say, holes);
  requestAnimationFrame(tutTick);
}
// 說明字放哪：預設上面；會蓋到要點的地方就換到洞的下面（或上面）
const TUT_AVOID = '#talentScreen:not(.hidden) #talLegend, #talentScreen:not(.hidden) .tal-legend-ic'; // 工單68 #8：字框也不要蓋到天賦盤的顏色圖例
function tutSayPlace(say, holes) {
  const sh = say.offsetHeight || 60, av = [...document.querySelectorAll(TUT_AVOID)].filter(e => e.offsetParent !== null).map(tutStageRect).filter(Boolean);
  const hit = y => holes.some(r => y < r.y + r.h + 46 && y + sh > r.y - 8) || av.some(r => y < r.y + r.h + 6 && y + sh > r.y - 6);
  let y = 54;
  if (hit(y)) {
    const cand = [...holes.map(r => r.y + r.h + 56), ...av.map(r => r.y + r.h + 8)].sort((a, b) => a - b).find(c => !hit(c) && c + sh < STAGE_H - 8);
    const hiY = Math.min(...holes.map(r => r.y)) - sh - 18;
    y = cand != null ? cand : Math.max(8, hiY);
  }
  if (say.dataset.y !== String(Math.round(y))) { say.dataset.y = String(Math.round(y)); say.style.top = `${y}px`; }
}
// 沒輪到的地方點不了（拖曳中的移動、放開不擋）
function tutAllowed(ev) {
  const L = tutLock;
  if (!L) return true;
  const t = ev.target;
  if (!t || !t.closest) return false;
  if (t.closest('#testBtn') || t.closest('#cheatPanel') || t.closest('.rep-screen')) return true; // 測試用的回報、作弊面板不擋
  { const o = t.closest('.overlay'); if (o && !TUT_PAGES.includes(o.id)) return true; } // 工單75：開著的視窗一定關得掉
  if (L.kind === 'first') return L.step === 1 ? !!t.closest('#card0') : !!t.closest('#btnGo');
  if (L.kind === 'relic') {
    if (L.ok) return false;
    if (t.closest(`#card${L.i}`)) return true;
    if (t === packCanvas && ev.type === 'pointerdown') { const it = itemAtPt(tutPackPt(ev)); return !!(it && ITEMS[it.id].elemOf === L.el); } // 買錯位置：可以拖那件遺物
    return false;
  }
  if (L.kind === 'ctrlc') { if (t.closest('#hk_c')) { G.hk = G.hk || { c: 0, z: 0, b: 0 }; G.hk.c = 0; return true; } return false; }
  const sel = { home: '#btnToHome', tal: '#btnUpg', cell: '#talCanvas', light: '#btnTalLight,#talCanvas', back: '#talentScreen [data-back]', start: '#btnStart' }[L.step];
  return !!(sel && t.closest(sel));
}
for (const type of ['pointerdown', 'click']) window.addEventListener(type, ev => { if (!tutAllowed(ev)) { ev.stopPropagation(); ev.preventDefault(); } }, true);
function tutClear() {
  tutLock = null;
  const m = $('tutMask'); if (m) m.remove();
  const h = $('tutHint'); h.classList.add('hidden'); h.classList.remove('hi', 'tap', 'no-hand'); h.style.display = '';
  const say = h.querySelector('.tut-say'); say.style.top = ''; say.dataset.y = ''; say.dataset.step = '';
}
function tutDone() { // 第一段（合成、開戰）教完
  const was = tutLock && tutLock.kind === 'first';
  if (tutLock && !was) return; // 別的教學在跑：不動
  const h = $('tutHint');
  if (!was && h.classList.contains('hidden') && META.tut) return;
  tutClear();
  if (!META.tut) { META.tut = true; saveMeta(); }
}
function tutEnd(flag) { // 工單67 那三段教完（或跳過）
  tutClear();
  if (!META[flag]) META[flag] = 1;
  if (flag === 'tutDeath') delete META.tutReplay;
  saveMeta();
}
// ---- 遺物貼編譯邊：商店裡、背包有沒亮的編譯邊、邊外那格空著 ----
function tutRelicCheck() {
  if (tutLock || META.tutRelic || G.phase !== 'shop' || G.paused || (drag && drag.it) || G.edgePick || G.table && G.table.length) return;
  if (SCREENS.some(k => !$(k).classList.contains('hidden')) || tutPop()) return;
  const lit = syncInfo().lit;
  for (const w of G.items) {
    if (ITEMS[w.id].kind !== 'atk' || !w.edge || lit[w.uid] || !ELEM_RELIC[w.edge.el]) continue;
    const L = edgeLocal(w); if (!L) continue;
    const tx = w.x + L.x + EDGE_DIRS[L.dir][0], ty = w.y + L.y + EDGE_DIRS[L.dir][1];
    if (!isOpen(tx, ty) || itemAt(tx, ty)) continue;
    const el = w.edge.el, rid = ELEM_RELIC[el];
    let i = G.shop.findIndex((o, k) => o && k < G.slots && ITEMS[o.id].elemOf === el);
    if (i < 0) { // 沒自然出現：換一格保底（1 階、買得起才換）
      i = G.shop.findIndex((o, k) => k < G.slots && !(G.locks && G.locks[k]));
      if (i < 0) return;
      const o = { id: rid, tier: 1 };
      if (G.gold < shopPrice(o)) return;
      G.shop[i] = o; renderUI();
    }
    if (G.gold < shopPrice(G.shop[i])) return;
    if (typeof hintClose === 'function') hintClose();
    tutLock = { kind: 'relic', w: w.uid, el, i, tx, ty, ok: 0 };
    tutShow(); return;
  }
}
// ---- 第一次輸：結算畫面出來時呼叫 ----
function tutDeathStart() {
  if (tutLock || META.tutDeath || G.phase !== 'lost' || $('loseScreen').classList.contains('hidden')) return; // 工單75：等廣告關掉時可能已經回到開打前：下次輸再教
  if (tutWait(tutDeathStart)) return;
  const t = talState();
  if (t.lit.length > 1 && !META.tutReplay) { META.tutDeath = 1; saveMeta(); return; } // 舊存檔已經點過天賦：不教
  const cells = TALENT_BOARD.cells.filter(c => canReach(c.id)).sort((a, b) => a.cost - b.cost);
  const c = cells[0];
  if (!c || talFull()) { tutEnd('tutDeath'); return; }
  if (META.shards < c.cost) {
    if (META.tutGift) { tutEnd('tutDeath'); return; }
    const give = c.cost - META.shards;
    META.shards += give; META.tutGift = give; saveMeta(); // 晶片不夠點第一格：只送這一次
    setTimeout(() => toast(`送你 <b>${give}</b> 晶片，去點第一個天賦！`, 2600), 300);
  }
  tutLock = { kind: 'death', step: 'home', id: c.id, cost: c.cost };
  tutShow();
}
function tutTalFocus(L) { // 天賦盤打開時，把要點的那格移到畫面中間
  const c = TALENT_BOARD.byId.get(L.id); if (!c) return;
  TV.sel = null; TV.x = -c.px * TV.S * TV.k; TV.y = -c.py * TV.S * TV.k + 40; TV.ty = null;
  if (typeof renderTalCard === 'function') renderTalCard();
  if (typeof drawTalents === 'function') drawTalents();
}
// ---- 第一次王招掃描：bossqte.js 在框縮到底那一下呼叫 ----
function tutCtrlCWant() { return !META.tutCtrlC && hotkeyOn('c') && (!tutLock || tutLock.kind === 'ctrlc'); }
function tutCtrlCStart() {
  if (tutLock || tutPop()) return; // 工單75：有視窗開著先停著等（bossqte.js 每一格會再叫）
  if (G.hk) G.hk.c = 0;
  tutLock = { kind: 'ctrlc' };
  tutShow();
}
// ---- 設定「重看教學」／作弊面板「重置教學」：清掉記號，下一局重新教 ----
function tutReset() {
  for (const k of ['tut', 'tutRelic', 'tutDeath', 'tutCtrlC']) delete META[k];
  if (META.hintSeen) for (const k of ['sell', 'aimerge']) delete META.hintSeen[k];
  META.tutReplay = 1;
  META.qteSeen = {}; // 工單70 #21：王招第一次教學也重看
  saveMeta();
}
// 機器人、測試用：全部當成教過了
function tutSkipAll() { tutClear(); Object.assign(META, { tut: true, tutRelic: 1, tutDeath: 1, tutCtrlC: 1 }); META.hintSeen = Object.assign(META.hintSeen || {}, { sell: 1, aimerge: 1 }); }
setInterval(() => { if (typeof G !== 'undefined' && G && typeof META !== 'undefined' && META) tutRelicCheck(); }, 400);
$('btnTutAgain').addEventListener('click', () => { tutReset(); toast('好！下一局會從頭再教一次', 2200); });

/* ---------------- 主畫面、永久升級、選起點、設定後台 ---------------- */
const SCREENS = ['homeScreen', 'talentScreen', 'startScreen', 'setScreen'];
function showScreen(id) {
  for (const k of SCREENS) $(k).classList.toggle('hidden', k !== id);
  hideTip();
  if (id) {
    G.paused = true;
    $('pickScreen').classList.add('hidden');
    $('loseScreen').classList.add('hidden');
  }
  if (id === 'homeScreen') renderHome();
  if (id === 'talentScreen') { talUndoReset(); renderTalents(); } // 工單57 B2：每次進天賦頁，Ctrl+Z 從這裡算起
  if (id === 'startScreen') renderStart();
  if (id === 'setScreen') renderSettings();
}
function hasRun() {
  let saved = null;
  try { saved = localStorage.getItem(SAVE_KEY); } catch (e) { /* 無 */ }
  return !!G && G.phase !== 'lost' && G.phase !== 'clear' && saved !== null;
}
function renderHome() {
  $('homeBest').textContent = META.best ? `第 ${META.best} 波` : '—';
  $('homeShards').textContent = META.shards;
  const cont = hasRun();
  $('btnContinue').classList.toggle('hidden', !cont);
  $('contWave').textContent = cont ? `第${G.wave}波` : '';
  $('btnStart').classList.toggle('hidden', cont); // 工單57 A2／A4：有進度時右下是「繼續」，新的一局改點金字塔入口
  $('btnNoAds').classList.toggle('hidden', !!META.noAds);
  if (!META.mainClear && (META.bossNew || []).includes(CHAPTER_N)) { META.mainClear = true; saveMeta(); } // 舊存檔：以前打倒過第 12 章的王，算已通關
  $('btnEndless').classList.toggle('hidden', !endlessOn());
  $('endlessBest').textContent = META.endlessBest ? `最高第 ${META.endlessBest} 波` : '';
  renderSkinBtn();
  renderDots();
}
// 工單18 紅點提示：「有事可做」的地方（天賦有晶片點得起的格、拿到新造型還沒看）；點過或晶片不夠就消失
function setDot(el, on) {
  if (!el) return;
  let d = el.querySelector(':scope > .rdot');
  if (on && !d) { d = document.createElement('i'); d.className = 'rdot'; el.appendChild(d); }
  if (!on && d) d.remove();
}
function renderDots() {
  setDot($('btnUpg'), talAnyDot());
  setDot($('btnSkin'), !!META.skinNew);
  setDot($('btnLogin'), loginCanClaim());
}
function resume() {
  showScreen(null);
  G.paused = false;
  if (G.phase === 'pick' && G.picks) showPick();
  renderUI();
}
// 可以選的起點：第 1 波，和打過的每個首領波
// 工單15 章節檢查點：打倒過第 c 章的王，就可以從第 c+1 章第 1 波開始
function chaptersCleared() { return Math.max(0, ...(META.bossNew || []).filter(c => c >= 1 && c <= CHAPTER_N)); }
function startChoices() {
  const out = [1];
  for (let c = 2; c <= Math.min(CHAPTER_N, chaptersCleared() + 1); c++) out.push((c - 1) * CHAPTER_WAVES + 1);
  return out;
}
function beginRun(w) {
  clearSave();
  newGame(w);
  if (tutOn()) G.shop[0] = { id: 'drone', tier: 1 }; // 教學：商店第一格放一台無人機，買了可以跟背包那台疊起來合成
  resume();
  if (w === 1 && !(META.cuts || []).includes('intro')) { G.paused = true; playCutscene('intro', () => { G.paused = false; tutStart(); }); }
  else tutStart();
}
function startPressed() {
  const go = () => { if (startChoices().length > 1) showScreen('startScreen'); else beginRun(1); };
  if (hasRun()) askBox({ title: '開新的一局？', text: '會蓋掉現在的進度，確定嗎？', ok: '開新的一局', danger: true }, go); // 工單57 A4
  else go();
}
function renderStart() {
  const box = $('startList');
  box.innerHTML = '';
  const base = ECON.startGold + tal('startGold');
  for (const w of startChoices()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'start-btn' + (w > 1 ? ' boss' : '');
    const ch = chapterOf(w);
    b.innerHTML = `<b>${w > 1 ? '👑' : '▶'}第${ch}章</b><small>${CHAPTERS[ch] ? CHAPTERS[ch].scene || '' : ''}</small><small>第 ${w} 波起</small><em><i class="coin"></i>${base + jumpGold(w)} <span class="em-u">算力</span></em>`; // 工單65 #33：開局算力加單位
    b.addEventListener('click', () => beginRun(w));
    box.appendChild(b);
  }
}
function renderSettings() {
  for (const b of $('segRows').children) b.classList.toggle('on', Number(b.dataset.v) === SETTINGS.rows);
  // 工單26：冷卻造型（沒解鎖的鎖起來；顯示下一個還差幾次廣告）
  const C = FXLIB.cooldown.P, cur = cdSkin(), seen = META.adSeen || 0;
  $('segCd').innerHTML = C.styles.map(k => `<button type="button" data-v="${k}" class="${k === cur ? 'on' : ''}${cdSkinOpen(k) ? '' : ' locked'}">${cdSkinOpen(k) ? '' : '🔒'}${C.names[k]}</button>`).join('');
  const next = C.styles.find(k => !cdSkinOpen(k));
  $('cdNote').textContent = next ? `看廣告解鎖下一個造型「${C.names[next]}」：已看 ${seen - cdSkinNeed(next) + C.adUnlock}/${C.adUnlock}` : (typeof testMode !== 'undefined' && testMode.on && seen < cdSkinNeed('edge') ? '測試模式：冷卻造型全部打開' : '冷卻造型全部解鎖了');
  for (const b of $('segFast').children) b.classList.toggle('on', (b.dataset.v === '1') === !!SETTINGS.fastTest);
  for (const b of $('segDmgNum').children) b.classList.toggle('on', (b.dataset.v === '1') === (SETTINGS.dmgNum !== false)); // 工單70 #18
  for (const b of $('segSaver').children) b.classList.toggle('on', (b.dataset.v === '1') === !!SETTINGS.saver); // 工單34
}
$('btnStart').addEventListener('click', startPressed);
$('btnDoor').addEventListener('click', startPressed); // 工單57 A4：點金字塔入口＝新的一局
$('btnContinue').addEventListener('click', resume);
$('btnUpg').addEventListener('click', () => { showScreen('talentScreen'); talDotHomeSeen(); renderDots(); }); // 工單52 D3
$('btnSettings').addEventListener('click', () => { $('nickInput').value = nickName(); showScreen('setScreen'); });
// 工單46：改暱稱（打完按 Enter 或點別的地方就存；空白不收）
$('nickInput').addEventListener('change', ev => { if (setNick(ev.target.value)) toast(`暱稱改成「${META.nick}」`); ev.target.value = nickName(); });
$('nickInput').addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.target.blur(); ev.stopPropagation(); });
$('btnSetClose').addEventListener('click', () => showScreen('homeScreen'));
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => showScreen('homeScreen')));
$('btnHome').addEventListener('click', () => { if (G.phase === 'fight') { toast('打完這一波再回去'); return; } showScreen('homeScreen'); });
$('btnToHome').addEventListener('click', () => showScreen('homeScreen'));
$('segRows').addEventListener('click', ev => {
  const v = Number(ev.target.dataset.v);
  if (!v || v === SETTINGS.rows) return;
  SETTINGS.rows = v; saveSettings(); fitRows(); renderSettings(); renderUI();
});
$('segFast').addEventListener('click', ev => {
  if (!ev.target.dataset.v) return;
  SETTINGS.fastTest = ev.target.dataset.v === '1';
  if (!speedSteps().includes(speedMul)) { speedMul = 1; try { localStorage.setItem(SPEED_KEY, '1'); } catch (e) { /* 無 */ } }
  saveSettings(); renderSettings(); renderUI();
});
$('segCd').addEventListener('click', ev => { // 工單26：冷卻造型
  const k = ev.target.dataset.v; if (!k) return;
  if (!cdSkinOpen(k)) { toast(`累積看 ${cdSkinNeed(k)} 次廣告解鎖（現在 ${META.adSeen || 0} 次）`); return; }
  SETTINGS.cdSkin = k; saveSettings(); renderSettings();
});
$('btnRunLog').addEventListener('click', exportRunLog); // 工單23
$('segSaver').addEventListener('click', ev => { // 工單34：省電畫質
  if (!ev.target.dataset.v) return;
  SETTINGS.saver = ev.target.dataset.v === '1'; saveSettings(); renderSettings();
  toast(SETTINGS.saver ? '省電畫質開了：特效變少，比較舊的手機比較順' : '省電畫質關了');
});
$('segDmgNum').addEventListener('click', ev => { // 工單70 #18：傷害數字開關（預設開）
  if (!ev.target.dataset.v) return;
  SETTINGS.dmgNum = ev.target.dataset.v === '1'; saveSettings(); renderSettings();
  if (!SETTINGS.dmgNum) G.texts = (G.texts || []).filter(t => !(t.mon || t.crit));
});
$('btnGiveShards').addEventListener('click', () => { META.shards += 500; saveMeta(); toast(`${iconHTML('ic_shard', '💎')} +500`); });
$('btnWipe').addEventListener('click', () => {
  askBox({ title: '全部清空？', text: '資料晶片、天賦、最高紀錄和這一局的進度都會清掉。', ok: '清空', danger: true }, () => { META = freshMeta(); saveDrop(META_KEY); saveMeta(); G.noSave = true; clearSave(); location.reload(); }); // 工單29：這一局的存檔也清掉，重新載入回到首頁（像新玩家）
});

/* ---------------- 機率查看 ---------------- */
const ODDS_CELL = 32; // 工單52 C6：機率表裡道具一格多大（背包一格約 35）
function showOdds() {
  if (G.paused) return;
  hideTip();
  const odds = shopOdds(); // 工單15：1～5 階基本機率表，天賦 tierLuck 可調高高階；工單42：冥界開局那一波用 HELL.startTierOdds
  let h = `<div class="odds-title">第${G.wave}波 商店<button type="button" class="odds-close" aria-label="關閉">✕</button></div><div class="odds-tiers">`;
  odds.forEach((p, i) => {
    h += `<div class="odds-tier${p > 0 ? '' : ' zero'}${G.oddsTier === i + 1 ? ' on' : ''}" data-t="${i + 1}"><span class="tb t${i + 1}">${i + 1}</span>${(p * 100).toFixed(p > 0 && p < 0.1 ? 1 : 0)}%</div>`;
  });
  // 工單52 C6：跳出視窗幾乎全螢幕、可以捲動；每件道具照「一格一樣大」畫（跟背包一樣的比例），佔幾格、什麼形狀就畫多大；格子大小取放得下最大那件
  h += '</div><div class="odds-hint">點一階看看（點過的那一階會亮）・點道具看詳細</div>';
  // 工單59 C6：還沒解鎖的收成一行「還沒解鎖：N 件」（武器、遺物各一行），點了才展開
  h += '<div class="odds-sec">武器</div><div class="odds-items" id="oddsAtk"></div><button type="button" class="odds-lockline hidden" id="oddsAtkL"></button><div class="odds-items odds-locked hidden" id="oddsAtkX"></div>';
  h += '<div class="odds-sec">遺物</div><div class="odds-items" id="oddsBuf"></div><button type="button" class="odds-lockline hidden" id="oddsBufL"></button><div class="odds-items odds-locked hidden" id="oddsBufX"></div>';
  $('oddsBody').innerHTML = h;
  const ids = [...ATK_IDS, ...BUF_IDS];
  const U = ODDS_CELL, maxW = Math.max(...ids.map(id => ITEMS[id].w)), maxH = Math.max(...ids.map(id => ITEMS[id].h));
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK);
  for (const id of ids) {
    const d = ITEMS[id], open = itemOpen(id);
    const p = open ? itemOdds(id, G.wave, shopWeight) : 0;
    const cell = document.createElement('div');
    cell.className = `odds-item${open ? '' : ' lock'}`;
    cell.dataset.item = id;
    const box = document.createElement('div'); box.className = 'odds-shape'; box.style.width = `${maxW * U}px`; box.style.height = `${maxH * U}px`;
    // 工單70 #3：跟商店卡同一套：每件的圖各自放到最大、置中（一樣大），道具上淡細格線看幾格；鎖頭不蓋圖（搬到「還沒解鎖」那行）
    const u1 = Math.min((maxW * U - 2) / d.w, (maxH * U - 2) / d.h), cv = document.createElement('canvas'), W = d.w * u1 + 2, H = d.h * u1 + 2;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    const cx = cv.getContext('2d'); cx.scale(dpr, dpr);
    drawItem(cx, { id, tier: 1, rot: 0 }, 1, 1, u1, { noTier: true });
    cellGrid(cx, d.cells, 1, 1, u1); artMarks(cv, cx, { id, tier: 1 }, u1, 1); delete cv.dataset.star;
    box.appendChild(cv); cell.appendChild(box);
    const nm = document.createElement('div'); nm.className = 'odds-nm'; nm.textContent = d.name; cell.appendChild(nm);
    const t = document.createElement('div'); t.className = 'odds-pc';
    if (open) t.textContent = `${Math.round(p * 1000) / 10}%`; else t.innerHTML = `${iconHTML('ic_lock', '🔒')}還沒解鎖`;
    cell.appendChild(t);
    $(`${d.kind === 'atk' ? 'oddsAtk' : 'oddsBuf'}${open ? '' : 'X'}`).appendChild(cell);
  }
  for (const k of ['oddsAtk', 'oddsBuf']) { const n = $(`${k}X`).children.length, b = $(`${k}L`); b.classList.toggle('hidden', !n); b.innerHTML = `${iconHTML('ic_lock', '🔒')} 還沒解鎖：<b>${n}</b> 件 <i>▾</i>`; }
  $('oddsPanel').classList.remove('hidden');
}
$('btnOdds').addEventListener('click', ev => { ev.stopPropagation(); showOdds(); });
$('oddsPanel').addEventListener('click', ev => {
  const t = ev.target.closest('.odds-tier'); // 工單16：點 1～5 階其中一階，那一階亮起來（記住，下次打開還亮著）
  if (t) { G.oddsTier = G.oddsTier === Number(t.dataset.t) ? 0 : Number(t.dataset.t); $('oddsPanel').querySelectorAll('.odds-tier').forEach(e => e.classList.toggle('on', Number(e.dataset.t) === G.oddsTier)); return; }
  const ll = ev.target.closest('.odds-lockline'); // 工單59 C6：點「還沒解鎖」那行展開／收起
  if (ll) { const x = $(`${ll.id.slice(0, -1)}X`), op = x.classList.toggle('hidden'); ll.querySelector('i').textContent = op ? '▾' : '▴'; return; }
  const oi = ev.target.closest('.odds-item'); // 工單52 C3／C6：點道具開詳細頁
  if (oi) { showItemPage(oi.dataset.item); return; }
  if (ev.target.closest('.odds-box') && !ev.target.closest('.odds-close')) return; // 工單52：全螢幕之後，點框裡面不關（要捲動），點右上叉叉或框外才關
  $('oddsPanel').classList.add('hidden');
});

/* ---------------- 數值面板（點基地打開） ---------------- */
function statsHTML() {
  // 工單59 C7：一行一個數字（天賦＋遺物＋補丁全部加起來，照武器實際的數字算）；拿掉補丁、天賦的長名單
  const lk = links();
  const ws = G.items.filter(i => ITEMS[i.id].kind === 'atk');
  let heal = 0, leech = 0, critSum = 0, cmSum = 0, rateSum = 0, dmgSum = 0, relCrit = 0;
  for (const [b, a] of lk) if (ITEMS[b.id].buff === 'crit' && ITEMS[a.id].kind === 'atk') relCrit += ITEMS[b.id].val[b.tier - 1]; // 工單65 A6：遺物給的暴擊（荷魯斯之眼）
  const el = { fire: 0, ice: 0, poison: 0, bolt: 0, curse: 0 };
  for (const w of ws) {
    const s = weaponStats(w, lk);
    heal += s.heal;
    leech += s.leech || 0;
    critSum += s.crit; cmSum += s.critMult;
    rateSum += ITEMS[w.id].every / s.every - 1; // 攻速：遺物＋補丁＋天賦（原本漏了天賦）
    dmgSum += s.base ? s.dmg / s.base - 1 : 0;
    for (const k of ELEM_KEYS) el[k] += s.elem[k] || 0;
  }
  const n = ws.length;
  const crOn = critOn();
  const atk = n ? dmgSum / n : tal('atk') + G.bonus.dmg;
  const rate = n ? rateSum / n : tal('rate') + G.bonus.rate;
  const crit = n ? critSum / n : crOn ? Math.min(BAL.critCap, tal('crit') + G.bonus.crit) : 0;
  const cm = n ? cmSum / n : 2 + tal('critDmg');
  const sg = v => `${v < 0 ? '−' : '+'}${pct(Math.abs(v))}`;
  const row = (k, v) => `<div class="st-row"><span>${k}</span><span>${v}</span></div>`;
  let h = `<div class="st-title">基地數值</div>`;
  h += row('基地血量', `<b>${fmtNum(Math.ceil(G.life))}</b> / ${fmtNum(G.maxLife)}`);
  h += row(kw('dps', '每秒傷害'), `<b class="up">${dpsRangeTxt(layoutDpsLo(), layoutDps())}</b>`); // 工單65 A7：跟主角頭上同一套，都寫 A～B
  h += row('攻擊', atk > 1e-9 ? UP(`<b>${sg(atk)}</b>`) : atk < -1e-9 ? DOWN(`<b>${sg(atk)}</b>`) : '<b>+0%</b>');
  h += row('攻速', rate > 1e-9 ? UP(`<b>${sg(rate)}</b>`) : rate < -1e-9 ? DOWN(`<b>${sg(rate)}</b>`) : '<b>+0%</b>');
  // 工單65 A6：暴擊照實際（遊戲裡要先點「暴擊模組」，荷魯斯之眼才有用），寫來源
  const cSrc = [];
  if (relCrit && n) cSrc.push(`遺物 +${pct(relCrit / n)}`);
  if (crOn && tal('crit')) cSrc.push(`天賦 +${pct(tal('crit'))}`);
  if (crOn && G.bonus.crit) cSrc.push(`補丁 +${pct(G.bonus.crit)}`);
  h += row(kw('crit', '暴擊率'), crOn ? `<b>${pct(crit)}</b>${cSrc.length ? `<span class="dim">（${cSrc.join('、')}，平均每把）</span>` : ''}` : `<b>0%</b><span class="dim">（${relCrit ? '荷魯斯之眼要' : '要'}先點天賦「暴擊模組」${relCrit ? '才有用' : ''}）</span>`);
  h += row('暴擊傷害', `<b>×${Math.round(cm * 10) / 10}</b>`);
  h += row('吸血', `<b>${pct1(leech)}</b>（這局回了 ${Math.round((G.leechRun || 0) * 10) / 10}）`); // 工單47 安卡
  if (heal) h += row('殺怪回血', `殺一隻回 <b class="up">${Math.round(heal * 10) / 10}</b>`); // 工單70 #17
  const eh = ELEM_KEYS.map(k => `<span class="st-el" style="color:${ELEMS[k].color}">${ELEMS[k].name} <b>${el[k] ? Math.round(el[k] * 100) : 0}</b></span>`).join('');
  h += `<div class="st-row"><span>屬性加成</span><span class="st-els">${eh}</span></div>`;
  h += `<div class="st-row st-link"><span></span><span><button type="button" class="st-dmg" onclick="event.stopPropagation(); hideStats(); openDmgPanel();">看輸出統計 ›</button></span></div>`; // 工單65 A7：商店裡按鈕改開基地數值，輸出統計從這裡進
  return h;
}
let statsPaused = false;
function showStats() {
  if (G.paused && !statsPaused) return;
  hideTip();
  $('statsBody').innerHTML = statsHTML();
  $('statsPanel').classList.remove('hidden');
  if (!G.paused) { G.paused = true; statsPaused = true; }
}
function hideStats() {
  $('statsPanel').classList.add('hidden');
  if (statsPaused) { G.paused = false; statsPaused = false; }
}
$('statsPanel').addEventListener('click', hideStats);
// 點戰場上的基地（A28）打開數值面板；點下一波預告的怪物圖、或戰鬥中點戰場上的怪：跳怪物小卡片（工單09）
fieldCanvas.addEventListener('pointerdown', ev => {
  if (document.body.classList.contains('layout-on')) return;
  const r = fieldCanvas.getBoundingClientRect();
  const x = (ev.clientX - r.left) * (FIELD_W / r.width), y = (ev.clientY - r.top) * (FIELD_HMAX / r.height);
  if (G.phase === 'shop' && fieldK < 0.05 && dpsHud.hit) { // 工單61 A1：點主角頭上的秒傷：展開／收起各屬性
    const hh = dpsHud.hit;
    if (x >= hh.x0 && x <= hh.x1 && y >= hh.y0 && y <= hh.y1) { // 工單70 #12：點框＝輸出統計（上一波），點右邊箭頭＝開關即時排行（記住）
      ev.stopPropagation(); if (typeof hintSeen === 'function') hintSeen('dps');
      if (x >= hh.ax) { SETTINGS.dpsRank = !SETTINGS.dpsRank; saveSettings(); } else { dmgTab = 'wave'; openDmgPanel(); }
      return;
    }
  }
  if (x > PLAYER_X - 36 && x < PLAYER_X + 40 && y > PLAYER_Y - 76 && y < PLAYER_Y + 28) { ev.stopPropagation(); hideMonCard(); showStats(); return; }
  if ((G.phase === 'shop' || G.phase === 'pick') && G.nextHits && fieldK < 0.05) {
    const h = G.nextHits.find(o => x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1);
    if (h) { ev.stopPropagation(); showNextWave(); return; }
  }
  if (G.phase === 'fight') {
    let best = null, bd = MON_TAP_R;
    for (const m of G.monsters) {
      if (m.hp <= 0) continue;
      const b = monsterBox(m);
      const cy = (b.top + b.bottom) / 2;
      const d = Math.hypot((x - m.x) / Math.max(1, b.w / 2 + 8), (y - cy) / Math.max(1, b.dh / 2 + 8)); // 1 以內＝點在身上（外面多 8 點容錯）
      if (d < bd) { bd = d; best = m; }
    }
    if (best) { ev.stopPropagation(); showMonCard(best, ev.clientX); }
  }
});

/* ---------------- 怪物小卡片（工單09）：名字、血量、攻擊、走路速度、抗性、金幣；首領多一行招式。遊戲不暫停 ---------------- */
const MON_TAP_R = 1.0;
const monCard = $('monCard');
let monCardOf = null; // { m: 戰場上那一隻（或 null）, type }
// 工單56 D1：不走到基地的怪（噬魂蟲巢 stay）：速度寫「不移動」、攻擊寫「不會攻擊基地」
function monStays(d) { return d && d.stay != null; }
// 工單56 C6：王卡：外面只放一句「怎麼破解」＋血、打基地一下扣多少、速度＋怕／抗；招名點了開詳細卡
const monCardBoss = true;
// 工單59 C5：怪物卡、王卡、下一波預告共用：血量寫完整數字（1,100），十萬以上才用「萬」；弱點／抗性寫「雷：傷害 +50%」
function fmtHp(v) {
  v = Math.round(v);
  if (Math.abs(v) < 1e5) return v.toLocaleString('en-US');
  return `${(v / 1e4).toFixed(1).replace(/\.0$/, '')}萬`;
}
function monWeakTxt(wk) { return `${iconHTML(`ic_${wk}`, ELEMS[wk].name)}<b style="color:${ELEMS[wk].color}">${ELEMS[wk].name}</b>：傷害 <b>+${Math.round((FORMULA.weak - 1) * 100)}%</b>`; }
function monResTxt(res) { return Object.entries(res).filter(([, v]) => v > 0).map(([k, v]) => `${iconHTML(`ic_${k}`, ELEMS[k].name)}<b style="color:${ELEMS[k].color}">${ELEMS[k].name}</b>：傷害 <b>-${Math.round(v * 100)}%</b>`); }
// 工單65 #26：技能字裡的「護甲 25%（燒、毒無視護甲）」統一寫成「護甲：擋 25% 傷害（燒、毒不擋）」，數字照怪自己的 armor
function monSayFmt(t, d) { return String(t).replace(/護甲\s*(\d+)%(（燒、毒無視護甲）)?/g, (m, n) => `${kw('armor', '護甲')}：擋 ${n}% 傷害<span class="nowrap">（燒、毒不擋）</span>`).replace(/(\d+% 減傷)/g, '<span class="nowrap">$1</span>'); } // 工單65 #39：「減傷」不拆兩行
function monSay(d) { const s = d.say || ''; return monStays(d) ? s.replace(/^站在原地不走[，,、]?/, '') : s; } // 速度那行已經寫「不移動」，技能不再重複
// 工單60 B4：技能裡寫到的召喚物名字可以點，點了打開那隻的怪物卡
const MON_LINK = { 噬魂小蟲: 'bug', 小木乃伊: 'mummy' };
function monLinks(txt, self) {
  return String(txt).replace(new RegExp(Object.keys(MON_LINK).join('|'), 'g'), n => MON_LINK[n] === self || !MONSTERS[MON_LINK[n]] ? n : `<a class="mc-link" data-mon="${MON_LINK[n]}">${n}</a>`);
}
function monElLine(wk, res) {
  const rl = monResTxt(res);
  return `<span class="nowrap"><span class="mc-k">${kw('weak', '弱點')}</span> ${monWeakTxt(wk)}</span><br><span class="mc-k">${kw('weak', '抗性')}</span> ${rl.length ? rl.map(t => `<span class="nowrap">${t}</span>`).join('　') : '沒有'}`;
}
// 工單60 A5：所有王卡共用同一張（戰鬥中點王、下一波彈窗、王關預告框）：外面只放怎麼破解一句＋血／攻／速＋弱點／抗性＋王招名（點開詳細）
function bossCardVals(ch, w = G.wave) {
  const k = `boss${ch}`;
  return { hp: monHp(k, w), maxHp: monHp(k, w), pct: 1, atk: monAtk(k, w), spd: MONSTERS[k].spd * spdScale(w), wk: CHAPTERS[ch].weak, res: chResist(ch) };
}
function bossCardBody(ch, v) {
  const QS = BOSS_QTE[ch];
  let h = '';
  if (QS) h += `<div class="mc-solve">怎麼破解：<b>${QS.say}</b></div>`;
  // 工單65 #40：每一組（標題＋數字）不拆開，整組換行
  h += `<div class="mc-stat"><span class="nowrap"><span class="mc-k">血量</span> <b>${fmtHp(v.hp)}</b>${v.hp < v.maxHp ? ` / ${fmtHp(v.maxHp)}` : ''}</span>　<span class="nowrap"><span class="mc-k">攻擊</span> 打一下扣 <b>${Math.max(1, Math.round(v.atk))}</b> 血</span>　<span class="nowrap"><span class="mc-k">速度</span> <b>${monSpeedWord(v.spd)}</b></span></div>`;
  if (v.bar) h += `<div class="mc-bar"><i style="width:${Math.round(v.pct * 100)}%"></i></div>`;
  h += `<div class="mc-elline">${monElLine(v.wk, v.res)}</div>`; // 工單59 C5
  if (QS) h += `<button type="button" class="mc-skill" data-skill="${ch}">王招「${QS.name}」<i>技能說明 ›</i></button>`;
  return h;
}
function monCardBossHTML(o, d, v) {
  const ch = MONSTERS[o.type].ch || (o.m && o.m.ch) || bossChapter(G.wave);
  const im = MONSTER_ART[o.type] ? `<img class="mc-img" src="img/${MONSTER_ART[o.type]}.png?v=${ART_V}" alt="">` : '';
  return `<div class="mc-head">${im}<div><b class="no-ec">${d.name.replace('（王）', '')}</b><span class="mc-boss">王</span></div></div>` + bossCardBody(ch, Object.assign({ bar: true }, v));
}
// 工單60 A5：王招詳細卡只有一段「技能說明」：王做什麼 → 怎麼解（含限時）→ 沒解完會怎樣；數字照 BOSS_QTE 表（限時含天賦加的秒數）
const QTE_DESC = {
  1: (S, L) => `X 形繃帶封住背包，全部武器停火。沿著發紅光的繃帶，把兩條各一筆劃斷，限時 ${L} 秒。失敗：全部武器　停火到時間到（繃帶自己鬆開）。`,
  2: (S, L) => `天秤一邊的空盤亮出一個影子（羽毛、心臟或聖甲蟲）。按住下面三樣裡跟影子一樣的那個，拖到空盤上放手，限時 ${L} 秒；拖錯倒數變快。失敗：傷害最高的武器　掉一階 ${qPen(S.pen)} 秒。`,
  3: (S, L) => `${S.n} 隻聖甲蟲在背包上亂跑，盯上的武器傷害減半。點掉 ${S.n} 隻甲蟲，限時 ${L} 秒。失敗：蟲盯上的武器　被滾到別格。`,
  4: (S, L) => `沙堆埋住幾把武器，被埋的停火。在每堆沙上來回擦乾淨，限時 ${L} 秒。失敗：沒擦完的那幾把　再停火 ${qPen(S.pen)} 秒。`,
  5: (S, L) => `金鎖鏈纏住你最強的 ${S.n} 把武器往法老那邊拖，拖越遠越弱。連點背包把鎖鏈扯回來，限時 ${L} 秒。失敗：拖到底的武器　被沒收 ${qPen(S.pen)} 秒。`,
  6: (S, L) => `你最強的那把武器死掉、停火。按住手指沿安卡上發亮的虛線描（上面的圈、中間直線、橫線），描到 ${Math.round(S.need * 100)}%，限時 ${L} 秒。失敗：傷害最高的武器　停火 ${qPen(S.pen)} 秒。`,
  7: (S, L) => `${S.n} 顆太陽烤著 ${S.n} 把武器，被烤的停火。把月亮拖去遮形狀一樣的太陽，限時 ${L} 秒。失敗：沒遮住的太陽旁邊那幾把　停火 ${qPen(S.pen)} 秒。`,
  8: (S, L) => `${S.n} 根鷹羽插在背包上，有真有假。只點真的（看羽毛的頭），限時 ${L} 秒；點錯扣時間。失敗：真羽插住的那幾把　亂瞄準 ${qPen(S.pen)} 秒。`,
  9: (S, L) => `水從背包最下面一排往上淹。長按拉桿 ${S.hold} 秒關水閘，放手會退回去，限時 ${L} 秒。失敗：被水淹的那幾排　攻速減半 ${qPen(S.pen)} 秒。`,
  10: (S, L) => `背包上出現 ${S.tiles} 格象形文字石板。點跟旁邊「真名」牌符號一模一樣的 ${S.same} 格；點完牌子變粉紅、換新符號，改點跟新符號不一樣的 ${S.diff} 格，限時 ${L} 秒；點錯扣 ${S.wrongCost} 秒。失敗：全部武器　變成托特抗的屬性 ${qPen(S.pen)} 秒。`,
  11: (S, L) => `混沌巨蛇盤在背包上。從蛇尾一筆劃到蛇頭，中間不能放手，限時 ${L} 秒。失敗：傷害最高的武器　停火 ${qPen(S.pen)} 秒。`,
  12: (S, L) => `時鐘指針倒著轉。指針轉進金色區那一下點，要連中 ${S.hits} 次，限時 ${L} 秒；點錯從第 1 次重來。失敗：王的血　倒回 ${qPen(S.back)} 秒前。`,
};
function bossSkillDesc(ch) {
  const QS = BOSS_QTE[ch], L = Math.round((QS.limit + tal('qteTime')) * 10) / 10, f = QTE_DESC[ch];
  return f ? f(QS, L) : `${QS.rule}。${QS.say}，限時 ${L} 秒。失敗：${QS.fail}。`;
}
function bossSkillHTML(ch, back = true) { // 工單56 C6 → 工單60 A5：王招詳細卡（拿掉王名紅標籤、打斷那行、背包圖例）
  const QS = BOSS_QTE[ch];
  return `<div class="mc-head"><div><b>王招「${QS.name}」</b></div></div>`
    + `<div class="mc-desc"><span class="mc-k">技能說明</span><p>${richHTML(bossSkillDesc(ch))}</p></div>`
    + (back ? `<button type="button" class="mc-skill mc-back" data-back="1">‹ 回王卡</button>` : '');
}
function monSpeedWord(v) { return v < BAL.monSlow ? '慢' : v < BAL.monFast ? '普通' : '快'; }
function monCardHTML(o) {
  const d = MONSTERS[o.type], w = G.wave;
  const live = o.m && G.monsters.includes(o.m);
  const maxHp = live ? o.m.maxHp : monHp(o.type, w);
  const hp = live ? Math.max(0, Math.ceil(o.m.hp)) : maxHp;
  const atk = live ? o.m.atk : monAtk(o.type, w);
  const ch = live ? o.m.ch : bossChapter(w), res = live ? o.m.res : d.nmon ? d.resist : chResist(ch), wk = live ? o.m.weak : d.nmon ? d.weak : CHAPTERS[ch].weak; // 工單17：新怪看自己的
  const spd = live ? o.m.spd : d.spd * spdScale(w);
  const im = MONSTER_ART[o.type] ? `<img class="mc-img" src="img/${MONSTER_ART[o.type]}.png?v=${ART_V}" alt="">` : '';
  let h = `<div class="mc-head">${im}<div><b class="no-ec">${d.name.replace('（王）', '')}</b>${d.boss ? '<span class="mc-boss">王</span>' : ''}</div></div>`;
  const pct = maxHp ? hp / maxHp : 0;
  h += `<div class="mc-row"><span>血量</span><span><b>${fmtHp(hp)}</b> / ${fmtHp(maxHp)}</span></div>`; // 工單59 C5
  h += `<div class="mc-bar"><i style="width:${Math.round(pct * 100)}%"></i></div>`;
  // 工單52 C5：拿掉「掉多少錢」；怕／抗寫成數字；加上能力值：血量、速度、攻擊、技能
  if (d.boss && monCardBoss) return monCardBossHTML(o, d, { hp, maxHp, pct, atk, spd, wk, res }) + (o.m && !live ? `<div class="mc-dead">已經打倒了</div>` : ''); // 工單56 C6
  h += `<div class="mc-row"><span>速度</span><span>${monStays(d) ? '<b>不移動</b>' : `<b>${monSpeedWord(spd)}</b>（每秒走 ${Math.round(spd)}）`}</span></div>`; // 工單56 D1：照實際行為
  h += `<div class="mc-row"><span>攻擊</span><span>${monStays(d) ? '<b>不會攻擊基地</b>' : `打一下扣 <b>${Math.max(1, Math.round(atk))}</b> 血，每 ${d.hit} 秒一下`}</span></div>`;
  const sk = [];
  if (d.ranged && !/遠程/.test(d.say || '')) sk.push('遠程（站遠遠的打基地）');
  if (d.evade && !/閃避/.test(d.say || '')) sk.push(`閃避：${Math.round(d.evade * 100)}% 躲掉攻擊`);
  if (d.armor && !/護甲/.test(d.say || '')) sk.push(`${kw('armor', '護甲')}：擋 ${Math.round(d.armor * 100)}% 傷害<span class="nowrap">（燒、毒不擋）</span>`);
  if (monSay(d)) sk.push(monLinks(monSayFmt(monSay(d), d), o.type));
  h += `<div class="mc-row"><span>技能</span><span>${sk.length ? sk.join('<br>') : '沒有'}</span></div>`;
  h += `<div class="mc-row mc-els"><span>${kw('weak', '弱點')}</span><span><span class="mc-el yes">${monWeakTxt(wk)}</span></span></div>`; // 工單59 C5
  const rl = monResTxt(res).map(t => `<span class="mc-el no">${t}</span>`);
  h += `<div class="mc-row mc-els"><span>${kw('weak', '抗性')}</span><span>${rl.length ? rl.join('<br>') : '沒有'}</span></div>`;
  if (d.boss) h += `<div class="mc-row"><span>招式</span><span>${monLinks(d.moves || '普通攻擊', o.type)}</span></div>`;
  if (o.m && !live) h += `<div class="mc-dead">已經打倒了</div>`;
  return h;
}
function showMonCard(m, clientX) {
  hideTip();
  monCardOf = m.hp != null ? { m, type: m.type } : { m: null, type: m.type };
  monCard.innerHTML = monCardHTML(monCardOf);
  // 放在點的那一邊的另一邊，不要蓋住那隻怪；上下放在戰場上方
  const sr = $('stage').getBoundingClientRect(), k = sr.width / STAGE_W;
  const left = (clientX - sr.left) / k < STAGE_W / 2;
  monCard.style.left = left ? '' : '8px';
  monCard.style.right = left ? '8px' : '';
  monCard.style.top = G.phase === 'fight' ? '' : `${SAFE.t + BAL.monCardShopTop}px`; // 買東西時放在預告下面，預告的其他怪還點得到
  monCard.style.maxHeight = '';
  monCard.classList.remove('hidden');
}
function hideMonCard() { monCard.classList.add('hidden'); monCardOf = null; }
// 卡片開著的時候，血量跟著更新（每 0.2 秒）
let monCardT = 0;
function tickMonCard(dt) {
  if (!monCardOf || !monCardOf.m || monCardOf.skill) return;
  monCardT -= dt; if (monCardT > 0) return;
  monCardT = 0.2;
  monCard.innerHTML = monCardHTML(monCardOf);
}
// 點外面就關（點卡片本身不關）
document.addEventListener('pointerdown', ev => { if (monCardOf && !monCard.contains(ev.target)) hideMonCard(); });
// 工單53 M3：下一波預告彈窗：點其中一行 → 換成那隻怪的完整怪物卡（位置不動）
monCard.addEventListener('click', ev => {
  const sk = ev.target.closest && ev.target.closest('.mc-skill');
  if (sk && monCardOf) { // 工單56 C6：點招名 → 詳細卡；點「回王卡」→ 回去
    if (sk.dataset.back) { monCardOf = monCardOf.prev || monCardOf; monCard.innerHTML = monCardOf.wave ? nextWaveHTML() : monCardHTML(monCardOf); } // 工單60 A5：從下一波彈窗點進來的回下一波
    else { monCardOf = { m: null, type: null, skill: +sk.dataset.skill, prev: monCardOf }; monCard.innerHTML = bossSkillHTML(monCardOf.skill); }
    return;
  }
  const ln = ev.target.closest && ev.target.closest('.mc-link[data-mon]');
  if (ln && monCardOf) { monCardOf = { m: null, type: ln.dataset.mon, prev: monCardOf }; monCard.innerHTML = monCardHTML(monCardOf) + `<button type="button" class="mc-skill mc-back" data-back="1">‹ 返回</button>`; return; }
  const row = ev.target.closest && ev.target.closest('.nw-row[data-mon]');
  if (!row || !monCardOf || !monCardOf.wave) return;
  monCardOf = { m: null, type: row.dataset.mon };
  monCard.innerHTML = monCardHTML(monCardOf);
});

/* ---------------- 鎖住整頁縮放（iPhone Safari 不聽 user-scalable=no） ---------------- */
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || e.scale && e.scale !== 1) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => {
  const now = Date.now();
  // 連點兩下不放大。工單70 #6：以前不分點到什麼都擋 → 點完一個東西 0.32 秒內再點下一個（機率表點道具、關掉再點）會「點了沒反應」；
  //  能點的東西不擋（放大改由 CSS touch-action: manipulation 擋），只擋空白處
  if (now - lastTouchEnd < 320 && !(e.target.closest && e.target.closest('button,a,input,select,textarea,label,[role=button],.odds-item,.odds-tier,.card,.item-link,.mc-link,.nw-row,[data-item],[data-t]'))) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
// 工單18：去網頁感——長按不跳選單、不能反白、Ctrl+A 不選整頁、不能拖圖片（包成 App 後一樣）
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('selectstart', e => { if (!e.target.closest || !e.target.closest('textarea,input')) e.preventDefault(); });
document.addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !(e.target.closest && e.target.closest('textarea,input'))) e.preventDefault(); });
document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false }); // 電腦上 Ctrl+滾輪也不放大整頁
// 點空白處關掉小框
stageEl.addEventListener('pointerdown', ev => {
  if (ev.target.closest('#tip') || ev.target.closest('.card') || ev.target === packCanvas || ev.target.closest('.act')) return;
  hideTip();
  if (G.shopSel !== -1) { G.shopSel = -1; renderUI(); }
});

/* ---------------- 畫面大小 ---------------- */
// 工單59 A1：瀏海、狀態列、底部橫條的大小（手機像素）：用一個看不見的小方塊讀 env(safe-area-inset-*)
let safeProbe = null;
function readSafe() {
  if (!safeProbe) {
    safeProbe = document.createElement('div');
    safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(safeProbe);
  }
  const cs = getComputedStyle(safeProbe), q = new URLSearchParams(location.search);
  const v = k => parseFloat(cs[`padding${k}`]) || 0;
  const r = { t: v('Top'), b: v('Bottom'), l: v('Left'), r: v('Right') };
  if (q.has('safe')) { const [t, b] = q.get('safe').split(',').map(Number); r.t = t || 0; r.b = b || 0; } // 測試用：?safe=47,34 假裝有瀏海和底部橫條
  return r;
}
// 工單59 A1：畫面鋪滿整支手機（不留上下／左右黑帶）。內容照 390 寬、至少 need 高（layout.js 照背包算）等比縮放，
// 縮完多出來的寬放兩邊（背景延伸過去），多出來的高給戰場；瀏海和底部橫條的位置背景照鋪、按鈕和字閃開
function fitStage() {
  const vw = window.innerWidth, vh = window.innerHeight, sd = readSafe();
  const need = window.PHK_LAYOUT && PHK_LAYOUT.needH ? PHK_LAYOUT.needH() : 732;
  stageK = Math.min(vw / 390, Math.max(1, vh - sd.t - sd.b) / need);
  STAGE_W = vw / stageK; STAGE_H = vh / stageK; STAGE_OX = (STAGE_W - 390) / 2;
  SAFE.t = sd.t / stageK; SAFE.b = sd.b / stageK; SAFE.l = sd.l / stageK; SAFE.r = sd.r / stageK;
  stageEl.style.width = `${STAGE_W}px`; stageEl.style.height = `${STAGE_H}px`;
  stageEl.style.transform = `scale(${stageK})`;
  stageEl.style.left = '0px'; stageEl.style.top = '0px';
  for (const [k, v] of [['sw', STAGE_W], ['sh', STAGE_H], ['ox', STAGE_OX], ['st', SAFE.t], ['sb', SAFE.b]]) stageEl.style.setProperty(`--${k}`, `${v}px`);
  if (window.PHK_LAYOUT && PHK_LAYOUT.geo) PHK_LAYOUT.geo(); // 先算好戰場多高（FIELD_EXTRA、FIELD_GROW_NOW、FIELD_HMAX）
  setGeom(fieldK);
  setupCanvas(fieldCanvas, fctx, FIELD_W, FIELD_HMAX);
  setupCanvas(packCanvas, pctx, PACK_W, PACK_H);
  setupCanvas(fxTop, fxTopCtx, STAGE_W, 320);
  bleedKey = '';
  if (window.PHK_LAYOUT) PHK_LAYOUT.apply();
  if (G) renderUI();
}
// 工單70 #19：自動畫質最低 1.5 倍（以前會降到 1 倍，字和圖變糊）；先砍特效（粒子減量、火把不動、纏著減半＝跟省電畫質一樣），最後才降解析度
//  第 0 級：2 倍、特效全開；第 1 級：2 倍、特效減量；第 2 級：1.5 倍、特效減量、背包隔一格重畫；第 3 級：1.5 倍、特效減量、背包隔兩格重畫
// 工單72 §三 王關卡頓：王在場上時 ①小怪身上的屬性特效不切片畫身體、播的隻數減半 ②背包隔一格才重畫 ③小怪變沙用粗沙粒
const BOSS_PERF = { plainBody: true, noiseK: 2, packEvery: 2, corpseCoarse: true };
const PERF = { dprMax: 2, bgLayer: true, packLayer: true, auto: true, lv: 0, steps: [{ dpr: 2, packEvery: 1, lite: false }, { dpr: 2, packEvery: 1, lite: true }, { dpr: 1.5, packEvery: 2, lite: true }, { dpr: 1.5, packEvery: 3, lite: true }], minDpr: 1.5, slowMs: 31, fastMs: 18 };
function fxLite() { return !!SETTINGS.saver || !!(PERF.steps[PERF.lv] && PERF.steps[PERF.lv].lite); } // 省電畫質，或自動畫質降到「特效減量」
// 工單69 自動畫質：戰鬥中 2 秒內每格中位數超過 36 毫秒（掉到 28 格以下）就降一級：大畫布解析度 2→1.5→1.25→1、背包隔 1～2 格才重畫；
//  連續 6 秒都很順（中位數 20 毫秒內）再升回來。手機低電量鎖每秒 30 格時中位數 33 毫秒，不會被誤判降級。
const perfFt = []; let perfT = 0, perfFastT = 0, perfPackN = 0;
function perfTick(ms) {
  if (!PERF.auto) return;
  if (G.phase !== 'fight' || document.hidden) { perfFt.length = 0; perfT = 0; return; }
  perfFt.push(ms); if (perfFt.length > 120) perfFt.shift();
  perfT += ms;
  if (perfT < 2000 || perfFt.length < 20) return;
  perfT = 0;
  const avg = perfFt.reduce((x, y) => x + y, 0) / perfFt.length; // 用平均（中位數會卡在 33.3：一半 33 一半 50 時看不出慢）
  if (avg > PERF.slowMs && PERF.lv < PERF.steps.length - 1) { perfSetLv(PERF.lv + 1); perfFastT = 0; }
  else if (avg < PERF.fastMs && PERF.lv > 0) { if ((perfFastT += 2) >= 6) { perfSetLv(PERF.lv - 1); perfFastT = 0; } }
  else perfFastT = 0;
}
function perfSetLv(lv) {
  const same = PERF.dprMax === PERF.steps[lv].dpr;
  PERF.lv = lv; PERF.dprMax = PERF.steps[lv].dpr; perfFt.length = 0;
  if (same) return; // 工單70 #19：只換特效量，解析度沒變就不用重設畫布
  setupCanvas(fieldCanvas, fctx, FIELD_W, FIELD_HMAX); setupCanvas(packCanvas, pctx, PACK_W, PACK_H); setupCanvas(fxTop, fxTopCtx, STAGE_W, 320);
}
function bleedOk() { return !!bleedCtx && bleedKey !== ''; } // 工單69：底下那張背景真的有畫出來，戰場才省掉背景 // 工單61 D3：每格都重畫的大畫布最多 2 倍解析度（3 倍要多畫 2.25 倍的點，手機上看不太出差別）
function setupCanvas(cv, ctx, w, h) {
  const dpr = Math.min(PERF.dprMax, Math.max(PERF.minDpr, (window.devicePixelRatio || 1) * stageK * 1.5)); // 工單70 #19：最低 1.5 倍
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = `${w}px`; cv.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitStage);

/* ---------------- 戰場放大／縮回（戰鬥中商店和按鈕收起來，戰場變兩倍高） ---------------- */
function animField(dt) {
  if (G.shrinkHold > 0) G.shrinkHold -= dt;
  const want = G.phase === 'fight' || G.shrinkHold > 0 ? 1 : 0;
  const p = Math.max(0, Math.min(1, fieldP + (want ? dt : -dt) / 0.4));
  if (p === fieldP && fieldK === (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p))) { if (window.PHK_LAYOUT && PHK_LAYOUT.lastFk !== fieldK && !document.body.classList.contains('layout-on')) PHK_LAYOUT.apply(); return; } // 工單70 #1：最後一格沒擺到就補擺
  fieldP = p;
  setGeom(p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p)); // 先慢後快再慢，比較順
  window.PHK_FK = fieldK;
  document.body.classList.toggle('field-big', fieldK > 0.01);
  if (window.PHK_LAYOUT) PHK_LAYOUT.apply();
}

/* ---------------- 工單26：王出場特寫、走路震步、打擊停頓 ---------------- */
function bossStepFx(m) {
  const I = FXLIB.boss.P.intro;
  if (!m.introDone && I.on && G.phase === 'fight' && m.x < FIELD_W - monsterBox(m).dw * 0.5 - 8) /* 工單70 #14：整隻走進畫面才停格特寫（以前身體還有 2～9 成在畫面外） */ { m.introDone = true; G.intro = { m, e: 0 }; typeof sfx === 'function' && sfx('bossIn'); } // 工單66
  // 工單53 F3：上方大血條不再只靠「王出場特寫」打開（特寫沒播到就整場沒血條）：王走進畫面、或出場滿 3 秒，就一定顯示
  if (m.bornT == null) m.bornT = G.time;
  if (!m.barOn && (m.introDone || m.x < FIELD_W - monsterBox(m).dw * 0.3 || G.time - m.bornT > 3)) m.barOn = true;
  if (m.attacking || m.waiting || m.frozenT > 0 || m.stunT > 0 || !FXLIB.walk.stepHit(m, G.time)) return;
  const B = FXLIB.walk.P.boss, b = monsterBox(m);
  G.stepShake = B.shakeT;
  if (G.particles.length < 400) for (let i = 0; i < B.dustN; i++) G.particles.push({ x: m.x - b.dw * 0.35 + i * b.dw * 0.14 + rand(-3, 3), y: b.bottom - rand(0, 3), vx: rand(-25, 25), vy: rand(-30, -8), life: rand(0.35, 0.6), color: B.dustCol, floor: b.bottom + 2, dust: rand(5, 10) });
}
const HITSTOP = { on: true, crit: 0.05, heavy: 0.06, gap: 0.35 }; // 打擊停頓：暴擊停 0.05 秒、重擊／王放大招停 0.06 秒；兩次之間至少隔 gap 秒（不然暴擊多時一直卡）
let hitStopLast = -9;
function hitStop(kind) {
  const H = FXLIB.feel ? FXLIB.feel.P.stop : HITSTOP;
  if (!H.on || G.phase !== 'fight' || G.time - hitStopLast < H.gap) return;
  hitStopLast = G.time; G.hitStop = Math.max(G.hitStop || 0, H[kind] || 0);
}
document.addEventListener('pointerdown', ev => { if (G && G.intro) { G.intro = null; ev.stopPropagation(); ev.preventDefault(); } }, true); // 點一下跳過王出場

/* ---------------- 主迴圈 ---------------- */
let lastT = performance.now();
let lastGold = -1;
const homeScrEl = $('homeScreen'), talScrEl = $('talentScreen');
let dmgUiT = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  if (!document.hidden && !G.paused && homeScrEl.classList.contains('hidden') && talScrEl.classList.contains('hidden') && ['fight', 'shop', 'pick'].includes(G.phase)) G.playSec = (G.playSec || 0) + Math.min(1, (now - lastT) / 1000); // 工單70 #26：整局實際玩了幾秒（切走、暫停、主畫面不算）
  lastT = now;
  const qk = G.paused ? 1 : bossQteTick(dt); // 工單36：王招（教學時戰場暫停、放招時慢動作）
  if (G.intro) { G.intro.e += dt; if (G.intro.e >= FXLIB.boss.intro.total() || !G.monsters.includes(G.intro.m)) G.intro = null; } // 工單26：王出場特寫停格（時間停住）
  else if (G.hitStop > 0) G.hitStop -= dt; // 工單26：打擊停頓（整個戰場停一下）
  else if (!G.paused && qk > 0) {
    const steps = SPEED * runSpeed(); renderSpeedBtn();
    for (let i = 0; i < steps && G.phase !== 'lost'; i++) update(dt * qk);
    if (G.phase === 'lost') update(0); // 讓沙粒等停住
  }
  animField(dt);
  tickMonCard(dt);
  tickMergeFx(dt);
  tickElemLv(dt);
  tickCubes(dt * runSpeed());
  perfTick(dt * 1000);
  const covered = !homeScrEl.classList.contains('hidden') || !talScrEl.classList.contains('hidden'); // 工單69 效能：主畫面、天賦頁整頁蓋住戰場時，戰場和背包不用畫（主畫面卡的主因）
  if (!covered) {
  drawField();
  G.bossLive = bossOnField(); // 工單72 §三：這一幀王在不在（給特效減量用，一幀只算一次）
  if (++perfPackN >= Math.max(PERF.steps[PERF.lv].packEvery, G.bossLive ? BOSS_PERF.packEvery : 1) || G.phase !== 'fight' || drag) { perfPackN = 0; drawPack(); } // 工單69：畫質降級時背包隔一格才重畫（拖東西時照常每格畫）
  drawFxTop();
  }
  bossQteDraw(); // 工單36：王招
  renderHotkeys(); bossPreviewCheck(); // 工單20：三個按鍵、王關預告
  if ((dmgUiT += dt) > 0.5) { dmgUiT = 0; renderDmgPanel(); }
  const life = $('sLife');
  if (life.textContent !== lifeTxt(G.life)) { life.textContent = lifeTxt(G.life); lifeFit(); }
  if (G.gold !== lastGold) { lastGold = G.gold; renderUI(); }
  requestAnimationFrame(loop);
}

// 工單55 F5：基地血三位數以上，數字縮小一點，不壓到右邊的算力圖示
function lifeFit() { const b = $('sLife'), n = b.textContent.length; b.parentNode.classList.toggle('long', n >= 3); b.parentNode.classList.toggle('xlong', n >= 4); statFit(b); }
// 工單69 五.5：頂欄三格（生命、算力、資料晶片）數字放不下就縮小字（量真的字寬，最小 11px），不超出框、不壓圖示
function statFit(b) {
  if (!b || !b.offsetParent) return;
  const box = b.parentElement, ic = box.querySelector('img');
  b.style.fontSize = ''; b.style.letterSpacing = ''; if (ic) ic.style.marginRight = '';
  const over = () => { const g = document.createRange(); g.selectNodeContents(b); const t = g.getBoundingClientRect(), r = box.getBoundingClientRect(), i = ic ? ic.getBoundingClientRect() : null; return t.right > r.right - 1 || (i && i.right > t.left + 0.5); };
  if (!over()) return;
  let fs = parseFloat(getComputedStyle(b).fontSize); b.style.letterSpacing = '-0.5px';
  while (over() && fs > 11) { fs -= 0.5; b.style.fontSize = fs + 'px'; }
  if (over() && ic) ic.style.marginRight = '-4px'; // 縮到 11 還放不下：圖示跟數字貼近一點
}
// 工單65 A5：頂欄生命最多 4 個字：999、1.2K、12K、100K、1.2M（99999 不會被切成「100l」）
function lifeTxt(v) {
  v = Math.ceil(Math.max(0, v));
  if (v < 1000) return `${v}`;
  if (v < 1e4) return `${(Math.floor(v / 100) / 10).toFixed(1).replace(/\.0$/, '')}K`;
  if (v < 1e6) return `${Math.floor(v / 1000)}K`;
  return `${(Math.floor(v / 1e5) / 10).toFixed(1).replace(/\.0$/, '')}M`;
}

fitStage();
if (!loadGame()) { newGame(); G.noSave = true; clearSave(); } // 沒有存檔：背景先擺一局空的，不算正在玩
fitStage();
showScreen('homeScreen'); // 一打開先到主畫面
talPageFix(); // 天賦第 2 頁過了午夜就關（換回第 1 頁）
checkLogin(); // 工單15：7 天登入
talLoop(); // 天賦畫面打開時一直重畫（發光動畫）
if (META.refundNote) { const n = META.refundNote; setTimeout(() => toast(`永久升級改成天賦樹：退回 ${iconHTML('ic_shard', '💎')} ${n}`, 3500), 400); delete META.refundNote; saveMeta(); }
ART.onReady.push(() => { if (G) renderUI(); }); // 圖載好了：商店卡片重畫一次
initBossModule(); // 工單20：王關預告、三個按鍵、輸出統計的按鈕
requestAnimationFrame(loop);
setTimeout(saveNoteShow, 500); // 工單75：存檔壞掉用備份救回來（或兩份都壞）說一聲

// 給測試用：sim() 不畫圖，直接把這一波快轉打完
function simWave(maxSec = 400) {
  let t = 0;
  while (G.phase === 'fight' && t < maxSec) { update(1 / 30); t += 1 / 30; }
  return G.phase;
}
// 工單25：背包畫出來的範圍（戰鬥時縮小靠左用）
function packResShift() { return resBar() ? 0 : gridOrigin().gy - PCB_PAD - 1; } // 工單52 B1：暫存區收起來時，主背包往上補多少（畫布座標）
function packBox() { const { cols, rows } = packSize(), { gx, gy } = gridOrigin(); return { l: gx - PCB_PAD, r: gx + cols * CELL + PCB_PAD, t: resBar() ? gy - PCB_PAD - RES_LOCK_H : resGeo().sy, b: gy + rows * CELL + PCB_PAD }; } // 工單53 B1：不含延伸的電路板（排版用它算縮放，再叫 setPackExtra 填滿） // 工單52 A3：外面多留一圈電路板邊 // 工單41：暫存區 2×7 在上面（含標籤）
window.PHK = { get G() { return G; }, runSpeed, bossSkillLive, packBox, packResShift, setPackExtra, resLocked, showItemPage, unlockOddsPct, calcElemLv, elemFxScore, rollPicks, rollElemPick, showMonCard, hideMonCard, mergeFx, showPick, tryMerge, showStats, hideStats, totalPower, weaponDps, itemTipHTML, setGeom, get fieldK() { return fieldK; }, planWave, fmtNum, showItemTip, renderUI, get META() { return META; }, set META(m) { META = m; }, SETTINGS, buy, reroll, rerollPrice, unlock, canUnlock, unlockCost, isOpen, fitRows, beginRun, tal, lightTalent, canReach, resetTalents, renderTalents, tidyPack, undoTidy, fitRotated, autoFit, toggleLock, shopPrice, lockLeft, lockMax, allLocked, get TV() { return TV; }, startChoices, showScreen, resume, saveMeta, sell, rotate, startWave, tryMerge, autoMerge, choosePick, findSpot, links, weaponStats, newGame, simWave, saveGame, loadGame, clearSave, showOdds, get speedMul() { return speedMul; }, rewind, showAd, playCutscene, checkLogin, packElems, comboOk, ctlWeight, firstClearChips, chaptersCleared, reserveN, packStep, talPageTap, talPageSwitch, adReroll, tutStart, tutDone, updateAllies, curseOnDeath, showClear, playAdmin, beginEndless, renderHome, winWave, spawn, useHotkey, openDmgPanel, resonance, damage, lose };
elemAutoColor(document.body); // 工單39：畫面上所有寫到屬性的字自動上屬性色（方法在 data.js）
