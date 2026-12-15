// 개발자 화면: 로그인 기록, 사용자 권한, 그리고 펀드 화면의 모든 기능 + 강제 권한
// 들어올 수 있는 사람: config.js의 DEVELOPER_EMAILS에 있는 계정만
import { DEVELOPER_EMAILS, firebaseConfig } from './config.js';
import { store, DEMO, PREVIEW, setPage, isDeveloper, validEmail } from './store.js?v=4';
import { $, esc, timeText, toast, errText, beep, notify, askNotify } from './ui.js?v=5';
import {
  loginGate, deniedGate, mountOrders, mountMenu, mountSettings, mountAccounting, mountWalkup, renderStats, tabs, downloadCsv, download, today, setExportAllowed,
} from './panels.js?v=11';

setPage('dev');

// 댓글·매일 사진 알림 소리: 주문 알림(배달의민족 소리)과 헷갈리지 않게 짧은 기본 '띵' 소리를 낸다
let dingCtx;
function ding() {
  try {
    dingCtx = dingCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = dingCtx.createOscillator(), g = dingCtx.createGain();
    o.connect(g); g.connect(dingCtx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.2, dingCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, dingCtx.currentTime + 0.5);
    o.start(); o.stop(dingCtx.currentTime + 0.5);
  } catch (e) { /* 소리를 못 내는 브라우저는 그냥 넘어간다 */ }
}

const TYPE = { login: '로그인', signup: '회원가입', session: '재방문', logout: '로그아웃' };
const METHOD = { google: '구글', email: '이메일', demo: '데모' };
const PAGE = { order: '학생 주문', fund: '펀드', dev: '개발자' };
const ROLE = { '': '일반', fund: '펀드 담당', kiosk: '키오스크' };

const st = { logs: [], users: [], staff: [], coupons: [], comments: [], seenComments: null, newComments: 0, daily: [], seenDaily: null, newDaily: 0, ordersPanel: null };
let mounted = [];

if (DEMO) $('#banners').innerHTML = `<div class="banner warn">${PREVIEW ? '미리보기 모드예요. 로그인 없이 열리고, 기록은 이 브라우저 안에만 남아요.' : '데모 모드예요. 기록은 이 브라우저 안에만 남아요.'}</div>`;

tabs($('#nav'), {
  logs: $('#tab-logs'), comments: $('#tab-comments'), daily: $('#tab-daily'), coupons: $('#tab-coupons'), users: $('#tab-users'), orders: $('#tab-orders'), walkup: $('#tab-walkup'), menu: $('#tab-menu'),
  accounting: $('#tab-accounting'), stats: $('#tab-stats'), settings: $('#tab-settings'), system: $('#tab-system'),
}, name => {
  if (name === 'stats' && st.ordersPanel) renderStats($('#tab-stats'), st.ordersPanel.orders);
  if (name === 'comments') { st.newComments = 0; renderCommentBadge(); }
  if (name === 'daily') { st.newDaily = 0; renderDailyBadge(); }
  if (name === 'coupons') renderCoupons();
});

$('#outBtn').onclick = () => store.signOut().then(() => toast('로그아웃했어요.'));

store.onAuth(u => {
  mounted.forEach(m => m.unsub && m.unsub());
  mounted = []; st.ordersPanel = null; st.seenComments = null; st.newComments = 0; st.seenDaily = null; st.newDaily = 0;
  $('#outBtn').classList.toggle('hidden', !u || PREVIEW);
  $('#app').classList.add('hidden');
  $('#gate').classList.remove('hidden');
  $('#who').textContent = '';

  const demoButton = DEMO ? { label: '데모 개발자로 들어가기', onClick: () => store.demoDevLogin() } : null;
  if (PREVIEW && (!u || u.email !== 'demo.dev@example.com')) { $('#gate').innerHTML = ''; return store.demoDevLogin(); }
  if (!u) return loginGate($('#gate'), { title: '개발자 로그인', demoButton });
  if (!isDeveloper(u)) {
    return deniedGate($('#gate'), u, { message: '개발자 계정이 아니에요. js/config.js의 DEVELOPER_EMAILS에 등록된 계정만 들어올 수 있어요.', demoButton });
  }

  $('#gate').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#who').innerHTML = `<span class="role-tag dev">개발자</span>${esc(u.email)}`;
  $('#devList').innerHTML = DEVELOPER_EMAILS.map(e => `<li>${esc(e)}</li>`).join('');
  $('#demoCard').classList.toggle('hidden', !DEMO);

  setExportAllowed(true);   // 이 페이지는 개발자만 들어온다
  st.ordersPanel = mountOrders($('#tab-orders'), {
    dev: true,
    onOrders: list => { if (!$('#tab-stats').classList.contains('hidden')) renderStats($('#tab-stats'), list); },
  });
  mounted.push(
    st.ordersPanel,
    mountWalkup($('#tab-walkup')),
    mountMenu($('#tab-menu')),
    mountAccounting($('#tab-accounting')),
    mountSettings($('#tab-settings')),
    { unsub: store.watchLoginLogs(l => { st.logs = l; renderLogs(); }, e => toast('기록을 불러오지 못했어요: ' + errText(e), 'error')) },
    { unsub: store.watchUsers(l => { st.users = l; renderUsers(); }) },
    { unsub: store.watchStaff(l => { st.staff = l; renderStaff(); renderUsers(); }) },
    { unsub: store.watchComments(onComments, e => toast('댓글을 불러오지 못했어요: ' + errText(e), 'error')) },
    { unsub: store.watchAllCoupons(onCoupons, e => toast('쿠폰을 불러오지 못했어요: ' + errText(e), 'error')) },
    { unsub: store.watchDaily(onDaily, e => toast('매일 사진을 불러오지 못했어요: ' + errText(e), 'error')) },
  );
  askNotify();
});

/* ---------- 쿠폰 ---------- */

// 시리얼 코드가 없는 예전 쿠폰은 개발자 화면이 열릴 때 코드를 붙여 준다 (현장에서 쓰려면 코드가 있어야 한다)
let fillingCodes = false;
function onCoupons(l) {
  st.coupons = l;
  renderCoupons();
  const missing = l.filter(c => !c.code).map(c => c.id);
  if (missing.length && !fillingCodes) {
    fillingCodes = true;
    store.addCouponCodes(missing).catch(err => toast('쿠폰 코드를 붙이지 못했어요: ' + errText(err), 'error')).finally(() => { fillingCodes = false; });
  }
}
const cpnOwner = c => (c.kind === 'paper' ? '<span class="badge badge-blue">종이 쿠폰</span>' : esc(c.email))
  + (c.sold ? `<br><span class="badge badge-green">판매</span> <span class="muted">${esc(c.saleBuyer || '')} · ${c.salePayment === 'transfer' ? '계좌' : '현금'} ${esc(Number(c.salePrice || 0).toLocaleString())}원</span>` : '');

function renderCoupons() {
  const list = st.coupons || [];
  const used = list.filter(c => c.used).length;
  $('#cpnStats').innerHTML = `
    <div class="stat"><span>나간 쿠폰</span><strong>${list.length}</strong></div>
    <div class="stat"><span>사용함</span><strong>${used}</strong></div>
    <div class="stat"><span>안 씀</span><strong>${list.length - used}</strong></div>
    <div class="stat"><span>할인한 금액</span><strong>${list.filter(c => c.used).reduce((s, c) => s + (Number(c.amount) || 0), 0).toLocaleString()}원</strong></div>
    <div class="stat"><span>쿠폰 판매로 받은 돈</span><strong>${list.filter(c => c.sold).reduce((s, c) => s + (Number(c.salePrice) || 0), 0).toLocaleString()}원</strong></div>`;
  const q = $('#cpnSearch').value.trim().toLowerCase();
  const qc = q.replace(/[^a-z0-9]/g, '');
  const rows = list.filter(c => !q || String(c.email || '').includes(q) || (qc && String(c.code || '').toLowerCase().replace(/-/g, '').includes(qc)) || (q.includes('종이') && c.kind === 'paper')
    || (q.includes('판매') && c.sold) || (c.sold && String(c.saleBuyer || '').toLowerCase().includes(q)));
  const orders = st.ordersPanel ? st.ordersPanel.orders || [] : [];
  $('#cpnRows').innerHTML = rows.length ? rows.map(c => {
    const o = orders.find(x => x.id === c.orderId);
    return `<tr>
      <td class="nowrap">${esc(timeText(c.createdAt))}</td>
      <td>${cpnOwner(c)}</td>
      <td class="nowrap"><code class="cpn-code">${esc(c.code || '만드는 중')}</code></td>
      <td>${esc(c.name)} <span class="muted">-${esc(Number(c.amount).toLocaleString())}원</span></td>
      <td class="nowrap">${c.minTotal ? `${esc(Number(c.minTotal).toLocaleString())}원 이상` : '<span class="muted">조건 없음</span>'}</td>
      <td>${c.used ? '<span class="badge badge-green">사용함</span>' : '<span class="badge">안 씀</span>'}</td>
      <td>${c.used ? (o ? `#${esc(o.number)} ${esc(o.student)}` : esc(c.orderId || '')) : ''}</td>
      <td class="nowrap">
        <button class="btn ghost small" data-cpn-toggle="${esc(c.id)}" data-used="${c.used ? 1 : 0}">${c.used ? '안 쓴 걸로' : '쓴 걸로'}</button>
        <button class="btn ghost small danger" data-cpn-del="${esc(c.id)}">삭제</button>
      </td>
    </tr>`;
  }).join('') : '<tr><td colspan="8" class="muted">쿠폰이 없어요.</td></tr>';
}
$('#cpnSearch').addEventListener('input', renderCoupons);
$('#cpnForm').onsubmit = async ev => {
  ev.preventDefault();
  const emails = [...new Set($('#cpnEmails').value.split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(Boolean))];
  const amount = Math.round(Number($('#cpnAmount').value));
  const minTotal = Math.max(0, Math.round(Number($('#cpnMin').value) || 0));
  const count = Math.round(Number($('#cpnCount').value));
  const name = $('#cpnName').value.trim() || '특별 할인 쿠폰';
  if (!emails.length) return toast('받는 사람 이메일을 적어 주세요.', 'error');
  const bad = emails.filter(e => !validEmail(e));
  if (bad.length) return toast(`이메일 형식이 맞지 않아요: ${bad.join(', ')}`, 'error');
  if (!(amount >= 100 && amount <= 100000)) return toast('할인 금액은 100원에서 100,000원 사이로 적어 주세요.', 'error');
  if (!(count >= 1 && count <= 20)) return toast('한 사람당 장수는 1~20장으로 적어 주세요.', 'error');
  // 쿠폰은 지금 계정(uid)에 붙는다. 한 번도 로그인 안 한 이메일은 계정이 없어서 줄 수 없다
  const byEmail = Object.fromEntries((st.users || []).map(u => [String(u.email || '').toLowerCase(), u]));
  const owners = emails.filter(e => byEmail[e]).map(e => ({ email: e, uid: byEmail[e].uid || byEmail[e].id }));
  const missing = emails.filter(e => !byEmail[e]);
  const notSchool = owners.filter(o => !o.email.endsWith('@his.sc.kr')).map(o => o.email);
  if (!owners.length) return toast(`로그인한 적 있는 계정이 없어요: ${missing.join(', ')}`, 'error');
  const lines = [
    `${owners.length}명에게 "${name}" ${amount.toLocaleString()}원 할인 쿠폰을 ${count}장씩 (모두 ${owners.length * count}장) 줄까요?`,
    minTotal ? `${minTotal.toLocaleString()}원 이상 주문할 때만 쓸 수 있어요.` : '주문 금액 조건 없이 쓸 수 있어요.',
    missing.length ? `\n로그인한 적 없어서 빠지는 사람: ${missing.join(', ')}` : '',
    notSchool.length ? `\n학교 메일이 아니라 펀드 주문에 못 쓰는 사람: ${notSchool.join(', ')}` : '',
  ];
  if (!confirm(lines.filter(Boolean).join('\n'))) return;
  try {
    const n = await store.issueCoupons(owners, { name, amount, minTotal, count });
    $('#cpnEmails').value = '';
    toast(`쿠폰 ${n}장을 줬어요.${missing.length ? ` (${missing.length}명은 로그인 기록이 없어 뺐어요)` : ''}`, 'good');
  } catch (err) { toast(errText(err), 'error'); }
};
// 쿠폰 판매: 돈을 먼저 받고 쿠폰을 발행한다. 받은 돈은 회계 장부의 '쿠폰 판매'로 들어간다
function saleNumbers() {
  const amount = Math.round(Number($('#saleAmount').value));
  const priceRaw = $('#salePrice').value.trim();
  const price = priceRaw === '' ? amount : Math.round(Number(priceRaw));
  const count = Math.round(Number($('#saleCount').value));
  const emails = [...new Set($('#saleEmails').value.split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(Boolean))];
  return { amount, price, count, emails, people: Math.max(1, emails.length) };
}
function syncSaleTotal() {
  const { price, count, people } = saleNumbers();
  const n = (count > 0 ? count : 0) * people;
  $('#saleTotal').textContent = n && price >= 0 ? `쿠폰 ${n}장, 받을 돈 합계 ${(price * n).toLocaleString()}원` : '';
}
['saleAmount', 'salePrice', 'saleCount', 'saleEmails'].forEach(id => $('#' + id).addEventListener('input', syncSaleTotal));
syncSaleTotal();
$('#saleForm').onsubmit = async ev => {
  ev.preventDefault();
  const { amount, price, count, emails } = saleNumbers();
  const buyer = $('#saleBuyer').value.trim();
  const payment = $('#salePay').value;
  const name = $('#saleName').value.trim() || '선불 쿠폰';
  if (!buyer) return toast('돈 낸 사람을 적어 주세요.', 'error');
  if (!(amount >= 100 && amount <= 100000)) return toast('쿠폰 금액은 100원에서 100,000원 사이로 적어 주세요.', 'error');
  if (!(price >= 0 && price <= 100000)) return toast('받은 돈은 0원에서 100,000원 사이로 적어 주세요.', 'error');
  if (!(count >= 1 && count <= 50)) return toast('장수는 1~50장으로 적어 주세요.', 'error');
  let owners = [{ email: '', uid: '' }], kind = 'paper';
  if (emails.length) {
    const bad = emails.filter(e => !validEmail(e));
    if (bad.length) return toast(`이메일 형식이 맞지 않아요: ${bad.join(', ')}`, 'error');
    const byEmail = Object.fromEntries((st.users || []).map(u => [String(u.email || '').toLowerCase(), u]));
    const missing = emails.filter(e => !byEmail[e]);
    if (missing.length) return toast(`로그인한 적 없는 계정이라 쿠폰함에 넣을 수 없어요: ${missing.join(', ')}. 이메일을 비우면 종이 쿠폰으로 만들 수 있어요.`, 'error');
    owners = emails.map(e => ({ email: e, uid: byEmail[e].uid || byEmail[e].id }));
    kind = 'gift';
  }
  const n = owners.length * count;
  const lines = [
    `${buyer}에게 ${payment === 'transfer' ? '계좌이체' : '현금'}로 ${(price * n).toLocaleString()}원을 받았나요?`,
    `"${name}" ${amount.toLocaleString()}원 쿠폰 ${n}장을 ${kind === 'paper' ? '종이 쿠폰으로' : emails.join(', ') + ' 쿠폰함에'} 발행해요.`,
    '받은 돈은 회계 장부에 쿠폰 판매로 들어가요.',
  ];
  if (!confirm(lines.join('\n'))) return;
  try {
    const made = await store.issueCoupons(owners, { name, amount, minTotal: 0, count, kind, sale: { price, payment, buyer } });
    ['saleBuyer', 'saleEmails', 'salePrice'].forEach(id => { $('#' + id).value = ''; });
    syncSaleTotal();
    toast(`${buyer}: 쿠폰 ${made.length}장을 발행했어요. 장부에 ${(price * made.length).toLocaleString()}원을 넣었어요.`, 'good');
    if (kind === 'paper' && confirm('방금 만든 종이 쿠폰을 인쇄할까요?')) printCoupons(made);
  } catch (err) { toast(errText(err), 'error'); }
};
$('#cpnRows').addEventListener('click', async e => {
  const t = e.target.closest('[data-cpn-toggle]');
  const d = e.target.closest('[data-cpn-del]');
  try {
    if (t) {
      const toUsed = t.dataset.used !== '1';
      if (!confirm(toUsed ? '이 쿠폰을 쓴 걸로 바꿀까요?' : '이 쿠폰을 안 쓴 걸로 되돌릴까요? 주인이 다시 쓸 수 있게 돼요.')) return;
      await store.setCouponUsed(t.dataset.cpnToggle, toUsed); toast('바꿨어요.');
    } else if (d) {
      const c = st.coupons.find(x => x.id === d.dataset.cpnDel);
      const soldNote = c && c.sold ? `\n판매한 쿠폰이라 지우면 회계 장부에서도 ${Number(c.salePrice || 0).toLocaleString()}원이 빠져요. 환불해 줄 때만 지우세요.` : '';
      if (!confirm((c && c.kind === 'paper' ? `종이 쿠폰 ${c.code}를 지울까요? 지우면 그 코드는 현장에서 못 써요.` : '이 쿠폰을 지울까요? 지우면 그 이메일로 다시 받을 수 있게 돼요.') + soldNote)) return;
      await store.deleteCoupon(d.dataset.cpnDel); toast('지웠어요.');
    }
  } catch (err) { toast(errText(err), 'error'); }
});

/* ---------- 댓글 (벌티 웹사이트 사진 댓글) ---------- */

function commentPage(page) {
  if (page === 'daily') return '매일 사진';
  const g = String(page || '').match(/^grade-(\d+)$/);
  return g ? `${g[1]}학년` : (page || '');
}
function commentLink(page) {
  if (page === 'daily') return 'about/daily.html';
  const g = String(page || '').match(/^grade-(\d+)$/);
  return g ? `about/${g[1]}.html` : 'about/';
}
function commentPhoto(photoId) {
  const post = st.daily.find(d => 'daily/' + d.id === photoId);
  if (post) return `<img class="cmt-thumb" src="${esc(post.image)}" alt="" loading="lazy">`;
  const file = String(photoId || '').split('/').slice(1).join('/');
  if (!file) return '';
  const url = /^(https?:)?\/\//.test(file) || file.startsWith('/') ? file : file.startsWith('../') ? `about/${file}` : `about/img/${file}`;
  return `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="cmt-thumb" src="${esc(url)}" alt="" loading="lazy"></a>`;
}
function renderCommentBadge() {
  const b = $('#cmtNew');
  b.textContent = st.newComments;
  b.classList.toggle('hidden', !st.newComments);
}
function onComments(list) {
  st.comments = list;
  const ids = new Set(list.map(c => c.id));
  if (st.seenComments) {
    const added = list.filter(c => !st.seenComments.has(c.id));
    if (added.length) {
      if ($('#tab-comments').classList.contains('hidden')) st.newComments += added.length;
      const first = added[0];
      const line = `${first.name || '익명'} (${commentPage(first.page)}): ${String(first.text || '').slice(0, 60)}`;
      toast(added.length > 1 ? `새 댓글 ${added.length}개. ${line}` : `새 댓글. ${line}`);
      if ($('#cmtNotify').checked) { ding(); notify('벌티 웹사이트 새 댓글', line); }
    }
  }
  st.seenComments = ids;
  renderCommentBadge();
  const pages = [...new Set(list.map(c => c.page).filter(Boolean))].sort();
  const sel = $('#cmtPage'); const cur = sel.value;
  sel.innerHTML = '<option value="">모든 페이지</option>' + pages.map(p => `<option value="${esc(p)}">${esc(commentPage(p))}</option>`).join('');
  sel.value = pages.includes(cur) ? cur : '';
  renderComments();
}
function renderComments() {
  const q = $('#cmtSearch').value.trim().toLowerCase();
  const p = $('#cmtPage').value;
  const list = st.comments.filter(c => (!p || c.page === p) && (!q || [c.name, c.text].join(' ').toLowerCase().includes(q)));
  $('#cmtRows').innerHTML = list.length ? list.map(c => `
    <tr>
      <td class="nowrap">${esc(timeText(c.createdAt))}</td>
      <td class="nowrap"><a href="${esc(commentLink(c.page))}" target="_blank" rel="noopener">${esc(commentPage(c.page))}</a></td>
      <td>${commentPhoto(c.photoId)}</td>
      <td class="nowrap">${c.name ? esc(c.name) : '<span class="muted">익명</span>'}</td>
      <td class="cmt-text">${esc(c.text || '')}</td>
      <td><button class="btn ghost small danger" data-del-comment="${esc(c.id)}">삭제</button></td>
    </tr>`).join('') : '<tr><td colspan="6" class="muted">댓글이 없어요.</td></tr>';
  $('#cmtCount').textContent = `전체 ${st.comments.length}개${list.length !== st.comments.length ? `, 보이는 것 ${list.length}개` : ''}`;
}
$('#cmtSearch').addEventListener('input', renderComments);
$('#cmtPage').addEventListener('change', renderComments);
$('#cmtRows').addEventListener('click', async e => {
  const id = e.target.closest('[data-del-comment]')?.dataset.delComment;
  if (!id) return;
  const c = st.comments.find(x => x.id === id);
  if (!confirm(`이 댓글을 지울까요? 되돌릴 수 없어요.\n\n${c ? `${c.name || '익명'}: ${c.text}` : ''}`)) return;
  try { await store.deleteComment(id); toast('댓글을 지웠어요.'); } catch (err) { toast(errText(err), 'error'); }
});

/* ---------- 매일 사진 (학생이 about/daily.html에 올린 사진) ---------- */

function renderDailyBadge() {
  const b = $('#dailyNew');
  b.textContent = st.newDaily;
  b.classList.toggle('hidden', !st.newDaily);
}
function onDaily(list) {
  st.daily = list;
  const ids = new Set(list.map(d => d.id));
  if (st.seenDaily) {
    const added = list.filter(d => !st.seenDaily.has(d.id));
    if (added.length) {
      if ($('#tab-daily').classList.contains('hidden')) st.newDaily += added.length;
      const first = added[0];
      const line = `${first.name || first.email} (${first.email}): ${String(first.caption || '설명 없음').slice(0, 60)}`;
      toast(added.length > 1 ? `새 사진 ${added.length}장. ${line}` : `새 사진. ${line}`);
      if ($('#dailyNotify').checked) { ding(); notify('매일 사진에 새 사진', line); }
    }
  }
  st.seenDaily = ids;
  renderDailyBadge();
  renderDaily();
  renderComments(); // 댓글 표의 사진 칸도 다시 그린다
}
function renderDaily() {
  const q = $('#dailySearch').value.trim().toLowerCase();
  const list = st.daily.filter(d => !q || [d.name, d.email, d.caption].join(' ').toLowerCase().includes(q));
  $('#dailyRows').innerHTML = list.length ? list.map(d => `
    <tr>
      <td class="nowrap">${esc(timeText(d.createdAt))}</td>
      <td><a href="#" data-open-daily="${esc(d.id)}" title="크게 보기"><img class="cmt-thumb" src="${esc(d.image)}" alt="" loading="lazy"></a></td>
      <td class="nowrap">${esc(d.name || '')}</td>
      <td class="nowrap">${esc(d.email || '')}</td>
      <td class="cmt-text">${d.caption ? esc(d.caption) : '<span class="muted">없음</span>'}</td>
      <td><button class="btn ghost small danger" data-del-daily="${esc(d.id)}">삭제</button></td>
    </tr>`).join('') : '<tr><td colspan="6" class="muted">올라온 사진이 없어요.</td></tr>';
  $('#dailyCount').textContent = `전체 ${st.daily.length}장${list.length !== st.daily.length ? `, 보이는 것 ${list.length}장` : ''}`;
}
$('#dailySearch').addEventListener('input', renderDaily);
$('#dailyRows').addEventListener('click', async e => {
  const open = e.target.closest('[data-open-daily]');
  if (open) {
    e.preventDefault();
    const d = st.daily.find(x => x.id === open.dataset.openDaily);
    const w = d && window.open('', '_blank');
    if (w) w.document.write(`<title>${esc(d.name || '사진')}</title><body style="margin:0;background:#111;display:flex;justify-content:center"><img src="${esc(d.image)}" style="max-width:100%;max-height:100vh"></body>`);
    return;
  }
  const id = e.target.closest('[data-del-daily]')?.dataset.delDaily;
  if (!id) return;
  const d = st.daily.find(x => x.id === id);
  if (!confirm(`이 사진을 지울까요? 사진에 달린 댓글도 같이 지워지고, 되돌릴 수 없어요.\n\n올린 사람: ${d ? `${d.name} (${d.email})` : ''}`)) return;
  try { await store.deleteDaily(id); toast('사진을 지웠어요.'); } catch (err) { toast(errText(err), 'error'); }
});

/* ---------- 로그인 기록 ---------- */

function filteredLogs() {
  const q = $('#logSearch').value.trim().toLowerCase();
  const t = $('#logType').value, p = $('#logPage').value;
  return st.logs.filter(l =>
    (!q || `${l.email} ${l.name}`.toLowerCase().includes(q)) && (!t || l.type === t) && (!p || l.page === p));
}

function renderLogs() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const todays = st.logs.filter(l => l.createdAt >= start.getTime() && l.type !== 'logout');
  const uniq = arr => new Set(arr.map(l => l.email || l.uid)).size;
  $('#logStats').innerHTML = `
    <div class="stat"><span>전체 기록</span><strong>${st.logs.length}건</strong></div>
    <div class="stat"><span>오늘 접속</span><strong>${todays.length}회</strong></div>
    <div class="stat"><span>오늘 접속한 사람</span><strong>${uniq(todays)}명</strong></div>
    <div class="stat"><span>지금까지 접속한 사람</span><strong>${uniq(st.logs)}명</strong></div>`;

  const list = filteredLogs();
  $('#logRows').innerHTML = list.slice(0, 500).map(l => `
    <tr class="log-${esc(l.type)}">
      <td>${timeText(l.createdAt)}</td>
      <td><a href="#" data-email="${esc(l.email)}">${esc(l.email || '(없음)')}</a></td>
      <td>${esc(l.name)}</td>
      <td>${esc(TYPE[l.type] || l.type)}</td>
      <td>${esc(METHOD[l.method] || l.method || '')}</td>
      <td>${esc(PAGE[l.page] || l.page)}</td>
      <td title="${esc(l.userAgent || '')}">${esc(l.device || '')}</td>
    </tr>`).join('') || '<tr><td colspan="7">기록이 없어요.</td></tr>';
  $('#logCount').textContent = list.length > 500 ? `${list.length}건 중 최근 500건만 보여요. 전부 보려면 CSV로 받으세요.` : `${list.length}건`;
}

['logSearch', 'logType', 'logPage'].forEach(id => $('#' + id).addEventListener('input', renderLogs));
$('#logRows').addEventListener('click', e => {
  const a = e.target.closest('[data-email]');
  if (!a) return;
  e.preventDefault();
  $('#logSearch').value = a.dataset.email;
  renderLogs();
});
$('#logCsv').onclick = () => downloadCsv(`로그인기록_${today()}.csv`,
  ['시간', '이메일', '이름', '종류', '방법', '화면', '기기', 'uid', '브라우저 정보'],
  filteredLogs().map(l => [new Date(l.createdAt).toLocaleString('ko-KR'), l.email, l.name, TYPE[l.type] || l.type,
    METHOD[l.method] || l.method, PAGE[l.page] || l.page, l.device, l.uid, l.userAgent]));
$('#logClear').onclick = async () => {
  if (!confirm('로그인 기록을 전부 지울까요? 되돌릴 수 없어요. 필요하면 먼저 CSV로 받아 두세요.')) return;
  try { await store.clearLoginLogs(); toast('기록을 지웠어요.'); } catch (e) { toast(errText(e), 'error'); }
};

/* ---------- 사용자·권한 ---------- */

function renderUsers() {
  const q = $('#userSearch').value.trim().toLowerCase();
  const list = st.users.filter(u => !q || [u.email, u.name, u.student].join(' ').toLowerCase().includes(q));
  $('#userRows').innerHTML = list.map(u => {
    const dev = isDeveloper(u);
    return `
    <tr data-uid="${esc(u.uid)}">
      <td>${esc(u.email || '(없음)')}</td>
      <td>${esc([u.name, u.student].filter(Boolean).join(' / '))}</td>
      <td>${dev ? '<span class="badge badge-purple">개발자 (고정)</span>' : `${st.staff.includes((u.email || '').toLowerCase()) ? '<span class="badge badge-green">펀드 (이메일 등록)</span> ' : ''}
        <select data-role>
          ${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${(u.role || '') === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select>`}</td>
      <td>${u.emailVerified === false ? '<span class="badge badge-red">미인증</span>' : '<span class="badge badge-green">인증됨</span>'}</td>
      <td>${timeText(u.lastLoginAt)}</td>
      <td>${u.loginCount || 0}</td>
      <td class="nowrap">
        <button class="btn ghost small" data-logs="${esc(u.email || '')}">기록 보기</button>
        ${u.email ? `<button class="btn ghost small" data-reset="${esc(u.email)}">재설정 메일</button>` : ''}
      </td>
    </tr>`;
  }).join('') || '<tr><td colspan="7">사용자가 없어요.</td></tr>';
}
$('#userSearch').addEventListener('input', renderUsers);
$('#userRows').addEventListener('change', async e => {
  if (!('role' in e.target.dataset)) return;
  const uid = e.target.closest('tr').dataset.uid;
  try { await store.setRole(uid, e.target.value); toast('권한을 바꿨어요.'); } catch (err) { toast(errText(err), 'error'); }
});
$('#userRows').addEventListener('click', async e => {
  const reset = e.target.closest('[data-reset]');
  if (reset) {
    const email = reset.dataset.reset;
    if (!confirm(`${email} 으로 비밀번호 재설정 메일을 보낼까요?\n받은 사람이 직접 새 비밀번호를 정하게 돼요.`)) return;
    try { await store.sendPasswordReset(email); toast(DEMO ? '데모라 실제로는 안 가요.' : '재설정 메일을 보냈어요.', 'good'); }
    catch (err) { toast(errText(err), 'error'); }
    return;
  }
  const b = e.target.closest('[data-logs]');
  if (!b) return;
  $('#logSearch').value = b.dataset.logs;
  $('.tab[data-tab=logs]').click();
  renderLogs();
});

/* ---------- 펀드 담당자 이메일 ---------- */

function renderStaff() {
  $('#staffList').innerHTML = st.staff.length
    ? st.staff.map(e => `<li><span>${esc(e)}</span><button class="btn ghost small danger" data-unstaff="${esc(e)}">빼기</button></li>`).join('')
    : '<li class="muted">아직 등록된 담당자가 없어요.</li>';
}
$('#staffForm').onsubmit = async ev => {
  ev.preventDefault();
  const email = $('#staffEmail').value.trim().toLowerCase();
  if (!validEmail(email)) return toast('이메일 형식이 맞지 않아요.', 'error');
  if (st.staff.includes(email)) return toast('이미 등록된 이메일이에요.');
  try { await store.setStaff([...st.staff, email]); $('#staffEmail').value = ''; toast('펀드 담당자로 등록했어요.', 'good'); }
  catch (e) { toast(errText(e), 'error'); }
};
$('#staffList').addEventListener('click', async e => {
  const email = e.target.closest('[data-unstaff]')?.dataset.unstaff;
  if (!email || !confirm(`${email} 의 펀드 권한을 뺄까요?`)) return;
  try { await store.setStaff(st.staff.filter(x => x !== email)); toast('뺐어요.'); } catch (err) { toast(errText(err), 'error'); }
});

/* ---------- 시스템 ---------- */

$('#backupBtn').onclick = async () => {
  try {
    const data = await store.exportAll();
    download(`펀드백업_${today()}.json`, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  } catch (e) { toast(errText(e), 'error'); }
};
$('#resetOrdersBtn').onclick = async () => {
  const typed = prompt('주문을 전부 지우고 번호를 #1부터 다시 시작해요. 되돌릴 수 없어요.\n계속하려면 "정리"라고 입력하세요.');
  if (typed === null) return;
  if (typed.trim() !== '정리') return toast('"정리"라고 입력해야 진행돼요.', 'error');
  try { const n = await store.resetOrders(); toast(`주문${typeof n === 'number' ? ` ${n}건` : ''}을 지우고 번호를 초기화했어요.`, 'good'); }
  catch (e) { toast(errText(e), 'error'); }
};
document.getElementById('resetOrdersBtn').closest('.card').insertAdjacentHTML('afterend', '<div class="card"><h3>사용자 리셋</h3><p class="muted">개발자 계정(' + DEVELOPER_EMAILS.join(', ') + ')은 고정이라 어떤 리셋에도 빠져요. 사용자 전체 리셋은 사이트의 사용자 정보를 지우고, 구글/이메일 로그인 계정 목록은 아래 Firebase 링크에서 전체 선택 후 삭제하면 같이 지워져요 (개발자 계정은 체크 해제). 되돌릴 수 없으니 필요하면 먼저 백업을 받아 두세요.</p><div style="display:flex;flex-wrap:wrap;gap:8px"><button class="btn danger" data-reset-users="info">사용자 정보 리셋</button><button class="btn danger" data-reset-users="roles">권한 리셋</button><button class="btn danger" data-reset-users="all">사용자 전체 리셋</button><a class="btn" id="authConsoleLink" target="_blank" rel="noopener" href="https://console.firebase.google.com/project/' + (firebaseConfig && firebaseConfig.projectId) + '/authentication/users">Firebase 로그인 계정 지우기</a></div><p class="muted" style="margin-top:8px">Firebase 페이지는 이 프로젝트를 만든 개발자 구글 계정으로 로그인돼 있어야 열려요.</p></div>'); const RESET_USERS = { info: ['모든 사용자의 학년 반 이름과 받는 위치를 지워요.', '정보를'], roles: ['펀드 권한과 이메일로 등록한 펀드 담당자를 전부 빼요.', '권한을'], all: ['사용자 목록을 전부 지워요. 정보와 권한도 같이 사라져요.', '사용자를'] }; document.querySelectorAll('[data-reset-users]').forEach(b => { b.onclick = async () => { const mode = b.dataset.resetUsers; const typed = prompt(RESET_USERS[mode][0] + ' 개발자 계정은 빠져요. 되돌릴 수 없어요.\n계속하려면 "정리"라고 입력하세요.'); if (typed === null) return; if (typed.trim() !== '정리') return toast('"정리"라고 입력해야 진행돼요.', 'error'); try { const n = await store.resetUsers(mode); toast(mode === 'all' ? `${n}명을 지웠어요. 로그인 계정은 'Firebase 로그인 계정 지우기'에서 지워 주세요.` : `${n}명의 ${RESET_USERS[mode][1]} 리셋했어요.`, 'good'); if (mode === 'all') document.getElementById('authConsoleLink').focus(); } catch (e) { toast(errText(e), 'error'); } }; });
$('#resetBtn').onclick = async () => {
  if (!confirm('데모 데이터를 전부 지울까요?')) return;
  await store.resetDemo();
  toast('초기화했어요.');
};

// 종이 쿠폰: 계정 없이 코드만 있는 쿠폰. 만들고 바로 인쇄할 수 있다 (현장 구매에서만 쓴다)
$('#paperForm').onsubmit = async ev => {
  ev.preventDefault();
  const amount = Math.round(Number($('#paperAmount').value));
  const minTotal = Math.max(0, Math.round(Number($('#paperMin').value) || 0));
  const count = Math.round(Number($('#paperCount').value));
  const name = $('#paperName').value.trim() || '펀드 할인 쿠폰';
  if (!(amount >= 100 && amount <= 100000)) return toast('할인 금액은 100원에서 100,000원 사이로 적어 주세요.', 'error');
  if (!(count >= 1 && count <= 200)) return toast('장수는 1~200장으로 적어 주세요.', 'error');
  if (!confirm(`"${name}" ${amount.toLocaleString()}원 할인 종이 쿠폰을 ${count}장 만들까요?\n${minTotal ? `${minTotal.toLocaleString()}원 이상 주문할 때만 쓸 수 있어요.` : '주문 금액 조건 없이 쓸 수 있어요.'}\n현장 구매에서 담당자가 코드를 입력해야 쓸 수 있어요.`)) return;
  try {
    const made = await store.issueCoupons([{ email: '', uid: '' }], { name, amount, minTotal, count, kind: 'paper' });
    toast(`종이 쿠폰 ${made.length}장을 만들었어요.`, 'good');
    if (confirm('방금 만든 쿠폰을 인쇄할까요?')) printCoupons(made);
  } catch (err) { toast(errText(err), 'error'); }
};
$('#paperPrint').onclick = () => {
  const list = (st.coupons || []).filter(c => c.kind === 'paper' && !c.used && c.code);
  if (!list.length) return toast('인쇄할 안 쓴 종이 쿠폰이 없어요.', 'error');
  printCoupons(list);
};
function printCoupons(list) {
  const w = window.open('', '_blank');
  if (!w) return toast('팝업이 막혔어요. 이 사이트의 팝업을 허용해 주세요.', 'error');
  const card = c => `
    <div class="c">
      <div class="amt">${Number(c.amount).toLocaleString()}원 할인</div>
      <div class="nm">${esc(c.name)}</div>
      <div class="cond">${c.minTotal ? `${Number(c.minTotal).toLocaleString()}원 이상 주문할 때` : '주문할 때'} 한 번</div>
      <div class="code">${esc(c.code)}</div>
      <div class="how">펀드 부스에서 이 쿠폰을 보여 주세요</div>
    </div>`;
  w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>펀드 종이 쿠폰 ${list.length}장</title>
    <style>
      @page { size: A4; margin: 10mm; }
      body { margin: 0; font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #1E3F60; }
      .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
      .c { border: 1.5px dashed #6F9BC4; border-radius: 4mm; padding: 5mm 4mm; text-align: center; break-inside: avoid; }
      .amt { font-size: 18pt; font-weight: 800; color: #2E5D88; }
      .nm { font-size: 10pt; margin-top: 1mm; }
      .cond { font-size: 8.5pt; color: #727072; margin-top: 1mm; }
      .code { margin: 3mm auto 2mm; font: 700 15pt/1.2 'Consolas', 'Menlo', monospace; letter-spacing: 1.5pt; background: #E3ECF5; border-radius: 2mm; padding: 2mm 0; }
      .how { font-size: 8pt; color: #727072; }
      .tip { font-size: 9pt; color: #727072; margin: 0 0 4mm; }
      @media print { .tip { display: none; } }
    </style></head><body>
    <p class="tip">${list.length}장. 인쇄한 다음 점선을 따라 잘라 주세요.</p>
    <div class="grid">${list.map(card).join('')}</div>
    <script>window.onload = () => window.print();<\/script>
    </body></html>`);
  w.document.close();
}
