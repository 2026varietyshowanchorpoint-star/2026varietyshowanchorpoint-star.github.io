// 두 화면이 같이 쓰는 작은 도구들
import { SHOP } from './config.js';

export const STATUS = {
  pending:    { label: '접수됨',     color: 'gray' },
  making:     { label: '만드는 중',  color: 'blue' },
  delivering: { label: '배달 중',    color: 'purple' },
  ready:      { label: '픽업 대기',  color: 'green' },
  done:       { label: '완료',       color: 'dark' },
  cancelled:  { label: '취소됨',     color: 'red' },
};
export const STATUS_FLOW = ['pending', 'making', 'delivering', 'ready', 'done'];

// 소비자에게 상태가 바뀌었을 때 보여줄 문장
export const STATUS_MESSAGE = {
  making: '주문하신 음식을 만들기 시작했어요.',
  delivering: '음식이 배달 출발했어요.',
  ready: '음식이 나왔어요! 받으러 와 주세요.',
  done: '주문이 완료됐어요. 맛있게 드세요!',
  cancelled: '주문이 취소됐어요.',
};

export const PAYMENT = { transfer: '계좌이체 (선불)', cash: '현금 (후불)', credit: '외상' };
// 현장 주문지에서 쓰는 짧은 이름과 색 (사진의 현금/계좌/외상)
export const WALKUP_PAY = [['cash', '현금'], ['transfer', '계좌'], ['credit', '외상']];
export const CATEGORY = { food: '음식', drink: '음료' };
export const DAYS = ['월', '화', '수', '목', '금'];

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function won(n) { return (Number(n) || 0).toLocaleString('ko-KR') + '원'; }

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function timeText(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const p = n => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function badge(status) {
  const s = STATUS[status] || { label: status, color: 'gray' };
  return `<span class="badge badge-${s.color}">${esc(s.label)}</span>`;
}

let toastTimer;
export function toast(msg, kind = '') {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.className = 'show ' + kind;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ''), 3200);
}

export function errText(e) {
  const code = e && e.code ? String(e.code) : '';
  const map = {
    'auth/invalid-credential': '이메일 또는 비밀번호가 맞지 않아요.',
    'auth/wrong-password': '비밀번호가 맞지 않아요.',
    'auth/user-not-found': '가입되지 않은 이메일이에요.',
    'auth/email-already-in-use': '이미 가입된 이메일이에요. 로그인해 주세요.',
    'auth/weak-password': '비밀번호는 6자 이상이어야 해요.',
    'auth/invalid-email': '이메일 형식이 맞지 않아요.',
    'auth/popup-closed-by-user': '로그인 창이 닫혔어요.',
    'auth/cancelled-popup-request': '로그인 창이 닫혔어요.',
    'auth/popup-blocked': '로그인 창이 막혔어요. 팝업을 허용하고 다시 눌러 주세요.',
    'auth/unauthorized-domain': '이 주소에서는 로그인이 아직 허용되지 않았어요. 담당자에게 알려 주세요.',
    'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
    'auth/too-many-requests': '시도가 너무 많아요. 잠시 뒤에 다시 해 주세요.',
    'auth/operation-not-allowed': '이 로그인 방법은 아직 꺼져 있어요. 담당자에게 알려 주세요.',
    'auth/missing-password': '비밀번호를 입력해 주세요.',
    'auth/user-disabled': '사용이 막힌 계정이에요. 담당자에게 문의해 주세요.',
    'unavailable': '서버에 연결하지 못했어요. 잠시 뒤에 다시 해 주세요.',
    'permission-denied': '권한이 없어요.',
  };
  return map[code] || (e && e.message) || String(e);
}

// 브라우저 알림. 권한이 없으면 조용히 넘어간다.
export async function askNotify() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}
export function notify(title, body) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: 'images/app-icons/icon-192.png' });
    }
  } catch (e) { /* 일부 모바일 브라우저는 페이지에서 직접 알림을 못 띄운다 */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

// 짧은 '띵' 소리 (관리자 새 주문 알림용)
let audioCtx;
let orderAudio; export function beep() { if (SHOP.orderSound) { try { orderAudio = orderAudio || new Audio(SHOP.orderSound); orderAudio.currentTime = 0; const p = orderAudio.play(); if (p && p.catch) p.catch(tone); return; } catch (e) { /* 소리 파일이 안 되면 기본음 */ } } tone(); } function tone() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(); const g = audioCtx.createGain(); o.connect(g); g.connect(audioCtx.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.2, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5); o.start(); o.stop(audioCtx.currentTime + 0.5); } catch (e) { /* 무시 */ } }

export function openModal(html) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  wrap.addEventListener('click', e => { if (e.target === wrap) closeModal(); });
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  return wrap.firstElementChild;
}
export function closeModal() {
  $$('.modal-wrap').forEach(m => m.remove());
  document.body.classList.remove('no-scroll');
}

// 계좌 안내 + 복사 버튼. 복사하면 '우리은행 1002-347-866591'처럼 은행과 번호만 들어간다 (토스, 은행 앱이 알아본다)
export function bankAccount(info = SHOP.bankInfo) {
  if (!info) return '';
  const m = String(info).match(/^(.*?\d[\d-]{6,}\d)/);
  const copy = m ? m[1].trim() : info;
  return `<span class="acct"><strong>${esc(info)}</strong><button type="button" class="copy-btn" data-copy="${esc(copy)}">복사</button></span>`;
}
// 계좌 QR (김강현 우리은행). 은행 앱 QR 스캔으로 찍으면 된다. big은 키오스크처럼 다른 폰으로 찍을 때
export const BANK_QR = 'images/bank-qr.png?v=1';
export function bankQr({ big = false } = {}) {
  if (!SHOP.bankInfo) return '';
  return `<figure class="bank-qr${big ? ' big' : ''}"><img src="${BANK_QR}" alt="계좌 QR 코드" width="${big ? 200 : 132}" height="${big ? 200 : 132}"><figcaption>${big ? '폰 은행 앱으로 이 QR을 찍어서 보내도 돼요' : '다른 폰이나 은행 앱으로 QR을 찍어서 보내도 돼요'}</figcaption></figure>`;
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* 아래 방법으로 */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  e.preventDefault();
  const ok = await copyText(b.dataset.copy);
  if (ok) {
    b.textContent = '복사됨'; b.classList.add('done');
    setTimeout(() => { b.textContent = '복사'; b.classList.remove('done'); }, 1600);
    toast('계좌번호를 복사했어요. 은행 앱에 붙여 넣으세요.', 'good');
  } else toast('복사하지 못했어요. 계좌번호를 길게 눌러 복사해 주세요.', 'error');
});

// 배달 방 목록 (운영 설정에서 펀드 담당이 고친다). { room: 'MH 402', note: '배덕화쌤 방' }
export function roomLabel(r) { return r.note ? `${r.room} (${r.note})` : r.room; }
export function cleanRooms(list) {
  return (Array.isArray(list) ? list : [])
    .map(r => ({ room: String(r.room || '').trim().slice(0, 20), note: String(r.note || '').trim().slice(0, 30) }))
    .filter(r => r.room);
}
// 건물(첫 단어)별로 묶은 <option> 목록
export function roomOptions(rooms, selected = '') {
  const groups = {};
  rooms.forEach(r => (groups[r.room.split(/\s+/)[0]] ||= []).push(r));
  return Object.entries(groups).map(([b, list]) => `<optgroup label="${esc(b)}">${list.map(r => {
    const v = roomLabel(r);
    return `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(v)}</option>`;
  }).join('')}</optgroup>`).join('');
}

// ---------- 예상 시간 ----------
// 구매자에게는 주문 번호 대신 예상 시간을 보여 준다.
// 자동: 펀드 화면이 '지금 만들 주문 수'를 settings.queue에 적어 두고, 그 수로 계산한다 (쌓이면 길게, 없으면 짧게).
// 담당자가 직접 정하면(settings.eta) 그 시간이 먼저다. 6시간이 지나면 다시 자동으로 돌아간다.
const ETA_TTL = 6 * 60 * 60 * 1000;
const QUEUE_TTL = 2 * 60 * 60 * 1000;
export const ETA_STEPS = [5, 10, 15, 20, 30, 45, 60];
export function staffEta(settings) {
  const e = settings && settings.eta;
  return e && Number(e.minutes) > 0 && Date.now() - (Number(e.at) || 0) < ETA_TTL ? e : null;
}
export function autoEtaMinutes(queue, pickup) {
  const q = queue && Date.now() - (Number(queue.at) || 0) < QUEUE_TTL ? queue : {};
  let m = 5 + 3 * (Number(q.orders) || 0) + Math.ceil((Number(q.items) || 0) / 6);
  if (!pickup) m += 5; // 배달 가는 시간
  return Math.min(90, Math.max(5, Math.ceil(m / 5) * 5));
}
// { minutes, reason, staff }
export function etaFor(settings, pickup) {
  const s = staffEta(settings);
  if (s) return { minutes: Math.round(Number(s.minutes)), reason: s.reason || '', staff: true };
  return { minutes: autoEtaMinutes(settings && settings.queue, pickup), reason: '', staff: false };
}
export function etaText(min) {
  min = Math.max(1, Math.round(min));
  return min >= 60 ? `약 ${Math.floor(min / 60)}시간${min % 60 ? ` ${min % 60}분` : ''}` : `약 ${min}분`;
}
export function clockText(ms) {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
// 주문 하나의 목표 시각: 담당자가 알려 준 시각이 있으면 그것, 없으면 주문 시각 + 예상 분
export function orderTarget(o) {
  if (o.etaAt) return Number(o.etaAt);
  return (Number(o.createdAt) || Date.now()) + (Number(o.etaMin) || 15) * 60000;
}
// 구매자 화면에서 주문을 부르는 이름 (번호 대신): '붕어빵 외 2개'
export function orderName(o) {
  const items = (o && o.items) || [];
  if (!items.length) return '주문';
  return items.length > 1 ? `${items[0].name} 외 ${items.length - 1}개` : items[0].name;
}

export function registerSW() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// 로그인 창 아래 "비밀번호를 잊었어요": 개발자에게 문의하는 방법
export function forgotHelp() {
  const subject = encodeURIComponent('벌티 펀드 비밀번호 문의');
  const body = encodeURIComponent('가입한 이메일(아이디): \n이름 학년반: \n');
  const ways = [
    SHOP.helpEmail && `<li>메일: <a href="mailto:${esc(SHOP.helpEmail)}?subject=${subject}&body=${body}">${esc(SHOP.helpEmail)}</a></li>`,
    SHOP.helpPhone && `<li>전화: <a href="tel:${esc(SHOP.helpPhone.replace(/[^0-9+]/g, ''))}">${esc(SHOP.helpPhone)}</a></li>`,
    SHOP.helpVisit && `<li>${esc(SHOP.helpVisit)}</li>`,
  ].filter(Boolean).join('');
  return `
    <details class="forgot">
      <summary>비밀번호를 잊었어요</summary>
      <div class="forgot-box">
        <p>개발자에게 문의해 주세요. 문의할 때 <b>가입한 이메일(아이디)</b>을 꼭 같이 알려 주세요.</p>
        <ul>${ways}</ul>
        <p class="muted">구글 계정으로 가입했다면 비밀번호 없이 "구글 계정으로 로그인"을 누르면 돼요.</p>
      </div>
    </details>`;
}

/* ---------- 메뉴 옵션 ----------
   menu.options = [{ name: '맛', pick: 'one' | 'many', choices: [{ name: '슈크림', price: 0 }, ...] }]
   pick 'one': 하나를 꼭 고른다 (처음엔 첫 번째가 골라져 있다). 'many': 여러 개 골라도 되고 안 골라도 된다.
   choice.price는 기본 가격에 더하는 돈이다 (0이면 추가 금액 없음).
   장바구니는 '메뉴id|그룹1선택/그룹2선택1+선택2' 같은 키로 줄을 나눈다. 옵션이 없으면 키는 그냥 메뉴 id다. */
export const MAX_OPTION_GROUPS = 6;
export const MAX_OPTION_CHOICES = 12;

export function menuOptions(m) {
  return (Array.isArray(m && m.options) ? m.options : [])
    .map(g => ({
      name: String(g.name || '').trim(),
      pick: g.pick === 'many' ? 'many' : 'one',
      choices: (Array.isArray(g.choices) ? g.choices : [])
        .map(c => ({ name: String(c.name || '').trim(), price: Math.max(0, Math.round(Number(c.price) || 0)) }))
        .filter(c => c.name),
    }))
    .filter(g => g.name && g.choices.length);
}
export const hasOptions = m => menuOptions(m).length > 0;

// picks: 그룹 순서대로 고른 선택지 이름 배열들 [['슈크림'], ['치즈', '설탕']]
export function lineKey(id, picks = []) {
  if (!picks.some(a => a && a.length)) return id;
  return id + '|' + picks.map(a => (a || []).map(encodeURIComponent).join('+')).join('/');
}

// 장바구니 키를 실제 줄로 바꾼다. 메뉴가 없어졌거나 옵션이 바뀌어서 맞지 않으면 null
export function cartLine(menu, key, qty = 1) {
  const [id, rest = ''] = String(key).split('|');
  const m = menu.find(x => x.id === id);
  if (!m) return null;
  const groups = menuOptions(m);
  const parts = rest ? rest.split('/') : [];
  if (parts.length > groups.length) return null;
  const chosen = [];
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi];
    const names = parts[gi] ? parts[gi].split('+').map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } }) : [];
    if (g.pick === 'one' && names.length !== 1) return null;
    for (const n of names) {
      const c = g.choices.find(x => x.name === n);
      if (!c) return null;
      chosen.push(c);
    }
  }
  const price = (Number(m.price) || 0) + chosen.reduce((s, c) => s + c.price, 0);
  return { key, id, m, name: m.name, opt: chosen.map(c => c.name).join(', '), price, qty };
}

// 주문 기록에 들어간 물품 이름. 옵션이 있으면 괄호로 붙인다
export const itemLabel = i => (i && i.opt ? `${i.name} (${i.opt})` : (i && i.name) || '');

const plusWon = p => (p ? `+${won(p)}` : '추가 금액 없음');

// 옵션 고르기 창. onAdd(key, qty, line)
export function optionPicker(m, { qty = 1, max = 99, addLabel = '담기', onAdd, picks: start } = {}) {
  const groups = menuOptions(m);
  const box = openModal(`
    <div class="opt-pick">
      <h2>${esc(m.name)}</h2>
      <p class="muted">기본 ${won(m.price)}</p>
      <form class="form" data-r="optForm">
        ${groups.map((g, gi) => `
          <fieldset class="opt-group">
            <legend>${esc(g.name)} <span>${g.pick === 'one' ? '하나 고르기' : '여러 개 골라도 돼요'}</span></legend>
            ${g.choices.map((c, ci) => {
              const on = start ? (start[gi] || []).includes(c.name) : (g.pick === 'one' && ci === 0);
              return `<label class="opt-choice"><input type="${g.pick === 'one' ? 'radio' : 'checkbox'}" name="g${gi}" value="${esc(c.name)}" ${on ? 'checked' : ''}><span class="opt-name">${esc(c.name)}</span><span class="opt-price">${plusWon(c.price)}</span></label>`;
            }).join('')}
          </fieldset>`).join('')}
        <div class="opt-qty">
          <span>개수</span>
          <div class="stepper has">
            <button type="button" data-q="-1" aria-label="하나 빼기">−</button>
            <input class="qty" type="number" inputmode="numeric" min="1" max="${max}" value="${qty}" aria-label="개수">
            <button type="button" data-q="1" aria-label="하나 더하기">+</button>
          </div>
        </div>
        <button class="btn primary wide" type="submit" data-r="optAdd"></button>
        <button class="btn ghost wide" type="button" data-r="optClose">닫기</button>
      </form>
    </div>`);
  const f = $('[data-r=optForm]', box);
  const qtyIn = $('input.qty', f);
  const picks = () => groups.map((g, gi) => $$(`input[name=g${gi}]:checked`, f).map(x => x.value));
  const count = () => Math.min(max, Math.max(1, Math.floor(Number(qtyIn.value)) || 1));
  const sync = () => {
    const line = cartLine([m], lineKey(m.id, picks()));
    $('[data-r=optAdd]', f).textContent = `${addLabel} · ${won((line ? line.price : Number(m.price) || 0) * count())}`;
  };
  f.addEventListener('change', e => { if (e.target === qtyIn) qtyIn.value = count(); sync(); });
  f.addEventListener('input', sync);
  f.addEventListener('click', e => {
    const b = e.target.closest('[data-q]');
    if (b) { qtyIn.value = Math.min(max, Math.max(1, count() + Number(b.dataset.q))); sync(); }
    if (e.target.closest('[data-r=optClose]')) closeModal();
  });
  f.onsubmit = ev => {
    ev.preventDefault();
    const key = lineKey(m.id, picks());
    const line = cartLine([m], key, count());
    if (!line) return toast('옵션을 골라 주세요.', 'error');
    closeModal();
    onAdd && onAdd(key, count(), line);
  };
  sync();
  return box;
}
