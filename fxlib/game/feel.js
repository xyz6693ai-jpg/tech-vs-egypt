// 特效庫｜這款遊戲專用｜手感（工單26「特效精緻守則」）
//   打擊停頓：重擊、暴擊、王放大招時整個戰場停一下（約 0.04～0.06 秒）；一般小傷害不停。可以關。
// 遊戲 js/game.js 的 hitStop() 讀這裡。
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    stop: { on: true, crit: 0.05, heavy: 0.06, gap: 0.35 }, // 暴擊停幾秒、重擊／王放招停幾秒、兩次之間至少隔幾秒（不然暴擊多時一直卡）
  };
  FXLIB.feel = { P };
})(typeof window !== 'undefined' ? window : globalThis);
