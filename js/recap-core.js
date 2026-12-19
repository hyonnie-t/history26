/* ══════════════ 나의 역사책 연말정산 — 계산만 하는 부분 (v209, 2026-12-19) ══════════════
 * recap.html이 쓴다. 화면(DOM)·네트워크를 건드리지 않아 node로 시험한다: node --test tests/webapp-testing/recap_core.test.mjs
 *
 * 하는 일
 *  1) 학생 기록(mode=student의 activities)에서 «학생이 쓴 글»만 고른다 — 자가체크·발표 지급·게임 결과·AI 대화 붙여넣기는 뺀다.
 *  2) 글 하나를 줄·문장으로 나눈다. 웹앱이 붙인 양식 문구([역할] 농민, ① 내 선택과 이유 …)는 «고를 수 없는 글자»로 표시한다.
 *     지우지 않고 흐리게 보여 주는 까닭: 양식 문구까지 보여야 학생이 무슨 질문에 쓴 글인지 떠올린다.
 *  3) 고른 문장과 답(state)을 시트에 남길 글·JSON으로 바꾸고, 서버 기록과 이 기기에 남은 초안 중 무엇을 쓸지 정한다.
 * 기준 자료: 2026-12-19 실제 시트를 개수로만 세어 봄 — 기록은 2026-08부터, 글 길이 중앙값 11~710자, 최대 3,116자(AI 대화). */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api; // node 시험용
  else root.RecapCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RECAP_ID = '역사책_연말정산';   // 커리큘럼 활동 id = 시트 게임명. 백엔드 RECAP_GAME과 같아야 한다
  const MAX_PICKS = 3;
  const MIN_WRITINGS = 3;               // 이보다 적으면 «고르기» 대신 «기억나는 장면»을 같이 쓴다
  const LIMITS = { title: 24, scene: 160, changed: 160, seen: 160, next: 120 };
  const FIELDS = Object.keys(LIMITS);
  const PICK_MIN = 10, PICK_LINE_MIN = 5, PICK_MAX = 160;  // 고를 수 있는 문장 길이(글자)

  /* 학생이 쓴 글이 아니거나(게임 결과·고르기만), 남의 말이 섞인 활동. 새 활동은 자동으로 들어온다 */
  const SKIP_IDS = new Set([RECAP_ID,
    '종교개혁_루터논쟁_AI대화',      // 프롬프트와 AI 답이 섞여 있다
    'mongol_war_game',               // 미리 쓰인 보기 고르기(같은 글 38명)
    '문화사_팀테스트',               // 성향 테스트 결과
    '1학기진단_개인',                // 단원별 진단 표
    '독서_올해의역사책_모둠']);      // 모둠 대표 투표 — 혼자 쓴 글이 아니다
  const SKIP_PREFIX = ['발표_', '수능던전_', '클래스카드', '퀴즈앤'];
  function isSkipped(id) { return !id || SKIP_IDS.has(id) || SKIP_PREFIX.some(p => id.indexOf(p) === 0); }

  /* [머리말] 뒤에 오는 것이 학생 글이 아니라 고른 값·교과서 문장인 것 */
  const DROP_LABELS = new Set(['역할', '인물', '일기 장면', '입장', '기준', '판단', '대상', '근거', '선택한 근거', '고른 톱니바퀴', '내 유형', '복습', '순위',
    '정보 뒤', '자료 1', '자료 2', '내 최종 지수', '비교 대상', '1차 투표', '배심원 판결', '0단계 선택', '137쪽 탐구활동', '내가 고른 선택', '가장 고민한 장면',
    '역사 카드', '대화 전 질문', '짝과 비교', '찾아본 낱말', '실제 역사']);
  /* 줄 가운데에 붙어 나올 때도 새 줄로 나누는 머리말(뒤는 학생 글) */
  const MID_LABELS = new Set(['이유', '최종 이유', '최종 입장', '반론 인지', '비교', '해결', '일기', '평가', '확장 질문', '내 판단', '비교 서술', '참전 이유', '얻고 싶은 것', '걱정되는 것']);
  /* «[근거] 고른 자료 / 내가 쓴 까닭»처럼 첫 « / » 앞만 고른 값이고 뒤는 학생 글인 것(나폴레옹·제국주의 활동) */
  const TAIL_LINE = /^\s*\[(?:근거|자료 2|평가|정보 뒤)\] .*? \/ /;
  /* 앱이 채워 준 문장 틀. 뒤에 이어 쓴 글만 학생 글이다 */
  const FRAMES = /^최씨정권의 강화도 천도, 나는 \([^)\n]{1,20}\)에 가깝다고 본다\.\s*/;
  /* 단추로 고른 보기 문장(나폴레옹 활동) */
  const CHOICES = new Set(['지금 자료로는 한쪽으로 정하기 어렵다', '그 상황에서는 받아들일 만한 선택이었다', '받아들이기 어려운 선택이었다']);
  /* 줄 앞 «이름:» 가운데 뒤가 교과서·카드에서 고른 값인 것 */
  const DROP_HEADS = new Set(['근거', '오늘 고른 사실', '성향 테스트']);
  /* 대괄호 없이 한 줄로 붙는 양식 제목 */
  const FORM_LINES = new Set(['내 선택과 이유', '다른 쪽을 골랐다면', '실제 역사와 내 선택을 비교하면', '고르지 않은 쪽의 말에 내 대답']);

  const len = s => Array.from(String(s || '')).length;
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const cut = (s, n) => Array.from(String(s || '')).slice(0, n).join('');

  /* 긴 조각(마침표 없이 이어 쓴 글)을 PICK_MAX 이하로 나눈다. 쉼표 → «~다/~요» 뒤 → 띄어쓰기 순으로 끊을 자리를 찾는다. 이어 붙이면 원래 글과 같다 */
  function splitLong(s) {
    const out = [];
    let rest = s;
    while (len(rest) > PICK_MAX) {
      const head = cut(rest, PICK_MAX);
      let at = -1;
      for (const re of [/[,，]\s/g, /[다요음함까죠]\s/g, /\s/g]) {
        let m; while ((m = re.exec(head))) if (m.index + m[0].length >= 30) at = m.index + m[0].length;
        if (at > 0) break;
      }
      if (at <= 0) at = head.length;
      out.push(rest.slice(0, at)); rest = rest.slice(at);
    }
    if (rest) out.push(rest);
    return out;
  }
  /* 한 줄 → 문장들. 10자 미만은 앞 문장에 붙인다(docs/pieces/highlight-pick.md). «3.1 운동», «3.5배»의 점은 문장 끝이 아니다 */
  function sentences(line) {
    const raw = String(line).match(/(?:\d\.(?=\d)|[^.!?…。])+(?:[.!?…。]+["'”’)\]」』]*\s*|$)|[.!?…。]+\s*/g) || [];
    const out = [];
    raw.forEach(p => {
      if (out.length && (len(p.trim()) < PICK_MIN || len(out[out.length - 1].trim()) < PICK_MIN || /\d\.\s*$/.test(out[out.length - 1]))) out[out.length - 1] += p;
      else out.push(p);
    });
    return out.reduce((a, p) => a.concat(splitLong(p)), []);
  }

  /* 글 → 줄 목록. 줄 = { label: '[머리말]'의 이름(없으면 ''), parts: [{ t, pick }] } */
  function parse(text) {
    const src = String(text || '').replace(/\r/g, '')
      .replace(/\s+\/\s+(?=\[[^\]\n]{1,40}\])/g, '\n')       // «[대상] … / [근거] …»를 줄로
      .replace(/([^\n])[ \t]+(?=\[([^\]\n]{1,40})\][ \t])/g, (all, c, name) => DROP_LABELS.has(name.trim()) || MID_LABELS.has(name.trim()) ? c + '\n' : all); // 아는 머리말만. «책 [삼국사기] 를»은 글 그대로
    const lines = [];
    let dropSection = false, before = '';
    src.split('\n').reduce((a, l) => a.concat(TAIL_LINE.test(l) ? l.split(' / ') : l), []).forEach(rawLine => {
      let line = rawLine.trim();
      if (!line) return;
      let label = '', drop = dropSection;
      const m = line.match(/^\[([^\]]{1,80})\](?:\s+(.*))?$/);
      if (m) {
        label = m[1].trim(); line = m[2] || '';
        const d = DROP_LABELS.has(label) && !(label === '근거' && before === '배심원 판결'); // 배심원이 쓴 판결 까닭은 학생 글
        before = label;
        dropSection = d && !line; drop = d;
        if (!line) { lines.push({ label, parts: [] }); return; }
      }
      const parts = [];
      const num = line.match(/^(?:[①-⑳]|\d{1,2}\)|\d{1,2}\.(?=\s+\D)|[-•·▶■✓☑])\s*/); // «1. »만 번호. «3.1 운동», «4. 19 혁명»은 글
      if (num) { parts.push({ t: num[0], pick: false }); line = line.slice(num[0].length); }
      const frame = line.match(FRAMES) || (dropSection && num && line.match(/^\([^)]{1,60}\)\s+(?=\S)/)); // «- (고른 근거) 내가 쓴 까닭»
      if (frame) { parts.push({ t: frame[0], pick: false }); line = line.slice(frame[0].length); drop = false; }
      if (FORM_LINES.has(line.trim()) || /^Q\.\s/.test(line)) { parts.push({ t: line, pick: false }); lines.push({ label, parts }); return; }
      const h = line.match(/^([^:：.!?"“]{1,16}|[^:：]{1,30}★\s?\d)\s*[:：](?!\d)\s*/); // «3:30»은 머리말이 아니다
      if (h) {
        parts.push({ t: h[0], pick: false }); line = line.slice(h[0].length);
        if (DROP_HEADS.has(h[1].trim())) drop = true;
      }
      if (line) {
        if (drop || CHOICES.has(line.trim()) || /★\s?\d\s*$/.test(line)) parts.push({ t: line, pick: false });
        else { // 한 줄이 통째로 짧은 글(«재미있었다.»)이면 5자부터 고를 수 있다
          const ss = sentences(line), min = ss.length === 1 ? PICK_LINE_MIN : PICK_MIN;
          ss.forEach(s => parts.push({ t: s, pick: len(s.trim()) >= min && /[가-힣]/.test(s) }));
        }
      }
      lines.push({ label, parts });
    });
    return lines;
  }
  const pickable = lines => lines.reduce((a, l) => a.concat(l.parts.filter(p => p.pick).map(p => clean(p.t))), []);

  /* 활동 이름 다듬기: «주제40_참호에서 온 편지, 제1차 세계 대전» → «참호에서 온 편지, 제1차 세계 대전» */
  function niceTitle(s) {
    const t = String(s || '')
      .replace(/^\s*\(?주제\s?\d+(?:\s?~\s?\d+)?\)?[_\s]*/, '').replace(/^\d+차시[_\s]*/, '')
      .replace(/\((?:수행평가)\)/g, '').replace(/_/g, ' ')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '');
    return clean(t) || clean(s);
  }
  /* 커리큘럼(mode=curriculum의 grades) → 활동 id별 제목. 지운 활동은 id를 다듬어 쓴다 */
  function titleMap(grades) {
    const map = {};
    Object.keys(grades || {}).forEach(g => ((grades[g] || {}).lessons || []).forEach(l => (l.activities || []).forEach(a => {
      map[a.id] = niceTitle((l.activities.length > 1 && a.title) ? a.title : l.title);
    })));
    return id => map[id] || niceTitle(id);
  }

  /* 학생 기록 → 다시 읽을 글 목록(오래된 글부터). 같은 활동을 여러 번 냈으면 가장 나중 글 하나만 */
  function writings(activities, titleOf) {
    const last = {};
    (activities || []).forEach(a => {
      const id = String(a.activityId || '').trim(), text = String(a.reflection || '').trim();
      if (!text || a.selfCheck || isSkipped(id)) return;
      const at = Date.parse(a.timestamp) || 0;
      if (!last[id] || at >= last[id].at) last[id] = { id, at, text };
    });
    return Object.keys(last).map(k => last[k]).map(w => {
      const lines = parse(w.text);
      return { id: w.id, at: w.at, title: titleOf ? titleOf(w.id) : niceTitle(w.id), lines, count: pickable(lines).length };
    }).filter(w => w.count > 0).sort((a, b) => a.at - b.at);
  }
  /* 한국 시간 기준 몇 월 글인지(기기 시간대가 달라도 같게) */
  function month(at) { return at ? new Date(at + 9 * 3600000).getUTCMonth() + 1 : 0; }

  /* 화면 순서. 글이 3편보다 적으면 «고르기» 앞에 «기억나는 장면», «나란히 보기» 대신 «생각이 바뀐 것» */
  function steps(n) {
    if (n >= MIN_WRITINGS) return ['cover', 'pick', 'pair', 'next', 'title', 'book'];
    return (n > 0 ? ['cover', 'pick'] : ['cover']).concat(['scene', 'changed', 'next', 'title', 'book']);
  }

  /* ── 고른 것·쓴 것 ── */
  function normState(o) {
    const s = { v: 1, picks: [] };
    FIELDS.forEach(k => { s[k] = cut(o && typeof o[k] === 'string' ? o[k] : '', LIMITS[k]); });
    ((o && Array.isArray(o.picks)) ? o.picks : []).forEach(p => {
      if (!p || typeof p.t !== 'string' || !clean(p.t) || s.picks.length >= MAX_PICKS) return;
      s.picks.push({ a: String(p.a || ''), n: clean(p.n), m: Number(p.m) || 0, t: cut(clean(p.t), PICK_MAX) });
    });
    return s;
  }
  function samePick(p, a, t) { return p.a === a && p.t === cut(clean(t), PICK_MAX); }
  /* 고르기/빼기. 꽉 찼으면 full: true와 함께 그대로 */
  function togglePick(s, w, t) {
    const i = s.picks.findIndex(p => samePick(p, w.id, t));
    if (i >= 0) return { picks: s.picks.filter((_, k) => k !== i), full: false };
    if (s.picks.length >= MAX_PICKS) return { picks: s.picks, full: true };
    return { picks: s.picks.concat([{ a: w.id, n: w.title, m: month(w.at), t: cut(clean(t), PICK_MAX) }]), full: false };
  }
  const isEmpty = s => !s.picks.length && !['scene', 'changed', 'seen', 'next'].some(k => clean(s[k]));
  const stateKey = s => JSON.stringify(normState(s));

  /* 내 책 한 장에 실을 것. 인용(본문)은 고른 문장 → 기억나는 장면 → 생각이 바뀐 것, 아래 두 칸은 나란히 보니·궁금한 것 */
  function cardData(s, who) {
    const quotes = s.picks.map(p => ({ t: p.t, src: p.n + (p.m ? ' · ' + p.m + '월' : '') }));
    if (clean(s.scene)) quotes.push({ t: clean(s.scene), src: '가장 오래 남은 장면' });
    if (clean(s.changed)) quotes.push({ t: clean(s.changed), src: '생각이 바뀐 사건이나 인물' });
    const notes = [];
    if (clean(s.seen)) notes.push({ k: '두 글을 나란히 보니', t: clean(s.seen) });
    if (clean(s.next)) notes.push({ k: '아직 궁금한 것', t: clean(s.next) });
    return { title: clean(s.title) || '나의 역사책', quotes, notes, name: clean(who) };
  }

  /* 시트에 남길 것. reflection은 선생님·학생이 읽는 글, choicesJson은 다시 불러올 값 */
  function payload(s0, sid, name) {
    const s = normState(s0), out = [];
    if (clean(s.title)) out.push('[내 역사책 제목] ' + clean(s.title));
    s.picks.forEach((p, i) => out.push('[고른 문장 ' + (i + 1) + '] ' + p.t + ' — ' + p.n));
    [['scene', '가장 오래 남은 장면'], ['changed', '생각이 바뀐 사건이나 인물'], ['seen', '나란히 보니'], ['next', '아직 궁금한 것']]
      .forEach(x => { if (clean(s[x[0]])) out.push('[' + x[1] + '] ' + clean(s[x[0]])); });
    return { studentId: sid, studentName: name, gameName: RECAP_ID, choiceSummary: '고른 문장 ' + s.picks.length + '개',
      reflection: out.join('\n'), choicesJson: JSON.stringify({ recap: s }) };
  }
  /* 서버에 남은 마지막 연말정산. 백엔드가 이 활동 행에만 recap(문자열)을 실어 준다 */
  function serverSaved(activities) {
    let best = null;
    (activities || []).forEach(a => {
      if (String(a.activityId) !== RECAP_ID || !a.recap) return;
      const at = Date.parse(a.timestamp) || 0;
      if (best && at < best.at) return;
      try { const o = JSON.parse(a.recap); if (o && o.recap) best = { at, state: normState(o.recap) }; } catch (e) { /* 깨진 값은 건너뜀 */ }
    });
    return best;
  }
  /* 초안은 저장에 성공하면 지우므로, 남아 있으면 «아직 저장 안 한 것»이다.
   * 초안을 쓸 때 보던 서버 기록(base = 그 내용)이 그대로면 초안, 그 뒤 다른 기기에서 저장했으면 나중 것.
   * base를 시각이 아니라 내용으로 두는 까닭: 기기 시계가 틀려도 어긋나지 않게 */
  function choose(saved, draft) {
    const d = draft && draft.state ? { at: Number(draft.at) || 0, base: String(draft.base || ''), state: normState(draft.state) } : null;
    if (d && isEmpty(d.state) && !clean(d.state.title) && saved) return { state: saved.state, from: 'server' };
    if (d && (!saved || d.base === stateKey(saved.state) || d.at > saved.at)) return { state: d.state, from: 'draft' };
    if (saved) return { state: saved.state, from: 'server' };
    return { state: normState({}), from: 'new' };
  }

  return { RECAP_ID, MAX_PICKS, MIN_WRITINGS, LIMITS, PICK_MAX, isSkipped, parse, pickable, niceTitle, titleMap, writings, month, steps,
    normState, samePick, togglePick, isEmpty, stateKey, cardData, payload, serverSaved, choose, clean, len };
});
