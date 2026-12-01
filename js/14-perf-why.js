/* ══ v203 수행평가 «점수 근거» 보기 (교사 전용, 2026-11-30) ══
 * 효니가 노트북으로 학생을 한 명씩 불러 «왜 이 점수인지»를 같이 본다(효니 말 11-30 «이런 점이 감점됐다라는 걸 정확히 얘기해주려면 좀 더 자세히»).
 * 진입: 성적관리 탭 맨 위 «📋 점수 근거 보기» 단추 → 전체 화면 창. 한 학생 보기(번호 단추·◀▶·←→ 키) ↔ 반 전체 표.
 * 데이터: 점수는 PERF_ADMIN_ROWS(mode=perfScoreAdmin, 단일 출처), 설명은 백엔드 `수행평가근거상세`(mode=perfDetailAdmin&ban=, 반 단위 한 번).
 *   설명을 만든 뒤 점수가 바뀌면(조정·재업로드) 카드에 «근거 만든 뒤 점수가 바뀜»을 띄운다 — 점수는 늘 PERF_ADMIN_ROWS 값.
 * 읽기만 한다(쓰기 없음 → PREVIEW_MODE 가드 불필요). 학생 화면 코드는 이 파일을 부르지 않는다.
 * 로드 시점 코드는 상태 객체뿐(07 뒤·08 앞). */
/* ①②③ 동그라미 숫자는 포털 글꼴에서 ⓘ처럼 깨져 보여(11-30 캡처) 화면에서만 (1)(2)(3)으로 바꾼다 */
function pwE_(s){ return escapeHtml(String(s == null ? '' : s).replace(/[①-⑳]/g, c => '(' + (c.charCodeAt(0) - 0x245F) + ')')); }
const PW = { open:false, ban:'', sid:'', view:'one', cache:{}, bans:[], loading:'', gen:0 }; // gen: 로그아웃 때 올려 늦게 온 응답을 버림(검토 지적 2)
/* onclick 안에 넣는 값은 글자 종류를 좁힌다 — escapeHtml의 &#39;는 속성을 읽을 때 다시 '가 돼 JS 문자열을 빠져나온다(검토 지적 1) */
const pwId_ = v => String(v == null ? '' : v).replace(/[^0-9]/g, '');
const pwKey_ = v => String(v == null ? '' : v).replace(/[^A-Za-z0-9_]/g, '');

function pwRoot_(){
  let m = $('pwView');
  if(m) return m;
  m = document.createElement('div');
  m.id = 'pwView'; m.className = 'why'; m.hidden = true;
  m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'pwTitle');
  m.innerHTML = '<div class="why-top">'
    + '<div class="why-bar"><h2 class="why-title" id="pwTitle">📋 수행평가 점수 근거</h2>'
    + '<div class="why-bans" id="pwBans" role="tablist" aria-label="반 고르기"></div>'
    + '<div class="why-modes" role="tablist" aria-label="보기 방식"><button type="button" class="why-mode" data-v="one" onclick="pwSetView_(\'one\')">한 학생</button><button type="button" class="why-mode" data-v="table" onclick="pwSetView_(\'table\')">반 전체 표</button></div>'
    + '<button type="button" class="btn btn-sm btn-ghost" onclick="pwReload_()">↻ 새로고침</button>'
    + '<button type="button" class="btn btn-sm" onclick="pwClose_()" aria-label="점수 근거 닫기">✕ 닫기</button></div>'
    + '<div class="why-nav" id="pwNav"></div></div>'
    + '<div class="why-body" id="pwBody"></div>';
  document.body.appendChild(m);
  document.addEventListener('keydown', ev => {
    if(!PW.open) return;
    if(ev.key === 'Escape'){ pwClose_(); return; }
    if(PW.view !== 'one' || /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target && ev.target.tagName) || '')) return;
    if(ev.key === 'ArrowRight'){ ev.preventDefault(); pwStep_(1); }
    else if(ev.key === 'ArrowLeft'){ ev.preventDefault(); pwStep_(-1); }
  });
  return m;
}
/* 고른 학년의 반 목록 = 점수 행의 반 + 근거가 올라온 반 */
function pwBanList_(){
  const s = new Set(gradesYearRows_(PERF_ADMIN_ROWS).map(r => r.studentId.slice(0, 3)));
  PW.bans.filter(b => b.charAt(0) === GRADES_YEAR).forEach(b => s.add(b));
  return Array.from(s).sort();
}
/* v204 — title을 주면 그 학생의 그 평가 카드로 바로 내려간다(성적관리 «근거 보기»에서 글별 근거가 없는 평가를 누를 때) */
async function perfWhyOpen_(sid, title){
  const m = pwRoot_();
  PW.open = true; m.hidden = false; document.body.classList.add('why-open');
  if(!PERF_ADMIN_ROWS.length && DASH_LOAD.grades !== 'loading'){ try{ await dashLoadPerfStatus_(); }catch(e){} }
  if(!PW.bans.length){
    try{
      const d = await fetchJsonRetry_(CONFIG.WEBAPP_URL + '?mode=perfDetailAdmin&token=' + encodeURIComponent(TOKEN));
      if(d.result === 'success') PW.bans = d.bans || [];
    }catch(e){ /* 반 목록은 점수 행으로도 만든다 */ }
  }
  const bans = pwBanList_();
  const want = sid ? String(sid).slice(0, 3) : (store.get('dash_pw_ban') || '');
  const ban = bans.indexOf(want) >= 0 ? want : (bans[0] || '');
  if(sid) PW.sid = String(sid);
  await pwPickBan_(ban, !!sid);
  const x = m.querySelector('.why-bar .btn:last-child'); if(x) x.focus();
  if(sid && title && PW.sid === String(sid) && PW.ban === ban){
    const row = ((PW.cache[ban] || {})[PW.sid] || { t:{} }).t[title];
    const area = row && row.detail && row.detail.area;
    if(area) pwGo_(PW.sid, pwKey_(area));
  }
}
function pwClose_(){
  const m = $('pwView');
  PW.open = false;
  if(m) m.hidden = true;
  document.body.classList.remove('why-open');
}
/* 로그아웃(dashClearSession_)·학년 바꾸기 때 비움 */
function perfWhyClear_(){ PW.gen++; PW.cache = {}; PW.bans = []; PW.sid = ''; PW.ban = ''; PW.view = 'one'; pwClose_(); }
async function pwReload_(){ delete PW.cache[PW.ban]; await dashLoadPerfStatus_(); await pwPickBan_(PW.ban, true); }
async function pwPickBan_(ban, keepSid){
  PW.ban = ban;
  if(ban) store.set('dash_pw_ban', ban);
  pwPaintBans_();
  if(!ban){ $('pwNav').innerHTML = ''; $('pwBody').innerHTML = '<p class="why-empty">' + GRADES_YEAR + '학년은 올라온 점수가 없어요.</p>'; return; }
  if(!PW.cache[ban]){
    PW.loading = ban;
    const gen = PW.gen;
    $('pwBody').innerHTML = '<p class="why-empty">' + perfBanName_(ban) + ' 근거를 불러오는 중…</p>';
    try{
      const d = await fetchJsonRetry_(CONFIG.WEBAPP_URL + '?mode=perfDetailAdmin&token=' + encodeURIComponent(TOKEN) + '&ban=' + encodeURIComponent(ban));
      if(d.result !== 'success') throw new Error(d.message || '조회 실패');
      if(gen !== PW.gen) return; // 불러오는 사이 로그아웃했으면 버림
      const by = {};
      (d.rows || []).forEach(r => { (by[r.studentId] = by[r.studentId] || { name:r.name, t:{} }).t[r.title] = r; });
      PW.cache[ban] = by;
      (d.bans || []).forEach(b => { if(PW.bans.indexOf(b) < 0) PW.bans.push(b); });
    }catch(e){
      PW.loading = '';
      if(PW.ban !== ban) return;
      $('pwBody').innerHTML = '<p class="why-empty">❌ 근거를 불러오지 못했어: ' + pwE_(e.message) + ' (백엔드 재배포 전이면 안 열려요)</p>'
        + '<p class="why-empty"><button type="button" class="btn btn-sm" onclick="pwPickBan_(\'' + pwId_(ban) + '\', true)">다시 시도</button></p>';
      return;
    }
    PW.loading = '';
    if(PW.ban !== ban) return; // 불러오는 사이 다른 반을 눌렀으면 그 반 화면을 덮지 않는다
  }
  const list = pwStudents_(ban);
  if(!keepSid || !list.some(s => s.sid === PW.sid)) PW.sid = list.length ? list[0].sid : '';
  pwRender_();
}
/* v204 — 성적관리 «근거 보기» 팝업(07 dashLoadPerfEvidence_)이 글별 근거가 없는 평가를 열 때 이 반 근거를 빌려 쓴다(같은 캐시) */
async function pwDetailFor_(sid, title){
  const ban = String(sid).slice(0, 3);
  if(!PW.cache[ban]){
    const gen = PW.gen;
    const d = await fetchJsonRetry_(CONFIG.WEBAPP_URL + '?mode=perfDetailAdmin&token=' + encodeURIComponent(TOKEN) + '&ban=' + encodeURIComponent(ban));
    if(d.result !== 'success') throw new Error(d.message || '조회 실패');
    if(gen !== PW.gen) return null;
    const by = {};
    (d.rows || []).forEach(r => { (by[r.studentId] = by[r.studentId] || { name:r.name, t:{} }).t[r.title] = r; });
    PW.cache[ban] = by;
  }
  const r = ((PW.cache[ban] || {})[String(sid)] || { t:{} }).t[title];
  return r && r.detail ? r.detail : null;
}
function pwPaintBans_(){
  const box = $('pwBans');
  if(!box) return;
  box.innerHTML = pwBanList_().map(b => '<button type="button" role="tab" class="why-ban' + (b === PW.ban ? ' is-on' : '') + '" aria-selected="' + (b === PW.ban) + '" onclick="pwPickBan_(\'' + pwId_(b) + '\')">'
    + Number(b.charAt(0)) + '-' + Number(b.slice(1)) + '</button>').join('');
  document.querySelectorAll('#pwView .why-mode').forEach(x => { x.classList.toggle('is-on', x.dataset.v === PW.view); x.setAttribute('aria-selected', String(x.dataset.v === PW.view)); });
}
/* 그 반 학생 = 점수 행 + 근거 행(이름은 점수 행 우선) */
function pwStudents_(ban){
  const m = {};
  PERF_ADMIN_ROWS.filter(r => r.studentId.slice(0, 3) === ban).forEach(r => { m[r.studentId] = m[r.studentId] || { sid:r.studentId, name:r.name }; });
  const by = PW.cache[ban] || {};
  Object.keys(by).forEach(sid => { if(!m[sid]) m[sid] = { sid, name:by[sid].name }; });
  return Object.values(m).sort((a, b) => a.sid.localeCompare(b.sid));
}
/* 한 학생의 영역 목록: 근거가 있는 영역은 근거 순서대로, 점수만 있는 영역은 뒤에 */
function pwAreas_(ban, sid){
  const det = ((PW.cache[ban] || {})[sid] || { t:{} }).t;
  const titles = new Set(Object.keys(det));
  PERF_ADMIN_ROWS.filter(r => r.studentId === sid).forEach(r => titles.add(r.title));
  return Array.from(titles).map(title => {
    const row = PERF_ADMIN_ROWS.find(r => r.studentId === sid && r.title === title) || null;
    const d = det[title] ? det[title].detail || null : null;
    return { title, row, d, order: d && isFinite(d.order) ? Number(d.order) : 99 };
  }).sort((a, b) => (a.order - b.order) || a.title.localeCompare(b.title));
}
function pwSetView_(v){ PW.view = v; pwPaintBans_(); pwRender_(); }
function pwStep_(dir){
  const list = pwStudents_(PW.ban);
  const i = list.findIndex(s => s.sid === PW.sid);
  const j = i + dir;
  if(j < 0 || j >= list.length) return;
  pwGo_(list[j].sid);
}
function pwGo_(sid, area){
  PW.sid = sid; PW.view = 'one';
  pwPaintBans_(); pwRender_();
  const body = $('pwBody');
  if(area){ const t = document.getElementById('pwA_' + area); if(t){ t.scrollIntoView({ block:'start' }); t.classList.add('is-hl'); } }
  else if(body) body.scrollTop = 0;
}
function pwRender_(){
  const list = pwStudents_(PW.ban);
  const nav = $('pwNav'), body = $('pwBody');
  if(!list.length){ nav.innerHTML = ''; body.innerHTML = '<p class="why-empty">이 반은 올라온 점수·근거가 없어요.</p>'; return; }
  if(PW.view === 'table'){
    nav.innerHTML = '<p class="why-nav-hint">점수 칸을 누르면 그 학생 근거로 가요. 반 전체 표는 선생님만 보는 화면이에요.</p>';
    body.innerHTML = pwTableHtml_(list);
    return;
  }
  const i = Math.max(0, list.findIndex(s => s.sid === PW.sid));
  const s = list[i];
  nav.innerHTML = '<button type="button" class="why-step" onclick="pwStep_(-1)"' + (i === 0 ? ' disabled' : '') + ' aria-label="이전 학생">◀</button>'
    + '<div class="why-nums" role="tablist" aria-label="번호로 학생 고르기">' + list.map(x => '<button type="button" role="tab" class="why-num' + (x.sid === s.sid ? ' is-on' : '') + '" aria-selected="' + (x.sid === s.sid) + '" onclick="pwGo_(\'' + pwId_(x.sid) + '\')">' + Number(x.sid.slice(3)) + '</button>').join('') + '</div>'
    + '<button type="button" class="why-step" onclick="pwStep_(1)"' + (i === list.length - 1 ? ' disabled' : '') + ' aria-label="다음 학생">▶</button>';
  const areas = pwAreas_(PW.ban, s.sid);
  const gen = ((PW.cache[PW.ban] || {})[s.sid] || { t:{} }).t;
  const genNote = Object.values(gen).map(x => x.detail && x.detail.general).filter(Boolean)[0];
  body.innerHTML = '<div class="why-stu"><header class="why-who"><span class="why-who-no">' + Number(s.sid.slice(3)) + '번</span><b class="why-who-name">' + pwE_(s.name) + '</b>'
    + '<span class="why-who-sid">' + pwE_(s.sid) + ' · ' + (i + 1) + '/' + list.length + '</span></header>'
    + (genNote ? '<p class="why-gen">※ ' + pwE_(genNote) + '</p>' : '')
    + '<div class="why-grid">' + areas.map((a, k) => pwCardHtml_(a, k)).join('') + '</div></div>';
  body.scrollTop = 0;
  const nb = nav.querySelector('.why-num.is-on'); if(nb && nb.scrollIntoView) nb.scrollIntoView({ block:'nearest', inline:'center' });
}
function pwScore_(a){
  if(a.row) return { score:a.row.score, max:a.row.max, from:'portal' };
  if(a.d && a.d.score !== null && a.d.score !== undefined && a.d.score !== '') return { score:a.d.score, max:a.d.max, from:'detail' };
  return { score:null, max:a.d ? a.d.max : '', from:'' };
}
function pwState_(a){
  const sc = pwScore_(a);
  if(sc.score === null || sc.score === '' || !isFinite(Number(sc.score))) return 'none';
  return Number(sc.score) >= Number(sc.max) ? 'full' : 'cut';
}
const PW_OK = { true:['ok', '✓', '채움'], false:['no', '✗', '빠짐'], null:['unk', '?', '확인 필요'] };
function pwCardHtml_(a, k){
  const d = a.d, sc = pwScore_(a), st = pwState_(a);
  const name = d && d.name ? d.name : a.title;
  const scoreHtml = sc.score === null || sc.score === '' ? '<span class="why-noscore">' + pwE_((d && d.status) || '점수 없음') + '</span>'
    : '<b>' + pwE_(String(sc.score)) + '</b><span>/ ' + pwE_(String(sc.max)) + '</span>';
  let h = '<section class="why-card s-' + st + '" id="pwA_' + pwKey_(d && d.area ? d.area : 'x' + k) + '" style="--i:' + k + '">'
    + '<header class="why-card-h"><div><h3>' + pwE_(name) + '</h3><small>' + pwE_(d && d.sub ? d.sub : a.title) + '</small></div><div class="why-score">' + scoreHtml + '</div></header>';
  if(!d){
    h += '<p class="why-noev">근거 기록 없음 — 원본 확인 <small>(이 평가는 근거가 아직 안 올라왔어요)</small></p></section>';
    return h;
  }
  if(sc.from === 'portal' && d.score !== null && d.score !== undefined && d.score !== '' && Number(d.score) !== Number(sc.score))
    h += '<p class="why-warn">⚠ 근거를 만든 뒤 점수가 바뀌었어요(근거 ' + pwE_(String(d.score)) + '점 → 지금 ' + pwE_(String(sc.score)) + '점). 아래 설명은 ' + pwE_(String(d.score)) + '점 기준이에요.</p>';
  if(sc.from === 'detail') h += '<p class="why-muted">포털에는 아직 이 점수가 없어요 — 채점 파일 점수라 학생 포털 화면과 다를 수 있어요.</p>';
  if(d.status) h += '<p class="why-tag">' + pwE_(d.status) + '</p>';
  if(d.one) h += '<p class="why-one">' + pwE_(d.one) + '</p>';
  if(d.changed) h += '<p class="why-chg"><span class="why-chg-lbl">✎ 선생님이 바꾼 점수</span><b>' + pwE_(String(d.changed.from)) + '점 → ' + pwE_(String(d.changed.to)) + '점</b>'
    + (d.changed.reason ? '<span class="why-chg-why">' + pwE_(d.changed.reason) + '</span>' : '<span class="why-noev">근거 기록 없음 — 원본 확인</span>') + '</p>';
  (d.els || []).forEach(el => {
    h += '<div class="why-el"><div class="why-el-h"><span>' + pwE_(el.name) + '</span>' + (el.got !== undefined && el.got !== null ? '<b>' + pwE_(String(el.got)) + ' / ' + pwE_(String(el.max)) + '</b>' : '') + '</div>'
      + '<ul class="why-conds">' + (el.conds || []).map(c => { const o = PW_OK[String(c.ok)] || PW_OK.null; return '<li class="why-c-' + o[0] + '"><span class="why-c-ic" aria-label="' + o[2] + '">' + o[1] + '</span><span class="why-c-txt"><b>' + pwE_(c.name) + '</b>'
        + (c.why ? '<span' + (/근거 기록 없음/.test(c.why) ? ' class="why-noev"' : '') + '>' + pwE_(c.why) + '</span>' : '') + '</span></li>'; }).join('') + '</ul></div>';
  });
  if(d.good && d.good.length) h += '<div class="why-sec"><p class="why-sec-h">👍 잘한 점</p><ul class="why-lines">' + d.good.map(x => '<li>' + pwE_(x) + '</li>').join('') + '</ul></div>';
  if(d.lines && d.lines.length) h += '<ul class="why-lines">' + d.lines.map(x => '<li' + (/근거 기록 없음/.test(x) ? ' class="why-noev"' : '') + '>' + pwE_(x) + '</li>').join('') + '</ul>';
  if(d.pf) h += pwPortfolioHtml_(d.pf);
  if(d.noEvidence) h += '<p class="why-noev">근거 기록 없음 — 원본 확인</p>';
  if(d.notes && d.notes.length) h += '<ul class="why-notes">' + d.notes.map(x => '<li>※ ' + pwE_(x) + '</li>').join('') + '</ul>';
  if(d.fb) h += '<details class="why-more"><summary>AI 의견 전문 보기</summary>' + (d.fbNote ? '<p class="why-muted">' + pwE_(d.fbNote) + '</p>' : '') + '<div class="why-fb">' + pwE_(d.fb) + '</div></details>';
  return h + '</section>';
}
function pwPortfolioHtml_(pf){
  const top = pf.top || [];
  let h = '<div class="why-sec"><p class="why-sec-h">점수에 들어간 글 ' + top.length + '개' + (pf.n !== undefined ? ' <small>(채점한 글 ' + pf.n + '개 중 높은 순)</small>' : '') + '</p>';
  if(pf.short > 0) h += '<p class="why-short">글이 <b>' + pf.short + '개 모자라요</b> → 모자란 ' + pf.short + '칸은 0점</p>';
  /* 3점 글은 칩으로 짧게, 3점이 아닌 글만 이유·글 일부와 함께 줄로(만점 학생이 10줄로 늘어지지 않게) */
  const full = top.filter(p => Number(p.score) >= 3), low = top.filter(p => Number(p.score) < 3);
  if(full.length) h += '<p class="why-pf-full"><span class="why-pf-lbl">3점 ' + full.length + '개</span>' + full.map(p => '<span class="why-pf-chip">' + pwE_(p.tag || '(활동 표시 없음)') + '</span>').join('') + '</p>';
  if(low.length) h += '<ul class="why-pf">' + low.map(p => '<li class="is-low"><span class="why-pf-s">' + pwE_(String(p.score)) + '점</span><span class="why-pf-t">' + pwE_(p.tag || '(활동 표시 없음)') + '</span>'
    + '<span class="why-pf-why">' + pwE_(p.reason || '근거 기록 없음 — 원본 확인') + '</span>' + (p.text ? '<span class="why-pf-text">“' + pwE_(p.text) + '”</span>' : '') + '</li>').join('') + '</ul>';
  if(pf.rest && pf.rest.length) h += '<details class="why-more"><summary>10개 밖 글 ' + pf.rest.length + '개 (합계에 안 들어감)</summary><ul class="why-lines">' + pf.rest.map(p => '<li>' + pwE_((p.tag || '') + ' ' + p.score + '점' + (Number(p.score) < 3 && p.reason ? ' — ' + p.reason : '')) + '</li>').join('') + '</ul></details>';
  if(pf.excluded && pf.excluded.length) h += '<details class="why-more"><summary>채점에서 뺀 글 ' + pf.excluded.length + '개</summary><ul class="why-lines">' + pf.excluded.map(p => '<li>' + pwE_((p.tag || '') + (p.reason ? ' — ' + p.reason : '')) + '</li>').join('') + '</ul></details>';
  return h + '</div>';
}
/* 반 전체 표(선생님만 보는 화면) — 칸 색: 만점·감점·점수 없음, ※ 특별 사정, ✎ 선생님이 바꿈 */
function pwTableHtml_(list){
  const cols = [];
  list.forEach(s => pwAreas_(PW.ban, s.sid).forEach(a => { if(!cols.some(c => c.title === a.title)) cols.push({ title:a.title, order:a.order, name:a.d && a.d.name ? a.d.name : a.title, max:pwScore_(a).max, area:a.d && a.d.area }); }));
  cols.sort((a, b) => (a.order - b.order) || a.title.localeCompare(b.title));
  const head = '<tr><th class="why-t-who">번호 이름</th>' + cols.map(c => '<th><span>' + pwE_(c.name) + '</span><small>' + pwE_(String(c.max || '')) + '점</small></th>').join('') + '</tr>';
  const rows = list.map(s => {
    const areas = pwAreas_(PW.ban, s.sid);
    return '<tr><th class="why-t-who"><button type="button" class="why-t-name" onclick="pwGo_(\'' + pwId_(s.sid) + '\')">' + Number(s.sid.slice(3)) + ' ' + pwE_(s.name) + '</button></th>' + cols.map(c => {
      const a = areas.find(x => x.title === c.title);
      if(!a) return '<td class="s-none">—</td>';
      const sc = pwScore_(a), st = pwState_(a);
      const mk = (a.d && a.d.changed ? '<i title="선생님이 바꿈">✎</i>' : '') + (a.d && a.d.status ? '<i title="' + pwE_(a.d.status) + '">※</i>' : '') + (!a.d ? '<i title="근거 없음">?</i>' : '');
      return '<td class="s-' + st + '"><button type="button" onclick="pwGo_(\'' + pwId_(s.sid) + '\',\'' + pwKey_(a.d && a.d.area ? a.d.area : '') + '\')">' + (sc.score === null || sc.score === '' ? '<span class="why-t-none">' + pwE_((a.d && a.d.status) || '없음') + '</span>' : '<b>' + pwE_(String(sc.score)) + '</b>') + mk + '</button></td>';
    }).join('') + '</tr>';
  }).join('');
  return '<div class="why-table-wrap"><table class="why-table"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>'
    + '<p class="why-legend"><span class="s-full">만점</span><span class="s-cut">감점 있음</span><span class="s-none">점수 없음</span> ✎ 선생님이 AI 점수를 바꿈 · ※ 특별 사정(보충·개별반 등) · ? 근거 없음</p>';
}
