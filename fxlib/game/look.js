// 特效庫｜遊戲｜其他畫面的數字（工單26 從 js/fx.js、js/game.js、js/draw.js 搬出來，數字一個都沒改）
// 這些特效的畫法還留在遊戲程式裡（要用遊戲的圖和怪物資料），但「調得到的數字」全部放這裡，
// fxlib.html 控制台拉桿就是改這些 P；fxlib/config.js 的設定也是蓋在這些 P 上。
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  // 用哪一款（以前在 js/fx.js 的 FX）
  FXLIB.styles = { P: { crit: 2, freeze: 2, merge: 4, walk: 'C' } };
  // 傷害數字（一般）；暴擊是 styles.crit 那款
  FXLIB.dmg = { P: {
    colors: { fire: '#ff5a3c', ice: '#5ec8ff', poison: '#5ce65c', bolt: '#ffe94d', curse: '#b56bff', none: '#ffffff' },
    res: '#9a96a6', stroke: 4, strokeCol: 'rgba(0,0,0,.8)', popK: 3, critSizeK: 1,
  } };
  // 怪物頭上的血條
  FXLIB.hpbar = { P: { w: 24, wk: 2.1, h: 4, up: 7, col: '#ff3b4a', bossW: 78, bossH: 8, bossUp: 12, bossCol: '#ff2e4d', bossEdge: '#ffd34d', back: 'rgba(0,0,0,.7)', drain: 0.012, drainCol: 'rgba(255,255,255,.85)' } };
  // 五種屬性特效：force 0＝照遊戲算的級數，1～3＝全部強制這級（給控制台看）
  FXLIB.aura = { P: { force: 0 } };
  // 怪物技能：護盾泡泡、光環、衝刺線、放技能的圈
  FXLIB.mskill = { P: { shieldA: 0.16, shieldW: 3, ringK: 1.1, ringW: 3, ringT: 0.6, dashN: 4, dashW: 2 } };
  // 武器（顏色在 fxlib/game/weapons.js）
  FXLIB.laser = { P: { glow: '#18c6d6', w: 4, wGrow: 10, blur: 14, core: 2 } };
  FXLIB.tesla = { P: { glow: '160,240,255', rate: 8, on: 0.55, glowA: 0.45, dimA: 0.12, arcN: 3, arcCol: '#bff8ff', arcW: 1 } };
  FXLIB.sonic = { P: { glow: '#45e6ff', w: 3, wGrow: 5, blur: 12, spread: 1.1, inner: 0.8 } };
  FXLIB.drill = { P: { hot: '#ff5ad1', hotAt: 0.6, w: 3, wHeat: 4, blur: 12, tip: 4, tipHeat: 5 } };
  FXLIB.frost = { P: { r: 4.5, glow: '#bbffff', blur: 8 } };
  FXLIB.swarm = { P: { h: 17, trail: 7, trailCol: '#7dff5a', trailW: 3.2 } }; // 工單61 F6：小蜂 13→17 點，後面拖一小段毒綠光（記幾個點、粗細）
  FXLIB.dog = { P: { col: '#ff9a3c', glow: '#ff6a00', w: 3, blur: 10, gap: 6 } };
  // 背包格子（以前在 js/draw.js 的 CELL_LOOK；工單24 董事長調整台存的數字）
  FXLIB.pack = { P: {
    artPct: 0.8, outline: 1.5, frameIn: 0.2,
    glowSize: 1.42,
    glowStops: [[0.38, 0], [0.55, 0.35], [0.66, 0.8], [0.71, 1]],
    rainbowStops: [[0.38, 0], [0.55, 0.53], [0.66, 1]],
    glow: {}, // 工單71 三-2：格子階級內光拿掉（跟淡白光比過，拿掉最乾淨）：外框＝屬性，階級只看左上★｜舊：{ 2: { a: 0.45, sp: 2.4 }, 3: { a: 0.8, sp: 2.4 }, 4: { a: 1, sp: 1.71 }, 5: { a: 1, rainbow: true, rot: 4.8 } }
    pulse: [0.93, 1.05],
    rainbow: ['#ff5a5a', '#ffd24a', '#5aff8a', '#4ad8ff', '#8a6bff', '#ff5ad8'],
    starColor: '#ffd257',
    edgeW: 5, edgeGlow: 6,
    pcbScale: 1.6,
    litBright: 0.6, litSp: 2.4,
    muralTint: 0.28,
    muralK: 2.6,     // 工單27：遺物格壁畫 A132 放多大（一格寬×幾倍＝整張圖寬；越大磚越大）
    hotA: 0.42, hotPulse: 0.18, hotW: 4,  // 拖遺物經過：格子裡亮多少、閃多少、亮邊多粗
  } };
  // 場景
  // 工單27：火把搬到 fxlib/game/torch.js
  FXLIB.base = { P: { w: 54, h: 6, col: '#4dffa0', low: 0.3, lowCol: '#ff3b3b', blink: 14, shake: 3, hurtT: 0.25 } };
  FXLIB.hacker = { P: { scrA: 0.82, lineSp: 10, lamp: 1.2, spark: 0.6 } };
})(typeof window !== 'undefined' ? window : globalThis);
