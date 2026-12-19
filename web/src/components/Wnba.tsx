import { tracking } from '../api/telemetry';
import { useEffect, useState } from 'react';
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

export function Wnba() {
  const [source, setSource] = useState<Query['source']>('sample');
  const [roster, setRoster] = useState<Models['Roster']>();
  const [player, setPlayer] = useState('');
  const [result, setResult] = useState<Models['Prediction']>();
  const [busy, setBusy] = useState('Loading roster…');
  const [error, setError] = useState('');

  async function load(query: Query) {
    setSource(query.source);
    setError('');
    setResult(undefined);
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
    setResult(undefined);
    setBusy('Running the model…');
    try {
      const { college, season } = roster;
      setResult(
        await submit('/api/v1/wnba/predict', { source, college, season, player, tracking: tracking() }),
      );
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
        className="cleaner-panel"
        onSubmit={(e) => {
          e.preventDefault();
          void predict();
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
          <fieldset className="cleaner-options" disabled={!!busy}>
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
                onChange={(e) => void load({ source, season: roster.season, college: e.target.value })}
              >
                {roster.colleges.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Player
              <select
                disabled={!player}
                value={player}
                onChange={(e) => {
                  setPlayer(e.target.value);
                  setResult(undefined);
                  setError('');
                }}
              >
                {roster.players.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </fieldset>
        )}
        {roster && (
          <button className="button button-primary" disabled={!!busy || !player}>
            Estimate elite impact
          </button>
        )}
        <RequestStatus busy={busy} error={error} />
      </form>
      <div aria-live="polite">
        {result && (
          <section className="cleaner-panel">
            <p className="kicker">
              {player} · {roster?.college} · {source === 'sample' ? 'Sample roster' : 'Live lookup'}
            </p>
            <h2>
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
                That can change the estimate quite a bit.
              </p>
            )}
            {source === 'live' && (
              <p>
                Live lookup returns AP awards as <code>ap_count</code>. The model expects <code>AP_count</code>,
                so it uses the median even when the player has awards listed.
              </p>
            )}
            <details>
              <summary>How did each stat affect the estimate?</summary>
              <p>
                A positive contribution pushes the estimate up. A negative one pulls it down.
                These are patterns the model learned, so they can't tell us what caused a player's success.
              </p>
              <p>
                Contributions are in log odds. Each one is the standardized value of a stat multiplied
                by its weight in the model. The input column shows the original value (for example, 0.56
                means 56% shooting) or “Median” for a missing stat.
              </p>
              <table aria-label="College stats and their contributions to the estimate">
                <thead>
                  <tr>
                    <th scope="col">College stat</th>
                    <th scope="col">Input</th>
                    <th scope="col">Log odds</th>
                  </tr>
                </thead>
                <tbody>
                  {result.features.map((f) => (
                    <tr key={f.name}>
                      <th scope="row">
                        {statNames[f.name] && <>{statNames[f.name]}<br/></>}
                        <small><code>{f.name}</code></small>
                      </th>
                      <td>{f.raw ?? 'Median'}</td>
                      <td>{f.contribution.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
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
