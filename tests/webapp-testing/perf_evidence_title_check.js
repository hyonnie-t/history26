/* v204(2026-12-01) — 성적관리 «근거 보기»·«점수 조정»이 평가(title)를 가려 쓰는지 점검(Node + Playwright, 가짜 응답, 시트에 안 씀).
 * 사용: node tests/webapp-testing/perf_evidence_title_check.js <출력 폴더>
 * 배경: 2학년은 학생 한 명에 평가가 여럿인데, 예전 화면은 학번만으로 찾아 «근거 보기»가 늘 포트폴리오(글별 근거)만 열고
 *       «점수 조정»은 첫 평가를 바꿨다(12-01 효니 «2-3 근거 파일이 제대로 안 붙고 포트폴리오만 보이는데»).
 * 확인하는 것
 *  1) 현황 표 «점수 칸(학생×평가)», 이상 있음 단추마다 평가 이름
 *  2) 프랑스 혁명 «이상 있음» → 그 평가의 영역 카드(조건 ✓✗) + 확인 완료·메모, 포트폴리오 글은 안 섞임
 *  3) 포트폴리오 «이상 있음» → 글별 근거(그 평가 글만)
 *  4) 확인 완료 → savePerfMemo title=그 평가, 그 평가 행만 ✓
 *  5) 학생별 점수·조정: 평가 고르기, 고른 반·평가 유지, 점수 조정 prompt·POST가 고른 평가
 *  6) «다른 평가도 크게 보기» → 점수 근거 창이 그 영역 카드 강조
 *  7) 반별 한눈에 보기 칩 누르면 그 평가 근거, 안 누름 복사는 이름 한 번씩
 *  8) 3학년(평가 하나)은 평가 이름·평가 고르기 없음(예전 그대로)
 *  9) 폭별 캡처·넘침, 페이지 오류 없음 */
const fs = require('fs'), path = require('path'), http = require('http');
function loadPlaywright() {
  const cands = ['playwright', 'playwright-core', process.env.PW_MODULE || '',
    'C:/Users/user/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright',
    '/opt/node22/lib/node_modules/playwright', '/usr/lib/node_modules/playwright', '/usr/local/lib/node_modules/playwright'].filter(Boolean);
  for (const c of cands) { try { return require(c); } catch (e) { /* 다음 후보 */ } }
  throw new Error('playwright 모듈을 못 찾음. PW_MODULE=<경로>로 알려 주기');
}
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = process.argv[2];
if (!OUT) { console.error('사용: node perf_evidence_title_check.js <출력 폴더>'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const J = o => ({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
const results = [];
const check = (name, ok, extra) => { results.push({ name, ok: !!ok }); console.log((ok ? '[PASS] ' : '[FAIL] ') + name + (extra ? ' — ' + extra : '')); };

const T_FR = '역사B · 생각쑥쑥탐구 ① 프랑스 혁명과 여성', T_NA = '역사A · 역사 탐구 활동 – 국민 국가 건설', T_PF = '역사A · 포트폴리오(패들렛)';
let PERF = [];
function makePerf() {
  PERF = [];
  for (const ban of ['203', '204']) for (let n = 1; n <= 5; n++) {
    const sid = ban + '0' + n;
    /* 포트폴리오를 맨 앞에 둬서 «학번만으로 찾으면 포트폴리오가 걸리는» 옛 버그를 재현 */
    PERF.push({ studentId: sid, name: '가짜' + n, title: T_PF, score: 26, max: 30, response: n === 2 ? '이상 있음' : (n === 3 ? '' : '이상 없음'), answeredScore: 26, checked: false });
    PERF.push({ studentId: sid, name: '가짜' + n, title: T_FR, score: 8, max: 10, response: n === 2 ? '이상 있음' : (n === 3 ? '' : '이상 없음'), answeredScore: 8, checked: false });
    PERF.push({ studentId: sid, name: '가짜' + n, title: T_NA, score: 14, max: 15, response: n === 3 ? '' : '이상 없음', answeredScore: 14, checked: false });
  }
  PERF.push({ studentId: '30101', name: '삼학년', title: '역사 포트폴리오', score: 27, max: 30, response: '이상 있음', answeredScore: 27, checked: false });
}
function detailRows(ban) {
  const out = [];
  for (let n = 1; n <= 5; n++) {
    const sid = ban + '0' + n;
    out.push({ studentId: sid, name: '가짜' + n, title: T_FR, detail: { v: 1, area: 'france', name: '프랑스 혁명', sub: '생각쑥쑥 ①', max: 10, order: 3, score: 8, one: '사건이 하나뿐이라 8점이에요.', els: [{ name: '역사적 탐구력', got: 8, max: 10, conds: [
      { name: '① 시점·기준·점수', ok: true, why: '기준을 밝혔어요.' }, { name: '② 자료 속 사건 2개 이상', ok: false, why: '1791 선언 하나만 들었어요.' }] }] } });
    out.push({ studentId: sid, name: '가짜' + n, title: T_NA, detail: { v: 1, area: 'nation', name: '국민 국가 건설', sub: '역사A 탐구 활동', max: 15, order: 0, score: 14, one: '라이벌과 비교가 없어 1점 빠짐' } });
    out.push({ studentId: sid, name: '가짜' + n, title: T_PF, detail: { v: 1, area: 'portfolio', name: '포트폴리오', sub: '역사A 패들렛', max: 30, order: 2, score: 26, one: '채점한 글 10개', pf: { n: 10, short: 0, top: [{ tag: '십자군', score: 3 }], rest: [], excluded: [] } } });
  }
  return out;
}
/* 글별 근거(수행평가근거 시트)는 포트폴리오에만 있다 */
function evidence(sid) {
  if (sid === '30101') return { rows: [{ name: '삼학년', title: '역사 포트폴리오', order: 1, date: '2026-11-20', score: 3, used: 'O', reason: '삼학년 글 이유', preview: '[고려] 삼학년 글' }], memos: [] };
  return { rows: [1, 2].map(o => ({ name: '가짜', title: T_PF, order: o, date: '2026-11-20', score: o === 1 ? 3 : 2, used: 'O', reason: '포트폴리오 ' + o + '번째 글 이유', preview: '[십자군] 포트폴리오 글 ' + o })),
    memos: MEMOS.filter(m => m.sid === sid) };
}
let MEMOS = [];
const GETS = [], POSTS = [];

(async () => {
  makePerf();
  await new Promise(r => srv.listen(0, r));
  const port = srv.address().port;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  async function routeBackend(route) {
    const req = route.request(), u = req.url();
    if (req.method() === 'GET') {
      GETS.push(u);
      if (u.includes('mode=perfScoreAdmin')) return route.fulfill(J({ result: 'success', rows: JSON.parse(JSON.stringify(PERF)), exams: [], examShow: 'OFF', perfShow: { '2': 'ON', '3': 'ON' } }));
      if (u.includes('mode=perfDetailAdmin')) { const m = u.match(/[?&]ban=(\d+)/); return route.fulfill(J({ result: 'success', bans: ['203', '204'], rows: m ? detailRows(m[1]) : [] })); }
      if (u.includes('mode=perfEvidenceAdmin')) { const m = u.match(/studentId=(\d+)/); return route.fulfill(J(Object.assign({ result: 'success' }, evidence(m[1])))); }
      if (u.includes('mode=perfMissing')) return route.fulfill(J({ result: 'success', rows: [], notes: [], at: '' }));
      if (u.includes('mode=curriculum')) return route.fulfill(J({ result: 'success', grades: {}, lessons: [], gradeInfo: {} }));
      if (u.includes('token=') && !u.includes('mode=')) return route.fulfill(J({ result: 'success', rows: [], teacher: '효니' }));
      return route.fulfill(J({ result: 'success', rows: [], lessons: [] }));
    }
    const body = JSON.parse(req.postData() || '{}');
    POSTS.push(body);
    if (body.action === 'savePerfMemo') {
      MEMOS.push({ sid: body.studentId, title: body.title, order: body.order, memo: body.memo || '', checked: !!body.checked });
      return route.fulfill(J({ result: 'success', order: body.order, memo: body.memo || '', checked: !!body.checked, at: 'now' }));
    }
    if (body.action === 'adjustPerfScore') return route.fulfill(J({ result: 'success', previous: 8 }));
    return route.fulfill(J({ result: 'success' }));
  }
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.route(/script\.google(usercontent)?\.com/, routeBackend);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`http://localhost:${port}/index.html`);
  await page.click('#btnTeacherMode'); await page.fill('#tokenInput', 'fixture-token'); await page.click('#btnGate');
  await page.waitForSelector('#dashView', { state: 'visible', timeout: 15000 });
  await page.evaluate(() => { localStorage.setItem('dash_grades_year', '2'); switchDashTab('grades'); gradesPickYear_('2'); });
  await page.waitForFunction(() => /지금 할 일/.test(document.querySelector('#gradesTodo').textContent), null, { timeout: 15000 });
  await page.evaluate(() => { const f = document.getElementById('perfFold'); if (f) f.open = true; });

  /* 1) 현황 */
  const thead = await page.textContent('#perfAdminBox .perf-stat tr');
  check('현황 표 머리 «점수 칸 · 학생×평가 3개»', /점수 칸/.test(thead) && /학생×평가 3개/.test(thead), thead);
  const asks = await page.$$eval('#perfAdminBox .perf-asklist .perf-askbtn', b => b.map(x => x.textContent));
  check('이상 있음 4건(2반×2평가), 단추마다 평가 이름', asks.length === 4 && asks.some(t => /프랑스 혁명과 여성/.test(t)) && asks.some(t => /포트폴리오/.test(t)), asks.join(' | '));
  await page.screenshot({ path: path.join(OUT, 'status_pc.png'), fullPage: false });

  /* 2) 프랑스 «이상 있음» → 영역 카드 */
  await page.click('#perfAdminBox .perf-askbtn:has-text("20302"):has-text("프랑스")');
  await page.waitForSelector('#perfModal .why-card', { timeout: 8000 });
  const fr = await page.textContent('#perfModalBody');
  check('프랑스 근거: 조건 ✓✗·감점 이유가 보임', /1791 선언 하나만/.test(fr) && /자료 속 사건 2개 이상/.test(fr));
  check('프랑스 근거에 포트폴리오 글이 안 섞임', !/번째 글/.test(fr) && !/포트폴리오 1번째 글 이유/.test(fr));
  check('창 제목에 평가 이름', /프랑스 혁명과 여성/.test(await page.textContent('#perfModalTitle')));
  check('확인 완료·메모 단추 있음', await page.isVisible('#perfCheckBtn') && await page.isVisible('#perfMemo_0 .perf-memo-open'));
  await page.screenshot({ path: path.join(OUT, 'evid_france_pc.png') });

  /* 4) 확인 완료 → 그 평가만 */
  await page.click('#perfCheckBtn');
  await page.waitForFunction(() => /확인 완료/.test(document.getElementById('perfCheckBtn').textContent) && document.getElementById('perfCheckBtn').classList.contains('is-on'));
  const memoPost = POSTS.filter(p => p.action === 'savePerfMemo').pop();
  check('savePerfMemo가 프랑스 평가로 감', memoPost && memoPost.title === T_FR && memoPost.studentId === '20302', JSON.stringify(memoPost));
  const ck = await page.evaluate(t => PERF_ADMIN_ROWS.filter(r => r.studentId === '20302').map(r => r.title + ':' + !!r.checked), T_FR);
  check('✓는 프랑스 행만(포트폴리오 행은 그대로)', ck.includes(T_FR + ':true') && ck.includes(T_PF + ':false'), ck.join(' | '));

  /* 6) 다른 평가도 크게 보기 */
  await page.click('#perfModal button:has-text("다른 평가도 크게 보기")');
  await page.waitForSelector('#pwView .why-card.is-hl', { timeout: 8000 });
  check('점수 근거 창이 20302 프랑스 카드 강조', /2번/.test(await page.textContent('.why-who')) && /프랑스/.test(await page.textContent('#pwView .why-card.is-hl')));
  check('같은 id 두 개 없음(pwA_france)', await page.evaluate(() => document.querySelectorAll('#pwA_france').length === 1));
  await page.keyboard.press('Escape');

  /* 3) 포트폴리오 «이상 있음» → 글별 근거 */
  await page.click('#perfAdminBox .perf-askbtn:has-text("20302"):has-text("포트폴리오")');
  await page.waitForSelector('#perfModal .perf-evid-item', { state: 'attached', timeout: 8000 });
  const pf = await page.textContent('#perfModalBody');
  check('포트폴리오: 글별 근거 2개·글 점수 조정 있음', await page.$$eval('#perfModal .perf-evid-item', x => x.length) === 2 && /점수 조정/.test(pf));
  check('포트폴리오 확인 완료는 아직 안 눌린 상태(프랑스 ✓와 섞이지 않음)', !(await page.$eval('#perfCheckBtn', b => b.classList.contains('is-on'))));
  await page.evaluate(() => perfModalClose_());

  /* 5) 학생별 점수·조정 */
  await page.evaluate(() => { const d = document.getElementById('perfStuFold'); d.open = true; PERF_STU_OPEN = true; });
  check('평가 고르기 있음(전체+3개)', await page.$$eval('#perfTitleSel option', o => o.length) === 4);
  check('평가 전체면 카드 15장(5명×3)·카드마다 평가 이름', await page.$$eval('#perfStudentBox .perf-stu', x => x.length) === 15 && await page.$$eval('#perfStudentBox .perf-stu .perf-ttl', x => x.length) === 15);
  await page.selectOption('#perfBanSel', '204');
  await page.selectOption('#perfTitleSel', T_FR);
  check('2-4·프랑스 고르면 카드 5장, 평가 이름 줄 숨김', await page.$$eval('#perfStudentBox .perf-stu', x => x.length) === 5 && await page.$$eval('#perfStudentBox .perf-stu .perf-ttl', x => x.length) === 0);
  await page.screenshot({ path: path.join(OUT, 'students_pc.png') });
  const prompts = [];
  page.on('dialog', async d => { prompts.push(d.message()); await d.accept(prompts.length === 1 ? '9' : '테스트'); });
  await page.click('#perfStudentBox .perf-stu:nth-child(1) .perf-stu-btn:has-text("점수 조정")');
  await page.waitForFunction(() => /9/.test(document.querySelector('#perfStudentBox .perf-stu:nth-child(1) .perf-stu-score').textContent), null, { timeout: 5000 }).catch(() => {});
  const adj = POSTS.filter(p => p.action === 'adjustPerfScore').pop();
  check('점수 조정 묻는 말에 평가 이름', /프랑스 혁명과 여성/.test(prompts[0] || ''), prompts[0]);
  check('adjustPerfScore가 20401 프랑스로 감', adj && adj.studentId === '20401' && adj.title === T_FR && adj.score === 9, JSON.stringify(adj));
  const after = await page.evaluate(t => PERF_ADMIN_ROWS.filter(r => r.studentId === '20401').map(r => r.title + ':' + r.score), T_FR);
  check('바뀐 건 프랑스 행만(포트폴리오 26 그대로)', after.includes(T_FR + ':9') && after.includes(T_PF + ':26'), after.join(' | '));
  check('다시 그려도 고른 반·평가 유지', await page.$eval('#perfBanSel', s => s.value) === '204' && await page.$eval('#perfTitleSel', s => s.value) === T_FR);
  await page.click('#perfStudentBox .perf-stu:nth-child(2) .perf-stu-btn:has-text("근거 보기")');
  await page.waitForSelector('#perfModal .why-card', { timeout: 8000 });
  check('학생 카드 «근거 보기» → 20402 프랑스 카드', /20402/.test(await page.textContent('#perfModalTitle')) && /1791/.test(await page.textContent('#perfModalBody')));
  await page.evaluate(() => perfModalClose_());

  /* 7) 반별 한눈에 보기·안 누름 */
  await page.evaluate(() => perfOverviewOpen_('203'));
  const chipBtns = await page.$$eval('#perfModal button.perf-ov-chip', x => x.map(b => b.textContent));
  check('한눈에 보기: 이상 있음 칩은 단추·평가 이름', chipBtns.length === 2 && chipBtns.every(t => /가짜2/.test(t)), chipBtns.join(' | '));
  await page.click('#perfModal button.perf-ov-chip:has-text("프랑스")');
  await page.waitForSelector('#perfModal .why-card', { timeout: 8000 });
  check('칩 누르면 그 평가 근거', /1791/.test(await page.textContent('#perfModalBody')));
  await page.evaluate(() => perfNoneOpen_('203'));
  check('안 누름 칩에 평가 이름', await page.$$eval('#perfModal .perf-none-chip .perf-ttl', x => x.length) === 3);
  const copied = await page.evaluate(async () => { let t = ''; navigator.clipboard.writeText = async s => { t = s; }; await perfNoneCopy_('203'); return t; });
  check('안 누름 복사: 이름 한 번씩(1명)', /\(1명\): 가짜3$/m.test(copied), copied);
  /* 검토 지적 1 — «명»은 학생 수, 건수는 따로(창 제목·반 요약·현황 단추가 복사 숫자와 맞음) */
  const noneTitle = await page.textContent('#perfModalTitle'), noneCnt = await page.textContent('#perfModal .perf-none-cnt');
  check('안 누름 창: 1명(3건)·반 요약 1명 · 3건', /1명 \(3건\)/.test(noneTitle) && /1명 · 3건/.test(noneCnt), noneTitle + ' / ' + noneCnt);
  await page.evaluate(() => perfModalClose_());
  check('현황 단추 «안 누른 학생 (2명 · 6건)»', /\(2명 · 6건\)/.test(await page.textContent('#perfAdminBox .perf-askbtn-none')));
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.click('#perfAdminBox .perf-askbtn:has-text("20302"):has-text("프랑스")').catch(async () => { await page.evaluate(() => perfModalClose_()); await page.click('#perfAdminBox .perf-askbtn:has-text("20302"):has-text("프랑스")'); });
  await page.waitForSelector('#perfModal .why-card', { timeout: 8000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'evid_france_768.png') });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.waitForTimeout(300);
  const over = await page.evaluate(() => { const v = document.getElementById('perfModalBody'); return v.scrollWidth - v.clientWidth; });
  check('360px 근거 창 가로 넘침 없음', over <= 1, 'over=' + over);
  await page.screenshot({ path: path.join(OUT, 'evid_france_360.png') });
  await page.evaluate(() => perfModalClose_());
  await page.setViewportSize({ width: 1280, height: 900 });

  /* 8) 3학년(평가 하나) */
  await page.evaluate(() => gradesPickYear_('3'));
  await page.waitForTimeout(300);
  check('3학년: 평가 고르기·평가 이름 없음, 머리 «학생 수»', !(await page.$('#perfTitleSel')) && await page.$$eval('#perfAdminBox .perf-ttl', x => x.length) === 0 && /학생 수/.test(await page.textContent('#perfAdminBox .perf-stat tr')));
  await page.click('#perfAdminBox .perf-askbtn:has-text("30101")');
  await page.waitForSelector('#perfModal .perf-evid-item', { state: 'attached', timeout: 8000 });
  check('3학년 근거 보기 → 예전처럼 글별 근거', /삼학년 글 이유/.test(await page.textContent('#perfModalBody')));
  await page.evaluate(() => perfModalClose_());
  /* 검토 지적 2·3 — 학년 왕복해도 고른 평가 유지, 로그아웃이면 비움 */
  await page.evaluate(() => gradesPickYear_('2'));
  await page.waitForTimeout(300);
  check('2→3→2 학년 왕복 뒤 고른 반·평가 유지', await page.$eval('#perfBanSel', s => s.value) === '204' && await page.$eval('#perfTitleSel', s => s.value) === T_FR);
  await page.evaluate(() => dashClearSession_());
  check('로그아웃 뒤 고른 반·평가 비움', await page.evaluate(() => PERF_STU_BAN === '' && PERF_STU_TITLE === ''));
  check('페이지 오류 없음', !errs.length, errs.join(' | '));
  await browser.close(); srv.close();
  const bad = results.filter(r => !r.ok);
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' 통과');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
