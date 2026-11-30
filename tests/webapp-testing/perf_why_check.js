/* v203(2026-11-30) — 교사 대시보드 «📋 점수 근거 보기» 점검(Node + Playwright, 시트에 안 씀, 가짜 학생만).
 * 사용: node tests/webapp-testing/perf_why_check.js <출력 폴더>
 * 확인하는 것
 *  1) 성적관리 맨 위 «📋 점수 근거 보기» → 전체 화면 창, 반 단추(2학년만), 번호 단추 = 그 반 학생 수
 *  2) 한 학생 보기: 영역 카드 수, 만점/감점 색, 조건 ✓✗?, 선생님이 바꾼 점수, 포트폴리오 모자란 개수, «근거 기록 없음 — 원본 확인», 포털 점수와 다르면 경고
 *  3) ◀▶·←→ 키로 이전·다음 학생, 반 바꾸기(반 단위 GET 한 번씩, 다시 누르면 캐시), 반 전체 표 → 칸 누르면 그 학생·그 영역
 *  4) 쓰기 POST 0건, Esc로 닫힘, 로그아웃(dashClearSession_) 뒤 캐시 비움
 *  5) PC 1280·태블릿 1180·768·폰 360 캡처 + 가로 넘침 없음, 페이지 오류 없음 */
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
if (!OUT) { console.error('사용: node perf_why_check.js <출력 폴더>'); process.exit(2); }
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

const T_FR = '역사B · 생각쑥쑥탐구 ① 프랑스 혁명과 여성', T_NA = '역사A · 역사 탐구 활동 – 국민 국가 건설', T_PF = '역사A · 포트폴리오(패들렛)', T_RD = '역사B · 역사 독서 활동';
const PERF = [];
for (const ban of ['201', '202']) for (let n = 1; n <= 5; n++) {
  const sid = ban + '0' + n;
  PERF.push({ studentId: sid, name: '가짜' + n, title: T_FR, score: n === 1 ? 10 : 8, max: 10, response: '', answeredScore: '', checked: false });
  PERF.push({ studentId: sid, name: '가짜' + n, title: T_NA, score: n === 2 ? 13 : 14, max: 15, response: '', answeredScore: '', checked: false });
  if (n !== 5) PERF.push({ studentId: sid, name: '가짜' + n, title: T_RD, score: 10, max: 10, response: '', answeredScore: '', checked: false });
}
PERF.push({ studentId: '30101', name: '삼학년', title: '역사 포트폴리오', score: 27, max: 30, response: '', answeredScore: '', checked: false });
function detailRows(ban) {
  const out = [];
  for (let n = 1; n <= 5; n++) {
    const sid = ban + '0' + n;
    out.push({ studentId: sid, name: '가짜' + n, title: T_FR, detail: n === 1
      ? { v: 1, area: 'france', name: '프랑스 혁명', sub: '생각쑥쑥 ①', max: 10, order: 3, score: 10, one: '조건을 모두 채워 만점이에요.', good: ['자료 속 사건을 두 개 들었어요.'], changed: { from: 8, to: 10, reason: '사건 연결이 있어 10점 조건을 채움' } }
      : { v: 1, area: 'france', name: '프랑스 혁명', sub: '생각쑥쑥 ①', max: 10, order: 3, score: 8, one: '사건이 하나뿐이라 8점이에요.', els: [{ name: '역사적 탐구력', got: 8, max: 10, conds: [
          { name: '① 시점·기준·점수', ok: true, why: '“오늘날” 기준으로 7점을 줬어요.' }, { name: '② 자료 속 사건 2개 이상', ok: false, why: '1791 선언 하나만 들었어요.' }, { name: '③ 근거→점수 연결', ok: null, why: '근거 기록 없음 — 원본 확인' }] }], fb: 'AI 의견 전문' } });
    out.push({ studentId: sid, name: '가짜' + n, title: T_NA, detail: { v: 1, area: 'nation', name: '국민 국가 건설', sub: '역사A 탐구 활동', max: 15, order: 0, score: 14, one: '라이벌과 비교가 없어 1점 빠짐', els: [{ name: '역사 사실 이해', got: 8, max: 8, conds: [{ name: '① 당한 일', ok: true, why: '맞아요' }] }, { name: '역사적 상상력', got: 6, max: 7, conds: [{ name: '① 라이벌과 비교', ok: false, why: '비교 말이 없어요' }] }] } });
    out.push({ studentId: sid, name: '가짜' + n, title: T_PF, detail: { v: 1, area: 'portfolio', name: '포트폴리오', sub: '역사A 패들렛', max: 30, order: 2, score: 26, one: '채점한 글 8개 중 8개를 더해 22점이에요. 글이 2개 모자라요.', pf: { n: 8, short: 2, top: [{ tag: '십자군', score: 3 }, { tag: '종교개혁', score: 2, reason: '근거가 한 줄뿐', text: '교황이 나빴다' }], rest: [], excluded: [{ tag: '첫날 다짐', reason: '채점 제외' }] } } });
  }
  out.push({ studentId: ban + '06', name: '근거만', title: T_FR, detail: { v: 1, area: 'france', name: '프랑스 혁명', sub: '생각쑥쑥 ①', max: 10, order: 3, score: null, status: '미응시·미제출', noEvidence: true, lines: ['근거 기록 없음 — 원본 확인'] } });
  return out;
}
const GETS = [], POSTS = [];
let SLOW = false, EVIL = false;

(async () => {
  await new Promise(r => srv.listen(0, r));
  const port = srv.address().port;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  async function routeBackend(route) {
    const req = route.request(), u = req.url();
    if (req.method() === 'GET') {
      if (u.includes('mode=perfScoreAdmin')) return route.fulfill(J({ result: 'success', rows: PERF, exams: [], examShow: 'OFF', perfShow: { '2': 'OFF' } }));
      if (u.includes('mode=perfDetailAdmin')) {
        GETS.push(u); const m = u.match(/[?&]ban=(\d+)/);
        if (SLOW && m) await new Promise(r => setTimeout(r, 1200)); // 검토 지적 2: 불러오는 중 로그아웃
        const rows = m ? detailRows(m[1]) : [];
        if (EVIL) rows.forEach(r => { r.detail.area = "x');window.__pwn=1;//"; }); // 검토 지적 1: onclick 탈출
        return route.fulfill(J({ result: 'success', bans: ['201', '202', '301'], rows }));
      }
      if (u.includes('mode=perfMissing')) return route.fulfill(J({ result: 'success', rows: [], notes: [], at: '' }));
      if (u.includes('mode=curriculum')) return route.fulfill(J({ result: 'success', grades: {}, lessons: [], gradeInfo: {} }));
      if (u.includes('token=') && !u.includes('mode=')) return route.fulfill(J({ result: 'success', rows: [], teacher: '효니' }));
      return route.fulfill(J({ result: 'success', rows: [], lessons: [] }));
    }
    POSTS.push(req.postData());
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
  const postsBefore = POSTS.length;

  /* 1) 열기 */
  check('성적관리 맨 위 «📋 점수 근거 보기» 단추', await page.isVisible('#panelGrades button:has-text("점수 근거 보기")'));
  await page.click('#panelGrades button:has-text("점수 근거 보기")');
  await page.waitForSelector('#pwView .why-card', { timeout: 8000 });
  check('전체 화면 창 열림', await page.isVisible('#pwView'));
  const bans = await page.$$eval('#pwBans .why-ban', b => b.map(x => x.textContent));
  check('반 단추 = 2학년 반만(2-1·2-2)', bans.join(',') === '2-1,2-2', bans.join(','));
  const nums = await page.$$eval('#pwNav .why-num', b => b.map(x => x.textContent));
  check('번호 단추 = 점수 5명 + 근거만 1명 = 6', nums.length === 6, nums.join(','));
  check('반 근거 GET 한 번(ban=201)', GETS.filter(u => /ban=201/.test(u)).length === 1, GETS.join(' | '));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'why_one_pc.png') });

  /* 2) 한 학생 보기(1번: 프랑스 만점·바꾼 점수) */
  const c1 = await page.$$eval('#pwBody .why-card', c => c.map(x => x.className));
  check('1번 카드 4장(국민 국가·포트폴리오·프랑스·독서) 순서대로', c1.length === 4, c1.join(' / '));
  const body1 = await page.textContent('#pwBody');
  check('만점 카드: 잘한 점·선생님이 바꾼 점수 8→10', /잘한 점/.test(body1) && /8점 → 10점/.test(body1));
  check('포트폴리오: 2개 모자람·2점 글 이유·뺀 글 접힘', /2개 모자라요/.test(body1) && /근거가 한 줄뿐/.test(body1) && /채점에서 뺀 글 1개/.test(body1));
  check('포털 점수(14)와 근거 점수 같으면 경고 없음', !/점수가 바뀌었어요/.test(body1));
  check('독서(근거 없음)는 «근거 기록 없음 — 원본 확인»', /이 평가는 근거가 아직 안 올라왔어요/.test(body1));
  /* 다음 학생 → 2번: 국민 국가 포털 13 vs 근거 14 → 경고, 조건 ✓✗? */
  await page.click('#pwNav .why-step[aria-label="다음 학생"]');
  const body2 = await page.textContent('#pwBody');
  check('▶ 다음 학생 → 2번', /2번/.test(await page.textContent('.why-who')));
  check('포털 점수가 근거와 다르면 경고(14 → 13)', /근거 14점 → 지금 13점/.test(body2));
  check('조건 ✓·✗·? 세 가지 모두 그림', await page.$$eval('#pwBody .why-c-ok', x => x.length) > 0 && await page.$$eval('#pwBody .why-c-no', x => x.length) > 0 && await page.$$eval('#pwBody .why-c-unk', x => x.length) > 0);
  await page.keyboard.press('ArrowRight');
  check('→ 키 → 3번', /3번/.test(await page.textContent('.why-who')));
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  check('← 키 여러 번 → 1번에서 멈춤', /1번/.test(await page.textContent('.why-who')));
  await page.click('#pwNav .why-num:has-text("6")');
  check('근거만 있는 학생: 미응시 표시·근거 없음', /미응시·미제출/.test(await page.textContent('#pwBody')) && /근거 기록 없음 — 원본 확인/.test(await page.textContent('#pwBody')));

  /* 3) 반 바꾸기·표 */
  await page.click('#pwBans .why-ban:has-text("2-2")');
  await page.waitForFunction(() => /20201|1번/.test(document.querySelector('.why-who') ? document.querySelector('.why-who').textContent : ''), null, { timeout: 5000 }).catch(() => {});
  check('2-2로 바꾸면 ban=202 GET 한 번·첫 학생', GETS.filter(u => /ban=202/.test(u)).length === 1 && /20201/.test(await page.textContent('.why-who')));
  await page.click('#pwBans .why-ban:has-text("2-1")');
  check('2-1로 돌아가면 다시 안 부름(캐시)', GETS.filter(u => /ban=201/.test(u)).length === 1);
  await page.click('#pwView .why-mode[data-v="table"]');
  const th = await page.$$eval('#pwBody .why-table thead th', x => x.length);
  const tr = await page.$$eval('#pwBody .why-table tbody tr', x => x.length);
  check('반 전체 표: 학생 6줄 × 영역 4칸(+이름 칸)', tr === 6 && th === 5, tr + '줄 ' + th + '칸');
  await page.screenshot({ path: path.join(OUT, 'why_table_pc.png') });
  await page.click('#pwBody .why-table tbody tr:nth-child(3) td:nth-child(4) button');
  check('표 칸 누르면 그 학생(3번) 한 학생 보기·그 영역 강조', /3번/.test(await page.textContent('.why-who')) && await page.$$eval('#pwBody .why-card.is-hl', x => x.length) === 1);

  /* 4) 쓰기 0건·닫기·로그아웃 */
  check('쓰기 POST 0건', POSTS.length === postsBefore, POSTS.slice(postsBefore).join(' | '));
  await page.keyboard.press('Escape');
  check('Esc로 닫힘', !(await page.isVisible('#pwView')));

  /* 5) 폭별 캡처·넘침 */
  for (const [w, h, name] of [[1180, 820, 'tab_land'], [768, 1024, 'tab_port'], [360, 780, 'phone']]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => perfWhyOpen_('20102'));
    await page.waitForSelector('#pwView .why-card', { timeout: 5000 });
    await page.waitForTimeout(400);
    const over = await page.evaluate(() => { const v = document.getElementById('pwBody'); return v.scrollWidth - v.clientWidth; });
    check(`${w}px 가로 넘침 없음`, over <= 1, 'over=' + over);
    await page.screenshot({ path: path.join(OUT, `why_one_${name}.png`) });
    await page.evaluate(() => pwClose_());
  }
  await page.evaluate(() => dashClearSession_());
  check('로그아웃 뒤 근거 캐시 비움', await page.evaluate(() => Object.keys(PW.cache).length === 0 && !PW.open));
  /* 검토 지적 2 — 불러오는 중 로그아웃하면 늦게 온 응답을 버림 */
  SLOW = true;
  await page.evaluate(() => { perfWhyOpen_(); setTimeout(() => dashClearSession_(), 300); });
  await page.waitForTimeout(2000);
  check('불러오는 중 로그아웃 → 늦은 응답이 캐시에 안 남음', await page.evaluate(() => Object.keys(PW.cache).length === 0 && !PW.open));
  SLOW = false;
  /* 검토 지적 1 — 영역 키에 따옴표를 넣어도 표 칸 클릭이 스크립트를 실행하지 않음 */
  EVIL = true;
  await page.evaluate(() => dashLoadPerfStatus_());
  await page.evaluate(() => perfWhyOpen_('20101')); await page.waitForSelector('#pwView .why-card');
  await page.evaluate(() => pwSetView_('table'));
  await page.click('#pwBody .why-table tbody tr:nth-child(1) td:nth-child(4) button');
  check('영역 키 따옴표 주입 → 실행 안 됨', await page.evaluate(() => window.__pwn === undefined));
  EVIL = false;
  check('페이지 오류 없음', !errs.length, errs.join(' | '));
  await browser.close(); srv.close();
  const bad = results.filter(r => !r.ok);
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' 통과');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
