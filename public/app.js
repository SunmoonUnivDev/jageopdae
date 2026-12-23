// 모든 화면이 함께 쓰는 것들
export const KINDS = { web: '웹', app: '앱', film: '영상', design: '디자인' };
export const DEPTS = ['AI소프트웨어학과', '컴퓨터공학부', '디자인학부', '영화영상학과', '디지털콘텐츠학과', '미디어커뮤니케이션학부', 'IT경영학과', '전자공학과', '지능로봇공학과', '건축학부', '기계공학과', '미래자동차공학부', '디스플레이반도체공학과', '반도체소재공학과', '산업경영공학과', '소방방재안전학과', '사학과', '경찰행정법학과', '상담심리학과', '사회복지학과', '경영학과', '글로벌경제학과', '관광호텔경영학과', '항공서비스학과', '국제관계학과', '신학과', '수산생명의학과', '간호학과', '물리치료학과', '치위생학과', '응급구조학과', '식품공학·영양학부', '제약생명공학과', '스포츠과학과', '무도경호학과', '태권도학과', '피트니스재활학과', '외국어학부', '아시아문화학부', '글로벌자유전공학부', '자유전공학부'];

// 서버와 닿는 곳은 여기뿐이다. 백엔드를 옮기면 이 주소들만 바꾼다.
export const API = '/api/', FILES = '/files/';
// 서버 없이 구경만 되는 사이트에서는 pages.js가 false로 바꾼다.
export const LIVE = true;

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const file = name => FILES + encodeURIComponent(name);
export const isVideo = name => /\.(mp4|webm)$/.test(name);
export const filmSrc = w => { const v = w.media.find(isVideo); return v && file(v); };
// 바탕색 위에 올릴 글자색
export const inkOn = hex => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b > .2 ? '#101614' : '#ffffff'; };

export async function api(path, method = 'GET', body) {
  let r;
  try { r = await fetch(API + path + (LIVE ? '' : '.json'), { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) }); }
  catch { throw new Error('서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error ?? '문제가 생겼습니다. 다시 시도해 주세요.'), { status: r.status });
  return data;
}

export const session = api('me').catch(() => ({ user: null }));

export const by = w => `${esc(w.maker.name)}, ${esc(w.maker.dept)}`;
export const card = w => `<li class="card" style="--r:${w.ratio};--tone:${esc(w.tone)}"><a href="/w/${w.id}"><span class="pic"><img src="${file(w.cover)}" alt="" loading="lazy" width="${Math.round(w.ratio * 600)}" height="600"></span><b>${esc(w.title)}</b><span>${by(w)}</span></a></li>`;

const head = $('#head');
if (head) {
  const home = location.pathname === '/';
  head.innerHTML = `<a class="skip" href="#main">본문으로 건너뛰기</a><a class="brand" href="/">작업대</a>
    <nav aria-label="주요 메뉴"><a class="opt" href="/#hall">전시장</a><a class="opt" href="/#works">작품</a><a class="opt" href="/#depts">학과</a><a class="opt" href="/#makers">만든 사람</a><span id="who"></span>${!LIVE ? '<span class="soon">작품 올리기 준비 중</span>' : location.pathname === '/post' ? '' : '<a class="btn small" href="/post">작품 올리기</a>'}</nav>`;
  if (LIVE) session.then(({ user }) => {
    $('#who').innerHTML = user ? `<a href="${user.name ? '/u/' + user.id : '/login'}">${user.name ? '내 작업대' : '이름 적기'}</a>` : location.pathname === '/login' ? '' : `<a href="/login${home ? '' : '?next=' + encodeURIComponent(location.pathname)}">로그인</a>`;
  });
}
const foot = $('#foot');
if (foot) foot.innerHTML = '<b class="g">작업대</b><p>선문대 학생들이 작품을 나누는 곳입니다. 학교가 운영하는 공식 사이트는 아닙니다.</p><p>글꼴은 가석체와 원티드 산스를 씁니다. 3D는 three.js로 그립니다.</p>';
