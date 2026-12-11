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
  const TABLES = { FORMULA, TALENT_RULES, PACK_STEPS, RESERVE, SHOP_TIER, SHOP_LOCK, LOGIN_CHIPS, ADS, TAL_PAGES, CHAPTERS, WAVE_MIX, MON_MIX, MON_MIX_CH1, NEW_MON, MON_SKILL, ADMIN_ANIM, GOLD_CUBE, SHOP_TIER07, TIER_PRICE, SELL_REFUND, BEETLE_GOLD, HELL, SINGULARITY, BOSS_SKILL, HOTKEYS, HOTKEY_UPG, COMPILE, SYNC, FROST_SLOW };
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
  if (testOn) for (const [p, v] of Object.entries(ov.nums || {})) if (typeof v === 'number' && isFinite(v) && put(p, v)) applied.push(p);
  const save = () => { try { localStorage.setItem(CHEAT_KEY, JSON.stringify(ov)); } catch (e) { /* 無 */ } };
  return {
    get testOn() { return testOn; }, ALL, DEF, get, applied,
    get packStep() { return testOn && typeof ov.packStep === 'number' ? ov.packStep : null; },
    set packStep(v) { ov.packStep = v; save(); },
    nums() { return ov.nums || (ov.nums = {}); },
    setNum(p, v) { const n = this.nums(); if (v === DEF[p] || v == null) delete n[p]; else n[p] = v; save(); },
    reset() { ov = {}; save(); },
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
  'HOTKEYS.c.cd': 'Ctrl+C 冷卻秒', 'HOTKEYS.z.cd': 'Ctrl+Z 冷卻秒', 'HOTKEYS.z.back': 'Ctrl+Z 倒回幾秒', 'HOTKEYS.b.cd': 'Backspace 冷卻秒', 'HOTKEYS.b.back': 'Backspace 拉回幾秒的路',
  'COMPILE.chance': '色邊：武器帶色邊機率', 'COMPILE.boostMul': '色邊：編譯加速 ×', 'COMPILE.mainMul': '主屬性倍率', 'COMPILE.flatDmg.0': '非色邊屬性遺物傷害 1 階 +', 'COMPILE.flatDmg.1': '非色邊 2 階 +', 'COMPILE.flatDmg.2': '非色邊 3 階 +', 'COMPILE.flatDmg.3': '非色邊 4 階 +', 'COMPILE.flatDmg.4': '非色邊 5 階 +',
  'SYNC.tiers.0': '同頻 1 階格數', 'SYNC.tiers.1': '同頻 2 階格數', 'SYNC.tiers.2': '同頻 3 階格數', 'SYNC.main.0': '同頻 1 階主線 +', 'SYNC.main.1': '同頻 2 階主線 +', 'SYNC.main.2': '同頻 3 階主線 +', 'SYNC.hell.0': '同頻 1 階冥界 +', 'SYNC.hell.1': '同頻 2 階冥界 +', 'SYNC.hell.2': '同頻 3 階冥界 +',
  'FROST_SLOW.pct': '冷凍砲減速 %', 'FROST_SLOW.time': '冷凍砲減速秒數',
  'TALENT_RULES.litStart': '天賦點亮上限：開局', 'TALENT_RULES.litPerBoss': '每首殺一王 +', 'TALENT_RULES.litMax': '天賦點亮上限：最多',
};
// 分組（常用的放最上面）
const CHEAT_GROUPS = [
  { name: '常用數字', open: true, paths: ['FORMULA.startGold', 'FORMULA.startLife', 'FORMULA.hpStart', 'FORMULA.monBase.boss.hp', 'FORMULA.atkPerWave', 'FORMULA.earlyAtkMul', 'SHOP_LOCK.start', 'SHOP_LOCK.max', 'PACK_STEPS.0.0', 'PACK_STEPS.0.1', 'FORMULA.weaponCap', 'FORMULA.maxTier'] },
  { name: '商店階級機率（平衡單07）', pre: ['SHOP_TIER07', 'TIER_PRICE', 'SELL_REFUND', 'BEETLE_GOLD'] },
  { name: '王技能（平衡單09）', pre: ['BOSS_SKILL'] },
  { name: '三個按鍵、編譯／同頻', pre: ['HOTKEYS', 'HOTKEY_UPG', 'COMPILE', 'SYNC', 'FROST_SLOW'] },
  { name: '冥界、奇點', pre: ['HELL', 'SINGULARITY'] },
  { name: '舊的商店機率表（已不用）', pre: ['SHOP_TIER', 'FORMULA.tierFrom'] },
  { name: '王的血量（首通倍率）', pre: ['FORMULA.bossFirst', 'FORMULA.bossRepeat', 'FORMULA.monBase.boss'] },
  { name: '怪物強度（血量、攻擊、速度）', pre: ['FORMULA.hpStart', 'FORMULA.hpGrowth', 'FORMULA.monBase', 'FORMULA.atk', 'FORMULA.early', 'FORMULA.spd', 'FORMULA.berserk', 'FORMULA.count', 'FORMULA.span', 'FORMULA.bossCount', 'ARMOR'] },
  { name: '我方傷害、屬性', pre: ['FORMULA.crit', 'FORMULA.dmg', 'FORMULA.weak', 'FORMULA.resist', 'FORMULA.elem', 'FORMULA.arc', 'FORMULA.adj', 'FORMULA.strike', 'FORMULA.poison', 'FORMULA.shatter', 'FORMULA.curse', 'FORMULA.combo', 'FORMULA.overload', 'FORMULA.c0', 'FORMULA.fire', 'FORMULA.meteor', 'FORMULA.mummy', 'FORMULA.pick'] },
  { name: '基地', pre: ['FORMULA.startLife', 'FORMULA.heal', 'FORMULA.noShield', 'FORMULA.shield'] },
  { name: '算力、晶片、商店', pre: ['FORMULA.startGold', 'FORMULA.shard', 'FORMULA.firstRun', 'FORMULA.price', 'FORMULA.sell', 'FORMULA.weaponCap', 'FORMULA.maxTier', 'SHOP_LOCK', 'RESERVE', 'PACK_STEPS'] },
  { name: '天賦盤規則', pre: ['TALENT_RULES'] },
  { name: '七日登入、廣告、天賦分頁、畫面', pre: ['LOGIN_CHIPS', 'ADS', 'TAL_PAGES', 'ADMIN_ANIM', 'GOLD_CUBE'] },
  { name: '新小怪（N01～N12）', pre: ['NEW_MON'] },
  { name: '小怪技能', pre: ['MON_SKILL'] },
  { name: '章節（王攻擊、抗性、同章新怪）', pre: ['CHAPTERS'] },
  { name: '出怪比例', pre: ['WAVE_MIX', 'MON_MIX'] },
];
function cheatGroupOf(p) {
  for (let i = 1; i < CHEAT_GROUPS.length; i++) if (CHEAT_GROUPS[i].pre.some(x => p === x || p.startsWith(x))) return i;
  return CHEAT_GROUPS.length; // 其他
}

// 面板（遊戲都載完才做）
function cheatMount() {
  if (!document.body.classList.contains('test-on') || document.getElementById('cheatBtn')) return; // 測試模式開著才做（關掉時 .test-only 會藏起來）
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'cheatBtn'; btn.className = 'cheat-btn test-only'; btn.textContent = '🛠'; btn.setAttribute('aria-label', '測試作弊面板');
  btn.addEventListener('click', ev => { ev.stopPropagation(); cheatOpen(); });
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
    return `<label class="ch-row${mod ? ' mod' : ''}"><span class="ch-k">${CHEAT_LABEL[p] || p.replace(/^FORMULA\./, '')}</span>${mod ? `<small class="ch-def">原 ${CHEAT.DEF[p]}</small>` : ''}<input type="number" inputmode="decimal" step="any" data-p="${p}" value="${cur}"></label>`;
  };
  const buckets = CHEAT_GROUPS.map(() => []);
  buckets.push([]);
  for (const p of CHEAT.ALL) buckets[cheatGroupOf(p)].push(p);
  let html = `<div class="ch-head"><button type="button" class="back-btn" id="chClose" aria-label="關閉">‹</button><b>測試作弊面板</b><span class="ch-note">只在測試模式</span></div>
  <div class="ch-body">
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
    if (a === 'hell' || a === 'hellOff') { META.mainClear = a === 'hell'; saveMeta(); if (typeof renderHome === 'function') renderHome(); say(a === 'hell' ? '無盡冥界解鎖了' : '無盡冥界關回去了'); }
    if (a === 'pack') {
      CHEAT.packStep = ev.target.dataset.v === '' ? null : Number(ev.target.dataset.v);
      ov.querySelectorAll('[data-a=pack]').forEach(b => b.classList.toggle('on', b === ev.target));
      say('背包大小下一局生效（按「套用」也會重開）');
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
