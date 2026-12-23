// 걸어 다니는 전시장. 안내실에서 시작해 넓은 전시실로 나가고, 곡선 계단으로 2층에 오른다. 배치와 길은 rooms.js가 정한다.
import * as T from '/vendor/three.js';
import { BUILD, face, glow, loadImage, M, matTexture, plinth, put, show, slab, std, still } from '/stage.js';
import { DOOR, GUIDE, HALF, hallOf, LANE, layout, UP, zones } from '/rooms.js';
import { CARPET, IRON, RISER, skylight, staircase, STONE, WOOD } from '/stairs.js';
import { $, $$, by, esc, file, filmSrc } from '/app.js';

const H = 12, LOW = 3.9, EYE = 1.62;
const flat = (color, o = {}) => new T.MeshBasicMaterial({ color, toneMapped: false, ...o });
const PAINT = { side: flat('#e4d6bd'), end: flat('#eadfca'), top: flat('#f3ecdf'), lamp: flat('#fffdf6'), base: flat('#c8b797'), trim: flat('#d8c7a8'), pale: flat('#f0e7d6'), green: flat('#0f7d5c'), greenSide: flat('#0b6a4e'), deep: flat('#084b37') };
const ROPE = std('#b3202a', { roughness: .75 }), METALS = ['#f3b61f', '#c6ced3', '#c9803f'].map(c => std(c, { roughness: .34, metalness: .45 }));
const shared = new Set([...Object.values(M), ...Object.values(PAINT), ROPE, ...METALS, STONE, WOOD, IRON, CARPET, RISER]);
const ease = (a, b, k) => a + (b - a) * k;
const near = a => Math.atan2(Math.sin(a), Math.cos(a));

function words(lines, w, h, color, back) {
  const c = document.createElement('canvas'), k = 220; c.width = w * k; c.height = h * k;
  const x = c.getContext('2d'); if (back) { x.fillStyle = back; x.fillRect(0, 0, c.width, c.height); }
  x.fillStyle = color; x.textBaseline = 'middle'; x.textAlign = 'center';
  for (const [text, font, size, y] of lines) {
    let s = size * k; const set = () => { x.font = `${font.weight} ${s}px "${font.name}", sans-serif`; };
    set(); const over = x.measureText(text).width / (c.width * .92); if (over > 1) { s /= Math.min(over, 1.7); set(); }
    x.fillText(text, c.width / 2, y * c.height, c.width * .94);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.Mesh(new T.PlaneGeometry(w, h), flat('#ffffff', { map: t, transparent: !back, depthWrite: !!back }));
}
const BIG = { name: 'Gasoek One', weight: 400 }, BODY = { name: 'Wanted Sans Variable', weight: 700 }, THIN = { name: 'Wanted Sans Variable', weight: 500 };

// 양면 간판
function sign(text, w, h, paint = PAINT.deep, color = '#ffffff') {
  const g = new T.Group(); put(g, new T.Mesh(new T.BoxGeometry(w, h, .08), paint));
  for (const r of [0, Math.PI]) put(g, words([[text, BIG, h * .62, .54]], w, h, color), 0, 0, r ? -.045 : .045, 0, r);
  for (const s of [-1, 1]) put(g, new T.Mesh(new T.BoxGeometry(.03, 6, .03), M.steel), s * w * .4, h / 2 + 3, 0);
  return g;
}
// 안내판. 단위는 미터이고, 아래로 갈수록 y가 커진다.
function panel(w, h, draw) {
  const c = document.createElement('canvas'), k = 300; c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.textBaseline = 'middle';
  draw(x, (text, px, y, size, font = THIN, color = '#101614', align = 'left', max = 99) => {
    x.fillStyle = color; x.textAlign = align; const set = s => { x.font = `${font.weight} ${s}px "${font.name}", sans-serif`; }; set(size);
    const over = x.measureText(text).width / max; if (over > 1) set(size / over); x.fillText(text, px, y);
  });
  const t = new T.CanvasTexture(c), g = new T.Group(); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  put(g, slab(w + .08, h + .08, .1, .012, M.foam, .008)); put(g, new T.Mesh(new T.PlaneGeometry(w, h), flat('#ffffff', { map: t })), 0, 0, .056);
  return g;
}
const HOW = [['걷기', '바닥을 누르면 그 자리로 걸어갑니다.', 'PC에서는 방향키로도 걸을 수 있습니다.'], ['둘러보기', '화면을 끌면 고개를 돌립니다.'], ['작품 보기', '작품을 누르면 그 앞으로 갑니다.', '한 번 더 누르면 작품 페이지가 열립니다.'], ['2층 가기', '계단을 누르면 올라가고 내려갑니다.'], ['바로 가기', '왼쪽 위 메뉴에서 구역이나 학과를 고릅니다.']];
const howTo = () => panel(3.4, 2.9, (x, t) => {
  t('전시 보는 방법', .22, .36, .27, BIG); let y = .8;
  for (const [name, ...lines] of HOW) { t(name, .22, y, .155, BODY, '#0b6a4e'); lines.forEach((l, i) => t(l, 1.08, y + i * .2, .125)); y += lines.length * .2 + .165; }
});
const floorMap = map => panel(3.4, 2.9, (x, t) => {
  t('전시장 안내', .22, .36, .27, BIG);
  const X = .22, W = 2.96, T0 = .62, Y = .98, D = 1.26, side = .72;
  const cell = (z, x0, y0, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(x0 + .015, y0 + .015, w - .03, h - .03); t(z.name, x0 + w / 2, y0 + h / 2, Math.min(.135, h * .6), BODY, '#101614', 'center', w - .1); };
  x.fillStyle = '#c8b797'; x.fillRect(X + .5, T0, W - 1, .32); t('2층', X + W / 2, T0 + .16, .135, BODY, '#101614', 'center');
  x.fillStyle = '#0f7d5c'; x.fillRect(X, Y, W, D);
  for (const s of [-1, 1]) {
    const list = map.zones.filter(z => z.side === s), all = list.reduce((k, z) => k + z.size, 0); let y = Y + D - .06;
    for (const z of list) { const h = (D - .12) * z.size / all; y -= h; cell(z, s < 0 ? X + .05 : X + W - side - .05, y, side, h); }
  }
  const cx = X + W / 2, cy = Y + .42; x.fillStyle = '#ffd21e'; x.beginPath(); x.arc(cx, cy, .33, 0, 7); x.fill(); t('명예의', cx, cy - .08, .13, BODY, '#101614', 'center'); t('전당', cx, cy + .08, .13, BODY, '#101614', 'center');
  x.strokeStyle = '#ffffff'; x.lineWidth = .1; for (const s of [0, 1]) { x.beginPath(); x.arc(cx, cy, .43, s ? Math.PI * .8 : -Math.PI * .22, s ? Math.PI * 1.22 : Math.PI * .2); x.stroke(); }
  t('계단', cx - .47, cy + .42, .11, BODY, '#ffffff', 'center'); t('계단', cx + .47, cy + .42, .11, BODY, '#ffffff', 'center');
  x.fillStyle = '#101614'; x.fillRect(cx - .62, Y + D, 1.24, .36); t('안내실 (지금 여기)', cx, Y + D + .18, .125, BODY, '#ffffff', 'center');
});

// 등수 문양: 물결 테두리 메달에 월계수와 등수를 새기고 리본을 단다.
function emblem(rank) {
  const g = new T.Group(), metal = METALS[rank - 1], s = new T.Shape(), R = .6;
  for (let i = 0; i <= 168; i++) { const a = i / 168 * Math.PI * 2, r = R * (1 + .035 * Math.cos(a * 14)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  for (const k of [-1, 1]) put(g, slab(.26, .75, .03, .01, ROPE, .005), k * .2, -.72, -.03, 0, 0, k * .24);
  const body = new T.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 3 }); body.translate(0, 0, -.035); g.add(new T.Mesh(body, metal));
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), dark = ['#5c3c00', '#36444c', '#4f2509'][rank - 1]; x.translate(256, 256); x.strokeStyle = x.fillStyle = dark; x.lineWidth = 7;
  x.beginPath(); x.arc(0, 0, 240, 0, 7); x.stroke();
  for (const k of [-1, 1]) for (let i = 0; i < 9; i++) for (const out of [-1, 1]) { const a = Math.PI / 2 + k * (.28 + i * .235); x.save(); x.translate(Math.cos(a) * (184 + out * 13), Math.sin(a) * (184 + out * 13)); x.rotate(a + k * (Math.PI / 2 - out * .5)); x.beginPath(); x.ellipse(0, 0, 25, 9, 0, 0, 7); x.fill(); x.restore(); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '400 200px "Gasoek One", sans-serif'; x.fillText(rank + '등', 0, 12, 310);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  for (const r of [0, Math.PI]) put(g, new T.Mesh(new T.PlaneGeometry(1.06, 1.06), flat('#ffffff', { map: t, transparent: true, depthWrite: false })), 0, 0, r ? -.063 : .063, 0, r);
  return g;
}

// 스탠션: 쇠기둥을 둥글게 세우고 붉은 줄을 늘어뜨린다.
function stanchions(r) {
  const g = new T.Group(), n = 16, post = new T.CylinderGeometry(.032, .032, .95, 14), foot = new T.CylinderGeometry(.16, .18, .04, 24), knob = new T.SphereGeometry(.055, 16, 12), at = (a, y, k = r) => new T.Vector3(Math.cos(a) * k, y, Math.sin(a) * k);
  for (let i = 0; i < n; i++) {
    const a = (i + .5) / n * Math.PI * 2, b = (i + 1.5) / n * Math.PI * 2, p = at(a, 0);
    put(g, new T.Mesh(post, M.steel), p.x, .5, p.z); put(g, new T.Mesh(foot, M.steel), p.x, .02, p.z); put(g, new T.Mesh(knob, M.steel), p.x, 1, p.z);
    put(g, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([at(a, .88), at(a + (b - a) * .25, .7), at((a + b) / 2, .63), at(a + (b - a) * .75, .7), at(b, .88)]), 18, .026, 8), ROPE));
  }
  g.traverse(m => { m.raycast = () => {}; }); // 줄 너머의 작품도 누를 수 있게 한다.
  return g;
}

// 큰 그림은 줄여서 올린다. 휴대폰 메모리를 아낀다.
async function picture(src) {
  const i = await loadImage(src), k = Math.min(1, 1024 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, i.naturalWidth * k); c.height = Math.max(1, i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  return c;
}

export async function createHall(root, works, { start, onLeave }) {
  root.innerHTML = `<canvas tabindex="0" aria-label="3D 전시장. 방향키로 걷고, 엔터 키로 가까운 작품을 봅니다."></canvas>
    <div class="top"><div class="modes" role="group" aria-label="방 나누는 방법"><button type="button" data-m="main">전체 전시</button><button type="button" data-m="dept">학과별로 보기</button></div>
      <label><span class="hide">방 고르기</span><select></select></label><button type="button" class="leave">나가기</button></div>
    <div class="card3" hidden><div class="info" aria-live="polite"></div><div class="walk"><button type="button" class="prev">이전</button><button type="button" class="next">다음</button></div></div>
    <div class="veil" aria-hidden="true"></div>`;
  const canvas = $('canvas', root), card = $('.card3', root), info = $('.info', root), select = $('select', root), veil = $('.veil', root);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true }); renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .05, 140), pm = new T.PMREMGenerator(renderer);
  scene.background = new T.Color('#eadfca'); scene.fog = new T.Fog('#eadfca', 44, 130);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .85;
  const sun = new T.DirectionalLight('#fff5e6', 1.5); sun.position.set(2, 6, 4); scene.add(sun);
  const aniso = renderer.capabilities.getMaxAnisotropy();
  await Promise.all([document.fonts.load('400 40px "Gasoek One"', '신규 작품일반명예의전당시보는방법장안내실123등대업층' + works.map(w => w.maker.dept).join('')), document.fonts.load('700 40px "Wanted Sans Variable"', '비어 있음지금 여기' + HOW.flat().join('') + works.map(w => w.title + w.maker.name + w.maker.dept).join(''))]);

  let mode = 'main', map = null, world = null, units = [], stops = [], medals = [];
  const pos = { x: 0, z: 7.6, on: 0 }, here = () => [pos.x, pos.z, pos.on], place = p => { pos.x = p[0]; pos.z = p[1]; pos.on = p[2] ?? 0; }; let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, fovTo = 58, path = [], goal = null, focus = null, current, banner, area = -1, raf = 0, last = 0, dead = false, tall = false;
  const keys = new Set();

  // --- 방 짓기 ---
  const drop = o => { o.traverse(m => { if (!m.isMesh) return; m.geometry.dispose(); for (const a of [m.material].flat()) if (!shared.has(a)) { a.map?.dispose(); a.dispose(); } }); o.removeFromParent(); };
  const box = (w, h, d, mats, x, y, z) => put(world, new T.Mesh(new T.BoxGeometry(w, h, d), mats), x, y, z);
  // 벽에 붙이는 네모 테두리
  const frame = (w, h, x, y, z) => { for (const s of [-1, 1]) { box(w, .07, .06, PAINT.trim, x, y + s * h / 2, z); box(.07, h, .06, PAINT.trim, x + s * w / 2, y, z); } };
  const plane = (w, h, m, x, y, z, rx = 0, ry = 0) => put(world, new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z, rx, ry);
  const ground = (w, d, z) => { const m = plane(w, d, new T.MeshStandardMaterial({ map: matTexture(aniso, w / 2, d / 2), roughness: .9 }), 0, 0, z, -Math.PI / 2); m.userData.on = 0; return m; };
  function slot(o, parent = world) { const g = put(parent, new T.Group(), o.x, o.on ? UP : 0, o.z, 0, o.ry ?? 0); g.userData.slot = o; return Object.assign(o, { g }); }

  function build() {
    if (world) { for (const u of units) unload(u); drop(world); }
    world = new T.Group(); scene.add(world); map = layout(zones(works, mode)); medals = [];
    const L = map.length, ring = map.ring, P = PAINT;

    // 안내실
    ground(GUIDE.x * 2, GUIDE.z, GUIDE.z / 2); plane(GUIDE.x * 2, GUIDE.z, P.top, 0, LOW, GUIDE.z / 2, Math.PI / 2);
    for (const s of [-1, 1]) { plane(GUIDE.z, LOW, P.greenSide, s * GUIDE.x, LOW / 2, GUIDE.z / 2, 0, -s * Math.PI / 2); plane(.3, GUIDE.z - 2, P.lamp, s * 2.6, LOW - .01, GUIDE.z / 2, Math.PI / 2); }
    plane(GUIDE.x * 2, LOW, P.green, 0, LOW / 2, GUIDE.z, 0, Math.PI); put(world, words([['작업대', BIG, 1.1, .54]], 5, 1.6, '#ffffff'), 0, 2.1, GUIDE.z - .02, 0, Math.PI);
    // 안내실과 전시실 사이 벽
    const wall = [P.deep, P.deep, P.deep, P.deep, P.green, P.end];
    for (const s of [-1, 1]) box(HALF - DOOR / 2, H, .3, wall, s * (HALF + DOOR / 2) / 2, H / 2, 0);
    box(DOOR, H - 3, .3, wall, 0, (H + 3) / 2, 0); put(world, words([['전시실', BIG, .5, .54]], 3, .8, '#ffffff'), 0, 3.44, .16); put(world, words([['안내실', BIG, .6, .54]], 3, .9, '#101614'), 0, 3.6, -.16, 0, Math.PI);
    const guides = [[-1, '전시 보는 방법', howTo()], [1, '전시장 안내', floorMap(map)]].map(([k, name, g]) => {
      const s = slot({ area: 0, guide: name, x: k * 3.62, z: .15, turn: 0, wide: 3.7, center: new T.Vector3(0, 1.95, .1) }); put(s.g, g, 0, 1.95, .08); return s;
    });

    // 전시실
    const U = map.upper, deck = UP - .4, high = H - deck;
    ground(HALF * 2, L, -L / 2); plane(HALF * 2, L, P.top, 0, H, -L / 2, Math.PI / 2); plane(HALF * 2, deck, P.end, 0, deck / 2, -L);
    for (const s of [-1, 1]) {
      plane(L, H, P.side, s * HALF, H / 2, -L / 2, 0, -s * Math.PI / 2); box(.05, .2, L, P.base, s * (HALF - .025), .1, -L / 2);
      for (const x of [15, 21.5, 26.5]) plane(.34, L - 4, P.lamp, s * x, H - .01, -L / 2, Math.PI / 2);
      plane(HALF - U.half, high, P.end, s * (HALF + U.half) / 2, deck + high / 2, -L); // 2층 바깥쪽 벽
      plane(-L - U.back, high, P.side, s * U.half, deck + high / 2, (U.back - L) / 2, 0, -s * Math.PI / 2); plane(.3, -L - U.back - 1, P.lamp, s * 5, H - .01, (U.back - L) / 2, Math.PI / 2);
      // 벽 몰딩: 처마, 기둥, 액자 모양 테두리
      box(.5, .3, L, P.trim, s * (HALF - .25), H - .15, -L / 2); box(.3, .16, L, P.pale, s * (HALF - .15), H - .4, -L / 2);
      box(HALF - U.half, .3, .5, P.trim, s * (HALF + U.half) / 2, H - .15, -L + .25); box(HALF - U.half, .16, .3, P.pale, s * (HALF + U.half) / 2, H - .4, -L + .15);
      const wide = (HALF - U.half) / 3; for (let i = 0; i < 3; i++) for (const [y, h] of [[1.9, 2.8], [(H + 3.3) / 2, H - 4.9]]) frame(wide - .9, h, s * (U.half + wide * (i + .5)), y, -L + .04);
      for (let i = 0; i <= 3; i++) box(.42, H, .16, P.pale, s * (U.half + wide * i + (i ? i === 3 ? -.25 : 0 : .25)), H / 2, -L + .08);
      box(HALF - 9, .22, .12, P.trim, s * (HALF + 9) / 2, 3.75, -L + .06);
    }
    box(HALF * 2, .2, .05, P.base, 0, .1, -L + .03);
    for (let i = 0; i < 6; i++) frame(U.half / 3 - 1, H - UP - 1.8, U.half / 3 * (i - 2.5), (H + UP) / 2, U.back + .04); // 2층 벽 몰딩
    plane(U.half * 2, -L - U.back, P.top, 0, H, (U.back - L) / 2, Math.PI / 2); plane(U.half * 2, high, P.end, 0, deck + high / 2, U.back); box(U.half * 2, .3, .5, P.trim, 0, H - .15, U.back + .25); box(U.half * 2, .2, .05, P.base, 0, UP + .1, U.back + .03);
    for (const z of map.zones) {
      const ink = '#101614';
      put(world, words([[z.name, BIG, .9, .54]], z.size, 1.3, ink), z.side * (HALF - .02), 4.9, z.mid, 0, -z.side * Math.PI / 2);
    }

    // 명예의 전당: 스탠션 안에 1등, 2등, 3등 자리. 양쪽 계단이 감싼다.
    const disc = put(world, new T.Mesh(new T.CylinderGeometry(ring.r + .3, ring.r + .3, .02, 72), P.deep), 0, .005, ring.z); disc.userData.on = 0;
    put(world, stanchions(ring.r), 0, 0, ring.z); put(world, staircase(map, aniso)); put(world, glow('#2b2416', 19, 17, .28), 0, .012, ring.z, -Math.PI / 2);
    put(world, skylight(7.6, 5.6), 0, H - .03, ring.z + 1.2);
    banner = put(world, sign('명예의 전당', 4.8, .85), 0, 6.1, ring.z - 1.3);
    const podium = hallOf(works).map((w, i) => {
      const x = [0, -2.35, 2.35][i], high = [1.35, .9, .5][i], s = slot({ w, area: 1, rank: i + 1, high, x, z: ring.z, turn: 0, wide: 2.6, center: new T.Vector3(0, high + 1.1, 0) });
      const m = put(s.g, emblem(i + 1), 0, high + 2.55, -1.15); m.userData.y = m.position.y; medals.push(m); return s;
    });

    units = [{ name: '명예의 전당', x: 0, z: ring.z, slots: podium, loaded: null }];
    for (const [i, zone] of map.zones.entries()) for (const b of zone.bays) units.push({ x: b.x, z: b.z, loaded: null, slots: b.seats.map(({ w, x, z, ry, turn, on }) => {
      const stand = w.kind === 'web' || w.kind === 'app', film = w.kind === 'film', a = film ? 16 / 9 : Math.min(2.4, Math.max(.45, w.ratio)), h = film ? 2.05 : Math.min(2.45, 3.3 / a);
      return slot({ w, area: i + 2, on, x, z, ry, stand, turn: stand ? turn : 0, film, h, wd: h * a, wide: stand ? (w.kind === 'web' ? 2.3 : 1.9) : h * a + .5, center: new T.Vector3(0, stand ? 1.55 : 1.92, stand ? 1.35 : .1) });
    }) });
    for (const u of units) for (const s of u.slots) s.unit = u;
    stops = [...guides, ...units.flatMap(u => u.slots.filter(s => s.w))];
    select.innerHTML = ['안내실', '명예의 전당', ...map.zones.map(z => `${z.name} (${z.works.length})`), '2층'].map((n, i) => `<option value="${i}">${esc(n)}</option>`).join('');
    for (const b of $$('.modes button', root)) b.setAttribute('aria-pressed', b.dataset.m === mode);
    area = -1; focus = null; label(null);
  }

  async function load(r) {
    if (r.loaded) return; const token = r.loaded = {};
    for (const s of r.slots) dress(s, r, token);
  }
  async function dress(s, r, token) {
    const { w, g, rank } = s;
    if (rank) put(g, plinth(2.3, s.high, 1.8, !w)); else put(g, glow('#ffffff', 5.4, 4.6, .85), 0, 1.9, .02);
    if (s.stand) { put(g, glow('#04261b', 4.2, 3.4, .5), 0, .016, 1.35, -Math.PI / 2); put(g, plinth(2.3, .8, 1.7), 0, 0, 1.35); }
    if (!w) return put(g, words([['비어 있음', BODY, .17, .5]], 1.4, .34, '#101614'), 0, s.high / 2, .915);
    const plate = (y, z) => put(g, words([[w.title, BODY, .15, .33], [`${w.maker.name}, ${w.maker.dept}`, THIN, .092, .74]], 1.9, .44, '#101614', '#ffffff'), 0, y, z);
    let screen;
    if (rank) {
      const o = BUILD[w.kind](w.ratio); o.g.scale.setScalar(w.kind === 'app' ? .74 : .62); put(g, o.g, 0, s.high, w.kind === 'design' ? .1 : 0); screen = o.screen; plate(s.high / 2, .916);
    } else if (s.stand) {
      const o = BUILD[w.kind](w.ratio), k = w.kind === 'web' ? .62 : .72; o.g.scale.setScalar(k); put(g, o.g, 0, .8, 1.35, 0, s.turn); screen = o.screen; plate(.42, 2.216);
    } else {
      const { film, h, wd } = s, y = 2.04;
      put(g, glow('#04261b', wd * 1.5, h * 1.5, .34), .1, y - .16, .03);
      put(g, slab(wd + (film ? .16 : .1), h + (film ? .16 : .1), .1, .012, film ? M.dark : M.foam, .008), 0, y, .06);
      screen = put(g, face(wd, h, .005), 0, y, .118); plate(y - h / 2 - .38, .03);
    }
    s.screen = screen; wake();
    try { const img = await picture(file(w.cover)); if (r.loaded === token) { show(screen, img, img.width / img.height); wake(); if (focus === s) play(s); } } catch {}
  }
  function unload(r) {
    if (!r.loaded) return; r.loaded = null;
    for (const s of r.slots) { stop(s); for (const c of [...s.g.children]) if (!medals.includes(c)) drop(c); s.screen = null; }
  }

  // --- 영상은 앞에 섰을 때만 소리 없이 튼다 ---
  function play(s) {
    const src = s.w && filmSrc(s.w); if (!src || still.matches || s.video || !s.screen) return;
    const el = s.video = Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true });
    el.addEventListener('playing', () => { if (s.video === el && s.screen) { show(s.screen, el, el.videoWidth / el.videoHeight); wake(); } }, { once: true });
    el.play().catch(() => {});
  }
  function stop(s) { s.video?.pause(); s.video?.removeAttribute('src'); s.video = null; }

  // --- 걷기 ---
  function standAt(s) {
    const hf = Math.atan(Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * cam.aspect), a = (s.g.rotation.y) + s.turn;
    const d = s.rank ? map.ring.r + .4 : Math.min(s.stand ? 5.6 : 7.2, Math.max(3.3, s.wide / 2 / Math.tan(hf) / .84));
    s.g.updateMatrixWorld(); const c = s.g.localToWorld(s.center.clone()), [x, z, on] = map.settle(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, s.on ?? 0);
    return { x, z, on, yaw: Math.atan2(x - c.x, z - c.z), pitch: Math.atan2(c.y - (tall ? s.rank ? .75 : .35 : .12) - EYE - map.height(x, z, on), Math.hypot(x - c.x, z - c.z)), fov: s.rank ? tall ? 64 : 54 : null };
  }
  function visit(s, jump) {
    if (s.unit) load(s.unit); if (focus && focus !== s) stop(focus); focus = s;
    const t = standAt(s); go([t.x, t.z, t.on], t, jump); label(s); play(s); save();
  }
  const wideFov = () => tall ? 70 : 58;
  function go(to, face, jump) {
    path = map.route(pos.on === 2 ? here() : map.settle(...here()), to); goal = face ?? null; fovTo = face?.fov ?? wideFov();
    let far = 0, p = [pos.x, pos.z]; for (const q of path) { far += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    if (still.matches || jump) arrive(to);
    else if (far > 60) { veil.classList.add('on'); setTimeout(() => { if (dead) return; const f = path.at(-1); if (f) arrive(f); veil.classList.remove('on'); }, 260); }
    wake();
  }
  function arrive(p) { place(p); path = []; if (goal) { yaw = yawTo = goal.yaw; pitch = pitchTo = goal.pitch; goal = null; } cam.fov = fovTo; cam.updateProjectionMatrix(); wake(); }
  function enter(i, jump) {
    if (focus) stop(focus); focus = null; const z = map.zones[i - 2];
    if (i === map.zones.length + 2) go([0, map.upper.front - .45, 1], { yaw: Math.PI, pitch: tall ? -.2 : -.27 }, jump); // 2층 난간 앞에서 내려다본다
    else if (z) go([z.side * LANE, z.mid, 0], { yaw: -z.side * Math.PI / 2, pitch: .06 }, jump);
    else if (i === 1) go([0, map.ring.z + (tall ? 21.2 : 15), 0], { yaw: 0, pitch: tall ? .08 : .18, fov: tall ? 80 : null }, jump);
    else if (tall) return visit(stops[0], jump);
    else go([0, 7.6, 0], { yaw: 0, pitch: 0 }, jump);
    save();
  }
  // 방향키로 걸을 때: 같은 층이 막히면 높이가 이어지는 계단이나 층으로 갈아탄다.
  function move(x, z) { const y = map.height(...here()); for (const on of [pos.on, 2, 0, 1]) if (map.free(x, z, on) && Math.abs(map.height(x, z, on) - y) < .35) return place([x, z, on]); }
  function step(dt) {
    let f = 0, r = 0;
    if (keys.has('ArrowUp') || keys.has('w')) f++; if (keys.has('ArrowDown') || keys.has('s')) f--;
    if (keys.has('ArrowLeft')) yawTo += dt * 1.9; if (keys.has('ArrowRight')) yawTo -= dt * 1.9; if (keys.has('a')) r--; if (keys.has('d')) r++;
    if (f || r) {
      path = []; goal = null; const v = dt * 3.6, dx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * v, dz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * v;
      move(pos.x + dx, pos.z); move(pos.x, pos.z + dz); fovTo = wideFov();
    }
    if (path.length) {
      const [x, z, on] = path[0], dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz); pos.on = on;
      const left = d + path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0), v = dt * Math.min(9, 1.2 + left * 1.7);
      if (d <= v) { place(path.shift()); } else { pos.x += dx / d * v; pos.z += dz / d * v; }
      if (goal) { if (left > 4 && d > 1) yawTo = yaw + near(Math.atan2(-dx, -dz) - yaw); else if (left < 4) { yawTo = yaw + near(goal.yaw - yaw); pitchTo = goal.pitch; } }
    }
    if (!path.length && goal) { yawTo = yaw + near(goal.yaw - yaw); pitchTo = goal.pitch; goal = null; }
    return keys.size || path.length;
  }
  const areaAt = () => {
    if (pos.on === 1) return map.zones.length + 2;
    return pos.z > 0 ? 0 : 2 + map.zones.findIndex(z => Math.abs(pos.x) > LANE - 1 && Math.sign(pos.x) === z.side && pos.z >= z.a && pos.z <= z.b) || 1;
  };
  function look() {
    for (const u of units) { const d = Math.hypot(u.x - pos.x, u.z - pos.z); if (d < 38) load(u); else if (d > 46) unload(u); }
    const i = areaAt(); if (i !== area) { area = i; select.value = i; }
    if (current && !focus) label(null);
  }
  // 아래 메뉴는 작품을 골랐을 때만 보인다.
  function label(s) {
    current = s?.w ? s : null; card.hidden = !current; if (!current) return;
    info.innerHTML = `<b>${esc(s.rank ? `${s.rank}등 ${s.w.title}` : s.w.title)}</b><span>${by(s.w)}</span><a class="btn" href="/w/${s.w.id}">작품 보기</a>`;
  }
  const save = () => { try { sessionStorage.hall = JSON.stringify({ mode, id: focus?.w?.id ?? null, area: focus?.w ? 0 : Math.max(0, area) }); } catch {} };

  function tick(now) {
    raf = 0; if (dead) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016), k = still.matches ? 1 : 1 - Math.exp(-dt * 7); last = now;
    const busy = step(dt); yaw = ease(yaw, yawTo, k); pitch = ease(pitch, pitchTo, k); look();
    if (Math.abs(cam.fov - fovTo) > .02) { cam.fov = ease(cam.fov, fovTo, k); cam.updateProjectionMatrix(); }
    const float = !still.matches && pos.z < 6 && Math.abs(map.ring.z - pos.z) < 32;
    medals.forEach((m, i) => { m.position.y = m.userData.y + (still.matches ? 0 : Math.sin(now / 900 + i * 1.4) * .07); m.rotation.y = still.matches ? 0 : Math.sin(now / 1500 + i) * .22; });
    banner.visible = pos.on !== 1; // 2층에서 내려다볼 때 시야를 가리지 않게
    cam.position.set(pos.x, EYE + map.height(...here()), pos.z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); renderer.render(scene, cam);
    if (busy || float || Math.abs(cam.fov - fovTo) > .02 || Math.abs(yawTo - yaw) + Math.abs(pitchTo - pitch) > .0004 || (focus?.video && !focus.video.paused)) wake();
  }
  const wake = () => { if (!raf && !dead) { if (performance.now() - last > 200) last = performance.now(); raf = requestAnimationFrame(tick); } };
  function resize() {
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
    tall = w < h; cam.fov = fovTo = wideFov(); cam.aspect = w / h; cam.updateProjectionMatrix(); if (focus && !path.length) { const t = standAt(focus); go([t.x, t.z, t.on], t, true); } wake();
  }

  // --- 누르기, 끌기, 방향키 ---
  const hit = e => {
    const b = canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    const h = ray.intersectObject(world, true)[0]; if (!h) return {};
    let o = h.object; while (o && !o.userData.slot) o = o.parent; const s = o?.userData.slot;
    return { slot: s && (s.w || s.guide) ? s : null, floor: h.object.userData.on != null ? [h.point.x, h.point.z, h.object.userData.on] : null, stair: h.object.userData.stair ? Math.sign(h.point.x) : 0 };
  };
  let drag = null;
  canvas.onpointerdown = e => { if (e.button) return; canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, moved: false }; };
  canvas.onpointermove = e => {
    if (!drag) { if (e.pointerType === 'mouse') { const h = hit(e); canvas.style.cursor = h.slot || h.floor || h.stair ? 'pointer' : 'grab'; } return; }
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.moved = true;
    if (drag.moved) { goal = null; const k = tall ? .0052 : .0034; yawTo = drag.yaw + (e.clientX - drag.x) * k; pitchTo = Math.min(.6, Math.max(-.6, drag.pitch + (e.clientY - drag.y) * k)); wake(); }
  };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onpointerup = e => {
    const d = drag; drag = null; if (!d || d.moved) return; const h = hit(e);
    if (h.slot) { if (h.slot === focus && !path.length) { if (h.slot.w) location.href = `/w/${h.slot.w.id}`; } else visit(h.slot); }
    else if (focus && !h.floor && !h.stair) { stop(focus); focus = null; wake(); } // 벽을 누르면 메뉴만 닫는다
    else if (h.floor) { if (focus) stop(focus); focus = null; go(map.settle(...h.floor)); }
    // 계단을 누르면 반대쪽 층으로 간다. 2층에 오르면 난간 앞에서 전시실을 내려다본다.
    else if (h.stair) { if (focus) stop(focus); focus = null; enter(pos.on === 1 ? 1 : map.zones.length + 2); }
  };
  const MOVE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'];
  const down = e => {
    if (e.key === 'Escape') { e.preventDefault(); return onLeave(); }
    if (e.key === 'Enter' && !e.target.matches('select, button, a')) {
      if (focus?.w) { location.href = `/w/${focus.w.id}`; return; }
      const far = s => Math.hypot(s.x - pos.x, s.z - pos.z), s = stops.filter(s => s.w && (s.on ?? 0) === (pos.on === 1 ? 1 : 0)).sort((a, b) => far(a) - far(b))[0]; if (s) visit(s); return;
    }
    if (e.target.matches('select, button') && !/^[wasd]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!MOVE.includes(e.key)) return; e.preventDefault(); keys.add(e.key); if (focus) { stop(focus); focus = null; } wake();
  };
  const upKey = e => { keys.delete(e.key); }, blur = () => keys.clear();
  addEventListener('keydown', down); addEventListener('keyup', upKey); addEventListener('blur', blur);
  const hop = n => { const list = stops.filter(s => s.w); visit(list.at((list.indexOf(current) + n) % list.length)); };
  $('.next', root).onclick = () => hop(1); $('.prev', root).onclick = () => hop(-1); $('.leave', root).onclick = onLeave;
  select.onchange = () => enter(+select.value);
  const setMode = m => { mode = m; build(); };
  $('.modes', root).onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.m === mode) return; veil.classList.add('on'); setTimeout(() => { if (dead) return; setMode(b.dataset.m); enter(0, true); veil.classList.remove('on'); }, still.matches ? 0 : 260); };

  const ro = new ResizeObserver(resize); ro.observe(root);
  setMode(start?.mode === 'dept' ? 'dept' : 'main'); resize();
  const back = start?.id && stops.find(s => s.w?.id === start.id);
  if (back) visit(back, true); else enter(start?.area < map.zones.length + 3 ? start.area : 0, true);
  canvas.focus({ preventScroll: true });
  return { destroy() { dead = true; ro.disconnect(); removeEventListener('keydown', down); removeEventListener('keyup', upKey); removeEventListener('blur', blur); for (const u of units) unload(u); drop(world); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); root.innerHTML = ''; } };
}
