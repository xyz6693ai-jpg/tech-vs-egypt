// ===== 聲音：爸媽錄音 > 克隆聲音（實驗版是假資料）> 瀏覽器內建語音 =====
const wait = ms => new Promise(r => setTimeout(r, ms));
let AC = null;
const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } return AC; };
function tone(f, at = 0, len = .18, type = 'sine', vol = .16) {
  const c = ac(); if (!c || S.mute) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02);
}
const SFX = {
  tap: () => tone(520, 0, .09), pop: () => { tone(620, 0, .1); tone(930, .07, .16); }, soft: () => tone(300, 0, .22, 'sine', .09),
  yes: () => [523, 659, 784].forEach((f, i) => tone(f, i * .09, .24)), step: i => tone(392 * Math.pow(2, [0, 2, 4, 7, 9][i % 5] / 12), 0, .3),
  fly: () => { for (let i = 0; i < 12; i++) tone(300 + i * 55, i * .05, .1, 'triangle', .07); },
  song: () => [523, 587, 659, 523, 659, 698, 784, 784, 880, 784, 698, 659, 523].forEach((f, i) => tone(f, i * .24, .3, 'triangle', .15))
};
// ---- 手機裡的錄音箱（IndexedDB）----
const memBox = new Map(); let dbP = null;
const db = () => dbP || (dbP = new Promise(r => { try { const q = indexedDB.open(KEY, 1); q.onupgradeneeded = () => q.result.createObjectStore('a'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch (e) { r(null); } }));
const tx = (mode, fn) => db().then(d => d ? new Promise(r => { try { const t = d.transaction('a', mode), q = fn(t.objectStore('a')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => r(undefined); } catch (e) { r(undefined); } }) : undefined);
const box = {
  async put(k, blob) { memBox.set(k, blob); S.recs[k] = Date.now(); save(); await tx('readwrite', s => s.put(blob, k)); },
  async get(k) { return memBox.get(k) || await tx('readonly', s => s.get(k)); },
  async del(k) { memBox.delete(k); delete S.recs[k]; save(); await tx('readwrite', s => s.delete(k)); }
};
// ---- 播放 ----
let playing = null, sayTok = 0;
function stopSound() { sayTok++; try { speechSynthesis.cancel(); } catch (e) { /* 沒有語音功能 */ } if (playing) { const p = playing; playing = null; p.pause(); p.finish && p.finish(); } }
async function playRec(k) {
  const blob = await box.get(k); if (!blob) return false;
  return new Promise(r => {
    const a = new Audio(URL.createObjectURL(blob)); playing = a;
    const end = ok => { if (a.over) return; a.over = 1; URL.revokeObjectURL(a.src); if (playing === a) playing = null; r(ok); };
    a.finish = () => end(true); a.onended = () => end(true); a.onerror = () => end(false);
    a.play().catch(() => end(false));
  });
}
let VOICE = null;
function findVoice() {
  try {
    const vs = speechSynthesis.getVoices().filter(v => /^zh/i.test(v.lang));
    const score = v => (/TW|Hant/i.test(v.lang) ? 10 : /HK/i.test(v.lang) ? -5 : 0) + (v.localService ? 3 : 0) + (/mei-?jia|美佳|hanhan|yating|雅婷|臺灣|台灣/i.test(v.name) ? 4 : 0);
    VOICE = vs.sort((a, b) => score(b) - score(a))[0] || null;
  } catch (e) { VOICE = null; }
}
try { findVoice(); speechSynthesis.onvoiceschanged = findVoice; } catch (e) { /* 沒有語音功能 */ }
function tts(text, { rate = .82, pitch = 1.12 } = {}) {
  return new Promise(r => {
    const guess = text.length * 330 / rate; let over = false;
    const end = () => { if (!over) { over = true; clearTimeout(t); r(); } };
    let t = setTimeout(end, guess + 2500);
    if (!('speechSynthesis' in window) || !speechSynthesis.getVoices().length) { clearTimeout(t); t = setTimeout(end, Math.min(guess * .5, 2200)); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-TW'; if (VOICE) u.voice = VOICE; u.rate = rate; u.pitch = pitch; u.onend = u.onerror = end; tts.keep = u;
    speechSynthesis.speak(u);
  });
}
// say('你好', {k:'z:ㄅ', t:'玻'})：一段一段唸。回傳 true＝唸完、false＝被打斷
async function say(...parts) {
  stopSound(); const my = sayTok;
  for (const p of parts.flat()) {
    if (my !== sayTok) return false;
    if (typeof p === 'number') { await wait(p); continue; }
    const o = typeof p === 'string' ? { t: p } : p; if (!o.t) continue;
    if (S.mute) { await wait(Math.min(o.t.length * 90, 900)); continue; }
    if (o.k && S.recs[o.k] && await playRec(o.k)) continue;
    await tts(o.t, { rate: o.rate, pitch: S.clone.status === 'ready' && o.k ? .85 : undefined });  // 克隆聲音：實驗版用低一點的音當假資料
  }
  return my === sayTok;
}
const Z = z => ({ k: 'z:' + z, t: SOUND[z], rate: .7 });
const NAME = () => ({ k: 'name', t: nick() });
const cheer = () => { const i = Math.floor(Math.random() * PRAISE.length); return { k: 'p' + i, t: PRAISE[i] }; };
// ---- 錄音 ----
let REC = null;
async function recStart() {
  if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('none');
  stopSound();
  const st = await navigator.mediaDevices.getUserMedia({ audio: true });
  const m = new MediaRecorder(st), ch = []; m.ondataavailable = e => e.data.size && ch.push(e.data);
  REC = { t0: Date.now(), stop: () => new Promise(r => { m.onstop = () => { st.getTracks().forEach(t => t.stop()); r(new Blob(ch, { type: m.mimeType || 'audio/mp4' })); }; REC = null; m.state !== 'inactive' ? m.stop() : m.onstop(); }) };
  m.start(1000); return REC;
}
