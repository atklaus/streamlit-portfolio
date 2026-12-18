import { useEffect, useRef, useState } from 'react';
import { ellipseEstimate, happyPrime, lifeStep } from '../content/labAlgorithms';
const SIZE=12;
function preset(name: string) {
  const board=Array<boolean>(SIZE*SIZE).fill(false);
  const cells = name==='glider'? [[2,3],[3,4],[4,2],[4,3],[4,4]] : name==='blinker' ? [[5,4],[5,5],[5,6]] : [];
  cells.forEach(([r,c])=>{board[r*SIZE+c]=true;}); return board;
}
export function Life() {
  const [board,setBoard]=useState(()=>preset('glider')), [generation,setGeneration]=useState(0), [running,setRunning]=useState(false), [active,setActive]=useState(0);
  const grid=useRef<HTMLDivElement>(null);
  const step=()=>{setBoard(previous=>lifeStep(previous,SIZE));setGeneration(value=>value+1);};
  useEffect(()=>{if(!running)return;const id=window.setInterval(()=>{setBoard(previous=>lifeStep(previous,SIZE));setGeneration(value=>value+1);},350);return()=>window.clearInterval(id);},[running]);
  const reset=(name:string)=>{setRunning(false);setGeneration(0);setBoard(preset(name));};
  return <section className="lab-experiment" id="life" aria-labelledby="life-heading"><div><h2 id="life-heading">Conway’s Game of Life</h2><p>Four simple rules create complex behavior. A live cell survives with two or three neighbors; a dead cell becomes live with exactly three. This board wraps around its edges.</p>
    <div className="lab-controls"><button className="button button-primary" onClick={()=>setRunning(!running)}>{running?'Pause':'Run'}</button><button className="button" onClick={step} disabled={running}>Step</button><button className="button" onClick={()=>reset('glider')}>Glider</button><button className="button" onClick={()=>reset('blinker')}>Blinker</button><button className="button" onClick={()=>reset('clear')}>Clear</button></div>
    <p className="small-muted">Toggle cells, then step or run the simulation. Use arrow keys to move between cells.</p><p><strong>Generation {generation}</strong> · {board.filter(Boolean).length} live cells</p><a className="text-link" href="https://databuilds.dev/app/game_of_life">Original experiment</a></div>
    <div className="life-grid" ref={grid} aria-label="Life board">{board.map((alive,index)=><button type="button" key={index} aria-label={'Row '+(Math.floor(index/SIZE)+1)+', column '+(index%SIZE+1)} aria-pressed={alive} tabIndex={active===index?0:-1} onFocus={()=>setActive(index)} onClick={()=>{setRunning(false);setBoard(previous=>previous.map((value,i)=>i===index?!value:value));}}
    onKeyDown={event=>{const delta:Record<string,number>={ArrowUp:-SIZE,ArrowDown:SIZE,ArrowLeft:-1,ArrowRight:1};if(!(event.key in delta))return;event.preventDefault();const next=(index+delta[event.key]+SIZE*SIZE)%(SIZE*SIZE);setActive(next);(grid.current?.children[next] as HTMLElement)?.focus();}}/>)}</div>
  </section>;
}
export function Ellipses(){
  const [offset,setOffset]=useState(2), [samples,setSamples]=useState(2000), [seed,setSeed]=useState(42);
  const [result,setResult]=useState(()=>ellipseEstimate(3,2,2,2000,42));
  const scale=Math.min(320/(result.right-result.left),160/(result.top-result.bottom));
  const x=(value:number)=>180+(value-(result.left+result.right)/2)*scale;
  const y=(value:number)=>100-value*scale;
  const [plottedOffset,setPlottedOffset]=useState(2);
  return <section className="lab-experiment" id="ellipses" aria-labelledby="ellipse-heading"><div><h2 id="ellipse-heading">Monte Carlo ellipses</h2><p>Estimate the overlap of two congruent ellipses by sampling uniformly from their bounding rectangle. More samples generally reduce sampling error.</p><div className="cleaner-options"><label>Horizontal offset<input type="number" min={0} max={8} step={.25} value={offset} onChange={e=>setOffset(Number(e.target.value))}/></label><label>Samples<input type="number" min={100} max={50000} step={100} value={samples} onChange={e=>setSamples(Number(e.target.value))}/></label><label>Seed<input type="number" min={0} max={1000000} value={seed} onChange={e=>setSeed(Number(e.target.value))}/></label></div><button type="button" className="button button-primary" disabled={!Number.isFinite(offset)||offset<0||offset>8||!Number.isInteger(samples)||samples<100||samples>50000||!Number.isSafeInteger(seed)||seed<0||seed>1000000} onClick={()=>{setResult(ellipseEstimate(3,2,offset,samples,seed));setPlottedOffset(offset);}}>Run simulation</button><p className="small-muted">This browser version uses a seeded numerical generator. The original used text from War and Peace.</p><a className="text-link" href="https://databuilds.dev/app/ellipses">Original experiment</a></div><div className="lab-visual"><svg viewBox="0 0 360 200" role="img" aria-label={'Estimated ellipse overlap '+result.estimate.toFixed(2)+' square units'}>
    <ellipse cx={x(0)} cy={y(0)} rx={3*scale} ry={2*scale} fill="none" stroke="currentColor"/><ellipse cx={x(plottedOffset)} cy={y(0)} rx={3*scale} ry={2*scale} fill="none" stroke="currentColor"/>
    {result.points.map((point,i)=><circle key={i} cx={x(point.x)} cy={y(point.y)} r={1.6} fill={point.inside?'var(--color-accent)':'var(--color-muted)'} opacity={point.inside ? .85 : .3}/>)}
  </svg><strong className="lab-result">{result.estimate.toFixed(2)} square units</strong><p>{result.hits.toLocaleString('en-US')} of {result.n.toLocaleString('en-US')} samples in both ellipses. Up to 800 plotted.</p></div></section>;
}
export function HappyPrime(){
  const [value,setValue]=useState('19'),[result,setResult]=useState(()=>happyPrime(19)),[label,setLabel]=useState(19);
  const [error,setError]=useState('');
  return <section className="lab-experiment" id="happy-prime" aria-labelledby="prime-heading"><div><h2 id="prime-heading">Happy Prime</h2><p>Repeatedly sum the squares of an integer's digits. A happy number reaches one; another enters a cycle. Primality is a separate property.</p><form onSubmit={event=>{event.preventDefault();try{const n=Number(value);const next=happyPrime(n);setLabel(n);setResult(next);setError('');}catch(err){setError((err as Error).message);}}}><label className="cleaner-options">Integer<input type="number" min={1} max={1000000000} step={1} value={value} required onChange={event=>setValue(event.target.value)}/></label><button className="button button-primary">Check number</button></form>{error&&<p role="alert">{error}</p>}<a className="text-link" href="https://databuilds.dev/app/happy_prime">Original experiment</a></div><div className="lab-visual"><strong className="lab-result">{label} is {result.happy?'happy':'not happy'} and {result.prime?'prime':'not prime'}.</strong><div className="number-sequence" aria-label="Digit-square sequence">{result.sequence.map((item,index)=><span key={index}>{index>0&&<span aria-hidden="true"> → </span>}<code>{item}</code></span>)}</div><p>{result.happy?'The sequence reaches 1.':'The sequence repeats a value.'}</p></div></section>;
}
