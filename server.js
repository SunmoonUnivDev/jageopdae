import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { DatabaseSync } from 'node:sqlite';

const ROOT = import.meta.dirname;
const env = process.env;
const PORT = Number(env.PORT ?? 4173);
const DATA = path.resolve(env.DATA_DIR ?? path.join(ROOT, 'data'));
const FILES = path.join(DATA, 'files');
const PUBLIC = path.join(ROOT, 'public');
const DOMAIN = env.MAIL_DOMAIN ?? 'sunmoon.ac.kr';
const ADMINS = (env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
const KINDS = ['web', 'app', 'film', 'design'];
const MB = 1024 * 1024;
const LIMIT = { image: 15 * MB, video: 300 * MB, user: 2048 * MB };
const DAY = 86400e3;

fs.mkdirSync(FILES, { recursive: true });
export const db = new DatabaseSync(path.join(DATA, 'jageopdae.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL DEFAULT '', dept TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', sample INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS codes (email TEXT PRIMARY KEY, hash TEXT NOT NULL, sent INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS files (name TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, type TEXT NOT NULL, size INTEGER NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS works (
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL,
    summary TEXT NOT NULL, body TEXT NOT NULL, link TEXT NOT NULL, embed TEXT NOT NULL, tools TEXT NOT NULL, credits TEXT NOT NULL,
    cover TEXT NOT NULL, ratio REAL NOT NULL, tone TEXT NOT NULL, media TEXT NOT NULL, sample INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
`);
const get = (sql, ...a) => db.prepare(sql).get(...a);
const all = (sql, ...a) => db.prepare(sql).all(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);

// hall은 명예의 전당 등수(1, 2, 3)다. 0이면 오르지 않은 작품. 선정 기준은 아직 정하지 않아서 비워 둔다.
if (!all('PRAGMA table_info(works)').some(c => c.name === 'hall')) db.exec('ALTER TABLE works ADD COLUMN hall INTEGER NOT NULL DEFAULT 0');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }

// --- 예시 작품 -------------------------------------------------------------

function seed() {
  if (get('PRAGMA user_version').user_version) return;
  const { makers, works } = JSON.parse(fs.readFileSync(path.join(ROOT, 'samples/samples.json'), 'utf8'));
  const ids = makers.map((m, i) => run('INSERT INTO users (email,name,dept,bio,sample,created) VALUES (?,?,?,?,1,?)',
    `sample${i}@invalid`, m.name, m.dept, m.bio, Date.now()).lastInsertRowid);
  works.forEach((w, i) => {
    for (const name of new Set([w.cover, ...w.media])) {
      fs.copyFileSync(path.join(ROOT, 'samples', name), path.join(FILES, name));
      run('INSERT OR IGNORE INTO files VALUES (?,?,?,?,?)', name, ids[w.maker], typeOf(name), fs.statSync(path.join(FILES, name)).size, Date.now());
    }
    insertWork(ids[w.maker], { link: '', embed: '', ...w, media: JSON.stringify(w.media) }, 1, Date.now() - i * 3600e3);
  });
  db.exec('PRAGMA user_version = 1');
}

function removeSamples() {
  const names = all('SELECT f.name FROM files f JOIN users u ON u.id = f.user_id WHERE u.sample = 1');
  run('DELETE FROM users WHERE sample = 1');
  for (const { name } of names) fs.rmSync(path.join(FILES, name), { force: true });
  console.log('예시 작품을 모두 지웠습니다.');
}

function insertWork(userId, w, sample = 0, created = Date.now()) {
  return Number(run(`INSERT INTO works (user_id,kind,title,summary,body,link,embed,tools,credits,cover,ratio,tone,media,sample,created)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, userId, w.kind, w.title, w.summary, w.body, w.link, w.embed, w.tools, w.credits,
    w.cover, w.ratio, w.tone, w.media, sample, created).lastInsertRowid);
}

// 올리다 만 파일은 하루 뒤 서버가 켜질 때 정리한다.
function sweep() {
  run('DELETE FROM sessions WHERE expires < ?', Date.now());
  const used = new Set(all('SELECT cover, media FROM works').flatMap(w => [w.cover, ...JSON.parse(w.media)]));
  for (const { name } of all('SELECT name FROM files WHERE created < ?', Date.now() - DAY)) if (!used.has(name)) dropFile(name);
}
function dropFile(name) {
  run('DELETE FROM files WHERE name = ?', name);
  fs.rmSync(path.join(FILES, name), { force: true });
}

// --- 입력 확인 -------------------------------------------------------------

const text = (v, max, label, required) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw new Fail(400, `${label} 적어 주세요.`);
  if (s.length > max) throw new Fail(400, `${label} ${max}자 안으로 줄여 주세요.`);
  return s;
};
const url = v => {
  const s = text(v, 500, '링크를');
  if (!s) return '';
  let u; try { u = new URL(s); } catch { throw new Fail(400, '링크는 https://로 시작하는 전체 주소로 적어 주세요.'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Fail(400, '링크는 https://로 시작하는 전체 주소로 적어 주세요.');
  return u.href;
};
// 유튜브·비메오 주소만 재생용 주소로 바꾼다. 그 밖의 주소는 iframe에 넣지 않는다.
export function embedUrl(v) {
  const s = url(v);
  if (!s) return '';
  const u = new URL(s), host = u.hostname.replace(/^(www|m)\./, '');
  const yt = host === 'youtu.be' ? u.pathname.slice(1)
    : /^youtube(-nocookie)?\.com$/.test(host) ? u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] : null;
  if (yt && /^[\w-]{6,20}$/.test(yt)) return `https://www.youtube-nocookie.com/embed/${yt}`;
  const vm = /^(player\.)?vimeo\.com$/.test(host) && u.pathname.match(/(\d{5,})/)?.[1];
  if (vm) return `https://player.vimeo.com/video/${vm}`;
  throw new Fail(400, '영상 주소는 유튜브나 비메오 링크만 쓸 수 있습니다.');
}

function readWork(b, userId) {
  if (!KINDS.includes(b.kind)) throw new Fail(400, '작품 종류를 골라 주세요.');
  const mine = name => typeof name === 'string' && get('SELECT type FROM files WHERE name = ? AND user_id = ?', name, userId);
  if (!mine(b.cover)?.type.startsWith('image/')) throw new Fail(400, '대표 이미지를 올려 주세요.');
  const media = Array.isArray(b.media) ? b.media.slice(0, 12) : [];
  if (!media.every(mine)) throw new Fail(400, '올린 파일을 찾지 못했습니다. 파일을 다시 올려 주세요.');
  const embed = embedUrl(b.embed);
  if (b.kind === 'film' && !embed && !media.some(n => mine(n).type.startsWith('video/'))) throw new Fail(400, '영상 파일을 올리거나 유튜브·비메오 링크를 적어 주세요.');
  return {
    kind: b.kind, title: text(b.title, 60, '제목을', true), summary: text(b.summary, 120, '한 줄 소개를', true),
    body: text(b.body, 4000, '설명을'), tools: text(b.tools, 120, '사용한 도구를'), credits: text(b.credits, 500, '함께한 사람을'),
    link: url(b.link), embed, cover: b.cover, media: JSON.stringify([...new Set(media)]),
    ratio: Math.min(3, Math.max(0.4, Number(b.ratio) || 1)), tone: /^#[0-9a-f]{6}$/i.test(b.tone) ? b.tone : '#8a938f',
  };
}

const view = w => ({
  id: w.id, kind: w.kind, title: w.title, summary: w.summary, link: w.link, embed: w.embed, cover: w.cover, ratio: w.ratio, tone: w.tone,
  media: JSON.parse(w.media), sample: !!w.sample, created: w.created, hall: w.hall, maker: { id: w.user_id, name: w.name, dept: w.dept },
});
const LIST = 'SELECT w.*, u.name, u.dept FROM works w JOIN users u ON u.id = w.user_id';
const me = u => u && { id: u.id, email: u.email, name: u.name, dept: u.dept, bio: u.bio, link: u.link };

// --- 로그인 ----------------------------------------------------------------

const COOKIE = 'jgd';
function userOf(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)jgd=([\w-]+)/)?.[1];
  return token ? get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ?', sha(token), Date.now()) : undefined;
}
const need = req => userOf(req) ?? (() => { throw new Fail(401, '로그인이 필요합니다.'); })();

// ponytail: 메모리에만 두는 횟수 제한. 서버를 여러 대로 늘리면 DB로 옮긴다.
const hits = new Map();
function limit(key, max, ms) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(key) ?? []).filter(t => t > now - ms);
  if (list.length >= max) throw new Fail(429, '요청이 너무 잦습니다. 잠시 뒤에 다시 시도해 주세요.');
  hits.set(key, [...list, now]);
}
const ipOf = req => (env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;

async function sendCode(email, code) {
  if (!env.RESEND_API_KEY) { console.log(`\n  [로그인 코드] ${email}  →  ${code}\n`); return 'console'; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to: email, subject: `작업대 로그인 코드 ${code}`, text: `로그인 코드는 ${code}입니다. 10분 안에 입력해 주세요.\n직접 요청하지 않았다면 이 메일은 무시하셔도 됩니다.` }),
  });
  if (!r.ok) { console.error('메일 발송 실패', r.status, await r.text()); throw new Fail(502, '메일을 보내지 못했습니다. 잠시 뒤에 다시 시도해 주세요.'); }
  return 'mail';
}

// --- API -------------------------------------------------------------------

const readJson = async req => {
  let size = 0; const chunks = [];
  for await (const c of req) { if ((size += c.length) > 64 * 1024) throw new Fail(413, '내용이 너무 깁니다.'); chunks.push(c); }
  try { const v = JSON.parse(Buffer.concat(chunks)); if (v && typeof v === 'object') return v; } catch {}
  throw new Fail(400, '요청을 읽지 못했습니다.');
};

const ownWork = (id, u, adminOk) => {
  const w = get('SELECT * FROM works WHERE id = ?', id);
  if (!w) throw new Fail(404, '작품을 찾지 못했습니다.');
  if (w.user_id !== u.id && !(adminOk && ADMINS.includes(u.email))) throw new Fail(403, '내가 올린 작품만 바꿀 수 있습니다.');
  return w;
};
const cleanFiles = (before, after = { cover: '', media: '[]' }) => {
  const keep = [after.cover, ...JSON.parse(after.media)];
  for (const n of new Set([before.cover, ...JSON.parse(before.media)])) if (!keep.includes(n)) dropFile(n);
};

const routes = {
  'GET /api/me': req => ({ user: me(userOf(req)) ?? null, domain: DOMAIN }),

  // ponytail: 목록을 한 번에 보낸다. 작품이 수천 개가 되면 페이지로 나눈다.
  'GET /api/works': () => ({ works: all(`${LIST} ORDER BY w.created DESC`).map(view) }),

  'GET /api/works/:id': (req, id) => {
    const w = get(`${LIST} WHERE w.id = ?`, id);
    if (!w) throw new Fail(404, '작품을 찾지 못했습니다.');
    const u = userOf(req);
    return { work: { ...view(w), body: w.body, tools: w.tools, credits: w.credits }, mine: u?.id === w.user_id, canDelete: !!u && (u.id === w.user_id || ADMINS.includes(u.email)), canHonor: !!u && ADMINS.includes(u.email) };
  },

  'GET /api/makers/:id': (req, id) => {
    const m = get('SELECT id,name,dept,bio,link,sample FROM users WHERE id = ?', id);
    if (!m?.name) throw new Fail(404, '학생을 찾지 못했습니다.');
    return { maker: { ...m, sample: !!m.sample }, works: all(`${LIST} WHERE w.user_id = ? ORDER BY w.created DESC`, id).map(view), mine: userOf(req)?.id === m.id };
  },

  'POST /api/code': async req => {
    const email = text((await readJson(req)).email, 120, '메일 주소를', true).toLowerCase();
    if (!/^[\w.+-]+@[\w.-]+$/.test(email) || !email.endsWith('@' + DOMAIN)) throw new Fail(400, `@${DOMAIN}으로 끝나는 학교 메일을 적어 주세요.`);
    limit('ip' + ipOf(req), 20, 600e3);
    limit('mail' + email, 5, 600e3);
    const code = String(crypto.randomInt(1e6)).padStart(6, '0');
    run('INSERT OR REPLACE INTO codes (email,hash,sent) VALUES (?,?,?)', email, sha(email + code), Date.now());
    return { sent: await sendCode(email, code) };
  },

  'POST /api/login': async (req, _, res) => {
    const b = await readJson(req), email = String(b.email ?? '').trim().toLowerCase(), code = String(b.code ?? '').replace(/\D/g, '');
    const row = get('SELECT * FROM codes WHERE email = ?', email);
    if (!row || row.sent < Date.now() - 600e3 || row.tries >= 5) throw new Fail(400, '코드가 만료됐습니다. 새 코드를 받아 주세요.');
    run('UPDATE codes SET tries = tries + 1 WHERE email = ?', email);
    if (!crypto.timingSafeEqual(Buffer.from(row.hash), Buffer.from(sha(email + code)))) throw new Fail(400, '코드가 맞지 않습니다. 메일에 적힌 6자리를 다시 확인해 주세요.');
    run('DELETE FROM codes WHERE email = ?', email);
    run('INSERT OR IGNORE INTO users (email,created) VALUES (?,?)', email, Date.now());
    const u = get('SELECT * FROM users WHERE email = ?', email), token = crypto.randomBytes(32).toString('base64url');
    run('INSERT INTO sessions VALUES (?,?,?)', sha(token), u.id, Date.now() + 30 * DAY);
    res.setHeader('set-cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${env.HTTPS ? '; Secure' : ''}`);
    return { user: me(u) };
  },

  'POST /api/logout': (req, _, res) => {
    const token = req.headers.cookie?.match(/(?:^|;\s*)jgd=([\w-]+)/)?.[1];
    if (token) run('DELETE FROM sessions WHERE hash = ?', sha(token));
    res.setHeader('set-cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    return {};
  },

  'PUT /api/me': async req => {
    const u = need(req), b = await readJson(req);
    run('UPDATE users SET name=?, dept=?, bio=?, link=? WHERE id=?', text(b.name, 20, '이름을', true), text(b.dept, 30, '학과를', true), text(b.bio, 200, '소개를'), url(b.link), u.id);
    return { user: me(get('SELECT * FROM users WHERE id = ?', u.id)) };
  },

  'POST /api/upload': async req => {
    const u = need(req);
    const used = get('SELECT COALESCE(SUM(size),0) AS n FROM files WHERE user_id = ?', u.id).n;
    const tmp = path.join(FILES, crypto.randomUUID() + '.part');
    let size = 0, type;
    try {
      await pipeline(req.iterator({ destroyOnReturn: false }), async function* (source) {
        let head = Buffer.alloc(0);
        for await (const chunk of source) {
          size += chunk.length;
          if (!type) {
            head = Buffer.concat([head, chunk]);
            if (head.length < 12) continue;
            type = sniff(head);
            if (!type) throw new Fail(415, 'JPG, PNG, WebP, GIF, MP4, WebM 파일만 올릴 수 있습니다.');
          }
          const max = type.startsWith('image/') ? LIMIT.image : LIMIT.video;
          if (size > max) throw new Fail(413, `${type.startsWith('image/') ? '이미지' : '영상'}는 ${max / MB}MB까지 올릴 수 있습니다.`.replace('영상는', '영상은'));
          if (used + size > LIMIT.user) throw new Fail(413, '저장 공간 2GB를 모두 썼습니다. 안 쓰는 작품을 지운 뒤 다시 올려 주세요.');
          if (head) { yield head; head = null; } else yield chunk;
        }
        if (!type) throw new Fail(400, '빈 파일입니다.');
      }, fs.createWriteStream(tmp));
      const name = crypto.randomBytes(12).toString('hex') + EXT[type];
      fs.renameSync(tmp, path.join(FILES, name));
      run('INSERT INTO files VALUES (?,?,?,?,?)', name, u.id, type, size, Date.now());
      return { name, type };
    } catch (e) { fs.rmSync(tmp, { force: true }); req.resume(); throw e; }
  },

  'POST /api/works': async req => {
    const u = need(req);
    if (!u.name || !u.dept) throw new Fail(400, '이름과 학과를 먼저 적어 주세요.');
    return { id: insertWork(u.id, readWork(await readJson(req), u.id)) };
  },

  'PUT /api/works/:id': async (req, id) => {
    const u = need(req), before = ownWork(id, u), w = readWork(await readJson(req), u.id);
    run('UPDATE works SET kind=?,title=?,summary=?,body=?,link=?,embed=?,tools=?,credits=?,cover=?,ratio=?,tone=?,media=? WHERE id=?',
      w.kind, w.title, w.summary, w.body, w.link, w.embed, w.tools, w.credits, w.cover, w.ratio, w.tone, w.media, id);
    cleanFiles(before, w);
    return { id: Number(id) };
  },

  'PUT /api/works/:id/hall': async (req, id) => {
    if (!ADMINS.includes(need(req).email)) throw new Fail(403, '명예의 전당은 관리자만 정할 수 있습니다.');
    const { rank } = await readJson(req);
    if (![0, 1, 2, 3].includes(rank)) throw new Fail(400, '등수는 1등, 2등, 3등 가운데 골라 주세요.');
    if (!get('SELECT id FROM works WHERE id = ?', id)) throw new Fail(404, '작품을 찾지 못했습니다.');
    // 한 등수에는 한 작품만 있다. 먼저 있던 작품은 내려온다.
    if (rank) run('UPDATE works SET hall = 0 WHERE hall = ?', rank);
    run('UPDATE works SET hall = ? WHERE id = ?', rank, id);
    return { rank };
  },

  'DELETE /api/works/:id': (req, id) => {
    const w = ownWork(id, need(req), true);
    run('DELETE FROM works WHERE id = ?', id);
    cleanFiles(w);
    return {};
  },
};

// --- 파일과 화면 -----------------------------------------------------------

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/webm': '.webm' };
const TYPES = { ...Object.fromEntries(Object.entries(EXT).map(([t, e]) => [e, t])), '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const typeOf = name => TYPES[path.extname(name)] ?? 'application/octet-stream';

// 확장자나 브라우저가 보낸 형식은 믿지 않고 파일 앞부분으로 판단한다.
export function sniff(b) {
  const s = b.toString('latin1', 0, 12);
  if (s.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (s.startsWith('\x89PNG')) return 'image/png';
  if (s.startsWith('GIF8')) return 'image/gif';
  if (s.startsWith('RIFF') && s.slice(8) === 'WEBP') return 'image/webp';
  if (s.slice(4, 8) === 'ftyp' && !/^(hei|hev|mif|msf|avi|qt)/.test(s.slice(8))) return 'video/mp4';
  if (s.startsWith('\x1a\x45\xdf\xa3')) return 'video/webm';
}

const PAGES = [[/^\/$/, 'index.html'], [/^\/w\/(\d+)$/, 'work.html'], [/^\/u\/(\d+)$/, 'maker.html'], [/^\/post$/, 'post.html'], [/^\/login$/, 'login.html']];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// 카카오톡 같은 곳에 링크를 붙였을 때 제목과 그림이 보이도록 한다.
function withMeta(html, file, id, req) {
  const row = file === 'work.html' ? get(`${LIST} WHERE w.id = ?`, id) : file === 'maker.html' ? get("SELECT name AS title, dept AS summary, '' AS name FROM users WHERE id = ? AND name <> ''", id) : null;
  if (!row) return html;
  const title = [row.title, row.name].filter(Boolean).join(', '), base = `${env.HTTPS ? 'https' : 'http'}://${req.headers.host}`;
  return html.replace(/<title>.*<\/title>/, () => `<title>${esc(title)} | 작업대</title>
<meta name="description" content="${esc(row.summary)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(row.summary)}">${row.cover ? `<meta property="og:image" content="${esc(`${base}/files/${row.cover}`)}">` : ''}`);
}

const zipped = new Map();
function sendText(req, res, body, type, key) {
  res.setHeader('content-type', type);
  if (/\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    let z = key && zipped.get(key);
    if (!z) { z = zlib.gzipSync(body); if (key) zipped.set(key, z); }
    res.setHeader('content-encoding', 'gzip'); res.setHeader('vary', 'accept-encoding');
    body = z;
  }
  res.setHeader('content-length', Buffer.byteLength(body));
  res.end(req.method === 'HEAD' ? undefined : body);
}

async function sendFile(req, res, root, rel, cache) {
  const file = path.join(root, rel);
  if (!file.startsWith(root + path.sep)) throw new Fail(404, '찾지 못했습니다.');
  let stat; try { stat = fs.statSync(file); } catch {}
  if (!stat?.isFile() || !TYPES[path.extname(file)]) throw new Fail(404, '찾지 못했습니다.');
  const type = typeOf(file), tag = `"${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}"`;
  res.setHeader('cache-control', cache); res.setHeader('etag', tag);
  if (req.headers['if-none-match'] === tag) { res.statusCode = 304; return res.end(); }
  if (/^(text|image\/svg)/.test(type)) return sendText(req, res, fs.readFileSync(file), type, file + tag);
  res.setHeader('content-type', type); res.setHeader('accept-ranges', 'bytes');
  let start = 0, end = stat.size - 1;
  const m = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(end, +m[2]); } else start = Math.max(0, stat.size - +m[2]);
    if (start > end) { res.statusCode = 416; res.setHeader('content-range', `bytes */${stat.size}`); return res.end(); }
    res.statusCode = 206; res.setHeader('content-range', `bytes ${start}-${end}/${stat.size}`);
  }
  res.setHeader('content-length', end - start + 1);
  if (req.method === 'HEAD') return res.end();
  await pipeline(fs.createReadStream(file, { start, end }), res);
}

const table = Object.entries(routes).map(([k, fn]) => { const [method, p] = k.split(' '); return { method, re: new RegExp('^' + p.replace(':id', '(\\d+)') + '$'), fn }; });

async function handle(req, res) {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
  res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' data:; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'");
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.startsWith('/api/')) {
    if (req.method !== 'GET' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw new Fail(403, '다른 사이트에서 보낸 요청은 받지 않습니다.');
    for (const r of table) {
      const m = r.method === req.method && p.match(r.re);
      if (!m) continue;
      const out = await r.fn(req, m[1], res);
      res.setHeader('cache-control', 'no-store');
      return sendText(req, res, JSON.stringify(out), 'application/json; charset=utf-8');
    }
    throw new Fail(404, '찾지 못했습니다.');
  }
  if (!['GET', 'HEAD'].includes(req.method)) throw new Fail(405, '지원하지 않는 요청입니다.');
  if (p.startsWith('/files/')) return sendFile(req, res, FILES, p.slice(7), 'public, max-age=31536000, immutable');
  for (const [re, file] of PAGES) {
    const m = p.match(re);
    if (m) { res.setHeader('cache-control', 'no-cache'); return sendText(req, res, withMeta(fs.readFileSync(path.join(PUBLIC, file), 'utf8'), file, m[1], req), TYPES['.html']); }
  }
  return sendFile(req, res, PUBLIC, p.slice(1), p.endsWith('.woff2') ? 'public, max-age=31536000' : 'no-cache');
}

const server = http.createServer((req, res) => handle(req, res).catch(e => {
  const status = e instanceof Fail ? e.status : e instanceof URIError || e instanceof TypeError && e.code === 'ERR_INVALID_URL' ? 400 : 500;
  if (status === 500 && e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(e);
  if (res.headersSent) return res.destroy();
  res.statusCode = status;
  const message = e instanceof Fail ? e.message : '서버에서 문제가 생겼습니다. 잠시 뒤에 다시 시도해 주세요.';
  for (const h of ['content-length', 'content-encoding', 'etag']) res.removeHeader(h);
  if (!req.complete) res.setHeader('connection', 'close');
  if (req.url.startsWith('/api/')) return sendText(req, res, JSON.stringify({ error: message }), 'application/json; charset=utf-8');
  sendText(req, res, `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(message)}</title><link rel="stylesheet" href="/style.css"><main class="lost"><h1>${esc(message)}</h1><p><a class="btn" href="/">첫 화면으로 가기</a></p></main></html>`, TYPES['.html']);
}));

if (process.argv.includes('--remove-samples')) removeSamples();
else if (process.argv[1] === import.meta.filename) {
  seed(); sweep();
  server.listen(PORT, () => {
    console.log(`작업대가 열렸습니다: http://localhost:${PORT}`);
    if (!env.RESEND_API_KEY) console.log('메일 발송 설정이 없어 로그인 코드는 이 창에 표시됩니다.');
  });
}
