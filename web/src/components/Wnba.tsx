import { tracking } from '../api/telemetry';
import { useEffect, useState } from 'react';
import { submit } from '../api/client';
import type { components } from '../api/openapi.generated';
import { ModelPage, percent, RequestStatus } from './ModelTools';

type Models = components['schemas'];
type Query = Models['RosterQuery'];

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
      if (!data.players.length) setError('This roster is unavailable. Choose another college or season.');
    } catch (e) {
      setRoster(undefined);
      setError(e instanceof Error ? e.message : 'Roster unavailable.');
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
    setBusy('Running the trained model…');
    try {
      const { college, season } = roster;
      setResult(
        await submit('/api/v1/wnba/predict', { source, college, season, player, tracking: tracking() }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Prediction unavailable.');
    } finally {
      setBusy('');
    }
  }

  return (
    <ModelPage
      category="Applied machine learning"
      title="WNBA Elite Impact"
      description="How likely is a college player to reach 22.425 career Win Shares in the WNBA? That’s the top quarter of the players with recorded outcomes in the model’s dataset."
    >
      <form
        className="cleaner-panel"
        onSubmit={(e) => {
          e.preventDefault();
          void predict();
        }}
      >
        <fieldset disabled={!!busy}>
          <legend>Choose a roster</legend>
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
              ? 'These examples use partial fixture data. Names and statistics illustrate the workflow and may differ from historical records.'
              : 'Sports Reference supplies the rosters. Season selects a team roster. The model uses career statistics, which can include games after that season.'}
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
              {player} / {roster?.college} / {source}
            </p>
            <h2>
              {result.probability === null
                ? 'Probability unavailable'
                : percent(result.probability) + ' estimated chance'}
            </h2>
            <p>Predicted class — {result.label ? 'at or above' : 'below'} 22.425 career Win Shares.</p>
            <p>
              The model filled {result.features.filter((f) => f.raw === null).length} of{' '}
              {result.features.length} selected inputs with training medians. Missing statistics can strongly
              affect the estimate.
            </p>
            {source === 'live' && (
              <p>
                The original live workflow lowercases the AP award field. The model expects AP_count, so it
                uses the training median for that input even when AP awards are listed.
              </p>
            )}
            <details>
              <summary>Inspect inputs and contributions</summary>
              <p>
                Each contribution is the scaled value times its coefficient. Positive values increase log
                odds, negative values decrease them. These are associations.
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th>Raw input</th>
                    <th>Log odds</th>
                  </tr>
                </thead>
                <tbody>
                  {result.features.map((f) => (
                    <tr key={f.name}>
                      <td>{f.name}</td>
                      <td>{f.raw ?? 'Imputed'}</td>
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
        <h2>How to read the estimate</h2>
        <p>
          The target is professional career impact. The model cannot tell you whether someone will be drafted
          or make a roster. The cutoff comes from 532 labeled players, 133 of whom reached it.
        </p>
        <p>
          The saved pipeline aligns 99 college inputs, fills missing numbers with training medians,
          standardizes them and selects 20 features for logistic regression. It uses shooting, scoring,
          minutes, awards and other college statistics.
        </p>
        <p>
          Playing time, injuries and changes across eras can limit how well past patterns apply. No
          reproducible holdout or calibration data accompanies this trained model. Treat its probability as
          exploratory.
        </p>
        <a className="text-link" href="/api/v1/wnba/paper" download>
          Download the original study (PDF)
        </a>
        <p className="small-muted">
          The paper describes an earlier iteration. Its results may differ from the current model.
        </p>
      </div>
    </ModelPage>
  );
}
