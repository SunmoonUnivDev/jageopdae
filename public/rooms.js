// 전시관 설계도: 무엇을 어디에 걸고, 어디로 걸을 수 있는지 정한다. 화면과 테스트가 함께 쓴다.
// 안내실(z > 0) → 앞 복도 → 정원을 건너는 길 → 뒤 복도 → 어두운 명예의 전당 순서로 한 줄이다. 정원 양옆이 작품을 거는 전시실이라, 정원을 한 바퀴 돌 수도 있다.
// 건물 전체가 폭 6.5m의 아치 천장 일곱 줄이고, 가운데 세 줄을 덜어 낸 자리가 정원이다. 자리는 [x, z]로 적는다.
export const MAX = 16; // 한 구역에 거는 작품 수. 나머지는 작품 목록에서 본다.
export const BAY = 6.5, HALF = BAY * 3.5, YARD = BAY * 1.5, GUIDE = { x: 5.5, z: 9 }, DOOR = 3.4, LOW = 3.4, PATH = 1.3; // LOW는 안내실 천장
const FRONT = 9, REAR = 8, PITCH = 4.2, NARROW = 6.4, SPACE = 1.6, END = 4, GAP = .3; // 앞뒤 복도 깊이, 작품 간격, 구역의 가장 좁은 폭, 구역 사이, 벽 끝 여백

// 1등, 2등, 3등. 정하지 않은 자리는 undefined.
export const hallOf = works => [1, 2, 3].map(rank => works.find(w => w.hall === rank));

export function zones(works, mode) {
  if (mode === 'dept') {
    const by = new Map();
    for (const w of works) by.set(w.maker.dept, [...(by.get(w.maker.dept) ?? []), w]);
    return [...by].map(([name, works]) => ({ name, works })).sort((a, b) => b.works.length - a.works.length || a.name.localeCompare(b.name, 'ko'));
  }
  // 왼쪽은 신규 작품, 오른쪽은 나머지.
  const rest = works.filter(w => !w.hall).sort((a, b) => b.created - a.created), fresh = Math.min(6, Math.ceil(rest.length / 3));
  return [{ name: '신규 작품', works: rest.slice(0, fresh) }, { name: '일반 작품', works: rest.slice(fresh) }];
}

// 명예의 전당 무대 높이, 1등, 2등, 3등 전시대의 [x, 높이]
export const STAGE = .18, PODIUM = [[0, 1.05], [-2.6, .7], [2.6, .4]];
/** 벽에 거는 작품의 크기 */
export function frame(w) {
  const film = w.kind === 'film', a = film ? 16 / 9 : Math.min(2.4, Math.max(.45, w.ratio ?? 1)), h = film ? 2.05 : Math.min(2.45, 3.3 / a);
  return { film, h, wd: h * a, edge: film ? .08 : .05 }; // edge는 테두리 폭
}
// 벽 앞 전시대, 의자, 작품을 거는 높이. 짓는 쪽(hall.js)과 부딪히는 쪽이 같은 값을 쓴다. z는 벽에서 떨어진 거리, k는 올려 둔 작품의 축척
export const STAND = { w: 2.3, h: .8, d: 1.7, z: 1.35, k: { web: .62, app: .72 } }, SEAT = { w: .56, h: .475, d: 2.3 }, HANG = 2.04;
export const RANK = { w: 2.3, d: 1.8, fit: w => ({ k: w.kind === 'app' ? .74 : .62, z: w.kind === 'design' ? .1 : 0 }) };
const FOOT = .25, STEP = .3, HEAD = 1.75; // 발 너비의 절반, 뛰지 않고 오르는 높이, 키

/** shapeOf(작품)은 그 작품을 얹은 물건의 부분마다 [x0, x1, z0, z1, 윗면 높이]를 준다. 화면에서는 stage.js가 실제 모양을 재서 넘긴다. */
export function layout(list, honor = [], shapeOf = () => []) {
  const used = [0, 0]; // 왼쪽, 오른쪽
  const placed = list.map(zone => {
    const shown = zone.works.slice(0, MAX), size = Math.max(NARROW, shown.length * PITCH) + SPACE;
    const k = used[0] <= used[1] ? 0 : 1, at = used[k]; used[k] += size; return { ...zone, k, at, size, shown, side: k ? 1 : -1 };
  });
  const length = Math.max(32, Math.max(used[0], used[1]) + END * 2), yard = { x: YARD, front: -FRONT, back: REAR - length };
  // 명예의 전당: 타원 방 안에 타원 무대. 방은 짧은 통로로 뒤 복도와 이어진다.
  const hall = { z: -length - 12, rx: 9.5, rz: 9 }, stage = { z: hall.z - 1.5, rx: 4.7, rz: 1.9 }, pass = { x: 1.9, front: -length, back: hall.z + hall.rz - .5 };
  const blocks = [], benches = [], sides = [-1, 1];
  // 작품은 바깥벽 한가운데를 기준으로 좌우를 맞추고, 모두 정원 쪽을 바라본다. 문 쪽부터 채운다.
  for (const zone of placed) {
    const { side, k, size, shown } = zone;
    zone.mid = -length / 2 - (zone.at + size / 2 - used[k] / 2); zone.a = zone.mid - size / 2; zone.b = zone.mid + size / 2;
    const seats = shown.map((w, i) => ({ w, x: side * HALF, z: zone.mid - (i - (shown.length - 1) / 2) * PITCH, ry: -side * Math.PI / 2, turn: 0 }));
    for (const { w, x, z } of seats) if (w.kind === 'web' || w.kind === 'app') blocks.push([x - side * STAND.z - STAND.d / 2, x - side * STAND.z + STAND.d / 2, z - STAND.w / 2, z + STAND.w / 2]); // 벽 앞 전시대
    zone.bays = []; for (let i = 0; i < seats.length; i += 4) { const list = seats.slice(i, i + 4), mean = key => list.reduce((n, s) => n + s[key], 0) / list.length; zone.bays.push({ x: mean('x'), z: mean('z'), seats: list }); }
  }
  // 의자는 짝수로 놓아 벽 한가운데의 시야를 비워 둔다.
  for (const [k, side] of sides.entries()) if (used[k]) for (let n = 2 * Math.max(1, Math.round(used[k] / 22)), i = 0; i < n; i++) benches.push({ x: side * (HALF - 7), z: -length / 2 + used[k] * ((i + .5) / n - .5) });
  const columns = sides.flatMap(s => [yard.front, yard.back].map(z => ({ x: s * YARD, z })));
  for (const { x, z } of benches) blocks.push([x - .4, x + .4, z - 1.2, z + 1.2]);
  for (const { x, z } of columns) blocks.push([x - .3, x + .3, z - .3, z + .3]);

  // 부딪히거나 올라설 물건들. ledge는 벽에 걸린 작품이라 밑으로는 지나가고 위에만 선다.
  const solids = [], solid = (x, z, k, y, side, back, [a, b, c, d, top], ledge = false) => {
    const near = back + c * k, far = back + d * k; // side가 있으면 바깥벽에 등을 댄 물건
    solids.push(side ? { x0: Math.min(x - side * near, x - side * far), x1: Math.max(x - side * near, x - side * far), z0: z + a * k, z1: z + b * k, top: y + top * k, ledge } : { x0: x + a * k, x1: x + b * k, z0: z + near, z1: z + far, top: y + top * k, ledge });
  };
  for (const { x, z } of benches) solid(x, z, 1, 0, 0, 0, [-SEAT.w / 2, SEAT.w / 2, -SEAT.d / 2, SEAT.d / 2, SEAT.h]);
  for (const { x, z } of columns) solid(x, z, 1, 0, 0, 0, [-.25, .25, -.25, .25, Infinity]);
  for (const zone of placed) for (const { w, x, z } of zone.bays.flatMap(b => b.seats)) {
    if (w.kind === 'web' || w.kind === 'app') { solid(x, z, 1, 0, zone.side, STAND.z, [-STAND.w / 2, STAND.w / 2, -STAND.d / 2, STAND.d / 2, STAND.h]); for (const s of shapeOf(w)) solid(x, z, STAND.k[w.kind], STAND.h, zone.side, STAND.z, s); }
    else { const { h, wd, edge } = frame(w); solid(x, z, 1, 0, zone.side, 0, [-wd / 2 - edge, wd / 2 + edge, 0, .3, HANG + h / 2 + edge], true); }
  }
  PODIUM.forEach(([x, high], i) => {
    solid(x, stage.z, 1, STAGE, 0, 0, [-RANK.w / 2, RANK.w / 2, -RANK.d / 2, RANK.d / 2, high]); const w = honor[i];
    if (w) { const { k, z } = RANK.fit(w); for (const s of shapeOf(w)) solid(x, stage.z, k, STAGE + high, 0, z, s); }
  });
  const over = (x, z, s) => x > s.x0 - FOOT && x < s.x1 + FOOT && z > s.z0 - FOOT && z < s.z1 + FOOT;

  // 걸을 수 있는 곳: 벽에서 조금 떨어진 네모들과, 무대를 뺀 타원 방.
  const E = .5, W = HALF - E, rooms = [
    [E - GUIDE.x, GUIDE.x - E, E, GUIDE.z - E], [.4 - DOOR / 2, DOOR / 2 - .4, -.8, .8], [-W, W, yard.front + E, -E], [-W, W, E - length, yard.back - E],
    ...sides.map(s => [Math.min(s * W, s * (YARD + E)), Math.max(s * W, s * (YARD + E)), E - length, -E]), [.4 - PATH, PATH - .4, yard.back - .8, yard.front + .8], [E - pass.x, pass.x - E, pass.back - .8, pass.front + .8],
  ];
  const oval = (x, z, o, pad) => Math.hypot(x / (o.rx + pad), (z - o.z) / (o.rz + pad));
  const inBlock = (x, z, b) => x > b[0] - GAP && x < b[1] + GAP && z > b[2] - GAP && z < b[3] + GAP;
  const indoors = (x, z) => rooms.some(r => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]);
  // 발이 feet 높이일 때 딛게 되는 높이. 무릎보다 높은 물건은 딛지 못한다.
  const ground = (x, z, feet) => solids.reduce((y, s) => s.top > y && s.top <= feet + STEP && over(x, z, s) ? s.top : y, oval(x, z, stage, FOOT) <= 1 ? STAGE : 0);
  // 머리가 닿지 않는 발 높이. 안내실, 문틀, 정원 유리문, 명예의 전당 통로가 낮다.
  const roof = (x, z) => (Math.abs(z) < .5 || Math.abs(x) < PATH && [yard.front, yard.back].some(e => Math.abs(z - e) < .4) ? 3 : z > 0 ? LOW : z < .4 - length && z > pass.back - .4 ? 3.1 : 5.2) - HEAD;
  // 키로 걸을 때 from에서 옮겨 갈 수 있는 자리. 이미 겹쳐 선 물건에서는 빠져나올 수 있다.
  const open = (x, z, feet, from) => (indoors(x, z) || oval(x, z, hall, -.6) <= 1) && feet <= Math.max(roof(x, z), 0) && !solids.some(s => !s.ledge && s.top > feet + STEP && over(x, z, s) && !over(...from, s));
  // 바닥을 눌러 걸어갈 수 있는 자리. 물건과 무대는 돌아서 간다.
  const free = (x, z) => (indoors(x, z) || oval(x, z, hall, -.6) <= 1 && oval(x, z, stage, .45) >= 1) && !blocks.some(b => inBlock(x, z, b));
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25) || 1; for (let i = 0; i <= n; i++) if (!free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  // 막힌 자리를 고르면 가장 가까운 빈자리로 옮긴다.
  function settle(x, z) {
    if (free(x, z)) return [x, z];
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D = .01, onto = (o, pad, k) => { const d = oval(x, z, o, pad); return d ? [x / d * k, o.z + (z - o.z) / d * k] : [0, o.z + (o.rz + pad) * k]; };
    let spots = [[x, z], ...rooms.map(r => [clamp(x, r[0], r[1]), clamp(z, r[2], r[3])]), onto(hall, -.6, .999), onto(stage, .45, 1.001)];
    for (let i = 0; i < 2; i++) spots = spots.flatMap(p => { const b = blocks.find(b => inBlock(...p, b)); return b ? [[b[0] - GAP - D, p[1]], [b[1] + GAP + D, p[1]], [p[0], b[2] - GAP - D], [p[0], b[3] + GAP + D]] : [p]; });
    const far = p => Math.hypot(p[0] - x, p[1] - z); return spots.filter(p => free(...p)).sort((a, b) => far(a) - far(b))[0] ?? [0, 2];
  }

  // 갈림길을 잇고 가장 짧은 길을 고른다.
  const nodes = [[0, .9], [0, -.9], [0, -4.5], [0, yard.front + .7], [0, yard.back - .7], [0, 4 - length], [0, .7 - length], [0, pass.back - .7]];
  for (let z = yard.front - 6; z > yard.back; z -= 8) nodes.push([0, z]);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; nodes.push([Math.sin(a) * (stage.rx + 1.1), stage.z + Math.cos(a) * (stage.rz + 1.1)]); }
  for (const s of sides) for (const z of [-4.5, 4 - length]) nodes.push([s * 6, z], [s * 12, z]);
  for (const s of sides) for (let z = -2; z > .8 - length; z -= 2.6) nodes.push([s * 11.5, z], [s * 17.4, z]);
  // 가까운 갈림길끼리만 잇는다. 가운데 축은 정원을 건너야 해서 멀어도 잇는다.
  const reach = (a, b) => (Math.hypot(a[0] - b[0], a[1] - b[1]) < 12 || !a[0] && !b[0]) && clear(a, b), links = nodes.map(() => []); nodes.forEach((a, i) => { for (let j = 0; j < i; j++) links[i][j] = links[j][i] = reach(a, nodes[j]); });
  function route(from, to) {
    if (clear(from, to)) return [to];
    const all = [...nodes, from, to], N = nodes.length, G = N + 1, cost = all.map(() => Infinity), prev = [], done = new Set(); cost[N] = 0;
    const near = [from, to].map(p => nodes.map(n => reach(p, n)));
    for (;;) {
      let i = -1; for (let j = 0; j < all.length; j++) if (!done.has(j) && cost[j] < (cost[i] ?? Infinity)) i = j;
      if (i < 0) return [to];
      if (i === G) break; done.add(i);
      for (let j = 0; j < all.length; j++) {
        const ok = i < N && j < N ? links[i][j] : j === G ? i < N && near[1][i] : i === N && j < N && near[0][j], c = cost[i] + Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1]);
        if (ok && c < cost[j]) { cost[j] = c; prev[j] = i; }
      }
    }
    const way = []; for (let i = G; i !== N; i = prev[i]) way.unshift(all[i]); return way;
  }
  return { zones: placed, length, yard, hall, stage, pass, benches, columns, solids, free, clear, settle, route, ground, roof, open };
}

/** 걷는 동안의 화면 간격(ms)을 재서 느리면 화질을 낮춘다. 끝까지 낮춰도 그대로면 화질 탓이 아니므로 되돌리고 멈춘다. */
export function pacer(steps, apply, level = 0) {
  level = Math.min(Math.max(0, level), steps - 1); let marks = [], sum = 0, first = 0, start = level, fixed = false;
  return { get level() { return level; }, mark(ms) {
    if (fixed || ms > 400) return; marks.push(ms); sum += ms; if (marks.length < 8 || sum < 700) return;
    const mid = marks.sort((a, b) => a - b)[marks.length >> 1]; marks = []; sum = 0;
    if (mid <= 21) { first = 0; start = level; return; }
    first ||= mid;
    if (level < steps - 1) apply(level = Math.min(steps - 1, level + (mid > 40 ? 2 : 1)));
    else { fixed = true; if (level > start && mid > first * .9) apply(level = start); }
  } };
}
