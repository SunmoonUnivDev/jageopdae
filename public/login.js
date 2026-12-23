import { $, $$, api, DEPTS, session } from '/app.js';
const raw = new URLSearchParams(location.search).get('next') ?? '/', next = /^\/(?![\/\\])/.test(raw) ? raw : '/';
const step = n => { $$('main form').forEach((f, i) => { f.hidden = i !== n; }); $(`#f${n + 1} input`).focus(); };
const submit = (sel, fn) => { const f = $(sel); f.onsubmit = async e => { e.preventDefault(); const b = $('.btn', f), err = $('.err', f); err.textContent = ''; b.disabled = true; try { await fn(Object.fromEntries(new FormData(f))); } catch (x) { err.textContent = x.message; } b.disabled = false; }; };
let email = '';
$('#dl').innerHTML = DEPTS.map(d => `<option value="${d}">`).join('');
submit('#f1', async d => {
  email = d.email; const { sent } = await api('code', 'POST', { email });
  $('.where').textContent = sent === 'mail' ? `${email}로 보냈습니다. 10분 안에 입력해 주세요.` : '아직 메일 발송이 연결되지 않았습니다. 코드는 서버를 켠 창에 표시됩니다.';
  step(1);
});
submit('#f2', async d => { const { user } = await api('login', 'POST', { email, code: d.code }); user.name ? location.assign(next) : step(2); });
submit('#f3', async d => { await api('me', 'PUT', d); location.assign(next); });
$('#again').onclick = () => step(0);
const { user } = await session;
if (user) user.name ? location.replace(next) : step(2); else $('#f1 input').focus();
