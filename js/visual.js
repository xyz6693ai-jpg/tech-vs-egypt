// 只讀遊戲狀態。舞台留白、場景照明、戰況與特寫共用原畫布的座標。
'use strict';
const Visual = (() => {
  let air = 0, lastLeft = -1, inIntro = false;
  const clamp = v => Math.min(1, Math.max(0, v));

  function viewport() {
    const css = getComputedStyle(document.body);
    const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(css['padding' + side]) || 0);
    return { top, left, vw: innerWidth - left - right, vh: innerHeight - top - bottom };
  }
  function resize(space) {
    air = Math.max(0, Math.min(150, Math.floor(space)));
    stageEl.style.height = (STAGE_H + air) + 'px';
    stageEl.style.setProperty('--air', air + 'px');
  }
  function mission() {
    const w = G.wave, n = CHAPTER_WAVES * CHAPTER_N, ch = chapterOf(w);
    const endless = w > n;
    $('chapterNo').textContent = endless ? '∞' : '第 ' + ch + ' 章';
    $('sceneName').textContent = endless ? '無盡冥界' : CHAPTERS[ch].scene;
    $('sWave').textContent = endless ? '第 ' + (w - n) + ' 波' : '第 ' + w + ' / ' + n + ' 波';
    $('mission').classList.toggle('boss-wave', isBossWave(w));
    $('routeFill').style.width = (100 * Math.min(w / n, 1)) + '%';
    $('mission').style.setProperty('--chapters', CHAPTER_N);
    $('mission').classList.toggle('complete', endless || !!META.mainClear);
  }
  function status() {
    if (!!G.intro !== inIntro) {
      inIntro = !!G.intro;
      stageEl.classList.toggle('cinematic', inIntro);
    }
    if (G.phase !== 'fight') return;
    const left = G.monsters.length + G.queue.length;
    if (left !== lastLeft) {
      $('enemyLeft').textContent = '剩餘敵人  ' + left;
      lastLeft = left;
    }
  }

  // 只在重建背景快取時上色。中間保留壁畫暖光，腳下壓暗以襯出移動輪廓。
  function lightScene(c, w, h, floor) {
    const falloff = c.createLinearGradient(0, 0, 0, h);
    falloff.addColorStop(0, '#041226');
    falloff.addColorStop(.26, 'rgba(6,15,36,.1)');
    falloff.addColorStop(clamp(floor / h), 'rgba(226,137,50,.08)');
    falloff.addColorStop(1, 'rgba(7,10,25,.46)');
    c.fillStyle = falloff; c.fillRect(0, 0, w, h);
    const rim = c.createRadialGradient(w * .55, floor, 48, w * .55, floor, 245);
    rim.addColorStop(0, 'rgba(255,169,57,.05)');
    rim.addColorStop(1, 'rgba(1,7,23,.48)');
    c.fillStyle = rim; c.fillRect(0, 0, w, h);
  }
  function vitals(c, boss) {
    const hero = FXLIB.hero.P, bar = FXLIB.boss.P.bar;
    const hp = clamp(G.life / G.maxLife), low = hp < hero.low;
    const color = low ? (Math.sin(G.time * hero.blink) > 0 ? '#ffb0b0' : hero.lowCol) : hero.col;
    c.save();
    c.textBaseline = 'middle';
    function meter(y, label, value, fill, ghost, ink, height) {
      const x = 104, w = FIELD_W - x - 63, h = height;
      roundRect(c, 9, y - 11, FIELD_W - 18, 22, 6);
      c.fillStyle = 'rgba(4,13,28,.88)'; c.fill();
      c.font = '900 13px ' + FONT_TITLE; c.textAlign = 'left'; c.fillStyle = ink;
      c.fillText(label, 17, y, x - 24);
      c.font = 'bold 12px ' + FONT_NUM; c.textAlign = 'right'; c.fillStyle = '#fff';
      c.fillText(Math.ceil(value * 100) + '%', FIELD_W - 15, y, 41);
      c.fillStyle = '#304456'; c.fillRect(x, y - h/2, w, h);
      if (ghost > value) { c.fillStyle = bar.ghost; c.fillRect(x, y - h/2, w * ghost, h); }
      c.fillStyle = fill; c.fillRect(x, y - h/2, w * value, h);
      c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x, y - h/2, w * value, 1.5);
      c.fillStyle = 'rgba(3,8,16,.4)';
      for (let i = 1; i < 10; i++) c.fillRect(x + w * i/10, y - h/2, 1, h);
    }
    meter(54, hero.label, hp, color, hp, low ? hero.lowCol : hero.labelCol, hero.barH);
    if (boss) {
      c.globalAlpha = boss.barK;
      const ch = MONSTERS[boss.type].ch;
      meter(79, CHAPTERS[ch].name, clamp(boss.hp / boss.maxHp), bar.col, boss.hpBig, bar.nameCol, bar.h);
    }
    c.restore();
  }

  // 取最下面連續的實格，不能讓進度條橫跨 L 形武器的缺口。
  function cooldown(c, it, gx, gy, p) {
    if (it.offT > 0) return;
    if (p == null) {
      const stats = G.statCache.get(it.uid);
      if (!stats || !stats.every) return;
      p = clamp(1 - Math.max(0, it.cd) / stats.every);
    }
    const row = it.h - 1;
    let start = it.w;
    for (const [x, y] of it.cells) if (y === row) start = Math.min(start, x);
    let end = start + 1;
    while (end < it.w && it.cells.some(([x,y]) => x === end && y === row)) end++;
    const left = gx + (it.x + start) * CELL + 6, y = gy + (it.y + it.h) * CELL - 9;
    const w = (end - start) * CELL - 12;
    if (w <= 0) return;
    c.save();
    c.fillStyle = '#030b18'; c.fillRect(left - 1, y - 1, w + 2, 6);
    c.fillStyle = '#385064'; c.fillRect(left, y, w, 4);
    c.fillStyle = p >= .9 ? '#ffe68e' : '#4af7eb'; c.fillRect(left, y, w * p, 4);
    c.fillStyle = '#edffff'; c.fillRect(left + Math.max(0, w * p - 2), y, 2, 4);
    c.restore();
  }

  // 沿用原本的停格/跳過計時。特寫是獨立繪圖，不放大戰場邊緣或碰撞盒。
  function intro(c, state, bg) {
    const {m, e} = state, lib = FXLIB.boss, I = lib.P.intro;
    const ch = MONSTERS[m.type].ch, im = artImg(MONSTER_ART[m.type]);
    const W = FIELD_W, H = FIELD_H, cx = W/2, cy = H * .405;
    const a = clamp(Math.min(e, lib.intro.total() - e) / Math.max(.01, I.zoomOut * .7));
    const z = lib.intro.zoom(e);
    c.save(); c.globalAlpha = a;
    if (bg) c.drawImage(fieldBg(bg, c.getTransform().a), 0, 0, W, FIELD_HMAX);
    c.fillStyle = 'rgba(3,8,24,' + clamp(.68 + I.tint) + ')'; c.fillRect(0, 0, W, H);
    const light = c.createRadialGradient(cx, cy, 3, cx, cy, 166);
    light.addColorStop(0, '#f5a534'); light.addColorStop(.5, 'rgba(190,90,7,.58)'); light.addColorStop(1, 'rgba(85,25,15,0)');
    c.fillStyle = light; c.fillRect(0, 0, W, H);
    c.save(); c.translate(cx, cy); c.rotate(e * .09);
    for (const r of [104, 111, 130, 134]) {
      c.beginPath(); c.arc(0,0,r,0,Math.PI*2);
      c.lineWidth = r === 111 ? 2 : 1; c.strokeStyle = r === 111 ? '#ffcf68' : '#af783a'; c.stroke();
    }
    for (let i = 0; i < 48; i++) {
      c.rotate(Math.PI / 24); c.fillStyle = i % 4 ? '#c1873d' : '#ffdf83';
      if (i % 4) c.fillRect(-1, 115, 2, 6);
      else { c.beginPath(); c.moveTo(0,112); c.lineTo(5,120); c.lineTo(0,128); c.lineTo(-5,120); c.closePath(); c.fill(); }
    }
    c.restore();
    if (im) {
      const k = Math.min(302 / im.naturalWidth, H * .565 / im.naturalHeight) * (.85 + .15 * z / Math.max(1,I.zoom));
      const w = im.naturalWidth * k, h = im.naturalHeight * k;
      c.drawImage(im, cx - w/2, cy - h/2, w, h);
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffe59c'; c.font = '900 14px ' + FONT_TITLE;
    c.fillText('第 ' + ch + ' 章   /   首領', cx, 25);
    const y = H - Math.max(104, Math.min(120, I.band + 22));
    const band = c.createLinearGradient(0,y,0,H);
    band.addColorStop(0,'rgba(9,15,29,' + clamp(.31+I.bandA) + ')'); band.addColorStop(1,'#071426');
    c.fillStyle = band; c.fillRect(0,y,W,H-y);
    c.fillStyle = '#eab75b'; c.fillRect(20,y,W-40,1.5);
    c.font = '900 ' + I.nameSize + 'px ' + FONT_TITLE;
    c.lineWidth = 5; c.strokeStyle = '#492813'; c.strokeText(CHAPTERS[ch].name,cx,y+31,W-40);
    c.fillStyle = I.nameCol; c.fillText(CHAPTERS[ch].name,cx,y+31,W-40);
    c.font = '700 ' + I.subSize + 'px ' + FONT_TITLE; c.fillStyle = I.subCol;
    c.fillText(lib.SUB[ch] || CHAPTERS[ch].scene, cx, y+65, W-18);
    c.fillStyle = '#b0c9d9'; c.font = 'bold 12px ' + FONT_TITLE; c.fillText(I.skipTxt, cx, H-14);
    c.restore();
  }
  return {viewport, resize, mission, status, lightScene, vitals, cooldown, intro, get air() {return air;}};
})();
