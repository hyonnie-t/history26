/* ══════════════ 영현쌤 역사 수업 공략집 — 학생 화면 (v213, 모양은 v214 «문 너머 월드맵», 2026-12-30) ══════════════
 * 모양: 문 표지(gate) → 월드맵(mapView, #book) → 장소 그림이 왼쪽에 붙은 속지(book_).
 * 쓰기: 표지 → 닉네임·칸 고르기(처음엔 2칸 이상, v215) → 칸마다 양식(오른쪽에 실제 쪽 모양) → 내기 → 상태 보기·고치기·더 쓰기.  보기: 승인된 글만(학년·닉네임만).
 * 백엔드 history26_backend 87_guidebook.gs: guideMine·guideSave(로그인 세션), guidebook(공개). 글은 승인 전까지 본인과 교사만 본다.
 * 면제: 패들렛 — 승인 뒤 이 페이지에 실리는 글이라 복사해 올릴 곳이 없다. FocusGuard — AI 의심용이라 후배에게 남기는 글에는 맞지 않는다(recap.js와 같은 이유). */
(function () {
  'use strict';
  const G = window.GuideData, URL_ = window.PORTAL_CONFIG.WEBAPP_URL;
  const q = new URLSearchParams(location.search);
  const PREVIEW = q.get('preview') === '1';
  const auth = (!PREVIEW && window.H26Auth && H26Auth.get()) || null;
  const sid = PREVIEW ? '30501' : String(q.get('sid') || (auth && auth.sid) || '').replace(/\s+/g, '');
  const name = PREVIEW ? '홍길동' : String((auth && auth.name) || q.get('name') || '').trim();
  const WRITER = PREVIEW || (!!auth && auth.sid === sid && G.canWrite(sid) && G.season(new Date()));
  const DRAFT = 'h26_guide_' + sid; // 포털 «책 덮기»(js/05 btnLogout)가 이 칸을 지운다
  const FACE = 'images/guide/guide.webp';
  /* 지도 그림에서 여섯 장소의 자리(%): 이름표 자리 두 개, 그림을 확대할 때 가운데 둘 자리 두 개 */
  const PLACE = { intro: [39, 76, 39, 73], npc: [43, 56, 42, 50], stage: [58, 47, 58, 38], item: [70, 69, 69, 60], over: [84, 51, 82, 43], next: [80, 22, 79, 16] };
  const at_ = k => '--x:' + PLACE[k][2] / 100 + ';--y:' + PLACE[k][3] / 100;
  const KNOWN = new Set(['2', '3'].flatMap(g => G.stages(g).flatMap(x => x[1]))); // 제목 글꼴을 써도 되는 스테이지 이름(직접 쓴 이름은 본문 글꼴)

  let mine = [], season = '', D = { nick: '', picks: [], at: 0, data: {} }, busy = false, sendErr = '';
  let book = { st: 'idle', entries: [], seasons: [], season: '' }, grade = '', seq = 0;

  const $ = id => document.getElementById(id), app = $('app');
  /* 학생 글은 늘 글자로만 들어간다(innerHTML 안 씀) */
  function el(tag, at, ...kids) {
    const n = document.createElement(tag);
    Object.keys(at || {}).forEach(k => {
      const v = at[k];
      if (v == null || v === false) return;
      if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else if (k === 'class') n.className = v;
      else if (k === 'value') n.value = v;
      else if (k === 'checked') n.checked = true;
      else n.setAttribute(k, v === true ? '' : v);
    });
    kids.flat(Infinity).forEach(c => { if (c != null && c !== false) n.append(c); });
    return n;
  }
  const btn = (cls, text, fn, more) => el('button', Object.assign({ class: 'btn ' + cls, type: 'button', onclick: fn }, more), text);
  let toastT = 0;
  function toast(t) { const b = $('toast'); b.textContent = t; b.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => b.classList.remove('on'), 2600); }

  /* ── 쓰던 것 남기기 ── */
  const blank = () => ({ nick: (mine[0] && mine[0].nick) || '', picks: [], at: 0, data: {} });
  function draftRead() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (!d || !d.data || !Array.isArray(d.picks) || (d.season && season && d.season !== season)) return null; // 작년 초안(학번은 해마다 다시 쓰인다)
      d.picks = d.picks.filter(k => G.by[k]); d.at = Math.min(Math.max(0, d.at | 0), Math.max(0, d.picks.length - 1));
      return d;
    } catch (e) { return null; }
  }
  function draftWrite() {
    if (PREVIEW || !WRITER) return;
    D.season = season;
    try { if (D.picks.length || D.nick || Object.keys(D.data).some(hasDraft)) localStorage.setItem(DRAFT, JSON.stringify(D)); else localStorage.removeItem(DRAFT); } catch (e) { /* 저장소가 막힌 기기: 화면을 닫기 전까지만 */ }
  }
  const saved = k => mine.find(x => x.slot === k);
  const hasDraft = k => !!D.data[k] && D.data[k].base === (saved(k) ? saved(k).updatedAt : '') && Object.values(D.data[k].v).some(x => String(x || '').trim());
  /* 쓰기 화면을 열어도 되는 상태인가 — 처음엔 두 칸 이상, 그 뒤엔 한 칸 이상. 닉네임 칸은 고르기 화면에 있다(이미 낸 글을 고칠 때만 쓰기 화면에) */
  const need_ = () => mine.length ? 1 : 2;
  const ready = () => D.picks.length >= need_() && (PREVIEW || (D.picks.length === 1 && !!saved(D.picks[0])) || !G.nickError(D.nick, name));
  /* 이 칸에 쓰던 글. 다른 기기에서 그사이 다시 냈으면(base가 다름) 옛 초안은 버리고 낸 글을 연다 */
  function dataOf(k) {
    const s = saved(k), base = s ? s.updatedAt : '', d = D.data[k];
    if (d && d.base === base) return d.v;
    D.data[k] = { base, v: s ? Object.assign({}, s.data) : {} };
    return D.data[k].v;
  }

  /* ── 서버 ── */
  async function getJson(u) {
    let err;
    for (let i = 0; i < 2; i++) {
      if (i) await new Promise(r => setTimeout(r, 1200));
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
      try { return JSON.parse(await (await fetch(u, { signal: ctl.signal })).text()); } catch (e) { err = e; } finally { clearTimeout(t); }
    }
    throw err;
  }
  /* snippets/submit_retry.js의 postWithRetry를 복사. 같은 시즌·학번·칸은 한 줄이라 다시 보내도 늘지 않는다 */
  async function postWithRetry(payload) {
    let last = null;
    for (let i = 0; i < 3; i++) {
      if (i) await new Promise(r => setTimeout(r, 1000 + Math.random() * 2000));
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
      try {
        const res = await fetch(URL_, { method: 'POST', body: JSON.stringify(payload), signal: ctl.signal });
        let j = null; try { j = JSON.parse(await res.text()); } catch (e) { /* 구글 오류 화면 */ }
        if (res.ok && j && typeof j === 'object' && !j.busy) return j;
        last = new Error('지금 저장하는 사람이 많아요. 잠시 뒤 다시 눌러 주세요.');
      } catch (e) { last = new Error('인터넷 연결이 불안정해서 내지 못했어요. 잠시 뒤 다시 눌러 주세요.'); } finally { clearTimeout(timer); }
    }
    throw last;
  }
  /* 두 칸을 내면 포털에 활동 완료로 남긴다. 글은 싣지 않는다(승인 전 글이 다른 화면에 나오지 않게). 두 칸이 된 그때 한 번만 보내고, 못 보냈으면 이 기기에서 다음에 열 때 다시 */
  function markDone(now) {
    if (PREVIEW || mine.length < 2) return;
    const key = 'h26_guide_todo_' + sid + '_' + season;
    try { if (now) localStorage.setItem(key, '1'); else if (!localStorage.getItem(key)) return; } catch (e) { if (!now) return; }
    postWithRetry({ studentId: sid, studentName: name, gameName: G.ID, choiceSummary: '공략 ' + mine.length + '칸을 남겼어요', reflection: '', clientId: 'guide-' + season + '-' + sid })
      .then(r => { if (r.result === 'success') try { localStorage.removeItem(key); } catch (e) { /* 무시 */ } }).catch(() => {});
  }
  async function loadMine() {
    if (PREVIEW) { season = '2026'; return route(); }
    paint(gate('공략집을 꺼내고 있어요. 잠깐만 기다려 주세요.'));
    try {
      const r = await getJson(URL_ + '?mode=guideMine&studentId=' + encodeURIComponent(sid) + '&name=' + encodeURIComponent(name));
      if (!r || r.result !== 'success' || !Array.isArray(r.entries)) throw Object.assign(new Error((r && r.message) || ''), { say: true });
      mine = r.entries.filter(x => G.by[x.slot]); season = r.season || '';
      D = draftRead() || blank();
      markDone(); route();
    } catch (e) {
      paint(gate(e.say && e.message ? e.message : '공략집을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.', btn('main', '다시 불러오기', loadMine), portal()));
    }
  }
  const portal = () => btn('line', '포털로 가기', () => { location.href = 'index.html'; });

  /* ── 화면 옮기기 ── */
  const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
  function paint(...n) {
    app.replaceChildren(...n); window.scrollTo(0, 0);
    const h = app.querySelector('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function route() {
    const h = location.hash.slice(1);
    if (h.split('/')[0] === 'book') return h.split('/')[1] ? bookView(h.split('/')[1]) : mapView();
    if (WRITER && !busy) {
      if (h === 'pick') return pickView();
      if (h === 'write') return ready() ? writeView() : pickView();
      if (h === 'done' && (mine.length || PREVIEW)) return doneView();
    }
    homeView();
  }

  /* ── 조각 ── */
  /* 표지. 불러오는 중·오류도 같은 문 앞에서 말한다 */
  function gate(words, ...acts) {
    return el('section', { class: 'cover' },
      el('div', { class: 'cv' }, el('p', {}, '시즌 ' + (book.season && !WRITER ? book.season : season || '2026')),
        el('div', {}, el('p', { class: 'sub' }, '영현쌤 역사 수업'), el('h1', {}, '공략집'), el('p', { class: 'lead', role: 'status' }, words)),
        el('div', { class: 'acts' }, acts)),
      el('div', { class: 'art', role: 'img', 'aria-label': '빛이 새어 나오는 거대한 문 앞에 선 학생 그림' }));
  }
  function say(text) { // 말하는 사람은 늘 길잡이 영현쌤
    return el('div', { class: 'plate' }, el('img', { src: FACE, alt: '', width: 96, height: 96 }), el('div', {}, el('b', {}, '길잡이 영현쌤'), el('p', {}, text)));
  }
  /* 속지: 왼쪽에 장소 그림과 돌아가기, 있으면 차례 */
  function book_(k, back, list, ...page) {
    return el('div', { class: 'book' }, el('div', { class: 'toc' }, el('div', { class: 'spot' + (list ? '' : ' tall'), style: at_(k) }, back), list), el('section', { class: 'page' }, page));
  }
  function toc(k, count) {
    return el('nav', { 'aria-label': '공략집 차례' }, el('ol', {}, G.SLOTS.map(x => el('li', {}, el('a', { href: '#book/' + x.key, 'aria-current': x.key === k ? 'page' : null }, x.name, count && el('span', {}, String(count[x.key] || 0)))))));
  }
  function tocCenter() { const on = app.querySelector('.toc [aria-current]'), bar = on && on.closest('nav'); if (bar) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }
  const open_ = (no, over, title, more, sm) => el('header', { class: 'open' }, no && el('span', { class: 'num' + (sm ? ' sm' : ''), 'aria-hidden': 'true' }, String(no)), el('div', {}, over && el('p', {}, over), el('h2', {}, title)), more);
  const noOf = k => G.SLOTS.indexOf(G.by[k]) + 1;
  const STATE = { '대기': ['wait', '영현쌤이 읽고 있어요'], '승인': ['ok', '공략집에 실렸어요'], '돌려줌': ['back', '조금 고쳐 주세요'] };

  /* 공략 한 편. draft면 빈칸 자리를 흐리게 보여 준다. bare면 스테이지 이름을 뺀다(위에 이미 큰 제목으로 있을 때) */
  function card(slot, d, nick, g, draft, bare) {
    const s = G.by[slot], f = {}; s.fields.forEach(x => { f[x.k] = x; });
    const v = (k, cls) => { const t = String(d[k] || '').trim(); return t ? el('span', { class: 'v ' + (cls || '') }, t) : el('span', { class: 'v none' }, draft ? '여기에 실려요' : ''); };
    const cell = (k, cls) => el('div', { class: cls || null }, el('p', { class: 'k' }, f[k].label), el('p', {}, v(k)));
    const n = Number(d.stars) || 0;
    const by = more => el('div', { class: 'by' }, el('p', {}, el('b', {}, nick || '닉네임'), ' · ' + G.subject(g) + ' 플레이어'), more);
    /* 공략법은 글 하나다. 학생이 줄을 나눠 썼을 때만 번호를 붙이고, 스스로 번호를 썼으면 그대로 둔다 */
    const how = () => {
      const a = String(d.how || '').split('\n').map(x => x.trim()).filter(Boolean);
      return a.length < 2 || a.some(x => /^[\d①-⑳]/.test(x)) ? cell('how') : el('div', {}, el('p', { class: 'k' }, f.how.label), el('ol', { class: 'how' }, a.map((t, i) => el('li', {}, el('b', {}, String(i + 1)), el('span', { class: 'v' }, t)))));
    };
    const spread = (...x) => el('div', { class: 'spread' }, x);
    const body = {
      intro: () => [el('p', { class: 'big' }, '역사 수업은 ', v('game', 'fill'), ' 하는 게임이다'), spread(cell('who'), by())],
      npc: () => [el('p', { class: 'big quote' }, v('line')), spread(cell('value'), cell('help'), by())],
      stage: () => [!bare && el('p', { class: 'name' }, v('name')), spread(el('div', {}, el('p', { class: 'k' }, f.clear.label), el('p', { class: 'big' }, v('clear'))), how(),
        by([el('p', {}, n ? '난이도 ' + n : '난이도 아직 안 고름'), el('div', { class: 'lv', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map(i => el('i', { class: i <= n ? 'f' : null })))]), cell('miss', 'miss'))],
      item: () => [el('p', { class: 'name' }, v('name')), spread(cell('effect'), cell('when'), by())],
      over: () => [el('p', { class: 'go' }, 'GAME OVER'), spread(cell('mistake'), cell('retry', 'miss'), by())],
      next: () => [el('p', { class: 'big' }, v('msg')), spread(by())]
    }[slot]();
    return el('article', { class: 'card k-' + slot }, body);
  }

  /* ── 표지 ── */
  function homeView() {
    const n = mine.length, back = mine.some(x => x.state === '돌려줌');
    const words = !WRITER ? (/^30[1-4]/.test(sid) ? '여기는 먼저 플레이한 선배들의 공략을 모아 둔 곳이에요. 펼쳐서 읽어 보세요.' : '한 해를 끝까지 플레이한 선배들이 다음 플레이어에게 남기는 책이에요. 펼쳐서 읽어 보세요.')
      : back ? '돌려준 공략이 있어요. 조금만 고치면 실을 수 있어요.'
        : n ? '공략을 남겨 줘서 고마워요. 고치거나 더 쓸 수도 있어요.' : '한 해 동안 역사 수업을 끝까지 플레이했네요! 내년에 처음 시작할 후배에게 공략을 남겨 주세요.';
    paint(gate(words, writeBtn(), btn(WRITER ? 'line' : 'main', '공략집 펼치기', () => go('book')), WRITER && portal()));
  }
  const writeBtn = cls => WRITER && (mine.length ? btn('main ' + (cls || ''), '내 공략 보기', () => go('done')) : btn('main ' + (cls || ''), D.picks.length ? '쓰던 공략 이어 쓰기' : '공략 쓰기', () => go(ready() ? 'write' : 'pick')));

  /* ── 월드맵(차례) ── 글을 불러온 뒤에는 말과 편수만 바꾼다(지도를 다시 그리면 두 번 떠오른다) */
  function mapView() {
    bookView.cur = 'map';
    const words = el('p', { role: 'status' }), again = btn('line', '다시 불러오기', () => loadBook(book.want)), n = {};
    const link = (s, i, cls, at, more) => el('a', { class: cls, href: '#book/' + s.key, style: at }, el('b', {}, String(i + 1)), el('span', {}, s.name), more);
    mapView.fill = () => {
      words.textContent = book.st === 'bad' ? '공략집을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.' : book.st !== 'ok' ? '공략집을 펼치고 있어요. 잠깐만 기다려 주세요.'
        : book.entries.length ? (book.seasons.length > 1 ? '시즌 ' + book.season + ' · ' : '') + '먼저 지나간 플레이어들이 장소마다 공략을 남겼어요.' : '아직 실린 공략이 없어요. 선배들이 남긴 글을 읽고 있으니 조금만 기다려 주세요.';
      again.hidden = book.st !== 'bad';
      G.SLOTS.forEach(s => { n[s.key].textContent = book.st === 'ok' ? book.entries.filter(x => x.slot === s.key).length + '편' : ''; });
    };
    paint(el('section', { class: 'world' },
      el('header', { class: 'wh' }, btn('back', '← 표지', () => go('home')), el('h2', {}, '월드맵'), words, again),
      el('div', { class: 'stack' }, el('div', { class: 'map' }), el('div', { class: 'shade' }), el('nav', { class: 'pins', 'aria-label': '지도에서 고르기' }, G.SLOTS.map((s, i) => link(s, i, 'pin', '--px:' + PLACE[s.key][0] + ';--py:' + PLACE[s.key][1])))),
      el('nav', { class: 'chapters', 'aria-label': '차례' }, G.SLOTS.map((s, i) => link(s, i, null, null, n[s.key] = el('span', { class: 'n' })))),
      writeBtn('w-go')));
    mapView.fill();
    if (book.st === 'idle') loadBook();
  }

  /* ── 닉네임·칸 고르기 ── */
  function pickView() {
    const first = !mine.length, need = need_();
    let picks = D.picks.filter(k => first || !saved(k));
    const nick = el('input', { type: 'text', id: 'nick', maxlength: G.NICK_MAX, value: D.nick, autocomplete: 'off', 'aria-describedby': 'nickHelp nickErr', oninput: e => { D.nick = e.target.value; draftWrite(); $('nickErr').textContent = ''; } });
    const next = btn('main', '', () => {
      const e = PREVIEW ? '' : G.nickError(D.nick, name);
      if (e) { $('nickErr').textContent = e; nick.focus(); return; }
      if (PREVIEW && picks.length < need) picks = G.SLOTS.map(s => s.key).filter(k => first || !saved(k)).slice(0, need);
      if (picks.length < need) return toast(need + '칸 이상 골라 주세요.');
      D.picks = picks.slice(); D.at = 0; sendErr = ''; draftWrite(); go('write');
    });
    const cards = G.SLOTS.map((s, i) => {
      const has = !!saved(s.key);
      const b = el('button', { type: 'button', class: 'slot', disabled: has, onclick: () => {
        if (picks.includes(s.key)) picks = picks.filter(k => k !== s.key);
        else picks.push(s.key);
        D.picks = picks.slice(); D.at = 0; draftWrite(); sync();
      } }, el('span', { class: 'slot-no', style: at_(s.key) }, el('i', {}, String(i + 1))), el('span', { class: 'slot-t' }, el('b', {}, s.name), el('span', {}, has ? '이미 썼어요. «내 공략 보기»에서 고칠 수 있어요.' : hasDraft(s.key) ? '쓰던 글이 있어요.' : s.desc)), el('span', { class: 'slot-ck', 'aria-hidden': 'true' }));
      b.dataset.k = s.key; return b;
    });
    function sync() {
      cards.forEach(b => b.setAttribute('aria-pressed', String(picks.includes(b.dataset.k))));
      next.textContent = picks.length >= need ? '고른 ' + picks.length + '칸 쓰러 가기' : PREVIEW ? '고른 칸 쓰러 가기' : (need - picks.length) + '칸 더 골라 주세요';
    }
    sync();
    paint(book_('intro', btn('back', '← 표지', () => go('home')), null,
      open_('', '', first ? '공략을 쓸 칸을 두 개 이상 골라요' : '더 쓸 칸을 골라요'),
      el('div', { class: 'nick' }, el('label', { for: 'nick' }, '닉네임'), nick, el('p', { class: 'help', id: 'nickHelp' }, '후배에게는 닉네임과 학년만 보여요. 내 이름, 친구 이름, 학번은 쓰지 말아 주세요.'), el('p', { class: 'err', id: 'nickErr', role: 'alert' })),
      el('div', { class: 'slots' }, cards),
      el('div', { class: 'acts stick' }, next)));
  }

  /* ── 쓰기 ── */
  function writeView() {
    const k = D.picks[D.at], s = G.by[k], v = dataOf(k), last = D.at === D.picks.length - 1, old = saved(k);
    const show = el('div', { class: 'show-in' });
    const redraw = () => show.replaceChildren(card(k, v, D.nick, sid.charAt(0), true));
    const set = (f, x) => { v[f.k] = x; const e = $('e-' + f.k); if (e) e.textContent = ''; const c = $('c-' + f.k); if (c) c.textContent = String(x).length + '/' + f.max; const m = $('sendErr'); if (m) m.textContent = ''; sendErr = ''; draftWrite(); redraw(); };
    const input = f => {
      const at = { id: 'f-' + f.k, maxlength: f.max, placeholder: f.ph, value: v[f.k] || '', 'aria-describedby': 'e-' + f.k, oninput: e => set(f, e.target.value), autocomplete: 'off' };
      return f.line || f.stage ? el('input', Object.assign({ type: 'text' }, at)) : el('textarea', Object.assign({ rows: f.max > 150 ? 4 : 3 }, at));
    };
    const field = f => {
      if (f.stars) return el('fieldset', { class: 'f' }, el('legend', {}, f.label), el('div', { class: 'star-in' }, [1, 2, 3, 4, 5].map(n => el('label', { class: n <= (v.stars || 0) ? 'on' : '' },
        el('input', { type: 'radio', name: 'stars', id: n === 1 ? 'f-stars' : null, value: n, checked: v.stars === n, 'aria-label': '별 ' + n + '개', onchange: e => { set(f, n); e.target.closest('.star-in').querySelectorAll('label').forEach((l, i) => l.classList.toggle('on', i < n)); } }), el('span', { 'aria-hidden': 'true' }, '★')))),
      el('p', { class: 'err', id: 'e-stars', role: 'alert' }));
      const count = el('span', { class: 'cnt', id: 'c-' + f.k }, String(v[f.k] || '').length + '/' + f.max);
      const box = input(f), list = f.stage ? G.stages(sid) : [];
      let pick = null;
      if (list.length) {
        const all = list.flatMap(x => x[1]), own = !!v[f.k] && !all.includes(v[f.k]);
        pick = el('select', { id: 'stagePick', 'aria-label': '스테이지 고르기', onchange: e => {
          const own_ = e.target.value === '*'; box.hidden = !own_;
          box.value = own_ ? '' : e.target.value; set(f, box.value); if (own_) box.focus();
        } }, el('option', { value: '' }, '스테이지를 골라 주세요'), list.map(x => el('optgroup', { label: x[0] }, x[1].map(t => el('option', { value: t }, t)))), el('option', { value: '*' }, '목록에 없어요. 직접 쓸게요'));
        pick.value = own ? '*' : v[f.k] || ''; box.hidden = !own;
      }
      return el('div', { class: 'f' }, el('div', { class: 'f-top' }, el('label', { for: pick ? 'stagePick' : 'f-' + f.k }, f.label), count), pick, box, el('p', { class: 'err', id: 'e-' + f.k, role: 'alert' }));
    };
    const editNick = old && D.picks.length === 1;
    const nick = editNick && el('div', { class: 'f' }, el('div', { class: 'f-top' }, el('label', { for: 'f-nick' }, '이 공략에 실릴 닉네임')),
      el('input', { type: 'text', id: 'f-nick', maxlength: G.NICK_MAX, value: D.nick, autocomplete: 'off', oninput: e => { D.nick = e.target.value; $('e-nick').textContent = ''; draftWrite(); redraw(); } }), el('p', { class: 'err', id: 'e-nick', role: 'alert' }));
    function check() {
      if (PREVIEW) return true;
      let bad = null;
      const put = (id, m, focus) => { $(id).textContent = m; if (m && !bad) bad = focus; };
      if (editNick) put('e-nick', G.nickError(D.nick, name), 'f-nick');
      s.fields.forEach(f => put('e-' + f.k, G.fieldError(k, f, v[f.k], sid, name), f.stage && $('stagePick') && $('f-name').hidden ? 'stagePick' : 'f-' + f.k));
      if (bad) { $(bad).focus(); $(bad).scrollIntoView({ block: 'center' }); }
      return !bad;
    }
    const act = btn('main', last ? (old ? '고친 공략 내기' : '공략 내기') : '다음 칸 쓰기', () => {
      if (!check()) return;
      if (!last) { D.at++; sendErr = ''; draftWrite(); return writeView(); }
      send(act, D.picks);
    });
    /* 많이 골랐는데 시간이 모자란 학생: 낼 만큼 썼으면 지금 칸까지만 낸다. 남은 칸에 쓰던 글은 이 기기에 남는다 */
    const part = !last && D.at + 1 >= need_() && btn('line', '여기까지만 내기', () => { if (check()) send(part, D.picks.slice(0, D.at + 1)); });
    redraw();
    paint(book_(k, btn('back', old ? '← 내 공략' : '← 칸 고르기', () => go(old ? 'done' : 'pick')), toc(k),
      open_(noOf(k), D.picks.length > 1 ? '고른 칸 ' + D.picks.length + '개 중 ' + ['첫', '두', '세', '네', '다섯', '여섯'][D.at] + ' 번째 쓰기' : old ? '낸 공략 고치기' : '공략 더 쓰기', s.name, null, true),
      el('div', { class: 'write' }, say(s.say),
      el('div', { class: 'w-left' },
        old && old.state === '돌려줌' && el('p', { class: 'back-note' }, el('b', {}, '영현쌤이 남긴 말'), old.reason || '조금만 더 자세히 써 주세요.'),
        old && old.state === '승인' && el('p', { class: 'help' }, '고쳐서 내면 영현쌤이 다시 읽은 뒤에 실려요.'),
        nick, s.fields.map(field),
        el('p', { class: 'help' }, '친구 이름이나 학번은 쓰지 않아요.'),
        el('p', { class: 'err', id: 'sendErr', role: 'alert' }, sendErr),
        el('div', { class: 'acts' }, D.at > 0 && btn('line', '앞 칸으로', () => { D.at--; draftWrite(); writeView(); }), part, act)),
      el('aside', { class: 'show', 'aria-label': '공략집에 실릴 모습' }, el('p', { class: 'show-t' }, '공략집에는 이렇게 실려요'), show))));
    tocCenter();
    if (sendErr) $('sendErr').scrollIntoView({ block: 'center' });
  }
  async function send(b, list) {
    if (busy) return;
    const picks = list.slice(), nick = D.nick.trim();
    if (PREVIEW) {
      mine = mine.filter(x => !picks.includes(x.slot)).concat(picks.map(k => ({ slot: k, nick: nick || '닉네임', data: Object.assign({}, dataOf(k)), state: '대기', reason: '', updatedAt: String(Date.now()) })));
      D = blank(); return go('done');
    }
    // 앞 칸도 다시 본다 — 뒤로 갔다 지웠을 수 있다
    const wrong = picks.findIndex(k => G.by[k].fields.some(f => G.fieldError(k, f, dataOf(k)[f.k], sid, name)));
    if (wrong >= 0) { D.at = wrong; writeView(); return toast('이 칸에 고칠 곳이 있어요.'); }
    busy = true; b.disabled = true; b.textContent = '내는 중이에요…'; app.querySelectorAll('input,textarea,select,button').forEach(x => { x.disabled = true; }); app.querySelectorAll('.toc nav').forEach(x => { x.inert = true; });
    try {
      const had = mine.length;
      const r = await postWithRetry({ action: 'guideSave', studentId: sid, studentName: name, nick, items: picks.map(k => ({ slot: k, data: dataOf(k) })) });
      if (r.result !== 'success' || !Array.isArray(r.entries)) throw new Error(r.message || '내지 못했어요. 다시 눌러 주세요.');
      mine = r.entries.filter(x => G.by[x.slot]); season = r.season || season; sendErr = '';
      picks.forEach(k => { delete D.data[k]; }); D.picks = []; D.at = 0; D.nick = nick; // 낸 칸만 비운다. 다른 칸에 쓰던 글은 남긴다
      if (Object.keys(D.data).some(hasDraft)) draftWrite(); else try { localStorage.removeItem(DRAFT); } catch (e) { /* 무시 */ }
      busy = false; markDone(had < 2); go('done');
    } catch (e) {
      busy = false; sendErr = e.message + ' 쓴 글은 이 기기에 남아 있어요.'; go('write');
    }
  }

  /* ── 내 공략 ── */
  function doneView() {
    const left = G.SLOTS.filter(s => !saved(s.key)).length, wait = mine.some(x => x.state === '대기');
    const order = G.SLOTS.map(s => s.key);
    paint(book_('next', btn('back', '← 표지', () => go('home')), null, open_('', '', '내가 남긴 공략'),
      say(mine.some(x => x.state === '돌려줌') ? '돌려준 공략에 남긴 말을 읽고 고쳐서 다시 내 주세요.' : wait ? '잘 받았어요! 읽어 보고 공략집에 실을게요.' : '모두 공략집에 실렸어요. 후배에게 큰 힘이 될 거예요.'),
      el('div', { class: 'list' }, mine.slice().sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot)).map(x => {
        const st = STATE[x.state] || STATE['대기'];
        return el('div', { class: 'mine' }, el('div', { class: 'mine-top' }, el('b', { 'aria-hidden': 'true' }, String(noOf(x.slot))), el('h3', { class: 't' }, G.by[x.slot].name), el('p', { class: 'st-' + st[0] }, st[1])),
          x.state === '돌려줌' && el('p', { class: 'back-note' }, el('b', {}, '영현쌤이 남긴 말'), x.reason || '조금만 더 자세히 써 주세요.'),
          card(x.slot, x.data, x.nick, sid.charAt(0)),
          btn(x.state === '돌려줌' ? 'main' : 'line', '고치기', () => { D.nick = x.nick; D.picks = [x.slot]; D.at = 0; sendErr = ''; draftWrite(); go('write'); }, { 'aria-label': G.by[x.slot].name + ' 고치기' }));
      })),
      el('div', { class: 'acts' }, left > 0 && btn('line', '공략 더 쓰기', () => { D.picks = []; go('pick'); }), btn('line', '공략집 펼치기', () => go('book')), portal())));
  }

  /* ── 공략집 보기 ── */
  const SAMPLE = [ // 미리보기에서만 보이는 견본(지어낸 글)
    ['3', 'intro', '던전탐험가', { game: '옛날 사람의 속마음을 추리', who: '이야기를 좋아하는 사람. 외우기가 싫은 사람도 할 만해요.' }],
    ['2', 'intro', '지도수집가', { game: '이유를 끝까지 추적', who: '«왜?»라는 말을 자주 하는 플레이어' }],
    ['3', 'npc', '졸린고양이', { value: '정답보다 그렇게 생각한 이유', line: '왜 그렇게 생각했어요?', help: '글을 어떻게 시작할지 모를 때 물어보면 첫 문장을 같이 찾아 줘요.' }],
    ['3', 'stage', '던전탐험가', { name: '임진왜란 일기', clear: '그 시대 사람이 되어 하루를 일기로 쓰기', how: '먼저 누구로 쓸지 정해요. 그다음 자료에서 날짜와 장소를 찾아 적고, 마지막에 기분을 써요.', miss: '기분만 쓰고 사건을 빼먹기 쉬워요.', stars: 4 }],
    ['3', 'stage', '새벽두시', { name: '임진왜란 일기', clear: '자료에 나온 사실 두 가지 넣기', how: '자료를 읽으며 쓸 만한 말에 줄을 그어 두면 빨라요.', miss: '인물이 그때 알 수 없던 일은 쓰면 안 돼요.', stars: 3 }],
    ['2', 'stage', '지도수집가', { name: '면직물 공장을 세워라!', clear: '공장을 세우는 데 필요한 것을 모두 모으기', how: '모둠에서 한 명씩 맡을 일을 나눠요.', miss: '이유를 적는 칸', stars: 2 }],
    ['2', 'item', '연필두자루', { name: '질문 메모장', effect: '궁금한 걸 안 잊어버려요.', when: '선생님이 «질문 있어요?» 하고 물을 때' }],
    ['3', 'over', '새벽두시', { mistake: '글쓰기를 마지막 5분에 시작했다가 끝을 못 냈어요.', retry: '자료를 다 읽기 전에 첫 문장부터 써 둘 거예요.' }],
    ['2', 'next', '연필두자루', { msg: '처음엔 말이 어렵게 들려도 괜찮아요. 한 달만 지나면 익숙해져요. 모르면 바로 물어보세요!' }]
  ].map(x => ({ grade: x[0], slot: x[1], nick: x[2], data: x[3] }));
  function bookRedraw() { if (location.hash.slice(1).split('/')[0] !== 'book') return; if (bookView.cur === 'map') mapView.fill(); else bookView(bookView.cur); }
  async function loadBook(want) {
    const my = ++seq; book = Object.assign({}, book, { st: 'load' }); bookRedraw();
    try {
      const r = PREVIEW ? { result: 'success', season: '2026', seasons: ['2026'], entries: SAMPLE } : await getJson(URL_ + '?mode=guidebook' + (want ? '&season=' + encodeURIComponent(want) : ''));
      if (my !== seq) return;
      if (!r || r.result !== 'success' || !Array.isArray(r.entries)) throw new Error('bad');
      book = { st: 'ok', entries: r.entries.filter(x => x && G.by[x.slot] && x.data), seasons: r.seasons || [], season: r.season || '' };
    } catch (e) { if (my !== seq) return; book = Object.assign({}, book, { st: 'bad', want }); }
    bookRedraw();
  }
  function bookView(k) {
    k = G.by[k] ? k : 'intro'; bookView.cur = k;
    if (book.st === 'idle') return void loadBook();
    const s = G.by[k], i = G.SLOTS.indexOf(s), has = book.entries.filter(x => !grade || String(x.grade) === grade), list = has.filter(x => x.slot === k);
    const count = {}; has.forEach(x => { count[x.slot] = (count[x.slot] || 0) + 1; });
    let body;
    if (book.st === 'load') body = say('공략집을 펼치고 있어요. 잠깐만 기다려 주세요.');
    else if (book.st === 'bad') body = [say('공략집을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'), el('div', { class: 'acts' }, btn('main', '다시 불러오기', () => loadBook(book.want)))];
    else if (!list.length) body = say(book.entries.length ? '이 쪽은 아직 비어 있어요. 다른 쪽을 펼쳐 보세요.' : '아직 실린 공략이 없어요. 선배들이 남긴 글을 읽고 있으니 조금만 기다려 주세요.');
    else if (k === 'stage') {
      const g = Object.create(null); list.forEach(x => { const n = String(x.data.name || '').trim(), id = n.replace(/\s+/g, ''); (g[id] = g[id] || { n, a: [] }).a.push(x); });
      body = Object.values(g).sort((a, b) => b.a.length - a.a.length || a.n.localeCompare(b.n, 'ko')).map(x => {
        const av = x.a.reduce((t, y) => t + (Number(y.data.stars) || 0), 0) / x.a.length;
        return el('section', { class: 'stage-g' }, el('h3', { class: KNOWN.has(x.n) ? 't' : null }, x.n), el('p', { class: 'help' }, '공략 ' + x.a.length + '개 · 평균 난이도 ' + av.toFixed(1)), el('div', { class: 'list' }, x.a.map((y, j) => {
          const c = card(k, y.data, y.nick, y.grade, false, true); // 첫 편은 펼쳐 두고 나머지는 누르면 펼친다
          return j ? el('details', { class: 'more' }, el('summary', {}, el('b', {}, y.nick), el('span', { class: 'peek' }, y.data.how), el('span', {}, '난이도 ' + (Number(y.data.stars) || 0))), c) : c;
        })));
      });
    } else body = el('div', { class: 'list' }, list.map(x => card(k, x.data, x.nick, x.grade)));
    const g = (v, t) => btn('chip', t, () => { grade = v; bookView(k); }, { 'aria-pressed': String(grade === v) });
    const y = book.seasons.length > 1 && el('label', { class: 'season-in' }, '시즌 ', el('select', { onchange: e => loadBook(e.target.value) }, book.seasons.map(x => el('option', { value: x }, x))));
    if (y) y.querySelector('select').value = book.season;
    paint(book_(k, btn('back', '← 지도로', () => go('book')), toc(k, book.st === 'ok' ? count : null),
      open_(i + 1, '영현쌤 역사 수업 공략집' + (book.season ? ' · 시즌 ' + book.season : ''), s.name, k === 'npc' && el('img', { class: 'open-face', src: FACE, alt: '길잡이 영현쌤', width: 120, height: 120 })),
      el('div', { class: 'filter' }, el('div', { class: 'chips', role: 'group', 'aria-label': '학년 고르기' }, g('', '모두'), g('2', '2학년 세계사'), g('3', '3학년 한국사')), y),
      body,
      el('div', { class: 'acts turn' }, i > 0 && btn('line', '← ' + G.SLOTS[i - 1].name, () => go('book/' + G.SLOTS[i - 1].key)), i < 5 && btn('line next', G.SLOTS[i + 1].name + ' →', () => go('book/' + G.SLOTS[i + 1].key)))));
    tocCenter();
    rise();
  }
  /* 카드가 보이는 순간 한 번 떠오른다. 움직임을 줄인 기기에서는 CSS가 끈다 */
  function rise() {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const o = new IntersectionObserver(a => a.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } }));
    app.querySelectorAll('.list>.card').forEach(c => { c.classList.add('rise'); o.observe(c); });
  }

  window.addEventListener('hashchange', route);
  // 같은 태블릿을 다음 학생이 쓸 때: «책 덮기» 뒤 뒤로 가기로 돌아오거나 다른 탭에서 로그인이 바뀌면 화면에 남은 앞 학생 글을 버리고 새로 연다
  window.addEventListener('pageshow', e => { if (e.persisted && !PREVIEW) { app.replaceChildren(); location.reload(); } });
  window.addEventListener('storage', e => {
    if (PREVIEW || !auth || (e.key !== 'h26_auth' && e.key !== null)) return;
    let now = null; try { now = JSON.parse(localStorage.getItem('h26_auth') || 'null'); } catch (x) { /* 깨진 값 */ }
    if (!now || now.sid !== auth.sid) { app.replaceChildren(); location.reload(); }
  });
  if (PREVIEW) $('pv').hidden = false;
  if (WRITER) loadMine(); else route();
})();
