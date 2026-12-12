// 特效庫｜這款遊戲專用｜場景：主角（駭客基地）、火把、基地受擊、基地血條、駭客待機動畫（工單26 把數字集中到這裡）
// 遊戲：js/draw.js drawPlayer、js/fx.js fxTorches／fxHackerIdle／fxBaseBar、js/game.js fxBaseHit 讀這裡。
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    hero: { h: 84, fightK: 1.3 },  // 主角多高；戰鬥時放大幾倍（工單26：塔改格子後主角放大一點）
    bgDim: 0.4,                    // 背景壓暗多少（0＝不壓暗）
    bgDesat: 0.35,                 // 背景去色多少（金色的怪才不會跟金色牆混在一起）
  };
  FXLIB.scene = { P };
})(typeof window !== 'undefined' ? window : globalThis);
