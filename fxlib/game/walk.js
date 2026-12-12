// 特效庫｜這款遊戲專用｜走路（工單26 從 js/fx.js 的 fxPose 搬過來）
//   小怪：彈跳＋輕微搖擺（預覽頁 C）；王：左右搖擺（挑款頁「王走路」A 款，腳不離地、身體左右晃、重心跟著移、每踩一邊壓一下揚灰）
// 用法：FXLIB.walk.pose(m, t, info) → { dx, dy, rot, sx, sy }；info＝{ boss, size, H 畫出來多高, kind 'scarab'|'jackal'|其他 }
//       王每踩一步：FXLIB.walk.stepHit(m, t) 回傳 true 的那一幀震一下、揚灰（遊戲 js/game.js 負責震和灰）
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const P = {
    // 小怪
    rate: { scarab: 9, jackal: 6.5, other: 4.4 }, // 步伐多快（每秒）
    style: 'C',        // A 彈跳壓扁、B 只搖、C 彈跳＋輕微搖擺（遊戲用 C）
    amp: 0.07,         // 跳多高（身高的幾倍）
    bobC: 0.7, rotC: 0.06, sxC: 0.03, syC: 0.04, // C 款：跳的比例、搖多少、壓扁多少
    breathe: 0.015,    // 站著不動時呼吸
    // 王（工單26：A 款左右搖擺，不要往上跳）
    boss: {
      sway: true,      // false＝王跟小怪一樣彈跳（舊的樣子）
      rate: 2.2,       // 一秒踩幾步（左右各一）
      rot: 0.13,       // 身體左右晃多大（弧度）
      dx: 4,           // 重心左右移多少（像素）
      bob: 1.5,        // 上下（很小，腳不離地）
      squash: 0.03,    // 每踩一邊壓一下
      stepAt: 0.985,   // 晃到最旁邊的幾成算「踩下去」
      shake: 2.5,      // 踩下去畫面震多大（像素，遞減）
      shakeT: 0.12,    // 震多久
      dustN: 6,        // 揚幾團灰
      dustCol: '#d2aa6e',
      oldRate: 3.6,    // sway 關掉時用的舊步伐
    },
  };
  function pose(m, t, info, style = P.style, p = P) {
    const B = p.boss, isB = !!info.boss;
    const H = info.H, s = info.size;
    const step = isB ? B.oldRate : p.rate[info.kind] || p.rate.other;
    let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1;
    const moving = !m.frozenT && !m.attacking && !m.waiting;
    const ph = t * step + (m.seed || 0) * 3;
    if (moving && isB && B.sway) { // 王：左右搖擺
      const sw = Math.sin((t * B.rate + (m.seed || 0)) * Math.PI);
      rot = sw * B.rot; dx = sw * B.dx; dy = -Math.abs(Math.cos((t * B.rate + (m.seed || 0)) * Math.PI)) * B.bob;
      sx = 1 + Math.abs(sw) * B.squash; sy = 1 - Math.abs(sw) * B.squash;
    } else if (moving) {
      const up = Math.abs(Math.sin(ph)), amp = H * p.amp;
      if (style === 'A') { dy = -up * amp; sx = 1 + (1 - up) * 0.05; sy = 1 - (1 - up) * 0.06; }
      else if (style === 'B') rot = Math.sin(ph) * 0.11;
      else { dy = -up * amp * p.bobC; rot = Math.sin(ph / 2) * p.rotC; sx = 1 + (1 - up) * p.sxC; sy = 1 - (1 - up) * p.syC; }
    } else if (!m.frozenT) { // 站著：輕輕呼吸
      sy = 1 + Math.sin(t * 3 + (m.seed || 0)) * p.breathe;
    }
    return { dx, dy, rot, sx, sy, s };
  }
  // 王這一幀是不是剛踩下去（晃到最旁邊）
  function stepHit(m, t, p = P) {
    const B = p.boss;
    if (!B.sway) return false;
    const on = Math.abs(Math.sin((t * B.rate + (m.seed || 0)) * Math.PI)) > B.stepAt;
    const hitNow = on && !m._stepOn;
    m._stepOn = on;
    return hitNow;
  }
  FXLIB.walk = { P, pose, stepHit };
})(typeof window !== 'undefined' ? window : globalThis);
