import { tracking } from '../api/telemetry';
import { useEffect, useRef, useState } from 'react';
import { Comparison, SampleLine, Scenarios, inspect, sameSelection, type Profile } from './WnbaComparison';
import { submit } from '../api/client';
import type { components } from '../api/openapi.generated';
import { ModelPage, RequestStatus } from './ModelTools';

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
  award_count: 'Award entries',
};

function Contributions({ profile: { result, selection } }: { profile: Profile }) {
  const [bySize, setBySize] = useState(true);
  const features = [...result.features];
  if (bySize) features.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  const largest = Math.max(0, ...features.map(f => Math.abs(f.contribution)));
  return (
    <details className="wnba-section">
      <summary>How did each stat affect the retired model?</summary>
      <p>
        Each bar shows how {selection.player}’s college stats moved the model’s log odds of
        reaching 22.425 NCAA career Win Shares. Positive values move right and negative values
        move left. Several fields describe the same shots, so a negative weight on scoring
        doesn’t mean that scoring hurts a player.
      </p>
      <p>
        Each contribution is the standardized input multiplied by its weight. The model adds
        these contributions to an intercept of {result.intercept.toFixed(3)}.
        Shooting inputs are fractions, so 0.56 means 56%. “Median” marks a value filled in
        from the training data.
      </p>
      <label className="cleaner-toggle">
        <input type="checkbox" checked={bySize} onChange={e => setBySize(e.target.checked)} />
        Show the largest contributions first
      </label>
      <table aria-label="College stats and their contributions to the retired model">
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
  const [profile, setProfile] = useState<Profile>();
  const [recent, setRecent] = useState<Profile[]>([]);
  const [busy, setBusy] = useState('Loading roster…');
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const playerSelect = useRef<HTMLSelectElement>(null);
  const result = profile?.result;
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
    setProfile(undefined);
    setError('');
    if (search) playerSelect.current?.focus();
  }

  useEffect(() => {
    if (profile) heading.current?.focus();
  }, [profile]);

  async function load(query: Query) {
    if (source !== query.source) setRoster(undefined);
    setSource(query.source);
    setError('');
    setProfile(undefined);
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

  async function review() {
    if (!roster || !player || busy) return;
    setError('');
    setProfile(undefined);
    setSearch('');
    setBusy('Loading college stats…');
    try {
      const season = source === 'sample' ? example?.end_year : roster.season;
      if (!season) throw new Error('Missing career year. Reload the profiles and try again.');
      const selection = { source, college: roster.college, season, player };
      const result = await inspect({ ...selection, tracking: tracking() });
      const next = { selection, result };
      setProfile(next);
      setRecent(previous => [next, ...previous.filter(r => !sameSelection(r.selection, selection))].slice(0, 6));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load this career. Try again in a moment.");
    } finally {
      setBusy('');
    }
  }

  const missing = result?.features.filter(f => f.raw === null) ?? [];
  return (
    <ModelPage
      title="WNBA Elite Impact"
      intro={[
        "I wanted to know how well college stats could predict a player’s impact in the WNBA. When I traced the model back to its training data, I found that it had learned to recognize college performance.",
        "I’ve retired the predictions. You can still compare NCAA careers and see how the model weighed each stat.",
      ]}
    >
      <form
        className="cleaner-panel wnba-form"
        onSubmit={e => {
          e.preventDefault();
          if (!search.trim()) void review();
        }}
      >
        <fieldset disabled={!!busy}>
          <legend>Choose a college career or look up a team and season.</legend>
          <div className="cleaner-samples">
            {(['sample', 'live'] as const).map((mode) => (
              <button
                className="button"
                type="button"
                key={mode}
                aria-pressed={source === mode}
                onClick={() => void load({ source: mode })}
              >
                {mode === 'sample' ? 'Career profiles' : 'Live lookup'}
              </button>
            ))}
          </div>
          <p className="small-muted">
            {source === 'sample'
              ? 'These profiles span different seasons. Each year marks the end of a player’s college career.'
              : "The season determines which Sports Reference roster you see. Career stats can include games played after that season."}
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
          <fieldset className="cleaner-options wnba-picker" data-source={source} disabled={!!busy}>
            {source === 'live' && (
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
            )}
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
              {source === 'sample' ? 'Search all profiles' : 'Search this team'}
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
            {example && (
              <div>
                <SampleLine stats={example.stats} />
                <p className="small-muted">
                  {example.college} · Through {example.end_year} ·{' '}
                  <a className="text-link" href={example.reference} target="_blank" rel="noreferrer"
                    aria-label={'Player reference for ' + example.player + ' (opens in a new tab)'}>
                    Player reference
                  </a>
                </p>
              </div>
            )}
            <button className="button button-primary" disabled={!!busy || !player || !!search.trim()}>
              Explore college stats
            </button>
          </div>
        )}
        <RequestStatus busy={busy} error={error} />
      </form>
      <div>
        {result && profile && roster && (
          <section className="cleaner-panel wnba-result">
            <p className="kicker">
              {player} · {roster.college} · {source === 'sample' ? 'Through' : 'Roster year'} {profile.selection.season}
            </p>
            <h2 ref={heading} tabIndex={-1}>
              {result.observed} of {result.required} inputs available
            </h2>
            <p>
              <strong>WNBA prediction unavailable.</strong> The retired model used NCAA career
              Win Shares as its outcome. Even a complete record can’t tell us how this player
              would perform in the WNBA.
            </p>
            {missing.length > 0 && (
              <p>
                The historical calculation fills {missing.length} missing {missing.length === 1 ? 'input' : 'inputs'} with
                training medians. Missing {missing.length === 1 ? 'field' : 'fields'} ·{' '}
                {missing.map(f => statNames[f.name] ?? f.name).join(', ')}.
              </p>
            )}
            {source === 'live' && (
              <p>
                The historical model counts award entries separately from individual AP honors.
                If the live page has no award list, both inputs are missing.
              </p>
            )}
            <p className="small-muted wnba-version">
              Retired model · <code>{result.model_version}</code>
              {example && <> · Profile · <code>{example.version}</code></>}
            </p>
            <Comparison primary={profile} roster={roster} recent={recent} />
            <Scenarios scenarios={result.scenarios} />
            <Contributions profile={profile} />
          </section>
        )}
      </div>
      <div className="engineering-note">
        <h2>Why I retired the WNBA predictions</h2>
        <p>
          Win Shares estimates how much a player contributes to team wins. I wanted to predict
          career Win Shares in the WNBA. But the professional data in the training table only
          had Win Shares per 48 minutes. The total in <code>adv_ws</code> came from college games.
        </p>
        <p>
          I retrained the model using that college total and reproduced the saved weights.
          Among 532 records with NCAA career Win Shares, 133 reached the top quarter.
          The cutoff was 22.425.
        </p>
        <dl className="wnba-line wnba-quartiles" aria-label="NCAA career Win Shares across 532 records">
          <div><dt>Lower quartile</dt><dd>12.575</dd></div>
          <div><dt>Median</dt><dd>17.5</dd></div>
          <div><dt>Upper quartile</dt><dd>22.425</dd></div>
        </dl>
        <p>
          The same college games supplied both the inputs and the outcome. And the original
          sample only included players with WNBA stats, so it can’t tell us who will make the league.
        </p>
        <details>
          <summary>How much data was missing?</summary>
          <p>
            The logistic regression used 20 of 99 inputs after filling gaps with training medians
            and putting the values on a common scale. The old examples supplied just two of the
            20 inputs, points per game and two-point shooting. Both had negative weights.
            The other 18 inputs took the same median values for every player.
          </p>
          <p>
            Four profiles here come from the archived training tables. Two more use published
            career totals. You can check each profile’s coverage and inspect the individual
            inputs above.
          </p>
        </details>
        <details>
          <summary>Could college stats predict sustained WNBA play?</summary>
          <p>
            I tested a separate question for players who had already made their WNBA debut.
            Would they play at least ten regular-season games in each of two of their first
            three seasons? The study matched 452 players with college records. Gaps between
            groups allowed three seasons of follow-up.
          </p>
          <p>
            I used 242 earlier players to train the models and another 62 to choose one.
            Of the 68 players set aside for testing, 39 met the target. The selected model
            had a Brier score of 0.272. Giving everyone the training group’s average rate
            did better at 0.245. Lower scores mean smaller probability errors.
          </p>
          <p>
            The test group was small, and some early college records appear incomplete.
            The results don’t support individual forecasts.
          </p>
        </details>
        <a className="text-link" href="/api/v1/wnba/paper" download>
          Download the original study (PDF)
        </a>
        <p className="small-muted">
          The earlier study examined WNBA Win Shares per 48 minutes. Its results apply to that separate question.
        </p>
      </div>
    </ModelPage>
  );
}
