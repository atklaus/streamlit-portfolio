import { useState } from 'react';
import { submit } from '../api/client';
import type { components } from '../api/openapi.generated';
import { percent, RequestStatus } from './ModelTools';

type Models = components['schemas'];
type Selection = Models['PredictionRequest'];
export type Profile = { selection: Selection; result: Models['Prediction'] };
// A stale API could still return an obsolete WNBA prediction. Only display
// the profile review contract, even when a comparison bypasses the form.
export async function inspect(request: Selection) {
  const result = await submit('/api/v1/wnba/predict', request);
  if (result.status !== 'retired_ncaa_target' || result.probability !== null || result.label !== null) {
    throw new Error('Career review unavailable. Refresh the page and try again.');
  }
  return result;
}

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

function ComparisonRow({ metric: [key, label, unit], pair }: { metric: Metric; pair: Profile[] }) {
  const values = pair.map(({ result }) => result.stats[key]);
  if (values.every(v => v === undefined)) return null;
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
  primary: Profile;
  roster: Models['Roster'];
  recent: Profile[];
}) {
  const [other, setOther] = useState<Profile>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { source, season } = primary.selection;
  const candidates: Selection[] = source === 'sample'
    ? roster.examples.map(({ college, player, end_year }) => ({ source, season: end_year, college, player }))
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
      const result = await inspect(selection);
      setOther({ selection, result });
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
            {pair.map(({ selection: s, result: p }, i) => (
              <div key={i}>
                <strong>{s.player}</strong>
                <span>{s.college} · {s.season}</span>
                <span>{p.observed} of {p.required} inputs available</span>
              </div>
            ))}
          </div>
          <dl className="wnba-rows">
            {metrics.map(metric => <ComparisonRow key={metric[0]} metric={metric} pair={pair} />)}
          </dl>
          <p className="small-muted">
            Each count uses the larger value in that row as its scale. Percentages run from 0 to 100%.
            Missing stats have no bar. Rates describe a share of opportunities while on the court.
          </p>
        </>
      ) : (
        <>
          <dl className="wnba-single">
            {metrics.map(([key, label, unit]) => primary.result.stats[key] !== undefined && (
              <div key={key}><dt>{label}</dt><dd>{formatted(primary.result.stats[key], unit)}</dd></div>
            ))}
          </dl>
          <p className="small-muted">
            {source === 'sample'
              ? 'Choose another career to compare scoring, shooting, rebounding, assists and steals.'
              : 'Compare with a teammate or a player you viewed recently, even from another team or season.'}
          </p>
        </>
      )}
    </section>
  );
}

function change(value: number) {
  return (value > 0 ? '+' : '') + value.toFixed(3);
}

export function Scenarios({ scenarios }: { scenarios: Models['AwardCurve'][] }) {
  const [count, setCount] = useState(0);
  const [rebounds, setRebounds] = useState(0);
  const curve = scenarios.find(row => row.rebounds === rebounds);
  if (!curve || curve.changes[count] === undefined) return null;
  // The two historical coefficients are positive. Share the same scale across all choices.
  const ceiling = Math.max(1, Math.ceil(Math.max(...scenarios.flatMap(s => s.changes))));
  return (
    <section className="wnba-section">
      <p className="kicker">Hypothetical scenario · Retired model</p>
      <h3>How much weight did awards carry?</h3>
      <p>
        Add defensive rebounds and choose a bar to add award entries. The chart shows the
        change in the model’s log odds of reaching the NCAA cutoff. All other inputs,
        including AP honors, stay fixed.
      </p>
      <div className="wnba-title cleaner-options">
        <label>
          Additional defensive rebounds
          <select value={rebounds} onChange={e => setRebounds(Number(e.target.value))}>
            {scenarios.map(row => (
              <option key={row.rebounds} value={row.rebounds}>{row.rebounds}</option>
            ))}
          </select>
        </label>
        <output aria-live="polite">
          <strong>{change(curve.changes[count])}</strong> change in log odds
          <span>{count} extra award {count === 1 ? 'entry' : 'entries'} · {rebounds} extra rebounds</span>
        </output>
      </div>
      <div className="wnba-curve" role="group" aria-label="Additional award entries">
        <span aria-hidden="true">{ceiling} log odds</span>
        {curve.changes.map((value, index) => (
          <button key={index} type="button" aria-pressed={index === count} onClick={() => setCount(index)}
            aria-label={index + (index === 1 ? ' extra award entry, ' : ' extra award entries, ') + change(value) + ' change in log odds'}>
            <span><i style={{ height: (value / ceiling) * 100 + '%' }} /></span>
            {index}
          </button>
        ))}
      </div>
      <div className="wnba-title">
        <span>Additional award entries</span>
        <button type="button" className="text-link" onClick={() => {
          setCount(0);
          setRebounds(0);
        }}>Reset scenario</button>
      </div>
      <p className="small-muted">
        These changes are the same for every player because the model uses fixed weights.
        The exercise leaves the career record intact. It can’t tell us what earning an award
        would change in a player’s career.
      </p>
    </section>
  );
}
