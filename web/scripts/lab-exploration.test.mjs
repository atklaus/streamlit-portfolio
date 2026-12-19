import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
const require = createRequire(import.meta.url);
const { advanceLife, startLife, lifeStep, paint, seededRandom, lensArea, ellipseEstimate, focalEllipse,
  focalEstimate, happyPrime, leastFactor } = require('../.test-build/content/labAlgorithms.js');
const { patterns } = require('../.test-build/content/lifePresets.js');

test('fixed borders, interpolation and exact repeat detection differ from population equality', () => {
  const empty = Array(25).fill(false);
  const line = paint(empty, 0, 2, true);
  assert.deepEqual(line, [true,true,true,...Array(22).fill(false)]);
  assert.deepEqual(paint(line, 2, 0, false), empty);
  assert.equal(lifeStep(line, 5, true)[21], true);
  assert.equal(lifeStep(line, 5, false)[21], false);
  const switched = advanceLife(startLife(line), true);
  assert.equal(switched.births, 2);
  assert.equal(switched.deaths, 2);
  assert.equal(switched.period, 0);
  for (const [name, period] of [['Block',1], ['Single blinker',2], ['Pulsar',3]]) {
    const [size, cells] = patterns[name];
    let state = startLife(Array.from({length:size**2}, (_, i) => cells.includes(i)));
    for (let i = 0; i < 120; i++) state = advanceLife(state, true);
    assert.equal(state.period, period);
    assert.equal(state.recent.length, 16);
    assert.equal(state.history.length, 100);
  }
  const seeded = () => Array.from({length:100}, seededRandom(19));
  assert.deepEqual(seeded(), seeded());
});

test('sampling playback uses real prefixes with bounded data and an independent exact area', () => {
  assert.equal(lensArea(3, 2, 0), Math.PI * 6);
  assert.equal(lensArea(3, 2, 6), 0);
  assert.equal(lensArea(3, 2, 8), 0);
  assert.equal(lensArea(3, 2, -2), lensArea(3, 2, 2));
  assert.ok(Math.abs(lensArea(1, 1, 1) - (2 * Math.PI / 3 - Math.sqrt(3) / 2)) < 1e-12);
  const run = ellipseEstimate(3, 2, 2, 50000, 42);
  assert.ok(run.progress.length <= 100 && run.points.length <= 800);
  for (const prefix of run.progress.slice(0,3)) {
    const measured = ellipseEstimate(3, 2, 2, prefix.n, 42);
    assert.equal(prefix.hits, measured.hits);
    assert.equal(prefix.estimate, measured.estimate);
  }
  const bytes = readFileSync('public/book-draws.u16');
  const book = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const circle = focalEllipse([1,1],[1,1],2);
  const historical = focalEstimate([circle,circle],5000,book);
  assert.deepEqual(historical.progress.at(-1), {n:2500,hits:486,estimate:3.1104});
  assert.equal(historical.progress[2].hits,focalEstimate([circle,circle],150,book).hits);
  assert.throws(() => focalEstimate([circle],5000,book));
  assert.throws(() => focalEstimate([circle,circle],10002,book));
  assert.throws(() => ellipseEstimate(3,2,2,50001,42));
  assert.throws(() => focalEllipse([1,1],[1,1],Number.MIN_VALUE));
});

test('digit paths end at one or at the first repeat, including boundary inputs', () => {
  assert.deepEqual(happyPrime(19).sequence,[19,82,68,100,1]);
  assert.deepEqual(happyPrime(4).sequence,[4,16,37,58,89,145,42,20,4]);
  assert.equal(leastFactor(49),7);
  assert.equal(leastFactor(97),null);
  assert.deepEqual(happyPrime(1_000_000_000).sequence,[1_000_000_000,1]);
  assert.throws(() => happyPrime(1_000_000_001));
  assert.throws(() => happyPrime(NaN));
  for (let n = 1; n <= 500; n++) {
    const {sequence, happy} = happyPrime(n);
    assert.equal(new Set(sequence.slice(0,-1)).size,sequence.length-1);
    assert.equal(happy ? sequence.at(-1) === 1 : sequence.slice(0,-1).includes(sequence.at(-1)),true);
  }
});

test('switching fragments keeps the board, runs the book example and compares paths', async t => {
  const dom = new JSDOM('<main></main>', {url:'https://preview.invalid/lab#life'});
  const {window} = dom;
  Object.assign(globalThis, {window, document:window.document, FormData:window.FormData, IS_REACT_ACT_ENVIRONMENT:true});
  const bytes = readFileSync('public/book-draws.u16');
  const network = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, '/book-draws.u16');
    return new Response(bytes);
  });
  const React = require('react');
  const {createRoot} = require('react-dom/client');
  const {Lab} = require('../.test-build/components/LabPage.js');
  const main = document.querySelector('main');
  const root = createRoot(main);
  await React.act(async () => root.render(React.createElement(Lab)));
  const button = text => [...main.querySelectorAll('button')].find(item => item.textContent === text);
  const click = async item => React.act(async () => item.click());
  const select = async (selector, value) => React.act(async () => {
    const field = main.querySelector(selector);
    field.value = value;
    field.dispatchEvent(new window.Event('change',{bubbles:true}));
  });
  const navigate = async id => React.act(async () => {
    window.history.replaceState(null,'', '#' + id);
    window.dispatchEvent(new window.Event('hashchange'));
  });
  await select('#life select','Pulsar');
  for (let i = 0; i < 3; i++) await click(button('Step'));
  assert.match(main.textContent,/Repeats every 3 generations/);
  await navigate('ellipses');
  assert(main.querySelector('#life').parentElement.hidden);
  await select('#ellipses select','text');
  await click(button('Run simulation'));
  assert.equal(main.querySelector('#ellipses .lab-result').textContent,'3.11 square units');
  await click(button('Run simulation'));
  assert.equal(network.mock.calls.length,1);
  await navigate('happy-prime');
  await click(button('Pin 19 to compare'));
  await click(main.querySelector('.prime-grid button:nth-child(4)'));
  assert.match(main.querySelector('.prime-comparison').textContent,/never meet/);
  await navigate('main');
  assert(!main.querySelector('#happy-prime').parentElement.hidden);
  await navigate('');
  assert(!main.querySelector('#life').parentElement.hidden);
  await navigate('life');
  assert(!main.querySelector('#life').parentElement.hidden);
  assert.match(main.querySelector('#life').textContent,/Generation 3/);
  await React.act(async () => root.unmount());
  window.close();
});
