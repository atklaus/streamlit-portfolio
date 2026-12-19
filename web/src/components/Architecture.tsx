import { useState } from 'react';

const explanations = [
  {
    name: 'Data',
    title: 'It starts with the data.',
    detail: 'A lot of the work that goes into building a good AI application happens before you ever introduce a model. You need to understand what data you have, how it relates and whether you can trust it.',
  },
  {
    name: 'Context',
    title: 'Finding the right information.',
    detail: "Even a great model is going to struggle if you give it the wrong information. I'm particularly interested in how we organize and retrieve the right information for a given question.",
  },
  {
    name: 'Results',
    title: 'Does it actually help?',
    detail: 'Ultimately, I care about whether something makes a task easier, faster or more accurate. Sometimes that involves AI. Sometimes a few lines of SQL will do the trick.',
  },
];

export function Architecture() {
  const [selected, setSelected] = useState(0);
  return <div className="architecture">
    <h2 className="diagram-heading" id="diagram-heading">How I think about AI</h2>
    <div className="architecture-drawing" data-stage={selected}>
      <svg viewBox="0 0 460 240" role="img" aria-labelledby="architecture-title architecture-description">
        <title id="architecture-title">How data gets from a source to an application</title>
        <desc id="architecture-description">I check records, documents and events, then find the information an application needs to answer a question.</desc>
        <g className="wires"><path d="M92 48H110V120H133M92 120H133M92 192H110V120M236 120H257M339 120H363V55H381M363 120H381M363 120V185H381"/></g>
        <g className={selected === 0 ? 'source-group active' : 'source-group'}>
          <rect x="8" y="25" width="84" height="46" rx="5"/><rect x="8" y="97" width="84" height="46" rx="5"/><rect x="8" y="169" width="84" height="46" rx="5"/>
          <text x="19" y="45">Records</text><text x="19" y="60" className="svg-small">Tables</text>
          <text x="19" y="117">Documents</text><text x="19" y="132" className="svg-small">Reports</text>
          <text x="19" y="189">Events</text><text x="19" y="204" className="svg-small">Page views</text>
          <rect x="133" y="81" width="103" height="78" rx="6" className="focus-node"/>
          <text x="184.5" y="104" textAnchor="middle">Trusted data</text>
          <path className="data-lines" d="M152 120H217M152 131H217M152 142H197"/>
        </g>
        <g className={selected === 1 ? 'context-group active' : 'context-group'}>
          <rect x="257" y="81" width="82" height="78" rx="6" className="focus-node"/>
          <text x="298" y="104" textAnchor="middle">Context</text>
          <g className="context-network"><path d="M281 137L298 120L315 137H281"/><circle cx="281" cy="137" r="3"/><circle cx="298" cy="120" r="3"/><circle cx="315" cy="137" r="3"/></g>
        </g>
        <g className={selected === 2 ? 'products-group active' : 'products-group'}>
          <rect x="381" y="35" width="70" height="40" rx="5"/><rect x="381" y="100" width="70" height="40" rx="5"/><rect x="381" y="165" width="70" height="40" rx="5"/>
          <path className="product-lines" d="M394 63V53M405 63V47M416 63V43M394 113H435M394 121H428M394 129H432M394 192L405 180L416 187L435 174"/>
        </g>
        <g className="svg-labels"><text x="50" y="237" textAnchor="middle">Sources</text><text x="184" y="237" textAnchor="middle">Engineering</text><text x="298" y="237" textAnchor="middle">AI</text><text x="416" y="237" textAnchor="middle">Apps</text></g>
      </svg>
    </div>
    <div className="diagram-controls">
      <div className="diagram-options" role="group" aria-labelledby="diagram-heading">
        {explanations.map((step, index) => <button key={step.name} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{step.name}</button>)}
      </div>
      <div className="diagram-explanation" aria-live="polite" aria-atomic="true">
        {explanations.map((step, index) => (
          <div key={step.name} aria-hidden={index !== selected}>
            <strong>{step.title}</strong>
            <p>{step.detail}</p>
          </div>
        ))}
      </div>
    </div>
  </div>;
}

export function PlatformDrawing() {
  return <svg className="platform-drawing" viewBox="0 0 500 170" role="img" aria-label="Example showing how events and sessions become tables for counting page views, errors and visits.">
    <g className="svg-labels"><text x="16" y="18">Sources</text><text x="185" y="18">Staging</text><text x="354" y="18">Daily counts</text></g>
    <g className="wires"><path d="M147 58H185M147 116H185M316 58H335V47H354M316 58H335V91H354M316 116H335V135H354M316 66H326V135H335"/></g>
    {[[16,39,131,38],[16,97,131,38],[185,39,131,38],[185,97,131,38],[354,30,131,34],[354,74,131,34],[354,118,131,34]].map((box,index)=><rect key={index} x={box[0]} y={box[1]} width={box[2]} height={box[3]} rx="4" className={index===2?'focus-node':'graph-node'}/>)}
    <g className="node-text"><text x="28" y="62">Events</text><text x="28" y="120">Snapshots</text><text x="197" y="62">Event data</text><text x="197" y="120">Visit data</text><text x="366" y="51">Page views</text><text x="366" y="95">Errors</text><text x="366" y="139">Visits</text></g>
  </svg>;
}

export function ProjectDrawing({ kind }: { kind: 'basketball' | 'landscape' | 'references' }) {
  return <svg className="project-drawing" viewBox="0 0 300 136" role="img" aria-label={kind === 'basketball' ? 'Example of college stats feeding into a prediction' : kind === 'landscape' ? 'A landscape split into tiles for classification' : 'Three versions of a citation grouped as one reference'}>
    {kind==='basketball' ? <><text x="18" y="25" className="svg-small">College stats</text><path className="wires" d="M18 33H282M156 44V116"/><g className="feature-bars"><rect x="20" y="48" width="79" height="8" rx="2"/><rect x="20" y="67" width="108" height="8" rx="2"/><rect x="20" y="86" width="65" height="8" rx="2"/><rect x="20" y="105" width="94" height="8" rx="2"/></g><circle cx="223" cy="77" r="31" className="output-track"/><path d="M223 46A31 31 0 0 1 249 94" className="output-arc"/><text x="223" y="82" textAnchor="middle" className="model-text">ML</text></> : kind==='landscape' ? <><rect x="18" y="15" width="176" height="108" rx="3" className="landscape-sky"/><path d="M18 101L61 38L93 73L132 25L194 100V123H18Z" className="mountain-back"/><path d="M18 110L56 82L95 111L146 67L194 99V123H18Z" className="mountain-front"/><path d="M62 15V123M106 15V123M150 15V123M18 51H194M18 87H194" className="tile-grid"/><text x="214" y="32" className="svg-small">Tiles</text><g className="feature-bars"><rect x="214" y="44" width="65" height="6" rx="1"/><rect x="214" y="62" width="37" height="6" rx="1"/><rect x="214" y="80" width="49" height="6" rx="1"/></g></> : <><text x="18" y="24" className="svg-small">Source records</text><text x="191" y="24" className="svg-small">One reference</text><g className="graph-node"><rect x="18" y="38" width="107" height="22" rx="3"/><rect x="18" y="70" width="107" height="22" rx="3"/><rect x="18" y="102" width="107" height="22" rx="3"/></g><path className="wires" d="M125 49H155V81H188M125 81H188M125 113H155V81"/><rect x="188" y="63" width="95" height="36" rx="4" className="focus-node"/><path d="M202 80H239M253 79L260 86L272 73" className="product-lines"/></>}
  </svg>;
}
