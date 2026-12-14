// 부스 앞 패드에 띄워 두는 키오스크 화면.
// 학생이 직접 메뉴를 고르고, 이름(학년 반 이름)을 적고, 결제 방법을 고르면 현장 주문(source: 'kiosk')으로 들어간다.
// 들어올 수 있는 계정: role이 'kiosk'인 계정 (개발자 화면 > 사용자에서 정한다), 개발자.
// 주문 번호는 보여 주지 않는다. 이름이 불리면 부스에서 받아 간다.
// 맨 위 제목을 3초 꾹 누르면 로그아웃할 수 있다 (손님이 실수로 나가지 않게).
import { SHOP } from './config.js';
import { menuImage } from './menu-images.js';
import { store, DEMO, PREVIEW, setPage, isDeveloper, normCouponCode, priceOrder } from './store.js?v=3';
import { $, $$, esc, won, toast, errText, openModal, closeModal, CATEGORY, etaFor, etaText, clockText, bankQr,
  hasOptions, cartLine, itemLabel, optionPicker } from './ui.js?v=5';
import { loginGate, deniedGate } from './panels.js?v=10';

setPage('kiosk');

const MAX_QTY = 30;
const IDLE_MS = 90 * 1000;   // 손님이 아무것도 안 하고 떠나면 90초 뒤 처음으로
const DONE_MS = 15 * 1000;   // 주문 완료 화면은 15초 뒤 처음으로
const state = { user: null, menu: [], cart: {}, settings: {}, unsub: [] };

const isOpen = () => (state.settings.open ?? SHOP.defaultOpen) !== false;
// 장바구니 키는 메뉴 id, 옵션이 있으면 '메뉴id|옵션' (ui.js lineKey). 줄마다 옵션 포함 한 개 값(price)을 쓴다
const cartItems = () => Object.entries(state.cart)
  .map(([key, qty]) => cartLine(state.menu, key, qty))
  .filter(x => x && !x.m.soldOut && x.qty > 0);
const cartTotal = () => cartItems().reduce((s, x) => s + x.price * x.qty, 0);
const menuQty = id => cartItems().filter(x => x.id === id).reduce((s, x) => s + x.qty, 0);
const cartCount = () => cartItems().reduce((s, x) => s + x.qty, 0);

/* ---------- 로그인 ---------- */

store.onAuth(async u => {
  state.unsub.forEach(f => f && f()); state.unsub = [];
  state.user = null;
  $('#kiosk').classList.add('hidden');
  $('#kClosed').classList.add('hidden');
  $('#gate').classList.remove('hidden');
  const demoButton = DEMO ? { label: '데모 키오스크로 들어가기', onClick: () => store.demoKioskLogin() } : null;
  if (PREVIEW && (!u || u.email !== 'demo.kiosk@example.com')) { $('#gate').innerHTML = ''; return store.demoKioskLogin(); }
  if (!u) return loginGate($('#gate'), { title: '키오스크 로그인', demoButton });

  let role = '';
  try { role = await store.getRole(u.uid); } catch (e) { console.error(e); }
  const dev = isDeveloper(u);
  if (role !== 'kiosk' && !dev) {
    return deniedGate($('#gate'), u, {
      message: '키오스크 계정이 아니에요. 개발자 화면 > 사용자에서 이 계정의 권한을 "키오스크"로 바꾼 다음 새로고침하세요.',
      demoButton,
    });
  }
  state.user = u;
  $('#gate').classList.add('hidden');
  $('#gate').innerHTML = '';
  if (dev && !PREVIEW) toast('개발자 계정으로 열었어요. 부스에 둘 때는 키오스크 전용 계정으로 로그인하세요.', 'error');
  state.unsub.push(
    store.watchMenu(l => {
      state.menu = l.filter(m => m.visible !== false);
      // 없어졌거나 옵션이 바뀐 줄은 뺀다
      Object.keys(state.cart).forEach(k => { if (!cartLine(state.menu, k)) delete state.cart[k]; });
      render();
    }),
    store.watchSettings(s => { state.settings = s || {}; render(); }),
  );
});

/* ---------- 화면 ---------- */

function render() {
  if (!state.user) return;
  const open = isOpen();
  $('#kiosk').classList.toggle('hidden', !open);
  $('#kClosed').classList.toggle('hidden', open);
  const eta = etaFor(state.settings, true);
  $('#kEta').innerHTML = open ? `지금 주문하면<b>${etaText(eta.minutes)}</b>${eta.reason ? `<span>${esc(eta.reason)}</span>` : ''}` : '';
  renderMenu();
  renderCart();
}

function renderMenu() {
  if (!state.menu.length) { $('#kMenu').innerHTML = '<p class="empty">메뉴를 준비하고 있어요.</p>'; return; }
  const groups = {};
  state.menu.forEach(m => (groups[m.category || 'food'] ||= []).push(m));
  $('#kMenu').innerHTML = Object.entries(groups).map(([cat, items]) => `
    <section class="k-cat">
      <h2>${esc(CATEGORY[cat] || cat)}</h2>
      <div class="k-grid">
      ${items.map(m => {
        const opt = hasOptions(m);
        const q = opt ? menuQty(m.id) : (state.cart[m.id] || 0);
        return `
        <article class="k-tile ${m.soldOut ? 'sold' : ''} ${q ? 'on' : ''}" data-id="${esc(m.id)}">
          <button class="k-tile-hit" data-act="${opt ? 'opt' : 'plus'}" ${m.soldOut ? 'disabled' : ''} aria-label="${esc(m.name)} ${opt ? '옵션 고르기' : '담기'}">
            <img src="${esc(menuImage(m))}" alt="">
            <span class="k-name">${esc(m.name)}</span>
            <span class="k-price">${m.soldOut ? '품절' : won(m.price)}${opt && !m.soldOut ? '<small>옵션 고르기</small>' : ''}</span>
          </button>
          ${opt && q ? `<div class="k-step k-step-opt"><b>${q}개 담음</b><span>장바구니에서 빼요</span></div>` : ''}
          ${!opt && q ? `<div class="k-step">
            <button data-act="minus" aria-label="${esc(m.name)} 빼기">−</button>
            <b aria-live="polite">${q}</b>
            <button data-act="plus" aria-label="${esc(m.name)} 더하기">+</button>
          </div>` : ''}
        </article>`;
      }).join('')}
      </div>
    </section>`).join('');
}

function renderCart() {
  const items = cartItems();
  $('#kCart').innerHTML = `
    <h2>담은 메뉴 <span>${cartCount()}개</span></h2>
    ${items.length ? `<ul class="k-lines k-lines-edit">${items.map(i => `
      <li data-key="${esc(i.key)}"><span>${esc(i.name)}${i.opt ? `<small>${esc(i.opt)}</small>` : ''}</span>
        <span class="k-mini"><button data-line="minus" aria-label="${esc(itemLabel(i))} 빼기">−</button><b>${i.qty}</b><button data-line="plus" aria-label="${esc(itemLabel(i))} 더하기">+</button></span>
        <span>${won(i.price * i.qty)}</span></li>`).join('')}</ul>`
      : '<p class="k-empty">메뉴를 눌러서 담아 주세요.</p>'}
    <div class="k-sum"><span>합계</span><strong>${won(cartTotal())}</strong></div>
    <button class="btn primary k-go" id="kGo" ${items.length ? '' : 'disabled'}>주문하기</button>
    ${items.length ? '<button class="btn ghost k-clear" id="kClear">전부 빼기</button>' : ''}`;
}

$('#kMenu').addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const id = btn.closest('.k-tile').dataset.id;
  const m = state.menu.find(x => x.id === id);
  if (!m || m.soldOut) return;
  if (btn.dataset.act === 'opt') {
    optionPicker(m, {
      max: MAX_QTY,
      onAdd: (key, n) => { state.cart[key] = Math.min((state.cart[key] || 0) + n, MAX_QTY); renderMenu(); renderCart(); },
    }).classList.add('k-modal');
    return;
  }
  const q = state.cart[id] || 0;
  if (btn.dataset.act === 'plus') state.cart[id] = Math.min(q + 1, MAX_QTY);
  else if (q <= 1) delete state.cart[id];
  else state.cart[id] = q - 1;
  renderMenu(); renderCart();
});
$('#kCart').addEventListener('click', e => {
  if (e.target.closest('#kClear')) { state.cart = {}; renderMenu(); renderCart(); }
  const lb = e.target.closest('[data-line]');
  if (lb) {
    const key = lb.closest('[data-key]').dataset.key;
    const q = state.cart[key] || 0;
    if (lb.dataset.line === 'plus') state.cart[key] = Math.min(q + 1, MAX_QTY);
    else if (q <= 1) delete state.cart[key];
    else state.cart[key] = q - 1;
    renderMenu(); renderCart();
  }
  if (e.target.closest('#kGo')) openCheckout();
});

/* ---------- 주문서 ---------- */

function openCheckout() {
  const items = cartItems();
  if (!items.length) return;
  const subtotal = cartTotal();
  const eta = etaFor(state.settings, true);
  let coupon = null;
  const m = openModal(`
    <div class="k-sheet">
      <h2>주문 확인</h2>
      <ul class="k-lines">${items.map(i => `<li><span>${esc(i.name)}${i.opt ? `<small>${esc(i.opt)}</small>` : ''}</span><span class="k-q">× ${i.qty}</span><span>${won(i.price * i.qty)}</span></li>`).join('')}</ul>
      <form id="kForm" class="form" autocomplete="off">
        <label>학년 반 이름 *
          <input name="student" required maxlength="40" placeholder="${esc(SHOP.studentHint)}" enterkeyhint="next">
          <span class="field-hint">음식이 나오면 이 이름으로 불러 드려요.</span>
        </label>
        <fieldset class="k-pay">
          <legend>결제</legend>
          <label class="k-pay-opt"><input type="radio" name="pay" value="cash" checked><b>현금</b><span>부스에서 받을 때 내요</span></label>
          ${SHOP.bankInfo ? '<label class="k-pay-opt"><input type="radio" name="pay" value="transfer"><b>계좌이체</b><span>지금 계좌로 보내요</span></label>' : ''}
          <label class="k-pay-opt"><input type="radio" name="pay" value="credit"><b>외상</b><span>나중에 펀드 담당자에게 내요</span></label>
        </fieldset>
        <div class="bank hidden" id="kBank">보낼 계좌 <strong>${esc(SHOP.bankInfo || '')}</strong><br>입금자명은 학년 반 이름으로 해 주세요.${bankQr({ big: true })}</div>
        <label>쿠폰 코드 (있으면)
          <div class="k-code">
            <input name="code" maxlength="12" placeholder="예: K7QM-3XPD" autocapitalize="characters" spellcheck="false">
            <button type="button" class="btn" id="kCodeBtn">쿠폰 적용</button>
          </div>
          <span class="field-hint" id="kCodeMsg">종이 쿠폰이나 쿠폰함의 현장 코드를 적어요.</span>
        </label>
        <div class="k-total">
          <div><span>상품 금액</span><span>${won(subtotal)}</span></div>
          <div id="kCpnLine" class="hidden"><span>쿠폰 할인</span><span id="kCpnAmt"></span></div>
          <div class="k-pay-total"><span>낼 금액</span><strong id="kPayTotal">${won(subtotal)}</strong></div>
        </div>
        <p class="eta-line">예상 시간 <b>${etaText(eta.minutes)}</b> 뒤에 나와요${eta.reason ? `<span class="eta-why">${esc(eta.reason)}</span>` : ''}</p>
        <button class="btn primary wide k-place" type="submit" id="kPlace">주문하기</button>
        <button class="btn ghost wide" type="button" id="kBack">메뉴 더 고르기</button>
      </form>
    </div>`);
  m.classList.add('k-modal');
  const f = $('#kForm', m);
  setTimeout(() => $('input[name=student]', m).focus(), 50);

  const sync = () => {
    const pay = f.querySelector('input[name=pay]:checked').value;
    $('#kBank', m).classList.toggle('hidden', pay !== 'transfer');
    $$('.k-pay-opt', m).forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
    const disc = coupon ? coupon.amount : 0;
    $('#kCpnLine', m).classList.toggle('hidden', !coupon);
    $('#kCpnAmt', m).textContent = coupon ? `-${won(disc)}` : '';
    $('#kPayTotal', m).textContent = won(priceOrder(subtotal, disc, 0));
  };
  f.addEventListener('change', sync);
  sync();

  const codeMsg = (t, cls = '') => { const el = $('#kCodeMsg', m); el.textContent = t; el.className = 'field-hint ' + cls; };
  const applyCode = async () => {
    const raw = f.code.value.trim();
    coupon = null;
    if (!raw) { codeMsg('종이 쿠폰이나 쿠폰함의 현장 코드를 적어요.'); return sync(); }
    const code = normCouponCode(raw);
    if (!code) { codeMsg('코드는 8글자예요. 다시 확인해 주세요.', 'bad'); return sync(); }
    f.code.value = code;
    codeMsg('확인하는 중...');
    try {
      const c = await store.findCouponByCode(code, { unusedOnly: true });
      if (!c || c.used) codeMsg('쓸 수 없는 코드예요. 없는 코드이거나 이미 쓴 쿠폰이에요.', 'bad');
      else if (subtotal < (Number(c.minTotal) || 0)) codeMsg(`이 쿠폰은 ${won(c.minTotal)} 이상 주문할 때 쓸 수 있어요.`, 'bad');
      else { coupon = { id: c.id, amount: Number(c.amount) || 0, name: c.name || '쿠폰' }; codeMsg(`${coupon.name} ${won(coupon.amount)} 할인을 적용했어요.`, 'ok'); }
    } catch (e) { codeMsg('쿠폰을 확인하지 못했어요: ' + errText(e), 'bad'); }
    sync();
  };
  $('#kCodeBtn', m).onclick = applyCode;
  f.code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } });
  f.code.addEventListener('input', () => { if (coupon) { coupon = null; codeMsg('쿠폰 적용을 다시 눌러 주세요.'); sync(); } });
  $('#kBack', m).onclick = closeModal;

  f.onsubmit = async ev => {
    ev.preventDefault();
    const student = f.student.value.trim();
    if (!student) return f.student.focus();
    if (f.code.value.trim() && !coupon) return codeMsg('쿠폰 적용을 누르거나 코드를 지워 주세요.', 'bad');
    if (!isOpen()) { closeModal(); return toast('지금은 주문을 받지 않아요.', 'error'); }
    const btn = $('#kPlace', m);
    btn.disabled = true; btn.textContent = '주문 넣는 중...';
    const pay = f.querySelector('input[name=pay]:checked').value;
    const order = {
      uid: state.user.uid, email: state.user.email || '', student,
      location: '부스 픽업', pickup: true, payment: pay, cashGiven: 0, note: '',
      items: items.map(({ key, id, name, opt, price, qty }) => (opt ? { id, name, opt, key, price, qty } : { id, name, price, qty })),
      total: subtotal, source: 'kiosk', etaMin: eta.minutes,
    };
    try {
      const res = await store.placeOrder(order, { coupon: coupon ? coupon.id : '' });
      const done = { ...order, ...res, createdAt: Date.now() };
      state.cart = {}; renderMenu(); renderCart();
      if (res.milestoneDiscount) showCelebrate(done); else showDone(done);
    } catch (e) {
      toast(errText(e), 'error');
      btn.disabled = false; btn.textContent = '주문하기';
    }
  };
}

function showCelebrate(o) {
  const m = openModal(`
    <div class="celebrate">
      <div class="bubbles" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
      <p class="celebrate-kicker">깜짝 선물</p>
      <h2><b>${esc(o.seq)}번째</b> 주문자입니다!</h2>
      <p class="celebrate-text">축하드립니다. ${won(o.milestoneDiscount)} 할인해 드릴게요.</p>
      <div class="celebrate-sum"><span>상품 금액 ${won(o.subtotal)}</span><strong>낼 금액 ${won(o.total)}</strong></div>
    </div>
    <button class="btn primary wide" id="yayBtn">고마워요</button>`);
  m.classList.add('k-modal');
  $('#yayBtn', m).onclick = () => showDone(o);
}

let doneTimer = null;
function showDone(o) {
  const payText = {
    cash: `받을 때 부스에서 현금 <b>${won(o.total)}</b>을 내 주세요.`,
    transfer: `<b>${won(o.total)}</b>을 아래 계좌로 보내 주세요.<br><b>${esc(SHOP.bankInfo || '')}</b><br>입금자명은 학년 반 이름으로 해 주세요.${bankQr({ big: true })}`,
    credit: `외상으로 적어 뒀어요. <b>${won(o.total)}</b>은 나중에 펀드 담당자에게 내 주세요.`,
  }[o.payment] || '';
  const m = openModal(`
    <div class="k-done">
      <p class="k-done-kicker">주문했어요</p>
      <h2>${esc(o.student)}</h2>
      <div class="k-done-eta"><span>예상 시간</span><strong>${etaText(o.etaMin)}</strong><span>${clockText(Date.now() + o.etaMin * 60000)}쯤</span></div>
      <p>음식이 나오면 이름을 불러 드려요. 부스에서 받아 가세요.</p>
      ${o.couponDiscount ? `<p class="muted">쿠폰 ${won(o.couponDiscount)} 할인했어요.</p>` : ''}
      <p class="k-done-pay">${payText}</p>
      <button class="btn primary wide" id="kAgain">처음으로 <span id="kLeft"></span></button>
    </div>`);
  m.classList.add('k-modal');
  let left = DONE_MS / 1000;
  const tick = () => { const el = $('#kLeft', m); if (el) el.textContent = `(${left}초)`; };
  tick();
  clearInterval(doneTimer);
  doneTimer = setInterval(() => { left--; tick(); if (left <= 0) reset(); }, 1000);
  $('#kAgain', m).onclick = reset;
}

function reset() {
  clearInterval(doneTimer);
  closeModal();
  state.cart = {};
  renderMenu(); renderCart();
  window.scrollTo(0, 0);
}

/* ---------- 손님이 떠나면 처음으로 ---------- */
let idleTimer = null;
const bump = () => {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (cartCount() || document.querySelector('.modal-wrap')) reset();
  }, IDLE_MS);
};
['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, bump, { passive: true }));
bump();

/* ---------- 제목을 3초 꾹 누르면 로그아웃 ---------- */
let pressTimer = null;
$('#kTitle').addEventListener('pointerdown', () => {
  pressTimer = setTimeout(async () => {
    if (!state.user) return;
    if (confirm('키오스크에서 로그아웃할까요? (펀드 담당자만)')) { reset(); await store.signOut(); }
  }, 3000);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('#kTitle').addEventListener(ev, () => clearTimeout(pressTimer)));
// 길게 누를 때 뜨는 메뉴(복사 등)를 막는다
document.addEventListener('contextmenu', e => e.preventDefault());
