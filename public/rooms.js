// 전시장 설계도: 무엇을 어디에 걸고, 어디로 걸을 수 있는지 정한다. 화면과 테스트가 함께 쓴다.
// 안내실(z > 0)에서 문을 지나면 넓은 전시실(z < 0)이다. 맞은편 벽 앞에 명예의 전당이 있고, 양쪽 곡선 계단이 그 둘레를 감싸며 2층으로 올라간다.
// 자리는 [x, z, on]으로 적는다. on은 0이 1층, 1이 2층, 2가 계단이다.
export const MAX = 16; // 한 구역에 거는 작품 수. 나머지는 작품 목록에서 본다.
export const HALF = 29.2, LANE = 19, GUIDE = { x: 5.5, z: 9 }, DOOR = 3.4, UP = 4.2;
const PITCH = 4.2, NARROW = 6.4, SPACE = 1.6, END = 4, RING = 4.5, GAP = .3; // 작품 간격, 구역의 가장 좁은 폭, 구역 사이, 벽 끝 여백
// 계단은 명예의 전당 가운데를 중심으로 도는 띠다. 각도는 안내실 쪽이 0, 맞은편 벽 쪽이 π.
const EDGE = 4.2; // 중심에서 2층 난간까지
export const STAIR = { r0: 5.8, r1: 8.2, r: 7, from: .64, to: Math.acos(-EDGE / 8.2), inner: Math.acos(-EDGE / 5.8) };

// 1등, 2등, 3등. 정하지 않은 자리는 undefined.
export const hallOf = works => [1, 2, 3].map(rank => works.find(w => w.hall === rank));

export function zones(works, mode) {
  if (mode === 'dept') {
    const by = new Map();
    for (const w of works) by.set(w.maker.dept, [...(by.get(w.maker.dept) ?? []), w]);
    return [...by].map(([name, works]) => ({ name, works })).sort((a, b) => b.works.length - a.works.length || a.name.localeCompare(b.name, 'ko'));
  }
  // 왼쪽은 신규 작품, 오른쪽은 나머지. 2층에는 작품을 걸지 않는다.
  const rest = works.filter(w => !w.hall).sort((a, b) => b.created - a.created), fresh = Math.min(6, Math.ceil(rest.length / 3));
  return [{ name: '신규 작품', works: rest.slice(0, fresh) }, { name: '일반 작품', works: rest.slice(fresh) }];
}

export function layout(list) {
  const used = [0, 0]; // 왼쪽, 오른쪽
  const placed = list.map(zone => {
    const shown = zone.works.slice(0, MAX), size = Math.max(NARROW, shown.length * PITCH) + SPACE;
    const k = used[0] <= used[1] ? 0 : 1, at = used[k]; used[k] += size; return { ...zone, k, at, size, shown, side: k ? 1 : -1 };
  });
  const length = Math.max(29, Math.max(used[0], used[1]) + END * 2), cz = 6.6 - length, ring = { z: cz, r: RING };
  const upper = { front: cz - EDGE, back: cz - EDGE - 14, half: 20 };
  const blocks = [];
  // 작품은 벽 한가운데를 기준으로 좌우를 맞추고, 모두 전시실 안쪽을 바라본다. 문 쪽부터 채운다.
  for (const zone of placed) {
    const { side, k, size, shown } = zone;
    zone.mid = -length / 2 - (zone.at + size / 2 - used[k] / 2); zone.a = zone.mid - size / 2; zone.b = zone.mid + size / 2;
    const seats = shown.map((w, i) => ({ w, x: side * HALF, z: zone.mid - (i - (shown.length - 1) / 2) * PITCH, ry: -side * Math.PI / 2, turn: 0 }));
    for (const { w, x, z } of seats) if (w.kind === 'web' || w.kind === 'app') blocks.push([x - side * 1.35 - .85, x - side * 1.35 + .85, z - 1.15, z + 1.15]); // 벽 앞 전시대
    zone.bays = []; for (let i = 0; i < seats.length; i += 4) { const list = seats.slice(i, i + 4), mean = key => list.reduce((n, s) => n + s[key], 0) / list.length; zone.bays.push({ x: mean('x'), z: mean('z'), seats: list }); }
  }

  const S = STAIR, polar = (x, z) => [Math.hypot(x, z - cz), Math.atan2(Math.abs(x), z - cz)], onArc = (side, a, r = S.r) => [side * Math.sin(a) * r, cz + Math.cos(a) * r];
  const band = r => r >= S.r0 + .35 && r <= S.r1 - .35;
  const inStair = (r, a) => r > S.r0 - GAP && r < S.r1 + GAP && a > S.from - (band(r) ? 0 : GAP / r) && a < S.inner + .1;
  const inBlock = (x, z, b) => x > b[0] - GAP && x < b[1] + GAP && z > b[2] - GAP && z < b[3] + GAP;
  const height = (x, z, on = 0) => on === 1 ? UP : on ? UP * Math.min(1, Math.max(0, (polar(x, z)[1] - S.from) / (S.to - S.from))) : 0;
  function free(x, z, on = 0) {
    const [r, a] = polar(x, z);
    if (on === 2) return band(r) && a >= S.from - 1e-6 && a <= S.to + 1e-6;
    if (on === 1) return band(r) && a >= S.to && a < S.inner + .1 || Math.abs(x) <= upper.half - .5 && z <= upper.front - .4 && z >= upper.back + .5;
    if (z > -.5 && z < .5) return Math.abs(x) <= DOOR / 2 - .4;
    if (z > 0) return Math.abs(x) <= GUIDE.x - .5 && z <= GUIDE.z - .5;
    return Math.abs(x) <= HALF - .5 && z >= -length + .5 && r >= RING + .35 && !inStair(r, a) && !blocks.some(b => inBlock(x, z, b));
  }
  const clear = (a, b, on = b[2] ?? 0) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25) || 1; for (let i = 0; i <= n; i++) if (!free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, on)) return false; return true; };
  // 막힌 자리를 고르면 가장 가까운 빈자리로 옮긴다.
  function settle(x, z, on = 0) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), E = .01;
    if (!on && z > 0) return [clamp(x, .5 - GUIDE.x, GUIDE.x - .5), clamp(z, .5, GUIDE.z - .5), 0];
    if (free(x, z, on)) return [x, z, on];
    const box = on ? [upper.half - .5, upper.back + .5, upper.front - .4] : [HALF - .5, .5 - length, -.5];
    for (let i = 0; i < 8 && (!i || !free(x, z, on)); i++) {
      x = clamp(x, -box[0], box[0]); z = clamp(z, box[1], box[2]);
      if (!on) { const [r, a] = polar(x, z), out = r < RING + .35 ? RING + .4 : inStair(r, a) ? r < S.r ? S.r0 - GAP - .05 : S.r1 + GAP + .05 : 0; if (out) [x, z] = r < .2 ? [0, cz + out] : [x * out / r, cz + (z - cz) * out / r]; }
      const b = !on && blocks.find(b => inBlock(x, z, b)); if (!b) continue;
      [, x, z] = [[x - b[0], b[0] - GAP - E, z], [b[1] - x, b[1] + GAP + E, z], [z - b[2], x, b[2] - GAP - E], [b[3] - z, x, b[3] + GAP + E]].filter(([, a, c]) => Math.abs(a) <= box[0] && c <= box[2] && c >= box[1]).sort((p, q) => p[0] - q[0])[0];
    }
    return [x, z, on];
  }

  // 갈림길을 층마다 잇고 가장 짧은 길을 고른다.
  const foot = s => [...onArc(s, S.from - .04), 0], top = s => [...onArc(s, S.to + .03), 1];
  const nodes = [[[0, .9], [0, -.9], [0, -2.5], [0, cz + 7.5], [0, cz - 5.4]], []];
  for (const s of [-1, 1]) {
    nodes[0].push(foot(s), onArc(s, .35), [s * LANE, -2.5], [s * LANE, -length + 2], [s * 10, -length + 1.5], [s * 9.6, cz], [s * 8, cz + 7], ...[.5, 1, 1.5, 2, 2.5].map(a => onArc(s, a, 5.17)));
    for (let z = -5; z > -length + 2; z -= 5) nodes[0].push([s * LANE, z]);
    nodes[1].push(top(s), [s * 5.4, upper.front - 1.4]);
  }
  const links = nodes.map((list, on) => { const m = list.map(() => []); list.forEach((a, i) => { for (let j = 0; j < i; j++) m[i][j] = m[j][i] = clear(a, list[j], on); }); return m; });
  function walk(from, to, on) {
    if (clear(from, to, on)) return [to];
    const all = [...nodes[on], from, to], N = nodes[on].length, G = N + 1, cost = all.map(() => Infinity), prev = [], done = new Set(); cost[N] = 0;
    const near = [from, to].map(p => nodes[on].map(n => clear(p, n, on)));
    for (;;) {
      let i = -1; for (let j = 0; j < all.length; j++) if (!done.has(j) && cost[j] < (cost[i] ?? Infinity)) i = j;
      if (i < 0) return [to];
      if (i === G) break; done.add(i);
      for (let j = 0; j < all.length; j++) {
        const ok = i < N && j < N ? links[on][i][j] : j === G ? i < N && near[1][i] : i === N && j < N && near[0][j], c = cost[i] + Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1]);
        if (ok && c < cost[j]) { cost[j] = c; prev[j] = i; }
      }
    }
    const way = []; for (let i = G; i !== N; i = prev[i]) way.unshift([all[i][0], all[i][1], on]); return way;
  }
  const climb = (s, a, b) => { const n = Math.max(1, Math.ceil(Math.abs(b - a) / .1)); return Array.from({ length: n + 1 }, (_, i) => [...onArc(s, a + (b - a) * i / n), 2]); };
  const far = (from, way) => way.reduce(([sum, p], q) => [sum + Math.hypot(q[0] - p[0], q[1] - p[1]), q], [0, from])[0];
  function route(from, to) {
    const a = from[2] ?? 0, b = to[2] ?? 0;
    if (a === b) return walk(from, to, a);
    if (a === 2) { const s = Math.sign(from[0]) || 1; return [...climb(s, polar(...from)[1], b ? S.to : S.from), ...(b ? [top(s), ...walk(top(s), to, 1)] : [foot(s), ...walk(foot(s), to, 0)])]; }
    return [-1, 1].map(s => a ? [...walk(from, top(s), 1), ...climb(s, S.to, S.from), foot(s), ...walk(foot(s), to, 0)] : [...walk(from, foot(s), 0), ...climb(s, S.from, S.to), top(s), ...walk(top(s), to, 1)]).sort((p, q) => far(from, p) - far(from, q))[0];
  }
  return { zones: placed, length, ring, upper, free, clear, settle, route, height };
}
