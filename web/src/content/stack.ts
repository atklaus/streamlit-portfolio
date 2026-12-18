export const profiles = {
  local: { name: 'Local workstation', summary: 'One person, one machine, batch workloads and private experimentation.', cost: 'No required hosting subscription. Hardware, electricity and optional model/API usage still cost money.', operations: 'You own the disk, backups, updates and scheduling.' },
  hosted: { name: 'Small hosted service', summary: 'A small shared application with scheduled ingestion and independently scaled inference.', cost: 'Budget for compute, object storage, backups and inference. Free allowances are not a deployment guarantee.', operations: 'Object storage can be managed; you still own data contracts, access, recovery and monitoring.' },
} as const;
export type Profile = keyof typeof profiles;
type Tool = { name: string; license: string; url: string };
type Choice = { tools: Tool[]; description: string; tradeoff: string; alternative: string };
export type Layer = { id: string; title: string; purpose: string; local: Choice; hosted: Choice };
const tool = (name: string, license: string, url: string): Tool => ({ name, license, url });
const dlt = tool('dlt', 'Apache-2.0', 'https://github.com/dlt-hub/dlt');
const parquet = tool('Apache Parquet', 'Apache-2.0 format implementation', 'https://parquet.apache.org/');
const duckdb = tool('DuckDB', 'MIT', 'https://github.com/duckdb/duckdb');
const dbt = tool('dbt Core', 'Apache-2.0', 'https://github.com/dbt-labs/dbt-core');
const pgvector = tool('pgvector', 'PostgreSQL License', 'https://github.com/pgvector/pgvector');
const ollama = tool('Ollama', 'MIT runtime; model terms vary', 'https://github.com/ollama/ollama');
const vllm = tool('vLLM', 'Apache-2.0 runtime; model terms vary', 'https://github.com/vllm-project/vllm');
const fastapi = tool('FastAPI', 'MIT', 'https://github.com/fastapi/fastapi');
const react = tool('React', 'MIT', 'https://github.com/facebook/react');
const r2 = tool('Cloudflare R2', 'Managed service; usage-based pricing', 'https://developers.cloudflare.com/r2/pricing/');
const actions = tool('GitHub Actions', 'Managed service; usage-based pricing', 'https://docs.github.com/en/billing/concepts/product-billing/github-actions');
const otel = tool('OpenTelemetry', 'Apache-2.0', 'https://opentelemetry.io/');
const choice = (tools: Tool[], description: string, tradeoff: string, alternative: string): Choice => ({tools, description, tradeoff, alternative});

export const layers: Layer[] = [
  { id: 'ingest', title: 'Ingest', purpose: 'Make source data reproducible.',
    local: choice([dlt], 'Pull APIs or files into repeatable incremental batches. Preserve raw fields and ingestion metadata.', 'Python connectors are flexible, but you own source contract changes and retries.', 'Use plain Python for a single stable source; add CDC only for a demonstrated latency need.'),
    hosted: choice([dlt], 'Run bounded, scheduled ingestion jobs against external sources; land data before transforming it.', 'Separate job credentials and runtime from the application. Handle partial failures without exposing incomplete loads.', 'A managed connector can reduce operational work if the source and budget justify it.') },
  { id: 'storage', title: 'Store', purpose: 'Keep portable, durable data.',
    local: choice([parquet], 'Write compressed columnar files to local disk. Organize by dataset and meaningful partition keys.', 'Simple, fast and portable; a directory of files does not provide transactions, catalog ownership or backups.', 'Use SQLite for transactional state, or Iceberg when genuinely needing table snapshots and schema evolution.'),
    hosted: choice([parquet, r2], 'Put durable columnar datasets in S3-compatible object storage; keep compute replaceable.', 'Requests, storage and recovery have costs. Object storage alone does not provide atomic table publication.', 'Choose an Iceberg catalog when multiple writers or reproducible snapshots warrant the extra system.') },
  { id: 'transform', title: 'Model', purpose: 'Turn raw data into useful contracts.',
    local: choice([duckdb, dbt], 'Model raw files in SQL, separate staging from business logic, and test the grain, uniqueness and definitions.', 'An embedded engine is excellent for local analytics; it is not a multi-user database server.', 'Use plain SQL for a small project. Add dbt when the dependency graph, tests and documentation earn their keep.'),
    hosted: choice([duckdb, dbt], 'Build and validate batch models, publish versioned outputs, and serve stable read-only snapshots.', 'Scale batch compute separately from requests; manage file publication and concurrent access explicitly.', 'Move heavier distributed transformations to Spark or a warehouse when measured workload limits require it.') },
  { id: 'context', title: 'Retrieve', purpose: 'Supply relevant, governed context.',
    local: choice([pgvector], 'Optional: store embeddings alongside metadata in PostgreSQL; retrieve only the evidence needed for a question.', 'Embeddings add model versioning, indexing and evaluation work. Not every dataset needs vector search.', 'Start with exact SQL filters, full-text search or an in-process index. Combine lexical and semantic retrieval when useful.'),
    hosted: choice([pgvector], 'Optional: use a shared Postgres service for metadata, vector indexing and filtered retrieval.', 'Plan indexing, backups, query latency and authorization. A vector index is not an access-control boundary.', 'Use a dedicated search service only if retrieval volume, filtering or ranking requirements exceed the database.') },
  { id: 'inference', title: 'Reason', purpose: 'Use the smallest appropriate model.',
    local: choice([ollama], 'Run an appropriately licensed open-weight model locally where the workload and available memory fit.', 'Local inference avoids sending data to a hosted model, but throughput, memory and quality vary. Runtime license does not cover model weights.', 'Use a deterministic rule or conventional model where it works; use a hosted model only when the quality gain merits it.'),
    hosted: choice([vllm], 'Optional: a dedicated inference service can batch requests and serve compatible open-weight models.', 'GPU rental, warm capacity, model licenses and monitoring can dominate cost. This profile is not a sizing or performance guarantee.', 'Use a hosted model API for intermittent demand; compare quality, latency and per-task cost on the actual workload.') },
  { id: 'serve', title: 'Serve', purpose: 'Make the results usable.',
    local: choice([fastapi, react], 'Expose typed operations through an API and build an interface around tasks, not notebooks.', 'Two runtimes are more work than a single Python app; use the boundary only where interaction or reuse justifies it.', 'Streamlit remains useful for quick internal tools, or render static pages when no API is needed.'),
    hosted: choice([fastapi, react], 'Serve a static frontend with a small API. Version input/output contracts and isolate model execution.', 'Authentication, timeouts, API limits and accessibility are application responsibilities.', 'Use a single deployment initially; split services only around real scaling or ownership boundaries.') },
  { id: 'operate', title: 'Operate', purpose: 'Schedule, validate, observe and govern.',
    local: choice([dbt, otel], 'Use the operating system scheduler, dbt assertions, application tests and structured logs. Add traces only if useful.', 'Local reliability depends on the machine and backup discipline. Avoid elaborate orchestration for a handful of jobs.', 'A command-line script plus an execution log is enough until dependencies or recovery become difficult.'),
    hosted: choice([actions, dbt, otel], 'Schedule bounded batch jobs, enforce data quality checks before publication, and observe API failures and latency.', 'Hosted CI usage has pricing and limits. Secrets, permissions, retention and rollback still need explicit ownership.', 'Use a managed scheduler or a self-hosted orchestrator when job dependencies, retries or schedules outgrow CI.') },
];
export function parseStackSelection(search: string): { profile: Profile; layer: string } {
  const params = new URLSearchParams(search);
  return { profile: params.get('profile') === 'hosted' ? 'hosted' : 'local',
    layer: layers.some(layer => layer.id === params.get('layer')) ? params.get('layer')! : 'transform' };
}
