import { $, $$, api, by, card, esc, file, filmSrc, inkOn, KINDS, LIVE } from '/app.js';
import { hallOf } from '/rooms.js';

const THINGS = { web: '노트북', app: '휴대폰', film: 'TV', design: '보드' };
const { works } = await api('works').catch(e => { $('.found').textContent = e.message; return { works: [] }; });
const go = w => { location.href = `/w/${w.id}`; };

// --- 모든 작품 ---
const state = { kind: new URLSearchParams(location.search).get('kind') ?? '', q: '' };
const match = (w, q) => `${w.title} ${w.summary} ${w.maker.name} ${w.maker.dept} ${KINDS[w.kind]}`.toLowerCase().includes(q);
$('.kinds').innerHTML = [['', '전체'], ...Object.entries(KINDS)].map(([k, n]) => `<button type="button" data-k="${k}">${n} <span>${k ? works.filter(w => w.kind === k).length : works.length}</span></button>`).join('');
function list() {
  const q = state.q.trim().toLowerCase(), found = works.filter(w => (!state.kind || w.kind === state.kind) && (!q || match(w, q)));
  for (const b of $$('.kinds button')) b.setAttribute('aria-pressed', b.dataset.k === state.kind);
  $('.grid').innerHTML = found.map(card).join('');
  $('.found').innerHTML = found.length ? (q ? `‘${esc(state.q.trim())}’ 작품 ${found.length}개` : '')
    : works.length ? '맞는 작품이 없습니다. <button type="button" class="text" id="reset">전체 작품 보기</button>' : '아직 올라온 작품이 없습니다. <a class="text" href="/post">첫 작품 올리기</a>';
  const u = new URL(location); state.kind ? u.searchParams.set('kind', state.kind) : u.searchParams.delete('kind'); history.replaceState(history.state, '', u);
}
$('.bar form').onsubmit = e => e.preventDefault();
$('.kinds').onclick = e => { const b = e.target.closest('button'); if (b) { state.kind = b.dataset.k; list(); } };
$('#q').oninput = e => { state.q = e.target.value; list(); };
$('.found').onclick = e => { if (e.target.id === 'reset') { state.kind = state.q = $('#q').value = ''; list(); $('#q').focus(); } };
list();

// --- 상영 ---
const films = works.filter(w => w.kind === 'film' && filmSrc(w));
function screen(w) {
  $('.cinema .screen').innerHTML = `<video controls playsinline preload="metadata" poster="${file(w.cover)}" src="${filmSrc(w)}" aria-label="${esc(w.title)}"></video>`;
  $('.cinema h2').textContent = w.title; $('.cinema .sum').textContent = `${w.summary}. ${w.maker.name}, ${w.maker.dept}`; $('.cinema a').href = `/w/${w.id}`;
  for (const b of $$('.reel button')) b.setAttribute('aria-pressed', +b.dataset.id === w.id);
}
if (films.length) {
  $('#films').hidden = false;
  $('.reel').innerHTML = films.length > 1 ? films.slice(0, 5).map(w => `<button type="button" data-id="${w.id}"><img src="${file(w.cover)}" alt=""><span>${esc(w.title)}</span></button>`).join('') : '';
  $('.reel').onclick = e => { const b = e.target.closest('button'); if (b) { screen(films.find(w => w.id === +b.dataset.id)); $('.cinema video').play().catch(() => {}); } };
  screen(films[films.length > 1 ? 1 : 0]);
}

// --- 디자인 한 점 크게 ---
const designs = works.filter(w => w.kind === 'design'), big = designs[1] ?? designs[0];
if (big) {
  const s = $('#closeup'); s.hidden = false; s.style.cssText = `--tone:${big.tone};--ink:${inkOn(big.tone)}`;
  s.innerHTML = `<img src="${file(big.cover)}" alt="${esc(big.title)}. ${esc(big.summary)}" loading="lazy"><div><h2>${esc(big.title)}</h2><p>${esc(big.summary)}</p><p>${by(big)}</p><a class="text" href="/w/${big.id}">작품 자세히 보기</a></div>`;
}

// --- 학과, 만든 사람 ---
const group = f => [...works.reduce((m, w) => m.set(f(w), [...(m.get(f(w)) ?? []), w]), new Map())].sort((a, b) => b[1].length - a[1].length);
$('.depts ul').innerHTML = group(w => w.maker.dept).map(([d, l]) => `<li><button type="button" data-d="${esc(d)}">${esc(d)}<span>${l.length}<i class="hide">개 작품</i></span></button></li>`).join('');
$('.depts ul').onclick = e => { const b = e.target.closest('button'); if (!b) return; state.kind = ''; state.q = $('#q').value = b.dataset.d; list(); $('#works').scrollIntoView(); $('#q').focus({ preventScroll: true }); };
$('.makers ul').innerHTML = group(w => w.maker.id).slice(0, 24).map(([id, l]) => `<li><a href="/u/${id}"><span><b>${esc(l[0].maker.name)}</b>${esc(l[0].maker.dept)}</span><span class="strip">${l.slice(0, 5).map(w => `<img src="${file(w.cover)}" alt="${esc(w.title)}" loading="lazy" style="--r:${w.ratio}">`).join('')}</span></a></li>`).join('');
for (const id of ['depts', 'makers']) $('#' + id).hidden = !works.length;
if (location.hash && location.hash !== '#hall') $(location.hash)?.scrollIntoView();

// --- 명예의 전당: 가운데 1등, 왼쪽 2등, 오른쪽 3등. 정하지 않은 자리는 비워 둔다 ---
const seats = hallOf(works), honored = seats.filter(Boolean);
const plate = (w, i) => w ? `<a href="/w/${w.id}"><b>${i + 1}등 ${esc(w.title)}</b><span>${esc(w.maker.name)}</span></a>` : `<p><b>${i + 1}등</b>비어 있음</p>`;
try {
  const { createStage } = await import('/stage.js');
  const tags = $('.tags');
  tags.innerHTML = seats.map(plate).join('');
  const hero = createStage($('#hero canvas'), {
    honor: true, onPick: go,
    frame: w => w > 860 ? { cx: .655, cy: .56, fw: .64, fh: .8 } : { cx: .5, cy: .69, fw: .96, fh: .56 },
    onHover: w => [...tags.children].forEach((a, i) => a.classList.toggle('on', !!w && seats[i]?.id === w.id)),
    onMove: l => l.forEach(({ x, y }, i) => { tags.children[i].style.cssText = `transform: translate(${x}px, ${y}px) translate(-50%, -50%); opacity: 1`; }),
  });
  [...tags.children].forEach((a, i) => { if (!seats[i]) return; a.onfocus = a.onpointerenter = () => hero.focus(seats[i].id); a.onblur = a.onpointerleave = () => hero.focus(null); });
  await hero.set(honored.map(w => ({ id: w.id, spot: w.hall - 1, kind: w.kind, src: file(w.cover), video: filmSrc(w) })));
  const hold = $('.hold');
  if (hero.hasVideo()) { hold.hidden = false; let on = false; hold.onclick = () => { on = !on; hero.hold(on); hold.textContent = on ? '영상 재생하기' : '영상 멈추기'; }; }

  // 전시장에 걸어 보기
  let kind = 'app', own = null, stage, turned = 0;
  const things = $('.try .things');
  things.innerHTML = Object.entries(THINGS).map(([k, n]) => `<label><input type="radio" name="thing" value="${k}"${k === kind ? ' checked' : ''}><span>${n}</span></label>`).join('');
  const place = () => { const w = own ? null : works.filter(w => w.kind === kind).at(-1) ?? works[0]; if (!own && !w) return; return stage.set([{ id: 0, kind, src: own ?? file(w.cover) }]); };
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); stage = createStage($('.try canvas'), { frame: w => w > 860 ? { cx: .28, cy: .52, fw: .5, fh: .84 } : { cx: .5, cy: .5, fw: .94, fh: .94 } }); stage.face(.5); place(); }, { rootMargin: '400px' }).observe($('.try'));
  things.onchange = e => { kind = e.target.value; place(); };
  $('#spin').onclick = () => { turned = (turned + 1) % 4; stage?.face([.5, -.5, -1.2, 1.2][turned]); };
  $('.try input[type=file]').onchange = async e => {
    const f = e.target.files[0], note = $('.try .note'); if (!f) return;
    try {
      const { shrink } = await import('/image.js'), s = await shrink(f);
      if (own) URL.revokeObjectURL(own); own = URL.createObjectURL(s.blob); await place();
      note.textContent = `‘${f.name}’ 이미지를 띄웠습니다. 끌어서 돌려 보세요.`;
      const r = new FileReader(); r.onload = () => { try { sessionStorage.draft = JSON.stringify({ kind, image: r.result }); $('.try .go').hidden = !LIVE; } catch {} }; r.readAsDataURL(s.blob);
    } catch { note.textContent = '이 파일은 열 수 없습니다. JPG, PNG, WebP 이미지를 골라 주세요.'; }
  };
  $('.try .go').onclick = () => { try { sessionStorage.draft = JSON.stringify({ ...JSON.parse(sessionStorage.draft), kind }); } catch {} };
} catch (e) {
  // 3D를 쓸 수 없는 기기에서는 작품 그림을 그대로 보여 준다.
  console.warn(e);
  $('#hero').classList.add('flat'); $('#try').hidden = true;
  $('.tags').innerHTML = honored.map(w => `<a href="/w/${w.id}"><img src="${file(w.cover)}" alt=""><b>${esc(w.title)}</b></a>`).join('');
}

// --- 전시장: 주소 뒤에 #hall이 붙어 있는 동안 화면 전체를 덮는다 ---
const box = $('#hall'), rest = ['#head', '#main', '#foot'].map(s => $(s));
let hall = null, entered = false, opening = false;
function leave() {
  if (location.hash !== '#hall') return;
  if (entered) history.back(); else { history.replaceState(null, '', location.pathname + location.search); sync(); }
}
async function sync() {
  const on = location.hash === '#hall';
  box.hidden = !on; document.documentElement.classList.toggle('inhall', on); for (const el of rest) el.inert = on;
  if (!on) { hall?.destroy(); hall = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (entered) $('.hero .btn').focus({ preventScroll: true }); entered = false; return; }
  if (hall || opening) return;
  opening = true; box.innerHTML = '<p class="wait">전시장 문을 여는 중입니다.</p>';
  try {
    const { createHall } = await import('/hall.js'); let start; try { start = JSON.parse(sessionStorage.hall); } catch {}
    hall = await createHall(box, works, { start, onLeave: leave }); if (location.hash !== '#hall') { hall.destroy(); hall = null; }
  } catch (e) { console.warn(e); box.innerHTML = '<div class="wait"><p>이 기기에서는 3D 전시장을 열 수 없습니다. 작품 목록에서는 모두 볼 수 있습니다.</p><button type="button" class="btn">작품 목록으로 가기</button></div>'; $('.btn', box).onclick = () => { location.hash = '#works'; }; }
  opening = false;
}
// 전체 화면은 누른 순간에만 켤 수 있다. 아이폰처럼 지원하지 않으면 화면을 덮는 것으로 대신한다.
document.addEventListener('click', e => { if (!e.target.closest('a[href$="#hall"]')) return; entered = true; delete sessionStorage.hall; box.hidden = false; box.requestFullscreen?.().catch(() => {}); });
// 작품 화면으로 넘어가면서 전체 화면이 풀린 것은 나가기로 치지 않는다.
let away = false;
addEventListener('pagehide', () => { away = true; }); addEventListener('pageshow', () => setTimeout(() => { away = false; }, 500));
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !away && !hall?.freed()) leave(); });
addEventListener('popstate', sync); sync();
