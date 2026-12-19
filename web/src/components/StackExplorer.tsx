import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { layers, options, omitted, optionalTool, profileData, profiles, profileIds, steps, type Choice, type Layer, type Plan, type Profile } from '../content/stack';
import {
  configure, connection, editChoice, impact, initialNeeds, missingDependency, parseStackSelection,
  questions, recommend, selectionFor, selectionQuery, type Needs, type Selection,
} from '../content/stackPlanner';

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

function Guide({ apply }: { apply: (selection: Selection) => void }) {
  const [needs, setNeeds] = useState<Needs>(initialNeeds);
  const result = recommend(needs);
  const disclosure = useRef<HTMLDetailsElement>(null);
  const name = profiles[result.selection.profile].name;
  return <details className="stack-guide" ref={disclosure}>
    <summary>Where would I start?</summary>
    <div className="stack-guide-layout">
      <div className="stack-questions">
        {(Object.keys(questions) as (keyof Needs)[]).map(key => {
          const [label, answers] = questions[key];
          return <label key={key}>{label}
            <select value={needs[key]} onChange={event => setNeeds({ ...needs, [key]: event.target.value })}>
              {Object.entries(answers).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>;
        })}
      </div>
      <div>
        <div role="status" aria-atomic="true">
          <p className="kicker">Suggested starting point</p>
          <h2>{name}</h2>
          {result.reasons.map(text => <p key={text}>{text}</p>)}
          {result.cautions.map(text => <p key={text} className="stack-caution">{text}</p>)}
          <p className="small-muted">{result.simpler}</p>
        </div>
        <button className="button button-primary" type="button" onClick={() => {
          disclosure.current!.open = false;
          apply(result.selection);
        }}>Use this setup</button>
      </div>
    </div>
    <p className="small-muted">These suggestions follow a few rules in your browser. Only the setup you choose goes into the link.</p>
  </details>;
}

function Inspector({ current, select }: { current: Selection; select: (choice: Choice) => void }) {
  const { layer, profile, plan } = current;
  const id = plan[layer]!;
  const detail = options[id];
  const choices = profileData[profile].choices[layer]!;
  const path = connection(current);
  const preview = omitted(id) ? optionalTool(profile, layer) : undefined;
  const tools = preview?.tools ?? detail.tools;

  return <section className="stack-inspector" id="stack-inspector" aria-labelledby="stack-layer-heading">
    <p className="kicker">{profiles[profile].name}</p>
    <h2 tabIndex={-1} id="stack-layer-heading">{layers[layer]}</h2>
    {choices.length > 1 && <fieldset className="stack-alternatives">
      <legend>Choose an approach</legend>
      {choices.map(value => {
        const reason = missingDependency(value, plan);
        const effects = reason ? [reason] : impact(current, value);
        return <label key={value}>
          <input type="radio" name="stack-choice" value={value} disabled={!!reason} checked={id === value}
            onChange={() => select(value)}/>
          <span>{options[value].label}{effects.map(text => <small key={text}>{text}</small>)}</span>
        </label>;
      })}
    </fieldset>}
    <p>{detail.description}</p>
    {path && <div className="stack-connection">
      {path.previous && <div><span>From</span> {path.previous}</div>}
      {path.next && <div><span>To</span> {path.next}</div>}
      {path.note && <p>{path.note}</p>}
    </div>}
    <h3>What I'd check</h3>
    <p>{detail.check}</p>
    {preview && <h3>{id === 'skip' ? 'If I added generation' : 'If I added vector search'}</h3>}
    {!!tools.length && <div className="stack-tools">{tools.map(tool => <div key={tool.name}>
      <a href={tool.url} className="text-link">{tool.name}</a>
      <small>{tool.license}</small>
    </div>)}</div>}
    {'source' in detail && <a className="text-link" href={detail.source[1]}>{detail.source[0]}</a>}
  </section>;
}

function Comparison({ current, change }: { current: Selection; change: (compare?: Profile) => void }) {
  const { profile, plan, compare } = current;
  const other = compare && configure(compare);
  const show = (id?: Choice) => id && !omitted(id) ? options[id].label : 'Omitted';
  return <div className="stack-compare">
    <label>Compare with
      <select value={compare ?? ''} onChange={event => change(profileIds.find(key => key === event.target.value))}>
        <option value="">Choose a setup</option>
        {profileIds.map(key => <option key={key} value={key}>{profiles[key].name}{key === profile ? ' (original)' : ''}</option>)}
      </select>
    </label>
    {compare && other && <table>
      <caption>Differences are marked in bold.</caption>
      <thead><tr><th scope="col">Step</th><th scope="col">Your setup</th><th scope="col">{profiles[compare].name}</th></tr></thead>
      <tbody>{steps.map(step => {
        const currentChoice = show(plan[step]);
        const comparedChoice = show(other[step]);
        if (currentChoice === 'Omitted' && comparedChoice === 'Omitted') return null;
        return <tr key={step}>
          <th scope="row">{layers[step]}</th>
          <td>{currentChoice !== comparedChoice ? <strong>{currentChoice}</strong> : currentChoice}</td>
          <td>{comparedChoice}</td>
        </tr>;
      })}
      <tr><th scope="row">Upkeep</th><td>{profiles[profile].operations}</td><td>{profiles[compare].operations}</td></tr>
      </tbody>
    </table>}
  </div>;
}

function Share({ current }: { current: Selection }) {
  const [notice, setNotice] = useState('');
  const query = selectionQuery(current);
  useEffect(() => setNotice(''), [query]);
  async function copy() {
    const url = window.location.origin + window.location.pathname + query;
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Link copied.');
    } catch {
      setNotice(url);
    }
  }
  return <div className="stack-share">
    <button type="button" className="stack-action" onClick={copy}>Copy setup link</button>
    <span role="status">{notice}</span>
  </div>;
}

export function StackExplorer() {
  const [current, setCurrent] = useState(() => selectionFor('local'));
  const [announcement, setAnnouncement] = useState('');
  const heading = useRef<HTMLDivElement>(null);
  const { profile, layer, plan } = current;
  const edits = useRef<Partial<Record<Profile, Plan>>>({});
  const defaults = configure(profile);
  const changed = steps.filter(step => plan[step] !== defaults[step]);
  useEffect(() => {
    const sync = () => {
      setCurrent(parseStackSelection(window.location.search));
      setAnnouncement('');
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  function update(next: Selection, message = '') {
    if (next.profile !== profile) edits.current[profile] = plan;
    setCurrent(next);
    setAnnouncement(message);
    window.history.replaceState(window.history.state, '', window.location.pathname + selectionQuery(next));
  }
  function node(step: Layer) {
    const id = plan[step];
    if (!id) return null;
    const optional = omitted(id) && optionalTool(profile, step);
    const label = optional ? (id === 'skip' ? optional.tools[0].name : 'Search') + ' · Optional' : options[id].label;
    const edited = changed.includes(step);
    return <button type="button" key={step} className="stack-node" aria-pressed={step === layer} aria-controls="stack-inspector"
      aria-label={layers[step] + ' ' + label + (edited ? ' Edited' : '')}
      onClick={() => {
        const select = () => update({ ...current, layer: step }, layers[step] + '. ' + options[id].label + '.');
        if (window.matchMedia?.('(max-width: 780px)').matches) {
          flushSync(select);
          document.getElementById('stack-layer-heading')?.focus();
        } else select();
      }}>
      <span className="stack-node-title">{layers[step]}</span>
      <span className="stack-node-tools">{label}{edited && <small>Edited</small>}</span>
    </button>;
  }
  return <section className="stack-section stack-builder" id="stack-heading" aria-label="Compare setups">
    <p className="small-muted">These are examples of how I'd approach each setup. To see where I use DuckDB and dbt on DataBuilds, take a look at <a className="text-link" href="/work/platform">how this site works</a>.</p>
    <Guide apply={selection => {
      flushSync(() => update(selection, profiles[selection.profile].name + ' selected.'));
      heading.current?.focus();
    }}/>
    <div className="stack-profile" ref={heading} tabIndex={-1}>
      <div role="group" aria-label="Choose a setup" className="stack-switch">
        {profileIds.map(id => <button type="button" key={id}
          aria-pressed={profile === id} onClick={() => {
            if (profile === id) return;
            update(selectionFor(id, layer, edits.current[id], current.compare), profiles[id].summary);
          }}>{profiles[id].name}</button>)}
      </div>
      <p>{profiles[profile].summary}</p>
    </div>
    <div className="stack-toolbar">
      <button type="button" className="stack-action" onClick={() => update(selectionFor(profile), 'Original setup restored.')}>Reset setup</button>
      <Share current={current}/>
    </div>
    <div role="status" className="stack-announcement">{announcement}</div>
    <div className="stack-explorer">
      <div className="stack-map">
        <div className="stack-map-heading"><strong>How it fits together</strong><span>Select a step for details</span></div>
        <div className="stack-steps">{steps.filter(step => step !== 'operate' && !omitted(plan[step])).map(node)}</div>
        <div className="stack-operations">
          {steps.filter(step => plan[step] && omitted(plan[step])).map(node)}
          {node('operate')}
        </div>
      </div>
      <Inspector current={current} select={choice => {
        const next = editChoice(current, choice);
        update(next, [options[choice].label + ' selected.', ...impact(current, choice)].join(' '));
      }}/>
    </div>
    <Comparison current={current} change={compare => update({ ...current, compare })}/>
    <div className="stack-costs">
      <div><h2>What I'd budget for</h2><p>{profiles[profile].cost}</p></div>
      <div><h2>What I'd need to maintain</h2><p>{profiles[profile].operations}</p></div>
    </div>
    <details className="stack-notes">
      <summary>When would I switch tools?</summary>
      <dl>
        <dt>DuckDB or PostgreSQL?</dt>
        <dd>For a report over a directory of files, I'd start with DuckDB. For a shared application with <a className="text-link" href="https://www.postgresql.org/docs/current/mvcc-intro.html">concurrent updates</a>, I'd start with PostgreSQL. I might also export a snapshot from one to analyze in the other.</dd>
        <dt>Does Iceberg replace Parquet?</dt>
        <dd>They work together. Parquet describes how to store a file. Iceberg tracks which files belong to a <a className="text-link" href="https://iceberg.apache.org/docs/latest/reliability/">table snapshot</a>. For a single nightly file, I'd skip the catalog.</dd>
        <dt>When does a model API make sense?</dt>
        <dd>For occasional questions, I'd compare the price per request with keeping a GPU running. I'd check whether I'm allowed to send the text to another provider and test both options on the same questions.</dd>
        <dt>How much does the software cost?</dt>
        <dd>I've linked the software and its license in each step. Open-weight models have their own terms. Compute, backups and maintenance still cost money. <a className="text-link" href={options.bucket.tools[1].url}>R2's free tier</a> applies to Standard storage. <a className="text-link" href={options.scheduled.tools[0].url}>GitHub Actions allowances</a> depend on the plan and runner.</dd>
      </dl>
    </details>
    <p className="figure-note">Documentation, licenses and pricing terms checked on <time dateTime="2026-12-19">December 19, 2026</time>. I'd test versions and permissions together before deploying a setup.</p>
    <a className="text-link" href="/work">See my projects</a>
  </section>;
}
