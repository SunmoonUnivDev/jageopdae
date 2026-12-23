import { $, $$, API, api, esc, file, isVideo, KINDS, session } from '/app.js';
import { frameOf, shrink } from '/image.js';

const form = $('#form'), f = form.elements, err = $('.err'), editId = new URLSearchParams(location.search).get('id');
const { user } = await session;
if (!user?.name) location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));

let cover = null, autoCover = true, media = [], stage, busy = 0, dirty = false;
$('.things').innerHTML = Object.entries(KINDS).map(([k, n], i) => `<label><input type="radio" name="kind" value="${k}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('');

async function preview() {
  if (!cover) return;
  $('.empty').hidden = true;
  try { stage ??= await import('/stage.js').then(m => { const s = m.createStage($('.seat canvas')); s.face(.4); return s; }); await stage.set([{ id: 0, kind: f.kind.value, src: cover.url }]); }
  catch { $('.seat').innerHTML = `<img src="${cover.url}" alt="대표 이미지">`; }
}
function fields() { for (const el of $$('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(f.kind.value); }
form.onchange = e => { dirty = true; if (e.target.name === 'kind') { fields(); preview(); } };

// 올라간 양을 보여 주려고 fetch 대신 XHR을 쓴다.
const send = (blob, onProgress) => new Promise((ok, no) => {
  const x = new XMLHttpRequest(); x.open('POST', API + 'upload'); x.responseType = 'json';
  x.upload.onprogress = e => onProgress?.(e.loaded / e.total);
  x.onload = () => x.status === 200 ? ok(x.response) : no(new Error(x.response?.error ?? '올리지 못했습니다. 다시 시도해 주세요.'));
  x.onerror = () => no(new Error('연결이 끊겼습니다. 다시 시도해 주세요.')); x.send(blob);
});

async function setCover(make, auto) {
  const st = $('#coverState'); busy++; st.textContent = '대표 이미지를 올리는 중입니다.';
  try { const s = await make(); const { name } = await send(s.blob); cover = { name, ratio: s.ratio, tone: s.tone, url: URL.createObjectURL(s.blob) }; autoCover = auto; st.textContent = auto ? '첫 번째 파일에서 가져왔습니다. 다른 이미지로 바꿔도 됩니다.' : '대표 이미지를 올렸습니다.'; await preview(); }
  catch (e) { st.textContent = e.message?.match(/[가-힣]/) ? e.message : '이 이미지는 열 수 없습니다. JPG, PNG, WebP 파일을 골라 주세요.'; }
  busy--;
}
$('#cover').onchange = e => { const x = e.target.files[0]; if (x) setCover(() => shrink(x), false); e.target.value = ''; };

function files() {
  $('.files').innerHTML = media.map((m, i) => `<li><span>${esc(m.label)}</span><span class="${m.error ? 'bad' : ''}">${m.error ? esc(m.error) : m.name ? '올렸습니다' : `${Math.round(m.p * 100)}%`}</span><button type="button" class="text" data-i="${i}" aria-label="${esc(m.label)} 빼기">빼기</button></li>`).join('');
}
$('.files').onclick = e => { const b = e.target.closest('button'); if (b) { media.splice(+b.dataset.i, 1); files(); } };
$('#media').onchange = async e => {
  const list = [...e.target.files]; e.target.value = ''; err.textContent = '';
  if (media.length + list.length > 12) { err.textContent = '작품 파일은 12개까지 올릴 수 있습니다.'; list.length = 12 - media.length; }
  for (const x of list) {
    const video = x.type.startsWith('video/'), max = video ? 300 : 15, m = { label: x.name, p: 0 }; media.push(m); files();
    if (x.size > max * 1024 * 1024) { m.error = `${max}MB를 넘습니다`; files(); continue; }
    busy++;
    if (!cover) await setCover(() => video ? frameOf(x) : shrink(x), true);
    try { Object.assign(m, await send(x, p => { m.p = p; files(); })); } catch (z) { m.error = z.message; }
    busy--; files();
  }
};

form.onsubmit = async e => {
  e.preventDefault(); err.textContent = '';
  const bad = (msg, el) => { err.textContent = msg; el?.focus(); };
  if (!f.title.value.trim()) return bad('제목을 적어 주세요.', f.title);
  if (!f.summary.value.trim()) return bad('한 줄 소개를 적어 주세요.', f.summary);
  if (busy) return bad('파일을 아직 올리는 중입니다. 다 올라가면 다시 눌러 주세요.');
  if (!cover) return bad('대표 이미지를 골라 주세요.', $('#cover'));
  if (media.some(m => m.error)) return bad('올리지 못한 파일이 있습니다. 빼거나 다시 올려 주세요.');
  const kind = f.kind.value, b = $('.acts .btn'); b.disabled = true;
  const body = { ...Object.fromEntries(new FormData(form)), kind, embed: kind === 'film' ? f.embed.value : '', link: kind === 'film' ? '' : f.link.value, cover: cover.name, ratio: cover.ratio, tone: cover.tone, media: media.map(m => m.name) };
  try { const { id } = await api(editId ? 'works/' + editId : 'works', editId ? 'PUT' : 'POST', body); dirty = false; delete sessionStorage.draft; location.href = '/w/' + id; }
  catch (x) { bad(x.message); b.disabled = false; if (x.status === 401) err.innerHTML = '로그인이 풀렸습니다. <a href="/login" target="_blank">새 창에서 로그인</a>한 뒤 다시 눌러 주세요.'; }
};
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

if (editId) {
  $('h1').textContent = '작품 고치기'; $('.acts .btn').textContent = '고친 내용 저장하기'; document.title = '작품 고치기 | 작업대';
  try {
    const { work: w, mine } = await api('works/' + editId); if (!mine) throw new Error('내가 올린 작품만 고칠 수 있습니다.');
    for (const k of ['title', 'summary', 'body', 'link', 'embed', 'tools', 'credits', 'kind']) f[k].value = w[k];
    cover = { name: w.cover, ratio: w.ratio, tone: w.tone, url: file(w.cover) }; $('#cover').parentElement.firstChild.textContent = '대표 이미지 바꾸기';
    media = w.media.map((name, i) => ({ name, label: `${isVideo(name) ? '영상' : '이미지'} ${i + 1}` })); files();
  } catch (x) { form.innerHTML = `<h1>${esc(x.message)}</h1><p><a class="btn" href="/">첫 화면으로 가기</a></p>`; }
} else if (sessionStorage.draft) {
  // 첫 화면에서 얹어 본 이미지를 이어받는다.
  try { const d = JSON.parse(sessionStorage.draft); f.kind.value = d.kind; const blob = await (await fetch(d.image)).blob(); await setCover(() => shrink(blob), false); } catch {}
}
fields(); preview();
