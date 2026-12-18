import { useState } from 'react';
import type { components } from '../api/openapi.generated';
type CleanerRequest = components['schemas']['CleanerRequest'];
type CleanerResult = components['schemas']['CleanerResult'];
type CleanerOptions = components['schemas']['CleanerOptions'];
type Mode = 'clean' | 'merge';
type Sample = 'scopus' | 'wos' | 'both';
const defaults: CleanerOptions = { auto_merge_threshold: 90, review_threshold: 88, doc_merge_threshold: 90, max_candidates_per_ref: 50 };

async function encoded(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(file);
  });
}
async function request(path: 'analyze' | 'export', body: unknown): Promise<CleanerResult> {
  const response = await fetch('/api/v1/cleaner/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === 'string' ? error.detail : 'The cleaner is unavailable. Try again or use the current demo.');
  }
  return response.json();
}
function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], {type: filename.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8'}));
  const link = document.createElement('a'); link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function ReferenceCleaner() {
  const [mode, setMode] = useState<Mode>('clean');
  const [sample, setSample] = useState<Sample | null>('scopus');
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<CleanerOptions>(defaults);
  const [result, setResult] = useState<CleanerResult | null>(null);
  const [submitted, setSubmitted] = useState<CleanerRequest | null>(null);
  const [approved, setApproved] = useState<string[]>([]);
  const [exports, setExports] = useState<CleanerResult['exports']>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reset = () => { setResult(null); setSubmitted(null); setApproved([]); setExports([]); setError(''); };
  async function analyze() {
    reset(); setBusy(true);
    try {
      if (!sample && !files.length) throw new Error('Select at least one file.');
      if (files.reduce((sum, file) => sum + file.size, 0) > 2 * 1024 * 1024) throw new Error('Combined file size must be at most 2 MiB.');
      if ((options.review_threshold ?? 88) > (options.auto_merge_threshold ?? 90)) throw new Error('Review threshold must not exceed the auto-merge threshold.');
      const body: CleanerRequest = { mode, sample, options, files: await Promise.all(files.map(async file => {
        const suffix = file.name.toLowerCase().endsWith('.csv') ? '.csv' : '.txt';
        return { suffix, content: await encoded(file) };
      })) };
      const data = await request('analyze', body);
      setSubmitted(body); setResult(data);
    } catch (err) { setError(err instanceof Error ? err.message : 'Analysis failed.'); }
    finally { setBusy(false); }
  }
  async function createExports() {
    if (!result || !submitted) return;
    setBusy(true); setError(''); setExports([]);
    try { setExports((await request('export', {...submitted, operation_id: result.operation_id, approved})).exports); }
    catch (err) { setError(err instanceof Error ? err.message : 'Export failed.'); }
    finally { setBusy(false); }
  }
  function changeOption(key: keyof CleanerOptions, value: number) { reset(); setOptions(previous => ({ ...previous, [key]: value })); }
  return <section className="cleaner-section" aria-labelledby="cleaner-heading">
    <h2 id="cleaner-heading">Clean and reconcile references.</h2>
    <form className="cleaner-panel" onSubmit={event => { event.preventDefault(); void analyze(); }}>
      <fieldset disabled={busy}><legend>Choose your task</legend><div className="stack-switch">
        <button type="button" aria-pressed={mode === 'clean'} onClick={() => { reset(); setMode('clean'); setSample('scopus'); setFiles([]); }}>Clean one export</button>
        <button type="button" aria-pressed={mode === 'merge'} onClick={() => { reset(); setMode('merge'); setSample('both'); setFiles([]); }}>Merge exports</button>
      </div></fieldset>
      <fieldset disabled={busy}><legend>Source files</legend><div className="cleaner-samples">
        {(mode === 'merge' ? ['both'] : ['scopus', 'wos']).map(item => <button type="button" key={item} className="button" aria-pressed={sample === item} onClick={() => { reset(); setSample(item as Sample); setFiles([]); }}>{item === 'both' ? 'Scopus + WoS sample' : item === 'scopus' ? 'Scopus sample' : 'Web of Science sample'}</button>)}
        <button type="button" className="button" aria-pressed={sample === null} onClick={() => { reset(); setSample(null); setFiles([]); }}>Upload my files</button>
      </div>
      {sample === null && <div className="cleaner-upload"><label htmlFor="cleaner-files">Scopus CSV or Web of Science TXT</label><input type="file" id="cleaner-files" accept=".csv,.txt" multiple={mode === 'merge'} onChange={event => { reset(); setFiles(Array.from(event.target.files ?? [])); }}/><p>{files.map(file => file.name).join(', ')}</p></div>}
      <p className="small-muted">Limits: 2 MiB total, 1–1000 documents, at most 5000 references. Files are processed temporarily; no upload is stored by the application.</p></fieldset>
      <fieldset disabled={busy}><legend>Matching thresholds</legend><div className="cleaner-options">
        <label>Auto-merge confidence<input type="number" min={0} max={100} required value={options.auto_merge_threshold} onChange={event => changeOption('auto_merge_threshold', Number(event.target.value))}/></label>
        <label>Review confidence<input type="number" min={0} max={100} required value={options.review_threshold} onChange={event => changeOption('review_threshold', Number(event.target.value))}/></label>
        {mode === 'merge' && <label>Document merge confidence<input type="number" min={50} max={100} required value={options.doc_merge_threshold} onChange={event => changeOption('doc_merge_threshold', Number(event.target.value))}/></label>}
      </div><p className="small-muted">Higher auto-merge thresholds reduce automatic matches. Pairs between the review and auto-merge thresholds are presented for explicit approval.</p></fieldset>
      <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Processing…' : 'Analyze references'}</button>
    </form>
    {error && <p className="cleaner-error" role="alert">{error}</p>}
    {result && <section className="cleaner-panel" aria-labelledby="review-heading"><h3 id="review-heading">Review results</h3>
      <dl className="cleaner-stats"><div><dt>Documents</dt><dd>{result.summary.documents}</dd></div><div><dt>Unique references</dt><dd>{result.summary.unique_references}</dd></div><div><dt>Automatic clusters</dt><dd>{result.summary.clusters}</dd></div><div><dt>Review pairs</dt><dd>{result.summary.review_pairs}</dd></div></dl>
      {result.pairs.length ? <><p className="small-muted">Select pairs to merge. Unselected pairs stay separate unless linked through another approved or automatic match.</p><div className="cleaner-review">{result.pairs.map(pair => <label key={pair.id} className="cleaner-pair"><input type="checkbox" disabled={busy} checked={approved.includes(pair.id)} onChange={event => {setExports([]); setApproved(previous => event.target.checked ? [...previous, pair.id] : previous.filter(id => id !== pair.id));}}/><span><strong>{pair.confidence}% similarity</strong><span>{pair.raw_reference_a}</span><span>{pair.raw_reference_b}</span></span></label>)}</div></> : <p>No pairs require manual review at these thresholds.</p>}
      <button type="button" className="button button-primary" disabled={busy} onClick={() => void createExports()}>Prepare exports</button>
      {!!exports.length && <div className="cleaner-downloads"><h3>Download results</h3>{exports.map(artifact => <button type="button" className="button" key={artifact.filename} onClick={() => download(artifact.filename, artifact.text)}>{artifact.filename}</button>)}</div>}
    </section>}
    <p className="figure-note">This is the new bounded workflow. The <a className="text-link" href="https://databuilds.dev/app/bibliometrix_reference_cleaner">current Streamlit demo</a> remains available with its advanced options.</p>
  </section>;
}
