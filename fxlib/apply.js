// 特效庫｜把設定檔（fxlib/config.js 的 FXLIB_CONFIG）套到每個特效的 P 上（工單26）
// 放在所有特效檔案後面、遊戲程式前面。順便記兩份：
//   FXLIB.__defaults＝特效檔案裡寫的原始預設；FXLIB.__game＝套完設定檔＝「遊戲現在的樣子」
'use strict';
(function (root) {
  const FXLIB = root.FXLIB = root.FXLIB || {};
  const clone = v => JSON.parse(JSON.stringify(v));
  function merge(dst, src) {
    for (const k of Object.keys(src)) {
      const v = src[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) merge(dst[k], v);
      else dst[k] = clone(v);
    }
  }
  FXLIB.__merge = merge;
  FXLIB.__defaults = {}; FXLIB.__game = {};
  const cfg = root.FXLIB_CONFIG || {};
  for (const name of Object.keys(FXLIB)) {
    const m = FXLIB[name];
    if (!m || typeof m !== 'object' || !m.P || name.startsWith('__')) continue;
    FXLIB.__defaults[name] = clone(m.P);
    if (cfg[name]) merge(m.P, cfg[name]);
    FXLIB.__game[name] = clone(m.P);
  }
})(typeof window !== 'undefined' ? window : globalThis);
