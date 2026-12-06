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

// kind: 'atk' 攻擊（科技武器）／ 'buf' 加強（被駭的古埃及聖物）
// w,h: 形狀（橫幾格 × 直幾格）；價錢是一階的價錢
const ITEMS = {
  drone: {
    kind: 'atk', name: '無人機', w: 1, h: 1, price: 4, color: '#2f9bff',
    dmg: tierVals(6), every: 0.6, // 每幾秒打一次
    style: '單體連射', note: '很快地一發一發打最前面的怪',
  },
  dog: {
    kind: 'atk', name: '機械狗', w: 2, h: 1, price: 6, color: '#4fa3c7',
    dmg: tierVals(14), every: 1.1, burn: tierVals(4), burnTime: 3,
    style: '重咬＋燒灼', note: '咬最前面的怪，之後 3 秒每秒再燒一次',
  },
  laser: {
    kind: 'atk', name: '雷射砲塔', w: 3, h: 1, price: 9, color: '#3d64ff',
    dmg: tierVals(30), every: 2.2, band: 26,
    style: '貫穿', note: '一道光貫穿整排，那一排的怪全部打到',
  },
  tesla: {
    kind: 'atk', name: '特斯拉線圈', w: 1, h: 2, price: 7, color: '#7d6bff',
    dmg: tierVals(9), every: 1.4, chain: [3, 4, 5, 6, 7],
    style: '連鎖', note: '電弧從一隻跳到下一隻',
  },
  mortar: {
    kind: 'atk', name: '迫擊砲', w: 2, h: 2, price: 10, color: '#18a3b8',
    dmg: tierVals(22), every: 2.4, radius: [46, 50, 54, 58, 62],
    style: '範圍爆炸', note: '砲彈落地爆炸，炸到一圈的怪',
  },
  // 加強類：每升一階都比「兩件低一階」加起來多
  sun: {
    kind: 'buf', name: '太陽圓盤', w: 1, h: 1, price: 5, color: '#ffb321',
    val: [0.25, 0.6, 1.3, 2.8, 6], note: '旁邊的武器傷害提高',
  },
  jar: {
    kind: 'buf', name: '卡諾卜罈', w: 1, h: 2, price: 5, color: '#e0823a',
    val: [0.2, 0.5, 1.1, 2.4, 5], note: '旁邊的武器打得更快',
  },
  eye: {
    kind: 'buf', name: '荷魯斯之眼', w: 1, h: 1, price: 6, color: '#f0c419',
    // 暴擊率，加上高階的暴擊傷害倍數
    val: [0.15, 0.35, 0.5, 0.6, 0.7], critMult: [2, 2, 2.5, 3.6, 5.6],
    note: '旁邊的武器有機率暴擊',
  },
  ankh: {
    kind: 'buf', name: '安卡', w: 1, h: 2, price: 5, color: '#d9a441',
    val: [0.25, 0.6, 1.3, 2.8, 6], note: '旁邊的武器每打死一隻怪，回血（小數會累積）',
  },
};
const ATK_IDS = ['drone', 'dog', 'laser', 'tesla', 'mortar'];
const BUF_IDS = ['sun', 'jar', 'eye', 'ankh'];

// 價錢：每高一階 ×2（等於合成用掉的料）；出售拿回一半
function itemPrice(id, tier) { return ITEMS[id].price * Math.pow(2, tier - 1); }
function sellPrice(id, tier) { return Math.max(1, Math.floor(itemPrice(id, tier) / 2)); }

// 怪物：hp 血量、spd 每秒走幾點（戰場寬 390）、atk 每次打玩家扣幾滴、hit 幾秒打一次、gold 打死給幾金
const MONSTERS = {
  scarab: { name: '聖甲蟲', hp: 9, spd: 50, atk: 1, hit: 2.0, gold: 0, size: 13, color: '#2f7d4f' },
  mummy:  { name: '木乃伊', hp: 34, spd: 22, atk: 1, hit: 2.4, gold: 1, size: 18, color: '#d8c9a3' },
  jackal: { name: '胡狼戰士', hp: 16, spd: 62, atk: 1, hit: 1.6, gold: 1, size: 16, color: '#3a3330' },
  anubis: { name: '阿努比斯（首領）', hp: 260, spd: 16, atk: 3, hit: 1.5, gold: 12, size: 34, color: '#1c1a24', boss: true },
};

// 緊急護盾：同一波裡最多扣「生命上限的一半」，之後的攻擊被護盾擋下（不會一波就死光）
const SHIELD_SHARE = 0.5;

const ECON = {
  startGold: 12,
  startLife: 30,
  waveBonus: w => 5 + w,              // 打完第 w 波給的錢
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
const CELL_PRICE = { base: 3, ratio: 1.08 };
function cellPrice(k) { return Math.round(CELL_PRICE.base * Math.pow(CELL_PRICE.ratio, k)); }

// ---- 累積（輸了也帶得走，存在手機上）----
// 古文明碎片：打死怪拿到
const SHARDS = { scarab: 0, jackal: 1, mummy: 1 };
function bossShards(w) { return 10 + w; } // 打死第 w 波的首領
// 永久升級：每級效果 per，最多 max 級；第 lv 級（從 0 算）的價錢＝base × ratio^lv
const UPGRADES = {
  gold:  { icon: '🪙', name: '起始金幣', per: 5, max: 5, base: 60, ratio: 1.6, txt: v => `+${v}` },
  life:  { icon: '❤️', name: '起始生命', per: 4, max: 5, base: 60, ratio: 1.6, txt: v => `+${v}` },
  pack:  { icon: '🎒', name: '起始背包', per: 2, max: 4, base: 80, ratio: 1.7, txt: v => `+${v}格` },
  slot:  { icon: '🛒', name: '商店多一格', per: 1, max: 2, base: 600, ratio: 3, txt: v => `+${v}格` },
  luck:  { icon: '🍀', name: '機率增加', per: 0.15, max: 5, base: 100, ratio: 1.7, txt: v => `高階×${(1 + v).toFixed(1)}` },
};
const UPG_KEYS = Object.keys(UPGRADES);
function upgCost(key, lv) { const u = UPGRADES[key]; return Math.round(u.base * Math.pow(u.ratio, lv)); }
function upgVal(key, lv) { return Math.round(UPGRADES[key].per * lv * 100) / 100; }

// 首領起點跳關：打過第 N 波的首領，下次可以從第 N 波開始，送這麼多起始金幣（另外加永久升級的起始金幣）
function jumpGold(w) { return w <= 1 ? 0 : Math.round(20 + 9 * w + w * w); }

// 怪物隨波數變強：血量倍率
function hpScale(w) { return Math.pow(1.19, w - 1); }
// 走路速度每波 +2%，最多 1.5 倍
function spdScale(w) { return Math.min(1.5, 1 + 0.02 * (w - 1)); }
// 怪物攻擊不隨波數變（變難靠血量），免得漏一隻就扣很多
function atkBonus(w) { return 0; }
function isBossWave(w) { return w % 5 === 0; }
// 壓力調整：看上一波打得多輕鬆，調下一波怪的血量。第 2 波起才調，首領波不調
//   怪都在離玩家 60 點外就被打死（太輕鬆）→ ×1.5；有怪走到門口但沒掉血 → ×1.2；
//   掉 1～4 滴（剛好有壓力）→ ×1.08；掉 5 滴以上 → ×0.8；首領血量只吃壓力的平方根
const PRESSURE = { start: 1, min: 0.6, max: 5000, fromWave: 2, easyX: 130, easy: 1.5, near: 1.2, some: 1.08, big: 0.8 };
// 壓力上限（工單04）：跟波數走。打得太好的玩家碰到上限後，就不會再被加難，永久升級變強才推得更後面
//   第 7 波以前每波最多 ×1.5，之後每波最多 ×1.12
function pressureCap(w) { return Math.pow(1.5, Math.min(w, 7) - 1) * Math.pow(1.12, Math.max(0, w - 7)); }
function nextPressure(p, w, lost, closestX) {
  if (w < PRESSURE.fromWave || isBossWave(w)) return p;
  const f = lost >= 5 ? PRESSURE.big : lost > 0 ? PRESSURE.some : closestX > PRESSURE.easyX ? PRESSURE.easy : PRESSURE.near;
  return Math.min(PRESSURE.max, pressureCap(w + 1), Math.max(PRESSURE.min, p * f));
}
// 每波小怪數量（一大群）
function waveCount(w) { return Math.round(6 + w * 3.5); }
// 出怪間隔（秒）：一群一群陸續湧出
function spawnGap(w) { return Math.max(0.14, 0.38 - w * 0.012); }
// 這一波各種怪的出現比例
function waveMix(w) {
  if (w <= 1) return { scarab: 1 };
  if (w === 2) return { scarab: 0.8, jackal: 0.2 };
  if (w === 3) return { scarab: 0.6, jackal: 0.25, mummy: 0.15 };
  return { scarab: 0.45, jackal: 0.3, mummy: 0.25 };
}

// 商店機率：前幾波只出一階
const SHOP_ODDS = {
  atkShare: 0.5, // 一格是攻擊類的機率，其餘是加強類；同類裡每件機率一樣
  tier2: w => (w < 6 ? 0 : Math.min(0.3, 0.04 * (w - 5))),
  tier3: w => (w < 11 ? 0 : Math.min(0.12, 0.02 * (w - 10))),
  tier4: w => (w < 18 ? 0 : Math.min(0.05, 0.01 * (w - 17))),
  // 五階商店不賣，只能合成
};
// luck：永久升級「機率增加」，二階以上的機率 ×(1＋luck)
function tierOdds(w, luck = 0) {
  const m = 1 + luck;
  const t4 = SHOP_ODDS.tier4(w) * m, t3 = SHOP_ODDS.tier3(w) * m, t2 = SHOP_ODDS.tier2(w) * m;
  return [1 - t2 - t3 - t4, t2, t3, t4, 0];
}

const CRIT_MULT = 2;

// 每波打完的「三選一」獎勵
const REWARDS = {
  relic: { icon: 'relic', label: '免費遺物' },
  atk:   { icon: '⚔️', label: '傷害 +12%', apply: G => { G.bonus.dmg += 0.12; } },
  rate:  { icon: '⚡', label: '攻速 +10%', apply: G => { G.bonus.rate += 0.10; } },
  crit:  { icon: '🎯', label: '暴擊 +6%', apply: G => { G.bonus.crit += 0.06; } },
  life:  { icon: '❤️', label: '生命 +6', apply: G => { G.maxLife += 2; G.life = Math.min(G.maxLife, G.life + 6); } },
  gold:  { icon: '🪙', label: '金幣', apply: G => { G.gold += rewardGold(G.wave); } },
};
function rewardGold(w) { return 6 + w; }
function relicTier(w) { return w >= 14 ? 3 : w >= 7 ? 2 : 1; }
