// 펀드 페이지와 개발자 페이지가 같이 쓰는 화면 조각 (주문판, 메뉴 관리, 매출, 운영 설정)
// 페이지는 따로지만 기능 코드는 한 곳에서 고치도록 여기 모았다.
import { SHOP } from './config.js';
import { store, normCouponCode } from './store.js?v=4';

/* ---------- 새 주문 알림 소리 (배달의민족) ----------
   브라우저는 사람이 화면을 한 번도 안 누른 페이지에서 소리를 못 내게 막는다 (아이폰·아이패드는 더 엄격하다).
   그래서 담당자가 화면을 처음 누를 때 소리 파일을 소리 없이 한 번 틀었다 멈춰서 허락을 받아 두고,
   그 뒤에 새 주문이 오면 진짜로 튼다. 주문 화면 위에 "알림 소리 켜기" 버튼도 있다. */
let orderAudio = null, audioCtx = null, soundReady = false;
const soundWatchers = new Set();
const getAudio = () => {
  if (!orderAudio && SHOP.orderSound) { orderAudio = new Audio(SHOP.orderSound); orderAudio.preload = 'auto'; }
  return orderAudio;
};
const setSoundReady = () => { if (!soundReady) { soundReady = true; soundWatchers.forEach(f => f()); } };
function unlockSound() {   // 사람이 누르는 순간 안에서 불러야 한다
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { /* 무시 */ }
  const a = getAudio();
  if (!a) { setSoundReady(); return Promise.resolve(true); }
  a.muted = true;
  return Promise.resolve(a.play())
    .then(() => { a.pause(); a.currentTime = 0; a.muted = false; setSoundReady(); return true; })
    .catch(() => { a.muted = false; return false; });
}
let soundHooked = false;
function hookSoundUnlock() {
  if (soundHooked) return; soundHooked = true;
  const once = () => { if (!soundReady) unlockSound(); };
  ['pointerdown', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, once, { capture: true, passive: true }));
}
function tone() {   // 소리 파일을 못 틀 때 짧은 '띵'
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.2, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    o.start(); o.stop(audioCtx.currentTime + 0.5);
  } catch (e) { /* 무시 */ }
}
function beep() {
  const a = getAudio();
  if (a) {
    try {
      a.muted = false; a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(err => { console.warn('알림 소리가 막혔어요:', err && err.name); tone(); });
      return;
    } catch (e) { /* 아래 '띵'으로 */ }
  }
  tone();
}
import { MENU_IMAGES, menuImage } from './menu-images.js';
import { $, $$, won, esc, forgotHelp, openModal, closeModal, timeText, badge, toast, errText, notify, STATUS, PAYMENT, WALKUP_PAY, CATEGORY, DAYS, cleanRooms, roomLabel, ETA_STEPS, staffEta, autoEtaMinutes, etaText, clockText,
  menuOptions, hasOptions, cartLine, itemLabel, optionPicker, MAX_OPTION_GROUPS, MAX_OPTION_CHOICES } from './ui.js?v=5';

/* ---------- 로그인 화면 (펀드/개발자 공통) ---------- */

export function loginGate(root, { title, demoButton }) {
  root.innerHTML = `
    <div class="card narrow">
      <div class="gate-logo" aria-label="로고 자리">로고<br>자리</div>
      <h2>${esc(title)}</h2>
      ${demoButton ? `<button class="btn primary wide" id="demoBtn">${esc(demoButton.label)}</button><div class="or">또는</div>` : ''}
      <button class="btn google wide" id="gBtn">구글 계정으로 로그인</button>
      <form id="lf" class="form">
        <input type="email" name="email" placeholder="학교 메일 (아이디@his.sc.kr)" required>
        <input type="password" name="pw" placeholder="비밀번호">
        <button class="btn wide" type="submit">이메일로 로그인</button>
      </form>
      ${forgotHelp()}
      <p class="muted small-note">로그인하면 이메일과 접속 시간이 기록돼요.</p>
    </div>`;
  if (demoButton) $('#demoBtn', root).onclick = demoButton.onClick;
  $('#gBtn', root).onclick = () => store.signInGoogle().catch(e => toast(errText(e), 'error'));
  $('#lf', root).onsubmit = ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    store.signInEmail(f.get('email'), f.get('pw')).catch(e => toast(errText(e), 'error'));
  };
}

export function deniedGate(root, user, { message, demoButton }) {
  root.innerHTML = `
    <div class="card narrow">
      <h2>권한이 없어요</h2>
      <p>${esc(user.email || '')}</p>
      <p class="muted">${esc(message)}</p>
      <code class="uid">${esc(user.uid)}</code>
      ${demoButton ? `<button class="btn primary wide" id="demoBtn">${esc(demoButton.label)}</button>` : ''}
      <button class="btn ghost wide" id="outBtn2">다른 계정으로 로그인</button>
    </div>`;
  if (demoButton) $('#demoBtn', root).onclick = demoButton.onClick;
  $('#outBtn2', root).onclick = () => store.signOut();
}

/* ---------- 주문판 ---------- */

const FILTERS = [
  ['active', '진행 중', o => !['done', 'cancelled'].includes(o.status)],
  ['pending', '접수됨', o => o.status === 'pending'],
  ['making', '만드는 중', o => o.status === 'making'],
  ['delivering', '배달 중', o => o.status === 'delivering'],
  ['ready', '픽업 대기', o => o.status === 'ready'],
  ['unpaid', '받을 돈', o => ['transfer', 'credit'].includes(o.payment) && !o.paid && o.status !== 'cancelled'],
  ['done', '완료', o => o.status === 'done'],
  ['cancelled', '취소', o => o.status === 'cancelled'],
  ['all', '전체', () => true],
];
const NEXT = {
  pending: [['making', '만들기 시작']],
  making: [['delivering', '배달 출발'], ['ready', '나왔어요 (픽업)']],
  delivering: [['done', '배달 완료']],
  ready: [['done', '전달 완료']],
  done: [], cancelled: [], // 취소한 주문은 되살리지 않는다 (순번 할인 숫자가 꼬인다)
};

// 예상 시간 알리기 창. 분을 고르고 이유를 적는다. onAuto가 있으면 '자동으로 돌리기' 버튼이 생긴다
function openEtaModal({ title, intro, minutes = 15, reason = '', onSave, onAuto }) {
  const m = openModal(`
    <h2>${esc(title)}</h2>
    <p class="muted">${esc(intro)}</p>
    <form class="form" id="etaForm">
      <fieldset class="eta-pick">
        <legend>걸리는 시간</legend>
        ${ETA_STEPS.map(n => `<label class="radio"><input type="radio" name="pick" value="${n}" ${n === minutes ? 'checked' : ''}>${n}분</label>`).join('')}
      </fieldset>
      <label>직접 적기 (분)<input name="custom" type="number" inputmode="numeric" min="1" max="240" placeholder="예: 25" value="${ETA_STEPS.includes(minutes) ? '' : esc(minutes)}"></label>
      <label>이유 (학생 화면에 같이 보여요)<input name="reason" maxlength="80" value="${esc(reason)}" placeholder="예: 주문이 밀려 있어요, 재료를 다시 사 오는 중이에요"></label>
      <button class="btn primary wide" type="submit">학생에게 알리기</button>
    </form>
    ${onAuto ? '<button class="btn wide" id="etaAuto">자동 계산으로 돌리기</button>' : ''}
    <button class="btn ghost wide" id="etaClose">닫기</button>`);
  $('input[name=custom]', m).addEventListener('input', e => { if (e.target.value) $$('input[name=pick]', m).forEach(r => (r.checked = false)); });
  $$('input[name=pick]', m).forEach(r => r.addEventListener('change', () => ($('input[name=custom]', m).value = '')));
  $('#etaForm', m).onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const min = Math.round(Number(f.get('custom')) || Number(f.get('pick')) || 0);
    if (!(min >= 1 && min <= 240)) return toast('시간을 1분에서 240분 사이로 골라 주세요.', 'error');
    try { await onSave(min, String(f.get('reason') || '').trim().slice(0, 80)); closeModal(); } catch (err) { toast(errText(err), 'error'); }
  };
  if (onAuto) $('#etaAuto', m).onclick = async () => { try { await onAuto(); closeModal(); } catch (err) { toast(errText(err), 'error'); } };
  $('#etaClose', m).onclick = closeModal;
}

// dev: true면 아무 상태로나 바꾸기, 주문 삭제가 추가된다
export function mountOrders(root, { dev = false, onNewCount, onOrders } = {}) {
  root.innerHTML = `
    <button class="sound-banner ${soundReady ? 'hidden' : ''}" type="button" data-r="soundBanner">
      <b>새 주문 소리가 꺼져 있어요</b>
      <span>여기를 한 번 누르면 새 주문이 올 때 배달의민족 소리가 나요. 화면을 새로고침하면 다시 눌러야 해요.</span>
    </button>
    <div class="open-bar" data-r="open"></div>
    <div class="prep" data-r="prep"></div>
    <div class="toolbar">
      <div class="chips" data-r="filters"></div>
      <input type="search" data-r="search" placeholder="번호, 이름, 위치, 이메일 검색">
    </div>
    <div class="list-tools hidden" data-r="bulk"></div>
    <div class="order-board" data-r="list"></div>`;
  const st = { orders: [], filter: 'active', query: '', seen: null, fresh: new Set() };
  const R = n => $(`[data-r=${n}]`, root);
  hookSoundUnlock();
  soundWatchers.add(() => { renderOpen(); R('soundBanner').classList.add('hidden'); });
  R('soundBanner').addEventListener('click', async () => {
    const ok = await unlockSound();
    beep();
    if (!ok) toast('이 브라우저가 소리를 막고 있어요. 휴대폰 무음 모드와 볼륨을 확인해 주세요.', 'error');
  });

  // 담당자 취소: 이유를 꼭 받는다. 주문자 화면에 이유가 같이 뜬다. 쿠폰을 썼으면 돌려준다
  async function cancelWithReason(id) {
    const o = st.orders.find(x => x.id === id);
    const reason = prompt(`#${o ? o.number : ''} 주문을 취소할까요?\n주문자에게 보낼 취소 이유를 적어 주세요.${o && o.coupon ? '\n(쓴 쿠폰은 주문자에게 돌려줘요)' : ''}`, '');
    if (reason === null) return false;
    if (!reason.trim()) { toast('취소 이유를 적어야 취소돼요.', 'error'); return false; }
    await store.cancelOrder(id, reason.trim());
    return true;
  }

  // 접수됨·만드는 중 주문의 메뉴를 다 더해서 "지금 만들 것"을 보여 준다
  function renderPrep() {
    const sum = {};
    st.orders.filter(o => ['pending', 'making'].includes(o.status))
      .forEach(o => (o.items || []).forEach(i => { const n = itemLabel(i); sum[n] = (sum[n] || 0) + (Number(i.qty) || 0); }));
    const list = Object.entries(sum).sort((a, b) => b[1] - a[1]);
    R('prep').innerHTML = list.length
      ? `<span class="prep-label">지금 만들 것</span>${list.map(([n, q]) => `<span class="prep-item"><b>${q}</b> ${esc(n)}</span>`).join('')}`
      : '';
  }
  // 들어온 지 몇 분 됐는지 (진행 중인 주문만)
  function ageTag(o) {
    if (['done', 'cancelled'].includes(o.status) || !o.createdAt) return '';
    const min = Math.floor((Date.now() - o.createdAt) / 60000);
    const cls = min >= 25 ? 'age late' : min >= 15 ? 'age slow' : 'age';
    return `<span class="${cls}">${min < 1 ? '방금' : min + '분째'}</span>`;
  }

  function card(o) {
    const change = o.payment === 'cash' && o.cashGiven > o.total ? o.cashGiven - o.total : 0;
    return `
    <article class="order-card ticket-card admin-card st-${esc(o.status)} ${st.fresh.has(o.id) ? 'fresh' : ''}" data-id="${esc(o.id)}">
      <div class="stub">
        <span class="stub-num">${esc(o.number)}</span>
        ${ageTag(o)}
      </div>
      <div class="ticket-main">
        <header>${badge(o.status)}${o.source === 'walkup' ? '<span class="badge badge-blue">현장</span>' : o.source === 'kiosk' ? '<span class="badge badge-blue">키오스크</span>' : ''}${o.coupon ? '<span class="badge badge-green">쿠폰</span>' : ''}${o.milestoneDiscount ? `<span class="badge badge-purple">${esc(o.seq)}번째</span>` : ''}${o.pickup ? '<span class="badge badge-purple">픽업</span>' : ''}<span class="time">${timeText(o.createdAt)}</span></header>
        <div class="who"><strong>${esc(o.student)}</strong>${o.pickup ? '' : `<span class="where">${esc(o.location)}</span>`}</div>
        <ul class="items">${(o.items || []).map(i => `<li><span>${esc(itemLabel(i))}</span><b>${esc(i.qty)}</b></li>`).join('')}</ul>
        ${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
        <div class="meta">
          <span>${esc(PAYMENT[o.payment] || o.payment)}</span>
          ${change ? `<span class="warn-text">거스름돈 ${won(change)} (${won(o.cashGiven)} 냄)</span>` : ''}
          <strong>${won(o.total)}</strong>
        </div>
        ${o.couponDiscount || o.milestoneDiscount ? `<div class="discount-tags">
          <span>상품 ${won(o.subtotal)}</span>
          ${o.couponDiscount ? `<span class="badge badge-green">쿠폰 -${won(o.couponDiscount)}</span><span class="muted">${esc(o.couponName || '')}</span>` : ''}
          ${o.milestoneDiscount ? `<span class="badge badge-purple">${esc(o.seq)}번째 주문 -${won(o.milestoneDiscount)}</span>` : ''}
        </div>` : ''}
        ${o.status === 'cancelled' ? `<p class="cancel-reason">${o.cancelledBy === 'buyer' ? '주문자가 직접 취소' : `담당자 취소${o.cancelReason ? `: ${esc(o.cancelReason)}` : ''}`}</p>` : ''}
        ${o.etaAt && ['pending', 'making', 'delivering'].includes(o.status) ? `<p class="eta-line">학생에게 <b>${clockText(o.etaAt)}</b>쯤이라고 알림${o.etaNote ? `<span class="eta-why">${esc(o.etaNote)}</span>` : ''}</p>` : ''}
        <div class="actions">
          ${(NEXT[o.status] || []).filter(([s]) => o.source === 'walkup' ? true : !(o.pickup && s === 'delivering') && !(o.pickup === false && s === 'ready')).map(([s, label]) => `<button class="btn primary small" data-set="${s}">${label}</button>`).join('')}
          ${o.payment === 'transfer' && o.status !== 'cancelled'
            ? `<button class="btn small ${o.paid ? 'good' : ''}" data-paid="${o.paid ? 0 : 1}">${o.paid ? '입금 확인됨' : '입금 확인'}</button>` : ''}
          ${o.payment === 'credit' && o.status !== 'cancelled'
            ? `<button class="btn small ${o.paid ? 'good' : ''}" data-paid="${o.paid ? 0 : 1}">${o.paid ? '외상 받음' : '외상 받기'}</button>` : ''}
          ${['pending', 'making', 'delivering'].includes(o.status) ? '<button class="btn small" data-eta>시간 알리기</button>' : ''}
          ${!['done', 'cancelled'].includes(o.status) ? '<button class="btn ghost small" data-set="cancelled">취소</button>' : ''}
          ${dev ? `<select class="small-select" data-force aria-label="상태 강제 변경">
              <option value="">상태 강제 변경</option>
              ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
            </select>
            <button class="btn ghost small danger" data-del>삭제</button>` : ''}
          ${!dev && o.status === 'cancelled' ? '<button class="btn ghost small danger" data-del>기록 지우기</button>' : ''}
        </div>
        ${o.email ? `<div class="sub">${esc(o.email)}</div>` : ''}
      </div>
    </article>`;
  }

  function render() {
    R('filters').innerHTML = FILTERS.map(([key, label, fn]) =>
      `<button class="chip ${st.filter === key ? 'on' : ''}" data-f="${key}">${label} ${st.orders.filter(fn).length}</button>`).join('');
    const fn = FILTERS.find(f => f[0] === st.filter)[2];
    const q = st.query.toLowerCase();
    let list = st.orders.filter(fn);
    if (q) list = list.filter(o => [o.number, o.student, o.location, o.email].join(' ').toLowerCase().includes(q));
    // 진행 중인 주문은 먼저 들어온 것부터
    if (['active', 'pending', 'making', 'delivering', 'ready'].includes(st.filter)) list = [...list].reverse();
    R('list').innerHTML = list.length ? list.map(card).join('') : '<p class="empty">해당하는 주문이 없어요.</p>';
    // 취소 탭: 쌓인 취소 기록을 한 번에 지운다
    const nCancel = st.orders.filter(o => o.status === 'cancelled').length;
    R('bulk').classList.toggle('hidden', st.filter !== 'cancelled' || !nCancel);
    R('bulk').innerHTML = `<span class="muted">취소된 주문 ${nCancel}개. 지워도 매출과 주문 번호는 그대로예요.</span><button class="btn small danger" data-clear-cancelled>취소 기록 모두 지우기</button>`;
    renderPrep();
    if (onNewCount) onNewCount(st.fresh.size);
  }

  R('filters').addEventListener('click', e => {
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (f) { st.filter = f; render(); }
  });
  R('search').addEventListener('input', e => { st.query = e.target.value.trim(); render(); });
  R('bulk').addEventListener('click', async e => {
    const btn = e.target.closest('[data-clear-cancelled]');
    if (!btn) return;
    const ids = st.orders.filter(o => o.status === 'cancelled').map(o => o.id);
    if (!ids.length || !confirm(`취소된 주문 기록 ${ids.length}개를 모두 지울까요? 되돌릴 수 없어요.`)) return;
    btn.disabled = true;
    let done = 0;
    try { for (const x of ids) { await store.deleteOrder(x); done++; } toast(`취소 기록 ${done}개를 지웠어요.`); }
    catch (err) { toast(`${done}개 지우고 멈췄어요: ${errText(err)}`, 'error'); }
    btn.disabled = false;
  });

  R('list').addEventListener('change', async e => {
    if (!('force' in e.target.dataset) || !e.target.value) return;
    const id = e.target.closest('.order-card').dataset.id;
    try {
      if (e.target.value === 'cancelled') { if (await cancelWithReason(id)) toast('취소했어요.'); e.target.value = ''; return; }
      await store.updateOrder(id, { status: e.target.value }); toast('상태를 바꿨어요.');
    } catch (err) { toast(errText(err), 'error'); }
  });
  R('list').addEventListener('click', async e => {
    const cardEl = e.target.closest('.order-card');
    if (!cardEl) return;
    const id = cardEl.dataset.id;
    st.fresh.delete(id);
    const btn = e.target.closest('button');
    if (!btn) { if (e.target.tagName !== 'SELECT') render(); return; }
    try {
      if (btn.dataset.set === 'cancelled') {
        btn.disabled = true;
        if (await cancelWithReason(id)) toast(`#${st.orders.find(o => o.id === id)?.number} 취소했어요. 주문자에게 알림이 가요.`);
        btn.disabled = false;
      } else if (btn.dataset.set) {
        btn.disabled = true;
        await store.updateOrder(id, { status: btn.dataset.set });
        const num = st.orders.find(o => o.id === id)?.number;
        toast(`#${num} ${STATUS[btn.dataset.set].label}`);
        // 픽업 주문이 나오면 학생 화면 위쪽에 "방금 나온 번호"로 띄운다
        if (btn.dataset.set === 'ready' && num) {
          store.updateSettings({ ready: [num, ...(lastReady || []).filter(n => n !== num)].slice(0, 6), readyAt: Date.now() }).catch(() => {});
        }
      } else if (btn.dataset.paid) {
        await store.updateOrder(id, { paid: btn.dataset.paid === '1' });
      } else if ('eta' in btn.dataset) {
        const o = st.orders.find(x => x.id === id);
        const left = o.etaAt ? Math.max(1, Math.round((o.etaAt - Date.now()) / 60000)) : 15;
        openEtaModal({
          title: `#${o.number} ${o.student} 예상 시간`,
          intro: '지금부터 몇 분 뒤에 나오거나 도착하는지 골라 주세요. 이 학생 화면의 예상 시간이 바뀌고 알림이 가요.',
          minutes: left, reason: o.etaNote || '',
          onSave: async (min, reason) => {
            await store.updateOrder(id, { etaAt: Date.now() + min * 60000, etaNote: reason });
            toast(`#${o.number} 학생에게 ${min}분 뒤라고 알렸어요.`);
          },
        });
      } else if ('del' in btn.dataset) {
        const o = st.orders.find(x => x.id === id);
        if (!confirm(o && o.status === 'cancelled' ? `#${o.number} 취소된 주문 기록을 지울까요? 되돌릴 수 없어요.` : '주문을 완전히 지울까요? 되돌릴 수 없어요.')) return;
        await store.deleteOrder(id);
        toast('지웠어요.');
      }
    } catch (err) { toast(errText(err), 'error'); btn.disabled = false; }
  });

  // 주문 받기 스위치: 주문판 맨 위에서 바로 켜고 끈다
  let open = true;
  let settings = {};
  const renderOpen = () => {
    const se = staffEta(settings);
    const etaHtml = se
      ? `학생 화면 예상 시간: <b>${etaText(se.minutes)}</b> (직접 정함${se.reason ? `, ${esc(se.reason)}` : ''})`
      : `학생 화면 예상 시간: <b>${etaText(autoEtaMinutes(queueNow(), true))}</b> (자동, 지금 만들 주문 ${queueNow().orders}개)`;
    R('open').className = 'open-bar ' + (open ? 'on' : 'off');
    R('open').innerHTML = `<span>${open ? '학생 주문을 받는 중이에요' : '학생 주문이 막혀 있어요'}</span>
      <em class="open-eta">${etaHtml}</em>
      <div class="open-btns">
        <button class="btn small ${soundReady ? '' : 'sound-off'}" data-sound>${soundReady ? '소리 테스트' : '알림 소리 켜기'}</button>
        <button class="btn small" data-eta-all>예상 시간 알리기</button>
        <button class="btn small" data-toggle-open>${open ? '주문 마감하기' : '주문 다시 받기'}</button>
      </div>`;
  };
  // 지금 만들 주문 수 (접수됨 + 만드는 중). 학생 화면 자동 예상 시간에 쓴다
  const queueNow = () => {
    const act = st.orders.filter(o => ['pending', 'making'].includes(o.status));
    return { orders: act.length, items: act.reduce((n, o) => n + (o.items || []).reduce((a, i) => a + (Number(i.qty) || 0), 0), 0) };
  };
  // 값이 바뀌었거나 10분이 지났을 때만 settings.queue를 고친다 (펀드 화면이 여러 개 열려 있어도 같은 값)
  let queueTimer = null;
  const publishQueue = () => {
    clearTimeout(queueTimer);
    queueTimer = setTimeout(() => {
      const q = queueNow(), old = settings.queue || {};
      if (old.orders === q.orders && old.items === q.items && Date.now() - (old.at || 0) < 10 * 60 * 1000) return;
      store.updateSettings({ queue: { ...q, at: Date.now() } }).catch(() => {});
    }, 1500);
  };
  let lastReady = [];
  const unsubSettings = store.watchSettings(s => { settings = s || {}; open = settings.open ?? SHOP.defaultOpen; open = open !== false; lastReady = settings.ready || []; renderOpen(); });
  const queueTick = setInterval(publishQueue, 5 * 60 * 1000);
  const ageTimer = setInterval(() => render(), 30000); // 경과 시간 갱신
  R('open').addEventListener('click', async e => {
    if (e.target.closest('[data-eta-all]')) {
      const se = staffEta(settings);
      openEtaModal({
        title: '학생 화면 예상 시간',
        intro: '지금 주문하면 얼마나 걸리는지 모든 학생 화면에 보여요. 6시간이 지나거나 자동으로 돌리면 다시 주문 수로 계산해요.',
        minutes: se ? Number(se.minutes) : autoEtaMinutes(queueNow(), true),
        reason: se ? se.reason || '' : '',
        onSave: async (min, reason) => { await store.updateSettings({ eta: { minutes: min, reason, at: Date.now() } }); toast(`학생 화면 예상 시간을 ${min}분으로 바꿨어요.`); },
        onAuto: async () => { await store.updateSettings({ eta: null }); toast('예상 시간을 다시 자동으로 계산해요.'); },
      });
      return;
    }
    if (e.target.closest('[data-sound]')) {
      const ok = await unlockSound();
      beep();
      if (!ok) toast('이 브라우저가 소리를 막고 있어요. 휴대폰 무음 모드와 볼륨을 확인해 주세요.', 'error');
      return;
    }
    if (!e.target.closest('[data-toggle-open]')) return;
    if (open && !confirm('학생 주문을 마감할까요? 현장 주문 기록은 계속 할 수 있어요.')) return;
    try { await store.updateSettings({ open: !open }); toast(open ? '주문을 마감했어요.' : '주문을 다시 받아요.'); } catch (err) { toast(errText(err), 'error'); }
  });

  const unsubOrders = store.watchAllOrders(list => {
    if (st.seen) {
      const added = list.filter(o => !st.seen.has(o.id));
      if (added.length) {
        added.forEach(o => st.fresh.add(o.id));
        beep();
        notify('새 주문', added.map(o => `#${o.number} ${o.student} ${won(o.total)}`).join('\n'));
      }
    }
    st.seen = new Set(list.map(o => o.id));
    st.orders = list;
    render();
    renderOpen();
    publishQueue();
    if (onOrders) onOrders(list);
  }, e => toast('주문을 불러오지 못했어요: ' + errText(e), 'error'));

  const unsub = () => { unsubOrders(); unsubSettings && unsubSettings(); clearInterval(ageTimer); clearInterval(queueTick); clearTimeout(queueTimer); };
  return { unsub, clearFresh() { st.fresh.clear(); render(); }, get orders() { return st.orders; } };
}

/* ---------- 메뉴 관리 ---------- */

export function mountMenu(root) {
  root.innerHTML = `
    <form class="card form inline" data-r="add">
      <h3>메뉴 추가</h3>
      <input name="name" placeholder="이름" required>
      <input name="price" type="number" min="0" step="100" placeholder="가격" required>
      <select name="category"><option value="food">음식</option><option value="drink">음료</option></select>
      <input name="description" placeholder="설명 (선택)">
      <input name="imageUrl" type="hidden">
      <button type="button" class="pic-pick" data-r="addPic" aria-label="사진 고르기"><img src="images/menu/food/default.svg" alt=""><span>사진 고르기</span></button>
      <button class="btn primary" type="submit">추가</button>
    </form>
    <details class="card bulk">
      <summary>여러 개 한꺼번에 넣기</summary>
      <p class="muted">한 줄에 하나씩 <b>이름, 가격, 분류</b> 순서로 적어요. 분류는 음식 또는 음료이고, 안 적으면 음식이에요.</p>
      <textarea data-r="bulk" rows="6" placeholder="붕어빵 (팥), 1000, 음식&#10;아이스티, 1500, 음료"></textarea>
      <button class="btn primary" data-r="bulkGo">한꺼번에 추가</button>
    </details>
    <div data-r="list"></div>`;
  let menu = [];
  $('[data-r=bulkGo]', root).onclick = async () => {
    const lines = $('[data-r=bulk]', root).value.split('\n').map(l => l.trim()).filter(Boolean);
    const items = [], bad = [];
    lines.forEach((l, i) => {
      // "2,000원"처럼 가격 안에 쉼표가 있어도 되게: 첫 칸은 이름, 마지막 칸이 음식/음료면 분류, 나머지는 가격
      const parts = l.split(/[,\t]/).map(x => x.trim());
      const name = parts.shift();
      const cat = /^(음식|음료|food|drink)$/i.test(parts[parts.length - 1] || '') ? parts.pop() : '';
      const n = Number(parts.join('').replace(/[^0-9]/g, ''));
      if (!name || !n) bad.push(i + 1);
      else items.push({ name, price: n, category: /음료|drink/i.test(cat || '') ? 'drink' : 'food', description: '', imageUrl: '' });
    });
    if (bad.length) return toast(`${bad.join(', ')}번째 줄을 확인해 주세요. (이름, 가격)`, 'error');
    if (!items.length) return toast('넣을 메뉴가 없어요.', 'error');
    try {
      for (const it of items) await store.addMenu(it);
      $('[data-r=bulk]', root).value = '';
      toast(`메뉴 ${items.length}개를 추가했어요.`, 'good');
    } catch (e) { toast(errText(e), 'error'); }
  };
  const list = $('[data-r=list]', root);

  // 사진 고르기 창: 기본 그림 목록 + 이름으로 자동 + 직접 주소
  function pickImage(current, onPick) {
    const m = openModal(`
      <h2>사진 고르기</h2>
      <p class="muted">그림을 누르면 바로 들어가요. "자동"은 메뉴 이름에 맞는 그림을 알아서 붙여요.</p>
      <div class="pic-grid">
        <button class="pic-opt ${!current ? 'on' : ''}" data-pic=""><span class="pic-auto">자동</span><small>이름으로 찾기</small></button>
        ${MENU_IMAGES.map(i => `<button class="pic-opt ${current === i.path ? 'on' : ''}" data-pic="${esc(i.path)}"><img src="${esc(i.path)}" alt=""><small>${esc(i.name)}</small></button>`).join('')}
      </div>
      <label class="pic-url">직접 주소 넣기 (사진 파일 주소나 images/menu/... 경로)
        <div class="row"><input data-r="url" value="${esc(current && !MENU_IMAGES.some(i => i.path === current) ? current : '')}" placeholder="https://... 또는 images/menu/food/내사진.png"><button class="btn" data-r="useUrl">넣기</button></div>
      </label>
      <button class="btn ghost wide" data-r="close">닫기</button>`);
    m.addEventListener('click', e => {
      const opt = e.target.closest('[data-pic]');
      if (opt) { onPick(opt.dataset.pic); closeModal(); return; }
      if (e.target.closest('[data-r=useUrl]')) { onPick($('[data-r=url]', m).value.trim()); closeModal(); return; }
      if (e.target.closest('[data-r=close]')) closeModal();
    });
  }
  const addForm = $('[data-r=add]', root);
  const syncAddPic = () => {
    const f = new FormData(addForm);
    $('[data-r=addPic] img', root).src = menuImage({ imageUrl: f.get('imageUrl'), name: f.get('name'), category: f.get('category') });
  };
  addForm.addEventListener('input', syncAddPic);
  addForm.addEventListener('change', syncAddPic);
  $('[data-r=addPic]', root).onclick = () => pickImage(addForm.imageUrl.value, v => { addForm.imageUrl.value = v; syncAddPic(); });

  $('[data-r=add]', root).onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    try {
      await store.addMenu({
        name: f.get('name').trim(), price: Number(f.get('price')) || 0, category: f.get('category'),
        description: f.get('description').trim(), imageUrl: f.get('imageUrl').trim(),
      });
      ev.target.reset(); syncAddPic();
      toast('메뉴를 추가했어요.');
    } catch (e) { toast(errText(e), 'error'); }
  };

  function render() {
    if (!menu.length) { list.innerHTML = '<p class="empty">메뉴가 없어요. 위에서 추가하세요.</p>'; return; }
    list.innerHTML = menu.map((m, i) => `
      <div class="card menu-row ${m.soldOut ? 'sold' : ''}" data-id="${esc(m.id)}">
        <div class="order-btns">
          <button class="btn ghost small" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="위로">▲</button>
          <button class="btn ghost small" data-move="1" ${i === menu.length - 1 ? 'disabled' : ''} aria-label="아래로">▼</button>
        </div>
        <button type="button" class="pic-pick small" data-pic-for="${esc(m.id)}" title="사진 바꾸기"><img src="${esc(menuImage(m))}" alt="${esc(m.name)} 사진"></button>
        <input data-k="name" value="${esc(m.name)}" aria-label="이름">
        <input data-k="price" type="number" min="0" step="100" value="${esc(m.price)}" aria-label="가격">
        <select data-k="category" aria-label="분류">
          ${Object.entries(CATEGORY).map(([k, v]) => `<option value="${k}" ${m.category === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
        <input data-k="description" value="${esc(m.description || '')}" placeholder="설명" aria-label="설명">
        <button class="btn small opt-btn ${hasOptions(m) ? 'has' : ''}" data-opts title="${esc(optSummary(m))}">옵션${hasOptions(m) ? ` ${menuOptions(m).length}` : ''}</button>
        <button class="btn small ${m.soldOut ? 'primary' : ''}" data-sold>${m.soldOut ? '판매 재개' : '품절'}</button>
        <button class="btn ghost small danger" data-delmenu>삭제</button>
      </div>`).join('');
  }

  list.addEventListener('change', async e => {
    const k = e.target.dataset.k;
    if (!k) return;
    const id = e.target.closest('.menu-row').dataset.id;
    const v = k === 'price' ? Number(e.target.value) || 0 : e.target.value.trim();
    try { await store.updateMenu(id, { [k]: v }); toast('저장했어요.'); } catch (err) { toast(errText(err), 'error'); }
  });
  list.addEventListener('click', async e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.picFor) {
      const item = menu.find(x => x.id === btn.dataset.picFor);
      return pickImage(item.imageUrl || '', async v => {
        try { await store.updateMenu(item.id, { imageUrl: v }); toast('사진을 바꿨어요.'); } catch (err) { toast(errText(err), 'error'); }
      });
    }
    const id = btn.closest('.menu-row').dataset.id;
    const idx = menu.findIndex(m => m.id === id);
    const m = menu[idx];
    if ('opts' in btn.dataset) return editOptions(m);
    try {
      if ('sold' in btn.dataset) {
        await store.updateMenu(id, { soldOut: !m.soldOut });
        toast(m.soldOut ? `${m.name} 판매를 다시 시작했어요.` : `${m.name} 품절 처리했어요.`);
      } else if ('delmenu' in btn.dataset) {
        if (confirm(`'${m.name}' 메뉴를 지울까요?`)) await store.deleteMenu(id);
      } else if (btn.dataset.move) {
        const other = menu[idx + Number(btn.dataset.move)];
        if (!other) return;
        await Promise.all([store.updateMenu(id, { order: other.order }), store.updateMenu(other.id, { order: m.order })]);
      }
    } catch (err) { toast(errText(err), 'error'); }
  });

  const unsub = store.watchMenu(l => { menu = l; render(); });
  return { unsub };
}

const optSummary = m => menuOptions(m).map(g => `${g.name}: ${g.choices.map(c => c.price ? `${c.name} +${c.price}` : c.name).join(' / ')}`).join('\n');

// 메뉴 옵션 편집 창. 옵션 묶음(예: 맛, 토핑 추가)마다 선택지와 추가 금액을 적는다
function editOptions(m) {
  let groups = menuOptions(m).map(g => ({ ...g, choices: g.choices.map(c => ({ ...c })) }));
  const box = openModal(`
    <h2>${esc(m.name)} 옵션</h2>
    <p class="muted">기본 가격 ${won(m.price)}. 선택지 금액은 기본 가격에 더해지는 돈이에요 (0이면 추가 금액 없음).<br>
    "하나 고르기"는 맛처럼 꼭 하나를 고르는 옵션, "여러 개 고르기"는 토핑처럼 안 골라도 되고 여러 개 골라도 되는 옵션이에요.</p>
    <div data-r="groups"></div>
    <button class="btn wide" data-r="addGroup">+ 옵션 묶음 추가</button>
    <p class="opt-preview" data-r="preview"></p>
    <div class="row-btns">
      <button class="btn primary" data-r="saveOpts">저장</button>
      <button class="btn ghost" data-r="closeOpts">닫기</button>
    </div>`);
  box.classList.add('opt-edit-modal');
  const G = $('[data-r=groups]', box);
  const draw = () => {
    G.innerHTML = groups.length ? groups.map((g, gi) => `
      <section class="opt-edit" data-gi="${gi}">
        <div class="opt-edit-head">
          <input data-f="name" value="${esc(g.name)}" placeholder="옵션 이름 (예: 맛, 토핑 추가)" maxlength="30" aria-label="옵션 이름">
          <select data-f="pick" aria-label="고르는 방법">
            <option value="one" ${g.pick === 'one' ? 'selected' : ''}>하나 고르기 (꼭)</option>
            <option value="many" ${g.pick === 'many' ? 'selected' : ''}>여러 개 고르기 (선택)</option>
          </select>
          <button class="btn ghost small danger" data-del-group>묶음 지우기</button>
        </div>
        <ul class="opt-edit-choices">${g.choices.map((c, ci) => `
          <li data-ci="${ci}">
            <input data-f="cname" value="${esc(c.name)}" placeholder="선택지 (예: 슈크림)" maxlength="30" aria-label="선택지 이름">
            <label class="opt-edit-price">+<input data-f="cprice" type="number" min="0" step="100" value="${esc(c.price)}" aria-label="추가 금액">원</label>
            <button class="row-del" data-del-choice aria-label="선택지 지우기">×</button>
          </li>`).join('')}</ul>
        <button class="btn small" data-add-choice ${g.choices.length >= MAX_OPTION_CHOICES ? 'disabled' : ''}>+ 선택지</button>
      </section>`).join('') : '<p class="empty">옵션이 없어요. 아래 버튼으로 추가하세요.</p>';
    $('[data-r=addGroup]', box).disabled = groups.length >= MAX_OPTION_GROUPS;
    preview();
  };
  // 구매자에게 보일 가격 예시
  const preview = () => {
    const clean = menuOptions({ options: groups });
    if (!clean.length) { $('[data-r=preview]', box).textContent = ''; return; }
    const min = (Number(m.price) || 0) + clean.filter(g => g.pick === 'one').reduce((s, g) => s + Math.min(...g.choices.map(c => c.price)), 0);
    const max = (Number(m.price) || 0) + clean.reduce((s, g) => s + (g.pick === 'one' ? Math.max(...g.choices.map(c => c.price)) : g.choices.reduce((a, c) => a + c.price, 0)), 0);
    $('[data-r=preview]', box).textContent = min === max ? `구매자 가격: ${won(min)}` : `구매자 가격: ${won(min)} ~ ${won(max)} (고른 옵션에 따라)`;
  };
  G.addEventListener('input', e => {
    const sec = e.target.closest('[data-gi]'); if (!sec) return;
    const g = groups[sec.dataset.gi];
    const li = e.target.closest('[data-ci]');
    const f = e.target.dataset.f;
    if (f === 'name') g.name = e.target.value;
    else if (f === 'pick') g.pick = e.target.value;
    else if (f === 'cname') g.choices[li.dataset.ci].name = e.target.value;
    else if (f === 'cprice') g.choices[li.dataset.ci].price = Math.max(0, Math.round(Number(e.target.value) || 0));
    preview();
  });
  G.addEventListener('change', e => { if (e.target.dataset.f === 'pick') { groups[e.target.closest('[data-gi]').dataset.gi].pick = e.target.value; preview(); } });
  box.addEventListener('click', async e => {
    const sec = e.target.closest('[data-gi]');
    if (e.target.closest('[data-r=addGroup]')) {
      groups.push({ name: '', pick: 'one', choices: [{ name: '', price: 0 }, { name: '', price: 0 }] });
      draw(); $$('[data-f=name]', G).pop()?.focus(); return;
    }
    if (e.target.closest('[data-del-group]')) { groups.splice(sec.dataset.gi, 1); draw(); return; }
    if (e.target.closest('[data-add-choice]')) {
      groups[sec.dataset.gi].choices.push({ name: '', price: 0 }); draw();
      $$(`[data-gi="${sec.dataset.gi}"] [data-f=cname]`, G).pop()?.focus(); return;
    }
    if (e.target.closest('[data-del-choice]')) { groups[sec.dataset.gi].choices.splice(e.target.closest('[data-ci]').dataset.ci, 1); draw(); return; }
    if (e.target.closest('[data-r=closeOpts]')) { closeModal(); return; }
    if (e.target.closest('[data-r=saveOpts]')) {
      const bad = groups.findIndex(g => !g.name.trim() && g.choices.some(c => c.name.trim()));
      if (bad >= 0) return toast(`${bad + 1}번째 옵션 묶음의 이름을 적어 주세요.`, 'error');
      const empty = groups.findIndex(g => g.name.trim() && !g.choices.some(c => c.name.trim()));
      if (empty >= 0) return toast(`'${groups[empty].name.trim()}'에 선택지를 하나 이상 적어 주세요.`, 'error');
      const dup = groups.find(g => new Set(g.choices.map(c => c.name.trim()).filter(Boolean)).size !== g.choices.filter(c => c.name.trim()).length);
      if (dup) return toast(`'${dup.name.trim()}'에 이름이 같은 선택지가 있어요.`, 'error');
      const options = menuOptions({ options: groups });
      try {
        await store.updateMenu(m.id, { options });
        closeModal();
        toast(options.length ? `${m.name} 옵션을 저장했어요.` : `${m.name} 옵션을 모두 지웠어요.`, 'good');
      } catch (err) { toast(errText(err), 'error'); }
    }
  });
  draw();
}

/* ---------- 매출 ---------- */

export function renderStats(root, orders) {
  const valid = orders.filter(o => o.status !== 'cancelled');
  const sum = l => l.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const transfer = valid.filter(o => o.payment === 'transfer');
  const unpaid = transfer.filter(o => !o.paid);
  const byItem = {};
  valid.forEach(o => (o.items || []).forEach(i => {
    const r = (byItem[i.name] ||= { qty: 0, amount: 0 });
    r.qty += Number(i.qty) || 0;
    r.amount += (Number(i.qty) || 0) * (Number(i.price) || 0);
  }));
  const rows = Object.entries(byItem).sort((a, b) => b[1].amount - a[1].amount);
  root.innerHTML = `
    <div class="stat-grid">
      <div class="stat"><span>주문 수</span><strong>${valid.length}건</strong></div>
      <div class="stat"><span>총 매출</span><strong>${won(sum(valid))}</strong></div>
      <div class="stat"><span>현금</span><strong>${won(sum(valid.filter(o => o.payment === 'cash')))}</strong></div>
      <div class="stat"><span>계좌이체</span><strong>${won(sum(transfer))}</strong></div>
      <div class="stat warn"><span>외상 받을 돈</span><strong>${won(sum(valid.filter(o => o.payment === 'credit' && !o.paid)))} (${valid.filter(o => o.payment === 'credit' && !o.paid).length}건)</strong></div>
      <div class="stat warn"><span>입금 확인 전</span><strong>${won(sum(unpaid))} (${unpaid.length}건)</strong></div>
      <div class="stat"><span>취소</span><strong>${orders.length - valid.length}건</strong></div>
    </div>
    <table class="table">
      <thead><tr><th>메뉴</th><th>수량</th><th>금액</th></tr></thead>
      <tbody>${rows.map(([n, r]) => `<tr><td>${esc(n)}</td><td>${r.qty}</td><td>${won(r.amount)}</td></tr>`).join('') || '<tr><td colspan="3">아직 없음</td></tr>'}</tbody>
    </table>
    ${exportAllowed ? '<button class="btn" data-r="csv">주문 전체 CSV로 받기</button>' : ''}`;
  if (exportAllowed) $('[data-r=csv]', root).onclick = () => downloadCsv(`펀드주문_${today()}.csv`,
    ['번호', '시간', '상태', '학년반이름', '위치', '메뉴', '총액', '결제', '입금확인', '낸 금액', '요청사항', '이메일'],
    [...orders].reverse().map(o => [
      o.number, new Date(o.createdAt).toLocaleString('ko-KR'), STATUS[o.status]?.label || o.status, o.student, o.location,
      (o.items || []).map(i => `${itemLabel(i)} x${i.qty}`).join(', '), o.total, PAYMENT[o.payment] || o.payment,
      ['transfer', 'credit'].includes(o.payment) ? (o.paid ? 'O' : 'X') : '', o.cashGiven || '', o.note, o.email,
    ]));
}

/* ---------- 운영 설정 (주문 받기, 공지) ---------- */

export function mountSettings(root) {
  root.innerHTML = `
    <div class="card form">
      <h3>운영</h3>
      <label class="radio"><input type="checkbox" data-r="open"> 주문 받기 (끄면 학생 화면에서 주문 버튼이 막혀요)</label>
      <label>공지 (학생 화면 위쪽에 보여요)<textarea data-r="notice" rows="2"></textarea></label>
      <button class="btn" data-r="save">공지 저장</button>
    </div>
    <div class="card form rooms-card">
      <h3>배달 방 목록</h3>
      <p class="muted">학생은 배달할 때 이 목록에서만 방을 골라요. 특징에는 누구 방인지처럼 찾기 쉬운 말을 적어 주세요. 예) MH 402, 배덕화쌤 방<br>목록이 비어 있으면 학생이 위치를 직접 적어요.</p>
      <div class="room-rows" data-r="rooms"></div>
      <div class="row-wrap row">
        <button class="btn small" type="button" data-r="addRoom">방 추가</button>
        <button class="btn primary small" type="button" data-r="saveRooms">방 목록 저장</button>
        <span class="muted" data-r="roomState"></span>
      </div>
    </div>`;
  const open = $('[data-r=open]', root), notice = $('[data-r=notice]', root);
  open.onchange = async () => {
    try { await store.updateSettings({ open: open.checked }); toast(open.checked ? '주문을 받기 시작했어요.' : '주문을 마감했어요.'); }
    catch (e) { toast(errText(e), 'error'); }
  };
  $('[data-r=save]', root).onclick = async () => {
    try { await store.updateSettings({ notice: notice.value.trim() }); toast('공지를 저장했어요.'); } catch (e) { toast(errText(e), 'error'); }
  };
  // 방 목록 편집: 저장 전까지는 화면에서만 바뀐다
  let rooms = null, dirty = false;
  const roomBox = $('[data-r=rooms]', root);
  const roomRow = (r, i) => `
    <div class="room-row" data-i="${i}">
      <input data-k="room" value="${esc(r.room)}" placeholder="방 번호 (예: MH 402)" maxlength="20" aria-label="방 번호">
      <input data-k="note" value="${esc(r.note)}" placeholder="특징 (예: 배덕화쌤 방)" maxlength="30" aria-label="방 특징">
      <button class="btn ghost small danger" type="button" data-del-room aria-label="이 방 빼기">빼기</button>
    </div>`;
  const drawRooms = () => {
    roomBox.innerHTML = rooms.length ? rooms.map(roomRow).join('') : '<p class="muted">아직 방이 없어요. 방 추가를 눌러 주세요.</p>';
    $('[data-r=roomState]', root).textContent = dirty ? '저장 안 한 변경이 있어요' : `${cleanRooms(rooms).length}개 저장됨`;
  };
  roomBox.addEventListener('input', e => {
    const row = e.target.closest('.room-row');
    if (!row) return;
    rooms[row.dataset.i][e.target.dataset.k] = e.target.value;
    dirty = true; $('[data-r=roomState]', root).textContent = '저장 안 한 변경이 있어요';
  });
  roomBox.addEventListener('click', e => {
    const row = e.target.closest('[data-del-room]')?.closest('.room-row');
    if (!row) return;
    rooms.splice(Number(row.dataset.i), 1); dirty = true; drawRooms();
  });
  $('[data-r=addRoom]', root).onclick = () => {
    rooms.push({ room: '', note: '' }); dirty = true; drawRooms();
    const inputs = $$('.room-row input[data-k=room]', roomBox);
    inputs[inputs.length - 1]?.focus();
  };
  $('[data-r=saveRooms]', root).onclick = async () => {
    const list = cleanRooms(rooms);
    const labels = list.map(roomLabel);
    const dup = labels.find((l, i) => labels.indexOf(l) !== i);
    if (dup) return toast(`같은 방이 두 번 있어요: ${dup}`, 'error');
    try {
      await store.updateSettings({ rooms: list });
      rooms = list.map(r => ({ ...r })); dirty = false; drawRooms();
      toast(`배달 방 ${list.length}개를 저장했어요.`);
    } catch (err) { toast(errText(err), 'error'); }
  };

  const unsub = store.watchSettings(s => {
    open.checked = ((s || {}).open ?? SHOP.defaultOpen) !== false;
    if (document.activeElement !== notice) notice.value = (s || {}).notice || '';
    if (!dirty) { rooms = cleanRooms((s || {}).rooms).map(r => ({ ...r })); drawRooms(); }
  });
  return { unsub };
}

/* ---------- 현장 주문 기록 ---------- */

// 부스 앞에서 받은 주문을 스프레드시트처럼 줄줄이 적는 기록지.
// 한 줄 = 주문 하나. "기록하기"를 누르면 다 채운 줄이 온라인 주문과 같은 orders에 저장돼서
// 주문판·회계·매출에 똑같이 들어간다. 계좌는 bankInfo가 있어도 현장에서는 늘 고를 수 있다.
export function mountWalkup(root) {
  const EMPTY_PEOPLE = 6;      // 처음에 비워 둘 사람 수
  const payOpts = WALKUP_PAY;  // 현장은 현금·계좌·외상 셋 다
  let menu = [];
  // 한 줄 = 메뉴 하나. 같은 group 줄들이 한 사람(주문 하나)이다.
  let rows = [];               // { id, group, student, item, qty, price, pay, day, saved, number }
  let seq = 0, gseq = 0;
  const R = n => $(`[data-r=${n}]`, root);
  const newRow = (lead) => ({
    id: 'r' + (++seq), group: lead ? lead.group : 'g' + (++gseq),
    student: lead ? lead.student : '', item: '', key: '', opt: '', qty: 1, price: 0,
    pay: lead ? lead.pay : 'credit', day: lead ? lead.day : '', saved: false,
    code: lead ? lead.code : '', cpn: lead ? lead.cpn : null, cpnMsg: lead ? lead.cpnMsg : '',
  });
  const menuById = id => menu.find(m => m.id === id);
  const groupRows = g => rows.filter(r => r.group === g);
  const isLead = r => groupRows(r.group)[0] === r;

  root.innerHTML = `
    <div class="card sheet-card">
      <div class="sheet-head">
        <div><h3>현장 주문 기록지</h3><p class="muted">한 사람이 여러 개를 시키면 그 사람 줄의 "+ 메뉴"를 눌러 바로 아래에 이어 적어요. 묶인 줄은 주문 하나(번호 하나)로 기록돼요.<br>쿠폰(종이 쿠폰이나 쿠폰함 쿠폰)을 내면 쿠폰 코드 칸에 시리얼 코드를 적어요. 한 사람에 한 장만 쓸 수 있어요.</p></div>
        <div class="sheet-count" data-r="count"></div>
      </div>
      <div class="sheet-wrap">
        <table class="sheet">
          <thead><tr>
            <th class="c-no">#</th><th class="c-name">이름 학년반</th><th class="c-item">물품</th>
            <th class="c-qty">수량</th><th class="c-price">가격</th><th class="c-pay">결제</th>
            <th class="c-cpn">쿠폰 코드</th><th class="c-day">요일</th><th class="c-del"></th>
          </tr></thead>
          <tbody data-r="rows"></tbody>
        </table>
      </div>
      <div class="sheet-actions">
        <button class="btn" data-r="add">+ 다른 사람</button>
        <div class="sheet-total">기록 대기 합계 <strong data-r="total">0원</strong></div>
        <button class="btn primary" data-r="save">기록하기</button>
      </div>
    </div>`;

  function itemCell(r) {
    const m = menuById(r.item);
    return `<select data-c="item" ${r.saved ? 'disabled' : ''}>
      <option value="">선택</option>
      ${menu.map(m => `<option value="${esc(m.id)}" ${r.item === m.id ? 'selected' : ''}>${esc(m.name)}${m.soldOut ? ' (품절)' : ''}${hasOptions(m) ? ' (옵션)' : ''}</option>`).join('')}
    </select>${m && hasOptions(m) ? `<button class="opt-cell ${r.key ? 'on' : 'need'}" data-optrow ${r.saved ? 'disabled' : ''}>${r.key ? esc(r.opt || '기본') : '옵션 고르기'}</button>` : ''}`;
  }
  function payCell(r) {
    return `<select data-c="pay" class="pay-sel pay-${esc(r.pay)}" ${r.saved ? 'disabled' : ''}>
      ${payOpts.map(([k, label]) => `<option value="${k}" ${r.pay === k ? 'selected' : ''}>${label}</option>`).join('')}
    </select>`;
  }
  function dayCell(r) {
    return `<select data-c="day" ${r.saved ? 'disabled' : ''}>
      <option value="">-</option>
      ${DAYS.map(d => `<option value="${d}" ${r.day === d ? 'selected' : ''}>${d}</option>`).join('')}
    </select>`;
  }
  function cpnCell(r) {
    const tag = r.cpn ? `<span class="cpn-tag ok">-${won(r.cpn.amount)}${r.cpn.minTotal ? ` (${won(r.cpn.minTotal)} 이상)` : ''}</span>`
      : r.cpnMsg ? `<span class="cpn-tag bad">${esc(r.cpnMsg)}</span>` : '';
    return `<input data-c="code" value="${esc(r.code)}" placeholder="없으면 비움" maxlength="12" autocapitalize="characters" spellcheck="false" ${r.saved ? 'disabled' : ''}>${tag}`;
  }
  const groupDiscount = g => (g[0] && g[0].cpn ? Number(g[0].cpn.amount) || 0 : 0);
  const pendingTotal = () => {
    const groups = [...new Set(rows.filter(x => !x.saved).map(x => x.group))];
    return groups.reduce((s, gid) => {
      const g = groupRows(gid);
      return s + Math.max(0, g.reduce((a, x) => a + (Number(x.price) || 0), 0) - groupDiscount(g));
    }, 0);
  };

  function render() {
    let person = 0, lastGroup = null, odd = false;
    R('rows').innerHTML = rows.map(r => {
      const lead = r.group !== lastGroup;
      if (lead) { person++; odd = !odd; lastGroup = r.group; }
      const g = groupRows(r.group);
      const last = g[g.length - 1] === r;
      const cls = [r.saved ? 'saved' : '', lead ? 'lead' : 'cont', last ? 'last' : '', odd ? 'g-odd' : 'g-even'].join(' ');
      const groupTotal = g.reduce((s, x) => s + (Number(x.price) || 0), 0);
      return `
      <tr data-id="${r.id}" class="${cls}">
        <td class="c-no">${lead ? (r.saved ? `#${r.number}` : person) : ''}</td>
        <td class="c-name">${lead
          ? `<div class="name-cell"><input data-c="student" value="${esc(r.student)}" placeholder="${esc(SHOP.studentHint)}" ${r.saved ? 'disabled' : ''}>
              ${r.saved ? '' : '<button class="more-btn" data-more title="이 사람 메뉴 하나 더">+ 메뉴</button>'}</div>`
          : `<span class="same-person">〃 같은 사람</span>`}</td>
        <td>${itemCell(r)}</td>
        <td><input type="number" data-c="qty" min="1" value="${esc(r.qty)}" ${r.saved ? 'disabled' : ''}></td>
        <td><input type="number" data-c="price" min="0" step="100" value="${esc(r.price)}" ${r.saved ? 'disabled' : ''}></td>
        <td>${lead ? payCell(r) : '<span class="same-person">〃</span>'}</td>
        <td class="c-cpn">${lead ? cpnCell(r) : ''}</td>
        <td>${lead ? dayCell(r) : '<span class="same-person">〃</span>'}</td>
        <td class="c-del">${r.saved ? (lead ? '<span class="saved-tag">기록됨</span>' : '') : `<button class="row-del" data-del aria-label="줄 지우기">×</button>`}</td>
      </tr>
      ${last && (g.length > 1 || g[0].cpn) ? `<tr class="group-sum ${odd ? 'g-odd' : 'g-even'} ${r.saved ? 'saved' : ''}"><td></td><td colspan="3" class="gs-label">${esc(g[0].student || '이 사람')} 합계 ${g.length}가지${g[0].cpn ? `, 쿠폰 -${won(groupDiscount(g))}` : ''}</td><td class="gs-total">${won(Math.max(0, groupTotal - groupDiscount(g)))}</td><td colspan="4"></td></tr>` : ''}`;
    }).join('');
    R('total').textContent = won(pendingTotal());
    const savedOrders = new Set(rows.filter(r => r.saved).map(r => r.group)).size;
    R('count').textContent = savedOrders ? `기록됨 ${savedOrders}건` : '';
  }

  // 물품이나 수량이 바뀌면 가격을 자동으로 다시 계산 (직접 고친 값은 다음 변경 전까지 유지)
  // 옵션을 고른 줄은 옵션 금액까지 더한 한 개 값으로 계산한다
  const unitPrice = r => { const line = cartLine(menu, r.key || r.item); return line ? line.price : (Number((menuById(r.item) || {}).price) || 0); };
  const needsOpt = r => { const m = menuById(r.item); return m && hasOptions(m) && !cartLine(menu, r.key || r.item); };
  function recalc(r) {
    const m = menuById(r.item);
    if (m) r.price = unitPrice(r) * (Number(r.qty) || 0);
  }
  function pickRowOptions(r) {
    const m = menuById(r.item);
    if (!m) return;
    const cur = r.key ? r.key.split('|')[1] : '';
    const picks = cur ? cur.split('/').map(p => p ? p.split('+').map(decodeURIComponent) : []) : undefined;
    optionPicker(m, {
      qty: r.qty, picks, addLabel: '적용',
      onAdd: (key, n, line) => { r.key = key; r.opt = line.opt; r.qty = n; recalc(r); render(); },
    });
  }
  // 이름·결제·요일은 묶음의 첫 줄 값을 같은 사람 줄에도 똑같이 넣어 둔다
  function syncGroup(lead) {
    groupRows(lead.group).forEach(x => { x.student = lead.student; x.pay = lead.pay; x.day = lead.day; x.code = lead.code; x.cpn = lead.cpn; x.cpnMsg = lead.cpnMsg; });
  }
  // 쿠폰 코드를 적으면 바로 찾아서 금액과 쓸 수 있는지 보여 준다
  async function checkCode(r) {
    const raw = r.code.trim();
    r.cpn = null; r.cpnMsg = '';
    if (raw) {
      const code = normCouponCode(raw);
      if (!code) r.cpnMsg = '코드는 8글자예요 (예: K7QM-3XPD)';
      else {
        r.code = code;
        try {
          const c = await store.findCouponByCode(code);
          if (!c) r.cpnMsg = '없는 코드예요';
          else if (c.used) r.cpnMsg = '이미 쓴 쿠폰이에요';
          else if (rows.some(x => x !== r && !x.saved && x.cpn && x.cpn.id === c.id && x.group !== r.group)) r.cpnMsg = '위 줄에서 이미 쓰고 있어요';
          else r.cpn = { id: c.id, amount: Number(c.amount) || 0, minTotal: Number(c.minTotal) || 0, name: c.name || '쿠폰' };
        } catch (e) { r.cpnMsg = '확인 실패: ' + errText(e); }
      }
    }
    syncGroup(r);
    render();
  }

  R('rows').addEventListener('input', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const r = rows.find(x => x.id === tr.dataset.id); if (!r || r.saved) return;
    const c = e.target.dataset.c;
    if (c === 'qty') { r.qty = Math.max(1, parseInt(e.target.value) || 1); recalc(r); const pf = tr.querySelector('[data-c=price]'); if (pf) pf.value = r.price; R('total').textContent = won(pendingTotal()); }
    else if (c === 'price') { r.price = Math.max(0, parseInt(e.target.value) || 0); R('total').textContent = won(pendingTotal()); }
    else if (c === 'student') { r.student = e.target.value; syncGroup(r); }
  });
  R('rows').addEventListener('change', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const r = rows.find(x => x.id === tr.dataset.id); if (!r || r.saved) return;
    const c = e.target.dataset.c;
    if (c === 'item') {
      r.item = e.target.value; r.key = ''; r.opt = '';
      recalc(r); render();
      if (needsOpt(r)) pickRowOptions(r);   // 옵션 있는 메뉴는 바로 옵션 창을 띄운다
    }
    else if (c === 'pay') { r.pay = e.target.value; e.target.className = 'pay-sel pay-' + r.pay; syncGroup(r); }
    else if (c === 'day') { r.day = e.target.value; syncGroup(r); }
    else if (c === 'code') { r.code = e.target.value; checkCode(r); }
    else if (c === 'qty' || c === 'price') render(); // 묶음 합계 갱신
    else if (c === 'student') render();
  });
  R('rows').addEventListener('click', e => {
    const tr = e.target.closest('tr'); if (!tr || !tr.dataset.id) return;
    const r = rows.find(x => x.id === tr.dataset.id); if (!r) return;
    if (e.target.closest('[data-optrow]')) { if (!r.saved) pickRowOptions(r); return; }
    if (e.target.closest('[data-more]')) {
      // 이 사람 묶음의 마지막 줄 바로 아래에 같은 사람 줄을 넣는다
      const g = groupRows(r.group);
      const at = rows.indexOf(g[g.length - 1]) + 1;
      rows.splice(at, 0, newRow(r));
      render();
      const added = rows[at];
      R('rows').querySelector(`tr[data-id="${added.id}"] [data-c=item]`)?.focus();
      return;
    }
    if (e.target.closest('[data-del]')) {
      const wasLead = isLead(r);
      rows = rows.filter(x => x.id !== r.id);
      // 첫 줄을 지우면 다음 줄이 그 사람의 첫 줄이 된다 (이름·결제는 이미 같은 값)
      if (wasLead) { const next = groupRows(r.group)[0]; if (next) syncGroup(Object.assign(next, { student: r.student, pay: r.pay, day: r.day, code: r.code, cpn: r.cpn, cpnMsg: r.cpnMsg })); }
      if (!rows.some(x => !x.saved)) rows.push(newRow());
      render();
    }
  });
  R('add').onclick = () => {
    rows.push(newRow()); render();
    const last = rows[rows.length - 1];
    R('rows').querySelector(`tr[data-id="${last.id}"] [data-c=student]`)?.focus();
  };

  R('save').onclick = async () => {
    // 아직 기록 안 한 묶음을 순서대로
    const groups = [...new Set(rows.filter(r => !r.saved).map(r => r.group))];
    const ready = [], incomplete = [];
    groups.forEach(g => {
      const gr = groupRows(g);
      const filled = gr.filter(r => r.item && r.qty > 0 && menuById(r.item));
      const lead = gr[0];
      if (!filled.length && !lead.student.trim()) return;          // 완전히 빈 사람은 건너뛴다
      if (!lead.student.trim() || !filled.length) { incomplete.push(lead.student.trim() || '이름 없음'); return; }
      if (lead.code.trim() && !lead.cpn) { incomplete.push(`${lead.student.trim()} (쿠폰 코드 확인)`); return; }
      if (filled.some(needsOpt)) { incomplete.push(`${lead.student.trim()} (옵션 고르기)`); return; }
      ready.push({ g, lead, filled });
    });
    if (incomplete.length) toast(`${incomplete.join(', ')}: 이름과 물품을 채우고, 쿠폰 코드는 맞는 코드만 남겨야 기록돼요.`, 'error');
    if (!ready.length) { if (!incomplete.length) toast('채운 줄이 없어요. 이름과 물품을 적어 주세요.', 'error'); return; }
    R('save').disabled = true;
    let ok = 0;
    for (const { g, lead, filled } of ready) {
      // 같은 메뉴를 두 줄에 나눠 적었으면 합친다
      const merged = {};
      filled.forEach(r => {
        const m = menuById(r.item);
        const line = cartLine(menu, r.key || r.item);
        const k = line ? line.key : m.id;
        const base = { id: m.id, name: m.name, price: unitPrice(r), qty: 0, line: 0 };
        const it = (merged[k] ||= line && line.opt ? { ...base, opt: line.opt, key: line.key } : base);
        it.qty += Number(r.qty) || 0;
        it.line += Number(r.price) || unitPrice(r) * (Number(r.qty) || 0);
      });
      const items = Object.values(merged).map(({ line, ...it }) => it);
      const total = Object.values(merged).reduce((s, it) => s + it.line, 0);
      if (lead.cpn && total < lead.cpn.minTotal) { toast(`${lead.student.trim()}: 이 쿠폰은 ${won(lead.cpn.minTotal)} 이상일 때만 쓸 수 있어요.`, 'error'); continue; }
      try {
        const res = await store.placeOrder({
          uid: store.user.uid, email: store.user.email || '', student: lead.student.trim(),
          location: '현장', payment: lead.pay, cashGiven: 0, note: '', day: lead.day || '',
          items, total, source: 'walkup',
        }, { coupon: lead.cpn ? lead.cpn.id : '' });
        // 물품을 안 고른 줄은 지우고, 나머지 줄을 기록됨으로 잠근다
        rows = rows.filter(r => r.group !== g || filled.includes(r));
        groupRows(g).forEach(r => { r.saved = true; r.number = res.number; });
        if (res.milestoneDiscount) toast(`#${res.number} ${lead.student.trim()}: ${res.seq}번째 주문이라 ${won(res.milestoneDiscount)} 할인! 받을 돈 ${won(res.total)}`, 'good');
        else if (res.couponDiscount) toast(`#${res.number} ${lead.student.trim()}: 쿠폰 ${won(res.couponDiscount)} 할인, 받을 돈 ${won(res.total)}`, 'good');
        ok++;
      } catch (e) {
        toast(`${lead.student.trim()}: ${errText(e)}`, 'error');
        if (lead.cpn) { lead.cpn = null; lead.cpnMsg = '쿠폰을 쓸 수 없어요. 코드를 다시 확인'; syncGroup(lead); }
      }
    }
    // 빈 사람 칸이 부족하면 몇 칸 더 깔아 둔다
    const emptyPeople = new Set(rows.filter(r => !r.saved).map(r => r.group)).size;
    for (let i = emptyPeople; i < 3; i++) rows.push(newRow());
    render();
    R('save').disabled = false;
    if (ok) toast(`${ok}명 주문을 기록했어요.`, 'good');
  };

  const unsub = store.watchMenu(l => {
    menu = l;
    if (!rows.length) rows = Array.from({ length: EMPTY_PEOPLE }, () => newRow());
    render();
  });
  return { unsub };
}

/* ---------- CSV 받기 권한 ----------
   주문 CSV(이름·이메일·금액이 다 들어 있다)는 개발자만 받을 수 있다.
   페이지가 로그인한 사람이 개발자인지 확인하고 setExportAllowed(true)를 부른다. 기본은 막힘. */
let exportAllowed = false;
export function setExportAllowed(v) { exportAllowed = !!v; }

/* ---------- 회계 정리 ---------- */

// 결제방법별로 묶은 장부. 한 줄 = 주문 하나 (반 이름, 주문 내용, 수량, 총 가격, 결제방법).
// 선입금 받고 판 쿠폰도 한 줄씩 들어간다 (한 번에 판 묶음 = 한 줄). 그 쿠폰으로 주문하면 주문 금액이
// 이미 할인돼 있어서, 쿠폰 판매로 받은 돈과 겹쳐 세지 않는다.
export function mountAccounting(root) {
  root.innerHTML = `
    <div class="toolbar row-wrap">
      <div class="chips" data-r="pay"></div>
      <label class="radio inline-check"><input type="checkbox" data-r="cancel"> 취소 주문 포함</label>
      ${exportAllowed ? '<button class="btn small" data-r="csv">회계 CSV 받기</button>' : ''}
    </div>
    <div data-r="body"></div>`;
  const st = { orders: [], sales: [], pay: 'all', withCancel: false };
  const R = n => $(`[data-r=${n}]`, root);
  const itemsText = o => (o.items || []).map(i => `${itemLabel(i)} ×${i.qty}`).join(', ');
  const qtyOf = o => (o.items || []).reduce((s, i) => s + (Number(i.qty) || 0), 0);

  // 장부 한 줄로 맞춘다: 주문이든 쿠폰 판매든 같은 모양
  const orderRow = o => ({
    key: o.id, at: o.createdAt || 0, cancelled: o.status === 'cancelled', payment: o.payment,
    no: `#${esc(o.number)}${o.source === 'walkup' ? ' <span class="tag-mini">현장</span>' : o.source === 'kiosk' ? ' <span class="tag-mini">키오스크</span>' : ''}`,
    noText: o.number, who: o.student, what: itemsText(o), qty: qtyOf(o), total: Number(o.total) || 0, o,
  });
  function saleRows() {
    const by = {};
    st.sales.forEach(c => {
      const k = c.saleId || c.id;
      const g = by[k] || (by[k] = { list: [], c });
      g.list.push(c);
    });
    return Object.entries(by).map(([k, { list, c }]) => {
      const kinds = [...new Set(list.map(x => `${x.name || '쿠폰'} ${Number(x.amount || 0).toLocaleString()}원`))].join(', ');
      return {
        key: k, at: c.soldAt || c.createdAt || 0, cancelled: false, payment: c.salePayment === 'transfer' ? 'transfer' : 'cash',
        no: '<span class="tag-mini">쿠폰 판매</span>', noText: '쿠폰 판매', who: c.saleBuyer || '',
        what: `${kinds} 쿠폰 ×${list.length}${c.kind === 'paper' ? ' (종이)' : c.email ? ` (${c.email})` : ''}`,
        qty: list.length, total: list.reduce((s, x) => s + (Number(x.salePrice) || 0), 0), sale: true,
      };
    });
  }

  function visible() {
    let list = [...st.orders.filter(o => st.withCancel || o.status !== 'cancelled').map(orderRow), ...saleRows()];
    if (st.pay !== 'all') list = list.filter(r => r.payment === st.pay);
    return list.sort((a, b) => a.at - b.at); // 들어온 순서대로
  }

  function groupTable(title, rows) {
    if (!rows.length) return '';
    const live = rows.filter(r => !r.cancelled);
    const total = live.reduce((s, r) => s + r.total, 0);
    const qty = live.reduce((s, r) => s + r.qty, 0);
    const saleSum = live.filter(r => r.sale).reduce((s, r) => s + r.total, 0);
    return `
    <div class="card acc-group">
      <h3>${esc(title)} · ${rows.length}건 · ${won(total)}${saleSum ? ` <span class="muted">(쿠폰 판매 ${won(saleSum)} 포함)</span>` : ''}</h3>
      <div class="table-wrap"><table class="table acc-table">
        <thead><tr><th>번호</th><th>반 이름</th><th>주문 내용</th><th>수량</th><th>총 가격</th><th>결제방법</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr class="${r.cancelled ? 'cancelled-row' : ''}">
            <td>${r.no}</td>
            <td>${esc(r.who)}</td>
            <td>${esc(r.what)}</td>
            <td>${r.qty}</td>
            <td>${won(r.total)}${r.cancelled ? ' (취소)' : ''}</td>
            <td>${esc(PAYMENT[r.payment] || r.payment)}</td>
          </tr>`).join('')}
        </tbody>
        <tfoot><tr><td colspan="3">소계</td><td>${qty}</td><td>${won(total)}</td><td></td></tr></tfoot>
      </table></div>
    </div>`;
  }

  const PAY_KEYS = ['cash', 'transfer', 'credit']; // 회계에서 묶는 결제방법 순서

  function render() {
    const all = visible();
    const every = [...st.orders.filter(o => st.withCancel || o.status !== 'cancelled').map(orderRow), ...saleRows()];
    R('pay').innerHTML = [['all', '전체'], ...PAY_KEYS.map(k => [k, PAYMENT[k]])].map(([k, label]) => {
      const n = every.filter(r => k === 'all' || r.payment === k).length;
      return `<button class="chip ${st.pay === k ? 'on' : ''}" data-f="${k}">${label} ${n}</button>`;
    }).join('');

    const list = all;
    const valid = list.filter(r => !r.cancelled);
    const grand = valid.reduce((s, r) => s + r.total, 0);
    const sold = valid.filter(r => r.sale);
    const soldSum = sold.reduce((s, r) => s + r.total, 0);
    // 외상(받을 돈)은 따로도 보여준다
    const credit = valid.filter(r => r.o && r.payment === 'credit' && !r.o.paid).reduce((s, r) => s + r.total, 0);
    let html = `<div class="acc-grand">합계 (취소 제외) <strong>${won(grand)}</strong> · ${valid.length}건${soldSum ? ` · 그중 쿠폰 판매 <strong>${won(soldSum)}</strong> (${sold.length}건)` : ''}${credit ? ` · 외상 받을 돈 <strong class="credit-amt">${won(credit)}</strong>` : ''}</div>`;
    if (st.pay === 'all') {
      // 결제방법으로 정리해서 보여준다
      PAY_KEYS.forEach(k => { html += groupTable(PAYMENT[k], list.filter(r => r.payment === k)); });
    } else {
      html += groupTable(PAYMENT[st.pay] || st.pay, list);
    }
    if (!list.length) html += '<p class="empty">정리할 주문이 없어요.</p>';
    R('body').innerHTML = html;
  }

  R('pay').addEventListener('click', e => { const f = e.target.closest('[data-f]')?.dataset.f; if (f) { st.pay = f; render(); } });
  R('cancel').addEventListener('change', e => { st.withCancel = e.target.checked; render(); });
  if (exportAllowed) R('csv').onclick = () => downloadCsv(`회계정리_${today()}.csv`,
    ['번호', '반 이름', '주문 내용', '수량', '총 가격', '결제방법', '요일', '현장', '상태'],
    visible().map(r => r.o
      ? [r.o.number, r.o.student, r.what, r.qty, r.o.total, PAYMENT[r.o.payment] || r.o.payment, r.o.day || '', r.o.source === 'walkup' ? 'O' : r.o.source === 'kiosk' ? '키오스크' : '', STATUS[r.o.status]?.label || r.o.status]
      : ['쿠폰 판매', r.who, r.what, r.qty, r.total, PAYMENT[r.payment] || r.payment, '', '', '선입금']));

  const unsubOrders = store.watchAllOrders(list => { st.orders = list; render(); });
  const unsubSales = store.watchSoldCoupons
    ? store.watchSoldCoupons(list => { st.sales = list; render(); }, e => console.error('쿠폰 판매를 못 불러왔어요', e))
    : () => {};
  return { unsub: () => { unsubOrders(); unsubSales(); } };
}

/* ---------- 도구 ---------- */

export function today() { return new Date().toISOString().slice(0, 10); }

export function downloadCsv(name, head, rows) {
  if (!exportAllowed) return toast('CSV는 개발자만 받을 수 있어요.', 'error');
  const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const text = [head.map(cell).join(','), ...rows.map(r => r.map(cell).join(','))].join('\n');
  // 엑셀에서 한글이 안 깨지게 BOM을 붙인다
  download(name, new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
}
export function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function tabs(nav, sections, onChange) {
  $$('.tab', nav).forEach(t => t.addEventListener('click', () => {
    $$('.tab', nav).forEach(x => x.classList.toggle('active', x === t));
    Object.entries(sections).forEach(([n, el]) => el.classList.toggle('hidden', n !== t.dataset.tab));
    if (onChange) onChange(t.dataset.tab);
  }));
}
