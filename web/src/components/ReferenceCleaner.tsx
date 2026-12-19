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
const reasons: Record<string, string> = {
  doi_exact: 'Same DOI',
  fuzzy_high: 'Automatic match',
  manual_merge: 'Merged after review',
  manual_needed: 'No automatic match',
  unique: 'No match',
};
function count(value: number, noun: string) {
  return value.toLocaleString('en-US') + ' ' + noun + (value === 1 ? '' : 's');
}

async function encoded(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read that file. Select it again or try another export."));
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
  const autoMerge = options.auto_merge_threshold ?? 90;
  const review = options.review_threshold ?? 88;
  const [result, setResult] = useState<CleanerResult | null>(null);
  const [submitted, setSubmitted] = useState<CleanerRequest | null>(null);
  const [decisions, setDecisions] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [minimum, setMinimum] = useState(0);
  const [tokens, setTokens] = useState(defaults.boilerplate_tokens.join(', '));
  const [mapping, setMapping] = useState<CleanerResult['mapping']>([]);
  const ids = (action: string) => Object.keys(decisions).filter((id) => decisions[id] === action);
  const visible =
    result?.pairs.map((pair, index) => ({ ...pair, number: index + 1 })).filter(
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
      if (!sample && !files.length) throw new Error('Select at least one file or choose a sample.');
      if (files.length > 5) throw new Error('Choose up to five files to merge.');
      if (files.some((file) => !/\.(csv|txt)$/i.test(file.name) || !file.size))
        throw new Error("Choose a Scopus CSV or Web of Science TXT export and check that it isn't empty.");
      if (files.reduce((sum, file) => sum + file.size, 0) > 2 * 1024 * 1024)
        throw new Error('The files exceed 2 MiB in total. Try a smaller export or fewer files.');
      if (review > autoMerge)
        throw new Error('Set the review score at or below the auto-merge score.');
      const ignoredWords = tokens.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
      if (ignoredWords.length > 40 || ignoredWords.some((word) => word.length > 40))
        throw new Error('In Advanced settings, enter up to 40 words to ignore, each at most 40 characters long.');
      const body: CleanerRequest = {
        mode,
        sample,
        options: { ...options, boilerplate_tokens: ignoredWords },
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
      setError(err instanceof Error ? err.message : 'Check the export format and try again.');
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
      setError(err instanceof Error ? err.message : "Couldn't prepare the files. Try again.");
    } finally {
      setBusy(false);
    }
  }
  function changeOption<K extends keyof CleanerOptions>(key: K, value: CleanerOptions[K]) {
    reset();
    setOptions((previous) => ({ ...previous, [key]: value }));
  }
  return (
    <section className="cleaner-section" id="cleaner-heading" aria-label="Clean references">
      <p>
        Upload your Scopus or Web of Science exports below. You can also use the sample files if you'd
        like to see how it works.
      </p>
      <form
        className="cleaner-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void analyze();
        }}
      >
        <fieldset disabled={busy}>
          <legend>What would you like to do?</legend>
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
          <p className="small-muted">
            {mode === 'clean'
              ? 'Standardize the cited references in one file and keep the original export format.'
              : 'Combine up to five files into one CSV. The cleaner merges duplicate documents first, then checks their reference lists.'}
          </p>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>{mode === 'clean' ? 'Choose a file' : 'Choose your files'}</legend>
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
                  ? 'Scopus and Web of Science samples'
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
                aria-describedby="cleaner-limits cleaner-privacy"
                accept=".csv,.txt"
                multiple={mode === 'merge'}
                onChange={(event) => {
                  reset();
                  setFiles(Array.from(event.target.files ?? []));
                }}
              />
              {!!files.length && <p>{files.map((file) => file.name).join(', ')}</p>}
              <p className="small-muted" id="cleaner-limits">
                Include the References column in Scopus or the cited references in Web of Science plain text.
                You can upload up to 2 MiB in total, with up to 1,000 documents, 5,000 references and 1,500 distinct references.
              </p>
            </div>
          )}
          <p className="small-muted" id="cleaner-privacy">
            The server processes uploads when you analyze references and again when you prepare exports.
            It removes temporary files after each request. Filenames stay in your browser.
          </p>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Matching settings</legend>
          <p>
            The default settings are a good place to start. If you're working with a particularly messy
            dataset, you can adjust how closely records need to match.
          </p>
          <div className="cleaner-options">
            <label>
              Auto-merge score
              <input
                aria-describedby="reference-scores"
                type="number"
                min={0}
                max={100}
                required
                value={options.auto_merge_threshold}
                onChange={(event) => changeOption('auto_merge_threshold', Number(event.target.value))}
              />
            </label>
            <label>
              Review score
              <input
                aria-describedby="reference-scores"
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
                Document merge score
                <input
                  aria-describedby="document-score"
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
          <p className="small-muted" id="reference-scores">
            Similarity scores range from 0 to 100. The cleaner merges references that score{' '}
            {autoMerge} or higher.
            {review === autoMerge
              ? " With equal scores, there's no manual review. Lower the review score to check possible matches yourself."
              : review < autoMerge
                ? ' You can review pairs that score at least ' + review + ' but less than ' + autoMerge + '.'
                : ' Set the review score at or below the auto-merge score.'}
          </p>
          {mode === 'merge' && (
            <p className="small-muted" id="document-score">
              Documents with the same DOI merge automatically. If a DOI is missing, the titles must meet
              the document merge score (50–100) and the year and first author must match.
            </p>
          )}
          <details>
            <summary>How matching works</summary>
            <p>
              The same publication can appear a little differently depending on where it came from.
              A title might be formatted differently, an author's name might be abbreviated or one
              record might be missing a DOI.
            </p>
            <p>
              A DOI is a digital object identifier. The cleaner groups cited references by DOI when
              available. References without one go into separate groups based on year and first author
              or, if those are missing, the citation text. A missing DOI can keep two versions apart.
            </p>
            <p>
              Within each group the cleaner compares likely matches. Identical DOIs score 100.
              Otherwise, it compares the words after removing differences like punctuation and capitalization.
              A high score can still pair two different publications.
            </p>
            <p>
              Linked references form a cluster. The cleaner uses one version throughout the cluster,
              preferring entries with a DOI, then the longest citation. You can trace each change in
              the reference mapping file.
            </p>
            <p>
              You can review up to 500 pairs per run. If you get more, raise the review score
              or try a smaller file.
            </p>
          </details>
          <details>
            <summary>Advanced settings</summary>
            <div className="cleaner-options">
              <label>
                Candidates per reference (5–200)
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
                Journal match bonus (0–10 points)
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
            <p className="small-muted">
              A higher candidate limit lets the cleaner check more pairs in each group, which can take
              longer. The bonus adds points when both citations name the same recognized journal.
            </p>
            <label className="cleaner-upload">
              Words to ignore when comparing records (separate with commas)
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
                ['enable_structured_override', 'Raise the score to at least 98 if year, volume and page all match'],
                ['enable_initials_normalization', 'Treat initials like A. B. and AB as equivalent'],
                ['deduplicate', 'Remove repeated references from each document after matching'],
                ['verbose', 'Show the full reference mapping on this page'],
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
        {result && <p>Your decisions will reset if you change the files or settings, or run the analysis again.</p>}
        <button className="button button-primary" type="submit" disabled={busy}>
          {busy && !result ? 'Processing…' : 'Analyze references'}
        </button>
      </form>
      {!result && <RequestStatus error={error} busy={busy ? 'Processing references…' : ''} />}
      {result && (
        <section className="cleaner-panel" aria-labelledby="review-heading">
          <h2 id="review-heading">Review results</h2>
          <p role="status">
            Found {count(result.summary.references, 'reference')} across {count(result.summary.documents, 'document')}.
            {mode === 'merge' && ' The combined file contains ' + count(result.summary.canonical_documents, 'document') + '.'}
          </p>
          {result.sources.map((item, i) => (
            <p className="small-muted" key={i}>
              {files[i]?.name ?? 'Sample'} · {item.format === 'scopus_csv' ? 'Scopus' : 'Web of Science'} ·{' '}
              {count(item.documents, 'document')} · {count(item.references, 'reference')}
            </p>
          ))}
          <dl className="cleaner-stats">
            <div>
              <dt>Original documents</dt>
              <dd>{result.summary.documents}</dd>
            </div>
            <div>
              <dt>Distinct citations</dt>
              <dd>{result.summary.unique_references}</dd>
            </div>
            <div>
              <dt>Auto-merged groups</dt>
              <dd>{result.summary.merged_clusters}</dd>
            </div>
            <div>
              <dt>Pairs to review</dt>
              <dd>{result.summary.review_pairs}</dd>
            </div>
          </dl>
          {result.pairs.length ? (
            <>
              <p>
                Some matches are less straightforward than others. Compare each pair and decide whether
                the references point to the same publication.
              </p>
              <p>
                Choose <strong>Merge</strong> to combine a pair when you prepare exports.
                {' '}<strong>Keep separate</strong> blocks the export if other matches link the pair.
                {' '}<strong>Not sure</strong> records an undecided pair without changing other matches.
              </p>
              <div className="cleaner-options">
                <label>
                  Search references
                  <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
                </label>
                <label>
                  Minimum similarity score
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
                <p>No pairs match these filters. Clear the search or lower the minimum score.</p>
              )}
              <div className="cleaner-review">
                {visible.map((pair) => (
                  <label key={pair.id} className="cleaner-pair">
                    <span className="comparison" id={'comparison-' + pair.number}>
                      <strong>Pair {pair.number} · Similarity {pair.confidence}/100</strong>
                      <span>{pair.raw_reference_a}</span>
                      <span>{pair.raw_reference_b}</span>
                    </span>
                    <select
                      aria-label={'Decision for pair ' + pair.number}
                      aria-describedby={'comparison-' + pair.number}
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
              {result.summary.references === 0
                ? 'No references found. Check that your export includes cited references.'
                : 'No pairs to review at these scores. You can prepare exports now.'}
              {sample === 'scopus' && ' To try manual review with this sample, set auto-merge to 100 and review to 90.'}
            </p>
          )}
          {!!mapping.length && (
            <details>
              <summary>Reference mapping · {count(mapping.length, 'reference')}</summary>
              <p>
                Each original citation points to the version used for its group. A score of 0 can also mean there was no other citation to compare.
                {exports.length
                  ? ' This mapping includes your approved merges. Scores come from the original analysis.'
                  : ' Prepare exports to see your decisions reflected here.'}
              </p>
              <div className="cleaner-review" tabIndex={0} role="region" aria-label="Original and cleaned references">
                {mapping.map((row) => (
                  <div className="cleaner-pair" key={row.raw_reference}>
                    <span>
                      <strong>
                        Group {row.cluster_id} · {reasons[row.reason] ?? row.reason} · Score {row.confidence}/100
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
            {busy ? 'Preparing exports…' : 'Prepare exports'}
          </button>
          <RequestStatus error={error} busy={busy ? 'Applying review decisions…' : ''} />
          {!!exports.length && (
            <div className="cleaner-downloads">
              <h3>Download results</h3>
              <p role="status">
                {mode === 'merge'
                  ? 'The merged CSV includes one row per document after matching. The document mapping shows which records were combined.'
                  : 'The cleaned file keeps your original export format.'}
                {' '}The reference mapping shows each replacement. The review file lists your decisions,
                and the JSON summary includes settings and counts.
              </p>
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
    </section>
  );
}
