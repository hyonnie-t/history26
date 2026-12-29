/* ══════════════ 교사 대시보드 «공략집» 탭 (v213, 2026-12-30) ══════════════
 * 학생이 guide.html에서 낸 «영현쌤 역사 수업 공략집» 글을 읽고 승인·돌려보내기 한다. 승인한 글만 공개 공략집에 실린다.
 * 데이터 mode=guideAdmin(시즌 하나 전부) 한 번, 거르기는 화면에서. 판정 action=guideJudge(여러 개를 한 번에). 칸 이름·라벨은 js/guide-data.js를 같이 쓴다.
 * 글마다 판번호(rev)를 같이 보내, 읽는 사이 학생이 고친 글은 승인되지 않고 다시 뜬다. 강사 탭 목록에는 없다. PREVIEW_MODE에서는 읽지도 쓰지도 않는다.
 * 로드 시점 코드는 상태 객체뿐(TOKEN·CONFIG·$·showToast·banMatches_는 함수 안에서만 쓴다). */
const GDA = { st: 'idle', data: null, err: '', f: { state: '대기', ban: 'all', slot: '' }, pick: {}, ask: '', del: '', busy: false, seq: 0 };
const GDA_STATES = [['대기', '기다리는 글'], ['승인', '실린 글'], ['돌려줌', '돌려보낸 글'], ['', '모두']];
const GDA_REASONS = ['조금만 더 자세히 써 주세요.', '친구 이름이 들어 있어요. 이름을 빼 주세요.', '후배가 읽기 좋은 말로 바꿔 주세요.', '역사 수업 이야기로 써 주세요.'];

function gdaEsc_(s){ return escapeHtml(s == null ? '' : String(s)); }
function dashGuideOpen_(){
  if(PREVIEW_MODE || !TOKEN) return;
  if(GDA.st === 'idle' || GDA.st === 'error') gdaLoad_(); else gdaRender_();
}
function dashGuideClear_(){ // «나가기» — 학생 글을 화면·메모리에서 비우고, 늦게 온 응답도 버린다
  GDA.seq++;
  Object.assign(GDA, { st: 'idle', data: null, err: '', f: { state: '대기', ban: 'all', slot: '' }, pick: {}, ask: '', del: '', busy: false });
  const b = $('gdaBox'); if(b) b.innerHTML = '';
}
async function gdaLoad_(season){
  if(!TOKEN || PREVIEW_MODE || GDA.busy) return;
  const my = ++GDA.seq, want = season || (GDA.data && GDA.data.season) || '';
  if(!GDA.data) GDA.st = 'loading';
  GDA.err = ''; gdaRender_();
  try{
    const d = await fetchJsonRetry_(CONFIG.WEBAPP_URL + '?mode=guideAdmin&token=' + encodeURIComponent(TOKEN) + (want ? '&season=' + encodeURIComponent(want) : ''));
    if(my !== GDA.seq) return;
    if(d.result !== 'success' || !Array.isArray(d.entries)) throw new Error(d.message === '인증 실패' ? '토큰이 맞지 않아요. 다시 들어와 주세요.' : '공략을 불러오지 못했어요.');
    d.entries = d.entries.filter(x => GuideData.by[x.slot]);
    GDA.data = d; GDA.st = 'ready'; GDA.ask = ''; GDA.del = '';
    const ids = {}; d.entries.forEach(x => { ids[x.id + ':' + x.rev] = 1; });
    Object.keys(GDA.pick).forEach(k => { if(!ids[k]) delete GDA.pick[k]; }); // 그새 고친 글은 고르기에서 뺀다
  }catch(e){
    if(my !== GDA.seq) return;
    GDA.err = /토큰|공략/.test(e.message) ? e.message : '불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
    if(!GDA.data) GDA.st = 'error'; else showToast(GDA.err);
  }
  gdaRender_();
}
function gdaKey_(x){ return x.id + ':' + x.rev; }
function gdaIsTest_(x){ return String(x.studentId).slice(1, 3) === '99'; }
function gdaWarn_(x){ return (x.names || []).length > 0 || !!x.digits; }
function gdaList_(noState){
  const f = GDA.f;
  return GDA.data.entries.filter(x => {
    const s = String(x.studentId);
    return (noState || !f.state || x.state === f.state) && (!f.slot || x.slot === f.slot) && (f.ban === 'all' || s.slice(0, f.ban.length) === f.ban);
  }).sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)));
}
function gdaSet_(k, v){ GDA.f[k] = v; GDA.pick = {}; GDA.ask = ''; GDA.del = ''; gdaRender_(); }
function gdaPick_(key, on){ if(on) GDA.pick[key] = 1; else delete GDA.pick[key]; gdaBar_(); }
function gdaPickAll_(){ // 살펴볼 점이 있는 글과 돌려보낸 글은 한꺼번에 고르지 않는다
  const l = gdaList_().filter(x => x.state === '대기' && !gdaWarn_(x)), all = l.every(x => GDA.pick[gdaKey_(x)]);
  l.forEach(x => { if(all) delete GDA.pick[gdaKey_(x)]; else GDA.pick[gdaKey_(x)] = 1; });
  gdaRender_();
}
function gdaBar_(){
  const n = Object.keys(GDA.pick).length, b = $('gdaApprove');
  if(b){ b.disabled = !n || GDA.busy; b.textContent = n ? '고른 ' + n + '개 싣기' : '글을 골라 주세요'; }
}
function gdaAsk_(id){ GDA.ask = GDA.ask === id ? '' : id; GDA.del = ''; gdaRender_(); const i = $('gdaReason'); if(i) i.focus(); }
function gdaAskDel_(id){ GDA.del = GDA.del === id ? '' : id; GDA.ask = ''; gdaRender_(); }
function gdaOne_(id, state){
  const x = GDA.data && GDA.data.entries.find(y => y.id === id); if(!x) return;
  const reason = state === '돌려줌' ? String(($('gdaReason') || {}).value || '').trim() : '';
  if(state === '돌려줌' && !reason){ showToast('학생에게 보일 이유를 써 주세요.'); return; }
  gdaJudge_([{ id: x.id, rev: x.rev, state: state, reason: reason }]);
}
function gdaApprove_(){
  gdaJudge_(Object.keys(GDA.pick).map(k => { const i = k.lastIndexOf(':'); return { id: k.slice(0, i), rev: Number(k.slice(i + 1)), state: '승인' }; }));
}
async function gdaJudge_(items){
  if(GDA.busy || !items.length || PREVIEW_MODE || !TOKEN) return;
  GDA.busy = true; gdaRender_();
  const my = ++GDA.seq; // 읽던 옛 목록이 판정 뒤에 덮지 않게
  try{
    const r = await portalPost_({ action: 'guideJudge', token: TOKEN, items: items });
    if(my !== GDA.seq) return;
    if(r.result !== 'success') throw Object.assign(new Error(r.message || '저장하지 못했어요.'), { say: true });
    const done = {}; (r.done || []).forEach(id => { done[id] = 1; });
    items.forEach(it => { const x = done[it.id] && GDA.data.entries.find(y => y.id === it.id); if(x){ x.state = it.state; x.reason = it.reason || ''; } });
    GDA.data.entries = GDA.data.entries.filter(x => x.state !== '삭제');
    GDA.pick = {}; GDA.ask = ''; GDA.del = '';
    const stale = (r.stale || []).length, what = { '승인': '공략집에 실었어요', '돌려줌': '돌려보냈어요', '대기': '공략집에서 내렸어요', '삭제': '지웠어요' }[items[0].state];
    showToast((r.done || []).length + '개를 ' + what + '.' + (stale ? ' ' + stale + '개는 그사이 학생이 고쳐서 새로 불러왔어요.' : ''));
    GDA.busy = false;
    if(stale || (r.done || []).length < items.length) return gdaLoad_();
  }catch(e){
    if(my !== GDA.seq) return;
    GDA.busy = false;
    showToast(e.say ? e.message : '저장됐는지 확인하지 못했어요. 새로 불러올게요.');
    if(!e.say) return gdaLoad_();
  }
  gdaRender_();
}
function gdaCard_(x){
  const s = GuideData.by[x.slot], k = gdaKey_(x), id = gdaEsc_(x.id), dis = GDA.busy ? ' disabled' : '';
  const warn = [];
  if((x.names || []).length) warn.push('학생 이름과 같은 말: ' + x.names.join(', '));
  if(x.digits) warn.push('긴 숫자');
  const b = (cls, fn, t) => '<button type="button" class="btn btn-sm ' + cls + '"' + dis + ' onclick="' + fn + '">' + t + '</button>';
  let act = '';
  if(x.state !== '승인') act += b('', "gdaOne_('" + id + "','승인')", '싣기');
  else act += b('btn-ghost', "gdaOne_('" + id + "','대기')", '공략집에서 내리기');
  act += b('btn-ghost', "gdaAsk_('" + id + "')", '돌려보내기') + b('btn-ghost', "gdaAskDel_('" + id + "')", '지우기');
  return '<article class="gda-card"><div class="gda-top">'
    + (x.state !== '승인' ? '<label class="gda-ck"><input type="checkbox"' + (GDA.pick[k] ? ' checked' : '') + dis + ' onchange="gdaPick_(\'' + gdaEsc_(k) + '\', this.checked)"><b>' + gdaEsc_(s.name) + '</b></label>' : '<b>' + gdaEsc_(s.name) + '</b>')
    + '<span>' + gdaEsc_(x.studentId) + ' ' + gdaEsc_(x.studentName) + (gdaIsTest_(x) ? ' (시험용, 공개 안 됨)' : '') + '</span></div>'
    + (warn.length ? '<p class="gda-warn">살펴볼 점 · ' + gdaEsc_(warn.join(' · ')) + '</p>' : '')
    + '<dl class="gda-dl"><dt>닉네임</dt><dd>' + gdaEsc_(x.nick) + '</dd>'
    + s.fields.map(f => '<dt>' + gdaEsc_(f.label) + '</dt><dd>' + (f.stars ? '★'.repeat(Number(x.data[f.k]) || 0) : gdaEsc_(x.data[f.k])) + '</dd>').join('') + '</dl>'
    + (x.state === '돌려줌' ? '<p class="gda-back">돌려보낸 이유: ' + gdaEsc_(x.reason) + '</p>' : '')
    + '<div class="gda-acts">' + act + '</div>'
    + (GDA.ask === x.id ? '<div class="gda-ask"><label for="gdaReason">학생에게 보일 이유</label><div class="gda-acts">'
      + GDA_REASONS.map((r, i) => '<button type="button" class="btn btn-sm btn-ghost" onclick="$(\'gdaReason\').value=GDA_REASONS[' + i + ']">' + gdaEsc_(r) + '</button>').join('') + '</div>'
      + '<input type="text" id="gdaReason" maxlength="120" value="' + gdaEsc_(x.reason) + '">' + b('', "gdaOne_('" + id + "','돌려줌')", '이 말과 함께 돌려보내기') + '</div>' : '')
    + (GDA.del === x.id ? '<div class="gda-ask"><p>지우면 학생 화면과 이 목록에서 사라져요. 학생이 이 칸을 다시 쓸 수는 있어요.</p>' + b('', "gdaOne_('" + id + "','삭제')", '지울게요') + '</div>' : '')
    + '</article>';
}
function gdaRender_(){
  const box = $('gdaBox'); if(!box) return;
  if(GDA.st === 'loading' || GDA.st === 'idle'){ box.innerHTML = '<p class="empty-hint">공략을 불러오는 중이에요…</p>'; return; }
  if(GDA.st === 'error'){ box.innerHTML = '<p class="empty-hint">' + gdaEsc_(GDA.err) + ' <button type="button" class="btn btn-sm" onclick="gdaLoad_()">다시 불러오기</button></p>'; return; }
  const keep = $('gdaReason') ? $('gdaReason').value : null, askOf = box.dataset.ask;
  const d = GDA.data, f = GDA.f, base = gdaList_(true), list = gdaList_(), cnt = s => base.filter(x => !s || x.state === s).length;
  const opt = (v, t, cur) => '<option value="' + gdaEsc_(v) + '"' + (v === cur ? ' selected' : '') + '>' + gdaEsc_(t) + '</option>';
  const bans = Array.from(new Set(d.entries.map(x => String(x.studentId).slice(0, 3)))).sort();
  const people = new Set(d.entries.filter(x => !gdaIsTest_(x)).map(x => x.studentId)).size;
  box.innerHTML = '<section class="dash-card"><h2 class="dash-card-title">영현쌤 역사 수업 공략집 <small>시즌 ' + gdaEsc_(d.season) + ' · 학생 ' + people + '명</small></h2>'
    + '<p class="dash-hint">«싣기»를 누른 글만 닉네임과 학년으로 공개돼요. 실린 글도 학생이 고치면 내려와서 다시 기다려요.</p>'
    + '<div class="gda-filter" role="group" aria-label="상태 고르기">' + GDA_STATES.map(s => '<button type="button" class="btn btn-sm ' + (f.state === s[0] ? '' : 'btn-ghost') + '" aria-pressed="' + (f.state === s[0]) + '" onclick="gdaSet_(\'state\',\'' + s[0] + '\')">' + s[1] + ' ' + cnt(s[0]) + '</button>').join('') + '</div>'
    + '<div class="gda-filter"><label>반 <select onchange="gdaSet_(\'ban\', this.value)">' + opt('all', '모두', f.ban) + opt('2', '2학년', f.ban) + opt('3', '3학년', f.ban) + bans.map(b => opt(b, b.charAt(0) + '-' + Number(b.slice(1)), f.ban)).join('') + '</select></label>'
    + '<label>칸 <select onchange="gdaSet_(\'slot\', this.value)">' + opt('', '모두', f.slot) + GuideData.SLOTS.map(s => opt(s.key, s.name, f.slot)).join('') + '</select></label>'
    + (d.seasons && d.seasons.length > 1 ? '<label>시즌 <select onchange="GDA.pick={};gdaLoad_(this.value)"' + (GDA.busy ? ' disabled' : '') + '>' + d.seasons.map(s => opt(s, s, d.season)).join('') + '</select></label>' : '')
    + '<button type="button" class="btn btn-sm btn-ghost" onclick="gdaLoad_()"' + (GDA.busy ? ' disabled' : '') + '>새로고침</button><a class="btn btn-sm btn-ghost" href="guide.html#book" target="_blank" rel="noopener">공략집 보기</a><a class="btn btn-sm btn-ghost" href="guide.html?preview=1" target="_blank" rel="noopener">학생 화면 미리보기</a></div>'
    + (list.some(x => x.state !== '승인') ? '<div class="gda-bar"><button type="button" class="btn btn-ghost" onclick="gdaPickAll_()"' + (GDA.busy ? ' disabled' : '') + '>살펴볼 점 없는 새 글 모두 고르기</button><button type="button" class="btn" id="gdaApprove" onclick="gdaApprove_()"></button></div>' : '')
    + (list.length ? '<div class="gda-list">' + list.map(gdaCard_).join('') + '</div>' : '<p class="empty-hint">여기에 해당하는 글이 없어요.</p>') + '</section>';
  box.dataset.ask = GDA.ask;
  if(keep !== null && askOf === GDA.ask && $('gdaReason')) $('gdaReason').value = keep; // 다시 그려도 쓰던 이유를 지우지 않는다
  gdaBar_();
}
