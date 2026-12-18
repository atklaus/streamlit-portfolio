import { useState } from 'react';

const explanations = [
  { name: 'Foundations', title: 'Make the data dependable.', detail: 'Normalize, connect and validate source data before asking a model to reason over it.' },
  { name: 'Context', title: 'Give intelligence something to work with.', detail: 'Retrieve relevant evidence, preserve relationships and provide the right information for the task.' },
  { name: 'Outcomes', title: 'Build something people can use.', detail: 'Choose an appropriate model, measure its quality and connect the result to a useful decision.' },
];

export function Architecture() {
  const [selected, setSelected] = useState(0);
  return <div className="architecture">
    <div className="diagram-heading"><span>From data to intelligence</span><span className="mono">System design</span></div>
    <div className="architecture-drawing" data-stage={selected}>
      <svg viewBox="0 0 460 240" role="img" aria-labelledby="architecture-title architecture-description">
        <title id="architecture-title">From sources to useful products</title>
        <desc id="architecture-description">Records, documents and events become trusted data. Context connects that foundation to intelligent applications, analysis and decisions.</desc>
        <g className="wires"><path d="M92 48H110V120H133M92 120H133M92 192H110V120M236 120H257M339 120H363V55H381M363 120H381M363 120V185H381"/></g>
        <g className={selected === 0 ? 'source-group active' : 'source-group'}>
          <rect x="8" y="25" width="84" height="46" rx="5"/><rect x="8" y="97" width="84" height="46" rx="5"/><rect x="8" y="169" width="84" height="46" rx="5"/>
          <text x="19" y="45">Records</text><text x="19" y="60" className="svg-small">Structured</text>
          <text x="19" y="117">Documents</text><text x="19" y="132" className="svg-small">Unstructured</text>
          <text x="19" y="189">Events</text><text x="19" y="204" className="svg-small">Signals</text>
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
        <g className="svg-labels"><text x="50" y="237" textAnchor="middle">Sources</text><text x="184" y="237" textAnchor="middle">Engineering</text><text x="298" y="237" textAnchor="middle">Intelligence</text><text x="416" y="237" textAnchor="middle">Products</text></g>
      </svg>
    </div>
    <div className="diagram-controls">
      <div className="diagram-options" role="group" aria-label="Explore the engineering philosophy">
        {explanations.map((step, index) => <button key={step.name} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{step.name}</button>)}
      </div>
      <div className="diagram-explanation" aria-live="polite"><strong>{explanations[selected].title}</strong><p>{explanations[selected].detail}</p></div>
    </div>
  </div>;
}

export function PlatformDrawing() {
  return <svg className="platform-drawing" viewBox="0 0 500 170" role="img" aria-label="Illustrative lineage: event and session sources pass through staging models into analytics marts.">
    <g className="svg-labels"><text x="16" y="18">Sources</text><text x="185" y="18">Staging</text><text x="354" y="18">Marts</text></g>
    <g className="wires"><path d="M147 58H185M147 116H185M316 58H335V47H354M316 58H335V91H354M316 116H335V135H354"/></g>
    {[[16,39,131,38],[16,97,131,38],[185,39,131,38],[185,97,131,38],[354,30,131,34],[354,74,131,34],[354,118,131,34]].map((box,index)=><rect key={index} x={box[0]} y={box[1]} width={box[2]} height={box[3]} rx="4" className={index===2?'focus-node':'graph-node'}/>)}
    <g className="node-text"><text x="28" y="62">events</text><text x="28" y="120">sessions</text><text x="197" y="62">stg_events</text><text x="197" y="120">stg_sessions</text><text x="366" y="51">fct_pageviews</text><text x="366" y="95">fct_errors</text><text x="366" y="139">fct_sessions</text></g>
  </svg>;
}

export function ProjectDrawing({ kind }: { kind: 'basketball' | 'landscape' | 'references' }) {
  return <svg className="project-drawing" viewBox="0 0 300 136" role="img" aria-label={kind === 'basketball' ? 'Illustrative player feature profile and model output' : kind === 'landscape' ? 'Illustrative image split into inference tiles' : 'Illustrative reference matching and canonicalization'}>
    {kind==='basketball' ? <><text x="18" y="25" className="svg-small">Feature profile</text><path className="wires" d="M18 33H282M156 44V116"/><g className="feature-bars"><rect x="20" y="48" width="79" height="8" rx="2"/><rect x="20" y="67" width="108" height="8" rx="2"/><rect x="20" y="86" width="65" height="8" rx="2"/><rect x="20" y="105" width="94" height="8" rx="2"/></g><circle cx="223" cy="77" r="31" className="output-track"/><path d="M223 46A31 31 0 0 1 249 94" className="output-arc"/><text x="223" y="82" textAnchor="middle" className="model-text">ML</text></> : kind==='landscape' ? <><rect x="18" y="15" width="176" height="108" rx="3" className="landscape-sky"/><path d="M18 101L61 38L93 73L132 25L194 100V123H18Z" className="mountain-back"/><path d="M18 110L56 82L95 111L146 67L194 99V123H18Z" className="mountain-front"/><path d="M62 15V123M106 15V123M150 15V123M18 51H194M18 87H194" className="tile-grid"/><text x="214" y="32" className="svg-small">Tiles</text><g className="feature-bars"><rect x="214" y="44" width="65" height="6" rx="1"/><rect x="214" y="62" width="37" height="6" rx="1"/><rect x="214" y="80" width="49" height="6" rx="1"/></g></> : <><text x="18" y="24" className="svg-small">Source records</text><text x="191" y="24" className="svg-small">Canonical</text><g className="graph-node"><rect x="18" y="38" width="107" height="22" rx="3"/><rect x="18" y="70" width="107" height="22" rx="3"/><rect x="18" y="102" width="107" height="22" rx="3"/></g><path className="wires" d="M125 49H155V81H188M125 81H188M125 113H155V81"/><rect x="188" y="63" width="95" height="36" rx="4" className="focus-node"/><path d="M202 80H239M253 79L260 86L272 73" className="product-lines"/></>}
  </svg>;
}
