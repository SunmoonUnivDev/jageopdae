// 작품을 올려 두는 3D 물건과 첫 화면의 명예의 전당. 웹은 노트북, 앱은 휴대폰, 영상은 TV, 디자인은 보드 위에 놓인다.
import * as T from '/vendor/three.js';

export const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .55, ...o });
export const M = {
  metal: std('#cfd4d6', { roughness: .34, metalness: .55 }), dark: std('#14181a', { roughness: .42 }), key: std('#2a3033', { roughness: .8 }),
  shell: std('#f3f1ea', { roughness: .48 }), foam: std('#fbfbf8', { roughness: .92 }), yellow: std('#ffd21e', { roughness: .4 }),
  steel: std('#dfe5e8', { roughness: .22, metalness: .85 }), pad: std('#b9bfc2', { roughness: .4, metalness: .5 }),
};

function outline(w, h, r) {
  const s = new T.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// 모서리가 둥근 판. 앞면이 z = d/2에 온다.
export function slab(w, h, d, r, mat, bevel = .018) {
  const g = new T.ExtrudeGeometry(outline(w - bevel * 2, h - bevel * 2, r), { depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -d / 2 + bevel);
  return new T.Mesh(g, mat);
}
export function face(w, h, r) {
  const g = new T.ShapeGeometry(outline(w, h, r), 10), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#0c0f10', toneMapped: false }));
  m.userData.ratio = w / h; m.userData.noShadow = true;
  return m;
}
export const put = (parent, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };

function laptop() {
  const g = new T.Group();
  put(g, slab(3.3, 2.15, .11, .13, M.metal), 0, .06, 0, -Math.PI / 2);
  put(g, new T.Mesh(new T.PlaneGeometry(2.86, .98), M.dark), 0, .1165, -.36, -Math.PI / 2);
  const keys = new T.InstancedMesh(new T.RoundedBoxGeometry(.17, .03, .155, 2, .014), M.key, 70), m = new T.Matrix4();
  for (let i = 0; i < 70; i++) keys.setMatrixAt(i, m.makeTranslation(-1.3 + (i % 14) * .2, .125, -.74 + Math.floor(i / 14) * .19));
  g.add(keys);
  put(g, new T.Mesh(new T.PlaneGeometry(1.05, .6), M.pad), 0, .1165, .56, -Math.PI / 2);
  const lid = put(g, new T.Group(), 0, .1, -1.05, -.27);
  put(lid, slab(3.3, 2.12, .07, .13, M.metal), 0, 1.06, -.035);
  put(lid, face(3.22, 2.04, .1), 0, 1.06, .002).material.color.set('#0c0f10');
  const screen = put(lid, face(3.04, 1.86, .04), 0, 1.07, .006);
  return { g, screen };
}
function phone() {
  const g = new T.Group(), tilt = put(g, new T.Group(), 0, .1, .1, -.3);
  put(tilt, slab(1.06, 2.2, .1, .16, M.dark), 0, 1.1, 0);
  const screen = put(tilt, face(.97, 2.1, .13), 0, 1.1, .052);
  put(g, slab(.92, .5, .16, .05, M.yellow), 0, .08, .02, -Math.PI / 2);
  put(g, slab(.5, .95, .1, .05, M.yellow), 0, .5, -.27, -.3);
  return { g, screen };
}
function tv() {
  const g = new T.Group();
  put(g, slab(3.0, 1.86, 1.0, .2, M.shell, .05), 0, 1.17, 0);
  put(g, face(2.42, 1.5, .15), -.2, 1.17, .502).material.color.set('#14181a');
  const screen = put(g, face(2.28, 1.283, .09), -.2, 1.17, .507);
  for (const y of [1.62, 1.22]) put(g, new T.Mesh(new T.CylinderGeometry(.12, .12, .1, 28), M.yellow), 1.24, y, .53, Math.PI / 2);
  for (let i = 0; i < 4; i++) put(g, slab(.24, .03, .02, .012, M.dark, .003), 1.24, .84 - i * .075, .505);
  for (const x of [-1.05, 1.05]) for (const z of [-.3, .3]) put(g, new T.Mesh(new T.CylinderGeometry(.06, .045, .28, 16), M.dark), x, .14, z);
  for (const s of [-1, 1]) { const a = put(g, new T.Mesh(new T.CylinderGeometry(.018, .018, 1.15, 10), M.steel), s * .3, 2.58, -.15, 0, 0, -s * .5); a.castShadow = true; }
  return { g, screen };
}
function board(ratio = .75) {
  const r = Math.min(2, Math.max(.5, ratio)), h = Math.min(2.75, 2.5 / r), w = h * r, g = new T.Group(), tilt = put(g, new T.Group(), 0, 0, .25, -.2);
  put(tilt, slab(w, h, .09, .012, M.foam, .006), 0, h / 2, 0);
  const screen = put(tilt, face(w - .012, h - .012, .006), 0, h / 2, .0465);
  put(g, slab(.5, h * .72, .06, .01, M.foam, .005), 0, h * .34, -.42, .19);
  return { g, screen };
}
export const BUILD = { web: laptop, app: phone, film: tv, design: board };
/** 물건을 이루는 부분마다 [x0, x1, z0, z1, 윗면 높이]. 올라서고 부딪히는 자리로 쓴다. 안테나처럼 가는 것은 뺀다. */
const shapes = new Map();
export function shapeOf({ kind, ratio }) {
  const key = kind + (kind === 'design' ? ratio : '');
  if (!shapes.has(key)) {
    const { g } = BUILD[kind](ratio); g.updateMatrixWorld(true);
    shapes.set(key, g.children.map(c => new T.Box3().setFromObject(c, true)).filter(({ min, max }) => Math.min(max.x - min.x, max.z - min.z) > .06).map(({ min, max }) => [min.x, max.x, min.z, max.z, max.y]));
  }
  return shapes.get(key);
}

export function matTexture(aniso, rx, ry) {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'); x.fillStyle = '#0b6e51'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 10; i++) { const p = i * 102.4; x.fillStyle = i % 5 ? 'rgba(190,240,214,.13)' : 'rgba(214,250,230,.42)'; const w = i % 5 ? 2 : 3.4; x.fillRect(p - w / 2 + 2, 0, w, 1024); x.fillRect(0, p - w / 2 + 2, 1024, w); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso;
  return t;
}
// 가운데가 밝고 바깥으로 사라지는 원. 벽의 조명 자국과 바닥 그림자에 쓴다.
const glows = new Map();
export function glow(color, w, h, opacity) {
  const key = color + opacity; if (!glows.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(Math.cos(i / 8 * Math.PI) + 1) / 2})`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    glows.set(key, Object.assign(new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color, transparent: true, opacity, depthWrite: false, toneMapped: false }), { userData: { shared: true } }));
  }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), glows.get(key));
  m.raycast = () => {}; m.userData.noShadow = true;
  return m;
}
// 흰 전시대. 비어 있으면 윗면에 작품이 놓일 자리를 노란 모서리로 표시한다.
export function plinth(w, h, d, empty) {
  const g = new T.Group();
  put(g, new T.Mesh(new T.RoundedBoxGeometry(w, h, d, 3, .03), M.shell), 0, h / 2, 0);
  if (empty) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * w * .36, z = sz * d * .34;
    put(g, new T.Mesh(new T.BoxGeometry(w * .13, .012, .06), M.yellow), x - sx * (w * .065 - .03), h + .006, z);
    put(g, new T.Mesh(new T.BoxGeometry(.06, .012, w * .13), M.yellow), x, h + .006, z - sz * (w * .065 - .03));
  }
  return g;
}

export function show(screen, source, srcRatio) {
  const old = screen.material.map, t = source instanceof HTMLVideoElement ? new T.VideoTexture(source) : new T.Texture(source);
  const s = srcRatio, d = screen.userData.ratio;
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  if (s > d) { t.repeat.x = d / s; t.offset.x = (1 - t.repeat.x) / 2; } else { t.repeat.y = s / d; t.offset.y = 1 - t.repeat.y; }
  screen.material.map = t; screen.material.color.set('#ffffff'); screen.material.needsUpdate = true;
  old?.dispose();
}
// 압축 풀기까지 끝난 그림을 돌려준다. 그래야 화면에 올리는 순간 끊기지 않는다.
export const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = no; i.src = src; });

// 명예의 전당 자리: 1등 가운데, 2등 왼쪽, 3등 오른쪽. [x, z, 방향, 전시대 높이]
const SPOTS = [[0, -.7, 0, 1.55], [-3.3, .45, .2, .95], [3.3, .45, -.2, .6]];
const TALL = [[0, -1.5, 0, 4.2], [-1.8, .9, .14, 1.35], [1.8, .9, -.14, .95]]; // 세로 화면
export const still = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * honor: 명예의 전당. 전시대 셋에 작품을 올리고, 남는 자리는 비워 둔다. 아니면 물건 하나만 투명한 바닥에 놓는다.
 * frame(w, h): { cx, cy, fw, fh } 물건들이 화면에서 차지할 가운데 위치와 크기 비율.
 */
export function createStage(canvas, { honor = false, frame, onPick, onHover, onMove } = {}) {
  const spots = honor ? SPOTS.map((_, i) => ({ i, g: new T.Group() })) : [];
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: !honor });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 120), pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = honor ? .42 : .75;
  const sun = new T.DirectionalLight('#fff4e2', honor ? 2 : 2.3);
  sun.position.set(-6, 10, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  scene.add(sun);
  const floor = honor ? new T.Mesh(new T.PlaneGeometry(80, 80), std('#ffffff', { map: matTexture(renderer.capabilities.getMaxAnisotropy(), 40, 40), roughness: .95 })) : new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .2 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  if (honor) {
    scene.background = new T.Color('#0d6f52');
    put(scene, new T.Mesh(new T.PlaneGeometry(80, 30), std('#118a65', { roughness: 1 })), 0, 15, -3.2).receiveShadow = true;
    put(scene, new T.Mesh(new T.BoxGeometry(80, .16, .08), std('#0a5a42')), 0, .08, -3.18);
    for (const s of spots) {
      s.pool = put(scene, glow('#d8ffe9', 6.4, 8, .34), 0, 4, -3.17);
      s.lamp = new T.SpotLight('#fff3da', 130, 16, .3, .7, 2); scene.add(s.lamp, s.lamp.target, s.g);
    }
  }

  let items = [], hover = null, yaw = 0, yawTo = 0, tiltTo = 0, tilt = 0, raf = 0, last = 0, visible = true, moving = true, W = 1, H = 1, dead = false;
  const look = new T.Vector3(), v = new T.Vector3();
  let tall = false, span;

  function resize() {
    const b = canvas.getBoundingClientRect(); W = Math.max(1, b.width); H = Math.max(1, b.height);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
    cam.aspect = W / H; tall = honor && W <= 860;
    span = !honor ? { w: 4.1, h: 3.5, y: 1.15, pitch: .3 } : tall ? { w: 7.1, h: 7.8, y: 3.15, pitch: .2 } : { w: 10, h: 5.2, y: 1.85, pitch: .2 };
    setup();
    moving = true; wake();
  }
  function setup() {
    for (const s of spots) {
      const [x, z, ry, h] = (tall ? TALL : SPOTS)[s.i]; s.h = h;
      s.g.clear(); s.g.add(plinth(3, h, 2.3, !items.some(it => it.w.spot === s.i))); s.g.position.set(x, 0, z); s.g.rotation.y = ry;
      s.g.traverse(m => { m.castShadow = m.receiveShadow = true; });
      s.pool.position.x = x; s.lamp.position.set(x, 9.5, z + 3.2); s.lamp.target.position.set(x, h, z);
    }
    items.forEach(it => { const [x, z, ry, y] = honor ? (tall ? TALL : SPOTS)[it.w.spot] : [0, 0, 0, 0]; it.g.position.x = x; it.g.position.z = z; it.y = y; it.ry = ry; });
  }
  function aim() {
    const f = frame?.(W, H) ?? { cx: .5, cy: .5, fw: .94, fh: .94 }, half = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
    const d = Math.max(span.w / (2 * half * cam.aspect * f.fw), span.h / (2 * half * f.fh)), p = span.pitch + tilt;
    look.set(0, honor && !items.length ? span.y - (tall ? .9 : .75) : span.y, 0);
    cam.position.set(look.x + Math.sin(yaw) * Math.cos(p) * d, look.y + Math.sin(p) * d, Math.cos(yaw) * Math.cos(p) * d);
    cam.lookAt(look); cam.setViewOffset(W, H, (.5 - f.cx) * W, (.5 - f.cy) * H, W, H); cam.updateMatrixWorld();
  }
  function tick(now) {
    raf = 0; if (dead || !visible) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016), k = still.matches ? 1 : 1 - Math.exp(-dt * 9); last = now;
    let busy = false;
    yaw += (yawTo - yaw) * k; tilt += (tiltTo - tilt) * k;
    if (Math.abs(yawTo - yaw) + Math.abs(tiltTo - tilt) > .0005) busy = true;
    for (const it of items) {
      const to = it === hover ? 1 : 0; it.lift += (to - it.lift) * k;
      if (it.in < 1) { it.in = still.matches ? 1 : Math.min(1, Math.max(0, (now - it.t0) / 720)); }
      if (Math.abs(to - it.lift) > .002 || it.in < 1) { busy = true; moving = true; }
      const e = 1 - (1 - it.in) ** 4;
      it.g.position.y = it.y + (1 - e) * 1.5 + it.lift * .24; it.g.rotation.set(-it.lift * .05, it.ry, (1 - e) * .1); it.g.visible = it.in > 0;
    }
    if (moving) { renderer.shadowMap.needsUpdate = true; moving = busy; }
    aim(); renderer.render(scene, cam);
    onMove?.(spots.map(s => { v.set(0, Math.max(s.h * .5, s.h - .55), 1.16); s.g.localToWorld(v).project(cam); return { x: (v.x * .5 + .5) * W, y: (-v.y * .5 + .5) * H }; }));
    if (busy || items.some(i => i.video && !i.video.paused)) wake();
  }
  const wake = () => { if (!raf && !dead && visible) raf = requestAnimationFrame(tick); };

  async function set(list) {
    const next = await Promise.all(list.map(async w => ({ w, img: w.image ?? await loadImage(w.src) })));
    for (const it of items) { it.video?.pause(); it.screen.material.map?.dispose(); scene.remove(it.g); }
    items = next.map(({ w, img }, i) => {
      const o = BUILD[w.kind](img.naturalWidth / img.naturalHeight || img.width / img.height);
      o.g.traverse(m => { if (m.isMesh) { m.castShadow = !m.userData.noShadow; m.receiveShadow = !m.userData.noShadow; } });
      show(o.screen, img, (img.naturalWidth || img.width) / (img.naturalHeight || img.height));
      const it = { ...o, w, ry: 0, y: 0, lift: 0, in: 0, t0: performance.now() + i * 110 };
      o.g.userData.it = it; scene.add(o.g);
      if (w.video && !still.matches) {
        const el = Object.assign(document.createElement('video'), { src: w.video, muted: true, loop: true, playsInline: true });
        el.addEventListener('playing', () => { show(o.screen, el, el.videoWidth / el.videoHeight); wake(); }, { once: true });
        it.video = el; el.play().catch(() => {});
      }
      return it;
    });
    setup(); hover = null; moving = true; wake();
  }

  const at = e => {
    const b = canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    let o = ray.intersectObjects(items.map(i => i.g), true)[0]?.object; while (o && !o.userData.it) o = o.parent;
    return o?.userData.it ?? null;
  };
  const setHover = it => { if (it === hover) return; hover = it; onHover?.(it?.w ?? null); canvas.style.cursor = it && onPick ? 'pointer' : 'grab'; moving = true; wake(); };
  let drag = null; const max = honor ? .3 : Math.PI;
  canvas.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, yaw: yawTo, moved: false }; });
  addEventListener('pointermove', move); addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { if (!drag) setHover(null); });
  function move(e) {
    if (drag) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
      if (drag.moved) { yawTo = Math.min(max, Math.max(-max, drag.yaw - (e.clientX - drag.x) / W * (honor ? 1 : 4))); setHover(null); wake(); }
    } else if (e.target === canvas && e.pointerType === 'mouse') {
      if (honor) { tiltTo = still.matches ? 0 : ((e.clientY / innerHeight) - .5) * -.07; }
      setHover(at(e)); wake();
    }
  }
  function up(e) { if (drag && !drag.moved && e.target === canvas && onPick) { const it = at(e); if (it) onPick(it.w); } drag = null; }

  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; for (const it of items) if (it.video && !it.held) visible ? it.video.play().catch(() => {}) : it.video.pause(); last = performance.now(); wake(); }); io.observe(canvas);
  canvas.style.touchAction = 'pan-y'; canvas.style.cursor = 'grab'; resize();
  return {
    set, focus: id => setHover(items.find(i => i.w.id === id) ?? null), turn: r => { yawTo = Math.min(max, Math.max(-max, yawTo + r)); wake(); }, face: r => { yawTo = r; wake(); },
    hold: on => { for (const it of items) if (it.video) { it.held = on; on ? it.video.pause() : it.video.play().catch(() => {}); } wake(); },
    hasVideo: () => items.some(i => i.video),
    destroy() { dead = true; ro.disconnect(); io.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); for (const it of items) it.video?.pause(); renderer.dispose(); },
  };
}
