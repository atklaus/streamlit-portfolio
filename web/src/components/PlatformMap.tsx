import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { components, layers, neighbors, parts, type Part } from '../content/platform';

export function PlatformMap() {
  const [selected, setSelected] = useState<Part>('recorder');
  const [filter, setFilter] = useState('');
  const [layer, setLayer] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const current = components[selected];
  const {upstream, downstream} = neighbors(selected);
  const matches = parts.filter(key => {
    const item = components[key];
    return (!layer || item.layer === layer) &&
      [item.title, item.purpose, item.layer].join(' ').toLowerCase().includes(filter.trim().toLowerCase());
  });
  const select = (key: Part, moveFocus: boolean) => {
    if (moveFocus || window.matchMedia?.('(max-width: 780px)').matches) {
      flushSync(() => setSelected(key));
      heading.current?.focus();
    } else setSelected(key);
  };
  const related = (items: typeof upstream, before: boolean) => <div className="platform-related">
    <h4>{before ? 'Upstream' : 'Downstream'}</h4>
    {items.length ? items.map(({part, verb}) =>
      <button type="button" key={part} onClick={() => select(part, true)}>
        {before && <strong>{components[part].title}</strong>}
        <span>{verb}</span>
        {!before && <strong>{components[part].title}</strong>}
      </button>
    ) : <p>{before ? 'Starts here' : 'End of this path'}</p>}
  </div>;

  return <section className="platform-tour" aria-labelledby="platform-architecture">
    <h2 id="platform-architecture">How the pieces fit together</h2>
    <p>I drew this map from the code and workflow definitions. Choose a component to see what feeds it and what happens next. The labels describe what I’ve implemented or tested locally. They don’t report live service status.</p>
    <div className="platform-map">
      <div className="platform-directory">
        <div className="platform-controls">
          <label>Find a component
            <input type="search" id="platform-search" placeholder="Try Parquet" value={filter} onChange={event => setFilter(event.target.value)}/>
          </label>
          <label>Layer
            <select value={layer} onChange={event => setLayer(event.target.value)}>
              <option value="">All layers</option>
              {layers.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          <button type="button" className="text-link" onClick={() => {
            setFilter(''); setLayer(''); setSelected('recorder');
          }}>Reset map</button>
        </div>
        {layers.map(name => {
          const group = matches.filter(part => components[part].layer === name);
          return group.length > 0 && <div key={name} className="platform-layer">
            <h3>{name}</h3>
            {group.map(part => {
              const role = upstream.some(item => item.part === part) ? 'Upstream'
                : downstream.some(item => item.part === part) ? 'Downstream' : undefined;
              return <button type="button" key={part} data-connected={!!role}
                aria-controls="platform-focus" aria-pressed={part === selected}
                onClick={() => select(part, false)}>
                {components[part].title}
                {role && <span>{role}</span>}
              </button>;
            })}
          </div>;
        })}
        {!matches.length && <p role="status">No matching components. Try a different layer or reset the map.</p>}
      </div>
      <div id="platform-focus">
        <div aria-live="polite">
          <p className="kicker">{current.status}</p>
          <h3 tabIndex={-1} ref={heading}>{current.title}</h3>
          <p>{current.purpose}</p>
        </div>
        <div className="platform-path">
          {related(upstream, true)}
          <div className="platform-center">{current.title}</div>
          {related(downstream, false)}
        </div>
        <p>{current.choice}</p>
        <a className="text-link platform-return" href="#platform-search">Back to components</a>
      </div>
    </div>
  </section>;
}
