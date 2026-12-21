/* 工單66：音效
   工單74：首次解鎖後背景載入 MP3，尚未就緒或失敗時即時合成。
   規則（工單66）：同一個聲音 0.05 秒內只播一次；同時最多 8 個聲音；武器開火很多時音量自動壓低；
   iPhone 第一次點畫面才解鎖、切出去再回來會恢復；省電畫質不影響音效。 */
'use strict';
const SFX_RULE = {
  gap: 0.05,        // 同一個聲音幾秒內只播一次
  maxVoices: 8,     // 同時最多幾個聲音
  fireWin: 0.3,     // 武器開火：算最近幾秒內開了幾槍
  fireDuck: 0.5,    // 開火越多越小聲：音量 ÷ (1 + 最近槍數 × 這個)^0.5
  lowLife: 0.25,    // 基地血量低於幾成響一次警告（回到這條線以上才會再響）
  master: 0.9,      // 總音量
};
const AUDIO_KEY = 'phk-audio';
const AUDIO = (() => { // 音效、音樂音量（0～1）、靜音：記在手機
  const d = { sfx: 0.8, music: 0.6, mute: false };
  try { return Object.assign(d, JSON.parse(localStorage.getItem(AUDIO_KEY)) || {}); } catch (e) { return d; }
})();
function audioSave() { try { localStorage.setItem(AUDIO_KEY, JSON.stringify(AUDIO)); } catch (e) { /* 無 */ } }

let AC = null, SFX_BUS = null, MUSIC_BUS = null, OUT = null, NOISE = null, audioReady = false;
function audioUnlock() {
  try {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      AC = new C();
      const comp = AC.createDynamicsCompressor(); // 壓一下，很多聲音疊在一起也不會爆音
      comp.threshold.value = -18; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
      const master = AC.createGain(); master.gain.value = SFX_RULE.master;
      comp.connect(master); master.connect(AC.destination);
      SFX_BUS = AC.createGain(); SFX_BUS.connect(comp);
      MUSIC_BUS = AC.createGain(); MUSIC_BUS.connect(master);
      audioApplyVol();
      const len = AC.sampleRate, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = sRand() * 2 - 1;
      NOISE = buf;
      setTimeout(loadSfx, 0);
    }
    if (!audioReady) { // iPhone：在點畫面那一下先放一段無聲的，聲音才會打開
      const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, AC.sampleRate); s.connect(AC.destination); s.start(0);
    }
    if (AC.state !== 'running' && !document.hidden) AC.resume().then(() => { audioReady = true; }, () => {});
    else audioReady = AC.state === 'running';
  } catch (e) { /* 沒有聲音也沒關係 */ }
}
function audioApplyVol() {
  if (!AC) return;
  const t = AC.currentTime;
  SFX_BUS.gain.setTargetAtTime(AUDIO.mute ? 0 : AUDIO.sfx, t, 0.02);
  MUSIC_BUS.gain.setTargetAtTime(AUDIO.mute ? 0 : AUDIO.music, t, 0.02);
  if (MUSIC.el) MUSIC.el.volume = AUDIO.mute ? 0 : AUDIO.music;
}
// 每次點畫面都試著解鎖／恢復（iPhone 來電、切出去回來後聲音會被暫停）
['pointerdown', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, audioUnlock, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => {
  if (!AC) return;
  if (document.hidden) { AC.suspend().catch(() => {}); if (MUSIC.el) MUSIC.el.pause(); }
  else { AC.resume().catch(() => {}); if (MUSIC.el && MUSIC.on) MUSIC.el.play().catch(() => {}); }
});
window.addEventListener('pageshow', () => { if (AC && !document.hidden) AC.resume().catch(() => {}); });

// 音樂：之後董事長用 Suno 做，先留位置（檔案放 audio/，呼叫 musicPlay('audio/bgm_home.mp3')）
const MUSIC = { el: null, on: false, src: '' };
function musicPlay(src) {
  if (!src) return musicStop();
  if (!MUSIC.el) { MUSIC.el = new Audio(); MUSIC.el.loop = true; }
  if (MUSIC.src !== src) { MUSIC.src = src; MUSIC.el.src = src; }
  MUSIC.on = true; MUSIC.el.volume = AUDIO.mute ? 0 : AUDIO.music;
  MUSIC.el.play().catch(() => {});
}
function musicStop() { MUSIC.on = false; if (MUSIC.el) MUSIC.el.pause(); }

/* ---------------- 合成小工具 ---------------- */
const SPV = v => Math.max(0.0001, v);
let sSeed = 2463534242; // 音效自己的亂數（不動到遊戲的 Math.random）
function sRand() { sSeed ^= sSeed << 13; sSeed ^= sSeed >>> 17; sSeed ^= sSeed << 5; return (sSeed >>> 0) / 4294967296; }
function envG(t, a, d, v) { const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(SPV(v), t + Math.max(0.001, a)); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; }
function biq(type, f, q, f2, t, dur) { const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; if (f2) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(SPV(f2), t + dur); } return b; }
// 音：{ t, type, f, f2, dur, v, a, lp, vib:[頻率,深度] }
function sTone(o) {
  const t = o.t, dur = o.dur || 0.2, a = o.a || 0.004, osc = AC.createOscillator();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(SPV(o.f2), t + dur);
  let node = osc;
  if (o.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + a + dur + 0.05); }
  if (o.lp) { const f = biq('lowpass', o.lp, o.q); node.connect(f); node = f; }
  const g = envG(t, a, dur, o.v || 0.2); node.connect(g); g.connect(OUT);
  osc.start(t); osc.stop(t + a + dur + 0.05);
}
// 雜音：{ t, dur, v, a, ft, f, f2, q }
function sNoise(o) {
  const t = o.t, dur = o.dur || 0.2, a = o.a || 0.002, s = AC.createBufferSource();
  s.buffer = NOISE;
  const f = biq(o.ft || 'bandpass', o.f || 1500, o.q || 1, o.f2, t, dur), g = envG(t, a, dur, o.v || 0.2);
  s.connect(f); f.connect(g); g.connect(OUT);
  s.start(t, sRand() * 0.5); s.stop(t + a + dur + 0.05);
}
// FM：電流、金屬聲
function sFm(o) {
  const t = o.t, dur = o.dur || 0.2, c = AC.createOscillator(), m = AC.createOscillator(), mg = AC.createGain();
  c.type = o.type || 'sine'; c.frequency.setValueAtTime(o.f, t); if (o.f2) c.frequency.exponentialRampToValueAtTime(SPV(o.f2), t + dur);
  m.frequency.value = o.mf; mg.gain.setValueAtTime(o.idx, t); if (o.idx2 != null) mg.gain.exponentialRampToValueAtTime(SPV(o.idx2), t + dur);
  m.connect(mg); mg.connect(c.frequency);
  let node = c; if (o.lp) { const f = biq('lowpass', o.lp); c.connect(f); node = f; }
  const g = envG(t, o.a || 0.003, dur, o.v || 0.2); node.connect(g); g.connect(OUT);
  c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05);
}
function sBell(t, f, dur, v, parts = [1, 2.76, 5.4]) { parts.forEach((k, i) => sTone({ t, f: f * k, dur: dur / (1 + i * 0.6), v: v / (1 + i * 1.4) })); }
function sCrackle(t, dur, n, v, f = 3000, q = 1) { for (let i = 0; i < n; i++) sNoise({ t: t + sRand() * dur, dur: 0.008 + sRand() * 0.02, v: v * (0.5 + sRand() * 0.5), f: f * (0.7 + sRand() * 0.6), q }); }
function sArp(t, notes, step, o) { notes.forEach((f, i) => sTone(Object.assign({ dur: step * 1.6 }, o, { t: t + i * step, f }))); }
const NT = { C4: 261.63, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };

/* ---------------- 每個聲音：名字、什麼時候響、怎麼做（len＝大約幾秒，算同時幾個聲音用） ----------------
   src：來源；lic：授權。全部是這個專案用程式合成的原創聲音。 */
const SFX_SRC = '程式合成（Web Audio，本專案原創）', SFX_LIC = '自有，可商用，不用署名';
const SFX_DEF = {
  crit: { file: 'audio/sfx/crit.mp3', g: '戰鬥', name: '暴擊', when: '武器暴擊', len: 0.3, fn: t => sTone({ t, f: 1500, f2: 180, dur: 0.16, v: 0.13 }) },
  merge5: { file: 'audio/sfx/merge5.mp3', g: '商店', name: '傳說合成', when: '合成出五階', len: 1.5, fn: t => SFX_DEF.merge.fn(t, { big: true }) },
  monHit: { file: 'audio/sfx/monHit.mp3', g: '戰鬥', name: '小怪受擊', when: '小怪受傷', gap: 0.08, fire: true, len: 0.1, fn: t => sNoise({ t, dur: 0.06, f: 800, v: 0.06 }) },
  monDie: { file: 'audio/sfx/monDie.mp3', g: '戰鬥', name: '小怪死亡', when: '擊倒小怪', gap: 0.08, fire: true, len: 0.3, fn: t => sTone({ t, f: 320, f2: 60, dur: 0.2, v: 0.07 }) },
  slotOpen: { file: 'audio/sfx/slotOpen.mp3', g: '商店', name: '擴格', when: '背包或商店擴充', len: 0.6, fn: t => sArp(t, [440, 880], 0.1, { v: 0.08 }) },
  talentOn: { file: 'audio/sfx/talentOn.mp3', g: '介面', name: '天賦', when: '點亮天賦', len: 0.6, fn: t => sArp(t, [523, 659, 784], 0.09, { v: 0.08 }) },
  chipGet: { file: 'audio/sfx/chipGet.mp3', g: '介面', name: '晶片', when: '結算或登入獲得晶片', len: 0.5, fn: t => sArp(t, [988, 1319], 0.08, { v: 0.07 }) },
  pickPatch: { file: 'audio/sfx/pickPatch.mp3', g: '介面', name: '補丁', when: '確認三選一', len: 0.4, fn: t => sTone({ t, f: 400, f2: 900, dur: 0.2, v: 0.08 }) },
  endless: { file: 'audio/sfx/endless.mp3', g: '戰鬥', name: '無盡冥界', when: '首次通關解鎖', len: 2, fn: t => sArp(t, [220, 330, 440, 660, 880], 0.22, { v: 0.12 }) },
  // 1. 介面
  tap:      { file: 'audio/sfx/tap.mp3', g: '介面', name: '按鈕點擊', when: '點任何按鈕（同一下有別的聲音就不響）', len: 0.05, fn: t => { sNoise({ t, dur: 0.012, v: 0.16, ft: 'highpass', f: 3000 }); sTone({ t, f: 1000, dur: 0.02, v: 0.07 }); } },
  open:     { file: 'audio/sfx/open.mp3', g: '介面', name: '打開面板', when: '打開設定、基地數值、輸出統計、機率表、廣告、登入等小視窗', len: 0.15, fn: t => { sTone({ t, type: 'triangle', f: 520, f2: 880, dur: 0.1, v: 0.12 }); sNoise({ t, dur: 0.06, v: 0.04, ft: 'highpass', f: 5000 }); } },
  close:    { file: 'audio/sfx/close.mp3', g: '介面', name: '關閉面板', when: '關掉上面那些小視窗', len: 0.12, fn: t => { sTone({ t, type: 'triangle', f: 760, f2: 420, dur: 0.09, v: 0.1 }); } },
  err:      { file: 'audio/sfx/err.mp3', g: '介面', name: '錯誤', when: '算力不夠、武器已滿、次數用完、還沒解鎖這類跳出的提示', len: 0.2, fn: t => { sTone({ t, type: 'square', f: 220, dur: 0.07, v: 0.07, lp: 1400 }); sTone({ t: t + 0.08, type: 'square', f: 165, dur: 0.1, v: 0.07, lp: 1400 }); } },
  // 2. 商店與背包
  buy:      { file: 'audio/sfx/buy.mp3', g: '商店背包', name: '買', when: '買下一件道具（點買或拖進背包）', len: 0.2, fn: t => { sTone({ t, type: 'square', f: 1000, dur: 0.04, v: 0.06, lp: 4000 }); sTone({ t: t + 0.05, type: 'triangle', f: 1500, dur: 0.1, v: 0.13 }); } },
  sell:     { file: 'audio/sfx/sell.mp3', g: '商店背包', name: '賣（叮錢聲）', when: '賣掉道具', len: 0.25, fn: t => { sTone({ t, f: 1320, dur: 0.06, v: 0.14 }); sTone({ t: t + 0.06, f: 1760, dur: 0.14, v: 0.14 }); } },
  reroll:   { file: 'audio/sfx/reroll.mp3', g: '商店背包', name: '刷新', when: '按刷新商店', len: 0.25, fn: t => { for (let i = 0; i < 5; i++) sTone({ t: t + i * 0.035, type: 'square', f: 900 + i * 220, dur: 0.025, v: 0.05, lp: 5000 }); sNoise({ t, dur: 0.18, v: 0.05, f: 800, f2: 4000, q: 2 }); } },
  lock:     { g: '商店背包', name: '鎖定', when: '鎖住或打開商店一格', len: 0.12, fn: t => { sNoise({ t, dur: 0.015, v: 0.2, f: 2600, q: 4 }); sTone({ t: t + 0.02, type: 'square', f: 700, dur: 0.05, v: 0.05, lp: 2500 }); } },
  pick:     { g: '商店背包', name: '拿起道具', when: '在背包、暫存區、商店開始拖一件道具', len: 0.08, fn: t => { sTone({ t, type: 'triangle', f: 380, f2: 620, dur: 0.06, v: 0.12 }); } },
  drop:     { g: '商店背包', name: '放下道具', when: '道具放進背包或暫存區（放得下）', len: 0.12, fn: t => { sTone({ t, f: 230, f2: 160, dur: 0.08, v: 0.22 }); sNoise({ t, dur: 0.03, v: 0.08, ft: 'lowpass', f: 1500 }); } },
  bounce:   { g: '商店背包', name: '放不下彈回', when: '拖到放不下的地方，道具彈回原位', len: 0.2, fn: t => { sTone({ t, type: 'triangle', f: 300, f2: 520, dur: 0.07, v: 0.14 }); sTone({ t: t + 0.08, type: 'triangle', f: 420, f2: 260, dur: 0.09, v: 0.11 }); } },
  merge:    { file: 'audio/sfx/merge.mp3', g: '商店背包', name: '合成（升階）', when: '兩件一樣的合成升一階（合到 5 階多一聲鈴）', len: 0.5, fn: (t, o) => {
    sNoise({ t, dur: 0.14, v: 0.08, f: 500, f2: 4000, q: 2 });
    sArp(t + 0.1, [NT.C5, NT.E5, NT.G5, NT.C6], 0.055, { type: 'triangle', v: 0.13, dur: 0.16 });
    if (o && o.big) [NT.C6, NT.E6, NT.G6].forEach((f, i) => sBell(t + 0.35 + i * 0.07, f, 0.4, 0.07));
  } },
  edge:     { g: '商店背包', name: '編譯邊亮起', when: '剛放上去的道具讓一條編譯邊亮起來', len: 0.35, fn: t => { sTone({ t, type: 'triangle', f: 523, f2: 1046, dur: 0.16, v: 0.16 }); sBell(t + 0.12, 2093, 0.25, 0.06); } },
  sync:     { g: '商店背包', name: '同頻燈亮一格', when: '同屬性武器多一格（越接近下一階音越高）', len: 0.12, fn: (t, o) => { const k = o && o.step != null ? o.step : 0; sTone({ t, type: 'triangle', f: [NT.C5, NT.E5, NT.G5][k % 3], dur: 0.08, v: 0.12 }); } },
  syncFull: { g: '商店背包', name: '同頻升階（和弦）', when: '同屬性湊滿 3／6／9 格升一階', len: 0.6, fn: t => { for (const f of [NT.C5, NT.E5, NT.G5, NT.C6]) sTone({ t, type: 'triangle', f, dur: 0.45, v: 0.07, a: 0.01 }); sBell(t + 0.05, NT.G6, 0.4, 0.05); } },
  takeAll:  { g: '商店背包', name: '全部拿出', when: '按「全部拿出」', len: 0.3, fn: t => { sNoise({ t, dur: 0.22, v: 0.12, f: 3000, f2: 600, q: 1.5 }); for (let i = 0; i < 3; i++) sTone({ t: t + i * 0.05, f: 300 - i * 40, dur: 0.05, v: 0.1 }); } },
  // 3. 戰鬥
  wave:     { file: 'audio/sfx/wave.mp3', g: '戰鬥', name: '每一波開始', when: '按開打', len: 0.4, fn: t => { sTone({ t, f: 100, f2: 50, dur: 0.15, v: 0.32 }); sTone({ t: t + 0.12, type: 'square', f: 880, dur: 0.12, v: 0.05, lp: 3000 }); } },
  clear:    { file: 'audio/sfx/clear.mp3', g: '戰鬥', name: '每一波打完', when: '一般波打完（入侵下一層）', len: 0.4, fn: t => { sArp(t, [NT.G5, NT.C6, NT.E6], 0.07, { type: 'square', v: 0.045, lp: 3000, dur: 0.11 }); } },
  hurt:     { file: 'audio/sfx/hurt.mp3', g: '戰鬥', name: '主角受傷', when: '怪打到基地（最多每 0.15 秒一聲）', len: 0.18, gap: 0.15, fn: t => { sTone({ t, f: 125, f2: 58, dur: 0.14, v: 0.3 }); sNoise({ t, dur: 0.07, v: 0.1, ft: 'lowpass', f: 900 }); } },
  lowLife:  { g: '戰鬥', name: '基地快沒血', when: `基地血量掉到 ${Math.round(SFX_RULE.lowLife * 100)}% 以下響一次（回到這條線以上才會再響）`, len: 1.0, pri: true, fn: t => { for (const d of [0, 0.32]) { sTone({ t: t + d, f: 82, f2: 62, dur: 0.24, v: 0.35 }); sTone({ t: t + d, type: 'sawtooth', f: 164, dur: 0.22, v: 0.05, lp: 500 }); } } },
  lose:     { file: 'audio/sfx/lose.mp3', g: '戰鬥', name: '死掉', when: '基地被打爆（輸了）', len: 0.9, pri: true, fn: t => { sTone({ t, f: 600, f2: 55, dur: 0.75, v: 0.16 }); sCrackle(t, 0.2, 6, 0.12, 3000); sNoise({ t: t + 0.6, dur: 0.15, v: 0.06, ft: 'lowpass', f: 600 }); } },
  win:      { file: 'audio/sfx/win.mp3', g: '戰鬥', name: '過關', when: '打倒這一章的王、破解封印', len: 0.9, pri: true, fn: t => { sArp(t, [NT.C5, NT.E5, NT.G5], 0.1, { type: 'square', v: 0.06, lp: 2500, dur: 0.12 }); sTone({ t: t + 0.3, type: 'square', f: NT.C6, dur: 0.45, v: 0.07, lp: 2500 }); [NT.E6, NT.G6].forEach((f, i) => sBell(t + 0.32 + i * 0.08, f, 0.4, 0.05)); } },
  // 4. 武器開火（很短；很多一起響時自動變小聲）
  w_drone:  { file: 'audio/sfx/w_drone.mp3', g: '武器', name: '無人機', when: '無人機開火', len: 0.1, fire: true, fn: t => { sTone({ t, type: 'square', f: 1500, f2: 480, dur: 0.07, v: 0.08, lp: 4200 }); } },
  w_dog:    { file: 'audio/sfx/w_dog.mp3', g: '武器', name: '機械狗', when: '機械狗撲咬', len: 0.1, fire: true, fn: t => { sNoise({ t, dur: 0.04, v: 0.2, f: 2600, q: 3 }); sTone({ t, type: 'square', f: 190, f2: 90, dur: 0.06, v: 0.08, lp: 1200 }); } },
  w_spider: { file: 'audio/sfx/w_spider.mp3', g: '武器', name: '機械蜘蛛（雷射）', when: '機械蜘蛛射光束', len: 0.16, fire: true, fn: t => { sTone({ t, f: 2100, f2: 320, dur: 0.14, v: 0.12 }); } },
  w_tesla:  { file: 'audio/sfx/w_tesla.mp3', g: '武器', name: '特斯拉線圈', when: '特斯拉放電弧', len: 0.16, fire: true, fn: t => { sCrackle(t, 0.12, 7, 0.2, 3200, 0.8); } },
  w_mortar: { file: 'audio/sfx/w_mortar.mp3', g: '武器', name: '迫擊砲', when: '迫擊砲發射', len: 0.2, fire: true, fn: t => { sTone({ t, f: 150, f2: 48, dur: 0.18, v: 0.3 }); sNoise({ t, dur: 0.1, v: 0.14, ft: 'lowpass', f: 900 }); } },
  w_swarm:  { file: 'audio/sfx/w_swarm.mp3', g: '武器', name: '蜂群無人機', when: '蜂群放出小蜂', len: 0.16, fire: true, fn: t => { for (let i = 0; i < 3; i++) sTone({ t: t + i * 0.04, f: 2500 - i * 150, f2: 1200, dur: 0.035, v: 0.07 }); } },
  w_frost:  { file: 'audio/sfx/w_frost.mp3', g: '武器', name: '冷凍砲', when: '冷凍砲射冰錐', len: 0.18, fire: true, fn: t => { sBell(t, 2600, 0.16, 0.08); sNoise({ t, dur: 0.12, v: 0.06, ft: 'highpass', f: 4500 }); } },
  w_sonic:  { file: 'audio/sfx/w_sonic.mp3', g: '武器', name: '聲波塔', when: '聲波塔震一圈', len: 0.2, fire: true, fn: t => { sTone({ t, f: 900, f2: 150, dur: 0.18, v: 0.13 }); sTone({ t, type: 'triangle', f: 450, f2: 75, dur: 0.18, v: 0.07 }); } },
  w_drill:  { file: 'audio/sfx/w_drill.mp3', g: '武器', name: '電漿鑽頭', when: '電漿鑽頭鑽出去', len: 0.2, fire: true, fn: t => { sNoise({ t, dur: 0.18, v: 0.13, f: 800, f2: 2400, q: 5, a: 0.01 }); sTone({ t, f: 300, dur: 0.16, v: 0.06 }); } },
  w_sat:    { file: 'audio/sfx/w_sat.mp3', g: '武器', name: '衛星光炮', when: '衛星光炮從天上打一道光', len: 0.3, fire: true, fn: t => { sTone({ t, f: 2200, f2: 220, dur: 0.26, v: 0.1 }); sNoise({ t: t + 0.05, dur: 0.2, v: 0.1, ft: 'lowpass', f: 1200, f2: 200 }); } },
  // 5. 屬性受擊（跟特效庫「閃一下」同一時間）
  e_fire:   { file: 'audio/sfx/e_fire.mp3', g: '屬性', name: '火（燒起來）', when: '觸發燒', len: 0.2, fire: true, fn: t => { sNoise({ t, dur: 0.18, v: 0.16, f: 600, f2: 1300, q: 0.8, a: 0.02 }); } },
  e_ice:    { file: 'audio/sfx/e_ice.mp3', g: '屬性', name: '冰（變慢）', when: '觸發變慢', len: 0.2, fire: true, fn: t => { for (let i = 0; i < 3; i++) sTone({ t: t + i * 0.035, f: 2200 + sRand() * 1800, dur: 0.04, v: 0.07 }); } },
  e_poison: { file: 'audio/sfx/e_poison.mp3', g: '屬性', name: '毒（上毒）', when: '觸發上毒', len: 0.2, fire: true, fn: t => { for (const d of [0, 0.06]) sTone({ t: t + d, f: 280 + d * 900, f2: 620 + d * 900, dur: 0.045, v: 0.11 }); } },
  e_bolt:   { file: 'audio/sfx/e_bolt.mp3', g: '屬性', name: '雷（電弧跳）', when: '觸發雷跳到旁邊的怪', len: 0.15, fire: true, fn: t => { sCrackle(t, 0.05, 6, 0.22, 4000, 0.7); sTone({ t, f: 160, f2: 70, dur: 0.09, v: 0.13 }); } },
  e_curse:  { file: 'audio/sfx/e_curse.mp3', g: '屬性', name: '詛咒（易傷）', when: '觸發詛咒', len: 0.25, fire: true, fn: t => { sTone({ t, type: 'triangle', f: 420, f2: 280, dur: 0.22, v: 0.1, vib: [9, 25], a: 0.02 }); } },
  // 6. 王
  bossIn:   { file: 'audio/sfx/bossIn.mp3', g: '王', name: '王登場', when: '王出場特寫', len: 1.2, pri: true, fn: t => { for (const d of [0, 0.25]) sTone({ t: t + d, f: 90, f2: 45, dur: 0.14, v: 0.4 }); for (const f of [110, 165]) sTone({ t: t + 0.4, type: 'sawtooth', f, dur: 0.7, v: 0.08, lp: 800, a: 0.08 }); sTone({ t: t + 0.4, f: 200, f2: 600, dur: 0.4, v: 0.06, a: 0.05 }); } },
  scan:     { file: 'audio/sfx/scan.mp3', g: '王', name: '王放招前掃描鎖定', when: '王招開始掃描（可以按 Ctrl+C 的那段）', len: 0.6, pri: true, fn: t => { for (let i = 0; i < 4; i++) sTone({ t: t + i * 0.11, type: 'square', f: i % 2 ? 1320 : 990, dur: 0.05, v: 0.05, lp: 4000 }); sTone({ t, f: 400, f2: 1600, dur: 0.45, v: 0.04 }); } },
  ctrlcOk:  { file: 'audio/sfx/ctrlcOk.mp3', g: '王', name: 'Ctrl+C 打斷成功', when: 'Ctrl+C 打斷王的蓄力或王招', len: 0.4, pri: true, fn: t => { sTone({ t, type: 'square', f: 1200, dur: 0.06, v: 0.07, lp: 5000 }); sTone({ t: t + 0.07, type: 'square', f: 300, dur: 0.06, v: 0.07, lp: 5000 }); sTone({ t: t + 0.14, type: 'square', f: 1200, dur: 0.08, v: 0.07, lp: 5000 }); sCrackle(t, 0.2, 6, 0.12, 4000); } },
  ctrlcFail:{ g: '王', name: '沒打斷', when: 'Ctrl+C 按太早、太晚，或現在打斷不了', len: 0.4, pri: true, fn: t => { sTone({ t, type: 'triangle', f: 185, dur: 0.12, v: 0.15 }); sTone({ t: t + 0.12, type: 'triangle', f: 112, dur: 0.22, v: 0.15 }); } },
  bossDie:  { file: 'audio/sfx/bossDie.mp3', g: '王', name: '王死', when: '打倒王', len: 1.0, pri: true, fn: t => { sNoise({ t, dur: 0.6, v: 0.3, ft: 'lowpass', f: 1500, f2: 150 }); sTone({ t, f: 95, f2: 30, dur: 0.55, v: 0.35 }); sCrackle(t + 0.1, 0.4, 10, 0.12, 3500); } },
  qteAlert: { file: 'audio/sfx/qteAlert.mp3', g: '王', name: '王招放出來', when: '掃描結束、王招開始（原本的嗶聲搬過來）', len: 0.25, pri: true, fn: t => { for (const [i, f] of [[0, 690], [1, 390]]) sTone({ t: t + i * 0.075, type: 'square', f, dur: 0.16, v: 0.06 }); } },
  qteTap:   { g: '王', name: '王招點中', when: '王招裡點中、做對一步（原本的嗶聲搬過來）', len: 0.08, fn: t => { sTone({ t, f: 860, dur: 0.06, v: 0.06 }); } },
  qteWin:   { file: 'audio/sfx/qteWin.mp3', g: '王', name: '王招破解成功', when: '王招限時內解完（原本的嗶聲搬過來）', len: 0.4, pri: true, fn: t => { [440, 660, 880, 1320].forEach((f, i) => sTone({ t: t + i * 0.075, f, dur: 0.18, v: 0.08 })); } },
  qteFail:  { file: 'audio/sfx/qteFail.mp3', g: '王', name: '王招失敗／點錯', when: '王招沒解完、或點錯拖錯（原本的嗶聲搬過來）', len: 0.3, pri: true, fn: t => { [185, 112].forEach((f, i) => sTone({ t: t + i * 0.075, f, dur: 0.2, v: 0.08 })); } },
};
for (const d of Object.values(SFX_DEF)) { d.src = d.file ? d.file : SFX_SRC; d.lic = d.file ? '工單74 提供素材' : SFX_LIC; }

async function loadSfx() {
  for (const d of Object.values(SFX_DEF)) {
    if (!d.file) continue;
    try {
      const res = await fetch(d.file + '?v=' + window.GAME_V);
      if (!res.ok) continue;
      const data = await res.arrayBuffer();
      d.buffer = await new Promise((ok, fail) => AC.decodeAudioData(data, ok, fail));
    } catch (e) { /* 個別檔案失敗不影響其他音效 */ }
  }
 }
// 武器 id → 開火聲
const SFX_WEAPON = { drone: 'w_drone', dog: 'w_dog', laser: 'w_spider', tesla: 'w_tesla', mortar: 'w_mortar', swarm: 'w_swarm', frost: 'w_frost', sonic: 'w_sonic', drill: 'w_drill', sat: 'w_sat' };

/* ---------------- 播放（限流） ---------------- */
const sfxLast = {}, sfxVoices = [], sfxFires = [];
let sfxAnyAt = -9, sfxStat = { played: 0, skipped: 0 };
function sfx(name, opt) {
  const d = SFX_DEF[name];
  if (!d || !AC || !audioReady || AUDIO.mute || AUDIO.sfx <= 0 || AC.state !== 'running') return false;
  const now = AC.currentTime;
  if (now - (sfxLast[name] == null ? -9 : sfxLast[name]) < (d.gap || SFX_RULE.gap)) { sfxStat.skipped++; return false; }
  while (sfxVoices.length && sfxVoices[0].end <= now) sfxVoices.shift();
  if (sfxVoices.length >= SFX_RULE.maxVoices) {
    // 王招、警告等優先音效可取代一個普通聲部，但不能超過八聲。
    const victim = d.pri ? sfxVoices.findIndex(v => !v.pri) : -1;
    if (victim < 0) { sfxStat.skipped++; return false; }
    sfxVoices.splice(victim, 1)[0].gain.disconnect();
  }
  let k = 1;
  if (d.fire) { // 開火、屬性：最近槍越多越小聲
    while (sfxFires.length && sfxFires[0] < now - SFX_RULE.fireWin) sfxFires.shift();
    k = 1 / Math.sqrt(1 + sfxFires.length * SFX_RULE.fireDuck);
    sfxFires.push(now);
  }
  sfxLast[name] = now; sfxAnyAt = now;
  const duration = d.buffer ? d.buffer.duration : (d.len || 0.2);
  const end = now + duration + 0.005;
  try {
    const g = AC.createGain(); g.gain.value = k; g.connect(SFX_BUS);
    OUT = g;
    if (d.buffer) {
      const src = AC.createBufferSource();
      src.buffer = d.buffer;
      src.connect(g);
      src.start(now + 0.005);
    } else d.fn(now + 0.005, opt || {});
    setTimeout(() => { try { g.disconnect(); } catch (e) { /* 無 */ } }, (duration + 0.5) * 1000);
    let i = sfxVoices.length;
    while (i > 0 && sfxVoices[i - 1].end > end) i--;
    sfxVoices.splice(i, 0, { end, gain: g, pri: d.pri });
    sfxStat.played++;
  } catch (e) { return false; }
  return true;
}
// 試聽（values.html 音效表用）：不管限流
function sfxPreview(name) { audioUnlock(); const go = () => { delete sfxLast[name]; audioReady = true; sfx(name); }; if (AC && AC.state !== 'running') AC.resume().then(go, () => {}); else go(); }
function sfxFire(id) { const n = SFX_WEAPON[id]; if (n) sfx(n); }
function sfxRecent(sec) { return AC ? AC.currentTime - sfxAnyAt < sec : false; }

/* ---------------- 介面：按鈕點擊、面板開關、錯誤提示 ---------------- */
document.addEventListener('click', ev => {
  const b = ev.target && ev.target.closest && ev.target.closest('button, .btn, [role="button"], .side-btn');
  if (!b || b.disabled) return;
  const at = AC ? AC.currentTime : 0;
  setTimeout(() => { if (AC && sfxAnyAt < at) sfx('tap'); }, 0); // 這一下已經有別的聲音（買、賣、刷新…）就不再響點擊
}, true);
const SFX_PANEL_SKIP = new Set(['loseScreen', 'clearScreen', 'cutScreen', 'adminScreen', 'homeScreen', 'startScreen']); // 這些有自己的聲音或是整頁畫面
function sfxWatchPanels() {
  if (typeof MutationObserver === 'undefined') return;
  const mo = new MutationObserver(list => {
    for (const r of list) {
      const el = r.target; if (SFX_PANEL_SKIP.has(el.id)) continue;
      const was = (r.oldValue || '').split(/\s+/).includes('hidden'), now = el.classList.contains('hidden');
      if (was && !now) sfx('open'); else if (!was && now) sfx('close');
    }
  });
  document.querySelectorAll('.overlay').forEach(el => mo.observe(el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }));
}
const SFX_ERR_RE = /不夠|放不下|已滿|用完|要先點|先打開|還沒開|不能|沒有王|只能|上限|最高階|後解鎖|先點一條/;
function sfxToast(msg) { // toast() 會叫：錯誤類的提示響錯誤聲（同一下已經響「彈回」「沒打斷」就不重複；晚一拍判斷）
  if (typeof msg !== 'string' || !SFX_ERR_RE.test(msg.replace(/<[^>]+>/g, ''))) return;
  if (/背包滿了，先放進暫存區/.test(msg)) return;
  setTimeout(() => {
    const now = AC ? AC.currentTime : 0, near = n => now - (sfxLast[n] == null ? -9 : sfxLast[n]) < 0.15;
    if (near('bounce') || near('ctrlcFail')) return;
    sfx('err');
  }, 0);
}
// 基地血量：受傷一聲；掉到警戒線以下響一次
function sfxLife() {
  if (!G || !G.maxLife) return;
  const low = G.life > 0 && G.life <= G.maxLife * SFX_RULE.lowLife;
  if (low && !G.lowWarned) { G.lowWarned = true; sfx('lowLife'); }
  else if (!low && G.life > G.maxLife * SFX_RULE.lowLife) G.lowWarned = false;
}

/* ---------------- 設定：音效、音樂音量、一鍵靜音 ---------------- */
function audioSetupUI() {
  const vs = document.getElementById('volSfx'), vm = document.getElementById('volMusic'), mu = document.getElementById('segMute');
  const paint = () => {
    if (vs) { vs.value = Math.round(AUDIO.sfx * 100); const o = document.getElementById('volSfxV'); if (o) o.textContent = vs.value; }
    if (vm) { vm.value = Math.round(AUDIO.music * 100); const o = document.getElementById('volMusicV'); if (o) o.textContent = vm.value; }
    if (mu) mu.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === !!AUDIO.mute));
    const q = document.getElementById('btnMuteQuick'); if (q) { q.classList.toggle('muted', !!AUDIO.mute); q.setAttribute('aria-label', AUDIO.mute ? '打開聲音' : '靜音'); }
  };
  if (vs) { vs.addEventListener('input', () => { AUDIO.sfx = vs.value / 100; audioApplyVol(); paint(); }); vs.addEventListener('change', () => { audioSave(); audioUnlock(); sfx('buy'); }); }
  if (vm) { vm.addEventListener('input', () => { AUDIO.music = vm.value / 100; audioApplyVol(); paint(); }); vm.addEventListener('change', audioSave); }
  if (mu) mu.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; AUDIO.mute = b.dataset.v === '1'; audioApplyVol(); audioSave(); paint(); });
  const q = document.getElementById('btnMuteQuick');
  if (q) q.addEventListener('click', ev => { ev.stopPropagation(); AUDIO.mute = !AUDIO.mute; audioApplyVol(); audioSave(); paint(); });
  paint();
}
function sfxInit() { sfxWatchPanels(); audioSetupUI(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sfxInit); else sfxInit();
window.PHK_SFX = { sfx, SFX_DEF, AUDIO, stat: () => sfxStat, get ctx() { return AC; }, preview: sfxPreview, musicPlay, musicStop };
// 背包拖放：放下後位置、所在的地方有變＝放下聲；沒變＝彈回（合成、賣掉已經自己響過就不再響）
function sfxSnap(it) { return it && G ? [it.x, it.y, it.rot, G.items.includes(it), (G.reserve || []).includes(it), (G.table || []).includes(it)].join() : ''; }
function sfxDropEnd(it, s0) { if (sfxRecent(0.08)) return; sfx(sfxSnap(it) !== s0 ? 'drop' : 'bounce'); }
