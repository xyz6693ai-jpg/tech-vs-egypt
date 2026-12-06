// 《金字塔駭客》主程式（原創）
'use strict';

const STAGE_W = 390, STAGE_H = 732;
const FIELD_W = 390, FIELD_H = 210;
const PACK_W = 390, PACK_H = 280;
const CELL = 52;
const PLAYER_X = 40, PLAYER_Y = 168;
const STOP_X = 74;
const RANGE_X = 320; // 怪物走進這條線以內，武器才打得到

const $ = id => document.getElementById(id);
const stageEl = $('stage');
const fieldCanvas = $('fieldCanvas');
const packCanvas = $('packCanvas');
const fctx = fieldCanvas.getContext('2d');
const pctx = packCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const SPEED = Math.min(8, Math.max(1, Number(params.get('speed')) || 1)); // 測試用

let G;
let uidSeq = 1;
let stageK = 1;

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

/* ---------------- 開局 ---------------- */
function newGame() {
  G = {
    wave: 1,
    life: ECON.startLife,
    maxLife: ECON.startLife,
    gold: ECON.startGold,
    phase: 'shop',
    packStep: 0,
    items: [],
    selected: null,
    shop: [],
    shopSel: -1,
    rerolls: 0,
    monsters: [],
    shots: [],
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
  };
  G.items.push(makeItem('drone', 1, 0, 1));
  rollShop();
  hideTip();
  $('loseScreen').classList.add('hidden');
  renderUI();
}

function makeItem(id, tier, x, y, rotated = false) {
  const d = ITEMS[id];
  return { uid: uidSeq++, id, tier, x, y, w: rotated ? d.h : d.w, h: rotated ? d.w : d.h, cd: rand(0, 0.4), flash: 0 };
}

function packSize() { return ECON.packSteps[G.packStep]; }

/* ---------------- 背包格子 ---------------- */
function cellsOf(it, x = it.x, y = it.y, w = it.w, h = it.h) {
  const out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push([x + i, y + j]);
  return out;
}

function canPlace(x, y, w, h, ignoreUid) {
  const { cols, rows } = packSize();
  if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
  for (const it of G.items) {
    if (it.uid === ignoreUid) continue;
    if (x < it.x + it.w && x + w > it.x && y < it.y + it.h && y + h > it.y) return false;
  }
  return true;
}

function findSpot(w, h) {
  const { cols, rows } = packSize();
  for (const [ww, hh, rot] of [[w, h, false], [h, w, true]]) {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (canPlace(x, y, ww, hh)) return { x, y, rot };
    }
  }
  return null;
}

function itemAt(cx, cy) {
  return G.items.find(it => cx >= it.x && cx < it.x + it.w && cy >= it.y && cy < it.y + it.h);
}

function touching(a, b) {
  const ca = cellsOf(a), cb = cellsOf(b);
  for (const [x1, y1] of ca) for (const [x2, y2] of cb) {
    if (Math.abs(x1 - x2) + Math.abs(y1 - y2) === 1) return true;
  }
  return false;
}

// 找出所有「加強道具 → 武器」的連線
function links() {
  const out = [];
  for (const b of G.items) {
    if (ITEMS[b.id].kind !== 'buf') continue;
    for (const a of G.items) {
      if (ITEMS[a.id].kind !== 'atk') continue;
      if (touching(a, b)) out.push([b, a]);
    }
  }
  return out;
}

// 一把武器現在的實際數字
function weaponStats(w) {
  const d = ITEMS[w.id];
  const s = { dmgUp: 0, rateUp: 0, crit: 0, heal: 0 };
  for (const [b, a] of links()) {
    if (a !== w) continue;
    const v = ITEMS[b.id].val[b.tier - 1];
    if (b.id === 'sun') s.dmgUp += v;
    if (b.id === 'jar') s.rateUp += v;
    if (b.id === 'eye') s.crit += v;
    if (b.id === 'ankh') s.heal += v;
  }
  s.dmg = d.dmg[w.tier - 1] * (1 + s.dmgUp);
  s.every = d.every / (1 + s.rateUp);
  s.crit = Math.min(0.9, s.crit);
  s.chain = d.chain ? d.chain[w.tier - 1] : 1;
  s.burn = d.burn ? d.burn[w.tier - 1] * (1 + s.dmgUp) : 0;
  return s;
}

/* ---------------- 商店 ---------------- */
function rollOne() {
  const id = Math.random() < SHOP_ODDS.atkShare ? pick(ATK_IDS) : pick(BUF_IDS);
  const r = Math.random();
  const t3 = SHOP_ODDS.tier3(G.wave), t2 = SHOP_ODDS.tier2(G.wave);
  const tier = r < t3 ? 3 : r < t3 + t2 ? 2 : 1;
  return { id, tier };
}
function rollShop() {
  G.shop = [];
  for (let i = 0; i < ECON.shopSlots; i++) G.shop.push(rollOne());
  G.shopSel = -1;
}

function buy(i) {
  const o = G.shop[i];
  if (!o || G.phase !== 'shop') return false;
  const cost = itemPrice(o.id, o.tier);
  if (G.gold < cost) { toast('金幣不夠'); return false; }
  const d = ITEMS[o.id];
  const spot = findSpot(d.w, d.h);
  if (!spot) { toast('背包放不下'); return false; }
  G.gold -= cost;
  const it = makeItem(o.id, o.tier, spot.x, spot.y, spot.rot);
  G.items.push(it);
  G.shop[i] = null;
  G.shopSel = -1;
  G.selected = it.uid;
  it.flash = 1;
  hideTip();
  renderUI();
  return true;
}

function reroll() {
  if (G.phase !== 'shop') return;
  const cost = ECON.rerollCost(G.rerolls);
  if (G.gold < cost) { toast('金幣不夠'); return; }
  G.gold -= cost;
  G.rerolls++;
  rollShop();
  hideTip();
  renderUI();
}

function expand() {
  if (G.phase !== 'shop') return;
  const next = ECON.packSteps[G.packStep + 1];
  if (!next) return;
  if (G.gold < next.cost) { toast('金幣不夠'); return; }
  G.gold -= next.cost;
  G.packStep++;
  renderUI();
}

function selectedItem() { return G.items.find(i => i.uid === G.selected); }

function sell() {
  const it = selectedItem();
  if (!it || G.phase !== 'shop') return;
  G.gold += sellPrice(it.id, it.tier);
  G.items = G.items.filter(i => i !== it);
  G.selected = null;
  hideTip();
  renderUI();
}

function rotate() {
  const it = selectedItem();
  if (!it || G.phase !== 'shop') return;
  if (it.w === it.h) { toast('這個轉了一樣'); return; }
  if (canPlace(it.x, it.y, it.h, it.w, it.uid)) {
    [it.w, it.h] = [it.h, it.w];
  } else {
    const { cols, rows } = packSize();
    let done = false;
    for (let y = 0; y < rows && !done; y++) for (let x = 0; x < cols && !done; x++) {
      if (canPlace(x, y, it.h, it.w, it.uid)) { it.x = x; it.y = y; [it.w, it.h] = [it.h, it.w]; done = true; }
    }
    if (!done) { toast('空間不夠轉'); return; }
  }
  showItemTip(it);
  renderUI();
}

function tryMerge(src, dst) {
  if (src === dst || src.id !== dst.id || src.tier !== dst.tier) return false;
  if (dst.tier >= TIER_MAX) { toast('已經是最高階'); return false; }
  dst.tier++;
  dst.flash = 1.5;
  G.items = G.items.filter(i => i !== src);
  G.selected = dst.uid;
  toast(`合成！${ITEMS[dst.id].name} 升到 ${dst.tier} 階`);
  return true;
}

/* ---------------- 戰鬥 ---------------- */
function startWave() {
  if (G.phase !== 'shop') return;
  if (!G.items.some(i => ITEMS[i.id].kind === 'atk')) { toast('背包裡要有武器'); return; }
  G.phase = 'fight';
  G.selected = null;
  hideTip();
  const w = G.wave;
  const n = isBossWave(w) ? Math.ceil(waveCount(w) * 0.6) : waveCount(w);
  const mix = waveMix(w);
  const q = [];
  for (let i = 0; i < n; i++) {
    let r = Math.random(), type = 'scarab';
    for (const [k, p] of Object.entries(mix)) { if (r < p) { type = k; break; } r -= p; }
    q.push(type);
  }
  if (isBossWave(w)) q.splice(Math.floor(q.length / 2), 0, 'anubis');
  G.queue = q;
  G.spawnT = 0.6;
  G.banner = { text: isBossWave(w) ? '首領來了！' : `第 ${w} 波`, t: 1.6, boss: isBossWave(w) };
  for (const it of G.items) it.cd = rand(0.1, 0.5);
  renderUI();
}

function spawn(type) {
  const d = MONSTERS[type];
  const hp = Math.round(d.hp * hpScale(G.wave));
  G.monsters.push({
    type, hp, maxHp: hp,
    x: FIELD_W + 24, y: d.boss ? 160 : rand(134, 196),
    spd: d.spd * spdScale(G.wave) * rand(0.92, 1.08),
    atk: d.atk + atkBonus(G.wave),
    hitT: d.hit * 0.5,
    flash: 0, attacking: false, seed: Math.random() * 10,
    stopX: STOP_X + d.size + rand(0, 26),
  });
}

function aliveTargets() {
  return G.monsters.filter(m => m.hp > 0 && m.x < RANGE_X).sort((a, b) => a.x - b.x);
}

function damage(m, dmg, crit, src, dot = false) {
  if (m.hp <= 0) return;
  dmg = Math.max(1, Math.round(dmg));
  m.hp -= dmg;
  const def = MONSTERS[m.type];
  if (!dot) {
    m.flash = 0.16;
    const kb = def.boss ? 2 : Math.min(16, 4 + (dmg / m.maxHp) * 22);
    m.x = Math.min(FIELD_W + 10, m.x + kb);
    m.attacking = false;
  }
  if (G.texts.length < 40) G.texts.push({ x: m.x + rand(-6, 6), y: m.y - def.size - 10, txt: crit ? `${dmg}!` : `${dmg}`, color: dot ? '#ff9a3c' : crit ? '#ffd34d' : '#fff', size: crit ? 22 : dot ? 13 : 16, t: 0.8 });
  if (m.hp <= 0) kill(m, src);
}

function kill(m, src) {
  const def = MONSTERS[m.type];
  G.gold += def.gold;
  G.kills++;
  if (def.gold > 0) G.texts.push({ x: m.x, y: m.y - 4, txt: `+${def.gold}`, color: '#ffd34d', size: 15, t: 0.9, coin: true });
  // 碎成沙粒
  const n = def.boss ? 70 : (G.particles.length > 500 ? 8 : 18);
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: m.x + rand(-def.size, def.size), y: m.y + rand(-def.size * 1.2, def.size * 0.6),
      vx: rand(-60, 90), vy: rand(-140, -20), life: rand(0.7, 1.4),
      color: pick(['#e8c77d', '#d4a95a', '#f3dba0', '#b8893f']), floor: m.y + def.size + rand(0, 8),
    });
  }
  if (src) {
    const heal = weaponStats(src).heal;
    if (heal > 0 && G.life < G.maxLife) {
      G.life = Math.min(G.maxLife, G.life + heal);
      G.texts.push({ x: PLAYER_X, y: PLAYER_Y - 70, txt: `+${heal}♥`, color: '#7dffb0', size: 16, t: 0.9 });
    }
  }
}

function fire(w) {
  const targets = aliveTargets();
  if (!targets.length) return false;
  const s = weaponStats(w);
  const crit = Math.random() < s.crit;
  const dmg = s.dmg * (crit ? CRIT_MULT : 1);
  const t = targets[0];
  const fromY = PLAYER_Y - 40;
  w.flash = 0.6;
  switch (w.id) {
    case 'drone': // 單體連射
      G.shots.push({ x: PLAYER_X + 18, y: fromY + rand(-8, 8), target: t, dmg, crit, src: w, spd: 620 });
      break;
    case 'dog': // 重咬＋燒灼
      G.beams.push({ kind: 'bite', x1: t.x, y1: t.y, x2: t.x, y2: t.y, t: 0.25, max: 0.25 });
      damage(t, dmg, crit, w);
      if (t.hp > 0) { t.burnDps = Math.max(t.burnDps || 0, s.burn); t.burnT = ITEMS.dog.burnTime; t.burnSrc = w; }
      break;
    case 'laser': { // 貫穿整排
      const band = ITEMS.laser.band;
      G.beams.push({ kind: 'laser', x1: PLAYER_X + 18, y1: t.y, x2: FIELD_W, y2: t.y, t: 0.2, max: 0.2 });
      for (const m of targets) if (Math.abs(m.y - t.y) <= band) damage(m, dmg, crit, w);
      break;
    }
    case 'tesla': { // 連鎖
      let last = { x: PLAYER_X + 10, y: fromY };
      const hit = [t];
      let cur = t;
      while (hit.length < s.chain) {
        let best = null, bd = 1e9;
        for (const m of targets) {
          if (hit.includes(m)) continue;
          const d = Math.hypot(m.x - cur.x, m.y - cur.y);
          if (d < bd) { bd = d; best = m; }
        }
        if (!best) break;
        hit.push(best); cur = best;
      }
      for (const m of hit) {
        G.beams.push({ kind: 'arc', x1: last.x, y1: last.y, x2: m.x, y2: m.y, t: 0.18, max: 0.18 });
        last = m;
        damage(m, dmg, crit, w);
      }
      break;
    }
    case 'mortar': // 範圍爆炸：砲彈飛過去落地才炸
      G.shells.push({ x0: PLAYER_X, y0: fromY - 10, x1: t.x - 10, y1: t.y, f: 0, dmg, crit, src: w });
      break;
  }
  return true;
}

function update(dt) {
  G.time += dt;
  for (const it of G.items) it.flash = Math.max(0, it.flash - dt * 2.5);
  G.hurt = Math.max(0, G.hurt - dt);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }

  if (G.phase === 'fight') {
    // 出怪
    G.spawnT -= dt;
    if (G.queue.length && G.spawnT <= 0) {
      spawn(G.queue.shift());
      G.spawnT = spawnGap(G.wave) * rand(0.7, 1.3);
    }
    // 武器自動開火
    for (const w of G.items) {
      if (ITEMS[w.id].kind !== 'atk') continue;
      w.cd -= dt;
      if (w.cd <= 0) {
        if (fire(w)) w.cd = weaponStats(w).every;
        else w.cd = 0.1;
      }
    }
    // 怪物走路／打人
    for (const m of G.monsters) {
      if (m.hp <= 0) continue;
      const def = MONSTERS[m.type];
      m.flash = Math.max(0, m.flash - dt);
      if (m.burnT > 0) {
        m.burnT -= dt;
        m.burnTick = (m.burnTick || 0) + dt;
        if (m.burnTick >= 1) { m.burnTick -= 1; damage(m, m.burnDps, false, m.burnSrc, true); if (m.hp <= 0) continue; }
      }
      if (m.x > m.stopX) {
        m.x -= m.spd * dt;
        m.attacking = false;
      } else {
        m.attacking = true;
        m.hitT -= dt;
        if (m.hitT <= 0) {
          m.hitT = def.hit;
          G.life -= m.atk;
          G.hurt = 0.25;
          m.x -= 6; // 撲上去
          G.texts.push({ x: PLAYER_X + rand(-8, 8), y: PLAYER_Y - 56, txt: `-${m.atk}`, color: '#ff4d6a', size: 18, t: 0.8 });
          if (G.life <= 0) { lose(); return; }
        }
      }
    }
    G.monsters = G.monsters.filter(m => m.hp > 0);
    if (!G.queue.length && !G.monsters.length) winWave();
  }

  // 子彈
  for (const s of G.shots) {
    const tx = s.target.x, ty = s.target.y;
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    const step = s.spd * dt;
    if (d <= step || s.target.hp <= 0) {
      s.done = true;
      if (s.target.hp > 0) damage(s.target, s.dmg, s.crit, s.src);
    } else { s.x += (dx / d) * step; s.y += (dy / d) * step; }
  }
  G.shots = G.shots.filter(s => !s.done);
  for (const sh of G.shells) {
    sh.f += dt / 0.55;
    if (sh.f >= 1) {
      sh.done = true;
      const r = ITEMS.mortar.radius;
      G.beams.push({ kind: 'boom', x1: sh.x1, y1: sh.y1, x2: sh.x1, y2: sh.y1, r, t: 0.3, max: 0.3 });
      for (const m of G.monsters) if (m.hp > 0 && Math.hypot(m.x - sh.x1, m.y - sh.y1) <= r) damage(m, sh.dmg, sh.crit, sh.src);
    }
  }
  G.shells = G.shells.filter(s => !s.done);
  for (const b of G.beams) b.t -= dt;
  G.beams = G.beams.filter(b => b.t > 0);
  for (const p of G.particles) {
    p.life -= dt;
    p.vy += 420 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.8; }
  }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const t of G.texts) { t.t -= dt; t.y -= 34 * dt; }
  G.texts = G.texts.filter(t => t.t > 0);
}

function winWave() {
  const bonus = ECON.waveBonus(G.wave);
  G.gold += bonus;
  G.banner = { text: `過關 +${bonus}`, t: 1.6, gold: true };
  G.wave++;
  G.phase = 'shop';
  G.rerolls = 0;
  G.shots = [];
  G.shells = [];
  rollShop();
  renderUI();
}

function lose() {
  G.phase = 'lost';
  G.life = 0;
  $('loseSub').textContent = `撐到第 ${G.wave} 波`;
  $('loseScreen').classList.remove('hidden');
  hideTip();
  renderUI();
}

/* ---------------- 畫戰場 ---------------- */
function drawField() {
  const c = fctx;
  c.clearRect(0, 0, FIELD_W, FIELD_H);
  // 夜空
  const sky = c.createLinearGradient(0, 0, 0, 115);
  sky.addColorStop(0, '#1a1030'); sky.addColorStop(1, '#4a2a3a');
  c.fillStyle = sky; c.fillRect(0, 0, FIELD_W, 115);
  // 月亮
  c.fillStyle = '#f6e7b5'; c.beginPath(); c.arc(320, 34, 14, 0, Math.PI * 2); c.fill();
  // 金字塔
  c.fillStyle = '#2b1c2a';
  for (const [x, w, h] of [[250, 120, 66], [330, 90, 46], [170, 70, 34]]) {
    c.beginPath(); c.moveTo(x - w / 2, 115); c.lineTo(x, 115 - h); c.lineTo(x + w / 2, 115); c.fill();
  }
  // 沙地
  const sand = c.createLinearGradient(0, 115, 0, FIELD_H);
  sand.addColorStop(0, '#7a5530'); sand.addColorStop(1, '#4a321c');
  c.fillStyle = sand; c.fillRect(0, 115, FIELD_W, FIELD_H - 115);
  // 防線
  c.strokeStyle = 'rgba(108,199,255,.35)'; c.setLineDash([6, 6]); c.lineWidth = 2;
  c.beginPath(); c.moveTo(STOP_X, 120); c.lineTo(STOP_X, FIELD_H - 4); c.stroke(); c.setLineDash([]);

  drawPlayer(c, PLAYER_X, PLAYER_Y, G.time, G.hurt);
  const ms = [...G.monsters].sort((a, b) => a.y - b.y);
  for (const m of ms) drawMonster(c, m, G.time);

  // 光束、電弧
  for (const b of G.beams) {
    const a = b.t / b.max;
    c.save();
    c.globalAlpha = a;
    if (b.kind === 'laser') {
      c.strokeStyle = '#7ff6ff'; c.lineWidth = 4 + 10 * a; c.shadowColor = '#18c6d6'; c.shadowBlur = 14;
      c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    } else if (b.kind === 'bite') {
      c.strokeStyle = '#ff9a3c'; c.lineWidth = 3; c.shadowColor = '#ff6a00'; c.shadowBlur = 10;
      for (let i = -1; i <= 1; i++) {
        c.beginPath(); c.moveTo(b.x1 - 12 + i * 6, b.y1 - 14); c.lineTo(b.x1 + 6 + i * 6, b.y1 + 12); c.stroke();
      }
    } else if (b.kind === 'boom') {
      const rr = b.r * (1.2 - a * 0.5);
      c.fillStyle = `rgba(255,170,60,${0.45 * a})`;
      c.beginPath(); c.arc(b.x1, b.y1, rr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffe08a'; c.lineWidth = 3; c.stroke();
    } else {
      c.strokeStyle = '#c9b8ff'; c.lineWidth = 3; c.shadowColor = '#7d6bff'; c.shadowBlur = 12;
      c.beginPath(); c.moveTo(b.x1, b.y1);
      const segs = 6;
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        c.lineTo(b.x1 + (b.x2 - b.x1) * f + rand(-6, 6), b.y1 + (b.y2 - b.y1) * f + rand(-10, 10));
      }
      c.lineTo(b.x2, b.y2); c.stroke();
    }
    c.restore();
  }
  // 無人機子彈
  c.fillStyle = '#bfe6ff';
  for (const s of G.shots) { c.beginPath(); c.arc(s.x, s.y, 3.5, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#2b2b2b';
  for (const sh of G.shells) {
    const x = sh.x0 + (sh.x1 - sh.x0) * sh.f;
    const y = sh.y0 + (sh.y1 - sh.y0) * sh.f - Math.sin(sh.f * Math.PI) * 90;
    c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ffd34d'; c.lineWidth = 1.5; c.stroke();
  }
  // 沙粒
  for (const p of G.particles) {
    c.globalAlpha = Math.min(1, p.life * 1.5);
    c.fillStyle = p.color; c.fillRect(p.x, p.y, 3, 3);
  }
  c.globalAlpha = 1;
  // 數字
  c.textAlign = 'center';
  for (const t of G.texts) {
    c.globalAlpha = Math.min(1, t.t * 2);
    c.font = `900 ${t.size}px -apple-system, sans-serif`;
    c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.8)';
    c.strokeText(t.txt, t.x, t.y); c.fillStyle = t.color; c.fillText(t.txt, t.x, t.y);
  }
  c.globalAlpha = 1;
  // 大字
  const bannerText = G.banner ? G.banner.text : (G.phase === 'shop' ? `第 ${G.wave} 波` : null);
  if (bannerText) {
    c.save();
    c.globalAlpha = G.banner ? Math.min(1, G.banner.t * 2) : 0.35;
    c.font = '900 34px -apple-system, sans-serif';
    c.lineWidth = 6; c.strokeStyle = '#000';
    c.strokeText(bannerText, FIELD_W / 2 + 20, 70);
    c.fillStyle = G.banner && G.banner.boss ? '#ff4d6a' : G.banner && G.banner.gold ? '#ffd34d' : '#fff';
    c.fillText(bannerText, FIELD_W / 2 + 20, 70);
    c.restore();
  }
}

/* ---------------- 畫背包 ---------------- */
let drag = null; // { it, offX, offY, px, py, moved, sx, sy }

function gridOrigin() {
  const { cols, rows } = packSize();
  return { gx: Math.round((PACK_W - cols * CELL) / 2), gy: Math.round((PACK_H - rows * CELL) / 2) };
}

function drawPack() {
  const c = pctx;
  c.clearRect(0, 0, PACK_W, PACK_H);
  const { cols, rows } = packSize();
  const { gx, gy } = gridOrigin();
  // 外框
  roundRect(c, gx - 8, gy - 8, cols * CELL + 16, rows * CELL + 16, 14);
  c.fillStyle = '#0d0b14'; c.fill();
  c.strokeStyle = '#3b3350'; c.lineWidth = 2; c.stroke();
  // 下一次擴充會多出的格子（淡淡的）
  const next = ECON.packSteps[G.packStep + 1];
  if (next && G.phase === 'shop') {
    c.strokeStyle = 'rgba(255,211,77,.12)'; c.setLineDash([4, 4]);
    for (let y = 0; y < next.rows; y++) for (let x = 0; x < next.cols; x++) {
      if (x < cols && y < rows) continue;
      c.strokeRect(gx + x * CELL + 4, gy + y * CELL + 4, CELL - 8, CELL - 8);
    }
    c.setLineDash([]);
  }
  // 空格
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    roundRect(c, gx + x * CELL + 3, gy + y * CELL + 3, CELL - 6, CELL - 6, 8);
    c.fillStyle = '#1d1828'; c.fill();
  }
  // 放置預覽
  if (drag && drag.moved) {
    const tgt = dropTarget();
    if (tgt.merge) {
      const m = tgt.merge;
      roundRect(c, gx + m.x * CELL, gy + m.y * CELL, m.w * CELL, m.h * CELL, 10);
      c.fillStyle = 'rgba(255,92,240,.35)'; c.fill();
    } else {
      const ok = canPlace(tgt.x, tgt.y, drag.it.w, drag.it.h, drag.it.uid);
      c.fillStyle = ok ? 'rgba(61,255,140,.28)' : 'rgba(255,77,106,.28)';
      for (const [x, y] of cellsOf(drag.it, tgt.x, tgt.y)) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        c.fillRect(gx + x * CELL + 2, gy + y * CELL + 2, CELL - 4, CELL - 4);
      }
    }
  }
  // 道具
  const lk = drag && drag.moved ? [] : links();
  const linked = new Set();
  for (const [b, a] of lk) { linked.add(a.uid); linked.add(b.uid); }
  for (const it of G.items) {
    if (drag && drag.moved && drag.it === it) continue;
    drawItemBlock(c, it, gx + it.x * CELL, gy + it.y * CELL, it.w * CELL, it.h * CELL, {
      selected: G.selected === it.uid,
      flash: it.flash > 0 ? Math.min(0.6, it.flash) : 0,
      glow: linked.has(it.uid) ? (ITEMS[it.id].kind === 'buf' ? '#ffd34d' : '#6cc7ff') : null,
    });
  }
  // 發光連線（加強 → 武器）
  const pulse = 0.55 + 0.45 * Math.sin(G.time * 5);
  for (const [b, a] of lk) {
    // 找出貼在一起的那一對格子，在交界處畫一段發光的連線
    let pair = null;
    for (const [x1, y1] of cellsOf(b)) {
      for (const [x2, y2] of cellsOf(a)) if (Math.abs(x1 - x2) + Math.abs(y1 - y2) === 1) { pair = [x1, y1, x2, y2]; break; }
      if (pair) break;
    }
    const [x1, y1, x2, y2] = pair;
    const bx = gx + (x1 + 0.5) * CELL, by = gy + (y1 + 0.5) * CELL;
    const ax = gx + (x2 + 0.5) * CELL, ay = gy + (y2 + 0.5) * CELL;
    const sx = bx + (ax - bx) * 0.25, sy = by + (ay - by) * 0.25;
    const ex = bx + (ax - bx) * 0.75, ey = by + (ay - by) * 0.75;
    c.save();
    c.shadowColor = '#ffd34d'; c.shadowBlur = 16;
    c.lineCap = 'round';
    c.strokeStyle = `rgba(255,220,90,${0.6 + 0.4 * pulse})`;
    c.lineWidth = 9;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
    // 從加強道具流向武器的光點
    const f = (G.time * 1.5) % 1;
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(sx + (ex - sx) * f, sy + (ey - sy) * f, 4.5, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  // 拖曳中的道具
  if (drag && drag.moved) {
    drawItemBlock(c, drag.it, drag.px - drag.offX, drag.py - drag.offY, drag.it.w * CELL, drag.it.h * CELL, { alpha: 0.85, glow: '#fff' });
  }
}

function packLocal(ev) {
  const r = packCanvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (PACK_W / r.width), y: (ev.clientY - r.top) * (PACK_H / r.height) };
}

function dropTarget() {
  const { gx, gy } = gridOrigin();
  const x = Math.round((drag.px - drag.offX - gx) / CELL);
  const y = Math.round((drag.py - drag.offY - gy) / CELL);
  const under = itemAt(Math.floor((drag.px - gx) / CELL), Math.floor((drag.py - gy) / CELL));
  if (under && under !== drag.it && under.id === drag.it.id && under.tier === drag.it.tier && under.tier < TIER_MAX) {
    return { x, y, merge: under };
  }
  return { x, y };
}

packCanvas.addEventListener('pointerdown', ev => {
  if (G.paused || G.phase === 'lost') return;
  const p = packLocal(ev);
  const { gx, gy } = gridOrigin();
  const it = itemAt(Math.floor((p.x - gx) / CELL), Math.floor((p.y - gy) / CELL));
  if (!it) { G.selected = null; hideTip(); renderUI(); return; }
  drag = { it, offX: p.x - (gx + it.x * CELL), offY: p.y - (gy + it.y * CELL), px: p.x, py: p.y, sx: p.x, sy: p.y, moved: false };
  packCanvas.setPointerCapture(ev.pointerId);
});
packCanvas.addEventListener('pointermove', ev => {
  if (!drag) return;
  const p = packLocal(ev);
  drag.px = p.x; drag.py = p.y;
  if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 8 && G.phase === 'shop') {
    drag.moved = true;
    hideTip();
  }
});
function endPackDrag() {
  if (!drag) return;
  const d = drag;
  if (d.moved) {
    const tgt = dropTarget();
    drag = null;
    if (tgt.merge) tryMerge(d.it, tgt.merge);
    else if (canPlace(tgt.x, tgt.y, d.it.w, d.it.h, d.it.uid)) { d.it.x = tgt.x; d.it.y = tgt.y; G.selected = d.it.uid; }
    else if (tgt.x !== d.it.x || tgt.y !== d.it.y) toast('放不下');
  } else {
    drag = null;
    G.selected = d.it.uid;
    G.shopSel = -1;
    showItemTip(d.it);
  }
  renderUI();
}
packCanvas.addEventListener('pointerup', endPackDrag);
packCanvas.addEventListener('pointercancel', () => { drag = null; });

/* ---------------- 說明小框 ---------------- */
const tipEl = $('tip');
function pct(v) { return `${Math.round(v * 100)}%`; }
function tierTxt(t) { return ['一', '二', '三'][t - 1] + '階'; }

function itemTipHTML(id, tier, it) {
  const d = ITEMS[id];
  let h = `<b class="${d.kind === 'atk' ? 'k-atk' : 'k-buf'}">${d.name}</b> ${tierTxt(tier)}　${d.w}×${d.h}格<br>`;
  if (d.kind === 'atk') {
    const s = it ? weaponStats(it) : { dmg: d.dmg[tier - 1], every: d.every, chain: d.chain ? d.chain[tier - 1] : 1, burn: d.burn ? d.burn[tier - 1] : 0, crit: 0, heal: 0, dmgUp: 0, rateUp: 0 };
    h += `${d.style}：每 ${s.every.toFixed(2)} 秒打 ${Math.round(s.dmg)}`;
    if (d.chain) h += `，連 ${s.chain} 隻`;
    if (d.burn) h += `，再燒 ${Math.round(s.burn)}×${d.burnTime} 秒`;
    h += `<br>${d.note}`;
    const extra = [];
    if (s.dmgUp) extra.push(`傷害+${pct(s.dmgUp)}`);
    if (s.rateUp) extra.push(`攻速+${pct(s.rateUp)}`);
    if (s.crit) extra.push(`暴擊${pct(s.crit)}`);
    if (s.heal) extra.push(`殺怪回${s.heal}血`);
    if (extra.length) h += `<br><span class="k-buf">加成：${extra.join('、')}</span>`;
  } else {
    const v = d.val[tier - 1];
    const map = { sun: `傷害 +${pct(v)}`, jar: `攻速 +${pct(v)}`, eye: `暴擊率 +${pct(v)}`, ankh: `殺一隻回 ${v} 血` };
    h += `${d.note}<br>貼著的武器：${map[id]}`;
  }
  return h;
}

function placeTip(stageX, stageY, below) {
  tipEl.classList.remove('hidden');
  const w = tipEl.offsetWidth, hgt = tipEl.offsetHeight;
  let x = Math.max(6, Math.min(STAGE_W - w - 6, stageX - w / 2));
  let y = below ? stageY + 8 : stageY - hgt - 8;
  if (y < 4) y = stageY + 8;
  if (y + hgt > STAGE_H - 4) y = STAGE_H - hgt - 4;
  tipEl.style.left = `${x}px`; tipEl.style.top = `${y}px`;
}

function toStage(clientX, clientY) {
  const r = stageEl.getBoundingClientRect();
  return { x: (clientX - r.left) / stageK, y: (clientY - r.top) / stageK };
}

function showItemTip(it) {
  tipEl.innerHTML = `${itemTipHTML(it.id, it.tier, it)}<br><span style="opacity:.7">出售拿回 ${sellPrice(it.id, it.tier)} 金</span>`;
  const r = packCanvas.getBoundingClientRect();
  const { gx, gy } = gridOrigin();
  const sx = r.width / PACK_W;
  const cx = r.left + (gx + (it.x + it.w / 2) * CELL) * sx;
  const top = r.top + (gy + it.y * CELL) * sx;
  const p = toStage(cx, top);
  placeTip(p.x, p.y, false);
}

function showShopTip(i, cardEl) {
  const o = G.shop[i];
  if (!o) return;
  const cost = itemPrice(o.id, o.tier);
  tipEl.innerHTML = `${itemTipHTML(o.id, o.tier, null)}<button type="button" id="tipBuy" class="go" ${G.gold < cost ? 'disabled' : ''}>${G.gold < cost ? '金幣不夠' : `買　${cost} 金`}</button>`;
  const r = cardEl.getBoundingClientRect();
  const p = toStage(r.left + r.width / 2, r.top);
  placeTip(p.x, p.y, false);
  $('tipBuy').addEventListener('click', () => buy(i));
}

function hideTip() { tipEl.classList.add('hidden'); }

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 1300);
}

/* ---------------- 介面 ---------------- */
function renderUI() {
  $('sWave').textContent = `第${G.wave}波`;
  $('sLife').textContent = Math.max(0, G.life);
  $('sGold').textContent = G.gold;
  document.body.classList.toggle('fighting', G.phase !== 'shop');
  const sel = selectedItem();
  $('btnRotate').disabled = !sel || G.phase !== 'shop';
  $('btnSell').disabled = !sel || G.phase !== 'shop';
  $('btnGo').disabled = G.phase !== 'shop';
  $('btnGo').textContent = G.phase === 'fight' ? '戰鬥中' : '開戰';
  const rc = ECON.rerollCost(G.rerolls);
  $('rerollCost').textContent = rc;
  $('btnReroll').disabled = G.gold < rc;
  const next = ECON.packSteps[G.packStep + 1];
  $('expandCost').textContent = next ? next.cost : '-';
  $('btnExpand').disabled = !next || G.gold < next.cost;
  if (!next) $('btnExpand').firstChild.textContent = '背包最大 ';
  else $('btnExpand').firstChild.textContent = '擴背包 ';
  // 商店卡片
  const box = $('shopCards');
  box.innerHTML = '';
  G.shop.forEach((o, i) => {
    const card = document.createElement('div');
    card.className = 'card';
    if (!o) { card.classList.add('empty'); box.appendChild(card); return; }
    const cost = itemPrice(o.id, o.tier);
    if (G.gold < cost) card.classList.add('poor');
    if (G.shopSel === i) card.classList.add('sel');
    const cv = document.createElement('canvas');
    const d = ITEMS[o.id];
    const unit = 28;
    const cw = d.w * unit, ch = d.h * unit;
    const dpr = (window.devicePixelRatio || 1) * stageK;
    cv.width = cw * dpr; cv.height = ch * dpr;
    cv.style.width = `${cw}px`; cv.style.height = `${ch}px`;
    const cx = cv.getContext('2d');
    cx.scale(dpr, dpr);
    drawItemBlock(cx, { id: o.id, tier: o.tier }, 0, 0, cw, ch);
    card.appendChild(cv);
    const pr = document.createElement('span');
    pr.className = 'price';
    pr.textContent = cost;
    card.appendChild(pr);
    card.addEventListener('click', () => {
      if (G.paused) return;
      G.shopSel = i;
      G.selected = null;
      renderUI();
      showShopTip(i, box.children[i]);
    });
    box.appendChild(card);
  });
}

$('btnRotate').addEventListener('click', rotate);
$('btnSell').addEventListener('click', sell);
$('btnGo').addEventListener('click', startWave);
$('btnReroll').addEventListener('click', reroll);
$('btnExpand').addEventListener('click', expand);
$('btnRestart').addEventListener('click', newGame);
// 點空白處關掉小框
stageEl.addEventListener('pointerdown', ev => {
  if (ev.target.closest('#tip') || ev.target.closest('.card') || ev.target === packCanvas || ev.target.closest('#b-actions')) return;
  hideTip();
  if (G.shopSel !== -1) { G.shopSel = -1; renderUI(); }
});

/* ---------------- 畫面大小 ---------------- */
function fitStage() {
  const vw = window.innerWidth, vh = window.innerHeight;
  stageK = Math.min(vw / STAGE_W, vh / STAGE_H);
  stageEl.style.transform = `scale(${stageK})`;
  stageEl.style.left = `${(vw - STAGE_W * stageK) / 2}px`;
  stageEl.style.top = `${(vh - STAGE_H * stageK) / 2}px`;
  setupCanvas(fieldCanvas, fctx, FIELD_W, FIELD_H);
  setupCanvas(packCanvas, pctx, PACK_W, PACK_H);
  if (G) renderUI();
}
function setupCanvas(cv, ctx, w, h) {
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * stageK * 1.5);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = `${w}px`; cv.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitStage);

/* ---------------- 主迴圈 ---------------- */
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (!G.paused) {
    const steps = SPEED;
    for (let i = 0; i < steps && G.phase !== 'lost'; i++) update(dt);
    if (G.phase === 'lost') update(0); // 讓沙粒等停住
  }
  drawField();
  drawPack();
  const life = $('sLife');
  if (life.textContent !== String(Math.max(0, G.life))) { life.textContent = Math.max(0, G.life); }
  const gold = $('sGold');
  if (gold.textContent !== String(G.gold)) renderUI();
  requestAnimationFrame(loop);
}

newGame();
fitStage();
requestAnimationFrame(loop);

// 給測試用
window.PHK = { get G() { return G; }, buy, reroll, expand, sell, rotate, startWave, tryMerge, findSpot, links, weaponStats, newGame };
