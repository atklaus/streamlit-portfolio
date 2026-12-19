export function lifeStep(board: boolean[], size: number, wrap = true): boolean[] {
  return board.map((alive, index) => {
    const r = Math.floor(index / size),
      c = index % size;
    let count = 0;
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        if ((x !== 0 || y !== 0) && (wrap || (r + y >= 0 && r + y < size && c + x >= 0 && c + x < size)))
          count += Number(board[((r + y + size) % size) * size + ((c + x + size) % size)]);
      }
    return count === 3 || (alive && count === 2);
  });
}
export function startLife(board: boolean[]) {
  return {
    board, initial: board, generation: 0, births: 0, deaths: 0, period: 0,
    history: [board.filter(Boolean).length], recent: [board],
  };
}

export function advanceLife(state: ReturnType<typeof startLife>, wrap: boolean) {
  const board = lifeStep(state.board, Math.sqrt(state.board.length), wrap);
  let births = 0, deaths = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== state.board[i]) board[i] ? births++ : deaths++;
  }
  const population = state.history[state.history.length - 1] + births - deaths;
  // Compare complete boards, never just the population. Keep the last 16 for cycle detection.
  const period = 1 + state.recent.findIndex(old => old.every((cell, i) => cell === board[i]));
  return { board, initial: state.initial, generation: state.generation + 1, births, deaths, period,
    history: [...state.history.slice(-99), population], recent: [board, ...state.recent.slice(0, 15)] };
}

export function paint(board: boolean[], from: number, to: number, alive: boolean) {
  const size = Math.sqrt(board.length);
  const x = from % size, y = Math.floor(from / size);
  const dx = to % size - x, dy = Math.floor(to / size) - y;
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  const next = board.slice();
  for (let i = 0; i <= steps; i++) {
    next[Math.round(y + dy * i / steps) * size + Math.round(x + dx * i / steps)] = alive;
  }
  return next;
}

export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function leastFactor(n: number): number | null {
  if (!Number.isSafeInteger(n) || n < 1 || n > 1_000_000_000)
    throw new Error('Enter a whole number from 1 through 1,000,000,000.');
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return i;
  return null;
}

export function happyPrime(n: number) {
  const prime = leastFactor(n) === null && n > 1;
  const sequence = [n],
    seen = new Set([n]);
  let value = n;
  while (value !== 1) {
    value = String(value)
      .split('')
      .reduce((sum, digit) => sum + Number(digit) ** 2, 0);
    sequence.push(value);
    if (seen.has(value)) break;
    seen.add(value);
  }
  return { prime, happy: value === 1, sequence };
}
// Divide x and y by the two radii. The overlap becomes the lens of two
// unit circles separated by |offset| / a. Undo the scaling for the area.
export function lensArea(a: number, b: number, offset: number) {
  const t = Math.min(1, Math.abs(offset) / (2 * a));
  return 2 * a * b * (Math.acos(t) - t * Math.sqrt(1 - t ** 2));
}

function sampleLog(n: number, area: number) {
  const points: { x: number; y: number; inside: boolean; sample: number }[] = [];
  const progress: { n: number; hits: number; estimate: number }[] = [];
  const stride = Math.ceil(n / 800), interval = Math.ceil(n / 100);
  let hits = 0;
  function add(i: number, x: number, y: number, inside: boolean) {
    if (inside) hits++;
    if (i % stride === 0) points.push({ x, y, inside, sample: i + 1 });
    if ((i + 1) % interval === 0 || i + 1 === n)
      progress.push({ n: i + 1, hits, estimate: area * hits / (i + 1) });
  }
  return { add, points, progress };
}

export function ellipseEstimate(a: number, b: number, offset: number, n: number, seed: number) {
  if (
    ![a, b, offset].every(Number.isFinite) ||
    a < 0.5 ||
    a > 4 ||
    b < 0.5 ||
    b > 4 ||
    Math.abs(offset) > 8 ||
    !Number.isInteger(n) ||
    n < 100 ||
    n > 50000 ||
    !Number.isSafeInteger(seed)
  )
    throw new Error('Check that the offset and number of points are in range and the seed is a whole number.');
  const random = seededRandom(seed);
  const left = Math.min(-a, offset - a),
    right = Math.max(a, offset + a),
    area = (right - left) * 2 * b;
  const {add, points, progress} = sampleLog(n, area);
  for (let i = 0; i < n; i++) {
    const x = left + (right - left) * random(),
      y = -b + 2 * b * random();
    const inside = (x / a) ** 2 + (y / b) ** 2 <= 1 && ((x - offset) / a) ** 2 + (y / b) ** 2 <= 1;
    add(i, x, y, inside);
  }
  return { points, progress, ...progress[progress.length - 1], left, right, bottom: -b, top: b };
}

export type Focus = [number, number];
export function focalEllipse(first: Focus, second: Focus, width: number) {
  const dx = second[0] - first[0],
    dy = second[1] - first[1],
    distance = Math.hypot(dx, dy);
  if (
    ![...first, ...second, width].every((v) => Number.isFinite(v) && Math.abs(v) <= 10000) ||
    width <= distance || width ** 2 <= distance ** 2
  )
    throw new Error('Each width must exceed the distance between its two foci. Use values within ±10,000.');
  return {
    first,
    second,
    width,
    cx: (first[0] + second[0]) / 2,
    cy: (first[1] + second[1]) / 2,
    a: width / 2,
    b: Math.sqrt(width ** 2 - distance ** 2) / 2,
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

export function focalEstimate(
  ellipses: ReturnType<typeof focalEllipse>[],
  iterations: number,
  stream: DataView,
) {
  if (
    ellipses.length !== 2 ||
    !Number.isInteger(iterations) ||
    iterations < 2 ||
    iterations > 10000 ||
    iterations % 2 ||
    stream.byteLength < iterations * 2
  )
    throw new Error('Choose an even number of random draws from 2 to 10,000.');
  const foci = ellipses.flatMap((e) => [e.first, e.second]);
  const xs = foci.map(([x]) => x),
    ys = foci.map(([, y]) => y),
    w = Math.max(...ellipses.map((e) => e.width));
  const left = Math.min(...xs) - w,
    right = Math.max(...xs) + w,
    bottom = Math.min(...ys) - w,
    top = Math.max(...ys) + w;
  if (!(right > left && top > bottom))
    throw new Error('The foci are too far from zero for this width. Increase the width or move them closer to zero.');
  const n = iterations / 2;
  const {add, points, progress} = sampleLog(n, (right - left) * (top - bottom));
  for (let i = 0; i < n; i++) {
    const x = left + (stream.getUint16(i * 4, true) / 1000) * (right - left);
    const y = bottom + (stream.getUint16(i * 4 + 2, true) / 1000) * (top - bottom);
    const inside = ellipses.every(
      (e) =>
        Math.hypot(x - e.first[0], y - e.first[1]) + Math.hypot(x - e.second[0], y - e.second[1]) <= e.width,
    );
    add(i, x, y, inside);
  }
  return {
    points, progress, ...progress[progress.length - 1],
    left,
    right,
    bottom,
    top,
  };
}
