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
// range: 'melee' 近戰／ 'ranged' 遠程（工單33：不再管距離，整個戰場都打得到；只給怪的技能看，例如俯衝減近戰傷害）；area: 'single' 單體／ 'area' 範圍
// 工單33：born＝天生屬性（迫擊砲火、冷凍砲冰、特斯拉雷、蜂群毒、聲波塔詛咒），換屬性只改這一個字；沒寫的 5 把沒屬性，靠編譯（編譯邊）加
//   born 也是商店機率用的「系」（CTL 專精池看它）；工單22 的 fam 拿掉
// from: 第幾波開始會在商店出現（新道具第 6 波後慢慢變多）
const ITEMS = {
  drone: {
    kind: 'atk', name: '無人機', short: '無人機', fire: 'shot', shape: ['X'], price: 4, color: '#2f9bff', range: 'ranged', area: 'area',
    dmg: tierVals(5), every: 0.6, shotSpd: 620, splash: 'drone', // every：每幾秒打一次；splash：打到的地方小濺射（工單44，數字在 WEAPON_AREA）
    style: '連射濺射', note: '很快地一發一發打最前面的怪，打到的地方旁邊的怪也吃一半',
  },
  dog: {
    kind: 'atk', name: '機械狗', short: '機械狗', fire: 'bite', shape: ['XX'], price: 6, color: '#4fa3c7', range: 'melee', area: 'area',
    dmg: tierVals(10), every: 1.1, run: 320, stun: 0.3, // run：跑多快；stun：被咬到的怪停幾秒（工單33：不再是火系） // 工單51（平衡單14）：dmg 14 → 10
    style: '撲咬順劈', note: '從基地前跑出去撲咬最前面的怪，順手劈到旁邊的怪，被咬到的都停一下',
  },
  laser: {
    kind: 'atk', name: '機械蜘蛛', short: '蜘蛛', fire: 'pierce', shape: ['XXX'], price: 9, color: '#3d64ff', range: 'ranged', area: 'area',
    dmg: tierVals(21), every: 2.2, band: 26, // 工單51（平衡單14）：dmg 24 → 21
    style: '貫穿', note: '一道光貫穿整排，那一排的怪全部打到',
  },
  tesla: {
    kind: 'atk', name: '特斯拉線圈', short: '線圈', fire: 'chain', shape: ['X', 'X'], price: 7, color: '#7d6bff', range: 'ranged', area: 'area',
    dmg: Object.assign(tierVals(10), [15, 31, 75]), every: 1.4, chain: [3, 4, 4, 5, 5], born: 'bolt', // 平衡單18補：1～3 階傷害 10／25／63 → 15／31／75（4、5 階不動；每一階都比上一階兩台加起來強，合成不會變弱）｜平衡單18：chain 3/4/5/6/7 → 3/4/4/5/5｜born：天生屬性（工單33） // 工單51（平衡單14）：dmg 11 → 10
    style: '連鎖', note: '電弧從一隻跳到下一隻',
  },
  mortar: {
    kind: 'atk', name: '迫擊砲', short: '迫擊砲', fire: 'shell', shape: ['XX', 'XX'], price: 8, color: '#18a3b8', range: 'ranged', area: 'area',
    dmg: tierVals(23), every: 2.4, radius: [46, 50, 54, 58, 62], born: 'fire', // 工單51（平衡單14）：dmg 28 → 23
    style: '範圍爆炸', note: '砲彈落地爆炸，炸到一圈的怪',
  },
  // ---- 工單05 新武器 ----
  swarm: {
    kind: 'atk', name: '蜂群無人機', short: '蜂群', fire: 'swarm', shape: ['XX', 'X.'], price: 7, color: '#2a86d6', range: 'ranged', area: 'area', from: 6,
    dmg: tierVals(5.2), every: 1.0, count: 3, born: 'poison', splash: 'swarm', // 平衡單18：4.5 → 5.2｜工單71（平衡單16）：tierVals(5.5) → tierVals(4.5)｜工單68（平衡單15）：tierVals(7) → tierVals(5.5)
    style: '分頭毒爆', note: '一次放出 3 架小蜂，各打不同的怪，打到就爆一小圈毒',
  },
  frost: {
    kind: 'atk', name: '冷凍砲', short: '冷凍砲', fire: 'shot', shape: ['X'], price: 4, color: '#3fb6d9', range: 'ranged', area: 'area', from: 6,
    dmg: tierVals(5), every: 0.85, born: 'ice', slow: FROST_SLOW, shotSpd: 520, shotKind: 'ice', splash: 'frost', // 平衡單18：6 → 5｜工單33：天生冰；減速是它自己的效果，另外再加冰屬性；工單44：打到後往後開扇形冰錐
    style: '扇形減速', note: `冰彈打到最前面的怪，往後炸開一片扇形冰錐，扇形裡的怪全部吃傷、變慢 ${FROST_SLOW.time} 秒；天生冰屬性`, // 工單65 A2：秒數從規則讀
  },
  sonic: {
    kind: 'atk', name: '聲波塔', short: '聲波塔', fire: 'ring', shape: ['X.', 'XX'], price: 7, color: '#3a9fb0', range: 'melee', area: 'area', from: 6,
    dmg: tierVals(12), every: 2.6, reach: 70, born: 'curse', // 平衡單18：10.5 → 12｜工單71（平衡單16）：tierVals(13) → tierVals(10.5)｜ 工單44：推多遠改在 balance.js 的 WEAPON_PASSIVE.sonic // 工單51（平衡單14）：dmg 14 → 13
    style: '震退', note: '每隔一段時間震一圈，把前排的怪往後推',
  },
  drill: {
    kind: 'atk', name: '電漿鑽頭', short: '鑽頭', fire: 'drill', shape: ['X', 'X', 'X'], price: 9, color: '#4a7bd9', range: 'melee', area: 'area', from: 6,
    dmg: tierVals(2.3), every: 0.3, ramp: 0.2, rampMax: 3, band: 22, boltSpd: 460, rampReset: 1, // 平衡單18：3 → 2.3｜band：鑽多寬；boltSpd：鑽飛多快；rampReset：幾秒沒被鑽到就重算
    style: '穿透', note: '射出一根電漿鑽直直往前衝，一路穿過整排怪、每隻都打到；同一隻一直被鑽，傷害越來越高（最多 3 倍）',
  },
  sat: {
    kind: 'atk', name: '衛星光炮', short: '衛星', fire: 'sky', shape: ['XXX', '.X.'], price: 11, color: '#2b5fa8', range: 'ranged', area: 'area', from: 6,
    dmg: tierVals(55), every: 5.0, sweepEvery: 5, // sweepEvery：每打幾次換一次 A98-1 橫掃（工單13 補做，數字之後交平衡）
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
    val: ANKH_LEECH.pct, note: '旁邊的武器打出的傷害，一部分變成回血（每秒有上限）', // 工單47：改吸血（原本 [0.25, 0.6, 1.3, 2.8, 6]＝殺一隻回幾血）
  },
  // ---- 工單05 新遺物 ----
  beetle: {
    kind: 'buf', name: '聖甲蟲', short: '聖甲蟲', buff: 'gold', shape: ['X'], price: 5, color: '#c9a227', from: 6,
    val: BEETLE_GOLD, note: '旁邊的武器每打死一隻怪，多拿算力（小數會累積）',
  },
  mask: {
    kind: 'buf', name: '法老面具', short: '面具', buff: 'area', shape: ['XX', 'XX'], price: 7, color: '#d4a017', from: 6,
    val: [0.15, 0.35, 0.75, 1.6, 3.4], note: '旁邊的武器爆炸、光束這些範圍變大（工單33：不管距離，武器本來就打得到整個戰場）',
  },
  papyrus: {
    kind: 'buf', name: '莎草紙卷', short: '莎草紙', buff: 'rateDown', shape: ['X', 'X'], price: 5, color: '#c8a46a', from: 6,
    val: [0.3, 0.7, 1.5, 3.3, 7], dmgDown: 0.12, note: '旁邊的武器冷卻變短，但傷害稍低（−12%）',
  },
  obelisk: {
    kind: 'buf', name: '方尖碑', short: '方尖碑', buff: 'obelisk', shape: ['X.', 'XX'], price: 6, color: '#b8862f', from: 6,
    val: [2.8, 4.2, 5.5, 10, 20], every: 5, note: '旁邊的武器每第 5 發必定暴擊（暴擊倍數看階級）', // 工單68（平衡單15）：val 1～2 階 2/3.2 → 2.8/4.2
  },
  // ---- 工單05 屬性遺物：貼在哪台武器旁邊，那台就帶上這個屬性，屬性越疊越強 ----
  ra: {
    kind: 'buf', name: '拉神之焰', short: '拉神', buff: 'elem', shape: ['X'], price: 6, color: '#c2410c', elemOf: 'fire', from: 6,
    val: [0.2, 0.45, 0.80, 1.40, 2.50], /* 平衡單18 改 3～5 階；工單73（平衡單17）：0.2/0.45/1.0/2.2/4.8 */ note: `貼在武器的火編譯邊上：武器帶火，打到的怪有機會燒 ${FORMULA.elemBase.burnTime} 秒（點了天賦「編譯系統」才有編譯邊）；貼在別的地方只加傷害`, // 工單65 A2：秒數從規則讀
  },
  khonsu: {
    kind: 'buf', name: '孔蘇冰鏡', short: '孔蘇', buff: 'elem', shape: ['X'], price: 6, color: '#1e7fa8', elemOf: 'ice', from: 6,
    val: [0.15, 0.35, 0.65, 1.20, 2.30], /* 平衡單18 改 3～5 階；工單73（平衡單17）：0.15/0.35/0.75/1.6/3.5 */ note: '貼在武器的冰編譯邊上：武器帶冰，怪變慢、有機會冰凍（點了天賦「編譯系統」才有編譯邊）；貼在別的地方只加傷害',
  },
  cobra: {
    kind: 'buf', name: '眼鏡蛇冠', short: '眼鏡蛇', buff: 'elem', shape: ['X', 'X'], price: 6, color: '#3f8a1f', elemOf: 'poison', from: 6,
    val: [0.09, 0.21, 0.45, 0.95, 1.90], /* 平衡單18 改 3～5 階；工單73（平衡單17）：0.09/0.21/0.45/1.0/2.2；工單71（平衡單16）：0.06/0.14/0.3/0.66/1.45 */ note: '貼在武器的毒編譯邊上：武器帶毒，一層一層疊上去（點了天賦「編譯系統」才有編譯邊）；貼在別的地方只加傷害',
  },
  set: {
    kind: 'buf', name: '賽特雷杖', short: '賽特', buff: 'elem', shape: ['X', 'X'], price: 6, color: '#a88a00', elemOf: 'bolt', from: 6,
    val: [0.3, 0.68, 1.00, 1.70, 2.90], /* 平衡單18 改 3～5 階；工單73（平衡單17）：0.3/0.68/1.5/3.3/7.2；工單71（平衡單16）：0.2/0.45/1.0/2.2/4.8 */ note: '貼在武器的雷編譯邊上：武器帶雷，電跳到旁邊幾隻（點了天賦「編譯系統」才有編譯邊）；貼在別的地方只加傷害',
  },
  curse: {
    kind: 'buf', name: '法老詛咒', short: '詛咒', buff: 'elem', shape: ['XX'], price: 6, color: '#6b2fa0', elemOf: 'curse', from: 6,
    val: [0.21, 0.51, 0.95, 1.65, 2.90], /* 平衡單18 改 3～5 階；工單73（平衡單17）：0.21/0.51/1.08/2.18/4.35；工單71（平衡單16）：0.14/0.34/0.72/1.45/2.90 */ note: '貼在武器的詛咒編譯邊上：武器帶詛咒，怪受到的傷害變多（點了天賦「編譯系統」才有編譯邊）；貼在別的地方只加傷害', // 平衡單05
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

/* ---- 工單39：屬性字上色（決定總表 12/16）----
   遊戲裡寫到「火、冰、毒、雷、詛咒」的字，一律用那個屬性的顏色（ELEMS 的 color，跟編譯邊、攻擊特效同一組）。
   共用方法，新文字不用另外寫：
   - 網頁上的字：elemAutoColor(根元素) 會一直看著那一塊，有新字出現就自動上色（遊戲一開就看著整個畫面）
   - 畫布上的字：elemFillText(c, 字, x, y, 原本顏色) 代替 fillText（王招框、戰場上跳的字都改用這個）
   不是屬性意思的詞不上色：雷射、雷達、防火牆、停火、開火、火力、火把、復火、怒火、砲火、病毒 */
const ELEM_WORD_RE = /(?<![防停開復怒砲病隊])(詛咒|火|冰|毒|雷)(?![射達力把牆])/g;
const ELEM_BY_WORD = {};
for (const k of ELEM_KEYS) ELEM_BY_WORD[ELEMS[k].name] = k;
function elemWordColor(w) { const k = ELEM_BY_WORD[w]; return k ? ELEMS[k].color : null; }
// 把一句話切成一段一段：[{ t: 字, col: 屬性色或 null }]
function elemSplit(txt) {
  const out = []; let last = 0; txt = String(txt);
  ELEM_WORD_RE.lastIndex = 0;
  for (let m; (m = ELEM_WORD_RE.exec(txt));) {
    if (m.index > last) out.push({ t: txt.slice(last, m.index), col: null });
    out.push({ t: m[0], col: elemWordColor(m[0]) }); last = m.index + m[0].length;
  }
  if (last < txt.length) out.push({ t: txt.slice(last), col: null });
  return out;
}
function elemHas(txt) { ELEM_WORD_RE.lastIndex = 0; return ELEM_WORD_RE.test(String(txt)); }
// 畫布：跟 fillText 一樣用（照目前的 textAlign 對齊），屬性字換成屬性色
function elemFillText(c, txt, x, y, col) {
  if (col) c.fillStyle = col;
  const rich = richHas(txt);
  if (!rich && !elemHas(txt)) { c.fillText(txt, x, y); return; }
  const segs = rich ? richSegs(txt) : elemSplit(txt), base = c.fillStyle, al = c.textAlign, w = c.measureText(richPlain(txt)).width;
  let px = al === 'center' ? x - w / 2 : (al === 'right' || al === 'end') ? x - w : x;
  c.textAlign = 'left';
  for (const sg of segs) { c.fillStyle = sg.col || base; c.fillText(sg.t, px, y); px += c.measureText(sg.t).width; }
  c.textAlign = al; c.fillStyle = base;
}
/* ---- 工單40：重點上色的共用寫法（王招教學框、放招時上方提示條都用；以後新文字直接套）----
   在字裡用大括號包住要上色的部分：
     {動:要做的動作}  → 青色      例：{動:連點}把鎖鏈扯回來
     {敗:失敗會怎樣}  → 紅色      例：最強的兩把{敗:被沒收 8 秒}
     {數:數字}        → 黃色（一般不用寫：有標記的句子裡「數字＋秒／次／%」自動變黃色）
   屬性字（火冰毒雷詛咒）一樣自動用屬性色。
   畫布上用 elemFillText（王招的框都已經走這條）；網頁上用 richHTML(字) 換成 HTML */
const RICH_COL = { 動: '#4af0ff', 敗: '#ff5a5a', 數: '#ffd34d' };
const RICH_RE = /\{(動|敗|數):([^{}]*)\}/g;
const RICH_NUM_RE = /\d+(?:\.\d+)?\s?(?:秒|次|%|％|°)/g;
function richHas(txt) { RICH_RE.lastIndex = 0; return RICH_RE.test(String(txt)); }
function richPlain(txt) { return String(txt).replace(RICH_RE, '$2'); }
// 切成 [{ t, col }]：先看大括號標記，再把數字變黃、屬性字變屬性色
function richSegs(txt) {
  const chunks = []; let last = 0; txt = String(txt);
  RICH_RE.lastIndex = 0;
  for (let m; (m = RICH_RE.exec(txt));) {
    if (m.index > last) chunks.push({ t: txt.slice(last, m.index), col: null });
    chunks.push({ t: m[2], col: RICH_COL[m[1]] }); last = m.index + m[0].length;
  }
  if (last < txt.length) chunks.push({ t: txt.slice(last), col: null });
  const out = [];
  for (const ch of chunks) {
    let i = 0; RICH_NUM_RE.lastIndex = 0;
    const put = t => { for (const e of elemSplit(t)) if (e.t) out.push({ t: e.t, col: e.col || ch.col }); };
    for (let m; (m = RICH_NUM_RE.exec(ch.t));) { put(ch.t.slice(i, m.index)); out.push({ t: m[0], col: RICH_COL.數 }); i = m.index + m[0].length; }
    put(ch.t.slice(i));
  }
  return out;
}
function richHTML(txt) {
  const esc = t => t.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  return richSegs(txt).map(sg => sg.col ? `<span class="ec" style="color:${sg.col}">${esc(sg.t)}</span>` : esc(sg.t)).join('');
}
// 網頁：把 root 裡面的字找出來上色（包一層 <span class="ec">）
const ELEM_SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'CANVAS', 'TITLE']);
function elemColorNode(root) {
  if (!root) return;
  if (root.nodeType === 3) { elemWrapText(root); return; }
  if (root.nodeType !== 1 || ELEM_SKIP.has(root.tagName) || (root.classList && (root.classList.contains('ec') || root.classList.contains('no-ec')))) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  for (let n; (n = tw.nextNode());) if (elemHas(n.nodeValue)) list.push(n);
  for (const n of list) elemWrapText(n);
}
function elemWrapText(n) {
  const p = n.parentNode;
  if (!p || !elemHas(n.nodeValue)) return;
  for (let e = p; e && e.nodeType === 1; e = e.parentNode) { if (ELEM_SKIP.has(e.tagName) || (e.classList && (e.classList.contains('ec') || e.classList.contains('no-ec')))) return; }
  const f = document.createDocumentFragment();
  for (const sg of elemSplit(n.nodeValue)) {
    if (!sg.col) { f.appendChild(document.createTextNode(sg.t)); continue; }
    const sp = document.createElement('span'); sp.className = 'ec'; sp.style.color = sg.col; sp.textContent = sg.t; f.appendChild(sp);
  }
  p.replaceChild(f, n);
}
// 一直看著 root：有新字（說明框、提示、王的抗性……）出現就自動上色
function elemAutoColor(root) {
  if (!root || typeof MutationObserver === 'undefined') return;
  elemColorNode(root);
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') elemWrapText(m.target);
      else for (const n of m.addedNodes) elemColorNode(n);
    }
  }).observe(root, { childList: true, subtree: true, characterData: true });
}
// 工單15：基本效果（開局就有）的數字在 balance.js 的 FORMULA.elemBase
const ELEM_RULE = {
  burnTime: FORMULA.elemBase.burnTime, slowTime: FORMULA.elemBase.slowTime, freezeTime: 0.7,
  poisonStacks: FORMULA.elemBase.poisonStacks, poisonTime: FORMULA.elemBase.poisonTime, boltRange: 90, curseTime: FORMULA.elemBase.curseTime, resist: 0.25,
};
function boltJumps(p) { return Math.min(4, 2 + Math.floor(p / 1.5)); }
// （工單33 以前）近戰（機械狗、聲波塔、電漿鑽頭）：怪走到這條線以內就衝出去打（遠程是 RANGE_X）
// 工單23：200 → 290。200 時怪還沒走到就被遠程打死，機械狗整局幾乎 0 傷害；290＝怪一走進畫面右邊四分之一就衝
let MELEE_X = 290; // 工單33：攻擊距離拿掉了，遊戲不再用這個數字（留著給舊工具看）


/* =====================================================================
 * 以下是遊戲規則和平衡數字（工單08：全部集中在這裡，程式裡不放數字）
 * 加新武器：上面 ITEMS 加一筆（fire 選一種打法），art.js 的 ITEM_ART 加一張圖，ATK_IDS 加上名字
 * 加新怪物：MONSTERS 加一筆，art.js 的 MONSTER_ART 加一張圖，waveMix 裡放進去
 * ===================================================================== */

// 戰場規則
const BAL = {
  monSlow: 30, monFast: 55,
  monCardShopTop: 188,           // 怪物小卡片：買東西時放在畫面上方第幾點（下一波預告的下面）      // 怪物小卡片：走路速度低於 monSlow 寫「慢」、到 monFast 以上寫「快」（只是顯示，不影響遊戲）
  rangeX: 320,          // 工單33：攻擊距離拿掉了（所有武器整個戰場都打得到），遊戲不再用這個數字
  stopX: 74,            // 怪物停下來打基地的位置
  gate: Infinity,       // 工單14 公式總表：擠到基地前的怪全部同時攻擊（沒有人數上限）
  critCap: FORMULA.critCap,          // 暴擊率最多 90%
  critMult: FORMULA.critMultBase,    // 一般暴擊傷害倍數
  areaCap: 3,           // 法老面具：範圍最多 3 倍
  dmgDownFloor: FORMULA.dmgDownFloor, // 莎草紙：傷害最少剩 30%
  healCap: FORMULA.healCap,          // 殺怪回血上限：每秒最多回「基地最大血量」的 2%（工單14）
  berserkAt: FORMULA.berserkAt, // 一波打超過幾秒，怪物進入狂暴（工單14：公式總表 40 秒）
  berserk: { spd: 1.6, atk: 2, hit: FORMULA.berserkHit, every: 15, atkUp: 1 }, // 狂暴：走快 1.6 倍、打人 2 倍痛、打得更快；之後每 15 秒再痛 1 倍；狂暴時緊急護盾失效，怪不怕擊退、震退、變慢、冰凍
  bossCount: FORMULA.bossCountShare, // 首領波小怪數量是一般波的幾成
  lane: [134, 196],     // 怪物走的那條路（上緣、下緣），首領走在 bossLane
  bossLane: 160,
};
// 戰鬥中戰場放大多少（工單25 是 194：商店 210 高、戰鬥 404 高）
// 工單39：改 0。打仗和商店的控制台一樣高、一樣排法，切換時整塊不跳（戰場一直 210 高）
// 工單52 B1（董事長 12/17 定，取代工單39）：開戰時下方控制台往下縮、戰場放大 150（210 → 360 高）；暫存區打仗時先收起來
const FIELD_GROW = 150; // 工單59 A4：只當沒有排版資料時的預設；實際長高多少由 layout.js 照手機算（控制台縮到包住背包＋四顆鍵）
const FIELD_GEO_MAX = 240; // 工單59：怪走的路、基地最多跟著戰場長高到這裡（再高只是地板變大，路不會拉太開）

// 價錢（工單14 公式總表）：買價 = 基礎價 × 1.25 × 2^(階−1)（四捨五入）；賣價 = max(1, floor(買價 ÷ 2))
// 工單20（平衡單07）：階級價格倍率 TIER_PRICE [1/2/4/7.5/12]；賣價退三成，天賦 SELL 每格 +5%，最高五成
function itemPrice(id, tier) { return Math.round(ITEMS[id].price * FORMULA.priceMul * TIER_PRICE[tier - 1]); }
function sellRate() { return Math.min(SELL_REFUND.max, SELL_REFUND.base + (typeof tal === 'function' ? tal('sellUp') : 0)); }
function sellPrice(id, tier) { return Math.max(1, Math.floor(itemPrice(id, tier) * sellRate())); }

// 怪物（工單14：數字照公式總表 FORMULA.monBase；抗性、弱點改成看章節，照怪物弱點表 CHAPTERS）
// hp 血量、spd 每秒走幾點（戰場寬 390）、atk 每次打玩家扣幾滴、hit 幾秒打一次、gold 打死給幾算力、shard 給幾資料晶片
const MB = FORMULA.monBase;
const MONSTERS = {
  scarab: { name: '甲蟲工兵', short: '甲蟲', hp: MB.scarab.hp, spd: MB.scarab.spd, atk: MB.scarab.atk, hit: MB.scarab.hit, gold: MB.scarab.gold, shard: MB.scarab.shard, size: 13, color: '#2f7d4f' },
  mummy:  { name: '木乃伊', short: '木乃伊', hp: MB.mummy.hp, spd: MB.mummy.spd, atk: MB.mummy.atk, hit: MB.mummy.hit, gold: MB.mummy.gold, shard: MB.mummy.shard, size: 18, color: '#d8c9a3' },
  jackal: { name: '胡狼戰士', short: '胡狼', hp: MB.jackal.hp, spd: MB.jackal.spd, atk: MB.jackal.atk, hit: MB.jackal.hit, gold: MB.jackal.gold, shard: MB.jackal.shard, size: 16, color: '#3a3330' },
};
// 每章的王（boss1～boss12）和同章新怪（new2～new12）。新怪還沒有圖，借用現有小怪的圖和大小
const NEW_MON_LIKE = { m_jackal: 'jackal', m_scarab: 'scarab', m_mummy: 'mummy',
  // 工單35：新怪有自己的圖了，打幾秒一下、大小、顏色還是照原本借的那隻（不動數值）
  A135: 'scarab', A136: 'jackal', A137: 'mummy', A138: 'mummy', A139: 'scarab', A140: 'mummy', A141: 'mummy', A142: 'jackal', A143: 'jackal', A167: 'jackal', A168: 'jackal' }; // 工單49
for (let c = 1; c <= 12; c++) {
  const C = CHAPTERS[c];
  MONSTERS[`boss${c}`] = { name: `${bossFull(c)}（王）`, short: '王', hp: MB.boss.hp, spd: MB.boss.spd, atk: C.bossAtk, hit: MB.boss.hit, gold: MB.boss.gold, size: 34, color: '#1c1a24', boss: true, ch: c };
  if (C.newMon) {
    const like = MONSTERS[NEW_MON_LIKE[C.newArt]];
    // 新怪的算力、晶片表上沒寫：先照胡狼、木乃伊（1 算力、1 晶片），問總控
    MONSTERS[`new${c}`] = { name: C.newMon.name, short: C.newMon.name.slice(-2), hp: C.newMon.hp, spd: C.newMon.spd, atk: C.newMon.atk, hit: like.hit, gold: 1, shard: 1, size: like.size, color: like.color, ch: c, like: NEW_MON_LIKE[C.newArt] };
  }
}
// 工單17：新小怪 N01～N12＋蟲巢孵的小蟲（數字在 balance.js 的 NEW_MON）
const NEW_SKILL = { N05: 'armor', N11: 'hatch', N07: 'sand', N06: 'dash', N10: 'aura', N03: 'shield', N04: 'deathBurn', N08: 'evade', N09: 'dive', N12: 'heal', N02: 'fog', N01: 'smash' };
for (const [k, n] of Object.entries(NEW_MON)) {
  MONSTERS[k] = { name: n.name, short: n.name.slice(-2), hp: n.hp, spd: n.spd, atk: n.atk, hit: n.hit, gold: n.gold, shard: n.shard, size: n.size, color: '#3a3330', armor: n.armor, weak: n.weak, resist: n.resist, nmon: true, summon: !!n.summon, skill: NEW_SKILL[k] || null, say: n.skill || '', evade: k === 'N08' ? MON_SKILL.evade : 0, stay: n.stay, stayJit: n.jit || 0 };
}
// 工單46：遠程怪 R1、R2（數字在 balance.js 的 MON_RANGED）
for (const [k, n] of Object.entries(MON_RANGED)) {
  if (!n || typeof n !== 'object') continue;
  MONSTERS[k] = { name: n.name, short: n.name.slice(-2), hp: n.hp, spd: n.spd, atk: n.atk, hit: n.every, gold: n.gold, shard: n.shard, size: n.size, color: '#3a3330', armor: n.armor, weak: n.weak, resist: n.resist, nmon: true, ranged: true, skill: null, say: n.skill || '', evade: 0 };
}
const MONSTER_IDS = Object.keys(MONSTERS);

// 緊急護盾：工單70 #24 起不用了（白送的「一波最多扣一半」拿掉，改天賦 I05「緊急護盾」，見 js/balance.js E_SHIELD）；留著名字給舊工具讀
const SHIELD_SHARE = FORMULA.shieldShare; // 工單14：前 5 波關閉緊急護盾（FORMULA.noShieldWaves）

const ECON = {
  startGold: FORMULA.startGold,     // 工單14：開局 6 算力（＋天賦起金）
  startLife: FORMULA.startLife,     // 工單14：開局 20 血
  waveBonus: FORMULA.waveBonus,     // 打完第 w 波給的錢
  killGold: FORMULA.killGoldDecay,  // 打死怪的算力 × 這個倍數（小數會累積；越後面越少）
  rerollCost: REROLL07, // 同一波第 n 次刷新（n 從 0 算）＝3＋n(n＋2)：3、6、11、18、27…，下一波回到 3（balance.js REROLL07，平衡單18）
  shopSlots: SHOP_SLOTS.start, // 工單50：開局 1 格（balance.js SHOP_SLOTS）
};

// 背包：最終 7 欄 × 6 列（設定後台可切 7×7），一開始全部畫出來，沒開的格子上鎖
// 工單15：開局 5×4，只靠天賦 packRow 一格加一整排（PACK_STEPS 在 balance.js），開的那塊放在中間
const PACK_COLS = 7;
const PACK_ROWS_DEFAULT = 6;
function packRect(step) {
  const [w, h] = PACK_STEPS[Math.max(0, Math.min(PACK_STEPS.length - 1, step))];
  return { x: Math.floor((PACK_COLS - w) / 2), y: Math.floor((PACK_ROWS_DEFAULT - h) / 2), w, h };
}
// 解鎖一格的價錢：第 k 次解鎖（k 從 0 算）＝ 底價 × 比率^k，四捨五入
function cellPrice(k) { return FORMULA.cellPrice(k); } // 工單14：round(4 × 1.15^k)

// ---- 累積（輸了也帶得走，存在手機上）----
// 古文明碎片：打死怪拿到
// 工單14：基礎晶片看 MONSTERS 的 shard；首領 (10＋波數)×0.6；再乘 1.045^max(0,波數−3) × 0.55 ×（1＋天賦晶片%）
function bossShards(w) { return FORMULA.bossShard(w); }
function shardMul(w) { return FORMULA.shardWave(w) * FORMULA.shardBase; }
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

// 工單14：天賦盤換成「天賦表v1」137 格，資料在 js/balance.js 的 TALENT_ROWS（舊的 61 格拿掉）
// 天賦效果的規則數字
const TALENT_RULE = {
  burnSpreadR: 55,                 // FIR07 野火傳染半徑 55（公式總表）
  burnBoom: { r: 45, mul: 2 },     // FIR11 焚爆：半徑 45（公式總表）、傷害＝燃燒每秒傷害 ×2
  sunWrath: { r: 90 },             // 太陽之怒：火圈半徑，點燃圈內所有怪（同樣的燃燒）
  iceShatter: { r: FORMULA.shatterR, n: FORMULA.shatterN }, // ICE11 碎冰：半徑 55、最多 3 隻（平衡單05）
  puddle: { r: 28, t: 3, part: 0.5 },      // 毒沼：半徑 28（公式總表）、留幾秒、走過去疊一層毒（每秒＝原本毒傷 ×0.5）
  thunderStorm: { every: 6, n: 3, mul: 1.2 }, // 工單14 BLT14 沙暴雷霆：每 6 秒、劈血最多 3 隻、各吃 1.2× 總DPS（平衡單18）
  strike: { r: FORMULA.strikeR, mul: 1.5 }, // BLT11 天降落雷：半徑 45（平衡單05）、1.5× 雷傷
  poisonSpreadR: FORMULA.poisonSpreadR,    // POI11 毒霧：半徑 70（平衡單05）
  overloadR: FORMULA.comboR.C04,           // C04 超載電漿半徑 80
  iceSlow: FORMULA.elemBase.slow, iceSlowTime: FORMULA.elemBase.slowTime, // 寒霜基本效果：減速 25%、1.5 秒（ICE04 再 +10%、+0.5 秒）
  freezeTime: 0.8,                         // ICE07 冰凍 0.8 秒（王減半）
  poisonStacks: FORMULA.elemBase.poisonStacks, // 中毒基本可疊 2 層（POI04 +2 → 4 層）
  curseTime: FORMULA.elemBase.curseTime,   // 詛咒基本 3 秒（CUR04 +1 秒）
  boltJumps: FORMULA.elemBase.boltJumps,   // 電弧基本跳 1 隻（BLT04 +1 → 2 隻）
  hourglass: 0.5,                  // 黃金沙漏：復活回幾成血
  curseSpreadR: FORMULA.curseBoomR, // CUR08 咒爆半徑 70、傳咒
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

// 工單15 章節檢查點：開局算力＝沒點天賦打到那章前應賺的算力（balance.js checkpointGold）× 玩家自己的加金天賦；這裡回傳「比一般開局多給的」
function goldTalMul() { return 1 + ['iceGold', 'poisonGold', 'fireGold', 'boltGold'].reduce((a, k) => a + tal(k), 0); }
function jumpGold(w) { return w <= 1 ? 0 : Math.max(0, Math.round(checkpointGold(w) * goldTalMul()) - FORMULA.startGold); }

// 工單14：章節。第 w 波是第幾章（1～12；61 波以後是無盡，回傳 13）
function chapterOf(w) { return Math.min(13, Math.ceil(w / CHAPTER_WAVES)); }
// 無盡模式的王：照 1～12 章輪替
function bossChapter(w) { const c = Math.ceil(w / CHAPTER_WAVES); return c <= CHAPTER_N ? c : ((c - 1) % CHAPTER_N) + 1; }
// 血量倍率：第 1 波 FORMULA.hpStart（工單30 起 2.65），之後每波照那一章的成長率連乘（公式總表）
const HP_SCALE = [0, FORMULA.hpStart];
function hpScale(w) {
  for (let k = HP_SCALE.length; k <= w; k++) {
    const c = chapterOf(k);
    HP_SCALE[k] = HP_SCALE[k - 1] * (c > CHAPTER_N ? FORMULA.hpGrowth.endless : FORMULA.hpGrowth[c]);
  }
  return HP_SCALE[w];
}
// 走路速度每波 +2%，最多 1.5 倍
function spdScale(w) { return Math.min(FORMULA.spdMax, 1 + FORMULA.spdPerWave * (w - 1)); }
// 攻擊力倍率：1 ＋（波數−1）×3% ＋（章節−1）×12%；前 5 波另 × FORMULA.earlyAtkMul
function atkScale(w) {
  const c = Math.min(CHAPTER_N, chapterOf(w));
  return (1 + (w - 1) * FORMULA.atkPerWave + (c - 1) * FORMULA.atkPerCh) * (w <= FORMULA.earlyAtkWaves ? FORMULA.earlyAtkMul : 1);
}
function isBossWave(w) { return w % CHAPTER_WAVES === 0; }
// 工單56 B4：波數顯示成地點（內部波數不變）。主線「墓穴長廊 3／5」、王那波「墓穴長廊・首領」；61 波起「無盡冥界 第 N 波」
function waveScene(w) { const c = chapterOf(w); return c > CHAPTER_N ? '無盡冥界' : ((CHAPTERS[c] && CHAPTERS[c].scene) || `第${c}章`); }
function waveName(w) {
  if (chapterOf(w) > CHAPTER_N) return `無盡冥界 第 ${w - CHAPTER_N * CHAPTER_WAVES} 波`;
  return isBossWave(w) ? `${waveScene(w)}・王` : `${waveScene(w)} ${(w - 1) % CHAPTER_WAVES + 1}／${CHAPTER_WAVES}`;
}
// 每波小怪數量：round(6 ＋ 波數 × 3.5)
function waveCount(w) { return Math.round(FORMULA.countBase + w * FORMULA.countPerWave); }
// 這一波的怪幾秒內出完（越後面拉得越長，讓每波大約 30～45 秒）
function spawnSpan(w) { return Math.min(FORMULA.spanMax, FORMULA.spanBase + w * FORMULA.spanPerWave); }
// 出怪間隔（秒）：一群一群陸續湧出
function spawnGap(w) { return spawnSpan(w) / waveCount(w); }
// 這一波各種怪的出現比例
// 工單14 出怪表：W1 純甲蟲、W2 甲75 胡25、第 1 章其他波 甲55 胡27 木18；第 2 章起 甲45 胡30 同章新怪25
// 工單17（平衡單06）：第 1 章只出甲蟲、木乃伊；第 2 章加胡狼；第 3 章起每章兩種新怪當主角（MON_MIX）
function waveMix(w) {
  const c = bossChapter(w);
  if (c === 1) return w <= 1 ? MON_MIX_CH1.w1 : w === 2 ? MON_MIX_CH1.w2 : MON_MIX_CH1.rest;
  const list = MON_MIX[c].filter(([, , from]) => w > CHAPTER_N * CHAPTER_WAVES || w >= from); // 無盡：全部都出
  for (const [k, r] of Object.entries(MON_RANGED)) if (r && r.from && c >= r.from) list.push([k, r.w, 0]); // 工單46：遠程怪偶爾混進來
  const sum = list.reduce((a, e) => a + e[1], 0), out = {};
  for (const [k, v] of list) out[k] = v / sum;
  return out;
}

// 商店機率：前幾波只出一階；後期 3、4 階越來越多（工單15：1～5 階的基礎表在 balance.js 的 SHOP_TIER）
const SHOP_ODDS = {
  atkShare: 0.5, // 一格是攻擊類的機率，其餘是加強類；同類裡照下面的權重分
};
function tierBase(t, w) { const T = SHOP_TIER; return w < T.from[t] ? 0 : Math.min(T.cap[t], T.step[t] * (w - T.from[t] + 1)); }
// 工單43（平衡單12 #9 #10）：道具要在天賦盤解鎖才會出現（開局 6 件 ITEM_START）；已解鎖的一律同樣權重 1，拿掉「第 6 波起慢慢變多」那套
// 偏重只靠天賦（專精池、武器訂單、封鎖池：game.js ctlWeight）
function itemOpen(id) {
  if (ITEM_START.includes(id)) return true;
  if (RELIC_ALL_OPEN && ITEMS[id] && ITEMS[id].kind === 'buf') return true; // 工單72 §十二：遺物開局就會出
  const u = typeof G !== 'undefined' && G && G.unlocked ? G.unlocked : typeof metaUnlocked === 'function' ? metaUnlocked() : [];
  return u.includes(id);
}
function itemWeight(id, w) { return itemOpen(id) ? 1 : 0; }
// 第 w 波商店，每一格出現某件道具的機率
// wf：權重怎麼算（天賦「挑形狀」會改）
function itemOdds(id, w, wf = itemWeight) {
  const ids = ITEMS[id].kind === 'atk' ? ATK_IDS : BUF_IDS;
  const tot = ids.reduce((a, k) => a + wf(k, w), 0);
  if (!(tot > 0)) return 0; // 工單30：權重全部是 0，機率面板顯示 0%，不要 NaN%
  return (ITEMS[id].kind === 'atk' ? SHOP_ODDS.atkShare : 1 - SHOP_ODDS.atkShare) * wf(id, w) / tot;
}
function pickWeighted(ids, w, wf = itemWeight) {
  const tot = ids.reduce((a, k) => a + wf(k, w), 0);
  if (!(tot > 0)) return null; // 工單30：權重全部是 0 → 回傳空（以前會回第一項）
  let r = Math.random() * tot;
  for (const k of ids) { const v = wf(k, w); r -= v; if (v > 0 && r < 0) return k; }
  for (let i = ids.length - 1; i >= 0; i--) if (wf(ids[i], w) > 0) return ids[i]; // 浮點誤差：回最後一個權重 > 0 的
  return null;
}
// 工單20（平衡單07）：1～5 階機率表 SHOP_TIER07（balance.js）。luck＝天賦 tierLuck（LUCK1～4 各 0.25，滿 1.0），只影響 4、5 階
function tierOdds(w, luck = 0) {
  const T = SHOP_TIER07, L = Math.max(0, Math.min(1, luck));
  const lin = (o, ref = o.from) => w < o.from ? 0 : Math.max(0, Math.min(o.cap, o.at + o.step * (w - ref)));
  const t2 = lin(T.t2), t3 = lin(T.t3);
  const t4 = lin(T.t4, T.t4.ref) * (T.t4.noLuck + (1 - T.t4.noLuck) * L);
  const t5 = lin(T.t5) * L;
  return [1 - t2 - t3 - t4 - t5, t2, t3, t4, t5];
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
  atk:   { icon: '⚔️', name: '傷害提升', say: '所有武器打更痛', val: FORMULA.pickAtk },
  rate:  { icon: '⚡', art: 'ic_hourglass', name: '攻速提升', say: '所有武器打更快', val: FORMULA.pickRate },
  crit:  { icon: '🎯', art: 'ic_weapon', name: '暴擊提升', say: '所有武器更常暴擊', val: FORMULA.pickCrit },
  life:  { icon: '❤️', art: 'ic_life', name: '基地補強', say: '補一半的血', heal: FORMULA.pickHeal }, // 工單14：不加最大血量，只補一半
  gold:  { icon: '🪙', art: 'A102', name: '一袋算力', say: '馬上拿到算力' }, // 工單59 D1：圖示改 A102（跟頂欄算力一樣）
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
const SAVE_VERSION = 6; // 第 4 版：多了商店鎖定 locks、黃金沙漏 revived；第 5 版：多了屬性特別選項 elemPicks；第 6 版（工單15）：後備背包 reserve、回溯 rewinds、看廣告 ad、背包改天賦擴格
