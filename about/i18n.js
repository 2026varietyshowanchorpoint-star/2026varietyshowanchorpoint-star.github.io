// 영어 번역 버튼 (뮤지컬 페이지의 ENG 버튼처럼).
// 오른쪽 아래 ENG 버튼을 누르면 화면의 한국어를 영어로 바꾸고, 다시 누르면 한국어로 돌아온다.
// 메뉴, 제목처럼 고정된 말은 아래 WORDS에 직접 적은 영어를 쓴다.
// 나머지(data.js 내용, 댓글, 매일 사진 설명)는 구글 번역으로 자동 번역한다. 새로 올라오는 댓글도 바로 번역된다.
// 번역 결과는 이 브라우저에 저장해 두고 다시 쓴다. 고른 언어도 기억해서 다른 페이지로 가도 그대로다.
//
// 자동 번역이 어색한 문장은 WORDS에 '한국어 원문': '영어' 로 넣으면 그 영어가 쓰인다 (원문과 글자 하나까지 같아야 한다).

export const WORDS = {
  '2026 버라이어티 쇼': '2026 Variety Show',
  '대표 말씀': 'Theme Verse',
  '역사': 'History',
  '팀 소개': 'Teams',
  '매일 사진': 'Daily Photos',
  '학년별 무대': 'Grade Stages',
  '무대 소개': 'About the Stage',
  '등장인물': 'Characters',
  '학년 리더': 'Grade Leaders',
  '사진': 'Photos',
  '팀장': 'Leader',
  '팀원': 'Members',
  '담당': 'In charge',
  '자세히 보기': 'See more',
  '학년': 'Grade',
  '펀드 주문 페이지': 'Fund order page',
  '댓글': 'Comments',
  '댓글 남기기': 'Post comment',
  '익명': 'Anonymous',
  '누가 쓰나요?': 'Who are you?',
  '학생': 'Student',
  '학부모': 'Parent',
  '선생님': 'Teacher',
  '학생, 학부모, 선생님 중 먼저 골라 주세요': 'Choose student, parent, or teacher first',
  '이름 (예: 11B 김강현)': 'Name (e.g. 11B Kanghyun Kim)',
  '이름 (예: 000의 부모)': 'Name (e.g. Parent of 000)',
  '이름 (예: 000 선생님)': 'Name (e.g. Mr./Ms. 000)',
  '학생, 학부모, 선생님 중 하나를 먼저 골라 주세요': 'Please choose student, parent, or teacher first',
  '사진 올리기': 'Upload photo',
  '로그아웃': 'Log out',
  '처음으로': 'Home',
  '방금': 'Just now',
  '사진 넣을 자리': 'Photo coming soon',
  '로고 넣을 자리': 'Logo coming soon',
  '포스터 넣을 자리': 'Poster coming soon',
  '우리가 이 소망이 있는 것은 영혼의 닻 같아서 튼튼하고 견고하여 휘장 안에 들어 가나니':
    'Which hope we have as an anchor of the soul, both sure and stedfast, and which entereth into that within the veil;',
  '히브리서 6:19': 'Hebrews 6:19 (KJV)',
  '2026년 12월 28일': 'December 28, 2026',
  '한동대학교 효암 채플': 'Hyoam Chapel, Handong Global University',
};

// 학생 이름 영어 표기. ENG를 누르면 번역기 대신 이 이름이 나온다.
// 여기 없는 이름은 번역기가 옮겨서 틀릴 수 있다. 새 이름은 '한국 이름': '영어 이름' 으로 한 줄씩 넣으면 된다.
export const NAMES = {
  '구하영': 'Trinity-Grace Hayoung Koo',
  '김지완': 'Jiwan Kim',
  '김찬양': 'Chanyang Kim',
  '남진후': 'Jinhoo Nam',
  '데이사라': 'Sarah Dey',
  '박예하': 'Yeha Park',
  '박이음': 'Yieum Park',
  '박하온': 'Haon Park',
  '오유민': 'Yumin Oh',
  '이건희': 'Kunhee Lee',
  '이보리': 'Bori Lee',
  '이시은': 'Sieun Lee',
  '이해온': 'Haeon Lee',
  '이해인': 'Haein Lee',
  '임사랑': 'Sarang Lim',
  '장우성': 'Woosung Jang',
  '정다혜': 'Dahye Cheong',
  '정하연': 'Benjamin H. Jeong',
  '이재휼': 'LEE JAE-HUEL JONAH',
  '김강현': 'Kanghyeon Kim',
  '김서희': 'Seohee Kim',
  '김수아': 'Sua Kim',
  '김은수': 'Eunsu Kim',
  '김하율': 'Hayul Kim',
  '박별': 'Byul Park',
  '박성민': 'Seongmin Park',
  '박지수': 'Jisu Park',
  '박지호': 'Jiho Park',
  '박하준': 'Hajun Park',
  '박현동': 'Hyundong Park',
  '오가영': 'Kayoung Oh',
  '이성은': 'Sungeun Lee',
  '장하은': 'Haeun Jang',
  '정하은': 'Haun Jeong',
  '최로아': 'Roah Choi',
  '한서현': 'Seohyun Han',
  '김라엘': 'Lael Kim',
  '김성준': 'Sungjun Kim',
  '김수인': 'Sooin Kim',
  '김수현': 'Suhyun Kim',
  '김수흔': 'Suheun Kim',
  '김영서': 'Youngseo Kim',
  '김주니': 'Juny Kim',
  '박주아': 'Jua Park',
  '서윤성': 'Yunseong Seo',
  '송연우': 'Yeonu Song',
  '전동준': 'Dongjun Jeon',
  '천현석': 'Hyeonseok Chun',
  '최고은': 'Koeun Choi',
  '최주영': 'Jooyoung Choi',
  '최하진': 'Hajin Choi',
  '한승수': 'Seungsu Han',
  '황태현': 'Taehyun Hwang',
};
// 긴 이름부터 바꿔야 '박별' 같은 짧은 이름이 다른 이름 일부를 먼저 바꾸지 않는다
const NAME_RE = new RegExp('(^|[^가-힣])(' + Object.keys(NAMES).sort((a, b) => b.length - a.length).join('|') + ')(?![가-힣])', 'g');
function swapNames(text) {
  return text.replace(NAME_RE, (m, pre, name) => pre + NAMES[name]);
}

const LANG_KEY = 'bulti-lang';
const CACHE_KEY = 'bulti-tr-en-v3';
const HANGUL = /[가-힣]/;
const ATTRS = ['placeholder', 'aria-label', 'alt', 'title'];

let on = false;
let btn = null;
let failed = false;
const origText = new Map(); // 글자 노드 -> 원래 한국어
const origAttr = new Map(); // 요소 -> { 속성: 원래 한국어 }
let origTitle = '';

let cache = {};
try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch (e) { cache = {}; }
let saveTimer = null;
function saveCache() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); }
    catch (e) { cache = {}; try { localStorage.removeItem(CACHE_KEY); } catch (e2) { /* 무시 */ } }
  }, 500);
}

// 한 번에 6개까지만 번역 요청을 보낸다
let running = 0;
const queue = [];
function limit(fn) {
  return new Promise((resolve, reject) => {
    const run = () => { running++; fn().then(resolve, reject).finally(() => { running--; if (queue.length) queue.shift()(); }); };
    running < 6 ? run() : queue.push(run);
  });
}

const pending = new Map();
function toEnglish(text) {
  if (WORDS[text]) return Promise.resolve(WORDS[text]);
  const swapped = swapNames(text);
  if (!HANGUL.test(swapped)) return Promise.resolve(swapped);
  if (cache[text]) return Promise.resolve(cache[text]);
  if (pending.has(text)) return pending.get(text);
  const p = limit(async () => {
    // '벌티'는 번역기가 '벌(punishment)'로 옮겨서 미리 바꿔 둔다
    const q = swapped.replace(/벌티/g, 'Variety Show');
    const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=en&dt=t&q=' + encodeURIComponent(q);
    const r = await fetch(url);
    if (!r.ok) throw new Error('translate ' + r.status);
    const j = await r.json();
    const out = (j[0] || []).map(s => s[0]).join('');
    if (!out) throw new Error('empty');
    cache[text] = out;
    saveCache();
    return out;
  }).finally(() => pending.delete(text));
  pending.set(text, p);
  return p;
}

// 'n학년' 같은 건 번역기 없이 바로 바꾼다
function quick(text) {
  if (WORDS[text]) return WORDS[text];
  if (NAMES[text]) return NAMES[text];
  let m = text.match(/^(\d+)학년$/);
  if (m) return 'Grade ' + m[1];
  m = text.match(/^(\d+)학년 리더$/);
  if (m) return 'Grade ' + m[1] + ' Leaders';
  m = text.match(/^(\d+)학년 역할$/);
  if (m) return 'Grade ' + m[1] + ' Roles';
  m = text.match(/^(\d+)학년 대표$/);
  if (m) return 'Grade ' + m[1] + ' Representatives';
  return null;
}

function skip(el) {
  return !el || !!el.closest('script, style, textarea, input, [data-notranslate]');
}
// 속성(안내 글, 그림 설명)은 입력 칸 것도 번역한다
function skipAttr(el) {
  return !el || !!el.closest('script, style, [data-notranslate]');
}

function noteFail(err) {
  console.error(err);
  if (failed) return;
  failed = true;
  if (btn) btn.title = '자동 번역을 불러오지 못한 부분이 있어요. 잠시 뒤 다시 눌러 주세요.';
}

function translateNode(n) {
  const now = n.nodeValue;
  if (HANGUL.test(now)) origText.set(n, now);
  const raw = origText.get(n);
  if (!raw) return;
  const core = raw.trim();
  if (!core) return;
  const lead = raw.slice(0, raw.indexOf(core)), trail = raw.slice(raw.indexOf(core) + core.length);
  const put = en => { if (on && n.isConnected && n.nodeValue === raw) n.nodeValue = lead + en + trail; };
  const q = quick(core);
  if (q) return put(q);
  toEnglish(core).then(put, noteFail);
}

function translateAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v || !HANGUL.test(v)) continue;
    const saved = origAttr.get(el) || {};
    saved[a] = v;
    origAttr.set(el, saved);
    const q = quick(v.trim());
    const put = en => { if (on && el.getAttribute(a) === v) el.setAttribute(a, en); };
    if (q) put(q); else toEnglish(v.trim()).then(put, noteFail);
  }
}

function translateTree(root) {
  if (!on || !root) return;
  if (root.nodeType === 3) { if (!skip(root.parentElement) && HANGUL.test(root.nodeValue)) translateNode(root); return; }
  if (root.nodeType !== 1 || skipAttr(root)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: t => (HANGUL.test(t.nodeValue) && !skip(t.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(translateNode);
  [root, ...root.querySelectorAll(ATTRS.map(a => `[${a}]`).join(','))].forEach(el => { if (!skipAttr(el)) translateAttrs(el); });
}

function translateTitle() {
  if (!HANGUL.test(document.title)) return;
  origTitle = document.title;
  const t = origTitle;
  const parts = t.split(' · ').map(s => s.trim());
  Promise.all(parts.map(s => (quick(s) ? Promise.resolve(quick(s)) : toEnglish(s)))).then(list => {
    if (on && document.title === t) document.title = list.join(' · ');
  }, noteFail);
}

function restore() {
  for (const [n, raw] of origText) if (n.isConnected) n.nodeValue = raw;
  for (const [el, saved] of origAttr) for (const [a, v] of Object.entries(saved)) if (el.isConnected) el.setAttribute(a, v);
  origText.clear();
  origAttr.clear();
  if (origTitle) document.title = origTitle;
}

function setLang(en) {
  on = en;
  failed = false;
  try { localStorage.setItem(LANG_KEY, en ? 'en' : 'ko'); } catch (e) { /* 무시 */ }
  document.documentElement.lang = en ? 'en' : 'ko';
  btn.textContent = en ? '한국어' : 'ENG';
  btn.setAttribute('aria-label', en ? '한국어로 보기' : 'View in English');
  btn.title = '';
  if (en) { translateTree(document.body); translateTitle(); }
  else restore();
}

// about.js가 화면을 다 그린 뒤에 부른다
export function startTranslate() {
  btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'lang-btn';
  btn.dataset.notranslate = '';
  btn.textContent = 'ENG';
  btn.addEventListener('click', () => setLang(!on));
  document.body.appendChild(btn);

  // 나중에 새로 그려지는 부분(댓글, 매일 사진, 창)도 번역한다
  new MutationObserver(list => {
    if (!on) return;
    for (const m of list) {
      if (m.type === 'characterData') { if (HANGUL.test(m.target.nodeValue) && !skip(m.target.parentElement)) translateNode(m.target); }
      else if (m.type === 'attributes') { if (!skipAttr(m.target)) translateAttrs(m.target); }
      else m.addedNodes.forEach(translateTree);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  let saved = 'ko';
  try { saved = localStorage.getItem(LANG_KEY) || 'ko'; } catch (e) { /* 무시 */ }
  if (saved === 'en') setLang(true);
}
