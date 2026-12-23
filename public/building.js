// 전시관의 뼈대: 아치 천장, 유리벽, 은행나무 물 정원, 명예의 전당.
// 킴벨 미술관(빛 틈을 낸 사이클로이드 아치), 루이지애나 미술관과 가나자와 21세기 미술관(유리로 두른 정원), 국립중앙박물관 사유의 방(흙벽, 높이가 다른 천장 봉, 타원 전시대)을 참고했다.
import * as T from '/vendor/three.js';
import { glow, put } from '/stage.js';
import { extrude, F, mesh, surface } from '/finish.js';
import { BAY, PATH } from '/rooms.js';

export const SPRING = 5.4, RISE = 2.9, STAGE = .18; // 아치가 시작하는 높이, 아치 높이, 명예의 전당 무대 높이
const SLIT = .42, DOOR = 3;
const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const mute = m => { m.raycast = () => {}; return m; };
const cycloid = (k = 1) => Array.from({ length: 33 }, (_, i) => { const t = i / 32 * Math.PI * 2; return [((t - Math.sin(t)) / (Math.PI * 2) - .5) * BAY * k, (1 - Math.cos(t)) / 2 * RISE * k]; });

/** 아치 천장 한 줄. 꼭대기의 틈으로 들어온 햇빛을 날개 모양 반사판이 천장에 되비춘다. */
export function vault(x, z0, z1) {
  const g = new T.Group(), top = SPRING + RISE, light = (_, y) => .7 + .3 * ((y - SPRING) / RISE) ** 1.4; g.position.x = x;
  const left = [...cycloid().filter(p => p[0] < -SLIT).map(([x, y]) => [x, y + SPRING]), [-SLIT, top - .03]];
  g.add(extrude(left, z0, z1, F.vault, light), extrude(left.map(([x, y]) => [-x, y]).reverse(), z0, z1, F.vault, light));
  g.add(extrude([[-SLIT, top], [SLIT, top]], z0, z1, F.light));
  g.add(extrude([[-.78, -.3], [-.5, -.46], [-.2, -.5], [0, -.42], [.2, -.5], [.5, -.46], [.78, -.3]].map(([x, y]) => [x, y + top]), z0, z1, F.silver, x => .86 + .14 * Math.abs(x) / .78));
  return g;
}
/** 정원 쪽으로 열린 아치 끝의 테두리 */
export function arch(x, z) {
  const s = new T.Shape(), out = cycloid(), inside = cycloid(.945).reverse(); out.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); for (const [x, y] of inside) s.lineTo(x, y);
  const g = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }); g.translate(x, SPRING, z - .15); return new T.Mesh(g, F.bronze);
}

/** 정원을 두른 유리벽. 다리가 지나는 앞뒤 가운데만 트여 있다. */
export function glazing({ x: X, front, back }) {
  const g = new T.Group(), bar = (w, h, d, x, y, z) => mute(put(g, new T.Mesh(new T.BoxGeometry(w, h, d), F.bronze), x, y, z)), pane = (w, h, x, y, z, ry) => mute(put(g, surface(w, h, F.glass), x, y, z, 0, ry)), D = front - back, n = Math.round(D / 1.3);
  for (const s of [-1, 1]) {
    for (let i = 1; i < n; i++) bar(.12, SPRING, .045, s * X, SPRING / 2, back + D * i / n);
    for (const y of [.03, DOOR, SPRING - .05]) bar(.12, .07, D, s * X, y, (front + back) / 2); pane(D, SPRING, s * X, SPRING / 2, (front + back) / 2, Math.PI / 2);
  }
  for (const z of [front, back]) {
    const w = X - PATH; for (const y of [DOOR, SPRING - .05]) bar(X * 2, .08, .12, 0, y, z); pane(PATH * 2, SPRING - DOOR, 0, (SPRING + DOOR) / 2, z, 0);
    for (const s of [-1, 1]) { bar(.09, SPRING, .16, s * PATH, SPRING / 2, z); bar(w, .07, .12, s * (PATH + w / 2), .03, z); pane(w, SPRING, s * (PATH + w / 2), SPRING / 2, z, 0); for (let i = 1; i < 6; i++) bar(.045, SPRING, .12, s * (PATH + w * i / 6), SPRING / 2, z); }
  }
  return g;
}

/** 은행나무 물 정원. 나무를 뒤집은 짝을 물 아래에 두어 물에 비친 것처럼 보인다. */
export function garden({ x: X, front, back }) {
  const g = new T.Group(), wood = new T.Group(), D = front - back, rnd = random(77), rows = Math.min(18, Math.max(1, Math.round(D / 7.5))), LEVEL = -.14, spots = [];
  // ponytail: 나무는 36그루까지. 정원이 아주 길어지면 듬성해진다. 더 심으려면 가까운 구간만 그리게 나눠야 한다.
  for (let i = 0; i < rows; i++) for (const s of [-1, 1]) spots.push({ x: s * (5.35 + rnd() * .5), z: back + D * (i + .5 + s * .14) / rows, rx: 2.7 + rnd() * .5, rz: Math.min(3.4, D / rows * .4) + rnd() * .4, h: .42, p: rnd() * 7, big: true });
  const edge = (o, a) => 1 + .1 * Math.sin(a * 2 + o.p) + .06 * Math.sin(a * 3 - o.p), rise = (o, d) => LEVEL - .05 + o.h * Math.max(0, 1 - d * d) ** .8;
  const each = Math.min(3000, Math.floor(16000 / spots.length)), fallen = Math.min(1400, spots.length * 260), leaves = [], one = new T.Group();
  for (const o of spots) {
    // 이끼 섬
    const pos = [], uv = [], col = [], index = [], R = 6, A = 26;
    for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) { const t = a / A * Math.PI * 2, d = r / R, k = d * edge(o, t), x = Math.cos(t) * o.rx * k, z = Math.sin(t) * o.rz * k, c = .74 + .3 * (1 - d) + .08 * Math.sin(x * 3 + z * 2); pos.push(o.x + x, rise(o, d), o.z + z); uv.push(x / 1.4, z / 1.4); col.push(c, c, c); if (r && a) { const i = r * (A + 1) + a; index.push(i - A - 2, i, i - 1, i - A - 2, i - A - 1, i); } }
    g.add(mute(mesh(pos, uv, col, index, F.moss)));
    for (let i = 0; i < 3; i++) { const a = rnd() * 7, s = .16 + rnd() * .3, m = mute(put(g, new T.Mesh(new T.SphereGeometry(1, 9, 7), F.rock), o.x + Math.cos(a) * o.rx * .8, LEVEL + .08, o.z + Math.sin(a) * o.rz * .8, 0, a)); m.scale.set(s * 1.5, s * .8, s); }
    // 줄기와 가지, 가지 끝에 뭉쳐 달린 잎
    const H = 7.4 + rnd() * 1.5, tx = o.x + rnd() * .8 - .4, tz = o.z + rnd() - .5, limb = (a, b, r0, r1, sides = 3) => { const d = b.clone().sub(a), m = mute(new T.Mesh(new T.CylinderGeometry(r1, r0, d.length(), sides, 1, true), F.bark)); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); wood.add(m); };
    const trunk = t => new T.Vector3(tx + Math.sin(t * 3 + o.p) * .16, .05 + t * H, tz + Math.cos(t * 2.4 + o.p) * .14); for (let i = 0; i < 6; i++) limb(trunk(i / 6), trunk((i + 1) / 6), .17 * (1 - i / 6.6), .17 * (1 - (i + 1) / 6.6), 9);
    const clumps = 44; for (let c = 0; c < clumps; c++) {
      const t = .33 + .7 * (c + rnd()) / clumps, a = c * 2.4 + rnd() * .5, wide = 2.75 * Math.min(1, (t - .2) * 3.4) * Math.max(.1, 1.08 - t) ** .62, r = wide * (.62 + rnd() * .42), tip = new T.Vector3(tx + Math.cos(a) * r, .2 + t * H + .35, tz + Math.sin(a) * r);
      limb(trunk(Math.max(.2, t - .1)), tip, .045 * (1.3 - t), .012);
      for (let i = 0; i < each / clumps; i++) { const u = rnd() * 7, v = Math.acos(rnd() * 2 - 1), q = .68 * Math.cbrt(rnd()), y = Math.cos(v) * q; leaves.push([tip.x + Math.sin(v) * Math.cos(u) * q, tip.y + y * .75, tip.z + Math.sin(v) * Math.sin(u) * q, .1 + rnd() * .075, .66 + y * .42 + t * .14 + rnd() * .14, false]); }
    }
  }
  // 물과 이끼, 다리 가장자리에 떨어진 잎
  for (let i = 0; i < fallen; i++) {
    const x = (rnd() < .5 ? -1 : 1) * (.95 + (X - 1.1) * rnd() ** 1.1), z = back + .2 + (D - .4) * rnd(), o = spots.find(o => Math.hypot((x - o.x) / o.rx, (z - o.z) / o.rz) < 1);
    const y = Math.abs(x) < PATH + .06 ? .012 : o ? Math.max(LEVEL, rise(o, Math.hypot((x - o.x) / o.rx, (z - o.z) / o.rz) / edge(o, Math.atan2((z - o.z) / o.rz, (x - o.x) / o.rx)))) + .02 : LEVEL + .01; leaves.push([x, y, z, .055 + rnd() * .045, .82 + rnd() * .2, true]);
  }
  for (let i = leaves.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; } // 섞어 두면 앞에서부터 일부만 그려도 고르게 성겨진다
  const fan = new T.BufferGeometry(); fan.setAttribute('position', new T.Float32BufferAttribute([0, -.45, 0, .52, .2, .06, .2, .46, 0, 0, .3, .05, -.2, .46, 0, -.52, .2, .06], 3)); fan.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  const gold = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), crown = mute(new T.InstancedMesh(fan, gold, leaves.length)), tint = new T.Color();
  leaves.forEach(([x, y, z, s, k, flat], i) => {
    one.position.set(x, y, z); one.rotation.set(flat ? -Math.PI / 2 : rnd() * 2.4 - 1.7, flat ? 0 : rnd() * 6.28, rnd() * 6.28); one.scale.setScalar(s * 1.25); one.updateMatrix(); crown.setMatrixAt(i, one.matrix);
    const h = rnd(); crown.setColorAt(i, tint.set(h < .5 ? '#ffc81f' : h < .8 ? '#f7b21a' : h < .95 ? '#ffdf5c' : '#cdbb3a').multiplyScalar(Math.min(1.04, k)));
  });
  const mirror = new T.Group(), double = mute(new T.InstancedMesh(fan, gold, leaves.length)); double.instanceMatrix = crown.instanceMatrix; double.instanceColor = crown.instanceColor; mirror.scale.y = -1; mirror.position.y = LEVEL * 2; mirror.add(double);
  const water = put(g, surface(X * 2, D, F.water), 0, LEVEL, (front + back) / 2, -Math.PI / 2); water.userData.floor = true; water.renderOrder = -1;
  const thin = k => { crown.count = double.count = Math.round(leaves.length * k); };
  return { g, wood, crown, mirror, thin };
}
/** 정원 위로 보이는 하늘. 카메라를 따라다닌다. */
export function sky() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512), rnd = random(5);
  for (const [k, v] of [[0, '#6fa3cf'], [.3, '#a9cbe2'], [.5, '#e6eef0'], [.7, '#a9cbe2'], [1, '#6fa3cf']]) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 150; i++) { const cx = rnd() * 1024, cy = 90 + rnd() * 120, s = 16 + rnd() * 54, q = x.createRadialGradient(cx, cy, 0, cx, cy, s); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; for (const y of [0, 1]) { x.save(); if (y) { x.translate(0, 512); x.scale(1, -1); } x.fillRect(cx - s, cy - s, s * 2, s * 2); x.restore(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const m = mute(new T.Mesh(new T.SphereGeometry(100, 32, 20), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide, depthWrite: false, fog: false, toneMapped: false }))); m.renderOrder = -2; return m;
}

/** 명예의 전당: 흙벽을 두른 어두운 타원 방. 바닥 틈의 빛이 벽을 타고 오르고, 길이가 다른 봉이 무대 위로 물결친다. */
export function fame({ hall, stage, pass }) {
  const g = new T.Group(), rods = new T.Group(), H = 6.6, gap = Math.asin(pass.x / hall.rx), rnd = random(31);
  const wall = (a0, a1, n, from) => {
    const rows = [0, .12, .35, .7, 1.2, 1.9, 2.7, 3.6, 4.8, H].filter(y => y > from).reduce((l, y) => [...l, y], [from]), pos = [], uv = [], col = [], index = [], C = rows.length;
    for (let i = 0; i <= n; i++) rows.forEach((y, j) => {
      const a = a0 + (a1 - a0) * i / n, k = 1 + .035 * y / H, x = Math.sin(a) * hall.rx * k, z = Math.cos(a) * hall.rz * k, halo = z < 0 ? .5 * Math.exp(-((x / 5) ** 2) - ((y - 2.2) / 2) ** 2) : 0, c = .1 + .78 * Math.exp(-y / .75) + halo;
      pos.push(x, y, hall.z + z); uv.push(a * hall.rx / 2.4, y / 2.4); col.push(c, c * .94, c * .86); if (i && j) { const q = i * C + j; index.push(q - C - 1, q - 1, q, q - C - 1, q, q - C); }
    });
    g.add(mesh(pos, uv, col, index, F.clay));
  };
  wall(gap, Math.PI * 2 - gap, 88, 0); wall(-gap, gap, 6, 3.1);
  const disc = (r, h, mat, x, y, z) => { const m = put(g, new T.Mesh(new T.CylinderGeometry(1, 1, h, 72), mat), x, y, z); m.scale.set(r[0], 1, r[1]); return m; };
  const floor = disc([hall.rx + .1, hall.rz + .1], .02, F.night, 0, -.01, hall.z); floor.userData.floor = true; disc([hall.rx + .5, hall.rz + .5], .02, F.night, 0, H, hall.z);
  disc([stage.rx - .12, stage.rz - .12], .06, F.warm, 0, .05, stage.z); disc([stage.rx, stage.rz], STAGE - .07, new T.MeshStandardMaterial({ color: '#7a4a35', roughness: .9 }), 0, STAGE / 2 + .035, stage.z);
  put(g, glow('#ff9d66', stage.rx * 3.4, stage.rz * 5.4, .3), 0, .006, stage.z, -Math.PI / 2);
  // 들어오는 통로: 벽 아래로 빛줄기가 이어진다
  const long = pass.front - (hall.z + hall.rz * Math.cos(gap)), mid = pass.front - long / 2, path = put(g, surface(pass.x * 2, long, F.clay, [0, 0, 0, 0], .16), 0, .001, mid, -Math.PI / 2); path.userData.floor = true;
  put(g, surface(pass.x * 2, long, F.clay, [0, 0, 0, 0], .08), 0, 3.1, mid, Math.PI / 2);
  for (const s of [-1, 1]) { put(g, extrude([[s * pass.x, 0], [s * pass.x, .3], [s * pass.x, .8], [s * pass.x, 1.6], [s * pass.x, 3.1]], pass.front, pass.front - long, F.clay, (_, y) => .12 + .74 * Math.exp(-y / .7), 2.4)); put(g, new T.Mesh(new T.BoxGeometry(.05, .03, long), F.warm), s * (pass.x - .03), .015, mid); }
  // 천장 봉. 무대 위에서는 짧아져 돔처럼 솟는다.
  const list = [], step = .4; for (let i = -24; i <= 24; i++) for (let j = -26; j <= 26; j++) { const x = (i + (j % 2) / 2) * step, z = j * step * .87; if (Math.hypot(x / (hall.rx - .1), z / (hall.rz - .1)) > 1) continue; const zs = hall.z + z - stage.z; list.push([x, hall.z + z, 3.55 + 2.2 * Math.exp(-((x / 4.6) ** 2) - (zs / 3) ** 2) + .22 * Math.sin(x * .8 + z * .5) + .2 * rnd()]); }
  const rod = mute(new T.InstancedMesh(new T.BoxGeometry(.026, 1, .026), new T.MeshBasicMaterial({ toneMapped: false }), list.length)), tip = mute(new T.InstancedMesh(new T.BoxGeometry(.034, .02, .034), new T.MeshBasicMaterial({ toneMapped: false }), list.length)), m = new T.Matrix4(), c = new T.Color();
  list.forEach(([x, z, y], i) => { rod.setMatrixAt(i, m.makeScale(1, H - y, 1).setPosition(x, (H + y) / 2, z)); rod.setColorAt(i, c.set('#7a4a30').multiplyScalar(.3 + rnd() * .5)); tip.setMatrixAt(i, m.makeTranslation(x, y, z)); tip.setColorAt(i, c.set('#ffd7a3').multiplyScalar(.25 + rnd() ** 3 * .75)); });
  rods.add(rod, tip); return { g, rods };
}
