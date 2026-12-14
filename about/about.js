import { SHOW, VERSE, GREETING, HISTORY_INTRO, HISTORY, TEAMS, GRADES } from './data.js?v=15';
import {
  COMMENTS_ON, watchPage, addComment,
  DAILY_ON, watchUser, signInSchool, signOutSchool, watchDaily, addDailyPost, deleteMyPost,
} from './comments.js?v=8';
import { startTranslate } from './i18n.js?v=5';

const GRADE_LIST = [7, 8, 9, 10, 11, 12];

// ---------- 작은 도구 ----------
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function has(v) { return String(v ?? '').trim() !== ''; }
function lines(s) { return esc(String(s).trim()).replace(/\n/g, '<br>'); }

// 글이 있으면 글, 없으면 아무것도 안 보인다.
// (예전에는 점선 "빈칸"을 보여 줬는데, 보러 온 학부모에게 공사 중처럼 보여서 숨긴다. data.js에 채우면 바로 나온다)
// hint는 data.js를 채울 때 참고하라고 남겨 둔 설명이다.
function text(value, hint, tag = 'p', cls = '') {
  return has(value) ? `<${tag} class="${cls}">${lines(value)}</${tag}>` : '';
}
function inline(value, hint) {
  return has(value) ? lines(value) : '';
}

// 사진: 파일 이름이 있으면 img/파일, 없으면 아무것도 안 보인다
// 'logo.png' → img/logo.png, 'daily/1215-1.jpg' → img/daily/1215-1.jpg
function src(file) {
  const f = String(file).trim();
  return /^(https?:)?\/\//.test(f) || f.startsWith('/') || f.startsWith('../') ? f : `img/${f}`;
}
function photo(file, hint, cls = '', zoom = true) {
  if (!has(file)) return '';
  return `<div class="photo-box has-photo ${cls}"><img src="${esc(src(file))}" alt="${esc(hint)}" loading="lazy"${zoom ? ' data-zoom' : ''}></div>`;
}

// 학년 페이지처럼 나중에 꼭 채울 칸은 비어 있어도 점선 자리를 남겨 둔다
function slotText(value, hint, tag = 'p', cls = '') {
  return has(value) ? `<${tag} class="${cls}">${lines(value)}</${tag}>` : `<${tag} class="${cls} blank">${esc(hint)}</${tag}>`;
}
function slotInline(value, hint) {
  return has(value) ? lines(value) : `<span class="blank-inline">${esc(hint)}</span>`;
}
function slotPhoto(file, hint, cls = '', zoom = true) {
  return has(file) ? photo(file, hint, cls, zoom) : `<div class="photo-box ${cls}"><span>${esc(hint)}</span></div>`;
}

function names(list) {
  return String(list || '').split(',').map(n => n.trim()).filter(Boolean)
    .map(n => `<span class="name">${esc(n)}</span>`).join('');
}
function gradeLeaders(g) {
  return TEAMS.map(t => t.byGrade?.[g]).filter(Boolean).join(', ');
}
function sectionTitle(t) {
  return `<h3 class="section-title">${esc(t)}</h3><div class="title-underline"></div>`;
}

// ---------- 공통: 머리, 꼬리, 사진 크게 보기 ----------
function header(current) {
  const links = [
    ['./#greeting', '대표 말씀', 'greeting'],
    ['./#history', '역사', 'history'],
    ['./#teams', '팀 소개', 'teams'],
    ...GRADE_LIST.map(g => [`${g}.html`, `${g}학년`, g]),
    ['daily.html', '매일 사진', 'daily'],
  ].map(([href, label, key]) =>
    `<li><a href="${href}"${current === key ? ' aria-current="page"' : ''}>${label}</a></li>`).join('');
  return `
  <header id="siteHeader">
    <nav>
      ${has(SHOW.headerLogo)
        ? `<a class="logo has-img" href="./"><img src="../images/logo/${esc(SHOW.headerLogo)}" alt="${esc(SHOW.title)}"></a>`
        : `<a class="logo" href="./">${esc(SHOW.title)}</a>`}
      <ul class="nav-links">${links}</ul>
    </nav>
  </header>
  <div id="headerSpacer"></div>`;
}

function footer() {
  return `
  <footer>
    ${esc(SHOW.title)}${has(SHOW.subtitle) ? ` &middot; ${esc(SHOW.subtitle)}` : ''}<br>
    <a href="../">펀드 주문 페이지</a>
  </footer>
  <div id="lightbox" class="lightbox" role="dialog" aria-label="사진 크게 보기">
    <button class="lightbox-close" type="button" aria-label="닫기">&times;</button>
    <img alt="">
  </div>`;
}

// 사람 말씀 카드: 사진(왼쪽, 세로) + 글(오른쪽)
function speechCard({ tag, name, role, photoFile, body, hint }) {
  return `
    <article class="speech-card">
      <div class="speech-photo">${slotPhoto(photoFile, '프로필 사진 넣을 자리', 'r23')}</div>
      <div class="speech-info">
        ${tag ? `<span class="stage-tag">${esc(tag)}</span>` : ''}
        <div class="speech-name">${slotInline(name, '이름')}${role !== undefined ? ` <span class="speech-role">${slotInline(role, '직함')}</span>` : ''}</div>
        ${slotText(body, hint, 'div', 'speech-text')}
      </div>
    </article>`;
}

// ---------- 첫 페이지 ----------
function renderHome() {
  const timeline = HISTORY.map(h => `
    <div class="tl-item">
      ${slotText(h.period, '시기 제목 (예: 2015년 ~ 2019년)', 'div', 'tl-period')}
      ${slotText(h.desc, '이 시기에 있었던 일', 'p', 'tl-desc')}
      <div class="tl-posters">
        ${(h.posters || []).map(p => `
          <div class="tl-poster">
            ${slotPhoto(p.photo, '포스터 넣을 자리', 'tl-photo')}
            <div class="tl-title">${slotInline(p.title, '제목')}</div>
            <div class="tl-year">${slotInline(p.year, '연도')}</div>
          </div>`).join('')}
      </div>
      ${(h.posters || []).length > 3 ? '<p class="tl-hint">옆으로 넘기면 포스터를 더 볼 수 있어요</p>' : ''}
    </div>`).join('');

  const teams = TEAMS.map(t => {
    const rows = [];
    if (t.leaders) rows.push(`<div class="team-row"><b>${t.members ? '팀장' : '담당'}</b><div>${names(t.leaders)}</div></div>`);
    if (t.members) rows.push(`<div class="team-row"><b>팀원</b><div>${names(t.members)}</div></div>`);
    if (t.byGrade) for (const [g, list] of Object.entries(t.byGrade))
      rows.push(`<div class="team-row"><b><a href="${g}.html">${g}학년</a></b><div>${names(list)}</div></div>`);
    return `
      <article class="team-card${t.byGrade ? ' full' : t.wide ? ' wide' : ''}">
        ${slotText(t.name, '팀 이름', 'div', 'role')}
        ${has(t.what) ? `<p class="team-what">${esc(t.what)}</p>` : ''}
        <div class="team-people">${rows.join('') || '<p class="blank">팀원 빈칸</p>'}</div>
      </article>`;
  }).join('');

  const grades = GRADE_LIST.map(g => `
    <a class="grade-card" href="${g}.html">
      <span class="grade-num">${g}</span><span class="grade-label">학년</span>
      <span class="grade-theme">${slotInline(GRADES[g]?.theme, '주제 빈칸')}</span>
      <span class="grade-go">자세히 보기</span>
    </a>`).join('');

  document.body.innerHTML = `
  ${header('home')}

  <section id="home" class="hero">
    <div class="hero-art">
      ${has(SHOW.logo)
        ? `<img class="hero-logo" src="${esc(src(SHOW.logo))}" alt="${esc(SHOW.title)} 로고">`
        : '<div class="hero-slot hero-slot--logo">로고 넣을 자리</div>'}
      ${has(SHOW.poster)
        ? `<img class="hero-poster" src="${esc(src(SHOW.poster))}" alt="${esc(SHOW.title)} 포스터" data-zoom>`
        : '<div class="hero-slot hero-slot--poster">포스터 넣을 자리</div>'}
    </div>
    <div class="hero-info">
      ${slotText(SHOW.subtitle, '올해 버라이어티 쇼 주제', 'p', 'hero-sub')}
      ${has(SHOW.question) ? `<p class="hero-question">${lines(SHOW.question)}</p>` : ''}
      <p class="hero-when">${slotInline(SHOW.date, '날짜')} &middot; ${slotInline(SHOW.place, '장소')}</p>
    </div>
  </section>

  <section id="greeting" class="alt">
    ${sectionTitle('대표 말씀')}
    <div class="narrow">
      ${has(VERSE?.text) ? `<blockquote class="verse"><p>${lines(VERSE.text)}</p><cite>${esc(VERSE.ref || '')}</cite></blockquote>` : ''}
      ${has(GREETING.text) || has(GREETING.name) ? speechCard({ name: GREETING.name, role: GREETING.role, photoFile: GREETING.photo, body: GREETING.text, hint: '' }) : ''}
    </div>
  </section>

  <section id="history">
    ${sectionTitle('역사')}
    <div class="history-body">
      ${slotText(HISTORY_INTRO.intro, '역사 첫 줄 (예: 20XX년에 시작해 올해로 N번째 버라이어티 쇼입니다)', 'p', 'history-lead')}
      ${slotText(HISTORY_INTRO.text, '버라이어티 쇼가 어떤 공연인지 설명')}
    </div>
    <div class="history-timeline">${timeline}</div>
    <div class="history-body">
      <div class="history-divider"></div>
      ${slotText(HISTORY_INTRO.finale, '마지막 문단 (예: 그렇게 이어져 온 올해의 무대가 ...입니다)', 'p', 'history-finale')}
    </div>
  </section>

  <section id="teams" class="alt">
    ${sectionTitle('팀 소개')}
    <p class="section-hint">무대 뒤에서 버라이어티 쇼를 만드는 사람들</p>
    <div class="team-grid">${teams}</div>
  </section>

  <section id="grades">
    ${sectionTitle('학년별 무대')}
    <p class="section-hint">학년을 누르면 무대 소개와 학년 대표, 연습 사진을 볼 수 있어요</p>
    <div class="grade-grid">${grades}</div>
  </section>

  ${footer()}`;
  document.title = `${SHOW.title} 소개`;
}

// ---------- 학년 페이지 ----------
// 순서: 학년 주제·대표 사진 > 무대 소개 > 학년 대표 > 학년 리더 > 사진
// 그 학년 학부모가 보러 오는 페이지라서 그 학년 학생들이 먼저 나오고, 학년 리더(윗학년)는 뒤에 나온다.

// 학년 리더 명단: data.js의 leaders.people, 없으면 팀 소개의 학년 리더 이름
function leaderPeople(g, d) {
  const list = (d.leaders?.people || []).filter(p => has(p.name));
  if (list.length) return list;
  return String(gradeLeaders(g) || '').split(',').map(n => n.trim()).filter(Boolean)
    .map(name => ({ name, nick: '', photo: '', text: '' }));
}

let popItems = {};

function popHtml() {
  return `
<div id="pop" class="pop" role="dialog" aria-modal="true" aria-label="자세히 보기">
  <div class="pop-box">
    <button class="pop-close" type="button" aria-label="닫기">&times;</button>
    <div class="pop-body"></div>
  </div>
</div>`;
}

function openPop(key) {
  const it = popItems[key];
  const pop = document.getElementById('pop');
  if (!it || !pop) return;
  const face = has(it.photo) ? `<img class="pop-face" src="${esc(src(it.photo))}" alt="${esc(it.title)}">` : '';
  pop.querySelector('.pop-body').innerHTML = `
    ${face}
    <div class="pop-head">
      <h4 class="pop-title">${esc(it.title)}</h4>
      ${has(it.sub) ? `<p class="pop-sub">${esc(it.sub)}</p>` : ''}
    </div>
    ${has(it.text) ? `<div class="pop-quote">${lines(it.text)}</div>` : `<div class="pop-quote blank">${esc(it.hint || '각오가 들어갈 자리')}</div>`}`;
  pop.classList.add('open');
  document.body.classList.add('no-scroll');
}
function closePop() {
  const pop = document.getElementById('pop');
  if (!pop || !pop.classList.contains('open')) return;
  pop.classList.remove('open');
  document.body.classList.remove('no-scroll');
}

function renderGrade(g) {
  const d = GRADES[g] || {};
  const idx = GRADE_LIST.indexOf(g);
  const prev = GRADE_LIST[idx - 1], next = GRADE_LIST[idx + 1];
  popItems = {};

  // 학년 대표: 그 학년을 대표하는 학생 두 명. 이름 + 역할 카드, 누르면 얼굴 사진과 각오
  const repList = d.reps?.length ? d.reps : [{}, {}];
  const reps = repList.map((p, i) => {
    const key = `rep-${i}`;
    popItems[key] = { title: has(p.name) ? p.name : `${g}학년 대표`, sub: has(p.role) ? p.role : '', photo: p.photo, text: p.text, hint: '각오가 들어갈 자리' };
    return `
    <button class="leader-chip rep-chip" type="button" data-pop="${key}">
      <b>${has(p.name) ? esc(p.name) : '<span class="blank-inline">학년 대표 이름</span>'}</b>
      <span>${has(p.role) ? esc(p.role) : '역할'}</span>
    </button>`;
  }).join('');

  // 학년 리더: 단체 사진 + 이름/닉네임 카드, 누르면 얼굴 사진과 각오
  const people = leaderPeople(g, d);
  const chips = people.map((p, i) => {
    const key = `leader-${i}`;
    popItems[key] = { title: p.name, sub: has(p.nick) ? p.nick : '', photo: p.photo, text: p.text, hint: '각오가 들어갈 자리' };
    return `
    <button class="leader-chip" type="button" data-pop="${key}">
      <b>${esc(p.name)}</b>
      <span>${has(p.nick) ? esc(p.nick) : '닉네임'}</span>
    </button>`;
  }).join('');

  // 사진: data.js의 photos 칸 수만큼 옆으로 넘긴다. 빈 칸은 점선 "사진 넣을 자리"
  const photos = (d.photos?.length ? d.photos : [{}])
    .map(p => `<div class="photo-scene">${photoCard(`grade-${g}`, p)}</div>`).join('');

  document.body.innerHTML = `
${header(g)}

<section id="home" class="hero grade-hero">
  <p class="hero-kicker">${esc(SHOW.title)}</p>
  <h1 class="grade-title"><span>${g}</span>학년</h1>
  ${text(d.theme, '학년 주제', 'p', 'hero-sub')}
  ${has(d.themeMore) ? `<p class="hero-more">${lines(d.themeMore)}</p>` : ''}
  <div class="grade-cover">${slotPhoto(d.cover, `${g}학년 전체 사진 넣을 자리`, 'cover')}</div>
</section>

<section id="story">
  ${sectionTitle('무대 소개')}
  <div class="history-body">
    ${slotText(d.story, '이 학년 무대의 대략적인 줄거리(시놉시스)가 들어갈 자리', 'p', 'story')}
  </div>
</section>

<section id="reps">
  ${sectionTitle(`${g}학년 대표`)}
  <p class="section-hint">${g}학년을 대표하는 학생이에요. 이름을 누르면 각오를 볼 수 있어요</p>
  <div class="leader-chips rep-chips">${reps}</div>
</section>

${d.noLeaders ? '' : `<section id="leaders">
  ${sectionTitle(`${g}학년 리더`)}
  <p class="section-hint">이름을 누르면 각오를 볼 수 있어요</p>
  <article class="group-card">
    ${slotPhoto(d.leaders?.photo, `${g}학년 리더 단체 사진 넣을 자리`, 'group')}
    <div class="group-title">${g}학년 리더</div>
  </article>
  ${chips ? `<div class="leader-chips">${chips}</div>` : ''}
</section>`}

<section id="photos">
  ${sectionTitle('사진')}
  <p class="section-hint">사진을 누르면 크게 보고 댓글을 남길 수 있어요</p>
  <div class="photo-pano">
    <div class="panorama-wrap"><div class="panorama-track">${photos}</div></div>
    <button class="pano-nav prev" type="button" aria-label="이전 사진">&#8249;</button>
    <button class="pano-nav next" type="button" aria-label="다음 사진">&#8250;</button>
  </div>
</section>

<nav class="pager">
  ${prev ? `<a href="${prev}.html">&#8249; ${prev}학년</a>` : '<a href="./">&#8249; 처음으로</a>'}
  ${next ? `<a href="${next}.html">${next}학년 &#8250;</a>` : '<a href="./">처음으로 &#8250;</a>'}
</nav>

${footer()}
${popHtml()}`;
  // 빈 칸을 숨긴 뒤에도 바탕색이 한 칸씩 번갈아 나오게
  document.querySelectorAll('body > section:not(.hero)').forEach((s, i) => s.classList.toggle('alt', i % 2 === 0));
  document.title = `${g}학년 · ${SHOW.title}`;
  startComments(`grade-${g}`);

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pop]');
    if (b) { openPop(b.dataset.pop); return; }
    const pop = document.getElementById('pop');
    if (e.target === pop || e.target.closest('.pop-close')) closePop();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });

  const wrap = document.querySelector('.panorama-wrap');
  const step = () => (wrap.querySelector('.photo-scene')?.offsetWidth || 300) + 14;
  document.querySelector('.pano-nav.prev').addEventListener('click', () => wrap.scrollBy({ left: -step(), behavior: 'smooth' }));
  document.querySelector('.pano-nav.next').addEventListener('click', () => wrap.scrollBy({ left: step(), behavior: 'smooth' }));
  loopPanorama(wrap);
}

// 사진 줄을 끝없이 돌게 한다: 마지막 사진 다음에 첫 사진이, 첫 사진 앞에 마지막 사진이 온다.
// 사진 묶음을 앞뒤로 한 벌씩 복사해 붙이고, 스크롤이 멈추면 가운데 묶음의 같은 자리로 몰래 옮긴다.
function loopPanorama(wrap) {
  const track = wrap.querySelector('.panorama-track');
  const items = [...track.children];
  if (items.length < 2) return;
  const copy = () => items.map(n => {
    const c = n.cloneNode(true);
    c.classList.add('loop-clone');
    c.setAttribute('aria-hidden', 'true');
    c.querySelectorAll('button, a').forEach(b => { b.tabIndex = -1; });
    return c;
  });
  const before = copy();
  track.prepend(...before);
  track.append(...copy());
  const setWidth = () => items[0].offsetLeft - before[0].offsetLeft;
  const jump = d => {
    wrap.style.scrollSnapType = 'none';
    wrap.scrollLeft += d;
    requestAnimationFrame(() => { wrap.style.scrollSnapType = ''; });
  };
  const start = () => {
    wrap.style.scrollSnapType = 'none';
    wrap.scrollLeft = items[0].offsetLeft - before[0].offsetLeft - (wrap.clientWidth - items[0].offsetWidth) / 2;
    requestAnimationFrame(() => { wrap.style.scrollSnapType = ''; });
  };
  let timer = null;
  wrap.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const w = setWidth();
      if (wrap.scrollLeft < w * 0.5) jump(w);
      else if (wrap.scrollLeft > w * 1.5) jump(-w);
    }, 140);
  }, { passive: true });
  requestAnimationFrame(start);
}

// ---------- 댓글 달 수 있는 사진 카드 ----------
function photoCard(page, p) {
  if (!has(p.photo)) return slotPhoto('', '사진 넣을 자리', 'r32');
  const id = `${page}/${String(p.photo).trim()}`;
  return `
    <figure class="pcard" data-photo-id="${esc(id)}" data-src="${esc(src(p.photo))}" data-caption="${esc(p.caption || '')}">
      <button class="pcard-img" type="button" aria-label="사진 크게 보고 댓글 달기">
        <img src="${esc(src(p.photo))}" alt="${esc(p.caption || '사진')}" loading="lazy">
      </button>
      <figcaption>
        <span class="pcard-cap">${esc(p.caption || '')}</span>
        ${COMMENTS_ON ? '<button class="pcard-chip" type="button">댓글 <b>0</b></button>' : ''}
      </figcaption>
    </figure>`;
}

// ---------- 매일 사진 페이지 (패들렛) ----------
// 학생이 학교 구글 계정(@his.sc.kr)으로 로그인해서 직접 올린다. 보기와 댓글은 로그인 없이 누구나.
// 누가 언제 무엇을 올렸는지는 개발자 화면(dev.html) '매일 사진' 탭에서 보고 지운다.
let dailyUser = null;
let dailyPosts = [];
let dailyError = '';

function dailyCard(p) {
  const mine = dailyUser && p.uid === dailyUser.uid;
  return `
    <figure class="pcard wall-card" data-photo-id="daily/${esc(p.id)}" data-caption="${esc(p.caption || '')}">
      <button class="pcard-img" type="button" aria-label="사진 크게 보고 댓글 달기">
        <img src="${esc(p.image)}" alt="${esc(p.caption || '사진')}" loading="lazy">
      </button>
      <figcaption>
        ${has(p.caption) ? `<p class="wall-cap">${lines(p.caption)}</p>` : ''}
        <div class="wall-meta">
          <span>${esc(p.name || '이름 없음')} &middot; ${timeText(p.createdAt)}</span>
          ${COMMENTS_ON ? '<button class="pcard-chip" type="button">댓글 <b>0</b></button>' : ''}
        </div>
        ${mine ? `<button class="wall-del" type="button" data-del-post="${esc(p.id)}">내 사진 지우기</button>` : ''}
      </figcaption>
    </figure>`;
}

function renderWall() {
  const wall = document.querySelector('.wall');
  if (!wall) return;
  if (dailyError) { wall.innerHTML = `<p class="blank wall-empty">${esc(dailyError)}</p>`; return; }
  wall.innerHTML = dailyPosts.length ? dailyPosts.map(dailyCard).join('')
    : '<p class="blank wall-empty">아직 올라온 사진이 없어요. 첫 사진을 올려 주세요.</p>';
  updateChips();
}

function renderUploadBar() {
  const bar = document.getElementById('uploadBar');
  if (!bar) return;
  if (!DAILY_ON) { bar.innerHTML = '<p class="upload-note">지금은 사진을 올릴 수 없어요.</p>'; return; }
  if (!dailyUser) {
    bar.innerHTML = `
      <button class="upload-btn" type="button" id="dailyLogin">학교 구글 계정으로 로그인하고 사진 올리기</button>
      <p class="upload-note">@his.sc.kr 학교 계정만 올릴 수 있어요. 올린 사람 이름과 이메일, 시간이 기록돼요.</p>
      <p class="form-msg" id="dailyLoginMsg" role="status"></p>`;
    return;
  }
  let savedName = dailyUser.displayName || '';
  try { savedName = localStorage.getItem('bulti-daily-name') || savedName; } catch (e) { /* 무시 */ }
  bar.innerHTML = `
    <form class="upload-form" id="uploadForm" autocomplete="off">
      <div class="upload-who"><span>${esc(dailyUser.email)} 계정으로 올려요</span><button type="button" id="dailyLogout">로그아웃</button></div>
      <input type="file" name="file" accept="image/*" required aria-label="사진 고르기">
      <img class="upload-preview" alt="" hidden>
      <input type="text" name="name" maxlength="30" placeholder="이름 (예: 11학년 김OO)" value="${esc(savedName)}" aria-label="이름">
      <textarea name="caption" maxlength="200" rows="2" placeholder="사진 설명 (안 써도 돼요)" aria-label="사진 설명"></textarea>
      <div class="upload-actions"><span class="form-msg" role="status"></span><button type="submit">사진 올리기</button></div>
    </form>`;
}

function renderDaily() {
  document.body.innerHTML = `
${header('daily')}
<section id="home" class="hero grade-hero">
  <p class="hero-kicker">${esc(SHOW.title)}</p>
  <h1 class="grade-title">매일 사진</h1>
  <p class="hero-when">벌티를 준비하면서 찍은 사진을 누구나 올릴 수 있어요. 사진을 누르면 크게 보고 댓글을 남길 수 있어요.</p>
</section>
<section class="alt">
  <div class="upload-bar" id="uploadBar"></div>
  <div class="wall"><p class="blank wall-empty">사진을 불러오는 중이에요</p></div>
</section>
${footer()}`;
  document.title = `매일 사진 · ${SHOW.title}`;
  startComments('daily');
  renderUploadBar();
  if (!DAILY_ON) { dailyPosts = []; renderWall(); return; }

  watchUser(u => { dailyUser = u; renderUploadBar(); renderWall(); }).catch(err => console.error(err));
  watchDaily(list => { dailyError = ''; dailyPosts = list; renderWall(); }, err => {
    console.error(err); dailyError = '사진을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.'; renderWall();
  }).catch(err => { console.error(err); dailyError = '사진을 불러오지 못했어요.'; renderWall(); });

  document.addEventListener('click', async e => {
    if (e.target.closest('#dailyLogin')) {
      const msg = document.getElementById('dailyLoginMsg');
      msg.textContent = '';
      try { await signInSchool(); } catch (err) { console.error(err); msg.textContent = err.message || '로그인하지 못했어요.'; }
      return;
    }
    if (e.target.closest('#dailyLogout')) { signOutSchool().catch(err => console.error(err)); return; }
    const del = e.target.closest('[data-del-post]');
    if (del) {
      if (!confirm('내가 올린 이 사진을 지울까요? 되돌릴 수 없어요.')) return;
      try { await deleteMyPost(del.dataset.delPost); } catch (err) { console.error(err); alert('사진을 지우지 못했어요.'); }
    }
  });
  // 고른 사진 미리 보기
  document.addEventListener('change', e => {
    if (e.target.name !== 'file' || !e.target.closest('#uploadForm')) return;
    const prev = document.querySelector('.upload-preview');
    const f = e.target.files[0];
    if (prev.src) URL.revokeObjectURL(prev.src);
    if (f) { prev.src = URL.createObjectURL(f); prev.hidden = false; } else { prev.hidden = true; prev.removeAttribute('src'); }
  });
  document.addEventListener('submit', async e => {
    const form = e.target.closest('#uploadForm');
    if (!form) return;
    e.preventDefault();
    const msg = form.querySelector('.form-msg');
    const btn = form.querySelector('button[type=submit]');
    const file = form.elements.file.files[0];
    const name = form.elements.name.value.trim();
    if (!file) { msg.textContent = '올릴 사진을 골라 주세요'; return; }
    if (!name) { msg.textContent = '이름을 적어 주세요'; form.elements.name.focus(); return; }
    btn.disabled = true; msg.textContent = '사진을 올리는 중...';
    try {
      await addDailyPost({ file, name, caption: form.elements.caption.value.trim() });
      try { localStorage.setItem('bulti-daily-name', name); } catch (e2) { /* 무시 */ }
      form.reset();
      form.elements.name.value = name;
      const prev = form.querySelector('.upload-preview');
      prev.hidden = true; prev.removeAttribute('src');
      msg.textContent = '사진을 올렸어요';
    } catch (err) {
      console.error(err);
      msg.textContent = err.message && !/permission|insufficient|firebase/i.test(err.message) ? err.message : '사진을 올리지 못했어요. 잠시 뒤 다시 해 주세요.';
    } finally { btn.disabled = false; }
  });
}

// ---------- 사진 보기 + 댓글 창 ----------
let commentsByPhoto = {};
let viewerId = null;
let commentsError = '';

function viewerHtml() {
  return `
  <div id="viewer" class="viewer" role="dialog" aria-modal="true" aria-label="사진과 댓글">
    <div class="viewer-box">
      <button class="viewer-close" type="button" aria-label="닫기">&times;</button>
      <div class="viewer-photo"><img alt=""></div>
      <div class="viewer-side">
        <p class="viewer-caption"></p>
        ${COMMENTS_ON ? `
        <h4 class="viewer-head">댓글 <span class="viewer-count"></span></h4>
        <ul class="comment-list"></ul>
        <form class="comment-form" autocomplete="off">
          <fieldset class="comment-role">
            <legend>누가 쓰나요?</legend>
            <label><input type="radio" name="role" value="student"><span>학생</span></label>
            <label><input type="radio" name="role" value="parent"><span>학부모</span></label>
            <label><input type="radio" name="role" value="teacher"><span>선생님</span></label>
          </fieldset>
          <div class="comment-who">
            <input name="name" maxlength="20" placeholder="학생, 학부모, 선생님 중 먼저 골라 주세요" aria-label="이름" disabled>
            <label class="anon"><input type="checkbox" name="anon"> 익명</label>
          </div>
          <textarea name="text" maxlength="500" rows="3" placeholder="응원의 한마디를 남겨 주세요" aria-label="댓글 내용"></textarea>
          <div class="comment-actions">
            <span class="form-msg" role="status"></span>
            <button type="submit">댓글 남기기</button>
          </div>
        </form>` : ''}
      </div>
    </div>
  </div>`;
}

function timeText(ms) {
  if (!ms) return '방금';
  return new Date(ms).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function renderViewerComments() {
  const v = document.getElementById('viewer');
  if (!v || !viewerId || !COMMENTS_ON) return;
  const list = commentsByPhoto[viewerId] || [];
  v.querySelector('.viewer-count').textContent = list.length ? list.length : '';
  const ul = v.querySelector('.comment-list');
  if (commentsError) { ul.innerHTML = `<li class="comment-empty">${esc(commentsError)}</li>`; return; }
  ul.innerHTML = list.length ? list.map(c => `
    <li class="comment">
      <div class="comment-meta"><b>${has(c.name) ? esc(c.name) : '익명'}</b><span>${timeText(c.createdAt)}</span></div>
      <p>${lines(c.text)}</p>
    </li>`).join('') : '<li class="comment-empty">아직 댓글이 없어요. 첫 댓글을 남겨 주세요.</li>';
  ul.scrollTop = ul.scrollHeight;
}

function openViewer(card) {
  const v = document.getElementById('viewer');
  viewerId = card.dataset.photoId;
  v.querySelector('.viewer-photo img').src = card.dataset.src || card.querySelector('img')?.src || '';
  v.querySelector('.viewer-photo img').alt = card.dataset.caption || '사진';
  const cap = v.querySelector('.viewer-caption');
  cap.textContent = card.dataset.caption || '';
  cap.hidden = !card.dataset.caption;
  v.classList.add('open');
  document.body.classList.add('no-scroll');
  renderViewerComments();
}
function closeViewer() {
  const v = document.getElementById('viewer');
  if (!v) return;
  v.classList.remove('open');
  document.body.classList.remove('no-scroll');
  viewerId = null;
}

function updateChips() {
  document.querySelectorAll('.pcard').forEach(card => {
    const b = card.querySelector('.pcard-chip b');
    if (b) b.textContent = (commentsByPhoto[card.dataset.photoId] || []).length;
  });
}

function startComments(page) {
  document.body.insertAdjacentHTML('beforeend', viewerHtml());
  const v = document.getElementById('viewer');

  document.addEventListener('click', e => {
    const card = e.target.closest('.pcard');
    if (card && (e.target.closest('.pcard-img') || e.target.closest('.pcard-chip'))) { openViewer(card); return; }
    if (e.target === v || e.target.closest('.viewer-close')) closeViewer();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });

  if (!COMMENTS_ON) return;

  // 이름은 이 기기에 기억해 둔다
  const form = v.querySelector('.comment-form');
  const nameIn = form.elements.name, anonIn = form.elements.anon, textIn = form.elements.text;
  const msg = form.querySelector('.form-msg');
  try { nameIn.value = localStorage.getItem('bulti-comment-name') || ''; } catch (e) { /* 무시 */ }
  // 학생/학부모/선생님을 먼저 고르면 이름 칸이 열리고, 고른 것에 맞는 예시가 보인다 (고른 값은 저장하지 않고 화면에만 쓴다)
  const NAME_HINT = { student: '이름 (예: 11B 김강현)', parent: '이름 (예: 000의 부모)', teacher: '이름 (예: 000 선생님)' };
  const role = () => (form.querySelector('input[name=role]:checked') || {}).value || '';
  const syncName = () => {
    const r = role();
    nameIn.placeholder = NAME_HINT[r] || '학생, 학부모, 선생님 중 먼저 골라 주세요';
    nameIn.disabled = anonIn.checked || !r;
  };
  try {
    const saved = localStorage.getItem('bulti-comment-role');
    const pick = saved && form.querySelector(`input[name=role][value="${saved}"]`);
    if (pick) pick.checked = true;
  } catch (e) { /* 무시 */ }
  form.querySelector('.comment-role').addEventListener('change', () => {
    syncName();
    try { localStorage.setItem('bulti-comment-role', role()); } catch (e) { /* 무시 */ }
    if (!nameIn.disabled) nameIn.focus();
  });
  anonIn.addEventListener('change', syncName);
  syncName();

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const text = textIn.value.trim();
    const name = anonIn.checked ? '' : nameIn.value.trim();
    if (!text) { msg.textContent = '댓글 내용을 적어 주세요'; textIn.focus(); return; }
    if (!anonIn.checked && !role()) { msg.textContent = '학생, 학부모, 선생님 중 하나를 먼저 골라 주세요'; return; }
    if (!anonIn.checked && !name) { msg.textContent = '이름을 적거나 익명을 골라 주세요'; nameIn.focus(); return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; msg.textContent = '올리는 중...';
    try {
      await addComment({ page, photoId: viewerId, name, text });
      textIn.value = ''; msg.textContent = '댓글을 남겼어요';
      try { if (name) localStorage.setItem('bulti-comment-name', name); } catch (e2) { /* 무시 */ }
    } catch (err) {
      console.error(err);
      msg.textContent = '댓글을 올리지 못했어요. 잠시 뒤 다시 해 주세요.';
    } finally { btn.disabled = false; }
  });

  watchPage(page, list => {
    commentsError = '';
    commentsByPhoto = {};
    for (const c of list) (commentsByPhoto[c.photoId] ||= []).push(c);
    updateChips();
    renderViewerComments();
  }, err => {
    console.error(err);
    commentsError = '댓글을 불러오지 못했어요.';
    renderViewerComments();
  }).catch(err => { console.error(err); commentsError = '댓글을 불러오지 못했어요.'; });
}

// ---------- 시작 ----------
const g = Number(document.body.dataset.grade);
if (document.body.dataset.page === 'daily') renderDaily();
else if (GRADE_LIST.includes(g)) renderGrade(g);
else renderHome();

// 고정된 머리 높이만큼 아래로 밀기
const head = document.getElementById('siteHeader');
const spacer = document.getElementById('headerSpacer');
function syncHeader() {
  const h = head.offsetHeight;
  document.documentElement.style.setProperty('--header-h', h + 'px');
  spacer.style.height = h + 'px';
}
syncHeader();
window.addEventListener('resize', syncHeader);
window.addEventListener('load', syncHeader);

// 지금 보고 있는 학년 메뉴가 보이게 옆으로 밀어 두기
document.querySelector('.nav-links a[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });

// 사진 크게 보기: 사진, 바깥, X 어디를 눌러도 닫힌다
const box = document.getElementById('lightbox');
const boxImg = box.querySelector('img');
document.addEventListener('click', e => {
  const img = e.target.closest('img[data-zoom]');
  if (img) { boxImg.src = img.src; boxImg.alt = img.alt; box.classList.add('open'); return; }
  if (box.contains(e.target)) { box.classList.remove('open'); boxImg.src = ''; }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') box.classList.remove('open'); });

// 사진 파일 이름이 틀려서 안 열리면 깨진 그림 대신 그 칸을 숨긴다 (어떤 파일인지는 콘솔에 남긴다)
document.querySelectorAll('.photo-box.has-photo img').forEach(img => {
  img.addEventListener('error', () => {
    console.warn('사진을 못 찾았어요:', img.getAttribute('src'));
    img.parentElement.hidden = true;
  });
});

// 영어 번역 버튼 (오른쪽 아래 ENG). 화면을 다 그린 뒤에 붙인다
startTranslate();
