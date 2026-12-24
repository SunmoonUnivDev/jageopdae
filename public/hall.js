// 걸어 다니는 전시관. 안내실에서 시작해 정원 둘레의 전시실을 돌고, 정원 건너 명예의 전당에 닿는다. 배치와 길은 rooms.js, 건물은 building.js가 맡는다.
import * as T from '/vendor/three.js';
import { BUILD, face, glow, loadImage, M, plinth, put, shapeOf, show, slab, std, still } from '/stage.js';
import { arch, fame, garden, glazing, RISE, sky, SPRING, vault } from '/building.js';
import { block, F, fuse, PLAIN, surface } from '/finish.js';
import { BAY, DOOR, frame, GUIDE, HALF, hallOf, HANG, layout, LOW, pacer, PATH, PODIUM, RANK, SEAT, STAGE, STAND, YARD, zones } from '/rooms.js';
import { $, $$, by, esc, file, filmSrc } from '/app.js';

const EYE = 1.62, JUMP = 6, FALL = 12.8; // 눈높이(m), 뛰어오르는 속도(m/s), 떨어지는 가속도. 1.4m까지 뛴다
const flat = (color, o = {}) => new T.MeshBasicMaterial({ color, toneMapped: false, ...o });
const ROPE = std('#b3202a', { roughness: .75 }), METALS = ['#f3b61f', '#c6ced3', '#c9803f'].map(c => std(c, { roughness: .34, metalness: .45 }));
const shared = new Set([...Object.values(M), ...Object.values(F), ...PLAIN.values(), ROPE, ...METALS]);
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
const HOW = [['걷기', '바닥을 누르면 그 자리로 걸어갑니다.', 'PC는 W A S D로 걷고 Shift 달리기, Space 점프.'], ['둘러보기', 'PC는 화면을 누른 뒤 마우스를 움직입니다.', '휴대폰은 화면을 끌면 고개를 돌립니다.'], ['작품 보기', '작품을 누르면 그 앞으로 갑니다.', '한 번 더 누르면 작품 페이지가 열립니다.'], ['명예의 전당', '정원의 다리를 건너 곧장 걸어가면 나옵니다.'], ['바로 가기', '왼쪽 위 메뉴에서 구역이나 학과를 고릅니다.']];
const howTo = () => panel(3.4, 2.9, (x, t) => {
  t('전시 보는 방법', .22, .36, .27, BIG); let y = .8;
  for (const [name, ...lines] of HOW) { t(name, .22, y, .155, BODY, '#0b6a4e'); lines.forEach((l, i) => t(l, 1.16, y + i * .2, .125, THIN, '#101614', 'left', 2.1)); y += lines.length * .2 + .115; }
});
const floorMap = map => panel(3.4, 2.9, (x, t) => {
  t('전시관 안내', .22, .36, .27, BIG);
  const X = .32, W = 2.76, Y = 1.02, D = 1.36, side = .8, cx = X + W / 2, rect = (c, ...r) => { x.fillStyle = c; x.fillRect(...r); }, oval = (c, px, y, a, b) => { x.fillStyle = c; x.beginPath(); x.ellipse(px, y, a, b, 0, 0, 7); x.fill(); };
  oval('#6b3324', cx, .78, .78, .25); rect('#6b3324', cx - .14, .9, .28, .2); t('명예의 전당', cx, .78, .15, BODY, '#ffffff', 'center');
  rect('#dcdad3', X, Y, W, D); rect('#8fb3ad', X + side + .06, Y + .2, W - side * 2 - .12, D - .4);
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) oval('#f3b61f', cx + s * (.3 + k % 2 * .05), Y + .4 + k * .27, .15, .13);
  rect('#f4f2ec', cx - .07, Y + .16, .14, D - .32); rect('#f4f2ec', cx - .19, Y + D / 2 - .1, .38, .2); t('정원', cx, Y + D / 2, .125, BODY, '#101614', 'center');
  for (const s of [-1, 1]) {
    const list = map.zones.filter(z => z.side === s), all = list.reduce((k, z) => k + z.size, 0); let y = Y + D - .04;
    for (const z of list) { const h = (D - .08) * z.size / all, x0 = s < 0 ? X + .04 : X + W - side - .04; y -= h; rect('#ffffff', x0 + .012, y + .012, side - .024, h - .024); t(z.name, x0 + side / 2, y + h / 2, Math.min(.135, h * .6), BODY, '#101614', 'center', side - .1); }
  }
  rect('#8a5836', cx - .66, Y + D, 1.32, .32); t('안내실 (지금 여기)', cx, Y + D + .165, .125, BODY, '#ffffff', 'center');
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

// 큰 그림은 줄여서 올린다. 멀리서는 작은 그림을 쓰고, 앞에 서면 또렷한 그림으로 바꾼다.
async function picture(src, max) {
  const i = await loadImage(src), k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, i.naturalWidth * k); c.height = Math.max(1, i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  return c;
}

export async function createHall(root, works, { start, onLeave }) {
  root.innerHTML = `<canvas tabindex="0" aria-label="3D 전시관. 마우스로 둘러보고, W A S D나 방향키로 걷고, Shift로 달리고, Space로 뛰고, 엔터 키로 가까운 작품을 봅니다."></canvas>
    <div class="top"><div class="modes" role="group" aria-label="방 나누는 방법"><button type="button" data-m="main">전체 전시</button><button type="button" data-m="dept">학과별로 보기</button></div>
      <label><span class="hide">방 고르기</span><select></select></label><button type="button" class="leave">나가기</button></div>
    <div class="card3" hidden><div class="info" aria-live="polite"></div><div class="walk"><button type="button" class="prev">이전</button><button type="button" class="next">다음</button></div></div>
    <p class="hint3"></p><div class="sight" aria-hidden="true"></div><div class="veil" aria-hidden="true"></div>`;
  const canvas = $('canvas', root), card = $('.card3', root), info = $('.info', root), select = $('select', root), veil = $('.veil', root), hint = $('.hint3', root);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .1, 400), pm = new T.PMREMGenerator(renderer);
  scene.background = new T.Color('#e6eef0'); scene.fog = new T.Fog('#e6eef0', 70, 260); const dome = sky(); scene.add(dome);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .85;
  const sun = new T.DirectionalLight('#fff5e6', 1.5); sun.position.set(2, 6, 4); scene.add(sun);
  await Promise.all([document.fonts.load('400 40px "Gasoek One"', '신규 작품일반명예의전당시보는방법장안내실123등대업관' + works.map(w => w.maker.dept).join('')), document.fonts.load('700 40px "Wanted Sans Variable"', '비어 있음지금 여기' + HOW.flat().join('') + works.map(w => w.title + w.maker.name + w.maker.dept).join(''))]);

  let mode = 'main', map = null, world = null, units = [], stops = [], medals = [], mirror = null, thin = null;
  const pos = { x: 0, z: 7.6 }, here = () => [pos.x, pos.z], place = p => { pos.x = p[0]; pos.z = p[1]; }; let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, fovTo = 58, path = [], goal = null, focus = null, current, floors = [], area = -1, raf = 0, last = 0, dead = false, tall = false;
  const keys = new Set(); let lift = 0, rise = 0, air = false, dip = 0; // 발 높이(m), 위로 가는 속도(m/s), 공중인지, 턱을 디딜 때 눈높이가 부드럽게 따라오는 차이

  // --- 방 짓기 ---
  const drop = o => { o.traverse(m => { if (!m.isMesh) return; m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); for (const a of [m.material].flat()) if (!shared.has(a) && !a.userData.shared) { a.map?.dispose(); a.dispose(); } }); o.removeFromParent(); };
  let shell = null; // 움직이지 않는 건물. 다 지은 뒤 재료별로 합친다.
  const box = (w, h, d, mat, x, y, z) => put(shell, new T.Mesh(new T.BoxGeometry(w, h, d), mat), x, y, z);
  const face3 = (w, h, mat, x, y, z, ry = 0, shade, tone) => put(shell, surface(w, h, mat, shade, tone), x, y, z, 0, ry);
  const ground = (w, d, x, z, shade, tone) => { const m = put(shell, surface(w, d, F.floor, shade, tone), x, 0, z, -Math.PI / 2); m.userData.floor = true; return m; };
  // 흰 벽. 바닥과 만나는 곳에 그림자 틈을 둔다. ry는 벽이 보는 방향.
  function wall(w, x, z, ry, high, ends = [.14, .14]) {
    const dx = Math.sin(ry), dz = Math.cos(ry), across = Math.abs(dx) > .5;
    face3(w, high, F.white, x, high / 2, z, ry, [...ends, .1, .06]); box(across ? .012 : w, .08, across ? w : .012, F.gap, x + dx * .006, .04, z + dz * .006);
  }
  function bench(x, z) {
    const g = put(shell, new T.Group(), x, 0, z); put(g, new T.Mesh(new T.RoundedBoxGeometry(SEAT.w, .09, SEAT.d, 2, .02), F.seat), 0, SEAT.h - .045, 0); for (const k of [-.85, .85]) put(g, new T.Mesh(new T.BoxGeometry(.42, .4, .06), F.bronze), 0, .2, k);
    put(g, glow('#1d1a14', 1.5, 3.3, .42), 0, .013, 0, -Math.PI / 2);
  }
  function slot(o, parent = world) { const g = put(parent, new T.Group(), o.x, o.y ?? 0, o.z, 0, o.ry ?? 0); g.userData.slot = o; return Object.assign(o, { g }); }

  function build() {
    if (world) { for (const u of units) unload(u); drop(world); }
    world = new T.Group(); scene.add(world); shell = put(world, new T.Group()); map = layout(zones(works, mode), hallOf(works), shapeOf); medals = [];
    const L = map.length, half = Math.PI / 2, G = GUIDE, top = SPRING + RISE, yard = map.yard;

    // 안내실: 낮고 아늑한 나무 방. 문 너머로 정원과 명예의 전당이 한 줄로 보인다.
    floors = [ground(G.x * 2, G.z, 0, G.z / 2, [.4, .4, .4, .1], .74)]; put(shell, surface(G.x * 2, G.z, F.timber, [.3, .3, .3, .1], .62), 0, LOW, G.z / 2, half);
    for (const s of [-1, 1]) { face3(G.z, LOW, F.timber, s * G.x, LOW / 2, G.z / 2, -s * half, [.2, .2, .4, 0], .98); box(.03, .05, G.z, F.gap, s * (G.x - .015), .025, G.z / 2); box(.12, .02, G.z - .6, F.warm, s * (G.x - .3), LOW - .01, G.z / 2); put(shell, glow('#ffd9a0', 6, 2.6, .34), s * (G.x - .02), LOW - .7, G.z / 2, 0, -s * half); }
    face3(G.x * 2, LOW, F.timber, 0, LOW / 2, G.z, Math.PI, [.3, .3, .4, 0], .9); put(world, words([['작업대', BIG, 1.1, .54]], 5, 1.6, '#fff4e2'), 0, 1.9, G.z - .02, 0, Math.PI);
    const wing = G.x - DOOR / 2, long = HALF - DOOR / 2, open = 3;
    for (const s of [-1, 1]) { face3(wing, LOW, F.timber, s * (DOOR / 2 + wing / 2), LOW / 2, .15, 0, [.15, .15, .4, 0], 1.02); wall(long, s * (DOOR + long) / 2, -.15, Math.PI, top, s > 0 ? [.14, 0] : [0, .14]); box(.09, open, .4, F.bronze, s * (DOOR / 2 - .045), open / 2, 0); }
    face3(DOOR, LOW - open, F.timber, 0, (LOW + open) / 2, .15, 0); face3(DOOR, top - open, F.white, 0, (top + open) / 2, -.15, Math.PI, [0, 0, 0, .06]); box(DOOR, .09, .4, F.bronze, 0, open - .045, 0);
    put(world, words([['안내실', BIG, .6, .54]], 3, .9, '#101614'), 0, 3.7, -.17, 0, Math.PI);
    const guides = [[-1, '전시 보는 방법', howTo()], [1, '전시관 안내', floorMap(map)]].map(([k, name, g]) => {
      const s = slot({ area: 0, guide: name, x: k * 3.62, z: .15, turn: 0, wide: 3.7, center: new T.Vector3(0, 1.8, .1) }); put(s.g, g, 0, 1.8, .08); return s;
    });

    // 전시실: 아치 천장 일곱 줄. 가운데 세 줄은 정원 위에서 끊긴다.
    const REAR = L + yard.back, side = HALF - YARD;
    for (let k = -3; k <= 3; k++) if (Math.abs(k) > 1) put(shell, vault(k * BAY, 0, -L), k * BAY); else { put(shell, vault(k * BAY, 0, yard.front), k * BAY); put(shell, vault(k * BAY, yard.back, -L), k * BAY); for (const z of [yard.front, yard.back]) put(shell, arch(k * BAY, z)); }
    const beam = (x, z0, z1, w = .5) => put(shell, block(w, .42, z0 - z1), x, SPRING - .06, (z0 + z1) / 2);
    for (const s of [-1, 1]) { beam(s * BAY * 2.5, 0, -L); beam(s * YARD, 0, -L, .4); for (const [a, b] of [[0, yard.front], [yard.back, -L]]) beam(s * BAY / 2, a, b); }
    floors.push(ground(YARD * 2, -yard.front, 0, yard.front / 2, [0, 0, .1, .25]), ground(YARD * 2, REAR, 0, yard.back - REAR / 2, [0, 0, .25, .1]), ground(PATH * 2, yard.front - yard.back, 0, (yard.front + yard.back) / 2, [0, 0, 0, 0], 1.06));
    for (const s of [-1, 1]) {
      const m = ground(side, L, s * (YARD + side / 2), -L / 2, s > 0 ? [0, .3, .25, .25] : [.3, 0, .25, .25]); floors.push(m); wall(L, s * HALF, -L / 2, -s * half, SPRING);
      const ray = put(shell, surface(4.8, yard.front - yard.back, s < 0 ? F.sun : F.dim), s * (YARD + 2.4), .012, (yard.front + yard.back) / 2, -half); ray.scale.x = s; ray.raycast = () => {}; // 창으로 드는 햇빛
      for (const [x, z, w, d] of [[s * YARD, (yard.front + yard.back) / 2, .16, yard.front - yard.back], [s * PATH, (yard.front + yard.back) / 2, .05, yard.front - yard.back]]) box(w, .22, d, F.bronze, x, -.1, z);
      const rear = HALF - map.pass.x; wall(rear, s * (HALF + map.pass.x) / 2, -L, 0, top, s > 0 ? [0, .14] : [.14, 0]);
    }
    for (const z of [yard.front, yard.back]) for (const s of [-1, 1]) box(YARD - PATH, .22, .16, F.bronze, s * (YARD + PATH) / 2, -.1, z);
    for (const { x, z } of map.columns) put(shell, block(.5, SPRING, .5), x, SPRING / 2, z);
    for (const { x, z } of map.benches) bench(x, z);
    for (const z of map.zones) {
      const w = Math.min(z.size, z.name.length * .78 + .5); put(world, words([[z.name, BIG, .74, .54]], w, 1.1, '#101614'), z.side * (HALF - .02), 4.45, z.mid, 0, -z.side * half);
      for (const seat of z.bays.flatMap(b => b.seats)) for (const k of [-.7, .7]) put(shell, new T.Mesh(new T.CylinderGeometry(.07, .07, .28, 10), F.black), z.side * (BAY * 2.5 + .1), SPRING - .4, seat.z + k, 0, 0, z.side * .7); // 작품을 비추는 등
    }
    put(shell, glazing(yard)); const park = garden(yard); fuse(park.g); fuse(park.wood); world.add(park.g, park.wood, park.crown); thin = park.thin; mirror = put(world, park.mirror, 0, park.mirror.position.y); for (const m of [...park.wood.children]) { const c = m.clone(); c.raycast = m.raycast; mirror.add(c); }

    finish();

    // 명예의 전당: 흙벽을 두른 타원 방 안의 무대에 1등, 2등, 3등 자리
    const hall = map.hall, tomb = fame(map); put(shell, tomb.g); world.add(tomb.rods);
    face3(map.pass.x * 2, top - 3.1, F.white, 0, (top + 3.1) / 2, -L, 0, [0, 0, 0, .06]); for (const s of [-1, 1]) box(.1, 3.1, .3, F.bronze, s * map.pass.x, 1.55, -L + .05); box(map.pass.x * 2 + .1, .1, .3, F.bronze, 0, 3.1, -L + .05);
    put(world, words([['명예의 전당', BIG, .74, .54]], 4.6, 1.1, '#101614'), 0, 4.55, -L + .02);
    const podium = hallOf(works).map((w, i) => {
      const [x, high] = PODIUM[i], s = slot({ w, area: 1, rank: i + 1, high, x, y: STAGE, z: map.stage.z, turn: 0, wide: 2.6, center: new T.Vector3(0, high + 1.1, 0) });
      const m = put(s.g, fuse(emblem(i + 1)), 0, high + 2.05, -.62); m.userData.y = m.position.y; medals.push(m); return s;
    });

    fuse(shell);
    units = [{ far: 24, x: 0, z: map.stage.z, slots: podium, loaded: null }];
    for (const [i, zone] of map.zones.entries()) for (const b of zone.bays) units.push({ x: b.x, z: b.z, loaded: null, slots: b.seats.map(({ w, x, z, ry, turn }) => {
      const stand = w.kind === 'web' || w.kind === 'app', { film, h, wd, edge } = frame(w);
      return slot({ w, area: i + 2, x, z, ry, stand, turn: stand ? turn : 0, film, h, wd, edge, wide: stand ? (w.kind === 'web' ? 2.3 : 1.9) : wd + .5, center: new T.Vector3(0, stand ? 1.55 : 1.92, stand ? STAND.z : .1) });
    }) });
    for (const u of units) for (const s of u.slots) s.unit = u;
    stops = [...guides, ...units.flatMap(u => u.slots.filter(s => s.w))];
    select.innerHTML = ['안내실', '명예의 전당', ...map.zones.map(z => `${z.name} (${z.works.length})`), '정원'].map((n, i) => `<option value="${i}">${esc(n)}</option>`).join('');
    for (const b of $$('.modes button', root)) b.setAttribute('aria-pressed', b.dataset.m === mode);
    area = -1; focus = null; label(null);
  }

  // 작품은 한 프레임에 하나씩만 차려 놓는다. 여러 점이 한꺼번에 나타나도 걸음이 끊기지 않는다.
  let line = Promise.resolve();
  const turn = job => { line = line.then(() => new Promise(ok => requestAnimationFrame(ok))).then(() => { if (!dead) job(); }).catch(() => {}); return line; };
  function load(r) {
    if (r.loaded) return; const token = r.loaded = {};
    for (const s of r.slots) turn(() => { if (r.loaded === token) dress(s, r, token); });
  }
  async function hang(s, max) {
    const r = s.unit, token = r.loaded, img = await picture(file(s.w.cover), max).catch(() => null); if (!img) return;
    await turn(() => { if (r.loaded !== token || !s.screen || s.size > max || s.video && s.screen.material.map?.isVideoTexture) return; s.size = max; show(s.screen, img, img.width / img.height); renderer.initTexture(s.screen.material.map); wake(); });
  }
  async function dress(s, r, token) {
    const { w, g, rank } = s, kit = put(g, new T.Group());
    if (rank) put(kit, plinth(RANK.w, s.high, RANK.d, !w)); else put(kit, glow('#fffdf6', 5, 4.8, .9), 0, 2.2, .02);
    if (s.stand) { put(kit, glow('#1d1a14', 4.2, 3.4, .5), 0, .016, STAND.z, -Math.PI / 2); put(kit, plinth(STAND.w, STAND.h, STAND.d), 0, 0, STAND.z); }
    if (!w) { put(kit, words([['비어 있음', BODY, .17, .5]], 1.4, .34, '#101614'), 0, s.high / 2, .915); fuse(kit); return wake(); }
    const plate = (y, z) => put(kit, words([[w.title, BODY, .15, .33], [`${w.maker.name}, ${w.maker.dept}`, THIN, .092, .74]], 1.9, .44, '#101614', '#ffffff'), 0, y, z);
    let screen;
    if (rank) {
      const o = BUILD[w.kind](w.ratio), { k, z } = RANK.fit(w); o.g.scale.setScalar(k); put(kit, o.g, 0, s.high, z); screen = o.screen; plate(s.high / 2, .916);
    } else if (s.stand) {
      const o = BUILD[w.kind](w.ratio); o.g.scale.setScalar(STAND.k[w.kind]); put(kit, o.g, 0, STAND.h, STAND.z, 0, s.turn); screen = o.screen; plate(.42, 2.216);
    } else {
      const { film, h, wd, edge } = s, y = HANG;
      put(kit, glow('#1d1a14', wd * 1.5, h * 1.5, .34), .1, y - .16, .03);
      put(kit, slab(wd + edge * 2, h + edge * 2, .1, .012, film ? M.dark : M.foam, .008), 0, y, .06);
      screen = put(kit, face(wd, h, .005), 0, y, .118); plate(y - h / 2 - .38, .03);
    }
    fuse(kit); s.screen = screen; s.size = 0; wake();
    await hang(s, focus === s ? 1024 : 512); if (focus === s && r.loaded === token) { if (s.size < 1024) hang(s, 1024); play(s); }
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
    const d = s.rank ? map.stage.rz + 2.5 : Math.min(s.stand ? 5.6 : 7.2, Math.max(3.3, s.wide / 2 / Math.tan(hf) / .84));
    s.g.updateMatrixWorld(); const c = s.g.localToWorld(s.center.clone()), [x, z] = map.settle(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d);
    return { x, z, yaw: Math.atan2(x - c.x, z - c.z), pitch: Math.atan2(c.y - (tall ? s.rank ? .75 : .35 : .12) - EYE, Math.hypot(x - c.x, z - c.z)), fov: s.rank ? tall ? 64 : 54 : null };
  }
  function visit(s, jump) {
    if (s.w) document.exitPointerLock?.(); // 아래 메뉴를 바로 누를 수 있게 커서를 꺼낸다
    if (focus && focus !== s) stop(focus); focus = s; if (s.unit) load(s.unit); if (s.screen && s.size < 1024) hang(s, 1024);
    const t = standAt(s); go([t.x, t.z], t, jump); label(s); play(s); save();
  }
  const wideFov = () => tall ? 70 : 58;
  function go(to, face, jump) {
    path = map.route(map.settle(...here()), to); goal = face ?? null; fovTo = face?.fov ?? wideFov();
    let far = 0, p = [pos.x, pos.z]; for (const q of path) { far += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    if (still.matches || jump) arrive(to);
    else if (far > 60) { veil.classList.add('on'); setTimeout(() => { if (dead) return; const f = path.at(-1); if (f) arrive(f); veil.classList.remove('on'); }, 260); }
    wake();
  }
  function arrive(p) { place(p); lift = rise = dip = 0; air = false; path = []; if (goal) { yaw = yawTo = goal.yaw; pitch = pitchTo = goal.pitch; goal = null; } cam.fov = fovTo; cam.updateProjectionMatrix(); wake(); }
  function enter(i, jump) {
    if (focus) stop(focus); focus = null; const z = map.zones[i - 2];
    if (i === map.zones.length + 2) go([0, map.yard.front + 1.6], { yaw: 0, pitch: .1 }, jump);
    else if (z) go([z.side * 11.2, z.mid], { yaw: -z.side * Math.PI / 2, pitch: .06 }, jump);
    else if (i === 1) go([0, map.hall.z + (tall ? 8 : 6.8)], { yaw: 0, pitch: tall ? .08 : .1, fov: tall ? 78 : null }, jump);
    else if (tall) return visit(stops[0], jump);
    else go([0, 7.6], { yaw: 0, pitch: 0 }, jump);
    save();
  }
  const move = (x, z) => { if (map.open(x, z, lift, here())) place([x, z]); };
  function step(dt) {
    let f = 0, r = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) f++; if (keys.has('ArrowDown') || keys.has('KeyS')) f--;
    if (keys.has('ArrowLeft')) yawTo += dt * 1.9; if (keys.has('ArrowRight')) yawTo -= dt * 1.9; if (keys.has('KeyA')) r--; if (keys.has('KeyD')) r++;
    if (f || r) {
      path = []; goal = null; const v = dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7.2 : 3.6), dx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * v, dz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * v;
      move(pos.x + dx, pos.z); move(pos.x, pos.z + dz); fovTo = wideFov();
    }
    if (path.length) {
      const [x, z] = path[0], dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz);
      const left = d + path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0), v = dt * Math.min(9, 1.2 + left * 1.7);
      if (d <= v) { place(path.shift()); } else { pos.x += dx / d * v; pos.z += dz / d * v; }
      if (goal) { if (left > 4 && d > 1) yawTo = yaw + near(Math.atan2(-dx, -dz) - yaw); else if (left < 4) { yawTo = yaw + near(goal.yaw - yaw); pitchTo = goal.pitch; } }
    }
    if (!path.length && goal) { yawTo = yaw + near(goal.yaw - yaw); pitchTo = goal.pitch; goal = null; }
    const under = map.ground(pos.x, pos.z, lift); air = rise > 0 || lift > under;
    if (air) { rise -= FALL * dt; lift += rise * dt; const top = map.roof(pos.x, pos.z); if (rise > 0 && lift > top) { lift = top; rise = 0; } }
    if (rise <= 0 && lift <= under) { dip -= under - lift; lift = under; rise = 0; air = false; }
    return keys.size || path.length || air;
  }
  const areaAt = () => {
    if (pos.z > 0) return 0; if (pos.z < -map.length) return 1;
    const own = map.zones.filter(z => Math.abs(pos.x) > YARD && Math.sign(pos.x) === z.side).sort((a, b) => Math.abs(a.mid - pos.z) - Math.abs(b.mid - pos.z))[0]; return own ? 2 + map.zones.indexOf(own) : map.zones.length + 2;
  };
  function look() {
    for (const u of units) { const d = Math.hypot(u.x - pos.x, u.z - pos.z) - (u.far ?? 0); if (d < 38) load(u); else if (d > 46) unload(u); }
    const i = areaAt(); if (i !== area) { area = i; select.value = i; }
    if (current && !focus) label(null);
  }
  // 아래 메뉴는 작품을 골랐을 때만 보인다.
  function label(s) {
    current = s?.w ? s : null; card.hidden = !current; if (!current) return;
    info.innerHTML = `<b>${esc(s.rank ? `${s.rank}등 ${s.w.title}` : s.w.title)}</b><span>${by(s.w)}</span><a class="btn" href="/w/${s.w.id}">작품 보기</a>`;
  }
  const save = () => { try { sessionStorage.hall = JSON.stringify({ mode, id: focus?.w?.id ?? null, area: focus?.w ? 0 : Math.max(0, area) }); } catch {} };

  let walked = false;
  function tick(now) {
    raf = 0; if (dead) return;
    if (walked) pace.mark(now - last);
    // 쉬다가 깨어난 첫 프레임은 now가 last보다 앞설 수 있다. 음수면 제자리로 걸을 때 위치가 NaN이 된다
    const dt = Math.min(.05, Math.max(0, now - last) / 1000 || .016), k = still.matches ? 1 : 1 - Math.exp(-dt * 7); last = now;
    const busy = walked = !!step(dt); yaw = ease(yaw, yawTo, k); pitch = ease(pitch, pitchTo, k); look();
    if (Math.abs(cam.fov - fovTo) > .02) { cam.fov = ease(cam.fov, fovTo, k); cam.updateProjectionMatrix(); }
    const float = !still.matches && pace.level < ratios.length - 1 && pos.z < map.yard.back;
    medals.forEach((m, i) => { m.position.y = m.userData.y + (still.matches ? 0 : Math.sin(now / 900 + i * 1.4) * .07); m.rotation.y = still.matches ? 0 : Math.sin(now / 1500 + i) * .22; });
    dip = ease(dip, 0, k); cam.position.set(pos.x, EYE + lift + dip, pos.z); dome.position.copy(cam.position); cam.rotation.set(pitch, yaw, 0, 'YXZ'); renderer.render(scene, cam);
    if (locked()) { if (now - seen > 80) { seen = now; root.classList.toggle('aim', !!hit().slot); } else wake(); }
    if (busy || float || dip < -.002 || Math.abs(cam.fov - fovTo) > .02 || Math.abs(yawTo - yaw) + Math.abs(pitchTo - pitch) > .0004 || (focus?.video && !focus.video.paused)) wake();
  }
  // --- 화질 자동 조절 ---
  const touch = matchMedia('(pointer: coarse)').matches, best = Math.min(devicePixelRatio, touch ? 1.5 : 2), ratios = [best, ...[1.5, 1.25, 1].filter(r => r < best - .1), Math.min(.8, best * .8)];
  const finish = () => { for (const m of floors) { const full = m.userData.full ??= m.material; m.material = pace.level === ratios.length - 1 && PLAIN.get(full) || full; } if (mirror) { mirror.visible = pace.level < ratios.length - 1; thin((touch ? .7 : 1) * [1, .75, .5][Math.min(2, pace.level)]); } };
  const pace = pacer(ratios.length, n => { try { sessionStorage.hallPace = n; } catch {} renderer.setPixelRatio(ratios[n]); finish(); wake(); }, +sessionStorage.hallPace || 0);
  const wake = () => { if (!raf && !dead) { if (performance.now() - last > 200) last = performance.now(); raf = requestAnimationFrame(tick); } };
  function resize() {
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight); renderer.setPixelRatio(ratios[pace.level]); renderer.setSize(w, h, false);
    tall = w < h; cam.fov = fovTo = wideFov(); cam.aspect = w / h; cam.updateProjectionMatrix(); if (focus && !path.length) { const t = standAt(focus); go([t.x, t.z], t, true); } wake();
  }

  // --- 둘러보기, 누르기, 걷기 키 ---
  // PC는 화면을 누르면 마우스를 붙잡아 움직이는 대로 고개를 돌리고, 가운데 점이 가리키는 것을 누른다. 휴대폰은 화면을 끌어 돌린다.
  const locked = () => document.pointerLockElement === canvas;
  const hit = e => {
    const b = canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(locked() ? new T.Vector2() : new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    const h = ray.intersectObject(world, true)[0]; if (!h) return {};
    let o = h.object; while (o && !o.userData.slot) o = o.parent; const s = o?.userData.slot;
    return { slot: s && (s.w || s.guide) ? s : null, floor: h.object.userData.floor ? [h.point.x, h.point.z] : null };
  };
  let drag = null, seen = 0, nudge = 0, freedAt = -Infinity;
  const gaze = (dx, dy) => { goal = null; nudge = 0; yaw = yawTo = yaw - dx * .0022; pitch = pitchTo = Math.min(1.2, Math.max(-1.2, pitch - dy * .0022)); wake(); };
  canvas.onpointerdown = e => { if (e.button) return; if (!locked()) canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, moved: false }; };
  canvas.onpointermove = e => {
    if (locked()) { if (goal && (nudge += Math.hypot(e.movementX, e.movementY)) < 40) return; return gaze(e.movementX, e.movementY); } // 작품 앞으로 걷는 동안의 작은 떨림은 넘긴다
    if (!drag) { if (e.pointerType === 'mouse' && e.timeStamp - seen > 50) { seen = e.timeStamp; const h = hit(e); canvas.style.cursor = h.slot || h.floor ? 'pointer' : 'grab'; } return; }
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.moved = true;
    // 손가락은 화면을 잡아끄는 방향, 마우스는 보고 싶은 방향으로 돈다
    if (drag.moved) { goal = null; const mouse = e.pointerType === 'mouse', k = (tall ? .0052 : .0034) * (mouse ? -1 : 1), top = mouse ? 1.2 : .6; yawTo = drag.yaw + (e.clientX - drag.x) * k; pitchTo = Math.min(top, Math.max(-top, drag.pitch + (e.clientY - drag.y) * k)); wake(); }
  };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onpointerup = async e => {
    const d = drag; drag = null; if (!d || d.moved) return; const h = hit(e);
    // 작품을 보는 중에는 커서로 작품을 바로 누른다. 다른 곳을 누르면 메뉴를 닫고 다시 둘러본다
    if (e.pointerType === 'mouse' && !locked() && !(focus && h.slot)) { if (focus) { stop(focus); focus = null; wake(); } try { return await canvas.requestPointerLock(); } catch {} } // 붙잡지 못하는 브라우저에서는 바로 누른 것으로 친다
    if (h.slot) { if (h.slot === focus && !path.length) { if (h.slot.w) location.href = `/w/${h.slot.w.id}`; } else visit(h.slot); }
    else if (focus && !h.floor) { stop(focus); focus = null; wake(); } // 벽을 누르면 메뉴만 닫는다
    else if (h.floor) { if (focus) stop(focus); focus = null; go(map.settle(...h.floor)); }
  };
  // 브라우저에 따라 Esc 한 번이 마우스와 전체 화면을 함께 놓는다. 그때는 나가기로 치지 않는다.
  const freed = () => locked() || performance.now() - freedAt < 1000;
  const onLock = () => { const on = locked(); if (!on && root.classList.contains('locked')) freedAt = performance.now(); root.classList.toggle('locked', on); if (on) canvas.focus({ preventScroll: true }); else root.classList.remove('aim'); hint.textContent = on ? 'W A S D 걷기, Shift 달리기, Space 점프, Esc 마우스 커서' : '화면을 누르면 마우스로 둘러봅니다. 걷기는 W A S D'; wake(); };
  document.addEventListener('pointerlockchange', onLock); onLock();
  const MOVE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']; // 한글 자판이나 Caps Lock에서도 걷도록 글자가 아니라 자리로 본다
  const down = e => {
    if (e.key === 'Escape') { e.preventDefault(); if (!freed()) onLeave(); return; }
    if (e.key === 'Enter' && !e.target.matches('select, button, a')) {
      if (focus?.w) { location.href = `/w/${focus.w.id}`; return; }
      const far = s => Math.hypot(s.x - pos.x, s.z - pos.z), s = stops.filter(s => s.w).sort((a, b) => far(a) - far(b))[0]; if (s) visit(s); return;
    }
    if (e.target.matches('select, button') && !/^(Key[WASD]|Shift)/.test(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Shift') return keys.add(e.code);
    const jump = e.code === 'Space'; if (!jump && !MOVE.includes(e.code)) return; e.preventDefault();
    if (!jump) keys.add(e.code); else if (!air) { air = true; rise = JUMP; }
    if (focus) { stop(focus); focus = null; } wake();
    if (!touch && !locked() && !e.repeat) canvas.requestPointerLock?.()?.catch(() => {}); // 움직이면 커서를 넣고 다시 둘러본다
  };
  const upKey = e => { keys.delete(e.code); }, blur = () => keys.clear();
  addEventListener('keydown', down); addEventListener('keyup', upKey); addEventListener('blur', blur);
  const hop = n => { const list = stops.filter(s => s.w); visit(list.at((list.indexOf(current) + n) % list.length)); };
  $('.next', root).onclick = () => hop(1); $('.prev', root).onclick = () => hop(-1); $('.leave', root).onclick = onLeave;
  select.onchange = () => enter(+select.value);
  const setMode = m => { mode = m; build(); };
  $('.modes', root).onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.m === mode) return; veil.classList.add('on'); setTimeout(() => { if (dead) return; setMode(b.dataset.m); enter(0, true); veil.classList.remove('on'); }, still.matches ? 0 : 260); };

  const ro = new ResizeObserver(resize); ro.observe(root);
  setMode(start?.mode === 'dept' ? 'dept' : 'main'); await renderer.compileAsync(scene, cam); resize(); // 재료를 미리 준비해 첫걸음이 끊기지 않게 한다
  const back = start?.id && stops.find(s => s.w?.id === start.id);
  if (back) visit(back, true); else enter(start?.area < map.zones.length + 3 ? start.area : 0, true);
  canvas.focus({ preventScroll: true });
  return { freed, get spot() { return { ...pos, lift, yaw, air }; }, destroy() { dead = true; ro.disconnect(); document.removeEventListener('pointerlockchange', onLock); root.classList.remove('locked', 'aim'); removeEventListener('keydown', down); removeEventListener('keyup', upKey); removeEventListener('blur', blur); for (const u of units) unload(u); drop(world); drop(dome); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); root.innerHTML = ''; } };
}
