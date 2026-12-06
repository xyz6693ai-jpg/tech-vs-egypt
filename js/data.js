// 《金字塔駭客》數值資料（全部原創，數值表照這裡產生）
'use strict';

const TIER_MAX = 3;

// kind: 'atk' 攻擊（科技武器）／ 'buf' 加強（被駭的古埃及聖物）
// w,h: 形狀（橫幾格 × 直幾格）；價錢是一階的價錢
const ITEMS = {
  drone: {
    kind: 'atk', name: '無人機', w: 1, h: 1, price: 4, color: '#2f9bff',
    dmg: [6, 13, 28], every: 0.6, // 每幾秒打一次
    style: '單體連射', note: '很快地一發一發打最前面的怪',
  },
  dog: {
    kind: 'atk', name: '機械狗', w: 2, h: 1, price: 6, color: '#4fa3c7',
    dmg: [14, 31, 68], every: 1.1, burn: [4, 9, 20], burnTime: 3,
    style: '重咬＋燒灼', note: '咬最前面的怪，之後 3 秒每秒再燒一次',
  },
  laser: {
    kind: 'atk', name: '雷射砲塔', w: 3, h: 1, price: 9, color: '#3d64ff',
    dmg: [30, 66, 145], every: 2.2, band: 26,
    style: '貫穿', note: '一道光貫穿整排，那一排的怪全部打到',
  },
  tesla: {
    kind: 'atk', name: '特斯拉線圈', w: 1, h: 2, price: 7, color: '#7d6bff',
    dmg: [9, 20, 44], every: 1.4, chain: [3, 4, 5],
    style: '連鎖', note: '電弧從一隻跳到下一隻',
  },
  mortar: {
    kind: 'atk', name: '迫擊砲', w: 2, h: 2, price: 10, color: '#18a3b8',
    dmg: [22, 48, 105], every: 2.4, radius: 46,
    style: '範圍爆炸', note: '砲彈落地爆炸，炸到一圈的怪',
  },
  sun: {
    kind: 'buf', name: '太陽圓盤', w: 1, h: 1, price: 5, color: '#ffb321',
    val: [0.25, 0.5, 0.9], note: '旁邊的武器傷害提高',
  },
  jar: {
    kind: 'buf', name: '卡諾卜罈', w: 1, h: 2, price: 5, color: '#e0823a',
    val: [0.2, 0.4, 0.7], note: '旁邊的武器打得更快',
  },
  eye: {
    kind: 'buf', name: '荷魯斯之眼', w: 1, h: 1, price: 6, color: '#f0c419',
    val: [0.15, 0.25, 0.4], note: '旁邊的武器有機率暴擊（兩倍傷害）',
  },
  ankh: {
    kind: 'buf', name: '安卡', w: 1, h: 2, price: 5, color: '#d9a441',
    val: [1, 2, 3], note: '旁邊的武器每打死一隻怪，回血',
  },
};
const ATK_IDS = ['drone', 'dog', 'laser', 'tesla', 'mortar'];
const BUF_IDS = ['sun', 'jar', 'eye', 'ankh'];

// 價錢：二階＝一階×2，三階＝一階×4（等於合成用掉的料）；出售拿回一半
function itemPrice(id, tier) { return ITEMS[id].price * Math.pow(2, tier - 1); }
function sellPrice(id, tier) { return Math.max(1, Math.floor(itemPrice(id, tier) / 2)); }

// 怪物：hp 血量、spd 每秒走幾點（戰場寬 390）、atk 每次打玩家扣幾滴、hit 幾秒打一次、gold 打死給幾金
const MONSTERS = {
  scarab: { name: '聖甲蟲', hp: 6, spd: 46, atk: 1, hit: 1.0, gold: 0, size: 13, color: '#2f7d4f' },
  mummy:  { name: '木乃伊', hp: 26, spd: 22, atk: 2, hit: 1.5, gold: 1, size: 18, color: '#d8c9a3' },
  jackal: { name: '胡狼戰士', hp: 15, spd: 36, atk: 3, hit: 1.2, gold: 1, size: 16, color: '#3a3330' },
  anubis: { name: '阿努比斯（首領）', hp: 300, spd: 13, atk: 5, hit: 1.5, gold: 10, size: 34, color: '#1c1a24', boss: true },
};

const ECON = {
  startGold: 12,
  startLife: 20,
  waveBonus: w => 4 + w,              // 打完第 w 波給的錢
  rerollCost: n => 1 + n,             // 這一回合第 n 次刷新（n 從 0 算）的價錢
  shopSlots: 3,
  // 擴背包：依序變成這些大小，價錢
  packSteps: [
    { cols: 4, rows: 3, cost: 0 },
    { cols: 5, rows: 3, cost: 8 },
    { cols: 5, rows: 4, cost: 14 },
    { cols: 6, rows: 4, cost: 22 },
    { cols: 6, rows: 5, cost: 32 },
  ],
};

// 怪物隨波數變強：血量倍率（每波 ×1.22）
function hpScale(w) { return Math.pow(1.22, w - 1); }
// 走路速度每波 +3%，最多 1.6 倍
function spdScale(w) { return Math.min(1.6, 1 + 0.03 * (w - 1)); }
// 攻擊每 5 波 +1
function atkBonus(w) { return Math.floor((w - 1) / 5); }
function isBossWave(w) { return w % 5 === 0; }
// 每波小怪數量（一大群）
function waveCount(w) { return Math.round(8 + w * 2.5); }
// 出怪間隔（秒）：一群一群陸續湧出
function spawnGap(w) { return Math.max(0.16, 0.42 - w * 0.012); }
// 這一波各種怪的出現比例
function waveMix(w) {
  if (w <= 2) return { scarab: 1 };
  if (w === 3) return { scarab: 0.75, mummy: 0.25 };
  return { scarab: 0.5, mummy: 0.25, jackal: 0.25 };
}

// 商店機率
const SHOP_ODDS = {
  atkShare: 0.5, // 一格是攻擊類的機率，其餘是加強類；同類裡每件機率一樣
  tier2: w => (w < 3 ? 0 : Math.min(0.3, 0.05 * (w - 2))),
  tier3: w => (w < 8 ? 0 : Math.min(0.12, 0.03 * (w - 7))),
};

const CRIT_MULT = 2;
