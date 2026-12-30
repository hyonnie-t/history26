/* 역사 수업 돌아보기 설문(survey.html) 시험(v215). 진짜 클릭으로 처음부터 제출까지. 서버는 설문 폴더의 Code.gs를 메모리 시트에 올려 쓴다(구글로 아무것도 안 보냄).
 * 사용: node tests/webapp-testing/survey_check.js <출력 폴더> <Code.gs가 있는 폴더>   (playwright가 다른 곳에 있으면 PW_MODULE=<경로>) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const pw = (() => { for (const c of [process.env.PW_MODULE, 'playwright', 'C:/Users/user/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright'].filter(Boolean)) { try { return require(c); } catch (e) { /* 다음 */ } } console.error('playwright를 못 찾았어요'); process.exit(1); })();
const ROOT = path.resolve(__dirname, '..', '..'), OUT = process.argv[2], GS = process.argv[3];
if (!OUT || !GS) { console.error('출력 폴더와 Code.gs 폴더를 적어 주세요'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); };
const DEP = 'AKfycb' + 'x'.repeat(40), HOST = 'https://example.github.io/';

function backend() {
  const tabs = { '응답': [], '학기 초 목표': [['학번', '이름', '목표'], ['30801', '시험가', '큰 흐름 알기 <b>굵게</b>']], '1학기 설문': [['학번', '이름', '이해', '흥미', '참여'], ['30801', '시험가', '3', '4', '2']] };
  const mk = d => ({ getLastRow: () => d.length, getMaxRows: () => 1000, appendRow: r => d.push(r), setFrozenRows() {}, insertRowsAfter() {},
    getRange(r, c, n, m) { const cut = () => d.slice(r - 1, r - 1 + n).map(x => x.slice(c - 1, c - 1 + m)), o = { setNumberFormat: () => o, setFontWeight: () => o, setBackground: () => o,
      setValues: v => { v.forEach((x, i) => { d[r - 1 + i] = x; }); return o; }, getDisplayValues: () => cut().map(x => x.map(String)), getValues: cut }; return o; } });
  const c = { SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => tabs[n] ? mk(tabs[n]) : null }), flush() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) } };
  vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(GS, 'Code.gs'), 'utf8'), c);
  return { rows: tabs['응답'], call: b => c.doPost({ postData: { contents: b } }).t };
}

(async () => {
  const browser = await pw.chromium.launch({ channel: 'chrome' });
  async function open(q, size = [360, 740], opt = {}) {
    const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, serviceWorkers: 'block' });
    const be = Object.assign(backend(), { reqs: [], fail: 0, html: false }, opt);
    await ctx.route(HOST + '**', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(ROOT, 'survey.html')) }));
    await ctx.route('https://script.google.com/**', async r => {
      const rq = r.request(); be.reqs.push({ url: rq.url(), method: rq.method(), type: rq.resourceType(), head: await rq.allHeaders(), body: rq.postData() });
      if (/"past"/.test(rq.postData() || '')) { if (be.pastFail > 0) { be.pastFail--; return r.abort(); } if (be.pastSlow) await new Promise(z => setTimeout(z, be.pastSlow)); }
      const isSubmit = /"submit"/.test(rq.postData() || '');
      if (isSubmit && be.fail > 0) { be.fail--; if (be.saveThenFail) be.call(rq.postData()); return r.abort(); }
      if (be.html) return r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html>붐빔</html>' });
      r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: be.call(rq.postData()) });
    });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(HOST + 'survey.html' + q);
    return { p, be, ctx };
  }
  const next = p => p.locator('[data-go=next]').click();
  const num = (p, k, v) => p.locator(`label.num:has(input[name=${k}][value="${v}"])`).click();
  async function fill(p, id, name, shot) {
    const s = async n => { if (shot) await p.screenshot({ path: path.join(OUT, shot + '_' + n + '.png'), fullPage: true });
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) ok(false, shot + ' ' + n + ' 가로 넘침 ' + over); };
    await s('0'); await next(p); await p.fill('#sid', id); await p.fill('#nm', name); await s('1'); await next(p);
    await num(p, 'understand', 4); await num(p, 'interest', 5); await num(p, 'join', 3); await next(p);
    await p.locator('label.opt:has(input[name=good])').first().click(); await p.locator('label.opt:has(input[name=bad])').last().click(); await num(p, 'device', 4); await next(p);
    await p.waitForTimeout(400); await s('4');
    if (await p.locator('#goal').count()) await p.fill('#goal', '직접 쓴 목표');
    await num(p, 'near', 4); await next(p);
    await p.locator('label.chip').first().click(); await p.fill('#why', '=재미있어서'); await next(p);
    await p.fill('#last', '고맙습니다'); await s('6');
  }

  { const { p, be } = await open('?s=' + DEP, [360, 740]);
    ok(await p.locator('#preview').isHidden(), '미리보기 띠 없음');
    await fill(p, '30801', '시험가', '폰');
    ok(be.reqs.length === 1, '지난 기록은 한 번만 부름');
    await next(p); await p.getByText('제출 완료').waitFor();
    ok(be.rows.length === 2 && be.rows[1][1] === '30801' && be.rows[1][12] === "'=재미있어서", '한 줄 저장, 수식 막음');
    ok(be.rows[1][9] === '큰 흐름 알기 <b>굵게</b>', '8월 목표 글을 불러와 그대로 저장');
    ok(be.reqs.every(r => r.type === 'fetch' && r.method === 'POST' && !r.head.cookie && r.url.endsWith('/' + DEP + '/exec')), '구글 페이지로 넘어가지 않고 쿠키 없이 fetch로만 보냄');
    await p.locator('[data-go=edit]').click(); await num(p, 'understand', 2);
    for (let i = 0; i < 5; i++) await next(p);
    await p.getByText('제출 완료').waitFor(); ok(be.rows.length === 2 && be.rows[1][3] === 2, '고쳐서 다시 내기 → 같은 줄');
    ok(!p.errs.length, '화면 오류 없음 ' + p.errs); }
  { const { p, be } = await open('?s=' + DEP, [768, 1024]);
    await fill(p, '30802', '시험나', '태블릿'); // 목표 글이 없는 학생
    for (let i = 0; i < 2; i++) await p.locator('[data-go=back]').click();
    ok(/^https:\/\/padlet\.com\//.test(await p.locator('a.padlet').getAttribute('href')), '목표 글이 없으면 반 패들렛 단추');
    ok(await p.inputValue('#goal') === '직접 쓴 목표', '뒤로 가도 쓴 글 남음');
    await next(p); await next(p);
    be.fail = 1; be.saveThenFail = true; await next(p); await p.getByText('제출 완료').waitFor();
    ok(be.rows.length === 2, '저장 뒤 답을 못 받고 다시 보내도 한 줄'); }
  { const { p, be } = await open('?s=' + DEP, [1280, 900]);
    await fill(p, '20201', '시험다', 'PC'); be.fail = 2; await next(p);
    await p.locator('#err', { hasText: '전송이 안 됐어요' }).waitFor({ timeout: 8000 });
    ok(await p.inputValue('#last') === '고맙습니다', '두 번 다 실패하면 안내, 쓴 글 남음');
    be.html = true; await next(p); await p.waitForTimeout(2500); ok(await p.locator('#err', { hasText: '전송이 안 됐어요' }).count() === 1, '구글이 오류 화면을 줘도 안내');
    be.html = false; await p.reload(); ok(await p.evaluate(() => JSON.parse(sessionStorage.getItem('history-survey-2026-2')).why) === '=재미있어서', '새로고침해도 답 남음');
  }
  const toGoal = async (p, id, gap) => { await next(p); await p.fill('#sid', id); await p.fill('#nm', '시험나'); await next(p); await p.waitForTimeout(gap); await num(p, 'understand', 4); await num(p, 'interest', 5); await num(p, 'join', 3); await next(p); await p.locator('label.opt:has(input[name=good])').first().click(); await p.locator('label.opt:has(input[name=bad])').last().click(); await num(p, 'device', 4); await next(p); };
  { const { p } = await open('?s=' + DEP, [360, 740], { pastFail: 2 }); await toGoal(p, '30802', 2500); await p.locator('a.padlet').waitFor({ timeout: 5000 }); ok(true, '지난 기록을 못 불러왔으면 4단계에서 다시 불러 패들렛 단추가 보임'); }
  { const { p } = await open('?s=' + DEP, [360, 740], { pastSlow: 4000 }); await toGoal(p, '30802', 0); await p.locator('#goal').click(); await p.keyboard.type('쓰는 중'); await p.waitForTimeout(4500); await p.keyboard.type('이다'); ok(await p.inputValue('#goal') === '쓰는 중이다', '늦게 온 응답이 입력을 끊지 않음'); }
  { const { p, be } = await open(''); ok(await p.getByText('포털에서 다시 열어 주세요').isVisible() && !(await p.locator('[data-go]').count()), '주소가 잘리면 시작을 막음'); ok(!be.reqs.length, '아무것도 안 보냄'); }
  { const { p } = await open('?s=https://evil.example/x'); ok(await p.getByText('포털에서 다시 열어 주세요').isVisible(), '배포 ID 꼴이 아니면 막음'); }
  { const { p, be } = await open('?preview=1'); ok(await p.locator('#preview').isVisible(), '미리보기 띠'); await fill(p, '30801', '시험가'); await next(p); await p.getByText('미리보기 끝').waitFor(); ok(!be.reqs.length, '미리보기는 안 보냄'); }
  { const b = backend(), r = x => JSON.parse(b.call(x));
    ok(!r('{"action":"makeReadingFile"}').ok && !r('깨진 글').ok && !r('{"action":"submit"}').ok && b.rows.length === 0, '정한 두 가지 말고는 거절');
    ok(r('{"action":"past","studentId":"30801","name":"다른이름"}').past.goal === '', '이름이 다르면 지난 글을 안 줌'); }
  await browser.close(); console.log(bad ? '실패 ' + bad : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
