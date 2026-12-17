// 特效庫｜這款遊戲專用｜王（工單26）
//   出場特寫停格（挑款頁「王出場」B 款）：時間停住、鏡頭推近王、黑底大字打出名字＋一行小字，約 2 秒拉回開打；點一下就跳過
//   王的大小（比小怪大約 2.5 倍）、畫面上方大血條（寫王的名字）、放大招前蓄力發光、目標底下閃爆的紅色預警圈（只是提示，不改招式數字和時間）
// 用法（遊戲 js/game.js、js/boss.js）：
//   FXLIB.boss.intro.zoom(e)＝這一刻鏡頭放大幾倍（e＝開始後幾秒）；FXLIB.boss.intro.drawText(ctx, W, H, e, 名字, 小字)
//   FXLIB.boss.drawBar(ctx, W, y, 名字, 血量比例, 白色殘影比例)；FXLIB.boss.drawGlow(ctx, x, y, r, f 蓄力 0～1, t)；FXLIB.boss.drawWarn(ctx, x, y, r, ry 比例, f, t)
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    h: 3.6,            // 王畫多高（身體大小的幾倍；原本 3.1，小怪約 2.75 → 王約小怪 2.5 倍）
    hScarab: 2.2,      // 凱布利（本來就扁）
    intro: {
      on: true,        // 每個王出場都播（點一下跳過）
      wait: 0.35,      // 停住後多久開始推近
      zoomIn: 0.4,     // 推近要幾秒
      hold: 1.3,       // 停在特寫幾秒
      zoomOut: 0.4,    // 拉回要幾秒
      zoom: 2.3,       // 推近幾倍
      lookUp: 0.45,    // 鏡頭對準王身上哪裡（0＝腳、1＝頭頂）
      band: 88,        // 黑底多高
      bandA: 0.55,     // 黑底多黑
      nameSize: 44, nameCol: '#ffd257',
      subSize: 16, subCol: '#ffffff',
      tint: 0.08,      // 停住時畫面蓋一層淡藍（表示時間停了）
      skipTxt: '點一下跳過',
    },
    bar: { y: 52, h: 12, side: 20, col: '#e23a3a', back: 'rgba(0,0,0,.65)', edge: '#ffd34d', ghost: 'rgba(255,255,255,.85)', nameSize: 13, nameCol: '#ffe08a', slideT: 0.6 },
    glow: { col: '255,211,77', r: 1.1, a: 0.75, pulse: 9 },        // 大招蓄力：王身上越來越亮的光
    warn: { col: '255,60,60', r: 40, ry: 0.32, w: 4, blink: 25, fillA: 0.25, flash: 0.15 }, // 紅色預警圈
  };
  // 每個王一行小字（施工線先擬，給董事長看）
  const SUB = {
    1: '墓穴長廊的不死之王', 2: '審判大殿・秤亡者的心', 3: '旭日聖甲', 4: '沙暴之神・廢墟的主人',
    5: '石棺裡醒來的古王', 6: '冥界之主・讓倒下的再站起', 7: '聚能主爐裡的烈日', 8: '天空之眼・什麼都看得見',
    9: '尼羅河的鱷神', 10: '智慧之神・握有刪除權限', 11: '混沌巨蛇・把一切打亂', 12: '主系統核心・最後的王',
  };
  const ease = k => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
  const intro = {
    total(p = P) { const I = p.intro; return I.wait + I.zoomIn + I.hold + I.zoomOut; },
    // 這一刻放大幾倍（1＝沒放大）
    zoom(e, p = P) {
      const I = p.intro;
      if (e < I.wait) return 1;
      if (e < I.wait + I.zoomIn) return 1 + (I.zoom - 1) * ease((e - I.wait) / I.zoomIn);
      if (e < I.wait + I.zoomIn + I.hold) return I.zoom;
      return 1 + (I.zoom - 1) * (1 - ease(Math.min(1, (e - I.wait - I.zoomIn - I.hold) / I.zoomOut)));
    },
    // 名字（推近之後才打出來、拉回前收掉）
    drawText(ctx, W, H, e, name, sub, p = P) {
      const I = p.intro, a0 = I.wait + I.zoomIn * 0.6, a1 = I.wait + I.zoomIn + I.hold;
      ctx.save();
      if (I.tint > 0) { ctx.fillStyle = `rgba(120,200,255,${I.tint})`; ctx.fillRect(0, 0, W, H); }
      if (e > a0 && e < a1 + 0.3) {
        const a = Math.min(1, (e - a0) / 0.3, (a1 + 0.3 - e) / 0.3), y = H * 0.38;
        ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = `rgba(0,0,0,${I.bandA})`; ctx.fillRect(0, y, W, I.band);
        ctx.font = `900 ${I.nameSize}px 'PHK Title', -apple-system, "PingFang TC", sans-serif`;
        const nw = ctx.measureText(name).width; // 工單54 N1：稱號＋名字太長就縮字，不超出畫面
        if (nw > W - 24) ctx.font = `900 ${Math.floor(I.nameSize * (W - 24) / nw)}px 'PHK Title', -apple-system, "PingFang TC", sans-serif`;
        ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.strokeText(name, W / 2, y + I.band * 0.57); ctx.fillStyle = I.nameCol; ctx.fillText(name, W / 2, y + I.band * 0.57);
        if (sub) { ctx.font = `800 ${I.subSize}px -apple-system, "PingFang TC", sans-serif`; ctx.lineWidth = 4; ctx.strokeText(sub, W / 2, y + I.band * 0.86); ctx.fillStyle = I.subCol; ctx.fillText(sub, W / 2, y + I.band * 0.86); }
      }
      ctx.globalAlpha = 0.75; ctx.font = '800 12px -apple-system, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
      ctx.fillText(I.skipTxt, W - 10, H - 10);
      ctx.restore();
    },
  };
  // 畫面上方的大血條（寫王的名字）；k＝滑進來 0～1
  // nameX：有給就把名字寫在血條裡、從 nameX 開始（工單37：左上「同頻」小圓章會蓋到上面的名字）
  function drawBar(ctx, W, y, name, pct, ghost, k = 1, p = P, nameX = null) {
    const B = p.bar, x = B.side, w = W - B.side * 2;
    ctx.save(); ctx.globalAlpha *= Math.max(0, Math.min(1, k));
    ctx.fillStyle = B.back; ctx.fillRect(x - 2, y - 2, w + 4, B.h + 4);
    ctx.fillStyle = B.ghost; ctx.fillRect(x, y, w * Math.max(0, ghost), B.h);
    ctx.fillStyle = B.col; ctx.fillRect(x, y, w * Math.max(0, pct), B.h);
    ctx.strokeStyle = B.edge; ctx.lineWidth = 1.5; ctx.strokeRect(x - 2, y - 2, w + 4, B.h + 4);
    ctx.font = `900 ${B.nameSize}px 'PHK Title', -apple-system, "PingFang TC", sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    let nx = x, ny = y - 3;
    if (nameX != null) { nx = Math.max(x + 4, nameX); ny = y + B.h / 2 + 1; ctx.textBaseline = 'middle'; }
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(name, nx, ny); ctx.fillStyle = B.nameCol; ctx.fillText(name, nx, ny);
    ctx.restore();
  }
  const glowCache = new Map();
  function glowImg(col) {
    let g = glowCache.get(col); if (g) return g;
    g = document.createElement('canvas'); g.width = g.height = 64;
    const x = g.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(0.4, `rgba(${col},.45)`); gr.addColorStop(1, `rgba(${col},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); glowCache.set(col, g); return g;
  }
  // 大招蓄力：王身上越來越亮（疊加發光）
  function drawGlow(ctx, x, y, r, f, t, p = P) {
    const G = p.glow, R = r * G.r * (0.7 + 0.5 * f);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, G.a * f * (0.8 + 0.2 * Math.sin(t * G.pulse)));
    ctx.drawImage(glowImg(G.col), x - R, y - R, R * 2, R * 2); ctx.restore();
  }
  // 紅色預警圈：外圈閃、裡面越填越滿，蓄滿前閃爆一下
  function drawWarn(ctx, x, y, r, ry, f, t, p = P) {
    const Wn = p.warn, R = r || Wn.r, k = ry == null ? Wn.ry : ry;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, k);
    ctx.strokeStyle = `rgba(${Wn.col},${0.5 + 0.5 * Math.sin(t * Wn.blink)})`; ctx.lineWidth = Wn.w / k * 0.6;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `rgba(${Wn.col},${Wn.fillA})`; ctx.beginPath(); ctx.arc(0, 0, R * Math.min(1, f), 0, Math.PI * 2); ctx.fill();
    if (f > 1 - Wn.flash) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${(f - (1 - Wn.flash)) / Wn.flash * 0.5})`; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  FXLIB.boss = { P, SUB, intro, drawBar, drawGlow, drawWarn };
})(typeof window !== 'undefined' ? window : globalThis);
