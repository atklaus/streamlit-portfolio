import { useEffect, useState } from 'react';
import { layers, profiles, parseStackSelection, type Profile } from '../content/stack';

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
  return <section className="stack-section" aria-labelledby="stack-heading">
    <div className="section-heading"><div><h2 id="stack-heading">Open Data &amp; AI Stack</h2><p className="small-muted">Reference architecture, not a tested deployment recipe.</p></div></div>
    <div className="stack-profile">
      <div role="group" aria-label="Deployment profile" className="stack-switch">
        {Object.entries(profiles).map(([id, item]) => <button type="button" key={id} aria-pressed={selection.profile === id} onClick={() => select(id as Profile, layer.id)}>{item.name}</button>)}
      </div>
      <p>{profile.summary}</p>
    </div>
    <div className="stack-explorer">
      <div className="stack-map">
        <div className="stack-map-heading"><strong>Data to product</strong><span>Select a layer to inspect</span></div>
        <div className="stack-flow">{layers.slice(0, 6).map(card)}</div>
        <div className="stack-operations"><span>Across every layer</span>{card(layers[6])}</div>
      </div>
      <section className="stack-inspector" id="stack-inspector" aria-labelledby="stack-layer-heading" aria-live="polite">
        <p className="kicker">{profile.name}</p><h3 id="stack-layer-heading">{layer.title}</h3><p className="stack-purpose">{layer.purpose}</p>
        <div className="stack-tools">{detail.tools.map(tool => <div key={tool.name}><a href={tool.url} className="text-link">{tool.name}</a><small>{tool.license}</small></div>)}</div>
        <h4>How it works</h4><p>{detail.description}</p><h4>Tradeoffs</h4><p>{detail.tradeoff}</p><h4>When to choose differently</h4><p>{detail.alternative}</p>
      </section>
    </div>
    <div className="stack-costs"><div><h3>Cost and control</h3><p>{profile.cost}</p></div><div><h3>Operating responsibility</h3><p>{profile.operations}</p></div></div>
    <p className="figure-note">Open-source licenses apply to the named software, not automatically to hosted services or model weights. Official project and pricing links are provided in each inspector. Some applications do not need retrieval or generative inference at all.</p>
    <a className="text-link" href="/work">See how these ideas show up in my projects</a>
  </section>;
}
