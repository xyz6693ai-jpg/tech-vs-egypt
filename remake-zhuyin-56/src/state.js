// ===== 存檔（全部只在這台手機裡）=====
const KEY = 'kids-zhuyin-56';
const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fresh = () => ({ v: 1, nick: '', setup: false, buddy: '', at: 0, start: 0, asr: false, style: 'A', limit: 8, mute: false, bought: false, trial: false,
  done: {}, mem: {}, named: {}, grown: {}, traced: {}, stickers: [], fed: 0, outfit: '', days: {}, free: [], recs: {}, clone: { status: 'none', got: [] }, day: { d: '', secs: 0, budget: 0, learned: [] }, rest: '' });
let S = fresh();
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 1) S = { ...fresh(), ...o }; } catch (e) { /* 沒有存檔就從頭開始 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 無痕模式：這次玩完就忘 */ } };
const today = () => {
  const d = dayStr();
  if (S.day.d !== d) S.day = { d, secs: 0, budget: S.limit * 60, learned: [] };
  return S.day;
};
const nick = () => S.nick || '小探險家';

// ===== 自動複習：常錯的多出現，學會了慢慢少出 =====
const GAP = [0, 1, 2, 4, 7, 14];           // 連續答對後，隔幾天再出現
const DAY = 864e5;
const mem = k => S.mem[k] || (S.mem[k] = { ok: 0, miss: 0, streak: 0, box: 0, due: 0, last: '', learned: '' });
function mark(k, ok) {
  const m = mem(k), t = today();
  if (ok) {
    m.ok++; m.streak++;
    if (m.last !== t.d) { m.box = Math.min(5, m.box + 1); m.last = t.d; }
    if (m.streak >= 2 || k.startsWith('w:')) S.grown[k] = 1;             // 星球上多長一樣東西，之後不會縮回去
    if (m.streak >= 2 && !m.learned) { m.learned = t.d; if (!t.learned.includes(k)) t.learned.push(k); }
    m.due = Date.now() + (m.learned ? GAP[m.box] * DAY : 0);
  } else {
    m.miss++; m.streak = 0; m.box = 0; m.due = 0; m.last = ''; m.learned = '';
    t.learned = t.learned.filter(x => x !== k);
  }
  save();
}
const need = m => m.miss * 2 - m.ok * .5 + (m.learned ? 0 : 3) + (m.due <= Date.now() ? 2 : 0);
// 挑要複習的：到期的、常錯的排前面
function dueItems(n, test, skip = []) {
  return Object.keys(S.mem).filter(k => test(k) && !skip.includes(k) && (S.mem[k].due <= Date.now() || !S.mem[k].learned))
    .sort((a, b) => need(S.mem[b]) - need(S.mem[a])).slice(0, n);
}
const statusOf = z => !S.mem[z] ? 0 : S.mem[z].learned ? 2 : 1;   // 0 還沒學 1 練習中 2 會了

// ===== 星球進度 =====
const lvKey = (p, l) => `${p}-${l}`;
const doneCount = p => PLANETS[p].levels.filter((_, l) => S.done[lvKey(p, l)]).length;
const planetDone = p => doneCount(p) === PLANETS[p].levels.length;
const paid = p => !!PLANETS[p].free || S.bought || S.trial;
const reached = p => p <= S.start || S.trial || planetDone(p - 1);
const planetOpen = p => reached(p) && paid(p);
const nextLevel = p => { const i = PLANETS[p].levels.findIndex((_, l) => !S.done[lvKey(p, l)]); return i; };
const buddyStage = () => S.fed < 2 ? 0 : S.fed < 8 ? 1 : 2;
const outfitsOpen = () => OUTFITS.filter((_, i) => i === 0 || S.fed >= 8 + i * 3);
const traceOpen = () => S.trial || S.at >= TRACE_FROM || S.start >= TRACE_FROM;
