// 작품을 올려 두는 3D 작업대. 웹은 노트북, 앱은 휴대폰, 영상은 TV, 디자인은 보드 위에 놓인다.
import * as T from '/vendor/three.js';

const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .55, ...o });
const M = {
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
function slab(w, h, d, r, mat, bevel = .018) {
  const g = new T.ExtrudeGeometry(outline(w - bevel * 2, h - bevel * 2, r), { depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -d / 2 + bevel);
  return new T.Mesh(g, mat);
}
function face(w, h, r) {
  const g = new T.ShapeGeometry(outline(w, h, r), 10), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#0c0f10', toneMapped: false }));
  m.userData.ratio = w / h; m.userData.noShadow = true;
  return m;
}
const put = (parent, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };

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
  return { g, screen, front: 1.12 };
}
function phone() {
  const g = new T.Group(), tilt = put(g, new T.Group(), 0, .1, .1, -.3);
  put(tilt, slab(1.06, 2.2, .1, .16, M.dark), 0, 1.1, 0);
  const screen = put(tilt, face(.97, 2.1, .13), 0, 1.1, .052);
  put(g, slab(.92, .5, .16, .05, M.yellow), 0, .08, .02, -Math.PI / 2);
  put(g, slab(.5, .95, .1, .05, M.yellow), 0, .5, -.27, -.3);
  return { g, screen, front: .3 };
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
  return { g, screen, front: .62 };
}
function board(ratio = .75) {
  const r = Math.min(2, Math.max(.5, ratio)), h = Math.min(2.75, 2.5 / r), w = h * r, g = new T.Group(), tilt = put(g, new T.Group(), 0, 0, .25, -.2);
  put(tilt, slab(w, h, .09, .012, M.foam, .006), 0, h / 2, 0);
  const screen = put(tilt, face(w - .012, h - .012, .006), 0, h / 2, .0465);
  put(g, slab(.5, h * .72, .06, .01, M.foam, .005), 0, h * .34, -.42, .19);
  return { g, screen, front: .4, top: h + .02 };
}
const BUILD = { web: laptop, app: phone, film: tv, design: board };

function knife() {
  const g = new T.Group(), flat = put(g, new T.Group(), 0, .1, 0, -Math.PI / 2);
  put(flat, slab(1.9, .32, .16, .07, M.yellow, .03)); put(flat, slab(1.15, .1, .02, .03, M.dark, .004), .2, 0, .08); put(flat, slab(.24, .16, .08, .03, M.dark, .012), -.2, 0, .11);
  const s = new T.Shape([[0, -.1], [0, .1], [-.62, .1], [-.8, -.1]].map(p => new T.Vector2(...p)));
  put(flat, new T.Mesh(new T.ExtrudeGeometry(s, { depth: .015, bevelEnabled: false }), M.steel), -.94, 0, .01);
  return g;
}
function ruler() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 160;
  const x = c.getContext('2d'); x.fillStyle = '#e3e8ea'; x.fillRect(0, 0, 2048, 160); x.fillStyle = '#1b2224'; x.font = '600 38px "Wanted Sans Variable", sans-serif'; x.textAlign = 'center';
  for (let i = 0; i <= 200; i++) { const p = 24 + i * 10, long = i % 10 === 0; x.fillRect(p - 1, 0, 2.4, long ? 62 : i % 5 ? 28 : 44); if (long && i) x.fillText(i / 10, p, 108); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const m = new T.Mesh(new T.BoxGeometry(5.2, .03, .4), std('#ffffff', { map: t, roughness: .3, metalness: .35 })); m.position.y = .017;
  return m;
}
function mat(aniso) {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'); x.fillStyle = '#0b6e51'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 10; i++) { const p = i * 102.4; x.fillStyle = i % 5 ? 'rgba(190,240,214,.13)' : 'rgba(214,250,230,.42)'; const w = i % 5 ? 2 : 3.4; x.fillRect(p - w / 2 + 2, 0, w, 1024); x.fillRect(0, p - w / 2 + 2, 1024, w); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(40, 40); t.anisotropy = aniso;
  const m = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshStandardMaterial({ map: t, roughness: .95 })); m.rotation.x = -Math.PI / 2;
  return m;
}

function show(screen, source, srcRatio) {
  const old = screen.material.map, t = source instanceof HTMLVideoElement ? new T.VideoTexture(source) : new T.Texture(source);
  const s = srcRatio, d = screen.userData.ratio;
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  if (s > d) { t.repeat.x = d / s; t.offset.x = (1 - t.repeat.x) / 2; } else { t.repeat.y = s / d; t.offset.y = 1 - t.repeat.y; }
  screen.material.map = t; screen.material.color.set('#ffffff'); screen.material.needsUpdate = true;
  old?.dispose();
}
export const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

const SPOTS = { web: [-.3, .6, .2], film: [2.55, -2.05, -.3], design: [-2.6, -1.75, .34], app: [3.2, 1.5, -.34] };
const TALL = { web: [-.75, .95, .2], film: [1.25, -2.5, -.3], design: [-1.85, -2.35, .34], app: [1.95, 1.75, -.34] }; // 세로 화면
// 이름표 자리. 뒷줄은 물건 위, 앞줄은 물건 앞바닥.
const TAG = { film: [-1.5, 2.3, -.5] };
const UP = new T.Vector3(0, 1, 0);
const still = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * table: 커팅매트 위에 여러 작품을 놓는다. 아니면 물건 하나만 투명한 바닥에 놓는다.
 * frame(w, h): { cx, cy, fw, fh } 물건들이 화면에서 차지할 가운데 위치와 크기 비율.
 */
export function createStage(canvas, { table = false, frame, onPick, onHover, onMove } = {}) {
  const props = [];
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: !table });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 120), pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = table ? .5 : .75;
  const sun = new T.DirectionalLight('#fff4e2', table ? 2.7 : 2.3);
  sun.position.set(-6, 10, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  scene.add(sun);
  const floor = table ? mat(renderer.capabilities.getMaxAnisotropy()) : new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .2 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  if (table) { scene.background = new T.Color('#17845f'); scene.fog = new T.Fog('#17845f', 34, 60); }
  if (table) for (const [o, x, z, r] of [[knife(), -2.75, 1.55, -.62], [ruler(), -.35, 2.95, .05]]) { o.position.x = x; o.position.z = z; o.rotation.y = r; o.traverse(m => { m.castShadow = m.receiveShadow = true; }); scene.add(o); props.push(o); }

  let items = [], hover = null, yaw = 0, yawTo = 0, tiltTo = 0, tilt = 0, raf = 0, last = 0, visible = true, moving = true, W = 1, H = 1, dead = false;
  const look = new T.Vector3(), v = new T.Vector3();
  let tall = false, span;

  function resize() {
    const b = canvas.getBoundingClientRect(); W = Math.max(1, b.width); H = Math.max(1, b.height);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
    cam.aspect = W / H; tall = table && W <= 860;
    span = !table ? { w: 4.1, h: 3.5, y: 1.15, pitch: .3 } : tall ? { w: 6.3, h: 7.4, y: .6, pitch: .72 } : { w: 9, h: 5.6, y: .55, pitch: .62 };
    for (const p of props) p.visible = !tall;
    for (const it of items) place(it);
    moving = true; wake();
  }
  const place = it => { const [x, z, ry] = !table ? [0, 0, 0] : (tall ? TALL : SPOTS)[it.w.kind]; it.g.position.x = x; it.g.position.z = z; it.ry = ry; };
  function aim() {
    const f = frame?.(W, H) ?? { cx: .5, cy: .5, fw: .94, fh: .94 }, half = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
    const d = Math.max(span.w / (2 * half * cam.aspect * f.fw), span.h / (2 * half * f.fh)), p = span.pitch + tilt;
    look.set(table && !tall ? .3 : 0, span.y, 0);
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
      it.g.position.y = (1 - e) * 1.5 + it.lift * .24; it.g.rotation.set(-it.lift * .05, it.ry, (1 - e) * .1); it.g.visible = it.in > 0;
    }
    if (moving) { renderer.shadowMap.needsUpdate = true; moving = busy; }
    aim(); renderer.render(scene, cam);
    onMove?.(items.map(it => { v.fromArray(it.tag ?? [0, 0, it.front + .28]).applyAxisAngle(UP, it.ry); v.x += it.g.position.x; v.z += it.g.position.z; v.project(cam); return { it, x: (v.x * .5 + .5) * W, y: (-v.y * .5 + .5) * H }; }));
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
      const it = { ...o, w, ry: 0, tag: w.kind === 'design' ? [0, o.top, -.35] : TAG[w.kind], lift: 0, in: 0, t0: performance.now() + i * 110 };
      o.g.userData.it = it; place(it); scene.add(o.g);
      if (w.video && !still.matches) {
        const el = Object.assign(document.createElement('video'), { src: w.video, muted: true, loop: true, playsInline: true });
        el.addEventListener('playing', () => { show(o.screen, el, el.videoWidth / el.videoHeight); wake(); }, { once: true });
        it.video = el; el.play().catch(() => {});
      }
      return it;
    });
    hover = null; moving = true; wake();
  }

  const at = e => {
    const b = canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    let o = ray.intersectObjects(items.map(i => i.g), true)[0]?.object; while (o && !o.userData.it) o = o.parent;
    return o?.userData.it ?? null;
  };
  const setHover = it => { if (it === hover) return; hover = it; onHover?.(it?.w ?? null); canvas.style.cursor = it && onPick ? 'pointer' : 'grab'; moving = true; wake(); };
  let drag = null; const max = table ? .55 : Math.PI;
  canvas.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, yaw: yawTo, moved: false }; });
  addEventListener('pointermove', move); addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { if (!drag) setHover(null); });
  function move(e) {
    if (drag) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
      if (drag.moved) { yawTo = Math.min(max, Math.max(-max, drag.yaw - (e.clientX - drag.x) / W * (table ? 1.6 : 4))); setHover(null); wake(); }
    } else if (e.target === canvas && e.pointerType === 'mouse') {
      if (table) { tiltTo = still.matches ? 0 : ((e.clientY / innerHeight) - .5) * -.07; }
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
