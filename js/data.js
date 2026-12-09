// 《金字塔駭客》數值資料（全部原創，數值表照這裡產生）
'use strict';

const TIER_MAX = 5;
// 每升一階，武器傷害 ×2.5（合成後一定比兩件低一階加起來強：2.5 > 2）
const TIER_MULT = 2.5;
function tierVals(base, mult = TIER_MULT) {
  const out = [];
  for (let t = 0; t < TIER_MAX; t++) out.push(Math.round(base * Math.pow(mult, t)));
  return out;
}

// kind: 'atk' 攻擊（科技武器，青色外框）／ 'buf' 加強（被駭的古埃及遺物，金色外框）
// shape: 形狀（X 是一格），價錢是一階的價錢
// range: 'melee' 近戰（怪走到 MELEE_X 以內才打得到）／ 'ranged' 遠程；area: 'single' 單體／ 'area' 範圍
// elem: 武器自帶的小屬性（數字＝屬性強度，跟一階屬性遺物差不多）
// from: 第幾波開始會在商店出現（新道具第 6 波後慢慢變多）
const ITEMS = {
  drone: {
    kind: 'atk', name: '無人機', short: '無人機', fire: 'shot', shape: ['X'], price: 4, color: '#2f9bff', range: 'ranged', area: 'single',
    dmg: tierVals(6), every: 0.6, shotSpd: 620, // every：每幾秒打一次
    style: '單體連射', note: '很快地一發一發打最前面的怪',
  },
  dog: {
    kind: 'atk', name: '機械狗', short: '機械狗', fire: 'bite', shape: ['XX'], price: 6, color: '#4fa3c7', range: 'melee', area: 'single',
    dmg: tierVals(14), every: 1.1, elem: { fire: 0.29 }, run: 320, stun: 0.3, // run：跑多快；stun：被咬到的怪停幾秒
    style: '撲咬＋燒灼', note: '從基地前跑出去撲咬最前面的怪，被咬到的怪停一下，自帶一點火（之後 3 秒每秒再燒一次）',
  },
  laser: {
    kind: 'atk', name: '雷射砲塔', short: '雷射', fire: 'pierce', shape: ['XXX'], price: 9, color: '#3d64ff', range: 'ranged', area: 'area',
    dmg: tierVals(30), every: 2.2, band: 26,
    style: '貫穿', note: '一道光貫穿整排，那一排的怪全部打到',
  },
  tesla: {
    kind: 'atk', name: '特斯拉線圈', short: '線圈', fire: 'chain', shape: ['X', 'X'], price: 7, color: '#7d6bff', range: 'ranged', area: 'area',
    dmg: tierVals(9), every: 1.4, chain: [3, 4, 5, 6, 7],
    style: '連鎖', note: '電弧從一隻跳到下一隻',
  },
  mortar: {
    kind: 'atk', name: '迫擊砲', short: '迫擊砲', fire: 'shell', shape: ['XX', 'XX'], price: 10, color: '#18a3b8', range: 'ranged', area: 'area',
    dmg: tierVals(22), every: 2.4, radius: [46, 50, 54, 58, 62],
    style: '範圍爆炸', note: '砲彈落地爆炸，炸到一圈的怪',
  },
  // ---- 工單05 新武器 ----
  swarm: {
    kind: 'atk', name: '蜂群無人機', short: '蜂群', fire: 'swarm', shape: ['XX', 'X.'], price: 7, color: '#2a86d6', range: 'ranged', area: 'single', from: 6,
    dmg: tierVals(5), every: 1.0, count: 3,
    style: '分頭追打', note: '一次放出 3 架小無人機，各打不同的怪',
  },
  frost: {
    kind: 'atk', name: '冷凍砲', short: '冷凍砲', fire: 'shot', shape: ['X'], price: 4, color: '#3fb6d9', range: 'ranged', area: 'single', from: 6,
    dmg: tierVals(4), every: 0.8, elem: { ice: 0.15 }, shotSpd: 520, shotKind: 'ice',
    style: '冰凍', note: '打到的怪變慢 2 秒，傷害低（自帶冰）',
  },
  sonic: {
    kind: 'atk', name: '聲波塔', short: '聲波塔', fire: 'ring', shape: ['X.', 'XX'], price: 7, color: '#3a9fb0', range: 'melee', area: 'area', from: 6,
    dmg: tierVals(14), every: 2.6, push: 46, reach: 70,
    style: '震退', note: '每隔一段時間震一圈，把前排的怪往後推',
  },
  drill: {
    kind: 'atk', name: '電漿鑽頭', short: '鑽頭', fire: 'drill', shape: ['X', 'X', 'X'], price: 9, color: '#4a7bd9', range: 'melee', area: 'single', from: 6,
    dmg: tierVals(3), every: 0.3, ramp: 0.2, rampMax: 3, band: 22, boltSpd: 460, rampReset: 1, // band：鑽多寬；boltSpd：鑽飛多快；rampReset：幾秒沒被鑽到就重算
    style: '穿透', note: '射出一根電漿鑽直直往前衝，一路穿過整排怪、每隻都打到；同一隻一直被鑽，傷害越來越高（最多 3 倍）',
  },
  sat: {
    kind: 'atk', name: '衛星光炮', short: '衛星', fire: 'sky', shape: ['XXX', '.X.'], price: 11, color: '#2b5fa8', range: 'ranged', area: 'area', from: 6,
    dmg: tierVals(40), every: 6.5, sweepEvery: 5, // sweepEvery：每打幾次換一次 A98-1 橫掃（工單13 補做，數字之後交平衡）
    style: '全場轟擊', note: '冷卻很長，從天上打一道光，全場的怪一起扣血',
  },
  // 加強類：每升一階都比「兩件低一階」加起來多
  sun: {
    kind: 'buf', name: '太陽圓盤', short: '太陽', buff: 'dmg', shape: ['X'], price: 5, color: '#ffb321',
    val: [0.25, 0.6, 1.3, 2.8, 6], note: '旁邊的武器傷害提高',
  },
  jar: {
    kind: 'buf', name: '卡諾卜罈', short: '卡諾卜', buff: 'rate', shape: ['X', 'X'], price: 5, color: '#e0823a',
    val: [0.2, 0.5, 1.1, 2.4, 5], note: '旁邊的武器打得更快',
  },
  eye: {
    kind: 'buf', name: '荷魯斯之眼', short: '荷魯斯', buff: 'crit', shape: ['X'], price: 6, color: '#f0c419',
    // 暴擊率，加上高階的暴擊傷害倍數
    val: [0.15, 0.35, 0.5, 0.6, 0.7], critMult: [2, 2, 2.5, 3.6, 5.6],
    note: '旁邊的武器有機率暴擊',
  },
  ankh: {
    kind: 'buf', name: '安卡', short: '安卡', buff: 'heal', shape: ['X', 'X'], price: 5, color: '#d9a441',
    val: [0.25, 0.6, 1.3, 2.8, 6], note: '旁邊的武器每打死一隻怪，回血（小數會累積）',
  },
  // ---- 工單05 新遺物 ----
  beetle: {
    kind: 'buf', name: '聖甲蟲', short: '聖甲蟲', buff: 'gold', shape: ['X'], price: 5, color: '#c9a227', from: 6,
    val: [1, 2.2, 4.6, 9.5, 20], note: '旁邊的武器每打死一隻怪，多拿金幣（小數會累積）',
  },
  mask: {
    kind: 'buf', name: '法老面具', short: '面具', buff: 'area', shape: ['XX', 'XX'], price: 7, color: '#d4a017', from: 6,
    val: [0.15, 0.35, 0.75, 1.6, 3.4], note: '旁邊的武器射程和範圍變大',
  },
  papyrus: {
    kind: 'buf', name: '莎草紙卷', short: '莎草紙', buff: 'rateDown', shape: ['X', 'X'], price: 5, color: '#c8a46a', from: 6,
    val: [0.3, 0.7, 1.5, 3.3, 7], dmgDown: 0.12, note: '旁邊的武器冷卻變短，但傷害稍低（−12%）',
  },
  obelisk: {
    kind: 'buf', name: '方尖碑', short: '方尖碑', buff: 'obelisk', shape: ['X.', 'XX'], price: 6, color: '#b8862f', from: 6,
    val: [2, 3.2, 5.5, 10, 20], every: 5, note: '旁邊的武器每第 5 發必定暴擊（暴擊倍數看階級）',
  },
  // ---- 工單05 屬性遺物：貼在哪台武器旁邊，那台就帶上這個屬性，屬性越疊越強 ----
  ra: {
    kind: 'buf', name: '拉神之焰', short: '拉神', buff: 'elem', shape: ['X'], price: 6, color: '#c2410c', elemOf: 'fire', from: 6,
    val: [0.2, 0.45, 1.0, 2.2, 4.8], note: '旁邊的武器帶火：打到的怪燒 3 秒',
  },
  khonsu: {
    kind: 'buf', name: '孔蘇冰鏡', short: '孔蘇', buff: 'elem', shape: ['X'], price: 6, color: '#1e7fa8', elemOf: 'ice', from: 6,
    val: [0.15, 0.35, 0.75, 1.6, 3.5], note: '旁邊的武器帶冰：怪變慢，三階起有機會冰凍',
  },
  cobra: {
    kind: 'buf', name: '眼鏡蛇冠', short: '眼鏡蛇', buff: 'elem', shape: ['X', 'X'], price: 6, color: '#3f8a1f', elemOf: 'poison', from: 6,
    val: [0.06, 0.14, 0.3, 0.66, 1.45], note: '旁邊的武器帶毒：毒會一層一層疊上去',
  },
  set: {
    kind: 'buf', name: '賽特雷杖', short: '賽特', buff: 'elem', shape: ['X', 'X'], price: 6, color: '#a88a00', elemOf: 'bolt', from: 6,
    val: [0.2, 0.45, 1.0, 2.2, 4.8], note: '旁邊的武器帶雷：打到的怪會電跳到旁邊幾隻',
  },
  curse: {
    kind: 'buf', name: '法老詛咒', short: '詛咒', buff: 'elem', shape: ['XX'], price: 6, color: '#6b2fa0', elemOf: 'curse', from: 6,
    val: [0.15, 0.35, 0.75, 1.6, 3.5], note: '旁邊的武器帶詛咒：被詛咒的怪受到的傷害變多',
  },
};
// 形狀 → 格子；順便算出寬高（沒轉的時候）
function shapeCells(shape) {
  const out = [];
  shape.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') out.push([x, y]); }));
  return out;
}
// 轉 rot 次 90 度（順時針），再推回左上角
function rotCells(cells, rot) {
  let c = cells.map(p => p.slice());
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
  return c.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
function cellsKey(c) { return c.map(p => p.join(',')).join(';'); }
for (const d of Object.values(ITEMS)) {
  d.cells = shapeCells(d.shape);
  d.w = Math.max(...d.cells.map(p => p[0])) + 1;
  d.h = Math.max(...d.cells.map(p => p[1])) + 1;
  d.isRect = d.cells.length === d.w * d.h;
}
// 形狀名稱（數值表、說明用）
function shapeName(id) {
  const d = ITEMS[id];
  if (d.isRect) return `${d.w}×${d.h}`;
  if (d.cells.length === 3) return '轉角形';
  if (d.cells.length === 4 && d.w === 3) return 'T 形';
  return 'L 形';
}
const ATK_IDS = ['drone', 'dog', 'laser', 'tesla', 'mortar', 'swarm', 'frost', 'sonic', 'drill', 'sat'];
const BUF_IDS = ['sun', 'jar', 'eye', 'ankh', 'beetle', 'mask', 'papyrus', 'obelisk', 'ra', 'khonsu', 'cobra', 'set', 'curse'];

// ---- 五種屬性 ----
// 強度 p 怎麼用：
//   火：燒 3 秒，每秒燒「這一下傷害 × p」
//   冰：怪變慢一半 2 秒；被冰到的怪多受「p」的傷害；冰凍機率 p×8%（最多 30%，冰凍 0.7 秒）
//   毒：每打一下疊一層，每層每秒「這一下傷害 × p」，最多 6 層，4 秒沒再中毒就散掉
//   雷：電跳到旁邊 2～4 隻（p 越高跳越多），每隻吃「這一下傷害 × p」
//   詛咒：4 秒內這隻怪受到的所有傷害 ×(1＋p)，冒紫色符文
// 怪物抗那個屬性時，屬性效果只剩 1/4
const ELEMS = {
  fire:   { name: '火', color: '#ff7a2e' },
  ice:    { name: '冰', color: '#7fd8ff' },
  poison: { name: '毒', color: '#7dff5a' },
  bolt:   { name: '雷', color: '#ffe94d' },
  curse:  { name: '詛咒', color: '#c06bff' },
};
const ELEM_KEYS = Object.keys(ELEMS);
const ELEM_RULE = {
  burnTime: 3, slowTime: 2, slowMul: 0.5, freezePer: 0.08, freezeMax: 0.3, freezeTime: 0.7,
  poisonStacks: 6, poisonTime: 4, boltRange: 90, curseTime: 4, resist: 0.25,
};
function boltJumps(p) { return Math.min(4, 2 + Math.floor(p / 1.5)); }
// 近戰：怪走到這條線以內才打得到（遠程是 RANGE_X）
let MELEE_X = 200;


/* =====================================================================
 * 以下是遊戲規則和平衡數字（工單08：全部集中在這裡，程式裡不放數字）
 * 加新武器：上面 ITEMS 加一筆（fire 選一種打法），art.js 的 ITEM_ART 加一張圖，ATK_IDS 加上名字
 * 加新怪物：MONSTERS 加一筆，art.js 的 MONSTER_ART 加一張圖，waveMix 裡放進去
 * ===================================================================== */

// 戰場規則
const BAL = {
  monSlow: 30, monFast: 55,
  monCardShopTop: 150,           // 怪物小卡片：買東西時放在畫面上方第幾點（下一波預告的下面）      // 怪物小卡片：走路速度低於 monSlow 寫「慢」、到 monFast 以上寫「快」（只是顯示，不影響遊戲）
  rangeX: 320,          // 遠程武器：怪走進這條線以內才打得到
  stopX: 74,            // 怪物停下來打基地的位置
  gate: 5,              // 基地前面同時能打基地的怪物數（工單07 是 2）
  critCap: 0.9,         // 暴擊率最多 90%
  critMult: 2,          // 一般暴擊傷害倍數
  areaCap: 3,           // 法老面具：範圍最多 3 倍
  dmgDownFloor: 0.3,    // 莎草紙：傷害最少剩 30%
  healCap: 0.025,       // 殺怪回血上限：每秒最多回「基地最大血量」的 2.5%
  berserkAt: 60,        // 一波打超過幾秒，怪物進入狂暴
  berserk: { spd: 1.6, atk: 2, hit: 0.7, every: 15, atkUp: 1 }, // 狂暴：走快 1.6 倍、打人 2 倍痛、打得更快；之後每 15 秒再痛 1 倍；狂暴時緊急護盾失效，怪不怕擊退、震退、變慢、冰凍
  bossCount: 0.6,       // 首領波小怪數量是一般波的幾成
  lane: [134, 196],     // 怪物走的那條路（上緣、下緣），首領走在 bossLane
  bossLane: 160,
};
// 戰鬥中戰場放大：商店時戰場 210 高，戰鬥中 404 高（收起商店和按鈕空出來的地方）
const FIELD_GROW = 194;

// 價錢：每高一階 ×2（等於合成用掉的料）；出售拿回一半
function itemPrice(id, tier) { return ITEMS[id].price * Math.pow(2, tier - 1); }
function sellPrice(id, tier) { return Math.max(1, Math.floor(itemPrice(id, tier) / 2)); }

// 怪物：resist 抗哪個屬性（每種怪最多一種）、hp 血量、spd 每秒走幾點（戰場寬 390）、atk 每次打玩家扣幾滴、hit 幾秒打一次、gold 打死給幾金
const MONSTERS = {
  scarab: { name: '聖甲蟲', short: '甲蟲', resist: 'fire', hp: 9, spd: 50, atk: 1, hit: 2.0, gold: 0, size: 13, color: '#2f7d4f' },
  mummy:  { name: '木乃伊', short: '木乃伊', resist: 'poison', hp: 34, spd: 22, atk: 1, hit: 2.4, gold: 1, size: 18, color: '#d8c9a3' },
  jackal: { name: '胡狼戰士', short: '胡狼', resist: 'ice', hp: 16, spd: 62, atk: 1, hit: 1.6, gold: 1, size: 16, color: '#3a3330' },
  anubis: { name: '阿努比斯（首領）', short: '首領', resist: 'curse', hp: 230, spd: 16, atk: 3, hit: 1.5, gold: 12, size: 34, color: '#1c1a24', boss: true },
};
const MONSTER_IDS = Object.keys(MONSTERS);

// 緊急護盾：同一波裡最多扣「生命上限的一半」，之後的攻擊被護盾擋下（不會一波就死光）
const SHIELD_SHARE = 0.5;

const ECON = {
  startGold: 12,
  startLife: 30,
  waveBonus: w => Math.round(4 + 2.2 * Math.sqrt(w)),  // 打完第 w 波給的錢（越後面長得越慢）
  killGold: w => Math.min(1, 14 / (w + 6)),            // 打死怪的金幣 × 這個倍數（小數會累積；越後面越少）
  rerollCost: n => 1 + (n * (n + 1)) / 2, // 同一波第 n 次刷新（n 從 0 算）：1、2、4、7、11…，下一波回到 1
  shopSlots: 3,
};

// 背包：最終 7 欄 × 6 列（設定後台可切 7×7），一開始全部畫出來，沒開的格子上鎖
const PACK_COLS = 7;
const PACK_ROWS_DEFAULT = 6;
// 開局就開好的格子：中間偏上 4×3（第 2～5 欄、第 2～4 列）
const START_OPEN = { x: 1, y: 1, w: 4, h: 3 };
// 永久升級「起始背包」每級多開的格子，照這個順序（貼著開局那塊）
const EXTRA_OPEN = [[5, 1], [5, 2], [0, 1], [0, 2], [5, 3], [0, 3], [1, 0], [2, 0]];
// 解鎖一格的價錢：第 k 次解鎖（k 從 0 算）＝ 底價 × 比率^k，四捨五入
const CELL_PRICE = { base: 4, ratio: 1.13 };
function cellPrice(k) { return Math.round(CELL_PRICE.base * Math.pow(CELL_PRICE.ratio, k)); }

// ---- 累積（輸了也帶得走，存在手機上）----
// 古文明碎片：打死怪拿到
const SHARDS = { scarab: 0, jackal: 1, mummy: 1 };
function bossShards(w) { return 10 + w; } // 打死第 w 波的首領
// 舊的永久升級（工單08b 換成天賦樹，拿掉了）：只留價錢表，舊存檔花掉的碎片照這個全部退回
const LEGACY_UPGRADES = {
  gold: { max: 5, base: 60, ratio: 1.6 }, life: { max: 5, base: 60, ratio: 1.6 }, pack: { max: 4, base: 80, ratio: 1.7 },
  slot: { max: 2, base: 600, ratio: 3 }, luck: { max: 5, base: 100, ratio: 1.7 },
};
function legacyRefund(upg) {
  let n = 0;
  for (const [k, u] of Object.entries(LEGACY_UPGRADES)) {
    const lv = Math.max(0, Math.min(u.max, Math.floor(Number(upg && upg[k]) || 0)));
    for (let i = 0; i < lv; i++) n += Math.round(u.base * Math.pow(u.ratio, i));
  }
  return n;
}

/* =====================================================================
 * 天賦樹（工單08b，照「天賦樹設計稿 v1」；數字都是暫定，Antigravity 調完只改這裡）
 * 盤面：正中間 1 格起點，外面 6、12、18、24 格四圈，共 61 格
 * 切成 6 塊（從正上方順時針）：火、冰、毒、雷、詛咒、商人
 * 每塊的格子：第 1 圈 1 格、第 2 圈 1 格、第 3 圈 3 格（中、左、右）、第 4 圈 2 格（左、右）、最外面的頂點 1 顆大天賦
 * 塊和塊的交界：第 2 圈 6 格、第 4 圈 6 格放「通用」；商人兩邊第 4 圈的交界放商人的東西
 * eff：點亮後加什麼（同一個 key 會加在一起）；icon：用 A01、A35 切出來的圖示
 * ===================================================================== */
const TALENT_COST = [0, 1, 3, 6, 10]; // 第 0～4 圈每格幾碎片
const TALENT_BIG_COST = 20;           // 大天賦
const TALENT_RESET_FREE = 1;          // 每天免費重置幾次（之後要看廣告）
const TALENT_SECTORS = ['fire', 'ice', 'poison', 'bolt', 'curse', 'gold'];
const TALENT_SECTOR_NAME = { fire: '火（拉神）', ice: '冰（孔蘇）', poison: '毒（眼鏡蛇）', bolt: '雷（賽特）', curse: '詛咒（法老）', gold: '商人', core: '起點', edge: '通用' };
const TALENT_CORE = { id: 'core', name: '駭客核心', say: '一切從這裡開始（免費，一開始就點好）', icon: 'ic_weapon', eff: {} };
// 每塊 8 格，順序：第1圈、第2圈、第3圈中、第3圈左、第3圈右、第4圈左、第4圈右、大天賦
const TALENT_SECTOR_CELLS = {
  fire: [
    { id: 'fire1', name: '火苗', say: '火屬性傷害 +10%', eff: { fireDmg: 0.10 } },
    { id: 'fire2', name: '久燒', say: '燃燒時間 +1 秒', eff: { burnTime: 1 } },
    { id: 'fire3', name: '烈焰', say: '火屬性傷害 +10%', eff: { fireDmg: 0.10 } },
    { id: 'fire4', name: '野火', say: '燃燒會傳給旁邊 1 隻怪', eff: { burnSpread: 1 } },
    { id: 'fire5', name: '灼熱', say: '燃燒傷害 +15%', eff: { burnDmg: 0.15 } },
    { id: 'fire6', name: '業火', say: '火屬性傷害 +15%', eff: { fireDmg: 0.15 } },
    { id: 'fire7', name: '焚爆', say: '燒死的怪會小爆炸', eff: { burnBoom: 1 } },
    { id: 'fireBig', name: '太陽之怒', say: '燃燒中的怪死掉時炸出火圈，點燃周圍所有怪', eff: { sunWrath: 1 }, big: true },
  ],
  ice: [
    { id: 'ice1', name: '寒氣', say: '冰屬性傷害 +10%', eff: { iceDmg: 0.10 } },
    { id: 'ice2', name: '霜步', say: '減速效果 +10%', eff: { slowUp: 0.10 } },
    { id: 'ice3', name: '長凍', say: '冰凍時間 +0.3 秒', eff: { freezeTime: 0.3 } },
    { id: 'ice4', name: '碎冰拳', say: '打冰凍中的怪傷害 +20%', eff: { frozenDmg: 0.20 } },
    { id: 'ice5', name: '霜寒', say: '冰屬性傷害 +10%', eff: { iceDmg: 0.10 } },
    { id: 'ice6', name: '極寒', say: '冰屬性傷害 +15%', eff: { iceDmg: 0.15 } },
    { id: 'ice7', name: '冰片', say: '冰凍的怪被打碎時濺出冰片，打到旁邊的怪', eff: { iceShatter: 1 } },
    { id: 'iceBig', name: '月之寒夜', say: '每波開始時，全場怪物冰凍 1.5 秒', eff: {}, big: true, soon: true },
  ],
  poison: [
    { id: 'poison1', name: '毒牙', say: '毒屬性傷害 +10%', eff: { poisonDmg: 0.10 } },
    { id: 'poison2', name: '疊毒', say: '中毒可以疊的層數上限 +1', eff: { poisonStack: 1 } },
    { id: 'poison3', name: '黏液', say: '地上的毒液多留 1 秒', eff: { puddleTime: 1 } },
    { id: 'poison4', name: '蝕骨', say: '中毒的怪受到的所有傷害 +10%', eff: { poisonVuln: 0.10 } },
    { id: 'poison5', name: '蛇涎', say: '毒屬性傷害 +10%', eff: { poisonDmg: 0.10 } },
    { id: 'poison6', name: '劇毒', say: '毒屬性傷害 +15%', eff: { poisonDmg: 0.15 } },
    { id: 'poison7', name: '毒沼', say: '毒死的怪留下一灘毒液，走過的怪會中毒', eff: { poisonPuddle: 1 } },
    { id: 'poisonBig', name: '蛇王之吻', say: '中毒疊到最高層時，一次引爆剩下的毒傷', eff: {}, big: true, soon: true },
  ],
  bolt: [
    { id: 'bolt1', name: '靜電', say: '雷屬性傷害 +10%', eff: { boltDmg: 0.10 } },
    { id: 'bolt2', name: '連閃', say: '電跳多跳 1 隻', eff: { boltJump: 1 } },
    { id: 'bolt3', name: '長弧', say: '電跳的距離變遠 40%', eff: { boltRange: 0.4 } },
    { id: 'bolt4', name: '雷鳴', say: '雷屬性傷害 +10%', eff: { boltDmg: 0.10 } },
    { id: 'bolt5', name: '電漿', say: '雷屬性傷害 +10%', eff: { boltDmg: 0.10 } },
    { id: 'bolt6', name: '狂雷', say: '雷屬性傷害 +15%', eff: { boltDmg: 0.15 } },
    { id: 'bolt7', name: '雷網', say: '電跳再多跳 1 隻', eff: { boltJump: 1 } },
    { id: 'boltBig', name: '沙暴雷霆', say: '每 10 秒一道落雷，打全場最多血的怪', eff: { sandStorm: 1 }, big: true },
  ],
  curse: [
    { id: 'curse1', name: '咒印', say: '詛咒傷害 +10%', eff: { curseDmg: 0.10 } },
    { id: 'curse2', name: '沉重', say: '被詛咒的怪移動變慢 10%', eff: { curseSlow: 0.10 } },
    { id: 'curse3', name: '傳咒', say: '被詛咒的怪死掉時，把詛咒傳給旁邊 1 隻', eff: { curseSpread: 1 } },
    { id: 'curse4', name: '惡咒', say: '詛咒傷害 +10%', eff: { curseDmg: 0.10 } },
    { id: 'curse5', name: '深咒', say: '詛咒傷害 +10%', eff: { curseDmg: 0.10 } },
    { id: 'curse6', name: '王咒', say: '詛咒傷害 +15%', eff: { curseDmg: 0.15 } },
    { id: 'curse7', name: '弒王', say: '被詛咒的首領受到的傷害 +10%', eff: { curseBoss: 0.10 } },
    { id: 'curseBig', name: '法老審判', say: '被詛咒的怪血量低於 10% 時直接死掉（首領除外）', eff: {}, big: true, soon: true, icon: 'ic_jackal' },
  ],
  gold: [
    { id: 'gold1', name: '零錢', say: '每波開始多拿 1 金幣', eff: { waveGold: 1 }, icon: 'ic_gold' },
    { id: 'gold2', name: '擴攤', say: '商店多 1 格', eff: { shopSlot: 1 }, icon: 'ic_shop' },
    { id: 'gold3', name: '商店鎖定', say: '商店每格角落多一個鎖頭：鎖住的那格刷新時不換、下一波還在（鎖一次要花金幣）', eff: { shopLock: 1 }, icon: 'ic_lock' },
    { id: 'gold4', name: '殺價', say: '刷新便宜 1 金', eff: { rerollCut: 1 }, icon: 'ic_moneybag' },
    { id: 'gold5', name: '老主顧', say: '二階以上的道具在商店便宜 10%', eff: { tierCut: 0.10 }, icon: 'ic_moneybag' },
    { id: 'gold6', name: '大攤位', say: '商店再多 1 格', eff: { shopSlot: 1 }, icon: 'ic_shop' },
    { id: 'gold7', name: '大背包', say: '開局背包多開 1 格', eff: { startPack: 1 }, icon: 'ic_pack' },
    { id: 'goldBig', name: '黃金沙漏', say: '每局第一次死掉時，基地回 50% 血復活一次', eff: { hourglass: 1 }, big: true, icon: 'ic_hourglass' },
  ],
};
// 商人兩邊第 4 圈的交界（左：詛咒｜商人，右：商人｜火）
const TALENT_GOLD_EDGE = [
  { id: 'gold8', name: '熟客價', say: '商店鎖定便宜（鎖一次少花 2 金）', eff: { lockCheap: 2 }, icon: 'ic_lock' },
  { id: 'gold9', name: '挑形狀', say: '商店比較常出現你選的那一種形狀（點亮後可以選：直條、轉角、T 形、方塊）', eff: { shapePick: 1 }, icon: 'ic_blocks' },
];
// 通用格：第 2 圈 6 格、第 4 圈 4 格（越外圈加越多）；順序＝火｜冰、冰｜毒、毒｜雷、雷｜詛咒、詛咒｜商人、商人｜火
const TALENT_EDGE_R2 = [
  { id: 'gen1', name: '鋒利', say: '所有武器攻擊 +5%', eff: { atk: 0.05 }, icon: 'ic_weapon' },
  { id: 'gen2', name: '快手', say: '所有武器攻速 +5%', eff: { rate: 0.05 }, icon: 'ic_gear' },
  { id: 'gen3', name: '瞄準', say: '暴擊率 +3%', eff: { crit: 0.03 }, icon: 'ic_weapon' },
  { id: 'gen4', name: '重擊', say: '暴擊傷害 +15%', eff: { critDmg: 0.15 }, icon: 'ic_weapon' },
  { id: 'gen5', name: '加固', say: '基地血量 +10%', eff: { lifePct: 0.10 }, icon: 'ic_life' },
  { id: 'gen6', name: '吸取', say: '殺一隻怪回 0.1 滴血（也有每秒上限）', eff: { killHeal: 0.1 }, icon: 'ic_life' },
];
const TALENT_EDGE_R4 = [
  { id: 'gen7', name: '精鋼', say: '所有武器攻擊 +8%', eff: { atk: 0.08 }, icon: 'ic_weapon' },
  { id: 'gen8', name: '超頻', say: '所有武器攻速 +8%', eff: { rate: 0.08 }, icon: 'ic_gear' },
  { id: 'gen9', name: '鷹眼', say: '暴擊率 +5%', eff: { crit: 0.05 }, icon: 'ic_weapon' },
  { id: 'gen10', name: '城牆', say: '基地血量 +15%', eff: { lifePct: 0.15 }, icon: 'ic_life' },
];
// 天賦效果的規則數字
const TALENT_RULE = {
  burnSpreadR: 70,                 // 燃燒傳給多遠以內的怪
  burnBoom: { r: 40, mul: 2 },     // 燒死小爆炸：半徑、傷害＝燃燒每秒傷害 ×2
  sunWrath: { r: 90 },             // 太陽之怒：火圈半徑，點燃圈內所有怪（同樣的燃燒）
  iceShatter: { r: 50, part: 0.25, n: 3 }, // 冰片：半徑、傷害＝碎掉那隻最大血量 ×0.25、最多打 3 隻
  puddle: { r: 20, t: 3, part: 0.5 },      // 毒沼：半徑、留幾秒、走過去疊一層毒（每秒＝原本毒傷 ×0.5）
  sandStorm: { every: 10, mul: 2 },        // 沙暴雷霆：每 10 秒、傷害＝總戰力（每秒傷害）×2
  hourglass: 0.5,                  // 黃金沙漏：復活回幾成血
  curseSpreadR: 70,                // 詛咒傳給多遠以內的怪
  lockPrice: 3,                    // 商店鎖定：鎖一次幾金（熟客價少 2，最少 1）
  shapeBoost: 2,                   // 挑形狀：選的那種形狀在商店的權重 ×2
};
// 挑形狀可以選的四種（直條＝一直線 2 格以上、轉角＝3 格的 L、T 形、方塊＝2×2）
const SHAPE_KINDS = { line: '直條', corner: '轉角', t: 'T 形', square: '方塊' };
function shapeKind(id) {
  const d = ITEMS[id];
  if (d.isRect && (d.w === 1 || d.h === 1) && d.cells.length >= 2) return 'line';
  if (d.isRect && d.w === 2 && d.h === 2) return 'square';
  if (d.cells.length === 3) return 'corner';
  if (d.cells.length === 4 && !d.isRect) return 't';
  return null; // 單格
}

// 首領起點跳關：打過第 N 波的首領，下次可以從第 N 波開始，送這麼多起始金幣（另外加永久升級的起始金幣）
function jumpGold(w) { return w <= 1 ? 0 : Math.round(20 + 9 * w + w * w); }

// 怪物隨波數變強：血量倍率（工單08：拿掉壓力調整，改成固定的成長）
const HP_GROWTH = 1.25;
function hpScale(w) { return Math.pow(HP_GROWTH, w - 1); }
// 走路速度每波 +2%，最多 1.5 倍
function spdScale(w) { return Math.min(1.5, 1 + 0.02 * (w - 1)); }
// 怪物攻擊不隨波數變（變難靠血量），免得漏一隻就扣很多
function atkBonus(w) { return 0; }
function isBossWave(w) { return w % 5 === 0; }
// 每波小怪數量（一大群）
function waveCount(w) { return Math.round(6 + w * 3.5); }
// 這一波的怪幾秒內出完（越後面拉得越長，讓每波大約 30～45 秒）
function spawnSpan(w) { return Math.min(30, 20 + w * 0.5); }
// 出怪間隔（秒）：一群一群陸續湧出
function spawnGap(w) { return spawnSpan(w) / waveCount(w); }
// 這一波各種怪的出現比例
function waveMix(w) {
  if (w <= 1) return { scarab: 1 };
  if (w === 2) return { scarab: 0.8, jackal: 0.2 };
  if (w === 3) return { scarab: 0.6, jackal: 0.25, mummy: 0.15 };
  return { scarab: 0.45, jackal: 0.3, mummy: 0.25 };
}

// 商店機率：前幾波只出一階；後期 3、4 階越來越多
const SHOP_ODDS = {
  atkShare: 0.5, // 一格是攻擊類的機率，其餘是加強類；同類裡照下面的權重分
  tier2: w => (w < 5 ? 0 : Math.min(0.35, 0.04 * (w - 4))),
  tier3: w => (w < 10 ? 0 : Math.min(0.3, 0.02 * (w - 9))),
  tier4: w => (w < 18 ? 0 : Math.min(0.15, 0.01 * (w - 17))),
  // 五階商店不賣，只能合成
};
// 每件道具在第 w 波的權重：原本的道具 1；稀有道具（from 6）第 6 波開始出現，權重 0.15、0.3…第 11 波起 1，之後越後面越常出（最多 1.6）
function itemWeight(id, w) {
  const f = ITEMS[id].from || 1;
  if (w < f) return 0;
  if (f <= 1) return 1;
  const k = w - f + 1;
  return k < 7 ? 0.15 * k : Math.min(1.6, 1 + 0.03 * (k - 7));
}
// 第 w 波商店，每一格出現某件道具的機率
// wf：權重怎麼算（天賦「挑形狀」會改）
function itemOdds(id, w, wf = itemWeight) {
  const ids = ITEMS[id].kind === 'atk' ? ATK_IDS : BUF_IDS;
  const tot = ids.reduce((a, k) => a + wf(k, w), 0);
  return (ITEMS[id].kind === 'atk' ? SHOP_ODDS.atkShare : 1 - SHOP_ODDS.atkShare) * wf(id, w) / tot;
}
function pickWeighted(ids, w, wf = itemWeight) {
  const tot = ids.reduce((a, k) => a + wf(k, w), 0);
  let r = Math.random() * tot;
  for (const k of ids) { r -= wf(k, w); if (r < 0) return k; }
  return ids[0];
}
// luck：永久升級「機率增加」，二階以上的機率 ×(1＋luck)
function tierOdds(w, luck = 0) {
  const m = 1 + luck;
  const t4 = SHOP_ODDS.tier4(w) * m, t3 = SHOP_ODDS.tier3(w) * m, t2 = SHOP_ODDS.tier2(w) * m;
  return [1 - t2 - t3 - t4, t2, t3, t4, 0];
}

const CRIT_MULT = BAL.critMult;

// 三選一：每三波一次（第 3、6、9、13、16、19…波打完）；第 10、20、30…波打完首領也有一次（首領獎勵）
function pickAfter(w) {
  const r = w % 10;
  if (r === 0) return 'boss';
  return r === 3 || r === 6 || r === 9 ? 'pick' : null;
}
// 三選一的獎勵（工單08：次數變少，每次給的量大約是原本的 2.5 倍）
// name 名字、say 一句白話；apply 拿到時做什麼
const REWARDS = {
  relic: { icon: 'relic', name: '免費遺物', say: '直接放進背包' },
  atk:   { icon: '⚔️', name: '傷害提升', say: '所有武器打更痛', val: 0.30, apply: G => { G.bonus.dmg += 0.30; } },
  rate:  { icon: '⚡', art: 'ic_hourglass', name: '攻速提升', say: '所有武器打更快', val: 0.25, apply: G => { G.bonus.rate += 0.25; } },
  crit:  { icon: '🎯', art: 'ic_weapon', name: '暴擊提升', say: '所有武器更常暴擊', val: 0.15, apply: G => { G.bonus.crit += 0.15; } },
  life:  { icon: '❤️', art: 'ic_life', name: '基地補強', say: '基地血量上限變高，再補血', val: 5, heal: 15, apply: G => { G.maxLife += 5; G.life = Math.min(G.maxLife, G.life + 15); } },
  gold:  { icon: '🪙', art: 'ic_gold', name: '一袋金幣', say: '馬上拿到金幣', apply: G => { G.gold += rewardGold(G.wave); } },
};
// 工單09：三選一的「屬性特別選項」（比較少見；可以重複拿，效果疊加）。效果的寫法跟天賦一樣（同一套效果名稱）
const ELEM_PICK_CHANCE = 0.25;   // 每次三選一，有多少機率其中一張換成屬性特別選項
const ELEM_PICK_HAVE = 3;        // 背包裡已經有這個屬性的武器或遺物：被抽到的機會是別的屬性的幾倍
const ELEM_PICKS = {
  fire:   { name: '火焰之心', say: '火傷害 +25%，燃燒多 1 秒', eff: { fireDmg: 0.25, burnTime: 1 }, art: 'ic_fire' },
  ice:    { name: '寒冰之息', say: '冰凍多 0.3 秒，減速再強 15%', eff: { freezeTime: 0.3, slowUp: 0.15 }, art: 'ic_ice' },
  poison: { name: '毒蛇之牙', say: '中毒可以多疊 1 層', eff: { poisonStack: 1 }, art: 'ic_poison' },
  bolt:   { name: '雷霆之觸', say: '電弧多跳 1 隻', eff: { boltJump: 1 }, art: 'ic_bolt' },
  curse:  { name: '法老之咒', say: '詛咒傷害 +30%', eff: { curseDmg: 0.30 }, art: 'ic_curse' },
};
// 工單10：屬性打在怪身上的特效分 3 級（只影響畫面，不影響傷害）。數字先給，之後 Antigravity 調
// 分數＝背包裡這個屬性的總加成 ÷ unit（unit 大約是一個三階屬性遺物）＋ 拿過幾次這個屬性的特別選項 × pick ＋ 點了幾格這個屬性的天賦 × talent
const ELEM_FX_LV = {
  unit: { fire: 1.0, ice: 0.75, poison: 0.3, bolt: 1.0, curse: 0.75 },
  pick: 1,        // 每拿一次這個屬性的特別選項 +幾分
  talent: 0.35,   // 每點一格這個屬性的天賦 +幾分
  lv2: 1.5,       // 幾分以上變 2 級
  lv3: 3,         // 幾分以上變 3 級
  busy: 10,       // 場上怪超過這麼多隻，3 級特效自動減量（大部分的怪改畫 2 級）
  busy2: 20,      // 超過這麼多隻，再減一次（大部分的怪改畫 1 級）
  busyKeep: 0.3,  // 減量時大約幾成的怪還畫原本的級數
};
function rewardGold(w) { return Math.round(2.5 * (6 + w * 0.6)); }
function relicTier(w) { return w >= 26 ? 4 : w >= 13 ? 3 : w >= 6 ? 2 : 1; }

// 存檔版本（格式改了就加一）
const SAVE_VERSION = 5; // 第 4 版：多了商店鎖定 locks、黃金沙漏 revived；第 5 版：多了屬性特別選項 elemPicks
