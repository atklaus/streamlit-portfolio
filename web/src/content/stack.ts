// Curated designs, not a list of deployed services. Each layer offers a short,
// ordered list of choices. The first compatible one is the profile default.
type Tool = { name: string; license: string; url: string };
const repo = (name: string, path: string, license = 'Apache-2.0'): Tool =>
  ({ name, url: 'https://github.com/' + path, license });

const dlt = repo('dlt', 'dlt-hub/dlt');
const parquet = repo('Apache Parquet', 'apache/parquet-format', 'Apache-2.0 format specification');
const duckdb = repo('DuckDB', 'duckdb/duckdb', 'MIT');
const dbt = repo('dbt Core v1', 'dbt-labs/dbt-core');
const adapter = repo('dbt-duckdb', 'duckdb/dbt-duckdb');
const postgres = { name: 'PostgreSQL', url: 'https://www.postgresql.org/about/licence/', license: 'PostgreSQL License' };
const pgvector = repo('pgvector', 'pgvector/pgvector', 'PostgreSQL License');
const ollama = repo('Ollama', 'ollama/ollama', 'MIT runtime · model terms vary');
const vllm = repo('vLLM', 'vllm-project/vllm', 'Apache-2.0 runtime · model terms vary');
const fastapi = repo('FastAPI', 'fastapi/fastapi', 'MIT');
const react = repo('React', 'react/react', 'MIT');
const otel = repo('OpenTelemetry for Python', 'open-telemetry/opentelemetry-python');
const iceberg = repo('Apache Iceberg', 'apache/iceberg');
const polaris = repo('Apache Polaris', 'apache/polaris');
const pyiceberg = repo('PyIceberg', 'apache/iceberg-python');
const spark = repo('Apache Spark', 'apache/spark');
const kafka = repo('Apache Kafka', 'apache/kafka');
const debezium = repo('Debezium', 'debezium/debezium');
const r2 = { name: 'Cloudflare R2', license: 'Commercial service · metered storage and operations', url: 'https://developers.cloudflare.com/r2/pricing/' };
const actions = { name: 'GitHub Actions', license: 'Commercial service · plan and runner limits apply', url: 'https://docs.github.com/en/billing/concepts/product-billing/github-actions' };

export const layers = {
  ingest: 'Collect data',
  storage: 'Store data',
  transform: 'Transform data',
  context: 'Find information',
  inference: 'Run a model',
  serve: 'Share results',
  operate: 'Keep it running',
};
export type Layer = keyof typeof layers;
export const steps = Object.keys(layers) as Layer[];
export const options = {
  files: {
    label: 'Read a file', tools: [duckdb],
    description: "If someone gives me a CSV, I'd open it in DuckDB and check the column types. I'd keep the original so I can rerun the import.",
    check: "For a folder of files, I'd check that the columns match and that none of the exports cover the same dates.",
    source: ['Reading multiple files', 'https://duckdb.org/docs/2.0/data/multiple_files/overview'],
  },
  api: {
    label: 'Incremental API loads', tools: [dlt],
    description: "If I'm pulling data from an API, I'd use dlt to keep track of where I left off. For example, I could ask for records updated since my last run.",
    check: "I'd need a reliable update timestamp and somewhere to keep the last successful value. I'd recheck a small window for late records and handle deletions separately.",
    source: ['Incremental loading', 'https://dlthub.com/docs/general-usage/incremental/cursor'],
  },
  disk: {
    label: 'Parquet on disk', tools: [parquet],
    description: "Parquet groups values by column, so I can look at dates and scores without reading every other field in a dataset.",
    check: "I'd keep a second copy. When readers need to see several files change together, I'd look at a table format like Iceberg.",
  },
  bucket: {
    label: 'Parquet in R2', tools: [parquet, r2],
    description: "One of the nice things about object storage is that I can keep the data and the compute separate. I can store files relatively inexpensively and choose how I want to process them later.",
    check: "DuckDB needs its httpfs extension and access to the bucket. I'd write a new version and switch readers over after checking the output.",
    source: ['Reading R2 with DuckDB', 'https://duckdb.org/docs/2.0/guides/network_cloud_storage/cloudflare_r2_import'],
  },
  tables: {
    label: 'PostgreSQL tables', tools: [postgres],
    description: "If several people need to edit records while the app is running, I'd keep those rows in PostgreSQL. I can group related updates in a transaction.",
    check: "I'd plan for migrations, connection limits and restoring a backup. I'd also check whether a long report gets in the way of ordinary requests.",
    source: ['Concurrent access in PostgreSQL', 'https://www.postgresql.org/docs/current/mvcc-intro.html'],
  },
  lake: {
    label: 'Iceberg snapshots', tools: [iceberg, parquet, polaris, pyiceberg],
    description: "I'd have PyIceberg write batches as Parquet files in object storage, then commit a new table snapshot through a REST catalog like Polaris. That gives readers a consistent version of a table.",
    check: "I'd need a compatible object store, catalog backing database and permissions for both. I'd test restoring the catalog as well as the files.",
    source: ['Writing through a REST catalog', 'https://py.iceberg.apache.org/api/'],
  },
  sql: {
    label: 'DuckDB SQL', tools: [duckdb],
    description: "DuckDB is one of my favorite tools for personal data projects. I can query large datasets, read directly from object storage and run analytical transformations without having to maintain a database server.",
    check: "For a few queries, I'd save a SQL file and check the row counts. I'd reach for dbt once I start losing track of which query depends on which.",
  },
  dbt: {
    label: 'DuckDB with dbt', tools: [duckdb, dbt, adapter],
    description: "Once a project starts accumulating a decent amount of SQL, I like having a way to organize the transformations, understand their dependencies and test the results. That's where dbt becomes particularly useful.",
    check: "I'd pin compatible versions of the adapter, dbt Core and DuckDB. For a daily report, I'd test that each date appears once before publishing.",
    source: ['Testing a dbt model', 'https://docs.getdbt.com/docs/build/data-tests'],
  },
  views: {
    label: 'PostgreSQL views', tools: [postgres],
    description: "I'd start by writing a view for the report. The app gets a stable set of columns, even if I change the way I calculate them.",
    check: "A regular view still runs the underlying query. If it's expensive, I'd precompute the result and show readers when it was refreshed.",
  },
  scan: {
    label: 'Read snapshots with DuckDB', tools: [duckdb],
    description: "I'd attach the REST catalog with DuckDB's Iceberg extension and query a specific snapshot to reproduce a report. A shared table doesn't have to mean a cluster.",
    check: "I'd verify the extension supports the table features I use, check storage credentials and record the snapshot ID before running the report.",
    source: ['Iceberg support in DuckDB', 'https://duckdb.org/docs/2.0/core_extensions/iceberg/overview'],
  },
  cluster: {
    label: 'Spark SQL', tools: [spark],
    description: "If a join keeps missing its deadline on one machine, I'd try distributing the work. I'd compare the entire job, including startup and moving data between workers.",
    check: "Every worker needs access to the files. I'd match the Iceberg runtime to Spark, configure the same REST catalog and watch for a few large partitions slowing down the whole job.",
    source: ['Connecting Spark to Iceberg', 'https://iceberg.apache.org/docs/latest/spark-configuration/'],
  },
  changes: {
    label: 'Capture row changes', tools: [postgres, debezium],
    description: "If I need every change, including deletes, I'd use Debezium on Kafka Connect to take an initial snapshot and follow the PostgreSQL write-ahead log.",
    check: "I'd need logical decoding, replication privileges and a replication slot. If the connector stops, retained log files can fill the source disk.",
    source: ['PostgreSQL connector setup', 'https://debezium.io/documentation/reference/stable/connectors/postgresql.html'],
  },
  topics: {
    label: 'Retained event log', tools: [kafka],
    description: "I'd key changes by record ID so updates to the same record go to the same partition. I'd keep enough history for a consumer to catch up after an outage.",
    check: "I'd budget for broker replicas and agree on how event schemas can change. Ordering within a partition doesn't give me a single order across all tables.",
    source: ['Streams and partitions', 'https://kafka.apache.org/41/streams/core-concepts/'],
  },
  consumer: {
    label: 'Update a read model', tools: [kafka, postgres],
    description: "I'd have a consumer apply inserts, updates and deletes to a separate PostgreSQL table that the app can query. I'd store each partition's progress with the changes in the same transaction.",
    source: ['Storing offsets with results', 'https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html'],
    check: "I'd commit the Kafka offset after the database write and skip already applied offsets on replay. I'd test a crash between those two steps.",
  },
  documents: {
    label: 'Extract text', tools: [],
    description: "I'd start with documents that already have selectable text. For a scanned page I'd need an extra recognition step and a way to review poor transcriptions.",
    check: "I'd keep the source, version and access rules with each document so corrections and deletions reach the search index.",
  },
  passages: {
    label: 'Split into passages', tools: [postgres],
    description: "I'd split a document at headings and paragraphs and store each passage with its page number and parent document. A reader can then open the source.",
    check: "I'd inspect a few boundaries. Cutting a table in half can separate a number from the heading that explains it.",
  },
  keyword: {
    label: 'Full-text search', tools: [postgres],
    description: "When I know a project name or a technical term, I'd start with PostgreSQL full-text search. I'd narrow the results by project and access permissions before ranking passages.",
    check: "I'd choose a language configuration and index the text. If people use different words for the same idea, I'd compare the results with vector search.",
    source: ['PostgreSQL text search', 'https://www.postgresql.org/docs/current/textsearch-intro.html'],
  },
  vectors: {
    label: 'Search by meaning', tools: [postgres, pgvector, ollama],
    description: "I'd use an embedding model in Ollama to turn each passage into a list of numbers, store it in PostgreSQL with pgvector and embed the question with the same model to find similar passages.",
    check: "I'd need the extension, an embedding model and a column with matching dimensions. I'd apply access rules, measure recall on known questions and rebuild embeddings if the model changes.",
    source: ['Generating embeddings', 'https://docs.ollama.com/capabilities/embeddings'],
  },
  noSearch: {
    label: 'Use query results directly', tools: [],
    description: "For a total or a trend, I'd use the numbers from the query. A search index starts to make sense when the results include text people want to look through.",
    check: "I'd try filtering by date and project first. If the wording varies, I'd compare a text index with embedding search.",
  },
  skip: {
    label: 'Skip generation', tools: [],
    description: "If I just need to count documents by year, I'd write a SQL query. If I want to see what a document actually says, I can often go straight to the passage.",
    check: "I'd add a language model only if a summary or an answer helped someone use those results.",
  },
  localModel: {
    label: 'Local generation', tools: [ollama],
    description: "If I wanted to summarize a few results on my computer, I'd try a small open-weight model with Ollama. I'd check the answer against the source.",
    check: "I'd select a local model, disable cloud features and check that the weights and the context fit in memory. The model has its own license.",
    source: ['Local-only mode', 'https://docs.ollama.com/faq'],
  },
  sharedModel: {
    label: 'Shared inference', tools: [vllm],
    description: "If several people were asking questions at once, I'd consider vLLM. It can process requests together so they share the same GPU.",
    check: "I'd need a supported model, memory for concurrent requests and an authenticated endpoint. I'd test how long people wait under a realistic load.",
  },
  answer: {
    label: 'Save a report', tools: [],
    description: "I'd export a small table with the date and the query that produced it. For repeat questions I'd share the query as well.",
    check: "I'd check who can see the underlying rows before sharing a result. A file is easy to copy and hard to recall.",
  },
  app: {
    label: 'Interactive app', tools: [fastapi, react],
    description: "On this site I use FastAPI to run Python code and React for the interface. When I change how a model result looks, I can leave the prediction code alone.",
    check: "I'd keep credentials on the server, check permissions on each request and put limits on uploads and long queries.",
  },
  endpoint: {
    label: 'API only', tools: [fastapi],
    description: "If another app already has an interface, I'd give it a small endpoint for looking up the latest result.",
    check: "I'd document the response shape, limit the size of each request and include the time the data was last updated.",
  },
  manual: {
    label: 'Run a script', tools: [],
    description: "I'd start with a script that logs when it ran and how many records it processed. For regular updates I'd use the scheduler on my computer.",
    check: "A scheduled job needs my computer to be awake. I'd check that I can rerun the same batch without doubling the counts.",
  },
  scheduled: {
    label: 'Scheduled workflow', tools: [actions],
    description: "I'd schedule a small batch job in GitHub Actions and publish the latest result only after the checks pass.",
    check: "I'd give the runner limited access to the destination and store progress outside the runner. If the start time matters, I'd use a dedicated scheduler.",
    source: ['Scheduled workflow limits', 'https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule'],
  },
  monitor: {
    label: 'Service monitoring', tools: [otel],
    description: "I'd instrument the Python services with OpenTelemetry and send metrics to a monitoring system with alerts. I'd start with failed requests and how long callers wait.",
    check: "I'd need a collector or compatible backend and an owner for each alert. I'd keep document text and request bodies out of traces.",
  },
} satisfies Record<string, { label: string; tools: Tool[]; description: string; check: string; source?: [string, string] }>;

export type Choice = keyof typeof options;
export type Plan = Partial<Record<Layer, Choice>>;
type ProfileData = {
  name: string; summary: string; cost: string; operations: string;
  choices: Partial<Record<Layer, readonly Choice[]>>;
};
const interfaceChoices = ['app', 'endpoint'] as const;
const searchChoices = ['vectors', 'keyword'] as const;
const optionalSearch = ['noSearch', ...searchChoices] as const;
const oneMachine = ['sql', 'dbt'] as const;
export const profiles = {
  local: {
    name: 'Local workstation',
    summary: "If I'm the only one using a project, I'd start on my own computer. A file and a SQL query might be all I need.",
    cost: "There's no hosting bill. Before running a model I'd check how much memory I have left while the query is running.",
    operations: "I'd keep a second copy of the data and check that I can restore it.",
    choices: { ingest: ['files', 'api'], storage: ['disk'], transform: oneMachine,
      context: optionalSearch, inference: ['skip', 'localModel'], serve: ['answer', 'app'], operate: ['manual'] },
  },
  hosted: {
    name: 'Small hosted service',
    summary: "If other people need to use the app while my laptop is closed, I'd host it and run the data updates on a schedule.",
    cost: "I'd price out the web server, storage and backups first. A GPU running around the clock could easily cost more than the rest of a small project.",
    operations: "I'd restrict access to the data, watch for failed updates and keep the last complete batch available while I retry.",
    choices: { ingest: ['api', 'files'], storage: ['bucket', 'tables'], transform: ['dbt', 'sql', 'views'],
      context: optionalSearch, inference: ['skip', 'sharedModel'], serve: interfaceChoices, operate: ['scheduled', 'manual'] },
  },
  lakehouse: {
    name: 'Open lakehouse',
    summary: "If two tools need to see the same version of a table, I'd separate the files from the catalog that tracks each snapshot.",
    cost: "I'd count retained snapshots, requests to object storage and the database behind the catalog. I'd try one machine before paying for a cluster.",
    operations: "I'd compact small files, set a retention period and check which snapshots readers still need before expiring them.",
    choices: { ingest: ['api', 'files'], storage: ['lake'], transform: ['scan', 'cluster'],
      serve: ['answer', 'endpoint'], operate: ['manual', 'scheduled'] },
  },
  streaming: {
    name: 'Streaming and CDC',
    summary: "When a deleted order needs to disappear downstream within seconds, I'd capture changes from the database log. That's change data capture, or CDC.",
    cost: "I'd budget for always-on brokers, connector workers, a consumer and a second database. For an hourly report I'd start with a batch job.",
    operations: "I'd watch the replication slot and consumer lag, rehearse a replay and check the destination against the source after a restart.",
    choices: { ingest: ['changes'], storage: ['topics'], transform: ['consumer'],
      serve: interfaceChoices, operate: ['monitor'] },
  },
  retrieval: {
    name: 'Document search and RAG',
    summary: "I'd find the relevant passages first. Passing those passages to a language model to help answer a question is retrieval-augmented generation, or RAG.",
    cost: "I'd measure indexing separately from answering questions. Updating a document might require new embeddings even if nobody asks about it.",
    operations: "I'd check that deleted and restricted passages stay out of results. For generated answers I'd compare citations with the original text.",
    choices: { ingest: ['documents'], storage: ['tables'], transform: ['passages'], context: searchChoices,
      inference: ['localModel', 'skip', 'sharedModel'], serve: interfaceChoices, operate: ['manual', 'monitor'] },
  },
  enterprise: {
    name: 'Enterprise data and AI',
    summary: "For teams sharing a large collection of reports, I'd process approved snapshots in batches and publish searchable excerpts to a separate service.",
    cost: "I'd measure cluster time and index size separately from live inference. I'd include engineering time for access reviews, updates and on-call support.",
    operations: "I'd give each dataset an owner, check permissions as excerpts move into PostgreSQL and make it possible to roll back both the index and the model.",
    choices: { ingest: ['api', 'files'], storage: ['lake'], transform: ['cluster', 'scan'], context: searchChoices,
      inference: ['sharedModel', 'skip'], serve: interfaceChoices, operate: ['monitor'] },
  },
} as const satisfies Record<string, ProfileData>;
export type Profile = keyof typeof profiles;
export const profileIds = Object.keys(profiles) as Profile[];
export const profileData: Record<Profile, ProfileData> = profiles;

export function omitted(id?: Choice) {
  return !id || id === 'skip' || id === 'noSearch';
}

export function optionalTool(profile: Profile, step: Layer) {
  const candidate = profileData[profile].choices[step]?.find(id => !omitted(id));
  return candidate ? options[candidate] : undefined;
}
