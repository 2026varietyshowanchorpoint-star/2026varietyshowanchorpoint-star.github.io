// 사진 댓글 + 매일 사진(패들렛). 펀드 앱과 같은 Firebase 프로젝트(js/config.js)를 쓴다.
//
// 댓글: photo_comments 컬렉션. 로그인 없이 누구나 읽고 쓸 수 있고, 지우는 건 펀드 담당자와 개발자만 (firestore.rules).
//   문서 모양: { page: 'grade-9' | 'daily', photoId: 'grade-9/사진파일이름' 또는 'daily/<사진 문서 id>', name: '' (익명이면 빈칸), text, createdAt }
//   사진 파일 이름을 바꾸면 그 사진에 달린 댓글은 안 보이게 된다 (photoId가 파일 이름이라서).
//
// 매일 사진: daily_photos 컬렉션. 보기는 누구나, 올리기는 학교 구글 계정(@his.sc.kr)으로 로그인한 사람만.
//   문서 모양: { uid, email, name, caption, image (사진 데이터), width, height, createdAt }
//   사진은 Firebase Storage(유료) 대신 문서 안에 그대로 넣는다. 문서 하나가 1MB를 못 넘어서,
//   올리기 전에 이 브라우저에서 크기를 줄인다. 작은 사진은 png 그대로, 큰 사진은 jpg로 줄여서 넣는다.
//   지우기는 올린 본인, 펀드 담당자, 개발자만. 개발자 화면 '매일 사진' 탭에서 누가 언제 올렸는지 본다.
import { firebaseConfig, PREVIEW, DEVELOPER_EMAILS } from '../js/config.js';

export const COMMENTS_ON = !!firebaseConfig && !PREVIEW;
export const DAILY_ON = COMMENTS_ON;

const SCHOOL = 'his.sc.kr';
const DEVS = (DEVELOPER_EMAILS || []).map(e => String(e).trim().toLowerCase());
const NOT_SCHOOL = `학교 계정(@${SCHOOL})으로만 사진을 올릴 수 있어요.`;
const LIMIT = 900000; // 사진 데이터 최대 길이 (문서 한도 1MB보다 조금 작게)

const V = '11.9.1';
let ready = null;
let F = null;
let A = null;
let db = null;
let auth = null;

function init() {
  if (!COMMENTS_ON) return Promise.reject(new Error('off'));
  if (!ready) {
    ready = (async () => {
      const base = `https://www.gstatic.com/firebasejs/${V}/`;
      const [{ initializeApp }, Fm, Am] = await Promise.all([
        import(base + 'firebase-app.js'),
        import(base + 'firebase-firestore.js'),
        import(base + 'firebase-auth.js'),
      ]);
      const app = initializeApp(firebaseConfig, 'about-comments');
      F = Fm;
      A = Am;
      db = F.getFirestore(app);
      auth = A.getAuth(app);
      auth.languageCode = 'ko';
      A.getRedirectResult(auth).catch(e => console.error('구글 로그인 실패', e));
    })();
  }
  return ready;
}

const millis = t => (t && t.toMillis ? t.toMillis() : 0);

// 한 페이지의 댓글을 실시간으로 받는다. cb(list) 는 바뀔 때마다 다시 불린다.
export async function watchPage(page, cb, onErr) {
  await init();
  const q = F.query(F.collection(db, 'photo_comments'), F.where('page', '==', page));
  return F.onSnapshot(q, snap => {
    const list = snap.docs.map(d => {
      const data = d.data({ serverTimestamps: 'estimate' });
      return { id: d.id, ...data, createdAt: millis(data.createdAt) };
    });
    list.sort((a, b) => a.createdAt - b.createdAt);
    cb(list);
  }, onErr);
}

export async function addComment({ page, photoId, name, text }) {
  await init();
  await F.addDoc(F.collection(db, 'photo_comments'), {
    page, photoId, name, text, createdAt: F.serverTimestamp(),
  });
}

// ---------- 매일 사진: 로그인 ----------

function canPost(email) {
  const e = String(email || '').trim().toLowerCase();
  return e.endsWith('@' + SCHOOL) || DEVS.includes(e);
}

function inAppBrowser() {
  const ua = navigator.userAgent || '';
  if (/KAKAOTALK/i.test(ua)) return '카카오톡';
  if (/Instagram/i.test(ua)) return '인스타그램';
  if (/NAVER\(inapp/i.test(ua)) return '네이버';
  if (/FBAN|FBAV/i.test(ua)) return '페이스북';
  return '';
}

// 로그인 상태가 바뀔 때마다 cb(user 또는 null). 학교 계정이 아니면 바로 로그아웃시킨다.
export async function watchUser(cb) {
  await init();
  return A.onAuthStateChanged(auth, async u => {
    if (u && !canPost(u.email)) {
      await A.signOut(auth);
      alert(NOT_SCHOOL);
      return;
    }
    cb(u);
  });
}

export async function signInSchool() {
  const inApp = inAppBrowser();
  if (inApp) throw new Error(`${inApp} 안에서는 구글 로그인이 안 돼요. 오른쪽 위 메뉴에서 "다른 브라우저로 열기"를 눌러 크롬이나 사파리에서 열어 주세요.`);
  await init();
  const p = new A.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account', hd: SCHOOL });
  try {
    const user = (await A.signInWithPopup(auth, p)).user;
    if (!canPost(user.email)) { await A.signOut(auth); throw new Error(NOT_SCHOOL); }
    return user;
  } catch (e) {
    // 팝업이 막히면 페이지 전체로 구글 로그인에 다녀온다
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      await A.signInWithRedirect(auth, p);
      return null;
    }
    if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) throw new Error('로그인 창이 닫혔어요.');
    throw e;
  }
}

export async function signOutSchool() {
  await init();
  await A.signOut(auth);
}

// ---------- 매일 사진: 보기, 올리기, 지우기 ----------

export async function watchDaily(cb, onErr) {
  await init();
  const q = F.query(F.collection(db, 'daily_photos'), F.orderBy('createdAt', 'desc'), F.limit(300));
  return F.onSnapshot(q, snap => {
    cb(snap.docs.map(d => {
      const data = d.data({ serverTimestamps: 'estimate' });
      return { id: d.id, ...data, createdAt: millis(data.createdAt) };
    }));
  }, onErr);
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이 사진은 열 수 없어요. png나 jpg 사진으로 올려 주세요.')); };
    img.src = url;
  });
}

// 긴 변을 줄여 가면서 png로 먼저 만들어 보고, 크면 jpg로 만든다
async function shrink(file) {
  if (file.type && !file.type.startsWith('image/')) throw new Error('사진 파일만 올릴 수 있어요.');
  const img = await loadImage(file);
  const W = img.naturalWidth, H = img.naturalHeight;
  let max = 1600;
  for (let round = 0; round < 6; round++) {
    const s = Math.min(1, max / Math.max(W, H));
    const w = Math.max(1, Math.round(W * s)), h = Math.max(1, Math.round(H * s));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#ffffff';
    cx.fillRect(0, 0, w, h);
    cx.drawImage(img, 0, 0, w, h);
    const png = cv.toDataURL('image/png');
    if (png.length <= LIMIT) return { image: png, width: w, height: h };
    for (const q of [0.85, 0.75, 0.65]) {
      const jpg = cv.toDataURL('image/jpeg', q);
      if (jpg.length <= LIMIT) return { image: jpg, width: w, height: h };
    }
    max = Math.round(max * 0.75);
  }
  throw new Error('사진이 너무 커서 올리지 못했어요.');
}

export async function addDailyPost({ file, name, caption }) {
  await init();
  const u = auth.currentUser;
  if (!u) throw new Error('먼저 학교 구글 계정으로 로그인해 주세요.');
  const { image, width, height } = await shrink(file);
  await F.addDoc(F.collection(db, 'daily_photos'), {
    uid: u.uid,
    email: String(u.email || '').toLowerCase(),
    name: String(name || '').slice(0, 30),
    caption: String(caption || '').slice(0, 200),
    image, width, height,
    createdAt: F.serverTimestamp(),
  });
}

export async function deleteMyPost(id) {
  await init();
  await F.deleteDoc(F.doc(db, 'daily_photos', id));
}
