/* ══════════════ 영현쌤 역사 수업 공략집 — 칸·양식·문구 (v213, 2026-12-30) ══════════════
 * guide.html(학생)과 대시보드 «공략집» 탭(js/15-guide-admin.js)이 같이 쓴다. 칸 이름(key)과 글자 수(max)는 백엔드 87_guidebook.gs GUIDE_SLOTS와 같아야 한다.
 * 예시(ph)는 형식만 알려 준다. 답이 될 만한 말을 넣지 않는다. 학생이 보는 곳에는 교사를 «영현쌤»으로만 쓴다. */
(function (root) {
  'use strict';
  const SLOTS = [
    { key: 'intro', name: '게임 소개', color: 'red', desc: '역사 수업은 어떤 게임인지 한마디로 알려 줘요.', say: '이 게임을 처음 켜는 후배에게 어떤 게임인지 소개해 주세요.',
      fields: [{ k: 'game', label: '역사 수업은 (      ) 하는 게임이다', max: 40, ph: '빈칸에 들어갈 말만 써요', line: true }, { k: 'who', label: '이런 플레이어에게 추천해요', max: 120, ph: '어떤 사람이 하면 좋을지 써요' }] },
    { key: 'npc', name: '인물 도감', color: 'green', desc: '길잡이 영현쌤을 후배에게 소개해요.', say: '제 이야기네요! 후배가 저를 처음 만났을 때 도움이 될 만한 걸 적어 주세요.',
      fields: [{ k: 'value', label: '영현쌤이 수업에서 중요하게 여기는 것', max: 120, ph: '수업에서 본 대로 써요' }, { k: 'line', label: '수업에서 자주 하는 말', max: 80, ph: '기억나는 말을 그대로 써요', line: true }, { k: 'help', label: '이럴 때 도움을 받을 수 있어요', max: 120, ph: '도움을 받은 일을 떠올려 써요' }] },
    { key: 'stage', name: '스테이지 공략', color: 'blue', desc: '수업이나 수행평가 하나를 골라 깨는 법을 알려 줘요.', say: '직접 깨 본 스테이지를 하나 골라 주세요. 후배가 그대로 따라 할 수 있게요.',
      fields: [{ k: 'name', label: '스테이지 이름', max: 40, ph: '수업이나 수행평가 이름', stage: true }, { k: 'stars', label: '난이도', stars: true }, { k: 'clear', label: '클리어 조건', max: 120, ph: '무엇을 해내면 끝나는지 써요' }, { k: 'how', label: '공략법', max: 200, ph: '내가 한 방법을 차례대로 써요' }, { k: 'miss', label: '놓치기 쉬운 것', max: 120, ph: '지나치기 쉬운 것을 하나만 써요' }] },
    { key: 'item', name: '필수 아이템', color: 'yellow', desc: '역사 수업에 꼭 챙겨 와야 할 것을 알려 줘요.', say: '물건이어도 좋고, 습관이나 마음가짐이어도 좋아요.',
      fields: [{ k: 'name', label: '아이템 이름', max: 30, ph: '아이템 하나', line: true }, { k: 'effect', label: '효과', max: 120, ph: '있으면 무엇이 좋아지는지 써요' }, { k: 'when', label: '쓰는 때', max: 120, ph: '언제 꺼내 쓰면 좋은지 써요' }] },
    { key: 'over', name: '게임 오버 주의', color: 'purple', desc: '내가 해 본 실수와 다시 한다면 할 일을 알려 줘요.', say: '실수담은 후배에게 가장 쓸모 있는 공략이에요. 말할 수 있는 만큼만 써 주세요.',
      fields: [{ k: 'mistake', label: '내가 해 본 실수', max: 150, ph: '무슨 일이 있었는지 써요' }, { k: 'retry', label: '다시 한다면 이렇게', max: 150, ph: '어떻게 바꿀지 써요' }] },
    { key: 'next', name: '다음 플레이어에게', color: 'teal', desc: '이제 시작하는 후배에게 한마디를 남겨요.', say: '이 공략집의 마지막 쪽이에요. 후배에게 하고 싶은 말을 남겨 주세요.',
      fields: [{ k: 'msg', label: '후배에게 한마디', max: 200, ph: '후배에게 말하듯 써요' }] }
  ];
  /* 2학기 수업 목록(2026-12-19 설문 7번 보기와 같음). 2-4와 목록에 없는 수업은 직접 쓴다. 해마다 바꾼다 */
  const STAGES = {
    2: [['중세 유럽', ['교회와 왕, 무엇을 주고받았을까?', '성상 숭배 논쟁과 교회의 분열', '십자군 전쟁, 왜 참여했을까?']],
      ['유럽의 변화와 확장', ['종교 개혁과 루터 논쟁', '신항로 개척 글쓰기', '재정·군사 국가']],
      ['시민 혁명', ['미국 독립 선언문 읽기', '프랑스 혁명 타임라인', '나폴레옹의 쿠데타 평가하기', '1815~1848 역할 일기', '학생 참정권, 선거 나이 생각하기']],
      ['산업 혁명과 국민 국가', ['이탈리아·독일의 통일 비교', '현재 노예제는 사라졌을까?', '면직물 공장을 세워라!', '제국주의자에게 반박하기', '국민 국가 건설 역사 카드와 보스 레이드', '참호에서 온 편지']]],
    3: [['고려', ['서희의 담판과 귀주 대첩', '이자겸은 왜 사대를 받아들였을까?', '몽골의 침략과 강화도 천도', '권문세족 역사 법정', '공민왕의 고민 리스트', '고려를 개혁하는 두 가지 길']],
      ['조선', ['왕권과 신권 카드 분류', '조선 통치 체제 가챠 글쓰기', '사림의 성장과 사화', '붕당, 나라면 어떤 선택을 했을까?', '임진왜란 일기', '병자호란, 어느 신하의 편에 설까?']],
      ['복습과 문화', ['기출 오답 노트로 시험 준비', '유물 발굴과 박물관 방탈출', '수능 던전']]]
  };
  const by = {}; SLOTS.forEach(s => { by[s.key] = s; });
  const squash = s => String(s || '').replace(/[\s.\-_·]+/g, '');
  const G = {
    ID: '역사수업_공략집', SLOTS, by, NICK_MAX: 10,
    subject: g => (String(g) === '2' ? '2학년 세계사' : '3학년 한국사'),
    stages: sid => (/^[23]/.test(sid) && String(sid).slice(0, 3) !== '204' ? STAGES[String(sid).charAt(0)] : []),
    canWrite: sid => /^[23]\d{4}$/.test(sid) && !/^30[1-4]/.test(sid), // 3-1~3-4는 다른 선생님 수업(백엔드 classOwnerOf_가 다시 막는다)
    season: d => { const m = d.getMonth() + 1; return m >= 11 || m <= 2; }, // 쓰는 때는 학년말(11~2월)만. 새 학년 첫 수업에는 읽기만 보인다
    /* 백엔드 guidePrivacyError_와 같은 기준. 내기 전에 미리 알려 준다 */
    nickError(nick, name) {
      const n = String(nick || '').replace(/\s+/g, ' ').trim(), nm = squash(name), k = squash(n);
      if (n.length < 2 || n.length > G.NICK_MAX) return '닉네임을 2~' + G.NICK_MAX + '글자로 정해 주세요.';
      if (nm.length >= 2 && (k.includes(nm) || (nm.length >= 3 && k.includes(nm.slice(1))))) return '닉네임에 내 이름이 들어 있어요. 다른 닉네임으로 바꿔 주세요.';
      return /\d{5}/.test(k) ? '닉네임에 학번이 들어 있어요. 숫자를 빼 주세요.' : '';
    },
    fieldError(slot, f, v, sid, name) {
      if (f.stars) return v >= 1 && v <= 5 ? '' : '별을 눌러 난이도를 골라 주세요.';
      const t = String(v || '').trim(), q = squash(t), nm = squash(name);
      if (t.length < 2) return '두 글자 이상 써 주세요.';
      if (nm.length >= 3 && q.includes(nm)) return '내 이름이 들어 있어요. 이름을 빼 주세요.';
      return (sid && q.includes(sid)) || /01\d{8,9}/.test(q) ? '학번이나 전화번호가 들어 있어요. 숫자를 빼 주세요.' : '';
    }
  };
  root.GuideData = G;
  if (typeof module === 'object' && module.exports) module.exports = G;
})(typeof window === 'object' ? window : globalThis);
