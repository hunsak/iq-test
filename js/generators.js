// 문제 생성기. 화면(DOM)을 전혀 쓰지 않으므로 Node에서도 그대로 검사할 수 있다.
(function (root) {
  const rnd = n => Math.floor(Math.random() * n);
  const range = (a, b) => a + rnd(b - a + 1);
  const pick = a => a[rnd(a.length)];
  const shuffle = a => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const finish = (q, answer, wrong) => {
    q.options = shuffle([answer, ...wrong]);
    q.answer = q.options.findIndex(o => same(o, answer));
    return q;
  };

  // ───────── 1. 도형 추론 (3×3 행렬) ─────────
  const SHAPES = ['circle', 'square', 'triangle', 'star', 'cross'];
  const ATTR_NAME = { shape: '모양', count: '개수', fill: '색칠', rot: '방향' };
  // 값 배열 하나를 세 가지 규칙 중 하나로 칸에 배치한다.
  const RULES = {
    col: v => (r, c) => v[c],
    row: v => (r, c) => v[r],
    latin: v => (r, c) => v[(r + c) % 3],
    latin2: v => (r, c) => v[(r - c + 3) % 3],
  };
  const RULE_TEXT = {
    col: n => `${n}: 같은 세로줄끼리 같아요.`,
    row: n => `${n}: 같은 가로줄끼리 같아요.`,
    latin: n => `${n}: 가로줄마다 세 가지가 한 번씩 나와요.`,
    latin2: n => `${n}: 가로줄마다 세 가지가 한 번씩 나와요.`,
  };
  const DOMAIN = { shape: SHAPES, count: [1, 2, 3, 4], fill: [0, 1, 2], rot: [0, 1, 2, 3, 4, 5, 6, 7] };

  function matrixAttr(level) {
    const arrow = level > 1 && Math.random() < 0.35;
    const attrs = arrow ? ['rot', 'count', 'fill'] : ['shape', 'count', 'fill'];
    const n = level === 1 ? 1 : level === 2 ? 2 : level === 3 ? 2 : 3;
    const varying = shuffle(attrs).slice(0, n);
    if (arrow && !varying.includes('rot')) varying[0] = 'rot';
    const base = { shape: arrow ? 'arrow' : pick(SHAPES), count: pick([1, 2, 3]), fill: pick([0, 1, 2]), rot: 0 };
    const kinds = level <= 2 ? shuffle(['col', 'row']) : level === 3 ? shuffle(['latin', 'latin2']) : shuffle(['latin', 'latin2', 'col', 'row']);
    const fns = {}, why = [], values = {};
    varying.forEach((a, i) => {
      values[a] = a === 'count' ? (Math.random() < 0.5 ? [1, 2, 3] : [2, 3, 4]) : shuffle(DOMAIN[a]).slice(0, 3);
      fns[a] = RULES[kinds[i]](values[a]);
      why.push(RULE_TEXT[kinds[i]](ATTR_NAME[a]));
    });
    const cell = (r, c) => {
      const x = { ...base };
      for (const a of varying) x[a] = fns[a](r, c);
      return x;
    };
    const cells = [];
    for (let i = 0; i < 9; i++) cells.push(cell(Math.floor(i / 3), i % 3));
    const answer = cells.pop();
    // 오답: 정답에서 한두 가지 성질만 바꾼 것
    const wrong = [];
    while (wrong.length < 5) {
      const w = { ...answer };
      const k = wrong.length < 3 ? 1 : 2;
      const from = wrong.length < 3 && Math.random() < 0.8 ? varying : attrs;
      for (const a of shuffle(from).slice(0, k)) w[a] = pick((values[a] && Math.random() < 0.7 ? values[a] : DOMAIN[a]).filter(v => v !== answer[a]));
      if (!same(w, answer) && !wrong.some(o => same(o, w))) wrong.push(w);
    }
    return finish({ type: 'matrix', mode: 'attr', cells, why: why.join(' ') }, answer, wrong);
  }

  // 선 겹치기: 셋째 칸 = 앞의 두 칸을 겹쳤을 때 한쪽에만 있는 선
  const LINES = 8;
  function matrixXor() {
    const bits = x => { let n = 0; while (x) { n += x & 1; x >>= 1; } return n; };
    for (;;) {
      const m = () => range(1, (1 << LINES) - 1);
      const a = m(), b = m(), d = m(), e = m();
      const g = a ^ d, h = b ^ e;
      const all = [a, b, a ^ b, d, e, d ^ e, g, h, g ^ h];
      if (all.some(x => bits(x) < 1 || bits(x) > 5)) continue;
      if (![[a, b], [d, e], [g, h]].every(([p, q]) => bits(p & q) >= 1)) continue;
      // '빼기'로도 설명되는 문제는 답이 둘이 될 수 있어 버린다
      if ((!(b & ~a) && !(e & ~d)) || (!(a & ~b) && !(d & ~e))) continue;
      const answer = all.pop();
      const wrong = [];
      for (const w of [g | h, g & h]) if (w !== answer && w && !wrong.includes(w)) wrong.push(w);
      while (wrong.length < 5) {
        const w = answer ^ (1 << rnd(LINES)) ^ (Math.random() < 0.4 ? 1 << rnd(LINES) : 0);
        if (w && w !== answer && !wrong.includes(w)) wrong.push(w);
      }
      return finish({ type: 'matrix', mode: 'xor', cells: all, why: '가로줄에서 첫째 칸과 둘째 칸을 겹쳐요. 두 칸에 모두 있는 선은 지워지고, 한 칸에만 있는 선은 남아요.' }, answer, wrong);
    }
  }
  const matrix = level => (level >= 5 ? matrixXor() : matrixAttr(level));

  // ───────── 2. 수 추론 ─────────
  const eul = n => n + ('013678'.includes(String(n).slice(-1)) ? '을' : '를');
  const gen = (n, first, next) => { const a = [first]; while (a.length < n) a.push(next(a[a.length - 1], a.length, a)); return a; };
  const SERIES = {
    1: [
      () => { const d = range(3, 9); return [gen(6, range(1, 15), x => x + d), `${d}씩 커져요.`]; },
      () => { const d = range(3, 8); return [gen(6, range(50, 80), x => x - d), `${d}씩 작아져요.`]; },
    ],
    2: [
      () => [gen(6, range(2, 4), x => x * 2), '앞의 수에 2를 곱해요.'],
      () => { const s = range(1, 3); return [gen(6, range(1, 12), (x, i) => x + s + i - 1), `더하는 수가 ${s}, ${s + 1}, ${s + 2}…처럼 1씩 커져요.`]; },
      () => { const a = range(2, 5), b = range(6, 10); return [gen(7, range(1, 10), (x, i) => x + (i % 2 ? a : b)), `${a}, ${eul(b)} 번갈아 더해요.`]; },
    ],
    3: [
      () => {
        const a = range(1, 9), da = range(2, 5), b = range(30, 45), db = range(2, 5);
        return [gen(8, a, (x, i) => (i % 2 ? b - db * (i - 1) / 2 : a + da * i / 2)), `두 줄이 섞여 있어요. 홀수 번째 수는 ${da}씩 커지고, 짝수 번째 수는 ${db}씩 작아져요.`];
      },
      () => { const q = pick([1, 3]); return [gen(6, range(2, 5), x => x * 2 + q), `앞의 수에 2를 곱하고 ${eul(q)} 더해요.`]; },
      () => { const a = range(1, 4), b = range(a + 1, a + 4); return [gen(7, a, (x, i, s) => (i === 1 ? b : s[i - 1] + s[i - 2])), '바로 앞의 두 수를 더해요.']; },
    ],
    4: [
      () => { const s = range(1, 4); return [gen(6, range(1, 9), (x, i) => x + s * 2 ** (i - 1)), `더하는 수가 ${s}, ${s * 2}, ${s * 4}…처럼 2배씩 커져요.`]; },
      () => { const q = range(1, 4); return [gen(7, range(2, 4), (x, i) => (i % 2 ? x * 2 : x + q)), `2를 곱하고, ${eul(q)} 더하는 것을 번갈아 해요.`]; },
      () => { const s = range(1, 3), k = range(1, 5); return [gen(6, s * s + k, (x, i) => (s + i) ** 2 + k), `같은 수를 두 번 곱한 수(${s}×${s}, ${s + 1}×${s + 1}…)에 ${eul(k)} 더한 수예요.`]; },
    ],
  };
  function series(level) {
    let [seq, why] = pick(SERIES[level])();
    const answer = seq.pop();
    const last = seq[seq.length - 1], d = last - seq[seq.length - 2];
    const wrong = new Set(shuffle([last + d, answer + 1, answer - 1, answer + 2, answer - 2, answer + 10]).filter(x => x > 0 && x !== answer && x !== last));
    return finish({ type: 'series', seq, why }, answer, [...wrong].slice(0, 4));
  }

  // ───────── 3. 공간 지각 ─────────
  const norm = cells => {
    const mx = Math.min(...cells.map(p => p[0])), my = Math.min(...cells.map(p => p[1]));
    return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  const rotate = cells => norm(cells.map(([x, y]) => [-y, x]));
  const mirror = cells => norm(cells.map(([x, y]) => [-x, y]));
  const turns = cells => { const o = [norm(cells)]; for (let i = 0; i < 3; i++) o.push(rotate(o[i])); return o; };
  const isTurn = (a, b) => turns(a).some(t => same(t, norm(b)));
  function poly(n) {
    const c = [[0, 0]];
    while (c.length < n) {
      const [x, y] = pick(c), [dx, dy] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      if (!c.some(p => p[0] === x + dx && p[1] === y + dy)) c.push([x + dx, y + dy]);
    }
    return norm(c);
  }
  const hasSymmetry = s => isTurn(s, mirror(s)) || same(rotate(rotate(s)), s);
  function rotation(level) {
    const size = level === 1 ? 5 : 6;
    let s;
    do s = poly(size); while (hasSymmetry(s) || Math.max(...s.flat()) > 3);
    const angles = shuffle(level < 3 ? [90, 180, 270] : [45, 135, 225, 315]);
    const option = (cells, i) => ({ cells, angle: angles[i % angles.length] });
    const wrong = [option(mirror(s), 1), option(mirror(s), 2)];
    let near;
    do {
      near = s.slice(); near.splice(rnd(size), 1);
      const [x, y] = pick(near), [dx, dy] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      near.push([x + dx, y + dy]);
      near = norm(near);
    } while (new Set(near.map(String)).size < size || !connected(near) || isTurn(near, s) || isTurn(near, mirror(s)) || Math.max(...near.flat()) > 3);
    wrong.push(option(near, 0));
    return finish({ type: 'rotation', shape: s, why: '종이를 돌리기만 해서 겹쳐지는 것은 하나예요. 나머지는 뒤집힌 모양이거나 네모 하나의 위치가 달라요.' }, option(s, 0), wrong);
  }
  function connected(cells) {
    const left = new Set(cells.map(String)), todo = [cells[0]];
    left.delete(String(cells[0]));
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const p of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (left.delete(String(p))) todo.push(p);
    }
    return !left.size;
  }

  // 전개도를 실제로 접어서 칸마다 정육면체의 어느 면이 되는지 구한다.
  function fold(cells) {
    const key = p => p.join(), all = new Set(cells.map(key)), face = {};
    const neg = v => v.map(x => -x || 0);
    const go = (x, y, n, r, d) => { // n: 면이 향하는 쪽, r: 오른쪽, d: 아래쪽
      if (!all.has(key([x, y])) || face[key([x, y])]) return;
      face[key([x, y])] = n;
      go(x + 1, y, r, neg(n), d); go(x - 1, y, neg(r), n, d);
      go(x, y + 1, d, r, neg(n)); go(x, y - 1, neg(d), r, n);
    };
    go(...cells[0], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
    return cells.map(c => face[key(c)]);
  }
  const isNet = cells => connected(cells) && new Set(fold(cells).map(String)).size === 6;
  function someNet(valid) {
    for (;;) { const p = poly(6); if (isNet(p) === valid && Math.max(...p.flat()) <= 4) return p; }
  }
  const FACES = ['★', '●', '▲', '■', '♥', '♣'];
  function netOpposite() {
    const cells = someNet(true), normals = fold(cells), marks = shuffle(FACES), from = rnd(6);
    const to = normals.findIndex(n => n.every((v, i) => v === -normals[from][i] || (v === 0 && normals[from][i] === 0)));
    return finish({ type: 'opposite', cells, marks, from: marks[from], why: `접었을 때 서로 마주 보는 두 면은 ${marks[from]}, ${marks[to]}예요. 종이에 그려서 직접 접어 보세요.` },
      marks[to], shuffle(marks.filter((m, i) => i !== to && i !== from)).slice(0, 3));
  }
  const hasBlock = c => c.some(([x, y]) => [[1, 0], [0, 1], [1, 1]].every(([dx, dy]) => c.some(p => p[0] === x + dx && p[1] === y + dy)));
  function netValid() {
    const answer = someNet(true), wrong = [];
    while (wrong.length < 3) {
      const w = someNet(false);
      if (hasBlock(w)) continue; // 2×2로 뭉친 모양은 한눈에 아닌 줄 알 수 있어 뺀다
      if (!wrong.some(o => isTurn(o, w) || isTurn(mirror(o), w))) wrong.push(w);
    }
    return finish({ type: 'net', why: '정답만 여섯 면이 겹치지 않고 정육면체가 돼요. 나머지는 접으면 겹치는 면이 생겨요.' }, answer, wrong);
  }

  // ───────── 4. 작업 기억 ─────────
  function digits(n) {
    const a = [];
    while (a.length < n) { const d = range(1, 9); if (!a.slice(-2).includes(d)) a.push(d); }
    // 1-2-3처럼 외우기 쉬운 배열과, 거꾸로 해도 같은 배열은 뺀다
    const easy = a.every((d, i) => !i || d === a[i - 1] + 1) || a.every((d, i) => !i || d === a[i - 1] - 1);
    return easy || same(a, a.slice().reverse()) ? digits(n) : a;
  }

  // ───────── 5. 언어 ─────────
  function verbalSet(used) {
    const out = [];
    for (const [lv, n] of [[1, 2], [2, 3], [3, 3]]) {
      const all = root.WORDS.filter(w => w[0] === lv);
      const id = w => w[1] + w[3];
      const fresh = shuffle(all.filter(w => !used.includes(id(w)))), old = shuffle(all.filter(w => used.includes(id(w))));
      for (const w of [...fresh, ...old].slice(0, n)) out.push(verbal(w));
    }
    return out;
  }
  const verbal = w => finish({ type: 'verbal', id: w[1] + w[3], a: w[1], b: w[2], c: w[3], why: w[6] }, w[4], w[5]);

  // ───────── 6. 처리 속도 ─────────
  const GLYPHS = 16;
  function search() {
    const ids = shuffle([...Array(GLYPHS).keys()]), targets = ids.slice(0, 2), yes = Math.random() < 0.5;
    const row = ids.slice(2, 7);
    if (yes) row[rnd(5)] = pick(targets);
    return { type: 'search', targets, row, yes };
  }

  const SETS = {
    matrix: () => [1, 2, 2, 3, 3, 4, 5, 5].map(matrix),
    series: () => [1, 1, 2, 2, 3, 3, 4, 4].map(series),
    spatial: () => [rotation(1), netOpposite(), rotation(2), netValid(), rotation(2), netOpposite(), rotation(3), netValid()],
    memory: () => [3, 3, 4, 4, 5, 5, 6, 6].map(digits),
    verbal: verbalSet,
  };
  const PRACTICE = {
    matrix: () => matrix(1), series: () => series(1), spatial: () => rotation(1),
    verbal: () => finish({ type: 'verbal', a: '손', b: '장갑', c: '발', why: '몸의 부분과 그곳에 끼거나 신는 것의 관계예요.' }, '양말', ['다리', '발가락', '걷다']),
  };
  root.Gen = { matrix, series, rotation, netOpposite, netValid, digits, verbal, search, SETS, PRACTICE, isTurn, isNet, fold, mirror, same, GLYPHS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
