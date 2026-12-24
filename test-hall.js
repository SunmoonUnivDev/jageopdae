// 진짜 크롬을 화면 없이 띄워 전시장 조작을 확인한다: 시점, 걷기, 커서, 올라서기, 나가기. 실행: npm run test:hall
// 크롬을 못 찾으면 CHROME에 실행 파일 경로를 적는다.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const exe = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap(d => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe')])].find(f => f && fs.existsSync(f));
assert.ok(exe, '크롬을 찾지 못했습니다. CHROME에 실행 파일 경로를 적어 주세요.');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jgd-hall-')), PORT = 4900 + Math.floor(Math.random() * 90), HOST = `http://localhost:${PORT}`, wait = ms => new Promise(r => setTimeout(r, ms));
const { RESEND_API_KEY, ...clean } = process.env;
const srv = spawn(process.execPath, ['server.js'], { cwd: import.meta.dirname, env: { ...clean, PORT, DATA_DIR: path.join(dir, 'data') }, stdio: 'ignore' });
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${path.join(dir, 'chrome')}`, '--window-size=900,600', '--no-first-run', '--enable-unsafe-swiftshader', ...(process.env.CI ? ['--no-sandbox'] : []), ...process.argv.slice(2), 'about:blank'], { stdio: 'ignore' });
const until = async (f, why, ms = 30000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(50)) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; } throw new Error('시간 초과: ' + why); };

try {
  const port = await until(() => fs.readFileSync(path.join(dir, 'chrome/DevToolsActivePort'), 'utf8').split('\n')[0], '크롬 켜기');
  await until(async () => (await fetch(HOST)).ok, '서버 켜기');
  const page = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), '크롬 화면');
  const ws = new WebSocket(page.webSocketDebuggerUrl), calls = new Map(), errors = []; let n = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) calls.get(d.id)(d); else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  const cmd = (method, params = {}) => new Promise((ok, no) => { calls.set(++n, d => d.error ? no(new Error(method + ' ' + d.error.message)) : ok(d.result)); ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async expression => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const mouse = (type, x, y, o = {}) => cmd('Input.dispatchMouseEvent', { type, x, y, ...o }), key = (type, code) => cmd('Input.dispatchKeyEvent', { type, code, key: { Space: ' ', ShiftLeft: 'Shift', KeyW: 'ㅈ', KeyS: 'ㄴ' }[code] ?? code });
  const press = (x, y) => mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }), release = (x, y) => mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
  const click = async (x, y) => { await press(x, y); await release(x, y); }, tap = async code => { await key('keyDown', code); await key('keyUp', code); };
  const spot = () => run('play.spot'), locked = () => run('!!document.pointerLockElement'), card = () => run("document.querySelector('.card3').hidden ? '' : document.querySelector('.info b').textContent");
  const calm = async () => { let a = await spot(); await until(async () => { await wait(250); const b = await spot(), same = !b.air && Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.yaw - b.yaw) + Math.abs(a.lift - b.lift) < .002; a = b; return same; }, '멈추기'); return a; };
  const enter = async start => { await run(`(async () => { window.play?.destroy(); window.left = false; const box = document.querySelector('#hall'); box.hidden = false; window.play = await createHall(box, works, { start: ${JSON.stringify(start)}, onLeave: () => { window.left = true; } }); })()`); await calm(); };

  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.navigate', { url: HOST }); await until(() => run("!!document.querySelector('.grid li')"), '첫 화면');
  // 화면 없는 크롬은 마우스를 붙잡지 못한다. 붙잡은 상태만 흉내 내고, 마우스와 키 입력은 진짜로 보낸다.
  await run(`(async () => { let held = null; const hold = v => { held = v; document.dispatchEvent(new Event('pointerlockchange')); };
    Object.defineProperty(document, 'pointerLockElement', { get: () => held }); Element.prototype.requestPointerLock = async function () { hold(this); }; document.exitPointerLock = () => { if (held) hold(null); };
    window.createHall = (await import('/hall.js')).createHall; window.works = (await (await fetch('/api/works')).json()).works; })()`);

  // 끌기: 손가락은 화면을 잡아끌고, 마우스는 보고 싶은 쪽으로 돈다. yaw가 커지면 왼쪽을 본다
  await enter({ area: 0 }); let a = await spot();
  const touch = (type, x) => cmd('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 400 }] : [] });
  await touch('touchStart', 400); for (const x of [440, 480, 520]) await touch('touchMove', x); await touch('touchEnd');
  let b = await calm(); assert.ok(b.yaw > a.yaw + .2, '손가락을 오른쪽으로 끌면 왼쪽을 본다'); assert.equal(await locked(), false);
  await press(400, 400); for (const x of [440, 480, 520]) await mouse('mouseMoved', x, 400, { button: 'left', buttons: 1 }); await release(520, 400);
  a = await calm(); assert.ok(a.yaw < b.yaw - .2, '마우스를 오른쪽으로 끌면 오른쪽을 본다');

  // 누르면 붙잡고, 움직이는 대로 돈다. 한글 자판에서도 걷고, Shift로 달린다
  await click(450, 400); assert.ok(await locked(), '화면을 누르면 마우스를 붙잡는다'); b = await calm(); assert.deepEqual([b.x, b.z], [a.x, a.z], '첫 누름으로는 걷지 않는다');
  await mouse('mouseMoved', 550, 400); a = await calm(); assert.ok(a.yaw < b.yaw - .1, '마우스를 움직이면 바로 돈다'); await mouse('mouseMoved', 450, 400); await calm();
  const pace = async codes => { await enter({ area: 0 }); await click(450, 400); for (const c of codes) await key('keyDown', c); const d = await run(`(async () => { const next = () => new Promise(requestAnimationFrame); await next(); await next(); const a = play.spot, t = performance.now(); let k = 0; while (k < 12) { await next(); k++; } const b = play.spot; return Math.hypot(b.x - a.x, b.z - a.z) / Math.min(performance.now() - t, k * 50); })()`); for (const c of codes) await key('keyUp', c); return d; };
  const slow = await pace(['KeyW']), fast = await pace(['ShiftLeft', 'KeyW']); assert.ok(slow > 0, 'W로 걷는다'); assert.ok(fast / slow > 1.4 && fast / slow < 2.8, `Shift로 달린다: ${(fast / slow).toFixed(2)}배`);

  // 작품: 고르면 커서와 메뉴가 나오고, 움직이면 다시 붙잡는다
  const web = await run("works.find(w => w.kind === 'web').id"); await enter({ id: web }); const first = await card(); assert.ok(first, '작품 앞에서 메뉴가 나온다');
  await tap('Space'); assert.ok(await locked(), '움직이면 다시 붙잡는다'); assert.equal(await card(), '', '움직이면 메뉴가 닫힌다'); await calm();
  await click(450, 300); assert.equal(await card(), first, '가운데 작품을 누르면 메뉴가 나온다'); assert.equal(await locked(), false, '작품을 고르면 커서가 나온다'); await calm();
  for (let i = 0; i < 5; i++) { await tap('Space'); await calm(); await tap('Enter'); const s = await calm(); assert.ok([s.x, s.z].every(Number.isFinite), '제자리의 작품을 다시 골라도 위치가 깨지지 않는다'); }

  // 올라서기: 걸어서는 전시대에 막히고, 뛰면 노트북 자판, 화면 위 순서로 선다. 높이는 실제 모양에서 나온다
  await enter({ id: web }); await key('keyDown', 'KeyW'); a = await calm(); assert.equal(a.lift, 0, '걸어서는 전시대에 막힌다');
  await tap('Space'); a = await calm(); assert.ok(a.lift > .8 && a.lift < 1, `자판 위에 선다: ${a.lift}`);
  await tap('Space'); a = await calm(); await key('keyUp', 'KeyW'); assert.ok(a.lift > 2 && a.lift < 2.3, `화면 위에 선다: ${a.lift}`);
  await key('keyDown', 'KeyS'); await until(async () => { const s = await spot(); return !s.air && s.lift === 0; }, '내려오기'); await key('keyUp', 'KeyS');

  // Esc: 처음에는 커서만 나오고, 다음에 나간다
  assert.ok(await locked()); await run('document.exitPointerLock()'); await tap('Escape'); assert.equal(await run('left'), false, '커서를 꺼내는 Esc로는 나가지 않는다');
  await wait(1100); await tap('Escape'); assert.equal(await run('left'), true, '다음 Esc로 나간다');
  assert.deepEqual(errors, []); ws.close(); console.log('전시장 조작을 모두 통과했습니다.');
} finally {
  const gone = [srv, chrome].map(p => p.exitCode !== null ? null : new Promise(r => p.once('exit', r))); srv.kill(); chrome.kill(); await Promise.all(gone);
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {} // 크롬이 파일을 늦게 놓으면 임시 폴더가 남을 수 있다
}
