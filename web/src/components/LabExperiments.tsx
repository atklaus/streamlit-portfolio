import { submission } from '../api/telemetry';
import { useEffect, useRef, useState } from 'react';
import { ellipseEstimate, focalEllipse, focalEstimate, happyPrime, lifeStep } from '../content/labAlgorithms';
import { lifePresets } from '../content/lifePresets';

const glider = [27, 40, 50, 51, 52];
function boardFrom(size: number, cells: number[]) {
  const board = Array<boolean>(size ** 2).fill(false);
  cells.forEach((i) => {
    board[i] = true;
  });
  return board;
}
export function Life() {
  const [board, setBoard] = useState(() => boardFrom(12, glider));
  const [generation, setGeneration] = useState(0),
    [running, setRunning] = useState(false),
    [active, setActive] = useState(0);
  const [iterations, setIterations] = useState(10),
    [target, setTarget] = useState(0);
  const size = Math.sqrt(board.length);
  const grid = useRef<HTMLDivElement>(null);
  const step = () => {
    setBoard((previous) => lifeStep(previous, size));
    setGeneration((value) => value + 1);
  };
  useEffect(() => {
    if (!running) return;
    if (generation >= target) {
      setRunning(false);
      return;
    }
    const id = window.setTimeout(step, 350);
    return () => window.clearTimeout(id);
  }, [running, generation, target, size]);
  function reset(next: boolean[]) {
    setRunning(false);
    setGeneration(0);
    setBoard(next);
    setActive(0);
    setTarget(0);
  }
  const toggle = (idx: number) => {
    setRunning(false);
    setBoard((old) => old.map((v, i) => (idx === i ? !v : v)));
  };
  const describe = (i: number) => 'Row ' + (Math.floor(i / size) + 1) + ', column ' + ((i % size) + 1);
  function move(event: React.KeyboardEvent, index: number) {
    const delta: Record<string, number> = { ArrowUp: -size, ArrowDown: size, ArrowLeft: -1, ArrowRight: 1 };
    if (!(event.key in delta)) return;
    event.preventDefault();
    const next = (index + delta[event.key] + board.length) % board.length;
    setActive(next);
    (grid.current?.children[next] as HTMLElement)?.focus();
  }
  return (
    <section className="lab-experiment" id="life" aria-labelledby="life-heading">
      <div>
        <h2 id="life-heading">Conway’s Game of Life</h2>
        <p>
          A live cell survives with two or three neighbors. A dead cell becomes live with exactly three. This
          board wraps around its edges.
        </p>
        <div className="lab-controls">
          <button
            className="button button-primary"
            disabled={!running && (!Number.isInteger(iterations) || iterations < 1 || iterations > 100)}
            onClick={() => {
              if (!running && generation >= target) {
                setTarget(generation + iterations);
                submission('game_of_life');
              }
              setRunning(!running);
            }}
          >
            {running ? 'Pause' : 'Run'}
          </button>
          <button className="button" onClick={step} disabled={running}>
            Step
          </button>
          <button className="button" onClick={() => reset(boardFrom(12, glider))}>
            Glider
          </button>
          <button className="button" onClick={() => reset(board.map(() => false))}>
            Clear
          </button>
        </div>
        <div className="cleaner-options">
          <label>
            Iterations
            <input
              type="number"
              min={1}
              max={100}
              value={iterations}
              disabled={running}
              onChange={(e) => {
                setIterations(Number(e.target.value));
                setTarget(0);
              }}
            />
          </label>
          <label>
            Scenario
            <select
              value=""
              onChange={(e) => {
                const [s, cells] = lifePresets[e.target.value];
                reset(boardFrom(s, cells));
              }}
            >
              <option value="" disabled>
                Load a pattern
              </option>
              {Object.keys(lifePresets).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        </div>
        <details>
          <summary>Random board</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              reset(
                Array.from(
                  { length: Number(data.get('size')) ** 2 },
                  () => Math.random() < Number(data.get('prob')),
                ),
              );
            }}
          >
            <div className="cleaner-options">
              <label>
                Board size
                <input required name="size" type="number" min={5} max={100} defaultValue={30} />
              </label>
              <label>
                Start probability
                <input required name="prob" type="number" min={0} max={1} step="any" defaultValue={0.1} />
              </label>
            </div>
            <button className="button button-primary">Create new board</button>
          </form>
        </details>
        <p className="small-muted">
          Toggle cells, then step or run the simulation. Use arrow keys to move and Space to toggle.
        </p>
        <p>
          <strong>Generation {generation}</strong> · {board.filter(Boolean).length} live cells · {size} ×{' '}
          {size}
        </p>
      </div>
      {size <= 16 ? (
        <div
          className="life-grid"
          style={{ gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' }}
          ref={grid}
          role="group"
          aria-label="Life board"
        >
          {board.map((alive, index) => (
            <button
              type="button"
              key={index}
              aria-label={describe(index)}
              aria-pressed={alive}
              tabIndex={active === index ? 0 : -1}
              onFocus={() => setActive(index)}
              onClick={() => toggle(index)}
              onKeyDown={(e) => move(e, index)}
            />
          ))}
        </div>
      ) : (
        <button
          type="button"
          className="life-large"
          aria-label={describe(active)}
          aria-pressed={board[active]}
          onKeyDown={(e) => move(e, active)}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const cell = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(v * size)));
            const idx =
              e.detail === 0
                ? active
                : cell((e.clientY - rect.top) / rect.height) * size +
                  cell((e.clientX - rect.left) / rect.width);
            setActive(idx);
            toggle(idx);
          }}
        >
          <svg viewBox={'0 0 ' + size + ' ' + size} aria-hidden="true">
            <path
              fill="var(--color-accent)"
              d={board
                .map((v, i) => (v ? 'M' + (i % size) + ' ' + Math.floor(i / size) + 'h.94v.94h-.94Z' : ''))
                .join('')}
            />
            <rect
              x={active % size}
              y={Math.floor(active / size)}
              width="1"
              height="1"
              fill="none"
              stroke="currentColor"
              strokeWidth=".28"
            />
          </svg>
        </button>
      )}
    </section>
  );
}

const quickShapes = (offset: number) => [0, offset].map((cx) => ({ cx, cy: 0, a: 3, b: 2, angle: 0 }));
export function Ellipses() {
  const [custom, setCustom] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [result, setResult] = useState(() => ellipseEstimate(3, 2, 2, 2000, 42));
  const [shapes, setShapes] = useState(() => quickShapes(2));
  const scale = Math.min(320 / (result.right - result.left), 160 / (result.top - result.bottom));
  const x = (v: number) => 180 + (v - (result.left + result.right) / 2) * scale;
  const y = (v: number) => 100 - (v - (result.bottom + result.top) / 2) * scale;
  async function simulate(data: FormData) {
    const num = (name: string) => Number(data.get(name));
    setError('');
    setBusy(true);
    try {
      if (custom) {
        const ellipses = [1, 2].map((i) =>
          focalEllipse([num('x' + i), num('y' + i)], [num('u' + i), num('v' + i)], num('w' + i)),
        );
        const response = await fetch('/book-draws.u16');
        if (!response.ok) throw new Error('The text sample is unavailable. Try again.');
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength !== 20000) throw new Error('Unable to load the text sample.');
        setResult(focalEstimate(ellipses, num('draws'), new DataView(bytes)));
        setShapes(ellipses);
      } else {
        setResult(ellipseEstimate(3, 2, num('offset'), num('samples'), num('seed')));
        setShapes(quickShapes(num('offset')));
      }
      submission('ellipses');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="lab-experiment" id="ellipses" aria-labelledby="ellipse-heading">
      <div>
        <h2 id="ellipse-heading">Monte Carlo ellipses</h2>
        <p>
          Estimate overlap by sampling a rectangle around two ellipses. The share of points in both shapes
          estimates the share of the rectangle they cover together.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void simulate(new FormData(e.currentTarget));
          }}
        >
          <div className="cleaner-options">
            <label>
              Experiment
              <select
                disabled={busy}
                value={custom ? 'text' : 'quick'}
                onChange={(e) => {
                  setCustom(e.target.value === 'text');
                  setError('');
                }}
              >
                <option value="quick">Equal ellipses · numeric seed</option>
                <option value="text">Custom foci · War and Peace</option>
              </select>
            </label>
          </div>
          {custom ? (
            <>
              <p>
                Width is the sum of distances to the foci along the boundary. The default unit circles
                approximate π. Each point uses two draws from the original text generator, seeded at 20.
              </p>
              {[1, 2].map((i) => (
                <fieldset key={i}>
                  <legend>Ellipse {i}</legend>
                  <div className="cleaner-options">
                    {['First x', 'First y', 'Second x', 'Second y', 'Width'].map((label, j) => (
                      <label key={label}>
                        {label}
                        <input
                          name={'xyuvw'[j] + i}
                          type="number"
                          required
                          step="any"
                          min={j === 4 ? 0 : -10000}
                          max={10000}
                          defaultValue={j === 4 ? 2 : 1}
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <label className="cleaner-options">
                Random draws
                <input name="draws" required type="number" min={2} max={10000} step={2} defaultValue={5000} />
              </label>
            </>
          ) : (
            <div className="cleaner-options">
              <label>
                Horizontal offset
                <input name="offset" required type="number" min={0} max={8} step={0.25} defaultValue={2} />
              </label>
              <label>
                Samples
                <input name="samples" required type="number" min={100} max={50000} defaultValue={2000} />
              </label>
              <label>
                Seed
                <input name="seed" required type="number" min={0} max={1000000} defaultValue={42} />
              </label>
            </div>
          )}
          <button className="button button-primary" disabled={busy}>
            {busy ? 'Sampling…' : 'Run simulation'}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      </div>
      <div className="lab-visual">
        <svg
          viewBox="0 0 360 200"
          role="img"
          aria-label={'Estimated ellipse overlap ' + result.estimate.toFixed(2) + ' square units'}
        >
          {shapes.map((e, i) => (
            <ellipse
              key={i}
              cx={x(e.cx)}
              cy={y(e.cy)}
              rx={e.a * scale}
              ry={e.b * scale}
              transform={'rotate(' + -e.angle + ' ' + x(e.cx) + ' ' + y(e.cy) + ')'}
              fill="none"
              stroke="currentColor"
            />
          ))}
          {result.points.map((point, i) => (
            <circle
              key={i}
              cx={x(point.x)}
              cy={y(point.y)}
              r={1.6}
              fill={point.inside ? 'var(--color-accent)' : 'var(--color-muted)'}
              opacity={point.inside ? 0.85 : 0.3}
            />
          ))}
        </svg>
        <strong className="lab-result" role="status">
          {result.estimate.toFixed(2)} square units
        </strong>
        <p>
          {result.hits.toLocaleString('en-US')} of {result.n.toLocaleString('en-US')} samples in both
          ellipses. Up to 800 plotted.
        </p>
      </div>
    </section>
  );
}
export function HappyPrime() {
  const [value, setValue] = useState('19'),
    [result, setResult] = useState(() => happyPrime(19)),
    [label, setLabel] = useState(19);
  const [error, setError] = useState('');
  return (
    <section className="lab-experiment" id="happy-prime" aria-labelledby="prime-heading">
      <div>
        <h2 id="prime-heading">Happy Prime</h2>
        <p>
          Repeatedly sum the squares of an integer's digits. A happy number reaches one. Other numbers enter a
          cycle. Primality is a separate property.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            try {
              const n = Number(value);
              const next = happyPrime(n);
              submission('happy_prime');
              setLabel(n);
              setResult(next);
              setError('');
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        >
          <label className="cleaner-options">
            Integer
            <input
              type="number"
              min={1}
              max={1000000000}
              step={1}
              value={value}
              required
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
          <button className="button button-primary">Check number</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="lab-visual">
        <strong className="lab-result" role="status">
          {label} is {result.happy ? 'happy' : 'not happy'} and {result.prime ? 'prime' : 'not prime'}.
        </strong>
        <div className="number-sequence" aria-label="Digit-square sequence">
          {result.sequence.map((item, index) => (
            <span key={index}>
              {index > 0 && <span aria-hidden="true"> → </span>}
              <code>{item}</code>
            </span>
          ))}
        </div>
        <p>{result.happy ? 'The sequence reaches 1.' : 'The sequence repeats a value.'}</p>
      </div>
    </section>
  );
}
