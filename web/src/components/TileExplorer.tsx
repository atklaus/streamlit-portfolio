import { useState } from 'react';
import type { components } from '../api/openapi.generated';
import { percent } from './ModelTools';

type Frame = components['schemas']['LandscapeResult'];
type Tile = components['schemas']['TilePrediction'];
const colors: Record<string, string> = {
  buildings: '#e15759', forest: '#139967', glacier: '#72d6e7',
  mountain: '#f5aa37', sea: '#2762c1', street: '#ad6bdf',
};

// At the last edge, two adjacent windows can differ by just a pixel.
// Use the closest centre among windows that actually cover the pointer.
export function pickRegion(tiles: Tile[], x: number, y: number) {
  let nearest = -1, best = Infinity;
  tiles.forEach((tile, index) => {
    const dx = x - tile.x, dy = y - tile.y;
    if (dx < 0 || dy < 0 || dx > tile.width || dy > tile.height) return;
    const distance = (dx - tile.width / 2) ** 2 + (dy - tile.height / 2) ** 2;
    if (distance < best) {
      best = distance;
      nearest = index;
    }
  });
  return nearest;
}

export function TileExplorer({ frame, preview }: { frame: Frame; preview: string }) {
  const { resized_width: w, resized_height: h, regions } = frame;
  const [index, setIndex] = useState(0);
  const [opacity, setOpacity] = useState(48);
  const [tint, setTint] = useState(true);
  const [grid, setGrid] = useState(true);
  const [original, setOriginal] = useState(false);
  const [filter, setFilter] = useState('');
  const tile = regions[index];
  const padRight = frame.tile_width - tile.width;
  const padBottom = frame.tile_height - tile.height;
  const columns = regions.filter(r => r.y === 0).length;
  const position = (r: Tile) => ({ x: r.x, y: r.y, width: r.width, height: r.height });
  const shape = (r: Tile) => ({
    left: (100 * r.x / w) + '%', top: (100 * r.y / h) + '%',
    width: (100 * r.width / w) + '%', height: (100 * r.height / h) + '%',
  });
  const row = Math.floor(index / columns) + 1, column = index % columns + 1;
  function select(i: number) {
    if (i < 0 || i >= regions.length) return;
    setIndex(i);
    setOriginal(false);
  }
  return <section className={'tile-explorer' + (frame.stored_orientation ? ' raw-webp' : '')} aria-labelledby="map-title">
    <div className="tile-title">
      <div>
        <p className="kicker">Whole photo · {frame.tiles} {frame.tiles === 1 ? 'tile' : 'tiles'}</p>
        <h2 id="map-title">{frame.label} · {percent(frame.scores[0].probability)} average score</h2>
      </div>
      <button className="button" aria-pressed={original} onClick={() => setOriginal(!original)}>Original photo</button>
    </div>
    <p className="small-muted" id="tile-help">
      Select a spot or use the arrow keys. Tiles overlap. The outline shows the exact area for the selected vote.
      Each color represents a whole tile’s top choice. Where tiles overlap, one color covers the other.
      {frame.stored_orientation && ' The classifier reads WebP in its stored orientation.'}
    </p>
    {frame.scores[0].votes < Math.max(...frame.scores.map(s => s.votes)) &&
      <p>More tiles picked {frame.scores.reduce((a, b) => a.votes >= b.votes ? a : b).label}, but {frame.label} had the highest score when I averaged all six scores separately across the photo.</p>}
    <div className="tile-workspace">
      <div>
        <div className="tile-stage">
          <div className="tile-frame" style={{ width: 'min(100%, ' + (470 * w / h) + 'px)' }}>
            <img src={preview} alt="Photo as oriented for the classifier" style={{aspectRatio: w + '/' + h}} />
            <div role="slider" tabIndex={0} className="tile-map" aria-label="Inspect tile"
              aria-valuemin={1} aria-valuemax={regions.length} aria-valuenow={index+1}
              aria-valuetext={`Tile ${index+1}, row ${row}, column ${column}, ${tile.label}`}
              aria-describedby="tile-help" onClick={event => {
                const box = event.currentTarget.getBoundingClientRect();
                select(pickRegion(regions, (event.clientX - box.left) * w / box.width, (event.clientY - box.top) * h / box.height));
              }} onKeyDown={event => {
                const next: Record<string, number> = { ArrowLeft: index-1, ArrowRight: index+1, ArrowUp: index-columns,
                  ArrowDown: index+columns, Home: 0, End: regions.length-1 };
                if (Object.hasOwn(next, event.key)) {
                  event.preventDefault();
                  select(next[event.key]);
                }
              }}>
              {!original && <>
                <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
                  {tint && <g opacity={opacity/100}>
                    {regions.map((r, i) => (!filter || filter === r.label) &&
                      <rect key={i} {...position(r)} fill={colors[r.label]} />)}
                  </g>}
                  {grid && regions.map((r, i) => <rect key={i} {...position(r)} fill="none"
                    stroke="#fff" strokeOpacity=".7" vectorEffect="non-scaling-stroke" />)}
                </svg>
                <span style={shape(tile)} />
              </>}
            </div>
          </div>
        </div>
        <div className="tile-controls">
          <label><input type="checkbox" checked={grid} onChange={() => {setGrid(!grid); setOriginal(false);}}/> Boundaries</label>
          <label><input type="checkbox" checked={tint} onChange={() => {setTint(!tint); setOriginal(false);}}/> Colors</label>
          <label>Opacity <input type="range" min="0" max="100" value={opacity}
            onChange={e => { setOpacity(+e.target.value); setOriginal(false); setTint(true); }}/> {opacity}%</label>
        </div>
        <div className="tile-legend" role="group" aria-label="Highlight a class">
          {['', ...frame.scores.filter(r => r.votes > 0).map(r => r.label)].map(label =>
            <button key={label} type="button" aria-pressed={filter === label}
              onClick={() => {
                setFilter(label); setOriginal(false); setTint(true);
                if (label) select(regions.findIndex(r => r.label === label));
              }}>
              {label && <i style={{backgroundColor: colors[label]}}/>}{label || 'All classes'}
            </button>)}
        </div>
      </div>
      <div className="tile-inspector">
        <div className="tile-controls">
          <button className="button" disabled={!index} onClick={() => select(index-1)} aria-label="Previous tile">←</button>
          <select aria-label="Selected tile" value={index} onChange={e => select(+e.target.value)}>
            {regions.map((r,i) => <option value={i} key={i}>Tile {i+1} · {r.label}</option>)}
          </select>
          <button className="button" disabled={index+1 === regions.length} onClick={() => select(index+1)} aria-label="Next tile">→</button>
        </div>
        <div className="tile-detail">
          <div className="tile-crop" style={{aspectRatio: tile.width + '/' + tile.height, width: 'min(100%, ' + (144 * tile.width/tile.height) + 'px)'}}>
            <img src={preview} alt="Selected region before edge padding" style={{
              width: (100*w/tile.width)+'%', height: (100*h/tile.height)+'%',
              left: (-100*tile.x/tile.width)+'%', top: (-100*tile.y/tile.height)+'%',
            }}/>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <strong>{tile.label} · {percent(tile.scores[tile.label])}</strong>
            <div>Row {row}, column {column}</div>
            <div>Starts at ({tile.x}, {tile.y})</div>
            <div>{tile.width} × {tile.height} px</div>
          </div>
        </div>
        {(padBottom > 0 || padRight > 0) && <p className="small-muted">The model repeats
          {padRight ? ` the right edge for ${padRight} more columns` : ` the bottom edge for ${padBottom} more rows`}.
          Use the tile selector for narrow strips.</p>}
        <dl>{Object.entries(tile.scores).sort((a,b) => b[1]-a[1]).map(([name, value]) =>
          <div key={name}><dt><i style={{backgroundColor: colors[name]}}/>{name}</dt><dd>{percent(value)}</dd></div>)}</dl>
      </div>
    </div>
    <p className="small-muted">
      {frame.width} × {frame.height} source → {w} × {h} resized → {frame.tiles} inputs of {frame.tile_width} × {frame.tile_height} → six averages.
      Coordinates start at the top left of the resized image. The crop shows the corresponding part of your photo.
    </p>
  </section>;
}
