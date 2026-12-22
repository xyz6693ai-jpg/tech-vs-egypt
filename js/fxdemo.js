/* 工單70 #25：特效總覽（fxall.html）每一格用的「示範模式」：網址 index.html?fxdemo=種類
   用遊戲本身一直打下去，看到的就是遊戲裡真的特效（這個檔不改特效，也不改數字）
   種類：w:武器id（只放那一把）、e:屬性（天生帶那個屬性的武器）、crit（暴擊）、q:章數（那一章的王，王招一直來）
   示範模式不會存任何東西（index.html 最上面把 localStorage 寫入關掉），不會動到玩家存檔 */
'use strict';
(() => {
  const kind = new URLSearchParams(location.search).get('fxdemo');
  if (!kind) return;
  window.FXDEMO = kind;
  document.documentElement.classList.add('fxdemo');
  const [k, v] = kind.split(':');
  const MOBS = ['jackal', 'mummy', 'scarab'];
  const ELEM_GUN = { fire: 'mortar', ice: 'frost', poison: 'swarm', bolt: 'tesla', curse: 'sonic' }; // 天生帶這個屬性的武器
  function setup() {
    META = freshMeta(); META.cuts = ['intro']; META.tut = 1; META.tutRelic = 1; META.tutCtrlC = 1; META.tutDeath = 1; META.runs = 2;
    META.hintSeen = { sync: 1, dps: 1, skill: 1, mlink: 1, more: 1, sell: 1, aimerge: 1 };
    META.qteSeen = {}; for (let i = 1; i <= 12; i++) META.qteSeen[i] = 1;
    META.login = { day: todayStr(), n: 1, got: true };
    AUDIO.mute = true;
    const ls = document.getElementById('loginScreen'); if (ls) ls.classList.add('hidden');
    beginRun(1);
    G.items = [];
    const put = (id, tier, el) => { const sp = findSpot(id); if (!sp) return; const it = makeItem(id, tier, sp.x, sp.y, sp.rot || 0); if (el) it.edge = { cell: 0, dir: 0, el }; G.items.push(it); };
    if (k === 'w') { G.wave = 4; put(v, 3); }
    else if (k === 'e') { G.wave = 4; put(ELEM_GUN[v], 3); procP = () => 1; } // 示範用：每一下都上屬性（遊戲裡看機率）
    else if (k === 'crit') {
      G.wave = 4; G.talLit.push('I13'); put('drone', 3); put('tesla', 3);
      const oh = hit; // 示範用：讓暴擊常常出現（只為了看特效，傷害不照暴擊算）
      hit = function (m, dmg, crit, ...r) { return oh(m, dmg, crit || Math.random() < 0.45, ...r); };
    } else if (k === 'q') {
      G.wave = (+v) * 5; put('drone', 2);
      bossGapLeft = () => 0; // 示範用：王招一個接一個（遊戲裡是隔 8 秒）
      bossStartCharge = () => {}; // 只看王招
    }
    let life = G.maxLife; // 示範用：基地血不會掉到一半以下（不會輸，一直播）
    Object.defineProperty(G, 'life', { configurable: true, get: () => life, set: x => { life = Math.max(x, G.maxLife * 0.5); } });
    showScreen(null); renderUI(); startWave();
    setInterval(tick, 250);
  }
  function tick() {
    if (!G || G.phase !== 'fight') return;
    G.life = G.maxLife;
    if (k === 'q') {
      const b = G.monsters.find(m => isBossM(m));
      if (b) { b.hp = Math.max(b.hp, b.maxHp * 0.5); b.x = Math.max(b.x, FIELD_W * 0.55); if (!G.qte && b.qteT > 1) b.qteT = 1; } // 示範用：王招不用等
      let n = 0; // 小怪最多留 6 隻（王招才是重點，太多手機會卡）
      G.monsters = G.monsters.filter(m => isBossM(m) || (m.x > FIELD_W * 0.25 && ++n <= 6));
      return;
    }
    // 小怪一直補（不讓這一波打完）；走太近的直接拉回右邊，畫面一直有東西打
    for (const m of G.monsters) if (m.x < FIELD_W * 0.3) { m.x = FIELD_W + 20; m.hp = m.maxHp; }
    if (G.monsters.length < 6) spawn(MOBS[(Math.random() * MOBS.length) | 0]);
  }
  function wait() {
    if (document.readyState === 'complete' && typeof beginRun === 'function' && typeof G !== 'undefined') setTimeout(setup, 400);
    else setTimeout(wait, 100);
  }
  wait();
})();
