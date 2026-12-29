/* ══════════════ 나의 역사책 연말정산 — 화면 (v209, 2026-12-19) ══════════════
 * 계산은 js/recap-core.js(C), 그림은 js/recap-card.js. 이 파일은 화면·저장·불러오기만 한다.
 * 흐름(2026-12-19 효니 «자동 recap의 느낌이 났으면»): 표지 → 저절로 넘어가는 recap → 저절로 완성된 «내 책 한 장». 고르기·쓰기는 책에서 하고 싶은 것만.
 * 일부러 안 넣은 것: ① 점수·등수·반 평균·빠진 활동 ② AI가 학생을 평하는 문장(v211 «글 유형»은 AI가 아니라 낱말 세기이고, 센 개수를 같이 보여 준다)
 *   ③ 화면 이탈·붙여넣기 신호(AI 의심용이라 자기 글을 돌아보는 활동에는 맞지 않는다). */
(function () {
  'use strict';
  const C = window.RecapCore, URL_ = window.PORTAL_CONFIG.WEBAPP_URL;
  const q = new URLSearchParams(location.search);
  const PREVIEW = q.get('preview') === '1';
  const auth = (window.H26Auth && H26Auth.get()) || null;
  const sid = PREVIEW ? '' : String(q.get('sid') || (auth && auth.sid) || '').replace(/\s+/g, '');
  const name = PREVIEW ? '홍길동' : String(q.get('name') || (auth && auth.name) || '').trim();
  const DRAFT = 'h26_recap_' + sid; // 포털 «책 덮기»(js/05 btnLogout)가 이 칸을 지운다
  const padlet = (() => { try { const u = new URL(q.get('padlet') || ''); return u.protocol === 'https:' && /(^|\.)padlet\.com$/.test(u.hostname) ? u.href : ''; } catch (e) { return ''; } })();

  let W = [];                 // 다시 읽을 글
  let S = C.normState({});    // 고른 문장과 답
  let saved = null;           // 서버에 남은 마지막 것 { key }
  let step = 'cover', at = 0, paused = false, cur = 0, view = 'list', pairSel = null;
  let save = { st: 'idle', msg: '' }, sending = null, checking = null, send = { key: '', id: '' };
  let imgUrl = '', imgBlob = null, drawNo = 0, shareAt = -1;

  const $ = id => document.getElementById(id), app = $('app');
  /* 화면 조각 만들기. 학생 글은 늘 textContent로만 들어간다 */
  function el(tag, at, ...kids) {
    const n = document.createElement(tag);
    Object.keys(at || {}).forEach(k => {
      const v = at[k];
      if (v == null || v === false) return;
      if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else if (k === 'class') n.className = v;
      else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach(c => { if (c != null && c !== false) n.append(c); });
    return n;
  }
  let toastT = 0;
  function toast(t) { const b = $('toast'); b.textContent = t; b.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => b.classList.remove('on'), 2600); }
  const steps = () => C.steps(W.length);

  /* ── 쓰던 것 남기기 ── */
  function draftRead() { try { return JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { return null; } }
  function draftWrite(afterSave) {
    if (PREVIEW || !sid) return;
    try {
      if (saved && saved.key === C.stateKey(S)) {
        const d = afterSave && draftRead(); // 다른 탭이 쓰던 글이면 지우지 않는다
        if (!d || C.stateKey(d.state) === saved.key) localStorage.removeItem(DRAFT);
      }
      else localStorage.setItem(DRAFT, JSON.stringify({ at: Date.now(), base: saved ? saved.key : '', state: S }));
    } catch (e) { /* 저장소가 막힌 기기: 이 화면을 닫기 전까지만 남는다 */ }
  }
  function changed() { if (save.st !== 'busy') save = { st: 'idle', msg: '' }; draftWrite(); $('savedMark').textContent = ''; }

  /* ── 불러오기·저장 ── */
  async function getJson(u) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
    try { const r = await fetch(u, { signal: ctl.signal }); return JSON.parse(await r.text()); } finally { clearTimeout(t); }
  }
  async function getTwice(u) { // 구글이 가끔 JSON 대신 오류 화면을 준다 — 조회라서 한 번 더 물어도 된다
    try { return await getJson(u); } catch (e) { await new Promise(r => setTimeout(r, 1200)); return getJson(u); }
  }
  async function load() {
    message('내 글을 불러오고 있어요', '조금만 기다려 주세요.');
    try {
      let acts, titleOf = null;
      if (PREVIEW) acts = window.recapSample(q.get('sample'));
      else {
        const [me, cur_] = await Promise.all([
          getTwice(URL_ + '?mode=student&studentId=' + encodeURIComponent(sid) + '&name=' + encodeURIComponent(name)),
          getTwice(URL_ + '?mode=curriculum').catch(() => null) // 제목만 쓰므로 실패해도 계속한다
        ]);
        if (!me || me.result !== 'success' || !Array.isArray(me.activities)) throw new Error((me && me.message) || '');
        acts = me.activities;
        if (cur_ && cur_.grades) titleOf = C.titleMap(cur_.grades);
      }
      W = C.writings(acts, titleOf);
      const sv = C.serverSaved(acts);
      if (sv) saved = { key: C.stateKey(sv.state) };
      const ch = C.choose(sv, PREVIEW ? null : draftRead());
      S = ch.state;
      save = ch.from === 'server' ? { st: 'ok', msg: '' } : { st: 'idle', msg: '' };
      history.replaceState({ step: 'cover' }, '');
      render('cover');
    } catch (e) {
      message('내 글을 불러오지 못했어요', e.message && !/JSON|fetch|abort|signal/i.test(e.message) ? e.message : '인터넷 연결을 확인하고 다시 눌러 주세요.',
        [el('button', { class: 'btn', type: 'button', onclick: load }, '다시 불러오기'), portalLink()]);
    }
  }
  function portalLink() { return el('button', { class: 'btn btn-line', type: 'button', onclick: () => { location.href = 'index.html'; } }, '포털로 가기'); }

  /* snippets/submit_retry.js의 postWithRetry를 복사(말투만 «~해요»). 같은 내용을 다시 보낼 땐 같은 clientId라 서버가 한 행만 남긴다 */
  async function postWithRetry(url, payload) {
    let lastErr = null;
    for (let i = 0; i < 3; i++) {
      if (i) await new Promise(r => setTimeout(r, 1000 + Math.random() * 2000));
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
      try {
        const res = await fetch(url, { method: 'POST', body: JSON.stringify(payload), signal: ctl.signal });
        const text = await res.text();
        let json = null;
        try { json = JSON.parse(text); } catch (e) { /* 구글 오류 화면(HTML) */ }
        if (res.ok && json && typeof json === 'object') return json;
        lastErr = new Error('서버가 붐벼서 저장하지 못했어요. 잠시 뒤 다시 저장해 주세요.');
      } catch (e) {
        lastErr = new Error('인터넷 연결이 불안정해서 저장하지 못했어요. 잠시 뒤 다시 저장해 주세요.');
      } finally { clearTimeout(timer); }
    }
    throw lastErr;
  }
  function newId() { try { return crypto.randomUUID(); } catch (e) { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); } }

  function doSave() {
    if (checking) return checking;
    if (sending) return sending; // 두 번 눌러도 한 번만
    const key = C.stateKey(S);
    if (saved && saved.key === key) { save = { st: 'ok', msg: '' }; paintSave(); return Promise.resolve(); }
    if (PREVIEW) { save = { st: 'ok', msg: '미리보기라서 저장하지 않았어요.' }; paintSave(); return Promise.resolve(); }
    if (send.key !== key) send = { key, id: newId() };
    save = { st: 'busy', msg: '' }; paintSave();
    sending = postWithRetry(URL_, Object.assign(C.payload(S, sid, name), { clientId: send.id })).then(r => {
      if (r.result !== 'success') throw new Error(r.message || '저장하지 못했어요. 다시 저장해 주세요.');
      saved = { key };
      save = C.stateKey(S) === key ? { st: 'ok', msg: '' } : { st: 'idle', msg: '' }; // 보내는 사이 고쳤으면 아직 저장 전
      draftWrite(true);
    }).catch(e => { save = { st: 'bad', msg: e.message }; }).finally(() => {
      sending = null; paintSave();
      if (step === 'book' && save.st === 'idle') doSave(); // 저장하는 사이 고쳐서 다시 완성했으면 새 것도 저장
    });
    return sending;
  }
  function paintSave() {
    $('savedMark').textContent = save.st === 'ok' && step !== 'book' && !PREVIEW ? '저장됨' : '';
    const b = $('state'); if (!b) return;
    b.className = 'state ' + (save.st === 'ok' ? 'ok' : save.st === 'bad' ? 'bad' : '');
    b.replaceChildren();
    if (save.st === 'busy') b.append('저장하고 있어요…');
    else if (save.st === 'ok') b.append(save.msg || '저장했어요. 다시 들어와도 그대로 있어요.');
    else {
      b.append(el('span', {}, save.msg || '아직 저장하지 않았어요.'), el('button', { class: 'btn', type: 'button', onclick: doSave }, '다시 저장하기'));
      if (save.st === 'bad') b.append(el('span', { class: 'help' }, '쓴 내용은 이 기기에 남아 있어요.'));
    }
  }

  /* ── 화면 옮기기 ── */
  function go(to) { history.pushState({ step: to }, ''); render(to); }
  /* 저절로 만든 책을 저장하기 전에 한 번 더 묻는다 — 이 탭을 열어 둔 사이 다른 탭·기기에서 만든 책을 덮지 않게 */
  async function checkFirst(auto) {
    let sv = null;
    try { // 길어야 8초. 한 반이 한꺼번에 눌러도 저장이 오래 밀리지 않게
      const me = await Promise.race([getJson(URL_ + '?mode=student&studentId=' + encodeURIComponent(sid) + '&name=' + encodeURIComponent(name)), new Promise((r, no) => setTimeout(() => no(new Error('late')), 8000))]);
      sv = C.serverSaved(me && me.activities);
    } catch (e) { /* 못 물었으면 그대로 저장을 해 본다 */ }
    const ch = C.choose(sv, draftRead());
    if (sv) saved = { key: C.stateKey(sv.state) };
    if (C.stateKey(S) === auto && !C.isEmpty(ch.state)) { S = ch.state; if (step === 'book') render('book'); }
    draftWrite();
  }
  /* 책으로. 처음이면 문장을 저절로 골라 싣고, 바뀐 것이 있으면 저장한다 */
  function toBook() {
    shareAt = -1; // 문장이 바뀌었을 수 있으니 나눌 문장은 다시 고르게
    const refill = step === 'pick' && C.isEmpty(S);
    if (C.isEmpty(S)) {
      S.picks = C.autoPicks(W);
      if (C.isEmpty(S)) { if (step !== 'scene') go('scene'); toast('책에 실을 글이 한 줄은 있어야 해요. 짧아도 괜찮아요.'); return; }
      if (!PREVIEW && !refill) { /* 이 탭에서 직접 다 뺀 것이면 서버의 옛 책으로 되돌리지 않는다 */ const auto = C.stateKey(S); save = { st: 'busy', msg: '' }; checking = checkFirst(auto).finally(() => { checking = null; doSave(); }); }
    }
    const nth = p => { const i = W.findIndex(w => w.id === p.a); return i < 0 ? 999 : i; };
    S.picks = S.picks.slice().sort((a, b) => nth(a) - nth(b)); // 바꿔 넣은 문장도 쓴 순서대로
    go('book'); doSave();
    if (refill) toast('고른 문장이 없어서 저절로 실린 문장을 다시 넣었어요.');
  }
  window.addEventListener('popstate', e => { if (e.state && e.state.step) { view = e.state.view || 'list'; if (e.state.cur != null) cur = e.state.cur; at = e.state.at || 0; render(e.state.step); if (step === 'book' && save.st === 'idle') doSave(); } });
  $('backBtn').addEventListener('click', () => {
    if (step === 'pick' && view === 'read' && narrow()) { toList(); return; }
    if (step === 'book') go(W.length ? 'reel' : 'cover');
    else if (C.isEmpty(S) && !W.length) go('cover');
    else toBook(); // 고치다 «뒤로»로 나가도 고친 것이 책에 실리고 저장된다
  });
  const narrow = () => matchMedia('(max-width:639px)').matches;

  const WHERE = { pick: '문장 바꾸기', pair: '나란히 보기', scene: '오래 남은 장면', changed: '바뀐 생각', next: '궁금한 것', title: '책 제목', book: '내 책 한 장' };
  function render(to) {
    if (to === 'book' && C.isEmpty(S)) to = 'cover';
    step = steps().indexOf(to) >= 0 ? to : 'cover';
    $('bar').hidden = step === 'cover' || step === 'reel';
    $('toast').classList.remove('on');
    $('where').textContent = WHERE[step] || '';
    app.replaceChildren(VIEWS[step]());
    paintSave();
    scrollTo(0, 0);
    const h = app.querySelector('h1,h2');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function message(h, p, acts) {
    $('bar').hidden = true;
    app.replaceChildren(el('section', { class: 'msg' }, el('h1', {}, h), el('p', { class: 'help', role: acts ? 'alert' : 'status' }, p), acts && el('div', { class: 'acts' }, acts)));
  }

  /* ── 글 한 편 그리기. pick=true면 문장을 누를 수 있다 ── */
  function textOf(w, pick) {
    return el('div', { class: 'text' }, w.lines.map(l => el('p', {},
      l.label && el('span', { class: 'form label' }, l.label),
      l.parts.map(p => {
        if (!p.pick || !pick) return p.pick ? p.t : el('span', { class: 'form' }, p.t);
        const on = S.picks.some(x => C.samePick(x, w.id, p.t));
        const s = el('span', { class: 'sent', role: 'checkbox', tabindex: '0', 'aria-checked': String(on) }, p.t);
        const hit = () => {
          const r = C.togglePick(S, w, p.t);
          if (r.full) { toast('세 문장이 다 찼어요. 아래 «보기»에서 하나를 빼면 고를 수 있어요.'); return; }
          S.picks = r.picks; changed();
          markSent(w.id); paintTray(); paintList();
        };
        s.addEventListener('click', hit);
        s.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(); } });
        return s;
      }))));
  }
  const markSent = id => app.querySelectorAll('.sent').forEach(n => n.setAttribute('aria-checked', String(S.picks.some(x => C.samePick(x, id, n.textContent)))));
  function paintTray() {
    const t = $('tray'); if (!t) return;
    const n = S.picks.length;
    t.replaceChildren(
      el('ul', { class: 'picked', id: 'picked', hidden: !trayOpen || !n }, S.picks.map((p, i) => el('li', {}, el('span', {}, p.t),
        el('button', { class: 'btn-text', type: 'button', 'aria-label': (i + 1) + '번째 문장 빼기', onclick: () => { S.picks = S.picks.filter((_, k) => k !== i); changed(); if (W[cur]) markSent(W[cur].id); paintTray(); paintList(); ($('trayBtn') || $('backBtn')).focus(); } }, '빼기')))),
      el('div', { class: 'tray-in' },
        el('span', { class: 'tray-n', role: 'status' }, n ? '고른 문장 ' + n + ' / ' + C.MAX_PICKS : '아직 고른 문장이 없어요'),
        n > 0 && el('button', { class: 'btn-text', type: 'button', 'aria-expanded': String(trayOpen), id: 'trayBtn', onclick: () => { trayOpen = !trayOpen; paintTray(); $('trayBtn').focus(); } }, trayOpen ? '접기' : '보기'),
        el('button', { class: 'btn', type: 'button', disabled: C.isEmpty(S), onclick: toBook }, '책에 넣기')));
  }
  let trayOpen = false;
  function paintList() {
    const box = $('list'); if (!box) return;
    const kids = []; let m = 0;
    W.forEach((w, i) => {
      const mm = C.month(w.at);
      if (mm !== m) { kids.push(el('li', { class: 'list-month' }, mm + '월')); m = mm; }
      const c = S.picks.filter(p => p.a === w.id).length;
      kids.push(el('li', {}, el('button', { type: 'button', 'aria-current': String(i === cur && (!narrow() || view === 'read')), onclick: () => openWriting(i) },
        el('span', { class: 'n' }, w.title), c > 0 && el('span', { class: 'c' }, c + '문장'))));
    });
    box.replaceChildren(...kids);
  }
  const toList = () => history.back(); // 글을 열 때 쌓은 기록 하나를 되돌린다
  function openWriting(i) {
    cur = i; view = 'read';
    history[history.state && history.state.view === 'read' ? 'replaceState' : 'pushState']({ step: 'pick', view, cur }, ''); // 글을 여러 편 넘겨 봐도 «뒤로» 한 번이면 목록
    const b = document.querySelector('.pick-body'), old = document.querySelector('.read');
    b.dataset.view = view; old.replaceWith(readBox()); paintList();
    if (narrow()) scrollTo(0, 0); else { const t = document.querySelector('.read').getBoundingClientRect().top; if (t < 0) scrollBy(0, t - 16); }
    const h = document.querySelector('.read h3'); h.tabIndex = -1; h.focus({ preventScroll: true });
  }
  function readBox() {
    const w = W[cur];
    return el('article', { class: 'leaf read enter' }, el('p', { class: 'read-meta' }, C.month(w.at) + '월에 쓴 글'), el('h3', {}, w.title), textOf(w, true),
      W.length > 1 && el('div', { class: 'read-nav' },
        el('button', { class: 'btn-text', type: 'button', disabled: cur === 0, style: cur === 0 ? 'visibility:hidden' : null, onclick: () => openWriting(cur - 1) }, '앞 글'),
        el('button', { class: 'btn-text to-list', type: 'button', onclick: toList }, '글 목록'),
        el('button', { class: 'btn-text', type: 'button', style: cur === W.length - 1 ? 'visibility:hidden' : null, onclick: () => openWriting(cur + 1) }, '다음 글')));
  }

  /* 질문 하나 = 화면 하나. 비워 두고 넘어가도 된다 */
  function field(key, id) {
    const max = C.LIMITS[key], cnt = el('span', { class: 'count', id: id + 'N' });
    const one = key === 'title';
    const box = el(one ? 'input' : 'textarea', { id, class: one ? 'line' : null, maxlength: max, value: S[key], 'aria-describedby': id + 'N', autocomplete: 'off' });
    const n = () => { cnt.textContent = C.len(box.value) + ' / ' + max + '자'; };
    box.addEventListener('input', () => { S[key] = box.value; n(); changed(); });
    n();
    return [box, cnt];
  }
  function ask(key, h, help) {
    return el('section', { class: 'sheet ask enter' }, el('h2', {}, h), el('p', { class: 'help', id: 'askHelp' }, help),
      el('div', { class: 'leaf' }, el('label', { for: 'f', class: 'form label' }, '내 답'), field(key, 'f')),
      el('div', { class: 'acts' }, el('button', { class: 'btn', type: 'button', onclick: toBook }, C.isEmpty(S) && !W.length ? '내 책 만들기' : '책에 넣기')));
  }

  const MENU = { pick: '실린 문장 바꾸기', title: '책 제목 붙이기', pair: '처음 글과 요즘 글 나란히 읽기', next: '아직 궁금한 것 적기', scene: '오래 남은 장면 적기', changed: '생각이 바뀐 것 적기' };

  /* ── recap 한 장 한 장 ── 숫자와 학생 글만 놓는다. 잘했다·부족하다는 말은 쓰지 않는다 */
  const TONE = { count: 'cover', first: 'page', month: 'gold', long: 'page', words: 'cover', now: 'page', one: 'page', type: 'cover' };
  const said = (t, w) => [t && el('blockquote', { class: 'say' + (C.len(t) > 70 ? ' long' : '') }, el('span', {}, t)), el('p', { class: 'from' }, w.title + ' · ' + C.month(w.at) + '월')];
  function big(n, unit) { // 숫자가 올라가는 움직임. 화면 읽기에는 끝 숫자만
    const s = el('span', { 'aria-hidden': 'true' }, n.toLocaleString('ko-KR')), t0 = performance.now();
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) (function tick(t) { const p = Math.min(1, Math.max(0, (t - t0) / 900)); s.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))).toLocaleString('ko-KR'); if (p < 1) requestAnimationFrame(tick); })(t0);
    return el('p', { class: 'big' }, s, el('span', { class: 'sr' }, n.toLocaleString('ko-KR')), el('small', {}, unit));
  }
  const PAGE = {
    count: d => el('div', {}, el('h2', {}, '2학기 동안 내가 남긴 글'), big(d.n, '편'), el('p', { class: 'more' }, '모두 이어 붙이면 ' + d.chars.toLocaleString('ko-KR') + '자예요.')),
    first: d => el('div', {}, el('h2', {}, '처음에는 이렇게 썼어요'), said(d.t, d.w)),
    month: d => el('div', {}, el('h2', {}, '글을 가장 많이 남긴 달'), big(d.m, '월'), el('ul', { class: 'titles' }, d.titles.slice(0, 5).map(t => el('li', {}, t)), d.titles.length > 5 && el('li', {}, '그리고 ' + (d.titles.length - 5) + '편 더'))),
    long: d => el('div', {}, el('h2', {}, '가장 길게 쓴 글'), said(d.t, d.w), el('p', { class: 'more' }, '이 글 하나에 ' + d.chars.toLocaleString('ko-KR') + '자를 썼어요.')),
    words: d => el('div', {}, el('h2', {}, '내 글에 자주 나온 낱말'), el('ol', { class: 'words' }, d.words.map(w => el('li', {}, w.t, el('small', {}, w.n + '번'))))),
    now: d => el('div', {}, el('h2', {}, d.before ? '그리고 요즘은 이렇게 써요' : '그리고 이런 글도 남겼어요'), d.before && d.before.t && el('p', { class: 'then' }, el('b', {}, C.month(d.before.w.at) + '월'), ' ' + d.before.t), said(d.t, d.w)),
    type: d => el('div', { class: 'type' }, el('h2', {}, '재미로 보는 내 글쓰기 유형'), el('p', { class: 'type-name' }, d.ty.name), el('p', { class: 'type-say' }, d.ty.say),
      d.ty.traits.length > 0 && el('div', { class: 'traits' }, el('h3', {}, '이런 것도 보여요'), el('ul', {}, d.ty.traits.map(t => el('li', {}, t)))), el('p', { class: 'type-note' }, '단어 개수만 세어 본 거라 재미로만 봐 주세요.')),
    one: d => el('div', {}, el('h2', {}, C.month(d.w.at) + '월의 나는 이렇게 썼어요'), said(d.t, d.w))
  };

  /* 책장 넘기기(v211). 지나간 장의 사본을 위에 덮어 두고 넘긴다. 새 장은 그 아래에 이미 그려져 있어 빨리 눌러도 막히지 않는다 */
  function turn(back, next) {
    const old = app.querySelector('.reel'), y = scrollY;
    document.querySelectorAll('.turning').forEach(n => n.remove());
    if (!old || matchMedia('(prefers-reduced-motion:reduce)').matches) return next();
    const c = old.cloneNode(true); // 사본에는 단추·저절로 넘기기 동작이 따라오지 않는다
    c.classList.add('turning'); if (back) c.classList.add('back');
    c.setAttribute('aria-hidden', 'true'); c.inert = true; c.style.top = -y + 'px'; c.style.height = old.offsetHeight + 'px';
    next();
    document.body.append(c);
    setTimeout(() => c.remove(), 700);
  }

  const VIEWS = {
    cover() {
      const n = W.length, back = saved || !C.isEmpty(S);
      const open = to => { const b = app.querySelector('.book'); b.classList.add('opening'); setTimeout(() => go(to), matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 480); };
      let hit = false; const once = to => () => { if (!hit) { hit = true; open(to); } };
      return el('section', { class: 'cover-view' }, el('div', { class: 'book' }, el('div', { class: 'book-frame' },
        el('p', { class: 'book-when' }, '2026년 2학기'),
        el('h1', { class: 'book-title' }, '나의 역사책', el('br'), '연말정산'),
        el('p', { class: 'book-sub' }, n >= C.MIN_WRITINGS ? '8월부터 12월까지 포털에 남긴 내 글을 한 권으로 묶었어요.' : n ? '포털에 남긴 내 글로 책 한 장을 묶었어요.' : '이번 학기 역사 수업에서 오래 남은 장면으로 내 책 한 장을 만들어요.'),
        el('p', { class: 'book-who' }, name),
        el('button', { class: 'btn', type: 'button', onclick: once(back && !n ? 'scene' : steps()[1]) }, '책 펼치기'),
        back && !C.isEmpty(S) && el('button', { class: 'btn-text', type: 'button', onclick: once('book') }, '내 책 한 장 바로 보기'))));
    },
    reel() {
      const pages = C.reel(W), last = pages.length - 1;
      at = Math.max(0, Math.min(at, last));
      const d = pages[at], body = PAGE[d.k](d);
      const move = to => {
        if (to > last) return turn(false, toBook);
        if (to < 0) return turn(true, () => go('cover'));
        turn(to < at, () => { at = to; history.replaceState({ step: 'reel', at }, ''); render('reel'); });
      };
      /* 넘어가는 시간은 읽을 글자 수만큼. 움직임을 줄인 기기에서는 저절로 넘기지 않는다(CSS 움직임이 꺼져 animationend가 안 온다) */
      const sec = Math.min(16, 4.5 + C.len(body.textContent) * .07).toFixed(1);
      const hold = el('button', { class: 'reel-btn hold', type: 'button', onclick: () => { paused = !paused; box.classList.toggle('paused', paused); hold.textContent = paused ? '이어 보기' : '멈추기'; } }, paused ? '이어 보기' : '멈추기');
      const box = el('section', { class: 'reel tone-' + TONE[d.k] + (paused ? ' paused' : ''), onclick: e => { if (!e.target.closest('button')) move(at + (e.clientX < innerWidth * .3 ? -1 : 1)); } },
        el('div', { class: 'reel-top' }, el('div', { class: 'segs', role: 'img', 'aria-label': (at + 1) + '번째 장, 모두 ' + pages.length + '장' },
          pages.map((x, i) => el('span', { class: 'seg' + (i < at ? ' past' : i === at ? ' now' : '') }, el('i', { style: i === at ? 'animation-duration:' + sec + 's' : null })))), at < last && hold),
        el('div', { class: 'reel-page' }, body),
        el('div', { class: 'reel-nav' }, el('button', { class: 'reel-btn', type: 'button', onclick: () => move(at - 1) }, at ? '이전' : '표지'),
          el('button', { class: 'reel-btn go', type: 'button', onclick: () => move(at + 1) }, at < last ? '다음' : '내 책 한 장 보기')));
      box.addEventListener('animationend', e => { if (e.animationName === 'fill' && at < last && box.isConnected) move(at + 1); });
      return box;
    },
    pick() {
      if (narrow() && view !== 'read') view = 'list';
      cur = Math.min(cur, W.length - 1);
      setTimeout(() => { paintTray(); paintList(); }, 0);
      return el('section', { class: 'sheet enter' },
        el('div', { class: 'pick-head' }, el('h2', {}, '다시 읽고, 간직할 문장으로 바꿔요'), el('p', { class: 'help' }, '글을 열고 문장을 누르면 들어가고, 다시 누르면 빠져요. 세 문장까지 실을 수 있어요.')),
        el('div', { class: 'pick-body', 'data-view': view }, el('nav', { class: 'leaf list-box', 'aria-label': '내가 쓴 글' }, el('ul', { class: 'list', id: 'list' })), readBox()),
        el('div', { class: 'tray', id: 'tray' }));
    },
    pair() {
      if (!pairSel) pairSel = [0, W.length - 1];
      const side = (k, t) => {
        const box = el('div', { class: 'leaf' });
        const fill = () => box.replaceChildren(el('label', { for: 'pair' + k }, t),
          el('select', { id: 'pair' + k, onchange: e => { pairSel[k] = Number(e.target.value); fill(); $('pair' + k).focus(); } },
            W.map((w, i) => el('option', { value: i, selected: i === pairSel[k] }, C.month(w.at) + '월 · ' + w.title))), textOf(W[pairSel[k]], false));
        fill(); return box;
      };
      return el('section', { class: 'sheet pair-wrap enter' }, el('div', { class: 'ask' }, el('h2', {}, '두 글을 나란히 놓고 읽어요'),
        el('p', { class: 'help' }, '처음 쓴 글과 요즘 쓴 글이에요. 다른 글로 바꿔도 돼요.'),
        el('div', { class: 'pair' }, side(0, '먼저 쓴 글'), side(1, '나중에 쓴 글')),
        el('div', { class: 'leaf' }, el('label', { class: 'q', for: 'f' }, '나란히 보니 무엇이 보이나요?'), field('seen', 'f')),
        el('div', { class: 'acts' }, el('button', { class: 'btn', type: 'button', onclick: toBook }, '책에 넣기'))));
    },
    scene: () => ask('scene', '이번 학기 역사 수업에서 가장 오래 남은 장면은 무엇인가요?', '사건이어도, 인물이어도, 교실에서 있었던 일이어도 좋아요. 한 줄만 적으면 책이 완성돼요.'),
    changed: () => ask('changed', '배우고 나서 생각이 바뀐 사건이나 인물이 있나요?', '무엇 때문에 바뀌었는지도 같이 적어 보세요.'),
    next: () => ask('next', '역사에서 아직 궁금한 것은 무엇인가요?', '답을 몰라도 되는 질문이에요.'),
    title: () => ask('title', '내 역사책에 제목을 붙여 주세요', '비워 두면 «나의 역사책»이 제목이 돼요.'),
    book() {
      const d = C.cardData(S, name, C.words(W, 5), C.typeOf(W)), no = ++drawNo;
      const holder = el('div', { class: 'card-wait', id: 'card', role: 'status' }, '책 한 장을 그리고 있어요…');
      const saveBtn = el('button', { class: 'btn', type: 'button', disabled: true, onclick: saveImage }, '그림으로 저장');
      RecapCard.ready(d).then(() => {
        const cv = document.createElement('canvas');
        RecapCard.draw(cv, d);
        return new Promise(r => cv.toBlob(r, 'image/png'));
      }).then(b => {
        if (no !== drawNo || !holder.isConnected) return;
        if (!b) throw new Error('그림');
        if (imgUrl) URL.revokeObjectURL(imgUrl);
        imgBlob = b; imgUrl = URL.createObjectURL(b);
        const alt = [d.title].concat(d.quotes.map(x => x.t), d.notes.map(x => x.k + ': ' + x.t)).join('. ');
        holder.replaceWith(el('img', { class: 'card-img enter', id: 'card', src: imgUrl, alt }));
        saveBtn.disabled = false;
      }).catch(() => { holder.textContent = '그림을 만들지 못했어요. 이 화면을 새로 고쳐 주세요. 글은 그대로 있어요.'; });
      return el('section', { class: 'sheet done' }, holder, el('div', { class: 'done-side' },
        el('h2', {}, '내 책 한 장이 완성됐어요'),
        el('div', { class: 'state', id: 'state', role: 'status' }),
        el('div', { class: 'acts' }, saveBtn, W.length > 0 && el('button', { class: 'btn btn-line', type: 'button', onclick: () => { at = 0; paused = false; go('reel'); } }, '처음부터 다시 보기')),
        el('p', { class: 'help' }, '단추가 안 되면 그림을 길게 눌러 저장해도 돼요.'),
        el('div', { class: 'mine' }, el('h3', {}, '내 손으로 바꾸기'), el('p', { class: 'help' }, '이대로도 완성이에요. 바꾸고 싶은 것만 눌러요.'),
          el('ul', {}, steps().slice(steps().indexOf('book') + 1).concat(W.length ? [] : ['scene']).map(k => el('li', {}, el('button', { type: 'button', onclick: () => { view = 'list'; trayOpen = false; go(k); } },
            el('span', { class: 'n' }, MENU[k]), el('span', { class: 'c' }, k === 'pick' ? S.picks.length + '문장' : C.clean(S[k === 'pair' ? 'seen' : k]) ? '적었어요' : '')))))),
        share(d),
        el('div', { class: 'acts' }, !PREVIEW && portalLink())));
    }
  };

  function saveImage() {
    if (!imgBlob) return;
    const file = '나의_역사책_연말정산.png'; // 학번·이름은 파일 이름에 넣지 않는다
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare) { // 아이폰·아이패드는 내려받기보다 공유 창의 «이미지 저장»이 사진첩으로 바로 간다
      const f = new File([imgBlob], file, { type: 'image/png' });
      if (navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') toast('그림을 길게 눌러 저장해 주세요.'); }); return; }
    }
    const a = el('a', { href: imgUrl, download: file }); document.body.append(a); a.click(); a.remove();
    toast('그림을 저장했어요.');
  }

  /* 친구에게는 학생이 직접 고른 한 문장만. 자동으로 올리지 않고, 복사해서 스스로 붙인다 */
  function share(d) {
    if ((!padlet && !PREVIEW) || !d.quotes.length) return null;
    if (shareAt >= d.quotes.length) shareAt = -1; // 처음에는 아무것도 골라 두지 않는다 — 저절로 실린 문장이 그대로 나가지 않게
    const copy = async () => {
      if (shareAt < 0) { toast('나누고 싶은 문장을 먼저 골라 주세요.'); return; }
      const t = d.quotes[shareAt].t;
      try { await navigator.clipboard.writeText(t); toast('복사했어요. 패들렛에 붙여 넣으면 돼요.'); }
      catch (e) { const x = el('textarea', { value: t, style: 'position:fixed;opacity:0' }); document.body.append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); toast(ok ? '복사했어요. 패들렛에 붙여 넣으면 돼요.' : '복사하지 못했어요. 문장을 길게 눌러 복사해 주세요.'); }
    };
    return el('div', { class: 'share' }, el('h3', {}, '친구에게 보여 주고 싶은 문장이 있나요?'),
      el('p', { class: 'help' }, '나누고 싶은 사람만 해요. 고른 한 문장만 복사돼요.'),
      el('fieldset', { 'aria-label': '나눌 문장' }, d.quotes.map((o, i) => el('label', {}, el('input', { type: 'radio', name: 'sh', checked: i === shareAt, onchange: () => { shareAt = i; } }), el('span', {}, o.t)))),
      el('div', { class: 'acts' }, el('button', { class: 'btn btn-line', type: 'button', onclick: copy }, '이 문장 복사'),
        padlet && el('button', { class: 'btn btn-line', type: 'button', onclick: () => window.open(padlet, '_blank', 'noopener') }, '우리 반 패들렛 열기')));
  }

  document.addEventListener('visibilitychange', () => { const r = app.querySelector('.reel'); if (r) r.classList.toggle('away', document.hidden); }); // 다른 탭을 보는 동안에는 멈춘다
  if (!PREVIEW && !sid) message('포털에서 열어 주세요', '로그인한 뒤 활동 카드를 누르면 내 글을 불러올 수 있어요.', [portalLink()]);
  else if (!PREVIEW && (!auth || auth.sid !== sid)) message('로그인을 기다리고 있어요', '로그인하면 내 글이 보여요.'); // portal_auth.js 가드가 로그인 창을 띄우고, 성공하면 새로 고친다
  else load();
})();
