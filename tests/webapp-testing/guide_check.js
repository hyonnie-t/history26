/* 역사 수업 공략집 시험(v213): 가짜 학생이 쓰기 → 교사 승인 → 보기까지 진짜 클릭으로 돈다.
 * 서버 응답은 백엔드 레포의 진짜 .gs를 mock_test.js의 메모리 시트에 올려 만든다 — 진짜 시트에는 아무것도 안 쓴다.
 * 쓰기는 11~2월에만 열리므로(GuideData.season) 다른 달에 돌리면 쓰기 시험이 실패한다.
 * 사용: node tests/webapp-testing/guide_check.js <출력 폴더> [history26_backend 폴더]   (playwright가 다른 곳에 있으면 PW_MODULE=<경로>) */
const fs = require('fs'), path = require('path'), http = require('http');
const pw = (() => { for (const c of [process.env.PW_MODULE, 'playwright', 'C:/Users/user/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright', 'C:/Users/alfzl/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright']) { if (!c) continue; try { return require(c); } catch (e) { /* 다음 */ } } throw new Error('playwright 없음 — PW_MODULE로 경로를 알려 주세요'); })();
const ROOT = path.resolve(__dirname, '..', '..'), OUT = process.argv[2], BE = path.resolve(process.argv[3] || path.join(ROOT, '..', 'history26_backend'));
if (!OUT) { console.error('출력 폴더를 적어 주세요'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

/* 진짜 백엔드 코드 + 메모리 시트 */
const src = fs.readFileSync(path.join(BE, 'tools/mock_test.js'), 'utf8').replace(/\r\n/g, '\n');
const cut = src.indexOf('\n', src.indexOf('const POST = b =>'));
const be = new Function('require', '__dirname', 'process', 'console', src.slice(0, cut) + '\nreturn { ctx, sheets, props, cacheStore, GET, POST };')(require, path.join(BE, 'tools'), process, console);
be.props.LOGIN_REQUIRED = 'ON';
const T = 'test-token-xyz';
function student(sid, name) { be.ctx.getOrCreateStudentAuthSheet_().appendRow([sid, name, 'x', '설정', 1, '', '']); be.ctx.saForget_([sid]); return Object.assign({ sid, name }, be.ctx.makeStudentSession_(sid, name, 1)); }
const guideRows = () => (be.sheets['수업공략집'] ? be.sheets['수업공략집'].rows.slice(1) : []);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); };
const SIZES = { w320: [320, 640], phone: [375, 740], tablet: [768, 1024], tabletS: [1024, 768], tabletL: [1180, 820], pc: [1280, 900] };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const net = { mode: 'ok', posts: [], gets: [] };
  async function open(size, who, url) {
    const ctx = await browser.newContext({ viewport: { width: SIZES[size][0], height: SIZES[size][1] }, serviceWorkers: 'block' });
    if (who) await ctx.addInitScript(a => { try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('h26_auth', JSON.stringify(a)); } } catch (e) { /* 무시 */ } }, who);
    await ctx.route('https://script.google.com/**', async rt => {
      const rq = rt.request(), send = o => rt.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: typeof o === 'string' ? o : JSON.stringify(o) });
      if (rq.method() === 'GET') { const p = Object.fromEntries(new URL(rq.url()).searchParams); net.gets.push(p); if (net.mode === 'html') return send('<html>오류</html>'); return send(be.GET(p)); }
      const b = JSON.parse(rq.postData()); net.posts.push(b);
      if (net.mode === 'html') return send('<html>붐빔</html>');
      const r = be.POST(b);
      if (net.mode === 'slow') await new Promise(x => setTimeout(x, 1500));
      if (net.mode === 'savedButHtml') { net.mode = 'ok'; return send('<html>저장은 됐는데 오류 화면</html>'); }
      return send(r);
    });
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(base + '/' + url); await p.waitForTimeout(400);
    return p;
  }
  const url = a => 'guide.html?sid=' + a.sid + '&name=' + encodeURIComponent(a.name);
  const btn = (p, t) => p.getByRole('button', { name: t, exact: true });
  const shot = (p, n, full) => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: !!full });
  const text = p => p.locator('#app').innerText();
  const flat = async (p, n) => {
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll('#app button,#app select,#app a,#app input[type=text],#app textarea')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.height < 44 || b.width < 44); }).map(e => e.textContent.slice(0, 12)),
      tiny: [...document.querySelectorAll('#app *')].filter(e => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.textContent.slice(0, 12)) }));
    ok(r.over <= 0 && !r.small.length && !r.tiny.length, n + ': 가로 넘침 없음·단추 44px·글자 16px 이상 ' + JSON.stringify(r));
  };

  const A = student('30571', '가나다'), B = student('20172', '라마바'), C = student('30171', '앞반이');

  /* 1. 쓰기 — 고르기·빈칸 막기·초안·저장 */
  let p = await open('phone', A, url(A));
  await flat(p, '표지 폰'); await shot(p, '01_표지_폰');
  await btn(p, '공략 쓰기').click(); await p.waitForSelector('.slots');
  await flat(p, '고르기 폰');
  await p.fill('#nick', '나다짱'); await p.locator('.slot').nth(2).click(); await p.locator('.slot').nth(4).click();
  ok(await btn(p, '고른 2칸 쓰러 가기').count() === 1, '두 칸이면 쓰러 갈 수 있음'); await p.locator('.slot').nth(0).click(); ok(await btn(p, '고른 3칸 쓰러 가기').count() === 1, '세 번째 칸도 골라짐(v215)'); await p.locator('.slot').nth(0).click();
  await shot(p, '02_고르기_폰', true);
  await btn(p, '고른 2칸 쓰러 가기').click(); ok(/내 이름/.test(await p.locator('#nickErr').innerText()), '닉네임에 이름이 있으면 막음');
  await p.fill('#nick', '새벽두시'); await btn(p, '고른 2칸 쓰러 가기').click();
  await btn(p, '다음 칸 쓰기').click(); ok(await p.locator('.err:not(:empty)').count() === 5, '빈칸 다섯 곳을 알려 줌');
  await p.selectOption('#stagePick', '임진왜란 일기'); await p.locator('.star-in label').nth(3).click();
  await p.fill('#f-clear', '그 시대 사람이 되어 하루를 일기로 쓰기'); await p.fill('#f-how', '먼저 누구로 쓸지 정하고 자료에서 날짜를 찾아요.'); await p.fill('#f-miss', '기분만 쓰고 사건을 빼먹기 쉬워요.');
  ok(/임진왜란 일기/.test(await p.locator('.show .card').innerText()), '미리 보기에 바로 실림');
  await flat(p, '쓰기 폰'); await shot(p, '03_쓰기_폰', true);
  await p.reload(); await p.waitForSelector('.write');
  ok(await p.inputValue('#f-how') !== '', '새로고침해도 쓰던 글이 남음');
  await btn(p, '다음 칸 쓰기').click();
  await p.fill('#f-mistake', '가나다가 늦게 시작함'); await p.fill('#f-retry', '첫 문장부터 써 두기');
  await btn(p, '공략 내기').click(); ok(/내 이름/.test(await p.locator('#e-mistake').innerText()) && guideRows().length === 0, '글에 이름이 있으면 안 나감');
  await p.fill('#f-mistake', '글쓰기를 마지막 5분에 시작했다가 끝을 못 냈어요.');
  net.mode = 'html'; await btn(p, '공략 내기').click(); await p.waitForSelector('#sendErr:not(:empty)', { timeout: 20000 });
  ok(await p.inputValue('#f-retry') === '첫 문장부터 써 두기' && guideRows().length === 0, '내기가 실패하면 글이 남고 알려 줌');
  net.mode = 'savedButHtml'; await btn(p, '공략 내기').dblclick(); await p.waitForFunction(() => location.hash === '#done', null, { timeout: 20000 });
  ok(guideRows().length === 2, '저장 뒤 오류로 다시 보내도·두 번 눌러도 두 줄');
  ok(await p.evaluate(s => !localStorage.getItem('h26_guide_' + s), A.sid), '낸 뒤 초안을 지움');
  await p.waitForTimeout(500);
  const log = Object.values(be.sheets).flatMap(s => s.rows).filter(r => r.includes('역사수업_공략집'));
  ok(log.length === 1 && !JSON.stringify(log).includes('마지막 5분'), '포털 완료 기록은 한 줄, 글은 안 실림');
  await flat(p, '내 공략 폰'); await shot(p, '04_낸뒤_폰', true);
  ok(!p.errs.length, '콘솔 오류 없음 ' + p.errs.join('|'));

  /* 2. 승인 전 비공개, 로그인 없이 보기 */
  let v = await open('tabletL', null, 'guide.html#book/over');
  ok(/아직 실린 공략이 없어요/.test(await text(v)), '승인 전에는 공개 화면이 비어 있음');
  ok(await v.getByRole('button', { name: '공략 쓰기' }).count() === 0, '로그인 없이는 쓰기 단추가 없음');

  /* 3. 교사 승인 */
  const B2 = be.POST({ action: 'guideSave', studentId: B.sid, studentName: B.name, session: B.token, nick: '지도수집가', items: [{ slot: 'next', data: { msg: '<img src=x onerror=alert(1)> 가나다처럼 하면 돼요' } }, { slot: 'intro', data: { game: '이유를 끝까지 캐묻', who: '«왜?»를 자주 묻는 사람' } }] });
  ok(B2.result === 'success', '두 번째 학생도 냄');
  let t = await open('pc', null, 'index.html');
  await t.evaluate(tok => { TOKEN = tok; TEACHER_NAME = '효니'; setView_('dash'); switchDashTab('guide'); }, T);
  await t.waitForSelector('.gda-card'); await t.waitForTimeout(300);
  ok(await t.locator('.gda-card').count() === 4, '교사 화면에 기다리는 글 4개');
  ok(await t.locator('.gda-warn').count() === 1 && await t.locator('.gda-card img').count() === 0, '친구 이름은 살펴볼 점으로, 태그는 글자로');
  await btn(t, '살펴볼 점 없는 새 글 모두 고르기').click(); ok(await btn(t, '고른 3개 싣기').count() === 1, '살펴볼 점 있는 글은 한꺼번에 안 골라짐');
  ok(await t.evaluate(() => { const b = document.getElementById('gdaApprove').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.bottom <= innerHeight && e && e.id === 'gdaApprove'; }), '스크롤하지 않아도 싣기 단추가 보이고 안 가려짐');
  await shot(t, '05_승인_PC');
  // 읽는 사이 학생이 고친 글
  be.POST({ action: 'guideSave', studentId: B.sid, studentName: B.name, session: B.token, nick: '지도수집가', items: [{ slot: 'intro', data: { game: '새로 고친 말', who: '아무나' } }] });
  await btn(t, '고른 3개 싣기').click(); await t.waitForFunction(() => !GDA.busy && Object.keys(GDA.pick).length === 0 && document.querySelectorAll('.gda-card').length === 2);
  ok(guideRows().filter(r => r[8] === '승인').length === 2, '그사이 고친 글은 안 실리고 다시 뜸');
  const warnCard = t.locator('.gda-card', { has: t.locator('.gda-warn') });
  await warnCard.getByRole('button', { name: '돌려보내기', exact: true }).click(); await t.getByRole('button', { name: '친구 이름이 들어 있어요. 이름을 빼 주세요.' }).click();
  await shot(t, '06_돌려보내기_PC', true);
  await btn(t, '이 말과 함께 돌려보내기').click(); await t.waitForFunction(() => !GDA.busy && document.querySelectorAll('.gda-card').length === 1);
  await t.setViewportSize({ width: 375, height: 740 }); await t.waitForTimeout(200);
  ok(await t.evaluate(() => { const b = document.getElementById('panelGuide').getBoundingClientRect(); return b.right <= innerWidth + 1 && [...document.querySelectorAll('#panelGuide *')].every(e => e.getBoundingClientRect().right <= innerWidth + 1); }), '교사 화면 폰에서 넘침 없음');
  await shot(t, '07_승인_폰');
  await t.evaluate(() => dashClearSession_()); ok(await t.evaluate(() => GDA.data === null && !document.getElementById('gdaBox').textContent), '나가면 학생 글을 비움');
  ok(!t.errs.length, '교사 화면 콘솔 오류 없음 ' + t.errs.join('|'));

  /* 4. 돌려받은 학생 */
  let s = await open('tablet', B, url(B));
  await btn(s, '내 공략 보기').click(); await s.waitForSelector('.mine'); ok(/친구 이름이 들어 있어요/.test(await text(s)) && /조금 고쳐 주세요/.test(await text(s)), '돌려준 이유가 보임');
  await shot(s, '08_돌려받음_태블릿', true); await flat(s, '돌려받음 태블릿');
  await s.getByRole('button', { name: '다음 플레이어에게 고치기' }).click();
  await s.fill('#f-msg', '처음엔 말이 어렵게 들려도 한 달만 지나면 익숙해져요.'); await btn(s, '고친 공략 내기').click(); await s.waitForFunction(() => location.hash === '#done');
  ok(guideRows().filter(r => String(r[2]) === B.sid && r[8] === '대기').length === 2, '고쳐 내면 다시 기다림');
  const adm = be.GET({ mode: 'guideAdmin', token: T }).entries.filter(x => x.state === '대기');
  be.POST({ action: 'guideJudge', token: T, items: adm.map(x => ({ id: x.id, rev: x.rev, state: '승인' })) });
  await btn(s, '공략 더 쓰기').click(); await s.waitForSelector('.slots'); ok(await s.locator('.slot:disabled').count() === 2, '이미 쓴 칸은 못 고름');

  /* 5. 보기 — 다섯 크기, 새는 것 없음 */
  be.cacheStore.guidebook_v1 && delete be.cacheStore.guidebook_v1;
  const raw = JSON.stringify(be.GET({ mode: 'guidebook' }));
  ok(![A, B].some(x => raw.includes(x.sid) || raw.includes(x.name)) && JSON.parse(raw).entries.length === 4, '공개 응답에 이름·학번 없음, 4개');
  for (const z of Object.keys(SIZES)) {
    const w = await open(z, null, 'guide.html#book/stage'); await w.waitForTimeout(500);
    ok(/임진왜란 일기/.test(await text(w)), '보기 ' + z); await flat(w, '보기 ' + z); await shot(w, '09_보기_스테이지_' + z);
    if (z === 'phone') { await btn(w, '2학년 세계사').click(); ok(/이 쪽은 아직 비어 있어요/.test(await text(w)), '학년 거르기'); }
    await w.context().close();
  }
  /* v214 월드맵·펼치기·제목 글꼴 */
  const m = await open('tabletL', null, 'guide.html?preview=1#book');
  ok(await m.locator('.pin').count() === 6 && await m.evaluate(() => [...document.querySelectorAll('.pin')].every(a => { const b = a.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('.pin') === a; })), '월드맵 이름표 여섯 개가 화면 안에서 눌림');
  await m.locator('.pin').nth(2).click(); await m.waitForSelector('.stage-g'); ok(await m.evaluate(() => location.hash) === '#book/stage' && /스테이지 공략/.test(await m.locator('.toc [aria-current]').innerText()), '이름표를 누르면 그 장소로');
  ok(!await m.locator('.more .card').first().isVisible(), '두 번째 공략은 접혀 있음'); await m.locator('.more summary').first().click(); ok(await m.locator('.more .card').first().isVisible(), '누르면 공략 전체가 펼쳐짐');
  ok(await m.locator('.stage-g h3.t').count() === 2, '목록에 있는 스테이지 이름만 제목 글꼴'); await btn(m, '← 지도로').click(); await m.waitForSelector('.world'); await m.context().close();
  const h = await open('tabletL', A, url(A)); await h.waitForTimeout(900);
  ok(await h.evaluate(() => document.documentElement.scrollHeight <= innerHeight), '로그인한 표지가 한 화면에 꼭 맞음(도움 단추 빈칸 없음)');
  await h.keyboard.press('Tab'); ok(await h.evaluate(() => { const e = document.activeElement; return e.matches('.btn.main:focus-visible') && getComputedStyle(e).outlineColor === 'rgb(255, 255, 255)'; }), '어두운 표지에서 초점 테두리가 보임');
  await h.goto(base + '/guide.html?preview=1#book');
  for (const z of [[1536, 650], [1366, 600], [1920, 900]]) { await h.setViewportSize({ width: z[0], height: z[1] }); await h.waitForTimeout(300); ok(await h.evaluate(() => [...document.querySelectorAll('.pin')].every(a => { const b = a.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; })), '납작한 창에서도 이름표 여섯 개 ' + z); }
  await h.context().close();
  net.mode = 'html'; const f = await open('phone', null, 'guide.html#book'); await f.waitForSelector('text=다시 불러오기', { timeout: 15000 }); net.mode = 'ok'; await btn(f, '다시 불러오기').click(); await f.waitForFunction(() => /장소마다 공략을 남겼어요/.test(document.querySelector('.wh').textContent)); await f.locator('.chapters a').first().click(); await f.waitForSelector('.card'); ok(true, '못 불러오면 다시 불러오기로 살아남');

  /* 6. 앞반·미리보기·로그아웃 */
  const c = await open('phone', C, url(C)); ok(await c.getByRole('button', { name: '공략 쓰기' }).count() === 0, '앞반에는 쓰기 단추가 없음');
  const n0 = net.posts.length;
  for (const z of Object.keys(SIZES)) {
    const w = await open(z, null, 'guide.html?preview=1'); await shot(w, '10_미리_표지_' + z); await flat(w, '미리보기 표지 ' + z);
    await btn(w, '공략 쓰기').click(); await w.waitForSelector('.slots'); await flat(w, '미리보기 고르기 ' + z); await shot(w, '11_미리_고르기_' + z, true);
    await w.locator('.slot').nth(1).click(); await w.locator('.slot').nth(2).click(); await btn(w, '고른 2칸 쓰러 가기').click(); await w.waitForSelector('.write'); await flat(w, '미리보기 쓰기 ' + z); await shot(w, '12_미리_쓰기_' + z);
    await btn(w, '다음 칸 쓰기').click(); await w.waitForTimeout(150); await shot(w, '13_미리_쓰기2_' + z, true); await flat(w, '미리보기 쓰기2 ' + z); await btn(w, '공략 내기').click(); await w.waitForFunction(() => location.hash === '#done');
    for (const k of ['intro', 'npc', 'stage', 'item', 'over', 'next']) { await w.goto(base + '/guide.html?preview=1#book/' + k); await w.waitForTimeout(350); await flat(w, '견본 ' + k + ' ' + z); if (z !== 'w320') await shot(w, '14_견본_' + k + '_' + z); }
    ok(!w.errs.length, '미리보기 오류 없음 ' + z + w.errs.join('|')); await w.context().close();
  }
  ok(net.posts.length === n0, '미리보기는 아무것도 안 보냄');
  const d = await open('phone', A, url(A)); await d.evaluate(() => { localStorage.setItem('h26_guide_30571', '{"a":1}'); });
  await d.goto(base + '/index.html'); await d.waitForTimeout(500);
  await d.evaluate(() => { SESSION = { studentId: '30571', name: '가나다', grade: '3' }; document.getElementById('btnLogout').click(); });
  ok(await d.evaluate(() => !localStorage.getItem('h26_guide_30571')), '책 덮기를 누르면 이 기기의 초안을 지움');

  /* 7. 검토에서 나온 것(2026-12-30) */
  const E = student('30672', '사아자'); let e = await open('phone', E, url(E));
  await btn(e, '공략 쓰기').click(); await e.waitForSelector('.slots'); await e.locator('.slot').nth(5).click(); await btn(e, '← 표지').click(); await e.waitForSelector('.cover');
  await btn(e, '쓰던 공략 이어 쓰기').click(); await e.waitForSelector('.slots'); ok(true, '한 칸만 고르면 쓰기가 아니라 고르기로');
  await e.locator('.slot').nth(0).click(); await e.fill('#nick', '3-5'); await btn(e, '고른 2칸 쓰러 가기').click(); await e.waitForSelector('.write');
  await e.fill('#f-msg', '힘내요 후배님'); await btn(e, '다음 칸 쓰기').click(); await e.fill('#f-game', '추리'); await e.fill('#f-who', '누구나 좋아요');
  net.mode = 'slow'; await btn(e, '공략 내기').click(); await e.waitForTimeout(200);
  ok(await e.locator('#app button:enabled').count() === 0, '내는 동안 모든 단추가 잠김'); await e.waitForSelector('.mine', { timeout: 10000 }); net.mode = 'ok';
  ok(guideRows().filter(r => String(r[2]) === E.sid).every(r => r[6] === "'3-5"), '숫자 모양 닉네임도 글자로 저장');
  await btn(e, '공략 더 쓰기').click(); await e.waitForSelector('.slots'); await e.locator('.slot').nth(3).click(); await btn(e, '고른 1칸 쓰러 가기').click(); await e.waitForSelector('.write'); await e.fill('#f-name', '공책 한 권');
  await e.goto(base + '/' + url(E) + '#done'); await e.reload(); await e.waitForSelector('.mine'); await e.getByRole('button', { name: '게임 소개 고치기' }).click(); await e.waitForSelector('.write'); await e.fill('#f-game', '탐험'); await btn(e, '고친 공략 내기').click(); await e.waitForSelector('.mine');
  await btn(e, '공략 더 쓰기').click(); await e.waitForSelector('.slots'); ok(/쓰던 글이 있어요/.test(await text(e)), '쓰던 다른 칸 표시');
  await e.locator('.slot').nth(3).click(); await btn(e, '고른 1칸 쓰러 가기').click(); await e.waitForSelector('.write'); ok(await e.inputValue('#f-name') === '공책 한 권', '다른 글을 고쳐 내도 쓰던 칸이 남음');
  const e2 = await e.context().newPage(); await e2.goto(base + '/index.html'); await e2.evaluate(() => localStorage.removeItem('h26_auth')); await e.waitForTimeout(1200);
  ok(await e.locator('#f-name').count() === 0, '다른 탭에서 로그아웃하면 쓰던 화면이 사라짐'); await e2.close();
  const e3 = await open('phone', E, url(E)); const doneRows = () => Object.values(be.sheets).flatMap(x => x.rows).filter(r => r.includes('역사수업_공략집') && r.map(String).includes(E.sid)).length;
  await e3.waitForTimeout(500); ok(doneRows() === 1, '다른 기기에서 열어도 완료 기록은 한 줄');
  await e3.evaluate(() => { document.querySelector('#app').dataset.old = '1'; window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }).catch(() => {}); await e3.waitForTimeout(800);
  ok(await e3.evaluate(() => !document.querySelector('#app').dataset.old), '뒤로 가기 저장본으로 돌아오면 새로 엶');
  be.POST({ action: 'guideJudge', token: T, items: be.GET({ mode: 'guideAdmin', token: T }).entries.filter(x => x.studentId === E.sid && x.slot === 'next').map(x => ({ id: x.id, rev: x.rev, state: '돌려줌', reason: '조금 더' })) });
  const t2 = await open('pc', null, 'index.html'); await t2.evaluate(tok => { TOKEN = tok; TEACHER_NAME = '효니'; setView_('dash'); GDA.f.state = ''; switchDashTab('guide'); }, T); await t2.waitForSelector('.gda-card');
  await btn(t2, '살펴볼 점 없는 새 글 모두 고르기').click(); ok(await btn(t2, '고른 1개 싣기').count() === 1, '돌려보낸 글은 한꺼번에 안 골라짐');
  net.mode = 'slow'; await btn(t2, '고른 1개 싣기').click(); await t2.evaluate(() => gdaLoad_()); await t2.waitForTimeout(2600); net.mode = 'ok'; ok(await t2.evaluate(() => GDA.busy === false), '싣는 중 새로고침해도 단추가 안 굳음');

  /* 8. 두 칸 이상 고르기(v215, 2026-12-30) */
  const H = student('30873', '차카타'), rowsH = () => guideRows().filter(r => String(r[2]) === H.sid);
  const fillAll = async w => { if (await w.locator('#stagePick').count()) { await w.selectOption('#stagePick', { index: 1 }); await w.locator('.star-in label').nth(2).click(); } for (const x of await w.locator('.write textarea:visible,.write input[type=text]:visible').all()) if (!await x.inputValue()) await x.fill('천천히 읽어 보기'); };
  let g = await open('phone', H, url(H)); await btn(g, '공략 쓰기').click(); await g.waitForSelector('.slots'); await g.fill('#nick', '느린거북');
  await g.locator('.slot').nth(0).click(); await btn(g, '1칸 더 골라 주세요').click(); ok(await g.locator('.slots').count() === 1, '한 칸만으로는 못 넘어감');
  for (const i of [1, 2, 4]) await g.locator('.slot').nth(i).click();
  await flat(g, '네 칸 고르기 폰'); await shot(g, '15_네칸고르기_폰', true); await btn(g, '고른 4칸 쓰러 가기').click(); await g.waitForSelector('.write');
  ok(/고른 칸 4개 중 첫 번째/.test(await text(g)) && await btn(g, '여기까지만 내기').count() === 0, '첫 칸에서는 여기까지만 내기가 없음');
  await fillAll(g); await btn(g, '다음 칸 쓰기').click();
  await btn(g, '여기까지만 내기').click(); ok(await g.locator('.err:not(:empty)').count() > 0 && rowsH().length === 0, '빈칸이 있으면 여기까지만 내기도 안 나감');
  await fillAll(g); await btn(g, '다음 칸 쓰기').click(); ok(/세 번째/.test(await text(g)), '세 번째 칸'); await g.fill('#f-how', '아직 쓰는 중이에요'); await btn(g, '앞 칸으로').click();
  await flat(g, '여기까지만 내기 폰'); await shot(g, '16_여기까지만내기_폰', true);
  net.mode = 'html'; await btn(g, '여기까지만 내기').click(); await g.waitForSelector('#sendErr:not(:empty)', { timeout: 20000 }); net.mode = 'ok'; ok(/4개 중 두 번째/.test(await text(g)) && rowsH().length === 0, '실패해도 고른 네 칸이 그대로');
  await btn(g, '여기까지만 내기').click(); await g.waitForSelector('.mine'); ok(rowsH().length === 2, '두 칸만 냄');
  await g.waitForTimeout(500); const doneH = () => Object.values(be.sheets).flatMap(x => x.rows).filter(r => r.includes('역사수업_공략집') && r.map(String).includes(H.sid)); ok(doneH().length === 1 && JSON.stringify(doneH()).includes('공략 2칸을 남겼어요'), '완료 기록 한 줄');
  await btn(g, '공략 더 쓰기').click(); await g.waitForSelector('.slots'); ok(/쓰던 글이 있어요/.test(await text(g)), '안 낸 칸의 글이 남음');
  for (const i of [2, 3, 4, 5]) await g.locator('.slot').nth(i).click(); await btn(g, '고른 4칸 쓰러 가기').click(); await g.waitForSelector('.write'); ok(await g.inputValue('#f-how') === '아직 쓰는 중이에요', '쓰던 글을 이어 씀');
  for (let i = 0; i < 4; i++) { await fillAll(g); await btn(g, i < 3 ? '다음 칸 쓰기' : '공략 내기').click(); await g.waitForTimeout(100); }
  await g.waitForFunction(() => document.querySelectorAll('.mine').length === 6); ok(rowsH().length === 6 && await btn(g, '공략 더 쓰기').count() === 0 && doneH().length === 1, '여섯 칸을 다 내고 완료 기록은 그대로 한 줄');
  ok(!g.errs.length, '여러 칸 콘솔 오류 없음 ' + g.errs.join('|'));
  const J = student('20374', '하하호'); g = await open('tabletL', J, url(J)); await btn(g, '공략 쓰기').click(); await g.waitForSelector('.slots'); await g.fill('#nick', '여섯칸'); for (let i = 0; i < 6; i++) await g.locator('.slot').nth(i).click(); await shot(g, '17_여섯칸_태블릿', true);
  await btn(g, '고른 6칸 쓰러 가기').click(); for (let i = 0; i < 6; i++) { await g.waitForSelector('.write'); await fillAll(g); if (i === 2) await shot(g, '18_세번째_태블릿', true); await btn(g, i < 5 ? '다음 칸 쓰기' : '공략 내기').click(); await g.waitForTimeout(100); }
  await g.waitForSelector('.mine'); ok(guideRows().filter(r => String(r[2]) === J.sid).length === 6, '처음부터 여섯 칸을 한 번에 냄');

  await browser.close(); server.close();
  console.log(bad ? 'FAIL ' + bad : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
