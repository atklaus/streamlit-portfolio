import { type Choice, type Layer, type Plan, type Profile, options, omitted, profileData, profileIds, steps } from './stack';

export type Selection = { profile: Profile; layer: Layer; plan: Plan; compare?: Profile };

// Dependencies only point to earlier steps. Resolving in this order makes a
// storage edit update the engine without touching independent choices.
const requirements: Partial<Record<Choice, [Layer, Choice[]]>> = {
  sql: ['storage', ['disk', 'bucket']],
  dbt: ['storage', ['disk', 'bucket']],
  views: ['storage', ['tables']],
  scan: ['storage', ['lake']],
  cluster: ['storage', ['lake']],
  passages: ['storage', ['tables']],
  topics: ['ingest', ['changes']],
  consumer: ['storage', ['topics']],
};

export function missingDependency(choice: Choice, plan: Plan) {
  const requirement = requirements[choice];
  if (!requirement) return;
  const [step, accepted] = requirement;
  if (!accepted.some(id => id === plan[step])) return 'Needs ' + accepted.map(id => options[id].label).join(' or ');
}

export function configure(profile: Profile, requested: Plan = {}): Plan {
  const plan: Plan = {};
  for (const step of steps) {
    const allowed = profileData[profile].choices[step];
    if (!allowed) continue;
    const available = allowed.filter(id => !missingDependency(id, plan));
    if (!available.length) throw Error('No compatible ' + step + ' in ' + profile);
    const value = requested[step];
    plan[step] = value && available.includes(value) ? value : available[0];
  }
  return plan;
}

export function selectionFor(profile: Profile, layer: Layer = 'transform', requested: Plan = {}, compare?: Profile): Selection {
  const plan = configure(profile, requested);
  return { profile, plan, layer: plan[layer] ? layer : 'transform', compare };
}

export function parseStackSelection(search: string): Selection {
  const params = new URLSearchParams(search);
  const readProfile = (key: string) => profileIds.find(id => id === params.get(key));
  const profile = readProfile('profile') ?? 'local';
  const layer = steps.find(id => id === params.get('layer'));
  const requested: Plan = {};
  for (const id of steps) {
    requested[id] = profileData[profile].choices[id]?.find(value => value === params.get(id));
  }
  return selectionFor(profile, layer, requested, readProfile('compare'));
}

// Rebuild from known IDs. Don't preserve arbitrary parameters, user inputs or fragments.
export function selectionQuery({ profile, layer, plan, compare }: Selection) {
  const resolved = configure(profile, plan);
  const defaults = configure(profile);
  const params = new URLSearchParams({ profile, layer });
  for (const step of steps) {
    const id = resolved[step];
    if (id && id !== defaults[step]) params.set(step, id);
  }
  if (compare) params.set('compare', compare);
  return '?' + params;
}

export function editChoice(current: Selection, choice: Choice) {
  return selectionFor(current.profile, current.layer, { ...current.plan, [current.layer]: choice }, current.compare);
}

export function impact(current: Selection, choice: Choice) {
  const { plan } = editChoice(current, choice);
  return steps.filter(step => step !== current.layer && plan[step] !== current.plan[step])
    .map(step => 'The next step changes to ' + options[plan[step]!].label + '.');
}

export function connection({ layer, plan, profile }: Selection) {
  if (layer === 'operate' || omitted(plan[layer])) return;
  const chain = steps.filter(id => !omitted(plan[id]) && id !== 'operate');
  const index = chain.indexOf(layer);
  const label = (offset: number) => {
    const step = chain[index + offset];
    return step && options[plan[step]!].label;
  };
  let note: string | undefined;
  if (profile === 'enterprise' && (layer === 'transform' || layer === 'context')) {
    note = "I'd export approved passages with source IDs and permissions from Iceberg to a separate PostgreSQL search index.";
  } else if (layer === 'context' && (profile === 'hosted' || profile === 'local')) {
    note = plan.storage === 'tables'
      ? "I'd index only approved text columns from the view and keep a link to each source."
      : "I'd first copy the text and identifiers from my query into PostgreSQL. That adds a server to maintain.";
  } else if (layer === 'context' || layer === 'inference') {
    note = plan.inference === 'skip'
      ? 'Readers see the matching passages with links to the originals.'
      : !omitted(plan.context)
        ? "I'd send only authorized passages to the model and ask for citations I can check."
        : "I'd pass a small, checked query result to the model and include the figures with the summary.";
  } else if (layer === 'transform' && plan.storage === 'bucket') {
    note = "I'd run the query against the files in R2, then publish a small result for the app.";
  }
  return { previous: label(-1), next: label(1), note };
}

export const questions = {
  task: ['What are you building?', { report: 'A report or experiment', app: 'An app for other people', snapshots: 'Shared, versioned tables', cdc: 'A replica of changing rows', docs: 'Document search' }],
  size: ['How big is the job?', { fits: 'Fits on one machine', exceeds: 'Outgrows one machine' }],
  freshness: ['How soon do changes matter?', { occasional: 'On demand', batch: 'Hourly or daily', live: 'Within seconds' }],
  people: ['Who maintains it?', { solo: 'Just me', team: 'One team', several: 'Several teams' }],
  host: ['Where should it run?', { local: 'On my computer', hosted: 'On a shared server' }],
  budget: ['What can you support?', { lean: 'Keep ongoing costs low', service: 'Always-on services' }],
  ai: ['How should people find answers?', { results: 'Read the results', search: 'Search by meaning', generation: 'Ask questions with citations' }],
} as const;
export type Needs = { [K in keyof typeof questions]: keyof typeof questions[K][1] };
export const initialNeeds: Needs = {
  task: 'report', size: 'fits', freshness: 'occasional', people: 'solo', host: 'local', budget: 'lean', ai: 'results',
};

export function recommend(needs: Needs) {
  const { task, size, freshness, people, host, budget, ai } = needs;
  const docs = task === 'docs' || ai !== 'results';
  const large = size === 'exceeds';
  const lean = budget === 'lean';
  const shared = host === 'hosted';
  const teams = people === 'several';
  const live = freshness === 'live';
  const canOperate = shared && !lean && people !== 'solo';
  const rules: [boolean, Profile, string][] = [
    [task === 'cdc' && live, 'streaming', 'A replica that needs changes within seconds is a good reason to read the database log. This example assumes PostgreSQL.'],
    [docs && large && teams && canOperate, 'enterprise', 'Several teams need search across more data than one machine can handle. Keep large batch jobs separate from interactive queries.'],
    [docs, 'retrieval', 'Search needs passages tied to their sources. PostgreSQL can keep the text and access rules together.'],
    [task === 'snapshots' || large, 'lakehouse', large
      ? 'This job has outgrown a single machine. Store the data once and benchmark a distributed query on the same files.'
      : 'Iceberg records which files belong to each version. One machine can still query the table.'],
    [shared || task === 'app', 'hosted', 'A shared service lets people read a result while your computer is off.'],
    [true, 'local', 'The data fits on your computer. DuckDB can query files directly without a database server.'],
  ];
  const [, profile, reason] = rules.find(([applies]) => applies)!;
  const reasons = [reason];
  const cautions: string[] = [];
  const desired: Plan = {};
  if (profile === 'local' || profile === 'hosted') {
    if (people === 'solo' && lean) {
      desired.transform = 'sql';
      reasons.push("For one person keeping costs low, I'd start with a SQL file and a row-count check.");
    } else if (people !== 'solo') {
      desired.transform = 'dbt';
      reasons.push('Several contributors can use dbt to track dependencies and share tests.');
    }
    if (freshness === 'occasional') desired.operate = 'manual';
    if (freshness === 'batch' && profile === 'hosted') reasons.push('A scheduled workflow can refresh the results before anyone opens the app.');
    if (freshness === 'batch' && profile === 'local') reasons.push("I'd run the script with the local scheduler while the computer is awake.");
    if (task === 'cdc') cautions.push('For periodic replication, take a consistent export including deletes. An update timestamp alone can miss removed rows.');
  }
  if (profile === 'lakehouse' && large) {
    desired.transform = 'cluster';
    if (!shared) cautions.push('Distributed jobs need more than your computer. Start with a sample locally to estimate the resources required.');
  }
  if (profile === 'lakehouse' && task === 'app') desired.serve = 'endpoint';
  if (profile === 'lakehouse' && shared && freshness === 'batch') desired.operate = 'scheduled';
  if (profile === 'retrieval' || profile === 'enterprise') {
    desired.context = ai === 'results' ? 'keyword' : 'vectors';
    desired.inference = ai !== 'generation' ? 'skip' : canOperate ? 'sharedModel' : 'localModel';
    if (shared) desired.operate = 'monitor';
    if (desired.inference === 'localModel' && shared) cautions.push('Run the model on the server itself and check memory and wait times before opening it to more users.');
    reasons.push(ai === 'results' ? 'Start with a text index and show the matched passages.'
      : ai === 'search' ? 'Embeddings support similar wording. Show the passages directly and skip generation.'
      : 'Retrieve likely passages first, then generate an answer with references to the originals.');
    if (large && profile === 'retrieval') cautions.push('Start with one collection to test search quality. This setup alone does not solve the stated scale constraint.');
    if (task === 'snapshots' || task === 'cdc') cautions.push('This covers search only. Plan a separate feed for table versions or row changes.');
  }
  if (profile === 'streaming' && ai !== 'results') cautions.push('This covers replication only. Index approved content separately for document search.');
  if (live && profile !== 'streaming') cautions.push('This design does not guarantee updates within seconds. Test end-to-end delay and consider change capture if polling falls short.');
  if ((profile === 'streaming' || profile === 'lakehouse') && !canOperate) cautions.push('The catalog or streaming services need ongoing care. Prototype on a subset before committing to operating them.');
  if (profile === 'hosted' && !shared) cautions.push('For an app confined to your computer, run the interface locally. Sharing it reliably requires an available host.');
  const simpler = profile === 'streaming' ? 'If hourly updates are fine, compare full exports on a schedule.'
    : profile === 'lakehouse' ? 'If one writer can replace the whole dataset, try versioned folders of Parquet files.'
    : docs ? 'Try searching a small set of documents by title and date first.'
    : profile === 'hosted' ? 'If readers only need a table, share a dated export.' : 'For a one-off question, open the CSV directly.';
  const layer = profile === 'retrieval' || profile === 'enterprise' ? 'context' : profile === 'streaming' ? 'ingest' : 'transform';
  return { selection: selectionFor(profile, layer, desired), reasons, cautions, simpler };
}
