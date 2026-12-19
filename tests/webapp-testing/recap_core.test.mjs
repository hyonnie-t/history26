/* 나의 역사책 연말정산 계산 시험(v209). 글은 전부 지어낸 것. 실행: node --test tests/webapp-testing/recap_core.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../../js/recap-core.js');
const act = (activityId, reflection, timestamp, more) => Object.assign({ activityId, reflection, timestamp }, more);
const joined = lines => lines.map(l => l.parts.map(p => p.t).join('')).join('\n');

test('양식 문구는 고를 수 없고 학생 문장만 고를 수 있다', () => {
  const L = C.parse('[역할] 프랑스 농민\n[이유] 세금이 너무 무거웠기 때문이다. 그래서 나도 삼부회에 찬성했을 것 같다.\n① 내 선택과 이유\n이유: 땅을 잃은 사람이 많아졌기 때문이다.');
  assert.deepEqual(C.pickable(L), ['세금이 너무 무거웠기 때문이다.', '그래서 나도 삼부회에 찬성했을 것 같다.', '땅을 잃은 사람이 많아졌기 때문이다.']);
  assert.equal(L[0].label, '역할');
});
test('머리말만 있는 줄 다음 줄도 같은 성격으로 다룬다', () => {
  assert.deepEqual(C.pickable(C.parse('[배심원 판결]\n왕에게 책임이 있다고 보았다.\n[최종 이유]\n기록을 보면 왕은 미리 알고 있었다.')), ['기록을 보면 왕은 미리 알고 있었다.']);
});
test('한 줄에 슬래시로 이은 양식도 나눈다', () => {
  const L = C.parse('[대상] 무굴 제국 / [최종 이유] 종교를 존중해서 오래 갔다고 생각한다.');
  assert.deepEqual(C.pickable(L), ['종교를 존중해서 오래 갔다고 생각한다.']);
});
test('글자를 잃지 않는다: 긴 문장·소수점·말줄임·따옴표', () => {
  const s = '가나다라 마바사 '.repeat(60).trim() + ' 끝이다... 그래서 3.5배가 되었다! "정말 그랬을까?" 나는 궁금했다';
  const L = C.parse(s);
  assert.equal(joined(L), s);
  C.pickable(L).forEach(t => assert.ok(C.len(t) <= C.PICK_MAX, String(C.len(t))));
});
test('3.1 운동·3:30·[삼국사기]처럼 양식과 닮은 글은 잘리지 않는다', () => {
  ['3.1 운동은 나라를 되찾으려는 외침이었다.', '4.19 혁명은 학생들이 앞장섰다.', '4. 19 혁명은 학생들이 앞장섰다.', '6.25 전쟁이 일어난 까닭이 궁금하다.', '오후 3:30에 만난 장면이 떠올랐다.', '[삼국사기]를 읽고 생각이 바뀌었다.', '책 [삼국사기] 를 읽고 생각이 바뀌었다.']
    .forEach(s => assert.deepEqual(C.pickable(C.parse(s)), [s]));
  assert.deepEqual(C.pickable(C.parse('나는 그날의 편지를 읽었다. 나는 3.1 운동이 왜 퍼졌는지 알았다.')), ['나는 그날의 편지를 읽었다.', '나는 3.1 운동이 왜 퍼졌는지 알았다.']);
  assert.deepEqual(C.pickable(C.parse('1. 땅을 잃은 사람이 많아졌다.\n2) 세금이 무거워졌기 때문이다.')), ['땅을 잃은 사람이 많아졌다.', '세금이 무거워졌기 때문이다.']);
});
test('고른 자료와 한 줄에 붙은 학생 글은 고를 수 있다', () => {
  const P = s => C.pickable(C.parse(s));
  assert.deepEqual(P('[대상] 지어낸 사람 / [기준] 힘의 세기 / [근거] 자료 제목: 자료에서 옮긴 문장이다. / ① 이 말은 힘센 쪽의 생각일 뿐이다. / ② 땅의 주인은 그곳에 살던 사람이다.'), ['이 말은 힘센 쪽의 생각일 뿐이다.', '땅의 주인은 그곳에 살던 사람이다.']);
  assert.deepEqual(P('[자료 1] 보는 눈: 좋게 본다 / 그렇게 읽은 말: 자료에서 옮긴 말이다\n[자료 2] 보는 눈: 나쁘게 본다 / 두 자료의 다른 점: 글쓴이의 처지가 서로 달랐다.\n[근거] 자료 2 · 이야기 / 쓴 때가 달라서 입장이 갈렸다.\n[정보 뒤] 조금 고쳤다'), ['글쓴이의 처지가 서로 달랐다.', '쓴 때가 달라서 입장이 갈렸다.']);
  assert.deepEqual(P('[배심원 판결] 유죄\n[근거] 땅을 빼앗긴 사람의 말이 더 믿을 만했다.'), ['땅을 빼앗긴 사람의 말이 더 믿을 만했다.']);
  assert.deepEqual(P('[평가] 나의 판단: 받아들이기 어려운 선택이었다 / 이유: 헌법을 어기고 힘으로 밀어붙였다.'), ['헌법을 어기고 힘으로 밀어붙였다.']);
  assert.deepEqual(P('[근거] 카드에 적힌 교과서 문장이다.'), []);
  assert.deepEqual(P('[선택한 근거]\n- (카드 이름) 이 카드가 가장 힘이 있다고 보았다.'), ['이 카드가 가장 힘이 있다고 보았다.']);
  assert.deepEqual(P('최씨정권의 강화도 천도, 나는 (권력욕)에 가깝다고 본다. 왜냐하면 백성은 육지에 남았기 때문이다.'), ['왜냐하면 백성은 육지에 남았기 때문이다.']);
});
test('짧은 한 줄짜리 글도 고를 수 있다', () => assert.deepEqual(C.pickable(C.parse('재미있었다.')), ['재미있었다.']));
test('빈 글·기호뿐인 글·짧은 글', () => {
  ['', '   ', '...', '!!!', 'ㅋㅋ', '몰라요', null, undefined].forEach(x => assert.equal(C.pickable(C.parse(x)).length, 0));
});
test('HTML이 들어 있어도 글자 그대로', () => {
  assert.equal(joined(C.parse('<img src=x onerror=alert(1)> 라고 적어 보았다.')), '<img src=x onerror=alert(1)> 라고 적어 보았다.');
});
test('글 목록: 같은 활동은 마지막 글, 뺄 활동·자가체크·빈 글은 뺀다, 오래된 순', () => {
  const t = C.titleMap({ 2: { lessons: [{ title: '주제12_십자군 전쟁', activities: [{ id: 'crusades' }] }] } });
  const w = C.writings([
    act('crusades', '처음에는 종교 때문이라고 생각했다.', '2026-09-01T01:00:00Z'),
    act('crusades', '지금은 무역도 중요했다고 생각한다.', '2026-09-03T01:00:00Z'),
    act('crusades', '', '2026-09-05T01:00:00Z'),
    act('12차시_르네상스_토론', '사람을 중심에 둔 생각이 새로웠다.', '2026-08-25T01:00:00Z'),
    act('mongol_war_game', '끝까지 싸워서 나라를 지키기로 했다.', '2026-10-01T01:00:00Z'),
    act('발표_보너스', '발표를 아주 잘해서 점수를 받았다.', '2026-10-01T01:00:00Z'),
    act('수능던전_1', '[L1-01] 정답을 골라서 맞혔습니다.', '2026-10-01T01:00:00Z'),
    act('checks', '스스로 확인해 보았습니다 정말로.', '2026-10-01T01:00:00Z', { selfCheck: true }),
    act(C.RECAP_ID, '[고른 문장 1] 예전에 저장한 것이다.', '2026-12-20T01:00:00Z')
  ], t);
  assert.deepEqual(w.map(x => x.title), ['르네상스 토론', '십자군 전쟁']);
  assert.deepEqual(C.pickable(w[1].lines), ['지금은 무역도 중요했다고 생각한다.']);
});
test('달은 한국 시간으로', () => assert.equal(C.month(Date.parse('2026-08-31T16:00:00Z')), 9));
test('글 수에 따라 순서가 바뀌고 끝은 늘 내 책', () => {
  assert.deepEqual(C.steps(0), ['cover', 'scene', 'changed', 'next', 'title', 'book']);
  assert.deepEqual(C.steps(2), ['cover', 'pick', 'scene', 'changed', 'next', 'title', 'book']);
  assert.deepEqual(C.steps(9), ['cover', 'pick', 'pair', 'next', 'title', 'book']);
});
test('고르기: 다시 누르면 빠지고 4번째는 안 들어간다', () => {
  const w = { id: 'a', title: '가', at: 0 }; let s = C.normState({});
  ['첫 문장입니다 하나', '둘째 문장입니다', '셋째 문장입니다'].forEach(t => { s.picks = C.togglePick(s, w, t).picks; });
  assert.equal(C.togglePick(s, w, '넷째 문장입니다').full, true);
  s.picks = C.togglePick(s, w, '둘째 문장입니다').picks;
  assert.equal(s.picks.length, 2);
});
test('저장한 것을 그대로 되읽고, 깨진 값은 건너뛴다', () => {
  const s = C.normState({ title: '  내 책 ', picks: [{ a: 'a', n: '가', m: 9, t: '기억하고 싶은 문장' }], next: '왜 그랬을까', junk: 1 });
  const p = C.payload(s, '29901', '테스트');
  const got = C.serverSaved([act(C.RECAP_ID, p.reflection, '2026-12-21T00:00:00Z', { recap: p.choicesJson }), act(C.RECAP_ID, '', '2026-12-22T00:00:00Z', { recap: '{깨짐' })]);
  assert.deepEqual(got.state, C.normState(JSON.parse(p.choicesJson).recap));
  assert.ok(!/29901|테스트/.test(p.choicesJson + p.reflection));
});
test('초안과 서버 기록 중 고르기', () => {
  const S = t => C.normState({ title: t, scene: '장면' }), saved = { at: 100, state: S('서버') };
  assert.equal(C.choose(null, null).from, 'new');
  assert.equal(C.choose(saved, null).from, 'server');
  assert.equal(C.choose(saved, { at: 50, base: C.stateKey(saved.state), state: S('초안') }).from, 'draft');   // 기기 시계가 느려도 초안
  assert.equal(C.choose(saved, { at: 50, base: C.stateKey(S('옛')), state: S('초안') }).from, 'server');   // 다른 기기에서 나중에 저장
  assert.equal(C.choose(saved, { at: 200, base: C.stateKey(saved.state), state: C.normState({}) }).from, 'server'); // 빈 초안이 저장본을 덮지 않음
});
test('내 책 한 장: 무엇이든 하나는 실린다', () => {
  const d = C.cardData(C.normState({ changed: '광해군' }), '테스트');
  assert.equal(d.title, '나의 역사책'); assert.equal(d.quotes.length, 1);
});
