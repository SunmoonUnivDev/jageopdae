// 서버 없이 구경만 되는 사이트를 _site 폴더에 만든다. 실행: npm run pages
// 진짜 서버를 빈 폴더로 켜고 화면과 API 답을 파일로 받아 적는다. 그래서 예시 작품만 담긴다.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SITE = process.env.SITE_URL ?? 'https://sunmoonunivdev.github.io/jageopdae', BASE = new URL(SITE).pathname.replace(/\/$/, '');
const ROOT = import.meta.dirname, OUT = path.join(ROOT, '_site'), PORT = 4199, HOST = `http://localhost:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jgd-pages-'));
const { ADMIN_EMAILS, RESEND_API_KEY, HTTPS, ...clean } = process.env;

const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('바꿀 곳을 찾지 못했습니다: ' + a); return s.replace(a, () => b); };
// 따옴표 바로 뒤의 / 를 하위 주소로 바꾼다. split('/')는 주소가 아니므로 둔다.
const rebase = s => s.replaceAll(HOST, new URL(SITE).origin).replaceAll(new URL(SITE).origin + '/files/', SITE + '/files/')
  .replace(/(?<!split\()(["'`])\/(?=["'`#?]|(?:files|api|vendor|w|u)\/|post\b|login\b|\w+\.(?:js|css|svg)\b)/g, `$1${BASE}/`);
const write = (rel, body) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };

const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...clean, PORT, DATA_DIR: dir }, stdio: ['ignore', 'ignore', 'inherit'] });
try {
  for (let i = 0; ; i++) { try { await fetch(HOST); break; } catch (e) { if (i > 50) throw e; await new Promise(r => setTimeout(r, 100)); } }
  const page = async p => { const r = await fetch(HOST + p); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.text(); };

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'public'), OUT, { recursive: true });
  fs.cpSync(path.join(dir, 'files'), path.join(OUT, 'files'), { recursive: true });
  for (const f of ['login.html', 'login.js', 'post.html', 'post.js', 'work.html', 'maker.html']) fs.rmSync(path.join(OUT, f));
  for (const f of fs.readdirSync(OUT).filter(f => f.endsWith('.js'))) {
    let s = fs.readFileSync(path.join(OUT, f), 'utf8');
    if (f === 'app.js') s = swap(s, 'export const LIVE = true;', 'export const LIVE = false;');
    write(f, rebase(s));
  }

  let home = await page('/');
  home = swap(home, '졸업하기 전에 하나는 올려 두세요', '작품 올리기는 준비 중입니다');
  home = swap(home, '<a class="btn dark" href="/post">내 작품 올리기</a>', '<p style="margin-block:1.5rem">지금은 예시 작품만 구경할 수 있습니다. 준비가 끝나면 아래처럼 올릴 수 있습니다.</p>').replace(/(<dl>[\s\S]*?<\/dl>)\s*(<p[^>]*>지금은[^<]*<\/p>)/, '$2\n      $1');
  write('index.html', rebase(home));
  write('404.html', rebase(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>찾지 못했습니다 | 작업대</title><link rel="stylesheet" href="/vendor/wanted/WantedSansVariable.css"><link rel="stylesheet" href="/vendor/gasoek/font.css"><link rel="stylesheet" href="/style.css"><main class="lost"><h1>찾지 못했습니다.</h1><p><a class="btn" href="/">첫 화면으로 가기</a></p></main></html>`));

  const { works } = JSON.parse(await page('/api/works'));
  write('api/me.json', JSON.stringify({ user: null }));
  write('api/works.json', JSON.stringify({ works }));
  for (const [p, api, ids] of [['w', 'works', works.map(w => w.id)], ['u', 'makers', works.map(w => w.maker.id)]]) for (const id of new Set(ids)) {
    write(`${p}/${id}.html`, rebase(await page(`/${p}/${id}`)));
    write(`api/${api}/${id}.json`, await page(`/api/${api}/${id}`));
  }

  // 화면과 스크립트가 가리키는 파일이 모두 있는지 확인한다.
  for (const f of fs.readdirSync(OUT, { recursive: true }).filter(f => /\.(html|js)$/.test(f) && !f.startsWith('vendor'))) {
    const s = fs.readFileSync(path.join(OUT, f), 'utf8');
    for (const [, u] of s.matchAll(/(?:from |import\(|src=|href=|content=)["']((?:https:\/\/[^/"']+)?\/[^"'#?$]*)["']/g)) {
      const p = u.replace(new URL(SITE).origin, '');
      if (p.startsWith('https:')) continue;
      if (!p.startsWith(BASE + '/')) throw new Error(`${f}: 하위 주소가 빠짐 ${u}`);
      const rel = p.slice(BASE.length + 1) || 'index.html';
      if (rel !== 'post' && !fs.existsSync(path.join(OUT, rel))) throw new Error(`${f}: 없는 파일 ${u}`);
    }
  }
  console.log(`_site에 작품 ${works.length}점을 담았습니다.`);
} finally {
  const gone = new Promise(r => srv.once('exit', r)); srv.kill(); await gone;
  fs.rmSync(dir, { recursive: true, force: true });
}
