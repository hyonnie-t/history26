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

  const h2 = p => p.locator('h2').first().innerText();
  const hold = async p => { const b = btn(p, '멈추기'); if (await b.count()) await b.click(); };
  /* recap을 끝까지 넘겨 책까지. 지나온 장의 제목을 돌려준다 */
  async function through(p, shots) {
    await btn(p, '책 펼치기').click(); await p.waitForSelector('#app .reel'); await hold(p); const seen = [];
    for (let i = 0; i < 12 && await p.locator('#app .reel').count(); i++) { seen.push(await h2(p)); if (shots) { await p.waitForTimeout(1700); await shot(p, shots + '_r' + (i + 1)); await flat(p, shots + ' recap ' + (i + 1)); } await p.locator('#app .reel-btn.go').click(); }
    return seen;
  }
  const saved = p => p.waitForSelector('.state.ok', { timeout: 20000 });

  for (const w of Object.keys(W)) {
    const { p, be, ctx } = await open(w, sample('many'));
    await p.waitForSelector('.book'); await p.evaluate(() => document.fonts.ready); await shot(p, w + '_1표지'); await flat(p, w + ' 표지');
    const seen = await through(p, w); await cardReady(p); await saved(p); await p.waitForTimeout(350); await shot(p, w + '_책'); await flat(p, w + ' 책');
    ok(seen.length >= 5 && /남긴 글/.test(seen[0]) && /요즘/.test(seen[seen.length - 2]) && /글쓰기 유형/.test(seen[seen.length - 1]), w + ': recap ' + seen.length + '장');
    ok(be.posts.length === 1 && be.posts[0].gameName === C.RECAP_ID && be.posts[0].session === 't' && JSON.parse(be.posts[0].choicesJson).recap.picks.length === 3, w + ': 아무것도 안 골라도 세 문장이 실려 한 번 저장');
    await btn(p, '처음 글과 요즘 글 나란히 읽기').click(); await p.waitForSelector('#pair0'); await shot(p, w + '_나란히'); await flat(p, w + ' 나란히');
    await p.fill('#f', '처음 글은 짧았는데 나중 글에는 사람이 나온다.'); await btn(p, '책에 넣기').click(); await cardReady(p); await saved(p);
    await p.getByRole('button', { name: /실린 문장 바꾸기/ }).click(); await p.waitForSelector('#list button'); await shot(p, w + '_고르기'); await flat(p, w + ' 고르기');
    await p.locator('#list button').nth(1).click(); await p.locator('.read .sent').nth(1).click();
    ok(/3 \/ 3/.test(await p.locator('.tray-n').textContent()), w + ': 다 찼으면 네 번째는 안 들어간다');
    await btn(p, '보기').click(); await p.locator('.picked button').first().click(); await p.waitForSelector('#list button', { state: 'attached' }); if (!(await p.locator('#list button').nth(1).isVisible())) await btn(p, '글 목록').click(); await p.locator('#list button').nth(1).click(); await p.locator('.read .sent').nth(1).click(); await p.waitForTimeout(350); await shot(p, w + '_읽기'); await flat(p, w + ' 읽기');
    await btn(p, '책에 넣기').click(); await cardReady(p); await saved(p); await p.getByRole('button', { name: /책 제목 붙이기/ }).click(); await p.fill('#f', '사람이 보이는 역사'); await btn(p, '책에 넣기').click(); await cardReady(p); await saved(p); await p.waitForTimeout(350); await shot(p, w + '_고친책'); await flat(p, w + ' 고친 책');
    const lastRow = JSON.parse(be.posts[be.posts.length - 1].choicesJson).recap; ok(lastRow.title === '사람이 보이는 역사' && lastRow.seen && lastRow.picks.some(x => x.n === '르네상스'), w + ': 바꾼 문장·답·제목이 저장됨');
    ok(!p.errs.length, w + ': 콘솔 오류 없음 ' + p.errs.join(' | '));
    if (w === 'phone') {
      const [d] = await Promise.all([p.waitForEvent('download'), btn(p, '그림으로 저장').click()]);
      await d.saveAs(path.join(OUT, '그림_많음.png')); ok(d.suggestedFilename() === '나의_역사책_연말정산.png', '그림 파일 이름에 학번·이름 없음');
      ok(await p.evaluate(() => !Object.keys(localStorage).some(k => k.indexOf('h26_recap_') === 0)), '저장에 성공하면 초안은 지워진다');
      const n = be.posts.length, r = await open(w, null, { ctx, be }); await btn(r.p, '내 책 한 장 바로 보기').click(); await cardReady(r.p);
      ok(/사람이 보이는 역사/.test(await r.p.getAttribute('#card', 'alt')), '다시 들어오면 저장한 책이 그대로');
      await btn(r.p, '처음부터 다시 보기').click(); await hold(r.p); while (await r.p.locator('#app .reel').count()) await r.p.locator('#app .reel-btn.go').click();
      await cardReady(r.p); ok(/사람이 보이는 역사/.test(await r.p.getAttribute('#card', 'alt')) && be.posts.length === n, 'recap을 다시 봐도 고친 책이 그대로이고 또 저장하지 않는다');
      await r.p.getByRole('button', { name: /아직 궁금한 것/ }).click(); await r.p.fill('#f', '쓰다 만 질문'); await r.p.close();
      const r2 = await open(w, null, { ctx, be }); await btn(r2.p, '내 책 한 장 바로 보기').click(); await cardReady(r2.p); ok(/쓰다 만 질문/.test(await r2.p.getAttribute('#card', 'alt')), '저장 전에 닫아도 고치던 것이 남는다');
    }
    await ctx.close();
  }

  { // 저절로 넘어가기·멈추기·옆을 눌러 넘기기·뒤로 가기
    const { p, ctx } = await open('phone', sample('many')); await btn(p, '책 펼치기').click(); await p.waitForSelector('#app .reel'); const t1 = await h2(p);
    await p.waitForFunction(t => document.querySelector('h2') && document.querySelector('h2').textContent !== t, t1, { timeout: 15000 }); ok(true, '가만히 있으면 저절로 다음 장');
    await btn(p, '멈추기').click(); const t2 = await h2(p); await p.waitForTimeout(11000); ok(await h2(p) === t2, '멈추면 안 넘어간다');
    await p.mouse.click(330, 250); const t3 = await h2(p); await p.mouse.click(20, 250); ok(t3 !== t2 && await h2(p) === t2, '화면 오른쪽은 다음, 왼쪽은 이전');
    await p.reload(); await p.waitForSelector('.book'); await btn(p, '책 펼치기').click(); await p.waitForSelector('#app .reel'); await p.locator('#app .reel-btn.go').click(); await p.goBack(); ok(await p.locator('.book').isVisible(), 'recap에서 뒤로 가면 표지');
    await ctx.close();
    const c2 = await browser.newContext({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce', serviceWorkers: 'block' }); const m = await c2.newPage(); await m.goto(base + '/recap.html?preview=1'); await btn(m, '책 펼치기').click(); await m.waitForSelector('#app .reel'); const r1 = await h2(m); await m.waitForTimeout(9000);
    ok(await h2(m) === r1 && !(await btn(m, '멈추기').isVisible()), '움직임을 줄인 기기에서는 저절로 넘기지 않는다'); await c2.close();
  }

  for (const [k, n] of [['0', 0], ['1', 1]]) for (const w of ['phone', 'tabletL']) {
    const { p, be, ctx } = await open(w, sample(k)); await p.waitForSelector('.book');
    ok(!/0편|1편|적|없/.test(await p.locator('.book').innerText()), k + '편 ' + w + ': 표지에 글이 적다는 말이 없다');
    if (n) { const seen = await through(p, k + '편_' + w); ok(!seen.some(t => /남긴 글|많이/.test(t)), k + '편 ' + w + ': 글 수를 말하지 않는다'); }
    else {
      await btn(p, '책 펼치기').click(); await p.waitForSelector('#f'); await shot(p, '0편_' + w + '_묻기');
      await btn(p, '내 책 만들기').click(); ok(await p.locator('#f').isVisible() && !be.posts.length, '0편 ' + w + ': 비우면 저장하지 않고 한 줄을 부탁한다');
      await p.fill('#f', '참호에서 크리스마스에 같이 노래를 불렀다는 이야기'); await btn(p, '내 책 만들기').click();
    }
    await cardReady(p); await saved(p); await p.waitForTimeout(350); await shot(p, k + '편_' + w + '_책'); await flat(p, k + '편 ' + w);
    ok(!p.errs.length && be.posts.length === 1, k + '편 ' + w + ': 콘솔 오류 없음'); await ctx.close();
  }

  { // 아주 긴 글 + 모든 칸을 끝까지
    const { p, ctx } = await open('phone', sample('long')); await through(p, '긴글'); await cardReady(p); await saved(p);
    for (const [name, v] of [[/나란히 읽기/, '가'.repeat(200)], [/궁금한 것/, '나 '.repeat(60)], [/책 제목/, '다'.repeat(24)]]) { await p.getByRole('button', { name }).click(); await p.fill('#f', v); ok((await p.inputValue('#f')).length <= 160, '긴 답은 정한 길이에서 멈춘다'); await btn(p, '책에 넣기').click(); await cardReady(p); await saved(p); }
    const [d] = await Promise.all([p.waitForEvent('download'), btn(p, '그림으로 저장').click()]); await d.saveAs(path.join(OUT, '그림_긴글.png')); ok(!p.errs.length, '긴 글: 콘솔 오류 없음'); await ctx.close();
  }

  const toScene = async p => { await btn(p, '책 펼치기').click(); await p.waitForSelector('#f'); await p.fill('#f', '오래 남은 장면 한 줄'); };
  { // 저장 실패 → 다시 저장
    const { p, be, ctx } = await open('phone', []); be.mode = 'html'; await toScene(p); await btn(p, '내 책 만들기').click(); await p.waitForSelector('.state.bad', { timeout: 20000 }); await cardReady(p); await shot(p, '저장실패_phone');
    ok(be.posts.length === 3 && new Set(be.posts.map(x => x.clientId)).size === 1, '저장 실패: 세 번 보내고 같은 clientId');
    const r = await open('phone', null, { ctx, be }); await btn(r.p, '내 책 한 장 바로 보기').click(); await cardReady(r.p); ok(/오래 남은 장면 한 줄/.test(await r.p.getAttribute('#card', 'alt')) && await btn(r.p, '다시 저장하기').isVisible(), '저장에 실패하고 닫아도 글이 남는다'); await r.p.close();
    be.mode = 'ok'; await btn(p, '다시 저장하기').click(); await saved(p); ok(be.posts[3].clientId === be.posts[0].clientId && be.acts.length === 1, '다시 저장하면 한 행만 남는다'); await ctx.close();
    const f = await open('phone', sample('many')); f.be.mode = 'html'; await through(f.p); await f.p.waitForSelector('.state.bad', { timeout: 20000 }); await f.p.close(); f.be.mode = 'ok';
    const g = await open('phone', null, { ctx: f.ctx, be: f.be }); await btn(g.p, '내 책 한 장 바로 보기').click(); await btn(g.p, '다시 저장하기').click(); await saved(g.p); ok(f.be.acts.filter(x => x.activityId === C.RECAP_ID).length === 1, '저절로 만든 책도 저장에 실패하면 이 기기에 남는다'); await f.ctx.close();
  }
  { // 저장은 됐는데 답이 깨진 경우, 잠긴 활동
    const { p, be, ctx } = await open('phone', []); be.mode = 'savedButHtml'; await toScene(p); await btn(p, '내 책 만들기').click(); await saved(p); ok(be.posts.length === 2 && be.acts.length === 1, '답이 깨져도 두 번 저장되지 않는다'); await ctx.close();
    const l = await open('phone', []); l.be.mode = 'locked'; await toScene(l.p); await btn(l.p, '내 책 만들기').click(); await l.p.waitForSelector('.state.bad'); ok(/열려 있지 않은/.test(await l.p.locator('#state').innerText()) && l.be.posts.length === 1, '서버가 거절하면 그 문구를 보이고 되풀이하지 않는다'); await l.ctx.close();
  }
  { // 저장하는 사이 고치기, 두 탭
    const { p, be, ctx } = await open('phone', []); be.mode = 'slow'; await toScene(p); await btn(p, '내 책 만들기').click(); await p.getByRole('button', { name: /책 제목/ }).click(); await p.fill('#f', '고친 제목'); await btn(p, '책에 넣기').click();
    await p.waitForFunction(() => document.querySelector('.state.ok')); await p.waitForTimeout(300); ok(be.posts.length === 2 && /고친 제목/.test(be.posts[1].reflection) && await p.locator('.state.ok').count() === 1, '저장하는 사이 고쳐도 고친 것이 저장된다');
    be.mode = 'ok'; const t = await open('phone', null, { ctx, be }); await btn(t.p, '내 책 한 장 바로 보기').click(); await t.p.getByRole('button', { name: /책 제목/ }).click(); await t.p.fill('#f', '나 탭 제목');
    await p.getByRole('button', { name: /오래 남은 장면/ }).click(); await p.fill('#f', '가 탭에서 고친 장면'); await btn(t.p, '책에 넣기').click(); await saved(t.p);
    ok(/가 탭에서 고친 장면/.test(await t.p.evaluate(() => JSON.stringify(localStorage))), '두 탭: 안 저장한 글이 남아 있다'); await ctx.close();
  }
  { // 오래 열어 둔 탭이 다른 탭에서 만든 책을 덮지 않는다, «뒤로»로 나가도 저장된다, 나눌 문장은 미리 골라 두지 않는다
    const { p, be, ctx } = await open('phone', sample('many')); await p.waitForSelector('.book'); const t = await open('phone', null, { ctx, be }); await through(t.p); await saved(t.p);
    ok(await t.p.locator('.share input:checked').count() === 0, '친구에게 나눌 문장은 학생이 고르기 전까지 비어 있다');
    await t.p.getByRole('button', { name: /책 제목/ }).click(); await t.p.fill('#f', '손으로 고친 제목'); await btn(t.p, '뒤로').click(); await cardReady(t.p); await saved(t.p); const n = be.posts.length;
    ok(/손으로 고친 제목/.test(be.posts[n - 1].reflection), '고치다 «뒤로»로 나가도 저장된다');
    await through(p); await saved(p); await cardReady(p); ok(be.posts.length === n && /손으로 고친 제목/.test(await p.getAttribute('#card', 'alt')), '오래 열어 둔 탭이 손으로 고친 책을 덮지 않는다'); await ctx.close();
    const l = await browser.newContext({ viewport: { width: 740, height: 360 }, serviceWorkers: 'block' }), m = await l.newPage(); await m.goto(base + '/recap.html?preview=1'); await btn(m, '책 펼치기').click(); await m.waitForSelector('#app .reel'); let low = 0;
    while (await m.locator('#app .reel').count()) { await hold(m); await m.waitForTimeout(1900); const y = await m.locator('#app .reel-btn.go').boundingBox(); if (y.y + y.height > 361) low++; await m.screenshot({ path: path.join(OUT, '눕힌폰_' + (await m.locator('.seg.past').count()) + '.png') }); await m.locator('#app .reel-btn.go').click(); }
    ok(!low, '눕힌 폰에서도 «다음»이 첫 화면에 보인다'); await l.close();
  }
  { // 문장을 다 빼고 나가기, 나눌 문장 선택, 글 목록과 «뒤로», 도움 단추와 띠
    const { p, be, ctx } = await open('phone', sample('many')); await through(p); await cardReady(p); await saved(p);
    await p.locator('.share input').first().check(); await p.getByRole('button', { name: /실린 문장 바꾸기/ }).click(); await p.waitForSelector('#list button');
    await p.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running')); await shot(p, '띠와도움단추');
    ok(await p.evaluate(() => { const t = [...document.querySelectorAll('.tray button')].filter(x => x.offsetParent); return t.length > 0 && t.every(x => { const r = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }); }), '도움 단추가 아래 띠의 단추를 가리지 않는다');
    await p.locator('#list button').first().click(); await p.locator('.read').waitFor(); await btn(p, '글 목록').click(); await p.locator('#list button').first().waitFor();
    await p.goBack(); await cardReady(p); ok(await p.locator('#card').isVisible(), '글을 읽고 목록으로 왔다가 «뒤로»를 누르면 책');
    await p.getByRole('button', { name: /실린 문장 바꾸기/ }).click(); await btn(p, '보기').click(); while (await p.locator('.picked button').count()) await p.locator('.picked button').first().click();
    await btn(p, '뒤로').click(); ok(await p.locator('#toast.on', { hasText: '다시 넣었어요' }).waitFor({ timeout: 2500 }).then(() => true, () => false), '문장을 다 빼고 나가면 다시 넣었다고 알려 준다');
    await cardReady(p); ok(await p.locator('.share input:checked').count() === 0, '책에 다시 오면 나눌 문장 선택이 비어 있다');
    await saved(p); ok(JSON.parse(be.posts[be.posts.length - 1].choicesJson).recap.picks.length === 3 && !p.errs.length, '다시 넣은 문장이 저장되어 있다'); await ctx.close();
  }
  { // 두 번 누르기
    const { p, be, ctx } = await open('phone', []); be.mode = 'slow'; await toScene(p); await btn(p, '내 책 만들기').dblclick(); await saved(p); await p.getByRole('button', { name: /책 제목/ }).click(); await p.goBack(); await cardReady(p); ok(be.posts.length === 1, '두 번 눌러도, 뒤로 돌아와도 저장은 한 번'); await ctx.close();
    const b = await open('phone', sample('many')); await btn(b.p, '책 펼치기').dblclick(); await b.p.waitForSelector('#app .reel'); await b.p.waitForTimeout(600); await b.p.goBack(); ok(await b.p.locator('.book').isVisible(), '표지를 두 번 눌러도 한 쪽만 넘어간다'); await b.ctx.close();
  }
  { // 불러오기 실패 → 다시, 커리큘럼 실패, 로그인 없음, 남의 학번, 미리보기
    const { p, be, ctx } = await open('phone', sample('many'), {}); be.getFail = 2; be.noCur = true; await p.reload(); await btn(p, '다시 불러오기').click({ timeout: 10000 }); await p.waitForSelector('.book'); ok(true, '불러오기 실패 뒤 다시 불러오기(활동 제목을 못 받아도 열림)'); await ctx.close();
    const n = await open('phone', [], { noAuth: true }); ok(await n.p.locator('#h26Form').isVisible() && !n.be.gets.some(u => /mode=student&/.test(u)), '로그인 안 했으면 로그인 창만, 글은 안 부른다'); await n.ctx.close();
    const o = await open('phone', [], { query: '?sid=29902&name=x' }); ok(await o.p.locator('#h26Form').isVisible() && !o.be.gets.some(u => /mode=student&/.test(u)), '다른 학번 주소로 열면 글을 안 부른다'); await o.ctx.close();
    const x = await open('phone', [], { query: '?sid=' + SID + '&name=x&preview=1' }); await through(x.p); await cardReady(x.p);
    ok(!x.be.gets.length && !x.be.posts.length && await x.p.evaluate(() => !Object.keys(localStorage).some(k => k.indexOf('h26_recap_') === 0)), '미리보기는 조회도 저장도 하지 않는다'); await x.ctx.close();
  }
  await browser.close(); server.close(); console.log(bad ? '실패 ' + bad + '개' : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
