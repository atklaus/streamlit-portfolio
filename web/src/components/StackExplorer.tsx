import { Fragment, useEffect, useState } from 'react';
import { layers, profiles, parseStackSelection, type Profile } from '../content/stack';

export function Stack() {
  return <>
    <div className="page-intro">
      <h1>The open-source <span>data stack.</span></h1>
      <p className="intro">I've always been interested in how much you can build with open-source software and a relatively small budget.</p>
      <p className="intro">With so many great tools available today, I wanted to put together an interactive reference for how I'd approach building different data and AI platforms, what I'd use and when I'd consider something else.</p>
    </div>
    <StackExplorer/>
  </>;
}

export function StackExplorer() {
  const [selection, setSelection] = useState(() => parseStackSelection(''));
  useEffect(() => {
    const sync = () => setSelection(parseStackSelection(window.location.search));
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  function select(profile: Profile, layer: string) {
    setSelection({ profile, layer });
    const url = new URL(window.location.href);
    url.searchParams.set('profile', profile);
    url.searchParams.set('layer', layer);
    window.history.replaceState(window.history.state, '', url);
  }
  const profile = profiles[selection.profile];
  const layer = layers.find(item => item.id === selection.layer)!;
  const detail = layer[selection.profile];
  const card = (item: typeof layer) => <button type="button" key={item.id}
    className="stack-node" aria-pressed={item.id === layer.id} aria-controls="stack-inspector"
    onClick={() => select(selection.profile, item.id)}>
    <span className="stack-node-title">{item.title}</span>
    <span className="stack-node-tools">{item[selection.profile].tools.map(tool => tool.name).join(' · ')}</span>
  </button>;

  return <section className="stack-section" id="stack-heading" aria-label="Compare setups">
    <p className="small-muted">These are examples of how I'd approach each setup. To see where I use DuckDB and dbt on DataBuilds, take a look at <a className="text-link" href="/work/platform">how this site works</a>.</p>
    <div className="stack-profile">
      <div role="group" aria-label="Choose a setup" className="stack-switch">
        {Object.entries(profiles).map(([id, item]) => <button type="button" key={id}
          aria-pressed={selection.profile === id} onClick={() => select(id as Profile, layer.id)}>
          {item.name}
        </button>)}
      </div>
      <p>{profile.summary}</p>
    </div>
    <div className="stack-explorer">
      <div className="stack-map">
        <div className="stack-map-heading"><strong>From data to an app</strong><span>Select a step for details</span></div>
        <div className="stack-flow">{layers.slice(0, 6).map(card)}</div>
        <div className="stack-operations"><span>Across all the steps</span>{card(layers[6])}</div>
      </div>
      <section className="stack-inspector" id="stack-inspector" aria-labelledby="stack-layer-heading" aria-live="polite">
        <p className="kicker">{profile.name}</p>
        <h2 id="stack-layer-heading">{layer.title}</h2>
        <p className="stack-purpose">{layer.purpose}</p>
        <div className="stack-tools">{detail.tools.map(tool => <div key={tool.name}>
          <a href={tool.url} className="text-link">{tool.name}</a>
          <small>{tool.license}</small>
        </div>)}</div>
        <p>{detail.description}</p>
        {detail.notes.map(([heading, body]) => <Fragment key={heading}>
          <h3>{heading}</h3>
          <p>{body}</p>
        </Fragment>)}
      </section>
    </div>
    <div className="stack-costs">
      <div><h2>What I'd budget for</h2><p>{profile.cost}</p></div>
      <div><h2>What I'd need to maintain</h2><p>{profile.operations}</p></div>
    </div>
    <p className="figure-note">The licenses above cover the software. Open-weight models have their own terms, and commercial services like R2 and GitHub Actions can charge for usage beyond any free allowance.</p>
    <a className="text-link" href="/work">See my projects</a>
  </section>;
}
