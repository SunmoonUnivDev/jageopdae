// 실제 서버를 임시 폴더로 켜서 로그인, 게시, 권한을 확인한다. 실행: npm test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hallOf, layout, MAX, zones, pacer } from './public/rooms.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jgd-')); process.env.DATA_DIR = dir;
const { db, embedUrl, sniff } = await import('./server.js');

assert.equal(embedUrl('https://youtu.be/dQw4w9WgXcQ?t=3'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
assert.equal(embedUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
assert.equal(embedUrl('https://vimeo.com/76979871'), 'https://player.vimeo.com/video/76979871');
assert.equal(embedUrl('https://player.vimeo.com/video/76979871'), 'https://player.vimeo.com/video/76979871');
assert.throws(() => embedUrl('https://evil.example/embed/abcdefgh'));
assert.throws(() => embedUrl('javascript:alert(1)'));
assert.equal(sniff(Buffer.from('<svg onload=1>')), undefined);
assert.equal(sniff(Buffer.from('\0\0\0\x18ftypheic', 'latin1')), undefined);

// 전시장: 어떤 작품도 빠지거나 두 번 걸리지 않고, 안내실에서 모든 작품 앞까지 막히지 않고 걸어간다
const fake = (n, depts = ['가', '나', '나']) => Array.from({ length: n }, (_, i) => ({ id: i, kind: ['web', 'app', 'film', 'design'][i % 4], created: 100 - i, hall: i === 5 ? 2 : i === 7 ? 1 : 0, maker: { dept: depts[i % depts.length] } }));
assert.deepEqual(hallOf(fake(12)).map(w => w?.id), [7, 5, undefined]);
const main = zones(fake(12), 'main');
assert.deepEqual(main.map(z => [z.name, z.works.length]), [['신규 작품', 4], ['일반 작품', 6]]);
assert.equal(new Set(main.flatMap(z => z.works)).size, 10);
assert.deepEqual(zones(fake(12), 'dept').map(z => [z.name, z.works.length]), [['나', 8], ['가', 4]]);
assert.deepEqual(zones([], 'main').map(z => z.works.length), [0, 0]);
for (const [n, mode, depts] of [[0, 'main'], [1, 'main'], [10, 'main'], [60, 'main'], [12, 'dept'], [60, 'dept', Array.from({ length: 23 }, (_, i) => '학과' + i)]]) {
  const hall = layout(zones(fake(n, depts), mode)), seats = hall.zones.flatMap(z => z.bays.flatMap(b => b.seats)), start = [0, 7.6];
  assert.equal(seats.length, hall.zones.reduce((s, z) => s + Math.min(MAX, z.works.length), 0));
  for (const side of [-1, 1]) { const l = hall.zones.filter(z => z.side === side); if (l.length) assert.ok(Math.abs((Math.min(...l.map(z => z.a)) + Math.max(...l.map(z => z.b))) / 2 + hall.length / 2) < .01, '벽 가운데에 맞춘다'); }
  if (mode === 'main') assert.deepEqual(hall.zones.map(z => z.side), [-1, 1]);
  const walk = (from, to, why) => {
    assert.ok(hall.free(...to), why + ': 설 자리가 비어 있다');
    const way = hall.route(from, to); assert.deepEqual(way.at(-1), to); let p = from;
    for (const q of way) { assert.ok(hall.clear(p, q), why + ': 길이 막히지 않는다'); p = q; }
  };
  for (const s of seats) for (const d of [3.3, 5, 7]) {
    const a = s.ry + s.turn, p = hall.settle(s.x + Math.sin(s.ry) * 1.35 + Math.sin(a) * d, s.z + Math.cos(s.ry) * 1.35 + Math.cos(a) * d), why = `${mode} ${n} ${s.x},${s.z} ${d}`;
    walk(start, p, why); if (d === 5) walk(p, start, why);
  }
  for (const z of hall.zones) walk(start, hall.settle(z.side * 11.2, z.mid), z.name);
  for (const x of [0, -2.35, 2.35]) for (const s of [-1, 1]) walk(start, hall.settle(x, hall.stage.z + s * 4.6), '명예의 전당');
  for (const [x, z] of [[0, hall.stage.z], [5, -hall.length / 2], [40, 5], [-60, -200], [0, -hall.length - 1]]) walk(start, hall.settle(x, z), '막힌 곳');
  assert.ok(!hall.free(1, hall.stage.z), '바닥을 눌러서는 무대 위로 가지 않는다'); assert.ok(!hall.free(4, -hall.length / 2), '물 위로는 걸을 수 없다'); assert.ok(hall.clear([0, -5], [0, 3 - hall.length]), '정원을 가로질러 명예의 전당이 보인다');
}

// 뛰어서 올라서기: 의자, 전시대, 전시품 위에 차례로 서고, 걸어서는 부딪힌다. 1.4m는 hall.js의 점프 높이
{
  // 노트북과 휴대폰을 흉내 낸 크기. 실제 모양은 test-hall.js가 본다
  const shapes = { web: [[-1.65, 1.65, -1.08, 1.08, .115], [-1.65, 1.65, -1.65, -1.05, 2.14]], app: [[-.46, .46, -.23, .27, .16], [-.53, .53, -.6, .15, 2.2]] }, hall = layout(zones(fake(12), 'main'), [], w => shapes[w.kind]), seat = kind => hall.zones.flatMap(z => z.bays.flatMap(b => b.seats)).find(s => s.w.kind === kind), J = 1.4;
  const climb = (x, z, ...tops) => { let y = 0; for (const top of tops) { assert.ok(!hall.open(x, z, y, [0, -5]), '걸어서는 막힌다'); const next = hall.ground(x, z, y + J); assert.ok(Math.abs(next - top) < .02, `${next} ≠ ${top}`); y = next; } assert.ok(hall.open(x, z, y, [0, -5])); };
  climb(hall.benches[0].x, hall.benches[0].z, .475);
  const web = seat('web'), app = seat('app'), out = (s, d) => s.x - Math.sign(s.x) * d; climb(out(web, 2.4), web.z, .8); climb(out(web, 1.4), web.z, .871); climb(out(web, .6), web.z, .8 + .115 * .62, .8 + 2.14 * .62); climb(out(app, 1.35), app.z, .8 + .16 * .72, .8 + 2.2 * .72);
  const film = seat('film'); assert.ok(hall.open(out(film, .5), film.z, 0, [0, -5]), '걸린 작품 밑은 지나간다'); assert.ok(hall.ground(out(film, .5), film.z, 3.1) > 3, '걸린 작품 위에 선다');
  assert.equal(hall.ground(0, hall.stage.z + 1.7, 0), .18, '무대는 걸어서 오른다'); assert.ok(hall.ground(0, hall.stage.z, .18 + J) > 1.2);
  const c = hall.columns[0]; assert.ok(!hall.open(c.x, c.z, 3, [0, -5]), '기둥은 넘지 못한다'); assert.ok(!hall.open(5, -hall.length / 2, 1, [0, -5]), '물 위로는 뛰지 못한다');
}

// 화질 자동 조절: 빠르면 그대로, 화질이 원인이면 낮추고, 원인이 아니면 되돌린다.
const pace = (time, steps = 5) => { const seen = [], p = pacer(steps, n => seen.push(n)); for (let i = 0; i < 2000; i++) p.mark(time(p.level)); return [p.level, seen]; };
assert.deepEqual(pace(() => 16.7), [0, []]);
assert.deepEqual(pace(l => 16.7 + Math.max(0, 2 - l) * 8), [2, [1, 2]]);
assert.deepEqual(pace(() => 33.3), [0, [1, 2, 3, 4, 0]]);
assert.equal(pace(l => 90 - l * 12)[0], 4);

db.close();
const PORT = 4300 + Math.floor(Math.random() * 500), base = `http://localhost:${PORT}`;
const { RESEND_API_KEY, ...clean } = process.env;
const srv = spawn(process.execPath, ['server.js'], { cwd: import.meta.dirname, env: { ...clean, PORT, DATA_DIR: dir, ADMIN_EMAILS: 'admin@sunmoon.ac.kr' } });
let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.pipe(process.stderr);
const until = async f => { for (let i = 0; i < 100; i++) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 50)); } throw new Error('시간 초과\n' + log); };

const call = async (method, p, body, cookie, headers = {}) => {
  const raw = Buffer.isBuffer(body), r = await fetch(base + p, { method, headers: { ...(cookie && { cookie }), ...headers }, body: raw ? body : body && JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null), cookie: r.headers.get('set-cookie')?.split(';')[0], headers: r.headers };
};
const login = async email => {
  assert.equal((await call('POST', '/api/code', { email })).body.sent, 'console');
  const code = await until(() => log.match(new RegExp(`${email.replace(/\./g, '\\.')}  →  (\\d{6})`))?.[1]);
  const bad = await call('POST', '/api/login', { email, code: code === '000000' ? '111111' : '000000' }); assert.equal(bad.status, 400);
  const r = await call('POST', '/api/login', { email, code }); assert.equal(r.status, 200); assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  assert.equal((await call('POST', '/api/login', { email, code })).status, 400, '코드는 한 번만 쓸 수 있다');
  return r.cookie;
};

try {
  await until(() => log.includes('열렸습니다'));
  const jpg = fs.readFileSync('samples/chair.jpg');

  // 구경은 로그인 없이
  const list = await call('GET', '/api/works'); assert.equal(list.body.works.length, 10);
  assert.ok(!JSON.stringify(list.body).includes('@'), '메일 주소는 공개하지 않는다');
  for (const p of ['/', '/w/1', '/u/1', '/post', '/login', '/files/chair.jpg']) assert.equal((await fetch(base + p)).status, 200, p);
  assert.match(await (await fetch(base + '/w/1')).text(), /og:image/);
  assert.equal((await call('GET', '/w/999')).status, 200); assert.equal((await call('GET', '/api/works/999')).status, 404);
  for (const p of ['/files/..%2fjageopdae.db', '/..%2fserver.js', '/files/%2e%2e%2fjageopdae.db']) assert.equal((await fetch(base + p)).status, 404, p);
  const part = await fetch(base + '/files/ball.mp4', { headers: { range: 'bytes=0-99' } }); assert.equal(part.status, 206); assert.equal((await part.arrayBuffer()).byteLength, 100);

  // 게시는 로그인해야
  assert.equal((await call('POST', '/api/upload', jpg)).status, 401);
  assert.equal((await call('POST', '/api/works', {})).status, 401);
  assert.equal((await call('DELETE', '/api/works/1')).status, 401);
  assert.equal((await call('POST', '/api/code', { email: 'a@gmail.com' })).status, 400);
  assert.equal((await call('POST', '/api/code', { email: 'a@evil-sunmoon.ac.kr' })).status, 400);

  const a = await login('kim@sunmoon.ac.kr'), b = await login('lee@sunmoon.ac.kr'), admin = await login('admin@sunmoon.ac.kr');
  const cover = (await call('POST', '/api/upload', jpg, a)).body.name; assert.match(cover, /^[0-9a-f]{24}\.jpg$/);
  assert.equal((await call('POST', '/api/upload', Buffer.from('<html><script>alert(1)</script>'), a)).status, 415);
  const work = { kind: 'design', title: '<b>의자</b>', summary: '앉는 것', cover, ratio: 1.33, tone: '#abcdef', media: [cover] };
  assert.equal((await call('POST', '/api/works', work, a)).status, 400, '이름이 있어야 한다');
  for (const [c, name] of [[a, '김선문'], [b, '이아산']]) assert.equal((await call('PUT', '/api/me', { name, dept: '디자인학부' }, c)).status, 200);
  assert.equal((await call('POST', '/api/works', work, b)).status, 400, '남의 파일은 쓸 수 없다');
  assert.equal((await call('POST', '/api/works', { ...work, link: 'javascript:alert(1)' }, a)).status, 400);
  assert.equal((await call('POST', '/api/works', { ...work, kind: 'film' }, a)).status, 400, '영상에는 영상이 있어야 한다');
  assert.equal((await call('POST', '/api/works', work, a, { origin: 'https://evil.example' })).status, 403);
  const { id } = (await call('POST', '/api/works', work, a)).body; assert.ok(id);
  assert.ok(!(await (await fetch(`${base}/w/${id}`)).text()).includes('<b>의자'), '제목의 태그는 글자로 바뀐다');

  assert.equal((await call('PUT', `/api/works/${id}`, { ...work, title: '남의 것' }, b)).status, 403);
  assert.equal((await call('DELETE', `/api/works/${id}`, null, b)).status, 403);
  assert.equal((await call('PUT', `/api/works/${id}`, { ...work, title: '새 의자' }, a)).status, 200);
  assert.equal((await call('GET', `/api/works/${id}`)).body.work.title, '새 의자');
  assert.equal(list.body.works.filter(w => w.hall).length, 0, '명예의 전당은 비어 있다');
  assert.equal((await call('PUT', `/api/works/${id}/hall`, { rank: 1 })).status, 401);
  assert.equal((await call('PUT', `/api/works/${id}/hall`, { rank: 1 }, a)).status, 403, '내 작품도 스스로 명예의 전당에 올릴 수 없다');
  assert.equal((await call('PUT', `/api/works/${id}/hall`, { rank: 1 }, admin)).status, 200);
  assert.equal((await call('PUT', `/api/works/${id}`, { ...work, title: '새 의자' }, a)).status, 200);
  assert.ok((await call('GET', `/api/works/${id}`)).body.work.hall > 0, '작품을 고쳐도 명예의 전당에 남는다');
  assert.equal((await call('PUT', `/api/works/${id}/hall`, { rank: 4 }, admin)).status, 400);
  assert.equal((await call('PUT', '/api/works/1/hall', { rank: 1 }, admin)).status, 200);
  assert.equal((await call('GET', `/api/works/${id}`)).body.work.hall, 0, '한 등수에는 한 작품만 있다');
  assert.equal((await call('PUT', '/api/works/999/hall', { rank: 1 }, admin)).status, 404);
  assert.equal((await call('DELETE', `/api/works/${id}`, null, admin)).status, 200, '관리자는 지울 수 있다');
  assert.ok(!fs.existsSync(path.join(dir, 'files', cover)), '작품을 지우면 파일도 지운다');

  await call('POST', '/api/logout', null, a); assert.equal((await call('GET', '/api/me', null, a)).body.user, null);
  console.log('모두 통과했습니다.');
} finally {
  srv.kill(); await new Promise(r => srv.once('exit', r)); fs.rmSync(dir, { recursive: true, force: true });
}
