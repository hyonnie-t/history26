/* v208(2026-12-06) — 독서 점수 CSV 줄이 백엔드 uploadPerfScores rows 순서와 맞는지 순수 함수만 본다(브라우저·시트 없음).
 * 사용: node tests/webapp-testing/reading_score_csv_check.js
 * 가짜 학생 3명(20199·20198·20197, 시험1~3)만 쓴다. 실제 반·학생 자료를 불러오지 않는다.
 * 백엔드 검사(95_perf_score.gs uploadPerfScoresPost_)를 여기 그대로 옮겨 «거절되지 않는다»도 본다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.resolve(__dirname, '..', '..', 'js', '13-reading.js'), 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(src + '\n;this.out = { H: RDA_SCORE_CSV_HEADER, row: rdaScoreCsvRow_, T: READING_PERF_TITLE };', ctx);
const { H, row, T } = ctx.out;
let fail = 0;
const eq = (name, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fail++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' → ' + JSON.stringify(a) + ' / 기대 ' + JSON.stringify(b))); };
const rec = j => ({ judge: j });
const studs = [
  { sid: '20199', name: '시험1', recs: [rec('인정'), rec('인정'), rec('보류'), rec(''), rec('인정'), rec('인정'), rec('인정'), rec('인정')] }, // 인정 6 → 5회까지만
  { sid: '20198', name: '시험2', recs: [rec('인정'), rec('보류'), rec('')] },
  { sid: '20197', name: '시험3', recs: [] }
];
const rows = studs.map(row);
// 1) 머리줄 앞 10칸 = uploadPerfScores rows 순서(백엔드 주석 [학번,이름,점수,반영글수,3점,2점,1점,0점,작성글수,비고])
eq('머리줄 앞 10칸', Array.from(H).slice(0, 10), ['학번', '이름', '점수', '반영 글 수', '3점 글', '2점 글', '1점 글', '0점 글', '작성 글 수', '비고']);
eq('머리줄 11·12칸', Array.from(H).slice(10, 12), ['평가명', '만점']);
eq('줄 길이 = 머리줄 길이', rows.map(r => r.length), [H.length, H.length, H.length]);
eq('머리줄 13~15칸(교사용, 안 올림)', Array.from(H).slice(12), ['(교사용) 인정 수', '(교사용) 기록 수', '(교사용) 보류 수']);
eq('시험1(인정 6 → 10점, 보류 1)', Array.from(rows[0]), ['20199', '시험1', 10, 0, 0, 0, 0, 0, 0, '', T, 10, 6, 8, 1]);
eq('시험2(인정 1 → 2점)', Array.from(rows[1]), ['20198', '시험2', 2, 0, 0, 0, 0, 0, 0, '', T, 10, 1, 3, 1]);
eq('시험3(기록 0 → 0점)', Array.from(rows[2]), ['20197', '시험3', 0, 0, 0, 0, 0, 0, 0, '', T, 10, 0, 0, 0]);
eq('비고(학생 카드에 보이는 칸)는 늘 빈칸', rows.map(r => r[9]), ['', '', '']);
eq('평가명은 포털에 올린 이름', T, '역사B · 역사 독서 활동');
// 2) 올리는 스크립트가 할 일: 앞 10칸 = rows, 11·12칸 = title·max → 백엔드 검사와 같은 판정으로 거절되지 않음
const title = String(rows[0][10]).trim(), max = Number(rows[0][11]);
const up = rows.map(r => Array.from(r).slice(0, 10));
const bad = up.filter(r => !/^\d{5}$/.test(String(r[0])) || !String(r[1]).trim() || !(Number(r[2]) >= 0 && Number(r[2]) <= max));
eq('백엔드 검사 통과(학번·이름·점수 0~만점)', bad.length, 0);
eq('title·max 줄마다 같음', new Set(rows.map(r => r[10] + '|' + r[11])).size, 1);
eq('title·max 값', [title, max], [T, 10]);
// 3) 학생 화면 perfIsSimple_(04-perf-score.js)이 «점수형»으로 그리는지 — written·used가 0이어야 함
const perfIsSimple_ = it => !(Number(it.written) > 0) && !(Number(it.used) > 0) && Number(it.max) !== 30;
eq('학생 화면 점수형', up.map(r => perfIsSimple_({ used: r[3], written: r[8], max })), [true, true, true]);
console.log(fail ? '실패 ' + fail + '개' : '모두 통과');
process.exit(fail ? 1 : 0);
