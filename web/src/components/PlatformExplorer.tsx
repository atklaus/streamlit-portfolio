import { useState } from 'react';
import { lineage } from '../content/lineage.generated';

const groups = [
  { id: 'source', title: 'Raw sources' },
  { id: 'staging', title: 'Staging' },
  { id: 'marts', title: 'Analytics marts' },
  { id: 'debug', title: 'Diagnostics' },
];

export function PlatformExplorer() {
  const [selected, setSelected] = useState('model.portfolio_analytics.fct_sessions_daily');
  const [query, setQuery] = useState('');
  const node = lineage.nodes.find(node => node.id === selected)!;
  const upstream = lineage.edges.filter(edge => edge.to === selected).map(edge => edge.from);
  const downstream = lineage.edges.filter(edge => edge.from === selected).map(edge => edge.to);
  const find = (id: string) => lineage.nodes.find(item => item.id === id)!;
  const matching = lineage.nodes.filter(item => (item.label + ' ' + item.description).toLowerCase().includes(query.toLowerCase().trim()));
  const connections = (ids: string[]) => ids.length ? <div className="lineage-links">{ids.map(id => <button type="button" key={id} onClick={() => setSelected(id)}>{find(id).label}</button>)}</div> : <p className="small-muted">None in this snapshot.</p>;
  return <section className="stack-section" aria-labelledby="lineage-heading">
    <div className="section-heading"><div><h2 id="lineage-heading">Explore the model lineage.</h2><p className="small-muted">Generated from the public dbt project's parsed dependencies. No production data is included.</p></div></div>
    <div className="lineage-meta"><div><strong>Source snapshot</strong><span>Parsed {lineage.generatedAt.slice(0,10)} UTC · {lineage.nodes.length} nodes · {lineage.edges.length} dependencies</span></div><div><strong>Deployment state</strong><span>Not measured here</span></div><div><strong>Source fingerprint</strong><code>{lineage.sourceDigest.slice(0,12)}</code></div></div>
    <div className="lineage-explorer">
      <div className="lineage-map"><label htmlFor="lineage-search">Find a model or source</label><input id="lineage-search" type="search" value={query} placeholder="Search sessions, events…" onChange={event => setQuery(event.target.value)}/>
        {matching.length ? groups.map(group => {
          const members = matching.filter(item => item.group === group.id);
          return members.length > 0 && <div className="lineage-group" key={group.id}><h3>{group.title}</h3><div>{members.map(item => <button type="button" className="lineage-node" key={item.id} aria-pressed={item.id === selected} aria-controls="lineage-inspector" data-connected={upstream.includes(item.id) || downstream.includes(item.id)} onClick={() => setSelected(item.id)}>{item.label}<span>{item.id === selected ? 'Selected' : upstream.includes(item.id) ? 'Upstream' : downstream.includes(item.id) ? 'Downstream' : ''}</span></button>)}</div></div>;
        }) : <p role="status" className="small-muted">No matching models. Try a different search.</p>}
      </div>
      <section className="stack-inspector lineage-inspector" id="lineage-inspector" aria-live="polite" aria-labelledby="lineage-model-heading">
        <p className="kicker">{groups.find(group => group.id === node.group)?.title}</p><h3 id="lineage-model-heading">{node.label}</h3><p>{node.description}</p>
        <div className="lineage-context"><div><h4>Reads from</h4>{connections(upstream)}</div><div className="lineage-current"><span aria-hidden="true">↓</span><strong>{node.label}</strong><span aria-hidden="true">↓</span></div><div><h4>Feeds into</h4>{connections(downstream)}</div></div>
        <h4>Selected documented columns</h4>{node.columns.length ? <ul className="lineage-columns">{node.columns.map(column => <li key={column}><code>{column}</code></li>)}</ul> : <p className="small-muted">No reviewed column metadata in this snapshot.</p>}
        <p className="figure-note">Source definitions only. Test execution, deployed freshness and actual row counts are not asserted by a parsed manifest.</p>
      </section>
    </div>
    <p className="figure-note">The public snapshot intentionally omits SQL, storage paths, raw events and identifiers. <a className="text-link" href="https://github.com/atklaus/streamlit-portfolio/tree/master/analytics/dbt">View the dbt source</a>.</p>
  </section>;
}
