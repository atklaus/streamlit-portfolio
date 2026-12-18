export function lifeStep(board: boolean[], size: number): boolean[] {
  return board.map((alive, index) => {
    const r = Math.floor(index / size), c = index % size;
    let count = 0;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      if (x !== 0 || y !== 0) count += Number(board[((r + y + size) % size) * size + (c + x + size) % size]);
    }
    return count === 3 || (alive && count === 2);
  });
}
export function happyPrime(n: number) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 1_000_000_000) throw new Error('Enter a whole number from 1 through 1,000,000,000.');
  let prime = n > 1;
  for (let i = 2; i * i <= n && prime; i++) if (n % i === 0) prime = false;
  const sequence = [n], seen = new Set([n]);
  let value = n;
  while (value !== 1) {
    value = String(value).split('').reduce((sum, digit) => sum + Number(digit)**2, 0);
    sequence.push(value);
    if (seen.has(value)) break;
    seen.add(value);
  }
  return { prime, happy: value === 1, sequence };
}
export function ellipseEstimate(a: number, b: number, offset: number, n: number, seed: number) {
  if (![a,b,offset].every(Number.isFinite) || a < .5 || a > 4 || b < .5 || b > 4 || Math.abs(offset) > 8 ||
      !Number.isInteger(n) || n < 100 || n > 50000 || !Number.isSafeInteger(seed)) throw new Error('Choose parameters within the indicated ranges.');
  let state = seed >>> 0;
  const random = () => { state = (Math.imul(1664525,state) + 1013904223) >>> 0; return state / 4294967296; };
  const left = Math.min(-a, offset-a), right = Math.max(a,offset+a), area = (right-left)*2*b;
  const points: {x:number;y:number;inside:boolean}[] = [];
  let hits = 0;
  for(let i=0;i<n;i++){
    const x=left+(right-left)*random(),y=-b+2*b*random();
    const inside = (x/a)**2+(y/b)**2 <= 1 && ((x-offset)/a)**2+(y/b)**2 <= 1;
    if(inside) hits++;
    if(i<800) points.push({x,y,inside});
  }
  return {points,hits,estimate:area*hits/n, left,right, bottom:-b,top:b,n};
}
