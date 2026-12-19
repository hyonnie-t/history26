/* ══════════════ 나의 역사책 연말정산 — «내 책 한 장» 그림 (v209, 2026-12-19) ══════════════
 * RecapCard.draw(canvas, data)가 화면에 보이는 그림이자 저장되는 그림이다(둘이 달라질 일이 없게 한 벌).
 * data = RecapCore.cardData(): { title, quotes:[{t, src}], notes:[{k, t}], name }
 * 폭은 1080 고정, 높이는 글 길이만큼 늘어난다(최소 1440). 글이 적으면 글자를 키우고 빈 자리에 포털 표지 그림을 삽화로 넣는다 — 한 문장뿐이어도 초라하지 않게.
 * 바깥 라이브러리 없음(html2canvas 등은 학교망·용량 때문에 안 씀). */
(function (root) {
  'use strict';
  const W = 1080, MIN_H = 1440, PIC = 'images/cover.webp';
  const SERIF = '"Gowun Batang", "Noto Serif KR", "Batang", serif';
  const SANS = 'Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif';
  /* 포털 표지(style.css --cover·--gold·--cream)와 같은 색. marker = 형광펜 */
  const PAGE = { bg: '#FBF6EA', ink: '#2B2320', soft: '#6E5A4E', rule: '#D8C7A6', spine: '#5C241C', spineLine: '#D8A468', marker: '#F6DFA4', label: '#8A3A2C' };

  function wrap(ctx, text, max) {
    const lines = []; let cur = '';
    String(text).split(' ').forEach(word => {
      const next = cur ? cur + ' ' + word : word;
      if (ctx.measureText(next).width <= max) { cur = next; return; }
      if (cur) lines.push(cur);
      cur = '';
      Array.from(word).forEach(ch => { // 띄어쓰기 없이 긴 글자도 칸을 넘지 않게
        if (cur && ctx.measureText(cur + ch).width > max) { lines.push(cur); cur = ''; }
        cur += ch;
      });
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function fonts(q) { return { title: '700 72px ' + SERIF, quote: '400 ' + q + 'px ' + SERIF, src: '500 32px ' + SANS, label: '700 32px ' + SANS, note: '400 40px ' + SERIF, small: '500 30px ' + SANS, name: '700 38px ' + SERIF }; }

  /* 배치만 계산한다. q = 인용 글자 크기 */
  function layout(ctx, d, q) {
    const F = fonts(q), x = 132, max = W - x - 96, items = [];
    let y = 96;
    items.push({ kind: 'head', y: y + 24 }); y += 24 + 40;
    ctx.font = F.title;
    wrap(ctx, d.title, max).forEach(t => { y += 92; items.push({ kind: 'text', f: F.title, c: 'ink', t, x, y: y - 16 }); });
    y += 64;
    const blocksTop = y, blocks = [];
    d.quotes.forEach(o => {
      const lh = Math.round(q * 1.62), b = { items: [], h: 0 };
      ctx.font = F.quote;
      wrap(ctx, o.t, max).forEach(t => { b.items.push({ kind: 'mark', f: F.quote, q, t, x, y: b.h + q, w: ctx.measureText(t).width }); b.h += lh; });
      ctx.font = F.src;
      wrap(ctx, o.src, max).forEach(t => { b.items.push({ kind: 'text', f: F.src, c: 'soft', t, x, y: b.h + 34 }); b.h += 46; });
      blocks.push(b);
    });
    const nb = { items: [], h: 0 };
    d.notes.forEach((o, i) => {
      if (i) nb.h += 40;
      ctx.font = F.label; nb.items.push({ kind: 'text', f: F.label, c: 'label', t: o.k, x, y: nb.h + 32 }); nb.h += 56;
      ctx.font = F.note;
      wrap(ctx, o.t, max).forEach(t => { nb.items.push({ kind: 'text', f: F.note, c: 'ink', t, x, y: nb.h + 42 }); nb.h += 62; });
    });
    const foot = 148, gap = 56, noteTop = nb.h ? 56 : 0;
    const need = blocks.reduce((a, b) => a + b.h, 0) + gap * Math.max(0, blocks.length - 1) + (nb.h ? gap + noteTop + nb.h : 0);
    return { items, blocksTop, blocks, nb, noteTop, gap, foot, need, h: blocksTop + need + foot, x, max, F };
  }

  function draw(canvas, d, pic, P) {
    P = P || PAGE;
    const ctx = canvas.getContext('2d');
    /* 한 장(1440)에 들어가는 가장 큰 글자를 쓴다. 가장 작은 글자로도 넘치면 종이를 늘린다 */
    let L = null;
    for (const q of [68, 62, 56, 50, 45, 40]) { L = layout(ctx, d, q); if (L.h <= MIN_H) break; }
    const H = Math.max(MIN_H, Math.ceil(L.h));
    canvas.width = W; canvas.height = H; // 크기를 바꾸면 그림판이 비워진다
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = P.spine; ctx.fillRect(0, 0, 44, H);          // 포털 표지와 같은 책등
    ctx.fillStyle = P.spineLine; ctx.fillRect(52, 0, 3, H);
    const put = (it, dy) => {
      ctx.font = it.f;
      if (it.kind === 'mark') { ctx.fillStyle = P.marker; ctx.fillRect(it.x - 6, dy + it.y - it.q * 0.34, it.w + 12, it.q * 0.5); }
      ctx.fillStyle = P[it.c || 'ink']; ctx.fillText(it.t, it.x, dy + it.y);
    };
    L.items.forEach(it => {
      if (it.kind !== 'head') return put(it, 0);
      ctx.font = L.F.small; ctx.fillStyle = P.soft; ctx.fillText('나의 역사책 연말정산', L.x, it.y);
      ctx.textAlign = 'right'; ctx.fillText('2026년 2학기', W - 96, it.y); ctx.textAlign = 'left';
      ctx.fillStyle = P.rule; ctx.fillRect(L.x, it.y + 22, L.max, 2);
    });
    /* 남는 자리는 인용 사이에 나눠 주되 한 곳에 120 넘게 벌리지 않는다 */
    let picH = 0;
    if (pic && L.blocks.length) { // 그림 한 장이 다 들어갈 자리가 있을 때만
      const h = Math.round(L.max * pic.height / pic.width);
      if (H - L.h >= h + 56) { picH = h + 56; ctx.drawImage(pic, L.x, H - L.foot - (L.nb.h ? L.nb.h + L.noteTop + 40 : 0) - h, L.max, h); }
    }
    const spare = Math.max(0, H - L.h - picH), slots = L.blocks.length + (L.nb.h ? 1 : 0);
    const add = slots ? Math.min(120, spare / (slots + 1)) : 0;
    let y = L.blocksTop + Math.min(add, 80);
    L.blocks.forEach(b => { b.items.forEach(it => put(it, y)); y += b.h + L.gap + add; });
    if (L.nb.h) {
      y = L.blocks.length ? H - L.foot - L.nb.h - L.noteTop : y; // 답 칸은 쪽 아래에 붙인다(각주 자리)
      ctx.fillStyle = P.rule; ctx.fillRect(L.x, y, L.blocks.length ? L.max : 0, 2);
      L.nb.items.forEach(it => put(it, y + (L.blocks.length ? L.noteTop : 0)));
    }
    ctx.font = L.F.name; ctx.fillStyle = P.ink;
    if (d.name) ctx.fillText(d.name + ' 씀', L.x, H - 60);
    return { w: W, h: H };
  }

  /* 구글 글꼴은 글자 묶음별로 나뉘어 와서, 실제로 쓸 글자를 넣어 불러야 그림에 제대로 찍힌다. 4초 안에 안 오면 기기 글꼴로 그린다 */
  function ready(d) {
    const pic = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = PIC; });
    const late = new Promise(r => setTimeout(() => r(null), 4000));
    const picOrNull = Promise.race([pic, late]);
    if (!document.fonts || !document.fonts.load) return picOrNull;
    const all = [d.title, d.name, '나의 역사책 연말정산 2026년 2학기 씀'].concat(d.quotes.map(q => q.t + q.src), d.notes.map(n => n.k + n.t)).join(' ');
    const jobs = ['700 72px "Gowun Batang"', '400 40px "Gowun Batang"', '500 32px Pretendard', '700 32px Pretendard'].map(f => document.fonts.load(f, all));
    return Promise.race([Promise.all(jobs).catch(() => {}), late]).then(() => picOrNull); // 그림이 안 오면 null — 그림 없이 그린다
  }
  root.RecapCard = { draw, ready, PAGE };
})(window);
