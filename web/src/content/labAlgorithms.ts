export function lifeStep(board: boolean[], size: number): boolean[] {
  return board.map((alive, index) => {
    const r = Math.floor(index / size),
      c = index % size;
    let count = 0;
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        if (x !== 0 || y !== 0)
          count += Number(board[((r + y + size) % size) * size + ((c + x + size) % size)]);
      }
    return count === 3 || (alive && count === 2);
  });
}
export function happyPrime(n: number) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 1_000_000_000)
    throw new Error('Enter a whole number from 1 through 1,000,000,000.');
  let prime = n > 1;
  for (let i = 2; i * i <= n && prime; i++) if (n % i === 0) prime = false;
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
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const left = Math.min(-a, offset - a),
    right = Math.max(a, offset + a),
    area = (right - left) * 2 * b;
  const points: { x: number; y: number; inside: boolean }[] = [];
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const x = left + (right - left) * random(),
      y = -b + 2 * b * random();
    const inside = (x / a) ** 2 + (y / b) ** 2 <= 1 && ((x - offset) / a) ** 2 + (y / b) ** 2 <= 1;
    if (inside) hits++;
    if (i < 800) points.push({ x, y, inside });
  }
  return { points, hits, estimate: (area * hits) / n, left, right, bottom: -b, top: b, n };
}

export type Focus = [number, number];
export function focalEllipse(first: Focus, second: Focus, width: number) {
  const dx = second[0] - first[0],
    dy = second[1] - first[1],
    distance = Math.hypot(dx, dy);
  if (
    ![...first, ...second, width].every((v) => Number.isFinite(v) && Math.abs(v) <= 10000) ||
    width <= distance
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
  const points: { x: number; y: number; inside: boolean }[] = [];
  const n = iterations / 2;
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const x = left + (stream.getUint16(i * 4, true) / 1000) * (right - left);
    const y = bottom + (stream.getUint16(i * 4 + 2, true) / 1000) * (top - bottom);
    const inside = ellipses.every(
      (e) =>
        Math.hypot(x - e.first[0], y - e.first[1]) + Math.hypot(x - e.second[0], y - e.second[1]) <= e.width,
    );
    if (inside) hits++;
    if (i < 800) points.push({ x, y, inside });
  }
  return {
    points,
    hits,
    n,
    estimate: (hits / n) * (right - left) * (top - bottom),
    left,
    right,
    bottom,
    top,
  };
}
