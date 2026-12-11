// 실행: node test/check.js  — 문제를 수천 개 만들어 정답이 하나뿐인지 검사한다.
require('../js/words.js'); require('../js/generators.js');
const assert = require('assert');
const { Gen: G, WORDS } = globalThis;
const N = 3000;
const uniqueOptions = (q, n) => {
  assert.equal(q.options.length, n, q.type + ' 보기 개수');
  assert.equal(new Set(q.options.map(o => JSON.stringify(o))).size, n, '보기 중복');
  assert(q.answer >= 0 && q.answer < n);
};

// 행렬: 생성기와 별개로, 8칸에 들어맞는 모든 규칙을 찾아 예측값을 모은다
const at = (c, r, k) => c[r * 3 + k];
function predictions(v) {
  const P = new Set(), g = (r, c) => at(v, r, c);
  if (v.every(x => x === v[0])) P.add(v[0]);
  if ([0, 1].every(c => g(0, c) === g(1, c) && g(1, c) === g(2, c)) && g(0, 2) === g(1, 2)) P.add(g(0, 2));
  if ([0, 1].every(r => g(r, 0) === g(r, 1) && g(r, 1) === g(r, 2)) && g(2, 0) === g(2, 1)) P.add(g(2, 0));
  const set = r => [g(r, 0), g(r, 1), g(r, 2)].sort().join();
  if (new Set([g(0, 0), g(0, 1), g(0, 2)]).size === 3 && set(0) === set(1)) {
    const left = [g(0, 0), g(0, 1), g(0, 2)].filter(x => x !== g(2, 0) && x !== g(2, 1));
    if (left.length === 1) P.add(left[0]);
  }
  if (typeof v[0] === 'number') {
    if ([0, 1].every(r => g(r, 0) + g(r, 1) === g(r, 2))) P.add(g(2, 0) + g(2, 1));
    const d = g(0, 1) - g(0, 0);
    if (d && [0, 1].every(r => g(r, 1) - g(r, 0) === d && g(r, 2) - g(r, 1) === d) && g(2, 1) - g(2, 0) === d) P.add(g(2, 1) + d);
  }
  return P;
}
for (const lv of [1, 2, 3, 4]) for (let i = 0; i < N; i++) {
  const q = G.matrix(lv); uniqueOptions(q, 6);
  const p = {}; for (const a of ['shape', 'count', 'fill', 'rot']) p[a] = predictions(q.cells.map(c => c[a]));
  const ok = q.options.map((o, k) => Object.keys(p).every(a => p[a].has(o[a])) ? k : -1).filter(k => k >= 0);
  assert.deepEqual(ok, [q.answer], JSON.stringify(q));
}
for (let i = 0; i < N; i++) {
  const q = G.matrix(5), c = q.cells; uniqueOptions(q, 6);
  const ops = [(a, b) => a ^ b, (a, b) => a | b, (a, b) => a & b, (a, b) => a & ~b, (a, b) => b & ~a];
  const fit = ops.filter(f => f(c[0], c[1]) === c[2] && f(c[3], c[4]) === c[5]).map(f => f(c[6], c[7]));
  assert.deepEqual([...new Set(fit)], [q.options[q.answer]]);
}

// 수열: 흔한 규칙을 모두 대입해, 들어맞는 규칙의 답이 보기 중 정답 하나로 모이는지
function solve(s) {
  const n = s.length, P = new Set(), D = s.slice(1).map((x, i) => x - s[i]), L = s[n - 1];
  const all = f => s.every((_, i) => f(i));
  if (D.every(d => d === D[0])) P.add(L + D[0]);
  if (all(i => i < 2 || s[i] - 2 * s[i - 1] + s[i - 2] === s[2] - 2 * s[1] + s[0])) P.add(L + D[n - 2] + D[1] - D[0]);
  if (D.every((d, i) => i < 2 || d === D[i - 2])) P.add(L + D[n - 3]);
  if (all(i => i < 2 || s[i] === s[i - 1] + s[i - 2])) P.add(L + s[n - 2]);
  if (D.every((d, i) => !i || d === 2 * D[i - 1])) P.add(L + 2 * D[n - 2]);
  for (let p = 2; p <= 3; p++) { const q = s[1] - p * s[0]; if (all(i => !i || s[i] === p * s[i - 1] + q)) P.add(p * L + q); }
  if (n >= 6) { // 두 줄 섞기, 곱셈·덧셈 번갈아
    const e = (k) => s.filter((_, i) => i % 2 === k), ar = a => a.every((x, i) => i < 2 || x - a[i - 1] === a[1] - a[0]);
    if (ar(e(0)) && ar(e(1))) P.add(s[n - 2] + (e(n % 2)[1] - e(n % 2)[0]));
    const q = s[2] - s[1]; if (all(i => !i || s[i] === (i % 2 ? 2 * s[i - 1] : s[i - 1] + q))) P.add(n % 2 ? 2 * L : L + q);
  }
  return P;
}
for (const lv of [1, 2, 3, 4]) for (let i = 0; i < N; i++) {
  const q = G.series(lv); uniqueOptions(q, 5);
  assert(q.options.every(x => Number.isInteger(x) && x > 0), JSON.stringify(q));
  const p = solve(q.seq), hit = q.options.filter(o => p.has(o));
  assert.deepEqual(hit, [q.options[q.answer]], JSON.stringify(q) + [...p]);
}

for (const lv of [1, 2, 3]) for (let i = 0; i < N; i++) {
  const q = G.rotation(lv); uniqueOptions(q, 4);
  assert.deepEqual(q.options.map((o, k) => G.isTurn(o.cells, q.shape) ? k : -1).filter(k => k >= 0), [q.answer]);
}

// 전개도: 알려진 11가지만 나오는지 (돌리고 뒤집은 것은 같은 것으로)
const kinds = new Set();
const canon = c => { const o = []; for (const s of [c, G.mirror(c)]) { let t = s; for (let i = 0; i < 4; i++) { t = G.mirror(t.map(([x, y]) => [y, x])); o.push(JSON.stringify(t)); } } return o.sort()[0]; };
for (let i = 0; i < N; i++) {
  const q = G.netValid(); uniqueOptions(q, 4);
  assert.deepEqual(q.options.map((o, k) => G.isNet(o) ? k : -1).filter(k => k >= 0), [q.answer]);
  kinds.add(canon(q.options[q.answer]));
  const p = G.netOpposite(); uniqueOptions(p, 4);
  assert(!p.options.includes(p.from));
  // 한 줄로 늘어선 칸은 두 칸 건너가 마주 본다 (접기 계산과 별개의 확인)
  const f = p.cells[p.marks.indexOf(p.from)];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const idx = k => p.cells.findIndex(c => c[0] === f[0] + dx * k && c[1] === f[1] + dy * k);
    if (idx(1) >= 0 && idx(2) >= 0) assert.equal(p.options[p.answer], p.marks[idx(2)]);
  }
}
assert.equal(kinds.size, 11, '전개도 종류 ' + kinds.size);

for (let i = 0; i < N; i++) {
  const d = G.digits(3 + i % 4); assert.notDeepEqual(d, d.slice().reverse());
  const s = G.search(); assert.equal(s.row.some(x => s.targets.includes(x)), s.yes); assert.equal(new Set(s.row).size, 5);
}
for (const w of WORDS) { assert.equal(w.length, 7); uniqueOptions(G.verbal(w), 4); assert(![w[1], w[2], w[3]].some(x => [w[4], ...w[5]].includes(x)), w.join()); }
assert.equal(new Set(WORDS.map(w => w[1] + w[3])).size, WORDS.length);
for (const k of Object.keys(G.SETS)) assert.equal(G.SETS[k]([]).length, 8);
console.log('모든 검사 통과');
