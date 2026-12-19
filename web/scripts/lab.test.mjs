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

import {readFileSync} from 'node:fs';
const {focalEllipse, focalEstimate} = require('../.test-build/content/labAlgorithms.js');
const {lifePresets} = require('../.test-build/content/lifePresets.js');
test('War and Peace default gives the same hits as the original seed-20 Python simulation',()=>{
  const bytes=readFileSync('public/book-draws.u16');
  const draws=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const unit=focalEllipse([1,1],[1,1],2);
  const result=focalEstimate([unit,unit],5000,draws);
  assert.equal(result.hits,486);
  assert.equal(result.estimate.toFixed(2),'3.11');
  assert.equal(focalEstimate([unit,focalEllipse([7,8],[8,9],2)],5000,draws).hits,0);
  assert.throws(()=>focalEllipse([0,0],[1,1],1));
  assert.throws(()=>focalEstimate([unit,unit],5,draws));
});
test('all legacy patterns have valid cells and the beacon repeats',()=>{
  assert.equal(Object.keys(lifePresets).length,6);
  for (const [name,[size,live]] of Object.entries(lifePresets)){
    const board=Array(size*size).fill(false);
    live.forEach(i=>{assert.ok(i>=0&&i<board.length);board[i]=true;});
    const next=lifeStep(board,size);
    if(name==='Beacon') assert.deepEqual(lifeStep(next,size),board);
  }
  assert.equal(lifePresets['Glider gun'][1].length,36);
});
