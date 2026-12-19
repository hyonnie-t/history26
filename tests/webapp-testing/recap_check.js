/* 나의 역사책 연말정산 화면 시험(v209). 진짜 클릭으로 처음부터 끝까지. 백엔드는 전부 가짜라 시트에 아무것도 안 쓴다. 글은 js/recap-sample.js의 지어낸 글.
 * 사용: node tests/webapp-testing/recap_check.js <출력 폴더>   (playwright가 다른 곳에 있으면 PW_MODULE=<경로>) */
const fs = require('fs'), path = require('path'), http = require('http');
const pw = (() => { for (const c of [process.env.PW_MODULE, 'playwright', 'C:/Users/user/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright', 'C:/Users/alfzl/AppData/Local/npm-cache/_npx/daf98f25e57265ec/node_modules/playwright'].filter(Boolean)) { try { return require(c); } catch (e) { /* 다음 */ } } throw new Error('playwright 모듈을 못 찾음. PW_MODULE=<경로>'); })();
const ROOT = path.resolve(__dirname, '..', '..'), OUT = process.argv[2];
if (!OUT) { console.error('출력 폴더를 적어 주세요'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const C = require(path.join(ROOT, 'js/recap-core.js'));
global.window = {}; require(path.join(ROOT, 'js/recap-sample.js')); const sample = global.window.recapSample;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const SID = '29901', NAME = '테스트', PAD = 'https://padlet.com/example/board';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); };
const W = { phone: [360, 740], tablet: [768, 1024], tabletL: [1180, 820], pc: [1280, 900] };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await pw.chromium.launch({ channel: 'chrome' });
  /* 가짜 백엔드 하나 = 학생 한 명 */
  async function open(width, acts, opt = {}) {
    const ctx = opt.ctx || await browser.newContext({ viewport: { width: W[width][0], height: W[width][1] }, acceptDownloads: true, serviceWorkers: 'block' });
    const be = opt.be || { acts: acts.slice(), posts: [], gets: [], mode: 'ok', getFail: 0, seen: {} };
    if (!opt.ctx) {
      await ctx.addInitScript(a => { try { if (!localStorage.getItem('h26_auth') && !localStorage.getItem('noauth')) localStorage.setItem('h26_auth', JSON.stringify(a)); } catch (e) { /* 무시 */ } }, opt.noAuth ? null : { token: 't', exp: Date.now() + 9e7, sid: SID, name: NAME });
      await ctx.route('https://script.google.com/**', async rt => {
        const rq = rt.request(), send = o => rt.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: typeof o === 'string' ? o : JSON.stringify(o) });
        if (rq.method() === 'GET') {
          be.gets.push(rq.url());
          const u = new URL(rq.url()), m = u.searchParams.get('mode');
          if (m === 'student') return be.getFail-- > 0 ? send('<html>오류</html>') : send({ result: 'success', activities: be.acts });
          if (m === 'curriculum') return be.noCur ? rt.abort() : send({ result: 'success', grades: {} });
          return send({ result: 'success' });
        }
        const b = JSON.parse(rq.postData()); be.posts.push(b);
        if (b.action) return send({ result: 'success' });
        if (be.mode === 'html') return send('<html>붐빔</html>');
        if (be.mode === 'locked') return send({ result: 'error', message: '지금은 열려 있지 않은 활동이에요.' });
        if (be.mode === 'slow') await new Promise(r => setTimeout(r, 700));
        if (!be.seen[b.clientId]) { be.seen[b.clientId] = 1; be.acts.push({ activityId: b.gameName, reflection: b.reflection, timestamp: new Date().toISOString(), recap: b.choicesJson }); }
        if (be.mode === 'savedButHtml') { be.mode = 'ok'; return send('<html>저장은 됐는데 오류 화면</html>'); }
        return send({ result: 'success' });
      });
    }
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(base + '/recap.html' + (opt.query || '?sid=' + SID + '&name=' + encodeURIComponent(NAME) + '&padlet=' + encodeURIComponent(PAD)));
    return { p, be, ctx };
  }
  const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: false });
  const btn = (p, t) => p.getByRole('button', { name: t, exact: true });
  const flat = async (p, n) => {
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,select,input[type=text],textarea')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height < 44; }).map(e => e.textContent.slice(0, 20)) }));
    ok(r.over <= 0 && !r.small.length, n + ': 가로 넘침 없음·단추 44px 이상 ' + (r.small.join('|') || '')); };
  const cardReady = p => p.waitForSelector('img.card-img', { timeout: 15000 });
  async function pickOne(p, i, nth = 0) { if (!(await p.locator('#list button').nth(i).isVisible())) await btn(p, '글 목록').click(); await p.locator('#list button').nth(i).click(); await p.locator('.read .sent').nth(nth).click(); }

  for (const w of Object.keys(W)) {
    const { p, be, ctx } = await open(w, sample('many'));
    await p.waitForSelector('.book'); await p.evaluate(() => document.fonts.ready); await shot(p, w + '_1표지'); await flat(p, w + ' 표지');
    await btn(p, '책 펼치기').click(); await p.waitForSelector('#list button'); await shot(p, w + '_2고르기'); await flat(p, w + ' 고르기');
    await pickOne(p, 0); await pickOne(p, 4, 1); await p.waitForTimeout(350); await shot(p, w + '_3형광펜'); await flat(p, w + ' 읽기');
    await pickOne(p, 5, 2);
    await p.locator('.read .sent').nth(0).click();
    ok(await p.locator('.sent[aria-checked="true"]').count() === 1 && /3 \/ 3/.test(await p.locator('.tray-n').textContent()), w + ': 네 번째 문장은 안 들어가고 안내가 뜬다');
    await btn(p, '다 골랐어요').click(); await p.waitForSelector('#pair0'); await shot(p, w + '_4나란히'); await flat(p, w + ' 나란히');
    await p.fill('#f', '처음 글은 짧았는데 나중 글에는 사람이 나온다.'); await btn(p, '다음').click();
    await p.fill('#f', '평범한 사람들은 전쟁이 끝난 걸 어떻게 알았을까?'); await shot(p, w + '_5묻기'); await flat(p, w + ' 묻기'); await btn(p, '다음').click();
    await p.fill('#f', '사람이 보이는 역사'); await btn(p, '내 책 완성하기').click();
    await cardReady(p); await p.waitForSelector('.state.ok'); await p.waitForTimeout(350); await shot(p, w + '_6내책'); await flat(p, w + ' 내 책');
    ok(be.posts.length === 1 && be.posts[0].gameName === C.RECAP_ID && be.posts[0].session === 't', w + ': 저장 한 번, 세션이 붙음');
    ok(!p.errs.length, w + ': 콘솔 오류 없음 ' + p.errs.join(' | '));
    if (w === 'phone') {
      const [d] = await Promise.all([p.waitForEvent('download'), btn(p, '그림으로 저장').click()]);
      await d.saveAs(path.join(OUT, '그림_많음.png')); ok(d.suggestedFilename() === '나의_역사책_연말정산.png', '그림 파일 이름에 학번·이름 없음');
      ok(await p.evaluate(() => !Object.keys(localStorage).some(k => k.indexOf('h26_recap_') === 0)), '저장에 성공하면 초안은 지워진다');
      const r = await open(w, null, { ctx, be }); await btn(r.p, '내 책 한 장 바로 보기').click(); await cardReady(r.p);
      ok(/사람이 보이는 역사/.test(await r.p.getAttribute('#card', 'alt')), '다시 들어오면 저장한 책이 그대로');
      await btn(r.p, '고쳐서 다시 만들기').click(); await r.p.waitForSelector('#list button'); ok(/3 \/ 3/.test(await r.p.locator('.tray-n').textContent()), '고른 문장이 그대로');
      await btn(r.p, '보기').click(); await r.p.locator('.picked button').first().click(); ok(/2 \/ 3/.test(await r.p.locator('.tray-n').textContent()), '고른 문장 빼기'); await shot(r.p, 'phone_7고른문장');
      const r2 = await open(w, null, { ctx, be }); await btn(r2.p, '이어서 하기').click(); await r2.p.waitForSelector('.tray-n'); ok(/2 \/ 3/.test(await r2.p.locator('.tray-n').textContent()), '저장 전에 닫아도 고치던 것이 남는다');
      ok(be.posts.length === 1, '다시 들어오기만 해서는 저장하지 않는다');
    }
    await ctx.close();
  }

  for (const [k, n] of [['0', 0], ['1', 1]]) for (const w of ['phone', 'tabletL']) {
    const { p, be, ctx } = await open(w, sample(k)); await p.waitForSelector('.book');
    ok(!/0편|1편|적|없/.test(await p.locator('.book').innerText()), k + '편 ' + w + ': 표지에 글이 적다는 말이 없다');
    await btn(p, '책 펼치기').click();
    if (n) { await p.waitForSelector('.sent, #list button'); await pickOne(p, 0); await btn(p, '다 골랐어요').click(); }
    await p.waitForSelector('#f'); await shot(p, k + '편_' + w + '_묻기');
    if (!n) { // 전부 건너뛰면 막고 한 줄을 부탁한다
      for (let i = 0; i < 2; i++) await btn(p, '건너뛰기').click();
      await btn(p, '앞 질문으로 가기').click(); ok(await p.locator('h2').innerText().then(t => /오래 남은 장면/.test(t)) && !be.posts.length, '0편 ' + w + ': 다 비우면 마지막 질문에서 첫 질문으로 안내');
    }
    await p.fill('#f', '참호에서 크리스마스에 같이 노래를 불렀다는 이야기'); await btn(p, '다음').click(); await btn(p, '건너뛰기').click(); await btn(p, '건너뛰기').click();
    await btn(p, '내 책 완성하기').click(); await cardReady(p); await p.waitForSelector('.state.ok'); await p.waitForTimeout(350); await shot(p, k + '편_' + w + '_내책'); await flat(p, k + '편 ' + w);
    ok(!p.errs.length, k + '편 ' + w + ': 콘솔 오류 없음'); await ctx.close();
  }

  { // 아주 긴 글 + 모든 칸을 끝까지
    const { p, ctx } = await open('phone', sample('long')); await btn(p, '책 펼치기').click(); await p.waitForSelector('#list button');
    const last = await p.locator('#list button').count() - 1; await p.locator('#list button').nth(last).click();
    const s = p.locator('.read .sent'); const c = await s.count(); for (const i of [c - 1, c - 2, c - 3]) await s.nth(i).click(); await shot(p, '긴글_phone'); await flat(p, '긴 글');
    await btn(p, '다 골랐어요').click(); await p.fill('#f', '가'.repeat(200)); ok((await p.inputValue('#f')).length === 160, '긴 답은 160자에서 멈춘다'); await btn(p, '다음').click();
    await p.fill('#f', '나 '.repeat(60)); await btn(p, '다음').click(); await p.fill('#f', '다'.repeat(24)); await btn(p, '내 책 완성하기').click(); await cardReady(p);
    const [d] = await Promise.all([p.waitForEvent('download'), btn(p, '그림으로 저장').click()]); await d.saveAs(path.join(OUT, '그림_긴글.png')); ok(!p.errs.length, '긴 글: 콘솔 오류 없음'); await ctx.close();
  }

  const toBook = async p => { await btn(p, '책 펼치기').click(); await p.waitForSelector('#f'); await p.fill('#f', '오래 남은 장면 한 줄'); await btn(p, '다음').click(); await btn(p, '건너뛰기').click(); await btn(p, '건너뛰기').click(); };
  { // 저장 실패 → 다시 저장
    const { p, be, ctx } = await open('phone', []); be.mode = 'html'; await toBook(p); await btn(p, '내 책 완성하기').click(); await p.waitForSelector('.state.bad', { timeout: 20000 }); await cardReady(p); await shot(p, '저장실패_phone');
    ok(be.posts.length === 3 && new Set(be.posts.map(x => x.clientId)).size === 1, '저장 실패: 세 번 보내고 같은 clientId');
    const r = await open('phone', null, { ctx, be }); await btn(r.p, '이어서 하기').click(); ok(await r.p.inputValue('#f') === '오래 남은 장면 한 줄', '저장에 실패하고 닫아도 글이 남는다'); await r.p.close();
    be.mode = 'ok'; await btn(p, '다시 저장하기').click(); await p.waitForSelector('.state.ok'); ok(be.posts[3].clientId === be.posts[0].clientId && be.acts.length === 1, '다시 저장하면 한 행만 남는다'); await ctx.close();
  }
  { // 저장은 됐는데 답이 깨진 경우, 잠긴 활동
    const { p, be, ctx } = await open('phone', []); be.mode = 'savedButHtml'; await toBook(p); await btn(p, '내 책 완성하기').click(); await p.waitForSelector('.state.ok', { timeout: 20000 }); ok(be.posts.length === 2 && be.acts.length === 1, '답이 깨져도 두 번 저장되지 않는다'); await ctx.close();
    const l = await open('phone', []); l.be.mode = 'locked'; await toBook(l.p); await btn(l.p, '내 책 완성하기').click(); await l.p.waitForSelector('.state.bad'); ok(/열려 있지 않은/.test(await l.p.locator('#state').innerText()) && l.be.posts.length === 1, '서버가 거절하면 그 문구를 보이고 되풀이하지 않는다'); await l.ctx.close();
  }
  { // 저장하는 사이 고쳐서 다시 완성, 두 탭, 빈 책 주소
    const { p, be, ctx } = await open('phone', []); be.mode = 'slow'; await toBook(p); await btn(p, '내 책 완성하기').click(); await p.goBack(); await p.fill('#f', '고친 제목'); await btn(p, '내 책 완성하기').click();
    await p.waitForFunction(() => document.querySelector('.state.ok')); await p.waitForTimeout(300); ok(be.posts.length === 2 && /고친 제목/.test(be.posts[1].reflection) && await p.locator('.state.ok').count() === 1, '저장하는 사이 고쳐서 완성하면 고친 것도 저장');
    be.mode = 'ok'; const t = await open('phone', null, { ctx, be }); await btn(t.p, '이어서 하기').click(); await t.p.waitForSelector('#f');
    await btn(p, '고쳐서 다시 만들기').click(); await p.fill('#f', '가 탭에서 고친 장면');
    await t.p.evaluate(() => history.pushState({ step: 'title' }, '')); await t.p.goBack(); await t.p.goForward(); await t.p.fill('#f', '나 탭 제목'); await p.fill('#f', '가 탭에서 고친 장면!'); await btn(t.p, '내 책 완성하기').click(); await t.p.waitForSelector('.state.ok');
    ok(/가 탭에서 고친 장면/.test(await t.p.evaluate(() => JSON.stringify(localStorage))), '두 탭: 안 저장한 글이 남아 있다');
    await ctx.close();
  }
  { // 두 번 누르기
    const { p, be, ctx } = await open('phone', []); be.mode = 'slow'; await toBook(p);
    await btn(p, '내 책 완성하기').dblclick(); await p.waitForSelector('.state.ok'); await btn(p, '고쳐서 다시 만들기').click(); await p.goBack(); await cardReady(p); ok(be.posts.length === 1, '두 번 눌러도, 뒤로 돌아와도 저장은 한 번'); await ctx.close();
    const b = await open('phone', sample('many')); await btn(b.p, '책 펼치기').dblclick(); await b.p.waitForSelector('#list button'); await b.p.waitForTimeout(600); await b.p.goBack(); ok(await b.p.locator('.book').isVisible(), '표지를 두 번 눌러도 한 쪽만 넘어간다'); await b.ctx.close();
  }
  { // 불러오기 실패 → 다시, 커리큘럼 실패, 로그인 없음, 남의 학번, 미리보기
    const { p, be, ctx } = await open('phone', sample('many'), {}); be.getFail = 2; be.noCur = true; await p.reload(); await btn(p, '다시 불러오기').click({ timeout: 10000 }); await p.waitForSelector('.book'); ok(true, '불러오기 실패 뒤 다시 불러오기(활동 제목을 못 받아도 열림)'); await ctx.close();
    const n = await open('phone', [], { noAuth: true }); ok(await n.p.locator('#h26Form').isVisible() && !n.be.gets.some(u => /mode=student&/.test(u)), '로그인 안 했으면 로그인 창만, 글은 안 부른다'); await n.ctx.close();
    const o = await open('phone', [], { query: '?sid=29902&name=x' }); ok(await o.p.locator('#h26Form').isVisible() && !o.be.gets.some(u => /mode=student&/.test(u)), '다른 학번 주소로 열면 글을 안 부른다'); await o.ctx.close();
    const x = await open('phone', [], { query: '?sid=' + SID + '&name=x&preview=1' }); await btn(x.p, '책 펼치기').click(); await x.p.waitForSelector('#list button'); await pickOne(x.p, 0); await btn(x.p, '다 골랐어요').click(); await btn(x.p, '건너뛰기').click(); await btn(x.p, '건너뛰기').click(); await btn(x.p, '내 책 완성하기').click(); await cardReady(x.p);
    ok(!x.be.gets.length && !x.be.posts.length && await x.p.evaluate(() => !Object.keys(localStorage).some(k => k.indexOf('h26_recap_') === 0)), '미리보기는 조회도 저장도 하지 않는다'); await x.ctx.close();
  }
  await browser.close(); server.close(); console.log(bad ? '실패 ' + bad + '개' : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
