import { useState } from 'react';
import data from '../content/platformTrace.generated.json';
import type { Model } from '../content/platform';

type Fields = Record<string, string | number>;
type Stage = {
  label: string;
  title: string;
  explanation: string;
  before: Fields;
  after: Fields;
  model?: Model;
  sql?: string;
};

function stages(replay: boolean, missing: boolean): Stage[] {
  const run = replay ? data.replay : data.distinct;
  const session = missing ? run.fallback : run.session;
  const ids = run.ids.join(' · ');
  const keys = run.keys.join(' · ');
  return [
    {
      label: 'Record',
      title: 'Someone runs a WNBA prediction',
      explanation: 'After a successful prediction, FastAPI can record a submission in the background. I’m showing a few fields from the first event. The prediction itself doesn’t need this pipeline.',
      before: { form: 'predict', page: 'wnba_success' },
      after: run.event,
    },
    {
      label: 'Store',
      title: 'From JSON Lines to Parquet',
      explanation: 'The writer compresses event lines for R2. A batch job gives the fields consistent names before writing Parquet. The loader can then read these files into Iceberg. I used local files here.',
      before: run.event,
      after: run.parquet,
      model: 'website_events',
    },
    {
      label: 'Stage',
      title: 'Give the event a typed timestamp',
      explanation: 'I can now group by time without parsing a string every time. The staging model also reads the submission number from the nested payload and uses the page ID as the page slug when present.',
      before: run.parquet,
      after: run.staged,
      model: 'stg_website_events',
      sql: data.excerpts.stg_website_events,
    },
    {
      label: 'Deduplicate',
      title: 'Did the same submission arrive twice?',
      explanation: replay
        ? 'I copied one event after recording it. The two rows have the same submission ID, shown here as A. The SQL ranks copies by load time and keeps the first row in each group.'
        : 'Here the same visitor submits again ten seconds later. The two IDs, A and B, give the rows different keys, so both survive.',
      before: { 'Submission IDs': ids, 'Input rows': run.ids.length },
      after: { 'Keys kept': keys, 'Output rows': run.keys.length },
      model: 'telemetry_submissions',
      sql: data.excerpts.telemetry_submissions,
    },
    {
      label: 'Count',
      title: 'How many submissions did the page get?',
      explanation: 'I group the remaining submissions by UTC day and page. The same visitor can submit twice and still count as one visitor. Try switching the example above.',
      before: { 'Keys kept': keys, 'Output rows': run.keys.length },
      after: run.daily,
      model: 'telemetry_submission_daily',
      sql: data.excerpts.telemetry_submission_daily,
    },
    {
      label: 'Visits',
      title: 'What if the visit snapshot is missing?',
      explanation: 'Visits take a separate path. I count distinct sessions in the snapshots for each day. If a day has no snapshots, I use the event log. Try removing the snapshot and watch the source change.',
      before: { date: run.daily.date, 'Snapshot available': missing ? 'No' : 'Yes' },
      after: { date: run.daily.date, ...session },
      model: 'fct_sessions_daily',
      sql: data.excerpts.fct_sessions_daily,
    },
    {
      label: 'Check',
      title: 'Do the two ways of counting visits agree?',
      explanation: missing
        ? 'With no snapshot, the comparison subtracts one event-based visit from zero. The final visit count still uses the fallback. I also checked for missing or repeated submission keys in these synthetic rows.'
        : 'Both sources count one visit, so the difference is zero. I also checked for missing or repeated submission keys. These results describe this example only.',
      before: { ...session, 'Keys kept': keys },
      after: {
        sessions_delta: missing ? run.fallbackDelta : run.delta,
        'Missing or repeated key groups': run.violations,
      },
      model: 'fct_sessions_daily_comparison',
      sql: data.excerpts.fct_sessions_daily_comparison,
    },
  ];
}

function RecordView({ fields, previous }: { fields: Fields; previous?: Fields }) {
  return <dl className="platform-record">
    {Object.entries(fields).map(([key, value]) => {
      const changed = previous && previous[key] !== value;
      return <div key={key} data-changed={!!changed}>
        <dt>{changed && <span aria-label="New or changed" role="img">+</span>}{key}</dt>
        <dd>{value}</dd>
      </div>;
    })}
  </dl>;
}

export function PlatformTrace({ inspect }: { inspect: (model: Model) => void }) {
  const [index, setIndex] = useState(0);
  const [replay, setReplay] = useState(true);
  const [missing, setMissing] = useState(false);
  const steps = stages(replay, missing);
  const run = replay ? data.replay : data.distinct;
  const step = steps[index];
  const model = step.model;
  const last = index === steps.length - 1;
  return <section className="platform-tour" aria-labelledby="platform-trace">
    <h2 id="platform-trace">Follow a submission</h2>
    <p>Two records reach the same table. Should I count one prediction or two?</p>
    <div className="platform-trace">
      <div className="platform-scenario">
        <div className="stack-switch" role="group" aria-label="Synthetic example">
          <button type="button" aria-pressed={replay} onClick={() => setReplay(true)}>One prediction, two copies</button>
          <button type="button" aria-pressed={!replay} onClick={() => setReplay(false)}>Two predictions</button>
        </div>
        <span>Synthetic data · No predictions or events sent</span>
      </div>
      <div className="platform-counts" aria-live="polite" aria-atomic="true">
        <span><b>{run.ids.length}</b> input rows</span><i aria-hidden="true">→</i>
        <span><b>{run.daily.submissions_count}</b> {replay ? 'submission' : 'submissions'}</span><i aria-hidden="true">→</i>
        <span><b>{run.daily.unique_visitors_count}</b> visitor</span>
      </div>
      <ol className="platform-steps" aria-label="Submission stages">
        {steps.map(({label}, position) => <li key={label}>
          <button type="button" onClick={() => setIndex(position)}
            aria-current={position === index ? 'step' : undefined}>
            <span>{position + 1}</span>{label}
          </button>
        </li>)}
      </ol>
      <div className="platform-trace-body">
        <div>
          <p className="kicker">Step {index + 1} of {steps.length}</p>
          <h3>{step.title}</h3>
          <p>{step.explanation}</p>
          {index >= 5 && <label className="platform-toggle">
            <input type="checkbox" checked={missing} onChange={event => setMissing(event.target.checked)}/>
            Remove the session snapshot
          </label>}
          {model && <button type="button" className="text-link" onClick={() => inspect(model)}>Inspect {model}</button>}
        </div>
        <div>
          <div className="platform-diff" aria-live="polite" aria-atomic="true">
            <div><strong>Input</strong><RecordView fields={step.before}/></div>
            <div><strong>Result</strong><RecordView fields={step.after} previous={step.before}/></div>
          </div>
          <p className="platform-key">+ New or changed fields</p>
        </div>
      </div>
      <div className="platform-progress">
        <button type="button" className="button" disabled={!index} onClick={() => setIndex(index - 1)}>Previous</button>
        <button type="button" className="button button-primary" onClick={() => setIndex(last ? 0 : index + 1)}>
          {last ? 'Start again' : 'Next step'}
        </button>
      </div>
      {step.sql && <details className="platform-evidence" open>
        <summary>SQL excerpt</summary>
        <pre><code>{step.sql}</code></pre>
      </details>}
      <details className="platform-evidence">
        <summary>Original event and how I ran this example</summary>
        <RecordView fields={steps[0].after}/>
        <p>I ran the recorder, serializers, event normalizer and dbt model SQL with synthetic inputs and local DuckDB tables. I’ve left out identifiers and form values. The example starts at the recorder and skips the model request, remote storage and Iceberg catalog.</p>
      </details>
    </div>
  </section>;
}
