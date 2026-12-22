// 《金字塔駭客》戰場打擊感：怪物動作、變沙、血條、基地被打、戰場上的武器、傷害數字、屬性特效（原創）
// 只管「看起來」：不改任何玩法數字。遊戲（game.js）和預覽頁（preview.html）共用。
'use strict';

const FX = {
  WALK: 'C',       // 走路：預覽頁的 C（彈跳＋輕微搖擺）
  CRIT_STYLE: 2,   // 暴擊數字用哪一款（預覽頁有 1、2、3）；工單08b 定用 2（拿掉「暴擊」字，後面炸一團紅色爆炸）
  STATUS_STYLE: { poison: 1, curse: 1, fire: 1, ice: 1, bolt: 1 }, // 屬性特效用哪一款（預覽頁有 1、2）
  FREEZE_STYLE: 2, // 冰凍用哪一款（預覽頁「冰凍」有 1、2；工單10 董事長選 2）
  MERGE_STYLE: 4,  // 合成升階特效用哪一款（1、2、3 舊款；工單20 改 4＝pick5 合成 C：程式碼從四周吸進來＋六角形衝擊波）
  ELEM_LV: { fire: 1, ice: 1, poison: 1, bolt: 1, curse: 1 }, // 工單10：五種屬性特效現在是第幾級（遊戲裡由 game.js 算，預覽頁用按鈕切）
  LV_OFF: false,   // true＝不分級（預覽頁舊的「屬性」分區用，維持款1／款2 的樣子）
  busyN: 0,        // 場上有幾隻怪（怪很多時 3 級特效減量）
};
// 工單26：用哪一款搬進特效庫 fxlib/game/look.js（FXLIB.styles），控制台調得到
for (const [k, n] of [['WALK', 'walk'], ['CRIT_STYLE', 'crit'], ['FREEZE_STYLE', 'freeze'], ['MERGE_STYLE', 'merge']]) Object.defineProperty(FX, k, { get: () => FXLIB.styles.P[n], set: v => { FXLIB.styles.P[n] = v; }, enumerable: true });

/* ---------------- 怪物走路／攻擊／受擊（預覽頁 C：彈跳＋輕微搖擺） ---------------- */
// 回傳：dx、dy 位移，rot 轉角，sx、sy 壓扁
function fxPose(m, t, style = FX.WALK) {
  const def = MONSTERS[m.type];
  const s = def.size, H = s * (typeof MONSTER_FIT !== 'undefined' && MONSTER_FIT[m.type] ? MONSTER_FIT[m.type].h : 2.4);
  // 工單26：走路搬進特效庫 fxlib/game/walk.js（王改成左右搖擺）
  let { dx, dy, rot, sx, sy } = FXLIB.walk.pose(m, t, { boss: !!def.boss, size: s, H, kind: m.type === 'scarab' || m.type === 'jackal' ? m.type : 'other' }, style);
  // 攻擊：先往後縮、再往前（左）撞、彈回來
  if (m.lungeT > 0) {
    const k = 1 - m.lungeT / 0.4;
    dx += k < 0.25 ? (k / 0.25) * s * 0.35 : k < 0.45 ? s * 0.35 - ((k - 0.25) / 0.2) * s * 1.4 : -s * 1.05 * Math.pow(1 - (k - 0.45) / 0.55, 2);
    if (k > 0.25 && k < 0.6) rot -= 0.12;
  }
  // 工單50：鑽頭「頂飛」：從地底被頂起來一下（0.35 秒的拋物線）
  if (m.knockT > 0) { const k = 1 - m.knockT / 0.35; dy -= Math.sin(Math.PI * k) * s * 1.1; rot += Math.sin(Math.PI * k) * 0.25; }
  // 受擊：抖一下
  if (m.shakeT > 0) dx += FXLIB.hit.shakeDx(m.shakeT, t, m.seed || 0); // 工單24：特效庫 fxlib/general/hit.js
  return { dx, dy, rot, sx, sy };
}

/* ---------------- 變沙（工單24 搬進特效庫 fxlib/general/death.js，這裡只接遊戲的圖） ---------------- */
// 一隻死掉的怪：從頭往下一層一層散成沙，沙被風吹一點、掉到地上
const CORPSE_T = FXLIB.death.P.dur;
function fxDrawCorpse(ctx, c) {
  const name = MONSTER_ART[c.type], D = FXLIB.death.P;
  const busy = typeof G !== 'undefined' && G && G.corpses && G.corpses.length > D.busyN; // 工單26：同時很多隻變沙，小怪粗一點（手機才不卡）
  return FXLIB.death.draw(ctx, artImg(name), c, { cols: MONSTERS[c.type].boss ? D.bossCols : busy || (G && G.bossLive && BOSS_PERF.corpseCoarse) ? D.busyCols : D.cols, key: name });
}

/* ---------------- 血條 ---------------- */
// 小怪：細細一條；首領：大一點、粗一點、有框；被扣的那段先變白再慢慢縮（看得出被打掉多少）
function fxHpBar(ctx, m, x, top) {
  const def = MONSTERS[m.type], boss = !!def.boss, B = FXLIB.hpbar.P; // 工單26：數字在 fxlib/game/look.js
  const HA = FXLIB.hero ? FXLIB.hero.headA(m, boss) : 1; // 工單27：小怪被打才顯示、2 秒後淡出；王頭上不畫（只留上方大血條）
  const w = boss ? B.bossW : Math.max(B.w, def.size * B.wk), h = (boss ? B.bossH : B.h) * (FXLIB.hero && !boss ? FXLIB.hero.P.hpH : 1);
  const y = top - (boss ? B.bossUp : B.up);
  if (HA <= 0) return { x: x - w / 2, y, w, h, hide: true };
  ctx.save(); ctx.globalAlpha *= HA;
  const pct = Math.max(0, m.hp / m.maxHp);
  m.hpShow = m.hpShow == null ? pct : Math.max(pct, m.hpShow - B.drain);
  ctx.fillStyle = B.back;
  ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = B.drainCol;
  ctx.fillRect(x - w / 2, y, w * m.hpShow, h);
  ctx.fillStyle = boss ? B.bossCol : B.col; // 怪物的血條一律紅色
  ctx.fillRect(x - w / 2, y, w * pct, h);
  if (boss) { ctx.strokeStyle = B.bossEdge; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2 - 1, y - 1, w + 2, h + 2); }
  ctx.restore();
  return { x: x - w / 2, y, w, h };
}

/* ---------------- 基地：血條、被打抖動＋閃紅＋火花 ---------------- */
function fxBaseBar(ctx, x, y, life, maxLife, t) {
  const B = FXLIB.base.P, w = B.w, h = B.h, pct = Math.max(0, life / maxLife); // 工單26：數字在 fxlib/game/look.js
  const low = pct < B.low;
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  let col = low ? B.lowCol : B.col; // 基地：綠色，剩不到 30% 才變紅、閃
  if (low && Math.sin(t * B.blink) > 0) col = '#ffb0b0'; // 血少：會閃
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * pct, h);
  ctx.strokeStyle = low ? '#ff6b6b' : 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  // 工單53 F2：基地頭上血條上方寫「現在血／最大血」
  const txt = `${fmtNum(Math.max(0, Math.ceil(life)))}/${fmtNum(Math.ceil(maxLife))}`; // 工單65 A5：四位數以上用 K
  ctx.save(); ctx.font = "900 11px -apple-system, 'PingFang TC', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(txt, x, y - 2); ctx.fillStyle = low ? '#ffb0b0' : '#fff'; ctx.fillText(txt, x, y - 2); ctx.restore();
}
function fxSparks(list, x, y, n, colors) {
  if (typeof fxLite === 'function' ? fxLite() : (typeof SETTINGS !== 'undefined' && SETTINGS.saver)) n = Math.ceil(n / 2); // 工單34 省電畫質：火花減半
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const v = rand(60, 170);
    list.push({ x, y, vx: Math.cos(a) * v - 30, vy: Math.sin(a) * v, life: rand(0.25, 0.5), color: pick(colors), floor: y + 40, spark: true });
  }
}

/* ---------------- 戰場上的武器 ---------------- */
const FLY_WEAPONS = new Set(['drone', 'swarm', 'sat']); // 工單49：蜂群換成 A154 發射機櫃，留在背包格子裡（game.js isTower 算它是塔，不畫在戰場）；排位照舊，王招挑「最前排武器」才不會變
// FIELD_PACK：武器排在基地右邊 left～right 這一段；size＝武器高度；maxAr＝最寬幾倍；兩排時後排高 rowGap；衛星懸在飛行高度再往上 skyUp（最高到 skyY）
const FIELD_PACK = { left: 46, right: 230, widthK: 0.82, flyMaxK: 0.74, size: 34, maxAr: 2.6, gap: 4, rowGap: 24, overlap: 0.62, skyY: 40, skyUp: 70 };
// 工單23：戰場上武器自動排整齊，不再跟著背包格子位置（背包擺位只管編譯邊和遺物相鄰）
// 地上的：遠程排後（靠基地）、近戰排前（靠怪）；無人機、蜂群飛在半空一排；衛星懸在戰場最上面往下打
// 全部機頭朝右（圖的原本朝向在 ART_FACE，畫的時候轉正）
function fxWeaponLayout(items, baseX, groundY, flyY = 66, legacy = false) { // legacy：照工單56 以前的排法（只給沙暴挑「最前排」用，玩法不變）
  const ws = items.filter(it => ITEMS[it.id].kind === 'atk');
  if (!ws.length) return [];
  // 工單56 B1：排位區照戰場寬度等比例放寬（工單52 戰場放大後 right 230 太窄，右邊一大塊空）：右邊界＝戰場寬 × widthK
  const L = FIELD_PACK, x0 = baseX + L.left, x1 = legacy ? baseX + L.right : Math.max(baseX + L.right, (typeof FIELD_W !== 'undefined' ? FIELD_W : 390) * L.widthK), span = x1 - x0;
  const byUid = (a, b) => a.uid - b.uid;
  const sats = ws.filter(it => it.id === 'sat').sort(byUid);
  const fly = ws.filter(it => FLY_WEAPONS.has(it.id) && it.id !== 'sat').sort(byUid);
  const ground = ws.filter(it => !FLY_WEAPONS.has(it.id)).sort((a, b) => (ITEMS[a.id].range === 'melee') - (ITEMS[b.id].range === 'melee') || byUid(a, b));
  const out = [];
  // 圖畫出來多寬（看圖的長寬比，機頭轉正後）
  const arOf = it => { const art = typeof fieldArtName === 'function' ? fieldArtName(it.id, it.tier) : ITEM_ART[it.id]; const im = artImg(art); if (!im) return 1; return artTurn(art) ? im.naturalHeight / im.naturalWidth : im.naturalWidth / im.naturalHeight; };
  // 一排：照順序從左往右擠，排不下就整排縮小；stag＝前後交錯（後面那把高 rowGap、可以疊一點）
  const lay = (list, size, y, isFly, stag) => {
    if (!list.length) return;
    const wd = list.map(it => Math.min(size * arOf(it), size * L.maxAr));
    const adv = wd.map((w, i) => (i === list.length - 1 ? w : w * (stag ? L.overlap : 1) + L.gap));
    const tot = adv.reduce((a, v) => a + v, 0);
    const k = Math.min(1, span / tot);
    let x = x0 + Math.max(0, span - tot * k) * (isFly ? 0.5 : 0);
    list.forEach((it, i) => {
      const w = wd[i] * k;
      out.push({ it, fly: isFly, size: size * k, maxW: size * k * L.maxAr, x: x + w / 2, y: y - (stag && i % 2 ? L.rowGap : 0) });
      x += adv[i] * k;
    });
  };
  // 地上：遠程在左（後）、近戰在右（前）；超過 3 把前後交錯排（一把低一把高）
  lay(ground, L.size, groundY + 6, false, ground.length > 3);
  // 工單56 B1：飛的那排錯開地上武器，不疊在頭上：放在地上兩把中間的空檔（空檔不夠就整段平均排、跟地上的錯半格）
  if (legacy) lay(fly, L.size * 0.85, flyY, true, false);
  else if (fly.length) {
    const gx = out.filter(p => !p.fly).map(p => p.x).sort((a, b) => a - b);
    const gaps = [];
    for (let i = 0; i + 1 < gx.length; i++) gaps.push((gx[i] + gx[i + 1]) / 2);
    const flyMax = (typeof FIELD_W !== 'undefined' ? FIELD_W : 390) * L.flyMaxK; // 右上角有倍速、統計鈕，飛的不要超過這裡
    if (gx.length && gx[gx.length - 1] + L.size * 1.4 <= flyMax) gaps.push(gx[gx.length - 1] + L.size * 1.4);
    const fs = L.size * 0.85;
    if (gx.length && fly.length <= gaps.length) fly.forEach((it, i) => out.push({ it, fly: true, size: fs, maxW: fs * L.maxAr, x: gaps[gaps.length - fly.length + i], y: flyY }));
    else fly.forEach((it, i) => out.push({ it, fly: true, size: fs, maxW: fs * L.maxAr, x: x0 + (Math.min(x1, flyMax) - x0) * (i + 0.5) / fly.length, y: flyY }));
  }
  // 衛星：懸在戰場最上面
  sats.forEach((it, i) => out.push({ it, fly: true, sky: true, size: L.size, maxW: L.size * L.maxAr, x: x0 + span * (sats.length === 1 ? 0.55 : 0.2 + 0.7 * i / (sats.length - 1)), y: Math.max(L.skyY, flyY - L.skyUp) }));
  return out.sort((a, b) => a.y - b.y); // 畫的順序：上面的先畫
}
const tierGlow = [null, null, '#3ddc6a', '#3d8bff', '#b05cff', '#ffc23d']; // 工單56 A2：跟背包★同一套（2 綠／3 藍／4 紫／5 金；1 階照舊不發光）
// 工單23：每張戰場武器圖的機頭原本朝哪（right 不用寫）。up＝畫的時候順時針轉 90 度，變成朝右
// 無人機 ★2～★5 是俯視圖、機頭朝上；特斯拉線圈、衛星沒有機頭（衛星砲口朝下，懸在上空往下打）
const ART_FACE = { 'A05a-02': 'up', 'A05a-03': 'up', 'A05a-04': 'up', 'A05a-05': 'up', 'A153-01': 'up', 'A153-02': 'up', 'A153-03': 'up', 'A153-04': 'up', 'A153-05': 'up' }; // 工單49：A153 蠕蟲是直的、鑽頭朝上，戰場上轉成鑽頭朝右趴在地上
function artTurn(art) { return ART_FACE[art] === 'up' ? Math.PI / 2 : 0; }
// 畫一張圖到 (bx,by,bw,bh) 這個框（轉正後的大小）；rot≠0 時先轉
function drawTurned(ctx, img, bx, by, bw, bh, rot) {
  if (!rot) { ctx.drawImage(img, bx, by, bw, bh); return; }
  ctx.save(); ctx.translate(bx + bw / 2, by + bh / 2); ctx.rotate(rot); ctx.drawImage(img, -bh / 2, -bw / 2, bh, bw); ctx.restore();
}
// 工單69 效能：武器柔光圖快取（圖、顏色、模糊、畫出來的大小、解析度一樣就共用）
const fxGlowCache = new Map();
function fxGlowSprite(art, col, blur, iw, ih, ctx) {
  const k = Math.min(3, Math.abs(ctx.getTransform().a) || 1);
  const qw = Math.max(4, Math.round(iw / 2) * 2), qh = Math.max(4, Math.round(ih / 2) * 2), qb = Math.round(blur * 2) / 2;
  const key = `${art}|${col}|${qb}|${qw}|${qh}|${k}`;
  let o = fxGlowCache.get(key);
  if (o) return o;
  const sil = tinted(art, col);
  if (!sil) return null;
  const pad = Math.ceil(qb * 2) + 2, cv = document.createElement('canvas');
  cv.width = Math.ceil((qw + pad * 2) * k); cv.height = Math.ceil((qh + pad * 2) * k);
  const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
  g.shadowColor = col; g.shadowBlur = qb; g.drawImage(sil, pad, pad, qw, qh); // 跟原本一樣：shadowBlur 是螢幕點數（不跟著放大）
  g.shadowBlur = qb * 0.45; g.drawImage(sil, pad, pad, qw, qh);
  // 工單70 #19：光只留外圈：把機身的形狀挖掉（以前整片顏色墊在機身下面，機身半透明的地方被染色、看起來糊）
  g.shadowBlur = 0; g.shadowColor = 'transparent'; g.globalCompositeOperation = 'destination-out'; g.drawImage(sil, pad, pad, qw, qh); g.globalCompositeOperation = 'source-over';
  if (fxGlowCache.size > 160) fxGlowCache.clear();
  o = { cv, pad: pad * Math.max(iw / qw, ih / qh) };
  fxGlowCache.set(key, o);
  return o;
}
function fxDrawWeapon(ctx, p, t, born, kick) {
  const art = p.art || (typeof fieldArtName === 'function' ? fieldArtName(p.it.id, p.it.tier) : ITEM_ART[p.it.id]); // p.art：衛星橫掃時換成 A98-1
  const im = artImg(art);
  if (!im) return;
  const age = t - born;
  const pop = age < 0.35 ? 0.4 + 0.6 * Math.sin((age / 0.35) * Math.PI / 2) * 1.08 : 1; // 剛放進來：跳出來
  const turn = artTurn(art); // 工單23：機頭轉正朝右
  const ar = turn ? im.naturalHeight / im.naturalWidth : im.naturalWidth / im.naturalHeight;
  let h = p.size, w = h * ar;
  if (p.maxW && w > p.maxW) { w = p.maxW; h = w / ar; } // 太寬的（機械蜘蛛）縮到格子裡
  h *= pop; w *= pop;
  // 工單19 待機 C：無人機、蜂群畫 8 字慢慢飄（衛星照舊上下飄）；飛高影子變小變淡
  const fig8 = p.it.id === 'drone' || p.it.id === 'swarm';
  const bob = p.fly ? Math.sin(t * (fig8 ? 2.6 : 2.4) + p.it.uid) * (fig8 ? 3.2 : 3) : 0;
  const sway = fig8 ? Math.sin(t * 1.3 + p.it.uid) * 3.5 : 0;
  const x = p.x - (kick || 0) * 3 + sway, y = p.y + bob;
  // 工單49：鑽地蠕蟲沉進地底：只畫地面以上、整隻往下移（洞口另外畫）
  const sink = p.it.id === 'drill' && p.sink > 0 && FXLIB.crawler ? p.sink : 0;
  if (sink >= 1) { FXLIB.crawler.drawHole(ctx, x, y, w * 0.5, 1); return; }
  // 影子（會飛的：飛高一點影子小一點、淡一點）
  const sk = p.fly ? 1 - (bob + 3.2) / 20 : 1;
  ctx.fillStyle = `rgba(0,0,0,${0.35 * sk})`;
  ctx.beginPath(); ctx.ellipse(x, p.fly ? p.y + h * 0.8 : y, w * 0.35 * sk, 2.5 * sk, 0, 0, Math.PI * 2); ctx.fill();
  const top = p.fly ? y - h / 2 : y - h;
  if (sink) { FXLIB.crawler.drawHole(ctx, x, y, w * 0.5, sink); ctx.save(); ctx.beginPath(); ctx.rect(x - w * 2, top - h * 2, w * 4, y - top + h * 2 + 1); ctx.clip(); ctx.translate(0, sink * h * 1.05); }
  const sw = p.it.id === 'laser' && FXLIB.crawler ? FXLIB.crawler.spiderPose(p.walk, t, p.it.uid) : null; // 工單49：雷射蜘蛛走路點頭、站著呼吸
  // 工單36：身體的位置、轉向、動作算一次；光和身體用同一個（之前光畫在原地，狗跑、無人機歪的時候後面多一層殘影）
  const tier = p.it.tier || 1;
  const po = p.it.id === 'dog' && (p.flip || p.bite || p.run) && FXLIB.summon ? FXLIB.summon.dogPose(p.run, p.bite ? 1 - p.bite / 0.22 : null, t, p.it.uid) : null;
  const body = (img, k, pd = 0) => { // k＝放大多少（光往外一點）；腳底／中心不動；pd＝圖四周多留的邊（工單69：預先畫好的柔光圖）
    ctx.save();
    const di = (X, Y, W, H) => ctx.drawImage(img, X - pd, Y - pd, W + pd * 2, H + pd * 2);
    if (po) { ctx.translate(x, y + po.dy); if (p.flip) ctx.scale(-1, 1); ctx.translate(po.dx, 0); ctx.rotate(po.rot); ctx.scale(po.sx, 2 - po.sx); di(-w * k / 2, top - y - h * (k - 1) / 2, w * k, h * k); }
    else if (p.flip || p.bite) { ctx.translate(x, y); if (p.flip) ctx.scale(-1, 1); if (p.bite) ctx.rotate(-0.25 * Math.sin((p.bite / 0.22) * Math.PI)); di(-w * k / 2, top - y - h * (k - 1) / 2, w * k, h * k); }
    else if (p.it.id === 'dog') { const br = Math.sin(t * 2.2 + p.it.uid) * 0.03; ctx.translate(x, y); ctx.scale(1 + br * 0.4, 1 + br); di(-w * k / 2, top - y - h * (k - 1) / 2, w * k, h * k); } // 工單19 待機 A：機械狗小小呼吸
    else if (sw) { ctx.translate(x, y + sw.dy); ctx.rotate(sw.rot); di(-w * k / 2, top - y - h * (k - 1) / 2, w * k, h * k); }
    else if (p.tilt) { ctx.translate(x, top + h / 2); ctx.rotate(p.tilt); drawTurned(ctx, img, -w * k / 2 - pd, -h * k / 2 - pd, w * k + pd * 2, h * k + pd * 2, turn); } // 工單25：無人機飛的時候機身歪一點
    else drawTurned(ctx, img, x - w * k / 2 - pd, top - h * (k - 1) / 2 - pd, w * k + pd * 2, h * k + pd * 2, turn);
    ctx.restore();
  };
  // 工單60 D1：殘影拿掉：光圈跟本體一樣大，只用柔光（shadowBlur）沿輪廓往外暈開，本體畫在上面蓋住裡面；
  //  屬性光和階級光都有時，只留屬性光
  // 工單69 效能：柔光（兩次 shadowBlur）每格重算很吃手機，改成同一個圖、顏色、大小只畫一次存起來，之後直接貼（看起來一樣）
  const halo = (col, a, blur) => {
    const gs = fxGlowSprite(art, col, blur, turn ? h : w, turn ? w : h, ctx);
    if (!gs) return;
    ctx.save(); ctx.globalAlpha = a;
    body(gs.cv, 1, gs.pad);
    ctx.restore();
  };
  if (p.auraCol && FXLIB.summon) { // 工單36：召喚物的屬性光
    const A = FXLIB.summon.P.glow;
    halo(p.auraCol, A.a * (1 - A.pulse + A.pulse * (0.5 + 0.5 * Math.sin(t * A.hz + p.it.uid))), A.blur);
  } // 工單72 四：拿掉戰場武器的階級光暈（2 階綠會撞毒綠），跟背包一致，階級只看★｜舊：tier≥2 時 halo(tierGlow[tier], …)
  body(scaledImg(im, turn ? h : w, turn ? w : h, ctx), 1); // 工單69：縮好的圖
  if (sink) ctx.restore();
  if (po || p.flip || p.bite) return; // 機械狗跑、咬：只畫身體（跟以前一樣）
  if (p.it.id === 'tesla' && !kick) fxTeslaIdle(ctx, x, top + h * 0.06, h, t, p.it.uid); // 工單19 待機 A：線圈頂端亂閃小電弧
  if (false && p.art && tier >= 2) { // 工單72 四：拿掉｜A98-1 沒有升階圖：照階級顏色疊一層、加亮
    const tt = tinted(art, tierGlow[tier]);
    if (tt) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.1 + 0.06 * tier; ctx.drawImage(tt, x - w / 2, top, w, h); ctx.restore(); }
  }
  if (p.it.id === 'swarm') fxDrawHomeBees(ctx, p, t, x, top + h / 2, w, h); // 工單13：還沒飛出去的小蜂繞著母機
  if (kick > 0) { // 開火：槍口閃一下（工單49：蜘蛛在雷射眼上閃）
    const E = p.it.id === 'laser' && FXLIB.crawler ? FXLIB.crawler.P.spider.eye : [0.95, 0.45];
    ctx.fillStyle = `rgba(255,255,220,${kick})`;
    ctx.beginPath(); ctx.arc(x - w / 2 + w * E[0], top + h * E[1] + (sw ? sw.dy : 0), 2 + 4 * kick, 0, Math.PI * 2); ctx.fill();
  }
}

// 工單19 待機 A：特斯拉線圈頂端亂閃（不規則，大約一半的時間有 2～3 條小電弧）
function fxTeslaIdle(ctx, x, y, h, t, seed) {
  const hs = i => { const v = Math.sin(i * 127.1 + seed * 31.7) * 43758.5453; return v - Math.floor(v); };
  const T = FXLIB.tesla.P, f = Math.floor(t * T.rate); // 工單26：數字在 fxlib/game/look.js
  const g = ctx.createRadialGradient(x, y, 0, x, y, h * 0.28);
  const on = hs(f) > T.on;
  g.addColorStop(0, `rgba(${T.glow},${on ? T.glowA : T.dimA})`); g.addColorStop(1, `rgba(${T.glow},0)`);
  ctx.fillStyle = g; ctx.fillRect(x - h * 0.28, y - h * 0.28, h * 0.56, h * 0.56);
  if (!on) return;
  ctx.save(); ctx.strokeStyle = T.arcCol; ctx.lineWidth = T.arcW; ctx.lineJoin = 'round';
  for (let k = 0; k < T.arcN; k++) {
    ctx.beginPath(); let px = x, py = y; ctx.moveTo(px, py);
    for (let j = 0; j < 3; j++) { px += (hs(f * 7 + k * 3 + j) - 0.5) * h * 0.22; py += (hs(f * 5 + k + j * 9) - 0.6) * h * 0.12; ctx.lineTo(px, py); }
    ctx.stroke();
  }
  ctx.restore();
}
// 工單19 待機 C：駭客打字（只對 A103 的圖：螢幕放在電腦螢幕正中間、裁在框裡；主機頂上的紅燈自己閃；鍵盤偶爾冒小火花）
// 位置是 A103 原圖的像素（202×400）
const HACKER_IDLE = { scr: [[152, 206], [180, 201], [179, 259], [150, 265]], lamp: [102, 11, 9], keys: [120, 290, 40] };
function fxHackerIdle(ctx, left, top, dw, dh, t) {
  const sx = dw / 202, sy = dh / 400, P = ([a, b]) => [left + a * sx, top + b * sy];
  const q = HACKER_IDLE.scr.map(P);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(...q[0]); for (let i = 1; i < 4; i++) ctx.lineTo(...q[i]); ctx.closePath(); ctx.clip();
  const HP = FXLIB.hacker.P; ctx.fillStyle = `rgba(6,34,42,${HP.scrA})`; ctx.fill();
  const x0 = Math.min(q[0][0], q[3][0]), x1 = Math.max(q[1][0], q[2][0]), y0 = Math.min(q[0][1], q[1][1]), y1 = Math.max(q[2][1], q[3][1]);
  const H = y1 - y0, step = Math.max(1.6, H / 9);
  for (let i = 0; i < 12; i++) {
    const yy = y0 + ((i * step - t * HP.lineSp) % (H + step) + H + step) % (H + step);
    const v = Math.sin((i + Math.floor(t * 2.75)) * 78.233) * 43758.5453, len = (0.25 + (v - Math.floor(v)) * 0.65) * (x1 - x0);
    ctx.fillStyle = i % 3 ? '#7ff4ff' : '#7dff9a'; ctx.fillRect(x0 + 1, yy, len, Math.max(0.8, step * 0.45));
  }
  ctx.restore();
  // 紅燈：自己一明一暗（不加別的東西）
  const [lx, ly] = P(HACKER_IDLE.lamp), lr = HACKER_IDLE.lamp[2] * sx, on = (t % HP.lamp) < HP.lamp / 2;
  if (on) {
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 2.4);
    g.addColorStop(0, 'rgba(255,90,90,.85)'); g.addColorStop(0.4, 'rgba(255,40,40,.35)'); g.addColorStop(1, 'rgba(255,40,40,0)');
    ctx.fillStyle = g; ctx.fillRect(lx - lr * 2.4, ly - lr * 2.4, lr * 4.8, lr * 4.8);
  } else { ctx.fillStyle = 'rgba(40,0,0,.45)'; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill(); }
  // 鍵盤小火花
  const f = Math.floor(t * 10), hv = Math.sin(f * 12.9898) * 43758.5453, r = hv - Math.floor(hv);
  if (r > HP.spark) { const [kx, ky] = P([HACKER_IDLE.keys[0] + r * HACKER_IDLE.keys[2], HACKER_IDLE.keys[1]]); ctx.fillStyle = '#ffe680'; ctx.fillRect(kx, ky, 1.5, 1.5); }
}
// 工單19 待機：牆上火把（款 B 快速抖動＋青光底座，加上往上飄的火星）；火焰之後會換美術素材
// 位置是戰場比例（x：0～1，y：地平線以上的比例）
// 工單27：舊的「科技火把」fxTorches 拿掉，改用 fxlib/game/torch.js（美術單04 火焰）
// 蜂群母機旁邊的小蜂（工單35：每一階換那一階的 A97s-0N）：最多 3 隻，飛出去的不畫；飛回來的那隻從小變大、淡入
function fxDrawHomeBees(ctx, p, t, cx, cy, w, h) {
  const bee = artImg(beeArt(p.it.tier));
  if (!bee) return;
  const out = typeof swarmOut === 'function' ? swarmOut(p.it) : 0;
  const n = Math.max(0, 3 - out);
  const it = p.it;
  if (it._beeN == null) it._beeN = n;
  if (n > it._beeN) it._beePop = t; // 有一隻回來了
  it._beeN = n;
  const bh = h * 0.42, bw = bh * bee.naturalWidth / bee.naturalHeight;
  for (let i = 0; i < n; i++) {
    const a = t * 2.2 + i * 2.094 + it.uid;
    const bx = cx + Math.cos(a) * w * 0.62, by = cy + Math.sin(a) * h * 0.38 + Math.sin(t * 9 + i) * 1.2;
    let k = 1;
    if (i === n - 1 && it._beePop != null && t - it._beePop < 0.3) k = Math.max(0.05, (t - it._beePop) / 0.3);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.drawImage(bee, bx - (bw * k) / 2, by - (bh * k) / 2, bw * k, bh * k);
    ctx.restore();
  }
}
// 電漿鑽頭（工單13 補做；工單27 換成 A09 鑽探機台）：底座站著，上面的鑽頭（A09-0N-top）打出去之後，再從鑽頭根部放大淡入長回來
// 現在鑽頭是背包格子裡的塔（工單26），格子上的長回來在 art.js drawItemArt；這裡留給站在戰場上的情況
function fxDrawDrillWeapon(ctx, im, p, t, w, h, kick) {
  const x = p.x - (kick || 0) * 2, top = p.y - h;
  const bs = artImg(drillArt(p.it.tier, 'base')), tp = artImg(drillArt(p.it.tier, 'top')); // 工單35：A09base-0N、A09top-0N
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  if (!bs || !tp) { ctx.drawImage(im, x - w / 2, top, w, h); return; }
  ctx.drawImage(bs, x - w / 2, top, w, h);
  const k = drillRegrow(p.it);
  if (k <= 0) return;
  const pv = drillPt(p.it.tier).base, px = x - w / 2 + w * pv[0], py = top + h * pv[1];
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.translate(px, py); ctx.scale(k, k);
  ctx.drawImage(tp, -w * pv[0], -h * pv[1], w, h);
  ctx.restore();
}
// 射出去的鑽頭（A09-0N-top，從新圖切下來）：一開始照圖上斜斜朝右上，轉成鑽尖朝右，邊轉邊往前衝，後面拖一條光；越鑽越紅
// age：飛了幾秒；L：鑽頭多長；tier：幾階（換那一階的鑽頭）
function fxDrawDrillTop(ctx, x, y, t, heat, age, tier) {
  const tp = artImg(drillArt(tier, 'top'));
  if (!tp) return fxDrawDrill(ctx, x, y, t, heat);
  const P = drillPt(tier), L = 26;
  const len = Math.hypot(P.tip[0] - P.base[0], P.tip[1] - P.base[1]); // 鑽頭佔圖寬幾成
  const W = L / len, H = W * tp.naturalHeight / tp.naturalWidth;
  const cw = L * 0.42; // 鑽頭多粗
  const col = heat > 0.6 ? '#ff7ad9' : '#8fc8ff';
  ctx.save();
  const turn = Math.min(1, age / 0.12); // 一開始照圖上的斜角，轉成朝右
  if (turn >= 1) { // 尾巴
    const g = ctx.createLinearGradient(x - L - 40, 0, x - L * 0.5, 0);
    g.addColorStop(0, 'rgba(120,180,255,0)'); g.addColorStop(1, heat > 0.6 ? 'rgba(255,120,220,.6)' : 'rgba(150,210,255,.6)');
    ctx.fillStyle = g; ctx.fillRect(x - L - 40, y - cw * 0.35, 40 + L * 0.5, cw * 0.7);
  }
  ctx.translate(x - L / 2, y);
  ctx.rotate((turn - 1) * DRILL_ANG); // 轉完：鑽頭的軸朝右
  const spin = Math.cos(t * 40);
  ctx.scale(1, 0.72 + 0.28 * Math.abs(spin)); // 繞著自己轉：一下粗一下細
  ctx.rotate(DRILL_ANG); // 換回圖上的斜角來畫
  if (heat > 0) { ctx.shadowColor = col; ctx.shadowBlur = 6 + 10 * heat; }
  ctx.drawImage(tp, -W * P.mid[0], -H * P.mid[1], W, H); // 鑽頭中間放在原點
  ctx.restore();
}
// 射出去的電漿鑽：一根發光的鑽，鑽尖朝右，邊轉邊衝，後面拖一條光
function fxDrawDrill(ctx, x, y, t, heat = 0) {
  const L = 30, R = 8;
  const col = heat > 0.6 ? '#ff7ad9' : '#8fc8ff';
  ctx.save();
  const g = ctx.createLinearGradient(x - L - 46, 0, x - L, 0);
  g.addColorStop(0, 'rgba(120,180,255,0)'); g.addColorStop(1, 'rgba(150,210,255,.55)');
  ctx.fillStyle = g; ctx.fillRect(x - L - 46, y - R * 0.55, 46, R * 1.1); // 尾巴
  ctx.shadowColor = col; ctx.shadowBlur = 14;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - L, y - R); ctx.lineTo(x - L, y + R); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  // 螺旋紋（轉起來）
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const f = ((t * 9 + i / 4) % 1), xx = x - L + f * L, hh = R * (1 - f);
    ctx.beginPath(); ctx.moveTo(xx, y - hh); ctx.lineTo(xx + 5, y + hh); ctx.stroke();
  }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 2, y, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// 衛星光炮的 A98-1 橫掃：砲口朝右，一道雷射從左往右掃過整條路（f：雷射頭走到哪 0～1；a：亮度）
function fxDrawSweep(ctx, mx, my, x2, top, bot, a, t) {
  ctx.save();
  ctx.globalAlpha *= a;
  const fan = Math.min(80, Math.max(10, x2 - mx)); // 砲口出來先張開成整條路那麼寬
  ctx.beginPath();
  ctx.moveTo(mx, my - 3); ctx.lineTo(mx + fan, top); ctx.lineTo(x2, top); ctx.lineTo(x2, bot); ctx.lineTo(mx + fan, bot); ctx.lineTo(mx, my + 3); ctx.closePath();
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, 'rgba(90,220,255,0)'); g.addColorStop(0.5, 'rgba(160,245,255,.55)'); g.addColorStop(1, 'rgba(90,220,255,0)');
  ctx.fillStyle = g; ctx.fill();
  // 中間一條白芯（從砲口直直往右）
  ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 4 + Math.sin(t * 40) * 1; ctx.shadowColor = '#5ff0ff'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(x2, my); ctx.stroke();
  // 雷射頭、砲口
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x2, my, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx, my, 4 + Math.sin(t * 50), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* ---------------- 傷害數字 ---------------- */
// 暴擊三款：1 金色大字＋星光、2 金字＋紅色「暴擊！」小牌、3 金字＋一圈光環碎片
function fxCritText(ctx, style, txt, x, y, age, size = 24, ecol = null) { // 工單72 二-3：ecol＝武器屬性色（沒有就照舊金色）
  const k = age < 0.12 ? 0.6 + (age / 0.12) * 1.1 : age < 0.26 ? 1.7 - ((age - 0.12) / 0.14) * 0.7 : 1; // 先放大再縮回
  ctx.save();
  ctx.translate(x, y);
  if (style === 3) { // 光環
    const r = 10 + age * 70, a = Math.max(0, 1 - age / 0.45);
    ctx.globalAlpha *= a; ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -size * 0.35, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff6c2';
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + 0.3; ctx.fillRect(Math.cos(an) * r * 1.15 - 1.5, -size * 0.35 + Math.sin(an) * r * 1.15 - 1.5, 3, 3); }
    ctx.globalAlpha /= Math.max(0.001, a);
  }
  if (style === 1 || style === 3) { // 星光
    const n = style === 1 ? 4 : 0;
    for (let i = 0; i < n; i++) {
      const an = i * 1.7 + 0.4, d = size * (0.7 + age * 2.2), sz = Math.max(0, size * 0.32 * (1 - age / 0.6));
      fxStar(ctx, Math.cos(an) * d * 1.3, -size * 0.35 + Math.sin(an) * d * 0.7, sz, '#fff6b0');
    }
  }
  if (style === 2) fxCritBurst(ctx, age, size); // 數字後面炸開一團紅色爆炸（紅色爆裂星形＋碎片往外飛）
  ctx.scale(k, k);
  if (style === 2) ctx.rotate(-0.08);
  ctx.font = `900 ${size}px ${typeof FONT_NUM !== 'undefined' ? FONT_NUM : '-apple-system, sans-serif'}`; // 工單19：暴擊數字用 Russo One
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6; ctx.strokeStyle = '#1a0d00'; ctx.strokeText(txt, 0, 0);
  const g = ctx.createLinearGradient(0, -size * 0.85, 0, 0);
  if (ecol) { g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, ecol); g.addColorStop(1, ecol); } else { g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#ffd34d'); g.addColorStop(1, '#ff9a1f'); }
  ctx.fillStyle = g; ctx.fillText(txt, 0, 0);
  ctx.restore();
}
// 暴擊款 2 的紅色爆炸：先炸大再縮、碎片往外飛（每個暴擊數字自己算，不放進粒子）
function fxCritBurst(ctx, age, size) {
  const cy = -size * 0.36;
  const grow = age < 0.1 ? age / 0.1 : 1;
  const fade = Math.max(0, 1 - Math.max(0, age - 0.25) / 0.45);
  if (fade <= 0) return;
  const R = size * (0.75 + 0.35 * grow) * (1 + age * 0.4);
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * fade;
  // 外圈深紅、內圈橘紅的爆裂星
  const spikes = 11;
  for (const [rr, col] of [[1, '#b3001e'], [0.72, '#ff2e2e'], [0.42, '#ff8a3d']]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const an = (i * Math.PI) / spikes + 0.2;
      const r = (i % 2 ? R * 0.5 : R * (0.85 + 0.15 * Math.sin(i * 2.7))) * rr;
      ctx.lineTo(Math.cos(an) * r * 1.25, cy + Math.sin(an) * r * 0.9);
    }
    ctx.closePath(); ctx.fill();
  }
  // 碎片往外飛
  ctx.fillStyle = '#ff4d3a';
  for (let i = 0; i < 9; i++) {
    const an = i * 0.7 + 0.35, d = R * (0.9 + age * 3.2), sz = Math.max(0, size * 0.16 * (1 - age / 0.7));
    const px = Math.cos(an) * d * 1.3, py = cy + Math.sin(an) * d * 0.85 + age * age * 60;
    ctx.save(); ctx.translate(px, py); ctx.rotate(an + age * 8);
    ctx.fillRect(-sz, -sz * 0.5, sz * 2, sz);
    ctx.restore();
  }
  ctx.globalAlpha = a0;
}
function fxStar(ctx, x, y, r, col) {
  if (r <= 0.3) return;
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
// 一般數字：顏色＝屬性（火橘、冰藍、毒綠、雷黃、詛咒紫、一般白）
const DMG_COLOR = FXLIB.dmg.P.colors; // 工單18（挑款 3C）：火紅、冰藍、毒綠、雷黃、詛咒紫
const DMG_RES_COLOR = FXLIB.dmg.P.res; // 打到抗性：灰色、縮小
function fxMainElem(elem) {
  let best = 'none', bp = 0;
  for (const [k, p] of Object.entries(elem || {})) if (p > bp) { bp = p; best = k; }
  return best;
}

/* ---------------- 屬性狀態特效（每種 2 款） ---------------- */
// b：怪的框 { x 中心, top, bottom, w }；seed：每隻怪不一樣
function fxSkull(ctx, x, y, r, col, eyes) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.95, Math.PI * 0.05); ctx.lineTo(x + r * 0.62, y + r * 0.75); ctx.lineTo(x - r * 0.62, y + r * 0.75); ctx.closePath(); ctx.fill();
  ctx.fillStyle = eyes;
  ctx.beginPath(); ctx.arc(x - r * 0.38, y + r * 0.05, r * 0.27, 0, Math.PI * 2); ctx.arc(x + r * 0.38, y + r * 0.05, r * 0.27, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - r * 0.08, y + r * 0.35, r * 0.16, r * 0.2);
}
function fxFlame(ctx, x, y, h, col, inner) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x, y - h); ctx.quadraticCurveTo(x + h * 0.55, y - h * 0.3, x, y); ctx.quadraticCurveTo(x - h * 0.55, y - h * 0.3, x, y - h); ctx.fill();
  ctx.fillStyle = inner;
  ctx.beginPath(); ctx.moveTo(x, y - h * 0.55); ctx.quadraticCurveTo(x + h * 0.25, y - h * 0.15, x, y); ctx.quadraticCurveTo(x - h * 0.25, y - h * 0.15, x, y - h * 0.55); ctx.fill();
}
function fxBolt(ctx, x1, y1, x2, y2, segs, jit, col, wd) {
  ctx.strokeStyle = col; ctx.lineWidth = wd;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) { const f = i / segs; ctx.lineTo(x1 + (x2 - x1) * f + rand(-jit, jit), y1 + (y2 - y1) * f + rand(-jit, jit)); }
  ctx.lineTo(x2, y2); ctx.stroke();
}

// 整隻燒（工單08b 的款1；工單10 變成火 2 級，k 越大火越旺）
function fxFireBody(ctx, b, t, seed, k) {
  const H = b.bottom - b.top, W = b.w;
  // 身上一層橘紅火光
  const g = ctx.createRadialGradient(b.x, b.top + H * 0.6, 2, b.x, b.top + H * 0.55, H * 0.75);
  g.addColorStop(0, 'rgba(255,150,40,.42)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(b.x, b.top + H * 0.55, W * 0.75, H * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  // 一排一排的火苗從腳到頭蓋滿全身，每根一直往上竄
  const cols = Math.max(4, Math.round(W / 7));
  for (let i = 0; i < cols; i++) {
    const fx0 = (i + 0.5) / cols;
    const xx = b.x - W * 0.5 + fx0 * W + Math.sin(t * 7 + i * 1.7 + seed) * 1.5;
    const bodyH = H * (0.55 + 0.35 * Math.sin(fx0 * Math.PI)); // 中間高、兩邊低（跟著身體）
    for (let j = 0; j < 2; j++) {
      const f = (t * 1.8 + i * 0.37 + j * 0.5 + seed) % 1; // 往上竄：從身上冒出來、越往上越小
      const base = b.bottom - bodyH * (0.15 + 0.85 * f) + 4;
      const hgt = (10 + (i % 3) * 3) * k * (1 - f * 0.6) * (0.85 + 0.15 * Math.sin(t * 20 + i));
      ctx.globalAlpha = 0.95 - f * 0.55;
      fxFlame(ctx, xx, base, hgt, f < 0.5 ? '#ff6a1f' : '#ff9a3c', '#ffe08a');
    }
  }
  // 頭頂的大火舌
  ctx.globalAlpha = 0.9;
  fxFlame(ctx, b.x + Math.sin(t * 9 + seed) * 2, b.top + 6, (15 + Math.sin(t * 17 + seed) * 3) * k, '#ff5a14', '#ffd27a');
  // 火星往上飄
  for (let i = 0; i < 6; i++) {
    const f = (t * 0.9 + i / 6 + seed) % 1;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = i % 2 ? '#ffd34d' : '#ff7a2e';
    ctx.fillRect(b.x + Math.sin(i * 2.1 + seed * 5 + f * 4) * W * 0.55, b.top + H * 0.3 - f * H * 0.9, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;
}

// 畫在怪「後面」的（地上的毒液、詛咒的黑氣）
function fxStatusBack(ctx, kind, v, b, t, seed, lv = 0) {
  if (lv) { fxLvBack(ctx, kind, lv, b, t, seed); return; } // 工單10：分級特效
  const H = b.bottom - b.top;
  if (kind === 'curse') {
    ctx.save();
    const a = 0.55 + 0.15 * Math.sin(t * 5 + seed);
    if (v === 1) { // 纏繞的紫黑氣
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const ph = t * 2.2 + i * 2.1 + seed;
        ctx.strokeStyle = i % 2 ? `rgba(40,0,60,${a})` : `rgba(192,107,255,${a})`;
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const f = k / 12, yy = b.bottom - f * H * 0.95;
          const xx = b.x + Math.sin(ph + f * 6) * b.w * 0.48;
          k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
        }
        ctx.stroke();
      }
    } else { // 一團紫黑光暈
      const g = ctx.createRadialGradient(b.x, b.top + H * 0.55, 2, b.x, b.top + H * 0.55, H * 0.75);
      g.addColorStop(0, `rgba(120,30,170,${a})`); g.addColorStop(0.6, `rgba(50,0,70,${a * 0.6})`); g.addColorStop(1, 'rgba(20,0,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.top + H * 0.55, H * 0.75, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'fire' && v === 2) { // 腳下一圈火光
    const g = ctx.createRadialGradient(b.x, b.bottom, 1, b.x, b.bottom, b.w * 0.8);
    g.addColorStop(0, 'rgba(255,140,40,.55)'); g.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(b.x, b.bottom - 2, b.w * 0.8, b.w * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  }
}
// 畫在怪「前面」的
function fxStatusFront(ctx, kind, v, b, t, seed, extra = {}) {
  if (extra.lv) { ctx.save(); fxLvFront(ctx, kind, extra.lv, b, t, seed, extra); ctx.restore(); return; } // 工單10：分級特效
  const H = b.bottom - b.top, W = b.w;
  ctx.save();
  if (kind === 'poison') {
    ctx.fillStyle = ELEMS.poison.color;
    const n = v === 1 ? 5 : 3;
    for (let i = 0; i < n; i++) { // 毒泡泡往上冒
      const f = (t * (v === 1 ? 1.1 : 0.8) + i / n + seed) % 1;
      ctx.globalAlpha = (1 - f) * 0.95;
      const r = v === 1 ? 2 + (i % 3) : 1.8 + (i % 2);
      const xx = b.x + Math.sin(i * 2.3 + seed * 5) * W * 0.35, yy = b.top + H * 0.75 - f * H * 0.9;
      ctx.beginPath(); ctx.arc(xx, yy, r, 0, Math.PI * 2);
      if (v === 1) { ctx.strokeStyle = '#c8ffb0'; ctx.lineWidth = 1; ctx.fill(); ctx.stroke(); } else ctx.fill();
    }
    if (v === 2) { // 身上往下滴
      for (let i = 0; i < 3; i++) {
        const f = (t * 1.4 + i * 0.33 + seed) % 1;
        ctx.globalAlpha = 1 - f * 0.6;
        const xx = b.x + (i - 1) * W * 0.25;
        ctx.beginPath(); ctx.ellipse(xx, b.top + H * 0.45 + f * H * 0.5, 2, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.28; // 綠色毒霧
      ctx.beginPath(); ctx.ellipse(b.x, b.top + H * 0.6, W * 0.55, H * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'curse') {
    const fy = b.top - 12 + Math.sin(t * 3 + seed) * 3;
    if (v === 1) fxSkull(ctx, b.x, fy, 6.5, '#d8a6ff', '#2a0a3a');
    else {
      ctx.shadowColor = '#c06bff'; ctx.shadowBlur = 8;
      fxSkull(ctx, b.x, fy, 7, '#efe0ff', Math.sin(t * 8) > 0 ? '#ff4dff' : '#7a1fb0');
      ctx.shadowBlur = 0;
    }
  } else if (kind === 'fire') {
    if (v === 1) { // 工單08b：整隻怪身上都冒火、火苗往上竄、飄火星
      fxFireBody(ctx, b, t, seed, 1);
    } else { // 火星往上飄
      for (let i = 0; i < 7; i++) {
        const f = (t * 1.3 + i / 7 + seed) % 1;
        ctx.globalAlpha = 1 - f;
        ctx.fillStyle = i % 2 ? '#ffd34d' : '#ff6a1f';
        ctx.fillRect(b.x + Math.sin(i * 2.7 + seed * 3 + f * 3) * W * 0.4, b.bottom - f * H * 1.1, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
      fxFlame(ctx, b.x - W * 0.15, b.bottom - 2, 9 + Math.sin(t * 20) * 2, 'rgba(255,122,46,.8)', 'rgba(255,224,138,.9)');
    }
  } else if (kind === 'ice') {
    if (extra.frozen) { fxFrozen(ctx, FX.FREEZE_STYLE, b, t, seed); ctx.restore(); return; } // 冰住：本體看得到，只蓋一層霜＋腳下冰柱＋寒氣
    if (v === 1) { // 冰晶
      ctx.fillStyle = 'rgba(220,250,255,.9)'; ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const xx = b.x + Math.sin(i * 2.4 + seed * 4) * W * 0.33, yy = b.top + H * (0.3 + 0.17 * i);
        const r = 3 + (i % 2) * 1.5;
        ctx.beginPath(); ctx.moveTo(xx, yy - r * 1.6); ctx.lineTo(xx + r, yy); ctx.lineTo(xx, yy + r * 1.2); ctx.lineTo(xx - r, yy); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else { // 雪花
      ctx.strokeStyle = '#e6fbff'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const f = (t * 0.6 + i / 3 + seed) % 1;
        const xx = b.x + Math.sin(i * 2 + seed * 3) * W * 0.45, yy = b.top + f * H, r = 3.5;
        ctx.globalAlpha = Math.sin(f * Math.PI);
        for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(xx - Math.cos(a) * r, yy - Math.sin(a) * r); ctx.lineTo(xx + Math.cos(a) * r, yy + Math.sin(a) * r); ctx.stroke(); }
      }
    }
  } else if (kind === 'bolt') {
    const on = Math.sin(t * 40 + seed * 11) > -0.3;
    if (v === 1 && on) { // 身上閃電紋
      for (let i = 0; i < 2; i++) {
        const x1 = b.x + rand(-W * 0.4, W * 0.4), y1 = b.top + H * rand(0.1, 0.4);
        fxBolt(ctx, x1, y1, x1 + rand(-W * 0.3, W * 0.3), y1 + H * 0.45, 4, 4, '#fffbe0', 1.6);
        fxBolt(ctx, x1, y1, x1 + rand(-W * 0.3, W * 0.3), y1 + H * 0.4, 3, 5, 'rgba(255,233,77,.7)', 3);
      }
    } else if (v === 2) { // 一圈火花轉
      ctx.fillStyle = '#ffe94d';
      for (let i = 0; i < 6; i++) {
        const a = t * 7 + i * Math.PI / 3 + seed;
        ctx.fillRect(b.x + Math.cos(a) * W * 0.55 - 1.5, b.top + H * 0.55 + Math.sin(a) * H * 0.25 - 1.5, 3, 3);
      }
      if (on) { ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff6a0'; ctx.beginPath(); ctx.ellipse(b.x, b.top + H * 0.55, W * 0.45, H * 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  ctx.restore();
}
// 冰凍（工單08b）：怪物本體看得到，身上一層淡藍白的霜（art.js 疊的），腳下長冰柱把牠凍住，身上冒寒氣
// 款 1：腳下幾根尖冰柱往上長＋白色寒氣往上飄
// 款 2：腳下一圈冰晶堆（有稜有角）＋身上一閃一閃的霜花＋頭上冒冷煙
function fxIcicle(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y - h, 0, y);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(140,210,255,.85)');
  ctx.fillStyle = g; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * 0.12, y - h); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,170,230,.6)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - w * 0.1, y - h * 0.8); ctx.stroke();
}
// 一團寒氣：中間白、邊緣淡掉
function fxPuff(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(245,252,255,.75)'); g.addColorStop(1, 'rgba(225,245,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function fxFrozen(ctx, v, b, t, seed, lv = 1) {
  const H = b.bottom - b.top, W = b.w;
  if (v === 2) {
    // 腳下的冰晶堆（工單10：2 級起冰柱更多更大）
    const n = lv >= 2 ? 9 : 7, big = lv >= 2 ? 1.4 : 1, span = lv >= 2 ? 1.4 : 1.2;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), xx = b.x - W * span / 2 + f * W * span;
      const hh = H * (0.22 + 0.2 * Math.abs(Math.sin(i * 2.3 + seed))) * (1 - Math.abs(f - 0.5) * 0.8) * big;
      const ww = W * 0.26 * (lv >= 2 ? 1.15 : 1);
      ctx.save(); ctx.translate(xx, b.bottom + 2); ctx.rotate((f - 0.5) * 0.7);
      fxIcicle(ctx, 0, 0, ww, hh);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(220,245,255,.75)';
    ctx.beginPath(); ctx.ellipse(b.x, b.bottom, W * 0.7, 5, 0, 0, Math.PI * 2); ctx.fill();
    // 霜花一閃一閃
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const a = Math.max(0, Math.sin(t * 3 + i * 1.7 + seed * 3));
      if (a <= 0.05) continue;
      ctx.globalAlpha = a;
      const xx = b.x + Math.sin(i * 2.4 + seed * 4) * W * 0.35, yy = b.top + H * (0.2 + 0.18 * i), r = 3.5;
      for (let k = 0; k < 4; k++) { const an = (k * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(xx - Math.cos(an) * r, yy - Math.sin(an) * r); ctx.lineTo(xx + Math.cos(an) * r, yy + Math.sin(an) * r); ctx.stroke(); }
    }
    // 頭上冷煙
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.6 + i / 3 + seed) % 1;
      ctx.globalAlpha = (1 - f) * 0.5;
      fxPuff(ctx, b.x + Math.sin(f * 5 + i) * 5, b.top + 4 - f * 16, 2.5 + f * 5);
    }
    // 3 級：冰柱一陣一陣炸裂、噴冰屑（每隻怪大約 1.3 秒一次）
    if (lv >= 3) {
      const ph = fxFrac(t / 1.3 + seed * 0.29);
      if (ph < 0.45) {
        const q = ph / 0.45;
        ctx.globalAlpha = (1 - q) * 0.3; // 炸開那一下的淡白光（淡一點，不蓋住旁邊的怪）
        fxPuff(ctx, b.x, b.bottom - H * 0.05, W * (0.3 + q * 0.4));
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI * (0.1 + 0.8 * fxFrac(i * 0.381 + seed)), sp = W * (0.6 + fxFrac(i * 0.57 + seed) * 0.9);
          const xx = b.x + Math.cos(a) * sp * q, yy = b.bottom - 3 + Math.sin(a) * sp * q + 40 * q * q;
          ctx.globalAlpha = 1 - q;
          ctx.fillStyle = i % 3 ? '#e6fbff' : '#8fe3ff';
          ctx.beginPath(); ctx.moveTo(xx, yy - 3.5); ctx.lineTo(xx + 2.2, yy); ctx.lineTo(xx, yy + 3.5); ctx.lineTo(xx - 2.2, yy); ctx.closePath(); ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
    return;
  }
  // 款 1：腳下幾根尖冰柱往上長（把腳凍住）
  const spikes = [[-0.42, 0.42, 0.2], [-0.18, 0.6, 0.24], [0.08, 0.5, 0.22], [0.32, 0.66, 0.26], [0.5, 0.36, 0.18]];
  for (const [ox, hk, wk] of spikes) fxIcicle(ctx, b.x + ox * W, b.bottom + 2, W * wk, H * hk * 0.55);
  ctx.fillStyle = 'rgba(225,247,255,.8)';
  ctx.beginPath(); ctx.ellipse(b.x, b.bottom + 1, W * 0.62, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  // 寒氣：白色霧一團一團從身上往上飄
  for (let i = 0; i < 5; i++) {
    const f = (t * 0.55 + i / 5 + seed) % 1;
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.5;
    fxPuff(ctx, b.x + Math.sin(i * 2.2 + seed * 3) * W * 0.5 + f * 5, b.bottom - H * 0.15 - f * H * 0.7, 2 + f * 4);
  }
  ctx.globalAlpha = 1;
}

// 地上的毒液（一灘一灘，慢慢消失）
function fxDrawPuddles(ctx, list, v, lv = 1) {
  const k = lv >= 2 ? 1.45 : 1; // 工單10：毒 2 級起毒液更大
  for (const q of list) {
    const p = k === 1 ? q : { x: q.x, y: q.y, t: q.t, r: q.r * k };
    const a = Math.min(1, p.t / 0.8) * 0.5;
    ctx.fillStyle = v === 2 ? `rgba(90,200,60,${a})` : `rgba(125,255,90,${a})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    if (v === 1) { ctx.fillStyle = `rgba(220,255,200,${a * 0.6})`; ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.3, p.y - 1, p.r * 0.25, p.r * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}
// 跳來跳去的電弧：白芯＋黃光，看得清楚
// 工單10：lv 1 細、2 粗一點亮一點、3 粗雷閃＋剛跳的時候整條閃一下（age：0 剛跳 → 1 快消失）
// 工單69 六.3：彎的閃電：沿著一條往旁邊鼓起的弧線走，再加小抖動（bend＝鼓起多少，跟長度比；正負＝往哪邊彎）
function fxBoltCurve(ctx, x1, y1, x2, y2, segs, jit, col, wd, bend) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, cx = (x1 + x2) / 2 + nx * L * bend, cy = (y1 + y2) / 2 + ny * L * bend;
  ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) { const f = i / segs, g = 1 - f, x = g * g * x1 + 2 * g * f * cx + f * f * x2, y = g * g * y1 + 2 * g * f * cy + f * f * y2; ctx.lineTo(x + rand(-jit, jit), y + rand(-jit, jit)); }
  ctx.lineTo(x2, y2); ctx.stroke();
}
function fxDrawArc(ctx, x1, y1, x2, y2, a, col, lv = 0, age = 1, bend = 0) {
  if (bend) { // 工單69 六.3：雷的連鎖電弧＝彎曲閃電線（白芯＋黃外）
    ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round';
    const glow = [5, 4, 6, 8][lv], segs = Math.max(6, Math.round(Math.hypot(x2 - x1, y2 - y1) / 10));
    ctx.globalAlpha = a * 0.35; fxBoltCurve(ctx, x1, y1, x2, y2, segs, 4, col, glow * 2.2, bend); ctx.globalAlpha = a;
    fxBoltCurve(ctx, x1, y1, x2, y2, segs, 4, col, glow, bend);
    fxBoltCurve(ctx, x1, y1, x2, y2, segs, 2.5, '#ffffff', Math.max(1.4, glow * 0.38), bend);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x2, y2, 3.5 * a + 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore(); return;
  }
  ctx.save();
  ctx.globalAlpha = a;
  const glow = [5, 3.5, 5.5, 8][lv], core = [2, 1.4, 2.4, 3.4][lv];
  if (lv >= 3 && age < 0.35) { // 整條閃一下：一條很寬的淡白光
    ctx.globalAlpha = a * (1 - age / 0.35) * 0.55;
    ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = a;
  }
  if (lv >= 2) { ctx.globalAlpha = a * 0.3; fxBolt(ctx, x1, y1, x2, y2, 6, 7, col, glow * 2.2); ctx.globalAlpha = a; } // 外面一層淡光（不用 shadowBlur）
  fxBolt(ctx, x1, y1, x2, y2, 6, 7, col, glow);
  fxBolt(ctx, x1, y1, x2, y2, 6, 5, '#ffffff', core);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x2, y2, (3.5 + (lv >= 3 ? 2 : 0)) * a + 1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* ---------------- 工單10：屬性特效分 3 級（屬性越強，打在怪身上的特效越大） ----------------
 * 火：1 小火苗 → 2 整隻燒、火更旺 → 3 身後大火柱，偶爾爆燃
 * 冰：1 一層霜（冰凍款 2）→ 2 冰柱更多更大 → 3 冰住時冰柱炸裂、噴冰屑
 * 雷：1 細電弧 → 2 電弧更粗更亮 → 3 粗雷閃，跳的時候整條閃一下
 * 毒：1 小泡泡＋地上毒液 → 2 毒液更大 → 3 綠色毒霧往外擴散
 * 詛咒：1 小骷髏＋紫黑氣 → 2 骷髏變大 → 3 紫火翻滾，骷髏會張嘴
 * 大的東西（火柱、毒霧、紫火）都畫在怪「後面」而且半透明，不會把怪蓋住
 */
function fxFrac(x) { return x - Math.floor(x); }
// 這隻怪身上的某種屬性要畫第幾級；怪很多時，大部分的怪 3 級降成 2 級（減量、不卡）
function fxLv(kind, seed) {
  if (FX.LV_OFF) return 0;
  let lv = FX.ELEM_LV[kind] || 1;
  if (lv >= 2 && typeof ELEM_FX_LV !== 'undefined' && FX.busyN > ELEM_FX_LV.busy) {
    const keep = fxFrac(seed * 7.31) <= ELEM_FX_LV.busyKeep;
    if (FX.busyN > ELEM_FX_LV.busy2) lv = keep ? Math.min(lv, 2) : 1; // 非常多：留下來的也最多 2 級，其他 1 級
    else if (!keep) lv = Math.min(lv, 2);
  }
  return lv;
}
function fxLvBack(ctx, kind, lv, b, t, seed) {
  const H = b.bottom - b.top, W = b.w;
  ctx.save();
  if (kind === 'fire' && lv >= 2) {
    // 腳下火光
    const g = ctx.createRadialGradient(b.x, b.bottom, 1, b.x, b.bottom, W * (lv >= 3 ? 1.1 : 0.8));
    g.addColorStop(0, 'rgba(255,140,40,.5)'); g.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(b.x, b.bottom - 2, W * (lv >= 3 ? 1.1 : 0.8), W * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    if (lv >= 3) {
      // 身後一根大火柱（半透明，往上竄）
      const top = b.top - H * (0.75 + 0.12 * Math.sin(t * 6 + seed)), cw = W * 0.75;
      const cg = ctx.createLinearGradient(0, b.bottom, 0, top);
      cg.addColorStop(0, 'rgba(255,120,30,.62)'); cg.addColorStop(0.45, 'rgba(255,170,60,.42)'); cg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(b.x - cw / 2, b.bottom);
      for (let k = 0; k <= 6; k++) { const f = k / 6; ctx.lineTo(b.x - cw / 2 * (1 - f * 0.7) + Math.sin(t * 9 + f * 5 + seed) * 3, b.bottom - (b.bottom - top) * f); }
      for (let k = 6; k >= 0; k--) { const f = k / 6; ctx.lineTo(b.x + cw / 2 * (1 - f * 0.7) + Math.sin(t * 8 + f * 6 + seed * 2) * 3, b.bottom - (b.bottom - top) * f); }
      ctx.closePath(); ctx.fill();
      // 偶爾爆燃：一團橘光往外一鼓（每隻怪大約 2.4 秒一次）
      const ph = fxFrac(t / 2.4 + seed * 0.37);
      if (ph < 0.22) {
        const q = ph / 0.22, r = W * (0.5 + q * 1.1);
        const bg = ctx.createRadialGradient(b.x, b.top + H * 0.5, 0, b.x, b.top + H * 0.5, r);
        bg.addColorStop(0, `rgba(255,220,120,${0.55 * (1 - q)})`); bg.addColorStop(0.6, `rgba(255,120,30,${0.4 * (1 - q)})`); bg.addColorStop(1, 'rgba(255,80,0,0)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, b.top + H * 0.5, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (kind === 'curse') {
    const a = 0.55 + 0.15 * Math.sin(t * 5 + seed);
    // 纏繞的紫黑氣（2 級起多一條、粗一點）
    ctx.lineWidth = lv >= 2 ? 3.6 : 3; ctx.lineCap = 'round';
    const n = lv >= 2 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const ph = t * 2.2 + i * 2.1 + seed;
      ctx.strokeStyle = i % 2 ? `rgba(40,0,60,${a})` : `rgba(192,107,255,${a})`;
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const f = k / 12, yy = b.bottom - f * H * 0.95;
        const xx = b.x + Math.sin(ph + f * 6) * W * 0.48;
        k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      }
      ctx.stroke();
    }
    if (lv >= 3) { // 紫火翻滾（在身後，半透明）
      for (let i = 0; i < 7; i++) {
        const f = fxFrac(t * 1.3 + i / 7 + seed);
        const xx = b.x + Math.sin(i * 2.6 + seed * 3 + f * 2) * W * 0.55;
        ctx.globalAlpha = Math.sin(f * Math.PI) * 0.75;
        fxFlame(ctx, xx, b.bottom - f * H * 0.55, 14 + (i % 3) * 4, i % 2 ? 'rgba(170,70,255,.8)' : 'rgba(90,10,140,.8)', 'rgba(235,190,255,.85)');
      }
      ctx.globalAlpha = 1;
    }
  } else if (kind === 'poison' && lv >= 3) {
    // 綠色毒霧往外擴散（一圈一圈，半透明，在身後）
    for (let i = 0; i < 2; i++) {
      const q = fxFrac(t * 0.55 + i * 0.5 + seed);
      const r = W * (0.4 + q * 1.3);
      const g = ctx.createRadialGradient(b.x, b.bottom - H * 0.3, r * 0.2, b.x, b.bottom - H * 0.3, r);
      g.addColorStop(0, `rgba(125,255,90,${0.26 * (1 - q)})`); g.addColorStop(1, 'rgba(90,200,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(b.x, b.bottom - H * 0.3, r, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'bolt' && lv >= 2) {
    const on = Math.sin(t * 40 + seed * 11) > -0.3;
    if (on) { // 身上一層電光
      const g = ctx.createRadialGradient(b.x, b.top + H * 0.55, 1, b.x, b.top + H * 0.55, H * 0.7);
      g.addColorStop(0, `rgba(255,246,160,${lv >= 3 ? 0.4 : 0.25})`); g.addColorStop(1, 'rgba(255,233,77,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.top + H * 0.55, H * 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
// 骷髏（工單10：會張嘴；open 0～1）
function fxSkullMouth(ctx, x, y, r, col, eyes, open) {
  const jaw = r * 0.38 * open;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.95, Math.PI * 0.05); ctx.lineTo(x + r * 0.62, y + r * 0.6); ctx.lineTo(x - r * 0.62, y + r * 0.6); ctx.closePath(); ctx.fill();
  // 下巴往下開
  ctx.beginPath(); ctx.moveTo(x - r * 0.55, y + r * 0.6 + jaw); ctx.lineTo(x + r * 0.55, y + r * 0.6 + jaw); ctx.lineTo(x + r * 0.45, y + r * 0.95 + jaw); ctx.lineTo(x - r * 0.45, y + r * 0.95 + jaw); ctx.closePath(); ctx.fill();
  if (jaw > 0.5) { ctx.fillStyle = '#1a0026'; ctx.fillRect(x - r * 0.5, y + r * 0.6, r, jaw); }
  ctx.fillStyle = eyes;
  ctx.beginPath(); ctx.arc(x - r * 0.38, y + r * 0.05, r * 0.27, 0, Math.PI * 2); ctx.arc(x + r * 0.38, y + r * 0.05, r * 0.27, 0, Math.PI * 2); ctx.fill();
}
function fxLvFront(ctx, kind, lv, b, t, seed, extra) {
  const H = b.bottom - b.top, W = b.w;
  if (kind === 'fire') {
    if (lv === 1) { // 小火苗：腳邊兩三根小火＋幾顆火星
      for (let i = 0; i < 3; i++) {
        const xx = b.x + (i - 1) * W * 0.28 + Math.sin(t * 6 + i + seed) * 1.5;
        ctx.globalAlpha = 0.9;
        fxFlame(ctx, xx, b.bottom - 1 - (i === 1 ? H * 0.25 : 0), (7 + (i % 2) * 2) * (0.85 + 0.15 * Math.sin(t * 18 + i)), '#ff6a1f', '#ffe08a');
      }
      for (let i = 0; i < 4; i++) {
        const f = fxFrac(t * 1.2 + i / 4 + seed);
        ctx.globalAlpha = 1 - f; ctx.fillStyle = i % 2 ? '#ffd34d' : '#ff7a2e';
        ctx.fillRect(b.x + Math.sin(i * 2.7 + seed * 3 + f * 3) * W * 0.4, b.bottom - H * 0.2 - f * H * 0.8, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
    } else fxFireBody(ctx, b, t, seed, lv >= 3 ? 1.3 : 1.1);
  } else if (kind === 'ice') {
    if (extra.frozen) { fxFrozen(ctx, FX.FREEZE_STYLE, b, t, seed, lv); return; }
    // 變慢：身上冰晶（級數越高越多）＋2 級起飄雪花
    ctx.fillStyle = 'rgba(220,250,255,.9)'; ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 1;
    const n = 2 + lv;
    for (let i = 0; i < n; i++) {
      const xx = b.x + Math.sin(i * 2.4 + seed * 4) * W * 0.36, yy = b.top + H * (0.25 + (0.6 / n) * i);
      const r = (2.6 + (i % 2) * 1.4) * (1 + (lv - 1) * 0.15);
      ctx.beginPath(); ctx.moveTo(xx, yy - r * 1.6); ctx.lineTo(xx + r, yy); ctx.lineTo(xx, yy + r * 1.2); ctx.lineTo(xx - r, yy); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (lv >= 2) {
      ctx.strokeStyle = '#e6fbff'; ctx.lineWidth = 1.2;
      for (let i = 0; i < lv; i++) {
        const f = fxFrac(t * 0.6 + i / lv + seed);
        const xx = b.x + Math.sin(i * 2 + seed * 3) * W * 0.5, yy = b.top + f * H, r = 3.2;
        ctx.globalAlpha = Math.sin(f * Math.PI);
        for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(xx - Math.cos(a) * r, yy - Math.sin(a) * r); ctx.lineTo(xx + Math.cos(a) * r, yy + Math.sin(a) * r); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
  } else if (kind === 'poison') {
    // 毒泡泡往上冒（級數越高越多、越大）
    ctx.fillStyle = ELEMS.poison.color; ctx.strokeStyle = '#c8ffb0'; ctx.lineWidth = 1;
    const n = 3 + lv;
    for (let i = 0; i < n; i++) {
      const f = fxFrac(t * 1.1 + i / n + seed);
      ctx.globalAlpha = (1 - f) * 0.95;
      const r = (1.8 + (i % 3)) * (1 + (lv - 1) * 0.2);
      const xx = b.x + Math.sin(i * 2.3 + seed * 5) * W * 0.38, yy = b.top + H * 0.75 - f * H * 0.9;
      ctx.beginPath(); ctx.arc(xx, yy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (kind === 'curse') {
    const r = lv === 1 ? 6.5 : 9;
    const fy = b.top - (lv === 1 ? 12 : 15) + Math.sin(t * 3 + seed) * 3;
    if (lv >= 3) {
      ctx.globalAlpha = 0.28; ctx.fillStyle = '#c06bff'; ctx.beginPath(); ctx.arc(b.x, fy + r * 0.3, r * 1.2, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; // 紫光（不用 shadowBlur，iPhone 比較不卡）
      const open = Math.max(0, Math.sin(t * 4 + seed)); // 一張一合
      fxSkullMouth(ctx, b.x, fy, r, '#efe0ff', open > 0.5 ? '#ff4dff' : '#7a1fb0', open);
    } else fxSkull(ctx, b.x, fy, r, lv >= 2 ? '#e6c8ff' : '#d8a6ff', '#2a0a3a');
  } else if (kind === 'bolt') {
    const on = Math.sin(t * 40 + seed * 11) > -0.3;
    if (!on) return;
    const wd = [0, 1.2, 2, 2.8][lv], glow = [0, 2.4, 4, 6][lv];
    const n = lv >= 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x1 = b.x + rand(-W * 0.4, W * 0.4), y1 = b.top + H * rand(0.1, 0.4);
      const x2 = x1 + rand(-W * 0.3, W * 0.3);
      if (lv >= 3) fxBolt(ctx, x1, y1, x2, y1 + H * 0.45, 3, 5, 'rgba(255,246,160,.3)', glow * 2.2); // 外面一層淡光
      fxBolt(ctx, x1, y1, x2, y1 + H * 0.45, 3, 5, lv >= 2 ? 'rgba(255,233,77,.85)' : 'rgba(255,233,77,.6)', glow);
      fxBolt(ctx, x1, y1, x1 + rand(-W * 0.3, W * 0.3), y1 + H * 0.45, 4, 4, '#fffbe0', wd);
    }
  }
}


/* ---------------- 合成升階特效（工單09；工單10 加款3 柔光，遊戲裡用款3） ----------------
 * e = { x, y, w, h（道具在畫布上的位置大小）, tier（合成後是第幾階）, t（剩下幾秒）, max, style, seed }
 * 款1「光圈」：道具整個閃白，往外爆出一圈（階數越高圈越多越大）＋放射狀火花
 * 款2「光柱」：道具上面衝起一道光柱＋星形爆光＋往上飄的亮點
 * 階數越高越大；合到 5 階另外整個畫面亮一下（game.js 的 mergeFlash）
 */
const MERGE_FX = { time: [0, 0, 0.7, 0.85, 1.0, 1.3], size: [0, 0, 1, 1.25, 1.55, 2.0], rings: [0, 0, 1, 1, 2, 3], sparks: [0, 0, 10, 14, 20, 30] };
// 款3「柔光」（工單10）：沒有圓圈，一層淡淡半透明的光往外散開再慢慢淡掉；階數越高越大、停越久
const MERGE_FX3 = { time: [0, 0, 0.9, 1.1, 1.4, 1.9], size: [0, 0, 1, 1.3, 1.7, 2.3], alpha: 0.42, white: 0.6 };
function fxMergeColor(tier) { return (typeof TIER_COLORS !== 'undefined' && TIER_COLORS[tier - 1]) || '#ffffff'; }
function fxMergeTime(tier, style = 1) { const T = Math.min(5, tier); if (style === 4) return FXLIB.merge.time(T); return (style === 3 ? MERGE_FX3.time[T] : MERGE_FX.time[T]) || 0.7; }
// 顏色跟白色混（混越多越淡、越不飽和）
function fxSoftRGB(hex, w) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  return [Math.round(r + (255 - r) * w), Math.round(g + (255 - g) * w), Math.round(b + (255 - b) * w)];
}
function fxDrawMerge3(c, e) {
  const p = 1 - e.t / e.max, T = Math.min(5, e.tier), k = MERGE_FX3.size[T] || 1;
  const [r, g, b] = fxSoftRGB(fxMergeColor(T), MERGE_FX3.white);
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, R0 = Math.max(e.w, e.h) * 0.55;
  const grow = 1 - Math.pow(1 - p, 3);                 // 先快後慢地散開
  const a = Math.min(1, p / 0.12) * Math.pow(1 - p, 1.4) * MERGE_FX3.alpha; // 很快亮起來，再慢慢淡掉
  if (a <= 0.005) return;
  const R = R0 * (0.7 + grow * 1.5 * k);
  c.save();
  const gr = c.createRadialGradient(cx, cy, 0, cx, cy, R);
  gr.addColorStop(0, `rgba(255,255,250,${a})`);
  gr.addColorStop(0.35, `rgba(${r},${g},${b},${a * 0.75})`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.restore();
}
// 款4（工單20，pick5 合成 C）：工單24 搬進特效庫 fxlib/general/merge.js（數字、顏色都在那裡調）
const fxHash = FXLIB.merge.hash, fxHexPath = FXLIB.merge.hexPath;
function fxDrawMerge4(c, e) { FXLIB.merge.draw(c, e); }
function fxDrawMerge(c, e) {
  if (e.style === 4) { fxDrawMerge4(c, e); return; }
  if (e.style === 3) { fxDrawMerge3(c, e); return; }
  const p = 1 - e.t / e.max; // 0 → 1
  const T = Math.min(5, e.tier), k = MERGE_FX.size[T] || 1, col = fxMergeColor(T);
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, R = Math.max(e.w, e.h) * 0.5;
  c.save();
  c.globalCompositeOperation = 'lighter';
  // 道具閃白（前 30%）
  const fl = Math.max(0, 1 - p / 0.3);
  if (fl > 0) { c.globalAlpha = fl * 0.85; c.fillStyle = '#ffffff'; c.fillRect(e.x, e.y, e.w, e.h); }
  if ((e.style || 1) === 1) {
    // 光圈：一圈一圈往外推
    for (let i = 0; i < MERGE_FX.rings[T]; i++) {
      const q = Math.max(0, Math.min(1, (p - i * 0.12) / 0.75));
      if (q <= 0 || q >= 1) continue;
      const r = R * (0.6 + q * 1.6 * k);
      c.globalAlpha = (1 - q) * 0.95;
      c.strokeStyle = col; c.lineWidth = (6 - i * 1.5) * (1 - q) * k + 1;
      c.shadowColor = col; c.shadowBlur = 14 * k;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    }
    c.shadowBlur = 0;
    // 放射狀火花
    const n = MERGE_FX.sparks[T];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (e.seed || 0);
      const d0 = R * (0.4 + p * 1.9 * k), d1 = d0 - 10 * k * (1 - p);
      c.globalAlpha = Math.max(0, 1 - p * 1.1);
      c.strokeStyle = i % 2 ? '#ffffff' : col; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * d1, cy + Math.sin(a) * d1); c.lineTo(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0); c.stroke();
    }
  } else {
    // 光柱：從道具往上衝
    const up = Math.min(1, p / 0.35), fade = Math.max(0, 1 - Math.max(0, p - 0.35) / 0.65);
    const bw = e.w * (0.55 + 0.15 * k) * (1 - p * 0.4), top = cy - (e.h * 0.5 + 120 * k) * up;
    const g = c.createLinearGradient(0, cy, 0, top);
    g.addColorStop(0, col); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = 0.75 * fade; c.fillStyle = g;
    c.fillRect(cx - bw / 2, top, bw, cy - top);
    // 星形爆光
    const sr = R * (0.5 + 1.3 * k) * Math.sin(Math.min(1, p / 0.5) * Math.PI / 2);
    c.globalAlpha = 0.9 * fade; c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + p; const r = i % 2 ? sr * 0.28 : sr; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    c.closePath(); c.fill();
    c.globalAlpha = fade; c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(cx, cy, sr * 0.22, 0, Math.PI * 2); c.fill();
    // 往上飄的亮點
    const n = MERGE_FX.sparks[T];
    for (let i = 0; i < n; i++) {
      const rx = ((i * 37 + (e.seed || 0) * 50) % 100) / 100 - 0.5;
      const sp = 0.6 + ((i * 53) % 40) / 100;
      const yy = cy - p * sp * 90 * k - (i % 5) * 4, xx = cx + rx * e.w * 1.3 * k;
      c.globalAlpha = Math.max(0, 1 - p) * 0.9; c.fillStyle = i % 3 ? col : '#ffffff';
      c.beginPath(); c.arc(xx, yy, 2 + (i % 3), 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}

/* ---------------- 工單17：新小怪技能特效（全部程式畫，不用新圖） ---------------- */
function fxMonSkill(ctx, m, b, t) {
  const cx = b.x, cy = (b.top + b.bottom) / 2, rw = b.dw * 0.62, rh = b.dh * 0.62;
  // 石像護盾：一圈石色＋青光的泡泡，被打會亮一下；剛開時跳出來
  if (m.shieldHp > 0) {
    const pop = m.shieldPop > 0 ? 1 + m.shieldPop * 0.6 : 1; if (m.shieldPop > 0) m.shieldPop -= 1 / 60;
    const k = m.shieldHit > 0 ? 1 : 0.6; if (m.shieldHit > 0) m.shieldHit -= 1 / 60;
    ctx.save();
    const MS = FXLIB.mskill.P; ctx.fillStyle = `rgba(150,210,255,${MS.shieldA * k})`;
    ctx.beginPath(); ctx.ellipse(cx, cy, rw * pop, rh * pop, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = MS.shieldW; ctx.strokeStyle = `rgba(200,190,160,${0.85 * k})`; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(160,235,255,${0.9 * k})`;
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 20; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  // 守護光環（被詛咒石棺罩住）：腳下一圈金紫色的環
  if (m.drT > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, m.drT * 2) * 0.9;
    ctx.strokeStyle = '#c98bff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, b.bottom - 1, b.dw * 0.48, 5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.lineDashOffset = t * 12;
    ctx.beginPath(); ctx.ellipse(cx, b.bottom - 1, b.dw * 0.56, 7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // 雷紋胡狼衝刺：身後幾條藍白色速度線
  if (m.dashT > 0) {
    ctx.save(); ctx.strokeStyle = 'rgba(160,230,255,.85)'; ctx.lineWidth = FXLIB.mskill.P.dashW; ctx.lineCap = 'round';
    for (let i = 0; i < FXLIB.mskill.P.dashN; i++) {
      const yy = b.top + b.dh * (0.25 + i * 0.18), len = 14 + ((t * 60 + i * 7) % 12);
      const x0 = cx + b.dw * 0.42;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + len, yy); ctx.stroke();
    }
    ctx.restore();
  }
  // 放技能的瞬間：蟲巢紫光、沙暴沙圈、毒霧綠煙、回血綠光、光環擴散
  if (m.fxT > 0) {
    const MS = FXLIB.mskill.P, f = 1 - m.fxT / MS.ringT, col = { hatch: '216,107,255', sand: '226,190,120', fog: '90,220,120', heal: '110,255,140', aura: '200,140,255' }[m.fxKind] || '255,255,255';
    ctx.save(); ctx.strokeStyle = `rgba(${col},${0.9 * (1 - f)})`; ctx.lineWidth = MS.ringW;
    ctx.beginPath(); ctx.ellipse(cx, cy, rw * (0.7 + f * MS.ringK), rh * (0.7 + f * MS.ringK), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}
// 武器被沙暴罩住（一層沙＋沙粒）、被毒霧弄綠
function fxWeaponDebuff(ctx, p, t) {
  if (typeof G === 'undefined') return;
  const sand = G.sandT > 0 && G.sandUids && G.sandUids.has(p.it.uid);
  const fog = G.fogT > 0;
  if (!sand && !fog) return;
  const h = p.size, w = p.size * 0.95, top = p.fly ? p.y - h / 2 : p.y - h, x0 = p.x - w / 2;
  ctx.save();
  if (fog) {
    const a = Math.min(1, G.fogT * 2) * 0.38;
    ctx.fillStyle = `rgba(80,220,90,${a})`;
    ctx.beginPath(); ctx.ellipse(p.x, top + h / 2, w * 0.6, h * 0.58, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) { // 冒綠泡泡
      const ph = (t * 0.8 + i / 3 + p.it.uid * 0.13) % 1;
      ctx.fillStyle = `rgba(150,255,120,${0.7 * (1 - ph)})`;
      ctx.beginPath(); ctx.arc(x0 + w * (0.25 + i * 0.25), top + h * (0.9 - ph * 0.9), 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (sand) {
    const a = Math.min(1, G.sandT * 2);
    ctx.fillStyle = `rgba(214,170,96,${0.5 * a})`;
    ctx.beginPath(); ctx.ellipse(p.x, top + h * 0.55, w * 0.62, h * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(245,215,150,${0.95 * a})`;
    for (let i = 0; i < 14; i++) { // 沙粒橫著吹
      const ph = (t * 1.6 + i * 0.137) % 1, yy = top + h * ((i * 0.61) % 1);
      ctx.fillRect(x0 - 8 + (w + 16) * (1 - ph), yy, 2.4, 1.6);
    }
  }
  ctx.restore();
}
// 背包格子上的沙、毒霧（跟戰場上同一件武器對得上）
function fxPackDebuff(ctx, it, x, y, w, h, t) {
  if (typeof G === 'undefined' || ITEMS[it.id].kind !== 'atk') return;
  const sand = G.sandT > 0 && G.sandUids && G.sandUids.has(it.uid), fog = G.fogT > 0;
  if (!sand && !fog) return;
  ctx.save();
  if (fog) { ctx.fillStyle = `rgba(80,220,90,${Math.min(1, G.fogT * 2) * 0.3})`; ctx.fillRect(x, y, w, h); }
  if (sand) {
    const a = Math.min(1, G.sandT * 2);
    ctx.fillStyle = `rgba(214,170,96,${0.45 * a})`; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = `rgba(250,220,160,${0.9 * a})`;
    for (let i = 0; i < 10; i++) { const ph = (t * 1.3 + i * 0.173) % 1; ctx.fillRect(x + w * (1 - ph), y + h * ((i * 0.37) % 1), 2, 1.5); }
  }
  ctx.restore();
}

/* ---------------- 工單17：進度條 C 款「沙漏能量條」（照 progress.html，右邊讓開 2倍 按鈕） ---------------- */
function fxRR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function fxBossHead(g, x, y, r, done, fill) { // 王頭：小小的法老頭巾（程式畫）
  g.save(); g.translate(x, y);
  g.fillStyle = done ? '#6b5a2a' : fill || '#f2c14e';
  g.beginPath(); g.moveTo(-r, r * 0.9); g.lineTo(-r * 0.75, -r * 0.5); g.quadraticCurveTo(0, -r * 1.35, r * 0.75, -r * 0.5); g.lineTo(r, r * 0.9); g.closePath(); g.fill();
  g.fillStyle = done ? '#2a2530' : '#1a3a8a'; g.fillRect(-r * 0.55, -r * 0.25, r * 1.1, r * 0.2); g.fillRect(-r * 0.55, r * 0.2, r * 1.1, r * 0.2);
  g.fillStyle = done ? '#3a3340' : '#d9a066'; g.beginPath(); g.ellipse(0, r * 0.15, r * 0.42, r * 0.55, 0, 0, Math.PI * 2); g.fill();
  if (done) { g.strokeStyle = '#7dffb0'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 0.5, 0); g.lineTo(-r * 0.1, r * 0.4); g.lineTo(r * 0.6, -r * 0.4); g.stroke(); }
  g.restore();
}
function fxLockIcon(g, x, y, s, open) { // 無盡冥界：主線打完就開鎖
  g.save(); g.translate(x, y);
  g.fillStyle = '#2a1640'; g.strokeStyle = '#8a5cff'; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill(); g.stroke();
  g.strokeStyle = '#cdb6ff'; g.lineWidth = 2; g.beginPath(); g.arc(open ? -s * 0.3 : 0, -s * 0.15, s * 0.32, Math.PI, open ? -0.4 : 0); g.stroke();
  g.fillStyle = '#cdb6ff'; g.fillRect(-s * 0.42, -s * 0.15, s * 0.84, s * 0.6);
  g.restore();
}
// 工單72 §十：無盡自己的條：「第 N 波　最高第 M 波」＋每 5 波一個王頭（下一隻亮），不畫鎖頭
const ENDLESS_BAR = { heads: 6, gap: 23, r: 6.5, x0: 150 };
function endlessBestShown(wave) { return Math.max((typeof META !== 'undefined' && META && META.endlessBest) || 0, wave); }
function fxProgressEndless(g, wave) {
  const E = ENDLESS_BAR, B = CHAPTER_WAVES, y = 16, best = endlessBestShown(wave);
  const FT = typeof FONT_NUM !== 'undefined' ? FONT_NUM : '-apple-system, sans-serif';
  g.save();
  g.fillStyle = 'rgba(20,14,6,.72)'; fxRR(g, 4, y - 12, 292, 26, 9); g.fill();
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = `900 15px ${FT}`; g.fillStyle = "#ffe08a"; const t1 = `第 ${wave} 波`; g.fillText(t1, 12, y + 1);
  const w1 = g.measureText(t1).width;
  g.font = `700 11.5px ${FT}`; g.fillStyle = "rgba(255,240,210,.85)"; g.fillText(`最高第 ${best} 波`, 12 + w1 + 8, y + 1.5);
  // 王頭：從這一段的王開始排；打過的暗＋勾，下一隻亮金色帶光，後面的半透明
  const next = Math.ceil(wave / B) * B;
  let b0 = next - B; if (b0 <= CHAPTER_N * CHAPTER_WAVES) b0 = next;
  for (let i = 0; i < E.heads; i++) {
    const bw = b0 + i * B, x = E.x0 + 8 + i * E.gap, done = bw < wave, isNext = bw === next;
    g.globalAlpha = done || isNext ? 1 : 0.45;
    if (isNext) { const gl = g.createRadialGradient(x, y, 0, x, y, E.r * 2.2); gl.addColorStop(0, 'rgba(255,220,110,.75)'); gl.addColorStop(1, 'rgba(255,220,110,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, E.r * 2.2, 0, Math.PI * 2); g.fill(); }
    fxBossHead(g, x, y - 1, isNext ? E.r + 1 : E.r, done, isNext ? '#ffd76a' : '#c9a24a');
  }
  g.restore();
}
// 進度條只在波數變了才重畫（畫在一張小圖上，每一格直接貼，手機比較不卡）
let fxProgCache = null;
function fxProgressC(g, wave) {
  const open = !!(typeof META !== 'undefined' && META && META.mainClear), endless = wave > CHAPTER_N * CHAPTER_WAVES;
  const key = `${wave}|${open}|${endless ? endlessBestShown(wave) : ''}|${typeof document !== 'undefined' && document.fonts ? document.fonts.status : ''}`;
  if (!fxProgCache || fxProgCache.key !== key) {
    const cv = fxProgCache ? fxProgCache.cv : document.createElement('canvas');
    cv.width = 300 * 2; cv.height = 44 * 2;
    const c2 = cv.getContext('2d'); c2.setTransform(2, 0, 0, 2, 0, 0); c2.clearRect(0, 0, 300, 44);
    if (endless) fxProgressEndless(c2, wave); else fxProgressDraw(c2, wave);
    fxProgCache = { cv, key };
  }
  g.drawImage(fxProgCache.cv, 0, 0, 300, 44);
}
function fxProgressDraw(g, wave) {
  const N = CHAPTER_N * CHAPTER_WAVES, BOSS = CHAPTER_WAVES, endless = wave > N, w = Math.min(wave, N);
  const L = 18, R = 258, y = 16, h = 8, x = v => L + (R - L) * (v - 0.5) / N;
  g.save();
  g.fillStyle = 'rgba(20,14,6,.7)'; fxRR(g, L - 3, y - h / 2 - 3, R - L + 6, h + 6, 7); g.fill();
  const gr = g.createLinearGradient(L, 0, R, 0); gr.addColorStop(0, '#b8862a'); gr.addColorStop(1, '#ffe08a');
  g.fillStyle = gr; fxRR(g, L, y - h / 2, Math.max(h, (endless ? R : x(w)) - L), h, 4); g.fill();
  for (let b = BOSS; b <= N; b += BOSS) { g.fillStyle = b < wave ? '#ffe08a' : 'rgba(255,255,255,.35)'; g.fillRect(x(b) - 0.75, y - h / 2, 1.5, h); }
  for (let b = BOSS * 3; b <= N; b += BOSS * 3) fxBossHead(g, x(b), y - 1, 5.5, b < wave, '#ffd76a');
  if (!endless) { // 白色小箭頭：在條下面往上指
    g.fillStyle = '#fff'; g.beginPath(); const ax = x(w), ay = y + h / 2 + 1; g.moveTo(ax, ay); g.lineTo(ax - 5, ay + 7); g.lineTo(ax + 5, ay + 7); g.closePath(); g.fill();
  }
  // 工單69 五.4：往下 5、半徑 11→10，不再被頂欄金框切到
  fxLockIcon(g, R + 18, y + 5, 10, endless || (typeof META !== 'undefined' && META && META.mainClear));
  // 工單59 B2：條下面那行「地點 幾之幾 全部第 N 波」拿掉（頂欄已經有）
  g.restore();
}

/* ---------------- 工單69 六.2：機械蜘蛛雷射（選定 B 蓄能＋A 白芯光束） ----------------
 * 開火前砲口先蓄一下光（只是畫面，放在兩發之間的空檔，不拖慢攻速、不改傷害）→ 白芯光束（中間亮白、外層屬性色、輕微抖動）→ 命中處噴火花
 * 外層顏色看屬性：火橘紅、冰淡藍、毒綠、雷黃、詛咒紫、沒屬性科技青；雷屬性的光束改成抖動的閃電 */
const SPIDER_BEAM = { chargeT: 0.32, outer: { fire: '#ff5a2a', ice: '#8fdcff', poison: '#5dff6a', bolt: '#ffe94d', curse: '#c07bff', none: '#38e8ff' }, wOut: 9, wMid: 3.6, wCore: 1.8, jit: 1.2 };
const spiderGlowCache = new Map();
function spiderGlow(col) {
  let g = spiderGlowCache.get(col); if (g) return g;
  g = document.createElement('canvas'); g.width = g.height = 64;
  const x = g.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); spiderGlowCache.set(col, g); return g;
}
// 蓄能：u＝0（剛開始）→1（下一發就要射了）
function fxSpiderCharge(ctx, x, y, u, el, t) {
  const col = SPIDER_BEAM.outer[el] || SPIDER_BEAM.outer.none, R = 6 + 18 * u + Math.sin(t * 40) * 1.5;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.6 * u;
  ctx.drawImage(spiderGlow(col), x - R, y - R, R * 2, R * 2);
  // 幾點光往砲口吸進去
  ctx.fillStyle = col;
  for (let i = 0; i < 4; i++) { const ang = i * 1.57 + t * 3, d = (1 - ((t * 2.5 + i * 0.25) % 1)) * 16 * (0.4 + u); ctx.fillRect(x + Math.cos(ang) * d - 1, y + Math.sin(ang) * d - 1, 2, 2); }
  ctx.restore();
}
// 光束：a＝1 剛射 → 0 消失
function fxSpiderBeam(ctx, b, a, t) {
  const B = SPIDER_BEAM, el = b.el || 'none', col = B.outer[el] || B.outer.none, wk = Math.min(2.2, (b.w || 26) / 26), f = Math.min(1, a * 1.6);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const path = () => {
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
    if (el === 'bolt') { const n = 14; for (let i = 1; i < n; i++) { const u = i / n; ctx.lineTo(b.x1 + (b.x2 - b.x1) * u + rand(-3, 3), b.y1 + (b.y2 - b.y1) * u + rand(-6, 6)); } } // 雷：閃電抖動
    else { const j = Math.sin(t * 70) * B.jit; ctx.lineTo((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2 + j); } // 其他：輕微抖動
    ctx.lineTo(b.x2, b.y2);
  };
  path();
  ctx.globalAlpha = 0.28 * f; ctx.strokeStyle = col; ctx.lineWidth = B.wOut * wk; ctx.stroke();
  ctx.globalAlpha = 0.85 * f; ctx.lineWidth = B.wMid * wk; ctx.stroke();
  ctx.globalAlpha = f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = B.wCore * Math.max(1, wk * 0.8); ctx.stroke();
  // 砲口一點亮光
  const R = 7 * wk * f; ctx.globalAlpha = f; ctx.drawImage(spiderGlow(col), b.x1 - R, b.y1 - R, R * 2, R * 2);
  // 命中處火花
  for (const h of b.hits || []) {
    const r = 6 + 6 * (1 - a); ctx.globalAlpha = f; ctx.drawImage(spiderGlow(col), h.x - r, h.y - r, r * 2, r * 2);
    ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { const ang = h.s + i * 1.26, d0 = 3 + 10 * (1 - a), d1 = d0 + 5; ctx.beginPath(); ctx.moveTo(h.x + Math.cos(ang) * d0, h.y + Math.sin(ang) * d0); ctx.lineTo(h.x + Math.cos(ang) * d1, h.y + Math.sin(ang) * d1); ctx.stroke(); }
  }
  ctx.restore();
}
