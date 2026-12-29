/* ════════════════════════════════════════════════════════
 * 🔐 학생 계정 (v83) — 로그인 비밀번호 관리
 * history26_backend mode=pwAdmin / action=resetStudentPassword·dismissPwRequest·setInitialPassword·setLoginRequired.
 * 비밀번호 자체는 서버에도 해시로만 있어 여기서 보여줄 수 없다. 초기화는 되돌릴 수 없으니 매번 confirm.
 * ════════════════════════════════════════════════════════ */
let PA_DATA = null;
async function dashLoadPwAdmin_(){
  DASH_LOAD.accounts = 'loading'; // v167
  try{
    const data = await fetchJsonRetry_(CONFIG.WEBAPP_URL + '?mode=pwAdmin&token=' + encodeURIComponent(TOKEN));
    if(data.result !== 'success') throw new Error(data.message || '불러오지 못했어요.');
    PA_DATA = data; DASH_LOAD.accounts = 'ready';
    const n = (data.requests || []).length;
    $('paBadge').textContent = n; $('paBadge').style.display = n ? 'inline-block' : 'none';
    dashRenderPwAdmin_();
  }catch(e){
    DASH_LOAD.accounts = 'error';
    $('paRequests').innerHTML = escapeHtml('불러오지 못했어요: ' + e.message + ' (백엔드 v83 재배포 전이면 이 탭은 아직 동작하지 않아요.)') + dashRetryBtn_('dashLoadPwAdmin_()'); // v167 — 다시 시도
  }
}
function fmtPaTime_(v){
  if(!v) return '—';
  const d = new Date(v);
  return isNaN(d) ? '—' : (d.getMonth()+1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
}
function dashRenderPwAdmin_(){
  const d = PA_DATA; if(!d) return;
  const reqs = d.requests || [];
  $('paRequests').innerHTML = !reqs.length ? '대기 중인 요청이 없어요.' :
    '<div class="table-wrap"><table><thead><tr><th>요청 시각</th><th>학번</th><th>적은 이름</th><th>계정 이름</th><th></th></tr></thead><tbody>' +
    reqs.map(r => {
      const diff = r.accountName && r.accountName !== String(r.name).replace(/\s+/g,'');
      return '<tr><td>' + fmtPaTime_(r.timestamp) + '</td><td>' + escapeHtml(r.studentId) + '</td><td>' + escapeHtml(r.name) + '</td>'
        + '<td>' + (r.accountName ? escapeHtml(r.accountName) : '<span class="muted">(아직 로그인 안 함)</span>') + (diff ? ' ⚠️ 이름 다름' : '') + '</td>'
        + '<td class="pa-actions"><button type="button" class="btn btn-sm" data-sid="' + escapeHtml(r.studentId) + '" data-name="' + escapeHtml(r.accountName || r.name) + '" onclick="dashResetPw(this)">초기화</button> '
        + '<button type="button" class="btn btn-ghost btn-sm" onclick="dashDismissPwRequest(this,' + Number(r.row) + ')">무시</button></td></tr>';
    }).join('') + '</tbody></table></div>';
  $('paInitialStatus').textContent = d.initialSet
    ? '설정돼 있어요. 바꾸면 아직 초기 상태인 학생부터 새 값으로 들어와요(이미 자기 비밀번호로 바꾼 학생은 그대로).'
    : '⚠️ 아직 정하지 않았어요 — 정하기 전엔 아무 학생도 처음 로그인을 할 수 없어요.';
  $('paRequiredStatus').textContent = d.loginRequired
    ? '켜져 있어요 — 비밀번호로 로그인한 학생만 기록을 보고 제출할 수 있어요.'
    : '꺼져 있어요 — 옛 화면(학번·이름만)도 아직 제출돼요. 로그인한 학생의 세션은 이미 학번 일치 검사를 받아요.';
  dashRenderPwAccounts_();
}
function dashRenderPwAccounts_(){
  const d = PA_DATA; if(!d) return;
  const q = $('paSearch').value.trim();
  const list = (d.accounts || []).filter(a => !q || a.studentId.indexOf(q) >= 0 || a.name.indexOf(q.replace(/\s+/g,'')) >= 0);
  const done = (d.accounts || []).filter(a => a.state === '설정').length;
  $('paCount').textContent = '계정 ' + (d.accounts || []).length + '명 · 자기 비밀번호로 바꾼 학생 ' + done + '명';
  $('paSummary').textContent = '· ' + (d.accounts || []).length + '명 (자기 비밀번호 ' + done + '명)'; // v92
  $('paAccounts').innerHTML = !list.length ? '<tr><td colspan="5" class="muted">아직 로그인한 학생이 없어요. (계정은 처음 로그인할 때 생겨요)</td></tr>' :
    list.slice(0, 300).map(a => '<tr><td>' + escapeHtml(a.studentId) + '</td><td>' + escapeHtml(a.name) + '</td>'
      + '<td>' + (a.state === '설정' ? '자기 비밀번호' : '<span class="muted">초기 상태</span>') + '</td>'
      + '<td>' + fmtPaTime_(a.lastLogin) + '</td>'
      + '<td class="pa-actions">' + (a.state === '설정' ? '<button type="button" class="btn btn-ghost btn-sm" data-sid="' + escapeHtml(a.studentId) + '" data-name="' + escapeHtml(a.name) + '" onclick="dashResetPw(this)">초기화</button>' : '') + '</td></tr>').join('');
}
function dashPwPost_(body){ return dashPost_(body, '실패했어요.'); } // v165 — 공용 dashPost_(js/06)로
async function dashResetPw(btn){
  const sid = btn.dataset.sid, name = btn.dataset.name;
  if(!confirm(sid + ' ' + name + ' 학생의 비밀번호를 초기 비밀번호로 되돌릴까요?\n\n그 학생은 모든 기기에서 로그아웃되고, 초기 비밀번호로 들어와 새 비밀번호를 다시 정해요.')) return;
  btn.disabled = true;
  try{
    await dashPwPost_({ action: 'resetStudentPassword', studentIds: [sid] });
    showToast(sid + ' ' + name + ' 학생을 초기화했어요.');
    await dashLoadPwAdmin_();
  }catch(e){ showToast('초기화하지 못했어요: ' + e.message); btn.disabled = false; }
}
async function dashDismissPwRequest(btn, row){
  btn.disabled = true;
  try{ await dashPwPost_({ action: 'dismissPwRequest', row }); await dashLoadPwAdmin_(); }
  catch(e){ showToast('처리하지 못했어요: ' + e.message); btn.disabled = false; }
}
async function dashSetInitialPw(btn){
  const pw = $('paInitialPw').value.trim();
  if(!/^\d{4,12}$/.test(pw)){ showToast('초기 비밀번호는 숫자 4~12자리로 정해 주세요.'); return; }
  if(!confirm('공통 초기 비밀번호를 지금 적은 값으로 저장할까요?\n저장하면 이 화면에서도 다시 볼 수 없으니 따로 적어 두세요.')) return;
  btn.disabled = true;
  try{
    await dashPwPost_({ action: 'setInitialPassword', password: pw });
    $('paInitialPw').value = '';
    showToast('초기 비밀번호를 저장했어요.');
    await dashLoadPwAdmin_();
  }catch(e){ showToast('저장하지 못했어요: ' + e.message); }
  finally{ btn.disabled = false; }
}
async function dashSetLoginRequired(btn, on){
  if(on && !confirm('로그인 필수를 켤까요?\n\n비밀번호로 로그인하지 않은 화면(로그인 연결이 없는 옛 웹앱 포함)의 제출·조회가 바로 막혀요.')) return;
  btn.disabled = true;
  try{
    await dashPwPost_({ action: 'setLoginRequired', on });
    showToast(on ? '로그인 필수를 켰어요.' : '로그인 필수를 껐어요.');
    await dashLoadPwAdmin_();
  }catch(e){ showToast('바꾸지 못했어요: ' + e.message); }
  finally{ btn.disabled = false; }
}
async function dashResetAllPw(btn){
  const n = PA_DATA ? (PA_DATA.accounts || []).length : 0;
  const typed = prompt('모든 학생(' + n + '명)의 비밀번호를 초기화해요. 모두 로그아웃되고 되돌릴 수 없어요.\n계속하려면 "전체 초기화"라고 적어 주세요.');
  if(typed !== '전체 초기화') { if(typed !== null) showToast('입력이 달라서 취소했어요.'); return; }
  btn.disabled = true;
  try{
    const r = await dashPwPost_({ action: 'resetStudentPassword', all: true });
    showToast(r.reset + '명을 초기화했어요.');
    await dashLoadPwAdmin_();
  }catch(e){ showToast('초기화하지 못했어요: ' + e.message); }
  finally{ btn.disabled = false; }
}

/* v101 — 학생이 응답한 뒤 점수가 바뀌었는지(응답 때 점수 ≠ 지금 점수). */
function perfAdminChanged_(r){
  return !!r.response && r.answeredScore !== '' && r.answeredScore != null && Number(r.answeredScore) !== Number(r.score);
}
/* ── 학기말 성적 (교사, v136) — 지필 점수(exams)와 수행평가 점수(PERF_ADMIN_ROWS)를 합쳐 반별 표·성취도 분포·피드백을 보여 주고
 * 학생 공개(setExamScoreShow)를 켜고 끈다. 합계·성취도 계산은 학생 화면과 같은 GRADE_TARGET·perfSemesterGrade_(04)를 쓴다. ── */
let SEM_ADMIN = { exams: [], show: 'OFF' };
function semAdminRows_(){
  const perfBy = {};
  PERF_ADMIN_ROWS.forEach(r => { const p = perfBy[r.studentId] = perfBy[r.studentId] || { got: 0, max: 0 }; p.got += Number(r.score) || 0; p.max += Number(r.max) || 0; });
  return SEM_ADMIN.exams.map(e => {
    const cfg = CONFIG.GRADE_TARGET && CONFIG.GRADE_TARGET[Number(String(e.studentId).slice(0, 1))];
    const p = perfBy[e.studentId];
    if(!cfg || !p || !p.max) return Object.assign({}, e, { perfGot: p ? p.got : null, total: null, grade: '' });
    const total = Math.round((Math.round(p.got / p.max * cfg.perfWeight * 100) / 100 + Math.round(e.score / e.max * cfg.examWeight * 100) / 100) * 100) / 100;
    return Object.assign({}, e, { perfGot: p.got, total, grade: perfSemesterGrade_(cfg, total) });
  }).sort((a, b) => a.studentId.localeCompare(b.studentId));
}
// v138 — 효니 «디자인 이따위로»: 알약 줄·select·표 안 펼치기를 걷고, 공개 상태 띠 → 숫자 3칸 → 반별 성취도 막대(누르면 그 반) → 반 탭 → 학생 표(성취도 색 배지, 피드백은 팝업).
let SEM_BAN = '';
const SEM_GRADES = ['A', 'B', 'C', 'D', 'E'];
function semBanName_(k){ return (SEM_MULTI ? Number(k.slice(0, 1)) + '-' : '') + Number(k.slice(1)) + '반'; }
let SEM_MULTI = false;
function semAvg_(rs, key){ const v = rs.map(r => r[key]).filter(n => n != null && !isNaN(n)); return v.length ? Math.round(v.reduce((s, n) => s + Number(n), 0) / v.length * 10) / 10 : null; }
function semDistBar_(label, rs, k, active){
  const n = rs.length || 1;
  const segs = SEM_GRADES.map(g => { const c = rs.filter(r => r.grade === g).length; return c ? '<i class="sem-g' + g + '" style="--w:' + (c / n * 100) + '%" title="' + g + ' ' + c + '명">' + (c / n >= 0.08 ? g + ' ' + c : '') + '</i>' : ''; }).join('');
  const tag = k ? 'button type="button" onclick="semPickBan_(\'' + k + '\')"' : 'div';
  return '<' + tag + ' class="sem-dist-row' + (active ? ' is-on' : '') + '"><span class="sem-dist-label">' + label + '</span><span class="sem-dist-bar">' + segs + '</span><span class="sem-dist-avg">' + (semAvg_(rs, 'total') == null ? '–' : semAvg_(rs, 'total')) + '</span></' + (k ? 'button' : 'div') + '>';
}
function semPickBan_(k){ SEM_BAN = k; SEM_TABLE_OPEN = true; dashRenderSemAdmin_(); } // v188 — 반을 고르면 학생 표를 펼친다
function semFeedbackOpen_(sid){
  const r = semAdminRows_().find(x => x.studentId === sid);
  if(!r) return;
  const areas = (r.areas || []).map(a => '<li><span>' + escapeHtml(a.name) + '</span><span class="sem-bar"><i style="--w:' + (a.max ? a.got / a.max * 100 : 0) + '%"></i></span><span class="sem-area-num">' + a.got + '/' + a.max + '</span></li>').join('');
  perfModalOpen_(sid + ' ' + r.name, '학기말 성적 · 학생 화면과 같은 내용',
    '<div class="sem-fb-sum"><span>합계 <b>' + (r.total == null ? '–' : r.total) + '</b></span><span class="sem-badge sem-g' + escapeHtml(r.grade || 'x') + '">' + escapeHtml(r.grade || '–') + '</span></div>'
    + (areas ? '<p class="sem-sec">단원별 기말고사 점수</p><ul class="sem-areas">' + areas + '</ul>' : '')
    + '<p class="sem-sec">공부 길잡이</p>' + (String(r.feedback || '').trim() ? '<div class="sem-fb">' + String(r.feedback).split('\n').filter(l => l.trim()).map(l => {
      const m = l.match(/^(\S+\s[^:]{1,8}):\s*(.*)$/); // 학생 화면(perfSemesterHtml_)과 같게 머리말 굵게
      return '<p class="sem-fb-line">' + (m ? '<b>' + escapeHtml(m[1]) + '</b> ' + escapeHtml(m[2]) : escapeHtml(l)) + '</p>';
    }).join('') + '</div>' : '<p class="dash-hint">피드백 문장이 없어요.</p>'));
}
/* v188 — 고른 학년(GRADES_YEAR)만 보인다. 반 탭·학생 표는 «학생 표 보기» 묶음 안에(누를 때만 펼침, 반별 막대를 누르면 펼쳐짐). */
let SEM_TABLE_OPEN = false;
function dashRenderSemAdmin_(){
  const box = $('semAdminBox');
  if(!box) return;
  const all = semAdminRows_();
  const list = gradesYearRows_(all);
  const fold = $('semFold'), note = $('semFoldNote');
  box.classList.remove('dash-hint');
  // 지필 점수는 3학년만 올라온다 — 고른 학년에 없으면 묶음째 숨긴다(3학년인데 하나도 없으면 안내만)
  if(fold) fold.style.display = (list.length || (GRADES_YEAR === '3' && !all.length)) ? '' : 'none';
  if(!list.length){ box.innerHTML = '<p class="dash-hint">올라온 지필평가 점수가 없어요.</p>'; if(note) note.textContent = ''; return; }
  const on = SEM_ADMIN.show === 'ON';
  if(note) note.innerHTML = '<span class="gt-dot' + (on ? ' is-on' : '') + '"></span>' + (on ? '학생 화면에 공개 중' : '비공개') + ' · ' + list.length + '명';
  const bans = [...new Set(list.map(r => r.studentId.slice(0, 3)))].sort();
  if(!bans.includes(SEM_BAN)) SEM_BAN = bans[0];
  const byBan = k => list.filter(r => r.studentId.slice(0, 3) === k);
  const rows = byBan(SEM_BAN);
  const fmt = n => n == null ? '–' : String(Math.round(n * 10) / 10);
  const grades = [...new Set(bans.map(k => Number(k.slice(0, 1))))];
  SEM_MULTI = grades.length > 1;
  box.innerHTML = '<div class="sem-status' + (on ? ' is-on' : '') + '"><span class="sem-status-dot"></span><span class="sem-status-text"><b>' + (on ? '학생 화면에 공개 중' : '학생 화면에는 아직 비공개') + '</b><small>' + escapeHtml(list[0].title) + ' · ' + grades.join('·') + '학년 ' + list.length + '명</small></span>'
    + '<button type="button" class="btn btn-sm' + (on ? ' btn-ghost' : '') + '" onclick="dashSetSemShow_(this,\'' + (on ? 'OFF' : 'ON') + '\')">' + (on ? '숨기기' : '공개하기') + '</button></div>'
    + '<div class="sem-kpis"><div><small>평균 합계</small><b>' + fmt(semAvg_(list, 'total')) + '</b></div><div><small>평균 기말고사</small><b>' + fmt(semAvg_(list, 'score')) + '</b></div><div><small>A·B 성취도</small><b>' + list.filter(r => r.grade === 'A' || r.grade === 'B').length + '<em>명</em></b></div></div>'
    + '<p class="sem-sec">반별 성취도 <span class="sem-legend">' + SEM_GRADES.map(g => '<i class="sem-g' + g + '"></i>' + g).join(' ') + '</span><span class="sem-dist-head">평균</span></p>'
    + '<div class="sem-dist">' + semDistBar_('전체', list, '', false) + bans.map(k => semDistBar_(semBanName_(k), byBan(k), k, SEM_TABLE_OPEN && k === SEM_BAN)).join('') + '</div>'
    + '<details class="perf-grp gt-sub" id="semStuFold"' + (SEM_TABLE_OPEN ? ' open' : '') + ' ontoggle="SEM_TABLE_OPEN = this.open"><summary>학생 표 보기 <span class="perf-grp-note">' + bans.length + '개 반 ' + list.length + '명 · 반별 · 피드백</span></summary><div class="perf-grp-body">'
    + '<div class="sem-tabs" role="tablist">' + bans.map(k => '<button type="button" role="tab" aria-selected="' + (k === SEM_BAN) + '" class="sem-tab' + (k === SEM_BAN ? ' is-on' : '') + '" onclick="semPickBan_(\'' + k + '\')">' + semBanName_(k) + '</button>').join('') + '</div>'
    + '<div class="perf-stat-wrap"><table class="sem-table"><thead><tr><th>번호</th><th class="l">이름</th><th>수행</th><th>기말</th><th>합계</th><th>성취도</th><th></th></tr></thead><tbody>'
    + rows.map(r => '<tr><td>' + Number(r.studentId.slice(3)) + '</td><td class="l">' + escapeHtml(r.name) + '</td><td>' + fmt(r.perfGot) + '</td><td>' + fmt(r.score)
      + '</td><td class="sem-total-cell">' + (r.total == null ? '–' : String(r.total)) + '</td><td><span class="sem-badge sem-g' + escapeHtml(r.grade || 'x') + '">' + escapeHtml(r.grade || '–') + '</span></td>'
      + '<td><button type="button" class="sem-fb-btn" onclick="semFeedbackOpen_(\'' + escapeHtml(r.studentId) + '\')">피드백</button></td></tr>').join('')
    + '</tbody></table></div></div></details>';
}
async function dashSetSemShow_(btn, status){
  if(status === 'ON' && !confirm('3학년 학생들이 포털에서 학기말 성적·성취도·피드백을 보게 돼요. 공개할까요?')) return;
  btn.disabled = true;
  try{
    const data = await dashPost_({ action: 'setExamScoreShow', status }, '저장 실패');
    SEM_ADMIN.show = data.status;
    dashRenderSemAdmin_(); gradesRenderTodo_(); // v188 — 할 일 줄의 공개 상태도
    showToast(data.status === 'ON' ? '학생 화면에 공개했어요.' : '학생 화면에서 숨겼어요.');
  }catch(e){
    btn.disabled = false;
    showToast('바꾸지 못했어요: ' + e.message);
  }
}
/* ── 성적관리 탭 학년 고르기 (v188) — 2026-11-23 효니 «엉망이다». 2학기 말 2학년 미응시·채점이 몰려 학년을 먼저 고르고
 * «지금 할 일» 한 줄을 맨 위에 둔다. 고른 학년은 이 기기에 기억(dash_grades_year). 데이터는 전 학년 그대로 받고 화면만 거른다. ── */
let GRADES_YEAR = store.get('dash_grades_year') === '3' ? '3' : '2';
let PERF_MISSING_ERR = '';
let PERF_STU_OPEN = false;
let PERF_STU_BAN = '', PERF_STU_TITLE = ''; // v204 — 학생별 점수·조정에서 고른 반·평가(다시 그려도 유지, ''=평가 전체)
function gradesYearRows_(rows){ return (rows || []).filter(r => String(r.studentId).charAt(0) === GRADES_YEAR); }
/* 점수 조정·확인 완료 뒤: 학생 목록만 다시 그리던 것(v98~v101)에 더해 «지금 할 일» 숫자·학기말 합계·묶음 요약도 맞춘다.
 * 현황 표(dashRenderPerfStatus_)는 다시 그리지 않는다 — 학생별 점수·조정에서 고른 반·필터가 풀리기 때문(↻ 새로고침이 맞춘다). */
function gradesSyncAfterEdit_(){ dashRenderSemAdmin_(); gradesRenderTodo_(); }
function gradesPickYear_(y){ GRADES_YEAR = y; store.set('dash_grades_year', y); gradesRenderAll_(); }
/* v206 — «학생별 점수·조정» 묶음 보이기/숨기기. 숨길 땐 안의 고르기·카드도 비워 옛 학년·옛 로그인 것이 남지 않게 한다. */
function perfStuFoldShow_(on){
  const f = $('perfStuFold'); if(!f) return;
  f.style.display = on ? '' : 'none';
  if(!on){ if($('perfStuFilters')) $('perfStuFilters').innerHTML = ''; if($('perfStudentBox')) $('perfStudentBox').innerHTML = ''; }
}
function gradesPaintYear_(){
  document.querySelectorAll('#panelGrades .gt-year').forEach(b => { const on = b.dataset.year === GRADES_YEAR; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
}
function gradesRenderAll_(){
  gradesPaintYear_();
  // 현황 조회가 실패한 채면 오류·«다시 시도»를 덮지 않는다(검토 2026-11-23 재현: 학년을 바꾸면 «점수 없음»으로 덮였음). 미응시자만 학년에 맞춘다
  if(DASH_LOAD.grades === 'error'){ perfMissingRender_(); perfShowRender_(); perfStuFoldShow_(false); return; } // v196 — 오류면 공개 띠도 숨김(옛 학년 띠가 남지 않게) · v206 학생별 묶음도
  dashRenderSemAdmin_(); dashRenderPerfStatus_(); perfMissingRender_(); gradesRenderTodo_(); perfShowRender_();
}
/* ── 수행평가 점수 학년별 공개 (v196, 2026-11-30) — 효니 «점수는 미리 넣고 공개는 내일». 백엔드 PERF_SCORE_SHOW(학년별 ON/OFF, 없는 학년 = ON).
 * 고른 학년에 올라온 점수가 있으면 «지금 할 일» 아래 띠에 상태와 단추를 보인다. 누르면 앱 안 확인 창 → setPerfScoreShow → 다시 읽기. ── */
let PERF_SHOW = {};
let PERF_SHOW_PENDING = null;
function perfShowOn_(g){ return PERF_SHOW[String(g)] !== 'OFF'; }
function perfShowRender_(){
  const box = $('perfShowCard'); if(!box) return;
  const n = gradesYearRows_(PERF_ADMIN_ROWS).length;
  if(DASH_LOAD.grades !== 'ready' || !n){ box.style.display = 'none'; box.innerHTML = ''; return; }
  const on = perfShowOn_(GRADES_YEAR);
  const titles = [...new Set(gradesYearRows_(PERF_ADMIN_ROWS).map(r => r.title))];
  box.style.display = ''; // v206 — 'block'이 CSS flex(글·단추 한 줄)를 덮어 단추가 아랫줄로 떨어지고 카드가 두 배로 컸다
  box.className = 'gt-pshow' + (on ? ' is-on' : '');
  box.innerHTML = '<div class="gt-pshow-text"><b>' + (on ? '🟢 ' + GRADES_YEAR + '학년 수행평가 점수 — 학생에게 보이는 중' : '🔒 ' + GRADES_YEAR + '학년 수행평가 점수 — 아직 학생에게 안 보여요') + '</b>'
    + '<span class="gt-pshow-sub">올라온 평가 ' + titles.length + '개 · 점수 ' + n + '칸. 학생은 포털 «수행평가 점수 확인하기»에서 봐요.</span></div>'
    + (dashIsLecturer_ && dashIsLecturer_() ? '' : '<button type="button" class="btn btn-sm' + (on ? ' btn-ghost' : '') + '" onclick="perfShowAsk_(\'' + (on ? 'OFF' : 'ON') + '\')">' + (on ? '학생에게 숨기기' : '학생에게 공개하기') + '</button>');
}
function perfShowAsk_(status){
  if(typeof PREVIEW_MODE !== 'undefined' && PREVIEW_MODE){ showToast('미리보기라 바꾸지 않았어요.'); return; }
  const g = GRADES_YEAR, titles = [...new Set(gradesYearRows_(PERF_ADMIN_ROWS).map(r => r.title))];
  PERF_SHOW_PENDING = { grade: g, status };
  $('perfShowConfirmTitle').textContent = status === 'ON' ? '🟢 ' + g + '학년 점수 공개' : '🔒 ' + g + '학년 점수 숨기기';
  $('perfShowConfirmDesc').textContent = status === 'ON'
    ? g + '학년 학생이 포털에서 자기 수행평가 점수(' + titles.join(' · ') + ')를 보고 «이상 없음/이상 있음»을 누를 수 있게 돼요.'
    : g + '학년 학생 화면에서 수행평가 점수를 숨겨요. 이미 누른 응답은 그대로 남아요.';
  $('perfShowConfirmErr').style.display = 'none';
  const yes = $('perfShowConfirmYes'); yes.disabled = false; yes.textContent = status === 'ON' ? '공개하기' : '숨기기';
  const d = $('perfShowConfirm');
  if(d.showModal){ if(!d.open) d.showModal(); } else d.setAttribute('open', '');
}
function perfShowClose_(){
  const d = $('perfShowConfirm');
  if(d.close && d.open) d.close(); else d.removeAttribute('open');
}
async function dashSetPerfShow_(){
  const p = PERF_SHOW_PENDING; if(!p){ perfShowClose_(); return; }
  if(typeof PREVIEW_MODE !== 'undefined' && PREVIEW_MODE){ perfShowClose_(); return; }
  const yes = $('perfShowConfirmYes');
  yes.disabled = true; yes.textContent = '바꾸는 중…';
  try{
    const data = await dashPost_({ action: 'setPerfScoreShow', grade: p.grade, status: p.status }, '바꾸지 못했어요.');
    if(data.status !== p.status) throw new Error('저장된 값이 달라요. 새로고침해 주세요.');
    PERF_SHOW = data.perfShow || PERF_SHOW; PERF_SHOW_PENDING = null;
    perfShowClose_(); perfShowRender_();
    showToast(p.status === 'ON' ? p.grade + '학년 학생에게 공개했어요.' : p.grade + '학년 학생 화면에서 숨겼어요.');
  }catch(e){
    const el = $('perfShowConfirmErr'); el.textContent = e.message || '바꾸지 못했어요.'; el.style.display = 'block';
    yes.disabled = false; yes.textContent = p.status === 'ON' ? '공개하기' : '숨기기';
  }
}
/* «지금 할 일» 한 줄: 미응시 몇 명 몇 건 · 재확인 대기 · 이상 있음(확인 전) · 안 누름 · 학기말 공개 상태. 0인 것은 흐리게, 누르면 그 자리로 간다. */
function gradesGo_(id, openId){
  const o = openId && $(openId); if(o) o.open = true;
  const el = $(id); if(el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function gradesRenderTodo_(){
  const box = $('gradesTodo'); if(!box) return;
  if(DASH_LOAD.grades === 'loading'){ box.innerHTML = '<p class="dash-hint">불러오는 중…</p>'; return; }
  const chip = (n, label, onclick, tone) => n
    ? '<button type="button" class="gt-chip ' + (tone || '') + '" onclick="' + onclick + '">' + label + '</button>'
    : '<span class="gt-chip is-zero">' + label + '</span>';
  const parts = [];
  if(PERF_MISSING_ERR) parts.push('<button type="button" class="gt-chip is-warn" onclick="perfMissingOpen_()">📝 미응시자 못 불러옴 · 다시</button>');
  else {
    const g = perfMissingGroups_(gradesYearRows_(PERF_MISSING_LAST && PERF_MISSING_LAST.rows)), ks = Object.keys(g);
    const n = ks.reduce((t, k) => t + g[k].length, 0), m = ks.reduce((t, k) => t + g[k].reduce((u, s) => u + s.titles.length, 0), 0);
    parts.push(chip(n, n ? '📝 미응시 <b>' + n + '명 · ' + m + '건</b>' : '📝 미응시 없음', "gradesGo_('perfMissCard')", 'is-warn'));
  }
  const rows = gradesYearRows_(PERF_ADMIN_ROWS);
  if(rows.length){
    const by = { none: 0, wait: 0, ask: 0, askTodo: 0 };
    rows.forEach(r => { const st = perfStatusOf_(r); if(st === 'none') by.none++; else if(st === 'wait') by.wait++; else if(st === 'ask'){ by.ask++; if(!r.checked) by.askTodo++; } });
    parts.push(chip(by.wait, '🔔 재확인 대기 <b>' + by.wait + '</b>', "gradesGo_('perfFold','perfFold')", 'is-warn'));
    parts.push(chip(by.ask, '⚠️ 이상 있음 <b>' + by.ask + '</b>' + (by.ask ? (by.askTodo ? ' (확인 전 ' + by.askTodo + ')' : ' (모두 확인)') : ''), "gradesGo_('perfFold','perfFold')", by.askTodo ? 'is-warn' : ''));
    parts.push(chip(by.none, '❔ 안 누름 <b>' + by.none + '</b>', "perfNoneOpen_('')", ''));
  } else if(DASH_LOAD.grades === 'ready') parts.push('<span class="gt-chip is-zero">✅ 점수 확인: 올라온 점수 없음</span>');
  const sem = gradesYearRows_(SEM_ADMIN.exams);
  if(sem.length) parts.push('<button type="button" class="gt-chip" onclick="gradesGo_(\'semFold\',\'semFold\')"><span class="gt-dot' + (SEM_ADMIN.show === 'ON' ? ' is-on' : '') + '"></span>학기말 성적 ' + (SEM_ADMIN.show === 'ON' ? '공개 중' : '비공개') + '</button>');
  box.innerHTML = '<p class="gt-todo-label">' + GRADES_YEAR + '학년 · 지금 할 일</p><div class="gt-chips">' + parts.join('') + '</div>';
}
/* ── 수행평가 점수 확인 현황 (교사, v96) — 반별 응답 수와 "이상 있음" 학생 목록.
 * v188: 불러오기(dashLoadPerfStatus_)와 그리기(dashRenderPerfStatus_)를 나누고 미응시자(mode=perfMissing)도 같이 읽는다. ── */
async function dashLoadPerfStatus_(){
  const box = $('perfAdminBox');
  box.textContent = '불러오는 중…';
  DASH_LOAD.grades = 'loading'; // v167
  gradesPaintYear_(); gradesRenderTodo_();
  const missP = perfMissingLoad_(); // v188 — 따로 실패해도 현황은 그린다(이 약속은 거부되지 않는다)
  try{
    const res = await fetch(CONFIG.WEBAPP_URL + '?mode=perfScoreAdmin&token=' + encodeURIComponent(TOKEN));
    const data = await res.json();
    if(data.result !== 'success') throw new Error(data.message || '조회 실패');
    PERF_ADMIN_ROWS = data.rows || [];
    SEM_ADMIN = { exams: data.exams || [], show: data.examShow || 'OFF' }; // v136
    PERF_SHOW = (data.perfShow && typeof data.perfShow === 'object') ? data.perfShow : {}; // v196 — 옛 백엔드(perfShow 없음)면 빈 값 = 전 학년 공개로 보임
    await missP;
    DASH_LOAD.grades = 'ready';
    gradesRenderAll_();
  }catch(e){
    DASH_LOAD.grades = 'error';
    box.innerHTML = escapeHtml('❌ 현황을 불러오지 못했어: ' + e.message) + dashRetryBtn_('dashLoadPerfStatus_()'); // v167 — 다시 시도
    if($('semAdminBox') && /불러오는 중/.test($('semAdminBox').textContent)) $('semAdminBox').textContent = '❌ 학기말 성적을 불러오지 못했어: ' + e.message; // v136
    if($('perfFold')) $('perfFold').open = true; // v188 — 오류가 접힌 채 숨지 않게
    await missP; perfMissingRender_();
    $('gradesTodo').innerHTML = '<p class="dash-hint">' + escapeHtml('❌ 성적 현황을 불러오지 못했어: ' + e.message) + '</p>' + dashRetryBtn_('dashLoadPerfStatus_()');
  }
}
function dashRenderPerfStatus_(){
  const box = $('perfAdminBox'), note = $('perfFoldNote');
  if(!box) return;
  box.classList.remove('dash-hint');
  const rows = gradesYearRows_(PERF_ADMIN_ROWS);
  if(!rows.length){
    box.innerHTML = '<p class="dash-hint">' + GRADES_YEAR + '학년은 올라온 수행평가 점수가 없어요.</p>';
    if(note) note.textContent = '올라온 점수 없음';
    perfStuFoldShow_(false); // v206
    return;
  }
  const byBan = {};
  rows.forEach(r => { (byBan[r.studentId.slice(0, 3)] = byBan[r.studentId.slice(0, 3)] || []).push(r); });
  const banKeys = Object.keys(byBan).sort();
  const titles = Array.from(new Set(rows.map(r => r.title))); // v204 — 평가가 여럿이면 숫자는 «학생×평가» 칸 수
  const multi = titles.length > 1;
  const banPick = banKeys.indexOf(PERF_STU_BAN) >= 0 ? PERF_STU_BAN : (banKeys[0] || ''); // 기억한 반이 이 학년에 없으면 첫 반만 보여 주고 기억은 그대로
  // v101: 응답한 뒤 점수가 바뀐 학생은 «재확인 대기»로 따로 센다(학생이 새 점수를 다시 눌러야 풀림). 한 행 합계 = 학생 수.
  const head = '<tr><th class="l">반</th><th>' + (multi ? '점수 칸<br><small>학생×평가 ' + titles.length + '개</small>' : '학생 수') + '</th><th>이상 없음</th><th>이상 있음</th><th>재확인 대기</th><th>아직 안 누름</th></tr>';
  const trs = banKeys.map(k => {
    const list = byBan[k];
    const wait = list.filter(perfAdminChanged_).length;
    const ok = list.filter(r => r.response === '이상 없음' && !perfAdminChanged_(r)).length;
    const ask = list.filter(r => r.response === '이상 있음' && !perfAdminChanged_(r)).length;
    return '<tr><td class="l">' + perfBanName_(k) + '</td><td>' + list.length + '</td><td>' + ok
      + '</td><td>' + ask + '</td><td' + (wait ? ' class="perf-wait"' : '') + '>' + wait + '</td><td>' + perfNoneCell_(k, list.length - ok - ask - wait) + '</td></tr>'; // v107: 아직 안 누름 숫자를 누르면 명단 팝업
  }).join('');
  const asks = rows.filter(r => r.response === '이상 있음' && !perfAdminChanged_(r)).sort((a, b) => a.studentId.localeCompare(b.studentId));
  const changed = rows.filter(perfAdminChanged_).sort((a, b) => a.studentId.localeCompare(b.studentId));
  const noneAll = rows.filter(r => !r.response).length; // v107
  const noneStu = new Set(rows.filter(r => !r.response).map(r => r.studentId)).size; // v204 — 평가가 여럿이면 학생 수와 건수가 다르다
  if(note) note.textContent = '응답 ' + (rows.length - noneAll) + '/' + rows.length + ' · 이상 있음 ' + asks.length + ' · 재확인 ' + changed.length;
  // v188: 반별 응답 칩(v105)은 바로 아래 표와 같은 숫자라 뺐다. 미응시자 단추(v175)는 위 미응시자 카드로 옮겼다.
  box.innerHTML = '<div class="gt-tools"><button type="button" class="perf-askbtn perf-askbtn-ov" onclick="perfOverviewOpen_(\'\')">🗂️ 반별 한눈에 보기</button><button type="button" class="perf-askbtn perf-askbtn-none" onclick="perfNoneOpen_(\'\')">👀 아직 안 누른 학생 (' + noneStu + '명' + (multi && noneAll !== noneStu ? ' · ' + noneAll + '건' : '') + ')</button></div>'
    + '<div class="perf-stat-wrap"><table class="grade-table perf-stat">' + head + trs + '</table></div>'
    + (changed.length ? '<p class="dash-section-title">🔔 점수가 바뀌어 재확인 대기 (' + changed.length + '명)</p>' // v101
        + '<p class="dash-hint">응답 뒤에 점수가 바뀐 학생이에요. 학생 화면에 «점수가 달라졌어요» 안내가 뜨고, 새 점수를 보고 다시 누르면 이 목록에서 빠져요.</p>'
        + '<div class="perf-asklist">' + changed.map(r => '<button type="button" class="perf-askbtn perf-askbtn-wait" onclick="perfOpenEvidence_(' + perfRowIdx_(r) + ')">' // v204 행 번호로
        + escapeHtml(r.studentId + ' ' + r.name + ' ' + r.answeredScore + '→' + r.score + '점') + (multi ? '<small class="perf-ttl">' + escapeHtml(perfShortTitle_(r.title)) + '</small>' : '') + '</button>').join('') + '</div>' : '')
    + '<p class="dash-section-title">⚠️ 이상 있음 (' + asks.length + (multi ? '건' : '명') + ')</p>'
    + (asks.length ? '<p class="dash-hint">확인 완료 ' + asks.filter(r => r.checked).length + ' / ' + asks.length + (multi ? '건 · 누르면 그 평가의 근거가 열려요' : '명') + '</p>' // v99
        + '<div class="perf-asklist">' + asks.map(r => '<button type="button" id="perfAsk_' + perfRowIdx_(r) + '" class="perf-askbtn' + (r.checked ? ' is-checked' : '') + '" onclick="perfOpenEvidence_(' + perfRowIdx_(r) + ')">'
        + perfAskLabelHtml_(r, multi) + '</button>').join('') + '</div>' : '<p class="dash-hint">없어요.</p>');
  // v206 — 학생별 점수·조정은 index.html의 같은 단계 묶음(#perfStuFold)에 고르기만 채운다(예전엔 이 현황 묶음 안에 또 접혀 있었다)
  const sf = $('perfStuFilters');
  if(sf) sf.innerHTML = '<select id="perfBanSel" onchange="PERF_STU_BAN = this.value; dashRenderPerfStudents_()" aria-label="반 고르기">'
    + banKeys.map(k => '<option value="' + k + '"' + (k === banPick ? ' selected' : '') + '>' + perfBanName_(k) + '</option>').join('')
    + '</select>'
    + (multi ? '<select id="perfTitleSel" onchange="PERF_STU_TITLE = this.value; dashRenderPerfStudents_()" aria-label="평가 고르기"><option value="">평가 전체</option>' // v204
      + titles.map(t => '<option value="' + escapeHtml(t) + '"' + (t === PERF_STU_TITLE ? ' selected' : '') + '>' + escapeHtml(perfShortTitle_(t)) + '</option>').join('') + '</select>' : '');
  if($('perfStuNote')) $('perfStuNote').textContent = '반' + (multi ? '·평가' : '') + '를 골라 한 학생씩';
  perfStuFoldShow_(true);
  dashRenderPerfStudents_();
}
/* v97 — 이상 있음 학생 한 명의 점수 산출 근거 팝업 (교사 전용, mode=perfEvidenceAdmin). 학생 화면에는 이 데이터가 내려가지 않는다.
 * 순서: ① 점수 산출 근거(글 수·3/2/1/0점 개수·반영 합계) ② 점수별 토글 ③ 글마다 패들렛 원문 + 채점 근거. */
let PERF_EVID_LAST = null;
function perfModalEl_(){
  let m = $('perfModal');
  if(m) return m;
  m = document.createElement('div');
  m.id = 'perfModal'; m.className = 'perf-modal'; m.hidden = true;
  m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'perfModalTitle');
  m.innerHTML = '<div class="perf-modal-card"><div class="perf-modal-top"><h3 class="perf-modal-title" id="perfModalTitle"></h3>'
    + '<button type="button" class="perf-modal-x" aria-label="닫기" onclick="perfModalClose_()">✕</button></div>'
    + '<div class="perf-modal-body" id="perfModalBody"></div></div>';
  m.addEventListener('click', ev => { if(ev.target === m) perfModalClose_(); });
  document.addEventListener('keydown', ev => { if(ev.key === 'Escape' && !m.hidden) perfModalClose_(); });
  document.body.appendChild(m);
  return m;
}
function perfModalClose_(){
  const m = $('perfModal');
  if(m) m.hidden = true;
  document.body.classList.remove('perf-modal-open');
}
function perfModalOpen_(title, sub, html){
  const m = perfModalEl_();
  $('perfModalTitle').innerHTML = escapeHtml(title) + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '');
  $('perfModalBody').innerHTML = html;
  $('perfModalBody').scrollTop = 0;
  m.hidden = false;
  document.body.classList.add('perf-modal-open');
  m.querySelector('.perf-modal-x').focus();
}
/* v98 — 글 첫 줄에서 «어떤 주제의 글인지» 읽어 온다(저장된 주제 칸은 없다). 못 읽으면 첫 줄 앞부분을 그대로 보여 준다. */
function perfTopic_(text){
  const first = String(text || '').trim().split('\n')[0].trim();
  let m;
  if((m = first.match(/^\[이자겸의 사대 수용에 대한 나의 입장:\s*(찬성|반대)\]/))) return '이자겸의 사대 수용 입장 (' + m[1] + ')';
  if((m = first.match(/^최씨정권의 강화도 천도, 나는 \((.+?)\)/))) return '최씨 정권의 강화도 천도 (' + m[1] + ')';
  if((m = first.match(/^1\.\s*\[(.+?)\]/))) return '조선 제도 비유 글 (' + m[1] + ')';
  if((m = first.match(/^\[(.+?)\]/))) return m[1];
  if(/^Q\./.test(first)) return '활동 뒤 질문 답변 — ' + first.replace(/^Q\.\s*/, '').slice(0, 26) + '…';
  if(/^나는 신하 \d의 입장/.test(first)) return '왕권 vs 신권 입장 글 (' + first.slice(0, 12) + '…)';
  return first ? '주제 표시 없음 — ' + first.slice(0, 20) + '…' : '(내용 없음)';
}
/* v107 — «아직 안 누름» 명단 팝업(교사 전용, 읽기 전용이라 PREVIEW_MODE 가드 불필요). 반 키(예 101) 또는 ''(전체)를 받아
 * 반별로 묶어 보여 주고, 복사 버튼은 알림장·메신저에 붙여 쓸 "1학년 1반 (N명): 이름, 이름" 줄을 만든다. 데이터는 PERF_ADMIN_ROWS 그대로(추가 fetch 없음). */
function perfBanName_(k){ return Number(k.slice(0, 1)) + '학년 ' + Number(k.slice(1)) + '반'; }
/* v204 — 2학년은 학생 한 명에 평가가 여러 개(PERF_ADMIN_ROWS 한 행 = 학생×평가). 예전 화면은 학번만으로 행을 찾아
 * «근거 보기»가 늘 글별 근거가 있는 포트폴리오만 열고, «점수 조정»은 그 학생의 첫 평가를 바꿨다(12-01 효니 «포트폴리오만 보이는데»).
 * 이제 단추는 행 번호(PERF_ADMIN_ROWS 위치)를 넘기고, 평가가 여럿인 학년은 단추·칩에 평가 이름을 붙인다. */
function perfRowAt_(i){ return PERF_ADMIN_ROWS[Number(i)] || null; }
function perfRowIdx_(r){ return PERF_ADMIN_ROWS.indexOf(r); }
/* ①②③은 포털 글꼴에서 ⓘ처럼 깨져 보여(v203과 같은 이유) (1)(2)(3)으로 */
function perfShortTitle_(t){ return String(t || '').replace(/^역사[AB]\s*·\s*/, '').replace(/^생각쑥쑥탐구\s*/, '').replace(/[①-⑳]/g, c => '(' + (c.charCodeAt(0) - 0x245F) + ')'); }
function perfMultiTitle_(){ return new Set(gradesYearRows_(PERF_ADMIN_ROWS).map(r => r.title)).size > 1; }
function perfOpenEvidence_(i){ const r = perfRowAt_(i); if(r) dashLoadPerfEvidence_(r.studentId, r.title); }
function perfNoneCell_(k, n){
  return n ? '<button type="button" class="perf-none-num" title="누르면 명단이 열려요" onclick="perfNoneOpen_(\'' + escapeHtml(k) + '\')">' + n + '</button>' : '0';
}
function perfNoneGroups_(ban){
  const g = {};
  PERF_ADMIN_ROWS.filter(r => !r.response && (ban ? r.studentId.slice(0, 3) === ban : r.studentId.charAt(0) === GRADES_YEAR)).forEach(r => {
    (g[r.studentId.slice(0, 3)] = g[r.studentId.slice(0, 3)] || []).push(r);
  });
  Object.keys(g).forEach(k => g[k].sort((a, b) => a.studentId.localeCompare(b.studentId)));
  return g;
}
function perfNoneOpen_(ban){
  const g = perfNoneGroups_(ban), keys = Object.keys(g).sort();
  const total = keys.reduce((n, k) => n + g[k].length, 0);
  /* v204 — 평가가 여럿인 학년은 한 학생이 여러 건이라 «명»은 학생 수, 건수는 따로(복사 숫자와 맞춤) */
  const stuN = list => new Set(list.map(r => r.studentId)).size;
  const multi = perfMultiTitle_();
  const allRows = PERF_ADMIN_ROWS.filter(r => ban ? r.studentId.slice(0, 3) === ban : r.studentId.charAt(0) === GRADES_YEAR); // v188 — 전체 = 고른 학년
  const all = stuN(allRows), totalStu = keys.reduce((n, k) => n + stuN(g[k]), 0);
  const title = (ban ? perfBanName_(ban) + ' ' : GRADES_YEAR + '학년 ') + '아직 안 누른 학생 ' + totalStu + '명' + (multi && total !== totalStu ? ' (' + total + '건)' : '');
  if(!total){ perfModalOpen_(title, '', '<p class="dash-hint">모두 눌렀어요 🎉</p>'); return; }
  const body = '<p class="dash-hint">«이상 없음/이상 있음»을 한 번도 누르지 않은 학생이에요. 전체 ' + all + '명 중 ' + totalStu + '명' + (multi ? '(평가별로 ' + total + '건 — 칩마다 평가 이름)' : '') + '. 점수가 바뀌어 다시 눌러야 하는 학생은 «재확인 대기»라서 여기엔 안 들어와요.</p>'
    + '<div class="perf-none-actions"><button type="button" class="perf-askbtn" onclick="perfNoneCopy_(\'' + escapeHtml(ban) + '\')">📋 명단 복사</button>'
    + '<button type="button" class="perf-askbtn" onclick="dashLoadPerfStatus_().then(() => perfNoneOpen_(\'' + escapeHtml(ban) + '\'))">↻ 새로고침</button></div>'
    + keys.map(k => '<details class="perf-grp perf-none-grp" open><summary>' + perfBanName_(k) + ' <span class="perf-none-cnt">' + stuN(g[k]) + '명' + (multi && g[k].length !== stuN(g[k]) ? ' · ' + g[k].length + '건' : '') + '</span></summary>'
      + '<div class="perf-asklist perf-none-list">' + g[k].map(r => '<span class="perf-none-chip">' + escapeHtml(Number(r.studentId.slice(3)) + '번 ' + r.name) + (perfMultiTitle_() ? '<small class="perf-ttl">' + escapeHtml(perfShortTitle_(r.title)) + '</small>' : '') + '</span>').join('') + '</div></details>').join(''); // v204 평가 이름
  perfModalOpen_(title, '수행평가 점수 확인', body);
}
async function perfNoneCopy_(ban){
  const g = perfNoneGroups_(ban), keys = Object.keys(g).sort();
  const lines = keys.map(k => { const names = Array.from(new Set(g[k].map(r => r.name))); return perfBanName_(k) + ' (' + names.length + '명): ' + names.join(', '); }); // v204 평가가 여럿이면 같은 학생이 여러 행 → 이름은 한 번만
  try{ await navigator.clipboard.writeText('수행평가 점수 확인 — 아직 안 누른 학생\n' + lines.join('\n')); showToast('명단을 복사했어요.'); }
  catch(e){ showToast('복사에 실패했어요.'); }
}
/* v108 — 반별 한눈에 보기(교사 전용, 읽기 전용). 반마다 «아직 안 누름 / 재확인 대기 / 이상 있음 / 이상 없음»을 번호·이름 칩으로 나눠 보여 준다.
 * 챙길 학생(앞 3칸)은 펼치고 이상 없음은 접어 둔다. 상태 판정은 현황 표와 같은 규칙(재확인 대기 = perfAdminChanged_). 데이터는 PERF_ADMIN_ROWS 그대로. */
function perfStatusOf_(r){
  if(!r.response) return 'none';
  if(perfAdminChanged_(r)) return 'wait';
  return r.response === '이상 있음' ? 'ask' : 'ok';
}
function perfOverviewOpen_(ban){
  const rows = gradesYearRows_(PERF_ADMIN_ROWS).sort((a, b) => a.studentId.localeCompare(b.studentId)); // v188 — 고른 학년만
  const bans = Array.from(new Set(rows.map(r => r.studentId.slice(0, 3)))).sort();
  const show = ban ? [ban] : bans;
  const defs = [['none', '❔ 아직 안 누름', 'perf-ov-none'], ['wait', '🔔 재확인 대기', 'perf-ov-wait'], ['ask', '⚠️ 이상 있음', 'perf-ov-ask'], ['ok', '✅ 이상 없음', 'perf-ov-ok']];
  const chip = (r, st) => {
    const extra = st === 'wait' ? ' ' + r.answeredScore + '→' + r.score + '점' : (st === 'ask' && r.checked ? ' ✓확인함' : '');
    const ttl = multi ? '<small class="perf-ttl">' + escapeHtml(perfShortTitle_(r.title)) + '</small>' : ''; // v204
    return (st === 'ask' || st === 'wait')
      ? '<button type="button" class="perf-ov-chip ' + st + '" onclick="perfOpenEvidence_(' + perfRowIdx_(r) + ')">' + escapeHtml(Number(r.studentId.slice(3)) + '번 ' + r.name + extra) + ttl + '</button>'
      : '<span class="perf-ov-chip ' + st + '">' + escapeHtml(Number(r.studentId.slice(3)) + '번 ' + r.name + extra) + ttl + '</span>';
  };
  const multi = perfMultiTitle_();
  const cards = show.map(k => {
    const list = rows.filter(r => r.studentId.slice(0, 3) === k);
    const by = { none: [], wait: [], ask: [], ok: [] };
    list.forEach(r => by[perfStatusOf_(r)].push(r));
    const todo = by.none.length + by.wait.length + by.ask.filter(r => !r.checked).length;
    const sum = defs.map(d => '<span class="perf-ov-n ' + d[0] + '">' + d[1].slice(0, 2).trim() + ' ' + by[d[0]].length + '</span>').join('');
    const secs = defs.map((d, i) => by[d[0]].length
      ? '<details class="perf-ov-sec ' + d[2] + '"' + (i < 3 ? ' open' : '') + '><summary>' + d[1] + ' <b>' + by[d[0]].length + '명</b></summary><div class="perf-ov-chips">' + by[d[0]].map(r => chip(r, d[0])).join('') + '</div></details>'
      : '<div class="perf-ov-sec ' + d[2] + ' is-empty">' + d[1] + ' <b>0명</b></div>').join('');
    return '<section class="perf-ov-card"><h4>' + perfBanName_(k) + ' <small>' + list.length + '명 · ' + (todo ? '챙길 학생 ' + todo + '명' : '챙길 학생 없음 🎉') + '</small></h4><div class="perf-ov-sum">' + sum + '</div>' + secs + '</section>';
  }).join('');
  const tabs = '<div class="perf-ov-tabs"><button type="button" class="perf-askbtn' + (ban ? '' : ' is-checked') + '" onclick="perfOverviewOpen_(\'\')">전체 반</button>'
    + bans.map(k => '<button type="button" class="perf-askbtn' + (k === ban ? ' is-checked' : '') + '" onclick="perfOverviewOpen_(\'' + k + '\')">' + perfBanName_(k) + '</button>').join('')
    + '<button type="button" class="perf-askbtn" onclick="dashLoadPerfStatus_().then(() => perfOverviewOpen_(\'' + ban + '\'))">↻ 새로고침</button></div>';
  perfModalOpen_((ban ? perfBanName_(ban) + ' ' : GRADES_YEAR + '학년 ') + '반별 한눈에 보기', '수행평가 점수 확인', tabs + (cards || '<p class="dash-hint">올라온 학생이 없어요.</p>')
    + '<p class="dash-hint">«이상 있음»의 ✓는 선생님이 확인 완료한 학생이에요. 이상 있음·재확인 대기 칩을 누르면 그 평가의 근거가 열려요.</p>');
}
let PERF_UI_KEEP = null;
/* v98 — 글 하나의 점수 조정(교사). POST adjustPerfPostScore → 반영 글·총점 재계산은 백엔드가 한다. */
async function dashAdjustPerfPost_(order, score){
  const d = PERF_EVID_LAST;
  if(!d) return;
  if(PREVIEW_MODE){ showToast('미리보기에서는 점수를 바꿀 수 없어요.'); return; }
  const r = d.rows.find(x => x.order === order);
  if(!r || Number(r.score) === score) return;
  const reason = prompt(d.name + ' ' + order + '번째 글: ' + r.score + '점 → ' + score + '점으로 조정할게요.\n사유를 적어 주세요 (이력에 남아요, 비워도 돼요)', '');
  if(reason === null) return;
  const body = $('perfModalBody');
  PERF_UI_KEEP = { sid: d.sid, scroll: body.scrollTop, open: {} };
  body.querySelectorAll('.perf-grp').forEach(g => { PERF_UI_KEEP.open[g.dataset.s] = g.open; });
  try{
    const data = await dashPost_({ action:'adjustPerfPostScore', studentId:d.sid, title:d.title, order, score, reason }, '조정 실패');
    const stu = PERF_ADMIN_ROWS.find(x => x.studentId === d.sid && x.title === d.title); // v204 — 평가까지 맞는 행
    if(stu) stu.score = data.total;
    showToast('✅ ' + order + '번째 글 ' + data.previousPost + '점 → ' + data.score + '점, 총점 ' + data.previousTotal + '점 → ' + data.total + '점');
    await dashLoadPerfEvidence_(d.sid, d.title);
    if(typeof dashRenderPerfStudents_ === 'function') dashRenderPerfStudents_();
    gradesSyncAfterEdit_(); // v188
  }catch(e){
    showToast('❌ ' + e.message + ' (백엔드 재배포 전이면 안 돼요)');
  }
}
/* v204 — title을 받는다. 글별 근거(수행평가근거 시트)는 패들렛형 평가(포트폴리오)에만 있어서, 예전엔 어떤 평가를 눌러도 포트폴리오가 떴다.
 * 이제 그 평가의 글별 근거만 보이고, 없으면 영역별 근거(v203 수행평가근거상세) 카드 + 확인 완료·메모를 그 평가 이름으로 보여 준다. */
async function dashLoadPerfEvidence_(sid, title){
  const stu = PERF_ADMIN_ROWS.find(x => x.studentId === sid && (!title || x.title === title));
  if(!title && stu) title = stu.title;
  if(!(PERF_UI_KEEP && PERF_UI_KEEP.sid === sid)) PERF_UI_KEEP = null; // 조정 뒤 다시 불러올 때만 펼침·스크롤 유지
  perfModalOpen_(sid + ' ' + (stu ? stu.name : ''), title ? perfShortTitle_(title) + ' · 점수 근거' : '수행평가 점수 근거', '<p class="dash-hint">불러오는 중…</p>');
  try{
    const res = await fetch(CONFIG.WEBAPP_URL + '?mode=perfEvidenceAdmin&token=' + encodeURIComponent(TOKEN) + '&studentId=' + encodeURIComponent(sid));
    const data = await res.json();
    if(data.result !== 'success') throw new Error(data.message || '조회 실패');
    const all = (data.rows || []).sort((a, b) => a.order - b.order);
    if(!title && all.length) title = all[0].title;
    const rows = all.filter(r => r.title === title);
    const memos = (data.memos || []).filter(m => m.title === title); // v99: 교사 메모(재배포 전엔 없음)
    if(rows.length){ perfModalRender_(sid, stu, rows, memos); return; }
    await perfDetailModalRender_(sid, stu, title, memos);
  }catch(e){
    $('perfModalBody').innerHTML = '<p class="dash-hint">❌ 근거를 불러오지 못했어: ' + escapeHtml(e.message) + ' (백엔드 재배포 전이면 안 열려요)</p>';
  }
}
function perfModalRender_(sid, stu, rows, memos){
  const name = stu ? stu.name : rows[0].name;
  memos = memos || [];
  const checked = memos.some(m => m.order === 0 && m.checked);
  const fmtAt = v => { const d = new Date(v); return isNaN(d) ? String(v) : (d.getMonth() + 1) + '/' + d.getDate() + ((d.getHours() || d.getMinutes()) ? ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : ''); };
  const used = rows.filter(r => r.used === 'O');
  const usedSum = used.reduce((t, r) => t + Number(r.score || 0), 0);
  const cnt = (list, s) => list.filter(r => Number(r.score) === s).length;
  const max = stu ? stu.max : '';
  const showScore = stu ? stu.score : usedSum;
  const usedParts = [3, 2, 1, 0].filter(s => cnt(used, s)).map(s => s + '점 ' + cnt(used, s) + '개');
  const warn = (stu && Math.abs(Number(stu.score) - usedSum) > 0.001)
    ? '<p class="perf-sum-warn">⚠ 반영 글 점수 합(' + usedSum + '점)과 현재 점수(' + stu.score + '점)가 달라요 — 교사가 점수를 조정했거나 글이 바뀐 경우예요.</p>' : '';
  const sum = '<div class="perf-sum"><p class="perf-sum-total">' + escapeHtml(String(showScore)) + '점' + (max !== '' ? '<span>/ ' + escapeHtml(String(max)) + '점 만점</span>' : '') + '</p>'
    + '<p class="perf-sum-line">작성한 글 <b>' + rows.length + '개</b> 중 점수가 높은 <b>' + used.length + '개</b>를 반영 → ' + (usedParts.length ? escapeHtml(usedParts.join(' + ')) + ' = <b>' + usedSum + '점</b>' : '반영된 글 없음') + '</p>'
    + '<div class="perf-chips">' + [3, 2, 1, 0].map(s => '<span class="perf-chip s' + s + '">' + s + '점 <b>' + cnt(rows, s) + '</b>개</span>').join('') + '</div>' + warn + '</div>';
  const grp = [3, 2, 1, 0].map(s => {
    const list = rows.filter(r => Number(r.score) === s);
    if(!list.length) return '';
    const usedN = cnt(used, s);
    const items = list.map(r => {
      const cut = r.preview && (r.preview.length === 300 || r.preview.length === 3000);
      const excluded = String(r.used).indexOf('제외') === 0;
      /* v98 — 글 점수 조정(0~3, 3점 글도 가능). 눌러 바꾸면 반영 글·총점이 다시 계산된다. */
      const adj = excluded ? '' : '<div class="perf-adj"><span class="perf-adj-lbl">점수 조정</span>'
        + [3, 2, 1, 0].map(v => '<button type="button" class="perf-adj-btn' + (v === Number(r.score) ? ' is-now' : '') + '"'
          + (v === Number(r.score) ? ' disabled aria-pressed="true"' : '') + ' onclick="dashAdjustPerfPost_(' + r.order + ',' + v + ')">' + v + '점</button>').join('') + '</div>';
      const flagged = memos.some(m => m.order === r.order && m.memo); // v100: 메모가 달린 글은 눈에 띄게
      return '<div class="perf-evid-item' + (r.used === 'O' ? '' : ' perf-evid-off') + (flagged ? ' perf-evid-flag' : '') + '">'
        + '<div class="perf-evid-head"><span class="perf-evid-no">' + r.order + '번째 글</span><span>' + escapeHtml(fmtAt(r.date)) + '</span>'
        + '<span class="perf-evid-used">' + (r.used === 'O' ? '점수에 반영' : (excluded ? '점수 제외' : '미반영')) + '</span></div>'
        + '<p class="perf-evid-topic"><span>주제</span>' + escapeHtml(perfTopic_(r.preview)) + '</p>'
        + '<p class="perf-evid-lbl">왜 ' + s + '점인가 (채점 근거)</p><p class="perf-evid-reason">' + escapeHtml(r.reason || '근거가 없어요') + '</p>'
        + '<p class="perf-evid-lbl">패들렛 원문</p><p class="perf-evid-prev">' + escapeHtml(r.preview || '(원문이 올라와 있지 않아요)') + '</p>'
        + (cut ? '<p class="perf-evid-cut">※ 원문이 길어 앞부분만 저장돼 있어요. 전체는 패들렛에서 확인해 주세요.</p>' : '')
        + '<div class="perf-memo" id="perfMemo_' + r.order + '">' + perfMemoHtml_(r.order, memos) + '</div>' + adj + '</div>';
    }).join('');
    const keep = PERF_UI_KEEP && PERF_UI_KEEP.sid === sid ? PERF_UI_KEEP.open[s] : undefined; // v98: 조정 뒤 다시 그려도 펼침 상태 유지
    return '<details class="perf-grp" data-s="' + s + '"' + ((keep === undefined ? (s < 3 || list.some(r => memos.some(m => m.order === r.order && m.memo))) : keep) ? ' open' : '') + '><summary>' + s + '점짜리 글 ' + list.length + '개<span class="perf-grp-note">반영 ' + usedN + '개</span></summary>'
      + '<div class="perf-grp-body">' + items + '</div></details>';
  }).join('');
  PERF_EVID_LAST = { sid, name, showScore, max, rows, usedSum, used, title: rows[0].title, memos, checked };
  /* v99 — 확인 완료 표시 + 학생 전체 메모. 글별 메모는 각 글 카드 안(perfMemo_글순서). */
  const bar = '<div class="perf-memo-bar"><button type="button" id="perfCheckBtn" class="btn-sm btn-ghost perf-check-btn' + (checked ? ' is-on' : '') + '"'
    + ' aria-pressed="' + checked + '" onclick="perfCheckToggle_()">' + (checked ? '✓ 확인 완료' : '확인 완료로 표시') + '</button>'
    + '<div class="perf-memo" id="perfMemo_0">' + perfMemoHtml_(0, memos) + '</div></div>';
  perfModalOpen_(sid + ' ' + name, '수행평가 점수 근거 · 패들렛 원문 기준 · 주제는 글 첫 줄에서 읽어 온 거예요',
    sum + bar + grp + '<div class="perf-modal-foot"><button type="button" class="btn-sm" onclick="perfCopyFeedback_()">피드백용 요약 복사</button>'
    + (typeof perfWhyOpen_ === 'function' ? '<button type="button" class="btn-sm btn-ghost" onclick="perfWhyFromModal_()">📋 다른 평가 근거도 보기</button>' : '') // v204
    + '<button type="button" class="btn-sm btn-ghost" onclick="perfModalClose_()">닫기</button></div>');
  if(PERF_UI_KEEP && PERF_UI_KEEP.sid === sid){ $('perfModalBody').scrollTop = PERF_UI_KEEP.scroll; PERF_UI_KEEP = null; }
  else{ const fl = $('perfModalBody').querySelector('.perf-evid-flag'); if(fl) fl.scrollIntoView({ block:'start' }); } // v100: 처음 열 땐 메모 달린 글부터
}
/* v204 — 글별 근거가 없는 평가(클리포 과제·독서 등): v203 영역별 근거 카드(pwCardHtml_, js/14) + 그 평가의 확인 완료·학생 전체 메모.
 * 글 점수 조정·피드백 복사는 글별 근거가 있는 평가에만 있다(여기선 점수 조정은 학생별 카드의 «점수 조정»). */
async function perfDetailModalRender_(sid, stu, title, memos){
  const name = stu ? stu.name : '';
  let d = null, err = '';
  try{ d = typeof pwDetailFor_ === 'function' ? await pwDetailFor_(sid, title) : null; }catch(e){ err = e.message; }
  const checked = memos.some(m => m.order === 0 && m.checked);
  PERF_EVID_LAST = { sid, name, showScore: stu ? stu.score : '', max: stu ? stu.max : '', rows: [], usedSum: 0, used: [], title, memos, checked, detailOnly: true };
  /* 카드 id(pwA_영역)는 «점수 근거 보기» 창의 이동 목표라 여기선 뗀다(같은 id 두 개 방지) */
  const card = typeof pwCardHtml_ === 'function' ? pwCardHtml_({ title, row: stu, d, order: 0 }, 0).replace(/ id="pwA_[^"]*"/, '') : '';
  const bar = '<div class="perf-memo-bar"><button type="button" id="perfCheckBtn" class="btn-sm btn-ghost perf-check-btn' + (checked ? ' is-on' : '') + '"'
    + ' aria-pressed="' + checked + '" onclick="perfCheckToggle_()">' + (checked ? '✓ 확인 완료' : '확인 완료로 표시') + '</button>'
    + '<div class="perf-memo" id="perfMemo_0">' + perfMemoHtml_(0, memos) + '</div></div>';
  perfModalOpen_(sid + ' ' + name, perfShortTitle_(title) + ' · 점수 근거',
    (err ? '<p class="dash-hint">❌ 근거를 불러오지 못했어: ' + escapeHtml(err) + '</p>' : '') + '<div class="perf-why-in">' + card + '</div>' + bar
    + '<div class="perf-modal-foot">' + (typeof perfWhyOpen_ === 'function' ? '<button type="button" class="btn-sm" onclick="perfWhyFromModal_()">📋 이 학생 다른 평가도 크게 보기</button>' : '')
    + '<button type="button" class="btn-sm btn-ghost" onclick="perfModalClose_()">닫기</button></div>');
}
function perfWhyFromModal_(){
  const d = PERF_EVID_LAST;
  if(!d || typeof perfWhyOpen_ !== 'function') return;
  perfModalClose_();
  perfWhyOpen_(d.sid, d.title);
}
/* v99 — 교사 메모(글마다·학생 전체, order 0)와 확인 완료 표시. 저장은 POST savePerfMemo → 백엔드 시트 `수행평가메모`.
 * 평소엔 «✎ 교사 메모 남기기» 버튼만 보이고, 누르면 그 자리에 입력창이 열린다. 학생 화면에는 내려가지 않는다. */
function perfMemoHtml_(order, memos){
  const m = (memos || (PERF_EVID_LAST && PERF_EVID_LAST.memos) || []).find(x => x.order === order);
  const text = m && m.memo ? m.memo : '';
  const label = order === 0 ? '학생 전체 메모' : '교사 메모';
  if(!text) return '<button type="button" class="btn-sm btn-ghost perf-memo-open" onclick="perfMemoEdit_(' + order + ')">✎ ' + label + ' 남기기</button>';
  return '<div class="perf-memo-note"><div class="perf-memo-head"><span class="perf-evid-lbl">' + label + '</span>'
    + '<button type="button" class="btn-sm btn-ghost perf-memo-open" onclick="perfMemoEdit_(' + order + ')">수정</button></div>'
    + '<p class="perf-memo-text">' + escapeHtml(text) + '</p></div>';
}
function perfMemoEdit_(order){
  const box = $('perfMemo_' + order), d = PERF_EVID_LAST;
  if(!box || !d) return;
  const m = d.memos.find(x => x.order === order);
  const label = order === 0 ? '학생 전체 메모' : order + '번째 글 교사 메모';
  box.innerHTML = '<label class="perf-evid-lbl" for="perfMemoTa_' + order + '">' + label + '</label>'
    + '<textarea id="perfMemoTa_' + order + '" class="perf-memo-ta" rows="3" maxlength="1000" placeholder="학생에게 줄 피드백이나 추가 채점 근거를 적어 두세요">' + escapeHtml(m ? m.memo : '') + '</textarea>'
    + '<div class="perf-memo-acts"><button type="button" class="btn-sm" onclick="perfMemoSave_(' + order + ', this)">저장</button>'
    + '<button type="button" class="btn-sm btn-ghost" onclick="perfMemoCancel_(' + order + ')">취소</button></div>';
  $('perfMemoTa_' + order).focus();
}
function perfMemoCancel_(order){
  const box = $('perfMemo_' + order);
  if(box) box.innerHTML = perfMemoHtml_(order);
}
async function perfMemoPost_(body){
  const d = PERF_EVID_LAST;
  const data = await dashPost_(Object.assign({ action:'savePerfMemo', studentId:d.sid, name:d.name, title:d.title }, body), '저장 실패');
  let m = d.memos.find(x => x.order === data.order);
  if(!m){ m = { title:d.title, order:data.order, memo:'', checked:false }; d.memos.push(m); }
  m.memo = data.memo; m.checked = data.checked; m.at = data.at;
  const stu = PERF_ADMIN_ROWS.find(x => x.studentId === d.sid && x.title === d.title); // v204 — 그 평가 행만
  if(stu){ stu.checked = d.memos.some(x => x.order === 0 && x.checked); stu.memoCount = d.memos.filter(x => x.memo).length; }
  return data;
}
async function perfMemoSave_(order, btn){
  if(PREVIEW_MODE){ showToast('미리보기에서는 메모를 저장할 수 없어요.'); return; }
  const ta = $('perfMemoTa_' + order);
  if(!ta) return;
  btn.disabled = true; btn.textContent = '저장 중…';
  try{
    await perfMemoPost_({ order, memo: ta.value.trim() });
    perfMemoCancel_(order);
    showToast(ta.value.trim() ? '✅ 메모를 저장했어요.' : '메모를 지웠어요.');
    perfRefreshAdminLists_();
  }catch(e){
    btn.disabled = false; btn.textContent = '저장';
    showToast('❌ ' + e.message + ' (백엔드 재배포 전이면 안 돼요)');
  }
}
async function perfCheckToggle_(){
  if(PREVIEW_MODE){ showToast('미리보기에서는 표시를 바꿀 수 없어요.'); return; }
  const d = PERF_EVID_LAST, btn = $('perfCheckBtn');
  if(!d || !btn) return;
  const next = !d.memos.some(x => x.order === 0 && x.checked);
  btn.disabled = true;
  try{
    await perfMemoPost_({ order: 0, checked: next });
    btn.classList.toggle('is-on', next);
    btn.setAttribute('aria-pressed', String(next));
    btn.textContent = next ? '✓ 확인 완료' : '확인 완료로 표시';
    showToast(next ? '✅ ' + d.name + ' 확인 완료로 표시했어요.' : '확인 완료 표시를 풀었어요.');
    perfRefreshAdminLists_();
  }catch(e){
    showToast('❌ ' + e.message + ' (백엔드 재배포 전이면 안 돼요)');
  }finally{
    btn.disabled = false;
  }
}
/* 확인 완료·메모가 바뀌면 «이상 있음» 목록 버튼과 학생별 표의 표시를 바로 고친다. */
function perfAskLabel_(r){
  return (r.checked ? '✓ ' : '') + r.studentId + ' ' + r.name + ' ' + r.score + '점 · ' + (r.checked ? '확인 완료' : '근거 보기');
}
/* v204 — 평가가 여럿인 학년은 단추에 평가 이름을 한 줄 더 */
function perfAskLabelHtml_(r, multi){
  return escapeHtml(perfAskLabel_(r)) + (multi ? '<small class="perf-ttl">' + escapeHtml(perfShortTitle_(r.title)) + '</small>' : '');
}
function perfRefreshAdminLists_(){
  const d = PERF_EVID_LAST;
  const r = d && PERF_ADMIN_ROWS.find(x => x.studentId === d.sid && x.title === d.title); // v204
  const b = r && $('perfAsk_' + perfRowIdx_(r));
  if(r && b){ b.innerHTML = perfAskLabelHtml_(r, perfMultiTitle_()); b.classList.toggle('is-checked', !!r.checked); }
  dashRenderPerfStudents_();
  gradesSyncAfterEdit_(); // v188 — «확인 전 N» 숫자도
}
/* 학생에게 알려 줄 때 붙여 쓸 수 있는 요약 텍스트(클립보드). 원문은 길어서 빼고 점수·근거만 담는다. v99: 교사 메모도 함께. */
async function perfCopyFeedback_(){
  const d = PERF_EVID_LAST;
  if(!d) return;
  const memoOf = o => { const m = (d.memos || []).find(x => x.order === o); return m && m.memo ? m.memo : ''; };
  const lines = [d.name + ' 수행평가 ' + d.showScore + '점' + (d.max !== '' ? '/' + d.max : '') + ' (글 ' + d.rows.length + '개 중 반영 ' + d.used.length + '개)'];
  if(memoOf(0)) lines.push('※ ' + memoOf(0));
  [3, 2, 1, 0].forEach(s => {
    d.rows.filter(r => Number(r.score) === s).forEach(r => {
      lines.push('- ' + r.order + '번째 글 ' + s + '점' + (r.used === 'O' ? '' : '(미반영)') + ': ' + (r.reason || ''));
      if(memoOf(r.order)) lines.push('  ↳ 선생님 메모: ' + memoOf(r.order));
    });
  });
  try{ await navigator.clipboard.writeText(lines.join('\n')); showToast('피드백용 요약을 복사했어요.'); }
  catch(e){ showToast('복사에 실패했어요.'); }
}
/* v96g — 학생별 점수 표와 수동 조정(교사 전용). 조정은 POST adjustPerfScore, 이력은 백엔드 시트 `수행평가조정`. */
let PERF_ADMIN_ROWS = [];
/* v109 — «학생별 점수·조정»: 좁은 표 대신 학생 한 줄 카드(점수 크게·상태 색 칩·큰 버튼) + 상태 필터. */
let PERF_STU_FILTER = 'all';
function perfStuFilter_(f){ PERF_STU_FILTER = f; dashRenderPerfStudents_(); }
function dashRenderPerfStudents_(){
  const sel = $('perfBanSel'), box = $('perfStudentBox');
  if(!sel || !box) return;
  const multi = perfMultiTitle_();
  const tSel = $('perfTitleSel');
  const tWant = tSel ? tSel.value : '';
  /* v204 — 평가가 여럿이면 «평가» 고르기로 거르고, 같은 학생의 평가는 평가 순서대로 붙여 둔다 */
  const all = PERF_ADMIN_ROWS.filter(r => r.studentId.slice(0, 3) === sel.value && (!multi || !tWant || r.title === tWant))
    .sort((a, b) => a.studentId.localeCompare(b.studentId) || String(a.title).localeCompare(String(b.title)));
  const st = r => perfStatusOf_(r);
  const todo = r => st(r) === 'none' || st(r) === 'wait' || (st(r) === 'ask' && !r.checked);
  const FILTERS = [['all', '전체', all.length], ['todo', '챙길 학생', all.filter(todo).length], ['none', '안 누름', all.filter(r => st(r) === 'none').length],
    ['wait', '재확인', all.filter(r => st(r) === 'wait').length], ['ask', '이상 있음', all.filter(r => st(r) === 'ask').length]];
  const f = PERF_STU_FILTER;
  const list = all.filter(r => f === 'all' || (f === 'todo' ? todo(r) : st(r) === f));
  const LBL = { none:'아직 안 누름', wait:'재확인 대기', ask:'이상 있음', ok:'이상 없음' };
  const tabs = '<div class="perf-stu-tabs">' + FILTERS.map(x => '<button type="button" class="perf-stu-tab' + (f === x[0] ? ' is-on' : '') + '" onclick="perfStuFilter_(\'' + x[0] + '\')">' + x[1] + ' <b>' + x[2] + '</b></button>').join('') + '</div>';
  const rowsHtml = list.map(r => {
    const k = st(r), sid = escapeHtml(r.studentId), i = perfRowIdx_(r); // v204 — 단추는 행 번호로(학번만으론 평가를 못 가름)
    const chip = '<span class="perf-stu-st s-' + k + '">' + LBL[k] + (k === 'wait' ? ' ' + escapeHtml(String(r.answeredScore)) + '→' + r.score + '점' : '') + '</span>'
      + (r.checked ? '<span class="perf-checked-tag">✓ 확인함</span>' : '') + (r.memoCount ? '<span class="perf-memo-tag">메모 ' + r.memoCount + '</span>' : '');
    return '<div class="perf-stu s-' + k + '"><div class="perf-stu-who"><span class="perf-stu-no">' + sid + '</span><b class="perf-stu-name">' + escapeHtml(r.name) + '</b>'
      + (multi && !tWant ? '<small class="perf-ttl">' + escapeHtml(perfShortTitle_(r.title)) + '</small>' : '') + '</div>'
      + '<div class="perf-stu-score"><b>' + r.score + '</b><span>/ ' + r.max + '점</span></div>'
      + '<div class="perf-stu-state">' + chip + '</div>'
      + '<div class="perf-stu-acts"><button type="button" class="perf-stu-btn" onclick="dashAdjustPerfScore_(' + i + ')">점수 조정</button>'
      + '<button type="button" class="perf-stu-btn perf-stu-btn-main" onclick="perfOpenEvidence_(' + i + ')">근거 보기</button></div></div>';
  }).join('');
  box.innerHTML = tabs + '<div class="perf-stu-list">' + (rowsHtml || '<p class="dash-hint">이 조건에 맞는 학생이 없어요 🎉</p>') + '</div>';
}
async function dashAdjustPerfScore_(i){
  const r = perfRowAt_(i); // v204 — 행 번호로(예전엔 학번으로 찾아 2학년은 첫 평가가 바뀌었다)
  if(!r) return;
  const sid = r.studentId;
  const v = prompt(r.studentId + ' ' + r.name + ' · ' + perfShortTitle_(r.title) + ' — 현재 ' + r.score + '점 / ' + r.max + '점\n새 점수를 입력하세요 (0~' + r.max + ', 소수 가능)', String(r.score));
  if(v === null) return;
  const score = Number(String(v).trim());
  if(!isFinite(score) || String(v).trim() === '' || score < 0 || score > r.max){ showToast('❌ 점수는 0~' + r.max + ' 사이 숫자로 입력해 주세요.'); return; }
  if(score === r.score){ showToast('점수가 그대로예요.'); return; }
  const reason = prompt('조정 사유를 적어 주세요 (이력에 남아요, 비워도 돼요)', '');
  if(reason === null) return;
  try{
    const data = await dashPost_({ action:'adjustPerfScore', studentId:sid, title:r.title, score, reason }, '조정 실패');
    r.score = score;
    showToast('✅ ' + r.name + ' ' + data.previous + '점 → ' + score + '점으로 조정했어요.');
    dashRenderPerfStudents_();
    gradesSyncAfterEdit_(); // v188
  }catch(e){
    showToast('❌ ' + e.message + ' (백엔드 재배포 전이면 안 돼요)');
  }
}

/* ── 고민리스트 자원 카드 보너스 일괄 지급 (2026-09-07 신규) ──
 * gongmin(공민왕의 개혁 "고민리스트") 웹앱은 학생용이라 교사 토큰을 심을 수
 * 없어서 grantPresentationPoint를 직접 못 부른다 — 대신 2단계에서 카드를
 * 1장 더 자원했는지만 choicesJson.volunteer로 기록해 보내고, 여기서 교사가
 * 확인 후 자원자에게만 탐구포인트를 몰아서 지급한다(1장만 쓴 학생은 대상 제외
 * — 이게 곧 차등 지급).
 * 중복 지급 방지용 별도 서버 dedupe는 없음 — 이미 지급된 학생은 ROWS 안에
 * choiceSummary가 GONGMIN_BONUS_REASON과 정확히 같은 행이 있는지로 걸러낸다
 * (grantPresentationPointPost_가 reason을 그 컬럼에 그대로 저장하는 걸 이용). */
const GONGMIN_GAME_NAME = '4차시_공민왕개혁_고민리스트';
const GONGMIN_BONUS_REASON = '고민리스트 2단계 자원 카드 보너스';
let GM_BONUS_LEVEL = '중';
function gmBonusVolunteers_(){
  return ROWS.filter(r => r.gameName === GONGMIN_GAME_NAME).map(r => {
    let cj = {};
    try{ cj = JSON.parse(r.choicesJson || '{}'); }catch(e){ /* 파싱 실패 시 자원 안 한 것으로 취급 */ }
    return { sid: r.studentId, name: r.studentName, volunteer: !!cj.volunteer };
  }).filter(v => v.volunteer);
}
function gmBonusAlreadyGranted_(){
  return new Set(ROWS.filter(r => r.choiceSummary === GONGMIN_BONUS_REASON).map(r => String(r.studentId)));
}
function dashRenderGongminBonus_(){
  const box = $('gmBonusBox');
  if(!box) return;
  const total = ROWS.filter(r => r.gameName === GONGMIN_GAME_NAME).length;
  if(!total){
    box.innerHTML = `<p class="dash-hint">아직 이 활동(${escapeHtml(GONGMIN_GAME_NAME)}) 제출이 없어요.</p>`;
    return;
  }
  const volunteers = gmBonusVolunteers_();
  const granted = gmBonusAlreadyGranted_();
  const pending = volunteers.filter(v => !granted.has(String(v.sid)));
  box.innerHTML = `
    <p class="dash-hint">전체 제출 ${total}명 중 자원 ${volunteers.length}명 — 이미 지급 ${volunteers.length - pending.length}명, 대기 ${pending.length}명.</p>
    <div class="pp-levels" id="gmBonusLevels">
      ${PP_LEVELS.map(l => `<button type="button" class="pp-level-btn${l.key === GM_BONUS_LEVEL ? ' is-selected' : ''}" data-level="${l.key}" data-points="${l.points}">${l.key} (+${l.points})</button>`).join('')}
    </div>
    ${pending.length ? `
      <ul class="gm-bonus-list">${pending.map(v => `<li>${escapeHtml(v.name)} (${escapeHtml(v.sid)})</li>`).join('')}</ul>
      <button type="button" id="gmBonusBtn" onclick="dashGrantGongminBonus_(this)">대기 중인 ${pending.length}명에게 일괄 지급</button>
      <div id="gmBonusStatus" class="dash-hint" style="min-height:18px;"></div>
    ` : `<p class="dash-hint">지급 대기 중인 학생이 없어요.</p>`}
  `;
  box.querySelectorAll('#gmBonusLevels .pp-level-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      GM_BONUS_LEVEL = btn.dataset.level;
      box.querySelectorAll('#gmBonusLevels .pp-level-btn').forEach(b => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
    });
  });
}
async function dashGrantGongminBonus_(btn){
  const pending = gmBonusVolunteers_().filter(v => !gmBonusAlreadyGranted_().has(String(v.sid)));
  if(!pending.length) return;
  btn.disabled = true; btn.textContent = '지급 중…';
  const statusEl = $('gmBonusStatus');
  let done = 0, failed = 0;
  for(const v of pending){
    try{
      const data = await dashPostRaw_({ action:'grantPresentationPoint', studentId: v.sid, studentName: v.name, thinkingType: '', reason: GONGMIN_BONUS_REASON, level: GM_BONUS_LEVEL });
      if(data.result === 'success'){
        done++;
        // 재조회 없이 dedupe 판단이 바로 반영되도록 ROWS에 최소 필드만 채운 가짜 행을 얹는다.
        ROWS.push({ studentId: v.sid, studentName: v.name, gameName: '', choiceSummary: GONGMIN_BONUS_REASON, choicesJson: '' });
      } else {
        failed++;
      }
    }catch(e){ failed++; }
    if(statusEl) statusEl.textContent = `진행 중… ${done + failed}/${pending.length}`;
  }
  showToast(`고민리스트 보너스 지급 완료 — 성공 ${done}명${failed ? `, 실패 ${failed}명` : ''}.`);
  dashRenderGongminBonus_();
}

function dashDetailRowHtml(s, lessons, colspan){
  const act = $('selActivity').value;
  const recs = s.records.filter(r => !act || String(r.gameName) === act);

  /* v24: 세로로 쭉 나열되던 걸 활동별로 묶은 접이식(<details>) 카드로 변경.
   * 1) 같은 활동끼리 묶어서(그 안에서는 최신순) 보여주면 중복 제출이 자연스럽게
   *    옆에 붙어 비교하기 쉬움 — 예전엔 시간순 전체 나열이라 다른 활동이 사이에 끼었음.
   * 2) 기본은 접혀 있고 클릭해야 펼쳐지므로, 활동 개수가 많아도 목록 자체는 짧게 유지됨.
   * 3) 같은 활동에 제출이 2건 이상이면 "중복 N건" 배지 + 각 카드에 삭제 버튼을 붙여서
   *    바로 정리할 수 있게 함(dashDeleteActivityRow, 백엔드 action=deleteActivityRow). */
  const byGame = {};
  recs.forEach(r => { const g = String(r.gameName); (byGame[g] = byGame[g] || []).push(r); });
  Object.values(byGame).forEach(list => list.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp)));

  // v27: 커리큘럼 정의 순서를 우선으로 정렬(수업 순서대로 보이게) — 이제 lesson.id가 아니라
  // 차시 안의 각 activity.id 기준으로 펼쳐서 순서를 만든다. 없는 게임명(옛 활동 등)은 뒤에 붙임.
  const knownActIds = lessons.flatMap(l => l.activities.map(a => a.id));
  const orderedGameNames = [
    ...knownActIds.filter(id => byGame[id]),
    ...Object.keys(byGame).filter(g => !knownActIds.includes(g))
  ];

  /* v26(2-2) — 활동 개수가 많아지면 접힌 카드가 세로로 계속 쌓여서 가독성이
   * 떨어지던 문제. 활동별 최신 제출 기준으로 가장 최근 3개만 바로 보이게 하고,
   * 나머지는 curriculum 순서 그대로 "이전 활동 N건 더보기" 안에 묶어둠. */
  const gameNamesByRecency = [...orderedGameNames]
    .sort((a, b) => new Date(byGame[b][0].timestamp) - new Date(byGame[a][0].timestamp));
  const recentGameNames = new Set(gameNamesByRecency.slice(0, 3));
  const recentOrdered = orderedGameNames.filter(g => recentGameNames.has(g));
  const pastOrdered = orderedGameNames.filter(g => !recentGameNames.has(g));

  const renderGameGroup = gameName => {
    const group = byGame[gameName];
    const dupCount = group.length;
    return group.map((r, idx) => {
      const aiComment = String(r['AI코멘트']||'').trim();
      const aiChecked = String(r['AI코멘트확인']||'').trim();
      const rowNum = r._row || '';
      let aiBox = '';
      if (aiComment && rowNum) {
        aiBox = `
          <div class="ai-box" data-row="${rowNum}">
            <div class="ai-head">
              <span class="ai-title">🤖 AI 코멘트 (학생에게 표시 중)</span>
              <span class="ai-chip ${aiChecked ? 'ok' : 'wait'}">${aiChecked ? '검토 완료' : '미검토'}</span>
              <span class="ai-actions">
                ${aiChecked ? '' : `<button class="btn-tiny ai-confirm" data-row="${rowNum}">확인</button>`}
                <button class="btn-tiny ai-editbtn" data-row="${rowNum}">수정</button>
                <button class="btn-tiny ai-hide" data-row="${rowNum}">숨기기</button>
              </span>
            </div>
            <div class="ai-text">${escapeHtml(aiComment)}</div>
          </div>`;
      }
      const dupBadge = dupCount > 1
        ? `<span class="dup-badge" title="같은 활동에 제출이 ${dupCount}건 있어요">중복 ${idx+1}/${dupCount}${idx===0 ? ' · 최신' : ''}</span>`
        : '';
      // v23(핸드오프 "AI 작성 판독") — ai_module_v9.gs가 채운 참고용 등급.
      // "중간" 이상일 때만 노출, 낮음/빈값이면 아예 표시 안 함(과신 방지 — 참고 배지일 뿐 확정 아님).
      const suspectLevel = String(r['AI작성의심도']||'').trim();
      const suspectReason = String(r['AI작성의심근거']||'').trim();
      const showSuspect = suspectLevel === '중간' || suspectLevel === '높음';
      const suspectReview = dashSuspectReview_(r); // v65
      const suspectBadge = showSuspect
        ? `<span class="ai-suspect-badge${suspectReview ? ' reviewed' : ''}" title="근거는 아래 펼쳐서 확인 — 참고용 판정이며 확정 아님">🔍 ${suspectReview ? escapeHtml(suspectReview === '상담함' ? '상담함' : '확인함') : '확인 요청'} · ${escapeHtml(suspectLevel)}</span>`
        : '';
      const blNote = dashBaselineNote_(r); // v72
      const blKind = dashBaselineKind_(blNote);
      const crossBadge = dashCrossCheck_(r)
        ? `<span class="cross-badge" title="글 판정(${escapeHtml(suspectLevel)})과 작성 중 이탈·붙여넣기가 함께 걸렸어요 — 서로 다른 근거가 겹친 경우라 먼저 살펴볼 만하지만, 사료 확인 등 정당한 이탈도 포함돼요(참고용)">👁 교차 확인</span>`
        : '';
      const baselineBadge = showSuspect && blKind
        ? `<span class="bl-badge ${blKind}" title="${escapeHtml(blNote)} — 같은 학생 이전 글과 비교한 참고 메모">${blKind === 'diff' ? '↗ 평소와 다름' : '≈ 평소 범위'}</span>`
        : '';
      const focus = dashFocusSignal_(r); // v68
      const focusBadge = focus && focus.flagged
        ? `<span class="focus-badge" title="${escapeHtml(dashFocusText_(focus))} — 참고용 신호, 사료 확인 등 정당한 이탈도 포함돼요">👁 작성 중 이탈·붙여넣기</span>`
        : '';
      const reviewBtns = suspectReview
        ? `<span class="suspect-status">${suspectReview === '상담함' ? '💬 상담함' : '✓ 문제없음으로 확인함'}</span>
           <button type="button" class="btn-tiny" data-status="" onclick="dashReviewSuspect(event,this)">되돌리기</button>`
        : `<button type="button" class="btn-tiny" data-status="문제없음" onclick="dashReviewSuspect(event,this)">✓ 확인함(문제없음)</button>
           <button type="button" class="btn-tiny" data-status="상담함" onclick="dashReviewSuspect(event,this)">💬 상담함</button>`;
      return `
      <details class="rec-collapse${dupCount > 1 ? ' rec-dup' : ''}" data-row="${rowNum || ''}" ${rowNum && REC_OPEN.has(String(rowNum)) ? 'open' : ''}>
        <summary class="rec-summary">
          <span class="rec-summary-main">
            <span class="rec-title">${escapeHtml(dashLessonTitle(gameName))}</span>
            ${dupBadge}
            ${suspectBadge}
            ${crossBadge}
            ${baselineBadge}
            ${focusBadge}
          </span>
          <span class="rec-summary-side">
            <span class="rec-meta">${formatDate(r.timestamp)} · 성취 ${escapeHtml(String(r['성취수준']||'분석 전'))}</span>
            ${rowNum ? `<button class="btn-tiny rec-delete" data-row="${rowNum}" onclick="dashDeleteActivityRow(event, this)">삭제</button>` : ''}
          </span>
        </summary>
        <div class="rec-body">
          <dl>
            <dt>선택 요약</dt><dd>${escapeHtml(String(r.choiceSummary||'—'))}</dd>
            <dt>학생 서술</dt><dd>${escapeHtml(String(r.reflection||'—'))}</dd>
            <dt>1줄요약</dt><dd>${escapeHtml(String(r['1줄요약']||'—'))}</dd>
            <dt>판단근거</dt><dd>${escapeHtml(String(r['판단근거']||'—'))}</dd>
            ${focus ? `<dt>작성 과정</dt><dd>${escapeHtml(dashFocusText_(focus))} <span class="muted">(참고용 — 사료 확인·검색 등 정당한 이탈도 포함)</span></dd>` : ''}
            ${showSuspect && blNote ? `<dt>평소 대비</dt><dd>${escapeHtml(blNote)} <span class="muted">(이전 글과 비교한 단순 통계 — 의심도와 별개, 참고용)</span></dd>` : ''}
            ${showSuspect ? `<dt>🔍 AI 작성 의심 근거</dt><dd>${escapeHtml(suspectReason||'—')} <span class="muted">(참고용 판정 — 확정 아님, 최종 판단은 교사)</span></dd>
            <dt>검토</dt><dd class="suspect-review" data-row="${rowNum || ''}">${reviewBtns} <span class="muted">표시해도 횟수(🔍×N)는 그대로 남아요.</span></dd>` : ''}
          </dl>
          ${aiBox}
        </div>
      </details>`;
    }).join('');
  };

  const recentHtml = recentOrdered.map(renderGameGroup).join('');
  const pastHtml = pastOrdered.length
    ? `<details class="cl-past-collapse">
         <summary>이전 활동 ${pastOrdered.length}건 더보기 <span class="cl-arrow">▶</span></summary>
         <div class="cl-past-list">${pastOrdered.map(renderGameGroup).join('')}</div>
       </details>`
    : '';
  const recHtml = orderedGameNames.length ? (recentHtml + pastHtml) : '<p class="muted" style="margin-bottom:10px">표시할 기록이 없어요.</p>';

  // v37 — 항목별로 학생이 확인했는지(ack) 표시. q-status 클래스는 질문함에서 쓰던
  // "대기중/답변완료" 알약 스타일 그대로 재사용(의미상 미확인/확인함으로 대응).
  const fbHtml = s.feedbacks.length ? `<div class="fb-history">${
    s.feedbacks.map(f => `<div class="fb-item">
      <div class="fb-meta">${formatDate(f.timestamp)} · ${escapeHtml(dashLessonTitle(String(f.activityId)))}
        <span class="q-status ${f.ack ? 'done' : 'wait'}">${f.ack ? '확인함' : '미확인'}</span>
      </div>
      ${escapeHtml(String(f.feedback))}</div>`).join('')}</div>` : '';

  const options = '<option value="전체">전체(학기 총평)</option>'
    + lessons.map(l => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.title)}</option>`).join('');

const selBtnHtml = `<div class="dash-detail-actions">
  <button class="btn btn-sm" data-sid="${s.sid}" data-name="${escapeHtml(s.name)}" onclick="dashPreviewStudent(this)">👀 학생 화면 보기</button>
  <button class="btn btn-sm" onclick="openSelPopup('${s.sid}')">🧭 SEL 특성 보기</button>
  ${dashPointBoxHtml_(s)}
</div>`;

  // v62: 학생 개인 메시지 스레드 — 이미 주고받은 게 있으면 펼쳐 둔다.
  const msgRows = dashMsgThreadRows_(s.sid);
  const msgHtml = `<details class="dm-detail" ${msgRows.length ? 'open' : ''}>
    <summary>💌 개인 메시지${msgRows.length ? ` (${msgRows.length})` : ''}</summary>
    ${dashMsgThreadHtml_(s.sid, s.name)}
  </details>`;

  return `
    <tr class="detail-row"><td colspan="${colspan}">
      ${selBtnHtml}
      ${msgHtml}
      ${recHtml}
      ${fbHtml}
      <div class="fb-form">
        <select class="fb-activity">${options}</select>
        <textarea class="fb-text" placeholder="${escapeHtml(s.name)} 학생에게 보낼 피드백 — 학생 포털의 해당 활동 카드에 표시됩니다"></textarea>
        <button class="btn btn-sm fb-send" data-sid="${s.sid}" data-name="${escapeHtml(s.name)}">보내기</button>
      </div>
    </td></tr>`;
}

/* ── AI 작성 의심 검토 표시 (v65) ──
 * status: '문제없음' | '상담함' | ''(되돌리기). 서버(action=reviewSuspect)가 성공을 돌려줘야만 화면 상태를 바꾼다 —
 * 백엔드 재배포 전엔 "알 수 없는 action" 에러라 저장 실패 토스트가 뜨고 ROWS는 그대로다. */
async function dashReviewSuspect(ev, btn){
  ev.preventDefault(); ev.stopPropagation();
  const wrap = btn.closest('.suspect-review');
  const row = wrap && wrap.dataset.row;
  if(!row){ showToast('기록 행을 찾지 못했어요. 새로고침 후 다시 시도해 주세요.'); return; }
  const status = btn.dataset.status;
  btn.disabled = true;
  try{
    const data = await dashPost_(Object.assign({ action:'reviewSuspect', row, status }, dashRowIdent_(row)), '실패'); // v122
    const rec = dashFindRowRec(row);
    if(rec) rec['의심검토'] = status;
    REC_OPEN.add(String(row)); // 방금 누른 기록이 재렌더 뒤에도 펼쳐진 채로
    showToast(status ? `'${status}'으로 표시했어요.` : '검토 표시를 되돌렸어요.');
    renderDash();
  }catch(e){
    btn.disabled = false;
    showToast('저장하지 못했어요. (백엔드를 새 버전으로 재배포하기 전이면 저장할 수 없어요)');
  }
}

/* ── 중복/오류 제출 삭제 (v18-3) ──
 * event.preventDefault()로 <summary> 안 버튼을 눌러도 <details>가 열리지
 * 않게 막음(안 막으면 삭제 버튼 클릭이 아코디언 토글도 같이 실행시킴). */
async function dashDeleteActivityRow(ev, btn){
  ev.preventDefault();
  ev.stopPropagation();
  const row = btn.dataset.row;
  const rec = dashFindRowRec(row);
  const label = rec ? dashLessonTitle(String(rec.gameName)) : '이';
  if(!confirm(`"${label}" 제출 기록을 삭제할까요? 되돌릴 수 없고, 학생 포털에서도 즉시 사라져요.`)) return;
  btn.disabled = true; btn.textContent = '삭제 중…';
  try{
    const data = await dashPost_({ action:'deleteActivityRow', row,
        studentId: rec ? rec.studentId : '', gameName: rec ? rec.gameName : '' }, '삭제 실패'); // v122 — 백엔드 v104가 행과 대조(행이 밀렸으면 거절) / v122 — 전엔 응답을 안 읽어 거절돼도 «삭제했어요»가 떴다
    // v122 — 시트에서 행이 빠지면 아래 행 번호가 1씩 당겨진다. 전엔 안 당겨서 같은 화면에서 두 번째 삭제가 옆 행을 가리켰다(v104는 거절).
    const rowNum = Number(row);
    ROWS = ROWS.filter(r => String(r._row) !== String(row));
    ROWS.forEach(r => { if(Number(r._row) > rowNum) r._row = Number(r._row) - 1; });
    PP_RECENT.forEach(g => { if(g.row > rowNum) g.row--; else if(g.row === rowNum) g.row = 0; }); // v144 — 방금 지급한 건의 행 번호도 같이
    showToast('기록을 삭제했어요.');
    renderDash();
  }catch(e){
    btn.disabled = false; btn.textContent = '삭제';
    showToast('삭제하지 못했어요. ' + (e && e.message ? e.message : '다시 시도해 주세요.'));
  }
}

/* ── AI 코멘트 관리 ── */
function dashFindRowRec(rowNum){
  return ROWS.find(r => String(r._row) === String(rowNum));
}
/* v122 — 행 번호로 쓰는 action에 학번·게임명을 같이 보낸다. 백엔드 v104가 그 행과 대조해, 대시보드가 받은 _row가 그 사이
 * 밀렸으면(다른 탭·학생 자가체크 취소로 위쪽 행이 지워짐) 남의 기록을 건드리지 않고 거절한다. 재배포 전 백엔드는 값을 무시한다. */
function dashRowIdent_(rowNum){
  const rec = dashFindRowRec(rowNum);
  return { studentId: rec ? rec.studentId : '', gameName: rec ? rec.gameName : '' };
}
async function dashAiPost(payload){ await dashPost_(payload, '요청 실패'); } // v165 — 공용 dashPost_(js/06)로
async function dashAiConfirm(btn){
  const row = btn.dataset.row;
  btn.disabled = true;
  try{
    await dashAiPost(Object.assign({ action:'aiReview', row }, dashRowIdent_(row))); // v122
    const rec = dashFindRowRec(row);
    if(rec) rec['AI코멘트확인'] = '확인';
    showToast('검토 완료로 표시했어요.');
    renderDash();
  }catch(e){
    btn.disabled = false;
    showToast('처리하지 못했어요: ' + e.message);
  }
}
function dashAiEditToggle(btn){
  const box = btn.closest('.ai-box');
  if(box.querySelector('.ai-edit-area')) return;
  const rec = dashFindRowRec(box.dataset.row);
  const current = rec ? String(rec['AI코멘트']||'') : '';
  const textEl = box.querySelector('.ai-text');
  textEl.innerHTML = `
    <textarea class="ai-edit-area">${escapeHtml(current)}</textarea>
    <div style="display:flex;gap:6px;margin-top:6px;">
      <button class="btn-tiny ai-save" data-row="${box.dataset.row}">저장</button>
      <button class="btn-tiny ai-cancel">취소</button>
    </div>`;
  textEl.querySelector('.ai-save').addEventListener('click', async ev => {
    ev.stopPropagation();
    const saveBtn = ev.currentTarget;
    const newText = textEl.querySelector('.ai-edit-area').value.trim();
    saveBtn.disabled = true;
    try{
      await dashAiPost(Object.assign({ action:'aiEdit', row: box.dataset.row, comment: newText }, dashRowIdent_(box.dataset.row))); // v122
      if(rec){ rec['AI코멘트'] = newText; rec['AI코멘트확인'] = '확인'; }
      showToast('AI 코멘트를 수정했어요. 학생 화면에 바로 반영됩니다.');
      renderDash();
    }catch(e){
      saveBtn.disabled = false;
      showToast('저장하지 못했어요: ' + e.message);
    }
  });
  textEl.querySelector('.ai-cancel').addEventListener('click', ev => {
    ev.stopPropagation(); renderDash();
  });
}
async function dashAiHide(btn){
  if(!confirm('이 AI 코멘트를 학생 화면에서 숨길까요? (내용이 지워집니다)')) return;
  const row = btn.dataset.row;
  btn.disabled = true;
  try{
    await dashAiPost(Object.assign({ action:'aiEdit', row, comment: '' }, dashRowIdent_(row))); // v122
    const rec = dashFindRowRec(row);
    if(rec){ rec['AI코멘트'] = ''; rec['AI코멘트확인'] = '확인'; }
    showToast('AI 코멘트를 숨겼어요.');
    renderDash();
  }catch(e){
    btn.disabled = false;
    showToast('처리하지 못했어요: ' + e.message);
  }
}

async function dashSendFeedback(btn){
  const wrap = btn.closest('.fb-form');
  const text = wrap.querySelector('.fb-text').value.trim();
  const activityId = wrap.querySelector('.fb-activity').value;
  if(!text){ showToast('피드백 내용을 입력해 주세요.'); return; }
  btn.disabled = true; btn.textContent = '보내는 중…';
  try{
    const j = await dashPost_({
        action:'feedback',
        studentId:btn.dataset.sid, studentName:btn.dataset.name,
        activityId, feedback:text
      }); // v161 — 서버가 거절하면 성공 표시를 하지 않는다
    FEEDBACKS.push({ timestamp:new Date().toISOString(), studentId:btn.dataset.sid,
      studentName:btn.dataset.name, activityId, feedback:text, ack:false }); // v37 — 방금 보낸 피드백은 당연히 미확인
    showToast('피드백을 보냈어요. 학생 포털의 해당 활동 카드에 표시됩니다.');
    renderDash();
  }catch(e){
    btn.disabled = false; btn.textContent = '보내기';
    showToast('보내지 못했어요. 다시 시도해 주세요.');
  }
}

function dashDownloadCsv(){
  const rows = dashFilteredRows();
  if(!rows.length){ showToast('내려받을 기록이 없어요.'); return; }
  const cols = [
    ['타임스탬프', r=>{ const d=new Date(r.timestamp); return isNaN(d)?'':d.toLocaleString('ko-KR'); }],
    ['학번', r=>r.studentId], ['이름', r=>r.studentName],
    ['활동', r=>dashLessonTitle(String(r.gameName))], ['게임명(원본)', r=>r.gameName],
    ['선택 요약', r=>r.choiceSummary], ['실제 역사와의 차이', r=>r.diffSummary],
    ['학생 서술', r=>r.reflection],
    ['분류태그', r=>r['분류태그']||''], ['1줄요약', r=>r['1줄요약']||''],
    ['성취수준', r=>r['성취수준']||''], ['판단근거', r=>r['판단근거']||''],
    ['AI코멘트', r=>r['AI코멘트']||''], ['AI코멘트확인', r=>r['AI코멘트확인']||'']
  ];
  const esc = v => '"' + String(v==null?'':v).replace(/"/g,'""') + '"';
  const csv = '\uFEFF' + cols.map(c=>esc(c[0])).join(',') + '\n'
    + rows.map(r => cols.map(c=>esc(c[1](r))).join(',')).join('\n');
  const grade = $('selGrade').value, ban = $('selBan').value;
  const banLabel = ban === 'mine' ? '내담당반' : (ban ? ban+'반' : '');
  const name = `학습기록_${grade}학년${banLabel? '_'+banLabel:''}_${new Date().toISOString().slice(0,10)}.csv`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

function dashLessonTitle(id){
  if(id === '전체') return '전체(학기 총평)';
  return lessonTitle(id);
}
function dashDots(lv){ return lv==='상'?'●●●':lv==='중'?'●●○':lv==='하'?'●○○':'◌'; }
/* v26(2-2) — 평균 성취 계산: 상=3/중=2/하=1로 환산해 평균 낸 뒤 다시 텍스트 등급으로 되돌림.
 * 미분석(성취수준 빈값) 행은 평균 계산에서 제외한다. */
const ACHIEVE_SCORE_ = { 상:3, 중:2, 하:1 };
function dashAvgAchieveInfo_(records){
  const scored = records.map(r => ACHIEVE_SCORE_[String(r['성취수준']||'').trim()]).filter(v => v !== undefined);
  if(!scored.length) return null;
  const avg = scored.reduce((a,b) => a+b, 0) / scored.length;
  const label = avg >= 2.5 ? '상' : avg >= 1.5 ? '중' : '하';
  return { label, avg: avg.toFixed(1), count: scored.length };
}
/* v26(2-2) — 학생의 records 중 타임스탬프가 가장 최근인 것 하나. 반·활동 순서와 무관하게
 * 개인별로 계산하므로 반마다 진도가 달라도 문제없음. */
function dashMostRecentRecord_(records){
  if(!records.length) return null;
  return records.reduce((a,b) => new Date(b.timestamp) - new Date(a.timestamp) > 0 ? b : a);
}
function dashShorten(s,n){ return s.length>n ? s.slice(0,n)+'…' : s; }

/* 대시보드 이벤트 */
$('btnTeacherMode').addEventListener('click', () => {
  const g = $('teacherGate');
  const open = g.style.display === 'block';
  g.style.display = open ? 'none' : 'block';
  if(!open){
    const saved = store.get('dash_token_saved');
    if(saved){ $('tokenInput').value = saved; $('tokenRemember').checked = true; }
    $('tokenInput').focus();
  }
});

/* ── 학생 화면 미리보기 (교사용) ──
 * 실제 학생 로그인 없이 특정 학년·반 화면을 바로 확인. 백엔드 조회 없이
 * SESSION·STUDENT_DATA를 클라이언트에서 채워 넣는 방식이라 실제 기록에 영향 없음.
 * 단, 모듈형 활동(게임 등)의 "하러 가기" 링크는 실제 활동 페이지로 이동하므로
 * 거기서 실제로 제출하면 시트에 남을 수 있음 — 화면만 확인하는 용도로 안내함. */
function previewInitGradeOptions(){
  const grades = Object.keys(CONFIG.CURRICULUM);
  $('previewGrade').innerHTML = grades.map(g =>
    `<option value="${g}">${g}학년 ${CONFIG.CURRICULUM[g].subject}</option>`).join('');
}
async function startPreview(){
  const grade = Number($('previewGrade').value);
  const ban = Math.max(1, Number($('previewBan').value) || 1);
  const cur = CONFIG.CURRICULUM[grade];
  if(!cur){ showToast('해당 학년 설정을 찾을 수 없어요.'); return; }

  /* v70 — 기록 테스트 모드: 읽기 전용 미리보기가 아니라 그 반 99번 테스트 계정으로 실제 로그인한다.
   * 로그인 유지(portal_session)는 지운다 — 안 그러면 다음에 이 기기로 열 때 테스트 계정으로 자동 입장한다. */
  const sid = `${grade}${String(ban).padStart(2,'0')}99`;
  /* v83 — 학생 로그인에 비밀번호가 생겨서 테스트 계정은 교사 토큰으로 세션을 받는다(issueTestSession). */
  const token = $('previewToken').value.trim() || TOKEN || ''; // 공용·학교 PC에서도 쓰므로 기기에 저장된 토큰은 읽지 않는다
  if(!token){ showToast('교사 토큰을 입력해 주세요.'); $('previewToken').focus(); return; }
  try{
    const res = await fetch(CONFIG.WEBAPP_URL, { method: 'POST',
      body: JSON.stringify({ action: 'issueTestSession', token, studentId: sid, name: TEST_STUDENT_NAME }) });
    const r = await res.json();
    if(r.result !== 'success'){ showToast(r.message === '인증 실패' ? '교사 토큰이 맞지 않아요.' : (r.message || '테스트 계정으로 들어가지 못했어요.')); return; }
    H26Auth.set(r.session);
  }catch(e){ showToast('테스트 계정으로 들어가지 못했어요. 인터넷 연결을 확인해 주세요.'); return; }
  $('previewToken').value = '';
  $('teacherGate').style.display = 'none';
  $('previewGate').style.display = 'none';
  setPortalMode_('test'); // v166
  $('inputPw').value = '';
  await login(sid, TEST_STUDENT_NAME, false, true);
  store.del('portal_session');
  /* v81 — 기출 오답노트·체크리스트 웹앱이 읽는 별도 키. portal_session은 위처럼 지워야 하므로(자동 입장 방지) 따로 둔다. 테스트 계정만 넣는다. */
  if(SESSION) store.set('portal_handoff', JSON.stringify({ sid, name: TEST_STUDENT_NAME }));
  if(!SESSION){ setPortalMode_('student'); } // 로그인 실패 — 로그인 화면의 오류 메시지를 그대로 보여준다
}
$('btnPreviewMode').addEventListener('click', () => {
  const g = $('previewGate');
  const open = g.style.display === 'block';
  g.style.display = open ? 'none' : 'block';
});
$('btnPreviewStart').addEventListener('click', startPreview);
$('btnGate').addEventListener('click', () => enterDash($('tokenInput').value.trim()));
$('tokenInput').addEventListener('keydown', e => { if(e.key==='Enter') $('btnGate').click(); });
$('selGrade').addEventListener('change', () => { openDetailSid=null; dashRefreshBanOptions(); dashRefreshActivityOptions(); renderDash(); });
$('selBan').addEventListener('change', () => { openDetailSid=null; dashRefreshActivityOptions(); renderDash(); });
$('selActivity').addEventListener('change', () => renderDash());
$('studentSearch').addEventListener('input', () => {
  const matches = dashSearchStudents_($('studentSearch').value);
  if(!$('studentSearch').value.trim()){ $('studentSearchResults').style.display = 'none'; return; }
  dashRenderSearchResults_(matches);
});
$('studentSearch').addEventListener('keydown', ev => {
  if(ev.key !== 'Enter') return;
  const matches = dashSearchStudents_($('studentSearch').value);
  if(matches.length === 1) dashJumpToStudent_(matches[0].sid);
});
document.addEventListener('click', ev => {
  if(!$('studentSearchWrap').contains(ev.target)) $('studentSearchResults').style.display = 'none';
});
// v33 — 탐구포인트 탭 학생 검색. dashSearchStudents_는 학년·반 무관 전체 검색이라
// 반 필터를 안 건드리는 이 탭에도 그대로 재사용 가능.
$('ppSearch').addEventListener('input', () => {
  const matches = dashSearchStudents_($('ppSearch').value);
  if(!$('ppSearch').value.trim()){ $('ppSearchResults').style.display = 'none'; return; }
  ppRenderSearchResults_(matches);
});
$('ppSearch').addEventListener('keydown', ev => {
  if(ev.key !== 'Enter') return;
  const matches = dashSearchStudents_($('ppSearch').value);
  if(matches.length === 1) ppPickStudent_(matches[0].sid, matches[0].name);
});
document.addEventListener('click', ev => {
  if(!$('ppSearchWrap').contains(ev.target)) $('ppSearchResults').style.display = 'none';
});
$('btnCsv').addEventListener('click', dashDownloadCsv);
$('btnClCancelEdit').addEventListener('click', dashResetLessonForm);
$('clMulti').addEventListener('change', clToggleMulti);
$('clOwner').addEventListener('change', clRefreshOwnerHint);
$('clGrade').addEventListener('change', clRefreshOwnerHint);
$('clGrade').addEventListener('change', clRefreshUnitOptions_); // v194 — 단원 고르기 목록은 고른 학년 것만
$('clThinkingType').addEventListener('change', clRefreshBadgeNameOptions);
$('ckqFormType').addEventListener('change', ckqOnTypeChange); // v51: 자료 형식 기본값도 같이 맞춤 (v52: *필수 표시도 같이)
$('btnCkqCancel').addEventListener('click', dashResetCheckinLessonForm);
$('ckSetGrade').addEventListener('change', () => { dashRefreshCkSetLessons(); dashOnCkSetTargetChange_(); });
$('ckSetBanOne').addEventListener('change', dashLoadCkSetCurrent);
$('btnCkSetApply').addEventListener('click', dashApplyCkSet);
/* v40: ckStatCols 안 반 select/새로고침 버튼은 학년마다 동적으로 생성되므로
 * (dashRenderCkStatColumns_) 정적 리스너 대신 컨테이너에 이벤트 위임으로 붙인다. */
$('ckStatCols').addEventListener('change', (e) => {
  const m = e.target.id.match(/^ckViewBan_(\d+)$/);
  if(m) dashLoadCheckinAdmin(m[1]);
});
$('ckStatCols').addEventListener('click', (e) => {
  const m = e.target.id.match(/^btnCkViewRefresh_(\d+)$/);
  if(m){ CK_ADMIN_CACHE = null; dashLoadCheckinAdmin(m[1]); } // v118: 새로고침은 캐시를 버리고 다시 받는다
});
$('btnCkViewRefreshAll').addEventListener('click', () => {
  CK_ADMIN_CACHE = null; // v118
  dashRenderCkSummaryTable_();
  dashCheckinGrades_().forEach(grade => dashLoadCheckinAdmin(grade));
});
$('btnDashRefresh').addEventListener('click', async () => {
  /* v176 — 받는 동안 버튼을 잠그고 «새로고침 중…»으로 바꾼다. 전엔 토스트만 잠깐 떠서 다시 누르기 쉬웠고, 두 번 누르면 같은 요청이 겹쳐 나갔다. */
  const rb = $('btnDashRefresh');
  if(rb.disabled) return;
  rb.disabled = true; rb.textContent = '새로고침 중…';
  showToast('새로고침 중…');
  try{
    await dashLoadData();
    await loadCurriculum(); dashRefreshActivityOptions();
    renderDash(); dashRenderQuestions(); dashRenderAnnouncements(); dashRenderLessons(); dashRenderGradeInfoForm();
    dashRenderGongminBonus_();
    if(DASH_LOAD.checkin === 'ready' && CHECKIN_PLAN){ // v167
      CK_TODAY_LESSON = {};
      CK_ADMIN_CACHE = null; // v118
      await dashLoadCkSetCurrent();
      dashRenderCkSummaryTable_();
      dashCheckinGrades_().forEach(grade => dashLoadCheckinAdmin(grade));
      await dashLoadCheckinLessonsAdmin(); dashRenderCheckinLessonsList();
    }
    // v158 — 문화사 발굴단 탭을 한 번이라도 열었으면 그 탭도 새로 읽고 다시 그린다. 전엔 여기서 기록만 받고 탭은 옛 순위를 그대로 보여 줬다
    // (2026-11-10 효니: «새로고침해도 팀 순위가 안 바뀌어 Ctrl+Shift+R → 다시 로그인»).
    if(typeof ctRefresh_ === 'function' && typeof CT !== 'undefined' && CT.saved !== null) await ctRefresh_();
    dashRenderSideErr_(); // v176
    showToast(dashSideHasErr_() ? '갱신했어요. 다만 일부는 불러오지 못했어요(위 안내 참고).' : '최신 기록으로 갱신했어요.');
  }
  catch(e){ showToast('갱신 실패: ' + e.message); }
  finally{ rb.disabled = false; rb.textContent = '새로고침'; }
});
/* v160 — «나가기»는 화면만 숨기지 않고 교사 토큰과 학생 기록을 메모리에서 비운다. 전에는 토큰이 남아 «학생 화면 테스트»가 토큰 없이 열렸고,
 * 문화사 30초 타이머와 오늘 탭 실시간 구독도 계속 돌았다. 다시 들어오면 enterDash가 전부 새로 읽는다. */
function dashClearSession_(){
  TOKEN = ''; TEACHER_NAME = null;
  DASH_ROLE = 'full'; dashApplyRole_(); // v195 — 강사 화면에서 나가면 탭·숨김을 되돌린다(다음 로그인은 enterDash가 다시 정함)
  ROWS = []; FEEDBACKS = []; CLASS_FEEDBACKS = []; QUESTIONS = []; MESSAGES = [];
  DASH_STUDENT_ORDER = []; openDetailSid = null; PP_RECENT = [];
  if(typeof perfWhyClear_ === 'function') perfWhyClear_(); /* v203 점수 근거 창 */ PA_DATA = null; PERF_ADMIN_ROWS = []; PERF_STU_BAN = ''; PERF_STU_TITLE = ''; /* v204 */ PERF_MISSING_LAST = null; CK_ADMIN_CACHE = null; PERF_SHOW = {}; if($('perfShowCard')){ $('perfShowCard').style.display = 'none'; $('perfShowCard').innerHTML = ''; } // v175: 미응시자 명단도 비움 · v196 공개 상태·띠도
  PERF_STU_OPEN = false; perfStuFoldShow_(false); if($('perfStuFold')) $('perfStuFold').open = false; // v206 — 학생별 점수·조정 묶음도 비우고 접음(다음 로그인은 처음처럼)
  if(typeof ctAutoStop_ === 'function') ctAutoStop_();
  if(typeof tdStop_ === 'function') tdStop_();
  if(typeof helpDashStop_ === 'function') helpDashStop_(); // v177 — 도움 요청 읽기 멈춤·숫자·창 제목 지움
  if(typeof timedDashStop_ === 'function') timedDashStop_(); // v181 — 반별 제출 시간 읽기 멈춤
  if(typeof dashReadingClear_ === 'function') dashReadingClear_(); // v189 — 독서 기록·저장 안 한 판정 비움
  if(typeof dashGuideClear_ === 'function') dashGuideClear_(); // v213 — 공략집 글 비움
  /* 숨긴 화면에 남은 학생 기록도 비운다. 탭은 처음 탭(학생 기록)으로 돌려, 다시 들어왔을 때 비운 데이터로 그려진 낡은 탭이 보이지 않게 한다
   * (성적관리·학생 계정·문화사·오늘 탭은 탭을 누를 때 새로 읽는다). */
  try{
    PREVIEW_SEQ++; // 기다리던 «학생 화면 보기» 응답을 버린다
    previewCacheClear_(); // v168 — 미리 받아 둔 학생 화면도 버린다
    switchDashTab('records');
    renderDash(); dashRenderQuestions();
    $('paRequests').textContent = ''; $('paAccounts').innerHTML = ''; $('paBadge').style.display = 'none';
    $('perfAdminBox').textContent = '불러오는 중…'; $('semAdminBox').textContent = '불러오는 중…';
    $('gradesTodo').innerHTML = ''; $('perfMissBox').innerHTML = ''; $('perfMissCard').style.display = 'none'; PERF_MISSING_ERR = ''; // v188
    $('semFoldNote').textContent = ''; $('perfFoldNote').textContent = ''; SEM_ADMIN = { exams: [], show: 'OFF' }; // v188 — 묶음 요약에 앞 세션 숫자가 남지 않게
  }catch(e){}
}
$('btnDashOut').addEventListener('click', () => {
  dashClearSession_(); // v160
  $('tokenInput').value = '';
  setView_('login'); // v166
  $('teacherGate').style.display = 'none';
  if(typeof tdClearUrl_ === 'function') tdClearUrl_(); // v135 — ?dash=탭을 지워 새로고침이 학생 표지로 돌아오게
});

/* ── 초기 부팅: 커리큘럼(시트)을 먼저 불러온 뒤에야 로그인·미리보기·대시보드 필터가
 * 의미 있는 CONFIG.CURRICULUM을 참조할 수 있음. 그 전엔 로그인 버튼을 잠가 둠. ── */
/* v173 — 이 파일 뒤에 실리는 classic script(js/08·09·10)가 다 실렸다는 신호. js/10 맨 끝이 bootScriptsReady_()를 부른다.
 * initPortal은 tdDeepLink_·자동 로그인처럼 뒤 파일 선언에 닿는 코드 앞에서 이걸 기다린다.
 * v172는 DOMContentLoaded를 기다렸는데, 그건 학생 입장과 무관한 module·defer 스크립트(아이콘·«홈 화면에 추가»)까지 기다려서
 * 그 파일 하나가 늦으면 책이 그만큼 늦게 열리고, 안 오면 로그인 버튼이 잠긴 채 멈췄다(v172 검토에서 재현).
 * js/10이 끝내 안 실려도 멈추지 않게 DOMContentLoaded도 같은 신호로 받는다(그때는 전처럼 08 없이 이어 간다). */
let bootScriptsReady_;
const BOOT_SCRIPTS_READY = new Promise(r => { bootScriptsReady_ = r; });
document.addEventListener('DOMContentLoaded', () => bootScriptsReady_(), { once: true });

(async function initPortal(){
  const btn = $('btnLogin');
  btn.disabled = true; btn.textContent = '커리큘럼 불러오는 중…';

  /* v171 — 저장본(12시간 안)이 있으면 그걸로 바로 시작하고 부팅 때는 받지 않는다. 새 것은 bootCacheRefreshLater_가 로그인 조회 뒤에 받는다(js/01). */
  const curCached = bootCacheRead_(BOOT_CACHE_KEY.curriculum);
  const planCached = bootCacheRead_(BOOT_CACHE_KEY.plan);
  if(planCached){ CHECKIN_PLAN = planCached; CHECKIN_PLAN_FROM_CACHE = true; }
  else loadCheckinPlan(); // v169 — 커리큘럼과 같이 시작한다(전엔 커리큘럼이 끝난 뒤 시작해 그만큼 늦었다). 기다리지 않는다: 실패해도 로그인은 막지 않고, maybeStartCheckin이 필요하면 기다리거나 다시 받는다

  /* v170 — 자동 입장할 학생이면 책을 여는 조회(학생 기록·공지·오늘 체크인)도 커리큘럼과 같이 보낸다. 전에는 커리큘럼이 온 뒤에야 보냈다.
   * 조건은 login(silent)이 실제로 들어가는 조건과 같다: 기억된 학번·이름이 있고, 이 기기에 같은 학번의 유효한 세션이 있을 때.
   * ?dash= 주소(교사 딥링크)면 보내지 않는다. 조회만 하고 상태·화면은 안 건드린다 — login이 안 쓰면 그냥 버려진다. */
  let pre = null;
  try{
    const savedEarly = JSON.parse(store.get('portal_session') || 'null');
    const parsedEarly = savedEarly && savedEarly.name ? parseStudentId(String(savedEarly.sid)) : null;
    const heldEarly = window.H26Auth && H26Auth.get();
    const dashLink = new URLSearchParams(location.search).get('dash');
    if(parsedEarly && !dashLink && heldEarly && heldEarly.sid === savedEarly.sid){
      pre = loginPrefetch_(savedEarly.sid, savedEarly.name, parsedEarly, !!(curCached || planCached)); // v182 — 저장본으로 시작하면 새 커리큘럼·계획도 같은 응답에
    }
  }catch(e){}

  let ok;
  if(curCached){
    CONFIG.CURRICULUM = curCached; CURRICULUM_FROM_CACHE = true; ok = true; // v171
  }
  else ok = await loadCurriculum();
  /* v172 — 저장본이면 여기까지 기다림(await)이 한 번도 없어서, 이 파일 뒤에 실리는 js/08(tdDeepLink_)·09·10이 아직 없는 채로
   * 아래 코드가 돌았다. 그래서 저장본이 있는 기기에서 ?dash= 교사 주소가 대시보드로 안 가고 학생 자동 입장으로 흘렀다.
   * v173 — 뒤 스크립트가 실릴 때까지만 기다린다(BOOT_SCRIPTS_READY). 저장본 없는 길도 같이 기다린다:
   * 전에는 «커리큘럼 응답이 08보다 늦게 온다»에 기대고 있어서, 08이 더 늦으면 같은 일이 났다. 보통은 이미 실려 있어 기다림이 없다. */
  await BOOT_SCRIPTS_READY;
  if(!ok){
    showLoginError('커리큘럼 정보를 불러오지 못했어요. 새로고침해 주세요.');
  }

  btn.disabled = false; btn.textContent = '책 펼치기';
  previewInitGradeOptions();

  /* v135 — 시간표 앱에서 ?dash=탭으로 옴: 저장된 토큰이 있으면 바로 대시보드로 가고 학생 자동 로그인은 건너뛴다 (js/08-dash-today.js) */
  if(typeof tdDeepLink_ === 'function' && tdDeepLink_()){ bootCacheRefreshLater_(null); return; } // v171

  /* 자동 로그인 (이전 접속 기억) */
  const saved = store.get('portal_session');
  let loginDone = null;
  if(saved){
    try{
      const { sid, name } = JSON.parse(saved);
      $('inputId').value = sid; $('inputName').value = name;
      loginDone = login(sid, name, true, false, pre); // v170 — 미리 보낸 조회를 넘긴다(학번·이름이 같을 때만 쓰인다)
    }catch(e){}
  }
  /* v171 — 저장본으로 시작했으면 로그인 조회가 끝난 뒤 새로 받는다.
   * v182 — 자동 입장(pre)일 때만. 그때도 studentBoot&shared=1이 이미 새 것을 받았으면 아무것도 안 보낸다(못 받았을 때의 대비).
   * 자동 입장이 없으면(비밀번호를 기다림) 여기서 따로 받지 않는다 — 학생이 로그인할 때 studentBoot&shared=1이 같이 받는다. */
  if(pre) bootCacheRefreshLater_(loginDone);
})();
/* v175 — 수행평가 미응시자 명단(교사 전용, 읽기 전용이라 PREVIEW_MODE 가드 불필요). mode=perfMissing.
 * 이름은 백엔드 시트(수행평가미응시)에만 있고 이 공개 레포에는 없다.
 * v188: 팝업 대신 성적관리 탭 #perfMissCard에 고른 학년만 반별 표로 바로 보인다. 표는 번호·이름(좁게, 줄바꿈 없음) | 빠진 수행평가(한 줄에 꼬리표 하나),
 * 머리는 «N명 · M건»(N = 학생 수, M = 빠진 평가 수). 전에는 평가를 쉼표로 이어 붙여 «신항로 개/척»처럼 글자 중간에서 넘어갔다. */
let PERF_MISSING_LAST = null;
function perfMissingGroups_(rows){
  const g = {};
  (rows || []).forEach(r => {
    const k = r.studentId.slice(0, 3);
    const byStu = g[k] = g[k] || {};
    const s = byStu[r.studentId] = byStu[r.studentId] || { studentId: r.studentId, name: r.name, titles: [] };
    const label = (r.title || '(평가명 없음)') + (r.note ? ' (' + r.note + ')' : '');
    if(s.titles.indexOf(label) < 0) s.titles.push(label);
  });
  const out = {};
  Object.keys(g).forEach(k => { out[k] = Object.keys(g[k]).sort().map(id => g[k][id]); });
  return out;
}
async function perfMissingLoad_(){
  try{
    const res = await fetch(CONFIG.WEBAPP_URL + '?mode=perfMissing&token=' + encodeURIComponent(TOKEN));
    const data = await res.json();
    if(data.result !== 'success') throw new Error(data.message || '조회 실패');
    PERF_MISSING_LAST = data; PERF_MISSING_ERR = '';
  }catch(e){ PERF_MISSING_ERR = e.message || '조회 실패'; }
}
/* 옛 이름(v175 팝업 단추) — 다시 읽고 미응시자 카드로 간다 */
async function perfMissingOpen_(){
  await perfMissingLoad_(); perfMissingRender_(); gradesRenderTodo_(); gradesGo_('perfMissCard');
}
function perfMissingTableHtml_(k, list){
  const items = list.reduce((n, s) => n + s.titles.length, 0);
  return '<section class="gt-miss-ban"><h3>' + perfBanName_(k) + ' <small>' + list.length + '명 · ' + items + '건</small></h3>'
    + '<table class="gt-miss-table"><thead><tr><th class="no">번호</th><th class="nm">이름</th><th class="l">빠진 수행평가</th></tr></thead><tbody>'
    + list.map(s => '<tr><td class="no">' + Number(s.studentId.slice(3)) + '</td><td class="nm">' + escapeHtml(s.name) + '</td><td class="l"><span class="gt-tags">'
      + s.titles.map(t => '<span class="gt-tag">' + escapeHtml(t) + '</span>').join('') + '</span></td></tr>').join('')
    + '</tbody></table></section>';
}
function perfMissingRender_(){
  const card = $('perfMissCard'), box = $('perfMissBox'), head = $('perfMissHead');
  if(!card || !box) return;
  if(PERF_MISSING_ERR){
    card.style.display = ''; head.textContent = '';
    box.innerHTML = '<p class="dash-hint">' + escapeHtml('❌ 미응시자 명단을 불러오지 못했어요: ' + PERF_MISSING_ERR) + '</p><div class="gt-tools"><button type="button" class="perf-askbtn" onclick="perfMissingOpen_()">↻ 다시 시도</button></div>';
    return;
  }
  const g = perfMissingGroups_(gradesYearRows_(PERF_MISSING_LAST && PERF_MISSING_LAST.rows)), keys = Object.keys(g).sort();
  const total = keys.reduce((n, k) => n + g[k].length, 0), items = keys.reduce((n, k) => n + g[k].reduce((u, s) => u + s.titles.length, 0), 0);
  card.style.display = total ? '' : 'none';
  if(!total){ box.innerHTML = ''; head.textContent = ''; return; }
  head.textContent = total + '명 · ' + items + '건';
  const at = PERF_MISSING_LAST.at ? '<p class="dash-hint gt-miss-at">' + escapeHtml(PERF_MISSING_LAST.at) + ' 기준 · 답안이 없는 학생이에요. 나중에 응시하면 따로 채점해요.</p>' : '';
  // v207(2026-12-01 효니 «이게 정리된 형태가 맞는지») — 메모가 7~8줄 쌓여 명단 표가 아래로 밀렸다. 표를 먼저, 메모는 맨 아래 접힘(기본 닫힘·기억 안 함)
  const nList = (PERF_MISSING_LAST.notes || []).length;
  const notes = nList ? '<details class="fold-note gt-miss-notes"><summary>메모 ' + nList + '줄 (채점·명단 경위)</summary><ul class="perf-miss-notes">' + PERF_MISSING_LAST.notes.map(t => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul></details>' : '';
  const actions = '<div class="gt-tools"><button type="button" class="perf-askbtn" onclick="perfMissingCopy_()">📋 명단 복사</button></div>'; // 다시 읽기는 맨 위 ↻ 하나로(제미나이 의견: 새로고침 단추 셋)
  box.innerHTML = at + actions + '<div class="gt-miss-grid">' + keys.map(k => perfMissingTableHtml_(k, g[k])).join('') + '</div>' + notes;
}
async function perfMissingCopy_(){
  const g = perfMissingGroups_(gradesYearRows_(PERF_MISSING_LAST && PERF_MISSING_LAST.rows)), keys = Object.keys(g).sort();
  const lines = keys.map(k => perfBanName_(k) + ' (' + g[k].length + '명): ' + g[k].map(s => Number(s.studentId.slice(3)) + '번 ' + s.name + '(' + s.titles.join('·') + ')').join(', '));
  try{ await navigator.clipboard.writeText(GRADES_YEAR + '학년 수행평가 미응시자\n' + lines.join('\n')); showToast('명단을 복사했어요.'); }
  catch(e){ showToast('복사에 실패했어요.'); }
}
