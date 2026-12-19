import { useEffect, useRef, useState } from 'react';
import { submission } from '../api/telemetry';
import { ellipseEstimate, focalEllipse, focalEstimate, lensArea } from '../content/labAlgorithms';

function quickRun(a: number, b: number, offset: number, samples: number, seed: number) {
  return {
    source: 'Numeric seed ' + seed,
    result: ellipseEstimate(a, b, offset, samples, seed),
    shapes: [0, offset].map(cx => ({cx, cy: 0, a, b, angle: 0})),
    reference: lensArea(a, b, offset),
  };
}

function textRun(data: FormData, book: DataView) {
  const num = (key: string) => Number(data.get(key));
  const shapes = [1, 2].map(i =>
    focalEllipse([num('x' + i), num('y' + i)], [num('u' + i), num('v' + i)], num('w' + i)));
  const [first, second] = shapes;
  const identical = first.cx === second.cx && first.cy === second.cy &&
    first.a === second.a && first.b === second.b && first.angle === second.angle;
  return {
    source: 'War and Peace',
    result: focalEstimate(shapes, num('draws'), book),
    shapes,
    reference: identical ? Math.PI * first.a * first.b : null,
  };
}

type Run = ReturnType<typeof quickRun> | ReturnType<typeof textRun>;
const format = (n: number) => n.toLocaleString('en-US');

function Convergence({run, frame}: {run: Run; frame: number}) {
  const {result, reference} = run;
  const values = result.progress;
  const highest = Math.max(0.01, reference ?? 0, ...values.map(item => item.estimate));
  const x = (n: number) => 44 + n * 306 / result.n;
  const y = (n: number) => 84 - n * 68 / highest;
  const now = values[frame];
  return <figure className="lab-convergence">
    <figcaption>Estimated area by number of points</figcaption>
    <svg viewBox="0 0 360 112" role="img" aria-label={'Estimate at ' + now.n + ' points is ' + now.estimate.toFixed(2)}>
      <path d="M44 12V84H350" fill="none" stroke="var(--color-muted)" strokeWidth=".8"/>
      <text x="38" y="20" textAnchor="end">{highest >= 10000 ? highest.toExponential(0) : Number(highest.toPrecision(3))}</text>
      <text x="38" y="87" textAnchor="end">0</text>
      <text x="44" y="103">0</text>
      <text x="350" y="103" textAnchor="end">{format(result.n)}</text>
      {reference !== null && <line x1="44" x2="350" y1={y(reference)} y2={y(reference)}
        stroke="currentColor" strokeDasharray="5 4"/>}
      <polyline points={values.slice(0, frame + 1).map(item => x(item.n) + ',' + y(item.estimate)).join(' ')}
        fill="none" stroke="var(--color-accent)" strokeWidth="1.8"/>
      <circle cx={x(now.n)} cy={y(now.estimate)} r="3" fill="var(--color-accent)"/>
    </svg>
    {reference !== null && <p>Dashed line · Calculated area {reference.toFixed(3)} · Absolute difference {Math.abs(reference - now.estimate).toFixed(3)}</p>}
  </figure>;
}

type PlotProps = {
  run: Run; frame: number; custom: boolean;
  changeOffset: (offset: number) => void;
  changeFocus: (handle: number, x: number, y: number) => void;
};

function Plot({run, frame, custom, changeOffset, changeFocus}: PlotProps) {
  const {result, shapes} = run;
  const {left, right, bottom, top} = result;
  const [handle, setHandle] = useState(0);
  const foci = shapes.flatMap(e => 'first' in e ? [e.first, e.second] : []);
  const marker = foci[handle] ?? [shapes[1].cx, 0];
  // Freeze the projection while dragging. Refit the sampling rectangle on release.
  const viewport = custom
    ? {scale: Math.min(320 / (right - left), 164 / (top - bottom)), cx: (left + right) / 2, cy: (top + bottom) / 2}
    : {scale: 20, cx: 4, cy: 0};
  const [drag, setDrag] = useState<(typeof viewport & {pointer: number}) | null>(null);
  const {scale, cx, cy} = drag ?? viewport;
  const x = (v: number) => 180 + (v - cx) * scale;
  const y = (v: number) => 100 - (v - cy) * scale;
  const shape = (i: number) => {
    const e = shapes[i];
    return <ellipse cx={x(e.cx)} cy={y(e.cy)} rx={e.a * scale} ry={e.b * scale}
      transform={'rotate(' + -e.angle + ' ' + x(e.cx) + ' ' + y(e.cy) + ')'}/>;
  };
  const end = result.progress[frame].n;
  const paths = ['', ''];
  for (const point of result.points) {
    if (point.sample > end) break;
    paths[Number(point.inside)] += 'M' + x(point.x).toFixed(2) + ' ' + y(point.y).toFixed(2) + 'h.01';
  }
  return <>
    {custom && <div className="cleaner-options">
      <label>Drag a focal point
        <select value={handle} onChange={event => setHandle(Number(event.target.value))}>
          {foci.map((_, i) => <option key={i} value={i}>Ellipse {Math.floor(i / 2) + 1} · Focus {i % 2 + 1}</option>)}
        </select>
      </label>
    </div>}
    <svg viewBox="0 0 360 200" role="img"
    aria-label={'Overlap of two ellipses. ' + result.progress[frame].hits + ' of ' + end + ' points inside both.'}>
    <rect x={x(left)} y={y(top)} width={(right - left) * scale} height={(top - bottom) * scale}
      stroke="var(--color-muted)" strokeDasharray="2 3" fill="var(--color-surface)"/>
    <defs><clipPath id="ellipse-overlap">{shape(0)}</clipPath></defs>
    <g clipPath="url(#ellipse-overlap)" fill="var(--color-accent-soft)">{shape(1)}</g>
    <g strokeLinecap="round" strokeWidth="2.7">
      <path d={paths[0]} opacity=".34" stroke="var(--color-muted)"/>
      <path d={paths[1]} opacity=".85" stroke="var(--color-accent)"/>
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.4">
      {shape(0)}
      <g strokeDasharray="6 3">{shape(1)}</g>
    </g>
    {foci.map(([fx, fy], i) => <circle key={i} cx={x(fx)} cy={y(fy)} r={3} fill="currentColor" stroke="var(--color-surface)"/>)}
    <g className="ellipse-handle" transform={'translate(' + x(marker[0]) + ' ' + y(marker[1]) + ')'}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({...viewport, pointer: event.pointerId});
      }}
      onPointerMove={event => {
        if (drag?.pointer !== event.pointerId) return;
        const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
        if (!matrix) return;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        const newX = (point.x - x(0)) / scale;
        if (custom) {
          changeFocus(handle, newX, (y(0) - point.y) / scale);
        } else {
          changeOffset(Math.max(0, Math.min(8, Math.round(newX * 4) / 4)));
        }
      }}
      onLostPointerCapture={() => setDrag(null)}>
      <circle r="17" fill="transparent"/>
      <circle r="10" stroke="var(--color-surface)" strokeWidth="2" fill="var(--color-accent)"/>
      <path d="M-6 0H6M-3 -3L-6 0L-3 3M3 -3L6 0L3 3" fill="none" stroke="var(--color-background)" strokeWidth="1.5"/>
      {custom && <path d="M0 -5V5" stroke="var(--color-background)" strokeWidth="1.5"/>}
    </g>
  </svg></>;
}

export function Ellipses({ visible }: {visible: boolean}) {
  const [custom, setCustom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [run, setRun] = useState<Run | null>(() => quickRun(3, 2, 2, 2000, 42));
  const [position, setPosition] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const book = useRef<DataView | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const last = run ? run.result.progress.length - 1 : 0;
  const frame = position ?? last;
  const current = run?.result.progress[frame];
  useEffect(() => {
    if (!playing) return;
    if (!visible || frame >= last) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setPosition(frame + 1), 90 / speed);
    return () => window.clearTimeout(timer);
  }, [frame, last, playing, speed, visible]);
  function update(next: Run | null) {
    setRun(next);
    setPosition(null);
    setPlaying(false);
  }
  async function simulate(target: HTMLFormElement, submitted: boolean) {
    const data = new FormData(target);
    const num = (name: string) => Number(data.get(name));
    setError('');
    if (!target.checkValidity()) return update(null);
    try {
      if (custom) {
        if (!book.current) {
          if (!submitted) return;
          setBusy(true);
          const bytes = await fetch('/book-draws.u16')
            .then(response => response.ok ? response.arrayBuffer() : null)
            .catch(() => null);
          if (bytes?.byteLength !== 20000)
            throw new Error("Couldn't load the War and Peace sequence. Try again or use the numeric seed.");
          book.current = new DataView(bytes);
        }
        update(textRun(data, book.current));
      } else {
        update(quickRun(num('a'), num('b'), num('offset'), num('samples'), num('seed')));
      }
      if (submitted) submission('ellipses');
    } catch (err) {
      update(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const offset = (value: number) => {
    const target = form.current!;
    const field = target.elements.namedItem('offset') as HTMLInputElement;
    if (field.valueAsNumber === value) return;
    field.value = String(value);
    void simulate(target, false);
  };
  function changeFocus(handle: number, x: number, y: number) {
    const target = form.current!;
    const suffix = String(Math.floor(handle / 2) + 1);
    const field = (name: string) => target.elements.namedItem(name + suffix) as HTMLInputElement;
    const [horizontal, vertical, otherX, otherY] = handle % 2 ? 'uvxy' : 'xyuv';
    const coordinate = (value: number) => Math.max(-10000, Math.min(10000, Number(value.toPrecision(6))));
    const nextX = coordinate(x), nextY = coordinate(y);
    // Keep both inputs valid throughout a pointer gesture.
    const distance = Math.hypot(nextX - field(otherX).valueAsNumber, nextY - field(otherY).valueAsNumber);
    if (distance >= field('w').valueAsNumber) return;
    field(horizontal).value = String(nextX);
    field(vertical).value = String(nextY);
    void simulate(target, false);
  }
  return <section className="lab-experiment" id="ellipses" aria-labelledby="ellipse-heading">
    <div>
      <h2 id="ellipse-heading">Monte Carlo Ellipses</h2>
      <p>How would you calculate the overlapping area of two ellipses? One surprisingly simple approach is to generate a bunch of random points and count how many land inside both.</p>
      <form ref={form} onSubmit={event => {
        event.preventDefault();
        void simulate(event.currentTarget, true);
      }} onInput={event => {
        if (event.target instanceof window.HTMLInputElement) void simulate(event.currentTarget, false);
      }}>
        <div className="cleaner-options">
          <label>Experiment
            <select disabled={busy} value={custom ? 'text' : 'quick'} onChange={event => {
              const next = event.target.value === 'text';
              setCustom(next);
              update(next ? null : quickRun(3, 2, 2, 2000, 42));
              setError('');
            }}>
              <option value="quick">Equal ellipses · numeric seed</option>
              <option value="text">Custom ellipses · War and Peace</option>
            </select>
          </label>
        </div>
        {custom ? <>
          <p>Pick two focal points for each ellipse. From anywhere on its edge, the distances to those two points add up to the width. The defaults give you two identical circles of radius 1.</p>
          {[1, 2].map(i => <fieldset key={i} disabled={busy}>
            <legend>Ellipse {i}</legend>
            <div className="cleaner-options">
              {['Focus 1 x', 'Focus 1 y', 'Focus 2 x', 'Focus 2 y', 'Width'].map((label, j) =>
                <label key={label}>{label}
                  <input name={'xyuvw'[j] + i} type="number" required step="any"
                    min={j === 4 ? 0 : -10000} max={10000} defaultValue={j === 4 ? 2 : 1}/>
                </label>)}
            </div>
          </fieldset>)}
          <div className="cleaner-options">
            <label>Random draws (even numbers from 2 to 10,000)
              <input name="draws" disabled={busy} required type="number" min={2} max={10000} step={2} defaultValue={5000}/>
            </label>
          </div>
          <p>I used pairs of characters from <em>War and Peace</em> to generate numbers. This replays the first 10,000 draws from seed 20. Each point needs two draws.</p>
        </> : <>
          <div className="cleaner-options">
            <label>Horizontal offset<input name="offset" required type="number" min={0} max={8} step={0.25} defaultValue={2}/></label>
            <label>Points (100–50,000)<input name="samples" required type="number" min={100} max={50000} defaultValue={2000}/></label>
            <label>Numeric seed<input name="seed" required type="number" min={0} max={1000000} defaultValue={42}/></label>
          </div>
          <div className="cleaner-options">
            <label>Horizontal radius<input name="a" type="number" required min={0.5} max={4} step={0.25} defaultValue={3}/></label>
            <label>Vertical radius<input name="b" type="number" required min={0.5} max={4} step={0.25} defaultValue={2}/></label>
          </div>
          <p>Drag the center of the dashed ellipse or change the offset. Keep the same seed to repeat the random sequence.</p>
        </>}
        <button className="button button-primary" disabled={busy}>{busy ? 'Sampling…' : 'Run simulation'}</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </div>
    <div className="lab-visual ellipse-visual">
      {run && current ? <>
        <p>{run.source}</p>
        <Plot run={run} frame={frame} custom={custom} changeOffset={offset} changeFocus={changeFocus}/>
        <strong className="lab-result" role="status" aria-live={playing ? 'off' : 'polite'}>
          {current.estimate.toFixed(2)} square units
        </strong>
        <p>{format(current.hits)} of {format(current.n)} {current.n === 1 ? 'point' : 'points'} landed in both ellipses. The plot shows up to 800 points, with hits in green.</p>
        {last > 0 && <div className="lab-controls ellipse-play">
          <button type="button" className="button" onClick={() => {
            if (frame === last) setPosition(0);
            setPlaying(!playing);
          }}>{playing ? 'Pause sampling' : frame === last ? 'Replay sampling' : 'Resume sampling'}</button>
          <input type="range" min={0} max={last} value={frame} aria-label="Sampling progress"
            aria-valuetext={format(current.n) + ' points'} onChange={event => {setPosition(Number(event.target.value)); setPlaying(false);}}/>
          <select aria-label="Playback speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
            {[0.5, 1, 2, 4].map(n => <option key={n} value={n}>{n}×</option>)}
          </select>
        </div>}
        <Convergence run={run} frame={frame}/>
        <details>
          <summary>How does that give us an area?</summary>
          <p>Multiply the fraction inside both ellipses by the area of the dotted rectangle. More points usually help, but a particular step can move the estimate further away.</p>
          <p>{custom
            ? 'The book sequence is deterministic. When the ellipses coincide I can check the answer against π times the two radii.'
            : 'Dividing x and y by the two radii turns these ellipses into unit circles. I calculate the lens where the circles meet and scale its area back up.'}</p>
        </details>
      </> : <p>{busy ? 'Loading the book sequence…' : custom ? 'Run the example to compare your estimate with π for the default circles.' : 'Enter valid values to update the plot.'}</p>}
    </div>
  </section>;
}
