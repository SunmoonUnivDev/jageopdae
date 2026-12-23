import { $, $$, api, by, card, esc, file, filmSrc, inkOn, isVideo, KINDS, session } from '/app.js';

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
  const u = new URL(location); state.kind ? u.searchParams.set('kind', state.kind) : u.searchParams.delete('kind'); history.replaceState(null, '', u);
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
if (location.hash) $(location.hash)?.scrollIntoView();

// --- 3D ---
const picks = Object.keys(KINDS).map(k => works.find(w => w.kind === k)).filter(Boolean);
try {
  const { createStage } = await import('/stage.js');
  const tags = $('.tags');
  tags.innerHTML = picks.map(w => `<a href="/w/${w.id}" data-id="${w.id}"><b>${esc(w.title)}</b> <span>${KINDS[w.kind]}</span></a>`).join('');
  const hero = createStage($('#hero canvas'), {
    table: true, onPick: go,
    frame: (w, h) => w > 860 ? { cx: .655, cy: .56, fw: .66, fh: .84 } : { cx: .5, cy: w < 360 ? .76 : .73, fw: .96, fh: .5 },
    onHover: w => { for (const a of tags.children) a.classList.toggle('on', +a.dataset.id === w?.id); },
    onMove: l => { for (const { it, x, y } of l) { const a = tags.querySelector(`[data-id="${it.w.id}"]`); if (a) { a.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${it.tag ? -100 : 0}%)`; a.style.opacity = it.in > .9 ? 1 : 0; } } },
  });
  for (const a of tags.children) { a.onfocus = a.onpointerenter = () => hero.focus(+a.dataset.id); a.onblur = a.onpointerleave = () => hero.focus(null); }
  await hero.set(picks.map(w => ({ id: w.id, kind: w.kind, src: file(w.cover), video: filmSrc(w) })));
  const hold = $('.hold');
  if (hero.hasVideo()) { hold.hidden = false; let on = false; hold.onclick = () => { on = !on; hero.hold(on); hold.textContent = on ? '영상 재생하기' : '영상 멈추기'; }; }

  // 얹어 보기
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
      note.textContent = `‘${f.name}’ 이미지를 얹었습니다. 끌어서 돌려 보세요.`;
      const r = new FileReader(); r.onload = () => { try { sessionStorage.draft = JSON.stringify({ kind, image: r.result }); $('.try .go').hidden = false; } catch {} }; r.readAsDataURL(s.blob);
    } catch { note.textContent = '이 파일은 열 수 없습니다. JPG, PNG, WebP 이미지를 골라 주세요.'; }
  };
  $('.try .go').onclick = () => { try { sessionStorage.draft = JSON.stringify({ ...JSON.parse(sessionStorage.draft), kind }); } catch {} };
} catch (e) {
  // 3D를 쓸 수 없는 기기에서는 작품 그림을 그대로 보여 준다.
  console.warn(e);
  $('#hero').classList.add('flat'); $('#try').hidden = true;
  $('.tags').innerHTML = picks.map(w => `<a href="/w/${w.id}"><img src="${file(w.cover)}" alt=""><b>${esc(w.title)}</b> ${KINDS[w.kind]}</a>`).join('');
}
