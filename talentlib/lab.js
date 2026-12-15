/* 天賦排版引擎（工單28）：不靠遊戲的任何東西，別款遊戲也能用。
 * 遊戲和排版工具 talentlab.html 都用這一份，排出來一模一樣。
 *
 * 格子（cell）：{ id, ring, route, big, links:[id...], pos:[x,y]|null（手動位置）}
 *   ring＝第幾圈（價錢那一級），0＝中心。big＝大天賦（畫大一號）。
 * 路線（route）：{ id, name, color, icon, dir }
 *   dir＝往哪個方向長（角度，0＝正上方、順時針）；null＝跟著連到的格子走（例如夾在兩條路線中間的格子）。
 *
 * TALENTLIB.layout(cells, routes, opts) → { pos:{id:[x,y]}, bends:{'A|B':'a'|'b'|'s'} }
 *   單位：一般格子半徑 0.4（P.r）、大天賦 P.rBig；兩格中心至少隔 rA+rB+P.gap（照 A131 針腳框留縫）。
 * TALENTLIB.check(cells, pos, bends) → { overlap:[[a,b]...], cross:[[a,b,穿過的格]...] } 兩個都空＝排得好。
 * TALENTLIB.path(p, q, bend) → 線怎麼走的點（PCB 走線：一段直的＋一段 45 度斜的）。
 */
(function () {
  'use strict';
  const P = {
    r: 0.4, rBig: 0.55,       // 格子半徑（大天賦大一號）
    gap: 0.8,                  // 兩格之間的縫（針腳框＋價錢字）
    lineGap: 0.16,             // 線離不相干的格子至少多遠
    rings: [0, 2.9, 5.6, 8.4, 11.3, 14.2, 17.0, 19.8], // 第幾圈的平均半徑
    band: 0.95,                // 同一圈可以往內外偏多少（打破同心圓）
    jitter: 0.55,              // 每格的半徑亂數（照編號算，每次一樣）
    routeLen: 0.1,             // 每條路線長短不同：±10%
    spread: 0.21,              // 一條路線佔的扇形半寬（弧度＝約 12 度×…會依格數放大）
    iters: 260,
  };
  // 照字串算 0～1 的固定亂數（每次排都一樣）
  function hash(s, k) { let h = 2166136261 ^ (k || 0); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
  const rad = c => (c.big ? P.rBig : P.r) * (c.ring === 0 ? 1.3 : 1);
  const xyOf = (a, r) => [r * Math.sin(a), -r * Math.cos(a)];
  const angOf = (x, y) => Math.atan2(x, -y);
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  const ekey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  function edges(cells) {
    const by = new Map(cells.map(c => [c.id, c])), set = new Map();
    for (const c of cells) for (const n of c.links || []) if (by.has(n) && n !== c.id) set.set(ekey(c.id, n), [c.id < n ? c.id : n, c.id < n ? n : c.id]);
    return [...set.values()];
  }
  // PCB 走線：a＝先直後斜、b＝先斜後直、s＝直接一條斜線
  function path(p, q, bend) {
    const dx = q[0] - p[0], dy = q[1] - p[1], ax = Math.abs(dx), ay = Math.abs(dy), d = Math.min(ax, ay), sx = Math.sign(dx), sy = Math.sign(dy);
    if (bend === 's' || ax < 1e-6 || ay < 1e-6 || Math.abs(ax - ay) < 1e-6) return [p, q];
    if (bend === 'b') return [p, [p[0] + sx * d, p[1] + sy * d], q];
    return [p, [p[0] + sx * (ax - d), p[1] + sy * (ay - d)], q];
  }
  function segDist(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy;
    let t = L ? ((px - ax) * vx + (py - ay) * vy) / L : 0; t = Math.max(0, Math.min(1, t));
    const cx = ax + vx * t, cy = ay + vy * t; return [Math.hypot(px - cx, py - cy), cx, cy];
  }
  // 這條線（點列）會不會穿過 cells 裡（除了兩端）的格子；回傳第一個擋到的
  function blocker(pts, a, b, cells, pos) {
    let worst = null, wd = 0;
    for (const c of cells) {
      if (c.id === a || c.id === b) continue;
      const p = pos[c.id]; if (!p) continue;
      const need = rad(c) + P.lineGap;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [d, cx, cy] = segDist(p[0], p[1], pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
        if (d < need && need - d > wd) { wd = need - d; worst = { id: c.id, cx, cy, d, need }; }
      }
    }
    return worst;
  }
  function routeEdges(cells, pos) {
    const bends = {}, bad = [];
    for (const [a, b] of edges(cells)) {
      const p = pos[a], q = pos[b]; if (!p || !q) continue;
      let pick = null, firstHit = null;
      for (const bend of ['a', 'b', 's']) {
        const hit = blocker(path(p, q, bend), a, b, cells, pos);
        if (!hit) { pick = bend; break; }
        if (!firstHit || hit.need - hit.d < firstHit.need - firstHit.d) firstHit = Object.assign({ bend }, hit);
      }
      bends[ekey(a, b)] = pick || (firstHit ? firstHit.bend : 'a');
      if (!pick) bad.push([a, b, firstHit]);
    }
    return { bends, bad };
  }
  function check(cells, pos, bends) {
    const overlap = [], cross = [];
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
      const a = cells[i], b = cells[j], p = pos[a.id], q = pos[b.id]; if (!p || !q) continue;
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < rad(a) + rad(b) + P.gap * 0.6) overlap.push([a.id, b.id]);
    }
    for (const [a, b] of edges(cells)) {
      const p = pos[a], q = pos[b]; if (!p || !q) continue;
      const hit = blocker(path(p, q, (bends || {})[ekey(a, b)] || 'a'), a, b, cells, pos);
      if (hit && hit.need - hit.d > P.lineGap * 0.5) cross.push([a, b, hit.id]);
    }
    return { overlap, cross };
  }
  function layout(cells, routes, opts) {
    opts = opts || {};
    const RT = new Map((routes || []).map(r => [r.id, r])), by = new Map(cells.map(c => [c.id, c]));
    const nb = new Map(cells.map(c => [c.id, []]));
    for (const [a, b] of edges(cells)) { nb.get(a).push(b); nb.get(b).push(a); }
    const ringR = r => P.rings[Math.min(r, P.rings.length - 1)] + Math.max(0, r - (P.rings.length - 1)) * 2.8;
    const lenK = c => 1 + (hash(c.route || '', 7) * 2 - 1) * P.routeLen;
    const target = new Map(); // 每格想去的角度
    for (const c of cells) { const R = RT.get(c.route); if (R && R.dir != null) target.set(c.id, R.dir * Math.PI / 180); }
    // 沒有方向的路線：跟著連到的格子。先看「往外連」的（外圈的路線決定裡面的格子往哪邊），沒有才看同圈、再看往內的
    const mean = (ids) => { let sx = 0, sy = 0; for (const n of ids) { const t = target.get(n); if (t == null) continue; sx += Math.sin(t); sy += Math.cos(t); } return sx || sy ? Math.atan2(sx, sy) : null; };
    const order = cells.filter(c => c.ring > 0 && !(RT.get(c.route) && RT.get(c.route).dir != null)).sort((a, b) => b.ring - a.ring);
    for (let k = 0; k < 30; k++) for (const c of order) {
      const ns = nb.get(c.id).filter(n => by.get(n).ring > 0);
      const t = mean(ns.filter(n => by.get(n).ring > c.ring)) ?? mean(ns.filter(n => by.get(n).ring === c.ring)) ?? mean(ns.filter(n => by.get(n).ring < c.ring));
      if (t != null) target.set(c.id, t);
    }
    const cnt = new Map(); for (const c of cells) cnt.set(c.route, (cnt.get(c.route) || 0) + 1);
    const half = c => P.spread * Math.sqrt(cnt.get(c.route) || 1) / Math.sqrt(14) + 0.12;
    // 一開始的位置：一圈一圈從裡往外放；每格的角度＝往內連到的格子的平均（有方向的路線不超出自己的扇形），同一圈照角度排開
    const pos = {};
    for (const c of cells) if (c.ring === 0) pos[c.id] = [0, 0];
    const maxRing = Math.max(...cells.map(c => c.ring));
    const placedAng = new Map();
    for (let ring = 1; ring <= maxRing; ring++) {
      const list = cells.filter(c => c.ring === ring);
      for (const c of list) {
        const inner = nb.get(c.id).filter(n => by.get(n).ring > 0 && by.get(n).ring < ring && placedAng.has(n));
        let sx = 0, sy = 0; for (const n of inner) { sx += Math.sin(placedAng.get(n)); sy += Math.cos(placedAng.get(n)); }
        const mi = sx || sy ? Math.atan2(sx, sy) : null, t = target.get(c.id);
        const R = RT.get(c.route);
        let a = t != null ? t : (mi != null ? mi : hash(c.id, 5) * Math.PI * 2);
        if (mi != null) a = (R && R.dir != null) ? t + Math.max(-half(c), Math.min(half(c), angDiff(mi, t))) : (t != null ? Math.atan2(Math.sin(mi) + Math.sin(t), Math.cos(mi) + Math.cos(t)) : mi);
        c._a = a + (hash(c.id, 9) - 0.5) * 0.02;
      }
      const R0 = ringR(ring), g = 1.75 / R0;
      list.sort((a, b) => a._a - b._a);
      for (let k = 0; k < 200; k++) { // 同一圈太擠：往兩邊推開（保持順序）
        let moved = false;
        for (let i = 0; i < list.length && list.length > 1; i++) {
          const a = list[i], b = list[(i + 1) % list.length];
          let d = b._a - a._a; if (i === list.length - 1) d += Math.PI * 2;
          if (d >= g) continue;
          const m = (g - d) / 2 + 1e-4; a._a -= m; b._a += m; moved = true;
        }
        if (!moved) break;
      }
      for (const c of list) {
        placedAng.set(c.id, c._a);
        const R = ringR(c.ring) * lenK(c) + (hash(c.id, 3) * 2 - 1) * P.jitter;
        pos[c.id] = xyOf(c._a, R); delete c._a;
      }
    }
    const fixed = new Set(cells.filter(c => c.ring === 0 || (c.pos && !opts.ignoreManual)).map(c => c.id));
    for (const c of cells) if (c.pos && !opts.ignoreManual) pos[c.id] = c.pos.slice();
    const relax = (n, wide) => {
      for (let it = 0; it < n; it++) {
        const cool = 1 - it / n * 0.6;
        const mv = {}; for (const c of cells) mv[c.id] = [0, 0];
        // 1. 太近就推開
        for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
          const a = cells[i], b = cells[j], p = pos[a.id], q = pos[b.id];
          let dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy);
          const need = rad(a) + rad(b) + P.gap;
          if (d >= need) continue;
          if (d < 1e-6) { dx = hash(a.id + b.id, 1) - 0.5; dy = 0.5; d = Math.hypot(dx, dy); }
          const f = (need - d) / d * 0.5;
          mv[a.id][0] -= dx * f; mv[a.id][1] -= dy * f; mv[b.id][0] += dx * f; mv[b.id][1] += dy * f;
        }
        // 2. 有連線的格子拉近一點（線不要太長）
        for (const c of cells) for (const n of nb.get(c.id)) {
          const p = pos[c.id], q = pos[n], d = Math.hypot(q[0] - p[0], q[1] - p[1]), L = 2.8;
          if (d <= L) continue;
          const f = (d - L) / d * 0.02; mv[c.id][0] += (q[0] - p[0]) * f; mv[c.id][1] += (q[1] - p[1]) * f;
        }
        // 3. 待在自己那一圈的範圍、自己路線的扇形裡
        for (const c of cells) {
          if (fixed.has(c.id)) continue;
          const p = pos[c.id]; let x = p[0] + mv[c.id][0] * cool, y = p[1] + mv[c.id][1] * cool;
          let R = Math.hypot(x, y), a = angOf(x, y);
          const R0 = ringR(c.ring) * lenK(c), bw = P.band * (wide || 1), lo = R0 - bw, hi = R0 + bw;
          R = Math.max(lo, Math.min(hi, R));
          const t = target.get(c.id), RTc = RT.get(c.route);
          if (t != null && RTc && RTc.dir != null) { const dd = angDiff(a, t), h = half(c); if (Math.abs(dd) > h) a = t + Math.sign(dd) * (h + (Math.abs(dd) - h) * 0.85); }
          pos[c.id] = xyOf(a, R);
        }
      }
    };
    relax(P.iters);
    // 線穿過格子：把擋路的格子往旁邊推，再放鬆幾輪；最多試 90 次
    let res = routeEdges(cells, pos);
    for (let round = 0; round < 90 && res.bad.length; round++) {
      for (const [ea, eb, hit] of res.bad) {
        if (!hit) continue;
        const m = (hit.need - hit.d) + 0.15;
        if (!fixed.has(hit.id)) { // 擋路的格子往旁邊推
          const p = pos[hit.id]; let dx = p[0] - hit.cx, dy = p[1] - hit.cy, d = Math.hypot(dx, dy);
          if (d < 1e-6) { dx = -p[1]; dy = p[0]; d = Math.hypot(dx, dy) || 1; }
          p[0] += dx / d * m; p[1] += dy / d * m;
        } else for (const e of [ea, eb]) { // 擋路的是不能動的格子（中心、手動位置）：改推線的兩端
          if (fixed.has(e)) continue;
          const p = pos[e], h = pos[hit.id]; let dx = hit.cx - h[0], dy = hit.cy - h[1], d = Math.hypot(dx, dy);
          if (d < 1e-6) { dx = p[1]; dy = -p[0]; d = Math.hypot(dx, dy) || 1; }
          p[0] += dx / d * m; p[1] += dy / d * m;
        }
      }
      relax(6, 1 + round / 30);
      res = routeEdges(cells, pos);
    }
    // 還有穿過的：把擋路的格子（或線的一端）試著往 12 個方向挪，挑一個不撞格子、穿過最少的
    const okAt = (c, x, y) => cells.every(o => o.id === c.id || Math.hypot(pos[o.id][0] - x, pos[o.id][1] - y) >= rad(o) + rad(c) + P.gap * 0.9);
    for (let round = 0; round < 6 && res.bad.length; round++) {
      for (const [ea, eb, hit] of res.bad) {
        for (const id of [hit && hit.id, ea, eb]) {
          if (!id || fixed.has(id)) continue;
          const c = by.get(id), p0 = pos[id].slice(); let best = null, bn = routeEdges(cells, pos).bad.length;
          for (const dist of [0.4, 0.8, 1.2, 1.6]) for (let k = 0; k < 12; k++) {
            const x = p0[0] + Math.cos(k * Math.PI / 6) * dist, y = p0[1] + Math.sin(k * Math.PI / 6) * dist;
            if (!okAt(c, x, y)) continue;
            pos[id] = [x, y]; const n = routeEdges(cells, pos).bad.length; pos[id] = p0;
            if (n < bn) { bn = n; best = [x, y]; }
          }
          if (best) { pos[id] = best; break; }
        }
      }
      res = routeEdges(cells, pos);
    }
    for (const id in pos) pos[id] = [Math.round(pos[id][0] * 1000) / 1000, Math.round(pos[id][1] * 1000) / 1000];
    res = routeEdges(cells, pos);
    return { pos, bends: res.bends };
  }
  window.TALENTLIB = { P, layout, check, path, edges, ekey, routeEdges, radius: rad, hash };
})();
