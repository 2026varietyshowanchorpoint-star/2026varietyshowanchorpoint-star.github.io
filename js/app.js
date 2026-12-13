// 소비자용 화면
import { SHOP } from './config.js';
import { menuImage } from './menu-images.js';
import { store, DEMO, PREVIEW, setPage, validEmail, inAppBrowser, isSchoolEmail, priceOrder, canBuyerCancel, CANCEL_WINDOW_MS } from './store.js?v=3';
import {
  $, $$, won, esc, timeText, badge, toast, errText, askNotify, notify,
  openModal, closeModal, registerSW, forgotHelp, STATUS, STATUS_FLOW, STATUS_MESSAGE, PAYMENT, CATEGORY,
  bankAccount, bankQr, roomOptions, cleanRooms, etaFor, etaText, clockText, orderTarget, orderName,
  hasOptions, cartLine, itemLabel, optionPicker,
} from './ui.js?v=5';
import { startTour, maybeStartTour } from './tour.js?v=5';

setPage('order');
registerSW();

const state = {
  user: null,
  profile: null,
  menu: [],
  settings: {},
  orders: [],
  cart: loadCart(),     // { menuId: qty }
  lastStatus: null,     // 상태 변화 감지용 { orderId: status }
  lastEta: {},          // 담당자가 알려 준 시간 변화 감지용 { orderId: etaAt }
  coupons: [],          // 내 쿠폰 (같은 이메일)
};
const MAX_QTY = 99; // 메뉴 하나에 담을 수 있는 최대 개수
let unwatchOrders = null;
let unwatchCoupons = null;

/* ---------- 기본 화면 ---------- */

$('#shopTitle').textContent = SHOP.title;
$('#shopSub').textContent = SHOP.subtitle;
document.title = SHOP.title;
$('#foot').innerHTML = [
  SHOP.contact && esc(SHOP.contact),
  SHOP.instagram && `<a href="${esc(SHOP.instagram)}" target="_blank" rel="noopener">인스타그램</a>`,
].filter(Boolean).join(' · ');

$$('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));
function showTab(name) {
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
  $('#tab-menu').classList.toggle('hidden', name !== 'menu');
  $('#tab-orders').classList.toggle('hidden', name !== 'orders');
  $('#tab-coupons').classList.toggle('hidden', name !== 'coupons');
  $('#cartBar').classList.toggle('force-hide', name !== 'menu');
}

function renderBanners() {
  const out = [];
  const inApp = inAppBrowser();
  if (inApp && !state.user && !PREVIEW) out.push(`<div class="banner warn">${inApp} 안에서 열었어요. 구글 로그인은 여기서 안 되니, 오른쪽 위 메뉴에서 "다른 브라우저로 열기"를 눌러 크롬이나 사파리로 열어 주세요. 이메일 로그인은 여기서도 돼요.</div>`);
  if (PREVIEW) out.push(`<div class="banner warn">미리보기 모드예요. 로그인 없이 주문해 볼 수 있고, 주문은 이 브라우저에만 저장돼요.</div>`);
  else if (DEMO) out.push(`<div class="banner warn">데모 모드예요. 주문은 이 브라우저에만 저장돼요. 펀드 화면(fund.html)을 다른 탭에 열어 두면 주문이 바로 보여요.</div>`);
  if (state.user && !isSchoolEmail(state.user.email)) out.push(`<div class="banner warn">${esc(state.user.email || '')} 계정으로 로그인돼 있어요. 주문은 학교 계정(@his.sc.kr)으로만 할 수 있어요.</div>`);
  if (!isOpen()) out.push(`<div class="banner danger">지금은 주문을 받지 않아요.</div>`);
  if (state.settings.notice) out.push(`<div class="banner">${esc(state.settings.notice)}</div>`);
  // 메일로 가입했는데 아직 인증 안 한 사람
  if (!PREVIEW && state.user && state.user.email && state.user.emailVerified === false) {
    out.push(`<div class="banner warn verify-banner">
      메일 인증이 아직 안 됐어요. ${DEMO ? '데모라 실제 메일은 안 가요.' : `<strong>${esc(state.user.email)}</strong> 메일함에서 인증 링크를 눌러 주세요.`}
      <div class="verify-actions">
        <button class="btn small" data-verify="resend">${DEMO ? '데모: 인증 완료 처리' : '인증 메일 다시 보내기'}</button>
        ${DEMO ? '' : '<button class="btn small" data-verify="check">인증했어요 (새로고침)</button>'}
      </div>
    </div>`);
  }
  $('#banners').innerHTML = out.join('');
  const pill = $('#openPill');
  pill.textContent = isOpen() ? '주문 받는 중' : '주문 마감';
  pill.className = 'pill ' + (isOpen() ? 'open' : 'closed');
  // 지금 주문하면 걸리는 시간 (구매자에게는 주문 번호를 안 보여 주고 시간만 보여 준다)
  const eta = etaFor(state.settings, true);
  $('#etaNow').classList.toggle('hidden', !isOpen());
  $('#etaNow').innerHTML = `지금 주문하면 <b>${etaText(eta.minutes)}</b>${eta.reason ? `<span class="eta-why">${esc(eta.reason)}</span>` : ''}`;
}
const isOpen = () => (state.settings.open ?? SHOP.defaultOpen) !== false;

$('#banners').addEventListener('click', async e => {
  const act = e.target.closest('[data-verify]')?.dataset.verify;
  if (!act) return;
  try {
    if (act === 'resend') {
      await store.sendVerification();
      if (DEMO) { state.user = store.user; renderBanners(); toast('인증 처리했어요.'); }
      else toast('인증 메일을 다시 보냈어요. 메일함을 확인하세요.');
    } else if (act === 'check') {
      await store.reloadUser();
      state.user = store.user;
      renderBanners();
      toast(state.user.emailVerified ? '인증됐어요!' : '아직 인증 전이에요. 메일 링크를 눌러 주세요.', state.user.emailVerified ? 'good' : 'error');
    }
  } catch (err) { toast(errText(err), 'error'); }
});

/* ---------- 로그인 ---------- */

store.onAuth(async u => {
  state.user = u;
  state.profile = null;
  $('#userBtn').textContent = u ? '내 정보' : '로그인';
  if (unwatchOrders) { unwatchOrders(); unwatchOrders = null; }
  if (unwatchCoupons) { unwatchCoupons(); unwatchCoupons = null; }
  state.orders = []; state.lastStatus = null; state.coupons = [];
  if (u) {
    try {
      state.profile = await store.getProfile(u.uid);
      if (!state.profile) {
        await store.saveProfile(u.uid, { email: u.email || '', name: u.displayName || '', createdAt: Date.now() });
        state.profile = await store.getProfile(u.uid);
      }
    } catch (e) { console.error(e); }
    unwatchOrders = store.watchMyOrders(u.uid, onOrders);
    // 이 계정(uid)에 붙은 쿠폰만 보여 준다. 계정을 지우고 다시 만들면 예전 쿠폰은 안 보인다
    if (u.email) unwatchCoupons = store.watchMyCoupons(u.email, l => { state.coupons = l.filter(c => c.uid === u.uid); renderCoupons(); }, e => console.error(e));
    if (!PREVIEW && state.profile && !state.profile.student) setTimeout(() => { if (state.user === u && !document.querySelector('.modal-wrap, .tour')) openProfile(true); }, 800);
  }
  renderBanners();
  renderOrders();
  renderCoupons();
});

$('#userBtn').addEventListener('click', () => (state.user ? openProfile() : openLogin()));
if (PREVIEW) $('#userBtn').classList.add('hidden');

function openLogin(after) {
  const m = openModal(`
    <h2>로그인</h2>
    <p class="muted">주문 상태를 확인하려면 로그인이 필요해요.</p>
    <button class="btn google wide" id="gBtn">구글 계정으로 로그인</button>
    <div class="or">또는 이메일</div>
    <form id="loginForm" class="form">
      <input type="email" name="email" placeholder="학교 메일 (아이디@his.sc.kr)" required autocomplete="email">
      <input type="password" name="pw" placeholder="비밀번호 (6자 이상)" ${DEMO ? '' : 'required minlength="6"'} autocomplete="current-password">
      <div class="row">
        <button class="btn primary" type="submit" data-mode="in">로그인</button>
        <button class="btn" type="submit" data-mode="up">회원가입</button>
      </div>
    </form>
    ${forgotHelp()}
    <p class="muted small-note">로그인하면 이메일과 접속 시간이 기록돼요.</p>
    <button class="btn ghost wide" id="closeBtn">닫기</button>`);
  const done = () => { closeModal(); toast('로그인했어요.'); if (after) after(); };
  $('#gBtn', m).onclick = async () => {
    try { await store.signInGoogle(); done(); } catch (e) { toast(errText(e), 'error'); }
  };
  let mode = 'in';
  $$('button[type=submit]', m).forEach(b => b.addEventListener('click', () => (mode = b.dataset.mode)));
  $('#loginForm', m).onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const email = f.get('email');
    if (!validEmail(email)) return toast('이메일 형식이 맞지 않아요.', 'error');
    try {
      if (mode === 'up') {
        await store.signUpEmail(email, f.get('pw'));
        closeModal();
        toast(DEMO ? '가입했어요.' : '가입했어요. 인증 메일을 보냈어요. 메일함을 확인하세요.', 'good');
        if (after) after();
      } else {
        await store.signInEmail(email, f.get('pw'));
        done();
      }
    } catch (e) { toast(errText(e), 'error'); }
  };
  $('#closeBtn', m).onclick = closeModal;
}

function openProfile(first) {
  const p = state.profile || {};
  const m = openModal(`
    <h2>${first ? '처음 오셨네요' : '내 정보'}</h2>${first ? '<p>학년 반 이름과 자주 받는 방을 정해 두면 주문할 때 자동으로 채워져요. 나중에 "내 정보"에서 언제든 바꿀 수 있어요.</p>' : '<p class="muted">여기 적은 내용은 이 계정에만 저장돼요.</p>'}
    <p class="muted">${esc(state.user.email || '')}</p>
    <form id="pf" class="form">
      <label>학년 반 이름<input name="student" value="${esc(p.student || '')}" placeholder="${esc(SHOP.studentHint)}"></label>
      ${locationField(p.location, false, '자주 받는 방')}
      <button class="btn primary wide" type="submit">저장</button>
    </form>
    <button class="btn ghost wide" id="outBtn">로그아웃</button>`);
  $('#pf', m).onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const data = { student: f.get('student').trim(), location: (f.get('location') || '').trim() };
    try {
      await store.saveProfile(state.user.uid, data);
      state.profile = { ...state.profile, ...data };
      closeModal(); toast('저장했어요.');
    } catch (e) { toast(errText(e), 'error'); }
  };
  $('#outBtn', m).onclick = async () => { await store.signOut(); closeModal(); toast('로그아웃했어요.'); };
}

/* ---------- 메뉴와 장바구니 ---------- */

store.watchSettings(s => { state.settings = s || {}; renderBanners(); renderCart(); });
store.watchMenu(list => {
  state.menu = list;
  // 품절됐거나 삭제된 메뉴, 옵션이 바뀌어서 맞지 않는 줄은 장바구니에서 뺀다
  for (const key of Object.keys(state.cart)) {
    const line = cartLine(list, key);
    if (!line || line.m.soldOut) delete state.cart[key];
  }
  saveCart();
  renderMenu();
  renderCart();
});

function loadCart() {
  try { return JSON.parse(sessionStorage.getItem('fund-cart')) || {}; } catch (e) { return {}; }
}
function saveCart() {
  try { sessionStorage.setItem('fund-cart', JSON.stringify(state.cart)); } catch (e) { /* 무시 */ }
}

function renderMenu() {
  if (!state.menu.length) {
    $('#menuList').innerHTML = '<p class="empty">메뉴를 준비하고 있어요.<br>조금 뒤에 다시 들어와 주세요.</p>';
    return;
  }
  const groups = {};
  state.menu.forEach(m => (groups[m.category || 'food'] ||= []).push(m));
  $('#menuList').innerHTML = Object.entries(groups).map(([cat, items]) => `
    <section class="board">
      <h2 class="board-cat">${esc(CATEGORY[cat] || cat)}</h2>
      <ul class="board-list">
      ${items.map(m => {
        const opt = hasOptions(m);
        const q = opt ? menuQty(m.id) : (state.cart[m.id] || 0);
        return `
        <li class="board-row ${m.soldOut ? 'sold' : ''} ${q ? 'in-cart' : ''}" data-id="${esc(m.id)}">
          <img class="board-img" src="${esc(menuImage(m))}" alt="" loading="lazy">
          <div class="board-main">
            <span class="board-name">${esc(m.name)}</span>
            ${m.description ? `<span class="board-desc">${esc(m.description)}</span>` : ''}
            <span class="board-price">${won(m.price)}${opt ? '<span class="opt-from">부터, 옵션 있음</span>' : ''}</span>
            ${opt && !m.soldOut ? optLines(m.id) : ''}
          </div>
          ${m.soldOut ? '<span class="soldtag">품절</span>' : opt ? `
          <button class="btn primary small opt-add" data-opt="${esc(m.id)}">${q ? '더 담기' : '옵션 고르기'}</button>` : `
          <div class="stepper ${q ? 'has' : ''}">
            <button data-act="minus" aria-label="${esc(m.name)} 빼기" ${q ? '' : 'disabled'}>−</button>
            <input class="qty" type="number" inputmode="numeric" min="0" max="${MAX_QTY}" value="${q || ''}" placeholder="0" aria-label="${esc(m.name)} 개수">
            <button data-act="plus" aria-label="${esc(m.name)} 더하기">+</button>
          </div>`}
        </li>`;
      }).join('')}
      </ul>
    </section>`).join('');
}

// 옵션이 있는 메뉴: 담은 줄마다 옵션과 개수를 따로 보여 준다
const menuQty = id => cartItems().filter(i => i.id === id).reduce((s, i) => s + i.qty, 0);
function optLines(id) {
  const lines = cartItems().filter(i => i.id === id);
  if (!lines.length) return '';
  return `<ul class="opt-lines">${lines.map(i => `
    <li data-key="${esc(i.key)}">
      <span class="opt-line-name">${esc(i.opt || '기본')}</span>
      <span class="opt-line-price">${won(i.price)}</span>
      <span class="stepper has mini">
        <button data-act="minus" aria-label="${esc(itemLabel(i))} 빼기">−</button>
        <b>${i.qty}</b>
        <button data-act="plus" aria-label="${esc(itemLabel(i))} 더하기">+</button>
      </span>
    </li>`).join('')}</ul>`;
}

$('#menuList').addEventListener('click', e => {
  const optBtn = e.target.closest('button[data-opt]');
  if (optBtn) {
    const m = state.menu.find(x => x.id === optBtn.dataset.opt);
    if (!m || m.soldOut) return;
    return optionPicker(m, {
      max: MAX_QTY,
      onAdd: (key, n, line) => {
        state.cart[key] = Math.min((state.cart[key] || 0) + n, MAX_QTY);
        saveCart(); renderMenu(); renderCart();
        toast(`${itemLabel(line)} ${n}개를 담았어요.`, 'good');
      },
    });
  }
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('[data-key]')?.dataset.key || btn.closest('.board-row').dataset.id;
  const q = state.cart[id] || 0;
  if (btn.dataset.act === 'plus') state.cart[id] = Math.min(q + 1, MAX_QTY);
  else if (q <= 1) delete state.cart[id];
  else state.cart[id] = q - 1;
  saveCart();
  renderMenu();
  renderCart();
});

// 개수 칸에 숫자를 직접 적기. 적는 동안은 화면을 다시 그리지 않고, 칸을 벗어나면 정리한다
function setQty(input, final) {
  const id = input.closest('.board-row').dataset.id;
  const raw = input.value.trim();
  if (raw === '' && !final) return;
  let n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 0) n = 0;
  if (n > MAX_QTY) { n = MAX_QTY; if (final) toast(`한 메뉴는 ${MAX_QTY}개까지 담을 수 있어요.`); }
  if (n) state.cart[id] = n; else delete state.cart[id];
  saveCart();
  renderCart();
  if (final) renderMenu();
}
$('#menuList').addEventListener('input', e => { if (e.target.matches('input.qty')) setQty(e.target, false); });
$('#menuList').addEventListener('change', e => { if (e.target.matches('input.qty')) setQty(e.target, true); });
$('#menuList').addEventListener('focusin', e => { if (e.target.matches('input.qty')) e.target.select(); });
$('#menuList').addEventListener('keydown', e => { if (e.target.matches('input.qty') && e.key === 'Enter') e.target.blur(); });

// 장바구니 줄: { key, id, name, opt, price(옵션 포함 한 개 값), qty }
function cartItems() {
  return Object.entries(state.cart).map(([key, qty]) => cartLine(state.menu, key, qty)).filter(Boolean);
}
// 주문 기록에 넣을 물품. 옵션이 있으면 opt(보여 줄 글자)와 key(다시 담기용)를 같이 남긴다
const orderItem = ({ key, id, name, opt, price, qty }) => (opt ? { id, name, opt, key, price, qty } : { id, name, price, qty });
const cartTotal = () => cartItems().reduce((s, i) => s + i.price * i.qty, 0);

function renderCart() {
  const items = cartItems();
  const count = items.reduce((s, i) => s + i.qty, 0);
  $('#cartBar').classList.toggle('hidden', count === 0);
  $('#cartCount').textContent = count;
  $('#cartTotal').textContent = won(cartTotal());
  $('#checkoutBtn').disabled = !isOpen();
  $('#checkoutBtn').textContent = isOpen() ? '주문하기' : '주문 마감';
}

/* ---------- 주문서 ---------- */

$('#checkoutBtn').addEventListener('click', () => {
  if (!isOpen()) return toast('지금은 주문을 받지 않아요.', 'error');
  if (!state.user && PREVIEW) return store.signInGoogle().then(() => setTimeout(openCheckout, 50));
  if (!state.user) return openLogin(openCheckout);
  openCheckout();
});

function openCheckout() {
  const items = cartItems();
  if (!items.length) return;
  if (!isSchoolEmail(state.user.email)) return toast('주문은 학교 계정(@his.sc.kr)으로만 할 수 있어요. 로그아웃하고 학교 계정으로 다시 로그인해 주세요.', 'error');
  const p = state.profile || {};
  const m = openModal(`
    <h2>주문서</h2>
    <ul class="summary">
      ${items.map(i => `<li><span>${esc(itemLabel(i))} × ${i.qty}</span><span>${won(i.price * i.qty)}</span></li>`).join('')}
      <li class="sum-coupon hidden" id="sumCoupon"><span>쿠폰 할인</span><span></span></li>
      <li class="total"><span>낼 금액</span><span id="sumTotal">${won(cartTotal())}</span></li>
    </ul>
    <form id="of" class="form">
      ${couponPicker(cartTotal())}
      <label>학년 반 이름 *<input name="student" required value="${esc(p.student || '')}" placeholder="${esc(SHOP.studentHint)}"></label>
      <fieldset class="two">
        <legend>받는 방법 *</legend>
        <label class="radio"><input type="radio" name="how" value="delivery" checked>배달<span class="pay-hint">교실로 가져다줘요</span></label>
        <label class="radio"><input type="radio" name="how" value="pickup">픽업<span class="pay-hint">부스에서 받아요</span></label>
      </fieldset>
      <div id="locBox">${locationField(p.location, true, '배달할 방 *')}</div>
      <fieldset>
        <legend>결제 방식 *</legend>
        <label class="radio"><input type="radio" name="payment" value="cash" required checked>현금<span class="pay-hint">받을 때 내기</span></label>
        <label class="radio"><input type="radio" name="payment" value="transfer" required>계좌이체<span class="pay-hint">먼저 입금</span></label>
        <label class="radio"><input type="radio" name="payment" value="credit" required>외상<span class="pay-hint">나중에 내기</span></label>
      </fieldset>
      <div id="bankBox" class="bank hidden">${SHOP.bankInfo
        ? `입금 계좌 ${bankAccount()}<br>입금자명은 학년 반 이름으로 해 주세요.${bankQr()}`
        : '계좌 정보는 담당자가 곧 안내할게요.'}</div>
      <div id="creditBox" class="bank hidden">지금은 안 내도 돼요. 나중에 펀드 담당자에게 현금으로 주거나 계좌로 보내 주세요.${SHOP.bankInfo ? `<br>${bankAccount()}` : ''}</div>
      <label id="changeBox" class="hidden">거스름돈이 필요하면 낼 금액을 적어 주세요<input name="cashGiven" type="number" min="0" step="100" placeholder="예: 10000"></label>
      <label>요청 사항<textarea name="note" rows="2" maxlength="300" placeholder="예: 붕어빵 팥 1개, 슈크림 2개로 나눠 주세요"></textarea></label>
      <p class="eta-line" id="etaLine"></p>
      <p class="muted small-note">주문 취소는 주문하고 <b>3분 안에만</b> 할 수 있어요. 3분이 지나면 펀드 담당자에게 말해 주세요.</p>
      <button class="btn primary wide" type="submit" id="placeBtn">${won(cartTotal())} 주문하기</button>
    </form>
    <button class="btn ghost wide" id="cancelBtn">닫기</button>`);

  const sync = () => {
    const pickup = $('input[name=how]:checked', m)?.value === 'pickup';
    $('#locBox', m).classList.toggle('hidden', pickup);
    const loc = $('[name=location]', m);
    if (loc) { loc.required = !pickup; loc.disabled = pickup; }
    const pay = $('input[name=payment]:checked', m)?.value;
    $('#bankBox', m).classList.toggle('hidden', pay !== 'transfer');
    $('#creditBox', m).classList.toggle('hidden', pay !== 'credit');
    $('#changeBox', m).classList.toggle('hidden', pay !== 'cash');
    const eta = etaFor(state.settings, pickup);
    $('#etaLine', m).innerHTML = `예상 시간 <b>${etaText(eta.minutes)}</b> ${pickup ? '뒤에 나와요' : '뒤에 도착해요'}${eta.reason ? `<span class="eta-why">펀드 담당자: ${esc(eta.reason)}</span>` : ''}`;
  };
  // 쿠폰을 고르면 할인과 낼 금액을 다시 보여 준다
  const syncCoupon = () => {
    const c = state.coupons.find(x => x.id === ($('input[name=coupon]:checked', m)?.value || ''));
    const off = c ? c.amount : 0;
    const line = $('#sumCoupon', m);
    line.classList.toggle('hidden', !off);
    line.lastElementChild.textContent = '-' + won(off);
    $('#sumTotal', m).textContent = won(priceOrder(cartTotal(), off));
    $('#placeBtn', m).textContent = `${won(priceOrder(cartTotal(), off))} 주문하기`;
  };
  $$('input[name=payment], input[name=how]', m).forEach(r => r.addEventListener('change', sync));
  $$('input[name=coupon]', m).forEach(r => r.addEventListener('change', syncCoupon));
  sync(); syncCoupon();
  $('#cancelBtn', m).onclick = closeModal;

  $('#of', m).onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const btn = $('#placeBtn', m);
    btn.disabled = true; btn.textContent = '주문하는 중...';
    const order = {
      uid: state.user.uid,
      email: state.user.email || '',
      student: f.get('student').trim(),
      pickup: f.get('how') === 'pickup',
      location: f.get('how') === 'pickup' ? '부스 픽업' : (f.get('location') || '').trim(),
      payment: f.get('payment'),
      cashGiven: Number(f.get('cashGiven')) || 0,
      note: (f.get('note') || '').trim(),
      items: cartItems().map(orderItem),
      total: cartTotal(),
      etaMin: etaFor(state.settings, f.get('how') === 'pickup').minutes,
    };
    try {
      const coupon = $('input[name=coupon]:checked', m)?.value || '';
      const res = await store.placeOrder(order, { coupon });
      // 다음 주문 때 다시 안 적어도 되게 저장
      const keep = order.pickup ? { student: order.student } : { student: order.student, location: order.location };
      store.saveProfile(state.user.uid, keep).catch(() => {});
      state.profile = { ...state.profile, ...keep };
      state.cart = {}; saveCart(); renderMenu(); renderCart();
      const done = { ...order, ...res, createdAt: Date.now() };
      // 50번째 같은 특별한 순서면 먼저 축하 창을 띄운다 (미리 알려 주지 않는 깜짝 선물)
      if (res.milestoneDiscount) showCelebrate(done, () => showDone(done));
      else showDone(done);
    } catch (e) {
      toast('주문하지 못했어요: ' + errText(e), 'error');
      btn.disabled = false; btn.textContent = '다시 주문하기';
    }
  };
}

function showCelebrate(order, next) {
  const m = openModal(`
    <div class="celebrate">
      <div class="bubbles" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
      <p class="celebrate-kicker">깜짝 선물</p>
      <h2><b>${esc(order.seq)}번째</b> 주문자입니다!</h2>
      <p class="celebrate-text">축하드립니다. ${won(order.milestoneDiscount)} 할인해 드릴게요.</p>
      <div class="celebrate-sum">
        <span>상품 금액 ${won(order.subtotal)}</span>
        <strong>낼 금액 ${won(order.total)}</strong>
      </div>
      ${order.subtotal - (order.couponDiscount || 0) < order.milestoneDiscount ? '<p class="muted small-note">주문 금액이 할인보다 적어서 0원이 됐어요. 남는 금액은 돌려드리지 않아요.</p>' : ''}
    </div>
    <button class="btn primary wide" id="yayBtn">고마워요</button>`);
  $('#yayBtn', m).onclick = next;
}

function showDone(order) {
  const how = order.pickup ? '부스에서 픽업' : `${order.location}로 배달`;
  const min = Math.max(1, Math.round((orderTarget(order) - Date.now()) / 60000));
  const m = openModal(`
    <div class="done">
      <h2>주문이 들어갔어요</h2>
      <div class="ticket ticket-big">
        <div class="ticket-head">
          <span class="ticket-label">예상 시간</span>
          <span class="ticket-num eta-big">${etaText(min)}</span>
          <span class="ticket-sub">${clockText(orderTarget(order))}쯤 ${order.pickup ? '나와요' : '도착해요'}</span>
        </div>
        <div class="ticket-body">
          <ul class="ticket-items">${order.items.map(i => `<li><span>${esc(itemLabel(i))}</span><span>${esc(i.qty)}개</span></li>`).join('')}</ul>
          ${discountLines(order)}
          <div class="ticket-foot"><span>${esc(how)}</span><strong>${won(order.total)}</strong></div>
          <div class="ticket-pay">${esc(PAYMENT[order.payment])}</div>
        </div>
      </div>
      <p class="muted">주문 취소는 3분 안에만 할 수 있어요.</p>
      ${order.payment === 'transfer' ? `<div class="bank">${SHOP.bankInfo ? `입금 계좌 ${bankAccount()}${bankQr()}` : '계좌 정보는 담당자가 곧 안내할게요.'}</div>` : ''}
      ${order.payment === 'credit' ? `<p class="bank">외상이에요. 나중에 펀드 담당자에게 내거나 계좌로 보내 주세요.${SHOP.bankInfo ? `<br>${bankAccount()}` : ''}</p>` : ''}
      <p class="muted">${order.pickup ? '음식이 나오면 알려 드릴게요. 부스에서 학년 반 이름을 말해 주세요.' : '배달을 출발하면 알려 드릴게요.'} 주문이 많으면 시간이 바뀔 수 있어요.</p>
    </div>
    <button class="btn primary wide" id="okBtn">내 주문 보기</button>`);
  $('#okBtn', m).onclick = () => { closeModal(); showTab('orders'); };
  askNotify();
}

/* ---------- 내 주문 ---------- */

function onOrders(list) {
  // 처음 불러올 때는 알리지 않고, 그 뒤로 상태가 바뀐 것만 알린다
  if (state.lastStatus) {
    for (const o of list) {
      const before = state.lastStatus[o.id];
      if (before && before !== o.status && STATUS_MESSAGE[o.status]) {
        if (o.status === 'cancelled' && o.cancelledBy === 'buyer') continue; // 내가 취소한 건 따로 알리지 않는다
        const msg = o.status === 'cancelled' && o.cancelReason
          ? `${orderName(o)} 주문을 펀드 담당자가 취소했어요. 이유: ${o.cancelReason}`
          : `${orderName(o)}: ${STATUS_MESSAGE[o.status]}`;
        toast(msg, o.status === 'ready' ? 'good' : '');
        notify(SHOP.title, msg);
      }
    }
  }
  if (state.lastStatus) {
    for (const o of list) {
      if (o.etaAt && state.lastEta[o.id] !== o.etaAt && !['done', 'cancelled'].includes(o.status)) {
        const msg = `${orderName(o)}: 펀드 담당자가 ${clockText(o.etaAt)}쯤 ${o.pickup ? '나온다고' : '도착한다고'} 알려 줬어요.${o.etaNote ? ` 이유: ${o.etaNote}` : ''}`;
        toast(msg); notify(SHOP.title, msg);
      }
    }
  }
  state.lastEta = Object.fromEntries(list.map(o => [o.id, o.etaAt || 0]));
  state.lastStatus = Object.fromEntries(list.map(o => [o.id, o.status]));
  state.orders = list;
  renderOrders();
  renderCoupons();
}

function renderOrders() {
  const active = state.orders.filter(o => !['done', 'cancelled'].includes(o.status)).length;
  const c = $('#activeCount');
  c.textContent = active;
  c.classList.toggle('hidden', !active);

  if (!state.user) {
    $('#orderList').innerHTML = PREVIEW
      ? '<p class="empty">아직 주문이 없어요.<br>메뉴에서 골라 주문해 보세요.</p>'
      : `<div class="empty">로그인하면 내 주문이 보여요.<br><button class="btn primary" id="loginHere">로그인</button></div>`;
    if (!PREVIEW) $('#loginHere').onclick = () => openLogin();
    return;
  }
  if (!state.orders.length) {
    $('#orderList').innerHTML = '<p class="empty">아직 주문이 없어요.</p>';
    return;
  }
  const cancelled = state.orders.filter(o => o.status === 'cancelled').length;
  const head = cancelled ? `<div class="list-tools"><span class="muted">취소한 주문 ${cancelled}개</span><button class="btn ghost small" data-forget-all>취소 기록 모두 지우기</button></div>` : '';
  $('#orderList').innerHTML = head + state.orders.map(o => {
    const step = STATUS_FLOW.indexOf(o.status);
    const steps = o.status === 'cancelled' ? '' : `
      <ol class="progress">
        ${['pending', 'making', (o.pickup || o.status === 'ready') ? 'ready' : 'delivering', 'done'].map(s =>
          `<li class="${STATUS_FLOW.indexOf(s) <= step ? 'on' : ''}">${STATUS[s].label}</li>`).join('')}
      </ol>`;
    return `
    <article class="order-card ticket-card st-${esc(o.status)}">
      <div class="stub">
        ${stubEta(o)}
        ${['done', 'cancelled'].includes(o.status) ? '' : badge(o.status)}
      </div>
      <div class="ticket-main">
        <header><span class="pay-tag">${esc(PAYMENT[o.payment] || o.payment)}</span><span class="time">${timeText(o.createdAt)}</span></header>
        ${steps}
        ${etaLine(o)}
        <ul class="items">${(o.items || []).map(i => `<li><span>${esc(itemLabel(i))}</span><span>${esc(i.qty)}개</span></li>`).join('')}</ul>
        <div class="meta">
          <span>${o.pickup ? '부스 픽업' : esc(o.location)}</span>
          ${o.payment === 'transfer' ? `<span>${o.paid ? '입금 확인됨' : '입금 확인 전'}</span>` : ''}
          ${o.payment === 'credit' ? `<span>${o.paid ? '외상 갚음' : '외상 안 냄'}</span>` : ''}
          <strong>${won(o.total)}</strong>
        </div>
        ${discountLines(o)}
        ${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
        ${o.status === 'cancelled' ? `<p class="cancel-reason">${o.cancelledBy === 'staff' || o.cancelReason ? `펀드 담당자가 취소했어요.${o.cancelReason ? ` 이유: ${esc(o.cancelReason)}` : ''}` : '직접 취소한 주문이에요.'}</p>` : ''}
        ${['transfer', 'credit'].includes(o.payment) && !o.paid && o.status !== 'cancelled' && SHOP.bankInfo
          ? `<p class="bank">보낼 계좌 ${bankAccount()}<br>${won(o.total)}, 입금자명은 학년 반 이름으로 해 주세요.</p>` : ''}
        ${o.status === 'ready' ? `<p class="ready-msg">${o.pickup === false ? '곧 배달 가요.' : `나왔어요. 부스에서 학년 반 이름(<b>${esc(o.student)}</b>)을 말해 주세요.`}</p>` : ''}
        <div class="row-actions">
          ${canBuyerCancel(o) ? `<button class="btn ghost small" data-cancel="${esc(o.id)}">주문 취소 (${leftText(o)} 남음)</button>` : ''}
          ${o.status === 'pending' && !canBuyerCancel(o) ? '<span class="muted small-note">3분이 지나 직접 취소할 수 없어요</span>' : ''}
          ${['done', 'cancelled'].includes(o.status) ? `<button class="btn small" data-again="${esc(o.id)}">다시 주문</button>` : ''}
          ${o.status === 'cancelled' ? `<button class="btn ghost small" data-forget="${esc(o.id)}">기록 지우기</button>` : ''}
        </div>
      </div>
    </article>`;
  }).join('');
}

/* ---------- 할인 표시, 취소 남은 시간, 쿠폰함 ---------- */

function discountLines(o) {
  const lines = [];
  if (o.couponDiscount) lines.push(`<li><span>쿠폰 (${esc(o.couponName || '쿠폰')})</span><span>-${won(o.couponDiscount)}</span></li>`);
  if (o.milestoneDiscount) lines.push(`<li><span>${esc(o.seq)}번째 주문 할인</span><span>-${won(o.milestoneDiscount)}</span></li>`);
  if (!lines.length) return '';
  return `<ul class="discounts"><li><span>상품 금액</span><span>${won(o.subtotal)}</span></li>${lines.join('')}</ul>`;
}
// 번호표 자리: 주문 번호 대신 남은 시간
const ACTIVE = ['pending', 'making', 'delivering'];
function minsLeft(o) { return Math.ceil((orderTarget(o) - Date.now()) / 60000); }
function stubEta(o) {
  if (o.status === 'done') return '<span class="stub-word">완료</span>';
  if (o.status === 'cancelled') return '<span class="stub-word">취소</span>';
  if (o.status === 'ready') return `<span class="stub-word">${o.pickup === false ? '곧 출발' : '나왔어요'}</span>`;
  const left = minsLeft(o);
  return left > 0
    ? `<span class="stub-label">남은 시간</span><span class="stub-num stub-min">${left}<small>분</small></span>`
    : '<span class="stub-label">거의 다</span><span class="stub-word">곧 돼요</span>';
}
function etaLine(o) {
  if (!ACTIVE.includes(o.status)) return '';
  const t = orderTarget(o);
  const late = Date.now() > t;
  return `<p class="eta-line">${late ? '예상보다 조금 늦어지고 있어요. 곧 ' + (o.pickup ? '나와요' : '도착해요') + '.' : `<b>${clockText(t)}</b>쯤 ${o.pickup ? '나와요' : '도착해요'}`}${o.etaAt ? `<span class="eta-why">펀드 담당자가 알려 준 시간이에요${o.etaNote ? `. 이유: ${esc(o.etaNote)}` : ''}</span>` : ''}</p>`;
}
function leftText(o) {
  const left = Math.max(0, CANCEL_WINDOW_MS - (Date.now() - o.createdAt));
  const s = Math.ceil(left / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
// 취소할 수 있는 주문이 있으면 1초마다 남은 시간을 고친다
let lastMinute = 0;
setInterval(() => {
  const cancelling = state.orders.some(o => o.status === 'pending' && o.createdAt && Date.now() - o.createdAt < CANCEL_WINDOW_MS + 2000);
  const minute = Math.floor(Date.now() / 30000); // 남은 시간은 30초마다 고친다
  if (cancelling || (minute !== lastMinute && state.orders.some(o => ACTIVE.includes(o.status)))) renderOrders();
  if (minute !== lastMinute) renderBanners();
  lastMinute = minute;
}, 1000);

function couponPicker(subtotal) {
  const usable = state.coupons.filter(c => !c.used);
  if (!usable.length) return '';
  return `<fieldset class="coupon-pick">
    <legend>쿠폰</legend>
    <label class="radio"><input type="radio" name="coupon" value="" checked>쓰지 않음</label>
    ${usable.map(c => {
      const ok = subtotal >= (c.minTotal || 0);
      return `<label class="radio ${ok ? '' : 'disabled'}"><input type="radio" name="coupon" value="${esc(c.id)}" ${ok ? '' : 'disabled'}>${esc(c.name)} <b>-${won(c.amount)}</b><span class="pay-hint">${!c.minTotal ? '아무 주문에나' : ok ? `${won(c.minTotal)} 이상 주문` : `${won(c.minTotal)} 이상 주문해야 쓸 수 있어요`}</span></label>`;
    }).join('')}
  </fieldset>`;
}

function renderCoupons() {
  const box = $('#couponList');
  const n = state.coupons.filter(c => !c.used).length;
  const cnt = $('#couponCount');
  cnt.textContent = n; cnt.classList.toggle('hidden', !n);
  if (!state.user) {
    box.innerHTML = PREVIEW ? '<p class="empty">쿠폰이 없어요.</p>' : `<div class="empty">로그인하면 내 쿠폰이 보여요.<br><button class="btn primary" id="loginCoupon">로그인</button></div>`;
    if (!PREVIEW) $('#loginCoupon').onclick = () => openLogin();
    return;
  }
  if (!state.coupons.length) {
    box.innerHTML = '<p class="empty">아직 쿠폰이 없어요.<br><a href="about/">버라이어티 쇼 웹사이트</a>의 보물찾기 이벤트 Salvage Operation을 완료하면 쿠폰을 받을 수 있어요.</p>';
    return;
  }
  const byOrder = Object.fromEntries(state.orders.map(o => [o.id, o]));
  box.innerHTML = [...state.coupons].sort((a, b) => Number(a.used) - Number(b.used)).map(c => `
    <article class="coupon ${c.used ? 'used' : ''}">
      <div class="coupon-amount">-${won(c.amount)}</div>
      <div class="coupon-body">
        <strong>${esc(c.name)}</strong>
        <span>${c.minTotal ? `${won(c.minTotal)} 이상 주문할 때` : '주문할 때'} 한 번 쓸 수 있어요</span>
        <span class="coupon-state">${c.used ? `사용함${byOrder[c.orderId] ? ` (${timeText(byOrder[c.orderId].createdAt)} 주문)` : ''}` : '사용 가능. 주문서에서 고르거나, 부스에서 아래 코드를 보여 주세요'}</span>
        ${!c.used && c.code ? `<span class="coupon-code">현장 코드 <b>${esc(c.code)}</b></span>` : ''}
      </div>
    </article>`).join('');
}

$('#orderList').addEventListener('click', async e => {
  const again = e.target.closest('[data-again]')?.dataset.again;
  if (again) {
    const o = state.orders.find(x => x.id === again);
    let added = 0, missing = 0;
    (o?.items || []).forEach(i => {
      // 옵션까지 똑같이 다시 담는다. 메뉴나 옵션이 바뀌어서 없으면 뺀다
      const key = i.key || i.id;
      const line = cartLine(state.menu, key);
      if (!line || line.m.soldOut) { missing++; return; }
      state.cart[key] = Math.min((state.cart[key] || 0) + (Number(i.qty) || 1), MAX_QTY); added++;
    });
    saveCart(); renderMenu(); renderCart(); showTab('menu');
    toast(added ? `장바구니에 담았어요.${missing ? ` (${missing}개는 품절이거나 메뉴가 바뀌어서 뺐어요)` : ''}` : '그 메뉴는 지금 없어요.', added ? 'good' : 'error');
    return;
  }
  const forget = e.target.closest('[data-forget]')?.dataset.forget;
  if (forget) {
    const o = state.orders.find(x => x.id === forget);
    if (!confirm(`${o ? orderName(o) + ' ' : ''}취소한 주문 기록을 지울까요? 지우면 되돌릴 수 없어요.`)) return;
    try { await store.deleteOrder(forget); toast('기록을 지웠어요.'); } catch (err) { toast(errText(err), 'error'); }
    return;
  }
  if (e.target.closest('[data-forget-all]')) {
    const ids = state.orders.filter(o => o.status === 'cancelled').map(o => o.id);
    if (!ids.length || !confirm(`취소한 주문 기록 ${ids.length}개를 모두 지울까요? 지우면 되돌릴 수 없어요.`)) return;
    try { for (const x of ids) await store.deleteOrder(x); toast(`취소 기록 ${ids.length}개를 지웠어요.`); } catch (err) { toast(errText(err), 'error'); }
    return;
  }
  const id = e.target.closest('[data-cancel]')?.dataset.cancel;
  if (!id) return;
  const o = state.orders.find(x => x.id === id);
  if (!canBuyerCancel(o)) { renderOrders(); return toast('주문 후 3분이 지나서 취소할 수 없어요. 펀드 담당자에게 말해 주세요.', 'error'); }
  if (!confirm(`이 주문을 취소할까요?${o && o.coupon ? '\n직접 취소하면 쓴 쿠폰은 돌아오지 않아요.' : ''}`)) return;
  try { await store.cancelMyOrder(id); toast('주문을 취소했어요.'); } catch (err) { toast(errText(err), 'error'); }
});

// 배달 방: 방 목록이 있으면 목록에서만 고른다 (마음대로 적으면 배달하기 어렵다). 목록이 비어 있으면 직접 적는다
function locationField(current, required, label) {
  const rooms = cleanRooms(state.settings.rooms);
  if (!rooms.length) {
    return `<label>${esc(label)}<input name="location" value="${esc(current || '')}" placeholder="${esc(SHOP.locationHint)}" ${required ? 'required' : ''}></label>`;
  }
  return `<label>${esc(label)}<select name="location" ${required ? 'required' : ''}>
      <option value="">방을 골라 주세요</option>
      ${roomOptions(rooms, current || '')}
    </select><span class="field-hint">목록에 있는 방으로만 배달해요. 받을 방이 없으면 픽업을 골라 주세요.</span></label>`;
}

$('#helpBtn').addEventListener('click', () => { closeModal(); showTab('menu'); startTour(); });

renderBanners();
setTimeout(() => maybeStartTour(), 1200);
