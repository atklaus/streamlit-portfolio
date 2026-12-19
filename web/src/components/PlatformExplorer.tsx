import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { lineage } from '../content/lineage.generated';
import { PlatformMap } from './PlatformMap';
import { PlatformTrace } from './PlatformTrace';
import { checks, definitions, grains, type Model } from '../content/platform';
import trace from '../content/platformTrace.generated.json';

type ColumnInputs = Partial<Record<Model, Record<string, { model: string; column: string }>>>;
const inputs: ColumnInputs = trace.inputs;
const modelKey = (id: string) => id.split('.').at(-1) as Model;
const source = 'https://github.com/atklaus/streamlit-portfolio/blob/master/analytics/dbt/models/';
const defaultModel = 'model.portfolio_analytics.fct_sessions_daily';

const groups = [
  { id: 'source', title: 'Raw data' },
  { id: 'staging', title: 'Staging tables' },
  { id: 'marts', title: 'Tables for analysis' },
  { id: 'debug', title: 'Diagnostics' },
];

export function Platform() {
  return <>
    <div className="page-intro">
      <h1>How this site works</h1>
      <p className="intro">What started as a way to share a few personal projects has gradually turned into a pretty interesting data engineering project of its own.</p>
      <p className="intro">I've used this site as an opportunity to experiment with different ways of collecting, storing, transforming and serving data. Here's how it all fits together.</p>
    </div>
    <nav className="platform-jumps" aria-label="Platform tour">
      <a className="text-link" href="#platform-trace">Follow a submission</a>
      <a className="text-link" href="#platform-architecture">Architecture</a>
      <a className="text-link" href="#lineage-heading">Data lineage</a>
      <a className="text-link" href="#platform-decisions">Engineering decisions</a>
    </nav>
    <PlatformExplorer/>
    <section className="platform-case" id="platform-decisions">
      <h2>Where the data comes from</h2>
      <p>When I enable event collection, the applications on this site generate events that help me understand how they're being used. For example, I can count how often someone tries the image classifier without including their photo in the event. Collection is off in preview builds.</p>
      <details>
        <summary>How I store the data</summary>
        <p>One of my goals was to keep the infrastructure relatively inexpensive. Object storage makes it possible to store data without having to keep a database server running all the time.</p>
        <p>I set up the site to write events and snapshots of each visit to Cloudflare R2. A separate job loads those records into Apache Iceberg tables so I can query them together.</p>
      </details>
      <details>
        <summary>Why I use DuckDB and dbt</summary>
        <p>I use DuckDB and dbt to turn raw data into tables that are easier to work with. A lot of the transformation logic is written in SQL, which also makes it relatively easy to inspect and test.</p>
        <p>For something like a daily count of visits, I can run the query in DuckDB once a day and save the result. That way I don't have to read every event each time I want to look at the count.</p>
      </details>
      <details>
        <summary>How I count visits and check the results</summary>
        <p>One visit, or session, can include several page views. I count distinct sessions in the snapshots for each day. For days without snapshots, I count distinct sessions in the events instead. I also keep a table that compares the two counts so I can spot differences.</p>
        <p>My dbt tests check for missing or duplicate dates in both daily session tables. They also check for duplicate submission IDs when an ID is available.</p>
        <a className="text-link" href="https://github.com/atklaus/streamlit-portfolio/blob/master/analytics/dbt/models/schema.yml">Read the dbt test definitions</a>
      </details>
    </section>
  </>;
}

export function PlatformExplorer() {
  const [selected, setSelected] = useState(defaultModel);
  const [layer, setLayer] = useState('');
  const [query, setQuery] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const find = (id: string) => lineage.nodes.find(item => item.id === id)!;
  const node = find(selected);
  const model = modelKey(selected);
  const excerpt = (trace.excerpts as Partial<Record<Model, string>>)[model];
  const link = source + (node.group === 'source' ? 'sources.yml' : node.group + '/' + model + '.sql');
  const upstream = lineage.edges.filter(edge => edge.to === selected).map(edge => edge.from);
  const downstream = lineage.edges.filter(edge => edge.from === selected).map(edge => edge.to);
  const search = query.toLowerCase().trim();
  const matching = lineage.nodes.filter(item => {
    const key = modelKey(item.id);
    return (!layer || layer === item.group) && [
      key, item.label, item.description, ...Object.keys(trace.types[key]),
    ].join(' ').toLowerCase().includes(search);
  });
  const reset = () => { setQuery(''); setLayer(''); setSelected(defaultModel); };
  // Focus must see the new table name and any newly mounted column.
  const selectTable = (id: string, column?: string, clearFilters = false) => {
    flushSync(() => {
      if (clearFilters) { setLayer(''); setQuery(''); }
      setSelected(id);
    });
    const field = column && document.getElementById('lineage-column-' + column);
    (field || heading.current)?.focus();
  };
  const inspect = (key: Model, column?: string) => {
    selectTable(lineage.nodes.find(item => modelKey(item.id) === key)!.id, column, true);
  };

  const connections = (ids: string[]) => ids.length ? <div className="lineage-links">
    {ids.map(id => <button type="button" key={id} onClick={() => {
      selectTable(id);
    }}>{find(id).label}</button>)}
  </div> : <p className="small-muted">None in this snapshot.</p>;

  return <>
    <PlatformTrace inspect={inspect}/>
    <PlatformMap/>
    <section className="stack-section platform-catalog" aria-labelledby="lineage-heading">
      <div className="section-heading"><div>
        <h2 id="lineage-heading">Data lineage</h2>
        <p>If you've ever wondered where a particular number in a report came from, that's essentially what data lineage helps answer. You can select a table below to see what it depends on and where it's used.</p>
      </div></div>
      <div className="lineage-meta">
        <div><strong>dbt source snapshot</strong><span>Parsed {lineage.generatedAt.slice(0,10)} UTC · {lineage.nodes.length} sources and models · {lineage.edges.length} dependencies</span></div>
        <div><strong>Live data and test results</strong><span>Not included in this snapshot</span></div>
        <div><strong>Source fingerprint</strong><code>{lineage.sourceDigest.slice(0,12)}</code></div>
      </div>
      <div className="lineage-explorer">
        <div className="lineage-map">
          <div className="platform-controls">
            <label>Find a model or source
              <input id="lineage-search" type="search" value={query} placeholder="Name or column" onChange={event => setQuery(event.target.value)}/>
            </label>
            <label>Model layer
              <select value={layer} onChange={event => setLayer(event.target.value)}>
                <option value="">All layers</option>
                {groups.map(group => <option key={group.id} value={group.id}>{group.title}</option>)}
              </select>
            </label>
            <button className="text-link" type="button" onClick={reset}>Reset catalog</button>
          </div>
          {matching.length ? groups.map(group => {
            const members = matching.filter(item => item.group === group.id);
            return members.length > 0 && <div className="lineage-group" key={group.id}>
              <h3>{group.title}</h3>
              <div>{members.map(item => <button type="button" className="lineage-node" key={item.id}
                aria-pressed={item.id === selected} aria-controls="lineage-inspector"
                data-connected={upstream.includes(item.id) || downstream.includes(item.id)}
                onClick={() => {
                  if (window.matchMedia?.('(max-width: 780px)').matches) selectTable(item.id);
                  else setSelected(item.id);
                }}>
                {item.label}<span>{item.id === selected ? 'Selected' : upstream.includes(item.id) ? 'Input' : downstream.includes(item.id) ? 'Uses this' : ''}</span>
              </button>)}</div>
            </div>;
          }) : <p role="status" className="small-muted">No matching models or sources. Try a different search.</p>}
        </div>
        <section className="stack-inspector lineage-inspector" id="lineage-inspector" aria-live="polite" aria-labelledby="lineage-model-heading">
          <p className="kicker">{groups.find(group => group.id === node.group)?.title}</p>
          <h3 ref={heading} tabIndex={-1} id="lineage-model-heading">{node.label}</h3>
          <p>{node.description}</p>
          <p><strong>Grain</strong> · {grains[model]}</p>
          <div className="lineage-context">
            <div><h4>Reads from</h4>{connections(upstream)}</div>
            <div className="lineage-current"><span aria-hidden="true">↓</span><strong>{node.label}</strong><span aria-hidden="true">↓</span></div>
            <div><h4>Used by</h4>{connections(downstream)}</div>
          </div>
          <h4>Selected columns</h4>
          <p>Types come from the local DuckDB example. {inputs[model] && 'Follow a field I checked in the SQL to see one of its inputs.'}</p>
          <ul className="lineage-columns">
            {Object.entries(trace.types[model]).map(([column, type]) => {
              const input = inputs[model]?.[column];
              return <li key={column} id={'lineage-column-' + column} tabIndex={-1}>
                <code>{column}</code><span>{type}</span>
                <div>{definitions[column]}</div>
                {input && <button type="button" className="text-link"
                  onClick={() => inspect(input.model as Model, input.column)}>
                  Input · {input.model}.{input.column}
                </button>}
              </li>;
            })}
          </ul>
          {excerpt && <><h4>SQL excerpt</h4><pre><code>{excerpt}</code></pre></>}
          <h4>dbt test definitions</h4>
          {checks[model]?.map(check => <p key={check}>{check}</p>) ??
            <p>No column tests listed here in schema.yml.</p>}
          <div className="platform-links">
            <a className="text-link" href={link}>{excerpt ? 'Read the model SQL' : 'Read the source definitions'}</a>
            <a className="text-link" href="#lineage-search">Back to search</a>
            <a className="text-link" href="#platform-trace">Back to example</a>
          </div>
        </section>
      </div>
      <p className="figure-note">I generated this map from the dependencies in my dbt project. The date tells you when I parsed the code. It doesn't tell you when the tables last updated, how many rows they contain or whether the tests passed. <a className="text-link" href="https://github.com/atklaus/streamlit-portfolio/tree/master/analytics/dbt">View the dbt source</a>.</p>
    </section>
  </>;
}
