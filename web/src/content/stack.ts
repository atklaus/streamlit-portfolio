export const profiles = {
  local: {
    name: 'Local workstation',
    summary: "If I'm the only one using a project, I'd start on my own computer. I can run a job when I need it and keep the files close at hand.",
    cost: "There's no hosting bill, though a larger model might take more memory than my computer has. I'd check that before buying hardware or paying for an API.",
    operations: "I'd keep a second copy of the data and check that I can restore it. A scheduled job also needs my computer to be awake when it's supposed to run.",
  },
  hosted: {
    name: 'Small hosted service',
    summary: "If other people need to use the app while my laptop is closed, I'd host it and run the data updates on a schedule.",
    cost: "I'd price out the web server, storage and backups first. A GPU running around the clock could easily cost more than the rest of a small project.",
    operations: "Even with someone else managing storage, I'd still need to control access, watch for failed updates and have a way to restore the last good version.",
  },
} as const;

export type Profile = keyof typeof profiles;
type Tool = { name: string; license: string; url: string };
type Note = [heading: string, body: string];
type Choice = { tools: Tool[]; description: string; notes: Note[] };
export type Layer = { id: string; title: string; purpose: string; local: Choice; hosted: Choice };
const tool = (name: string, license: string, url: string): Tool => ({ name, license, url });
const dlt = tool('dlt', 'Apache-2.0', 'https://github.com/dlt-hub/dlt');
const parquet = tool('Apache Parquet', 'Apache-2.0 format implementation', 'https://parquet.apache.org/');
const duckdb = tool('DuckDB', 'MIT', 'https://github.com/duckdb/duckdb');
const dbt = tool('dbt Core', 'Apache-2.0', 'https://github.com/dbt-labs/dbt-core');
const pgvector = tool('pgvector', 'PostgreSQL License', 'https://github.com/pgvector/pgvector');
const ollama = tool('Ollama', 'MIT runtime · model terms vary', 'https://github.com/ollama/ollama');
const vllm = tool('vLLM', 'Apache-2.0 runtime · model terms vary', 'https://github.com/vllm-project/vllm');
const fastapi = tool('FastAPI', 'MIT', 'https://github.com/fastapi/fastapi');
const react = tool('React', 'MIT', 'https://github.com/facebook/react');
const r2 = tool('Cloudflare R2', 'Commercial service · usage-based pricing', 'https://developers.cloudflare.com/r2/pricing/');
const actions = tool('GitHub Actions', 'Commercial service · usage-based pricing', 'https://docs.github.com/en/billing/concepts/product-billing/github-actions');
const otel = tool('OpenTelemetry', 'Apache-2.0', 'https://opentelemetry.io/');
const choice = (tools: Tool[], description: string, ...notes: Note[]): Choice => ({ tools, description, notes });

export const layers: Layer[] = [
  {
    id: 'ingest', title: 'Collect data', purpose: 'How do I get new records without downloading everything again?',
    local: choice([dlt],
      "If I'm pulling data from an API, I'd use dlt to keep track of where I left off. For example, I could ask for records updated since my last run.",
      ["What I'd keep", "I'd save a copy of the original fields and the time I fetched them. If a field changes names, I can see when it happened."],
      ["When I'd keep it simple", "For a single CSV that rarely changes, a short Python script is probably enough."],
    ),
    hosted: choice([dlt],
      "I'd schedule a Python job with dlt to collect new records. That way, opening a page doesn't mean waiting for another website to respond.",
      ["What if a download fails?", "I'd give the job its own credentials and keep the last complete batch available to the app while I retry."],
      ["When I'd use a managed connector", "If an API changes so often that I'm constantly fixing the imports, I'd compare the cost of a connector with the time I'm spending on it."],
    ),
  },
  {
    id: 'storage', title: 'Store files', purpose: 'Where should the data live between runs?',
    local: choice([parquet],
      "I'd start with Parquet files on disk. Parquet groups values by column, so I can look at dates and scores without reading every other field in a dataset.",
      ["When I'd use Apache Iceberg", "For a lot of personal projects, a collection of Parquet files is probably enough. Iceberg becomes more interesting when you need to manage changes to tables, track snapshots or have multiple tools working with the same data."],
      ["What about individual edits?", "If the app needs to update one record at a time, I'd consider SQLite."],
    ),
    hosted: choice([parquet, r2],
      "One of the nice things about object storage is that I can keep the data and the compute separate. I can store files relatively inexpensively and choose how I want to process them later.",
      ["Why R2?", "I can read and write Parquet files with tools that already support the S3 API. I'd also budget for requests and recovery copies."],
      ["When I'd add a table format", "Replacing several files one by one can leave readers with a mix of old and new data. With Apache Iceberg and a catalog, I can publish a new table snapshot in one step."],
    ),
  },
  {
    id: 'transform', title: 'Transform data', purpose: 'How do I turn a folder full of files into a table I can query?',
    local: choice([duckdb, dbt],
      "DuckDB is one of my favorite tools for personal data projects. I can query large datasets, read directly from object storage and run analytical transformations without having to maintain a database server.",
      ["Where dbt comes in", "Once a project starts accumulating a decent amount of SQL, I like having a way to organize the transformations, understand their dependencies and test the results. That's where dbt becomes particularly useful."],
      ["When I'd use something else", "If I needed to support a lot of concurrent users or multiple processes writing to the same database, I'd start looking at other options."],
    ),
    hosted: choice([duckdb, dbt],
      "I'd run dbt models in DuckDB on a schedule. For a daily report, I can build the table once and let everyone read the same result.",
      ["Before publishing the table", "If I expect one row per day, I'd have dbt check for duplicate dates. I'd keep the previous version available until the new one passes the checks."],
      ["When I'd need more compute", "If the job consistently outgrew one machine, I'd compare a warehouse with a distributed engine like Spark."],
    ),
  },
  {
    id: 'context', title: 'Find information', purpose: 'Which documents would help answer a question?',
    local: choice([pgvector],
      "If I know exactly what I'm looking for, a traditional search or SQL query might be all I need. Vector search becomes particularly interesting when I want to find information that's conceptually similar, even if it uses completely different wording.",
      ["How pgvector fits in", "An embedding is a list of numbers that represents something about a passage's meaning. With pgvector I can store those numbers alongside the text in PostgreSQL and search for similar passages."],
      ["How I'd check the results", "I'd try questions where I already know which passages should come back. I'd repeat that check if I changed the embedding model."],
    ),
    hosted: choice([pgvector],
      "If my documents are already in PostgreSQL, I'd try pgvector there first. I could narrow the search by project or date and then look for passages with similar meanings.",
      ["Who can see the results?", "A close match might be a document the reader can't access. I'd apply their permissions to the search and test that restricted passages stay out of the results."],
      ["When I'd look elsewhere", "If searches got slow or I needed more control over ranking, I'd test a dedicated search service against the same questions."],
    ),
  },
  {
    id: 'inference', title: 'Run a model', purpose: 'Would a language model help with this task?',
    local: choice([ollama],
      "If I wanted to summarize a few documents on my computer, I'd try a small open-weight model with Ollama. Running it locally lets me keep the text on my machine.",
      ["What I'd check first", "Does the model fit in memory? Does it leave out anything important? I'd also check the model's license separately from Ollama's."],
      ["When I'd skip the model", "If I just need to count documents by year, I'd write a SQL query."],
    ),
    hosted: choice([vllm],
      "If several people were asking questions at once, I'd consider vLLM. It can process requests together so they share the same GPU.",
      ["Is a dedicated GPU worth it?", "For occasional requests, I'd compare a hosted model API with keeping a GPU available all day. I'd try both on the same tasks and compare the answers, response times and cost per request."],
      ["Before sharing a model", "I'd check whether its license allows the way I plan to serve it and whether I can send the data to another provider."],
    ),
  },
  {
    id: 'serve', title: 'Build the app', purpose: 'How can someone try the project without running my code themselves?',
    local: choice([fastapi, react],
      "On this site I use FastAPI to run Python code and React for the interface. When I change how a model result looks, I can leave the prediction code alone.",
      ["When I'd use something simpler", "Maintaining a Python app and a JavaScript interface takes extra work. For a quick tool I'd consider Streamlit. If nobody needs to submit anything, a static page might do."],
    ),
    hosted: choice([fastapi, react],
      "I'd start by serving the React pages and FastAPI endpoints together. The browser can show the page right away and request a prediction when someone asks for one.",
      ["What I'd plan for", "I'd set limits on uploads and timeouts, check who can access each endpoint and make sure someone using a keyboard can complete the task."],
      ["When I'd separate the model", "If predictions started slowing down unrelated requests, I'd consider running the model in its own service."],
    ),
  },
  {
    id: 'operate', title: 'Keep it running', purpose: 'How would I know if an update failed?',
    local: choice([dbt, otel],
      "I'd start with a script that runs my updates and dbt tests, then logs what happened. If I needed regular updates, I'd use the scheduler built into my operating system.",
      ["When I'd add OpenTelemetry", "If a request passes through several pieces of the app, a trace can show how long each step took. For a single script, the log is usually where I'd look first."],
    ),
    hosted: choice([actions, dbt, otel],
      "I'd use GitHub Actions to schedule small jobs and run dbt tests before publishing new tables. For the app itself, I'd use OpenTelemetry to trace slow or failed requests.",
      ["Things to keep in mind", "I'd check the cost and time limits for each job, restrict its access and decide how long to keep logs. I'd also want a way to undo a bad update."],
      ["When I'd change the scheduler", "Once several jobs depend on one another and failures need different retry rules, I'd consider a dedicated workflow scheduler."],
    ),
  },
];

export function parseStackSelection(search: string): { profile: Profile; layer: string } {
  const params = new URLSearchParams(search);
  return { profile: params.get('profile') === 'hosted' ? 'hosted' : 'local',
    layer: layers.some(layer => layer.id === params.get('layer')) ? params.get('layer')! : 'transform' };
}
