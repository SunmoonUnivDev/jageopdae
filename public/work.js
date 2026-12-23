import { $, api, card, esc, file, inkOn, isVideo, KINDS } from '/app.js';
const id = location.pathname.split('/').pop(), main = $('#main');
const para = s => esc(s).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
try {
  const { work: w, mine, canDelete, canHonor } = await api('works/' + id);
  const { works } = await api('works'), others = works.filter(o => o.id !== w.id);
  const own = others.filter(o => o.maker.id === w.maker.id), more = [...own, ...others.filter(o => o.kind === w.kind && o.maker.id !== w.maker.id)].slice(0, 6);
  const show = (n, i) => isVideo(n) ? `<video controls playsinline preload="metadata" src="${file(n)}" ${i ? '' : `poster="${file(w.cover)}"`}></video>` : `<img src="${file(n)}" alt="${esc(w.title)} ${i + 1}번째 이미지"${i ? ' loading="lazy"' : ''}>`;
  const media = [...(w.embed ? [`<iframe src="${esc(w.embed)}" title="${esc(w.title)} 영상" allow="fullscreen; picture-in-picture" allowfullscreen></iframe>`] : []), ...(w.media.length ? w.media : w.embed ? [] : [w.cover]).map(show)];
  main.innerHTML = `
    <div class="show" style="--tone:${esc(w.tone)};--ink:${inkOn(w.tone)}">
      <div class="flat">${media[0]}</div><canvas hidden role="img" aria-label="‘${esc(w.title)}’ 작품을 얹은 3D 모습"></canvas>
      <button type="button" class="turn" aria-pressed="false">3D로 돌려 보기</button>
    </div>
    <div class="wrap story">
      <div class="lead"><h1>${esc(w.title)}</h1><p>${esc(w.summary)}</p>${w.link ? `<a class="btn" href="${esc(w.link)}" target="_blank" rel="noopener nofollow ugc">${{ web: '사이트 열기', app: '앱 열기' }[w.kind] ?? '작품 링크 열기'}</a>` : ''}</div>
      <div class="body">${para(w.body)}
        <dl><div><dt>만든 사람</dt><dd><a href="/u/${w.maker.id}">${esc(w.maker.name)}</a>, ${esc(w.maker.dept)}</dd></div>
        ${w.credits ? `<div><dt>맡은 일</dt><dd>${esc(w.credits).replace(/\n/g, '<br>')}</dd></div>` : ''}${w.tools ? `<div><dt>사용한 도구</dt><dd>${esc(w.tools)}</dd></div>` : ''}
        <div><dt>종류</dt><dd>${KINDS[w.kind]}</dd></div><div><dt>올린 날</dt><dd>${new Date(w.created).toLocaleDateString('ko-KR', { dateStyle: 'long' })}</dd></div></dl>
        ${w.sample ? '<p class="hint">사이트를 보여 주려고 만든 예시 작품입니다.</p>' : ''}
        <div class="acts"><button type="button" class="text" id="copy">주소 복사하기</button>${mine ? `<a class="text" href="/post?id=${w.id}">작품 고치기</a>` : ''}${canHonor ? `<label class="rank">명예의 전당 <select id="honor">${['올리지 않음', '1등', '2등', '3등'].map((n, i) => `<option value="${i}"${i === w.hall ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}${canDelete ? '<button type="button" class="text red" id="del">작품 지우기</button>' : ''}</div><p class="note" role="status"></p>
      </div>
    </div>
    ${media.length > 1 ? `<div class="rest wrap">${media.slice(1).join('')}</div>` : ''}
    ${more.length ? `<section class="wrap more"><h2>${own.length ? `${esc(w.maker.name)}의 다른 작품` : `다른 ${KINDS[w.kind]} 작품`}</h2><ul class="grid">${(own.length ? own : more).slice(0, 6).map(card).join('')}</ul></section>` : ''}
    ${canDelete ? `<dialog><h2>‘${esc(w.title)}’ 작품을 지울까요?</h2><p>올린 파일까지 함께 지워지고 되돌릴 수 없습니다.</p><p class="err" role="alert"></p><form method="dialog" class="acts"><button type="button" class="btn red" id="yes">작품 지우기</button><button class="text">그대로 두기</button></form></dialog>` : ''}`;

  let stage; const turn = $('.turn'), cv = $('.show canvas'), flat = $('.show .flat');
  turn.onclick = async () => {
    const on = turn.getAttribute('aria-pressed') !== 'true';
    try {
      if (on && !stage) { cv.hidden = false; const { createStage } = await import('/stage.js'); stage = createStage(cv); stage.face(.55); await stage.set([{ id: 0, kind: w.kind, src: file(w.cover), video: w.media.filter(isVideo).map(file)[0] }]); }
      $('video', flat)?.pause(); cv.hidden = !on; flat.style.visibility = on ? 'hidden' : ''; turn.setAttribute('aria-pressed', on); turn.textContent = on ? '원래대로 보기' : '3D로 돌려 보기';
    } catch { cv.hidden = true; turn.disabled = true; turn.textContent = '이 기기에서는 3D를 볼 수 없습니다'; }
  };
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('.note').textContent = '주소를 복사했습니다.'; } catch { $('.note').textContent = location.href; } };
  if (canHonor) $('#honor').onchange = async e => {
    const rank = +e.target.value; e.target.disabled = true;
    try { await api(`works/${id}/hall`, 'PUT', { rank }); w.hall = rank; $('.note').textContent = rank ? `명예의 전당 ${rank}등에 올렸습니다. ${rank}등에 있던 작품은 내려옵니다.` : '명예의 전당에서 내렸습니다.'; }
    catch (x) { e.target.value = w.hall; $('.note').textContent = x.message; }
    e.target.disabled = false;
  };
  if (canDelete) {
    $('#del').onclick = () => $('dialog').showModal();
    $('#yes').onclick = async e => { e.target.disabled = true; try { await api('works/' + id, 'DELETE'); location.href = mine ? `/u/${w.maker.id}` : '/'; } catch (x) { $('dialog .err').textContent = x.message; e.target.disabled = false; } };
  }
} catch (e) { main.innerHTML = `<div class="lost"><h1>${esc(e.message)}</h1><p><a class="btn" href="/#works">다른 작품 보기</a></p></div>`; }
main.removeAttribute('aria-busy');
