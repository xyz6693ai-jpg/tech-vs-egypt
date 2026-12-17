/* 天賦盤畫法的款式（工單54 T5：通用庫，之後別的遊戲也能用）
 * 遊戲用哪一款：fxlib/game/talent.js 的 P.style（'pcbB'＝現在、'glass'＝工單28～53 那版）
 *  - glass：A114 玻璃基板＋深藍、青色金屬走線（直線）、沙下透光；路線顏色是舊的那組（淡紫白、橘、粉紅）
 *  - pcbB ：B 綠色舊電路板（董事長 12/17 挑定）：墨綠底＋暗線路底紋＋金色焊點；連線照路線上色、只走橫直和 45 度、轉角焊點；
 *           沒點亮暗、細；點亮發光（比參考頁暗一點）、有光點沿線往外流；路線 12 色
 * 參考頁 A 黑色電路板／C 埃及石板的數字也一起記在這裡（沒做進遊戲，留給以後挑）。
 */
'use strict';
window.TALENTLIB_STYLES = {
  glass: {
    name: '玻璃基板＋青色走線（工單28～53）',
    bg: { tile: 7, tint: '#0d2340', tintA: 0.42, art: 'A114' },
    line: { off: '#3f9aa6', on: '#35e0e8', edge: '#071318', hi: '#d8fbff', w: 2.0, wOn: 3.2, glow: 13, glowA: 0.5, pad: 2.4, hiA: 0.35 },
    routeColors: { core: '#f3ead7', hub: '#cfc6e6', pack: '#9fb4ff', shop: '#ffc46b', pow: '#ffd9f0', weap: '#d8c39a', weak: '#ff8a9a', ctl: '#e8eef5', ice: '#7fd8ff', poison: '#7dff5a', curse: '#c06bff', fire: '#ff7a2e', bolt: '#ffe94d', combo: '#ffffff' },
    lines: 'straight', icon: { fill: 0.97, k: 1.28, offA: 0.25, reachA: 0.6 },
  },
  pcbB: {
    name: 'B 綠色舊電路板（董事長 12/17 挑定）',
    pcb: { bg: '#0b2016', tr: '#173a28', via: '#9c8a4a', tile: 9, traces: 70, off: 0.3, offW: 1.6, onW: 2.6, glowW: 6, glowA: 0.16, flowA: 0.8, flowGap: 26, flowSpd: 34, pad: 2.2, fog: '#030d08', fogA: 0.82 }, // fog：還沒揭開的地方蓋暗墨綠（glass 款是黃沙 A115）
    lines: 'pcb45', icon: { fill: 1.12, k: 1.5, offA: 0.42, reachA: 0.8, litBoost: 0.3 },
  },
  // 參考頁的另外兩款（沒進遊戲）
  pcbA: { name: 'A 黑色電路板', pcb: { bg: '#070a0e', tr: '#141c26', via: '#1d2833', off: 0.22 } },
  stoneC: { name: 'C 埃及石板＋電路', pcb: { bg: '#17110a', tr: '#3a2c18', via: '#b8924a', off: 0.25 } },
};
