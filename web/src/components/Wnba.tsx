import { tracking } from '../api/telemetry';
import { useEffect, useRef, useState } from 'react';
import { Comparison, SampleLine, Scenarios, sameSelection, type Score } from './WnbaComparison';
import { submit } from '../api/client';
import type { components } from '../api/openapi.generated';
import { ModelPage, percent, RequestStatus } from './ModelTools';

type Models = components['schemas'];
type Query = Models['RosterQuery'];

// Keep the original field names visible alongside the basketball terminology.
const statNames: Record<string, string> = {
  'pg_2p%': 'Two-point shooting (per-game table)',
  pg_pts: 'Points per game',
  adv_g: 'Games played',
  adv_mp: 'Minutes played (advanced stats)',
  adv_per_college: 'Player efficiency rating',
  'adv_ts%': 'True shooting percentage',
  adv_pprod: 'Points produced',
  adv_obpm: 'Offensive box plus/minus',
  tot_mp: 'Minutes played (totals)',
  tot_fg: 'Field goals made',
  tot_fga: 'Field goal attempts',
  tot_2p: 'Two-pointers made',
  tot_2pa: 'Two-point attempts',
  'tot_2p%': 'Two-point shooting (totals)',
  tot_ft: 'Free throws made',
  tot_fta: 'Free throw attempts',
  tot_drb: 'Defensive rebounds',
  tot_pts: 'Total points',
  AP_count: 'AP awards',
  award_count: 'Total awards',
};

function Contributions({ score: { prediction: result, selection } }: { score: Score }) {
  const [bySize, setBySize] = useState(true);
  const features = [...result.features];
  if (bySize) features.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  const largest = Math.max(0, ...features.map(f => Math.abs(f.contribution)));
  return (
    <details className="wnba-section">
      <summary>How did each stat affect the estimate?</summary>
      <p>
        For {selection.player}, a positive contribution pushes the estimate up. A negative one pulls it down.
        These are patterns the model learned, so they can't tell us what caused a player's success.
        Several stats describe the same shots. Holding the others fixed can give a stat a surprising sign.
      </p>
      <p>
        Each bar shows a standardized value multiplied by its model weight.
        Add the contributions to the intercept ({result.intercept?.toFixed(3)}) to get the total log odds.
        Shooting inputs are fractions, so 0.56 means 56%. A missing input shows the median the model used.
      </p>
      <label className="cleaner-toggle">
        <input type="checkbox" checked={bySize} onChange={e => setBySize(e.target.checked)} />
        Show the largest contributions first
      </label>
      <table aria-label="College stats and their contributions to the estimate">
        <thead>
          <tr>
            <th scope="col">College stat</th>
            <th scope="col">Input</th>
            <th scope="col">Log odds</th>
          </tr>
        </thead>
        <tbody>
          {features.map(f => (
            <tr key={f.name}>
              <th scope="row">
                {statNames[f.name] && <>{statNames[f.name]}<br/></>}
                <small><code>{f.name}</code></small>
              </th>
              <td>{f.raw === null && <><small>Median</small><br/></>}{f.used}</td>
              <td>
                {f.contribution > 0 ? '+' : ''}{f.contribution.toFixed(3)}
                <span className="wnba-effect" aria-hidden="true">
                  <i data-negative={f.contribution < 0} style={{
                    width: largest ? Math.abs(f.contribution) / largest * 50 + '%' : 0,
                  }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function Wnba() {
  const [source, setSource] = useState<Query['source']>('sample');
  const [roster, setRoster] = useState<Models['Roster']>();
  const [player, setPlayer] = useState('');
  const [search, setSearch] = useState('');
  const [score, setScore] = useState<Score>();
  const [recent, setRecent] = useState<Score[]>([]);
  const [busy, setBusy] = useState('Loading roster…');
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const playerSelect = useRef<HTMLSelectElement>(null);
  const result = score?.prediction;
  const examples = roster?.examples ?? [];
  const example = examples.find(entry => entry.college === roster?.college && entry.player === player);
  const candidates = examples.length ? examples : roster?.players.map(name => ({
    college: roster.college, player: name,
  })) ?? [];
  const matches = candidates.filter(entry => entry.player.toLowerCase().includes(search.trim().toLowerCase()));

  function choose(college: string, name: string) {
    if (!roster) return;
    if (college !== roster.college) {
      const players = examples.filter(entry => entry.college === college).map(entry => entry.player);
      setRoster({ ...roster, college, players });
    }
    setSearch('');
    setPlayer(name);
    setScore(undefined);
    setError('');
    if (search) playerSelect.current?.focus();
  }

  useEffect(() => {
    if (score) heading.current?.focus();
  }, [score]);

  async function load(query: Query) {
    if (source !== query.source) setRoster(undefined);
    setSource(query.source);
    setError('');
    setScore(undefined);
    setSearch('');
    setBusy('Loading roster…');
    try {
      const data = await submit('/api/v1/wnba/roster', query);
      setRoster(data);
      setPlayer(data.players[0] ?? '');
      if (!data.players.length) setError('No players found. Try another college or season.');
    } catch (e) {
      setRoster(undefined);
      setError(e instanceof Error ? e.message : "Couldn't load the roster. Try again in a moment.");
    } finally {
      setBusy('');
    }
  }
  useEffect(() => {
    void load({ source: 'sample' });
  }, []);

  async function predict() {
    if (!roster || !player || busy) return;
    setError('');
    setScore(undefined);
    setSearch('');
    setBusy('Running the model…');
    try {
      const { college, season } = roster;
      const selection = { source, college, season, player };
      const prediction = await submit('/api/v1/wnba/predict', { ...selection, tracking: tracking() });
      const next = { selection, prediction };
      setScore(next);
      setRecent(previous => [next, ...previous.filter(r => !sameSelection(r.selection, selection))].slice(0, 6));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't run the model. Try again in a moment.");
    } finally {
      setBusy('');
    }
  }

  const missing = result?.features.filter((f) => f.raw === null).length ?? 0;
  return (
    <ModelPage
      title="WNBA Elite Impact"
      intro={[
        "How much can you tell about a player's future in the WNBA from their college basketball career?",
        "I built this model using historical NCAA and WNBA statistics to see whether there were patterns in college performance that could help predict long-term professional impact.",
      ]}
    >
      <form
        className="cleaner-panel wnba-form"
        onSubmit={e => {
          e.preventDefault();
          if (!search.trim()) void predict();
        }}
      >
        <fieldset disabled={!!busy}>
          <legend>Choose a player from the sample roster or look up a team and season.</legend>
          <div className="cleaner-samples">
            {(['sample', 'live'] as const).map((mode) => (
              <button
                className="button"
                type="button"
                key={mode}
                aria-pressed={source === mode}
                onClick={() => void load({ source: mode })}
              >
                {mode === 'sample' ? 'Sample roster' : 'Live lookup'}
              </button>
            ))}
          </div>
          <p className="small-muted">
            {source === 'sample'
              ? 'The sample includes just two of the 20 stats the model uses. The rosters and numbers are examples and may differ from historical records.'
              : "The season determines which Sports Reference roster you see. The model uses stats from the player's whole college career, which can include games after that season."}
          </p>
        </fieldset>
        {!roster && source === 'live' && (
          <label className="cleaner-options">
            Try another season
            <select
              disabled={!!busy}
              value=""
              onChange={(e) => void load({ source, season: Number(e.target.value) })}
            >
              <option value="" disabled>
                Choose a season
              </option>
              {Array.from({ length: 20 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </label>
        )}
        {roster && (
          <fieldset className="cleaner-options wnba-picker" disabled={!!busy}>
            <label>
              Season
              <select
                value={roster.season}
                onChange={(e) => void load({ source, season: Number(e.target.value) })}
              >
                {roster.seasons.map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </label>
            <label>
              College
              <select
                value={roster.college}
                onChange={e => {
                  const college = e.target.value;
                  const sample = examples.find(entry => entry.college === college);
                  if (sample) choose(college, sample.player);
                  else void load({ source, season: roster.season, college });
                }}
              >
                {roster.colleges.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Player
              <select
                ref={playerSelect}
                disabled={!player}
                value={player}
                onChange={e => choose(roster.college, e.target.value)}
              >
                {roster.players.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              {source === 'sample' ? 'Search all examples' : 'Search this team'}
              <input type="search" value={search} placeholder="Name" onChange={e => setSearch(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && search.trim() && matches.length === 1) {
                    e.preventDefault();
                    choose(matches[0].college, matches[0].player);
                  }
                }} />
            </label>
            {search.trim() && (
              <div className="cleaner-samples wnba-matches">
                <span role="status">{matches.length ? matches.length + ' found' : 'No matches. Try a shorter name.'}</span>
                {matches.map(entry => (
                  <button type="button" className="button" key={entry.college + entry.player}
                    onClick={() => choose(entry.college, entry.player)}>{entry.player} · {entry.college}</button>
                ))}
              </div>
            )}
          </fieldset>
        )}
        {roster && (
          <div className="wnba-title">
            {example && <SampleLine stats={example.stats} />}
            <button className="button button-primary" disabled={!!busy || !player || !!search.trim()}>
              Estimate elite impact
            </button>
          </div>
        )}
        <RequestStatus busy={busy} error={error} />
      </form>
      <div>
        {result && score && roster && (
          <section className="cleaner-panel wnba-result">
            <p className="kicker">
              {player} · {roster.college} · {roster.season} · {source === 'sample' ? 'Sample roster' : 'Live lookup'}
            </p>
            <h2 ref={heading} tabIndex={-1}>
              {result.probability === null
                ? 'Probability unavailable'
                : percent(result.probability) + ' estimated chance'}
            </h2>
            <p>
              {result.probability !== null && "That's the estimate for reaching 22.425 career Win Shares in the WNBA. "}
              The model predicts a career total {result.label ? 'at or above' : 'below'}{' '}
              {result.probability === null ? '22.425 WNBA Win Shares.' : 'that cutoff.'}
            </p>
            {missing > 0 && (
              <p>
                {missing} of the {result.features.length} stats {missing === 1 ? 'was' : 'were'} missing.
                For each one, the model used the median (middle value) from the training data.
                That can change the estimate quite a bit. I haven't verified how well these probabilities match real outcomes.
              </p>
            )}
            {source === 'live' && (
              <p>
                Live lookup returns AP awards as <code>ap_count</code>. The model expects <code>AP_count</code>,
                so it uses the median even when the player has awards listed.
              </p>
            )}
            <Comparison primary={score} roster={roster} recent={recent} />
            {source === 'sample' && <Scenarios score={score} />}
            <Contributions score={score} />
          </section>
        )}
      </div>
      <div className="engineering-note">
        <h2>What counts as elite?</h2>
        <p>
          For this project, I needed a way to define what an elite WNBA career looks like.
          I used career Win Shares, a statistic that estimates how much a player contributes to their team's wins.
        </p>
        <p>
          I connected historical college basketball stats with WNBA careers. Of the 532 players
          with recorded career Win Shares in the dataset, 133 reached 22.425 or more. That's the
          top quarter of this group, and it's where I set the cutoff.
        </p>
        <dl className="wnba-line wnba-quartiles" aria-label="Career Win Shares among the 532 recorded outcomes">
          <div><dt>Lower quartile</dt><dd>12.575</dd></div>
          <div><dt>Median</dt><dd>17.5</dd></div>
          <div><dt>Upper quartile</dt><dd>22.425</dd></div>
        </dl>
        <p>
          The saved model includes these quartiles in <code>feature_schema.json</code>.
          I don't have individual outcomes here to place a player in that group.
        </p>
        <p>
          The model estimates how likely a player is to reach that mark.
          It can't tell you whether someone will be drafted, make a roster or have a successful career.
        </p>
        <h3>How much weight should you give the estimate?</h3>
        <p>
          There are plenty of things a box score can't tell you about a player. Injuries, opportunity,
          development, coaching and team fit can all influence how a professional career turns out.
          The game also changes from one era to the next.
        </p>
        <p>
          I don't have reproducible holdout or calibration results for this version. That means I can't
          verify how often it gets the answer right for new players, or whether one in five players
          with a 20% estimate actually reaches the cutoff.
        </p>
        <details>
          <summary>How the model uses college stats</summary>
          <p>
            The model starts with 99 college inputs, fills in missing numbers with training medians
            and puts the values on a common scale. It uses 20 of those inputs, including shooting,
            minutes played and awards, in a logistic regression that estimates the probability of
            reaching the cutoff. WNBA Win Shares are only used to define the outcome.
          </p>
        </details>
        <a className="text-link" href="/api/v1/wnba/paper" download>
          Download the original study (PDF)
        </a>
        <p className="small-muted">
          The paper covers an earlier version, so its results may differ from what you see here.
        </p>
      </div>
    </ModelPage>
  );
}
