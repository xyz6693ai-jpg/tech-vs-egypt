// ===== 小朋友看到的畫面 =====
const bub = t => { const b = $('#bub'); if (b) { b.textContent = t; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); } };
const talk = (text, ...parts) => { bub(text); return say(...(parts.length ? parts : [text])); };
const mood = (m, cls = '') => { const b = $('#me'); if (b) b.innerHTML = me({ mood: m, cls }); };

// ---- 開場 ----
function splash() {
  const t = show(`<div class="mid"><div class="hop big">${me({ stage: S.setup ? undefined : 2 })}</div><h1>長大探險隊</h1><p class="sub">注音學習</p></div>
    <button class="btn main huge" data-a="${S.setup ? 'enter' : 'setup'}">${ic('play')}<span>出發</span></button><p class="tiny">品牌名暫定・實驗版</p>`, { cls: 'splash' });
  return t;
}
ACT.enter = () => home(true);

// ---- 主畫面：一顆會長大的星球 ----
function home(greet) {
  today(); const p = S.at, i = nextLevel(p), rest = S.rest === dayStr();
  const t = show(`<header class="bar"><span class="pname">${PLANETS[p].name}</span><span class="grow1"></span>${ibtn('parent', 'lock', '爸媽專區', 'quiet')}</header>
    <p class="bub" id="bub"></p><div class="world"><div class="scene">${planetSVG(p)}<button class="stand" id="me" data-a="pat" aria-label="摸摸夥伴" style="bottom:${(100 - planetTop(p) - 2.5).toFixed(1)}%">${me({ mood: rest ? 'sleep' : '' })}</button></div></div>
    ${rest ? btn('more', '今天玩好了', 'main huge rest', 'moon') : btn(i < 0 && p < PLANETS.length - 1 ? 'fly:' + (p + 1) : 'go', i < 0 ? (p < PLANETS.length - 1 ? '飛去下一顆' : '再玩一次') : '去探險', 'main huge pulse', 'play')}
    <nav class="dock">${[['zbook', 'book', '注音本'], ['cupboard', 'moon', '故事櫃'], ['album', 'heart', '夥伴'], ['cal', 'cal', '月曆'], ['map', 'map', '星球']].map(d => `<button data-a="${d[0]}">${ic(d[1])}<span>${d[2]}</span></button>`).join('')}</nav>`, { cls: 'home' });
  if (rest) bub('呼……明天見。');
  else if (greet) { bub(`${nick()}，我們來玩注音遊戲吧！`); say(NAME(), 100, '我們來玩注音遊戲吧！'); }
  else bub(['今天要去哪裡探險？', '你看，星球又長大了！', '準備好了嗎？'][t % 3]);
}
ACT.home = () => home();
ACT.pat = async () => { SFX.pop(); $('#me').classList.remove('jump'); void $('#me').offsetWidth; $('#me').classList.add('jump'); talk(buddyStage() ? BUDDY[S.buddy].line : '叩叩叩……我快出來了！'); };
ACT.more = async () => { if (await gate(false, '今天已經玩夠久了，眼睛要休息。大人同意才可以再玩一下。')) { S.rest = ''; today().budget = S.day.secs + S.limit * 60; save(); home(); } };

// ---- 星球地圖 ----
ACT.map = () => {
  show(`<header class="bar">${ibtn('home', 'back', '回去')}<h2>飛到哪一顆？</h2></header><div class="maplist">${PLANETS.map((q, p) => {
    const ok = planetOpen(p), why = !paid(p) ? 'lock' : !reached(p) ? 'far' : '';
    return `<button class="mp ${ok ? '' : 'off'} ${p === S.at ? 'here' : ''}" data-a="${ok ? 'fly:' + p : 'locked:' + p}" style="${paletteCSS(S.style, p)};--pb:${q.bg}">${planetSVG(p, { mini: true })}<span><b>${q.name}</b><small>${q.kind}</small><i class="dots">${q.levels.map((_, l) => `<u class="${S.done[lvKey(p, l)] ? 'on' : ''}"></u>`).join('')}</i></span>${why ? ic('lock') : p === S.at ? `<em class="mini">${me()}</em>` : ''}</button>`;
  }).join('')}</div>`);
};
ACT.locked = async p => { p = +p; if (!paid(p)) { say('這顆星球要請爸爸媽媽幫忙打開喔。'); if (await gate(true, '打開新星球需要爸爸媽媽。')) shop(); } else { SFX.soft(); say('先把前一顆星球玩完，就可以飛過去囉。'); } };
ACT.fly = async p => {
  p = +p; if (!planetOpen(p)) return ACT.locked(p);
  if (p === S.at) return home();
  const from = S.at;
  const t = show(`<div class="flight"><div class="pa">${planetSVG(from, { mini: true })}</div><div class="pb" style="${paletteCSS(S.style, p)}">${planetSVG(p, { mini: true })}</div><div class="fl">${me({ outfit: 'cape', stage: Math.max(1, buddyStage()) })}</div>${[12, 30, 47, 66, 84].map((x, i) => `<i class="tw" style="left:${x}%;top:${(i * 37 + 12) % 80}%">${ic('star')}</i>`).join('')}</div><h2 class="cap">飛到${PLANETS[p].name}！</h2>`, { p, cls: 'fly' });
  SFX.fly(); S.at = p; save(); await Promise.all([say(`飛到${PLANETS[p].name}！`), wait(2600)]); if (alive(t)) home();
};

// ===== 一關 =====
let G = null;
const LV = (p, l) => PLANETS[p].levels[l];
function buildSteps(p, l) {
  const lv = LV(p, l), st = [], isSym = k => k in SYM, isW = k => k.startsWith('w:');
  const push = (type, o) => st.push({ type, ...o });
  if (p < 2) {
    const zs = [...lv];
    zs.forEach((z, i) => { push('name', { z }); push('find', { z, n: i ? 3 : 2 }); });
    shuffle(zs).forEach(z => push('find', { z, n: 3 }));
    dueItems(3, isSym, zs).forEach((z, i) => st.splice(3 + i * 2, 0, { type: 'find', z, n: 3, rev: 1 }));
  } else {
    if (p < 5) {
      const ws = parseRuby(lv), syms = [...new Set(ws.flatMap(w => [...w.z].filter(isZ)))].sort((a, b) => (S.traced[a] || 0) - (S.traced[b] || 0)).slice(0, 2);
      const old = dueItems(2, isW).map(k => parseRuby(k.slice(2))[0]).filter(o => !ws.some(w => w.c === o.c));
      const type = ['', '', 'mon', 'tone', 'build'][p];
      ws.forEach((w, i) => { push(type, { w }); if (p > 2 && i % 2) push('mon', { w }); });
      old.forEach(w => push([...w.z].filter(isZ).length > 2 ? 'build' : 'mon', { w, rev: 1 }));
      st.splice(0, 0, { type: 'trace', z: syms[0] }); if (syms[1]) st.splice(4, 0, { type: 'trace', z: syms[1] });
    } else if (p === 5) { lv.words.forEach(w => push('read', { word: w })); lv.says.forEach(s => push('sent', { s: s[0], a: s[1] })); }
    else push('para', { para: lv });
    dueItems(2, isSym).forEach(z => push('find', { z, n: 3, rev: 1 }));
  }
  return st;
}
ACT.go = () => { let l = nextLevel(S.at); if (l < 0) l = Math.floor(Math.random() * PLANETS[S.at].levels.length); startLevel(S.at, l); };
function startLevel(p, l) { G = { p, l, steps: buildSteps(p, l), i: -1, t0: Date.now() }; next(); }
function next() { if (!G) return home(); G.i++; if (G.i >= G.steps.length) return finish(); const s = G.steps[G.i]; STEP[s.type](s); }
ACT.next = () => { SFX.tap(); next(); };
const frame = (body, foot = '', cls = '') => show(`<header class="bar">${ibtn('home', 'home', '回主畫面', 'quiet')}<div class="trail" role="progressbar" aria-valuemin="0" aria-valuemax="${G.steps.length}" aria-valuenow="${G.i}">${G.steps.map((_, i) => `<i class="${i < G.i ? 'on' : i === G.i ? 'now' : ''}"></i>`).join('')}</div></header>
  <div class="stage">${body}</div><div class="talkrow"><div id="me" class="side">${me()}</div><p class="bub" id="bub"></p></div><footer id="foot">${foot}</footer>`, { p: G.p, cls: 'play ' + cls });
const foot = h => { const f = $('#foot'); if (f) f.innerHTML = h; };
const nextBtn = () => btn('next', '', 'main round pulse', 'next');
const STEP = {};

// 共用：聽小朋友說，聽不懂就示範，不算錯。回傳 true＝說對、false＝示範後一起說、null＝離開了
async function hearChild(t, { test, prompt, demo, tapLabel }) {
  let tapped; const tap = new Promise(r => { tapped = r; }); ACT.itap = () => tapped('tap');
  const ui = on => foot(`<div class="mic ${on ? 'on' : ''}" aria-hidden="true">${ic('mic')}<i></i><i></i></div>${btn('itap', tapLabel, 'soft', 'hand')}`);
  await prompt(); if (!alive(t)) return null;
  if (!asrOn()) { foot(btn('itap', tapLabel, 'main', 'hand')); await tap; return alive(t) ? true : null; }
  for (let round = 0; round < 3; round++) {
    ui(true); const r = await Promise.race([listen(test), tap]); if (!alive(t)) return null;
    if (r === 'hit' || r === 'tap') { stopListen(); return true; }
    if (r === 'dead') { foot(btn('itap', tapLabel, 'main', 'hand')); bub('用手點也可以喔！'); await tap; return alive(t) ? true : null; }
    ui(false); mood('sing'); await Promise.race([demo(round), tap]); if (!alive(t)) return null; mood('');
    if (round === 2) return false;
  }
}

// ---- 玩法一：叫出名字 ----
STEP.name = async ({ z }) => {
  const s = SYM[z];
  const t = frame(`<button class="card runin" id="card" data-a="itap" aria-label="圖卡">${pic(s.word)}</button><div class="reveal" id="rv"></div>`);
  const ok = await hearChild(t, {
    test: x => hitWord(x, s), tapLabel: '我叫了！',
    prompt: async () => { SFX.step(G.i); await wait(700); if (alive(t)) await (s.z === 'ㄛ' ? talk('公雞怎麼叫？') : talk(G.i ? '這是什麼呀？' : '有人跑出來了！大聲叫出名字！')); },
    demo: async i => { await talk(`${s.word}。跟我說一次！`, 200, { t: s.word, rate: .65 }, 250, i < 2 ? '跟我說一次' : '我們一起說，' + s.word); }
  });
  if (ok === null) return;
  S.named[z] = (S.named[z] || 0) + 1; mem(z); save();
  SFX.yes(); $('#card').classList.replace('runin', 'leap'); $('#card').disabled = true; mood('sing', 'hopping');
  await wait(650); if (!alive(t)) return;
  $('#card').classList.add('up');
  $('#rv').innerHTML = `<button class="bigz" data-a="hear:${z}" aria-label="聽${z}的聲音">${zg(z)}</button><div class="wordline">${ruby(s.zy).replace(/<svg class="zg /g, '<svg class="zg ')}</div>`;
  $('#rv').querySelectorAll('.zy').forEach(el => { const zs = [...el.getAttribute('aria-label')].filter(isZ); const i = zs.indexOf(z); if (i >= 0 && !$('#rv').querySelector('.zg.hit')) el.querySelectorAll('.zb .zg')[i].classList.add('hit'); });
  SFX.pop(); foot('');
  await talk(s.hidden ? `${s.word}裡面，藏著……` : `${s.word}的第一個音是……`, { t: s.word, rate: .7 }, 200, s.hidden ? '裡面藏著' : '', Z(z), 250, Z(z)); if (!alive(t)) return;
  mood(''); foot(`${btn('tale:' + z, '看小故事', 'soft', 'film')}${nextBtn()}`);
};
ACT.hear = z => { SFX.tap(); say(Z(z), 200, Z(z)); };
ACT.tale = z => {
  const s = SYM[z];
  modal(`<div class="tale"><div class="pics">${pic(s.word)}<span class="ov">${zg(z)}</span></div><p>${s.story}</p><small>小動畫第二版會加上，現在先看圖聽故事</small></div>${btn('close', '看完了', 'main', 'check')}`);
  say(s.story, 200, Z(z));
};

// ---- 聽音找注音（也負責自動複習）----
const LOOKS = { 'ㄅ': 'ㄉㄌㄣ', 'ㄉ': 'ㄅㄌㄘ', 'ㄌ': 'ㄉㄅㄞ', 'ㄋ': 'ㄅㄢㄎ', 'ㄆ': 'ㄨㄡㄅ', 'ㄇ': 'ㄩㄈㄖ', 'ㄈ': 'ㄇㄏㄩ', 'ㄏ': 'ㄕㄈㄒ', 'ㄍ': 'ㄑㄐㄥ', 'ㄎ': 'ㄋㄛㄗ', 'ㄛ': 'ㄜㄎㄊ', 'ㄜ': 'ㄛㄝㄊ', 'ㄝ': 'ㄜㄤㄐ', 'ㄙ': 'ㄥㄠㄊ', 'ㄥ': 'ㄙㄑㄣ', 'ㄓ': 'ㄩㄐㄔ', 'ㄔ': 'ㄚㄓㄕ', 'ㄕ': 'ㄏㄗㄖ', 'ㄖ': 'ㄇㄕㄗ', 'ㄗ': 'ㄕㄖㄒ', 'ㄘ': 'ㄊㄎㄉ', 'ㄡ': 'ㄨㄆㄅ', 'ㄨ': 'ㄡㄆㄚ', 'ㄢ': 'ㄣㄋㄎ', 'ㄣ': 'ㄢㄅㄥ', 'ㄤ': 'ㄦㄊㄝ', 'ㄦ': 'ㄤㄐㄏ', 'ㄞ': 'ㄌㄎㄅ', 'ㄠ': 'ㄙㄍㄆ' };
const met = () => Object.keys(S.mem).filter(k => k in SYM);
STEP.find = async s => {
  const { z, n } = s, m = mem(z), pool = met().filter(k => k !== z);
  const near = m.streak >= 2 ? shuffle([...(LOOKS[z] || '')]).filter(k => pool.includes(k)) : [];
  let others = [...near, ...shuffle(pool)].filter((k, i, a) => a.indexOf(k) === i).slice(0, n - 1);
  while (others.length < n - 1) { const k = pick(Object.keys(SYM)); if (k !== z && !others.includes(k)) others.push(k); }
  let first = true;
  const t = frame(`<div class="bubs n${n}">${shuffle([z, ...others]).map((k, i) => `<button class="zbub b${i}" data-a="pop:${k}" aria-label="注音 ${k}">${zg(k)}</button>`).join('')}</div>`, btn('again', '再聽一次', 'soft', 'ear'));
  const ask = () => talk('哪一個是我唸的？', first ? '哪一個是' : '', Z(z), 350, Z(z));
  ACT.again = () => ask(); ask();
  ACT.pop = async (k, el) => {
    if (s.over) return;
    if (k === z) {
      s.over = true; SFX.yes(); el.classList.add('win'); if (first) mark(z, true); mood('sing', 'hopping'); foot('');
      await talk(first ? pick(PRAISE) : '找到了！', Z(z), first && Math.random() < .5 ? cheer() : 100); if (alive(t)) next();
    } else {
      if (first) mark(z, false); first = false;                       // 不說「錯」，告訴他這是誰，再聽一次
      SFX.soft(); el.classList.add('shy'); await talk(`這是${k}。再聽一次。`, '這是', Z(k), 300, '再聽一次，', Z(z)); if (alive(t)) { el.classList.remove('shy'); el.classList.add('dim'); }
    }
  };
};

// ---- 玩法二：怪物拼音 ----
const wkey = w => 'w:' + w.c + w.z;
const wsay = w => ({ t: w.c, rate: .65 });
const comps = w => [...w.z].filter(isZ);
const toneOf = w => [...w.z].find(isTone) || '';
const blocks = (w, cls = '') => `<div class="blocks ${cls}">${comps(w).map(z => `<button class="blk" data-a="hear:${z}" aria-label="聽${z}">${zg(z)}</button>`).join('')}${toneOf(w) ? `<span class="blk tn">${zg(toneOf(w), '', 14)}</span>` : ''}</div>`;
const reveal = w => { const r = $('#rv'); if (r) r.innerHTML = `<div class="wordline xl">${ruby(w.c + w.z)}</div>`; };
STEP.mon = async s => {
  const { w } = s; let clean = true;
  const t = frame(`<div class="mon" id="mon">${monster(G.i)}</div>${blocks(w, 'roll')}<div class="reveal" id="rv"></div>`, '', 'monster');
  const win = async () => {
    if (s.over) return; s.over = true; if (clean) mark(wkey(w), true); else comps(w).slice(-1).forEach(z => mem(z).due = 0);
    SFX.yes(); $('#mon').classList.add('bye'); mood('sing', 'hopping'); reveal(w); foot('');
    await talk(`${w.c}！搗蛋怪笑著飛走了！`, wsay(w), 200, cheer()); if (!alive(t)) return; mood(''); foot(nextBtn());
  };
  const asTap = async () => {                                         // 備用：聽三個聲音，選對的
    const all = PLANETS.slice(2, 5).flatMap(q => q.levels.flatMap(parseRuby));
    const near = shuffle(all.filter(o => bare(o.z) !== bare(w.z) && comps(o).length <= comps(w).length + 1)).sort((a, b) => comps(b).filter(z => comps(w).includes(z)).length - comps(a).filter(z => comps(w).includes(z)).length);
    const opts = shuffle([w, near[0], near.find(o => bare(o.z) !== bare(near[0].z))]); let sel = -1;
    foot(`<div class="ears">${opts.map((o, i) => `<button class="earb e${i}" data-a="ears:${i}" aria-label="聲音 ${i + 1}">${ic('ear')}</button>`).join('')}</div><div id="ok"></div>`);
    ACT.ears = (i) => { i = +i; sel = i; document.querySelectorAll('.earb').forEach((e, j) => e.classList.toggle('sel', j === i)); say(wsay(opts[i])); $('#ok').innerHTML = btn('choose', '就是這個', 'main', 'check'); };
    ACT.choose = async () => {
      if (opts[sel] === w) return win();
      if (clean) { clean = false; mark(wkey(w), false); } SFX.soft();
      document.querySelectorAll('.earb')[sel].disabled = true; $('#ok').innerHTML = '';
      await talk('差一點點！再拼一次。', '差一點點。', ...comps(w).map(Z), 200, '是哪一個呢？');
    };
    await talk('聽聽看，哪個聲音才對？');
  };
  const intro = async () => { await wait(500); if (!alive(t)) return; await talk('搗蛋怪來了！拼起來唸什麼？', '搗蛋怪來了！', ...comps(w).map(Z), 200, '拼起來唸什麼？'); };
  if (!asrOn()) { await intro(); if (alive(t)) asTap(); return; }
  ACT.useTap = () => { stopListen(); s.tap = 1; };
  await intro(); if (!alive(t)) return;
  for (let i = 0; i < 2; i++) {
    foot(`<div class="mic on" aria-hidden="true">${ic('mic')}<i></i><i></i></div>${btn('useTap', '用點的', 'soft', 'hand')}`);
    const r = await listen(x => hitSyl(x, w.z)); if (!alive(t)) return;
    if (r === 'hit') return win();
    if (s.tap || r === 'dead') return asTap();
    mood('sing'); await talk('跟我一起拼！', ...comps(w).map(Z), 200, wsay(w), 250, '換你！'); if (!alive(t)) return; mood('');
  }
  asTap();
};

// ---- 聲調溜滑梯 ----
const SLIDE = { '': 'M20,45H180', 'ˊ': 'M20,80Q100,72 180,14', 'ˇ': 'M20,24Q92,120 120,72T180,22', 'ˋ': 'M20,14Q90,24 180,84' };
STEP.tone = async s => {
  const { w } = s, ans = toneOf(w); let first = true;
  const t = frame(`<div class="tonebox"><div class="blocks">${comps(w).map(z => `<span class="blk">${zg(z)}</span>`).join('')}<span class="blk tn q">？</span></div></div><div class="reveal" id="rv"></div>
    <div class="slides">${TONES.map(([k, n, d]) => `<button class="slide" data-a="slide:${k}" aria-label="${n}，${d}"><svg viewBox="0 0 200 96"><path d="${SLIDE[k]}"/><circle r="11" cx="0" cy="0"><animateMotion dur="1.300s" begin="indefinite" fill="freeze" path="${SLIDE[k]}"/></circle></svg><span>${n}</span></button>`).join('')}</div>`, btn('again', '再聽一次', 'soft', 'ear'), 'tones');
  document.querySelectorAll('.slide circle').forEach((c, i) => { const [, x, y] = SLIDE[TONES[i][0]].match(/M(\d+),(\d+)/); c.dataset.o = 1; c.setAttribute('transform', `translate(${x} ${y})`); });
  const ask = () => talk('聲音走哪一條路？', wsay(w), 400, wsay(w)); ACT.again = ask; ask();
  ACT.slide = async (k, el) => {
    if (s.over) return; const c = el.querySelector('circle'), an = c.firstElementChild; c.removeAttribute('transform'); try { an.beginElement(); } catch (e) { /* 舊瀏覽器不動也沒關係 */ }
    if (k === ans) {
      s.over = true; el.classList.add('win'); SFX.yes(); if (first) mark(wkey(w), true); foot(''); $('.tonebox').innerHTML = `<div class="wordline xl">${ruby(w.c + w.z)}</div>`; mood('sing', 'hopping');
      await talk(`${w.c}，${el.innerText.trim()}！`, wsay(w), 200, cheer()); if (!alive(t)) return; mood(''); foot(nextBtn());
    } else { if (first) mark(wkey(w), false); first = false; SFX.soft(); el.classList.add('dim'); await talk('再聽一次，聲音怎麼走？', '再聽一次，', wsay(w), 300, wsay(w)); }
  };
};

// ---- 拼音火車 ----
STEP.build = async s => {
  const { w } = s, need = comps(w); let i = 0, first = true;
  const extra = shuffle(Object.keys(SYM).filter(z => !need.includes(z))).slice(0, need.length > 2 ? 1 : 2);
  const t = frame(`<div class="train"><div class="engine">${me({ mood: 'sing', stage: Math.max(1, buddyStage()) })}</div>${need.map((_, j) => `<span class="car" id="car${j}"></span>`).join('')}${toneOf(w) ? `<span class="car tn">${zg(toneOf(w), '', 14)}</span>` : ''}</div><div class="reveal" id="rv"></div>
    <div class="tiles">${shuffle([...need, ...extra]).map(z => `<button class="blk" data-a="load:${z}" aria-label="積木 ${z}">${zg(z)}</button>`).join('')}</div>`, btn('again', '再聽一次', 'soft', 'ear'), 'trainlv');
  const ask = () => talk('把聲音裝上火車！', first && !i ? '把聲音裝上火車！' : '', wsay(w), 350, wsay(w)); ACT.again = ask; ask();
  ACT.load = async (z, el) => {
    if (s.over) return;
    if (z === need[i]) {
      $('#car' + i).innerHTML = zg(z); $('#car' + i).classList.add('full'); el.disabled = true; SFX.step(i); i++;
      if (i < need.length) return say(Z(z));
      s.over = true; if (first) mark(wkey(w), true); reveal(w); foot(''); SFX.yes(); $('.train').classList.add('go');
      await talk(`${w.c}！火車出發！`, ...need.map(Z), 150, wsay(w), 200, cheer()); if (alive(t)) foot(nextBtn());
    } else { if (first) mark(wkey(w), false); first = false; SFX.soft(); el.classList.remove('shy'); void el.offsetWidth; el.classList.add('shy'); await talk(`這是${z}。下一節是誰呢？`, '這是', Z(z), 250, '再聽一次，', wsay(w)); }
  };
};

// ---- 看注音找圖 ----
const picOpts = (a, n = 3) => shuffle([a, ...shuffle(SYMBOLS.map(s => s.word).filter(x => x !== a)).slice(0, n - 1)]);
const bySym = w => SYMBOLS.find(s => s.word === w);
const picPick = (t, s, a, done) => {
  let first = true;
  ACT.pp = async (w, el) => {
    if (s.over) return;
    if (w === a) { s.over = true; el.classList.add('win'); SFX.yes(); mood('sing', 'hopping'); foot(''); done(first); await talk(`${a}！`, { t: a, rate: .7 }, 150, cheer()); if (alive(t)) { mood(''); foot(nextBtn()); } }
    else { if (first) mark('w:' + a, false); first = false; SFX.soft(); el.classList.add('dim'); talk(`這是${w}。再看一次。`); }
  };
};
STEP.read = async s => {
  const y = bySym(s.word);
  const t = frame(`<div class="wordline xl">${sylls(y.zy).map(zyStack).join('')}</div><div class="three">${picOpts(s.word).map(w => `<button class="pcard" data-a="pp:${w}" aria-label="${w}">${pic(w)}</button>`).join('')}</div>`, btn('again', '唸給我聽', 'soft', 'ear'), 'reading');
  ACT.again = () => say(...sylls(y.zy).map((z, i) => ({ t: s.word[i], rate: .6 }))); picPick(t, s, s.word, f => { S.mem['w:' + s.word] && mark('w:' + s.word, f); });
  talk('注音寫的是誰呢？找找看！');
};
STEP.sent = async s => {
  const txt = plain(s.s), zys = sylls(s.s);
  const t = frame(`<div class="sent">${ruby(s.s)}</div><div class="reveal" id="rv"></div>`, '', 'reading');
  const lead = async () => { const els = [...document.querySelectorAll('.sent .rb')]; let i = 0; const h = setInterval(() => { els.forEach((e, j) => e.classList.toggle('lit', j === i)); i++; }, 430); await say({ t: txt, rate: .62 }); clearInterval(h); els.forEach(e => e.classList.remove('lit')); };
  const ok = await hearChild(t, { test: x => hitSay(x, zys), tapLabel: '我唸完了！', prompt: async () => { await talk('先聽我唸，再換你唸給我聽！'); if (alive(t)) await lead(); if (alive(t)) await talk('換你囉！'); }, demo: async () => { bub('我們一起唸！'); await lead(); } });
  if (ok === null) return; SFX.yes(); mood('sing', 'hopping'); foot('');
  $('#rv').innerHTML = `<div class="three">${picOpts(s.a).map(w => `<button class="pcard" data-a="pp:${w}" aria-label="${w}">${pic(w)}</button>`).join('')}</div>`;
  picPick(t, s, s.a, () => {}); talk('唸得真好！句子裡有誰？');
};
STEP.para = async s => {
  const { t: ti, p: ls, q } = s.para, t = frame(`<div class="para"><h2>${ruby(ti)}</h2>${ls.map((x, i) => `<button class="ln" data-a="ln:${i}">${ruby(x)}</button>`).join('')}</div>`, `${btn('allp', '唸給我聽', 'soft', 'ear')}${btn('ask', '我讀完了', 'main', 'check')}`, 'reading long');
  const line = async i => { document.querySelectorAll('.ln').forEach((e, j) => e.classList.toggle('lit', j === i)); return say({ t: plain(ls[i]), rate: .7 }); };
  ACT.ln = i => line(+i); ACT.allp = async () => { for (let i = 0; i < ls.length; i++) if (!await line(i) || !alive(t)) return; document.querySelectorAll('.ln').forEach(e => e.classList.remove('lit')); };
  talk('自己讀讀看，不會的那一行點一下。');
  ACT.ask = () => {
    const opts = shuffle(q.slice(1)); const t2 = frame(`<div class="para"><h2>${ruby(q[0])}</h2>${opts.map(o => `<button class="ln opt" data-a="ans:${o}">${ruby(o)}</button>`).join('')}</div>`, btn('look', '再讀一次', 'soft', 'book'), 'reading long');
    ACT.look = () => STEP.para(s); talk(plain(q[0]));
    ACT.ans = async (o, el) => { if (o === q[1]) { el.classList.add('win'); SFX.yes(); mood('sing', 'hopping'); foot(''); await talk('你讀懂了！', plain(o), 150, cheer()); if (alive(t2)) { mood(''); foot(nextBtn()); } } else { SFX.soft(); el.classList.add('dim'); talk('再想一想，也可以回去再讀一次。'); } };
  };
};

// ---- 描紅：跟著小圓點走 ----
STEP.trace = ({ z }) => traceScreen(z, frame, () => next());
function traceScreen(z, wrap, done) {
  const ps = strokePaths(z); let i = 0;
  const t = wrap(`<svg class="trace" id="tr" viewBox="0 0 100 100" aria-label="描${z}"><rect x="1" y="1" width="98" height="98" rx="14" class="pad"/><path d="M50,4V96M4,50H96" class="grid"/>
    <g class="ghost">${ps.map(d => `<path d="${d}"/>`).join('')}</g><g class="ink">${ps.map((d, j) => `<path d="${d}" id="ink${j}"/>`).join('')}</g><path class="ahead" id="ahead"/><circle id="dot" r="7"/></svg>`, btn('demo', '看一次', 'soft', 'pen'), 'tracing');
  const svg = $('#tr'), dot = $('#dot'); let path, len, pos, busy = false, drag = false, idle;
  const at = v => path.getPointAtLength(v);
  const place = v => { const q = at(v); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); path.style.strokeDashoffset = len - v; };
  ps.forEach((_, j) => { const e = $('#ink' + j), l = e.getTotalLength(); e.style.strokeDasharray = l + 1; e.style.strokeDashoffset = l + 1; });
  const demo = async () => {
    if (busy) return; busy = true; const from = pos, dur = Math.max(700, len * 16), t0 = performance.now(); dot.classList.add('ghosty');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise(r => { const f = n => { if (!alive(t)) return r(); const k = Math.min(1, (n - t0) / dur), q = at(from + (len - from) * k); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); k < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
    if (!alive(t)) return; dot.classList.remove('ghosty'); busy = false; place(pos); nudge();
  };
  const nudge = () => { clearTimeout(idle); idle = setTimeout(() => { if (alive(t) && !drag && i < ps.length) demo(); }, 7000); };
  const begin = () => { path = $('#ink' + i); len = path.getTotalLength(); pos = 0; $('#ahead').setAttribute('d', ps[i]); place(0); demo(); };
  const xy = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; };
  const move = async e => {
    if (!drag || i >= ps.length) return; const [x, y] = xy(e); let best = pos, bd = 19;                          // 容許小手歪一點
    for (let v = pos; v <= Math.min(len, pos + 22); v += 2) { const q = at(v), d = Math.hypot(q.x - x, q.y - y); if (d <= bd) { bd = d; best = v; } }
    if (best > pos) { pos = best; place(pos); }
    if (pos >= len - 5) {
      place(len); drag = false; SFX.step(i); i++; clearTimeout(idle);
      if (i < ps.length) { await wait(350); if (alive(t)) begin(); return; }
      dot.style.display = $('#ahead').style.display = 'none'; svg.classList.add('yay'); S.traced[z] = (S.traced[z] || 0) + 1; mem(z); save(); SFX.yes(); mood('sing', 'hopping'); foot('');
      await talk('寫好了！好漂亮！', Z(z), 200, cheer()); if (alive(t)) { mood(''); foot(btn('traced', '', 'main round pulse', 'next')); }
    }
  };
  svg.onpointerdown = e => { if (i >= ps.length) return; const [x, y] = xy(e), q = at(pos); if (Math.hypot(q.x - x, q.y - y) < 24) { drag = true; busy = false; dot.classList.remove('ghosty'); try { svg.setPointerCapture(e.pointerId); } catch (_) { /* 測試用的假手指 */ } } else if (!busy) demo(); };
  svg.onpointermove = move; svg.onpointerup = svg.onpointercancel = () => { drag = false; nudge(); };
  ACT.demo = () => demo(); ACT.traced = () => { SFX.tap(); done(); }; begin();
  talk('按住小圓點，跟著走！', Z(z), 200, '按住小圓點，跟著走！');
}

// ===== 過關：夥伴表演 → 貼紙 → 餵夥伴 =====
const SHOW = {
  bobo: () => { SFX.song(); return `<div class="act sing">${[0, 1, 2, 3, 4].map(i => `<i style="--i:${i}">♪</i>`).join('')}</div>`; },
  dudu: () => { SFX.step(0); return `<svg class="act draw" viewBox="0 0 200 100"><path d="M14,92Q100,-40 186,92" style="stroke:var(--r)"/><path d="M34,92Q100,-8 166,92" style="stroke:var(--y)"/><path d="M54,92Q100,22 146,92" style="stroke:var(--b)"/></svg>`; },
  nono: () => { [0, 1, 2, 3, 4].forEach(i => tone(260 + i * 70, .25 + i * .28, .14, 'square', .05)); return `<div class="act stack">${['r', 'b', 'y', 'b', 'r'].map((c, i) => `<i style="--i:${i};background:var(--${c})"></i>`).join('')}</div>`; }
};
async function finish() {
  const { p, l, t0 } = G, lv = LV(p, l), k = lvKey(p, l), first = !S.done[k], D0 = today();
  S.done[k] = (S.done[k] || 0) + 1; D0.secs += Math.min(600, Math.round((Date.now() - t0) / 1000));
  const st = p < 2 ? SYM[pick([...lv])].word : p === 5 ? pick(lv.words) : pick(Object.keys(ART));
  S.stickers.push(st); if (!S.days[D0.d]) S.days[D0.d] = st; save(); G = null;
  const t = show(`<div class="mid"><h2>${first ? '星球長出新東西了！' : '又走了一趟！'}</h2>${SHOW[S.buddy]()}<div class="hop big" id="me">${me({ mood: 'sing' })}</div><div class="sticker drop">${pic(st)}</div></div>${btn('feed', '把貼紙送給' + BUDDY[S.buddy].name, 'main huge', 'heart')}`, { p, cls: 'finish' });
  await say(cheer(), 100, NAME(), '得到一張貼紙！'); if (alive(t)) $('.btn.main').classList.add('pulse');
}
ACT.feed = async () => {
  const st = S.stickers.pop(); if (!st) { SFX.soft(); return say('貼紙吃完囉，去探險就會有新的！'); }
  const a = buddyStage(), o0 = outfitsOpen().length; S.fed++; const b = buddyStage(), out = outfitsOpen(); if (out.length > o0) S.outfit = out[out.length - 1]; save();
  const nx = b === 0 ? 2 : b === 1 ? 8 : OUTFITS.map((_, i) => 8 + i * 3).find(n => n > S.fed), base = b === 0 ? 0 : b === 1 ? 2 : (nx || 20) - 3;
  const t = show(`<div class="mid"><h2 id="fh">${BUDDY[S.buddy].name}吃貼紙</h2><div class="eat"><div id="me" class="big">${me({ stage: a, mood: 'sing' })}</div><div class="sticker gulp">${pic(st)}</div></div>
    <div class="meter" role="img" aria-label="長大進度"><i style="width:${nx ? Math.round((S.fed - base) / (nx - base) * 100) : 100}%"></i></div></div><footer id="foot"></footer>`, { cls: 'finish' });
  SFX.pop(); await wait(1100); if (!alive(t)) return;
  const grew = b > a, dressed = !grew && out.length > o0;
  if (grew) { $('#me').innerHTML = me(); $('#me').classList.add('growup'); SFX.fly(); $('#fh').textContent = a === 0 ? `${BUDDY[S.buddy].name}出生了！` : `${BUDDY[S.buddy].name}長大了！`; await say($('#fh').textContent, b === 1 ? '哈囉！' : '', NAME(), '也長大一點點了！'); }
  else if (dressed) { $('#me').innerHTML = me(); $('#me').classList.add('growup'); $('#fh').textContent = `新造型：${OUTFIT_NAME[S.outfit]}！`; await say($('#fh').textContent); }
  else await say('啊姆啊姆，好好吃！');
  if (!alive(t)) return;
  const d = today();
  if (d.secs >= d.budget) return restTime();
  $('#foot').innerHTML = btn('home', '', 'soft round', 'home') + (nextLevel(S.at) < 0 ? '' : btn('go', '再玩一關', 'main pulse', 'play'));
  if (nextLevel(S.at) < 0) { if (S.at < PLANETS.length - 1) { $('#foot').innerHTML += btn((planetOpen(S.at + 1) ? 'fly:' : 'locked:') + (S.at + 1), '飛到下一顆', 'main pulse', 'star'); say('這顆星球開滿花了！我們飛到下一顆星球吧！'); } else say('你走遍所有的星球了！好厲害的探險家！'); }
};
// ---- 時間到：給爸媽看的一句話 ----
const learnedText = (ks = today().learned) => { const z = ks.filter(k => k in SYM), w = ks.filter(k => k.startsWith('w:')).map(k => parseRuby(k.slice(2)).map(o => o.c).join('')); return [z.join(''), w.join('、')].filter(Boolean).join('，還有 '); };
function restTime() {
  S.rest = dayStr(); save(); const l = learnedText();
  show(`<div class="mid"><div class="big" id="me">${me({ mood: 'sleep' })}</div><h2>今天玩好了，眼睛休息一下</h2><div class="note"><small>給爸爸媽媽</small><p>${l ? `今天學會了 <b>${esc(l)}</b>` : `今天練習了 ${Math.max(1, Math.round(S.day.secs / 60))} 分鐘，明天會再複習`}</p></div></div>${btn('home', '明天見', 'main huge', 'moon')}`, { cls: 'finish' });
  say(NAME(), '今天玩得好棒，眼睛休息一下，明天見！');
}

// ===== 注音本 =====
ACT.zbook = () => {
  show(`<header class="bar">${ibtn('home', 'back', '回去')}<h2>注音本</h2></header><div class="zgrid">${SYMBOLS.map(s => `<button data-a="zpage:${s.z}" class="s${statusOf(s.z)}" aria-label="${s.z}">${zg(s.z)}</button>`).join('')}</div>`);
};
ACT.zpage = z => {
  const s = SYM[z];
  show(`<header class="bar">${ibtn('zbook', 'back', '回去')}<h2>${s.word}</h2></header><div class="zpage"><button class="bigz" data-a="hear:${z}" aria-label="聽${z}">${zg(z)}</button><button class="card" data-a="hearw:${z}" aria-label="聽${s.word}">${pic(s.word)}</button><div class="wordline">${ruby(s.zy)}</div></div>
    <footer>${btn('tale:' + z, '看小故事', 'main', 'film')}${traceOpen() ? btn('ftrace:' + z, '描一描', 'soft', 'pen') : ''}</footer>`, { cls: 'zp' });
  say(Z(z), 200, { t: s.word, rate: .7 });
};
ACT.hearw = z => say({ t: SYM[z].word, rate: .7 }, 150, Z(z));
ACT.ftrace = z => traceScreen(z, (b, f, c) => show(`<header class="bar">${ibtn('zpage:' + z, 'back', '回去')}<h2>描一描</h2></header><div class="stage">${b}</div><div class="talkrow"><div id="me" class="side">${me()}</div><p class="bub" id="bub"></p></div><footer id="foot">${f}</footer>`, { cls: 'play ' + c }), () => ACT.zpage(z));

// ===== 夥伴頁 =====
ACT.album = () => {
  const b = BUDDY[S.buddy], out = outfitsOpen(), st = buddyStage();
  show(`<header class="bar">${ibtn('home', 'back', '回去')}<h2>${b.name}</h2></header><div class="mid"><button class="big hop" id="me" data-a="pat2" aria-label="摸摸${b.name}">${me()}</button><p class="sub">${st ? '最會' + b.skill : '還在蛋裡面'}・${st < 2 ? `再 ${(st ? 8 : 2) - S.fed} 張貼紙就${st ? '長大' : '出生'}` : '已經長大了'}</p>
    ${st === 2 ? `<div class="wear">${OUTFITS.map(o => out.includes(o) ? `<button class="${S.outfit === o ? 'on' : ''}" data-a="wear:${o}" aria-label="${OUTFIT_NAME[o]}">${buddy(S.buddy, 2, { outfit: o })}</button>` : `<span aria-label="還沒打開">${ic('lock')}</span>`).join('')}</div>` : ''}
    <div class="pile">${S.stickers.length ? S.stickers.slice(-12).map(w => `<span class="sticker">${pic(w)}</span>`).join('') : '<p class="sub">貼紙都送完了，去探險就會有新的</p>'}</div></div>${S.stickers.length ? btn('feed', '送一張貼紙', 'main huge', 'heart') : btn('go', '去探險', 'main huge', 'play')}`, { cls: 'album' });
};
ACT.pat2 = () => { SFX.pop(); say(buddyStage() ? BUDDY[S.buddy].line : '叩叩叩，我快出來了！'); };
ACT.wear = o => { S.outfit = o; save(); SFX.pop(); ACT.album(); };

// ===== 貼紙月曆：斷掉也不扣分 =====
let calOff = 0;
ACT.cal = o => {
  calOff = o ? calOff + +o : 0; const n = new Date(), d = new Date(n.getFullYear(), n.getMonth() + calOff, 1), y = d.getFullYear(), m = d.getMonth(), days = new Date(y, m + 1, 0).getDate();
  const all = Object.keys(S.days).length;
  show(`<header class="bar">${ibtn('home', 'back', '回去')}<h2>貼紙月曆</h2></header><div class="calhead">${ibtn('cal:-1', 'back', '上個月', 'quiet')}<b>${y} 年 ${m + 1} 月</b>${calOff < 0 ? ibtn('cal:1', 'next', '下個月', 'quiet') : '<span class="ib" style="visibility:hidden"></span>'}</div>
    <div class="calg">${[...'日一二三四五六'].map(x => `<small>${x}</small>`).join('')}${'<span></span>'.repeat(d.getDay())}${Array.from({ length: days }, (_, i) => { const k = dayStr(new Date(y, m, i + 1)), w = S.days[k]; return `<span class="${k === dayStr() ? 'now' : ''}">${w ? pic(w) : i + 1}</span>`; }).join('')}</div><p class="sub center">${all ? `一共貼了 ${all} 張` : '玩一關，就會貼上第一張'}</p>`, { cls: 'calp' });
};
