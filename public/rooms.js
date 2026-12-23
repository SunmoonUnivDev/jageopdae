// 전시장 설계도: 무엇을 어디에 걸고, 어디로 걸을 수 있는지 정한다. 화면과 테스트가 함께 쓴다.
// 안내실(z > 0)에서 문을 지나면 넓은 전시실(z < 0)이다. 가운데는 명예의 전당, 양옆 벽을 따라 구역이 이어진다.
export const MAX = 16; // 한 구역에 거는 작품 수. 나머지는 작품 목록에서 본다.
export const HALF = 13, TIP = 7.4, BAY = 10, GUIDE = { x: 5.5, z: 9 }, DOOR = 3.4;
const FRONT = 5, BACK = 4, RING = 4.5, LANE = 6, GAP = .3;

// 1등, 2등, 3등. 정하지 않은 자리는 undefined.
export const hallOf = works => [1, 2, 3].map(rank => works.find(w => w.hall === rank));

export function zones(works, mode) {
  if (mode === 'dept') {
    const by = new Map();
    for (const w of works) by.set(w.maker.dept, [...(by.get(w.maker.dept) ?? []), w]);
    return [...by].map(([name, works]) => ({ name, works })).sort((a, b) => b.works.length - a.works.length || a.name.localeCompare(b.name, 'ko'));
  }
  const rest = works.filter(w => !w.hall).sort((a, b) => b.created - a.created), fresh = Math.min(6, Math.ceil(rest.length / 2));
  return [{ name: '신규 작품', works: rest.slice(0, fresh) }, { name: '작품', works: rest.slice(fresh) }];
}

// 칸 하나: 앞 칸막이 한 점, 바깥벽 두 점, 뒤 칸막이 한 점. 작품이 적으면 들어오면서 잘 보이는 자리부터 쓴다.
const PICK = [[], [3], [1, 2], [1, 2, 3], [0, 1, 2, 3]];

export function layout(list) {
  const used = [0, 0], blocks = [];
  const placed = list.map(zone => {
    const k = used[0] <= used[1] ? 0 : 1, side = k ? 1 : -1, shown = zone.works.slice(0, MAX), n = Math.max(1, Math.ceil(shown.length / 4)), bays = [];
    for (let j = 0, at = 0; j < n; j++) {
      const z0 = -FRONT - BAY * (used[k] + j), mid = z0 - BAY / 2, count = Math.floor(shown.length / n) + (j < shown.length % n ? 1 : 0);
      const spot = [[side * 9.5, z0 - .15, Math.PI, side], [side * HALF, mid + 2.1, -side * Math.PI / 2, -side], [side * HALF, mid - 2.1, -side * Math.PI / 2, side], [side * 9.5, z0 - BAY + .15, 0, -side]];
      const seats = PICK[count].map((p, i) => { const [x, z, ry, t] = spot[p]; return { w: shown[at + i], x, z, ry, turn: t * .3 }; }); at += count;
      for (const s of seats) if (s.w.kind === 'web' || s.w.kind === 'app') {
        const x = s.x + Math.sin(s.ry) * 1.35, z = s.z + Math.cos(s.ry) * 1.35, across = Math.abs(Math.sin(s.ry)) > .5; // 벽 앞 전시대
        blocks.push([x - (across ? .85 : 1.15), x + (across ? .85 : 1.15), z - (across ? 1.15 : .85), z + (across ? 1.15 : .85)]);
      }
      bays.push({ side, z0, mid, seats });
    }
    used[k] += n;
    return { ...zone, side, bays, z0: bays[0].z0, z1: bays.at(-1).z0 - BAY, more: zone.works.length - shown.length };
  });
  const length = FRONT + BAY * Math.max(1, ...used) + BACK, ring = { z: -Math.min(length / 2, 15), r: RING }, walls = [];
  used.forEach((n, k) => { for (let j = 0; n && j <= n; j++) { const side = k ? 1 : -1, z = -FRONT - BAY * j; walls.push({ side, z }); blocks.push([side < 0 ? -HALF : TIP, side < 0 ? -TIP : HALF, z - .15, z + .15]); } });

  const inRing = (x, z) => Math.hypot(x, z - ring.z) < ring.r + .35;
  const inBlock = (x, z, b) => x > b[0] - GAP && x < b[1] + GAP && z > b[2] - GAP && z < b[3] + GAP;
  const free = (x, z) => {
    if (z > -.5 && z < .5) return Math.abs(x) <= DOOR / 2 - .4;
    if (z > 0) return Math.abs(x) <= GUIDE.x - .5 && z <= GUIDE.z - .5;
    return Math.abs(x) <= HALF - .5 && z >= -length + .5 && !inRing(x, z) && !blocks.some(b => inBlock(x, z, b));
  };
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .2) || 1; for (let i = 0; i <= n; i++) if (!free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  // 막힌 자리를 고르면 가장 가까운 빈자리로 옮긴다.
  function settle(x, z) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), E = .01;
    if (z > 0) return [clamp(x, .5 - GUIDE.x, GUIDE.x - .5), clamp(z, .5, GUIDE.z - .5)];
    for (let i = 0; i < 6; i++) {
      x = clamp(x, .5 - HALF, HALF - .5); z = clamp(z, .5 - length, -.5);
      if (inRing(x, z)) { const d = Math.hypot(x, z - ring.z), k = (ring.r + .36) / (d || 1); if (d < .2) z = ring.z + ring.r + .36; else { x *= k; z = ring.z + (z - ring.z) * k; } }
      const b = blocks.find(b => inBlock(x, z, b)); if (!b) break;
      const [, nx, nz] = [[x - b[0] + GAP, b[0] - GAP - E, z], [b[1] + GAP - x, b[1] + GAP + E, z], [z - b[2] + GAP, x, b[2] - GAP - E], [b[3] + GAP - z, x, b[3] + GAP + E]].filter(([, a, c]) => Math.abs(a) <= HALF - .5 && c <= -.5 && c >= -length + .5).sort((p, q) => p[0] - q[0])[0];
      x = nx; z = nz;
    }
    return [x, z];
  }
  // 갈림길을 잇고 가장 짧은 길을 고른다.
  const nodes = [[0, .9], [0, -.9], [0, -2.5], [0, -length + 2]];
  for (const s of [-1, 1]) { nodes.push([s * LANE, -2.5], [s * LANE, -length + 2]); for (let z = -FRONT; z > -length + 2; z -= BAY / 2) nodes.push([s * LANE, z]); }
  for (const p of placed) for (const b of p.bays) nodes.push([b.side * 7.6, b.mid], [b.side * 10, b.mid]);
  const links = nodes.map(a => nodes.map(b => a !== b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 24 && clear(a, b)));
  function route(from, to) {
    if (clear(from, to)) return [to];
    const all = [...nodes, from, to], S = nodes.length, G = S + 1, cost = all.map(() => Infinity), prev = [], done = new Set(); cost[S] = 0;
    const near = [from, to].map(p => nodes.map(n => clear(p, n)));
    for (;;) {
      let i = -1; for (let j = 0; j < all.length; j++) if (!done.has(j) && cost[j] < (cost[i] ?? Infinity)) i = j;
      if (i < 0) return [to];
      if (i === G) break; done.add(i);
      for (let j = 0; j < all.length; j++) {
        const ok = i < S && j < S ? links[i][j] : j === G ? i < S && near[1][i] : i === S && j < S && near[0][j], c = cost[i] + Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1]);
        if (ok && c < cost[j]) { cost[j] = c; prev[j] = i; }
      }
    }
    const way = []; for (let i = G; i !== S; i = prev[i]) way.unshift(all[i]); return way;
  }
  return { zones: placed, walls, length, ring, free, clear, settle, route };
}
