// 工單65 B2：關鍵字可以點。卡上上色的關鍵字（火冰毒雷詛咒、編譯邊、同頻…）點了，在卡最下面跳一句白話；數字都從規則讀（ELEM_RULE、TALENT_RULE、FORMULA、SYNC）。
// 用法：kw('fire', '燒') → <span class="kw" data-kw="fire">燒</span>；屬性關鍵字自動用屬性色，其他金色。
const KW_NAME = { fire: '火', ice: '冰', poison: '毒', bolt: '雷', curse: '詛咒', edge: '編譯邊', sync: '同頻', born: '天生屬性', passive: '被動', crit: '暴擊', area: '攻擊範圍', dps: '每秒傷害 A～B', adj: '貼著', weak: '弱點／抗性', money: '算力／資料晶片', armor: '護甲' };
function kwPct(v) { return `${Math.round(v * 1000) / 10}%`; }
function kwSec(v) { return `${Math.round(v * 10) / 10}`; }
// 觸發機率：打仗中照遊戲算好的（procP）；買東西時照現在背包裡的屬性裝備數重算（procP 的 G.elemItems 是上一波開打時算的）
function procNow(el) {
  if (G && G.phase === 'fight' && G.elemItems) return procP(el);
  const n = typeof countElemItems === 'function' && G && G.items ? (countElemItems()[el] || 0) : 0;
  return FORMULA.elemBase.proc + tal(`${el}Proc`) + FORMULA.elemItemProc * n;
}
function kwText(k) {
  const R = ELEM_RULE, TR = TALENT_RULE, P = el => kwPct(procNow(el)), per = kwPct(FORMULA.elemItemProc);
  switch (k) {
    case 'fire': return `打中有 ${P('fire')} 機會點燃：燒 ${kwSec(R.burnTime + tal('burnTime'))} 秒，每秒扣「這一發傷害 × 火的強度」（每跳最少扣 1）。背包裡每件火裝備機率再 +${per}。`;
    case 'ice': return `打中有 ${P('ice')} 機會讓怪變慢 ${kwPct(TR.iceSlow + tal('slowUp'))}（${kwSec(TR.iceSlowTime + tal('slowTime'))} 秒）；打變慢中的怪，傷害再多「冰的強度」。`;
    case 'poison': return `打中有 ${P('poison')} 機會上一層毒（${kwSec(R.poisonTime + tal('poisonTime'))} 秒），最多疊 ${TR.poisonStacks + tal('poisonStack')} 層；每層每秒扣「這一發 × 毒的強度」（每跳最少扣 1）。`;
    case 'bolt': return `打中有 ${P('bolt')} 機會，電再跳到旁邊 ${TR.boltJumps + tal('boltJump')} 隻，每隻扣「這一發 × 雷的強度 × ${FORMULA.arcBase}」。`;
    case 'curse': return `打中有 ${P('curse')} 機會詛咒 ${kwSec(TR.curseTime + tal('curseTime'))} 秒：這隻怪受到的所有傷害 +${kwPct(FORMULA.elemBase.curseVuln + tal('curseVuln'))}（再加詛咒的強度）。`;
    case 'edge': return `武器邊上一條彩色的邊。同色的屬性遺物貼在這條邊上，武器就帶那個屬性。要先點天賦「${COMPILE.names.talent}」。`;
    case 'sync': { const t = SYNC.tiers, m = typeof syncRates === 'function' ? syncRates() : SYNC.main; return `同一個屬性的武器，格子湊滿 ${t.join('／')} 格：那個屬性的武器傷害 +${m.map(kwPct).join('／+')}（別的屬性不加）。`; }
    case 'born': return '這把武器本來就帶的屬性，不能改成別的；貼同色遺物會更強。';
    case 'passive': return '不用做什麼，自己會發生的效果。';
    case 'crit': return `有機率打出加倍傷害（平常 ×${FORMULA.critMultBase}）。開局 0%，要靠荷魯斯之眼、方尖碑或天賦。`;
    case 'area': return '爆炸、光束、扇形打到的大小：小／中／大。只打一隻的武器沒有範圍。';
    case 'dps': return `A＝只打到 1 隻怪；B＝範圍打滿 ${AREA_FULL} 隻（或連鎖跳滿）。火、毒、冰、詛咒照觸發機率算。`;
    case 'adj': return '跟武器有一格邊碰在一起（斜的不算）。';
    case 'weak': return `打怪的弱點屬性傷害 +${kwPct(FORMULA.weak - 1)}；打牠抗的屬性傷害變少（卡上寫幾 %）。`;
    case 'money': return '算力：這一局買東西的錢。資料晶片（晶片）：帶出這一局、拿去點天賦。';
    case 'armor': return '護甲：擋掉一部分傷害；燒、毒不擋。';
  }
  return '';
}
function kw(k, text, cls = '') {
  const el = ELEMS[k] ? k : null;
  return `<span class="kw${cls ? ' ' + cls : ''}" data-kw="${k}"${el ? ` style="color:${ELEMS[el].color}"` : ''}>${text == null ? KW_NAME[k] : text}</span>`;
}
// 點關鍵字：在這張卡最下面跳一句（同一個再點一次收起）
const KW_BOX = '.tip, .ip-box, .mon-card, #monCard, .boss-card, #bossCard, #statsBody, .stats-box, .ad-box';
document.addEventListener('click', ev => {
  const a = ev.target.closest && ev.target.closest('.kw[data-kw]');
  if (!a) return;
  ev.stopPropagation(); ev.preventDefault();
  const box = a.closest(KW_BOX) || a.parentElement;
  let pop = box.querySelector(':scope > .kw-pop');
  const k = a.dataset.kw;
  if (pop && pop.dataset.kw === k) { pop.remove(); return; }
  if (!pop) { pop = document.createElement('div'); pop.className = 'kw-pop'; box.appendChild(pop); }
  pop.dataset.kw = k;
  pop.innerHTML = `<b>${KW_NAME[k] || a.textContent}</b>${kwText(k)}`;
  if (box.id === 'tip' && typeof tipPlace !== 'undefined' && tipPlace) placeTip(tipPlace.x, tipPlace.y, tipPlace.below); // 變高了：重新擺位置
}, true);
