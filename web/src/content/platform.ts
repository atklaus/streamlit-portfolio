import trace from './platformTrace.generated.json';

export const layers = ['Application', 'Collection', 'Storage', 'Analysis', 'Operations'] as const;

type Component = {
  title: string;
  layer: typeof layers[number];
  status: string;
  purpose: string;
  choice: string;
  // Each entry describes the action from an upstream component into this one.
  inputs: Record<string, string>;
};

// Hand-reviewed implementation map. Only the separate dbt graph comes from a manifest.
export const components = {
  react: {
    title: 'React', layer: 'Application', status: 'Implemented',
    purpose: 'The browser starts with prerendered HTML. React takes over when you choose a player, drop a photo or change a simulation.',
    choice: 'The Lab can do its own calculations in the browser. The basketball page uses the saved Python model to explain each stat’s contribution.',
    inputs: {},
  },
  api: {
    title: 'FastAPI', layer: 'Application', status: 'Implemented',
    purpose: 'FastAPI serves the built pages, validates requests and returns model results. A WNBA profile request can also queue a submission event.',
    choice: 'The request can finish even if recording fails. The public API has no endpoint for reading the event history.',
    inputs: {react: 'requests college stats'},
  },
  recorder: {
    title: 'Event recorder', layer: 'Collection', status: 'Opt-in · tested locally',
    purpose: 'The recorder keeps a short history of actions for each visit. It ignores repeated action IDs and suppresses identical WNBA submissions within two seconds.',
    choice: 'That history lives in one process. Multiple workers or a restart could lose track of repeats. I’d revisit this before adding workers.',
    inputs: {api: 'queues a background task'},
  },
  events: {
    title: 'Events & submissions', layer: 'Collection', status: 'Tested locally',
    purpose: 'A page view and a submission are separate events. The WNBA form uses roster-checked values. The classifier and Cleaner leave uploaded content out of the event.',
    choice: 'One compressed JSON object per line keeps the write straightforward. Reading thousands of little files for every question would be expensive.',
    inputs: {recorder: 'encodes JSON Lines'},
  },
  sessions: {
    title: 'Session snapshots', layer: 'Collection', status: 'Tested locally',
    purpose: 'A snapshot summarizes a visit so far, including the last page and event count. Later activity can replace the same day’s snapshot for that visit.',
    choice: 'The event log gives me another way to count sessions on days when snapshots are missing.',
    inputs: {recorder: 'writes a Parquet snapshot'},
  },
  r2: {
    title: 'Cloudflare R2', layer: 'Storage', status: 'Configured destination',
    purpose: 'The writer uses separate date partitions for events and visit snapshots in object storage.',
    choice: 'Storage can sit idle between batches. For a project on a single machine I’d start with local files and skip the remote bucket.',
    inputs: {events: 'stores compressed events', sessions: 'stores visit summaries'},
  },
  parquet: {
    title: 'Parquet', layer: 'Storage', status: 'Tested locally',
    purpose: 'The batch job normalizes older and newer event formats and groups the results into columnar files. Session snapshots already arrive in this format.',
    choice: 'If one process writes the files and I only need occasional queries, DuckDB can read them directly. I could stop here.',
    inputs: {r2: 'supplies the source files', workflow: 'runs event conversion'},
  },
  iceberg: {
    title: 'Apache Iceberg', layer: 'Storage', status: 'Configured integration',
    purpose: 'The loader tracks source files and their object versions by ETag, checks compatible columns and inserts rows into two raw tables.',
    choice: 'A table gives downstream queries a stable name as files change. Maintaining a catalog and handling schema changes adds work.',
    inputs: {parquet: 'supplies rows to the loader', workflow: 'starts the loader'},
  },
  dbt: {
    title: 'dbt & DuckDB', layer: 'Analysis', status: 'SQL tested on local inputs',
    purpose: 'dbt tracks model dependencies. DuckDB runs the SQL that turns raw rows into consistent event and session tables.',
    choice: 'A batch is fine for yesterday’s counts. If many people needed to query fresh data at once, I’d look at a shared serving database.',
    inputs: {iceberg: 'provides two raw tables', workflow: 'starts a dbt build'},
  },
  marts: {
    title: 'Daily counts', layer: 'Analysis', status: 'Tested on synthetic rows',
    purpose: 'One table counts submissions per day and page. Another counts visits per day. The same visit can contribute several submissions.',
    choice: 'I can reuse a daily count without reading all the underlying events again. I keep the source of each session count alongside it.',
    inputs: {dbt: 'groups staged records'},
  },
  quality: {
    title: 'Quality checks', layer: 'Analysis', status: 'Test definitions',
    purpose: 'dbt tests check for duplicate dates in both session tables and repeated submission keys. A separate model calculates the gap between two ways of counting visits.',
    choice: 'A nonzero gap is a clue to investigate. There’s no test here that requires it to be zero.',
    inputs: {dbt: 'checks submission keys', marts: 'supply dates to test'},
  },
  workflow: {
    title: 'GitHub Actions', layer: 'Operations', status: 'Workflow definitions',
    purpose: 'The analytics workflow specifies conversion, loading and a dbt build on manual runs or pushes to main or master. A separate nightly workflow specifies dbt and documentation.',
    choice: 'The nightly job doesn’t run the loader. A scheduled build alone can’t tell me how current the source data is.',
    inputs: {},
  },
} satisfies Record<string, Component>;

export type Part = keyof typeof components;
export const parts = Object.keys(components) as Part[];
export function neighbors(selected: Part) {
  const entries = Object.entries(components[selected].inputs) as [Part, string][];
  const upstream = entries.map(([part, verb]) => ({ part, verb }));
  const downstream = parts.flatMap(part => {
    const component: Component = components[part];
    const verb = component.inputs[selected];
    return verb ? [{part, verb}] : [];
  });
  return { upstream, downstream };
}

export type Model = keyof typeof trace.types;
export const grains: Record<Model, string> = {
  website_events: 'One ingested event. An event ID can repeat across copies.',
  website_sessions: 'One ingested snapshot of a visit at a point in time.',
  stg_website_events: 'One row per input event, including repeats.',
  stg_website_sessions: 'One snapshot per normalized session key and snapshot time. Missing keys share a placeholder.',
  fct_errors_daily: 'One date with recorded errors.',
  fct_pageviews_daily: 'One date with recorded page views.',
  fct_sessions_daily: 'One date present in either source.',
  fct_sessions_daily_comparison: 'One date present in either source.',
  telemetry_submissions: 'One submission per dedupe_key.',
  telemetry_submission_daily: 'One submission date and page_slug pair.',
  dbg_telemetry_source_latest_files: 'One dataset and source file pair, up to 20 per dataset.',
};

const dateChecks = ['date must be present and unique.'];
export const checks: Partial<Record<Model, string[]>> = {
  fct_sessions_daily: dateChecks,
  fct_sessions_daily_comparison: dateChecks,
  telemetry_submissions: [
    'event_name must be submission when present.',
    'Submission time, page and session must be present.',
    'submission_id must be unique when present.',
    'dedupe_key must be present and unique.',
  ],
};

// Describe only columns selected by the generator. Do not infer field mappings from names.
export const definitions: Record<string, string> = {
  ts: 'Event time as text after normalization.',
  ts_utc: 'UTC time recorded with the snapshot.',
  page_id: 'Page identifier from the original event.',
  last_page: 'Most recent page recorded for the visit.',
  event_count: 'Events recorded so far in this visit.',
  event_name: 'Action type, such as page_view or submission.',
  occurred_at: 'Raw event time cast to a timestamp.',
  page_slug: 'Page used for grouping.',
  submission_id: 'Identifier for a form action when available.',
  submitted_at: 'Submission time, falling back to event time.',
  submission_number_in_session: 'Position of this submission in the visit.',
  dedupe_key: 'Submission ID or a key derived from the submission details.',
  snapshot_at: 'When the snapshot was taken.',
  started_at: 'Start time, defaulting to the snapshot time.',
  ended_at: 'End time, defaulting to the snapshot time.',
  errors: 'Rows with event_name equal to error.',
  pageviews: 'Rows with event_name equal to page_view.',
  date: 'UTC day used for grouping.',
  sessions: 'Daily visits, preferring the snapshot count.',
  active_sessions_from_snapshots: 'Distinct nonblank session IDs in snapshots.',
  active_sessions_from_events: 'Distinct nonblank session IDs in events.',
  sessions_source: 'Which source supplied the final count.',
  sessions_delta: 'Snapshot count minus event count.',
  pct_delta_vs_events: 'Difference as a percentage of the event count. Null if the denominator is zero.',
  submissions_count: 'Submissions after removing duplicates.',
  unique_visitors_count: 'Distinct nonblank visitor IDs among submissions.',
  dataset: 'Event or session data.',
  row_count: 'Staged rows from this file.',
  max_occurred_at: 'Latest event or snapshot time in the file.',
  max_ingested_at: 'Most recent load time for this file.',
};
