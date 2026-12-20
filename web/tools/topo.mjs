// Draws the contour-line background (web/static/topo.svg) from a made-up landscape. Run once: node web/tools/topo.mjs
import { writeFile } from 'node:fs/promises';
const W = 1600, H = 900, C = 10, cols = W / C, rows = H / C;
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hills = Array.from({ length: 26 }, () => ({ x: rnd() * W * 1.2 - W * 0.1, y: rnd() * H * 1.2 - H * 0.1, a: 110 + rnd() * 230, b: 90 + rnd() * 170, t: rnd() * Math.PI, h: rnd() * 1.5 - 0.45 }));
const f = (x, y) => hills.reduce((s, p) => { const c = Math.cos(p.t), n = Math.sin(p.t), dx = x - p.x, dy = y - p.y, u = (dx * c + dy * n) / p.a, v = (dy * c - dx * n) / p.b; return s + p.h * Math.exp(-(u * u + v * v)); }, 0);
const g = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => f(i * C, j * C)));
let lo = Infinity, hi = -Infinity; for (const r of g) for (const v of r) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
const N = 22, out = { thin: [], bold: [] };
for (let k = 1; k < N; k++) {
  const L = lo + ((hi - lo) * k) / N, ends = new Map(), segs = [];
  const key = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = g[j][i], b = g[j][i + 1], c = g[j + 1][i + 1], d = g[j + 1][i], x = i * C, y = j * C, p = [], t = (m, n) => (L - m) / (n - m);
    if (a < L !== b < L) p.push([x + C * t(a, b), y]); if (b < L !== c < L) p.push([x + C, y + C * t(b, c)]);
    if (d < L !== c < L) p.push([x + C * t(d, c), y + C]); if (a < L !== d < L) p.push([x, y + C * t(a, d)]);
    for (let q = 0; q + 1 < p.length; q += 2) segs.push([p[q], p[q + 1]]);
  }
  segs.forEach((s, n) => s.forEach((p) => { const e = key(p); (ends.get(e) ?? ends.set(e, []).get(e)).push(n); }));
  const used = new Set();
  segs.forEach((s, n) => {
    if (used.has(n)) return; used.add(n); const line = [...s];
    for (const end of [1, 0]) for (;;) {
      const tip = end ? line[line.length - 1] : line[0], m = ends.get(key(tip)).find((q) => !used.has(q)); if (m === undefined) break;
      used.add(m); const o = key(segs[m][0]) === key(tip) ? segs[m][1] : segs[m][0]; end ? line.push(o) : line.unshift(o);
    }
    if (line.length < 8) return;
    const pts = line.filter((_, q) => q % 2 === 0 || q === line.length - 1), r = (v) => Math.round(v);
    let path = `M${r(pts[0][0])} ${r(pts[0][1])}`; for (let q = 1; q < pts.length - 1; q++) path += `Q${r(pts[q][0])} ${r(pts[q][1])} ${r((pts[q][0] + pts[q + 1][0]) / 2)} ${r((pts[q][1] + pts[q + 1][1]) / 2)}`;
    const z = pts[pts.length - 1]; out[k % 5 ? 'thin' : 'bold'].push(`${path}L${r(z[0])} ${r(z[1])}`);
  });
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="#8FC7BD"><path stroke-width="1" opacity=".2" d="${out.thin.join('')}"/><path stroke-width="1.5" opacity=".34" d="${out.bold.join('')}"/></g></svg>`;
await writeFile(new URL('../static/topo.svg', import.meta.url), svg); console.log(svg.length);
