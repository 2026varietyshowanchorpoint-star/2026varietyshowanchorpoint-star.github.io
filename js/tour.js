// 처음 온 사람에게 보여 주는 사용법 안내 (주문 화면).
// 화면의 버튼 하나씩 밝게 비추고 설명을 붙인다. 언제든 '건너뛰기'로 끌 수 있고,
// 위쪽 '사용법' 버튼을 누르면 다시 볼 수 있다. 한 번 보거나 건너뛰면 이 브라우저에서는 다시 저절로 안 뜬다.
import { $, esc } from './ui.js?v=5';

const SEEN_KEY = 'fund-tour-seen-v1';

// target: 비출 곳 (없거나 안 보이면 화면 가운데에 설명만 뜬다)
const STEPS = [
  {
    title: '펀드 주문은 이렇게 해요',
    text: '처음이라면 30초만 보고 가세요. 화면에서 무엇을 누르면 되는지 하나씩 알려 드릴게요.',
  },
  {
    target: () => document.querySelector('.board-row:not(.sold) .stepper, .board-row:not(.sold) .opt-add'),
    title: '메뉴 담기',
    text: '+를 누르면 하나씩 담겨요. 여러 개를 살 땐 숫자 칸을 눌러 개수를 바로 적어도 돼요.',
  },
  {
    target: () => $('#etaNow'),
    title: '예상 시간',
    text: '지금 주문하면 얼마나 걸리는지 여기 나와요. 주문이 많이 밀려 있으면 길어지고, 펀드 담당자가 시간을 따로 알려 주기도 해요.',
  },
  {
    target: () => $('#cartBar'),
    peek: '#cartBar',
    title: '장바구니',
    text: '담은 개수와 금액이 여기 모여요. 주문하기를 누르면 주문서가 열려요.',
  },
  {
    title: '주문서 쓰기',
    text: '학년 반 이름을 적고, 배달이나 픽업을 골라요. 배달은 목록에 있는 방 중에서 골라야 가져다줄 수 있어요. 계좌이체를 고르면 계좌번호 옆 복사 버튼을 눌러 은행 앱에 붙여 넣으면 돼요.',
  },
  {
    target: () => document.querySelector('.tab[data-tab=orders]'),
    title: '내 주문',
    text: '언제쯤 나오는지(예상 시간)와 지금 상태(접수됨, 만드는 중, 배달 중)가 여기 나와요. 주문하고 3분 안에는 직접 취소할 수 있고, 취소한 주문은 기록을 지울 수 있어요.',
  },
  {
    target: () => document.querySelector('.tab[data-tab=coupons]'),
    title: '쿠폰함',
    text: '받은 쿠폰이 여기 모여요. 주문서에서 쿠폰을 고르면 금액이 빠져요.',
  },
  {
    target: () => document.querySelector('.tv-link'),
    title: '버라이어티 쇼 소개 페이지',
    text: '이 버튼을 누르면 버라이어티 쇼 소개 페이지로 가요. 올해 주제 말씀, 팀 소개, 학년별 무대, 매일 올라오는 연습 사진을 볼 수 있어요. 소개 페이지 맨 아래 펀드 주문 페이지를 누르면 다시 여기로 와요.',
  },
  {
    target: () => $('#userBtn'),
    title: '로그인과 내 정보',
    text: '학교 계정(@his.sc.kr)으로 로그인해야 주문할 수 있어요. 내 정보에 학년 반과 자주 받는 방을 정해 두면 주문서가 저절로 채워져요.',
  },
  {
    target: () => $('#helpBtn'),
    title: '다시 보고 싶으면',
    text: '이 안내는 사용법 버튼을 누르면 언제든 다시 볼 수 있어요.',
  },
];

let root = null;
let idx = 0;
let peeked = null;

const visible = el => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

export function maybeStartTour() {
  let seen = false;
  try { seen = !!localStorage.getItem(SEEN_KEY); } catch (e) { seen = true; }
  if (seen || root || document.querySelector('.modal-wrap')) return;
  startTour();
}

export function startTour() {
  end(false);
  idx = 0;
  root = document.createElement('div');
  root.className = 'tour';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'tourTitle');
  root.innerHTML = `
    <div class="tour-hole"></div>
    <div class="tour-card">
      <div class="tour-step"></div>
      <h3 id="tourTitle"></h3>
      <p class="tour-text"></p>
      <div class="tour-btns">
        <button type="button" class="btn ghost small" data-tour="skip">건너뛰기</button>
        <span class="tour-spacer"></span>
        <button type="button" class="btn small" data-tour="prev">이전</button>
        <button type="button" class="btn primary small" data-tour="next">다음</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  document.body.classList.add('no-scroll');
  root.addEventListener('click', e => {
    const act = e.target.closest('[data-tour]')?.dataset.tour;
    if (act === 'skip') end(true);
    else if (act === 'prev') go(idx - 1);
    else if (act === 'next') (idx >= STEPS.length - 1 ? end(true) : go(idx + 1));
  });
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', place);
  go(0);
}

function onKey(e) {
  if (!root) return;
  if (e.key === 'Escape') end(true);
  else if (e.key === 'ArrowRight') (idx >= STEPS.length - 1 ? end(true) : go(idx + 1));
  else if (e.key === 'ArrowLeft' && idx > 0) go(idx - 1);
}

function unpeek() {
  if (peeked) { peeked.el.classList.toggle('hidden', peeked.wasHidden); peeked = null; }
}

function go(i) {
  if (!root) return;
  unpeek();
  idx = Math.max(0, Math.min(i, STEPS.length - 1));
  const s = STEPS[idx];
  if (s.peek) {
    const el = $(s.peek);
    if (el) { peeked = { el, wasHidden: el.classList.contains('hidden') }; el.classList.remove('hidden'); }
  }
  $('.tour-step', root).textContent = `${idx + 1} / ${STEPS.length}`;
  $('#tourTitle', root).textContent = s.title;
  $('.tour-text', root).innerHTML = esc(s.text);
  $('[data-tour=prev]', root).classList.toggle('hidden', idx === 0);
  $('[data-tour=next]', root).textContent = idx === 0 ? '시작' : idx === STEPS.length - 1 ? '다 봤어요' : '다음';
  const t = s.target && s.target();
  if (visible(t) && getComputedStyle(t).position !== 'fixed' && !t.closest('.topbar')) t.scrollIntoView({ block: 'center' });
  place();
  $('[data-tour=next]', root).focus();
}

function place() {
  if (!root) return;
  const s = STEPS[idx];
  const t = s.target && s.target();
  const hole = $('.tour-hole', root), card = $('.tour-card', root);
  const vw = window.innerWidth, vh = window.innerHeight;
  if (!visible(t)) {
    root.classList.add('center');
    hole.style.cssText = '';
    card.style.cssText = '';
    return;
  }
  root.classList.remove('center');
  const r = t.getBoundingClientRect();
  const pad = 6;
  hole.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
  const cw = Math.min(340, vw - 24);
  const ch = card.offsetHeight || 180;
  const below = r.bottom + pad + 12;
  const top = below + ch < vh - 8 ? below : Math.max(8, r.top - pad - 12 - ch);
  const left = Math.min(Math.max(12, r.left + r.width / 2 - cw / 2), vw - cw - 12);
  card.style.cssText = `width:${cw}px;left:${left}px;top:${top}px`;
}

function end(markSeen) {
  unpeek();
  if (markSeen) { try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* 무시 */ } }
  if (!root) return;
  root.remove();
  root = null;
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', place);
  if (!document.querySelector('.modal-wrap')) document.body.classList.remove('no-scroll');
}
