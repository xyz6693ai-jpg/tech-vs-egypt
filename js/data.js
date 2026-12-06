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
    dmg: tierVals(14), every: 1.1, elem: { fire: 0.29 },
    style: '重咬＋燒灼', note: '咬最前面的怪，自帶一點火（之後 3 秒每秒再燒一次）',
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
    dmg: tierVals(3), every: 0.3, ramp: 0.2, rampMax: 3,
    style: '越鑽越痛', note: '鑽住最前面一隻，一直鑽傷害越來越高（最多 3 倍），換目標重算',
  },
  sat: {
    kind: 'atk', name: '衛星光炮', short: '衛星', fire: 'sky', shape: ['XXX', '.X.'], price: 11, color: '#2b5fa8', range: 'ranged', area: 'area', from: 6,
    dmg: tierVals(40), every: 6.5,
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
// 永久升級：每級效果 per，最多 max 級；第 lv 級（從 0 算）的價錢＝base × ratio^lv
const UPGRADES = {
  gold:  { icon: '🪙', art: 'ic_gold', name: '起始金幣', per: 5, max: 5, base: 60, ratio: 1.6, txt: v => `+${v}` },
  life:  { icon: '❤️', art: 'ic_life', name: '起始生命', per: 4, max: 5, base: 60, ratio: 1.6, txt: v => `+${v}` },
  pack:  { icon: '🎒', art: 'ic_pack', name: '起始背包', per: 2, max: 4, base: 80, ratio: 1.7, txt: v => `+${v}格` },
  slot:  { icon: '🛒', art: 'ic_shop', name: '商店多一格', per: 1, max: 2, base: 600, ratio: 3, txt: v => `+${v}格` },
  luck:  { icon: '🍀', name: '機率增加', per: 0.15, max: 5, base: 100, ratio: 1.7, txt: v => `高階×${(1 + v).toFixed(1)}` },
};
const UPG_KEYS = Object.keys(UPGRADES);
function upgCost(key, lv) { const u = UPGRADES[key]; return Math.round(u.base * Math.pow(u.ratio, lv)); }
function upgVal(key, lv) { return Math.round(UPGRADES[key].per * lv * 100) / 100; }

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
function itemOdds(id, w) {
  const ids = ITEMS[id].kind === 'atk' ? ATK_IDS : BUF_IDS;
  const tot = ids.reduce((a, k) => a + itemWeight(k, w), 0);
  return (ITEMS[id].kind === 'atk' ? SHOP_ODDS.atkShare : 1 - SHOP_ODDS.atkShare) * itemWeight(id, w) / tot;
}
function pickWeighted(ids, w) {
  const tot = ids.reduce((a, k) => a + itemWeight(k, w), 0);
  let r = Math.random() * tot;
  for (const k of ids) { r -= itemWeight(k, w); if (r < 0) return k; }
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
function rewardGold(w) { return Math.round(2.5 * (6 + w * 0.6)); }
function relicTier(w) { return w >= 26 ? 4 : w >= 13 ? 3 : w >= 6 ? 2 : 1; }

// 存檔版本（格式改了就加一）
const SAVE_VERSION = 3;
