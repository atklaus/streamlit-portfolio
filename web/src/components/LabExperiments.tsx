import { useEffect, useRef, useState } from 'react';
import { submission } from '../api/telemetry';
import { advanceLife, paint, seededRandom, startLife } from '../content/labAlgorithms';
import { patterns } from '../content/lifePresets';

function boardFrom([size, cells]: [number, number[]]) {
  const board = Array<boolean>(size ** 2).fill(false);
  cells.forEach(i => { board[i] = true; });
  return board;
}

export function Life({ visible }: {visible: boolean}) {
  const [state, setState] = useState(() => startLife(boardFrom(patterns.Glider)));
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState(0);
  const [iterations, setIterations] = useState('10');
  const [target, setTarget] = useState(0);
  const [speed, setSpeed] = useState(3);
  const [wrap, setWrap] = useState(true);
  const { board, generation, history, births, deaths, period } = state;
  const size = Math.sqrt(board.length);
  const grid = useRef<HTMLDivElement>(null);
  const stroke = useRef<{pointer: number; last: number; alive: boolean} | null>(null);
  const step = () => setState(previous => advanceLife(previous, wrap));

  useEffect(() => {
    if (!running) return;
    if (!visible || generation >= target) {
      setRunning(false);
      return;
    }
    const id = window.setTimeout(() => setState(previous => advanceLife(previous, wrap)), 1000 / speed);
    return () => window.clearTimeout(id);
  }, [running, generation, target, wrap, speed, visible]);

  function reset(next: boolean[]) {
    setRunning(false);
    setState(startLife(next));
    setActive(0);
    setTarget(0);
  }
  function draw(from: number, to: number, alive: boolean) {
    setRunning(false);
    setTarget(0);
    setActive(to);
    setState(previous => startLife(paint(previous.board, from, to, alive)));
  }
  const describe = (i: number) => 'Row ' + (Math.floor(i / size) + 1) + ', column ' + ((i % size) + 1);
  function move(event: React.KeyboardEvent, index: number) {
    const delta: Record<string, number> = { ArrowUp: -size, ArrowDown: size, ArrowLeft: -1, ArrowRight: 1 };
    if (!Object.hasOwn(delta, event.key)) return;
    event.preventDefault();
    const next = (index + delta[event.key] + board.length) % board.length;
    setActive(next);
    (grid.current?.children[next] as HTMLElement)?.focus();
  }

  function locate(event: React.PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const cell = (v: number) => Math.max(0, Math.min(size - 1, Math.floor(v * size)));
    return cell((event.clientY - rect.top) / rect.height) * size + cell((event.clientX - rect.left) / rect.width);
  }
  const drawing = {
    onPointerDown(event: React.PointerEvent<HTMLElement>) {
      if (event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      const index = locate(event);
      stroke.current = { pointer: event.pointerId, last: index, alive: !board[index] };
      event.currentTarget.setPointerCapture(event.pointerId);
      ((grid.current?.children[index] as HTMLElement) || event.currentTarget).focus({preventScroll: true});
      draw(index, index, !board[index]);
    },
    onPointerMove(event: React.PointerEvent<HTMLElement>) {
      const current = stroke.current;
      if (!current || current.pointer !== event.pointerId) return;
      const index = locate(event);
      if (index === current.last) return;
      draw(current.last, index, current.alive);
      current.last = index;
    },
    onLostPointerCapture() { stroke.current = null; },
  };
  // Native keyboard and assistive technology clicks have no pointer-down.
  const activate = (index: number, event: React.MouseEvent) => {
    if (event.detail === 0) draw(index, index, !board[index]);
  };
  const liveCells = history[history.length - 1];
  const highest = Math.max(1, ...history);
  const count = Number(iterations);
  return <section className="lab-experiment life-experiment" id="life" aria-labelledby="life-heading">
    <div>
      <h2 id="life-heading">Conway's Game of Life</h2>
      <p>It's pretty incredible how much complexity you can generate with just a handful of rules. Try a pattern or draw your own.</p>
      <div className="lab-controls">
        <button className="button button-primary" disabled={!running && (!Number.isInteger(count) || count < 1 || count > 100)}
          onClick={() => {
            if (!running && generation >= target) {
              setTarget(generation + count);
              submission('game_of_life');
            }
            setRunning(!running);
          }}>
          {running ? 'Pause' : generation < target ? 'Resume' : 'Run'}
        </button>
        <button className="button" onClick={step} disabled={running}>Step</button>
        <button className="button" onClick={() => reset(state.initial)}>Restart</button>
        <button className="button" onClick={() => reset(board.map(() => false))}>Clear</button>
      </div>
      <div className="cleaner-options">
        <label>Starting pattern
          <select value="" onChange={event => reset(boardFrom(patterns[event.target.value]))}>
            <option value="" disabled>Load a pattern</option>
            {Object.keys(patterns).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>Generations per run (1–100)
          <input type="number" min={1} max={100} value={iterations} disabled={running}
            onChange={event => { setIterations(event.target.value); setTarget(0); }}/>
        </label>
      </div>
      <div className="cleaner-options">
        <label>Speed · {speed} per second
          <input type="range" min={1} max={15} value={speed} onChange={event => setSpeed(Number(event.target.value))}/>
        </label>
        <label>Edges
          <select value={wrap ? 'wrap' : 'bounded'} onChange={event => {
            setWrap(event.target.value === 'wrap'); reset(board);
          }}>
            <option value="wrap">Wrap around</option>
            <option value="bounded">Fixed boundary</option>
          </select>
        </label>
      </div>
      <details>
        <summary>Start with a random board</summary>
        <form onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const density = Number(data.get('prob'));
          const random = data.get('life-seed') ? seededRandom(Number(data.get('life-seed'))) : Math.random;
          reset(Array.from({length: Number(data.get('size')) ** 2}, () => random() < density));
        }}>
          <div className="cleaner-options">
            <label>Cells per side (5–100)<input required name="size" type="number" min={5} max={100} defaultValue={30}/></label>
            <label>Chance each cell starts alive (0–1)
              <input required name="prob" type="number" min={0} max={1} step="any" defaultValue={0.1}/>
            </label>
            <label>Seed to repeat a board (optional)
              <input type="number" name="life-seed" min={0} max={1000000}/>
            </label>
          </div>
          <button className="button button-primary">Create random board</button>
        </form>
      </details>
      <details>
        <summary>How do the cells change?</summary>
        <p>A live cell survives if it has two or three live neighbors. An empty cell comes to life if it has exactly three. Everything else dies or stays empty. With wrapping on, opposite edges touch.</p>
        <p>I compare the last 16 boards to spot a repeating pattern. Try Pulsar and step through three generations.</p>
        <button className="text-link" onClick={() => reset(boardFrom(patterns.Glider))}>Reset to glider</button>
      </details>
    </div>
    <div className="life-display">
      <p><strong>Generation {generation}</strong> · {liveCells} live {liveCells === 1 ? 'cell' : 'cells'} · {size} × {size}</p>
      {size <= 16 ? (
        <div className="life-grid" style={{ gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' }}
          ref={grid} role="group" aria-label="Life board" aria-describedby="life-instructions" {...drawing}>
          {board.map((alive, index) => <button type="button" key={index}
            aria-label={describe(index)} aria-pressed={alive} tabIndex={active === index ? 0 : -1}
            onFocus={() => setActive(index)} onClick={event => activate(index, event)}
            onKeyDown={event => move(event, index)}/>)}
        </div>
      ) : (
        <button type="button" className="life-large" aria-label={describe(active)}
          aria-describedby="life-instructions" aria-pressed={board[active]}
          onKeyDown={event => move(event, active)} onClick={event => activate(active, event)} {...drawing}>
          <svg viewBox={'0 0 ' + size + ' ' + size} aria-hidden="true">
            <path fill="var(--color-accent)"
              d={board.map((v, i) => (v ? 'M' + (i % size) + ' ' + Math.floor(i / size) + 'h.94v.94h-.94Z' : '')).join('')}/>
            <rect x={active % size} y={Math.floor(active / size)} width="1" height="1"
              fill="none" stroke="currentColor" strokeWidth=".28"/>
          </svg>
        </button>
      )}
      <div className="life-history">
        <p>{births} born · {deaths} died
          {period > 0 && <strong> · {period === 1 ? 'Stable' : 'Repeats every ' + period + ' generations'}</strong>}
        </p>
        {history.length > 1 && <svg viewBox="0 0 200 24" role="img" aria-label={
          'Population over the last ' + history.length + ' boards. Minimum ' + Math.min(...history) + ', maximum ' + Math.max(...history)}>
          <polyline points={history.map((n, i) => [i * 200 / (history.length - 1), 22 - (20 * n / highest)].join(',')).join(' ')}
            fill="none" stroke="var(--color-accent)" strokeWidth="1.5"/>
        </svg>}
      </div>
      <p id="life-instructions">Drag to draw or erase. Use the arrow keys to move and Space to toggle. Editing or changing edges starts a new run at generation zero.</p>
    </div>
  </section>;
}
