// 特效庫｜這款遊戲專用｜武器子彈的顏色（工單26「二之二」）
//   每把武器的子彈、雷射、砲彈、電弧、衛星光等有一個「預設色」（沒屬性時用）；
//   武器有主屬性（亮著的編譯邊）時，同一個子彈特效只把顏色換成屬性色，形狀、動法不變；亮芯維持白色。
// 用法：FXLIB.wcol.of(武器id, 主屬性或 null, 屬性色表) → 顏色
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    elemOn: true, // false＝不管屬性，一律預設色
    col: {
      drone: '#7ff4ff',  // 無人機光彈
      dog: '#ff9a3c',    // 機械狗咬
      laser: '#7ff6ff',  // 雷射砲
      tesla: '#b9a6ff',  // 特斯拉電弧
      mortar: '#ffb33a', // 迫擊砲砲彈
      swarm: '#7fc8ff',  // 蜂群
      frost: '#7fd8ff',  // 冷凍砲冰彈
      sonic: '#9ff6ff',  // 聲波塔
      drill: '#8fb4ff',  // 電漿鑽頭（越鑽越紅那段不變）
      sat: '#9fe8ff',    // 衛星光炮
    },
  };
  FXLIB.wcol = {
    P,
    of(id, elem, elems, p = P) { return (p.elemOn && elem && elems && elems[elem]) ? elems[elem].color : (p.col[id] || '#ffffff'); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
