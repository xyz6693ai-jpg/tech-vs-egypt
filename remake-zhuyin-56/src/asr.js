// ===== 聽小朋友說話：把辨識到的字換成注音再比對，發音不標準也算對 =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let asrDead = false;
const asrOn = () => !!SR && S.asr && !asrDead;
const CH = new Map();
for (const seg of HOMOPHONES.split(' ')) {
  const m = seg.match(/^([ㄅ-ㄩˊˇˋ]+)(.*)$/); if (!m) continue;
  for (const c of m[2]) CH.has(c) ? CH.get(c).push(m[1]) : CH.set(c, [m[1]]);
}
const DIGIT = { 0: '零', 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九' };
const bare = s => s.replace(/[ˊˇˋ˙]/g, '');
// 小小孩常混的音：ㄓㄗ、ㄔㄘ、ㄕㄙ、ㄌㄖㄋ、ㄈㄏ、ㄣㄥ、ㄢㄤ、ㄍㄉ、ㄎㄊ
const LOOSE = { 'ㄓ': 'ㄗ', 'ㄔ': 'ㄘ', 'ㄕ': 'ㄙ', 'ㄖ': 'ㄌ', 'ㄋ': 'ㄌ', 'ㄈ': 'ㄏ', 'ㄥ': 'ㄣ', 'ㄤ': 'ㄢ', 'ㄍ': 'ㄉ', 'ㄎ': 'ㄊ', 'ㄩ': 'ㄧ' };
const loose = s => [...bare(s)].map(c => LOOSE[c] || c).join('');
const heard = t => [...t.replace(/[0-9]/g, d => DIGIT[d])].filter(c => CH.has(c)).map(c => CH.get(c));
const same = (opts, want, f) => opts.some(o => f(o) === f(want));
// 詞：連續幾個音有一半以上對得上就算對
function hitWord(text, sym) {
  if ([sym.word, ...sym.alt].some(a => text.includes(a))) return true;
  const h = heard(text);
  return [sylls(sym.zy), ...sym.alt.map(a => [...a].map(c => (CH.get(c) || [''])[0]))].some(want => {
    const n = want.length, ok = n < 3 ? n : 2;
    for (let i = 0; i <= Math.max(0, h.length - 1); i++) { let c = 0; for (let j = 0; j < n; j++) if (h[i + j] && want[j] && same(h[i + j], want[j], loose)) c++; if (c >= ok) return true; }
    return false;
  });
}
// 單一個字：只看聲母韻母（聲調辨識不穩，不拿來判錯）
const hitSyl = (text, zy) => heard(text).some(o => same(o, zy, bare) || same(o, zy, loose));
const hitSay = (text, zys) => { const h = heard(text); return zys.filter(z => h.some(o => same(o, z, loose))).length >= zys.length * .5; };

let recog = null;
function stopListen() { if (recog) { const r = recog; recog = null; try { r.abort(); } catch (e) { /* 已停 */ } r.finish('stop'); } }
// 回傳 'hit' 對了、'miss' 有聲音但沒聽懂、'none' 沒聲音、'dead' 不能用、'stop' 被中斷
function listen(test, ms = 6500) {
  stopListen();
  return new Promise(res => {
    let got = '', over = false, r;
    try { r = new SR(); } catch (e) { asrDead = true; return res('dead'); }
    const end = v => { if (over) return; over = true; clearTimeout(t); if (recog === r) recog = null; try { r.stop(); } catch (e) { /* 已停 */ } res(v); };
    const t = setTimeout(() => end(got ? 'miss' : 'none'), ms);
    r.finish = end; r.lang = 'zh-TW'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    r.onresult = e => { for (const x of e.results) for (const a of x) { got += a.transcript; if (test(a.transcript)) return end('hit'); } };
    r.onerror = e => { if (/not-allowed|service-not-allowed|audio-capture|language|network/.test(e.error)) { asrDead = true; end('dead'); } else end(got ? 'miss' : 'none'); };
    r.onend = () => end(got ? 'miss' : 'none');
    recog = r; try { r.start(); } catch (e) { asrDead = true; end('dead'); }
  });
}
