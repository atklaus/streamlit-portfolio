// Run after npm test builds the TypeScript algorithms. CPU only, excludes painting.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {lifeStep, ellipseEstimate, happyPrime} = require('../.test-build/content/labAlgorithms.js');

function medianMs(fn, n = 51) {
  fn();
  const samples = Array.from({length:n}, () => {
    const start = performance.now();
    fn();
    return performance.now() - start;
  });
  return Number(samples.sort((a,b) => a - b)[Math.floor(n/2)].toFixed(3));
}

const board = Array.from({length:10000}, (_, i) => i % 5 < 2);
console.log(JSON.stringify({
  life_100_by_100: medianMs(() => lifeStep(board, 100)),
  ellipse_50000: medianMs(() => ellipseEstimate(3, 2, 2, 50000, 42)),
  prime_near_limit: medianMs(() => happyPrime(999999937)),
}));
