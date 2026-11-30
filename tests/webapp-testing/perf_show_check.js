/* v196(2026-11-30) — 수행평가 점수 학년별 공개 띠·확인 창, 학생 화면 «점수형» 평가 점검(Node + Playwright, 시트에 안 씀).
 * 사용: node tests/webapp-testing/perf_show_check.js <출력 폴더>
 * 확인하는 것
 *  1) 성적관리 2학년: 올라온 점수가 있으면 «🔒 아직 학생에게 안 보여요» 띠 + «학생에게 공개하기» 단추
 *  2) 단추 → 앱 안 확인 창(평가 이름 목록) → «공개하기» → setPerfScoreShow {grade:'2', status:'ON'} 한 번 → 띠가 «보이는 중»
 *  3) 3학년(perfShow에 없음)은 «보이는 중», 점수가 없는 학년이면 띠 숨김, 옛 백엔드(perfShow 없음)도 «보이는 중»
 *  4) 학생 화면 렌더: 점수형(글 수 0)은 «작성한 글» 줄 없음·맨 아래 안내 한 번, 패들렛형은 예전 그대로, 교사 미리보기 띠
 *  5) 네 폭 캡처 + 가로 넘침 없음, 페이지 오류 없음
 * 끝에 [PASS]/[FAIL] 요약, 실패가 있으면 exit 1. */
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
if (!OUT) { console.error('사용: node perf_show_check.js <출력 폴더>'); process.exit(2); }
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

const TITLES = ['역사B · 생각쑥쑥① 프랑스 혁명과 여성', '역사A · 국민 국가 건설'];
const PERF = [];
['201', '202'].forEach(ban => { for (let n = 1; n <= 4; n++) TITLES.forEach(t => PERF.push({ studentId: ban + '0' + n, name: '이학년' + n, title: t, score: 8, max: t.includes('국민') ? 15 : 10, response: '', answeredScore: '', checked: false })); });
PERF.push({ studentId: '30101', name: '삼학년1', title: '역사 포트폴리오', score: 27, max: 30, response: '', answeredScore: '', checked: false });
let SHOW = { '2': 'OFF' }; let LEGACY = false; let ONLY3 = false;
const POSTS = [];

(async () => {
  await new Promise(r => srv.listen(0, r));
  const port = srv.address().port;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  async function routeBackend(route) {
    const req = route.request(), u = req.url();
    if (req.method() === 'GET') {
      if (u.includes('mode=perfScoreAdmin')) {
        const rows = ONLY3 ? PERF.filter(r => r.studentId[0] === '3') : PERF;
        const o = { result: 'success', rows, exams: [], examShow: 'OFF' };
        if (!LEGACY) o.perfShow = SHOW;
        return route.fulfill(J(o));
      }
      if (u.includes('mode=perfMissing')) return route.fulfill(J({ result: 'success', rows: [], notes: [], at: '' }));
      if (u.includes('mode=curriculum')) return route.fulfill(J({ result: 'success', grades: {}, lessons: [], gradeInfo: {} }));
      if (u.includes('token=') && !u.includes('mode=')) return route.fulfill(J({ result: 'success', rows: [], teacher: '효니' }));
      return route.fulfill(J({ result: 'success', rows: [], lessons: [] }));
    }
    let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) { /* 폼 */ }
    if (body.action === 'setPerfScoreShow') {
      POSTS.push(body); SHOW = Object.assign({}, SHOW, { [body.grade]: body.status });
      return route.fulfill(J({ result: 'success', grade: body.grade, status: body.status, perfShow: SHOW }));
    }
    return route.fulfill(J({ result: 'success' }));
  }
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.route(/script\.google(usercontent)?\.com/, routeBackend);
  async function openDash(vp) {
    await page.setViewportSize(vp);
    await page.goto(`http://localhost:${port}/index.html`);
    await page.click('#btnTeacherMode'); await page.fill('#tokenInput', 'fixture-token'); await page.click('#btnGate');
    await page.waitForSelector('#dashView', { state: 'visible', timeout: 15000 });
    await page.evaluate(() => { localStorage.setItem('dash_grades_year', '2'); switchDashTab('grades'); });
    await page.waitForFunction(() => /지금 할 일/.test(document.querySelector('#gradesTodo').textContent), null, { timeout: 15000 });
  }

  /* 1) 2학년 비공개 띠 */
  await openDash({ width: 1280, height: 900 });
  await page.evaluate(() => gradesPickYear_('2'));
  const t1 = await page.textContent('#perfShowCard');
  check('2학년 비공개 띠 보임', await page.isVisible('#perfShowCard') && /아직 학생에게 안 보여요/.test(t1) && /올라온 평가 2개/.test(t1), t1);
  check('단추 «학생에게 공개하기»', await page.isVisible('#perfShowCard button:has-text("학생에게 공개하기")'));
  await page.screenshot({ path: path.join(OUT, 'pshow_off_pc.png'), fullPage: false });

  /* 2) 확인 창 → 공개 */
  await page.click('#perfShowCard button');
  check('앱 안 확인 창 열림·평가 이름', await page.$eval('#perfShowConfirm', d => d.open) && /프랑스 혁명과 여성/.test(await page.textContent('#perfShowConfirmDesc')));
  await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, 'pshow_dialog_pc.png') });
  await page.click('#perfShowConfirm button:has-text("그만두기")');
  check('그만두기 → 창 닫힘·POST 없음', !(await page.$eval('#perfShowConfirm', d => d.open)) && POSTS.length === 0);
  await page.click('#perfShowCard button');
  await page.click('#perfShowConfirmYes');
  await page.waitForFunction(() => /보이는 중/.test(document.querySelector('#perfShowCard').textContent), null, { timeout: 5000 }).catch(() => {});
  check('공개 POST 한 번 {grade:2, status:ON}', POSTS.length === 1 && POSTS[0].grade === '2' && POSTS[0].status === 'ON', JSON.stringify(POSTS));
  check('띠가 «보이는 중»·단추 «학생에게 숨기기»', /학생에게 보이는 중/.test(await page.textContent('#perfShowCard')) && await page.isVisible('#perfShowCard button:has-text("학생에게 숨기기")'));

  /* 3) 3학년·점수 없는 학년·옛 백엔드 */
  await page.evaluate(() => gradesPickYear_('3'));
  check('3학년(perfShow에 없음) «보이는 중»', /3학년 수행평가 점수 — 학생에게 보이는 중/.test(await page.textContent('#perfShowCard')));
  ONLY3 = true; await page.evaluate(() => dashLoadPerfStatus_()); await page.evaluate(() => gradesPickYear_('2'));
  check('점수 없는 학년이면 띠 숨김', !(await page.isVisible('#perfShowCard')));
  ONLY3 = false; LEGACY = true; SHOW = { '2': 'OFF' };
  await page.evaluate(() => dashLoadPerfStatus_());
  check('옛 백엔드(perfShow 없음) → «보이는 중»(예전 동작)', /학생에게 보이는 중/.test(await page.textContent('#perfShowCard')));
  LEGACY = false; await page.evaluate(() => dashLoadPerfStatus_());
  check('↻ 새로고침 → 다시 비공개', /아직 학생에게 안 보여요/.test(await page.textContent('#perfShowCard')));

  /* 5) 폭별 */
  for (const [nm, vp] of [['phone', { width: 360, height: 780 }], ['tablet', { width: 768, height: 1024 }], ['tabletL', { width: 1180, height: 820 }]]) {
    await page.setViewportSize(vp); await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, 'pshow_off_' + nm + '.png') });
    const ow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const card = await page.$eval('#perfShowCard', el => { const r = el.getBoundingClientRect(); return r.right <= innerWidth + 1; });
    check(nm + ': 가로 넘침 없음·띠가 화면 안', ow <= 1 && card, 'overflow ' + ow);
  }

  /* 4) 학생 화면 렌더(함수만 — 포털 화면은 실제 미리보기로 따로 본다) */
  await page.setViewportSize({ width: 390, height: 844 });
  const html = await page.evaluate(() => {
    SESSION = { studentId: '20101', name: '테스트', grade: 2, ban: 1, no: 1 };
    PERF_EXAMS = []; PERF_HIDDEN = true;
    PERF_ITEMS = [
      { title: '역사B · 생각쑥쑥① 프랑스 혁명과 여성', score: 8, max: 10, used: 0, c3: 0, c2: 0, c1: 0, c0: 0, written: 0, note: '', response: '', answeredScore: '' },
      { title: '역사A · 국민 국가 건설', score: 14, max: 15, used: 0, c3: 0, c2: 0, c1: 0, c0: 0, written: 0, note: '', response: '이상 있음', answeredScore: 14 },
      { title: '역사 포트폴리오', score: 27, max: 30, used: 10, c3: 7, c2: 3, c1: 0, c0: 0, written: 12, note: '', response: '', answeredScore: '' },
    ];
    const box = document.getElementById('perfBody'); box.style.display = 'block';
    renderPerfScore_();
    return box.innerHTML;
  });
  const items = html.split('class="perf-item"');
  check('미리보기 띠 «아직 학생에게 안 보여요»', /아직 학생에게 안 보여요/.test(html));
  check('점수형: «작성한 글» 줄 없음', !/작성한 글/.test(items[1]) && !/작성한 글/.test(items[2]));
  check('점수형 이상 있음 → «어디서 감점됐는지는 선생님께»', /어디서 감점됐는지는/.test(items[2]) && !/글별 점수/.test(items[2]));
  check('패들렛형은 예전 그대로(작성한 글 12개·최종 점수 아님)', /작성한 글 12개 중 점수가 높은 10개/.test(items[3]) && /최종 점수가 아니에요/.test(items[3]));
  check('점수형 안내는 맨 아래 한 번', (html.match(/아직 안 보이는 평가는/g) || []).length === 1);
  const html2 = await page.evaluate(() => { PERF_HIDDEN = false; PERF_ITEMS = PERF_ITEMS.slice(2); renderPerfScore_(); return document.getElementById('perfBody').innerHTML; });
  check('3학년처럼 패들렛형만이면 띠·새 안내 없음', !/학생에게 안 보여요/.test(html2) && !/아직 안 보이는 평가는/.test(html2));
  const html3 = await page.evaluate(() => { PERF_ITEMS = [{ title: '역사 포트폴리오', score: 0, max: 30, used: 0, c3: 0, c2: 0, c1: 0, c0: 0, written: 0, note: '', response: '', answeredScore: '' }]; renderPerfScore_(); return document.getElementById('perfBody').innerHTML; });
  check('3학년 글 0개·0점(30점 만점)은 예전처럼 «10개보다 적어서» 안내', /10개보다 적어서/.test(html3) && !/아직 안 보이는 평가는/.test(html3));
  await page.evaluate(() => { SESSION = { studentId: '20101', name: '테스트', grade: 2, ban: 1, no: 1 }; perfDescUpdate_(false); });
  check('2학년 카드 문구 «선생님이 채점한»', /선생님이 채점한 수행평가 점수예요/.test(await page.textContent('#perfDesc')));
  await page.evaluate(() => { SESSION = { studentId: '30101', name: '테스트', grade: 3, ban: 1, no: 1 }; perfDescUpdate_(false); });
  check('3학년 카드 문구는 그대로 «쓴 글로 매긴»', /지금까지 쓴 글로 매긴 점수예요/.test(await page.textContent('#perfDesc')));
  check('학생 화면 금지어 0건(확인 전·미확인·검수)', !/확인 전|미확인|검수/.test(html + html2));
  check('페이지 오류 없음', !errs.length, errs.join(' | '));

  await browser.close(); srv.close();
  const bad = results.filter(r => !r.ok);
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' 통과');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
