// 데이터 계층. Firebase 모드와 데모 모드가 같은 함수를 제공한다.
// 화면 코드는 이 파일의 store 객체만 쓴다.
import { firebaseConfig, DEVELOPER_EMAILS, PREVIEW } from './config.js';

export { PREVIEW };
// 미리보기 모드이거나 Firebase 설정이 없으면 이 브라우저 안에서만 돈다
export const DEMO = !firebaseConfig || PREVIEW;
const DEMO_DEV_EMAIL = 'demo.dev@example.com';
const DEV_LIST = DEVELOPER_EMAILS.map(e => e.trim().toLowerCase()).concat(DEMO ? [DEMO_DEV_EMAIL] : []);

// 학교 계정(@his.sc.kr)만 가입·로그인할 수 있다. 미리보기(데모)에서는 검사하지 않는다.
// 개발자 계정은 담당자·개발자 페이지에서만 예외다. 펀드 주문 페이지(order)는 개발자도 학교 계정으로만 로그인한다.
export const SCHOOL_DOMAIN = 'his.sc.kr';
export const NOT_SCHOOL = `학교 계정(@${SCHOOL_DOMAIN})으로만 가입하고 로그인할 수 있어요. 개인 메일은 다른 사람 이름으로 주문하는 걸 막을 수 없어서 막아 두었어요.`;
export function isSchoolEmail(e) {
  if (DEMO) return true;
  return String(e || '').trim().toLowerCase().endsWith('@' + SCHOOL_DOMAIN);
}
export function allowedEmail(e) {
  if (isSchoolEmail(e)) return true;
  // 키오스크 페이지는 키오스크 전용 계정(학교 메일이 아닐 수 있다)으로 로그인한다. 권한은 role로 페이지와 규칙이 막는다
  if (pageName === 'kiosk') return true;
  return pageName !== 'order' && DEV_LIST.includes(String(e || '').trim().toLowerCase());
}

export const isDeveloper = u => !!(u && u.email && DEV_LIST.includes(u.email.toLowerCase()));

// 메일 형식 확인. 공백 없는 로컬@도메인.최상위 형태만 통과시킨다.
export const validEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((s || '').trim());

// ---------- 쿠폰, 순번 할인, 취소 시간 ----------
// 쿠폰 문서 id는 '<종류>__<이메일>' 이라서 한 이메일은 종류마다 쿠폰을 하나만 가진다.
export const COUPON_KINDS = {
  salvage: { name: 'Salvage Operation Ticket', amount: 1500, minTotal: 2000 },
};
export const couponIdFor = (kind, email) => `${kind}__${String(email || '').trim().toLowerCase()}`;
// 쿠폰 시리얼 코드: 'K7QM-3XPD' 꼴. 헷갈리는 글자(0 O 1 I L)는 뺐다. 현장에서 담당자가 입력한다
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeCouponCode() {
  const a = new Uint32Array(8);
  crypto.getRandomValues(a);
  const s = Array.from(a, n => CODE_CHARS[n % CODE_CHARS.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}
// 선입금 받고 파는 쿠폰: 쿠폰마다 판매 정보를 붙인다. 한 번에 판 묶음은 saleId가 같다
// sale = { price: 한 장에 받은 돈, payment: 'cash' | 'transfer', buyer: 돈 낸 사람 }
function saleFields(sale) {
  if (!sale) return {};
  return {
    sold: true,
    saleId: 'sale_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    salePrice: Math.max(0, Math.round(Number(sale.price) || 0)),
    salePayment: sale.payment === 'transfer' ? 'transfer' : 'cash',
    saleBuyer: String(sale.buyer || '').trim().slice(0, 40),
    soldAt: Date.now(),
  };
}

// 손으로 친 코드 정리: 소문자, 띄어쓰기, 빠진 하이픈은 상관없게. 8글자가 아니면 ''
export function normCouponCode(raw) {
  const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : '';
}
// 종이 쿠폰: 계정 없이 코드만 있는 쿠폰 (현장 구매에서만 쓴다)
export const PAPER = 'paper';
// 취소 안 된 주문 기준 50, 100, 150 ... 번째 주문은 5,000원 할인 (남는 돈은 돌려주지 않는다)
export const MILESTONE_EVERY = 50;
export const MILESTONE_DISCOUNT = 5000;
// 주문한 사람은 주문 후 3분 안에만, '접수됨'일 때만 취소할 수 있다
export const CANCEL_WINDOW_MS = 3 * 60 * 1000;
export const canBuyerCancel = (o, now = Date.now()) => !!o && o.status === 'pending' && !!o.createdAt && now - o.createdAt < CANCEL_WINDOW_MS;
// 할인 계산. 총액은 0원 밑으로 내려가지 않는다
export function priceOrder(subtotal, couponDiscount = 0, milestoneDiscount = 0) {
  return Math.max(0, (Number(subtotal) || 0) - (Number(couponDiscount) || 0) - (Number(milestoneDiscount) || 0));
}
function milestoneFor(valid, awarded) {
  return valid % MILESTONE_EVERY === 0 && !(awarded || []).includes(valid) ? MILESTONE_DISCOUNT : 0;
}

// 이 페이지 이름 (로그인 기록에 남는다): 'order' | 'fund' | 'dev'
let pageName = 'order';
export function setPage(name) { pageName = name; }

/* ---------------- 로그인 기록 공통 ----------------
   로그인 방법(구글/이메일)을 기억해 두었다가, 로그인 상태가 바뀌는 시점에 한 번만 기록한다.
   이미 로그인된 채로 다시 들어온 경우는 탭(세션)마다 한 번 '재방문'으로 기록한다. */
let pending = null; // { type: 'login' | 'signup', method: 'google' | 'email' }

// 카카오톡·인스타그램·네이버 같은 앱 안 브라우저. 구글이 여기서는 로그인을 막는다.
export function inAppBrowser() {
  const ua = navigator.userAgent || '';
  if (/KAKAOTALK/i.test(ua)) return '카카오톡';
  if (/Instagram/i.test(ua)) return '인스타그램';
  if (/NAVER\(inapp/i.test(ua)) return '네이버';
  if (/FBAN|FBAV/i.test(ua)) return '페이스북';
  if (/Line\//i.test(ua)) return '라인';
  if (/everytimeApp/i.test(ua)) return '에브리타임';
  return '';
}
const REDIRECT_KEY = 'fo-google-redirect';
const LOGGED_KEY = uid => 'fo-logged-' + uid;
function wasLogged(uid) { try { return sessionStorage.getItem(LOGGED_KEY(uid)) === '1'; } catch (e) { return false; } }
function markLogged(uid, on = true) {
  try { on ? sessionStorage.setItem(LOGGED_KEY(uid), '1') : sessionStorage.removeItem(LOGGED_KEY(uid)); } catch (e) { /* 무시 */ }
}
function deviceText() {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac'
    : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '기타';
  const br = /KAKAOTALK/i.test(ua) ? '카카오톡' : /Instagram/.test(ua) ? '인스타그램' : /Edg\//.test(ua) ? 'Edge'
    : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari'
    : /Firefox\//.test(ua) ? 'Firefox' : '기타';
  return `${os} · ${br}`;
}
function makeLog(u, type, method) {
  return {
    uid: u.uid, email: (u.email || '').toLowerCase(), name: u.displayName || '',
    type, method: method || '', page: pageName, device: deviceText(), userAgent: navigator.userAgent.slice(0, 300),
  };
}

function sortNewest(list) { return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); }

/* ---------------- 데모 모드 ---------------- */

function makeDemoStore() {
  // 주문·메뉴·기록은 localStorage(탭끼리 공유), 로그인은 sessionStorage(탭마다 따로)
  const KEY = 'fund-order-demo-v2';
  const AUTH_KEY = 'fund-order-demo-auth';
  const listeners = new Set();

  const seedMenu = [
    ['붕어빵 (팥)', 1000, 'food'], ['붕어빵 (슈크림)', 1000, 'food'],
    ['떡볶이 컵', 3000, 'food'], ['핫도그', 2500, 'food'],
    ['아이스티', 1500, 'drink'], ['핫초코', 2000, 'drink'],
  ];

  function fresh() {
    const menu = {};
    seedMenu.forEach(([name, price, category], i) => {
      const id = 'm' + (i + 1);
      menu[id] = { id, name, price, category, soldOut: false, order: i, description: '' };
    });
    return { menu, orders: {}, users: {}, logs: [], counter: 0, valid: 0, awarded: [], coupons: {}, settings: { open: true, notice: '' } };
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* 무시 */ }
    return fresh();
  }
  let db = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* 무시 */ } emit(); }
  function emit() { listeners.forEach(fn => fn()); }
  window.addEventListener('storage', e => { if (e.key === KEY) { db = load(); emit(); } });
  function watch(compute, cb) { const run = () => cb(compute()); listeners.add(run); setTimeout(run, 0); return () => listeners.delete(run); }

  const authListeners = new Set();
  function readAuth() { try { return JSON.parse(sessionStorage.getItem(AUTH_KEY)) || null; } catch (e) { return null; } }
  let authUser = readAuth();

  function writeLog(u, type, method) {
    db.logs.unshift({ ...makeLog(u, type, method), id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), createdAt: Date.now() });
    db.logs = db.logs.slice(0, 2000);
    if (type !== 'logout' && db.users[u.uid]) {
      db.users[u.uid].lastLoginAt = Date.now();
      db.users[u.uid].loginCount = (db.users[u.uid].loginCount || 0) + 1;
    }
    save();
  }
  function setAuth(u) {
    authUser = u;
    try { u ? sessionStorage.setItem(AUTH_KEY, JSON.stringify(u)) : sessionStorage.removeItem(AUTH_KEY); } catch (e) { /* 무시 */ }
    if (u && !wasLogged(u.uid)) {
      writeLog(u, pending ? pending.type : 'session', pending ? pending.method : '');
      markLogged(u.uid);
    }
    pending = null;
    authListeners.forEach(fn => fn(u));
  }
  // 첫 화면에서 이미 로그인돼 있으면 재방문 기록
  setTimeout(() => { if (authUser && !wasLogged(authUser.uid)) { writeLog(authUser, 'session', ''); markLogged(authUser.uid); } }, 0);

  function demoUid(email) {
    let h = 0;
    for (const c of email) h = (h * 31 + c.charCodeAt(0)) | 0;
    return 'demo_' + Math.abs(h).toString(36);
  }
  function authObj(uid) {
    const u = db.users[uid];
    return { uid, email: u.email, displayName: u.name, emailVerified: u.emailVerified !== false };
  }
  function loginAs(email, name, extra = {}) {
    email = email.trim().toLowerCase();
    const uid = demoUid(email);
    const isNew = !db.users[uid];
    db.users[uid] = { ...(db.users[uid] || { uid, email, name: name || email.split('@')[0], emailVerified: true, createdAt: Date.now() }), ...extra };
    save();
    if (!pending) pending = { type: isNew ? 'signup' : 'login', method: 'email' };
    setAuth(authObj(uid));
    return authUser;
  }

  return {
    onAuth(cb) { authListeners.add(cb); setTimeout(() => cb(authUser), 0); return () => authListeners.delete(cb); },
    get user() { return authUser; },
    async signInGoogle() { pending = { type: 'login', method: 'google' }; return loginAs('demo.student@example.com', '데모 학생'); },
    async signInEmail(email) {
      if (!validEmail(email)) throw new Error('이메일 형식이 맞지 않아요.');
      pending = { type: 'login', method: 'email' };
      return loginAs(email);
    },
    async signUpEmail(email) {
      if (!validEmail(email)) throw new Error('이메일 형식이 맞지 않아요.');
      pending = { type: 'signup', method: 'email' };
      // 데모에서는 새 가입이면 미인증 상태로 만든다 (인증 메일은 못 보내니 데모 인증 버튼으로 처리)
      const uid = demoUid(email.trim().toLowerCase());
      const isNew = !db.users[uid];
      const u = loginAs(email);
      if (isNew) { db.users[uid].emailVerified = false; save(); authUser = authObj(uid); authListeners.forEach(fn => fn(authUser)); }
      return u;
    },
    // 데모: 인증 메일 대신 바로 인증 처리 (실제 모드에서는 메일 링크로 인증)
    async sendVerification() {
      if (authUser) { db.users[authUser.uid].emailVerified = true; save(); authUser = authObj(authUser.uid); authListeners.forEach(fn => fn(authUser)); }
      return 'demo';
    },
    async reloadUser() { if (authUser) { authUser = authObj(authUser.uid); } return authUser; },
    async sendPasswordReset(email) {
      if (!validEmail(email)) throw new Error('이메일 형식이 맞지 않아요.');
      return 'demo';
    },
    async signOut() {
      if (authUser) { writeLog(authUser, 'logout', ''); markLogged(authUser.uid, false); }
      setAuth(null);
    },
    // 데모 전용 입장 버튼
    async demoFundLogin() { pending = { type: 'login', method: 'demo' }; return loginAs('demo.fund@example.com', '데모 펀드 담당', { role: 'fund' }); },
    async demoKioskLogin() { pending = { type: 'login', method: 'demo' }; return loginAs('demo.kiosk@example.com', '데모 키오스크', { role: 'kiosk' }); },
    async demoDevLogin() { pending = { type: 'login', method: 'demo' }; return loginAs(DEMO_DEV_EMAIL, '데모 개발자'); },

    async getProfile(uid) { return db.users[uid] || null; },
    async saveProfile(uid, data) {
      const { role, ...rest } = data; // 역할은 여기서 못 바꾼다 (실제 규칙과 같게)
      db.users[uid] = { ...(db.users[uid] || { uid }), ...rest };
      save();
    },
    async getRole(uid) { return (db.users[uid] && db.users[uid].role) || ''; },
    watchUsers(cb) { return watch(() => Object.values(db.users).sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0)), cb); },
    // 벌티 웹사이트 사진 댓글 (데모에서는 이 브라우저에만)
    watchComments(cb) { return watch(() => Object.values(db.comments || {}).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), cb); },
    async deleteComment(id) { if (db.comments) delete db.comments[id]; save(); },
    // 매일 사진 (학생이 about/daily.html에 올린 사진). 데모에서는 이 브라우저에만
    watchDaily(cb) { return watch(() => Object.values(db.daily || {}).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), cb); },
    async deleteDaily(id) { if (db.daily) delete db.daily[id]; save(); },
    async setRole(uid, role) { if (role) db.users[uid].role = role; else delete db.users[uid].role; save(); },
    // 펀드 담당자 이메일 목록 (로그인하기 전에 미리 등록)
    watchStaff(cb) { return watch(() => (db.staff || []).slice(), cb); },
    async getStaff() { return (db.staff || []).slice(); },
    async setStaff(list) { db.staff = list; save(); },

    watchLoginLogs(cb) { return watch(() => db.logs.slice(), cb); },
    async clearLoginLogs() { db.logs = []; save(); },

    watchSettings(cb) { return watch(() => ({ ...db.settings }), cb); },
    async updateSettings(patch) { db.settings = { ...db.settings, ...patch }; save(); },

    watchMenu(cb) { return watch(() => Object.values(db.menu).sort((a, b) => a.order - b.order), cb); },
    async addMenu(item) {
      const id = 'm' + Date.now().toString(36);
      const order = Math.max(-1, ...Object.values(db.menu).map(m => m.order)) + 1;
      db.menu[id] = { id, soldOut: false, description: '', category: 'food', order, ...item };
      save();
    },
    async updateMenu(id, patch) { db.menu[id] = { ...db.menu[id], ...patch }; save(); },
    async deleteMenu(id) { delete db.menu[id]; save(); },

    async placeOrder(order, { coupon = '' } = {}) {
      const subtotal = Number(order.total) || 0;
      let couponDiscount = 0, couponName = '';
      if (coupon) {
        const c = (db.coupons || {})[coupon];
        if (!c || c.used) throw new Error('이 쿠폰은 쓸 수 없어요. 쿠폰함을 다시 확인해 주세요.');
        if (subtotal < (c.minTotal || 0)) throw new Error(`쿠폰은 ${c.minTotal}원 이상 주문할 때만 쓸 수 있어요.`);
        couponDiscount = c.amount; couponName = c.name;
      }
      db.counter += 1; db.valid = (db.valid || 0) + 1; db.awarded = db.awarded || [];
      const milestoneDiscount = milestoneFor(db.valid, db.awarded);
      if (milestoneDiscount) db.awarded.push(db.valid);
      const id = 'o' + Date.now().toString(36);
      const now = Date.now();
      const total = priceOrder(subtotal, couponDiscount, milestoneDiscount);
      db.orders[id] = { ...order, id, number: db.counter, seq: db.valid, subtotal, total, coupon, couponName, couponDiscount, milestoneDiscount, status: 'pending', paid: false, createdAt: now, updatedAt: now };
      if (coupon) Object.assign(db.coupons[coupon], { used: true, orderId: id, usedAt: now });
      save();
      return { id, number: db.counter, seq: db.valid, subtotal, total, couponDiscount, couponName, milestoneDiscount };
    },
    watchMyOrders(uid, cb) { return watch(() => sortNewest(Object.values(db.orders).filter(o => o.uid === uid)), cb); },
    watchAllOrders(cb) { return watch(() => sortNewest(Object.values(db.orders)), cb); },
    async updateOrder(id, patch) { db.orders[id] = { ...db.orders[id], ...patch, updatedAt: Date.now() }; save(); },
    // 주문자 취소: 3분 안, '접수됨'일 때만. 순번에서 빠지고 쿠폰은 돌려주지 않는다
    async cancelMyOrder(id) {
      const o = db.orders[id];
      if (!o || o.status !== 'pending') throw new Error('이미 처리 중인 주문은 취소할 수 없어요.');
      if (!canBuyerCancel(o)) throw new Error('주문 후 3분이 지나서 취소할 수 없어요. 펀드 담당자에게 말해 주세요.');
      o.status = 'cancelled'; o.cancelledBy = 'buyer'; o.updatedAt = Date.now();
      if (o.seq) db.valid = Math.max(0, (db.valid || 0) - 1);
      save();
    },
    // 담당자 취소: 이유를 꼭 적는다. 순번에서 빠지고 쿠폰은 돌려준다
    async cancelOrder(id, reason) {
      const o = db.orders[id];
      if (!o || o.status === 'cancelled') throw new Error('이미 취소된 주문이에요.');
      if (!String(reason || '').trim()) throw new Error('취소 이유를 적어 주세요.');
      o.status = 'cancelled'; o.cancelledBy = 'staff'; o.cancelReason = String(reason).trim().slice(0, 200); o.updatedAt = Date.now();
      if (o.seq) db.valid = Math.max(0, (db.valid || 0) - 1);
      if (o.coupon && db.coupons && db.coupons[o.coupon]) Object.assign(db.coupons[o.coupon], { used: false, orderId: '', usedAt: 0 });
      save();
    },
    // 쿠폰
    watchMyCoupons(email, cb) { return watch(() => Object.values(db.coupons || {}).filter(c => c.email === String(email || '').toLowerCase()), cb); },
    watchAllCoupons(cb) { return watch(() => Object.values(db.coupons || {}).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), cb); },
    watchSoldCoupons(cb) { return watch(() => Object.values(db.coupons || {}).filter(c => c.sold), cb); },
    // 개발자가 직접 주는 쿠폰: 여러 사람에게, 원하는 금액으로, 한 사람에게 여러 장도
    async issueCoupons(owners, { name, amount, minTotal = 0, count = 1, kind = 'gift', sale = null }) {
      db.coupons = db.coupons || {};
      const made = [];
      const extra = saleFields(sale);
      for (const { email, uid } of owners) for (let i = 0; i < count; i++) {
        const id = kind + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        db.coupons[id] = { id, kind, email: String(email || '').toLowerCase(), uid: uid || '', name, amount, minTotal, code: makeCouponCode(), used: false, orderId: '', createdAt: Date.now(), ...extra };
        made.push(db.coupons[id]);
      }
      save();
      return made;
    },
    async findCouponByCode(code, { unusedOnly = false } = {}) {
      const c = Object.values(db.coupons || {}).find(x => x.code === code && (!unusedOnly || !x.used));
      return c ? { ...c } : null;
    },
    async addCouponCodes(ids) {
      ids.forEach(id => { const c = (db.coupons || {})[id]; if (c && !c.code) c.code = makeCouponCode(); });
      save();
    },
    async setCouponUsed(id, used) { const c = (db.coupons || {})[id]; if (c) { Object.assign(c, used ? { used: true } : { used: false, orderId: '', usedAt: 0 }); save(); } },
    // 보물찾기(Salvage Operation) 쿠폰 받기: 인증된 학교 계정이면 한 이메일에 한 번만
    async claimSalvageCoupon() {
      const u = authUser;
      if (!u || !u.email || !u.emailVerified || !isSchoolEmail(u.email)) return null;
      const e = u.email.toLowerCase(); const k = COUPON_KINDS.salvage; const id = couponIdFor('salvage', e);
      db.coupons = db.coupons || {};
      if (db.coupons[id]) return null;
      db.coupons[id] = { id, kind: 'salvage', email: e, uid: u.uid, name: k.name, amount: k.amount, minTotal: k.minTotal, code: makeCouponCode(), used: false, orderId: '', createdAt: Date.now() };
      save();
      return { name: k.name, amount: k.amount };
    },
    async deleteCoupon(id) { if (db.coupons) delete db.coupons[id]; save(); },
    async deleteOrder(id) { delete db.orders[id]; save(); },
    // 행사 전 정리: 주문 전부 삭제 + 번호를 1부터 다시
    async resetOrders() { db.orders = {}; db.counter = 0; db.valid = 0; db.awarded = []; db.settings = { ...db.settings, ready: [] }; save(); },
     async resetUsers(mode) { let n = 0; for (const [id, u] of Object.entries(db.users)) { if (DEV_LIST.includes(String(u.email || '').toLowerCase())) continue; n++; if (mode === 'all') delete db.users[id]; else if (mode === 'info') { delete u.student; delete u.location; } else delete u.role; } if (mode !== 'info') db.staff = []; save(); return n; },
    async exportAll() { return JSON.parse(JSON.stringify(db)); },
    async resetDemo() { db = fresh(); save(); },
  };
}

/* ---------------- Firebase 모드 ---------------- */

async function makeFirebaseStore() {
  const V = '11.9.1';
  const base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-auth.js'),
    import(base + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  auth.languageCode = 'ko'; // 인증·재설정 메일을 한국어로
  // 팝업이 막혀서 페이지 전체로 구글 로그인을 다녀온 경우
  try {
    if (sessionStorage.getItem(REDIRECT_KEY)) {
      sessionStorage.removeItem(REDIRECT_KEY);
      pending = { type: 'login', method: 'google' };
      A.getRedirectResult(auth).catch(e => { pending = null; console.error('구글 로그인 실패', e); });
    }
  } catch (e) { /* 무시 */ }
  const fs = F.getFirestore(app);

  const ts = v => (v && typeof v.toMillis === 'function' ? v.toMillis() : v || 0);
  const fromSnap = d => {
    const data = d.data({ serverTimestamps: 'estimate' });
    return { ...data, id: d.id, createdAt: ts(data.createdAt), updatedAt: ts(data.updatedAt), lastLoginAt: ts(data.lastLoginAt) };
  };
  const listOf = (q, cb, onErr) => F.onSnapshot(q, s => cb(s.docs.map(fromSnap)), onErr || (e => console.error(e)));

  async function writeLog(u, type, method) {
    try {
      await F.addDoc(F.collection(fs, 'login_logs'), { ...makeLog(u, type, method), createdAt: F.serverTimestamp() });
      if (type !== 'logout') {
        await F.setDoc(F.doc(fs, 'users', u.uid), {
          uid: u.uid, email: (u.email || '').toLowerCase(), emailVerified: !!u.emailVerified,
          lastLoginAt: F.serverTimestamp(), loginCount: F.increment(1),
        }, { merge: true });
      }
    } catch (e) { console.error('로그인 기록 실패', e); }
  }

  let current = null;
  const authListeners = new Set();
  // 로그인 기록은 여기 한 곳에서만 한다 (화면이 onAuth를 여러 번 불러도 한 번만 기록)
  let popupLogin = false;
  A.onAuthStateChanged(auth, async u => {
    // 학교 계정이 아니면 바로 로그아웃시킨다 (팝업 로그인은 signInGoogle이 직접 알려 준다)
    // 단, 다른 페이지(개발자 페이지 등)에서 이미 로그인한 개발자를 주문 페이지가 로그아웃시키지는 않는다.
    // 그 경우 주문 페이지에서는 주문만 막는다 (app.js). 주문 페이지에서 새로 로그인한 거면 로그아웃시킨다.
    const devHere = u && DEV_LIST.includes(String(u.email || '').toLowerCase()) && !pending;
    if (u && !allowedEmail(u.email) && !devHere) {
      pending = null;
      await A.signOut(auth);
      if (!popupLogin) alert(NOT_SCHOOL);
      return;
    }
    current = u;
    if (u && !wasLogged(u.uid)) {
      markLogged(u.uid);
      await writeLog(u, pending ? pending.type : 'session', pending ? pending.method : '');
    }
    pending = null;
    known = true;
    authListeners.forEach(fn => fn(u));
  });
  let known = false; // 첫 로그인 상태를 받았는지

  return {
    onAuth(cb) {
      authListeners.add(cb);
      if (known) setTimeout(() => cb(current), 0); // 이미 상태를 알면 바로 알려 준다
      return () => authListeners.delete(cb);
    },
    get user() { return current; },
    async signInGoogle() {
      pending = { type: 'login', method: 'google' };
      const inApp = inAppBrowser();
      if (inApp) {
        pending = null;
        const err = new Error(`${inApp} 안에서는 구글 로그인이 안 돼요. 오른쪽 위 메뉴에서 "다른 브라우저로 열기"를 눌러 크롬이나 사파리에서 열어 주세요.`);
        err.code = 'app/in-app-browser';
        throw err;
      }
      const p = new A.GoogleAuthProvider();
      // 주문 페이지에서는 구글 계정 고르는 창에 학교 계정만 보이게 한다
      p.setCustomParameters(pageName === 'order' ? { prompt: 'select_account', hd: SCHOOL_DOMAIN } : { prompt: 'select_account' });
      popupLogin = true;
      try {
        const user = (await A.signInWithPopup(auth, p)).user;
        if (!allowedEmail(user.email)) { await A.signOut(auth); throw new Error(NOT_SCHOOL); }
        return user;
      } catch (e) {
        // 팝업이 막히면 페이지 전체로 구글 로그인 화면에 다녀온다
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
          try { sessionStorage.setItem(REDIRECT_KEY, '1'); } catch (x) { /* 무시 */ }
          await A.signInWithRedirect(auth, p);
          return null;
        }
        pending = null; throw e;
      } finally { popupLogin = false; }
    },
    async signInEmail(email, pw) {
      if (!validEmail(email)) throw new Error('이메일 형식이 맞지 않아요.');
      if (!allowedEmail(email)) throw new Error(NOT_SCHOOL);
      pending = { type: 'login', method: 'email' };
      try { return (await A.signInWithEmailAndPassword(auth, email.trim(), pw)).user; } catch (e) { pending = null; throw e; }
    },
    async signUpEmail(email, pw) {
      if (!validEmail(email)) throw new Error('이메일 형식이 맞지 않아요.');
      if (!allowedEmail(email)) throw new Error(NOT_SCHOOL);
      pending = { type: 'signup', method: 'email' };
      try {
        const cred = await A.createUserWithEmailAndPassword(auth, email.trim(), pw);
        try { await A.sendEmailVerification(cred.user); } catch (e) { console.error('인증 메일 발송 실패', e); }
        return cred.user;
      } catch (e) { pending = null; throw e; }
    },
    // 지금 로그인한 사람에게 인증 메일을 다시 보낸다
    async sendVerification() {
      if (!current) throw new Error('로그인이 필요해요.');
      await A.sendEmailVerification(current);
    },
    // 메일 링크를 눌렀는지 서버에서 다시 확인한다
    async reloadUser() {
      if (current) {
        await current.reload(); current = auth.currentUser;
        if (current && current.emailVerified) await current.getIdToken(true); // 규칙이 '인증됨'을 바로 알게 토큰을 새로 받는다
      }
      return current;
    },
    // 보물찾기(Salvage Operation) 쿠폰 받기. 이벤트를 다 찾은 사람이 누르면 부른다 (자동으로 주지 않는다).
    // 인증된 학교 계정(구글은 바로, 메일 가입은 인증 링크를 누른 뒤)만, 한 이메일당 한 번만 받는다.
    // 쿠폰 문서 id가 이메일이라, 계정을 지우고 다시 가입해도 같은 이메일로는 다시 못 받는다.
    // 쿠폰에는 그때 계정 uid가 적혀서, 새로 만든 계정에는 예전 쿠폰이 보이지 않는다.
    // 규칙에서 meta/event.salvageOpen 이 true 일 때만 만들 수 있다 (이벤트 열기 전엔 막혀 있다)
    async claimSalvageCoupon() {
      let u = current;
      if (!u || !u.email || !isSchoolEmail(u.email)) return null;
      if (!u.emailVerified) {
        try { await u.reload(); u = auth.currentUser; current = u; } catch (e) { return null; }
        if (!u || !u.emailVerified) return null;
        await u.getIdToken(true);
      }
      const e = u.email.toLowerCase(); const k = COUPON_KINDS.salvage;
      const ref = F.doc(fs, 'coupons', couponIdFor('salvage', e));
      return F.runTransaction(fs, async tx => {
        if ((await tx.get(ref)).exists()) return null;
        tx.set(ref, { kind: 'salvage', email: e, uid: u.uid, name: k.name, amount: k.amount, minTotal: k.minTotal, code: makeCouponCode(), used: false, orderId: '', createdAt: F.serverTimestamp() });
        return { name: k.name, amount: k.amount };
      });
    },
    // 비밀번호 재설정 메일 (개발자가 학생을 도울 때)
    async sendPasswordReset(email) {
      if (!validEmail(email)) throw new Error('이메일 형식이 맞지 않아요.');
      await A.sendPasswordResetEmail(auth, email.trim());
    },
    async signOut() {
      if (current) { await writeLog(current, 'logout', ''); markLogged(current.uid, false); }
      await A.signOut(auth);
    },

    async getProfile(uid) {
      const s = await F.getDoc(F.doc(fs, 'users', uid));
      return s.exists() ? { ...s.data(), uid } : null;
    },
    async saveProfile(uid, data) {
      const { role, ...rest } = data;
      await F.setDoc(F.doc(fs, 'users', uid), { ...rest, uid, updatedAt: F.serverTimestamp() }, { merge: true });
    },
    async getRole(uid) {
      const s = await F.getDoc(F.doc(fs, 'users', uid));
      return (s.exists() && s.data().role) || '';
    },
    watchUsers(cb) { return listOf(F.query(F.collection(fs, 'users'), F.limit(1000)), l => cb(l.sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0)))); },
    // 벌티 웹사이트(about) 사진 댓글. 최신순. 지우기는 규칙상 펀드 담당·개발자만
    watchComments(cb, onErr) { return listOf(F.query(F.collection(fs, 'photo_comments'), F.orderBy('createdAt', 'desc'), F.limit(500)), cb, onErr); },
    async deleteComment(id) { await F.deleteDoc(F.doc(fs, 'photo_comments', id)); },
    // 매일 사진 (학생이 about/daily.html에 올린 사진). 최신순
    watchDaily(cb, onErr) { return listOf(F.query(F.collection(fs, 'daily_photos'), F.orderBy('createdAt', 'desc'), F.limit(500)), cb, onErr); },
    // 사진을 지우면 그 사진에 달린 댓글도 같이 지운다
    async deleteDaily(id) {
      const s = await F.getDocs(F.query(F.collection(fs, 'photo_comments'), F.where('photoId', '==', 'daily/' + id)));
      for (const d of s.docs) await F.deleteDoc(d.ref);
      await F.deleteDoc(F.doc(fs, 'daily_photos', id));
    },
    async setRole(uid, role) { await F.updateDoc(F.doc(fs, 'users', uid), { role: role ? role : F.deleteField() }); },
    watchStaff(cb) {
      return F.onSnapshot(F.doc(fs, 'meta', 'staff'), s => cb((s.exists() && s.data().emails) || []), e => { console.error(e); cb([]); });
    },
    async getStaff() {
      const s = await F.getDoc(F.doc(fs, 'meta', 'staff'));
      return (s.exists() && s.data().emails) || [];
    },
    async setStaff(list) { await F.setDoc(F.doc(fs, 'meta', 'staff'), { emails: list }); },

    watchLoginLogs(cb, onErr) {
      return listOf(F.query(F.collection(fs, 'login_logs'), F.orderBy('createdAt', 'desc'), F.limit(2000)), cb, onErr);
    },
    async clearLoginLogs() {
      const s = await F.getDocs(F.collection(fs, 'login_logs'));
      // 한 번에 500개까지 지울 수 있어서 나눠서 지운다
      for (let i = 0; i < s.docs.length; i += 450) {
        const b = F.writeBatch(fs);
        s.docs.slice(i, i + 450).forEach(d => b.delete(d.ref));
        await b.commit();
      }
    },

    watchSettings(cb) {
      return F.onSnapshot(F.doc(fs, 'meta', 'settings'), s => cb(s.exists() ? s.data() : {}), e => { console.error(e); cb({}); });
    },
    async updateSettings(patch) { await F.setDoc(F.doc(fs, 'meta', 'settings'), patch, { merge: true }); },

    watchMenu(cb) { return listOf(F.query(F.collection(fs, 'menu'), F.orderBy('order')), cb); },
    async addMenu(item) {
      await F.addDoc(F.collection(fs, 'menu'), { soldOut: false, description: '', category: 'food', order: Date.now(), ...item });
    },
    async updateMenu(id, patch) { await F.updateDoc(F.doc(fs, 'menu', id), patch); },
    async deleteMenu(id) { await F.deleteDoc(F.doc(fs, 'menu', id)); },

    // 주문 번호는 meta/counter 문서를 트랜잭션으로 1씩 올려서 붙인다
    // n: 주문 번호(계속 올라감) / valid: 취소 안 된 주문 수 (취소되면 1 내려감) / awarded: 이미 할인 준 순번
    // seq(=valid)가 50의 배수면 5,000원 할인. 쿠폰은 같은 트랜잭션에서 '사용함'으로 바꾼다
    async placeOrder(order, { coupon = '' } = {}) {
      const counterRef = F.doc(fs, 'meta', 'counter');
      const orderRef = F.doc(F.collection(fs, 'orders'));
      const couponRef = coupon ? F.doc(fs, 'coupons', coupon) : null;
      return F.runTransaction(fs, async tx => {
        const c = await tx.get(counterRef);
        const cd = c.exists() ? c.data() : {};
        const subtotal = Number(order.total) || 0;
        let couponDiscount = 0, couponName = '';
        if (couponRef) {
          const cs = await tx.get(couponRef);
          const cp = cs.exists() ? cs.data() : null;
          if (!cp || cp.used) throw new Error('이 쿠폰은 쓸 수 없어요. 쿠폰함을 다시 확인해 주세요.');
          if (subtotal < (cp.minTotal || 0)) throw new Error(`쿠폰은 ${cp.minTotal}원 이상 주문할 때만 쓸 수 있어요.`);
          couponDiscount = cp.amount; couponName = cp.name || '';
        }
        const n = (cd.n || 0) + 1;
        const valid = (cd.valid || 0) + 1;
        const awarded = cd.awarded || [];
        const milestoneDiscount = milestoneFor(valid, awarded);
        const total = priceOrder(subtotal, couponDiscount, milestoneDiscount);
        tx.set(counterRef, { n, valid, awarded: milestoneDiscount ? [...awarded, valid] : awarded, last: orderRef.id });
        tx.set(orderRef, {
          ...order, number: n, seq: valid, subtotal, total, coupon, couponName, couponDiscount, milestoneDiscount,
          status: 'pending', paid: false, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(),
        });
        if (couponRef) tx.update(couponRef, { used: true, orderId: orderRef.id, usedAt: F.serverTimestamp() });
        return { id: orderRef.id, number: n, seq: valid, subtotal, total, couponDiscount, couponName, milestoneDiscount };
      });
    },
    // 내 주문은 email이 아니라 uid로 찾는다
    watchMyOrders(uid, cb) {
      return listOf(F.query(F.collection(fs, 'orders'), F.where('uid', '==', uid)), l => cb(sortNewest(l)));
    },
    watchAllOrders(cb, onErr) {
      return listOf(F.query(F.collection(fs, 'orders'), F.orderBy('createdAt', 'desc'), F.limit(1000)), cb, onErr);
    },
    async updateOrder(id, patch) { await F.updateDoc(F.doc(fs, 'orders', id), { ...patch, updatedAt: F.serverTimestamp() }); },
    // 주문자 취소: 3분 안, '접수됨'일 때만 (규칙에서도 막는다). 순번에서 빠지고 쿠폰은 돌려주지 않는다
    async cancelMyOrder(id) {
      const orderRef = F.doc(fs, 'orders', id);
      const counterRef = F.doc(fs, 'meta', 'counter');
      await F.runTransaction(fs, async tx => {
        const os = await tx.get(orderRef);
        const o = os.exists() ? fromSnap(os) : null;
        if (!o || o.status !== 'pending') throw new Error('이미 처리 중인 주문은 취소할 수 없어요.');
        if (!canBuyerCancel(o)) throw new Error('주문 후 3분이 지나서 취소할 수 없어요. 펀드 담당자에게 말해 주세요.');
        const cs = o.seq ? await tx.get(counterRef) : null;
        tx.update(orderRef, { status: 'cancelled', cancelledBy: 'buyer', updatedAt: F.serverTimestamp() });
        if (cs) tx.update(counterRef, { valid: Math.max(0, (cs.data().valid || 0) - 1), last: id });
      });
    },
    // 담당자 취소: 이유를 꼭 적는다. 순번에서 빠지고 쿠폰은 돌려준다. 주문자 화면에 이유와 함께 알림이 간다
    async cancelOrder(id, reason) {
      const why = String(reason || '').trim().slice(0, 200);
      if (!why) throw new Error('취소 이유를 적어 주세요.');
      const orderRef = F.doc(fs, 'orders', id);
      const counterRef = F.doc(fs, 'meta', 'counter');
      await F.runTransaction(fs, async tx => {
        const os = await tx.get(orderRef);
        const o = os.exists() ? os.data() : null;
        if (!o || o.status === 'cancelled') throw new Error('이미 취소된 주문이에요.');
        const cs = o.seq ? await tx.get(counterRef) : null;
        tx.update(orderRef, { status: 'cancelled', cancelledBy: 'staff', cancelReason: why, updatedAt: F.serverTimestamp() });
        if (cs) tx.update(counterRef, { valid: Math.max(0, (cs.data().valid || 0) - 1), last: id });
        if (o.coupon) tx.update(F.doc(fs, 'coupons', o.coupon), { used: false, orderId: '', usedAt: null });
      });
    },
    // 쿠폰
    watchMyCoupons(email, cb, onErr) {
      return listOf(F.query(F.collection(fs, 'coupons'), F.where('email', '==', String(email || '').toLowerCase())), cb, onErr);
    },
    watchAllCoupons(cb, onErr) { return listOf(F.query(F.collection(fs, 'coupons'), F.limit(2000)), l => cb(l.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))), onErr); },
    // 선입금 받고 판 쿠폰만 (회계 장부에 들어간다)
    watchSoldCoupons(cb, onErr) { return listOf(F.query(F.collection(fs, 'coupons'), F.where('sold', '==', true), F.limit(2000)), cb, onErr); },
    // 개발자가 직접 주는 쿠폰: 여러 사람에게, 원하는 금액으로, 한 사람에게 여러 장도 (문서 id는 자동)
    // kind: 'paper'면 주인 없는 종이 쿠폰 (owners = [{ email: '', uid: '' }], count = 장수)
    async issueCoupons(owners, { name, amount, minTotal = 0, count = 1, kind = 'gift', sale = null }) {
      const docs = [];
      const extra = saleFields(sale);
      for (const { email, uid } of owners) for (let i = 0; i < count; i++) {
        docs.push({ kind, email: String(email || '').toLowerCase(), uid: uid || '', name, amount, minTotal, code: makeCouponCode(), used: false, orderId: '', createdAt: F.serverTimestamp(), ...extra });
      }
      for (let i = 0; i < docs.length; i += 450) {
        const b = F.writeBatch(fs);
        docs.slice(i, i + 450).forEach(d => b.set(F.doc(F.collection(fs, 'coupons')), d));
        await b.commit();
      }
      return docs.map(d => ({ ...d, createdAt: Date.now() }));
    },
    // 현장 구매: 담당자가 입력한 시리얼 코드로 쿠폰 찾기
    // unusedOnly: 키오스크는 안 쓴 쿠폰만 찾을 수 있다 (규칙이 그렇게 막는다)
    async findCouponByCode(code, { unusedOnly = false } = {}) {
      const q = unusedOnly
        ? F.query(F.collection(fs, 'coupons'), F.where('code', '==', code), F.where('used', '==', false), F.limit(1))
        : F.query(F.collection(fs, 'coupons'), F.where('code', '==', code), F.limit(2));
      const s = await F.getDocs(q);
      if (s.empty) return null;
      const d = s.docs[0];
      return { id: d.id, ...d.data() };
    },
    // 코드가 없는 예전 쿠폰에 코드 붙이기 (개발자 화면이 열릴 때)
    async addCouponCodes(ids) {
      for (let i = 0; i < ids.length; i += 450) {
        const b = F.writeBatch(fs);
        ids.slice(i, i + 450).forEach(id => b.update(F.doc(fs, 'coupons', id), { code: makeCouponCode() }));
        await b.commit();
      }
    },
    async setCouponUsed(id, used) { await F.updateDoc(F.doc(fs, 'coupons', id), used ? { used: true } : { used: false, orderId: '', usedAt: null }); },
    async deleteCoupon(id) { await F.deleteDoc(F.doc(fs, 'coupons', id)); },
    async deleteOrder(id) { await F.deleteDoc(F.doc(fs, 'orders', id)); },
    async resetOrders() {
      const s = await F.getDocs(F.collection(fs, 'orders'));
      for (let i = 0; i < s.docs.length; i += 450) {
        const b = F.writeBatch(fs);
        s.docs.slice(i, i + 450).forEach(d => b.delete(d.ref));
        await b.commit();
      }
      await F.setDoc(F.doc(fs, 'meta', 'counter'), { n: 0, valid: 0, awarded: [], last: '' });
      await F.setDoc(F.doc(fs, 'meta', 'settings'), { ready: [] }, { merge: true });
      return s.docs.length;
    },
     async resetUsers(mode) { const s = await F.getDocs(F.collection(fs, 'users')); const docs = s.docs.filter(d => !DEV_LIST.includes(String(d.data().email || '').toLowerCase())); for (let i = 0; i < docs.length; i += 450) { const b = F.writeBatch(fs); docs.slice(i, i + 450).forEach(d => mode === 'all' ? b.delete(d.ref) : b.update(d.ref, mode === 'info' ? { student: F.deleteField(), location: F.deleteField() } : { role: F.deleteField() })); await b.commit(); } if (mode !== 'info') await F.setDoc(F.doc(fs, 'meta', 'staff'), { emails: [] }); return docs.length; },
    async exportAll() {
      const out = {};
      for (const c of ['users', 'orders', 'menu', 'login_logs', 'meta', 'coupons']) {
        const s = await F.getDocs(F.collection(fs, c));
        out[c] = s.docs.map(fromSnap);
      }
      return out;
    },
  };
}

export const store = DEMO ? makeDemoStore() : await makeFirebaseStore();
