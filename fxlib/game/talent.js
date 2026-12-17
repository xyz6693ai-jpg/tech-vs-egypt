// 特效庫｜天賦盤的樣子（工單28；工單54 加 B 綠色舊電路板 style:'pcbB'）
// 底板：A114 玻璃基板（深藍，不是純黑）；走線：質感 C（金屬走線＋焊點，點亮的發光更強）
// 還沒揭開的格子：埋在 A115 細沙底下，從沙底下透出流派顏色的光（挑款 B「沙下透光」），隱約看到六角形和「？」
// 點亮時：A118 沙浪往外推開＋A116 細沙粒噴出。遊戲 js/talent.js 讀這裡的 P。
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    bg: { tile: 7, tint: '#0d2340', tintA: 0.42 },             // 底板：一張 A114 鋪幾格寬、上面蓋一層深藍
    line: { off: '#3f9aa6', on: '#35e0e8', edge: '#071318', hi: '#d8fbff', w: 2.0, wOn: 3.2, glow: 13, glowA: 0.5, pad: 2.4, hiA: 0.35 }, // 走線
    cover: { glow: 1.25, glowR: 2.6, hexA: 0.6, qA: 0.85, lineA: 0.3, gold: '#ffd76a', goldA: 0.85 }, // 蓋著的格子：透光多亮、多大、六角形、問號、路線
    sand: { tileK: 6, a: 0.95, dark: 0.42, waveA: 1, grains: 4 },  // 細沙：一張鋪幾格寬、多濃、壓暗多少；沙浪；每格噴幾顆沙粒
    legend: true,                                                 // 角落小圖例
    // 工單54：天賦盤款式。'pcbB'＝B 綠色舊電路板（董事長 12/17 挑定）、'glass'＝上面 bg／line 這套玻璃基板（工單28～53）。兩款的數字都在 talentlib/styles.js
    style: 'pcbB',
    pcb: { bg: '#0b2016', tr: '#173a28', via: '#9c8a4a', tile: 9, traces: 70, off: 0.3, offW: 1.6, onW: 2.6, glowW: 6, glowA: 0.16, flowA: 0.8, flowGap: 26, flowSpd: 34, pad: 2.2, fog: '#030d08', fogA: 0.82 }, // 底色、底紋線路、金焊點；沒亮的線多淡多細、亮的多粗、光暈（比參考頁暗）、光點
    icon: { fill: 1.12, k: 1.5, offA: 0.42, reachA: 0.8, litBoost: 0.3 },  // 工單54 T4：格子圖示放大、亮一點（glass 款是 0.97／1.28／0.25／0.6）
  };
  FXLIB.talent = { P };
})(typeof window !== 'undefined' ? window : globalThis);
