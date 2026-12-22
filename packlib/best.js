/* 背包自動排最強（工單61 C3）：不靠遊戲的任何東西，別款遊戲也能用。說明在 packlib/README.md。
 *
 * PACKLIB.best(opts) → { layout, score, base, tries, better }
 *   opts.cols, opts.rows   背包幾直排、幾橫排
 *   opts.free(x, y)        這一格能不能放東西（沒開的格子、被固定東西佔掉的格子回 false）；不給＝全部能放
 *   opts.items             要排的道具：[{ key, cells:[[x,y],...], rot, x, y }]
 *                            key：你自己認得的名字（uid 之類）；cells：沒轉向時佔哪些格（相對位置）；
 *                            rot、x、y：現在的方向（0～3，順時針轉 90 度幾次）和位置（左上角）
 *   opts.score(layout)     「怎樣算強」：給一種擺法，回傳分數（越大越好）。layout＝[{ key, x, y, rot, cells }]
 *   opts.ms                最多想幾毫秒（預設 700）
 *   opts.polishMs          收尾再想幾毫秒（預設 500；0＝不收尾）：每件搬到每個空位、兩件互換，有變強就留（工單72）
 *   opts.climb             每種開局往上爬幾步（預設 40）
 *   opts.rand              亂數（預設 Math.random；想每次一樣就自己給）
 * 回傳：layout＝最強擺法（跟 items 同順序的 [{ key, x, y, rot, cells }]）；score＝它的分數；base＝原本擺法的分數；
 *       tries＝試了幾種；better＝有沒有比原本強（false 時 layout 就是原本的擺法）
 *
 * 做法：照某個順序、每件從左上角開始找第一個放得下的位置（四個方向都試）→ 算分；
 *       隨機打亂順序＋方向當開局，再一直「兩件換順序」或「轉一件」往上爬，比較好就留著；時間到交出最好的。
 */
(function (root) {
  'use strict';
  function rotate(cells, rot) { // 順時針轉 rot 次，再推回左上角
    let c = cells.map(p => [p[0], p[1]]);
    for (let i = 0; i < ((rot % 4) + 4) % 4; i++) c = c.map(([x, y]) => [-y, x]);
    const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
    return c.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  }
  // 照順序一件一件找位置；放不下回 null
  function pack(order, rots, o) {
    const used = new Set(), out = [];
    const ok = (x, y, cells) => cells.every(([dx, dy]) => { const cx = x + dx, cy = y + dy; return cx >= 0 && cy >= 0 && cx < o.cols && cy < o.rows && !used.has(cy * o.cols + cx) && o.free(cx, cy); });
    for (let i = 0; i < order.length; i++) {
      const it = order[i]; let spot = null;
      for (let y = 0; y < o.rows && !spot; y++) for (let x = 0; x < o.cols && !spot; x++) for (let r = 0; r < 4; r++) {
        const rot = (rots[i] + r) % 4, cells = rotate(it.cells, rot);
        if (ok(x, y, cells)) { spot = { key: it.key, x, y, rot, cells }; break; }
      }
      if (!spot) return null;
      for (const [dx, dy] of spot.cells) used.add((spot.y + dy) * o.cols + spot.x + dx);
      out.push(spot);
    }
    const byKey = new Map(out.map(s => [s.key, s]));
    return o.items.map(it => byKey.get(it.key)); // 照原本 items 的順序交回去
  }
  function best(opts) {
    const o = Object.assign({ ms: 700, climb: 40, rand: Math.random, free: () => true }, opts);
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const cur0 = o.items.map(it => ({ key: it.key, x: it.x, y: it.y, rot: it.rot, cells: rotate(it.cells, it.rot) }));
    const base = o.score(cur0);
    let top = { layout: cur0, score: base }, tries = 0;
    const t0 = now();
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(o.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const tryIt = (order, rots) => { tries++; const L = pack(order, rots, o); return L ? { layout: L, score: o.score(L) } : null; };
    while (now() - t0 < o.ms && o.items.length) {
      let order = shuffle(o.items.slice()), rots = order.map(() => Math.floor(o.rand() * 4));
      let cur = tryIt(order, rots);
      if (!cur) continue;
      for (let k = 0; k < o.climb && now() - t0 < o.ms; k++) {
        const o2 = order.slice(), r2 = rots.slice(), i = Math.floor(o.rand() * o2.length), j = Math.floor(o.rand() * o2.length);
        if (o.rand() < 0.6) { [o2[i], o2[j]] = [o2[j], o2[i]]; [r2[i], r2[j]] = [r2[j], r2[i]]; } else r2[i] = (r2[i] + 1 + Math.floor(o.rand() * 3)) % 4;
        const nx = tryIt(o2, r2);
        if (nx && nx.score >= cur.score) { order = o2; rots = r2; cur = nx; }
      }
      if (cur.score > top.score) top = cur;
    }
    // 工單72 §五：收尾（多給 polishMs 毫秒）：從最好的那種開始，每件試搬到每個空位×4 方向、兩件互換位置，有變強就留，直到一輪都沒變強
    const p0 = now(), pms = o.polishMs == null ? 500 : o.polishMs;
    if (pms > 0 && o.items.length) {
      let L = top.layout.slice(), sc = top.score, moved = true;
      const valid = (L, skip) => { const used = new Set(); for (let i = 0; i < L.length; i++) { if (skip && skip.has(i)) continue; for (const [dx, dy] of L[i].cells) used.add((L[i].y + dy) * o.cols + L[i].x + dx); } return used; };
      const fits = (used, s) => s.cells.every(([dx, dy]) => { const cx = s.x + dx, cy = s.y + dy; return cx >= 0 && cy >= 0 && cx < o.cols && cy < o.rows && !used.has(cy * o.cols + cx) && o.free(cx, cy); });
      const add = (used, s) => { for (const [dx, dy] of s.cells) used.add((s.y + dy) * o.cols + s.x + dx); };
      while (moved && now() - p0 < pms) {
        moved = false;
        for (let i = 0; i < L.length && now() - p0 < pms; i++) {
          const used = valid(L, new Set([i])), it = o.items.find(q => q.key === L[i].key);
          for (let r = 0; r < 4; r++) { const cells = rotate(it.cells, r);
            for (let y = 0; y < o.rows; y++) for (let x = 0; x < o.cols; x++) {
              const s = { key: L[i].key, x, y, rot: r, cells }; if (!fits(used, s)) continue;
              const L2 = L.slice(); L2[i] = s; tries++; const v = o.score(L2); if (v > sc) { L = L2; sc = v; moved = true; }
            } }
        }
        for (let i = 0; i < L.length && now() - p0 < pms; i++) for (let j = i + 1; j < L.length; j++) {
          const used = valid(L, new Set([i, j])), a = { ...L[i], x: L[j].x, y: L[j].y }, b = { ...L[j], x: L[i].x, y: L[i].y };
          if (!fits(used, a)) continue; add(used, a); if (!fits(used, b)) continue;
          const L2 = L.slice(); L2[i] = a; L2[j] = b; tries++; const v = o.score(L2); if (v > sc) { L = L2; sc = v; moved = true; }
        }
      }
      if (sc > top.score) top = { layout: L, score: sc };
    }
    return { layout: top.layout, score: top.score, base, tries, better: top.score > base };
  }
  const PACKLIB = { best, rotate, pack: (items, o) => pack(items, items.map(i => i.rot || 0), Object.assign({ free: () => true }, o, { items })) };
  root.PACKLIB = PACKLIB;
  if (typeof module !== 'undefined' && module.exports) module.exports = PACKLIB;
})(typeof window !== 'undefined' ? window : globalThis);
