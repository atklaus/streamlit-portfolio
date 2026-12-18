import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { lifeStep, happyPrime, ellipseEstimate } = require('../.test-build/content/labAlgorithms.js');
test('Life oscillator returns to its starting state; empty stays empty', () => {
  const board = Array(25).fill(false); for (const index of [11,12,13]) board[index] = true;
  assert.deepEqual(lifeStep(lifeStep(board,5),5),board);
  assert.deepEqual(lifeStep(Array(25).fill(false),5),Array(25).fill(false));
});
test('Happy Prime handles 1, prime, composite, cycle and invalid input', () => {
  assert.deepEqual(happyPrime(1), {prime:false,happy:true,sequence:[1]});
  assert.equal(happyPrime(19).prime,true); assert.equal(happyPrime(19).happy,true);
  assert.equal(happyPrime(4).happy,false); assert.equal(happyPrime(4).prime,false);
  assert.throws(()=>happyPrime(-1)); assert.throws(()=>happyPrime(2.5));
});
test('Monte Carlo is reproducible, disjoint is zero, identical estimates ellipse area', () => {
  assert.deepEqual(ellipseEstimate(3,2,2,1000,42),ellipseEstimate(3,2,2,1000,42));
  assert.equal(ellipseEstimate(3,2,8,1000,42).estimate,0);
  assert.ok(Math.abs(ellipseEstimate(3,2,0,50000,42).estimate-6*Math.PI)<.3);
});
