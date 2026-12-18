/* ══════════════ 교과 독서기록장 (v189, 2026-11-24) ══════════════
 * 2027 1학기 교과 독서. 독서로(read365)는 공개 API·교사 일괄 등록이 없어(2026-11-24 확인) 공식 기록은 학생이 독서로에 직접 붙이고,
 * 여기는 수업 활동 기록과 교사 채점 보조다. 백엔드 history26_backend `99_reading.gs`(v192, 종이 양식 칸은 백엔드 v199).
 * (v198) 칸은 효니 종이 «역사 독서 기록장»과 같다: 책 제목·읽은 날짜·읽은 쪽수(최소 10쪽)·한 문장·새로 안 역사적 사실·선택 질문(①~⑥ 번호+답).
 *   v192 옛 칸(밑줄·내 질문·한 줄 평·150자 글)으로 쓴 기록은 «예전 칸에 쓴 내용»으로 읽기만 — 고쳐 저장해도 옛 칸은 안 보내 그대로 남는다.
 * 학생: 포털 상단 탭 «📚 독서기록장»(#qpReading). 탭을 열 때만 mode=readingMine을 읽는다(로그인 묶음 studentBoot엔 안 넣음 — 로그인 조회 수 그대로).
 *   새로 쓰기·고치기 = action=readingSave(기록ID는 이 화면이 만들어 재시도에도 같은 값 → 백엔드 upsert라 행이 하나), 지우기 = readingDelete(상태만 바꿈).
 *   PREVIEW_MODE(교사 미리보기)에서는 읽지도 쓰지도 않는다. 학생 화면에는 교사 판정(인정·보류·메모)을 아예 받지도 그리지도 않는다.
 *   쓰던 글은 기기에 임시 저장(h26_reading_draft_학번) — 새로고침·탭 이동으로 150자 글이 날아가지 않게.
 * 교사: 대시보드 «📚 독서» 탭(#panelReading). mode=readingAdmin 한 번에 전 학년을 받아 학년·반 고르기는 화면에서만 거른다.
 *   반별 표 숫자 → 명단 팝업(복사·새로고침), 인정 후보 한꺼번에 고르기 → readingJudge 한 번, 학생별 판정 바꾸기는 모아 두었다가 한 번에 저장.
 *   CSV 3종(반별 독서 목록·기록 전체·점수), 도서 목록 관리(붙여넣기 → 미리보기 → 저장 readingBooksSave).
 * 로드 시점 코드는 상태 객체뿐(앞 파일의 $·SESSION·showToast, 뒤 파일의 TOKEN·perfModalOpen_·dashMyBans_는 함수 안에서만 쓴다). */
const READING_FROM = '2027-03-01';   // 학생 탭이 보이기 시작하는 날(그 전엔 ?reading=1이나 «학생 화면 테스트»에서만) — 효니가 바꾸면 여기만
const READING_EARLY_BANS = ['201', '202', '203', '204']; // 그 전에도 먼저 여는 반(학년+반 두 자리). 2026-11-24 효니 «1~4반(2학년)만» — 종이 독서기록장을 옮겨 적어 교과독서 증빙으로
const READING_TARGET = 5;            // 채점에 들어가는 최대 회차(인정 회당 2점, 최대 5회 = 10점)
const READING_POINT = 2;
const READING_ESSAY_GOAL = 150;      // (v192 옛 칸) 글 목표 글자 수 — 옛 기록의 인정 후보 기준에만 남김
const READING_MAX = { title: 100, author: 60, under: 300, q: 200, review: 100, essay: 400, summary: 200, fact: 300, answer: 400 }; // 백엔드 READING_LIMITS와 같게
/* v198(2026-11-30) 효니 종이 «역사 독서 기록장»(학교업무 2학년 세계사 «역사 독서 기록장.hwpx»)과 같은 칸·순서·문구.
 * 효니 말 «독서기록장 양식은 포털 폼 자체를 종이 양식과 맞춰야 함». 옛 칸(밑줄·질문·한 줄 평·글)으로 쓴 기록은 지우지 않고 읽기로 보인다. */
const READING_MIN_PAGES = 10;        // 종이 «읽은 쪽수(최소 10쪽)» — 인정 후보 기준
const READING_CHOICES = [            // 종이 «선택 질문 6가지» 그대로(번호 = 1~6, 백엔드 선택질문 열)
  '오늘 읽은 내용에서 가장 인상 깊었던 사건, 인물, 또는 장면은?',
  '오늘 읽은 역사적 사건이 일어난 이유는 무엇일까?',
  '오늘 읽은 역사적 사건 이후 사람들의 삶은 어떻게 달라졌을까?',
  '읽으면서 생긴 궁금증이나 의문을 한 가지 써보자',
  '내가 그 시대에 살았다면 어떤 선택을 했을까? 그 이유는?',
  '오늘 읽은 내용이 지금 우리의 삶과 연결되는 점이 있을까?'];
const READING_NUM = ['', '①', '②', '③', '④', '⑤', '⑥'];
const READING_SITE = 'https://read365.edunet.net/';
const RD = { sid: '', state: 'idle', records: [], books: [], err: '', editId: '', isNew: false, busy: false, delId: '' };
const RDA = { state: 'idle', data: null, err: '', grade: '', ban: 'mine', pending: {}, open: {}, busy: false, bookPreview: null, cand: null };

function rdEsc_(s){ return escapeHtml(s == null ? '' : s); }
function rdToday_(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function rdLen_(s){ return Array.from(String(s || '').replace(/\s+/g, ' ').trim()).length; }
function rdBookLabel_(title, author){ return String(title || '') + (author ? '(' + author + ')' : ''); }
/* v198 — 읽은 쪽수: 새 칸 pages, 옛 기록은 시작~끝쪽에서 센다 */
function rdPages_(r){
  const n = Number(r && r.pages);
  if(n > 0) return n;
  const a = Number(r && r.pageFrom), b = Number(r && r.pageTo);
  return (a > 0 && b >= a) ? b - a + 1 : 0;
}
function rdPageText_(r){
  if(Number(r.pages) > 0) return r.pages + '쪽';
  if(r.pageFrom || r.pageTo) return (r.pageFrom || '') + (r.pageTo ? '~' + r.pageTo : '') + '쪽';
  return '';
}
function rdChoiceText_(n){ n = Number(n); return (n >= 1 && n <= 6) ? READING_NUM[n] + ' ' + READING_CHOICES[n - 1] : ''; }
function rdIsLegacy_(r){ return !!(r && (r.underline || r.question || r.review || r.essay)); }

/* ── 학생 ── */
function readingTabVisible_(){
  if(!SESSION) return false;
  if(TEST_WRITE_MODE) return true;
  try{ if(new URLSearchParams(location.search).get('reading') === '1') return true; }catch(e){}
  if(READING_EARLY_BANS.indexOf(String(SESSION.studentId).slice(0, 3)) >= 0) return true;
  return rdToday_() >= READING_FROM;
}
/* renderPortal에서 부른다 — 탭 단추를 보이거나 숨기고, 다른 학생으로 바뀌었으면 비운다 */
function readingPortalInit_(){
  const btn = $('qtabReading');
  if(!btn) return;
  const sid = SESSION ? SESSION.studentId : '';
  const changed = RD.sid !== sid;
  if(changed){ Object.assign(RD, { sid: sid, state: 'idle', records: [], books: [], err: '', editId: '', isNew: false, delId: '' }); if($('readingBox')) $('readingBox').innerHTML = ''; }
  const show = readingTabVisible_();
  btn.style.display = show ? '' : 'none';
  const open = $('qpReading') && $('qpReading').style.display === 'block';
  if(!show && open) switchQuickTab('question');
  else if(show && open && changed) readingTabOpen_(); // 탭을 연 채 다른 학생이 들어오면 그 학생 것을 새로 읽는다
}
/* «책 덮기»·미리보기 학생 바꾸기(resetPortalState_)에서 부른다 — 앞 학생 기록을 화면·메모리에서 비운다.
 * clearDraft: 진짜 로그아웃일 때 이 기기의 쓰던 글도 지운다(교실 태블릿을 여럿이 같이 쓰므로) */
function readingResetPortal_(clearDraft){
  if(clearDraft && SESSION) readingDraftSet_(null);
  Object.assign(RD, { sid: '', state: 'idle', records: [], books: [], err: '', editId: '', isNew: false, delId: '', busy: false });
  if($('readingBox')) $('readingBox').innerHTML = '';
  const d = $('rdConfirm'); if(d){ if(d.close && d.open) d.close(); else d.removeAttribute('open'); }
}
/* switchQuickTab('reading')에서 부른다 */
function readingTabOpen_(){
  if(PREVIEW_MODE){ RD.state = 'preview'; readingRender_(); return; }
  if(RD.state === 'idle' || RD.state === 'error') readingLoad_();
  else readingRender_();
}
async function readingLoad_(){
  if(!SESSION || PREVIEW_MODE) return;
  const sid = SESSION.studentId;
  RD.state = 'loading'; RD.err = ''; readingRender_();
  try{
    const url = CONFIG.WEBAPP_URL + '?mode=readingMine&studentId=' + encodeURIComponent(sid) + '&name=' + encodeURIComponent(SESSION.name); // studentId가 있어 portal_auth.js가 세션을 붙인다
    const data = await fetchJsonRetry_(url);
    if(RD.sid !== sid) return; // 그새 다른 학생으로 바뀜
    if(data.result !== 'success' || !Array.isArray(data.records)){
      RD.state = 'error';
      RD.err = data.needLogin ? (data.message || '로그인이 끝났어요. 다시 로그인해 주세요.') : '독서기록장을 아직 열 수 없어요. 잠깐 뒤에 다시 시도해 주세요.';
    } else {
      RD.state = 'ready'; RD.records = data.records; RD.books = Array.isArray(data.books) ? data.books : [];
    }
  }catch(e){
    if(RD.sid !== sid) return;
    RD.state = 'error'; RD.err = '불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
  }
  readingRender_();
}
function readingRender_(){
  const box = $('readingBox');
  if(!box) return;
  // v201 «📌 우리 반 패들렛 열기» 뺌 — 독서 기록은 독서로에 옮기는 흐름이고, 같은 패들렛은 포털 «나의 역사 패들렛» 카드에 이미 있음(효니 2026-11-30 «없어도 되는 버튼»)
  const links = '<div class="rd-links">'
    + '<a class="btn btn-sm btn-ghost" href="' + READING_SITE + '" target="_blank" rel="noopener">📖 독서로 열기</a>'
    + (RD.state === 'ready' && !RD.editId ? '<button type="button" class="btn btn-sm btn-ghost" onclick="readingLoad_()" aria-label="내 독서 기록 새로 불러오기">↻</button>' : '') + '</div>'; // 다른 기기에서 쓴 기록 다시 읽기
  if(RD.state === 'preview'){
    box.innerHTML = '<p class="q-hint">미리보기에서는 독서 기록을 불러오거나 저장하지 않아요. 학생은 여기서 읽을 때마다 종이 «역사 독서 기록장»과 같은 칸(책 제목·읽은 날짜·읽은 쪽수·한 문장·새로 알게 된 역사적 사실·선택 질문)을 쓰고, «독서로에 옮겨 적기»로 복사해 독서로에 붙여요.</p>' + links;
    return;
  }
  if(RD.state === 'loading' || RD.state === 'idle'){ box.innerHTML = '<p class="q-hint">불러오는 중…</p>'; return; }
  if(RD.state === 'error'){
    box.innerHTML = '<p class="q-hint rd-err">' + rdEsc_(RD.err) + '</p><button type="button" class="btn btn-sm" onclick="readingLoad_()">다시 시도</button>';
    return;
  }
  const n = RD.records.length;
  const dots = Array.from({ length: READING_TARGET }, (_, i) => '<span class="rd-dot' + (i < n ? ' is-on' : '') + '"></span>').join('');
  let html = '<div class="rd-head"><p class="rd-count">내 독서 기록 <b>' + n + '</b>개 <span class="rd-dots" aria-hidden="true">' + dots + '</span></p>'
    + (RD.editId ? '' : '<button type="button" class="btn" onclick="readingNew_()">＋ 새 기록 쓰기</button>') + '</div>' + links;
  if(RD.editId) html += readingFormHtml_();
  if(!n && !RD.editId) html += '<p class="q-hint">아직 기록이 없어요. 책을 읽었으면 «새 기록 쓰기»를 눌러 남겨 보세요.</p>';
  html += '<div class="rd-list">' + RD.records.map(readingCardHtml_).join('') + '</div>';
  box.innerHTML = html;
  if(RD.editId) readingFormAfter_();
}
function rdBlock_(label, text){ return text ? '<div class="rd-block"><p class="rd-block-label">' + rdEsc_(label) + '</p><p class="rd-block-text">' + rdEsc_(text) + '</p></div>' : ''; }
/* 옛 칸(v192) 내용 — 옛 기록에만 있다. 지우지 않고 읽기로만 */
function rdLegacyHtml_(r){
  if(!rdIsLegacy_(r)) return '';
  return '<div class="rd-legacy"><p class="rd-legacy-label">예전 칸에 쓴 내용</p>'
    + rdBlock_('밑줄 친 문장', r.underline) + rdBlock_('내가 만든 질문', r.question) + rdBlock_('한 줄 평', r.review) + rdBlock_('내 글', r.essay) + '</div>';
}
function readingCardHtml_(r){
  const page = rdPageText_(r);
  const lead = r.summary || r.review || ''; // 맨 위 한 줄 = 한 문장(옛 기록은 한 줄 평)
  return '<article class="rd-card' + (RD.editId === r.id ? ' is-editing' : '') + '">'
    + '<p class="rd-card-title"><b>' + rdEsc_(r.title) + '</b>' + (r.author ? ' <span>' + rdEsc_(r.author) + '</span>' : '') + '</p>'
    + '<p class="rd-meta">' + rdEsc_(r.date || '') + (page ? ' · ' + rdEsc_(page) : '') + '</p>'
    + (lead ? '<p class="rd-review">' + rdEsc_(lead) + '</p>' : '')
    + '<button type="button" class="btn btn-sm" onclick="readingCopy_(\'' + rdEsc_(r.id) + '\')">📋 독서로에 옮겨 적기</button>'
    + '<details class="rd-more"><summary>내 기록 펼쳐 보기</summary>'
    + rdBlock_('오늘 새롭게 알게 된 역사적 사실', r.fact) + rdBlock_(r.choice ? '선택 질문 ' + rdChoiceText_(r.choice) : '선택 질문', r.answer)
    + (r.summary ? rdLegacyHtml_(r) : rdLegacyHtml_(Object.assign({}, r, { review: '' }))) // 한 줄 평을 맨 위에 보였으면 다시 안 보임
    + '<div class="rd-card-actions"><button type="button" class="btn btn-sm btn-ghost" onclick="readingEdit_(\'' + rdEsc_(r.id) + '\')">고치기</button>'
    + '<button type="button" class="btn btn-sm btn-ghost" onclick="readingAskDelete_(\'' + rdEsc_(r.id) + '\')">지우기</button></div>'
    + '</details></article>';
}
/* 독서로 «독서활동» 감상 칸에 붙일 글: 1줄 도서명(저자), 다음 줄부터 종이 양식 칸(v198). 새 칸이 비었으면 옛 칸(글·한 줄 평·밑줄·질문) */
function readingCopyText_(r){
  const lines = [];
  if(r.summary) lines.push(r.summary);
  if(r.fact) lines.push('새롭게 알게 된 역사적 사실: ' + r.fact);
  if(r.answer){ if(r.choice) lines.push(READING_CHOICES[r.choice - 1]); lines.push(r.answer); }
  if(!lines.length) lines.push(r.essay || r.review || r.underline || r.question || '');
  return rdBookLabel_(r.title, r.author) + '\n' + lines.join('\n');
}
async function readingCopy_(id){
  const r = RD.records.find(x => x.id === id);
  if(!r) return;
  try{ await navigator.clipboard.writeText(readingCopyText_(r)); showToast('복사했어요. 독서로를 열어 감상 칸에 붙여 넣으세요.'); }
  catch(e){ showToast('복사가 안 됐어요. 내 기록을 펼쳐 직접 골라 복사해 주세요.'); }
}

/* 쓰기 창 — 탭 안에 펼쳐지는 폼(새 창 없음). 쓰던 내용은 기기에 임시 저장 */
function readingDraftKey_(){ return 'h26_reading_draft_' + (SESSION ? SESSION.studentId : ''); }
function readingDraftGet_(){ try{ return JSON.parse(localStorage.getItem(readingDraftKey_()) || 'null'); }catch(e){ return null; } }
function readingDraftSet_(o){ try{ if(o) localStorage.setItem(readingDraftKey_(), JSON.stringify(o)); else localStorage.removeItem(readingDraftKey_()); }catch(e){} }
function readingNew_(){
  if(PREVIEW_MODE){ showToast('미리보기 모드예요 — 실제로 기록되지 않아요.'); return; }
  const d = readingDraftGet_();
  RD.isNew = true;
  RD.editId = (d && d.isNew && d.id) ? d.id : portalClientId_(); // 쓰던 새 기록이 있으면 같은 번호로 이어 쓴다
  readingRender_();
}
function readingEdit_(id){
  if(PREVIEW_MODE) return;
  RD.isNew = false; RD.editId = id;
  readingRender_();
}
function readingCancel_(){
  readingDraftSet_(null);
  RD.editId = ''; RD.isNew = false;
  readingRender_();
}
/* v198 — 종이 «역사 독서 기록장» 칸·순서·문구 그대로: 책 제목 / 읽은 날짜·읽은 쪽수(최소 10쪽) / 한 문장 / 새로 안 역사적 사실 / 선택 질문(번호 고르기 + 답).
 * 선생님 추천 책은 제목 칸 자동 완성(datalist)으로만 — 칸 수는 종이와 같게. 고르면 지은이는 몰래 같이 저장(반별 «도서명(저자)» CSV·올해의 역사책 투표용). */
function readingFormHtml_(){
  const books = RD.books.map(b => '<option value="' + rdEsc_(b.title) + '">' + rdEsc_(b.author || '') + '</option>').join('');
  const rec = RD.isNew ? null : (RD.records.find(x => x.id === RD.editId) || null);
  const opts = READING_CHOICES.map((q, i) => '<option value="' + (i + 1) + '">' + READING_NUM[i + 1] + ' ' + rdEsc_(q) + '</option>').join('');
  return '<form class="rd-form" id="rdForm" onsubmit="event.preventDefault(); readingSave_();" oninput="readingFormInput_()">'
    + '<p class="rd-form-title">' + (RD.isNew ? '✍️ 역사 독서 기록장' : '✍️ 기록 고치기') + '</p>'
    + '<label class="rd-label" for="rdTitle">책 제목</label><input type="text" id="rdTitle" maxlength="' + READING_MAX.title + '" autocomplete="off"' + (books ? ' list="rdBookList"' : '') + '>'
    + (books ? '<datalist id="rdBookList">' + books + '</datalist>' : '')
    + '<div class="rd-row"><div><label class="rd-label" for="rdDate">읽은 날짜</label><input type="date" id="rdDate"></div>'
    + '<div><label class="rd-label" for="rdPages">읽은 쪽수 <small>(최소 ' + READING_MIN_PAGES + '쪽)</small></label><input type="number" id="rdPages" min="1" max="9999" inputmode="numeric"></div></div>'
    + '<p class="rd-cnt" id="rdPagesCnt" aria-live="polite"></p>'
    + '<label class="rd-label" for="rdSummary">오늘 읽은 내용을 한 문장으로 말해보자</label><textarea id="rdSummary" rows="2" maxlength="' + READING_MAX.summary + '"></textarea>'
    + '<label class="rd-label" for="rdFact">오늘 새롭게 알게 된 역사적 사실은?</label><textarea id="rdFact" rows="3" maxlength="' + READING_MAX.fact + '"></textarea>'
    + '<label class="rd-label" for="rdChoice">선택 질문 <small>(번호 고르고 답하기)</small></label><select id="rdChoice"><option value="">번호 고르기</option>' + opts + '</select>'
    + '<p class="rd-choice-q" id="rdChoiceQ" aria-live="polite"></p>'
    + '<textarea id="rdAnswer" rows="4" maxlength="' + READING_MAX.answer + '" aria-label="선택 질문 답"></textarea>'
    + (rec && rdIsLegacy_(rec) ? rdLegacyHtml_(rec).replace('예전 칸에 쓴 내용', '예전 칸에 쓴 내용 — 지워지지 않고 남아요') : '')
    + '<p class="rd-form-err" id="rdFormErr" role="alert"></p>'
    + '<div class="rd-form-actions"><button type="submit" class="btn" id="rdSaveBtn">저장하기</button><button type="button" class="btn btn-ghost" onclick="readingCancel_()">그만 쓰기</button></div>'
    + '</form>';
}
const RD_FIELDS = [['title', 'rdTitle'], ['date', 'rdDate'], ['pages', 'rdPages'], ['summary', 'rdSummary'], ['fact', 'rdFact'], ['choice', 'rdChoice'], ['answer', 'rdAnswer']];
function readingFormAfter_(){
  const d = readingDraftGet_();
  let src = null;
  const rec = RD.isNew ? null : (RD.records.find(x => x.id === RD.editId) || null);
  // 쓰던 것 이어서 — 단 고치기는 그 뒤 다른 기기에서 저장된 것보다 오래된 초안이면 버린다(검토 지적). v198: 옛 칸 초안(v192)은 키가 달라 빈칸으로
  if(d && d.id === RD.editId && (!rec || !rec.updatedAt || (d.at && d.at > Date.parse(rec.updatedAt)))) src = d.v;
  else if(rec) src = Object.assign({}, rec, { pages: rdPages_(rec) || '' }); // 옛 기록은 시작~끝쪽으로 쪽수를 채워 둔다
  RD_FIELDS.forEach(([k, id]) => { const el = $(id); if(el) el.value = (src && src[k] != null && src[k] !== 0) ? String(src[k]) : ''; });
  if(!$('rdDate').value) $('rdDate').value = rdToday_();
  readingFormHints_();
  const form = $('rdForm');
  if(form && form.scrollIntoView) form.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function readingFormVals_(){
  const v = {};
  RD_FIELDS.forEach(([k, id]) => { v[k] = $(id) ? $(id).value : ''; });
  return v;
}
function readingFormInput_(){
  readingFormHints_();
  const err = $('rdFormErr'); if(err) err.textContent = ''; // 고치는 중엔 지난 안내를 지운다
  readingDraftSet_({ id: RD.editId, isNew: RD.isNew, at: Date.now(), v: readingFormVals_() });
}
/* 쪽수 안내(10쪽 넘으면 ✓)·고른 선택 질문 문구 */
function readingFormHints_(){
  const pc = $('rdPagesCnt');
  if(pc){
    const n = Number($('rdPages').value) || 0;
    pc.textContent = n ? (n >= READING_MIN_PAGES ? n + '쪽 ✓' : '최소 ' + READING_MIN_PAGES + '쪽이에요 (지금 ' + n + '쪽)') : '';
    pc.classList.toggle('is-done', n >= READING_MIN_PAGES);
  }
  const q = $('rdChoiceQ');
  if(q){ const c = Number($('rdChoice').value); q.textContent = c ? READING_NUM[c] + ' ' + READING_CHOICES[c - 1] : '번호를 고르면 질문이 여기 나와요. 답은 아래 칸에 써요.'; q.classList.toggle('is-on', !!c); }
}
/* 지은이: 추천 책과 제목이 같으면 그 지은이, 고치는 기록의 제목이 그대로면 원래 지은이, 아니면 빈칸 */
function readingAuthorFor_(title){
  const t = String(title || '').trim();
  const b = RD.books.find(x => String(x.title || '').trim() === t);
  if(b) return b.author || '';
  const rec = RD.isNew ? null : RD.records.find(x => x.id === RD.editId);
  return (rec && String(rec.title || '').trim() === t) ? (rec.author || '') : '';
}
async function readingSave_(){
  if(PREVIEW_MODE){ showToast('미리보기 모드예요 — 실제로 기록되지 않아요.'); return; }
  if(RD.busy || !SESSION) return;
  const v = readingFormVals_();
  const err = $('rdFormErr');
  err.textContent = '';
  if(!v.title.trim()){ err.textContent = '책 제목을 써 주세요.'; $('rdTitle').focus(); return; }
  if(!(Number(v.pages) > 0)){ err.textContent = '읽은 쪽수를 써 주세요.'; $('rdPages').focus(); return; } // 종이 칸이라 꼭(10쪽 미만은 안내만 — 인정 후보에서 빠짐)
  if(v.choice && !v.answer.trim()){ err.textContent = '고른 선택 질문에 답을 써 주세요.'; $('rdAnswer').focus(); return; }
  if(!v.choice && v.answer.trim()){ err.textContent = '선택 질문 번호를 골라 주세요.'; $('rdChoice').focus(); return; }
  const rec0 = RD.isNew ? null : RD.records.find(x => x.id === RD.editId);
  if(!v.summary.trim() && !v.fact.trim() && !v.answer.trim() && !rdIsLegacy_(rec0)){ err.textContent = '한 문장·새로 알게 된 사실·선택 질문 답 중 하나는 써 주세요.'; $('rdSummary').focus(); return; }
  v.author = readingAuthorFor_(v.title);
  const btn = $('rdSaveBtn');
  RD.busy = true; btn.disabled = true; btn.textContent = '저장하는 중…';
  const sid = SESSION.studentId;
  try{
    const data = await portalPost_({ action: 'readingSave', studentId: sid, studentName: SESSION.name, record: Object.assign({ id: RD.editId }, v) }); // 같은 기록ID라 다시 보내도 한 행
    if(RD.sid !== sid) return;
    if(data.result !== 'success' || !data.record){ err.textContent = data.message || '저장하지 못했어요. 새로고침한 뒤 다시 해 주세요.'; return; }
    const i = RD.records.findIndex(x => x.id === data.record.id);
    if(i >= 0) RD.records[i] = data.record; else RD.records.unshift(data.record);
    readingDraftSet_(null);
    RD.editId = ''; RD.isNew = false;
    readingRender_();
    showToast(data.created ? '저장했어요. «독서로에 옮겨 적기»로 독서로에도 남겨요.' : '고쳤어요.');
  }catch(e){
    err.textContent = '저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. 쓴 글은 이 기기에 남아 있어요.';
  }finally{
    RD.busy = false;
    const b2 = $('rdSaveBtn'); if(b2){ b2.disabled = false; b2.textContent = '저장하기'; }
  }
}
/* 지우기 — 브라우저 confirm 대신 앱 안 <dialog id="rdConfirm"> */
function readingAskDelete_(id){
  if(PREVIEW_MODE) return;
  const r = RD.records.find(x => x.id === id);
  const d = $('rdConfirm');
  if(!r || !d) return;
  RD.delId = id;
  $('rdConfirmDesc').textContent = '«' + rdBookLabel_(r.title, r.author) + '» 기록을 지울까요? 지우면 되돌릴 수 없어요.';
  $('rdConfirmErr').textContent = '';
  if(d.showModal){ if(!d.open) d.showModal(); } else d.setAttribute('open', '');
}
function readingCloseDelete_(){
  const d = $('rdConfirm');
  RD.delId = '';
  if(d){ if(d.close && d.open) d.close(); else d.removeAttribute('open'); }
}
async function readingDelete_(){
  if(PREVIEW_MODE || RD.busy || !RD.delId || !SESSION) return;
  const id = RD.delId, sid = SESSION.studentId;
  const btn = $('rdConfirmYes');
  RD.busy = true; btn.disabled = true;
  try{
    const data = await portalPost_({ action: 'readingDelete', studentId: sid, studentName: SESSION.name, id: id }); // 상태만 바꿔 다시 보내도 같음
    if(data.result !== 'success'){ $('rdConfirmErr').textContent = data.message || '지우지 못했어요.'; return; }
    if(RD.sid === sid){
      RD.records = RD.records.filter(x => x.id !== id);
      if(RD.editId === id){ RD.editId = ''; readingDraftSet_(null); }
    }
    readingCloseDelete_();
    readingRender_();
    showToast('지웠어요.');
  }catch(e){
    $('rdConfirmErr').textContent = '지우지 못했어요. 인터넷 연결을 확인해 주세요.';
  }finally{
    RD.busy = false; btn.disabled = false;
  }
}

/* ── 교사 대시보드 «📚 독서» 탭 ── */
function rdaGrade_(){
  if(!RDA.grade){ try{ RDA.grade = localStorage.getItem('dash_reading_grade') || ''; }catch(e){} }
  if(RDA.grade !== '2' && RDA.grade !== '3') RDA.grade = '2';
  return RDA.grade;
}
function dashReadingOpen_(){
  if(PREVIEW_MODE || !TOKEN) return;
  if(RDA.state === 'idle' || RDA.state === 'error') rdaLoad_();
  else rdaRender_();
}
async function rdaLoad_(){
  if(!TOKEN) return;
  RDA.state = 'loading'; RDA.err = ''; rdaRender_();
  try{
    const data = await fetchJsonRetry_(CONFIG.WEBAPP_URL + '?mode=readingAdmin&token=' + encodeURIComponent(TOKEN));
    if(!TOKEN) return; // 그새 나감
    if(data.result !== 'success' || !Array.isArray(data.records)){
      RDA.state = 'error';
      RDA.err = data.message === '인증 실패' ? '토큰이 맞지 않아요. 다시 들어와 주세요.' : '독서 기록을 불러오지 못했어요(백엔드 v192가 배포되지 않았으면 이렇게 보여요).';
    } else {
      RDA.state = 'ready'; RDA.data = data;
      Object.keys(RDA.pending).forEach(id => { if(!data.records.some(r => r.id === id)) delete RDA.pending[id]; });
    }
  }catch(e){
    if(!TOKEN) return;
    RDA.state = 'error'; RDA.err = '불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
  }
  rdaRender_();
}
function dashReadingClear_(){ // «나가기» — 학생 기록을 화면·메모리에서 비운다
  Object.assign(RDA, { state: 'idle', data: null, err: '', pending: {}, open: {}, bookPreview: null, cand: null });
  const box = $('rdaBox'); if(box) box.innerHTML = '';
}
function rdaPickGrade_(g){ RDA.grade = g; RDA.ban = 'mine'; RDA.cand = null; try{ localStorage.setItem('dash_reading_grade', g); }catch(e){} rdaRender_(); }
function rdaPickBan_(v){ RDA.ban = v; RDA.cand = null; rdaRender_(); }
function rdaBanName_(k){ return Number(k.slice(0, 1)) + '학년 ' + Number(k.slice(1, 3)) + '반'; }
function rdaInBan_(sid){ const g = rdaGrade_(); return sid.charAt(0) === g && sid.slice(3) !== '99' && banMatches_(RDA.ban, g, Number(sid.slice(1, 3))); } // 99번 = «학생 화면 테스트» 계정(검토 지적) — 현황·채점·CSV에서 뺀다
/* 판정은 아직 저장 안 한 것(pending)을 먼저 본다 */
function rdaJudge_(r){ return Object.prototype.hasOwnProperty.call(RDA.pending, r.id) ? RDA.pending[r.id] : (r.judge || ''); }
/* 인정 후보(v198): 종이 양식 칸 — 한 문장·새 사실·선택 질문(번호+답)이 다 있고 읽은 쪽수 10쪽 이상.
 * 옛 칸(v192)으로 쓴 기록은 옛 기준(밑줄·질문 + 글 150자)도 그대로 후보 */
function rdaPaperOk_(r){ const t = x => !!String(x || '').trim(); return t(r.summary) && t(r.fact) && Number(r.choice) >= 1 && t(r.answer) && rdPages_(r) >= READING_MIN_PAGES; }
function rdaLegacyOk_(r){ return !!String(r.underline || '').trim() && !!String(r.question || '').trim() && rdLen_(r.essay) >= READING_ESSAY_GOAL; }
function rdaIsCandidate_(r){ return !r.judge && (rdaPaperOk_(r) || rdaLegacyOk_(r)); }
function rdaEditedAfter_(r){ return !!(r.judge && r.judgedAt && r.updatedAt && Date.parse(r.updatedAt) > Date.parse(r.judgedAt) + 1000); }
function rdaScore_(n){ return Math.min(n, READING_TARGET) * READING_POINT; }
/* 고른 학년·반의 학생별 묶음 [{sid, name, recs, books, ok, hold}] — 명단(roster)에 없는 기록 학생도 넣는다 */
function rdaStudents_(){
  const d = RDA.data || { records: [], roster: [] };
  const map = {};
  (d.roster || []).forEach(s => { if(rdaInBan_(s.studentId)) map[s.studentId] = { sid: s.studentId, name: s.studentName, recs: [] }; });
  d.records.forEach(r => {
    if(!rdaInBan_(r.studentId)) return;
    const s = map[r.studentId] = map[r.studentId] || { sid: r.studentId, name: r.studentName, recs: [] };
    if(!s.name) s.name = r.studentName;
    s.recs.push(r);
  });
  return Object.keys(map).sort().map(k => {
    const s = map[k];
    s.recs.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    const bk = {};
    s.recs.forEach(r => { bk[rdBookLabel_(r.title, r.author)] = 1; });
    s.books = Object.keys(bk);
    s.ok = s.recs.filter(r => rdaJudge_(r) === '인정').length;
    s.hold = s.recs.filter(r => rdaJudge_(r) === '보류').length;
    return s;
  });
}
function rdaBanRows_(students){
  const g = {};
  students.forEach(s => { const k = s.sid.slice(0, 3); (g[k] = g[k] || []).push(s); });
  return Object.keys(g).sort().map(k => {
    const list = g[k];
    const wrote = list.filter(s => s.recs.length);
    return { key: k, list: list, n: list.length, wrote: wrote.length,
      avg: list.length ? (list.reduce((a, s) => a + s.recs.length, 0) / list.length) : 0,
      full: list.filter(s => s.recs.length >= READING_TARGET).length, zero: list.filter(s => !s.recs.length).length,
      cand: list.reduce((a, s) => a + s.recs.filter(r => rdaIsCandidate_(r) && !RDA.pending[r.id]).length, 0) };
  });
}
function rdaNum_(k, kind, n){
  return n ? '<button type="button" class="perf-none-num rd-num" title="누르면 명단이 열려요" onclick="rdaListOpen_(\'' + k + '\',\'' + kind + '\')">' + n + '</button>' : '0';
}
const RDA_KINDS = { all: '학생', wrote: '기록한 학생', full: READING_TARGET + '회 채운 학생', zero: '아직 0회인 학생', cand: '인정 후보가 있는 학생' };
function rdaKindFilter_(kind){
  return ({ all: () => true, wrote: s => s.recs.length > 0, full: s => s.recs.length >= READING_TARGET, zero: s => !s.recs.length,
    cand: s => s.recs.some(r => rdaIsCandidate_(r) && !RDA.pending[r.id]) })[kind] || (() => true);
}
function rdaListGroups_(k, kind){
  const f = rdaKindFilter_(kind);
  const g = {};
  rdaStudents_().filter(s => (!k || s.sid.slice(0, 3) === k) && f(s)).forEach(s => { (g[s.sid.slice(0, 3)] = g[s.sid.slice(0, 3)] || []).push(s); });
  return g;
}
function rdaListOpen_(k, kind){
  const g = rdaListGroups_(k, kind), keys = Object.keys(g).sort();
  const total = keys.reduce((a, x) => a + g[x].length, 0);
  const title = (k ? rdaBanName_(k) : rdaGrade_() + '학년') + ' ' + RDA_KINDS[kind] + ' ' + total + '명';
  const body = '<div class="perf-none-actions"><button type="button" class="perf-askbtn" onclick="rdaListCopy_(\'' + k + '\',\'' + kind + '\')">📋 명단 복사</button>'
    + '<button type="button" class="perf-askbtn" onclick="rdaLoad_().then(() => rdaListOpen_(\'' + k + '\',\'' + kind + '\'))">↻ 새로고침</button></div>'
    + (total ? keys.map(x => '<details class="perf-grp perf-none-grp" open><summary>' + rdaBanName_(x) + ' <span class="perf-none-cnt">' + g[x].length + '명</span></summary>'
      + '<div class="perf-asklist perf-none-list">' + g[x].map(s => '<span class="perf-none-chip">' + rdEsc_(Number(s.sid.slice(3)) + '번 ' + s.name + ' · ' + s.recs.length + '회') + '</span>').join('') + '</div></details>').join('')
      : '<p class="dash-hint">해당하는 학생이 없어요.</p>');
  perfModalOpen_(title, '교과 독서', body);
}
async function rdaListCopy_(k, kind){
  const g = rdaListGroups_(k, kind), keys = Object.keys(g).sort();
  const lines = keys.map(x => rdaBanName_(x) + ' (' + g[x].length + '명): ' + g[x].map(s => s.name).join(', '));
  try{ await navigator.clipboard.writeText('교과 독서 — ' + RDA_KINDS[kind] + '\n' + lines.join('\n')); showToast('명단을 복사했어요.'); }
  catch(e){ showToast('복사에 실패했어요.'); }
}
function rdaRender_(){
  const box = $('rdaBox');
  if(!box) return;
  const g = rdaGrade_();
  const head = '<div class="gt-head"><div class="gt-years" role="tablist" aria-label="학년 고르기">'
    + ['2', '3'].map(y => '<button type="button" role="tab" class="gt-year' + (y === g ? ' is-on' : '') + '" aria-selected="' + (y === g) + '" onclick="rdaPickGrade_(\'' + y + '\')">' + y + '학년</button>').join('')
    + '</div><button type="button" class="btn btn-sm btn-ghost" onclick="rdaLoad_()">↻ 새로고침</button></div>';
  if(RDA.state === 'loading' && !RDA.data){ box.innerHTML = head + '<p class="dash-hint">불러오는 중…</p>'; return; }
  if(RDA.state === 'error'){ box.innerHTML = head + '<p class="dash-hint rd-err">' + rdEsc_(RDA.err) + dashRetryBtn_('rdaLoad_()') + '</p>'; return; }
  if(!RDA.data){ box.innerHTML = head; return; }
  const bset = {}; // 반 목록 = 이 학년 명단·기록에 있는 반(새 학년도에 반 구성이 바뀌어도 config를 안 고쳐도 됨)
  (RDA.data.roster || []).concat(RDA.data.records || []).forEach(x => { const sid = String(x.studentId || ''); if(sid.charAt(0) === g) bset[Number(sid.slice(1, 3))] = 1; });
  const bans = Object.keys(bset).map(Number).sort((x, y) => x - y);
  const banSel = '<label class="rd-bansel">반 <select onchange="rdaPickBan_(this.value)">'
    + '<option value="mine"' + (RDA.ban === 'mine' ? ' selected' : '') + '>내 담당 반</option><option value=""' + (RDA.ban === '' ? ' selected' : '') + '>전체</option>'
    + bans.map(b => '<option value="' + b + '"' + (String(RDA.ban) === String(b) ? ' selected' : '') + '>' + b + '반</option>').join('') + '</select></label>';
  const students = rdaStudents_();
  const banRows = rdaBanRows_(students);
  const allRecs = [].concat(...students.map(s => s.recs));
  const cands = allRecs.filter(r => rdaIsCandidate_(r) && !RDA.pending[r.id]);
  const undecided = allRecs.filter(r => !rdaJudge_(r)).length;
  const edited = allRecs.filter(rdaEditedAfter_);
  const zero = students.filter(s => !s.recs.length).length;
  const pendN = Object.keys(RDA.pending).length;
  const lec = typeof dashIsLecturer_ === 'function' && dashIsLecturer_(); // v195 — 강사: 판정(=점수)·인정 후보·내보내기·도서 목록 없이 제출 현황만
  let html = head + '<div class="rd-tools">' + banSel + '</div>';
  if(lec) html += '<p class="dash-hint">' + rdEsc_(TEACHER_NAME || '강사님') + ' 화면이에요. 학생들이 쓴 독서 기록을 보는 곳이에요. 인정·점수는 담당 선생님이 나중에 해요.</p>'
    + (zero ? '<section class="gt-todo"><div class="gt-chips"><button type="button" class="gt-chip" onclick="rdaListOpen_(\'\',\'zero\')">0회 학생 ' + zero + '명</button></div></section>' : '');
  else html += '<section class="gt-todo" aria-live="polite"><p class="gt-todo-label">지금 할 일</p><div class="gt-chips">'
    + (cands.length ? '<button type="button" class="gt-chip is-warn" onclick="rdaScrollTo_(\'rdaCandCard\')">인정 후보 ' + cands.length + '개 확인</button>' : '<span class="gt-chip is-zero">인정 후보 없음</span>')
    + '<span class="gt-chip' + (undecided ? '' : ' is-zero') + '">판정 안 한 기록 ' + undecided + '개</span>'
    + (edited.length ? '<button type="button" class="gt-chip is-warn" onclick="rdaScrollTo_(\'rdaStuCard\')">판정 뒤 고친 기록 ' + edited.length + '개</button>' : '')
    + (zero ? '<button type="button" class="gt-chip" onclick="rdaListOpen_(\'\',\'zero\')">0회 학생 ' + zero + '명</button>' : '')
    + (pendN ? '<button type="button" class="gt-chip is-warn" onclick="rdaSavePending_()">판정 ' + pendN + '개 저장 안 함</button>' : '')
    + '</div></section>';
  // 반별 표
  html += '<section class="dash-card"><h2 class="dash-card-title">📊 반별 현황 <small>숫자를 누르면 명단</small></h2>'
    + (banRows.length ? '<div class="rd-table-wrap"><table class="rd-table"><thead><tr><th>반</th><th>학생</th><th>기록한 학생</th><th>평균 횟수</th><th>' + READING_TARGET + '회 채움</th><th>0회</th><th>인정 후보</th></tr></thead><tbody>'
      + banRows.map(b => '<tr><th scope="row">' + rdaBanName_(b.key) + '</th><td>' + rdaNum_(b.key, 'all', b.n) + '</td><td>' + rdaNum_(b.key, 'wrote', b.wrote) + '</td><td>' + b.avg.toFixed(1)
        + '</td><td>' + rdaNum_(b.key, 'full', b.full) + '</td><td>' + rdaNum_(b.key, 'zero', b.zero) + '</td><td>' + rdaNum_(b.key, 'cand', b.cand) + '</td></tr>').join('')
      + '</tbody></table></div>' : '<p class="dash-hint">고른 반에 학생·기록이 없어요.</p>')
    + '</section>';
  // 인정 후보
  if(!lec) html += rdaCandHtml_(cands);
  // 학생별
  html += '<section class="dash-card" id="rdaStuCard"><h2 class="dash-card-title">🧑‍🎓 학생별 <small class="rd-score-note">점수 = 인정 회당 ' + READING_POINT + '점, 최대 ' + READING_TARGET + '회(' + rdaScore_(READING_TARGET) + '점)</small></h2>'
    + (students.length ? '<div class="rd-table-wrap"><table class="rd-table rd-stu"><thead><tr><th>반-번호</th><th>이름</th><th>기록</th><th>권수</th><th>인정</th><th>보류</th><th>점수</th></tr></thead><tbody>'
      + students.map(rdaStuRowHtml_).join('') + '</tbody></table></div>' : '<p class="dash-hint">학생이 없어요.</p>')
    + '</section>';
  if(pendN) html += '<div class="rd-pendbar" role="status"><span>바꾼 판정 ' + pendN + '개</span><button type="button" class="btn btn-sm" onclick="rdaSavePending_()"' + (RDA.busy ? ' disabled' : '') + '>한 번에 저장</button><button type="button" class="btn btn-sm btn-ghost" onclick="rdaDropPending_()">되돌리기</button></div>';
  // 내보내기
  if(!lec) html += '<section class="dash-card"><h2 class="dash-card-title">⬇️ 내보내기 <small>고른 학년·반 기준, 엑셀로 열려요</small></h2><div class="rd-export">'
    + '<button type="button" class="btn btn-sm" onclick="rdaCsv_(\'books\')">반별 독서 목록 «도서명(저자)»</button>'
    + '<button type="button" class="btn btn-sm btn-ghost" onclick="rdaCsv_(\'records\')">기록 전체</button>'
    + '<button type="button" class="btn btn-sm btn-ghost" onclick="rdaCsv_(\'score\')">점수(인정 회당 ' + READING_POINT + '점)</button></div>'
    + '<p class="dash-hint">독서활동상황·세특 근거는 «반별 독서 목록», 성적관리 올리기는 «점수» 파일을 쓰세요. 저장 안 한 판정은 들어가지 않아요.</p></section>';
  // 도서 목록 관리
  if(!lec) html += rdaBooksHtml_();
  box.innerHTML = html;
}
function rdaScrollTo_(id){ const el = $(id); if(el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
function rdaCandHtml_(cands){
  if(!RDA.cand) RDA.cand = {};
  cands.forEach(r => { if(!(r.id in RDA.cand)) RDA.cand[r.id] = true; });
  const picked = cands.filter(r => RDA.cand[r.id]).length;
  return '<section class="dash-card" id="rdaCandCard"><h2 class="dash-card-title">✅ 인정 후보 <small>한 문장·새 사실·선택 질문 답이 다 있고 ' + READING_MIN_PAGES + '쪽 이상 읽은 기록(예전 칸 기록은 밑줄·질문·글 ' + READING_ESSAY_GOAL + '자) — 골라서 한 번에</small></h2>'
    + (cands.length ? '<div class="rd-cand-tools"><button type="button" class="btn btn-sm" onclick="rdaJudgeCands_(\'인정\')"' + (RDA.busy || !picked ? ' disabled' : '') + '>고른 ' + picked + '개 인정</button>'
      + '<button type="button" class="btn btn-sm btn-ghost" onclick="rdaJudgeCands_(\'보류\')"' + (RDA.busy || !picked ? ' disabled' : '') + '>고른 ' + picked + '개 보류</button>'
      + '<button type="button" class="btn btn-sm btn-ghost" onclick="rdaCandAll_(' + (picked < cands.length) + ')">' + (picked < cands.length ? '모두 고르기' : '모두 빼기') + '</button></div>'
      + '<ul class="rd-cand">' + cands.map(r => '<li><label><input type="checkbox"' + (RDA.cand[r.id] ? ' checked' : '') + ' onchange="rdaCandPick_(\'' + rdEsc_(r.id) + '\', this.checked)">'
        + '<span><b>' + rdEsc_(Number(r.studentId.slice(3)) + '번 ' + r.studentName) + '</b> · ' + rdEsc_(rdBookLabel_(r.title, r.author)) + (rdaPaperOk_(r) ? ' · ' + rdPages_(r) + '쪽' : ' · 글 ' + rdLen_(r.essay) + '자') + '</span></label>'
        + '<details><summary>내용 보기</summary>' + rdaRecDetail_(r) + '</details></li>').join('') + '</ul>'
      : '<p class="dash-hint">지금 인정 후보가 없어요. 판정은 아래 «학생별»에서도 바꿀 수 있어요.</p>')
    + '</section>';
}
function rdaCandPick_(id, on){ if(RDA.cand) RDA.cand[id] = on; rdaRender_(); }
function rdaCandAll_(on){ Object.keys(RDA.cand || {}).forEach(id => { RDA.cand[id] = on; }); rdaRender_(); }
function rdaRecDetail_(r){
  const b = (label, t) => t ? '<p class="rd-d"><span>' + label + '</span>' + rdEsc_(t) + '</p>' : '';
  const page = rdPageText_(r);
  return '<div class="rd-detail">' + b('날짜·쪽', (r.date || '') + (page ? ' · ' + page : ''))
    + b('한 문장', r.summary) + b('새로 안 사실', r.fact) + b(r.choice ? '선택 ' + READING_NUM[r.choice] : '선택 질문', r.answer ? (r.choice ? READING_CHOICES[r.choice - 1] + ' → ' : '') + r.answer : '')
    + b('밑줄', r.underline) + b('질문', r.question) + b('한 줄 평', r.review) + b('글', r.essay) + b('교사 메모', r.memo) + '</div>'; // v198 새 칸 먼저, 옛 칸(v192)은 있는 기록만
}
function rdaStuRowHtml_(s){
  const open = !!RDA.open[s.sid];
  const edited = s.recs.some(rdaEditedAfter_);
  let html = '<tr class="rd-stu-row' + (open ? ' is-open' : '') + '"><td>' + Number(s.sid.slice(1, 3)) + '-' + Number(s.sid.slice(3)) + '</td><td><button type="button" class="rd-name" aria-expanded="' + open + '" onclick="rdaToggle_(\'' + s.sid + '\')">' + rdEsc_(s.name || s.sid) + (edited ? ' <span class="rd-flag" title="판정 뒤 학생이 고친 기록이 있어요">고침</span>' : '') + '</button></td>'
    + '<td>' + s.recs.length + '</td><td>' + s.books.length + '</td><td>' + s.ok + '</td><td>' + (s.hold || '') + '</td><td><b>' + rdaScore_(s.ok) + '</b>'
    + (s.recs.some(r => RDA.pending[r.id] !== undefined) ? ' <span class="rd-flag is-pend" title="아래 «한 번에 저장»을 눌러야 CSV·다른 기기에 반영돼요">저장 전</span>' : '') + '</td></tr>'; // 제미나이 의견: 저장 안 한 판정이 점수에 섞여 보이는 것을 표시
  if(open){
    html += '<tr class="rd-stu-detail"><td colspan="7">' + (s.recs.length ? s.recs.map((r, i) => {
      const j = rdaJudge_(r);
      const seg = ['인정', '보류', ''].map(v => '<button type="button" class="rd-seg' + (j === v ? ' is-on' : '') + '" onclick="rdaSetJudge_(\'' + rdEsc_(r.id) + '\',\'' + v + '\')">' + (v || '안 함') + '</button>').join('');
      return '<div class="rd-rec"><p class="rd-rec-head"><b>' + (i + 1) + '회</b> ' + rdEsc_(rdBookLabel_(r.title, r.author))
        + (rdaEditedAfter_(r) ? ' <span class="rd-flag">판정 뒤 고침</span>' : '') + (RDA.pending[r.id] !== undefined ? ' <span class="rd-flag is-pend">저장 전</span>' : '') + '</p>'
        + '<div class="rd-segs" role="group" aria-label="판정">' + seg + '</div>' + rdaRecDetail_(r) + '</div>';
    }).join('') : '<p class="dash-hint">아직 기록이 없어요.</p>') + '</td></tr>';
  }
  return html;
}
function rdaToggle_(sid){ RDA.open[sid] = !RDA.open[sid]; rdaRender_(); }
function rdaSetJudge_(id, v){
  const r = ((RDA.data || {}).records || []).find(x => x.id === id);
  if(!r) return;
  if((r.judge || '') === v) delete RDA.pending[id]; else RDA.pending[id] = v;
  rdaRender_();
}
function rdaDropPending_(){ RDA.pending = {}; rdaRender_(); }
async function rdaPostJudge_(items){
  if(PREVIEW_MODE || !TOKEN || RDA.busy || !items.length) return false;
  RDA.busy = true; rdaRender_();
  try{
    const res = await fetch(CONFIG.WEBAPP_URL, { method: 'POST', body: JSON.stringify({ action: 'readingJudge', token: TOKEN, items: items }) });
    const data = await res.json();
    if(data.result !== 'success'){ showToast('저장하지 못했어요. ' + (data.message || '')); return false; }
    const map = {}; items.forEach(it => { map[it.id] = it.judge; });
    (RDA.data.records || []).forEach(r => { if(r.id in map){ r.judge = map[r.id]; r.judgedBy = map[r.id] ? TEACHER_NAME : ''; r.judgedAt = map[r.id] ? new Date().toISOString() : ''; } });
    items.forEach(it => { delete RDA.pending[it.id]; if(RDA.cand) delete RDA.cand[it.id]; });
    showToast('판정 ' + items.length + '개를 저장했어요.');
    return true;
  }catch(e){
    showToast('저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
    return false;
  }finally{
    RDA.busy = false; rdaRender_();
  }
}
function rdaJudgeCands_(v){
  const ids = Object.keys(RDA.cand || {}).filter(id => RDA.cand[id]);
  const recs = ((RDA.data || {}).records || []).filter(r => ids.includes(r.id) && rdaIsCandidate_(r) && rdaInBan_(r.studentId));
  return rdaPostJudge_(recs.map(r => ({ id: r.id, judge: v })));
}
function rdaSavePending_(){
  return rdaPostJudge_(Object.keys(RDA.pending).map(id => ({ id: id, judge: RDA.pending[id] })));
}
/* v208 점수 CSV = 백엔드 uploadPerfScores(95_perf_score.gs)가 읽는 rows 순서 그대로.
 * 앞 10칸 = rows 한 줄 [학번, 이름, 점수, 반영글수, 3점, 2점, 1점, 0점, 작성글수, 비고] → 올리는 스크립트는 slice(0, 10)만 보내면 된다.
 * 11·12칸 = 요청의 title·max(줄마다 같음). 13~15칸 «(교사용) 인정·기록·보류 수»는 올리지 않는 참고 칸(예전 CSV의 정보).
 * 반영·3/2/1/0점·작성 글 칸은 0: 학생 화면 perfIsSimple_은 written·used가 0이어야 «점수형»(독서·클리포)으로 그리고,
 * 0보다 크면 «작성한 글 N개 중 M개를 반영» 패들렛형 문장과 따로 확인 단추가 뜬다(11-30 2-1 독서 올리기도 0으로 보냄).
 * 비고는 학생 점수 카드(perf-sub)에 그대로 보이므로 빈칸 — 학생 화면엔 교사 판정을 0건 보인다(독서 탭 규칙, 11-30 2-1 올리기도 빈칸). 검토자 지적으로 «기록 M회 중 N회 인정»을 뺌.
 * 평가명은 11-30부터 포털에 올린 이름과 같게(«교과 독서»로 올리면 학생 화면에 카드가 하나 더 생긴다). */
const READING_PERF_TITLE = '역사B · 역사 독서 활동';
const RDA_SCORE_CSV_HEADER = ['학번', '이름', '점수', '반영 글 수', '3점 글', '2점 글', '1점 글', '0점 글', '작성 글 수', '비고', '평가명', '만점', '(교사용) 인정 수', '(교사용) 기록 수', '(교사용) 보류 수'];
function rdaScoreCsvRow_(s){
  const ok = s.recs.filter(r => r.judge === '인정').length;
  const hold = s.recs.filter(r => r.judge === '보류').length;
  return [s.sid, s.name, rdaScore_(ok), 0, 0, 0, 0, 0, 0, '', READING_PERF_TITLE, rdaScore_(READING_TARGET), ok, s.recs.length, hold];
}
/* CSV(BOM) — 고른 학년·반, 저장된 판정 기준 */
function rdaCsv_(kind){
  const studs = rdaStudents_();
  let header, rows;
  if(kind === 'books'){
    header = ['학번', '이름', '권수', '독서 목록(도서명(저자))'];
    rows = studs.filter(s => s.recs.length).map(s => [s.sid, s.name, s.books.length, s.books.join(', ')]);
  } else if(kind === 'records'){
    // v198: 종이 양식 칸을 앞에, 옛 칸(v192)은 뒤에(옛 기록만 채워짐)
    header = ['학번', '이름', '회차', '도서명', '저자', '읽은 날짜', '읽은 쪽수', '한 문장', '새로 안 역사적 사실', '선택 질문', '선택 질문 답', '판정', '교사 메모', '작성', '수정',
      '(예전) 시작쪽', '(예전) 끝쪽', '(예전) 밑줄', '(예전) 내 질문', '(예전) 한 줄 평', '(예전) 글', 'ISBN'];
    rows = [];
    studs.forEach(s => s.recs.forEach((r, i) => rows.push([s.sid, s.name, i + 1, r.title, r.author, r.date, rdPages_(r) || '', r.summary, r.fact, rdChoiceText_(r.choice), r.answer, r.judge, r.memo, r.createdAt, r.updatedAt,
      r.pageFrom, r.pageTo, r.underline, r.question, r.review, r.essay, r.isbn])));
  } else {
    header = RDA_SCORE_CSV_HEADER;
    rows = studs.map(rdaScoreCsvRow_);
  }
  if(!rows.length){ showToast('내려받을 기록이 없어요.'); return; }
  const esc = v => { let t = String(v == null ? '' : v); if(/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }; // 엑셀 수식 주입 막기
  const csv = '﻿' + [header].concat(rows).map(r => r.map(esc).join(',')).join('\r\n');
  const banLabel = RDA.ban === 'mine' ? '내담당반' : (RDA.ban ? RDA.ban + '반' : '전체');
  const name = { books: '독서목록', records: '독서기록', score: '독서점수' }[kind] + '_' + rdaGrade_() + '학년_' + banLabel + '_' + rdToday_() + '.csv';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/* 도서 목록 관리 — 한 줄에 한 권 «제목 / 저자 / ISBN / 출판사»(탭으로 나눠도 됨, 엑셀에서 붙여넣기) → 미리보기 → 저장 */
function rdaBooksHtml_(){
  const g = rdaGrade_();
  const books = ((RDA.data || {}).books || []).filter(b => b.grade === g);
  const text = books.map(b => [b.title, b.author, b.isbn, b.publisher].join(' / ').replace(/( \/ )+$/, '') + (b.shown ? '' : ' / / / / 숨김')).join('\n');
  const pv = RDA.bookPreview;
  return '<details class="dash-card cl-collapse rd-books"' + (pv ? ' open' : '') + '><summary><span class="gt-fold-title">📚 ' + g + '학년 추천 도서 목록</span> <small>' + books.length + '권 — 학생 쓰기 창에서 고를 수 있어요</small></summary>'
    + '<div class="cl-collapse-body"><p class="dash-hint">한 줄에 한 권: <b>제목 / 저자 / ISBN / 출판사</b> (엑셀에서 붙여넣으면 탭으로 나뉘어도 돼요). 저장하면 ' + g + '학년 목록이 통째로 바뀌어요. 줄 끝에 «숨김»을 쓰면 학생에게 안 보여요.</p>'
    + '<textarea id="rdaBooksInput" rows="8" class="rd-books-input">' + rdEsc_(pv ? pv.raw : text) + '</textarea>'
    + '<div class="rd-cand-tools"><button type="button" class="btn btn-sm btn-ghost" onclick="rdaBooksPreview_()">미리보기</button>'
    + (pv ? '<button type="button" class="btn btn-sm" onclick="rdaBooksSave_()"' + (RDA.busy ? ' disabled' : '') + '>이대로 ' + pv.books.length + '권 저장</button><button type="button" class="btn btn-sm btn-ghost" onclick="RDA.bookPreview=null; rdaRender_()">취소</button>' : '') + '</div>'
    + (pv ? '<div class="rd-table-wrap"><table class="rd-table"><thead><tr><th>#</th><th>제목</th><th>저자</th><th>ISBN</th><th>출판사</th><th>학생에게</th></tr></thead><tbody>'
      + pv.books.map((b, i) => '<tr><td>' + (i + 1) + '</td><td>' + rdEsc_(b.title) + '</td><td>' + rdEsc_(b.author) + '</td><td>' + rdEsc_(b.isbn) + '</td><td>' + rdEsc_(b.publisher) + '</td><td>' + (b.shown ? '보임' : '숨김') + '</td></tr>').join('')
      + '</tbody></table></div>' + (pv.skipped ? '<p class="dash-hint">제목이 없는 줄 ' + pv.skipped + '개는 뺐어요.</p>' : '') : '')
    + '</div></details>';
}
function rdaParseBooks_(raw){
  const books = []; let skipped = 0;
  String(raw || '').split(/\r?\n/).forEach(line => {
    if(!line.trim()) return;
    const p = (line.indexOf('\t') >= 0 ? line.split('\t') : line.split('/')).map(x => x.trim());
    const hidden = p.some(x => x === '숨김');
    const f = p.filter(x => x !== '숨김');
    if(!f[0]){ skipped++; return; }
    books.push({ title: f[0].slice(0, READING_MAX.title), author: (f[1] || '').slice(0, READING_MAX.author), isbn: (f[2] || '').replace(/[^0-9Xx]/g, ''), publisher: (f[3] || '').slice(0, 60), shown: !hidden });
  });
  return { books: books, skipped: skipped };
}
function rdaBooksPreview_(){
  const raw = $('rdaBooksInput').value;
  const p = rdaParseBooks_(raw);
  if(p.books.length > 100){ showToast('학년마다 100권까지예요.'); return; }
  RDA.bookPreview = { raw: raw, books: p.books, skipped: p.skipped };
  rdaRender_();
}
async function rdaBooksSave_(){
  if(PREVIEW_MODE || !TOKEN || RDA.busy || !RDA.bookPreview) return;
  const g = rdaGrade_();
  RDA.busy = true; rdaRender_();
  try{
    const res = await fetch(CONFIG.WEBAPP_URL, { method: 'POST', body: JSON.stringify({ action: 'readingBooksSave', token: TOKEN, grade: g, books: RDA.bookPreview.books }) });
    const data = await res.json();
    if(data.result !== 'success'){ showToast('저장하지 못했어요. ' + (data.message || '')); return; }
    RDA.data.books = (RDA.data.books || []).filter(b => b.grade !== g).concat(data.books || []);
    RDA.bookPreview = null;
    showToast(g + '학년 도서 목록 ' + data.saved + '권을 저장했어요.');
  }catch(e){
    showToast('저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
  }finally{
    RDA.busy = false; rdaRender_();
  }
}
