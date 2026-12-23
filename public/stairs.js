// 명예의 전당을 감싸는 곡선 계단 한 쌍, 2층 바닥과 난간, 스테인드글라스 천창.
import * as T from '/vendor/three.js';
import { M, matTexture, put, std } from '/stage.js';
import { STAIR as S, UP } from '/rooms.js';

export const STONE = std('#e9dcc6', { roughness: .8, side: T.DoubleSide }), WOOD = std('#8b4a22', { roughness: .32 }), IRON = std('#17191a', { roughness: .45, metalness: .5 }), CARPET = std('#2a8062', { roughness: 1, side: T.DoubleSide }), RISER = std('#0d4634', { roughness: 1, side: T.DoubleSide });
const STEPS = 24, V = (x, y, z) => new T.Vector3(x, y, z);

// 네 점짜리 면을 모아 한 덩어리로 만든다.
function quads(list, mat, uv) {
  const p = [], t = [], g = new T.BufferGeometry();
  for (const [i, q] of list.entries()) for (const k of [0, 1, 2, 0, 2, 3]) { p.push(q[k].x, q[k].y, q[k].z); if (uv) t.push(...uv[i][k]); }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(t, 2));
  g.computeVertexNormals(); return new T.Mesh(g, mat);
}

// 단철 소용돌이 무늬. 가로 1.7m마다 되풀이된다.
function scrolls() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#17191a'; x.lineCap = 'round';
  const spiral = (cx, cy, r, turns, a, dir, w) => { x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 90; i++) { const k = i / 90, q = a + dir * k * turns * Math.PI * 2, d = r * (1 - k * .88); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(q) * d, cy + Math.sin(q) * d); } x.stroke(); x.beginPath(); x.arc(cx + Math.cos(a + dir * turns * Math.PI * 2) * r * .12, cy + Math.sin(a + dir * turns * Math.PI * 2) * r * .12, w * .9, 0, 7); x.fill(); };
  const leaf = (cx, cy, l, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .5, -l * .34, l, 0); x.quadraticCurveTo(l * .5, l * .34, 0, 0); x.fill(); x.restore(); };
  for (const px of [0, 1024]) { x.lineWidth = 20; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, 512); x.stroke(); }
  spiral(512, 268, 150, 2.1, -Math.PI / 2, 1, 17); for (let i = 0; i < 9; i++) leaf(512 + Math.cos(i * .7) * 148, 268 + Math.sin(i * .7) * 148, 52, i * .7);
  for (const s of [-1, 1]) {
    spiral(512 + s * 300, 150, 112, 1.6, s > 0 ? Math.PI : 0, s, 15); spiral(512 + s * 318, 380, 96, 1.5, s > 0 ? Math.PI : 0, -s, 15); spiral(512 + s * 178, 60, 52, 1.2, Math.PI / 2, -s, 11); spiral(512 + s * 172, 462, 46, 1.2, -Math.PI / 2, s, 11);
    x.lineWidth = 13; x.beginPath(); x.moveTo(512 + s * 505, 20); x.bezierCurveTo(512 + s * 400, 260, 512 + s * 500, 260, 512 + s * 420, 500); x.stroke();
    for (const [lx, ly, a] of [[410, 260, .4], [430, 250, -2.4], [215, 200, -1], [225, 330, 1], [470, 90, 2], [455, 440, -2]]) leaf(512 + s * lx, ly, 62, s > 0 ? a : Math.PI - a);
  }
  const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.anisotropy = 8; return t;
}

// 난간 한 줄. line은 [x, 발밑 높이, z]이고, curl이면 첫 점에서 손잡이가 동그랗게 말린다.
function rail(line, iron, curls = []) {
  const g = new T.Group(), up = (p, h) => V(p[0], p[1] + h, p[2]), base = [], fence = [], uv = []; let u = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], v = u + Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.7, low = p => V(p[0], Math.max(0, p[1] - .42), p[2]);
    base.push([low(a), low(b), up(b, .28), up(a, .28)]); fence.push([up(a, .32), up(b, .32), up(b, 1.12), up(a, 1.12)]); uv.push([[u, 0], [v, 0], [v, 1], [u, 1]]); u = v;
  }
  put(g, quads(base, STONE)); put(g, quads(fence, iron, uv));
  const tube = (pts, r, mat, n = 2) => put(g, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), pts.length * n, r, 10), mat));
  tube(line.map(p => up(p, .3)), .05, STONE); tube(line.map(p => up(p, .36)), .018, IRON); tube(line.map(p => up(p, 1.1)), .02, IRON);
  let hand = line.map(p => up(p, 1.18));
  for (const { end, side } of curls) {
    const p = end ? line.at(-1) : line[0], q = end ? line.at(-2) : line[1], d = V(p[0] - q[0], 0, p[2] - q[2]).normalize(), n = V(d.z * side, 0, -d.x * side), c = up(p, 1.18).addScaledVector(n, .34), roll = [];
    for (let i = 1; i <= 26; i++) { const f = i / 26 * Math.PI * 2.9, r = .34 - i / 26 * .27; roll.push(c.clone().addScaledVector(n, -Math.cos(f) * r).addScaledVector(d, Math.sin(f) * r)); }
    hand = end ? [...hand, ...roll] : [...roll.reverse(), ...hand];
    put(g, new T.Mesh(new T.CylinderGeometry(.035, .05, 1.16, 14), IRON), c.x, .6 + p[1], c.z); put(g, new T.Mesh(new T.CylinderGeometry(.36, .4, .16, 28), STONE), c.x, .08 + p[1], c.z);
  }
  tube(hand, .052, WOOD);
  g.traverse(m => { m.raycast = () => {}; }); return g;
}

export function staircase(plan, aniso) {
  const g = new T.Group(), { front, back, half } = plan.upper, cz = plan.ring.z, L = plan.length, iron = new T.MeshStandardMaterial({ map: scrolls(), transparent: true, depthWrite: false, side: T.DoubleSide, roughness: .45, metalness: .5 });
  const at = (s, a, r, y) => V(s * Math.sin(a) * r, y, cz + Math.cos(a) * r), ang = k => S.from + (S.to - S.from) * k, h = UP / STEPS;
  for (const s of [-1, 1]) {
    const treads = [], risers = [], under = [];
    for (let i = 0; i < STEPS; i++) {
      const a = ang(i / STEPS), b = ang((i + 1) / STEPS), y = (i + 1) * h, low = k => Math.max(0, k * UP - .42);
      risers.push([at(s, a, S.r0, i * h), at(s, a, S.r1, i * h), at(s, a, S.r1, y), at(s, a, S.r0, y)]); treads.push([at(s, a, S.r0, y), at(s, a, S.r1, y), at(s, b, S.r1, y), at(s, b, S.r0, y)]);
      under.push([at(s, a, S.r0, low(i / STEPS)), at(s, a, S.r1, low(i / STEPS)), at(s, b, S.r1, low((i + 1) / STEPS)), at(s, b, S.r0, low((i + 1) / STEPS))]);
    }
    put(g, quads(treads, CARPET)).userData.stair = true; put(g, quads(risers, RISER)).userData.stair = true; put(g, quads(under, STONE));
  }
  const arc = (s, r, end, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const a = S.from + (end - S.from) * i / n, p = at(s, a, r, 0); return [p.x, UP * Math.min(1, (a - S.from) / (S.to - S.from)), p.z]; });
  // 안쪽 난간은 오른쪽 계단에서 2층 앞을 지나 왼쪽 계단까지 한 줄로 이어진다.
  put(g, rail([...arc(1, S.r0, S.inner), [2, UP, front], [0, UP, front], [-2, UP, front], ...arc(-1, S.r0, S.inner).reverse()], iron, [{ side: 1 }, { end: true, side: -1 }]));
  for (const s of [-1, 1]) put(g, rail([...arc(s, S.r1, S.to), [s * (half + S.r1) / 2, UP, front], [s * half, UP, front], [s * half, UP, (front - L) / 2], [s * half, UP, -L]], iron, [{ side: -s }]));

  // 2층 바닥
  const shape = new T.Shape(), dot = (x, z, first) => shape[first ? 'moveTo' : 'lineTo'](x, -z); dot(-half, back, true); dot(half, back); dot(half, front);
  const edge = s => [...Array(9)].map((_, i) => { const p = at(s, S.to + (S.inner - S.to) * i / 8, S.r0, 0); return [p.x, p.z]; }), side = s => { const p = at(s, S.to, S.r1, 0); return [[p.x, p.z], ...edge(s)]; };
  for (const p of side(1)) dot(...p); for (const p of side(-1).reverse()) dot(...p); dot(-half, front);
  const slab = new T.ExtrudeGeometry(shape, { depth: .4, bevelEnabled: false }); slab.rotateX(-Math.PI / 2);
  put(g, new T.Mesh(slab, STONE), 0, UP - .4, 0);
  const top = new T.ShapeGeometry(shape); top.rotateX(-Math.PI / 2);
  put(g, new T.Mesh(top, new T.MeshStandardMaterial({ map: matTexture(aniso, .5, .5), roughness: .95 })), 0, UP + .01, 0).userData.on = 1;
  return g;
}

// 타원 스테인드글라스. 바깥은 호박색 띠, 안은 옅은 유리 조각.
export function skylight(w, d) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.translate(512, 512); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const cell = (r0, r1, a0, a1, fill, lw = 4) => { x.beginPath(); x.arc(0, 0, r1, a0, a1); x.arc(0, 0, r0, a1, a0, true); x.closePath(); x.fillStyle = fill; x.fill(); x.strokeStyle = '#3b3a34'; x.lineWidth = lw; x.stroke(); };
  const pale = ['#eef6f5', '#dcebf0', '#f7f8ef', '#cfe3ea', '#e6f0e4'], amber = ['#e2a83a', '#f0c665', '#c98a2b', '#f5dc97'], pick = l => l[Math.floor(rnd() * l.length)], ring = (r0, r1, n, l, off = 0) => { for (let i = 0; i < n; i++) cell(r0, r1, (i + off) / n * Math.PI * 2, (i + 1 + off) / n * Math.PI * 2, pick(l)); };
  ring(478, 508, 64, pale); ring(418, 478, 48, amber); ring(396, 418, 96, ['#8fb7c4', '#5f97a8', '#f5dc97']);
  for (let k = 0; k < 4; k++) ring(396 - (k + 1) * 66, 396 - k * 66, 32 - k * 4, pale, k * .5);
  for (let i = 0; i < 16; i++) { x.save(); x.rotate(i / 16 * Math.PI * 2); x.beginPath(); x.moveTo(140, 0); x.bezierCurveTo(230, -46, 320, -30, 388, 0); x.bezierCurveTo(320, 30, 230, 46, 140, 0); x.fillStyle = i % 2 ? '#a9cfd8' : '#f3d58a'; x.globalAlpha = .75; x.fill(); x.globalAlpha = 1; x.strokeStyle = '#3b3a34'; x.lineWidth = 4; x.stroke(); x.restore(); }
  ring(92, 132, 20, amber); ring(50, 92, 14, ['#5f97a8', '#8fb7c4']); ring(1, 50, 8, amber);
  const t = new T.CanvasTexture(c), g = new T.Group(); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  put(g, new T.Mesh(new T.CylinderGeometry(1, 1, .01, 72), new T.MeshBasicMaterial({ map: t, toneMapped: false }))).scale.set(w, 1, d);
  for (const [k, r] of [[1.01, .035], [1.07, .02], [1.12, .03]]) { const m = put(g, new T.Mesh(new T.TorusGeometry(k, r, 10, 90), STONE), 0, -.02, 0, Math.PI / 2); m.scale.set(w, d, 5); }
  return g;
}
