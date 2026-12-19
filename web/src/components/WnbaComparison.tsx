import { useState } from 'react';
import { submit } from '../api/client';
import type { components } from '../api/openapi.generated';
import { percent, RequestStatus } from './ModelTools';

type Models = components['schemas'];
type Selection = Models['PredictionRequest'];
export type Score = { selection: Selection; prediction: Models['Prediction'] };
type Metric = readonly [key: string, label: string, unit: 'count' | 'fraction' | 'rate'];

const metrics: Metric[] = [
  ['pg_pts', 'Points per game', 'count'],
  ['pg_2p%', 'Two-point shooting', 'fraction'],
  ['pg_fg%', 'Field goal percentage', 'fraction'],
  ['pg_3p%', 'Three-point shooting', 'fraction'],
  ['pg_ft%', 'Free throw percentage', 'fraction'],
  ['pg_trb', 'Rebounds per game', 'count'],
  ['pg_ast', 'Assists per game', 'count'],
  ['pg_stl', 'Steals per game', 'count'],
  ['pg_blk', 'Blocks per game', 'count'],
  ['pg_tov', 'Turnovers per game', 'count'],
  ['adv_trb%', 'Rebound rate', 'rate'],
  ['adv_ast%', 'Assist rate', 'rate'],
  ['adv_stl%', 'Steal rate', 'rate'],
  ['pg_mp', 'Minutes per game', 'count'],
  ['pg_g', 'Games played', 'count'],
];

function formatted(value: number | undefined, unit: Metric[2]) {
  if (value === undefined) return 'Missing';
  if (unit === 'count') return String(value);
  return percent(unit === 'rate' ? value / 100 : value);
}

export function SampleLine({ stats }: { stats: Models['SamplePlayer']['stats'] }) {
  return (
    <dl className="wnba-line">
      {metrics.slice(0, 3).map(([key, label, unit]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{formatted(stats[key], unit)}</dd>
        </div>
      ))}
    </dl>
  );
}

function ComparisonRow({ metric: [key, label, unit], pair }: { metric: Metric; pair: Score[] }) {
  const values = pair.map(({ prediction }) => (
    key === 'probability' ? prediction.probability ?? undefined : prediction.stats?.[key]
  ));
  if (values.every(v => v === undefined) && key !== 'probability') return null;
  const scale = unit === 'count' ? Math.max(0, ...values.map(value => value ?? 0)) :
    unit === 'rate' ? 100 : 1;
  return (
    <div className="wnba-row">
      <dt>{label}</dt>
      {values.map((value, i) => (
        <dd key={i} aria-label={pair[i].selection.player + ', ' + formatted(value, unit)}>
          <span>{formatted(value, unit)}</span>
          <span className="wnba-track" aria-hidden="true">
            {value !== undefined && scale > 0 && (
              <i style={{ width: Math.min(100, (value / scale) * 100) + '%' }} />
            )}
          </span>
        </dd>
      ))}
    </div>
  );
}

export function sameSelection(a: Selection, b: Selection) {
  return a.player === b.player && a.college === b.college && a.source === b.source && a.season === b.season;
}

export function Comparison({ primary, roster, recent }: {
  primary: Score;
  roster: Models['Roster'];
  recent: Score[];
}) {
  const [other, setOther] = useState<Score>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { source, season } = primary.selection;
  const candidates: Selection[] = source === 'sample'
    ? (roster.examples ?? []).map(({ college, player }) => ({ source, season, college, player }))
    : roster.players.map(player => ({ source, season, college: roster.college, player }));
  const options = [...candidates, ...recent.map(r => r.selection)].filter((s, i, all) =>
    s.source === source && !sameSelection(primary.selection, s) &&
    all.findIndex(candidate => sameSelection(s, candidate)) === i
  );

  async function compare(index: string) {
    setError('');
    setOther(undefined);
    if (index === '') return;
    const selection = options[Number(index)];
    const saved = recent.find(score => sameSelection(selection, score.selection));
    if (saved) return setOther(saved);
    setBusy(true);
    try {
      // A comparison is an inspection of the baseline, never a tracked submission.
      const prediction = await submit('/api/v1/wnba/predict', selection);
      setOther({ selection, prediction });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Choose another name or try again.');
    } finally {
      setBusy(false);
    }
  }

  const pair = other ? [primary, other] : [primary];
  return (
    <section className="wnba-section">
      <div className="wnba-title cleaner-options">
        <h3>College stats</h3>
        {options.length > 0 && (
          <label>
            Compare with
            <select disabled={busy} onChange={e => void compare(e.target.value)}
              value={other ? options.findIndex(s => sameSelection(s, other.selection)) : ''}>
              <option value="">No comparison</option>
              {options.map(({ player, college, season }, index) => (
                <option key={index} value={index}>{player} · {college} · {season}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <RequestStatus busy={busy ? 'Loading comparison…' : ''} error={error} />
      {other ? (
        <>
          <div className="wnba-names" aria-live="polite" aria-atomic="true">
            {pair.map(({ selection: s, prediction: p }, i) => (
              <div key={i}>
                <strong>{s.player}</strong>
                <span>{s.college} · {s.season}</span>
                <span>{p.features.filter(f => f.raw !== null).length} of {p.features.length} inputs available</span>
              </div>
            ))}
          </div>
          <dl className="wnba-rows">
            <ComparisonRow metric={['probability', 'Model estimate', 'fraction']} pair={pair} />
            {metrics.map(metric => <ComparisonRow key={metric[0]} metric={metric} pair={pair} />)}
          </dl>
          <p className="small-muted">
            Each count uses the larger value in that row as its scale. Percentages run from 0 to 100%.
            Missing stats have no bar. Rates describe a share of opportunities while on the court.
            The model selects two fields from the per-game table, points per game and two-point shooting.
          </p>
        </>
      ) : (
        <>
          {source === 'live' && <dl className="wnba-single">
            {metrics.map(([key, label, unit]) => primary.prediction.stats?.[key] !== undefined && (
              <div key={key}><dt>{label}</dt><dd>{formatted(primary.prediction.stats[key], unit)}</dd></div>
            ))}
          </dl>}
          <p className="small-muted">
            {source === 'sample'
              ? 'Pick another example to compare scoring, shooting, rebounding, assists, steals and model estimates.'
              : 'Compare with a teammate or someone you scored recently, even from another team or season.'}
          </p>
        </>
      )}
    </section>
  );
}

export function Scenarios({ score: { prediction, selection } }: { score: Score }) {
  const { features, scenarios, probability } = prediction;
  const initialCount = features.find(f => f.name === 'award_count')?.used;
  const initialRebounds = features.find(f => f.name === 'tot_drb')?.used;
  const [count, setCount] = useState(initialCount);
  const [rebounds, setRebounds] = useState(initialRebounds);
  const curve = scenarios?.find(row => row.rebounds === rebounds);
  if (!curve || count === undefined || probability === null || curve.probabilities[count] === undefined) return null;
  const baseline = count === initialCount && rebounds === initialRebounds;
  const score = baseline ? probability : curve.probabilities[count];
  const delta = (score - probability) * 100;
  // Keep the axis fixed as either input changes.
  const ceiling = Math.max(0.1, Math.ceil(Math.max(...scenarios.flatMap(s => s.probabilities)) * 10) / 10);
  return (
    <section className="wnba-section">
      <p className="kicker">Hypothetical scenario · {selection.player}</p>
      <h3>What if we knew two more stats?</h3>
      <p>
        The sample leaves out career defensive rebounds and awards. Try replacing their training
        medians. The model keeps every other input fixed, including AP awards.
      </p>
      <div className="wnba-title cleaner-options">
        <label>
          Career defensive rebounds
          <select value={rebounds} onChange={e => setRebounds(Number(e.target.value))}>
            {scenarios.map(row => (
              <option key={row.rebounds} value={row.rebounds}>
                {row.rebounds}{row.rebounds === initialRebounds ? ' (median)' : ''}
              </option>
            ))}
          </select>
        </label>
        <output aria-live="polite">
          <strong>{percent(score)}</strong> with {count} {count === 1 ? 'award' : 'awards'}
          <span>{baseline ? 'Original estimate' : (delta > 0 ? '+' : '') + delta.toFixed(2) + ' percentage points'}</span>
        </output>
      </div>
      <div className="wnba-curve" role="group" aria-label="Career awards, choose a bar">
        <span aria-hidden="true">{percent(ceiling)}</span>
        {curve.probabilities.map((value, index) => (
          <button key={index} type="button" aria-pressed={index === count} onClick={() => setCount(index)}
            aria-label={index + (index === 1 ? ' award, ' : ' awards, ') + percent(value)}>
            <span><i style={{ height: (value / ceiling) * 100 + '%' }} /></span>
            {index}
          </button>
        ))}
      </div>
      <div className="wnba-title">
        <span>Choose a bar to change the award count.</span>
        <button type="button" className="text-link" onClick={() => {
          setCount(initialCount);
          setRebounds(initialRebounds);
        }}>Reset scenario</button>
      </div>
      <p className="small-muted">
        I used the same model for each combination. The differences show how much a missing stat
        can matter. They can't tell us what earning another award would do for someone's career.
      </p>
    </section>
  );
}
