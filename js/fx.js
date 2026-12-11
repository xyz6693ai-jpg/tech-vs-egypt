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

/* ---------------- 怪物走路／攻擊／受擊（預覽頁 C：彈跳＋輕微搖擺） ---------------- */
// 回傳：dx、dy 位移，rot 轉角，sx、sy 壓扁
function fxPose(m, t, style = FX.WALK) {
  const def = MONSTERS[m.type];
  const s = def.size, H = s * (typeof MONSTER_FIT !== 'undefined' && MONSTER_FIT[m.type] ? MONSTER_FIT[m.type].h : 2.4);
  const step = def.boss ? 3.6 : m.type === 'scarab' ? 9 : m.type === 'jackal' ? 6.5 : 4.4;
  let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1;
  const moving = !m.frozenT && !m.attacking && !m.waiting;
  const ph = t * step + (m.seed || 0) * 3;
  if (moving) {
    const up = Math.abs(Math.sin(ph)), amp = H * 0.07;
    if (style === 'A') { dy = -up * amp; sx = 1 + (1 - up) * 0.05; sy = 1 - (1 - up) * 0.06; }
    else if (style === 'B') rot = Math.sin(ph) * 0.11;
    else { dy = -up * amp * 0.7; rot = Math.sin(ph / 2) * 0.06; sx = 1 + (1 - up) * 0.03; sy = 1 - (1 - up) * 0.04; }
  } else if (!m.frozenT) { // 站著：輕輕呼吸
    sy = 1 + Math.sin(t * 3 + (m.seed || 0)) * 0.015;
  }
  // 攻擊：先往後縮、再往前（左）撞、彈回來
  if (m.lungeT > 0) {
    const k = 1 - m.lungeT / 0.4;
    dx += k < 0.25 ? (k / 0.25) * s * 0.35 : k < 0.45 ? s * 0.35 - ((k - 0.25) / 0.2) * s * 1.4 : -s * 1.05 * Math.pow(1 - (k - 0.45) / 0.55, 2);
    if (k > 0.25 && k < 0.6) rot -= 0.12;
  }
  // 受擊：抖一下
  if (m.shakeT > 0) { const a = m.shakeT / 0.18; dx += Math.sin(t * 90 + (m.seed || 0)) * 3.2 * a; }
  return { dx, dy, rot, sx, sy };
}

/* ---------------- 變沙：先把怪物圖拆成沙粒表（每種怪只算一次） ---------------- */
const grainCache = new Map();
function fxGrains(name, cols = 34) {
  if (grainCache.has(name)) return grainCache.get(name);
  const im = typeof artImg === 'function' ? artImg(name) : null;
  if (!im) return null;
  let out = null;
  try {
    const iw = im.naturalWidth, ih = im.naturalHeight;
    const w = cols, h = Math.max(4, Math.round(cols * ih / iw));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    out = { w, h, list: [] };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 110) continue;
      // 顏色往沙子的米黃色靠
      const r = d[i] * 0.45 + 214 * 0.55, gg = d[i + 1] * 0.45 + 178 * 0.55, b = d[i + 2] * 0.45 + 118 * 0.55;
      out.list.push({ fx: (x + 0.5) / w, fy: (y + 0.5) / h, c: `rgb(${r | 0},${gg | 0},${b | 0})`, vx: 10 + Math.random() * 30, vy: -Math.random() * 22, j: Math.random() });
    }
  } catch (e) { out = null; } // 讀不到像素（檔案不是同一個網站）就用舊的沙粒
  grainCache.set(name, out);
  return out;
}

// 一隻死掉的怪：從頭往下一層一層散成沙，沙被風吹一點、掉到地上
const CORPSE_T = 1.0;
function fxDrawCorpse(ctx, c) {
  const name = MONSTER_ART[c.type];
  const im = artImg(name), gr = fxGrains(name, MONSTERS[c.type].boss ? 48 : 30);
  if (!im || !gr) return false;
  const { x, top, bottom, dw, dh } = c;
  const e = CORPSE_T - c.t; // 死了幾秒
  const dissolve = Math.min(1, e / 0.55);
  if (dissolve < 1) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x - dw, top + dh * dissolve, dw * 2, dh * 2); ctx.clip();
    ctx.globalAlpha = 0.95; ctx.drawImage(im, x - dw / 2, top, dw, dh);
    ctx.restore();
  }
  const sz = Math.max(1.6, dw / gr.w);
  const fade = Math.max(0, 1 - Math.max(0, e - 0.65) / 0.35);
  ctx.globalAlpha = fade;
  for (const p of gr.list) {
    if (p.fy > dissolve + 0.02) continue;
    const st = e - p.fy * 0.55 * 0.9 - p.j * 0.05;
    if (st < 0) continue;
    const px = x - dw / 2 + p.fx * dw + p.vx * st;
    const py = Math.min(bottom + p.j * 4, top + p.fy * dh + p.vy * st + 170 * st * st);
    ctx.fillStyle = p.c; ctx.fillRect(px, py, sz, sz);
  }
  ctx.globalAlpha = 1;
  return true;
}

/* ---------------- 血條 ---------------- */
// 小怪：細細一條；首領：大一點、粗一點、有框；被扣的那段先變白再慢慢縮（看得出被打掉多少）
function fxHpBar(ctx, m, x, top) {
  const def = MONSTERS[m.type], boss = !!def.boss;
  const w = boss ? 78 : Math.max(24, def.size * 2.1), h = boss ? 8 : 4;
  const y = top - (boss ? 12 : 7);
  const pct = Math.max(0, m.hp / m.maxHp);
  m.hpShow = m.hpShow == null ? pct : Math.max(pct, m.hpShow - 0.012);
  ctx.fillStyle = 'rgba(0,0,0,.7)';
  ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillRect(x - w / 2, y, w * m.hpShow, h);
  ctx.fillStyle = boss ? '#ff2e4d' : '#ff3b4a'; // 怪物的血條一律紅色
  ctx.fillRect(x - w / 2, y, w * pct, h);
  if (boss) { ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2 - 1, y - 1, w + 2, h + 2); }
  return { x: x - w / 2, y, w, h };
}

/* ---------------- 基地：血條、被打抖動＋閃紅＋火花 ---------------- */
function fxBaseBar(ctx, x, y, life, maxLife, t) {
  const w = 54, h = 6, pct = Math.max(0, life / maxLife);
  const low = pct < 0.3;
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  let col = low ? '#ff3b3b' : '#4dffa0'; // 基地：綠色，剩不到 30% 才變紅、閃
  if (low && Math.sin(t * 14) > 0) col = '#ffb0b0'; // 血少：會閃
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * pct, h);
  ctx.strokeStyle = low ? '#ff6b6b' : 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
}
function fxSparks(list, x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const v = rand(60, 170);
    list.push({ x, y, vx: Math.cos(a) * v - 30, vy: Math.sin(a) * v, life: rand(0.25, 0.5), color: pick(colors), floor: y + 40, spark: true });
  }
}

/* ---------------- 戰場上的武器 ---------------- */
const FLY_WEAPONS = new Set(['drone', 'swarm', 'sat']);
// FIELD_PACK：武器排在基地右邊 left～right 這一段；size＝武器高度；maxAr＝最寬幾倍；兩排時後排高 rowGap；衛星懸在飛行高度再往上 skyUp（最高到 skyY）
const FIELD_PACK = { left: 46, right: 230, size: 34, maxAr: 2.6, gap: 4, rowGap: 24, overlap: 0.62, skyY: 40, skyUp: 70 };
// 工單23：戰場上武器自動排整齊，不再跟著背包格子位置（背包擺位只管色邊和遺物相鄰）
// 地上的：遠程排後（靠基地）、近戰排前（靠怪）；無人機、蜂群飛在半空一排；衛星懸在戰場最上面往下打
// 全部機頭朝右（圖的原本朝向在 ART_FACE，畫的時候轉正）
function fxWeaponLayout(items, baseX, groundY, flyY = 66) {
  const ws = items.filter(it => ITEMS[it.id].kind === 'atk');
  if (!ws.length) return [];
  const L = FIELD_PACK, x0 = baseX + L.left, x1 = baseX + L.right, span = x1 - x0;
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
  lay(fly, L.size * 0.85, flyY, true, false);
  // 衛星：懸在戰場最上面
  sats.forEach((it, i) => out.push({ it, fly: true, sky: true, size: L.size, maxW: L.size * L.maxAr, x: x0 + span * (sats.length === 1 ? 0.55 : 0.2 + 0.7 * i / (sats.length - 1)), y: Math.max(L.skyY, flyY - L.skyUp) }));
  return out.sort((a, b) => a.y - b.y); // 畫的順序：上面的先畫
}
const tierGlow = [null, null, '#7dffb0', '#c77dff', '#ffa53d', '#ff3dd8'];
// 工單23：每張戰場武器圖的機頭原本朝哪（right 不用寫）。up＝畫的時候順時針轉 90 度，變成朝右
// 無人機 ★2～★5 是俯視圖、機頭朝上；特斯拉線圈、衛星沒有機頭（衛星砲口朝下，懸在上空往下打）
const ART_FACE = { 'A05a-02': 'up', 'A05a-03': 'up', 'A05a-04': 'up', 'A05a-05': 'up' };
function artTurn(art) { return ART_FACE[art] === 'up' ? Math.PI / 2 : 0; }
// 畫一張圖到 (bx,by,bw,bh) 這個框（轉正後的大小）；rot≠0 時先轉
function drawTurned(ctx, img, bx, by, bw, bh, rot) {
  if (!rot) { ctx.drawImage(img, bx, by, bw, bh); return; }
  ctx.save(); ctx.translate(bx + bw / 2, by + bh / 2); ctx.rotate(rot); ctx.drawImage(img, -bh / 2, -bw / 2, bh, bw); ctx.restore();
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
  if (p.maxW && w > p.maxW) { w = p.maxW; h = w / ar; } // 太寬的（雷射砲塔）縮到格子裡
  h *= pop; w *= pop;
  // 工單19 待機 C：無人機、蜂群畫 8 字慢慢飄（衛星照舊上下飄）；飛高影子變小變淡
  const fig8 = p.it.id === 'drone' || p.it.id === 'swarm';
  const bob = p.fly ? Math.sin(t * (fig8 ? 2.6 : 2.4) + p.it.uid) * (fig8 ? 3.2 : 3) : 0;
  const sway = fig8 ? Math.sin(t * 1.3 + p.it.uid) * 3.5 : 0;
  const x = p.x - (kick || 0) * 3 + sway, y = p.y + bob;
  if (p.it.id === 'drill') return fxDrawDrillWeapon(ctx, im, p, t, w, h, kick); // 電漿鑽頭：橫過來朝右，轉起來
  // 影子（會飛的：飛高一點影子小一點、淡一點）
  const sk = p.fly ? 1 - (bob + 3.2) / 20 : 1;
  ctx.fillStyle = `rgba(0,0,0,${0.35 * sk})`;
  ctx.beginPath(); ctx.ellipse(x, p.fly ? p.y + h * 0.8 : y, w * 0.35 * sk, 2.5 * sk, 0, 0, Math.PI * 2); ctx.fill();
  const top = p.fly ? y - h / 2 : y - h;
  // 高階：身上發光（越高階越亮）
  const tier = p.it.tier || 1;
  if (tier >= 2) {
    const col = tierGlow[tier];
    const glow = tinted(art, col);
    if (glow) {
      ctx.save(); ctx.globalAlpha = (0.08 + 0.07 * tier) * (0.8 + 0.2 * Math.sin(t * 4 + p.it.uid));
      const g = 1.08 + 0.04 * tier;
      drawTurned(ctx, glow, x - (w * g) / 2, top - (h * (g - 1)) / 2, w * g, h * g, turn);
      ctx.restore();
    }
  }
  if (p.flip || p.bite) { // 機械狗：跑回來時轉頭；咬下去時往前撲
    ctx.save();
    ctx.translate(x, y);
    if (p.flip) ctx.scale(-1, 1);
    if (p.bite) ctx.rotate(-0.25 * Math.sin((p.bite / 0.22) * Math.PI));
    ctx.drawImage(im, -w / 2, top - y, w, h);
    ctx.restore();
    return;
  }
  if (p.it.id === 'dog') { // 工單19 待機 A：機械狗小小呼吸（腳底不動，身體一縮一放）
    const br = Math.sin(t * 2.2 + p.it.uid) * 0.03;
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + br * 0.4, 1 + br); ctx.drawImage(im, -w / 2, top - y, w, h); ctx.restore();
  } else drawTurned(ctx, im, x - w / 2, top, w, h, turn);
  if (p.it.id === 'tesla' && !kick) fxTeslaIdle(ctx, x, top + h * 0.06, h, t, p.it.uid); // 工單19 待機 A：線圈頂端亂閃小電弧
  if (p.art && tier >= 2) { // A98-1 沒有升階圖：照階級顏色疊一層、加亮
    const tt = tinted(art, tierGlow[tier]);
    if (tt) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.1 + 0.06 * tier; ctx.drawImage(tt, x - w / 2, top, w, h); ctx.restore(); }
  }
  if (p.it.id === 'swarm') fxDrawHomeBees(ctx, p, t, x, top + h / 2, w, h); // 工單13：還沒飛出去的小蜂繞著母機
  if (kick > 0) { // 開火：槍口閃一下
    ctx.fillStyle = `rgba(255,255,220,${kick})`;
    ctx.beginPath(); ctx.arc(x + w * 0.45, top + h * 0.45, 2 + 4 * kick, 0, Math.PI * 2); ctx.fill();
  }
}

// 工單19 待機 A：特斯拉線圈頂端亂閃（不規則，大約一半的時間有 2～3 條小電弧）
function fxTeslaIdle(ctx, x, y, h, t, seed) {
  const hs = i => { const v = Math.sin(i * 127.1 + seed * 31.7) * 43758.5453; return v - Math.floor(v); };
  const f = Math.floor(t * 8);
  const g = ctx.createRadialGradient(x, y, 0, x, y, h * 0.28);
  const on = hs(f) > 0.55;
  g.addColorStop(0, `rgba(160,240,255,${on ? 0.45 : 0.12})`); g.addColorStop(1, 'rgba(160,240,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x - h * 0.28, y - h * 0.28, h * 0.56, h * 0.56);
  if (!on) return;
  ctx.save(); ctx.strokeStyle = '#bff8ff'; ctx.lineWidth = 1; ctx.lineJoin = 'round';
  for (let k = 0; k < 3; k++) {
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
  ctx.fillStyle = 'rgba(6,34,42,.82)'; ctx.fill();
  const x0 = Math.min(q[0][0], q[3][0]), x1 = Math.max(q[1][0], q[2][0]), y0 = Math.min(q[0][1], q[1][1]), y1 = Math.max(q[2][1], q[3][1]);
  const H = y1 - y0, step = Math.max(1.6, H / 9);
  for (let i = 0; i < 12; i++) {
    const yy = y0 + ((i * step - t * 10) % (H + step) + H + step) % (H + step);
    const v = Math.sin((i + Math.floor(t * 2.75)) * 78.233) * 43758.5453, len = (0.25 + (v - Math.floor(v)) * 0.65) * (x1 - x0);
    ctx.fillStyle = i % 3 ? '#7ff4ff' : '#7dff9a'; ctx.fillRect(x0 + 1, yy, len, Math.max(0.8, step * 0.45));
  }
  ctx.restore();
  // 紅燈：自己一明一暗（不加別的東西）
  const [lx, ly] = P(HACKER_IDLE.lamp), lr = HACKER_IDLE.lamp[2] * sx, on = (t % 1.2) < 0.6;
  if (on) {
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 2.4);
    g.addColorStop(0, 'rgba(255,90,90,.85)'); g.addColorStop(0.4, 'rgba(255,40,40,.35)'); g.addColorStop(1, 'rgba(255,40,40,0)');
    ctx.fillStyle = g; ctx.fillRect(lx - lr * 2.4, ly - lr * 2.4, lr * 4.8, lr * 4.8);
  } else { ctx.fillStyle = 'rgba(40,0,0,.45)'; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill(); }
  // 鍵盤小火花
  const f = Math.floor(t * 10), hv = Math.sin(f * 12.9898) * 43758.5453, r = hv - Math.floor(hv);
  if (r > 0.6) { const [kx, ky] = P([HACKER_IDLE.keys[0] + r * HACKER_IDLE.keys[2], HACKER_IDLE.keys[1]]); ctx.fillStyle = '#ffe680'; ctx.fillRect(kx, ky, 1.5, 1.5); }
}
// 工單19 待機：牆上火把（款 B 快速抖動＋青光底座，加上往上飄的火星）；火焰之後會換美術素材
// 位置是戰場比例（x：0～1，y：地平線以上的比例）
const FIELD_TORCH = { on: true, xs: [0.36, 0.86], y: 0.52, size: 0.8 };
function fxTorches(ctx, t, W, groundY) {
  if (!FIELD_TORCH.on) return;
  FIELD_TORCH.xs.forEach((fx, i) => {
    const x = W * fx, y = groundY * FIELD_TORCH.y, s = FIELD_TORCH.size;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const lg = ctx.createRadialGradient(0, -24, 0, 0, -24, 70);
    lg.addColorStop(0, `rgba(255,170,60,${0.26 + 0.06 * Math.sin(t * 9 + i)})`); lg.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = lg; ctx.fillRect(-70, -94, 140, 140);
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(-3, 0, 6, 24); ctx.fillStyle = '#c9a64a'; ctx.fillRect(-7, -3, 14, 6);
    ctx.fillStyle = `rgba(53,224,232,${0.5 + 0.3 * Math.sin(t * 7 + i)})`; ctx.fillRect(-7, 3, 14, 1.6); // 科技火把：底座一條青光
    const sway = Math.sin(t * 5 + i) * 0.08 + Math.sin(t * 13 + i * 2) * 0.04;
    for (let k = 0; k < 3; k++) {
      const fh = (24 - k * 6.5) * (1 + 0.12 * Math.sin(t * 11 + k + i)), fw = 8.5 - k * 2.2;
      ctx.save(); ctx.translate(0, -3); ctx.rotate(sway * (1 + k * 0.4));
      ctx.fillStyle = ['#ff5a1e', '#ffa53d', '#fff2a0'][k];
      ctx.beginPath(); ctx.moveTo(-fw, 0); ctx.quadraticCurveTo(-fw, -fh * 0.6, 0, -fh); ctx.quadraticCurveTo(fw, -fh * 0.6, fw, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    for (let k = 0; k < 5; k++) { const a = (t * 0.8 + k * 0.2 + i * 0.13) % 1; ctx.fillStyle = `rgba(255,200,90,${1 - a})`; ctx.fillRect(Math.sin(k * 5 + t * 3 + i) * 6, -22 - a * 38, 1.6, 1.6); } // 火星往上飄
    ctx.restore();
  });
}
// 蜂群母機旁邊的小蜂（A97s）：最多 3 隻，飛出去的不畫；飛回來的那隻從小變大、淡入
function fxDrawHomeBees(ctx, p, t, cx, cy, w, h) {
  const bee = artImg('A97s');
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
// 電漿鑽頭（工單13 補做）：A99 底座站著，上面的鑽頭 A99-top 打出去之後，再從底座上放大淡入長回來
// regrow：長回來要幾秒（跟著攻擊間隔，來得及在下一發之前長好）
function fxDrawDrillWeapon(ctx, im, p, t, w, h, kick) {
  const x = p.x - (kick || 0) * 2, top = p.y - h;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(im, x - w / 2, top, w, h);
  const tp = artImg('A99-top');
  if (!tp) return;
  const it = p.it;
  const since = it._drillShot == null ? 99 : t - it._drillShot;
  const grow = Math.max(0.08, Math.min(0.3, (it._drillEvery || 0.3) * 0.7));
  let k = Math.min(1, since / grow);
  if (k <= 0) return;
  k = 1 - (1 - k) * (1 - k); // 先快後慢
  const [bx0, , bx1, by1] = ART_PT.drillTop;
  const px = x - w / 2 + w * (bx0 + bx1) / 2, py = top + h * by1; // 從鑽頭底部中間長出來
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.translate(px, py); ctx.scale(k, k);
  ctx.drawImage(tp, -w * (bx0 + bx1) / 2, -h * by1, w, h);
  ctx.restore();
}
// 射出去的鑽頭（A99-top）：從塔上轉成鑽尖朝右，邊轉邊往前衝，後面拖一條光；越鑽越紅
// age：飛了幾秒；L：鑽頭多長
function fxDrawDrillTop(ctx, x, y, t, heat, age) {
  const tp = artImg('A99-top');
  if (!tp) return fxDrawDrill(ctx, x, y, t, heat);
  const [bx0, by0, bx1, by1] = ART_PT.drillTop;
  const L = 26;
  const s = L / ((by1 - by0) * tp.naturalHeight);
  const W = tp.naturalWidth * s, H = tp.naturalHeight * s;
  const cw = (bx1 - bx0) * W; // 鑽頭多粗
  const col = heat > 0.6 ? '#ff7ad9' : '#8fc8ff';
  ctx.save();
  const turn = Math.min(1, age / 0.12); // 一開始鑽尖朝上，轉成朝右
  if (turn >= 1) { // 尾巴
    const g = ctx.createLinearGradient(x - L - 40, 0, x - L * 0.5, 0);
    g.addColorStop(0, 'rgba(120,180,255,0)'); g.addColorStop(1, heat > 0.6 ? 'rgba(255,120,220,.6)' : 'rgba(150,210,255,.6)');
    ctx.fillStyle = g; ctx.fillRect(x - L - 40, y - cw * 0.35, 40 + L * 0.5, cw * 0.7);
  }
  ctx.translate(x - L / 2, y);
  ctx.rotate(turn * Math.PI / 2);
  const spin = Math.cos(t * 40);
  ctx.scale(0.72 + 0.28 * Math.abs(spin), 1); // 繞著自己轉：一下寬一下窄
  if (heat > 0) { ctx.shadowColor = col; ctx.shadowBlur = 6 + 10 * heat; }
  // 鑽頭的中心放在原點
  ctx.drawImage(tp, -W * (bx0 + bx1) / 2, -H * (by0 + by1) / 2, W, H);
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
function fxCritText(ctx, style, txt, x, y, age, size = 24) {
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
  g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#ffd34d'); g.addColorStop(1, '#ff9a1f');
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
const DMG_COLOR = { fire: '#ff5a3c', ice: '#5ec8ff', poison: '#5ce65c', bolt: '#ffe94d', curse: '#b56bff', none: '#ffffff' }; // 工單18（挑款 3C）：火紅、冰藍、毒綠、雷黃、詛咒紫
const DMG_RES_COLOR = '#9a96a6'; // 打到抗性：灰色、縮小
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
function fxDrawArc(ctx, x1, y1, x2, y2, a, col, lv = 0, age = 1) {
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
function fxMergeTime(tier, style = 1) { const T = Math.min(5, tier); return (style === 4 ? MERGE_FX4.time[T] : style === 3 ? MERGE_FX3.time[T] : MERGE_FX.time[T]) || 0.7; }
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
// 款4（工單20，pick5 合成 C）：發光的程式碼字從四周被吸進道具中間 → 「砰」分層強光 → 六角形衝擊波往外擴 → 小碎光
const MERGE_FX4 = { time: [0, 0, 1.05, 1.15, 1.3, 1.6], size: [0, 0, 1, 1.15, 1.35, 1.7], pull: 0.5, glyphs: '01{}<>/#=;$&*[]()=>!?%01010110xA3F9C' };
function fxHash(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function fxHexPath(c, x, y, r) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
function fxDrawMerge4(c, e) {
  const M = MERGE_FX4, T = Math.min(5, e.tier), k = M.size[T] || 1, lt = e.max - e.t, P = M.pull * e.max / M.time[2];
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, R0 = Math.max(e.w, e.h) * 0.5, sd = Math.floor((e.seed || 0) * 100);
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (lt < P + 0.04) { // 1) 程式碼從四周被吸進來（有拖尾）
    const n = 14 + T * 4;
    for (let i = 0; i < n; i++) {
      const h = j => fxHash(i * 7 + sd + j);
      const ch = M.glyphs[Math.floor(h(1) * M.glyphs.length)], size = 7 + h(2) * 7, sp = 0.7 + h(3) * 0.6, a0 = h(4) * Math.PI * 2;
      const col = h(5) < 0.7 ? '#7ff4ff' : h(5) < 0.88 ? '#7dff9a' : '#ffffff';
      c.font = `900 ${size}px ui-monospace, Menlo, monospace`;
      for (let j = 4; j >= 0; j--) {
        const u = Math.max(0, Math.min(1, (lt - j * 0.025) / P * sp * 1.15 - h(6) * 0.25));
        if (u <= 0 || u >= 1) continue;
        const R = (1 - u * u) * (R0 * 1.6 + 40 * k + h(7) * 30), a = a0 + u * 1.5;
        c.globalAlpha = j ? (5 - j) / 5 * 0.22 : 0.95; c.fillStyle = col;
        c.fillText(ch, cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.75);
      }
    }
    const g = Math.min(1, lt / P); // 中間越來越亮
    c.globalAlpha = 0.25 + 0.45 * g; c.fillStyle = 'rgba(53,224,232,.5)'; c.beginPath(); c.arc(cx, cy, R0 * (0.6 + 0.4 * g), 0, Math.PI * 2); c.fill();
  }
  const b = lt - P;
  if (b > -0.06) { // 2) 砰：白 → 青 → 金的分層強光＋光芒條
    const q = Math.max(0, Math.min(1, b / (e.max - P))), pre = b < 0 ? (b + 0.06) / 0.06 : 1;
    c.globalCompositeOperation = 'lighter';
    for (const [col, r, al] of [['255,215,106', 1.6 + q * 1.4, 0.55], ['53,224,232', 1.1 + q, 0.7], ['255,255,255', 0.7 + q * 0.4, 0.9]]) {
      const RR = R0 * r * k, gr = c.createRadialGradient(cx, cy, 0, cx, cy, RR);
      gr.addColorStop(0, `rgba(${col},${al * (1 - q) * pre})`); gr.addColorStop(1, `rgba(${col},0)`);
      c.globalAlpha = 1; c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, RR, 0, Math.PI * 2); c.fill();
    }
    if (q < 0.5) { c.save(); c.translate(cx, cy); c.globalAlpha = (1 - q * 2) * pre; c.fillStyle = '#fff6c0'; for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); const L = (R0 * 0.8 + q * 90 * (0.6 + fxHash(i + sd) * 0.6)) * k; c.beginPath(); c.moveTo(0, -2); c.lineTo(L, 0); c.lineTo(0, 2); c.fill(); } c.restore(); }
    c.globalCompositeOperation = 'source-over';
    if (b > 0) { // 3) 六角形衝擊波
      for (let i = 0; i < (T >= 4 ? 2 : 1); i++) {
        const qq = Math.max(0, Math.min(1, q - i * 0.15)); if (qq <= 0 || qq >= 1) continue;
        c.globalAlpha = 1 - qq; c.strokeStyle = '#7ff4ff'; c.lineWidth = 3 * (1 - qq) + 0.6; c.shadowColor = '#35e0e8'; c.shadowBlur = 10;
        fxHexPath(c, cx, cy, (R0 * 0.5 + qq * 95) * k); c.stroke(); c.shadowBlur = 0;
      }
      if (q < 0.6) { c.fillStyle = '#fff6c0'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + fxHash(i + sd), d = R0 * 0.4 + q * 120 * (0.5 + fxHash(i + 3 + sd)) * k; c.globalAlpha = 1 - q / 0.6; c.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 2, 2); } }
    }
  }
  c.restore();
}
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
    ctx.fillStyle = `rgba(150,210,255,${0.16 * k})`;
    ctx.beginPath(); ctx.ellipse(cx, cy, rw * pop, rh * pop, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = `rgba(200,190,160,${0.85 * k})`; ctx.stroke();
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
    ctx.save(); ctx.strokeStyle = 'rgba(160,230,255,.85)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const yy = b.top + b.dh * (0.25 + i * 0.18), len = 14 + ((t * 60 + i * 7) % 12);
      const x0 = cx + b.dw * 0.42;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + len, yy); ctx.stroke();
    }
    ctx.restore();
  }
  // 放技能的瞬間：蟲巢紫光、沙暴沙圈、毒霧綠煙、回血綠光、光環擴散
  if (m.fxT > 0) {
    const f = 1 - m.fxT / 0.6, col = { hatch: '216,107,255', sand: '226,190,120', fog: '90,220,120', heal: '110,255,140', aura: '200,140,255' }[m.fxKind] || '255,255,255';
    ctx.save(); ctx.strokeStyle = `rgba(${col},${0.9 * (1 - f)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy, rw * (0.7 + f * 1.1), rh * (0.7 + f * 1.1), 0, 0, Math.PI * 2); ctx.stroke();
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
// 進度條只在波數變了才重畫（畫在一張小圖上，每一格直接貼，手機比較不卡）
let fxProgCache = null;
function fxProgressC(g, wave) {
  const open = !!(typeof META !== 'undefined' && META && META.mainClear), key = `${wave}|${open}`;
  if (!fxProgCache || fxProgCache.key !== key) {
    const cv = fxProgCache ? fxProgCache.cv : document.createElement('canvas');
    cv.width = 300 * 2; cv.height = 44 * 2;
    const c2 = cv.getContext('2d'); c2.setTransform(2, 0, 0, 2, 0, 0); c2.clearRect(0, 0, 300, 44);
    fxProgressDraw(c2, wave);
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
  fxLockIcon(g, R + 18, y, 11, endless || (typeof META !== 'undefined' && META && META.mainClear));
  const txt = endless ? `無盡冥界 第 ${wave - N} 波` : `第 ${wave} 波／共 ${N} 波`;
  g.font = '900 12px -apple-system, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(txt, (L + R) / 2, y + 17);
  g.fillStyle = '#fff'; g.fillText(txt, (L + R) / 2, y + 17);
  g.restore();
}
