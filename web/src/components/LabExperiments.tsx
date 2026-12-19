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
  const liveCells = board.filter(Boolean).length;
  return (
    <section className="lab-experiment" id="life" aria-labelledby="life-heading">
      <div>
        <h2 id="life-heading">Conway's Game of Life</h2>
        <p>
          It's pretty incredible how much complexity you can generate with just a handful of rules.
          Try one of the existing patterns or draw your own and see what happens.
        </p>
        <p>
          A live cell survives if it has two or three live neighbors. An empty cell comes to life if it has
          exactly three. Everything else dies or stays empty. The board wraps around, so cells on opposite
          edges can be neighbors.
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
            {running ? 'Pause' : generation < target ? 'Resume' : 'Run'}
          </button>
          <button className="button" onClick={step} disabled={running}>
            Step
          </button>
          <button className="button" onClick={() => reset(boardFrom(12, glider))}>
            Reset to glider
          </button>
          <button className="button" onClick={() => reset(board.map(() => false))}>
            Clear
          </button>
        </div>
        <div className="cleaner-options">
          <label>
            Generations per run (1–100)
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
            Starting pattern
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
          <summary>Start with a random board</summary>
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
                Cells per side (5–100)
                <input required name="size" type="number" min={5} max={100} defaultValue={30} />
              </label>
              <label>
                Chance each cell starts alive (0–1)
                <input required name="prob" type="number" min={0} max={1} step="any" defaultValue={0.1} />
              </label>
            </div>
            <p>For example, 0.1 gives each cell a 10% chance of starting alive.</p>
            <button className="button button-primary">Create random board</button>
          </form>
        </details>
        <p className="small-muted" id="life-instructions">
          Click a cell to switch it on or off, or use the arrow keys to move and Space to toggle.
          Step advances one generation at a time.
        </p>
        <p>
          <strong>Generation {generation}</strong> · {liveCells} live {liveCells === 1 ? 'cell' : 'cells'} · {size} × {size}
        </p>
      </div>
      {size <= 16 ? (
        <div
          className="life-grid"
          style={{ gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' }}
          ref={grid}
          role="group"
          aria-label="Life board"
          aria-describedby="life-instructions"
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
          aria-describedby="life-instructions"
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
  const [result, setResult] = useState(() => ({
    ...ellipseEstimate(3, 2, 2, 2000, 42),
    source: 'Numeric seed 42',
  }));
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
        const bytes = await fetch('/book-draws.u16')
          .then((response) => response.ok ? response.arrayBuffer() : null)
          .catch(() => null);
        if (bytes?.byteLength !== 20000)
          throw new Error("Couldn't load the War and Peace sequence. Try again or use the numeric seed.");
        setResult({ ...focalEstimate(ellipses, num('draws'), new DataView(bytes)), source: 'War and Peace' });
        setShapes(ellipses);
      } else {
        setResult({
          ...ellipseEstimate(3, 2, num('offset'), num('samples'), num('seed')),
          source: 'Numeric seed ' + num('seed'),
        });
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
        <h2 id="ellipse-heading">Monte Carlo Ellipses</h2>
        <p>
          How would you calculate the overlapping area of two ellipses? One surprisingly simple approach
          is to generate a bunch of random points and count how many land inside both.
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
                <option value="text">Custom ellipses · War and Peace</option>
              </select>
            </label>
          </div>
          {custom ? (
            <>
              <p>
                Pick two focal points for each ellipse. From anywhere on its edge, the distances to those
                two points add up to the width. The defaults give you two identical circles of radius 1,
                so the overlap should be close to π.
              </p>
              {[1, 2].map((i) => (
                <fieldset key={i}>
                  <legend>Ellipse {i}</legend>
                  <div className="cleaner-options">
                    {['Focus 1 x', 'Focus 1 y', 'Focus 2 x', 'Focus 2 y', 'Width'].map((label, j) => (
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
              <div className="cleaner-options">
                <label>
                  Random draws (even numbers from 2 to 10,000)
                  <input name="draws" required type="number" min={2} max={10000} step={2} defaultValue={5000} />
                </label>
              </div>
              <p>
                For the original experiment, I used pairs of characters from <em>War and Peace</em> to
                generate numbers. This version replays the first 10,000 draws from seed 20. Each point
                needs two draws, one for x and one for y.
              </p>
            </>
          ) : (
            <div className="cleaner-options">
              <label>
                Horizontal offset
                <input name="offset" required type="number" min={0} max={8} step={0.25} defaultValue={2} />
              </label>
              <label>
                Points (100–50,000)
                <input name="samples" required type="number" min={100} max={50000} defaultValue={2000} />
              </label>
              <label>
                Numeric seed
                <input name="seed" required type="number" min={0} max={1000000} defaultValue={42} />
              </label>
            </div>
          )}
          {!custom && (
            <p>
              Move the ellipses apart by increasing the offset. Keep the same seed to repeat the random
              sequence or change it to try a different one.
            </p>
          )}
          <button className="button button-primary" disabled={busy}>
            {busy ? 'Sampling…' : 'Run simulation'}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      </div>
      <div className="lab-visual">
        <p>Last estimate · {result.source}</p>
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
          {result.hits.toLocaleString('en-US')} of {result.n.toLocaleString('en-US')}{' '}
          {result.n === 1 ? 'point' : 'points'} landed in both ellipses.
          {' '}The plot shows up to 800 points, with the overlap in green.
        </p>
        <details>
          <summary>How does that give us an area?</summary>
          <p>
            Suppose 25% of the points fall inside both ellipses. We'd estimate that their overlap covers
            about 25% of the rectangle we're sampling from. Multiply that fraction by the area of the
            rectangle and we have our estimate. More points generally give us a better approximation.
          </p>
        </details>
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
          What makes a number happy? Repeatedly square its individual digits and add them together.
          If you eventually get to one, you've found a happy number. If it's also prime, you've found a happy prime.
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
          <div className="cleaner-options">
            <label>
              Whole number (1–1,000,000,000)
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
          </div>
          <button className="button button-primary">Check number</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="lab-visual">
        <strong className="lab-result" role="status">
          {label} is {result.happy ? 'happy' : 'not happy'} and {result.prime ? 'prime' : 'not prime'}.
        </strong>
        <div className="number-sequence" role="group" aria-label="Sum of squared digits at each step">
          {result.sequence.map((item, index) => (
            <span key={index}>
              {index > 0 && <span aria-hidden="true"> → </span>}
              <code>{item}</code>
            </span>
          ))}
        </div>
        <p>
          {label === 19 && 'The first step is 1² + 9² = 82. '}
          {result.happy
            ? 'The sequence reaches 1.'
            : 'Once a number repeats, the sequence loops forever without reaching 1.'}
          {label === 1 && ' A prime has exactly two positive divisors. The number 1 has only one.'}
        </p>
      </div>
    </section>
  );
}
