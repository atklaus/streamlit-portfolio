import { submission } from '../api/telemetry';
import { useState } from 'react';
import { submit } from '../api/client';
import { RequestStatus } from './ModelTools';
import type { components } from '../api/openapi.generated';
type CleanerRequest = components['schemas']['CleanerRequest'];
type CleanerResult = components['schemas']['CleanerResult'];
type CleanerOptions = components['schemas']['CleanerOptions'];
type Mode = 'clean' | 'merge';
type Sample = 'scopus' | 'wos' | 'both';
const defaults: CleanerOptions = {
  auto_merge_threshold: 85,
  review_threshold: 85,
  doc_merge_threshold: 90,
  max_candidates_per_ref: 50,
  journal_match_bonus: 3,
  enable_structured_override: true,
  enable_initials_normalization: true,
  boilerplate_tokens: ['vol', 'no', 'pp', 'p', 'v', 'issue', 'iss'],
  verbose: false,
  deduplicate: false,
};

async function encoded(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(file);
  });
}
function download(filename: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], {
      type: filename.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function ReferenceCleaner() {
  const [mode, setMode] = useState<Mode>('clean');
  const [sample, setSample] = useState<Sample | null>('scopus');
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<CleanerOptions>(defaults);
  const [result, setResult] = useState<CleanerResult | null>(null);
  const [submitted, setSubmitted] = useState<CleanerRequest | null>(null);
  const [decisions, setDecisions] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [minimum, setMinimum] = useState(0);
  const [tokens, setTokens] = useState(defaults.boilerplate_tokens.join(', '));
  const [mapping, setMapping] = useState<CleanerResult['mapping']>([]);
  const ids = (action: string) => Object.keys(decisions).filter((id) => decisions[id] === action);
  const visible =
    result?.pairs.filter(
      (pair) =>
        pair.confidence >= minimum &&
        [pair.raw_reference_a, pair.raw_reference_b].some((text) =>
          text.toLowerCase().includes(search.trim().toLowerCase()),
        ),
    ) ?? [];
  const [exports, setExports] = useState<CleanerResult['exports']>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reset = () => {
    setResult(null);
    setSubmitted(null);
    setDecisions({});
    setSearch('');
    setMinimum(0);
    setMapping([]);
    setExports([]);
    setError('');
  };
  async function analyze() {
    if (busy) return;
    reset();
    setBusy(true);
    try {
      if (!sample && !files.length) throw new Error('Select at least one file.');
      if (files.length > 5 || files.some((file) => !/\.(csv|txt)$/i.test(file.name) || !file.size))
        throw new Error('Select up to five nonempty CSV or TXT files.');
      if (files.reduce((sum, file) => sum + file.size, 0) > 2 * 1024 * 1024)
        throw new Error('Combined file size must be at most 2 MiB.');
      if ((options.review_threshold ?? 88) > (options.auto_merge_threshold ?? 90))
        throw new Error('Review threshold must not exceed the auto-merge threshold.');
      const body: CleanerRequest = {
        mode,
        sample,
        options: {
          ...options,
          boilerplate_tokens: tokens
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
        },
        files: await Promise.all(
          files.map(async (file) => {
            const suffix = file.name.toLowerCase().endsWith('.csv') ? '.csv' : '.txt';
            return { suffix, content: await encoded(file) };
          }),
        ),
      };
      const data = await submit('/api/v1/cleaner/analyze', body);
      submission('bibliometrix_reference_cleaner');
      setSubmitted(body);
      setResult(data);
      setMapping(data.mapping);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setBusy(false);
    }
  }
  async function createExports() {
    if (busy || !result || !submitted) return;
    setBusy(true);
    setError('');
    setExports([]);
    try {
      const data = await submit('/api/v1/cleaner/export', {
        ...submitted,
        operation_id: result.operation_id,
        approved: ids('merge'),
        kept: ids('keep'),
      });
      setExports(data.exports);
      setMapping(data.mapping);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setBusy(false);
    }
  }
  function changeOption<K extends keyof CleanerOptions>(key: K, value: CleanerOptions[K]) {
    reset();
    setOptions((previous) => ({ ...previous, [key]: value }));
  }
  return (
    <section className="cleaner-section" aria-labelledby="cleaner-heading">
      <h2 id="cleaner-heading">Clean and reconcile references.</h2>
      <form
        className="cleaner-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void analyze();
        }}
      >
        <fieldset disabled={busy}>
          <legend>Choose your task</legend>
          <div className="stack-switch">
            <button
              type="button"
              aria-pressed={mode === 'clean'}
              onClick={() => {
                reset();
                setMode('clean');
                setOptions({ ...options, deduplicate: false });
                setSample('scopus');
                setFiles([]);
              }}
            >
              Clean one export
            </button>
            <button
              type="button"
              aria-pressed={mode === 'merge'}
              onClick={() => {
                reset();
                setMode('merge');
                setOptions({ ...options, deduplicate: true });
                setSample('both');
                setFiles([]);
              }}
            >
              Merge exports
            </button>
          </div>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Source files</legend>
          <div className="cleaner-samples">
            {(mode === 'merge' ? ['both'] : ['scopus', 'wos']).map((item) => (
              <button
                type="button"
                key={item}
                className="button"
                aria-pressed={sample === item}
                onClick={() => {
                  reset();
                  setSample(item as Sample);
                  setFiles([]);
                }}
              >
                {item === 'both'
                  ? 'Scopus + WoS sample'
                  : item === 'scopus'
                    ? 'Scopus sample'
                    : 'Web of Science sample'}
              </button>
            ))}
            <button
              type="button"
              className="button"
              aria-pressed={sample === null}
              onClick={() => {
                if (sample !== null) {
                  reset();
                  setSample(null);
                  setFiles([]);
                }
              }}
            >
              Upload my files
            </button>
          </div>
          {sample === null && (
            <div className="cleaner-upload">
              <label htmlFor="cleaner-files">Scopus CSV or Web of Science TXT</label>
              <input
                type="file"
                id="cleaner-files"
                accept=".csv,.txt"
                multiple={mode === 'merge'}
                onChange={(event) => {
                  reset();
                  setFiles(Array.from(event.target.files ?? []));
                }}
              />
              <p>{files.map((file) => file.name).join(', ')}</p>
            </div>
          )}
          <p className="small-muted">
            Use up to five files in Merge. The combined limit is 2 MiB, 1,000 documents and 5,000 references
            with at most 1,500 distinct entries. Temporary files are removed after processing.
          </p>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Matching thresholds</legend>
          <div className="cleaner-options">
            <label>
              Auto-merge confidence
              <input
                type="number"
                min={0}
                max={100}
                required
                value={options.auto_merge_threshold}
                onChange={(event) => changeOption('auto_merge_threshold', Number(event.target.value))}
              />
            </label>
            <label>
              Review confidence
              <input
                type="number"
                min={0}
                max={100}
                required
                value={options.review_threshold}
                onChange={(event) => changeOption('review_threshold', Number(event.target.value))}
              />
            </label>
            {mode === 'merge' && (
              <label>
                Document merge confidence
                <input
                  type="number"
                  min={50}
                  max={100}
                  required
                  value={options.doc_merge_threshold}
                  onChange={(event) => changeOption('doc_merge_threshold', Number(event.target.value))}
                />
              </label>
            )}
          </div>
          <p className="small-muted">
            Higher auto-merge thresholds reduce automatic matches. Pairs between the review and auto-merge
            thresholds are presented for explicit approval.
          </p>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Matching options</legend>
          <details>
            <summary>Advanced settings</summary>
            <div className="cleaner-options">
              <label>
                Max candidates per reference
                <input
                  type="number"
                  required
                  min={5}
                  max={200}
                  value={options.max_candidates_per_ref}
                  onChange={(e) => changeOption('max_candidates_per_ref', Number(e.target.value))}
                />
              </label>
              <label>
                Journal match bonus
                <input
                  type="number"
                  required
                  min={0}
                  max={10}
                  value={options.journal_match_bonus}
                  onChange={(e) => changeOption('journal_match_bonus', Number(e.target.value))}
                />
              </label>
            </div>
            <label className="cleaner-upload">
              Boilerplate tokens (comma-separated)
              <input
                maxLength={400}
                value={tokens}
                onChange={(e) => {
                  reset();
                  setTokens(e.target.value);
                }}
              />
            </label>
            {(
              [
                ['enable_structured_override', 'Boost matching year, volume and page to at least 98%'],
                ['enable_initials_normalization', 'Join separated author initials'],
                ['deduplicate', 'Remove repeated canonical references within each document'],
                ['verbose', 'Show full reference mapping'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="cleaner-toggle">
                <input
                  type="checkbox"
                  checked={options[field]}
                  onChange={(e) => changeOption(field, e.target.checked)}
                />
                {label}
              </label>
            ))}
          </details>
        </fieldset>
        <button className="button button-primary" type="submit" disabled={busy}>
          {busy ? 'Processing…' : 'Analyze references'}
        </button>
      </form>
      <RequestStatus error={error} busy={busy ? 'Processing references…' : ''} />
      {result && (
        <section className="cleaner-panel" aria-labelledby="review-heading">
          <h3 id="review-heading">Review results</h3>
          <p role="status">
            {result.summary.references} references across {result.summary.documents} documents.{' '}
            {result.summary.canonical_documents} documents remain after processing.
          </p>
          {result.sources.map((item, i) => (
            <p className="small-muted" key={i}>
              {files[i]?.name ?? 'Sample'} · {item.format === 'scopus_csv' ? 'Scopus' : 'Web of Science'} ·{' '}
              {item.documents} documents · {item.references} references
            </p>
          ))}
          <dl className="cleaner-stats">
            <div>
              <dt>Documents</dt>
              <dd>{result.summary.documents}</dd>
            </div>
            <div>
              <dt>Unique references</dt>
              <dd>{result.summary.unique_references}</dd>
            </div>
            <div>
              <dt>Merged clusters</dt>
              <dd>{result.summary.merged_clusters}</dd>
            </div>
            <div>
              <dt>Review pairs</dt>
              <dd>{result.summary.review_pairs}</dd>
            </div>
          </dl>
          {result.pairs.length ? (
            <>
              <p className="small-muted">
                Only approved pairs merge manually. “Keep separate” flags conflicts with automatic or indirect
                merges. Uncertain pairs remain undecided in the review export.
              </p>
              <div className="cleaner-options">
                <label>
                  Search references
                  <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
                </label>
                <label>
                  Minimum confidence
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={minimum}
                    onChange={(e) => setMinimum(Number(e.target.value))}
                  />
                </label>
              </div>
              <p role="status">
                {visible.length} visible · {ids('merge').length} approved · {ids('keep').length} kept separate
              </p>
              {visible.length === 0 && (
                <p>No pairs match these filters. Clear the search or lower the minimum confidence.</p>
              )}
              <div className="cleaner-review">
                {visible.map((pair, index) => (
                  <label key={pair.id} className="cleaner-pair">
                    <span>
                      <strong>{pair.confidence}% similarity</strong>
                      <span>{pair.raw_reference_a}</span>
                      <span>{pair.raw_reference_b}</span>
                    </span>
                    <select
                      aria-label={'Decision for pair ' + (index + 1)}
                      disabled={busy}
                      value={decisions[pair.id] ?? 'unsure'}
                      onChange={(e) => {
                        setExports([]);
                        setError('');
                        setMapping(result.mapping);
                        setDecisions({ ...decisions, [pair.id]: e.target.value });
                      }}
                    >
                      <option value="unsure">Not sure</option>
                      <option value="merge">Merge</option>
                      <option value="keep">Keep separate</option>
                    </select>
                  </label>
                ))}
              </div>
            </>
          ) : (
            <p>
              No pairs require manual review at these thresholds. To review more candidates, lower the review
              confidence below the auto-merge confidence.
            </p>
          )}
          {!!mapping.length && (
            <details>
              <summary>Reference mapping · {mapping.length} entries</summary>
              <div className="cleaner-review" tabIndex={0}>
                {mapping.map((row) => (
                  <div className="cleaner-pair" key={row.raw_reference}>
                    <span>
                      <strong>
                        Cluster {row.cluster_id} · {row.reason} · {row.confidence}%
                      </strong>
                      <span>{row.raw_reference}</span>
                      <span>→ {row.canonical_reference}</span>
                    </span>
                  </div>
                ))}
              </div>
            </details>
          )}
          <button
            type="button"
            className="button button-primary"
            disabled={busy}
            onClick={() => void createExports()}
          >
            Prepare exports
          </button>
          {!!exports.length && (
            <div className="cleaner-downloads">
              <h3>Download results</h3>
              {exports.map((artifact) => (
                <button
                  type="button"
                  className="button"
                  key={artifact.filename}
                  onClick={() => download(artifact.filename, artifact.text)}
                >
                  {artifact.filename}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
      <p className="figure-note">
        Document matching checks DOI first, then title similarity within year and author groups. For manual
        reference review, set the review threshold lower than the automatic threshold.
      </p>
    </section>
  );
}
