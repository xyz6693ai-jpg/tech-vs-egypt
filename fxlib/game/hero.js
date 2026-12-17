// 特效庫｜場景｜主角不被怪擋住（工單27 第二項）
// 防火牆：主角前面一道淡淡的青色光牆（駭客風、有掃描線），怪走到這條線就停下來打，不會疊到主角身上；
//   擠不下的（同時打的怪滿了）在後面排隊，上下錯開一點。
// 主角血條：固定在畫面上方（王的大血條下面），寫「主角」；血低於 30% 會閃紅、畫面四邊發紅，越少越紅。
// 小怪頭上的血條：平常不顯示，被打才出現，約 2 秒沒被打就淡出；細一半。王頭上的血條拿掉，只留上方大血條。
// 遊戲：js/game.js（怪停的位置、排隊、畫防火牆、主角最上層、上方血條、紅邊）、js/fx.js fxHpBar 讀這裡。
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    // 防火牆
    fwX: 74,          // 防火牆在哪（從左邊算幾像素；原本的停止線也是 74）
    fwOn: true,       // 畫不畫光牆
    fwW: 6,           // 光牆多寬
    fwA: 0.32,        // 光牆多亮
    fwCol: '74,240,255',
    fwScan: 0.5,      // 掃描線多明顯
    front: 0.55,      // 怪的身體前緣（圖寬的幾成）頂到牆
    jit: 16,          // 前後隨機錯開（像素）
    back: 24,         // 排隊的往後退多少
    qy: 7,            // 排隊的上下錯開多少
    // 主角
    heroTop: true,    // 主角畫在最上層（怪蓋不到）
    // 上方主角血條
    barY: 72,         // 在戰場的哪個高度（王的大血條在 52）
    barH: 8,          // 多粗
    side: 20,         // 左右留多少
    label: '主角',
    labelCol: '#7ff6ff',
    col: '#4dffa0',
    lowCol: '#ff4d4d',
    low: 0.3,         // 低於幾成算危險
    blink: 12,        // 危險時閃多快
    edge: 0.6,        // 畫面四邊發紅最紅到多少
    edgeW: 46,        // 紅邊多寬
    // 小怪頭上的血條
    hpShow: 2,        // 被打之後顯示幾秒
    hpFade: 0.4,      // 最後幾秒淡出
    hpH: 0.5,         // 粗細（原本的幾倍）
    bossHead: false,  // 王頭上要不要血條（不要：只留上方大血條）
  };
  // 防火牆：x 那條線，從 y0 到 y1
  function drawWall(c, x, y0, y1, t, p = P) {
    if (!p.fwOn) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(x - p.fwW * 2, 0, x + p.fwW * 2, 0);
    g.addColorStop(0, `rgba(${p.fwCol},0)`); g.addColorStop(0.5, `rgba(${p.fwCol},${p.fwA})`); g.addColorStop(1, `rgba(${p.fwCol},0)`);
    c.fillStyle = g; c.fillRect(x - p.fwW * 2, y0, p.fwW * 4, y1 - y0);
    c.fillStyle = `rgba(${p.fwCol},${Math.min(1, p.fwA * 1.8)})`; c.fillRect(x - 0.75, y0, 1.5, y1 - y0); // 中間亮線
    if (p.fwScan > 0) { // 掃描線：一條條往上跑
      c.fillStyle = `rgba(${p.fwCol},${p.fwA * p.fwScan})`;
      const sp = 7, off = (t * 26) % sp;
      for (let y = y1 - off; y > y0; y -= sp) c.fillRect(x - p.fwW, y, p.fwW * 2, 1.2);
    }
    // 偶爾閃一個小方塊（像訊號）
    const k = Math.floor(t * 3);
    const yy = y0 + ((k * 73) % 100) / 100 * (y1 - y0);
    c.fillStyle = `rgba(${p.fwCol},${p.fwA * (0.5 + 0.5 * Math.sin(t * 20))})`; c.fillRect(x - 3, yy, 6, 3);
    c.restore();
  }
  // 上方主角血條
  function drawBar(c, W, life, maxLife, t, p = P) {
    const pct = Math.max(0, Math.min(1, life / maxLife)), low = pct < p.low;
    c.save();
    c.font = "900 12px 'PHK Title', -apple-system, 'PingFang TC', sans-serif"; c.textBaseline = 'middle'; c.textAlign = 'left';
    const lw = c.measureText(p.label).width, x = p.side + lw + 6, w = W - p.side - x, y = p.barY, h = p.barH;
    c.lineWidth = 3; c.strokeStyle = '#000'; c.strokeText(p.label, p.side, y + h / 2); c.fillStyle = low ? p.lowCol : p.labelCol; c.fillText(p.label, p.side, y + h / 2);
    c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(x - 2, y - 2, w + 4, h + 4);
    let col = low ? p.lowCol : p.col;
    if (low && Math.sin(t * p.blink) > 0) col = '#ffb0b0';
    c.fillStyle = col; c.fillRect(x, y, w * pct, h);
    c.strokeStyle = low ? '#ff6b6b' : 'rgba(127,246,255,.7)'; c.lineWidth = 1.2; c.strokeRect(x - 2, y - 2, w + 4, h + 4);
    if (p.nums !== false) { // 工單53 F2：血條上寫「現在血／最大血」
      const txt = `${Math.max(0, Math.ceil(life))} / ${Math.ceil(maxLife)}`;
      c.font = "900 11px -apple-system, 'PingFang TC', sans-serif"; c.textAlign = 'center';
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(txt, x + w / 2, y + h / 2 + 0.5); c.fillStyle = '#fff'; c.fillText(txt, x + w / 2, y + h / 2 + 0.5);
    }
    c.restore();
  }
  // 血少：畫面四邊發紅（越少越紅）
  function drawEdge(c, W, H, life, maxLife, t, p = P) {
    const pct = Math.max(0, life / maxLife);
    if (pct >= p.low) return;
    const k = (p.low - pct) / p.low, a = p.edge * (0.35 + 0.65 * k) * (0.8 + 0.2 * Math.sin(t * 5));
    c.save();
    const e = p.edgeW;
    const side = (x0, y0, x1, y1, rx, ry, rw, rh) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(255,20,30,${a})`); g.addColorStop(1, 'rgba(255,20,30,0)'); c.fillStyle = g; c.fillRect(rx, ry, rw, rh); };
    side(0, 0, e, 0, 0, 0, e, H); side(W, 0, W - e, 0, W - e, 0, e, H);
    side(0, 0, 0, e, 0, 0, W, e); side(0, H, 0, H - e, 0, H - e, W, e);
    c.restore();
  }
  // 小怪頭上血條的透明度（0＝不畫）
  function headA(m, boss, p = P) {
    if (boss) return p.bossHead ? 1 : 0;
    const s = m.hitShow || 0;
    return s <= 0 ? 0 : Math.min(1, s / p.hpFade);
  }
  FXLIB.hero = { P, drawWall, drawBar, drawEdge, headA };
})(typeof window !== 'undefined' ? window : globalThis);
