(function () {
  const $ = s => document.querySelector(s), app = $('#app');
  const SPEED_SECONDS = 60, SPEED_FULL = 30; // 60초에 30개를 그래프의 100으로 본다
  const AREAS = [
    { id: 'matrix', name: '도형 추론', what: '그림의 규칙을 찾아 빈칸을 채워요', how: '아홉 칸 그림에는 규칙이 숨어 있어요. 가로줄과 세로줄을 살펴보고 물음표에 들어갈 그림을 골라요.' },
    { id: 'series', name: '수 추론', what: '숫자가 늘어선 규칙을 찾아요', how: '숫자들이 어떤 규칙으로 늘어서 있어요. 다음에 올 숫자를 골라요. 종이에 계산해도 괜찮아요.' },
    { id: 'spatial', name: '공간 지각', what: '머릿속으로 돌리고 접어요', how: '도형을 돌리거나 전개도를 접은 모습을 상상하는 문제예요. 머릿속으로만 풀어 보세요.' },
    { id: 'memory', name: '작업 기억', what: '숫자를 외워 거꾸로 말해요', how: '숫자가 하나씩 나타났다 사라져요. 다 본 다음, 마지막 숫자부터 거꾸로 입력해요. 받아 적지 않기로 약속!' },
    { id: 'verbal', name: '언어 이해', what: '낱말 사이의 관계를 찾아요', how: '앞의 두 낱말이 어떤 사이인지 생각해 보고, 뒤의 두 낱말도 같은 사이가 되도록 골라요.' },
    { id: 'speed', name: '처리 속도', what: '같은 기호를 빠르게 찾아요', how: `위에 있는 두 기호 중 하나라도 아래 줄에 있으면 “있어요”, 없으면 “없어요”를 눌러요. ${SPEED_SECONDS}초 동안 빠르고 정확하게! 틀리면 하나가 빠져요.` },
  ];
  const area = id => AREAS.find(a => a.id === id);

  // ── 저장 ──
  const KEY = 'iq-test-v1';
  let db = { current: null, rounds: [], words: [] };
  try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) { /* 처음이거나 저장할 수 없는 환경 */ }
  let saveFailed = false;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { saveFailed = true; } };

  // ── 화면 공통 ──
  let keys = null, cleanup = null;
  function show(html, onKey) {
    if (cleanup) { cleanup(); cleanup = null; }
    keys = onKey || null;
    app.innerHTML = html;
    scrollTo(0, 0);
  }
  addEventListener('keydown', e => {
    if (!keys || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (keys(e.key) === true) e.preventDefault();
  });
  const on = (sel, fn) => app.querySelectorAll(sel).forEach((el, i) => el.addEventListener('click', () => fn(el, i)));

  // ── 그림 ──
  const svg = (box, body) => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
  const FILL = ['#fff', '#9fb4c7', '#1d3557'];
  const PATH = {
    square: 'M-10-10H10V10H-10Z', triangle: 'M0-11 11 9H-11Z', cross: 'M-4-11H4V-4H11V4H4V11H-4V4H-11V-4H-4Z',
    star: 'M0-12 3.2-4 11.5-3.6 5 1.6 7.2 9.8 0 5.1-7.2 9.8-5 1.6-11.5-3.6-3.2-4Z', arrow: 'M0-12 10 0H4V11H-4V0H-10Z',
    circle: 'M-10.5 0a10.5 10.5 0 1 0 21 0a10.5 10.5 0 1 0-21 0Z',
  };
  const SPOT = { 1: [[50, 50]], 2: [[29, 50], [71, 50]], 3: [[50, 28], [28, 70], [72, 70]], 4: [[29, 29], [71, 29], [29, 71], [71, 71]] };
  // 선 겹치기용 선분 여덟 개: 테두리 네 개, 가운데 십자, 대각선
  const SEG = ['M16 16H84', 'M84 16V84', 'M84 84H16', 'M16 84V16', 'M50 16V84', 'M16 50H84', 'M16 16 84 84', 'M84 16 16 84'];
  function cellArt(c) {
    if (typeof c === 'number') return svg('0 0 100 100', `<path d="${SEG.filter((_, i) => c >> i & 1).join('')}" fill="none" stroke="#1d3557" stroke-width="6" stroke-linecap="round"/>`);
    const k = c.count === 1 ? 2.3 : 1.45;
    return svg('0 0 100 100', SPOT[c.count].map(([x, y]) => `<path transform="translate(${x} ${y}) rotate(${c.rot * 45}) scale(${k})" d="${PATH[c.shape]}" fill="${FILL[c.fill]}" stroke="#1d3557" stroke-width="${3.2 / k}" stroke-linejoin="round"/>`).join(''));
  }
  function cellsArt(cells, angle = 0, marks, from) {
    const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1;
    const R = marks || angle === null ? Math.max(w, h) / 2 + .15 : Math.hypot(w, h) / 2 + .15;
    return svg(`${-R} ${-R} ${2 * R} ${2 * R}`, `<g transform="rotate(${angle || 0})">` + cells.map(([x, y], i) => {
      const X = x - w / 2, Y = y - h / 2;
      return `<rect x="${X}" y="${Y}" width="1" height="1" fill="${marks ? (marks[i] === from ? '#ffc233' : '#fff') : '#8fb3d3'}" stroke="#1d3557" stroke-width=".06"/>` +
        (marks ? `<text x="${X + .5}" y="${Y + .5}" font-size=".55" text-anchor="middle" dominant-baseline="central" fill="#1d3557">${marks[i]}\uFE0E</text>` : '');
    }).join('') + '</g>');
  }
  const GLYPH = [
    'M12 12H48V48', 'M48 12H12V48', 'M30 8V52M30 30H52', 'M30 8V52M30 30H8', 'M10 50 30 10 50 50', 'M10 10 30 50 50 10',
    'M30 10a20 20 0 1 0 0 40M30 30H50', 'M30 10a20 20 0 1 1 0 40M30 30H10', 'M10 10 50 50M10 50H50', 'M50 10 10 50M10 50H50',
    'M10 20H50M10 40H50M30 20V40', 'M20 10V50M40 10V50M20 30H40', 'M30 8 52 30 30 52 8 30ZM30 8V52', 'M30 8 52 30 30 52 8 30ZM8 30H52',
    'M12 12H48V48H12ZM12 12 48 48', 'M12 12H48V48H12ZM48 12 12 48',
  ];
  const glyph = i => svg('0 0 60 60', `<path d="${GLYPH[i]}" fill="none" stroke="#1d3557" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);

  // ── 문제 그리기 (풀이 화면과 다시 보기에서 함께 쓴다) ──
  function question(q) {
    const hole = '<span class="hole" aria-label="빈칸">?</span>';
    if (q.type === 'matrix') return { ask: '물음표에 들어갈 그림은 무엇일까요?', split: 1, cls: '', body: `<div class="mat">${q.cells.map(c => `<div>${cellArt(c)}</div>`).join('')}<div class="hole">?</div></div>`, opt: cellArt };
    if (q.type === 'series') return { ask: '다음에 올 숫자는 무엇일까요?', cls: 'five', body: `<div class="seq">${q.seq.map(n => `<span>${n}</span>`).join('')}${hole}</div>`, opt: o => o };
    if (q.type === 'rotation') return { ask: '왼쪽 도형을 돌리기만 했을 때 나오는 모양은? (뒤집으면 안 돼요)', split: 1, cls: 'two', body: `<div class="figure">${cellsArt(q.shape)}</div>`, opt: o => cellsArt(o.cells, o.angle) };
    if (q.type === 'opposite') return { ask: `전개도를 접었을 때 노란 면(${q.from}\uFE0E)과 마주 보는 면은?`, split: 1, cls: 'two', body: `<div class="figure">${cellsArt(q.cells, null, q.marks, q.from)}</div>`, opt: o => `<span class="mark">${o}\uFE0E</span>` };
    if (q.type === 'net') return { ask: '접었을 때 정육면체가 되는 전개도는?', cls: 'four', body: '', opt: o => cellsArt(o, null) };
    return { ask: '빈칸에 알맞은 낱말은 무엇일까요?', cls: 'four', body: `<div class="pair"><span>${q.a}</span><i>와 짝이 되는 말은</i><span>${q.b}</span><span>${q.c}</span><i>와 짝이 되는 말은</i>${hole}</div>`, opt: o => o };
  }
  function sheet(q, { given, reveal } = {}) {
    const v = question(q);
    const opts = `<div class="opts ${v.cls}">${q.options.map((o, i) => {
      const cls = reveal ? (i === q.answer ? ' right' : i === given ? ' miss' : '') : '';
      const tag = !reveal ? `<kbd>${i + 1}</kbd>` : i === q.answer ? '<span class="tag">정답</span>' : i === given ? '<span class="tag">내가 고른 답</span>' : '';
      return reveal ? `<div class="opt${cls}">${v.opt(o)}${tag}</div>` : `<button class="opt" aria-pressed="false" aria-label="${i + 1}번 보기">${tag}${v.opt(o)}</button>`;
    }).join('')}</div>`;
    return `<h2>${v.ask}</h2>` + (v.split ? `<div class="split">${v.body}${opts}</div>` : `${v.body}<div style="margin:20px 0">${opts}</div>`);
  }

  // ── 첫 화면 ──
  const doneCount = () => (db.current ? Object.keys(db.current.results).length : 0);
  const nextArea = () => AREAS.find(a => !db.current.results[a.id]);
  function home() {
    const n = doneCount();
    show(`
      <div class="hero">
        <h1>생각 탐험</h1>
        <p>여섯 가지 방법으로 머리를 써 보는 20분짜리 도전이에요. 뒤로 갈수록 어려워지니 못 푸는 문제가 있어도 괜찮아요.</p>
        <div class="row">
          <button class="go" id="go">${n ? '이어서 하기' : '시작하기'}</button>
          ${n ? `<span>여섯 가지 중 ${n}가지를 끝냈어요</span>` : ''}
          ${db.rounds.length ? '<button class="plain" id="last">지난 결과 보기</button>' : ''}
        </div>
      </div>
      <ul class="areas">${AREAS.map(a => {
        const d = db.current && db.current.results[a.id];
        return `<li class="${d ? 'done' : ''}"><h3>${a.name}</h3><div class="small">${a.what}</div>${d ? '<div class="state">끝냈어요</div>' : ''}</li>`;
      }).join('')}</ul>
      <p class="small soft">보호자께: 이 테스트는 또래 평균과 비교한 자료가 없어 IQ 점수를 내지 않습니다. 영역별로 얼마나 풀었는지와 지난번과의 차이만 보여 줍니다. 기록은 이 맥의 브라우저에만 저장됩니다.</p>`,
      k => k === 'Enter' && document.activeElement === document.body && (start(), true));
    const start = () => { if (!db.current) { db.current = { results: {} }; save(); } intro(nextArea()); };
    on('#go', start);
    on('#last', () => result(db.rounds.length - 1));
  }

  // ── 영역 안내 → 연습 → 본 문제 ──
  function intro(a) {
    const go = () => practice(a);
    show(`<div class="sheet"><p class="soft">여섯 가지 중 ${AREAS.indexOf(a) + 1}번째</p><h1>${a.name}</h1><p style="max-width:34em">${a.how}</p>
      <div class="foot"><button class="plain" id="quit">첫 화면으로</button><button class="go" id="go">연습 문제 풀기</button></div></div>`,
      k => k === 'Enter' && document.activeElement.id !== 'quit' && (go(), true));
    on('#go', go); on('#quit', home);
  }
  function practice(a) {
    const begin = () => ({ memory, speed }[a.id] || choice)(a);
    if (a.id === 'memory') return recall([2, 7], '연습', (ok, given) => feedback(a, ok, `<p class="note">2, 7 순서로 나왔으니 거꾸로 하면 <b>7, 2</b>예요.${ok ? '' : ` 입력한 답은 ${given.join(', ') || '없음'}이에요.`}</p>`, begin));
    if (a.id === 'speed') {
      const q = Gen.search();
      return searchView(q, '<b>연습</b>', yes => feedback(a, yes === q.yes, `<div class="glyphs find">${q.targets.map(glyph).join('')}</div><div class="glyphs">${q.row.map(glyph).join('')}</div><p class="note">위의 기호가 아래 줄에 <b>${q.yes ? '있어요' : '없어요'}</b>.</p>`, begin));
    }
    const q = Gen.PRACTICE[a.id]();
    ask(q, '<b>연습</b>', given => feedback(a, given === q.answer, sheet(q, { given, reveal: true }) + `<p class="note">${q.why}</p>`, begin));
  }
  function feedback(a, ok, html, begin) {
    show(`<div class="sheet"><p><b style="color:var(--${ok ? 'good' : 'bad'})">${ok ? '맞았어요!' : '아쉬워요. 풀이를 보고 가요.'}</b></p>${html}
      <div class="foot"><button class="plain" id="again">연습 한 번 더</button><button class="go" id="go">진짜 문제 시작</button></div></div>`,
      k => k === 'Enter' && document.activeElement.id !== 'again' && (begin(), true));
    on('#go', begin); on('#again', () => practice(a));
  }
  const top = (a, i, n) => `<b>${a.name}</b><div class="steps" role="img" aria-label="${n}문제 중 ${i + 1}번째">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join('')}</div><span>${i + 1} / ${n}</span>`;

  // 고르는 문제 하나. 답은 보기 번호, 모르면 -1
  function ask(q, head, done) {
    let sel = -1;
    const n = q.options.length;
    const choose = i => {
      sel = i; $('#ok').disabled = false;
      app.querySelectorAll('.opt').forEach((b, k) => { b.classList.toggle('sel', k === i); b.setAttribute('aria-pressed', k === i); });
    };
    show(`<div class="top">${head}</div><div class="sheet">${sheet(q)}
      <div class="foot"><button class="plain" id="skip">잘 모르겠어요</button><button class="go" id="ok" disabled>다음</button></div></div>
      <p class="small soft" style="margin-top:14px">숫자키 1~${n}로 고르고 Enter로 넘어갈 수 있어요.</p>`,
      k => {
        if (k >= '1' && k <= String(n)) { choose(k - 1); return true; }
        if (k === 'Enter' && document.activeElement.id !== 'skip') {
          const f = [...app.querySelectorAll('.opt')].indexOf(document.activeElement);
          if (f >= 0 && f !== sel && sel < 0) choose(f); else if (sel >= 0) done(sel);
          return true;
        }
      });
    on('.opt', (_, i) => choose(i));
    on('#ok', () => done(sel)); on('#skip', () => done(-1));
  }
  function choice(a) {
    const qs = Gen.SETS[a.id](db.words), items = [], t0 = Date.now();
    const step = i => {
      if (i === qs.length) {
        if (a.id === 'verbal') db.words = [...db.words, ...qs.map(q => q.id)].slice(-24);
        return finish(a, { correct: items.filter(x => x.given === x.q.answer).length, total: qs.length, items, sec: Math.round((Date.now() - t0) / 1000) });
      }
      ask(qs[i], top(a, i, qs.length), given => { items.push({ q: qs[i], given }); step(i + 1); });
    };
    step(0);
  }

  // 숫자 거꾸로 외우기
  function recall(seq, head, done) {
    let i = 0, timer;
    show(`<div class="top">${head === '연습' ? '<b>연습</b>' : head}</div><div class="sheet"><h2>숫자를 잘 보세요</h2><div class="big" id="big" aria-live="assertive"></div></div>`);
    cleanup = () => clearTimeout(timer);
    const tick = () => {
      if (i === seq.length) return input();
      $('#big').textContent = seq[i++];
      timer = setTimeout(() => { $('#big').textContent = ''; timer = setTimeout(tick, 250); }, 900);
    };
    timer = setTimeout(tick, 900);
    function input() {
      const got = [];
      const draw = () => {
        app.querySelectorAll('.slots span').forEach((s, k) => { s.textContent = got[k] || ''; s.classList.toggle('on', k === got.length); });
        $('#ok').disabled = got.length < seq.length;
      };
      const add = d => { if (got.length < seq.length) got.push(d); draw(); }, del = () => { got.pop(); draw(); };
      const submit = () => done(Gen.same(got, seq.slice().reverse()), got);
      show(`<div class="top">${head === '연습' ? '<b>연습</b>' : head}</div><div class="sheet"><h2>마지막 숫자부터 거꾸로 입력하세요</h2>
        <div class="slots">${'<span></span>'.repeat(seq.length)}</div>
        <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-d="${d}">${d}</button>`).join('')}<button class="wide" id="del">지우기</button></div>
        <div class="foot"><button class="plain" id="skip">기억이 안 나요</button><button class="go" id="ok">다음</button></div></div>
        <p class="small soft" style="margin-top:14px">키보드 숫자키와 지우기 키, Enter도 쓸 수 있어요.</p>`,
        k => {
          if (k >= '1' && k <= '9') { add(+k); return true; }
          if (k === 'Backspace') { del(); return true; }
          if (k === 'Enter' && got.length === seq.length) { submit(); return true; }
        });
      on('[data-d]', b => add(+b.dataset.d)); on('#del', del); on('#ok', submit); on('#skip', () => done(false, got));
      draw();
    }
  }
  function memory(a) {
    const qs = Gen.SETS.memory(), items = [], t0 = Date.now();
    const step = i => {
      const bothMissed = i && i % 2 === 0 && !items[i - 1].ok && !items[i - 2].ok; // 같은 길이를 두 번 다 놓치면 그만
      if (i === qs.length || bothMissed) {
        const ok = items.filter(x => x.ok);
        return finish(a, { correct: ok.length, total: qs.length, span: Math.max(0, ...ok.map(x => x.digits.length)), items, sec: Math.round((Date.now() - t0) / 1000) });
      }
      recall(qs[i], top(a, i, qs.length), (ok, given) => { items.push({ digits: qs[i], given, ok }); step(i + 1); });
    };
    step(0);
  }

  // 기호 찾기
  const searchBody = q => `<div class="glyphs find">${q.targets.map(glyph).join('')}</div><div class="glyphs line">${q.row.map(glyph).join('')}</div>`;
  function searchView(q, head, answer) {
    show(`<div class="top">${head}</div><div class="sheet"><h2 style="text-align:center">위의 기호가 아래 줄에 있나요?</h2><div id="q">${searchBody(q)}</div>
      <div class="yn"><button id="yes">있어요 (F)</button><button id="no">없어요 (J)</button></div></div>`,
      k => {
        const c = k.toLowerCase(); // 한글 입력 상태에서도 같은 자리의 키가 듣도록
        if (c === 'f' || c === 'ㄹ' || k === 'ArrowLeft') { answer(true); return true; }
        if (c === 'j' || c === 'ㅓ' || k === 'ArrowRight') { answer(false); return true; }
      });
    on('#yes', () => answer(true)); on('#no', () => answer(false));
  }
  function speed(a) {
    let q = Gen.search(), right = 0, wrong = 0, over = false;
    const end = performance.now() + SPEED_SECONDS * 1000;
    searchView(q, `<b>${a.name}</b><div class="clock" role="img" aria-label="남은 시간"><i id="left"></i></div><span id="sec">${SPEED_SECONDS}초</span>`, yes => {
      if (over || performance.now() >= end) return;
      yes === q.yes ? right++ : wrong++;
      q = Gen.search(); $('#q').innerHTML = searchBody(q);
    });
    const timer = setInterval(() => {
      const left = Math.max(0, end - performance.now());
      $('#left').style.transform = `scaleX(${left / 1000 / SPEED_SECONDS})`;
      $('#sec').textContent = Math.ceil(left / 1000) + '초';
      if (!left) { over = true; finish(a, { correct: Math.max(0, right - wrong), right, wrong, sec: SPEED_SECONDS }); }
    }, 100);
    cleanup = () => clearInterval(timer);
  }

  function finish(a, r) {
    db.current.results[a.id] = r;
    const n = doneCount();
    if (n === AREAS.length) {
      // 문제 내용은 최근 기록에만 남기고, 지난 기록은 점수만 둔다
      db.rounds.forEach(x => Object.values(x.results).forEach(y => delete y.items));
      db.rounds.push({ at: Date.now(), results: db.current.results });
      db.rounds = db.rounds.slice(-30);
      db.current = null;
    }
    save();
    if (!db.current) return result(db.rounds.length - 1);
    const next = () => intro(nextArea());
    show(`<div class="sheet"><h1>${a.name} 끝!</h1><p>여섯 가지 중 ${n}가지를 끝냈어요. 다음 차례는 <b>${nextArea().name}</b>! 기지개를 한번 켜고 가도 좋아요.</p>
      <div class="foot"><button class="plain" id="quit">오늘은 여기까지</button><button class="go" id="go">다음으로</button></div></div>`,
      k => k === 'Enter' && document.activeElement.id !== 'quit' && (next(), true));
    on('#go', next); on('#quit', home);
  }

  // ── 결과 ──
  const pct = (id, r) => Math.round(id === 'speed' ? Math.min(100, r.correct / SPEED_FULL * 100) : r.correct / r.total * 100);
  const label = (id, r) => (id === 'speed' ? `${r.correct}개` : `${r.total}문제 중 ${r.correct}개`);
  const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
  function result(i) {
    const R = db.rounds[i], P = db.rounds[i - 1];
    const score = AREAS.map(a => pct(a.id, R.results[a.id])), best = Math.max(...score);
    // 처리 속도의 100은 임의로 정한 기준이라 '가장 잘한 영역' 비교에서는 뺀다
    const five = AREAS.filter(a => a.id !== 'speed'), top5 = Math.max(...five.map(a => pct(a.id, R.results[a.id])));
    const strong = five.filter(a => pct(a.id, R.results[a.id]) === top5).map(a => a.name);
    const head = strong.length > 3 || !best ? '끝까지 해냈어요!' : `이번에는 ${strong.join(', ')}에서 가장 많이 맞혔어요`;
    const review = AREAS.filter(a => R.results[a.id].items).map(a => {
      const items = R.results[a.id].items, miss = items.map((x, k) => ({ ...x, k })).filter(x => (a.id === 'memory' ? !x.ok : x.given !== x.q.answer));
      return miss.map(x => `<details><summary>${a.name} ${x.k + 1}번</summary><div>${a.id === 'memory'
        ? `<p>나온 숫자: <b>${x.digits.join(' ')}</b></p><p>거꾸로 한 정답: <b>${x.digits.slice().reverse().join(' ')}</b></p><p>입력한 답: ${x.given.join(' ') || '없음'}</p>`
        : sheet(x.q, { given: x.given, reveal: true }) + `<p class="note">${x.q.why}</p>`}</div></details>`).join('');
    }).join('');
    show(`
      <p class="soft">${day(R.at)} 결과</p><h1>${head}</h1>
      ${saveFailed ? '<p style="color:var(--bad)"><b>이 브라우저에 기록을 저장하지 못했어요.</b> 창을 닫으면 결과가 사라져요.</p>' : ''}
      <div class="chart">${AREAS.map((a, k) => {
        const r = R.results[a.id], p = P && P.results[a.id];
        const tip = `${a.name}: ${label(a.id, r)}${p ? `, 지난번 ${label(a.id, p)}` : ''}`;
        return `<div class="bar" title="${tip}"><b>${a.name}</b><div class="track"><i style="width:${score[k]}%"></i>${p ? `<u style="left:${pct(a.id, p)}%"></u>` : ''}</div><span>${label(a.id, r)}${a.id === 'memory' && r.span ? ` <span class="small soft">(숫자 ${r.span}개까지)</span>` : ''}</span></div>`;
      }).join('')}</div>
      <p class="small soft">${P ? `<span class="key"></span>세로 막대는 지난번(${day(P.at)}) 기록이에요. ` : ''}처리 속도는 맞힌 수에서 틀린 수를 뺀 값이고, ${SPEED_FULL}개면 막대가 가득 차요.</p>
      <div class="row" style="margin-top:20px"><button class="go" id="home">첫 화면으로</button></div>
      <section><h2>틀린 문제 다시 보기</h2>${!AREAS.some(a => R.results[a.id].items) ? '<p class="soft">문제와 풀이는 가장 최근 결과에서만 볼 수 있어요.</p>' : review || '<p>틀린 문제가 하나도 없어요!</p>'}</section>
      ${db.rounds.length > 1 ? `<section><h2>지금까지의 기록</h2><div class="scroll"><table class="past"><thead><tr><th>날짜</th>${AREAS.map(a => `<th>${a.name}</th>`).join('')}</tr></thead><tbody>${db.rounds.slice().reverse().map(x => `<tr><td>${day(x.at)}</td>${AREAS.map(a => `<td>${x.results[a.id].correct}${a.id === 'speed' ? '개' : ' / ' + x.results[a.id].total}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>` : ''}
      <section class="small soft"><h3>보호자께</h3><p>이 결과는 IQ 점수가 아닙니다. 또래와 비교한 값이 아니라 이번에 푼 문제 수입니다. 영역마다 8문제뿐이라 한두 문제 차이는 그날의 컨디션이나 우연일 수 있고, 다시 풀면 익숙해져서 점수가 오르기도 합니다. 정확한 검사가 필요하면 전문 기관에서 웩슬러 아동지능검사(K-WISC)를 받아 보세요.</p>
      <button class="plain" id="wipe">모든 기록 지우기</button></section>`);
    on('#home', home);
    on('#wipe', () => { if (confirm('지금까지의 기록을 모두 지울까요? 되돌릴 수 없어요.')) { db = { current: null, rounds: [], words: [] }; save(); home(); } });
  }

  home();
})();
