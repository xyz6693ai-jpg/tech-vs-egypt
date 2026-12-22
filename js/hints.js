// 工單61 B1：藏起來、可以點的地方第一次出現時：輕輕閃一下＋跳一句小提示；看過就不再跳（記在手機 META.hintSeen）
'use strict';
const HINTS = {
  every: 400, show: 3.2, // 幾毫秒找一次；提示留幾秒
  list: [ // 從上往下找，一次只跳一個
    // 工單67：不鎖，只跳小泡泡（各一次）；工單68 #7：排最前面，比「秒傷」那些舊提示先出
    { key: 'sell', sel: '#btnSell', text: '拖到這裡可以賣', when: () => G.phase === 'shop' && (hintPackFull() || !!(drag && drag.moved && drag.it && !drag.fromShop && G.items.includes(drag.it))) },
    { key: 'aimerge', sel: '#btnMerge', text: '一鍵幫你合成', when: () => G.phase === 'shop' && !(drag && drag.it) && hintTwins() },
    { key: 'sync', sel: '#syncLights .sync-light.on', text: '點我看加成'  },
    { key: 'dps', canvas: true, text: '點我看各屬性傷害' },
    { key: 'skill', sel: '.mc-skill:not(.mc-back)', text: '點王招名看怎麼破解' },
    { key: 'mlink', sel: '.mc-link', text: '點名字看這隻怪' },
    { key: 'more', sel: '.tt-more-btn', text: '點這裡看詳細數值' },
  ],
};
let hintNow = null; // { key, el, bubble, t0 }
const HINT_DPS = { dx: 68, dy: 6 }; // 工單63 小修②：秒傷提示泡泡：從秒傷框左下角往右 68（讓開主角血量）、往下 6
function hintSeen(key) { if (!META.hintSeen) META.hintSeen = {}; if (!META.hintSeen[key]) { META.hintSeen[key] = 1; saveMeta(); } }
// 工單67：背包沒有空格了（第一次買滿）；背包裡有兩件一樣、還沒疊起來的
function hintPackFull() { for (const k of G.open) if (!itemAt(k % PACK_COLS, Math.floor(k / PACK_COLS))) return false; return G.items.length > 0; }
function hintTwins() { const mt = maxTier(); return G.items.some(a => a.tier < mt && G.items.some(b => b !== a && b.id === a.id && b.tier === a.tier)); }
function hintVisible(el) {
  if (!el || el.offsetParent === null) return false;
  const r = el.getBoundingClientRect();
  return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight;
}
// 工單68 #3：有彈窗（王卡、道具卡、各種 overlay）蓋著時，泡泡先藏起來、計時暫停；指的東西本身就在那個彈窗裡才照常跳
const HINT_POP = '.overlay:not(.hidden), #tip:not(.hidden), #monCard:not(.hidden)';
function hintCovered(el) { return [...document.querySelectorAll(HINT_POP)].some(p => p.offsetParent !== null && !(el && p.contains(el))); }
function hintClose() {
  if (!hintNow) return;
  if (hintNow.el) hintNow.el.classList.remove('hint-pulse');
  if (hintNow.bubble) hintNow.bubble.remove();
  hintNow = null;
}
function hintBubble(text, rect) { // rect：畫面座標（client）；泡泡放在它上面（上面放不下就放下面）
  const b = document.createElement('div');
  b.className = 'hint-bubble'; b.textContent = text;
  stageEl.appendChild(b);
  const p = toStage(rect.left + rect.width / 2, rect.top), q = toStage(rect.left, rect.bottom);
  const bw = b.offsetWidth, bh = b.offsetHeight, sw = stageEl.offsetWidth;
  let x = Math.max(6, Math.min(sw - bw - 6, p.x - bw / 2)), y = p.y - bh - 8, below = false;
  if (y < SAFE.t + 4) { y = q.y + 8; below = true; }
  b.style.left = `${x}px`; b.style.top = `${y}px`;
  b.style.setProperty('--ax', `${Math.max(10, Math.min(bw - 10, p.x - x))}px`);
  b.classList.toggle('below', below);
  return b;
}
function hintTick() {
  if (typeof META === 'undefined' || !META || document.body.classList.contains('layout-on')) return;
  if (hintNow) {
    const cov = hintCovered(hintNow.el);
    if (hintNow.bubble) hintNow.bubble.style.visibility = cov ? 'hidden' : '';
    if (cov) { hintNow.t0 += HINTS.every; return; } // 工單68 #3：被彈窗蓋住的時間不算
    if (performance.now() - hintNow.t0 > HINTS.show * 1000 || (hintNow.el && !hintVisible(hintNow.el))) hintClose(); return;
  }
  if (typeof testMode !== 'undefined' && testMode.noHints) return;
  if (typeof tutLock !== 'undefined' && tutLock) return; // 工單67：鎖住的教學在跑：不跳泡泡
  if (SCREENS.some(k => !$(k).classList.contains('hidden')) || !$('loginScreen').classList.contains('hidden')) return; // 主畫面、天賦頁、登入獎勵蓋著的時候不跳
  const seen = META.hintSeen || {};
  for (const h of HINTS.list) {
    if (seen[h.key]) continue;
    if (h.canvas) { // 主角頭上秒傷（畫在戰場畫布上）
      if (!(G && G.phase === 'shop' && fieldK < 0.05 && dpsHud.hit && !(G.table && G.table.length)) || !hintVisible(fieldCanvas) || hintCovered(null)) continue;
      const fr = fieldCanvas.getBoundingClientRect(), k = fr.width / FIELD_W, hh = dpsHud.hit;
      hintNow = { key: h.key, el: null, t0: performance.now(), canvas: true };
      hintNow.bubble = hintBubble(h.text, { left: fr.left + hh.x0 * k, top: fr.top + hh.y0 * k, width: (hh.x1 - hh.x0) * k, height: (hh.y1 - hh.y0) * k, bottom: fr.top + hh.y1 * k });
      // 工單62 小修②：放在秒傷數字右邊（原本放下面會蓋住主角血量），箭頭朝左
      // 工單63 小修②：右邊會蓋到「下一波」框 → 改放秒傷下面、主角血量的右邊，「下一波」框有開就再往下讓開；箭頭朝上指回秒傷
      const r2 = hintNow.bubble, p1 = toStage(fr.left + hh.x0 * k, fr.top + hh.y1 * k), pR = toStage(fr.left + hh.x1 * k, 0);
      const mc = $('monCard'), mr = mc && !mc.classList.contains('hidden') && mc.offsetParent ? mc.getBoundingClientRect() : null;
      const x = p1.x + HINT_DPS.dx; let y = p1.y + HINT_DPS.dy;
      if (mr) { const m = toStage(mr.left, mr.bottom); if (x + r2.offsetWidth > m.x - 4) y = Math.max(y, m.y + 10); }
      r2.classList.add('below'); r2.style.left = `${x}px`; r2.style.top = `${y}px`;
      r2.style.setProperty('--ax', `${Math.max(10, Math.min(r2.offsetWidth - 10, (pR.x - 14) - x))}px`);
      hintSeen(h.key); return;
    }
    if (h.when && !h.when()) continue;
    const el = [...document.querySelectorAll(h.sel)].find(e => hintVisible(e) && !hintCovered(e));
    if (!el) continue;
    el.classList.add('hint-pulse');
    hintNow = { key: h.key, el, t0: performance.now(), bubble: hintBubble(h.text, el.getBoundingClientRect()) };
    hintSeen(h.key); return;
  }
}
setInterval(hintTick, HINTS.every);
document.addEventListener('pointerdown', () => { if (hintNow && performance.now() - hintNow.t0 > 300) hintClose(); }, true);
