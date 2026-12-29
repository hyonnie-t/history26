/* ══════════════ 나의 역사책 연말정산 — 계산만 하는 부분 (v209, 2026-12-19) ══════════════
 * recap.html이 쓴다. 화면(DOM)·네트워크를 건드리지 않아 node로 시험한다: node --test tests/webapp-testing/recap_core.test.mjs
 *
 * 하는 일
 *  1) 학생 기록(mode=student의 activities)에서 «학생이 쓴 글»만 고른다 — 자가체크·발표 지급·게임 결과·AI 대화 붙여넣기는 뺀다.
 *  2) 글 하나를 줄·문장으로 나눈다. 웹앱이 붙인 양식 문구([역할] 농민, ① 내 선택과 이유 …)는 «고를 수 없는 글자»로 표시한다.
 *     지우지 않고 흐리게 보여 주는 이유: 양식 문구까지 보여야 학생이 무슨 질문에 쓴 글인지 떠올린다.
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
  const MIN_WRITINGS = 3;               // 이보다 적으면 글 수를 말하지 않고, 나란히 보기 대신 «오래 남은 장면»·«생각이 바뀐 것»을 권한다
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
  /* «[근거] 고른 자료 / 내가 쓴 이유»처럼 첫 « / » 앞만 고른 값이고 뒤는 학생 글인 것(나폴레옹·제국주의 활동) */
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
        const d = DROP_LABELS.has(label) && !(label === '근거' && before === '배심원 판결'); // 배심원이 쓴 판결 이유는 학생 글
        before = label;
        dropSection = d && !line; drop = d;
        if (!line) { lines.push({ label, parts: [] }); return; }
      }
      const parts = [];
      const num = line.match(/^(?:[①-⑳]|\d{1,2}\)|\d{1,2}\.(?=\s+\D)|[-•·▶■✓☑])\s*/); // «1. »만 번호. «3.1 운동», «4. 19 혁명»은 글
      if (num) { parts.push({ t: num[0], pick: false }); line = line.slice(num[0].length); }
      const frame = line.match(FRAMES) || (dropSection && num && line.match(/^\([^)]{1,60}\)\s+(?=\S)/)); // «- (고른 근거) 내가 쓴 이유»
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

  /* 열 수 있는 화면. 큰길은 표지 → 자동 recap(reel) → 내 책 한 장(book)이고, 나머지는 책에서 «내 손으로 더하기»로 들렀다 돌아온다.
   * 글이 하나도 없으면 recap 대신 «오래 남은 장면» 한 가지만 묻고 같은 책에 닿는다 */
  function steps(n) {
    if (n >= MIN_WRITINGS) return ['cover', 'reel', 'book', 'pick', 'title', 'pair', 'next'];
    return (n > 0 ? ['cover', 'reel', 'book', 'pick'] : ['cover', 'scene', 'book']).concat(n > 0 ? ['scene'] : [], ['title', 'changed', 'next']);
  }

  /* ── 자동 recap ── 전부 세기·길이·순서로만 뽑는다. 잘 쓴 글을 가리거나 평하지 않는다(AI 안 씀) */
  const textLen = w => pickable(w.lines).reduce((a, t) => a + len(t), 0);
  /* 글에서 한 문장. 너무 짧거나 길지 않고 끝맺은 문장, 그중 자기 생각을 말한 문장을 먼저. used에 든 문장은 피한다 */
  function oneSentence(w, used) {
    let best = null, top = -1e9;
    pickable(w.lines).forEach((t, i) => {
      if (used && used.has(t)) return;
      const n = len(t);
      const s = -Math.abs(n - 45) / 6 - (n < 15 || n > 110 ? 12 : 0) + (/[.!?…。"”]$/.test(t) ? 4 : 0) +
        (/(나는|내가|나도|나라면|생각|느꼈|느껴|알았|알게|싶다|싶었|것 같|궁금|놀라|새로웠)/.test(t) ? 5 : 0) - (/^(그래서|그런데|그리고|하지만|그러나|또|또한|왜냐하면)/.test(t) ? 3 : 0) - i * .01;
      if (s > top) { top = s; best = t; }
    });
    return best;
  }

  /* 자주 쓴 낱말. 형태소 분석 없이 «조사를 뗀 말이 서로 다른 꼴로 두 번 넘게 나온 것»만 낱말로 본다 */
  const JOSA = ['이라고만', '에게서는', '으로부터', '이라는', '이라고', '에서는', '에서도', '에게는', '에게도', '으로는', '으로도', '이었다', '이지만', '까지', '부터', '에서', '에게', '으로', '이나', '이란', '라는', '라고', '보다', '처럼', '이다', '들의', '들은', '들이', '들을', '들도', '들에게', '은', '는', '이', '가', '을', '를', '의', '에', '로', '와', '과', '도', '만', '들'].sort((a, b) => b.length - a.length);
  const NOT_WORDS = new Set(('그들 저희 너희 반면 보고 생각 때문 이유 우리 자신 그때 정도 경우 이것 그것 저것 부분 하나 모두 다른 이런 그런 어떤 많은 가장 정말 다시 결국 당시 이후 이전 자기 서로 사실 내용 문제 방법 결과 이번 지금 오늘 하지 그렇 이렇 어떻 있다 없다 하나하나 ' +
    '대한 대해 통해 위해 의해 따라 만약 만일 아마 조금 매우 너무 아주 더욱 특히 또한 그래 그리 하지만 그러나 그런데 그래서 그리고 왜냐하면 무엇 누구 어디 언제 얼마 여러 모든 각각 나라면 저는 나는 내가 나도 자료 근거 입장 선택 판단 학생 수업 활동 활용 필요 중요 가능 ' +
    '느낌 마음 모습 의미 점수 시간 동안 처음 마지막 이야기 장면 우선 먼저 비록 물론 오히려 차라리 바로 계속 함께 같이 스스로 조차 마저 아니 사이 이상 이하 정말로 실제 실제로 대부분 일부 전체 관련').split(' '));
  function words(list, max) {
    const seen = {};
    list.forEach(w => pickable(w.lines).forEach(t => (t.match(/[가-힣]+/g) || []).forEach(tok => {
      const j = JOSA.find(x => tok.length - x.length >= 2 && tok.endsWith(x));
      const stem = j ? tok.slice(0, -j.length) : tok;
      if (stem.length < 2 || stem.length > 6 || /^(것|거|수|때|이런|그런)/.test(stem) || NOT_WORDS.has(stem) || NOT_WORDS.has(tok)) return;
      if (/(하|되|있|없|같|않|지|했|됐|였|았|었|겠|려|던|면|서|고|며|게|던|니|다|요|까|한|된|할|될|인|운|은|는|을|를|음|기)$/.test(stem) && !KEEP.has(stem)) return;
      const o = seen[stem] = seen[stem] || { t: stem, n: 0, forms: new Set(), in: new Set() };
      o.n++; o.forms.add(j || ''); o.in.add(w.id);
    })));
    const need = list.length >= MIN_WRITINGS ? 2 : 1;
    return Object.keys(seen).map(k => seen[k]).filter(o => o.n >= 3 && o.forms.size >= 2 && o.in.size >= need)
      .sort((a, b) => b.n - a.n || b.in.size - a.in.size || (a.t < b.t ? -1 : 1)).slice(0, max || 5).map(o => ({ t: o.t, n: o.n }));
  }
  /* 용언 끝과 모양이 같아 걸러지지만 역사 글에 자주 나오는 이름씨 */
  const KEEP = new Set(['고려', '신하', '토지', '정치', '군인', '시민', '농민', '상인', '노인', '여인', '조선인', '한국인', '일본인', '유럽인', '거란인', '흑인', '백인', '원주인', '주인', '전하', '무기', '위기', '용기', '일기', '경기', '포기', '분위기', '시기', '인기', '계기', '사건', '조약돌', '문서', '독립선언서', '선언서', '질서', '순서', '국가', '의지', '편지', '식민지', '영지', '유지', '기지', '지지', '폐지', '저지', '금지', '지하', '사고', '광고', '경고', '최고', '창고', '권한', '제한', '북한', '남한', '대한', '원한', '무한', '확인', '원인', '개인', '본인', '부인', '군은', '노예무역', '가면', '장면', '측면', '화면', '성서', '종교', '도서', '죽음', '믿음', '얼음', '웃음', '젊음', '처음', '마음', '마을', '가을', '노을', '대운', '행운', '서운']);

  /* ── 재미로 보는 글 유형(v211) ── 효니 «이런 유형이시네요 이런 특징이 있네요 이런 거 재미로 덧붙여주면 좋을 거 같은데»(2026-12-29).
   * AI가 아니라 «이 말이 든 문장이 몇 개인가»만 센다. 잘함·부족함이 아니라 말버릇이고, 화면에 센 개수를 같이 보여 준다.
   * 문구는 선생님이 툭 건네는 말처럼 쓴다. «탐정형·장인형» 같은 별명과 «~하는 글이에요» 꼴은 효니가 AI 티 난다고 해서 뺌(2026-12-29)
   * base = 흔한 정도(짐작값). «때문»·«나는»처럼 누구나 쓰는 말이 늘 이기지 않게 나눈다. 한 유형으로 몰리면 이 숫자만 고친다 */
  /* «일어나는»의 나는, «우리나라면», «썼으니까», «마음대로»는 세지 않는다. 뒤보기 (?<!)는 오래된 아이패드에서 화면 전체가 멈춰서 쓰지 않는다 */
  const TYPES = [
    { k: 'why', name: '이유 꼭 쓰는 타입', re: /(때문|까닭|이유|왜냐)/, base: .16, say: n => '‘때문에’, ‘이유’ 같은 말이 들어간 문장이 ' + n + '개 있어요. 왜 그런지 안 쓰면 찜찜한가 봐요.', also: '이유도 자주 써요' },
    { k: 'ask', name: '질문 많은 타입', re: /(궁금|[?？]|[^니]까[.…]*$)/, base: .12, say: n => '궁금해하거나 물어보는 문장이 ' + n + '개 있어요. 수업 때 손 들고 물어봐도 돼요.', also: '가끔 질문도 해요' },
    { k: 'heart', name: '감정이입 하는 타입', re: /((?:^|[,.] *|만약 |만일 )나라면|나였다면|내가.{0,20}(?:였다면|이었다면|라면)|입장|처지|마음(?!대로|껏|먹|에 [드들])|심정|무서|무섭|슬프|슬펐|슬픔|억울|힘들|속상|안타까)/, base: .16, say: n => '‘나라면’, ‘입장’, ‘마음’ 같은 말이 들어간 문장이 ' + n + '개 있어요. 옛날 일인데 남 일처럼 안 쓰네요.', also: '그 사람 입장도 생각해 봐요' },
    { k: 'turn', name: '몰랐던 거 적어 두는 타입', re: /(알게|알았|깨달|바뀌|바뀐|바뀔|달라졌|달라진|새로웠|몰랐)/, base: .13, say: n => '‘알게 됐다’, ‘몰랐다’ 같은 말이 들어간 문장이 ' + n + '개 있어요. 수업 듣고 생각이 좀 바뀌었나 봐요.', also: '새로 안 것도 적어 놨어요' },
    { k: 'weigh', name: '반대쪽도 보는 타입', re: /(하지만|그러나|그런데|반면|그래도|한편|지만[ ,])/, base: .2, say: n => '‘하지만’, ‘그런데’ 같은 말이 들어간 문장이 ' + n + '개 있어요. 한쪽 얘기만 듣고는 못 넘어가는 편이네요.', also: '반대쪽 얘기도 같이 써요' },
    { k: 'voice', name: '할 말은 하는 타입', re: /((?:^|[^가-힣])[나저]는|내 생각|제 생각|생각한다|생각합니다|라고 본다)/, base: .24, say: n => '‘나는’, ‘내 생각’ 같은 말이 들어간 문장이 ' + n + '개 있어요. 내 생각을 안 숨기는 편이네요.', also: '내 생각도 자주 써요' }];
  const LINKS = ['그래서', '하지만', '그런데', '그리고', '그러나', '왜냐하면', '그래도', '또한'];
  function typeOf(list) {
    const ss = (list || []).reduce((a, w) => a.concat(pickable(w.lines)), []);
    if (!ss.length) return null;
    /* 한 번 나온 말로 정해지지 않게 두 문장부터. 문장이 적을 때 튀지 않게 분모에 4를 더한다 */
    const rank = TYPES.map(t => { const n = ss.filter(s => t.re.test(s)).length; return { t, n, s: n / (ss.length + 4) / t.base }; }).filter(x => x.n >= 2).sort((a, b) => b.s - a.s);
    const chars = ss.reduce((a, s) => a + len(s), 0), traits = [];
    let out;
    if (rank.length) out = { k: rank[0].t.k, name: rank[0].t.name, say: rank[0].t.say(rank[0].n) };
    else if (chars / list.length >= 80) out = { k: 'long', name: '쓰다 보면 길어지는 타입', say: '글 한 편이 평균 ' + Math.round(chars / list.length) + '자예요. 쓰다 보니 길어졌죠?' };
    else out = { k: 'short', name: '할 말만 쓰는 타입', say: '빙 돌려 말하지 않고 바로 쓰는 편이네요.' };
    if (rank[1]) traits.push(rank[1].t.also);
    const link = LINKS.map(t => ({ t, n: ss.reduce((a, s) => a + s.split(/[\s,]+/).filter(x => x === t).length, 0) })).sort((a, b) => b.n - a.n)[0];
    if (link.n >= 3) traits.push('문장 이을 때 제일 많이 쓴 말은 ‘' + link.t + '’ (' + link.n + '번)');
    if (ss.length >= 5 && out.k !== 'short') { const avg = Math.round(chars / ss.length); if (avg >= 45) traits.push('문장이 긴 편이에요 (평균 ' + avg + '자)'); else if (avg <= 25) traits.push('문장이 짧은 편이에요 (평균 ' + avg + '자)'); }
    out.traits = traits.slice(0, 2);
    return out;
  }

  /* 넘겨 볼 장들. 글이 3편보다 적으면 글 수·글자 수를 말하지 않는다 */
  function reel(list) {
    if (!list.length) return [];
    const used = new Set(), say = w => { const t = oneSentence(w, used); if (t) used.add(t); return t; }, ws = words(list, 5), out = [];
    const wordPage = ws.length >= 3 ? [{ k: 'words', words: ws }] : [], ty = typeOf(list), typePage = ty ? [{ k: 'type', ty }] : []; // 유형은 맨 끝 장
    if (list.length < MIN_WRITINGS) return list.map(w => ({ k: 'one', w, t: say(w) })).concat(wordPage, typePage);
    const first = list[0], last = list[list.length - 1], sizes = list.map(textLen), long = list[sizes.indexOf(Math.max.apply(null, sizes))];
    const firstT = say(first), lastT = say(last);
    const chars = sizes.reduce((a, b) => a + b, 0), top = Math.max.apply(null, sizes);
    if (chars >= 100) out.push({ k: 'count', n: list.length, chars }); // 짧은 글만 있으면 글자 수를 크게 내걸지 않는다
    out.push({ k: 'first', w: first, t: firstT });
    const by = {}; list.forEach(w => { const m = month(w.at); (by[m] = by[m] || []).push(w.title); });
    const ms = Object.keys(by).sort((a, b) => by[b].length - by[a].length);
    if (ms.length > 1 && by[ms[0]].length > by[ms[1]].length) out.push({ k: 'month', m: Number(ms[0]), n: by[ms[0]].length, titles: by[ms[0]] });
    const longT = top >= 50 ? say(long) : null; // 실을 문장이 남아 있을 때만 한 장
    if (longT) out.push({ k: 'long', w: long, t: longT, chars: top });
    return out.concat(wordPage, [{ k: 'now', w: last, t: lastT, before: month(first.at) === month(last.at) ? null : { w: first, t: firstT } }], typePage); // 같은 달이면 «처음과 요즘»으로 견주지 않는다
  }
  /* 책에 저절로 실릴 문장: 처음 글·가장 길게 쓴 글·요즘 글에서 하나씩(겹치면 다른 글에서), 쓴 순서대로 */
  function autoPicks(list) {
    const bySize = list.slice().sort((a, b) => textLen(b) - textLen(a)), want = Math.min(MAX_PICKS, list.length >= MIN_WRITINGS ? MAX_PICKS : 2), used = new Set(), got = [];
    const order = list.length ? [list[0], list[list.length - 1]].concat(bySize) : [];
    for (const lap of [0, 1]) order.forEach(w => {
      if (got.length >= want || (!lap && got.some(g => g.w === w))) return;
      const t = oneSentence(w, used); if (!t) return;
      used.add(t); got.push({ w, t });
    });
    return got.sort((a, b) => a.w.at - b.w.at).reduce((s, g) => ({ picks: togglePick(s, g.w, g.t).picks }), { picks: [] }).picks.map(p => Object.assign(p, { auto: 1 })); // auto = 학생이 고른 것이 아님
  }

  /* ── 고른 것·쓴 것 ── */
  function normState(o) {
    const s = { v: 1, picks: [] };
    FIELDS.forEach(k => { s[k] = cut(o && typeof o[k] === 'string' ? o[k] : '', LIMITS[k]); });
    ((o && Array.isArray(o.picks)) ? o.picks : []).forEach(p => {
      if (!p || typeof p.t !== 'string' || !clean(p.t) || s.picks.length >= MAX_PICKS) return;
      const o = { a: String(p.a || ''), n: clean(p.n), m: Number(p.m) || 0, t: cut(clean(p.t), PICK_MAX) };
      if (p.auto) o.auto = 1;
      s.picks.push(o);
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
  function cardData(s, who, ws, ty) {
    const quotes = s.picks.map(p => ({ t: p.t, src: p.n + (p.m ? ' · ' + p.m + '월' : '') }));
    if (clean(s.scene)) quotes.push({ t: clean(s.scene), src: '가장 오래 남은 장면' });
    if (clean(s.changed)) quotes.push({ t: clean(s.changed), src: '생각이 바뀐 사건이나 인물' });
    const notes = [];
    if (clean(s.seen)) notes.push({ k: '두 글을 나란히 보니', t: clean(s.seen) });
    if (clean(s.next)) notes.push({ k: '아직 궁금한 것', t: clean(s.next) });
    if (ws && ws.length >= 3) notes.push({ k: '내 글에 자주 나온 낱말', t: ws.map(w => w.t).join(', ') });
    if (ty) notes.push({ k: '내 글쓰기 유형', t: ty.name });
    return { title: clean(s.title) || '나의 역사책', quotes, notes, name: clean(who) };
  }

  /* 시트에 남길 것. reflection은 선생님·학생이 읽는 글, choicesJson은 다시 불러올 값 */
  function payload(s0, sid, name) {
    const s = normState(s0), out = [];
    if (clean(s.title)) out.push('[내 역사책 제목] ' + clean(s.title));
    s.picks.forEach((p, i) => out.push((p.auto ? '[저절로 실린 문장 ' : '[고른 문장 ') + (i + 1) + '] ' + p.t + ' — ' + p.n));
    [['scene', '가장 오래 남은 장면'], ['changed', '생각이 바뀐 사건이나 인물'], ['seen', '나란히 보니'], ['next', '아직 궁금한 것']]
      .forEach(x => { if (clean(s[x[0]])) out.push('[' + x[1] + '] ' + clean(s[x[0]])); });
    return { studentId: sid, studentName: name, gameName: RECAP_ID, choiceSummary: '직접 고른 문장 ' + s.picks.filter(p => !p.auto).length + '개, 저절로 실린 문장 ' + s.picks.filter(p => p.auto).length + '개',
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
   * base를 시각이 아니라 내용으로 두는 이유: 기기 시계가 틀려도 어긋나지 않게 */
  function choose(saved, draft) {
    const d = draft && draft.state ? { at: Number(draft.at) || 0, base: String(draft.base || ''), state: normState(draft.state) } : null;
    if (d && isEmpty(d.state) && !clean(d.state.title) && saved) return { state: saved.state, from: 'server' };
    if (d && (!saved || d.base === stateKey(saved.state) || d.at > saved.at)) return { state: d.state, from: 'draft' };
    if (saved) return { state: saved.state, from: 'server' };
    return { state: normState({}), from: 'new' };
  }

  return { RECAP_ID, MAX_PICKS, MIN_WRITINGS, LIMITS, PICK_MAX, isSkipped, parse, pickable, niceTitle, titleMap, writings, month, steps, oneSentence, words, typeOf, reel, autoPicks,
    normState, samePick, togglePick, isEmpty, stateKey, cardData, payload, serverSaved, choose, clean, len };
});
