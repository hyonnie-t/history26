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
test('글 수에 따라 열 수 있는 화면', () => {
  assert.deepEqual(C.steps(0).slice(0, 3), ['cover', 'scene', 'book']);
  assert.deepEqual(C.steps(2).slice(0, 3), ['cover', 'reel', 'book']);
  assert.ok(C.steps(9).includes('pair') && !C.steps(2).includes('pair') && !C.steps(0).includes('pick'));
});
const W = C.writings([
  act('가', '처음에는 종교 때문에 일어난 전쟁이라고만 생각했다. 농민은 힘들었다.', '2026-08-27T01:00:00Z'),
  act('나', '농민이 낸 세금이 무거웠다. 나는 농민의 편지를 읽고 생각이 바뀌었다. 세금을 낸 사람에게 힘이 없었다. 혁명은 거기서 시작되었다.', '2026-10-02T01:00:00Z'),
  act('다', '혁명이 끝나도 세금은 남았다.', '2026-10-20T01:00:00Z'),
  act('라', '[역할] 농민\n다음에는 혁명보다 사람을 먼저 떠올리고 싶다.', '2026-12-03T01:00:00Z')]);
test('자동 recap: 세기·순서·길이로만 뽑고 문장이 겹치지 않는다', () => {
  const R = C.reel(W);
  assert.deepEqual(R.map(x => x.k), ['count', 'first', 'month', 'long', 'words', 'now', 'type']);
  assert.equal(R[0].n, 4); assert.equal(R[2].m, 10); assert.equal(R[3].w.id, '나');
  const ts = R.filter(x => x.t).map(x => x.t); assert.equal(new Set(ts).size, ts.length);
  assert.deepEqual(R[4].words.map(x => x.t).sort(), ['농민', '세금', '혁명']);
});
test('글이 적으면 글 수를 말하지 않고, 없으면 recap도 없다', () => {
  assert.deepEqual(C.reel(W.slice(0, 2)).map(x => x.k).filter(k => k !== 'words'), ['one', 'one', 'type']);
  assert.deepEqual(C.reel([]), []); assert.deepEqual(C.autoPicks([]), []);
});
test('책에 저절로 실릴 문장: 글마다 하나씩, 쓴 순서, 원문 그대로', () => {
  const p = C.autoPicks(W);
  assert.deepEqual(p.map(x => x.a), ['가', '나', '라']);
  p.forEach(x => assert.ok(C.pickable(W.find(w => w.id === x.a).lines).includes(x.t)));
  assert.equal(C.autoPicks(W.slice(1, 2)).length, 2); // 글이 한 편뿐이면 그 글에서 두 문장
});
test('아주 짧은 글만 있으면 숫자를 내걸지 않고, 같은 달이면 처음과 요즘으로 견주지 않는다', () => {
  const R = C.reel(C.writings(['재미있었다.', '어려웠다 진짜', '좋은 수업.'].map((t, i) => act('글' + i, t, '2026-08-2' + i + 'T01:00:00Z'))));
  assert.deepEqual(R.map(x => x.k), ['first', 'now', 'type']); assert.equal(R[1].before, null);
});
test('자주 나온 낱말에 대명사·동사 꼴은 안 나온다', () => {
  const w = ['기록을 보고 그들이 저희가 반면에 그랬다.', '사진을 보고는 그들의 저희는 반면 그랬다.', '영상을 보고 그들은 저희의 반면에 그랬다.'].map((t, i) => act('글' + i, t, '2026-09-0' + (i + 1) + 'T01:00:00Z'));
  assert.deepEqual(C.words(C.writings(w), 5), []);
});
test('저절로 실린 문장과 직접 고른 문장은 기록에서 구별된다', () => {
  const s = C.normState({ picks: C.autoPicks(W) }); s.picks = C.togglePick(s, { id: s.picks[0].a }, s.picks[0].t).picks; s.picks = C.togglePick(s, W[2], '혁명이 끝나도 세금은 남았다.').picks;
  const p = C.payload(s, '', ''); assert.match(p.choiceSummary, /직접 고른 문장 1개, 저절로 실린 문장 2개/); assert.match(p.reflection, /\[고른 문장 3\] 혁명이/);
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

test('글 유형: 센 개수가 화면 문구와 같고, 글이 없으면 없고, 짧은 글에도 이름이 붙는다', () => {
  const t = C.typeOf(C.writings([act('가', '세금 때문에 화가 났다고 한다. 흉년이 든 까닭도 있었다. 사람들이 모여서 소리를 질렀다.', '2026-09-01T02:00:00Z')]));
  assert.equal(t.k, 'why'); assert.match(t.say, /2개/);
  assert.equal(C.typeOf([]), null);
  const s = C.typeOf(C.writings([act('나', '재미있었다.', '2026-09-01T02:00:00Z')]));
  assert.equal(s.k, 'short'); assert.deepEqual(s.traits, []);
  assert.ok(C.cardData(C.normState({}), '가', [], t).notes.some(n => n.t === t.name));
});
test('글 유형: 유형마다 그 유형이 나오는 글이 있다', () => {
  const of = s => C.typeOf(C.writings([act('가', s, '2026-09-01T02:00:00Z')])).k;
  assert.equal(of('그 뒤에 어떻게 됐는지 궁금하다. 왜 아무도 막지 않았을까?'), 'ask');
  assert.equal(of('나라면 무서워서 도망쳤을 것이다. 남은 사람의 마음이 어땠을지 떠올렸다.'), 'heart');
  assert.equal(of('이 일을 처음 알게 되었다. 예전과 다르게 보는 눈이 새로웠다.'), 'turn');
  assert.equal(of('나라는 커졌다고 배웠다. 하지만 백성은 가난했다. 그런데 왕은 그 사실을 듣지 못했다.'), 'weigh');
  assert.equal(of('나는 이 조약에 반대한다. 나는 끝까지 싸우자는 쪽이다.'), 'voice');
});
test('글 유형: 다른 낱말 속 글자는 세지 않는다', () => {
  const of = s => C.typeOf(C.writings([act('가', s, '2026-09-01T02:00:00Z')])).k;
  ['혁명이 일어나는 과정을 배웠다. 왕권이 끝나는 장면이 기억에 남는다.', '세금을 너무 많이 냈으니까. 왕이 전쟁에 돈을 썼으니까.', '우리나라면 다르게 했을 것이다. 힘이 센 나라면 전쟁을 쉽게 한다.',
    '새로운 땅을 찾았다고 한다. 새로운 작물이 들어왔다고 한다.', '왕이 마음대로 세금을 걷었다. 마음에 드는 신하만 곁에 두었다.'].forEach(s => assert.equal(of(s), 'short', s));
  assert.equal(of('왕이 그렇게 했을 때 나는 반대했을 것이다. 저는 끝까지 싸우자는 쪽입니다.'), 'voice');
});
test('글 유형: 이음말 뒤에 틀린 조사가 붙지 않는다', () => {
  const t = C.typeOf(C.writings([act('가', '하지만 백성은 가난했다고 한다. 하지만 왕은 그것을 듣지 못했다. 하지만 신하는 알고 있었다.', '2026-09-01T02:00:00Z')]));
  assert.ok(t.traits.includes('문장 이을 때 제일 많이 쓴 말은 ‘하지만’ (3번)'), t.traits.join('|'));
});
