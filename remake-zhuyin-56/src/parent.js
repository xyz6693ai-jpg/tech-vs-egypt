// ===== 第一次設定（爸媽）→ 挑夥伴（小朋友）=====
ACT.setup = async () => { if (await gate(false, '第一次玩，請爸爸媽媽先設定一下，大約 1 分鐘。')) setup1(); };
const recOK = () => !!(navigator.mediaDevices && window.MediaRecorder);
function setup1() {
  show(`<header class="bar"><h2>怎麼叫小朋友？</h2></header><div class="form"><label for="nick">小名</label><input id="nick" maxlength="8" placeholder="例如：球球" value="${esc(S.nick)}" autocomplete="off">
    <p class="sub">遊戲會這樣叫：「<b id="np">${esc(nick())}</b>，我們來玩注音遊戲吧！」小名只存在這台手機裡。</p>${recRow('name', '錄一次唸小名的聲音', '用平常叫孩子的語氣')}</div>
    <footer>${btn('s2', '下一步', 'main', 'next')}</footer>`, { cls: 'pp' });
  const i = $('#nick'); i.oninput = () => { S.nick = i.value.trim(); save(); $('#np').textContent = nick(); };
}
ACT.s2 = () => {
  show(`<header class="bar"><h2>要讓夥伴聽小朋友說話嗎？</h2></header><div class="form"><p>打開後，小朋友叫出「蘋果」，圖卡就會跳起來。聽不懂的時候夥伴會示範，不算錯。</p>
    <p class="sub">實驗版用的是瀏覽器內建的語音辨識，聲音可能會送到 Apple 或 Google 處理。正式版會改成只在手機裡辨識。不打開也能玩，用點的就可以。</p>${SR ? '' : '<p class="warn">這個瀏覽器沒有語音辨識，會用點的方式玩。</p>'}</div>
    <footer class="col">${SR ? btn('s3:1', '打開麥克風', 'main', 'mic') : ''}${btn('s3:0', '先用點的', SR ? 'soft' : 'main', 'hand')}</footer>`, { cls: 'pp' });
};
ACT.s3 = v => {
  S.asr = v === '1'; save();
  show(`<header class="bar"><h2>從哪一顆星球開始？</h2></header><div class="plist">${PLANETS.map((q, p) => `<button data-a="s4:${p}" style="${paletteCSS(S.style, p)}">${planetSVG(p, { mini: true })}<span><b>${q.name}</b><small>${q.teach}</small></span>${q.free ? '<em>免費</em>' : ''}</button>`).join('')}</div><p class="sub center">之後可以在設定裡改。沒學過注音就選第一顆。</p>`, { cls: 'pp' });
};
ACT.s4 = async p => { p = +p; if (!paid(p)) { shop(p); return; } S.start = S.at = p; save(); S.setup ? parentHome() : chooseBuddy(); };
function chooseBuddy() {
  show(`<h2 class="cap">挑一個夥伴，一起去探險！</h2><div class="trio">${Object.keys(BUDDY).map(k => `<button data-a="meet:${k}" id="b-${k}">${buddy(k, 2)}<b>${BUDDY[k].name}</b><small>會${BUDDY[k].skill}</small></button>`).join('')}</div><footer id="foot"></footer>`, { cls: 'choose' });
  say('挑一個夥伴，一起去探險吧！');
}
ACT.meet = k => { document.querySelectorAll('.trio button').forEach(b => b.classList.toggle('on', b.id === 'b-' + k)); SFX.pop(); if (k === 'bobo') SFX.song(); say(BUDDY[k].line); $('#foot').innerHTML = btn('adopt:' + k, '就是你了！', 'main huge pulse', 'heart'); };
ACT.adopt = async k => {
  S.buddy = k; S.setup = true; S.fed = 0; save();
  const t = show(`<div class="mid"><div class="big hop" id="me">${me()}</div><h2>${BUDDY[k].name}還在蛋裡面</h2><p class="sub">收集貼紙餵牠，牠就會出來找你玩</p></div>${btn('enter', '一起去探險', 'main huge', 'play')}`, { cls: 'finish' });
  await say(`${BUDDY[k].name}還在蛋裡面，收集貼紙餵牠，牠就會出來找你玩！`); if (alive(t)) $('.btn.main').classList.add('pulse');
};

// ===== 錄音小元件 =====
const recRow = (k, title, sub = '') => `<div class="rec" data-k="${k}"><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="rb2">${recBtns(k)}</span></div>`;
const recBtns = k => (S.recs[k] ? ibtn('rplay:' + k, 'play', '播放') + ibtn('rdel:' + k, 'trash', '刪掉', 'quiet') : '') + ibtn('rec:' + k, 'mic', S.recs[k] ? '重錄' : '錄音', 'red');
const recFresh = k => { const e = document.querySelector(`.rec[data-k="${CSS.escape(k)}"] .rb2`); if (e) e.innerHTML = recBtns(k); };
const micFail = () => modal(`<h2>這裡不能錄音</h2><p>可能是沒有允許麥克風，或是正在 App 裡面開啟。請改用手機的 Safari 或 Chrome 打開網址，再按「允許」。沒有錄音也能玩，會用預設的聲音。</p>${btn('close', '知道了', 'main')}`);
ACT.rec = async k => {
  if (REC) { const b = await REC.stop(); await box.put(k, b); recFresh(k); return; }
  try { await recStart(); } catch (e) { return micFail(); }
  const e = document.querySelector(`.rec[data-k="${CSS.escape(k)}"] .rb2`); if (e) e.innerHTML = `<i class="live"></i>${ibtn('rec:' + k, 'stop', '停止', 'red on')}`;
  const r = REC; setTimeout(() => { if (REC === r) ACT.rec(k); }, 8000);
  onLeave = async () => { if (REC === r) { await REC.stop(); } };
};
ACT.rplay = k => { stopSound(); playRec(k); };
ACT.rdel = async k => { await box.del(k); recFresh(k); };

// ===== 爸媽專區 =====
ACT.parent = async () => { if (await gate(false)) parentHome(); };
const phead = (t, back = 'phome') => `<header class="bar">${ibtn(back, 'back', '回去')}<h2>${t}</h2></header>`;
function parentHome() {
  const l = learnedText();
  show(`<header class="bar">${ibtn('home', 'back', '回遊戲')}<h2>爸媽專區</h2></header><div class="note"><small>今天</small><p>${l ? `學會了 <b>${esc(l)}</b>` : '還沒有新學會的注音'}</p></div>
    <div class="menu">${[['prog', 'star', '學習進度', '哪些會了、哪些還在練習'], ['studio', 'mic', '錄音室', '用你的聲音唸注音、鼓勵和小名'], ['clone', 'heart', '聲音克隆', S.clone.status === 'ready' ? '已經做好了' : '錄 24 句，換成你的聲音'], ['shop', 'lock', '完整版', S.bought ? '已購買' : '一次買斷，不用訂閱'], ['settings', 'pen', '設定', '小名、麥克風、時間、星球、畫風'], ['about', 'book', '隱私和說明', '資料放在哪裡、怎麼刪掉']].map(m => `<button data-a="${m[0]}">${ic(m[1])}<span><b>${m[2]}</b><small>${m[3]}</small></span></button>`).join('')}</div>`, { cls: 'pp' });
}
ACT.phome = parentHome;
ACT.prog = () => {
  const c = [0, 0, 0]; SYMBOLS.forEach(s => c[statusOf(s.z)]++);
  const back = SYMBOLS.filter(s => S.mem[s.z] && S.mem[s.z].learned && S.mem[s.z].miss), hard = SYMBOLS.filter(s => S.mem[s.z] && !S.mem[s.z].learned && S.mem[s.z].miss).sort((a, b) => S.mem[b.z].miss - S.mem[a.z].miss);
  show(`${phead('學習進度')}<div class="form"><p class="sum3"><span><b>${c[2]}</b>會了</span><span><b>${c[1]}</b>練習中</span><span><b>${c[0]}</b>還沒學</span></p>
    ${back.length ? `<h3>原本不會，現在會了</h3><p class="won">${back.map(s => `<span>${zg(s.z)}</span>`).join('')}</p><p class="sub">${back.slice(0, 4).map(s => `原本${s.z}不會，現在會了`).join('；')}</p>` : ''}
    ${hard.length ? `<h3>還要多練習</h3><p class="won hard">${hard.map(s => `<span>${zg(s.z)}</span>`).join('')}</p><p class="sub">遊戲會自動讓這些多出現幾次，學會了再慢慢減少。</p>` : ''}
    <h3>37 個注音</h3><div class="pgrid">${SYMBOLS.map(s => `<span class="s${statusOf(s.z)}" aria-label="${s.z} ${['還沒學', '練習中', '會了'][statusOf(s.z)]}">${zg(s.z)}<small>${['', '練習', '會了'][statusOf(s.z)]}</small></span>`).join('')}</div></div>`, { cls: 'pp' });
};
ACT.studio = () => show(`${phead('錄音室')}<div class="form"><p class="sub">錄好的馬上會用在遊戲裡，沒錄的用預設聲音。按紅色開始，再按一次停止。單一注音請唸短短的，例如「ㄅ」不要拉長。</p>
  <h3>小名和鼓勵</h3>${recRow('name', esc(nick()), '叫小名')}${PRAISE.map((x, i) => recRow('p' + i, x)).join('')}<h3>37 個注音</h3>${SYMBOLS.map(s => recRow('z:' + s.z, `${s.z}`, s.word)).join('')}</div>`, { cls: 'pp' });
ACT.settings = () => show(`${phead('設定')}<div class="form"><label for="nick">小名</label><input id="nick" maxlength="8" value="${esc(S.nick)}" autocomplete="off">
  <h3>聽小朋友說話</h3>${seg('asr', [['1', '打開'], ['0', '用點的']], S.asr ? '1' : '0')}${asrDead || !SR ? '<p class="warn">這個瀏覽器目前不能用語音辨識。</p>' : ''}
  <h3>一次玩多久</h3>${seg('limit', [['5', '5 分鐘'], ['8', '8 分鐘'], ['10', '10 分鐘']], String(S.limit))}<h3>遊戲聲音</h3>${seg('mute', [['0', '打開'], ['1', '關掉']], S.mute ? '1' : '0')}
  <h3>從哪一顆星球開始</h3>${btn('s3b', PLANETS[S.start].name + '・' + PLANETS[S.start].teach, 'soft wide', 'map')}
  <h3>畫風（三款樣張，請董事長挑）</h3><div class="styles">${Object.keys(STYLES).map(styleCard).join('')}</div>
  <h3>試玩用</h3>${seg('trial', [['0', '照正式流程'], ['1', '全部星球打開']], S.trial ? '1' : '0')}</div>`, { cls: 'pp' }) && ($('#nick').oninput = e => { S.nick = e.target.value.trim(); save(); });
const seg = (k, os, v) => `<div class="seg" role="group">${os.map(o => `<button data-a="set:${k}:${o[0]}" class="${o[0] === v ? 'on' : ''}" aria-pressed="${o[0] === v}">${o[1]}</button>`).join('')}</div>`;
ACT.set = r => { const [k, v] = r.split(':'); if (k === 'limit') { S.limit = +v; today().budget = Math.max(S.day.secs, 0) + S.limit * 60; } else S[k] = v === '1'; if (k === 'asr') asrDead = false; save(); const y = $('#app').scrollTop; ACT.settings(); $('#app').scrollTop = y; };
ACT.s3b = () => ACT.s3(S.asr ? '1' : '0');
const styleCard = k => `<button class="stylec st${k} ${S.style === k ? 'on' : ''}" data-a="style:${k}" style="${paletteCSS(k, 5)}"><b>${k}　${STYLES[k].name}</b><span class="row">${buddy('bobo', 2)}</span><span class="row">${['ㄅ', 'ㄆ', 'ㄇ'].map(z => `<i>${pic(SYM[z].word)}${zg(z)}</i>`).join('')}</span><small>${STYLES[k].note}</small></button>`;
ACT.style = k => { S.style = k; save(); const y = $('#app').scrollTop; ACT.settings(); $('#app').scrollTop = y; };

// ---- 完整版（實驗版不會真的收費）----
function shop() {
  show(`${phead('完整版', S.setup ? 'phome' : 's3x')}<div class="form shop"><div class="row">${[2, 3, 4, 5, 6].map(p => `<span style="${paletteCSS(S.style, p)}">${planetSVG(p, { mini: true })}</span>`).join('')}</div>
    <h3>打開後面五顆星球</h3><ul><li>拼音、聲調、描紅、短句、小短文</li><li>聲音克隆，一家做一次</li><li>之後新增的功能，全部免費拿到</li><li>沒有廣告，沒有訂閱</li></ul>
    <p class="price"><s>NT$150</s> <b>NT$120</b> 早鳥價，買一次就好</p><p class="warn">實驗版不會真的收費，按下去只是模擬。</p></div>
    <footer class="col">${S.bought ? btn('phome', '已經打開了', 'main', 'check') : btn('buy', '模擬購買', 'main', 'heart')}${btn('restore', '恢復購買', 'soft')}</footer>`, { cls: 'pp' });
}
ACT.shop = shop; ACT.s3x = () => ACT.s3(S.asr ? '1' : '0');
ACT.buy = async () => { if (await gate(true, '付錢之前，請大人算一題。')) { S.bought = true; save(); modal(`<h2>全部星球都打開了</h2><p>這是模擬購買，沒有扣款。</p>${btn('bought', '好', 'main', 'check')}`); } };
ACT.bought = () => { closeModal(); S.setup ? ACT.map() : ACT.s3x(); };
ACT.restore = () => modal(`<h2>恢復購買</h2><p>${S.bought ? '這台手機已經是完整版。' : '找不到購買紀錄。正式版會向 App Store 或 Google Play 查詢。'}</p>${btn('close', '好', 'main')}`);

// ---- 隱私 ----
ACT.about = () => show(`${phead('隱私和說明')}<div class="form"><h3>資料放在哪裡</h3><p>小名、進度、錄音、故事都只存在這台手機的瀏覽器裡。沒有廣告、沒有追蹤、不用註冊。清除瀏覽器資料就會消失。</p>
  <h3>會用到網路的地方</h3><p>打開「聽小朋友說話」時，瀏覽器可能把聲音送到 Apple 或 Google 辨識。關掉就不會。聲音克隆在實驗版是假資料，不會上傳任何聲音。</p>
  <h3>刪掉所有資料</h3><p class="sub">小名、進度、錄音全部刪除，不能復原。</p>${btn('wipe', '刪掉所有資料', 'soft danger', 'trash')}</div>`, { cls: 'pp' });
ACT.wipe = () => modal(`<h2>真的要全部刪掉嗎？</h2><p>小名、進度、貼紙、錄音和故事都會消失。</p>${btn('wipe2', '刪掉', 'main danger', 'trash')}${btn('close', '留著', 'soft')}`);
ACT.wipe2 = async () => { for (const k of Object.keys(S.recs)) await box.del(k); S = fresh(); save(); closeModal(); splash(); };

// ===== 聲音克隆（流程先做好，API 是假資料）=====
// 正式版：這裡改成呼叫自己的伺服器，金鑰只放在伺服器，手機裡沒有金鑰。
const cloneApi = {
  async generate(onStep) { for (const [n, p] of [['上傳（模擬）', 20], ['建立聲音（模擬）', 45], ['生成 37 個注音和聲調（模擬）', 80], ['存回手機，刪掉原始錄音', 100]]) { onStep(n, p); await wait(900); } return { ok: true, voice: 'fake' }; }
};
ACT.clone = async () => {
  const c = S.clone;
  if (c.status === 'ready') return show(`${phead('聲音克隆')}<div class="form"><h3>你的聲音做好了</h3><p>注音、鼓勵的話都會用這個聲音唸。實驗版是假資料，用比較低的預設聲音代替。</p>${btn('ctest', '聽聽看', 'soft wide', 'ear')}<p class="sub">原始錄音已經刪掉。這個聲音只能唸遊戲裡固定的內容，不能輸入文字叫它唸。</p></div><footer>${btn('cdel', '刪掉這個聲音', 'soft danger', 'trash')}</footer>`, { cls: 'pp' });
  if (c.ok) return cloneRec();
  if (!S.bought && !S.trial) { modal(`<h2>聲音克隆在完整版裡</h2><p>打開完整版就能使用，不用另外付錢。</p>${btn('shop2', '看完整版', 'main')}${btn('close', '先不要', 'soft')}`); return; }
  show(`${phead('聲音克隆')}<div class="form"><p>照著畫面唸 24 句，大約 3 分鐘，可以分次錄。做好之後，遊戲就用你的聲音陪孩子。</p><ul><li>只有家長能錄，不要錄小朋友或別人的聲音</li><li>聲音會傳給合作的語音公司做一次，做好就刪掉原始錄音</li><li>只能唸遊戲裡固定的內容</li><li>隨時可以刪掉</li></ul>
    <label class="chk"><input type="checkbox" id="agree"><span>我是小朋友的家長，錄的是我自己的聲音，我同意用它生成遊戲裡的聲音。</span></label></div><footer>${btn('cagree', '同意，開始錄', 'main', 'check')}</footer>`, { cls: 'pp' });
};
ACT.shop2 = () => { closeModal(); shop(); };
ACT.cagree = async () => {
  if (!$('#agree').checked) { $('.chk').classList.add('need'); return; }
  if (await gate(true, '確認是大人本人同意。')) { S.clone.ok = Date.now(); save(); cloneRec(); }
};
let ci = 0;
function cloneRec(i) {
  const got = S.clone.got, n = CLONE_LINES.length; ci = i ?? CLONE_LINES.findIndex((_, j) => !got.includes(j)); if (ci < 0) ci = n - 1;
  const txt = CLONE_LINES[ci][0].replace('{n}', nick()), full = got.length >= n;
  show(`${phead('錄你的聲音')}<div class="form"><div class="meter"><i style="width:${got.length / n * 100}%"></i></div><p class="sub center">錄好 ${got.length} / ${n} 句${full ? '，可以生成了' : '，關掉也會記得錄到哪'}</p>
    <div class="line"><small>第 ${ci + 1} 句</small><p>${esc(txt)}</p>${CLONE_LINES[ci][1] ? '<small>這句也會直接用在遊戲裡</small>' : ''}</div><div class="recbig">${ibtn('cprev', 'back', '上一句', 'quiet')}<button class="recb" id="recb" data-a="crec" aria-label="錄這一句">${ic('mic')}</button>${ibtn('cnext', 'next', '下一句', 'quiet')}</div><p class="sub center">安靜的房間，用跟孩子說話的語氣</p></div>
    <footer class="col">${full ? btn('cgen', '生成我的聲音', 'main', 'heart') : btn('cskip', '試玩用：跳過錄音', 'soft')}</footer>`, { cls: 'pp' });
}
ACT.cprev = () => cloneRec(Math.max(0, ci - 1)); ACT.cnext = () => cloneRec(Math.min(CLONE_LINES.length - 1, ci + 1));
ACT.crec = async () => {
  if (REC) {
    const b = await REC.stop(), k = CLONE_LINES[ci][1]; await box.put('raw:' + ci, b); if (k) await box.put(k, b);
    if (!S.clone.got.includes(ci)) S.clone.got.push(ci); save(); return cloneRec(S.clone.got.length < CLONE_LINES.length ? undefined : ci);
  }
  try { await recStart(); } catch (e) { return micFail(); }
  $('#recb').classList.add('on'); $('#recb').innerHTML = ic('stop'); const r = REC; onLeave = async () => { if (REC === r) await REC.stop(); };
};
ACT.cskip = () => { S.clone.got = CLONE_LINES.map((_, i) => i); save(); cloneRec(); };
ACT.cgen = async () => {
  const t = show(`${phead('聲音克隆')}<div class="mid"><div class="big hop">${me({ mood: 'sing' })}</div><h2 id="cs">準備中</h2><div class="meter"><i id="cm" style="width:4%"></i></div><p class="sub">實驗版是假資料，沒有上傳任何聲音</p></div>`, { cls: 'pp' });
  await cloneApi.generate((n, p) => { if (alive(t)) { $('#cs').textContent = n; $('#cm').style.width = p + '%'; } });
  for (const k of Object.keys(S.recs).filter(k => k.startsWith('raw:'))) await box.del(k);      // 生成後刪掉原始錄音
  S.clone = { status: 'ready', got: [], ok: S.clone.ok }; save(); if (alive(t)) ACT.clone();
};
ACT.ctest = () => say(NAME(), 100, Z('ㄅ'), 200, Z('ㄆ'), 200, Z('ㄇ'), 200, cheer());
ACT.cdel = () => modal(`<h2>刪掉克隆的聲音？</h2><p>遊戲會改回預設聲音，隨時可以再做一次。</p>${btn('cdel2', '刪掉', 'main danger', 'trash')}${btn('close', '留著', 'soft')}`);
ACT.cdel2 = () => { S.clone = { status: 'none', got: [] }; save(); closeModal(); parentHome(); };

// ===== 故事櫃（免費）=====
const storyTitle = i => STORIES[i][0], skey = i => 'story:' + i;
ACT.cupboard = () => show(`<header class="bar">${ibtn('home', 'back', '回去')}<h2>故事櫃</h2></header><div class="shelf">${STORIES.map((s, i) => `<button data-a="story:${i}" class="bk c${i % 4}">${pic(['蘋果', '大象', '安全帽', '烏龜', '貓咪', '小熊', '長頸鹿', '恐龍', '蜜蜂', '爸爸'][i])}<b>${s[0]}</b>${S.recs[skey(i)] ? '<em>有錄音</em>' : ''}</button>`).join('')}
  ${S.free.map(f => `<button data-a="free:${f.id}" class="bk c0">${me()}<b>${esc(f.t)}</b><em>有錄音</em></button>`).join('')}<button data-a="freerec" class="bk add">${ic('mic')}<b>自己講一個</b></button></div>`, { cls: 'cup' });
// 學過的注音，故事裡會標出來
function storyHTML(i) {
  const words = SYMBOLS.filter(s => S.mem[s.z] && s.word.length > 1).map(s => s);
  return STORIES[i][1].split('\n').filter(Boolean).map(p => {
    let h = esc(p).replace(/\{n\}/g, `<b class="hero">${esc(nick())}</b>`);
    if (words.length) h = h.replace(new RegExp(words.map(w => w.word).join('|'), 'g'), w => ruby(bySym(w).zy, 'in'));
    return `<p>${h}</p>`;
  }).join('');
}
ACT.story = i => {
  i = +i; const k = skey(i), has = S.recs[k];
  show(`<header class="bar">${ibtn('cupboard', 'back', '回去')}<h2>${storyTitle(i)}</h2></header><article class="story">${storyHTML(i)}</article>
    <footer class="stbar">${btn('splay:' + i, has ? '聽爸媽講' : '聽故事', 'main', 'play')}${ibtn('bed:' + i, 'moon', '睡前模式')}${ibtn('srec:' + i, 'mic', has ? '重新錄' : '爸媽錄音', 'red')}${has ? ibtn('sdel:' + k, 'trash', '刪掉錄音', 'quiet') : ''}</footer>`, { cls: 'storyp' });
};
async function tellStory(i, each) { const k = skey(i); if (S.recs[k] && await playRec(k)) return true; const ps = STORIES[i][1].replace(/\{n\}/g, nick()).split('\n').filter(Boolean); for (let j = 0; j < ps.length; j++) { each && each(j); if (!await say({ t: ps[j], rate: .85 }, 350)) return false; } return true; }
ACT.splay = async i => { const t = scr; stopSound(); const b = $('.stbar .btn'); b.dataset.a = 'story:' + i; b.innerHTML = ic('stop') + '<span>停止</span>'; const ps = document.querySelectorAll('.story p'); await tellStory(+i, j => { if (alive(t)) { ps.forEach((e, x) => e.classList.toggle('lit', x === j)); ps[j].scrollIntoView({ block: 'center', behavior: 'smooth' }); } }); if (alive(t)) ACT.story(i); };
ACT.sdel = async k => { await box.del(k); ACT.story(k.split(':')[1]); };
ACT.srec = async i => {
  if (!await gate(false, '錄故事要請大人來。')) return;
  try { await recStart(); } catch (e) { return micFail(); }
  const t = show(`<header class="bar"><i class="live"></i><h2>錄音中 <span id="clk">0:00</span></h2></header><article class="story">${storyHTML(+i)}</article><footer>${btn('sstop:' + i, '講完了', 'main', 'stop')}</footer>`, { cls: 'storyp' }); clock(t);
};
const clock = t => { const s = Date.now(), r = REC; const h = setInterval(() => { if (!alive(t)) return clearInterval(h); const x = Math.floor((Date.now() - s) / 1000); $('#clk').textContent = `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; }, 500); onLeave = async () => { if (REC === r && r) await REC.stop(); }; };
ACT.sstop = async i => { if (!REC) return; const b = await REC.stop(); await box.put(skey(i), b); ACT.story(i); };
ACT.freerec = async () => {
  if (!await gate(false, '錄故事要請大人來。')) return;
  try { await recStart(); } catch (e) { return micFail(); }
  const t = show(`<header class="bar"><i class="live"></i><h2>錄音中 <span id="clk">0:00</span></h2></header><div class="mid"><div class="big hop">${me()}</div><h2>自由講，想講什麼都可以</h2><p class="sub">今天發生的事、小時候的事、想對${esc(nick())}說的話</p></div><footer>${btn('fstop', '講完了', 'main', 'stop')}</footer>`, { cls: 'storyp' }); clock(t);
};
ACT.fstop = async () => { if (!REC) return; const b = await REC.stop(), id = 'free' + Date.now(), d = new Date(); await box.put(id, b); S.free.push({ id, t: `${d.getMonth() + 1} 月 ${d.getDate()} 日的故事` }); save(); ACT.cupboard(); };
ACT.free = id => { const f = S.free.find(x => x.id === id); if (!f) return; const t = show(`<header class="bar">${ibtn('cupboard', 'back', '回去')}<h2>${esc(f.t)}</h2></header><div class="mid"><div class="big hop">${me()}</div></div><footer class="stbar">${btn('fplay:' + id, '聽故事', 'main', 'play')}${ibtn('bedf:' + id, 'moon', '睡前模式')}${ibtn('fdel:' + id, 'trash', '刪掉', 'quiet')}</footer>`, { cls: 'storyp' }); };
ACT.fplay = id => { stopSound(); playRec(id); };
ACT.fdel = async id => { if (!await gate(false, '刪掉錄音要請大人來。')) return; await box.del(id); S.free = S.free.filter(f => f.id !== id); save(); ACT.cupboard(); };
// ---- 睡前模式：畫面變暗，播完自動關 ----
async function bed(title, tell) {
  const t = show(`<button class="bed" data-a="cupboard" aria-label="點一下離開睡前模式"><svg viewBox="0 0 100 100"><path d="M70,62A30,30 0 1 1 42,22A25,25 0 0 0 70,62Z"/></svg><b>${title}</b><small>點一下可以離開</small></button>`, { cls: 'bedp' });
  document.body.classList.add('dark'); let lock; try { lock = await navigator.wakeLock.request('screen'); } catch (e) { /* 不支援就算了 */ }
  await tell(); try { lock && lock.release(); } catch (e) { /* 已放開 */ }
  if (alive(t)) { $('.bed').classList.add('off'); stopSound(); if (AC) AC.suspend(); }
}
ACT.bed = i => bed(storyTitle(+i), () => tellStory(+i));
ACT.bedf = id => bed('晚安', () => playRec(id));

// ===== 開始 =====
globalThis.KZ = { get S() { return S; }, get G() { return G; }, hitWord: (t, z) => hitWord(t, SYM[z]), hitSyl, hitSay, due: () => dueItems(9, k => k in SYM), CH };   // 自動測試讀進度用
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => { /* 單檔版沒有這個檔也能玩 */ });
splash();
