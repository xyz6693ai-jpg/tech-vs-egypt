// 《金字塔駭客》正式美術圖：載入、道具框拼接、怪物閃白／上色（原創）
'use strict';

const ART_V = window.GAME_V || ''; // 圖檔的版本號：跟 js/version.js 同一個（工單31），不用另外改
const ART = {
  imgs: {},
  loaded: 0,
  total: 0,
  onReady: [],
};

// 每個道具用哪張圖
// 工單13：無人機、迫擊砲用 A05 剪出來的單圖；機械狗 A94、雷射 A95、特斯拉 A96、蜂群 A97、衛星 A98（檔名就是素材編號）
const ITEM_ART = {
  drone: 'A05a-01', dog: 'A94-01', laser: 'A152-01', tesla: 'A96-01', mortar: 'A05e-01',
  swarm: 'A154-01', frost: 'A07-01', sonic: 'A08-01', drill: 'A153-01', sat: 'A98-01', // 工單58：迫擊砲 A05e、特斯拉 A96、冷凍砲 A07、衛星 A98 換 1～5 階新圖； 工單27：聲波塔 A08；工單49：雷射 A152 機械蜘蛛、鑽頭 A153 機械蠕蟲、蜂群 A154 毒蜂發射機櫃（1～5 階，見 TIER_ART）
  sun: 'it_sun', jar: 'it_jar', eye: 'it_eye', ankh: 'it_ankh', beetle: 'it_beetle',
  mask: 'it_mask', papyrus: 'it_papyrus', obelisk: 'it_obelisk',
  ra: 'A39-01', khonsu: 'it_khonsu', cobra: 'A41-01', set: 'it_set', curse: 'it_curse',
};
// 背包裡個別調整：s＝縮放、dx/dy＝往右／往下移幾格（圖的形狀跟格子對不齊時用）
const ITEM_FIT = { sat: { s: 0.9, dx: 0, dy: -0.18, clip: true }, frost: { s: 0.95, dx: 0.04, dy: 0.08 }, swarm: { s: 0.92, dx: 0, dy: 0, clip: true }, sonic: { s: 0.9, dx: 0, dy: 0, clip: true } }; // 工單70 #5：圖超出外框的程式縮圖留邊：冷凍砲 1.2→0.95；L／T 形（蜂群、聲波塔、衛星）縮 0.9＋只畫在框的內緣裡（圖本身是方的，要美術線照形狀重畫） // 工單63 D1：蜂群 A154 圖是方的，會凸到 L 形空的那格：縮 0.92、只畫在 L 形的格子裡（clip） // 工單59 D2：冷凍砲 1 格太小、★ 蓋到頂：放大 1.2 倍、往右下挪一點 // 工單49：蜂群換成 A154 機櫃，圖本來就照 L 形畫，不用再收；A98 衛星往上提，太陽能板才不會跑進 T 形下面空的兩格
// 戰場上跟背包長得不一樣的：蜂群在戰場上是母機（A97 去掉小蜂），小蜂另外飛（A97s）
// 工單27：鑽頭不再用 A99（直立鑽頭）；射出去的鑽頭從 A09 新圖切出來（A09-0N-top），格子上剩底座（A09-0N-base）
// 工單35：蜂群每一階都拆成母機 A97m-0N＋單隻小蜂 A97s-0N；鑽頭每一階切成鑽頭 A09top-0N＋底座 A09base-0N（舊 A97m／A97s／A99 留著不刪）
const FIELD_ART = {};
const tierN = t => `0${Math.max(1, Math.min(5, t || 1))}`;
const beeArt = t => `A97s-${tierN(t)}`;
const drillArt = (t, part) => `A09${part}-${tierN(t)}`; // part：'top' 鑽頭、'base' 底座
// 圖上的位置（0～1，佔圖寬／圖高的幾成）：衛星砲口、A98-1 橫掃時的砲口
const ART_PT = { satMuzzle: [0.5, 0.97], sweepMuzzle: [0.668, 0.834] }; // 工單27：drillTop（A99 鑽頭框）不用了，改看 drillPt
// 工單27：A09 鑽探機台的鑽頭（從新圖切下來）：base＝鑽頭根部（射出去後從這裡長回來）、mid＝鑽頭中間、tip＝鑽尖；ang＝鑽頭原本的斜角
// 工單35：1 階有正式圖了（A09-01，12/15），鑽頭位置跟 2～5 階一樣，不用再縮小換算
const DRILL_PT = { base: [0.574, 0.303], mid: [0.776, 0.172], tip: [0.977, 0.04] };
function drillPt() { return DRILL_PT; }
const DRILL_ANG = Math.atan2(0.303 - 0.04, 0.977 - 0.574); // 鑽頭往右上斜的角度
function drillRegrow(it) {
  if (it._drillShot == null || typeof G === 'undefined' || G.phase !== 'fight') return 1;
  const since = G.time - it._drillShot, grow = Math.max(0.08, Math.min(0.3, (it._drillEvery || 0.3) * 0.7));
  if (since < 0) return 1;
  const k = Math.min(1, since / grow);
  return 1 - (1 - k) * (1 - k); // 先快後慢
}
// 工單16：1～5 階新版升階圖（balance.js 的 TIER_ART，五張都齊的道具才有）：檔名「原編號-0階數」
function itemArtName(id, tier) { if (id === 'drone' && (tier || 1) <= 1) return 'A05a-01h'; const t = TIER_ART[id]; return t ? `${t}-0${Math.max(1, Math.min(5, tier || 1))}` : ITEM_ART[id]; } // 工單19：最低階無人機改成橫的（機頭朝右）
function fieldArtName(id, tier) { return FIELD_ART[id] || itemArtName(id, tier); } // 工單49：蜂群母機戰場圖 A97m 拿掉（A154 機櫃留在格子裡）
const MONSTER_ART = { scarab: 'm_scarab', jackal: 'm_jackal', mummy: 'm_mummy', anubis: 'm_anubis' };
// 怪物圖畫多大：h＝高度是 size 的幾倍；foot＝腳底在 y 下面 size 的幾倍
const MONSTER_FIT = {
  scarab: { h: 1.75, foot: 0.8 },
  jackal: { h: 3.0, foot: 1.0 },
  mummy: { h: 2.75, foot: 1.0 },
};
// 工單35：美術單05 新怪 A135～A143 的大小（h、foot 跟上面一樣；fly＝飛在半空，身體離地 size 的幾倍，影子留在地上）
const NEW_ART_FIT = {
  A135: { h: 2.0, foot: 0.8 }, A136: { h: 3.1, foot: 1.0 }, A137: { h: 3.0, foot: 1.0 }, A138: { h: 2.8, foot: 1.0 },
  A139: { h: 2.0, foot: 0.8, fly: 1.3 }, A140: { h: 2.4, foot: 1.0 }, A141: { h: 2.9, foot: 1.0 }, A142: { h: 2.7, foot: 1.0 }, A143: { h: 3.1, foot: 1.0 },
  A167: { h: 3.0, foot: 1.0 }, A168: { h: 2.4, foot: 0.8, fly: 1.3 }, // 工單49：美術單08 胡狼戰士、黃金飛鷹（飛鷹跟 A139 一樣飄在半空）
};
// 工單14：每章的王、同章新怪（工單35：有自己的圖就用自己的，沒有的第 2、8 章還是借現有小怪的圖）
for (let c = 1; c <= 12; c++) {
  MONSTER_ART[`boss${c}`] = CHAPTERS[c].art;
  MONSTER_FIT[`boss${c}`] = { h: CHAPTERS[c].art === 'b_bigscarab' ? FXLIB.boss.P.hScarab : FXLIB.boss.P.h, foot: 1.1 }; // 工單26：王約小怪 2.5 倍（原本 3.1，數字在 fxlib/game/boss.js）
  const nm = MONSTERS[`new${c}`];
  const own = NEW_ART_FIT[CHAPTERS[c].newArt];
  if (nm) { MONSTER_ART[`new${c}`] = own ? CHAPTERS[c].newArt : MONSTER_ART[nm.like]; MONSTER_FIT[`new${c}`] = own || MONSTER_FIT[nm.like]; }
}

// 工單17：新小怪 N01～N12 的圖（臉朝左）；小蟲借甲蟲的圖
for (const [k, n] of Object.entries(NEW_MON)) { MONSTER_ART[k] = n.art || k; MONSTER_FIT[k] = n.fit; }
// 工單58：基本小怪胡狼戰士、舊 N09 黃金飛鷹換成美術單08 的 A167、A168（臉朝左；大小照工單49 調好的 NEW_ART_FIT）
MONSTER_ART.jackal = 'A167'; MONSTER_FIT.jackal = NEW_ART_FIT.A167;
MONSTER_ART.N09 = 'A168'; MONSTER_FIT.N09 = NEW_ART_FIT.A168;
for (const [k, n] of Object.entries(MON_RANGED)) if (n && n.art) { MONSTER_ART[k] = n.art; MONSTER_FIT[k] = NEW_ART_FIT[n.art]; } // 工單46：遠程怪借美術單05 的圖
/* 工單35：下方控制台皮膚（美術單06）。一款一筆：底圖＋4 個顏色＋圖上三塊區域的位置（佔底圖寬高的比例 x1, y1, x2, y2）
   格子和按鈕都是程式畫在底圖上面（不用圖上的）；以後 A149～A151 照這個格式加一筆、把 CONSOLE_SKIN 換成那一款就好（換皮膚的介面還沒做） */
const CONSOLE_SKINS = {
  hacker: {
    name: '駭客', img: 'A148', file: 'A148.webp',
    cellEdge: '#F8BE33', cellBg: '#102238', btn: '#E3E2E9', glow: '#4AF0FF', // 格子邊、格子底、按鈕、亮光
    grid: [0.059, 0.114, 0.753, 0.695],   // 格子區（金框裡面，格子不能壓到框）
    side: [0.774, 0.127, 0.947, 0.646],   // 右側按鈕（旋轉、出售、AI合成、整理、開戰）
    bottom: [0.036, 0.72, 0.954, 0.88],   // 下方按鈕（商店卡片）
  },
};
const CONSOLE_SKIN = 'hacker'; // 預設款
function consoleSkin() { return CONSOLE_SKINS[CONSOLE_SKIN] || null; }
// 把皮膚的底圖、顏色交給畫面（CSS 變數 --sk-*；格子顏色 drawPackGrid 直接讀 consoleSkin()）
function applyConsoleSkin(el) {
  const sk = consoleSkin(), st = document.getElementById('stage');
  if (!sk || !st) return;
  st.classList.add('skin-on');
  for (const k of ['cellEdge', 'cellBg', 'btn', 'glow']) st.style.setProperty(`--sk-${k}`, sk[k]);
  if (el) el.style.backgroundImage = `url(img/${sk.file}?v=${ART_V})`;
}
function artLoad(name, file) {
  const im = new Image();
  ART.total++;
  im.onload = () => { ART.loaded++; if (ART.loaded === ART.total) ART.onReady.forEach(f => f()); };
  im.onerror = () => { ART.total--; if (ART.loaded === ART.total) ART.onReady.forEach(f => f()); };
  im.src = `img/${file}?v=${ART_V}`;
  ART.imgs[name] = im;
}
function artImg(name) {
  const im = ART.imgs[name];
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}

// 工單27：天賦新圖示（美術單03 A125～A129 切成 ti_*.png；哪一格用哪個見 talent.js TAL_NEW_ICON）
const TAL_NEW_ICON_LIST = ['atk', 'rate', 'life', 'gold', 'shard', 'pick', 'shop', 'crit', 'pack', 'pack2', 'wcap', 'lock', 'luck', 'sell', 'maxtier', 'compile', 'fire1', 'fire2', 'fire3', 'ice1', 'ice2', 'ice3', 'boss', 'combo', 'poison1', 'poison2', 'poison3', 'bolt1', 'bolt2', 'bolt3', 'ctrlc', 'ctrlz', 'curse1', 'curse2', 'curse3', 'bksp'];
(function loadAll() {
  for (const n of new Set([...Object.values(ITEM_ART), ...Object.values(FIELD_ART), 'A98-1', 'A05a-01h'])) artLoad(n, `${n}.png`);
  for (const id of Object.keys(TIER_ART)) for (let t = 2; t <= 5; t++) artLoad(itemArtName(id, t), `${itemArtName(id, t)}.png`); // 工單16 升階圖
  for (const n of TAL_NEW_ICON_LIST) artLoad('ti_' + n, `ti_${n}.png`); // 工單27 天賦新圖示
  // 工單73 二.6：A172 暫存區外殼從工單72 起改程式畫，圖不再用，不載入（檔案留著）
  for (let t = 1; t <= 5; t++) for (const n of [beeArt(t)]) artLoad(n, `${n}.png`); // 工單35 小蜂（每一階）；工單49：A09 底座／鑽頭、A97m 母機不再用，不載
  for (const k of Object.keys(SKINS)) artLoad(SKINS[k].img, `${SKINS[k].img}.png`); // 工單16 駭客基地外觀
  for (const n of new Set(Object.values(MONSTER_ART))) artLoad(n, `${n}.png`);
  artLoad('A114-cell', 'A114-cell.webp'); artLoad('A132-cell', 'A132.webp'); // 工單24 武器格電路板、遺物格壁畫（工單27：壁畫換成正式的 A132，原本暫代的 A122 裁圖搬到 archive/img）
  artLoad('A114', 'A114.webp'); artLoad('A115', 'A115.webp'); artLoad('A116', 'A116.webp'); artLoad('A117', 'A117.webp'); artLoad('A118', 'A118.webp'); // 工單28 天賦盤：玻璃基板底圖、細沙、沙粒、沙塵團、沙浪邊緣
  artLoad('A131', 'A131.webp'); // 工單25 天賦盤格框：晶片針腳框 B 款（轉 90 度變尖頭朝上，跟盤上的六角格一樣）
  for (const n of ['frame_atk', 'frame_buf', 'base', 'cell_locked', 'ic_shard', 'ic_gold', 'ic_life', 'A102', // A102：工單58 算力小圖示
    'ic_fire', 'ic_ice', 'ic_poison', 'ic_bolt', 'ic_curse',
    // 天賦樹用的（A01、A35 切出來的）
    'ic_weapon', 'ic_shop', 'b_pharaoh2', 'ic_lock', 'ic_pack', 'ic_blocks', 'ic_hourglass', 'ic_gear', 'ic_moneybag', 'ic_jackal',
    // 工單19：天賦盤六角晶片框用的（舊圖示裁掉舊六角框）
    'tc_fire', 'tc_ice', 'tc_bolt', 'tc_poison', 'tc_curse', 'tc_weapon', 'tc_life']) artLoad(n, `${n}.png`);
  // 背景：第一張先載，其他的晚一點再載（手機省流量、開得快）
  artLoad('bg1', 'bg1.jpg');
  setTimeout(() => { for (let i = 2; i <= 5; i++) artLoad(`bg${i}`, `bg${i}.jpg`); for (const n of new Set([...CHAPTER_BG.filter(b => b && !b.startsWith('bg')), ENDLESS_BG])) artLoad(n, `${n}.jpg`); }, 1500);
})();

/* ---------------- 道具框：四個角固定，中間的邊一段一段接上去 ---------------- */
// 框圖 256×256：角 C 像素、邊的「素面」那一段從 PLAIN 開始 PLAIN_W 寬（沒有發光條）
const FR = { S: 256, C: 74, PLAIN: 58, PLAIN_W: 22 };
const frameCache = new Map();

// 用格子拼出外框，回傳一張畫好的小畫布（每種形狀、大小只拼一次）
function frameCanvas(kind, cells, u, dpr, bare) {
  const key = `${kind}|${cellsKey(cells)}|${u}|${dpr}|${bare ? 1 : 0}`;
  let cv = frameCache.get(key);
  if (cv) return cv;
  const src = artImg(kind === 'atk' ? 'frame_atk' : 'frame_buf');
  if (!src) return null;
  const w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1;
  cv = document.createElement('canvas');
  cv.width = Math.ceil(w * u * dpr); cv.height = Math.ceil(h * u * dpr);
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const set = new Set(cells.map(p => p.join(',')));
  const has = (x, y) => set.has(`${x},${y}`);
  const { S, C, PLAIN, PLAIN_W } = FR;
  const c = Math.round(u * 0.3 * 100) / 100; // 角在畫面上多大
  const k = S / 256;
  const sC = C * k, sM = S - 2 * sC;
  // 底：深色石板（照框圖原本的顏色）
  if (!bare) { // 工單24：bare＝只要框，底圖另外畫（武器電路板、遺物壁畫）
    shapePath(g, cells, 0, 0, u, u * 0.06, u * 0.18);
    g.fillStyle = kind === 'atk' ? '#121a26' : '#1a1712';
    g.fill();
  }
  const d = (sx, sy, sw, sh, dx, dy, dw, dh) => g.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
  for (const [x, y] of cells) {
    const X = x * u, Y = y * u, m = u - 2 * c;
    const T = !has(x, y - 1), B = !has(x, y + 1), L = !has(x - 1, y), R = !has(x + 1, y);
    // 四條邊（中間那段，有發光條）
    if (T) d(sC, 0, sM, sC, X + c, Y, m, c);
    if (B) d(sC, S - sC, sM, sC, X + c, Y + u - c, m, c);
    if (L) d(0, sC, sC, sM, X, Y + c, c, m);
    if (R) d(S - sC, sC, sC, sM, X + u - c, Y + c, c, m);
    // 四個角：兩邊都露出來＝原本的角；只露一邊＝接一段素面的邊；都沒露但斜對角空著＝內凹的角
    const corner = (ex1, ex2, diag, cx, cy, sx, sy, horiz, vert) => {
      if (ex1 && ex2) d(sx, sy, sC, sC, cx, cy, c, c);
      else if (ex1) horiz(cx, cy);
      else if (ex2) vert(cx, cy);
      else if (!diag) horiz(cx, cy);
    };
    const topPlain = (cx, cy) => d(PLAIN * k, 0, PLAIN_W * k, sC, cx, cy, c, c);
    const botPlain = (cx, cy) => d(PLAIN * k, S - sC, PLAIN_W * k, sC, cx, cy, c, c);
    const leftPlain = (cx, cy) => d(0, PLAIN * k, sC, PLAIN_W * k, cx, cy, c, c);
    const rightPlain = (cx, cy) => d(S - sC, PLAIN * k, sC, PLAIN_W * k, cx, cy, c, c);
    corner(T, L, has(x - 1, y - 1), X, Y, 0, 0, topPlain, leftPlain);
    corner(T, R, has(x + 1, y - 1), X + u - c, Y, S - sC, 0, topPlain, rightPlain);
    corner(B, L, has(x - 1, y + 1), X, Y + u - c, 0, S - sC, botPlain, leftPlain);
    corner(B, R, has(x + 1, y + 1), X + u - c, Y + u - c, S - sC, S - sC, botPlain, rightPlain);
  }
  if (frameCache.size > 400) frameCache.clear();
  frameCache.set(key, cv);
  return cv;
}

// 畫道具圖：照道具原本的方向畫好，再跟著道具一起轉
function drawItemArt(ctx, item, x, y, u, outlineOn) {
  const def = ITEMS[item.id];
  const im = artImg(itemArtName(item.id, item.tier)) || artImg(ITEM_ART[item.id]);
  if (!im) return false;
  const rot = item.rot || 0;
  const w0 = def.w, h0 = def.h; // 沒轉之前的大小
  const W = rot % 2 ? h0 : w0, H = rot % 2 ? w0 : h0;
  const pad = u * (typeof CELL_LOOK !== 'undefined' ? (1 - CELL_LOOK.artPct) / 2 : 0.14); // 工單24：道具圖佔格子 80%（四邊各留 10%）
  const bw = w0 * u - pad * 2, bh = h0 * u - pad * 2;
  const fit = ITEM_FIT[item.id] || { s: 1, dx: 0, dy: 0 };
  const s = Math.min(bw / im.naturalWidth, bh / im.naturalHeight) * fit.s;
  const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
  ctx.save();
  ctx.translate(x + (W * u) / 2, y + (H * u) / 2);
  ctx.rotate((rot * Math.PI) / 2);
  // 工單27：電漿鑽頭（A09 鑽探機台）射出去之後，格子上的鑽頭不見、從底座長回來（圖從新圖切成底座＋鑽頭兩張）
  const dk = 1; // 工單49：鑽頭換成 A153 機械蠕蟲，整張圖，不再切底座＋鑽頭長回來
  const bIm = dk < 1 ? artImg(drillArt(item.tier, 'base')) : null, tIm = bIm ? artImg(drillArt(item.tier, 'top')) : null;
  const one = (img, a) => {
    const ol = outlineOn && typeof CELL_LOOK !== 'undefined' ? outlinedArt(img, dw, dh, ctx) : null;
    if (ol) ctx.drawImage(ol.cv, -dw / 2 + fit.dx * u - ol.pad, -dh / 2 + fit.dy * u - ol.pad, dw + ol.pad * 2, dh + ol.pad * 2);
    else ctx.drawImage(img, -dw / 2 + fit.dx * u, -dh / 2 + fit.dy * u, dw, dh);
  };
  if (bIm && tIm) {
    one(bIm);
    if (dk > 0) { // 從鑽頭根部放大淡入
      const pv = drillPt(item.tier).base, px = -dw / 2 + fit.dx * u + pv[0] * dw, py = -dh / 2 + fit.dy * u + pv[1] * dh;
      ctx.save(); ctx.globalAlpha *= dk; ctx.translate(px, py); ctx.scale(dk, dk); ctx.translate(-px, -py); one(tIm); ctx.restore();
    }
  } else {
    if (fit.clip && def.shape) { // 工單63 D1：只畫在道具自己的格子裡（沒轉之前的形狀，跟著一起轉）
      ctx.beginPath();
      const on = (cx, cy) => def.shape[cy] && def.shape[cy][cx] === 'X', ins = u * 0.09; // 工單70 #5：外緣往內縮一個框的厚度（不蓋到框）
      def.shape.forEach((row, cy) => [...row].forEach((ch, cx) => { if (ch !== 'X') return;
        const l = on(cx - 1, cy) ? -0.5 : ins, r = on(cx + 1, cy) ? -0.5 : ins, t = on(cx, cy - 1) ? -0.5 : ins, b = on(cx, cy + 1) ? -0.5 : ins;
        ctx.rect(cx * u - (w0 * u) / 2 + l, cy * u - (h0 * u) / 2 + t, u - l - r, u - t - b); }));
      ctx.clip();
    }
    one(im);
  }
  ctx.restore();
  return true;
}
// 工單24：道具外形描邊加粗（四個方向黑邊 1.5px＋往下 2px 的淡影子），每種圖、每種大小只做一次
const outlineCache = new Map();
function outlinedArt(im, dw, dh, ctx) {
  if (!im.naturalWidth) return null;
  const dpr = Math.min(3, Math.max(1, Math.abs(ctx.getTransform ? ctx.getTransform().a : 2) || 2));
  const o = CELL_LOOK.outline, pad = o + 4;
  const key = `${im.src}|${Math.round(dw)}|${Math.round(dh)}|${dpr}`;
  let r = outlineCache.get(key);
  if (r) return r;
  const W = Math.ceil((dw + pad * 2) * dpr), H = Math.ceil((dh + pad * 2) * dpr);
  const sil = document.createElement('canvas'); sil.width = W; sil.height = H;
  const s = sil.getContext('2d'); s.scale(dpr, dpr);
  for (const [ax, ay] of [[o, 0], [-o, 0], [0, o], [0, -o]]) s.drawImage(im, pad + ax, pad + ay, dw, dh);
  s.globalCompositeOperation = 'source-in'; s.fillStyle = '#000'; s.fillRect(0, 0, W, H);
  s.globalCompositeOperation = 'source-over'; s.drawImage(im, pad, pad, dw, dh);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,.53)'; g.shadowOffsetY = 2 * dpr; g.shadowBlur = 2 * dpr;
  g.drawImage(sil, 0, 0);
  r = { cv, pad };
  if (outlineCache.size > 300) outlineCache.clear();
  outlineCache.set(key, r);
  return r;
}

/* ---------------- 怪物：閃白、冰藍、毒綠都先做好一張剪影，畫的時候疊上去 ---------------- */
const tintCache = new Map();
function tinted(name, color) {
  const key = `${name}|${color}`;
  let cv = tintCache.get(key);
  if (cv) return cv;
  const im = artImg(name);
  if (!im) return null;
  cv = document.createElement('canvas');
  cv.width = im.naturalWidth; cv.height = im.naturalHeight;
  const g = cv.getContext('2d');
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, cv.width, cv.height);
  tintCache.set(key, cv);
  return cv;
}

// 怪物圖畫在哪：回傳 { x 中心, top, bottom, dw, dh }（給血條、數字、變沙用）
function monsterBox(m, x = m.x, y = m.y) {
  const im = artImg(MONSTER_ART[m.type]);
  const def = MONSTERS[m.type], s = def.size, f = MONSTER_FIT[m.type];
  const dh = s * f.h, dw = im ? (im.naturalWidth / im.naturalHeight) * dh : s * 2;
  const ground = y + s * f.foot;
  const lift = f.fly ? s * f.fly * (1 + 0.12 * Math.sin((typeof G !== 'undefined' && G ? G.time : 0) * 3 + (m.seed || 0))) : 0; // 工單35：飛的怪（A139）上下飄
  const bottom = ground - lift;
  return { x, top: bottom - dh, bottom, ground, dw, dh, w: dw * 0.8 };
}
const STATUS_ORDER = ['curse', 'poison', 'fire', 'ice', 'bolt'];
function monsterStatuses(m) {
  const out = [];
  if (m.curseT > 0) out.push('curse');
  if (m.poison && m.poison.length) out.push('poison');
  if (m.burnT > 0) out.push('fire');
  if (m.slowT > 0 || m.frozenT > 0) out.push('ice');
  if (m.zapT > 0) out.push('bolt');
  return out;
}
// 畫一隻怪（走路彈跳＋搖擺、攻擊往前撞、被打閃白抖動、屬性特效、血條）；沒有圖回傳 false
// 工單69 效能：怪物、戰場武器的圖原圖約 300 點，畫出來只有 40～60 點：每格縮一次很吃（手機尤其）。
//  先照「畫出來的大小×解析度」縮好存起來（同一張圖同一個大小共用），之後每格直接貼，畫質還比較好。
const scaledCache = new WeakMap();
let scaledN = 0;
function scaledImg(img, dw, dh, ctx) {
  if (!img || !ctx || !ctx.getTransform) return img;
  const tf = ctx.getTransform(), k = Math.min(3, Math.max(0.5, Math.round((Math.hypot(tf.a, tf.b) || 1) * 2) / 2)); // 解析度取到 0.5 一格（走路伸縮不會一直產生新大小）
  const pw = Math.max(2, Math.round(Math.abs(dw) * k / 2) * 2), ph = Math.max(2, Math.round(Math.abs(dh) * k / 2) * 2);
  const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
  if (!nw || pw * 1.15 >= nw) return img; // 沒縮多少：直接畫原圖
  let m = scaledCache.get(img);
  if (!m) { m = new Map(); scaledCache.set(img, m); }
  const key = pw + 'x' + ph;
  let cv = m.get(key);
  if (cv) return cv;
  if (m.size > 12) m.clear(); // 一張圖最多存 12 種大小（王出場特寫放大縮小時不要一直存）
  cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
  const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  // 一次縮太多會糊：每次最多縮一半
  let src = img, sw = nw, sh = nh;
  while (sw / 2 > pw * 1.01 && sh / 2 > ph * 1.01) {
    const t = document.createElement('canvas'); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
    const tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(src, 0, 0, t.width, t.height);
    src = t; sw = t.width; sh = t.height;
  }
  g.drawImage(src, 0, 0, pw, ph);
  m.set(key, cv); scaledN++;
  return cv;
}
function drawMonsterArt(ctx, m, x, y, t) {
  const name = MONSTER_ART[m.type];
  const im = artImg(name);
  if (!im) return false;
  const def = MONSTERS[m.type];
  const b = monsterBox(m, x, y);
  const st = m.statusList || monsterStatuses(m);
  const pose = typeof fxPose === 'function' ? fxPose(m, t) : { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
  const bx = { x: b.x + pose.dx, top: b.top + pose.dy, bottom: b.bottom, w: b.w };
  const lvOf = k => (typeof fxLv === 'function' ? fxLv(k, m.seed) : 0); // 工單10：屬性特效第幾級
  // 工單27：屬性特效改用特效庫「屬性受擊」（fxlib/element/noise.js，美術單04 董事長 ★ 那 10 款），舊的屬性光圈不畫了
  const NZ = typeof FXLIB !== 'undefined' && FXLIB.noise && FXLIB.noise.P.on ? FXLIB.noise : null;
  const nz = NZ ? NZ.prep(ctx, m, st, t, im, b.dw, b.dh, { poison: m.poison ? m.poison.length : 1, lv: { fire: lvOf('fire'), ice: lvOf('ice'), poison: lvOf('poison'), curse: lvOf('curse') } }) : null;
  if (!NZ) for (const k of st) fxStatusBack(ctx, k, FX.STATUS_STYLE[k], bx, t, m.seed, lvOf(k));
  // 腳下影子
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(b.x + pose.dx, b.ground - 1, b.dw * 0.38 * (1 + pose.dy / b.dh) * (b.ground > b.bottom ? 0.7 : 1), Math.max(2.5, def.size * 0.22), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); // 工單35：飛的怪影子留在地上、小一點
  ctx.save();
  ctx.translate(b.x + pose.dx, b.bottom + pose.dy);
  ctx.rotate(pose.rot); ctx.scale(pose.sx, pose.sy);
  const L = -b.dw / 2, T = -b.dh;
  const nzBody = nz && !(typeof G !== 'undefined' && G && G.bossLive && !def.boss && typeof BOSS_PERF !== 'undefined' && BOSS_PERF.plainBody); // 工單72 §三：王在場上時小怪身體不切片（最花時間的一項），粒子、上色照畫
  if (!(nzBody && NZ.body(ctx, nz, im, b.dw, b.dh))) ctx.drawImage(scaledImg(im, b.dw, b.dh, ctx) , L, T, b.dw, b.dh); // 工單27：特效在播時身體由特效畫（雜訊切片） // 工單69：縮好的圖
  const over = (color, a) => {
    const tc = tinted(name, color);
    if (!tc || a <= 0) return;
    ctx.globalAlpha = a; ctx.drawImage(scaledImg(tc, b.dw, b.dh, ctx), L, T, b.dw, b.dh); ctx.globalAlpha = 1;
  };
  if (NZ) { // 工單27：身上有狀態整隻淡淡上色（董事長 12/12 20:03：燒、毒、冰凍淡藍、詛咒淡紫）
    const TT = NZ.P.tint, tt = m.frozenT > 0 ? TT.frozen : m.burnT > 0 ? TT.fire : m.poison && m.poison.length ? TT.poison : m.curseT > 0 ? TT.curse : m.slowT > 0 ? TT.ice : null;
    if (tt) over(tt[0], tt[1]);
  } else if (m.frozenT > 0) { over('#eaf8ff', 0.42); over('#8fd6ff', 0.14); } // 冰住：本體看得到，蓋一層淡藍白的霜
  else if (m.slowT > 0) over('#7fd8ff', 0.3);
  else if (m.poison && m.poison.length) over('#7dff5a', 0.22);
  else if (m.curseT > 0) over('#9b4dff', 0.2);
  if (m.flash > 0) FXLIB.hit.overlay(ctx, im, L, T, b.dw, b.dh, m.flash); // 工單24：受擊閃白搬進特效庫 fxlib/general/hit.js
  ctx.restore();
  if (nz) NZ.parts(ctx, nz, b.x + pose.dx, b.bottom + pose.dy - b.dh / 2);
  else for (const k of st) fxStatusFront(ctx, k, FX.STATUS_STYLE[k], bx, t, m.seed, { frozen: m.frozenT > 0, lv: lvOf(k) });
  if (typeof fxMonSkill === 'function') fxMonSkill(ctx, m, b, t); // 工單17 新怪技能特效
  // 血條＋抗性小圖示
  const bar = fxHpBar(ctx, m, b.x, b.top - (!NZ && st.includes('curse') ? (lvOf('curse') >= 2 ? 26 : 18) : 0)); // 頭上有骷髏：血條往上移（骷髏變大時移更多）
  if (m.res1 && !bar.hide) { // 工單14：抗性看章節（工單27：血條藏起來時抗性小圖也不畫）
    const ic = artImg(`ic_${m.res1}`);
    if (ic) { const ih = def.boss ? 16 : 12, iw = ih * ic.naturalWidth / ic.naturalHeight; ctx.drawImage(ic, bar.x - iw - 1, bar.y + bar.h / 2 - ih / 2, iw, ih); }
  }
  drawPoisonTag(ctx, m, def, bar);
  return true;
}
// 工單70 #11：毒層數：血條右邊小綠字「☠×3」，疊滿變亮綠加框；毒的怪太多（超過 6 隻）只標王和精英（最大那級的怪，size ≥ 18）
const POISON_TAG = { many: 6, eliteSize: 18 };
let poisonTagT = -1, poisonTagN = 0;
const poisonTagBox = new Map(); // 工單73 二.3：這一格畫面已經畫了的毒字框，後畫的疊到就往上挪
function drawPoisonTag(ctx, m, def, bar) {
  if (!m.poison || !m.poison.length || typeof G === 'undefined' || !G) return;
  if (poisonTagT !== G.time || poisonTagBox.has(m)) { poisonTagT = G.time; poisonTagBox.clear(); poisonTagN = G.monsters.reduce((a, o) => a + (o.hp > 0 && o.poison && o.poison.length ? 1 : 0), 0); } // 同一隻又畫一次＝新的一格畫面（暫停時 G.time 不動）
  if (poisonTagN > POISON_TAG.many && !def.boss && def.size < POISON_TAG.eliteSize) return;
  const max = TALENT_RULE.poisonStacks + (typeof tal === 'function' ? tal('poisonStack') : 0), n = m.poison.length, full = n >= max;
  const txt = `☠×${n}`, fs = def.boss ? 13 : 10;
  ctx.save(); ctx.font = `900 ${fs}px -apple-system, sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const w = ctx.measureText(txt).width, FW = typeof FIELD_W === 'number' ? FIELD_W : 9999;
  let x = bar.x + bar.w + 3, y = bar.y + bar.h / 2;
  if (x + w + 3 > FW) { x = Math.min(bar.x + bar.w - w, FW - w - 3); y = bar.y - fs * 0.75; } // 工單70 #11：右邊放不下就放到血條右上方（不出畫面）
  { // 工單73 二.3：跟已經畫的毒字疊到就往上挪一行，挪 3 次還疊就不畫（擠在一起的怪只看得到最上面幾個也夠）
    const H = fs * 1.3, hit = (a, b) => a.x < b.x + b.w + 2 && b.x < a.x + a.w + 2 && a.y < b.y + b.h && b.y < a.y + a.h;
    let k = 0, r = { x: x - 2, y: y - H / 2, w: w + 4, h: H };
    while (k < 4 && [...poisonTagBox.values()].some(o => hit(r, o))) { k++; y -= H; r = { x: x - 2, y: y - H / 2, w: w + 4, h: H }; }
    if (k >= 4) { ctx.restore(); poisonTagBox.set(m, { x: 0, y: -1e9, w: 0, h: 0 }); return; }
    poisonTagBox.set(m, r);
  }
  if (full) { ctx.fillStyle = 'rgba(10,40,10,.85)'; ctx.strokeStyle = '#b8ff7a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 2, y - fs * 0.62, w + 4, fs * 1.24, 3) : ctx.rect(x - 2, y - fs * 0.62, w + 4, fs * 1.24); ctx.fill(); ctx.stroke(); }
  ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(txt, x, y);
  ctx.fillStyle = full ? '#c8ff8a' : '#6fdc4a'; ctx.fillText(txt, x, y);
  ctx.restore();
}

// 背景（工單16）：照章節換（balance.js 的 CHAPTER_BG）；第 60 波以後是無盡冥界 A107
function bgForWave(w) {
  const c = Math.ceil(Math.max(1, w) / CHAPTER_WAVES);
  return c > CHAPTER_N ? ENDLESS_BG : CHAPTER_BG[c] || 'bg1';
}
// 駭客基地外觀（工單16）：主畫面切換，存在 META.skin
function baseArtName() { const k = (typeof META !== 'undefined' && META && META.skin) || 'A103'; return (SKINS[k] || SKINS.A103).img; }
