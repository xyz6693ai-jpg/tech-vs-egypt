/* 工單18：測試作弊面板（只有測試模式看得到、才會生效；正式版／一般玩家完全不跑）
   - 一定要放在 balance.js 後面、data.js 前面載入：改過的數字在遊戲讀表前先蓋上去
   - js/balance.js 裡每一個「數字」都能在遊戲裡改；改完按「套用」重新載入才算數（怪物表、天賦盤是開檔時才算好的）
   - 「全部回預設」＝把改過的全部丟掉，回到 balance.js 原本的數字
   - 算力、晶片、跳波、天賦全亮、開冥界、背包大小：馬上生效，不用重新載入 */
'use strict';
const CHEAT_KEY = 'phk-cheat';
const CHEAT = (() => {
  let testOn = false;
  if (!window.CHEAT_READONLY) try { const q = new URLSearchParams(location.search).get('test'); testOn = q === '1' || (q !== '0' && localStorage.getItem('phk-test') === '1'); } catch (e) { /* 無 */ }
  // balance.js 裡可以改的表（單一常數 ARMOR_CAP、CHAPTER_N 這種 const 數字改不了，values.html 照樣列出來）
  const TABLES = { FORMULA, TALENT_RULES, PACK_STEPS, RESERVE, SHOP_TIER, SHOP_LOCK, LOGIN_CHIPS, ADS, TAL_PAGES, CHAPTERS, WAVE_MIX, MON_MIX, MON_MIX_CH1, NEW_MON, MON_RANGED, ANKH_LEECH, MON_SKILL, ADMIN_ANIM, GOLD_CUBE, SHOP_TIER07, TIER_PRICE, SELL_REFUND, BEETLE_GOLD, HELL, SINGULARITY, TAL_WASH, TAL_GATE, WEAPON_AREA, WEAPON_PASSIVE, BOSS_SKILL, BOSS_QTE, BOSS_QTE_RULE, HOTKEYS, HOTKEY_UPG, COMPILE, SYNC, FROST_SLOW, BORN, WEAPON_MOD, CTLX_RULE, SHOP_SLOTS, FIRST_CLEAR_CHIPS };
  const get = path => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), TABLES);
  function put(path, v) {
    const ks = path.split('.'), last = ks.pop();
    const o = ks.reduce((a, k) => (a == null ? undefined : a[k]), TABLES);
    if (o && typeof o[last] === 'number') { o[last] = v; return true; }
    return false;
  }
  // 預設值（套用改動之前先記下來）
  const DEF = {};
  function walk(o, path, out) {
    if (o == null) return;
    if (typeof o === 'number') { out.push(path); return; }
    if (typeof o !== 'object') return;
    for (const k of Object.keys(o)) walk(o[k], path ? `${path}.${k}` : k, out);
  }
  const ALL = [];
  walk(TABLES, '', ALL);
  for (const p of ALL) DEF[p] = get(p);
  let ov = {};
  try { ov = JSON.parse(localStorage.getItem(CHEAT_KEY)) || {}; } catch (e) { ov = {}; }
  const applied = [];
  if (testOn) for (const [p, v] of Object.entries(ov.nums || {})) if (typeof v === 'number' && isFinite(v) && !p.startsWith('SHOP_SLOTS.') && put(p, v)) applied.push(p); // 工單70 #10：商店格數不給改（以前改成 5 格會一直留著）
  const save = () => { try { localStorage.setItem(CHEAT_KEY, JSON.stringify(ov)); } catch (e) { /* 無 */ } };
  return {
    get testOn() { return testOn; }, ALL, DEF, get, applied,
    get packStep() { return testOn && typeof ov.packStep === 'number' ? ov.packStep : null; },
    set packStep(v) { ov.packStep = v; save(); },
    get resCols() { return testOn && typeof ov.resCols === 'number' ? ov.resCols : null; }, // 工單41：暫存區開幾直排（0～7）
    set resCols(v) { ov.resCols = v; save(); },
    nums() { return ov.nums || (ov.nums = {}); },
    setNum(p, v) { const n = this.nums(); if (v === DEF[p] || v == null) delete n[p]; else n[p] = v; save(); },
    reset() { const c = ov.cap; ov = {}; if (c) ov.cap = c; save(); },
    // 工單32：天賦全開（cap＝'max' 拉到 80 格、'inf' 無上限），測試模式關掉就不算
    get capOv() { let t = testOn; try { t = localStorage.getItem('phk-test') === '1'; } catch (e) { /* 無 */ } return t && ov.cap ? (ov.cap === 'inf' ? 9999 : TALENT_RULES.litMax) : null; },
    get cap() { return ov.cap || null; },
    set cap(v) { if (v) ov.cap = v; else delete ov.cap; save(); },
  };
})();

// 中文名字（常用的；沒寫的顯示原本的鍵名）
const CHEAT_LABEL = {
  'FORMULA.startGold': '開局算力', 'FORMULA.startLife': '基地血量', 'FORMULA.hpStart': '怪物血量：第 1 波倍率',
  'FORMULA.atkPerWave': '怪物攻擊：每波 +', 'FORMULA.atkPerCh': '怪物攻擊：每章 +', 'FORMULA.earlyAtkMul': '前 5 波怪物攻擊 ×',
  'FORMULA.monBase.boss.hp': '王的基礎血量', 'FORMULA.monBase.boss.atk': '王的基礎攻擊', 'FORMULA.bossRepeat': '王：打過之後倍率',
  'SHOP_LOCK.start': '鎖定次數：開局', 'SHOP_LOCK.max': '鎖定次數：最多', 'PACK_STEPS.0.0': '背包開局：寬', 'PACK_STEPS.0.1': '背包開局：高',
  'SHOP_TIER.cap.2': '舊表：2 階機率上限', 'SHOP_TIER.cap.3': '舊表：3 階機率上限', 'SHOP_TIER.cap.4': '舊表：4 階機率上限', 'SHOP_TIER.cap.5': '舊表：5 階機率上限',
  'SHOP_TIER.from.2': '舊表：2 階從第幾波', 'SHOP_TIER.from.3': '舊表：3 階從第幾波', 'SHOP_TIER.from.4': '舊表：4 階從第幾波',
  'SHOP_TIER.step.2': '舊表：2 階每波 +', 'SHOP_TIER.step.3': '舊表：3 階每波 +', 'SHOP_TIER.step.4': '舊表：4 階每波 +',
  'FORMULA.weaponCap': '武器上限：開局', 'FORMULA.maxTier': '合成上限：開局', 'FORMULA.priceMul': '商店價錢倍率', 'FORMULA.weak': '弱點倍率',
  'FORMULA.tierFrom.2': '舊表：2 階從第幾波', 'FORMULA.tierFrom.3': '舊表：3 階從第幾波', 'FORMULA.tierFrom.4': '舊表：4 階從第幾波', 'SHOP_TIER.from.5': '舊表：5 階從第幾波（9999＝不賣）', 'SHOP_TIER.step.5': '舊表：5 階每波 +',
  'SHOP_TIER07.t2.from': '2 階從第幾波', 'SHOP_TIER07.t2.at': '2 階起始機率', 'SHOP_TIER07.t2.step': '2 階每波 +', 'SHOP_TIER07.t2.cap': '2 階上限',
  'SHOP_TIER07.t3.from': '3 階從第幾波', 'SHOP_TIER07.t3.at': '3 階起始機率', 'SHOP_TIER07.t3.step': '3 階每波 +', 'SHOP_TIER07.t3.cap': '3 階上限',
  'SHOP_TIER07.t4.from': '4 階從第幾波', 'SHOP_TIER07.t4.cap': '4 階上限', 'SHOP_TIER07.t4.noLuck': '4 階沒點 LUCK 時 ×', 'SHOP_TIER07.t5.from': '5 階從第幾波', 'SHOP_TIER07.t5.cap': '5 階上限',
  'SELL_REFUND.base': '賣出回收：開局', 'SELL_REFUND.max': '賣出回收：最多', 'HELL.startGold': '冥界開局算力',
  'HOTKEYS.c.cd': 'Ctrl+C 冷卻秒', 'HOTKEYS.c.min': 'Ctrl+C 冷卻最少幾秒', 'HOTKEYS.z.cd': 'Ctrl+Z 冷卻秒', 'HOTKEYS.z.back': 'Ctrl+Z 倒回幾秒', 'HOTKEYS.b.cd': 'Backspace 冷卻秒', 'HOTKEYS.b.back': 'Backspace 拉回幾秒的路',
  'COMPILE.chance': '編譯邊：武器帶編譯邊機率', 'COMPILE.boostMul': '編譯邊：編譯加速 ×', 'COMPILE.mainMul': '主屬性倍率', 'COMPILE.flatDmg.0': '非編譯邊屬性遺物傷害 1 階 +', 'COMPILE.flatDmg.1': '非編譯邊 2 階 +', 'COMPILE.flatDmg.2': '非編譯邊 3 階 +', 'COMPILE.flatDmg.3': '非編譯邊 4 階 +', 'COMPILE.flatDmg.4': '非編譯邊 5 階 +',
  'SYNC.tiers.0': '同頻 1 階格數', 'SYNC.tiers.1': '同頻 2 階格數', 'SYNC.tiers.2': '同頻 3 階格數', 'SYNC.main.0': '同頻 1 階主線 +', 'SYNC.main.1': '同頻 2 階主線 +', 'SYNC.main.2': '同頻 3 階主線 +', 'SYNC.hell.0': '同頻 1 階冥界 +', 'SYNC.hell.1': '同頻 2 階冥界 +', 'SYNC.hell.2': '同頻 3 階冥界 +',
  'BORN.mul': '天生屬性強度（×同階屬性遺物）', 'FROST_SLOW.pct': '冷凍砲減速 %', 'FROST_SLOW.time': '冷凍砲減速秒數',
  'TALENT_RULES.litStart': '天賦點亮上限：開局', 'TALENT_RULES.litPerBoss': '每首殺一王 +', 'TALENT_RULES.litMax': '天賦點亮上限：最多',
};
// 工單56 G2：每一項都有白話中文名：寫好的用 CHEAT_LABEL，其他照鍵名一段一段翻（表名、欄位名、武器／怪物名、第幾章）
const CHEAT_WORD = {"FORMULA": "", "TALENT_RULES": "天賦盤", "PACK_STEPS": "背包大小", "RESERVE": "暫存區", "LOGIN_CHIPS": "七日登入", "ADS": "假廣告", "TAL_PAGES": "天賦分頁", "CHAPTERS": "章節", "WAVE_MIX": "每波怪物配比", "MON_MIX": "小怪配比", "MON_MIX_CH1": "第1章小怪配比", "NEW_MON": "新小怪", "MON_RANGED": "遠程怪", "ANKH_LEECH": "安卡吸血", "MON_SKILL": "小怪技能", "ADMIN_ANIM": "後台動畫", "GOLD_CUBE": "算力方塊", "SHOP_TIER07": "商店階級機率", "TIER_PRICE": "階級價錢", "BEETLE_GOLD": "聖甲蟲算力", "HELL": "冥界", "SINGULARITY": "奇點", "TAL_WASH": "洗天賦", "TAL_GATE": "天賦分段開放", "WEAPON_AREA": "武器打一群", "WEAPON_PASSIVE": "屬性武器被動", "BOSS_SKILL": "王技能", "BOSS_QTE": "王招", "BOSS_QTE_RULE": "王招共用", "HOTKEYS": "三個按鍵", "HOTKEY_UPG": "按鍵升級", "COMPILE": "編譯", "SYNC": "同頻", "WEAPON_MOD": "武器改造", "CTLX_RULE": "CTL 專精", "SHOP_SLOTS": "商店格數", "FIRST_CLEAR_CHIPS": "首通晶片", "SHOP_TIER": "舊商店表", "SHOP_LOCK": "商店鎖定", "FROST_SLOW": "冷凍砲減速", "BORN": "天生屬性", "critCap": "暴擊率上限", "critMultBase": "暴擊倍率", "dmgDownFloor": "減傷最低", "resistMax": "抗性最高", "healCap": "回血上限", "noShieldWaves": "沒護盾的波數", "shieldShare": "護盾比例", "pickHeal": "選補丁回血", "monBase": "怪物基礎", "scarab": "聖甲蟲", "hp": "血量", "atk": "攻擊", "hit": "攻擊間隔秒", "spd": "速度", "gold": "算力", "shard": "晶片", "mummy": "木乃伊", "jackal": "胡狼", "boss": "王", "hpGrowth": "血量成長", "endless": "無盡", "bossFirst": "王首通倍率", "earlyAtkWaves": "前幾波攻擊打折", "c05Mul": "C05 倍率", "berserkAt": "狂暴血量線", "berserkHit": "狂暴攻速", "spdPerWave": "速度每波 +", "spdMax": "速度最多", "countBase": "怪數基本", "countPerWave": "怪數每波 +", "bossCountShare": "王波怪數比例", "spanBase": "出怪時間基本", "spanPerWave": "出怪時間每波 +", "spanMax": "出怪時間最多", "shardBase": "晶片基本", "firstRunFloor": "第一局保底", "wave": "波", "chips": "晶片", "sellDiv": "賣價除以", "pickAtk": "補丁加攻", "pickRate": "補丁加攻速", "pickCrit": "補丁加暴擊", "pickSlots": "補丁選項數", "weaponCapMax": "武器上限最多", "elemItemProc": "屬性遺物觸發", "elemBase": "屬性基本", "proc": "觸發率", "slow": "減速", "slowTime": "減速秒", "poisonStacks": "毒層數", "poisonTime": "毒秒數", "curseVuln": "詛咒易傷", "curseTime": "詛咒秒數", "burnTime": "燒秒數", "boltJumps": "雷跳幾隻", "arcBase": "電弧傷害", "adjEff": "相鄰效果", "same": "同種", "generic": "通用", "other": "其他", "strikeR": "落雷半徑", "poisonSpreadR": "毒擴散半徑", "shatterR": "碎冰半徑", "shatterN": "碎冰隻數", "curseBoomR": "詛咒爆半徑", "comboR": "組合半徑", "overloadMul": "過載倍率", "c03Mul": "C03 倍率", "c01Left": "C01 剩餘", "curseBoomBoss": "詛咒爆對王", "curseBoomN": "詛咒爆隻數", "fireWaveBurn": "火浪燒", "meteorBurn": "隕石燒", "mummyBoomCurse": "木乃伊爆詛咒", "ringCost": "環的價錢", "cols": "直排", "rows": "橫排", "seconds": "幾秒", "rewindMain": "主線倒回", "rewindEndless": "無盡倒回", "rewindHeal": "倒回補血", "freeRerollPerWave": "每波免費刷新", "adSpeed": "廣告加速", "count": "數量", "adNeed": "要看幾次廣告", "bossAtk": "王攻擊", "cut": "過場", "resist": "抗性", "curse": "詛咒", "newMon": "新怪", "poison": "毒", "bolt": "雷", "fire": "火", "ice": "冰", "w1": "第1波", "w2": "第2波", "ch1": "第1章", "later": "之後", "rest": "其他", "armor": "護甲", "size": "大小", "fit": "圖框", "h": "高", "foot": "腳底", "stay": "停在哪", "jit": "前後錯開", "bug": "小蟲", "every": "每幾秒", "first": "第一次", "stand": "站的位置", "from": "從第幾波", "w": "寬", "shotSpd": "子彈速度", "pct": "百分比", "capPerSec": "每秒上限", "show": "顯示", "hatch": "孵化", "n": "隻數", "max": "最多", "sand": "沙", "time": "秒數", "rateDown": "攻速下降", "dash": "衝刺", "spdUp": "加速", "aura": "光環", "r": "半徑", "dr": "半徑變化", "shield": "護盾", "at": "起始", "deathBurn": "死亡燒", "x": "位置", "mul": "倍率", "evade": "閃避", "dive": "俯衝", "meleeDown": "近戰減傷", "heal": "回血", "dotHalf": "持續傷害減半", "fog": "霧", "dmgDown": "減傷", "smash": "重擊", "missGap": "打空間隔", "lineGap": "行距", "flyT": "飛行秒", "cap": "上限", "ref": "參考", "step": "每波 +", "base": "基本", "per": "每次", "lockCode": "密碼", "startRerollBonus": "開局多刷新", "startTierOdds": "開局階級機率", "startBonus": "開局加成", "dmg": "傷害", "rate": "攻速", "hpMul": "血量倍率", "washCost": "洗的價錢", "freeAdPerDay": "每天免費廣告", "lockMax": "鎖定最多", "free": "免費", "ring": "環", "half": "左右角度", "back": "往回", "stun": "暈秒", "fireT": "火秒數", "rK": "半徑倍率", "burn": "燒", "crit": "暴擊", "firstMax": "第一擊跳幾隻", "bees": "小蜂數", "push": "擊退", "atHp": "血量剩多少放", "charge": "蓄力秒", "hpPct": "血量比例", "single": "單體", "p1": "第一段", "taken": "受傷", "p2At": "第二段血量", "p2": "第二段", "beam": "光束", "stop": "停火秒", "recent": "最近", "full": "滿", "maxStacks": "最多層", "seg": "段數", "segUp": "每段加", "phases": "階段", "format": "格式", "breakPct": "打破比例", "limit": "限時秒", "pen": "懲罰秒", "lowStop": "1 階停火秒", "wrongSpeed": "錯一次倒數加快", "piles": "沙堆數", "taps": "要點幾下", "weak": "弱點", "need": "要塗幾成", "real": "真的幾根", "wrongCost": "點錯扣秒", "miss": "打空機率", "hold": "按住秒", "drain": "流失", "rise": "上升", "tiles": "牌數", "diff": "差", "flip": "翻牌秒", "hits": "要中幾次", "spin": "轉速", "zone": "區域", "hpAt": "放招血量線", "gap": "間隔秒", "scan": "掃描秒", "grace": "寬容秒", "alert": "警告秒", "slowT": "慢動作秒", "slowK": "慢動作倍率", "demo": "示範秒", "bonus": "破解加傷", "bonusT": "破解加傷秒", "unlock": "第幾章解鎖", "ctrlcCd": "Ctrl+C 冷卻", "ctrlzCd": "Ctrl+Z 冷卻", "bkspCd": "Backspace 冷卻", "ctrlcStun": "Ctrl+C 暈", "cdMin": "冷卻最少", "colorW": "顏色權重", "all": "全部", "splash": "濺射", "wing": "翅膀", "cleave": "順劈", "bites": "咬幾下", "pop": "爆", "cd": "冷卻", "qteTime": "破解時間", "buffTime": "餘威秒", "failCut": "失敗懲罰減", "up": "提升", "start": "開局", "cost": "價錢", "chance": "機率", "main": "主線", "tiers": "階格數", "startGold": "開局算力", "startLife": "基地血量", "weaponCap": "武器上限", "maxTier": "合成上限", "priceMul": "價錢倍率"};
function cheatName(p) {
  if (CHEAT_LABEL[p]) return CHEAT_LABEL[p];
  const ks = p.split('.'), out = [];
  ks.forEach((k, i) => {
    const prev = ks[i - 1];
    let w = null;
    if (/^t[1-5]$/.test(k)) w = `${k[1]} 階`;
    else if (/^\d+$/.test(k)) w = ['CHAPTERS', 'BOSS_QTE', 'BOSS_SKILL'].includes(prev) ? `第${k}章` : `#${+k + 1}`;
    else if (typeof ITEMS !== 'undefined' && ITEMS[k]) w = ITEMS[k].name;
    else if (typeof MONSTERS !== 'undefined' && MONSTERS[k] && /^N\d/.test(k)) w = MONSTERS[k].name;
    else if (k in CHEAT_WORD) w = CHEAT_WORD[k];
    else w = k;
    if (w) out.push(w);
  });
  return out.length > 1 ? out[0] + out.slice(1).join('・').replace(/・(#\d+)/g, '$1') : out.join(''); // 例：ADS.seconds →「假廣告幾秒」
}
// 分組（常用的放最上面）
const CHEAT_GROUPS = [
  { name: '常用數字', open: true, paths: ['FORMULA.startGold', 'FORMULA.startLife', 'FORMULA.hpStart', 'FORMULA.monBase.boss.hp', 'FORMULA.atkPerWave', 'FORMULA.earlyAtkMul', 'SHOP_LOCK.start', 'SHOP_LOCK.max', 'PACK_STEPS.0.0', 'PACK_STEPS.0.1', 'FORMULA.weaponCap', 'FORMULA.maxTier'] },
  { name: '商店階級機率（平衡單07）', pre: ['SHOP_TIER07', 'TIER_PRICE', 'SELL_REFUND', 'BEETLE_GOLD'] },
  { name: '王技能（平衡單09）', pre: ['BOSS_SKILL'] },
  { name: '王招（工單36）', pre: ['BOSS_QTE', 'BOSS_QTE_RULE'] },
  { name: '三個按鍵、編譯／同頻', pre: ['HOTKEYS', 'HOTKEY_UPG', 'COMPILE', 'SYNC', 'FROST_SLOW', 'BORN'] },
  { name: '冥界、奇點', pre: ['HELL', 'SINGULARITY', 'TAL_WASH'] },
  { name: '天賦分段開放（工單43；工單45 停用 off:true）', pre: ['TAL_GATE'] },
  { name: '武器打一群、屬性武器被動（工單44）', pre: ['WEAPON_AREA', 'WEAPON_PASSIVE'] },
  { name: '舊的商店機率表（已不用）', pre: ['SHOP_TIER', 'FORMULA.tierFrom'] },
  { name: '王的血量（首通倍率）', pre: ['FORMULA.bossFirst', 'FORMULA.bossRepeat', 'FORMULA.monBase.boss'] },
  { name: '怪物強度（血量、攻擊、速度）', pre: ['FORMULA.hpStart', 'FORMULA.hpGrowth', 'FORMULA.monBase', 'FORMULA.atk', 'FORMULA.early', 'FORMULA.spd', 'FORMULA.berserk', 'FORMULA.count', 'FORMULA.span', 'FORMULA.bossCount', 'ARMOR'] },
  { name: '我方傷害、屬性', pre: ['FORMULA.crit', 'FORMULA.dmg', 'FORMULA.weak', 'FORMULA.resist', 'FORMULA.elem', 'FORMULA.arc', 'FORMULA.adj', 'FORMULA.strike', 'FORMULA.poison', 'FORMULA.shatter', 'FORMULA.curse', 'FORMULA.combo', 'FORMULA.overload', 'FORMULA.c0', 'FORMULA.fire', 'FORMULA.meteor', 'FORMULA.mummy', 'FORMULA.pick'] },
  { name: '基地', pre: ['FORMULA.startLife', 'FORMULA.heal', 'FORMULA.noShield', 'FORMULA.shield'] },
  { name: '算力、晶片、商店', pre: ['FORMULA.startGold', 'FORMULA.shard', 'FORMULA.firstRun', 'FORMULA.price', 'FORMULA.sell', 'FORMULA.weaponCap', 'FORMULA.maxTier', 'SHOP_LOCK', 'RESERVE', 'PACK_STEPS'] },
  { name: '天賦盤規則', pre: ['TALENT_RULES'] },
  { name: '七日登入、廣告、天賦分頁、畫面', pre: ['LOGIN_CHIPS', 'ADS', 'TAL_PAGES', 'ADMIN_ANIM', 'GOLD_CUBE'] },
  { name: '新小怪（N01～N12）', pre: ['NEW_MON'] },
  { name: '遠程怪（工單46）', pre: ['MON_RANGED'] },
  { name: '小怪技能', pre: ['MON_SKILL'] },
  { name: '章節（王攻擊、抗性、同章新怪）', pre: ['CHAPTERS'] },
  { name: '出怪比例', pre: ['WAVE_MIX', 'MON_MIX'] },
];
function cheatGroupOf(p) {
  for (let i = 1; i < CHEAT_GROUPS.length; i++) if (CHEAT_GROUPS[i].pre.some(x => p === x || p.startsWith(x))) return i;
  return CHEAT_GROUPS.length; // 其他
}

// 工單32：推薦流派（每個 80 格內，從中心連得到；測試模式一鍵套用，有還原）
const CHEAT_BASE = ["I01", "I02", "I03", "I04", "I05", "I06", "PACK1", "I08", "I09", "I10", "I11", "I12", "CMP1", "I13", "I14", "I15", "I16", "I07", "WCAP1", "WCAP2", "WCAP3", "PACK3", "LOCK1", "LUCK1"]; // 共用：基礎、經濟、背包、商店、編譯、暴擊、武器上限（24 格）
const CHEAT_BUILDS = [
  { id: 'fire', name: '火', say: '火路線點到隕石天降：燒傷會擴散、燒死會爆炸。搭迫擊砲（天生火，炸一圈一起燒），撿拉神之焰貼在迫擊砲的紅邊上加強。', cells: CHEAT_BASE.concat(["FIR01", "FIR02", "FIR03", "FIR04", "FIR05", "FIR06", "FIR07", "FIR08", "FIR09", "FIR10", "FIR11", "FIR12", "FIR13", "FIR14", "CTL09", "CTL11", "CTL08", "CTL07", "CTL06"]) }, // 工單50：機率操控改方陣，補上連過去的格
  { id: 'ice', name: '冰', say: '冰路線點到冰爆連鎖：先冰凍再碎冰濺射。搭冷凍砲（天生冰，又能減速），撿孔蘇冰鏡貼在冷凍砲的藍邊上加強。', cells: CHEAT_BASE.concat(["ICE01", "ICE02", "ICE03", "ICE04", "ICE05", "ICE06", "ICE07", "ICE08", "ICE09", "ICE10", "ICE11", "ICE12", "ICE13", "ICE14", "CTL06", "CTL13", "BLT06", "CTL12", "CTL11"]) }, // 工單50：機率操控改方陣，補上連過去的格
  { id: 'poison', name: '毒', say: '毒路線點到毒沼：毒一直疊層、死了噴毒霧、地上留毒沼。搭蜂群無人機（天生毒，3 架分頭打、多隻一起中毒），撿眼鏡蛇冠貼在蜂群的綠邊上加強。', cells: CHEAT_BASE.concat(["POI01", "POI02", "POI03", "POI04", "POI05", "POI06", "POI07", "POI08", "POI09", "POI10", "POI11", "POI12", "POI13", "POI14", "CTL07", "CTL15", "CTL06", "BLT06", "CTL10", "CTL09", "CTL08"]) }, // 工單50：機率操控改方陣，補上連過去的格
  { id: 'bolt', name: '雷', say: '雷路線點到沙暴雷霆：電弧一直跳、天上落雷。搭特斯拉線圈（天生雷，電弧連著跳），撿賽特雷杖貼在線圈的黃邊上加強。', cells: CHEAT_BASE.concat(["BLT01", "BLT02", "BLT03", "BLT04", "BLT05", "BLT06", "BLT07", "BLT08", "BLT09", "BLT10", "BLT11", "BLT12", "BLT13", "BLT14", "CTL10", "CTL12", "CTL09", "CTL08", "CTL07", "CTL06"]) }, // 工單50：機率操控改方陣，補上連過去的格
  { id: 'curse', name: '詛咒', say: '詛咒路線點到亡靈軍團：怪中詛咒變脆、死了爆炸、叫木乃伊幫打。搭聲波塔（天生詛咒，震一圈前排一起中咒），撿法老詛咒貼在聲波塔的紫邊上加強。', cells: CHEAT_BASE.concat(["CUR01", "CUR02", "CUR03", "CUR04", "CUR05", "CUR06", "CUR07", "CUR08", "CUR09", "CUR10", "CUR11", "CUR12", "CUR13", "CUR14", "CTL08", "CTL14", "CTL07", "CTL06", "BLT06", "CTL09"]) }, // 工單50：機率操控改方陣，補上連過去的格
  { id: 'boss', name: '破解王', say: '專打王：打王傷害、王招限時、破解加成和失敗懲罰減輕，加上武器改造五條（無人機、機械狗、機械蜘蛛、鑽頭、衛星），再接詛咒的弒王審判。王關用 Ctrl+C 讓王當機。', cells: ["I01", "I02", "I03", "I04", "I05", "I06", "PACK1", "I08", "I09", "I11", "I12", "CMP1", "I13", "I14", "I15", "I16", "WCAP1", "WCAP2", "WCAP3", "W01a", "W01b", "W02a", "W02b", "W03a", "W03b", "W04a", "W04b", "W05a", "W05b", "W06a", "W06b", "W07a", "W07b", "W07c", "W08a", "W08b", "W08c", "W09a", "W09b", "W09c", "W10a", "W10b", "W10c", "W11a", "W11b", "W11c", "W12a", "W12b", "W12c", "CUR01", "CUR04", "CUR05", "CUR06", "CUR07", "CUR08", "CUR09", "CUR10", "CTL14", "CTL13", "CTL12", "CTL11", "PACK3"] }, // 工單50：補上連過去的格
  { id: 'eco', name: '經濟商店', say: '先賺再打：開局算力、賣價退款、鎖定次數、高階機率、五種屬性的回收各點一格，背包和武器上限開滿。搭什麼都行，靠商店刷出高階武器。', cells: ["I01", "I02", "I03", "I04", "I05", "I06", "PACK1", "I08", "PACK3", "PACK4", "I09", "I07", "I10", "I11", "I12", "CMP1", "I13", "I14", "I15", "I16", "WCAP1", "WCAP2", "WCAP3", "WCAP4", "SELL1", "SELL2", "SELL3", "SELL4", "LOCK1", "LOCK2", "LOCK3", "LOCK4", "LUCK1", "LUCK2", "LUCK3", "LUCK4", "FIR01", "FIR02", "ICE01", "ICE02", "POI01", "POI02", "BLT01", "BLT02", "CUR01", "CUR02"] },
];
const CHEAT_BAK = 'phk-cheat-bak';
// 改天賦之前存一份（只存第一次；按「還原」回到這份）
function cheatBackup() {
  try { if (localStorage.getItem(CHEAT_BAK)) return; localStorage.setItem(CHEAT_BAK, JSON.stringify({ talent: talState(), shards: META.shards, cap: CHEAT.cap })); } catch (e) { /* 無 */ }
}
function cheatHasBak() { try { return !!localStorage.getItem(CHEAT_BAK); } catch (e) { return false; } }
function cheatRestore() {
  let b = null;
  try { b = JSON.parse(localStorage.getItem(CHEAT_BAK)); } catch (e) { b = null; }
  if (!b) return false;
  META.talent = b.talent; META.shards = b.shards; CHEAT.cap = b.cap || null;
  try { localStorage.removeItem(CHEAT_BAK); } catch (e) { /* 無 */ }
  cheatTalLive(); saveMeta();
  return true;
}
// 這一局馬上生效（一般點天賦是下一局）
function cheatTalLive() {
  const live = typeof G !== 'undefined' && G && G.phase !== 'lost' && G.phase !== 'clear';
  if (live && Array.isArray(G.talLit)) { G.talLit = talState().lit.slice(); G.statCache = new Map(); try { renderUI(); } catch (e) { /* 無 */ } }
  if (typeof renderTalents === 'function' && !document.getElementById('talentScreen').classList.contains('hidden')) try { renderTalents(); } catch (e) { /* 無 */ }
}
// 天賦全開：上限拉到 80（或無上限）、迷霧全開、終極天賦不用先通關、給夠點滿的晶片；不幫忙點，自己配
function cheatTalOpen(inf) {
  cheatBackup();
  CHEAT.cap = inf ? 'inf' : 'max';
  const t = talState(), all = [...TALENT_BOARD.byId.keys()];
  t.seen = all.slice();
  const need = TALENT_BOARD.cells.reduce((a, c) => a + c.cost, 0) - talentSpent();
  if (META.shards < need) META.shards = need;
  saveMeta(); cheatTalLive();
}
// 套用流派：天賦盤換成這組（不花晶片）
function cheatBuild(id) {
  const b = CHEAT_BUILDS.find(x => x.id === id);
  if (!b) return false;
  cheatBackup();
  if (!CHEAT.cap) CHEAT.cap = 'max';
  const t = talState(), lit = ['T000', ...b.cells.filter(c => TALENT_BOARD.byId.has(c))];
  t.lit = lit;
  for (const id2 of lit) for (const n of TALENT_BOARD.byId.get(id2).nb.concat(id2)) if (!t.seen.includes(n)) t.seen.push(n);
  saveMeta(); cheatTalLive();
  return true;
}
// 背包空格全部塞 1 階無人機（不管武器上限；測卡不卡）
function cheatFillDrones() {
  if (typeof G === 'undefined' || !G || G.phase === 'lost' || G.phase === 'clear') return 0;
  let n = 0, sp;
  while (n < 300 && (sp = findSpot('drone'))) { G.items.push(makeItem('drone', 1, sp.x, sp.y, sp.rot)); n++; }
  G.statCache = new Map(); renderUI();
  return n;
}
// 跳章：第幾章第幾波直接開打（不經過商店）
function cheatGo(ch, wi) {
  const w = (Math.max(1, Math.min(CHAPTER_N, ch)) - 1) * CHAPTER_WAVES + Math.max(1, Math.min(CHAPTER_WAVES, wi));
  beginRun(w);
  if (!G.paused && G.phase === 'shop') startWave(); // 第 1 波第一次玩會先播過場，看完再自己按開打
  return w;
}

// 工單61 C1：保護正式存檔：第一次按任何會改存檔的鈕之前，整個正式存檔（天賦、晶片、這一局、最近的每局紀錄）先備份一份；
// 面板最上面「回到正式存檔」一鍵還原。備份存在的期間打的局，紀錄標「測試」。跟測試面板一樣只在測試模式出現（上架版 on 改 false 也會整個關掉）
const TEST_BAK = { on: true, key: 'phk-test-bak', acts: ['gold', 'gold+', 'shards', 'shards+', 'wave', 'ch', 'talAll', 'talNone', 'talOpen', 'talInf', 'talReset', 'build', 'go', 'boss', 'skip', 'drones', 'hell', 'hellOff', 'pack', 'res', 'tutReset', 'tutSkip'] };
function testBakHas() { try { return TEST_BAK.on && !!localStorage.getItem(TEST_BAK.key); } catch (e) { return false; } }
function testBakSave() {
  if (!TEST_BAK.on || testBakHas()) return false;
  try {
    if (typeof saveMeta === 'function') saveMeta();
    if (typeof saveGame === 'function') saveGame();
    const g = k => localStorage.getItem(k);
    localStorage.setItem(TEST_BAK.key, JSON.stringify({ at: Date.now(), meta: g(META_KEY), save: g(SAVE_KEY), runlog: g(RUNLOG_KEY), cheatBak: g(CHEAT_BAK), cap: CHEAT.cap }));
    return true;
  } catch (e) { return false; }
}
function testBakRestore() {
  let b = null;
  try { b = JSON.parse(localStorage.getItem(TEST_BAK.key)); } catch (e) { b = null; }
  if (!b) return false;
  const put = (k, v) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); };
  put(META_KEY, b.meta); put(SAVE_KEY, b.save); put(RUNLOG_KEY, b.runlog); put(CHEAT_BAK, b.cheatBak);
  CHEAT.cap = b.cap || null;
  localStorage.removeItem(TEST_BAK.key);
  return true;
}
// 面板（遊戲都載完才做）
function cheatMount() {
  if (!document.body.classList.contains('test-on') || document.getElementById('cheatBtn')) return; // 測試模式開著才做（關掉時 .test-only 會藏起來）
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'cheatBtn'; btn.className = 'cheat-btn test-only'; btn.textContent = '🛠'; btn.setAttribute('aria-label', '測試作弊面板');
  // 工單59 A2：跟「回報」一樣浮在最上層、可以拖、記住位置（存畫面比例），不佔版面
  const KEY = 'phk-cheat-pos1';
  let pos = null, drag = null;
  try { const sv = JSON.parse(localStorage.getItem(KEY)); if (sv && sv.rx != null) pos = sv; } catch (e) { /* 無 */ }
  const place = () => { if (!pos) return; btn.style.left = `${Math.max(0, Math.min(innerWidth - 40, pos.rx * innerWidth))}px`; btn.style.top = `${Math.max(0, Math.min(innerHeight - 40, pos.ry * innerHeight))}px`; btn.style.right = 'auto'; btn.style.bottom = 'auto'; };
  place();
  btn.addEventListener('pointerdown', ev => { ev.stopPropagation(); const r = btn.getBoundingClientRect(); drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, x: r.left, y: r.top, moved: false }; try { btn.setPointerCapture(ev.pointerId); } catch (e) { /* 無 */ } });
  btn.addEventListener('pointermove', ev => {
    if (!drag || drag.id !== ev.pointerId) return;
    const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true; pos = { rx: (drag.x + dx) / innerWidth, ry: (drag.y + dy) / innerHeight }; place();
  });
  btn.addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved; drag = null;
    if (moved) { try { localStorage.setItem(KEY, JSON.stringify(pos)); } catch (e) { /* 無 */ } return; }
    cheatOpen();
  });
  btn.addEventListener('click', ev => ev.stopPropagation());
  addEventListener('resize', place);
  document.body.appendChild(btn);
}
function cheatOpen() {
  let ov = document.getElementById('cheatScreen');
  if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'cheatScreen'; ov.className = 'cheat-screen';
  const runOn = typeof G !== 'undefined' && G && G.phase !== 'lost' && G.phase !== 'clear';
  const n = CHEAT.nums();
  const changed = Object.keys(n).length;
  const row = p => {
    const cur = p in n ? n[p] : CHEAT.DEF[p];
    const mod = p in n;
    return `<label class="ch-row${mod ? ' mod' : ''}"><span class="ch-k">${cheatName(p)}<small class="ch-en">${p.replace(/^FORMULA\./, '')}</small></span>${mod ? `<small class="ch-def">原 ${CHEAT.DEF[p]}</small>` : ''}<input type="number" inputmode="decimal" step="any" data-p="${p}" value="${cur}"></label>`;
  };
  const buckets = CHEAT_GROUPS.map(() => []);
  buckets.push([]);
  for (const p of CHEAT.ALL) buckets[cheatGroupOf(p)].push(p);
  let html = `<div class="ch-head"><button type="button" class="back-btn" id="chClose" aria-label="關閉">‹</button><b>測試作弊面板</b><span class="ch-note">只在測試模式</span></div>
  <div class="ch-body">
  ${TEST_BAK.on ? `<div class="ch-bak${testBakHas() ? ' on' : ''}"><button type="button" data-a="bakBack" ${testBakHas() ? '' : 'disabled'}>回到正式存檔</button><small>${testBakHas() ? `正式存檔已備份（${new Date(JSON.parse(localStorage.getItem(TEST_BAK.key)).at).toLocaleString('zh-TW', { hour12: false })}）；現在打的局紀錄標「測試」` : '還沒動過存檔；第一次按會改存檔的鈕之前會自動備份'}</small></div>` : ''}
  <details class="ch-grp" open><summary>馬上生效</summary>
    <div class="ch-act"><span>算力</span><input type="number" id="chGold" value="${runOn ? Math.floor(G.gold) : 0}" ${runOn ? '' : 'disabled'}><button type="button" data-a="gold">設定</button><button type="button" data-a="gold+">+1000</button></div>
    <div class="ch-act"><span>資料晶片</span><input type="number" id="chShards" value="${Math.floor(META.shards)}"><button type="button" data-a="shards">設定</button><button type="button" data-a="shards+">+10000</button></div>
    <div class="ch-act"><span>跳到第幾波</span><input type="number" id="chWave" value="${runOn ? G.wave : 1}" min="1"><button type="button" data-a="wave">開打</button></div>
    <div class="ch-act"><span>跳到第幾章</span><input type="number" id="chCh" value="1" min="1" max="${CHAPTER_N}"><button type="button" data-a="ch">開打</button></div>
    <div class="ch-act"><span>天賦</span><button type="button" data-a="talAll">全部點亮</button><button type="button" data-a="talNone">全部洗掉</button></div>
    <div class="ch-act ch-fast"><span>測試加速</span><button type="button" data-a="fast" data-v="1" class="${SETTINGS.fastTest ? 'on' : ''}">開（1～10 倍）</button><button type="button" data-a="fast" data-v="0" class="${SETTINGS.fastTest ? '' : 'on'}">關</button></div>
    <div class="ch-act"><span>每局紀錄</span><button type="button" data-a="runlog">匯出最近 10 局（複製）</button></div>
    <div class="ch-act"><span>無盡冥界</span><button type="button" data-a="hell">解鎖</button><button type="button" data-a="hellOff">關回去</button></div>
    <div class="ch-act ch-pack"><span>背包大小</span>${PACK_STEPS.map((s, i) => `<button type="button" data-a="pack" data-v="${i}" class="${CHEAT.packStep === i ? 'on' : ''}">${s[0]}×${s[1]}</button>`).join('')}<button type="button" data-a="pack" data-v="" class="${CHEAT.packStep == null ? 'on' : ''}">照天賦</button></div>
    <div class="ch-act ch-pack"><span>暫存區直排</span>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<button type="button" data-a="res" data-v="${i}" class="${CHEAT.resCols === i ? 'on' : ''}">${i}</button>`).join('')}<button type="button" data-a="res" data-v="" class="${CHEAT.resCols == null ? 'on' : ''}">照天賦</button></div>
  </details>
  <details class="ch-grp" open><summary>工單32：天賦、跳章、流派、跳過</summary>
    <div class="ch-act"><span>天賦全開</span><button type="button" data-a="talOpen" class="${CHEAT.cap === 'max' ? 'on' : ''}">上限 ${TALENT_RULES.litMax} 格＋晶片</button><button type="button" data-a="talInf" class="${CHEAT.cap === 'inf' ? 'on' : ''}">無上限</button><button type="button" data-a="talBack" ${cheatHasBak() ? '' : 'disabled'}>還原</button></div>
    <div class="ch-act"><span>洗點</span><button type="button" data-a="talReset">一鍵洗點（不花晶片）</button></div>
    <div class="ch-act"><span>新手教學</span><button type="button" data-a="tutReset">重置教學</button><button type="button" data-a="tutSkip">全部跳過</button></div>
    <div class="ch-act"><span>跳章叫王</span>第<input type="number" id="chGoCh" value="${runOn ? Math.min(CHAPTER_N, Math.ceil(G.wave / CHAPTER_WAVES)) : 1}" min="1" max="${CHAPTER_N}" style="width:52px">章 第<input type="number" id="chGoW" value="1" min="1" max="${CHAPTER_WAVES}" style="width:44px">波<button type="button" data-a="go">開打</button><button type="button" data-a="boss">叫這章的王</button></div>
    <div class="ch-act"><span>這一波</span><button type="button" data-a="skip" ${runOn && G.phase === 'fight' ? '' : 'disabled'}>直接打完（跳過）</button><button type="button" data-a="drones" ${runOn ? '' : 'disabled'}>放滿無人機</button></div>
    <div class="ch-act" style="border-top:0"><span style="width:100%">推薦流派（按一下天賦盤換成這組，有「還原」）</span></div>
    ${CHEAT_BUILDS.map(b => `<div class="ch-build"><button type="button" data-a="build" data-v="${b.id}">${b.name}（${b.cells.length} 格）</button><small>${b.say}</small></div>`).join('')}
  </details>`;
  CHEAT_GROUPS.forEach((g, i) => {
    const list = i === 0 ? g.paths : buckets[i];
    if (!list.length) return;
    html += `<details class="ch-grp"${g.open ? ' open' : ''}><summary>${g.name}<small>${list.length} 個</small></summary>${list.map(row).join('')}</details>`;
  });
  if (buckets[CHEAT_GROUPS.length].length) html += `<details class="ch-grp"><summary>其他<small>${buckets[CHEAT_GROUPS.length].length} 個</small></summary>${buckets[CHEAT_GROUPS.length].map(row).join('')}</details>`;
  html += `</div><div class="ch-foot"><button type="button" class="ch-reset" data-a="reset">全部回預設</button><span class="ch-cnt">已改 <b>${changed}</b> 個</span><button type="button" class="ch-apply" data-a="apply">套用（重新載入）</button></div>`;
  ov.innerHTML = html;
  (document.getElementById('stage') || document.body).appendChild(ov);
  document.body.classList.add('cheat-open');
  const say = t => { if (typeof toast === 'function') toast(t); };
  const val = id => Number(document.getElementById(id).value);
  ov.addEventListener('change', ev => {
    const p = ev.target.dataset.p;
    if (!p) return;
    const v = Number(ev.target.value);
    if (!isFinite(v) || ev.target.value === '') return;
    CHEAT.setNum(p, v);
    const r = ev.target.closest('.ch-row'), mod = p in CHEAT.nums();
    r.classList.toggle('mod', mod);
    let d = r.querySelector('.ch-def');
    if (mod && !d) { d = document.createElement('small'); d.className = 'ch-def'; d.textContent = `原 ${CHEAT.DEF[p]}`; r.insertBefore(d, ev.target); }
    if (!mod && d) d.remove();
    ov.querySelector('.ch-cnt b').textContent = Object.keys(CHEAT.nums()).length;
  });
  ov.addEventListener('click', ev => {
    const a = ev.target.dataset.a;
    if (ev.target.id === 'chClose') { ov.remove(); document.body.classList.remove('cheat-open'); return; }
    if (!a) return;
    if (a === 'bakBack') { if (testBakRestore()) { say('回到正式存檔了，重新載入…'); setTimeout(() => location.reload(), 300); } return; }
    if (TEST_BAK.acts.includes(a) && testBakSave()) { say('正式存檔先備份好了（面板最上面可以還原）'); const bk = ov.querySelector('.ch-bak'); if (bk) { bk.classList.add('on'); bk.querySelector('button').disabled = false; bk.querySelector('small').textContent = '正式存檔已備份；現在打的局紀錄標「測試」'; } }
    const live = typeof G !== 'undefined' && G && G.phase !== 'lost' && G.phase !== 'clear';
    if (a === 'gold' && live) { G.gold = Math.max(0, val('chGold')); renderUI(); say('算力改好了'); }
    if (a === 'gold+' && live) { G.gold += 1000; document.getElementById('chGold').value = Math.floor(G.gold); renderUI(); }
    if (a === 'shards' || a === 'shards+') {
      META.shards = a === 'shards' ? Math.max(0, val('chShards')) : META.shards + 10000;
      document.getElementById('chShards').value = Math.floor(META.shards);
      saveMeta(); if (typeof renderHome === 'function') renderHome(); say('晶片改好了');
    }
    if (a === 'wave' || a === 'ch') {
      const w = a === 'wave' ? Math.max(1, Math.round(val('chWave'))) : (Math.max(1, Math.min(CHAPTER_N, Math.round(val('chCh')))) - 1) * CHAPTER_WAVES + 1;
      ov.remove(); document.body.classList.remove('cheat-open'); beginRun(w); return;
    }
    if (a === 'talAll' || a === 'talNone') {
      const t = talState();
      if (a === 'talAll') { t.lit = [...TALENT_BOARD.byId.keys()]; t.seen = [...TALENT_BOARD.byId.keys()]; } else t.lit = ['T000'];
      if (live && Array.isArray(G.talLit)) { G.talLit = t.lit.slice(); G.statCache = new Map(); renderUI(); } // 工單23：作弊面板改天賦這一局馬上生效（一般點天賦是下一局）
      saveMeta(); say(a === 'talAll' ? `天賦 ${t.lit.length - 1} 格全部點亮` : '天賦全部洗掉了');
    }
    if (a === 'talOpen' || a === 'talInf') { cheatTalOpen(a === 'talInf'); say(a === 'talInf' ? '天賦無上限，晶片給夠了，自己配點' : `天賦上限 ${TALENT_RULES.litMax} 格、全開，晶片給夠了，自己配點`); cheatOpen(); return; }
    if (a === 'talBack') { say(cheatRestore() ? '天賦和晶片還原了' : '沒有可以還原的'); cheatOpen(); return; }
    if (a === 'tutReset') { tutReset(); say('教學記號清掉了：下一局從頭教（第一次輸、遺物貼邊、第一隻王 Ctrl+C 也會再教）'); return; } // 工單67
    if (a === 'tutSkip') { tutSkipAll(); saveMeta(); say('教學全部當成教過了'); return; }
    if (a === 'talReset') { const back = resetTalents(); cheatTalLive(); say(`洗點了，退回 ${back} 晶片`); }
    if (a === 'build') { const b = CHEAT_BUILDS.find(x => x.id === ev.target.dataset.v); if (cheatBuild(b.id)) say(`天賦換成「${b.name}」${b.cells.length} 格（可以按還原）`); cheatOpen(); return; }
    if (a === 'go') { const w = Math.round(val('chGoW')); ov.remove(); document.body.classList.remove('cheat-open'); cheatGo(Math.round(val('chGoCh')), w); return; }
    if (a === 'boss') {
      ov.remove(); document.body.classList.remove('cheat-open');
      if (live && G.phase === 'fight') { spawn(`boss${bossChapter(G.wave)}`); say(`第 ${bossChapter(G.wave)} 章的王出來了`); }
      else cheatGo(Math.round(val('chGoCh')), CHAPTER_WAVES);
      return;
    }
    if (a === 'skip') { ov.remove(); document.body.classList.remove('cheat-open'); if (typeof testMode !== 'undefined') testMode.skipWave(); return; }
    if (a === 'drones') { const k = cheatFillDrones(); say(`放了 ${k} 台無人機`); }
    if (a === 'hell' || a === 'hellOff') { META.mainClear = a === 'hell'; saveMeta(); if (typeof renderHome === 'function') renderHome(); say(a === 'hell' ? '無盡冥界解鎖了' : '無盡冥界關回去了'); }
    if (a === 'pack') {
      CHEAT.packStep = ev.target.dataset.v === '' ? null : Number(ev.target.dataset.v);
      ov.querySelectorAll('[data-a=pack]').forEach(b => b.classList.toggle('on', b === ev.target));
      say('背包大小下一局生效（按「套用」也會重開）');
    }
    if (a === 'res') { // 工單41：暫存區開幾直排，馬上生效
      CHEAT.resCols = ev.target.dataset.v === '' ? null : Number(ev.target.dataset.v);
      ov.querySelectorAll('[data-a=res]').forEach(b => b.classList.toggle('on', b === ev.target));
      if (typeof renderUI === 'function') renderUI();
      say(CHEAT.resCols == null ? '暫存區照天賦開' : `暫存區開 ${CHEAT.resCols} 直排（${CHEAT.resCols * 2} 格）`);
    }
    if (a === 'runlog' && typeof exportRunLog === 'function') exportRunLog();
    if (a === 'fast') { // 工單23：測試加速開關（跟設定後台同一個）
      SETTINGS.fastTest = ev.target.dataset.v === '1';
      if (!speedSteps().includes(speedMul)) { speedMul = 1; try { localStorage.setItem(SPEED_KEY, '1'); } catch (e) { /* 無 */ } }
      saveSettings(); renderUI();
      ov.querySelectorAll('[data-a=fast]').forEach(b => b.classList.toggle('on', b === ev.target));
      say(SETTINGS.fastTest ? '測試加速開了（1～10 倍）' : '測試加速關了');
    }
    if (a === 'reset') { CHEAT.reset(); say('全部回預設，重新載入…'); setTimeout(() => location.reload(), 300); }
    if (a === 'apply') { if (typeof saveGame === 'function' && live) try { saveGame(); } catch (e) { /* 無 */ } location.reload(); }
  });
}
