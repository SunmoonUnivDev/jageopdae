// 전시관의 마감재와 무게 줄이기. 빛과 그늘은 꼭짓점 색에 미리 칠해 두어, 그릴 때 계산하지 않는다.
import * as T from '/vendor/three.js';
import { std } from '/stage.js';

function texture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  draw(c.getContext('2d'), rnd); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}

// 테라초: 회색 바탕에 돌조각을 섞어 갈아 낸 바닥. 한 장이 3.25m이고, 가장자리에 황동 줄눈이 있다.
const terrazzo = texture(1024, 1024, (x, rnd) => {
  x.fillStyle = '#c3c2bc'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9500; i++) {
    const r = 1.2 + rnd() ** 3 * 5, a = rnd() * 7, px = rnd() * 1024, py = rnd() * 1024, k = rnd(); x.fillStyle = k < .42 ? '#dedcd6' : k < .72 ? '#aeada7' : k < .88 ? '#cfc4b0' : k < .95 ? '#85868a' : k < .98 ? '#7fa292' : '#d8b768';
    x.beginPath(); for (let j = 0; j < 5; j++) { const b = a + j / 5 * 6.28, q = r * (.65 + rnd() * .5); x[j ? 'lineTo' : 'moveTo'](px + Math.cos(b) * q, py + Math.sin(b) * q); } x.fill();
  }
  x.fillStyle = '#a08a5c'; x.fillRect(0, 0, 1024, 2.5); x.fillRect(0, 0, 2.5, 1024);
});
// 나무 살: 폭 8cm 살을 세로로 촘촘히 댄 벽. 한 장이 1.28m.
const timber = texture(1024, 1024, (x, rnd) => {
  for (let i = 0; i < 16; i++) {
    const px = i * 64, v = rnd() * 26 - 13; x.fillStyle = `rgb(${[158 + v, 104 + v * .8, 64 + v * .6].map(Math.round)})`; x.fillRect(px, 0, 64, 1024);
    for (let j = 0; j < 12; j++) { const gx = px + 8 + rnd() * 46; x.strokeStyle = `rgba(${rnd() < .7 ? '84,44,20' : '214,164,114'},${.08 + rnd() * .16})`; x.lineWidth = .8 + rnd() * 2; x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + rnd() * 10 - 5, 340, gx + rnd() * 10 - 5, 680, gx, 1024); x.stroke(); }
    x.fillStyle = 'rgba(255,222,180,.22)'; x.fillRect(px + 6, 0, 3, 1024); x.fillStyle = '#2b1609'; x.fillRect(px, 0, 6, 1024); x.fillStyle = 'rgba(43,22,9,.4)'; x.fillRect(px + 58, 0, 6, 1024);
  }
});
// 아치 천장: 흰 미장에 3.25m마다 이음매
const plaster = texture(512, 512, (x, rnd) => {
  x.fillStyle = '#f6f5f1'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { const cx = rnd() * 512, cy = rnd() * 512, s = 30 + rnd() * 90, g = x.createRadialGradient(cx, cy, 0, cx, cy, s); g.addColorStop(0, rnd() < .5 ? 'rgba(214,214,212,.2)' : 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(240,240,238,0)'); x.fillStyle = g; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { x.save(); x.translate(ox, oy); x.fillRect(cx - s, cy - s, s * 2, s * 2); x.restore(); } }
  x.fillStyle = 'rgba(120,120,118,.55)'; x.fillRect(0, 0, 512, 3); x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(0, 3, 512, 2);
});
// 흙벽: 붉은 흙에 짚을 섞어 손으로 바른 벽. 한 장이 2.4m.
const clay = texture(512, 512, (x, rnd) => {
  x.fillStyle = '#c9835f'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) { const px = rnd() * 512, py = rnd() * 512; x.fillStyle = rnd() < .5 ? 'rgba(116,58,36,.2)' : 'rgba(240,178,136,.18)'; x.beginPath(); x.ellipse(px, py, 2 + rnd() * 16, 1 + rnd() * 4, rnd() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 260; i++) { x.strokeStyle = 'rgba(246,206,150,.35)'; x.lineWidth = 1; const px = rnd() * 512, py = rnd() * 512, a = rnd() * 7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 12, py + Math.sin(a) * 12); x.stroke(); }
});
const moss = texture(256, 256, (x, rnd) => { x.fillStyle = '#5d7d2f'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { x.fillStyle = ['#4a6a24', '#76983c', '#8fae4c', '#3d5a20'][Math.floor(rnd() * 4)]; x.fillRect(rnd() * 256, rnd() * 256, 2.5, 2.5); } });
// 유리에 비친 하늘빛
const sheen = texture(256, 256, x => { x.clearRect(0, 0, 256, 256); const g = x.createLinearGradient(0, 0, 256, 256); for (const [k, a] of [[0, .1], [.3, .1], [.36, .42], [.52, .3], [.56, .1], [.7, .1], [.73, .24], [.78, .1], [1, .1]]) g.addColorStop(k, `rgba(236,248,250,${a})`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
// 창살과 잎 사이로 들어온 햇빛. 가로 4.8m가 방 안쪽, 세로 5.2m가 창을 따라가는 방향이다.
const sunlight = texture(512, 512, (x, rnd) => {
  x.clearRect(0, 0, 512, 512); x.fillStyle = '#ffffff';
  for (let i = -6; i < 6; i++) { const y = i * 128; x.beginPath(); x.moveTo(0, y + 9); x.lineTo(512, y + 9 + 300); x.lineTo(512, y + 119 + 300); x.lineTo(0, y + 119); x.fill(); }
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 190; i++) { const px = 60 + rnd() * 470, py = rnd() * 512, s = 6 + rnd() * 26; x.fillStyle = `rgba(0,0,0,${.25 + rnd() * .5})`; for (const oy of [-512, 0, 512]) { x.beginPath(); x.ellipse(px, py + oy, s, s * .6, .6, 0, 7); x.fill(); } }
  const g = x.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, 'rgba(0,0,0,.1)'); g.addColorStop(.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
});

const paint = (color, map) => new T.MeshBasicMaterial({ color, map: map ?? null, vertexColors: true, toneMapped: false }), floor = (map, roughness, color = '#ffffff') => new T.MeshStandardMaterial({ map, color, roughness, vertexColors: true, envMapIntensity: 1.15 });
const clear = (map, color, opacity) => new T.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide });
const both = m => Object.assign(m, { side: T.DoubleSide });
export const F = {
  white: paint('#f1efe9'), floor: floor(terrazzo, .34, '#dcdbd6'), timber: paint('#ffffff', timber), vault: both(paint('#ffffff', plaster)), silver: both(paint('#fbfcfc')), clay: both(paint('#ffffff', clay)), moss: both(paint('#ffffff', moss)),
  bronze: std('#4a4038', { roughness: .42, metalness: .6 }), bark: std('#6f6052', { roughness: .95 }), rock: std('#8d928f', { roughness: .9 }), seat: std('#a86f43', { roughness: .6 }), black: std('#1d1f20', { roughness: .5 }),
  light: new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), warm: new T.MeshBasicMaterial({ color: '#ffcf95', toneMapped: false }), gap: new T.MeshBasicMaterial({ color: '#45413b', toneMapped: false }), night: new T.MeshBasicMaterial({ color: '#25140f', toneMapped: false }),
  glass: clear(sheen, '#ffffff', .55), sun: clear(sunlight, '#fff0c4', .62), dim: clear(sunlight, '#f4f7ff', .26), water: clear(null, '#143a37', .56),
};
export const SIZE = new Map([[F.floor, [3.25, 3.25]], [F.timber, [1.28, 1.28]], [F.clay, [2.4, 2.4]], [F.glass, [2.6, 5.4]], [F.sun, [4.8, 5.2]], [F.dim, [4.8, 5.2]]]);
// 느린 기기에서 바닥 반사를 끌 때 쓰는 짝
export const PLAIN = new Map([[F.floor, paint('#ffffff', terrazzo)]]);

/** 마감재를 입힌 면. shade는 [왼쪽, 오른쪽, 아래, 위] 가장자리의 그늘 세기, tone은 전체 밝기. */
export function surface(w, h, mat, shade = [0, 0, 0, 0], tone = 1) {
  const nx = Math.min(40, Math.max(1, Math.ceil(w / 1.2))), ny = Math.min(40, Math.max(1, Math.ceil(h / 1.2))), g = new T.PlaneGeometry(w, h, nx, ny), p = g.attributes.position, uv = g.attributes.uv, size = SIZE.get(mat), col = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + w / 2, v = p.getY(i) + h / 2; if (size) uv.setXY(i, u / size[0], v / size[1]);
    const d = [u, w - u, v, h - v].reduce((k, far, e) => k * (1 - shade[e] * Math.exp(-far / 1.5)), tone); col.push(d, d, d);
  }
  if (mat.vertexColors) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return new T.Mesh(g, mat);
}
/** 흰 기둥이나 보. 면마다 밝기를 달리해 빛의 방향을 보인다. */
export function block(w, h, d) {
  const g = new T.BoxGeometry(w, h, d), n = g.attributes.normal, col = [];
  for (let i = 0; i < n.count; i++) { const k = Math.abs(n.getY(i)) > .5 ? .8 : Math.abs(n.getX(i)) > .5 ? .97 : .88; col.push(k, k, k); }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return new T.Mesh(g, F.white);
}
/** 단면(점들의 [x, y])을 z 방향으로 뽑아낸 면. shade는 점마다의 밝기, tile은 그림 한 장의 길이. */
export function extrude(points, z0, z1, mat, shade = () => 1, tile = 3.25) {
  const pos = [], uv = [], col = [], index = []; let run = 0;
  points.forEach(([x, y], i) => { if (i) run += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]); const k = shade(x, y, i); for (const z of [z0, z1]) { pos.push(x, y, z); uv.push(run / tile, z / tile); col.push(k, k, k); } if (i) { const a = i * 2; index.push(a - 2, a - 1, a, a, a - 1, a + 1); } });
  return mesh(pos, uv, col, index, mat);
}
export function mesh(pos, uv, col, index, mat) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
  return new T.Mesh(g, mat);
}

/** 같은 재료끼리 한 덩어리로 합친다. 그리는 횟수가 재료 수만큼으로 준다. 누를 수 있는 바닥과 계단은 그대로 둔다. */
export function fuse(root) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), sets = new Map(), v = new T.Vector3(), hit = T.Mesh.prototype.raycast;
  root.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material) || Object.keys(m.userData).some(k => k !== 'noShadow')) return;
    const key = m.material.uuid + (m.raycast === hit); if (!sets.has(key)) sets.set(key, []); sets.get(key).push(m);
  });
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const { material: mat, raycast } = list[0], out = { position: [], normal: [], uv: [], color: [] }, index = [], turn = new T.Matrix4(); let base = 0;
    for (const m of list) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal; turn.multiplyMatrices(back, m.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(turn); out.position.push(v.x, v.y, v.z);
        if (!mat.isMeshBasicMaterial) { v.fromBufferAttribute(n, i).transformDirection(turn); out.normal.push(v.x, v.y, v.z); }
        if (mat.map) out.uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
        if (mat.vertexColors) out.color.push(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i));
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) index.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) index.push(base + i);
      base += p.count; g.dispose(); m.removeFromParent();
    }
    const g = new T.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (out[name].length) g.setAttribute(name, new T.Float32BufferAttribute(out[name], size));
    g.setIndex(index); const one = new T.Mesh(g, mat); if (raycast !== hit) one.raycast = raycast; root.add(one);
  }
  return root;
}
