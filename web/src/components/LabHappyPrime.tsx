import { useMemo, useRef, useState } from 'react';
import { submission } from '../api/telemetry';
import { happyPrime, leastFactor } from '../content/labAlgorithms';

const presets = [1, 4, 7, 19, 28, 97];
const perPage = 50;
function describe(n: number, result: ReturnType<typeof happyPrime>) {
  return n + ' is ' + (result.happy ? 'happy' : 'not happy') + ' and ' + (result.prime ? 'prime' : 'not prime') + '.';
}

function RangeGrid({choose, selected}: {choose: (n: number) => void; selected: number}) {
  const [first, setFirst] = useState(1);
  const [active, setActive] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const values = useMemo(() => Array.from({length: perPage}, (_, i) => happyPrime(first + i)), [first]);
  const total = values.filter(item => item.prime && item.happy).length;
  const range = first + '–' + (first + perPage - 1);
  const selectedPage = Math.floor((selected - 1) / perPage) * perPage + 1;
  function navigate(event: React.KeyboardEvent, index: number) {
    // Small screens use five columns and larger screens use ten.
    const columns = window.getComputedStyle(event.currentTarget.parentElement!).gridTemplateColumns.split(' ').length;
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns,
      Home: -index, End: perPage - 1 - index,
    };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const next = Math.min(perPage - 1, Math.max(0, index + offsets[event.key]));
    (grid.current?.children[next] as HTMLButtonElement).focus();
  }
  return <section className="prime-range" aria-labelledby="prime-range-heading">
    <h3 id="prime-range-heading">Find the happy primes</h3>
    <p>{range} · {total} happy {total === 1 ? 'prime' : 'primes'}. Choose a number to see its path.</p>
    <div className="lab-controls">
      <button className="button" disabled={first === 1} onClick={() => setFirst(first - perPage)}>Previous 50</button>
      <button className="button" disabled={first + perPage > 1_000_000_000} onClick={() => setFirst(first + perPage)}>Next 50</button>
      {first !== selectedPage && <button className="button" onClick={() => setFirst(selectedPage)}>Show {selected}</button>}
    </div>
    <div className="prime-grid" role="group" aria-label={'Numbers ' + range}
      data-large={first > 9999} ref={grid}>
      {values.map((item, i) => <button type="button" key={i} tabIndex={i === active ? 0 : -1}
        data-happy={item.happy} data-prime={item.prime} aria-pressed={selected === first + i}
        aria-label={describe(first + i, item)} onFocus={() => setActive(i)}
        onKeyDown={event => navigate(event, i)} onClick={() => choose(first + i)}>
        {first + i}
      </button>)}
    </div>
    <p>Shaded numbers are happy. Underlined numbers are prime. A happy prime has both.</p>
  </section>;
}

export function HappyPrime() {
  const [value, setValue] = useState('19');
  const [selected, setSelected] = useState(19);
  const [pinned, setPinned] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const result = useMemo(() => happyPrime(selected), [selected]);
  const factor = leastFactor(selected);
  const {sequence} = result;
  const last = sequence.length - 1;
  const cycle = result.happy ? -1 : sequence.indexOf(sequence[last]);
  function choose(n: number) {
    try {
      happyPrime(n);
      setSelected(n);
      setStep(0);
      setValue(String(n));
      setError('');
    } catch (err) { setError((err as Error).message); }
  }
  const compare = pinned !== null ? happyPrime(pinned) : null;
  const shared = compare?.sequence.find(n => sequence.includes(n));
  return <section className="lab-experiment prime-experiment" id="happy-prime" aria-labelledby="prime-heading">
    <div>
      <h2 id="prime-heading">Happy Prime</h2>
      <p>What makes a number happy? Repeatedly square its individual digits and add them together. If you eventually get to one, you've found a happy number. If it's also prime, you've found a happy prime.</p>
      <form onSubmit={event => {
        event.preventDefault();
        choose(Number(value));
        submission('happy_prime');
      }}>
        <div className="cleaner-options">
          <label>Whole number (1–1,000,000,000)
            <input type="number" min={1} max={1000000000} step={1} required value={value}
              onChange={event => setValue(event.target.value)}/>
          </label>
        </div>
        <div className="lab-controls">
          <button className="button button-primary">Check number</button>
          <button type="button" className="button" onClick={() => choose(1 + Math.floor(Math.random() * 1000))}>Surprise me</button>
        </div>
      </form>
      <div className="prime-presets" role="group" aria-label="Example numbers">
        {presets.map(n => <button type="button" key={n} aria-pressed={selected === n} onClick={() => choose(n)}>{n}</button>)}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
    <div className="lab-visual">
      <strong className="lab-result" role="status">{describe(selected, result)}</strong>
      <div className="number-sequence" role="group" aria-label="Sum of squared digits at each step">
        {sequence.map((item, index) =>
          <span key={index}>{index > 0 && <span aria-hidden="true"> → </span>}
            <button type="button" aria-current={step === index ? 'step' : undefined}
              aria-label={'Step ' + (index + 1) + ', ' + item}
              data-cycle={cycle >= 0 && index >= cycle} onClick={() => setStep(index)}>{item}</button>
          </span>)}
      </div>
      <p aria-live="polite" className="prime-equation">{step < last
        ? String(sequence[step]).split('').map(d => d + '²').join(' + ') + ' = ' + sequence[step + 1]
        : result.happy ? 'Reached 1.' : sequence[last] + ' first appeared at step ' + (cycle + 1) + '.'}</p>
      {last > 0 && <div className="lab-controls">
        <button className="button" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        <button className="button" onClick={() => setStep(step === last ? 0 : step + 1)}>{step === last ? 'Start again' : 'Next step'}</button>
      </div>}
      <p>{result.happy ? 'The sequence reaches 1.'
        : 'Once ' + sequence[last] + ' repeats, the sequence loops forever through the ' + (last - cycle) + ' steps from that number. The underlined part repeats.'}</p>
      <p>{selected === 1 ? 'A prime has exactly two positive divisors. The number 1 has only one.'
        : factor ? selected + ' = ' + factor + ' × ' + selected / factor + ', so it has a divisor other than 1 and itself.'
        : selected < 4 ? 'Its only positive divisors are 1 and itself.'
        : 'No whole number from 2 through ' + Math.floor(Math.sqrt(selected)) + ' divides ' + selected + ' evenly. That takes us up to its square root.'}</p>
      <button className="text-link" type="button" onClick={() => setPinned(pinned === null ? selected : null)}>
        {pinned === null ? 'Pin ' + selected + ' to compare' : 'Clear comparison'}
      </button>
      {compare && pinned !== null && <div className="prime-comparison">
        <strong>{describe(pinned, compare)}</strong>
        <p>{compare.sequence.join(' → ')}</p>
        <p>{pinned === selected ? 'Choose another number to compare the paths.'
          : shared ? 'Both paths reach ' + shared + '. From there the steps are the same.' : 'These paths never meet.'}</p>
      </div>}
    </div>
    <RangeGrid selected={selected} choose={choose}/>
  </section>;
}
