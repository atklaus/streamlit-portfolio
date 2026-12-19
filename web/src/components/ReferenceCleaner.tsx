import { submission } from '../api/telemetry';
import { useState } from 'react';
import { submit } from '../api/client';
import { RequestStatus } from './ModelTools';
import { CleanerReview, download } from './CleanerReview';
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
// Keep a cleared number field invalid until a value is entered. Zero is a valid
// score with very different matching behavior from an unfinished edit.
function numericDraft(value: number) {
  return Number.isNaN(value) ? '' : value;
}
export function readSettings(text: string): CleanerOptions {
  const document = JSON.parse(text);
  const parsed = document.settings ?? document;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
    Object.keys(parsed).length !== Object.keys(defaults).length ||
    !Object.entries(defaults).every(([key, value]) => typeof parsed[key] === typeof value)) {
    throw new Error('Invalid settings format');
  }
  const limits = {
    auto_merge_threshold: [0, 100], review_threshold: [0, 100], doc_merge_threshold: [50, 100],
    max_candidates_per_ref: [5, 200], journal_match_bonus: [0, 10],
  };
  for (const [key, [low, high]] of Object.entries(limits)) {
    if (!Number.isInteger(parsed[key]) || parsed[key] < low || parsed[key] > high)
      throw new Error('Invalid threshold');
  }
  const words = parsed.boilerplate_tokens;
  if (parsed.review_threshold > parsed.auto_merge_threshold || !Array.isArray(words) ||
    words.length > 40 || words.some(w => typeof w !== 'string' || w.includes(',') || !w.trim() || w.length > 40))
    throw new Error('Invalid matching settings');
  return { ...defaults, ...parsed };
}

async function encoded(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read that file. Select it again or try another export."));
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(file);
  });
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
  const [tokens, setTokens] = useState(defaults.boilerplate_tokens.join(', '));
  const [importing, setImporting] = useState(false);
  const [configStatus, setConfigStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const busy = importing || analyzing || exporting;
  const current = {
    ...options,
    boilerplate_tokens: tokens.split(',').map(t => t.trim().toLowerCase()).filter(Boolean),
  };
  const changed = !!submitted && JSON.stringify(current) !== JSON.stringify(submitted.options);
  const [error, setError] = useState('');
  const reset = () => {
    setResult(null);
    setSubmitted(null);
    setConfigStatus('');
    setError('');
  };

  function applySettings(settings: CleanerOptions) {
    setError('');
    setOptions(settings);
    setTokens(settings.boilerplate_tokens.join(', '));
  }

  async function importSettings(file: File) {
    setImporting(true);
    try {
      if (file.size > 256 * 1024) throw new Error();
      applySettings(readSettings(await file.text()));
      setConfigStatus('Matching settings loaded. Only scores and options were imported.');
    } catch {
      setConfigStatus('Choose a valid settings.json or summary.json from the cleaner, up to 256 KiB.');
    } finally {
      setImporting(false);
    }
  }

  async function analyze(settings = current) {
    if (busy) return;
    if (result && !changed) {
      document.getElementById('review-heading')?.focus();
      return;
    }
    setError('');
    setAnalyzing(true);
    try {
      if (!sample && !files.length) throw new Error('Select at least one file or choose a sample.');
      if (files.length > 5) throw new Error('Choose up to five files to merge.');
      if (files.some((file) => !/\.(csv|txt)$/i.test(file.name) || !file.size))
        throw new Error("Choose a Scopus CSV or Web of Science TXT export and check that it isn't empty.");
      if (files.reduce((sum, file) => sum + file.size, 0) > 2 * 1024 * 1024)
        throw new Error('The files exceed 2 MiB in total. Try a smaller export or fewer files.');
      if (Object.values(settings).some(value => Number.isNaN(value)))
        throw new Error('Fill in all matching scores, including the values in Advanced settings.');
      if (settings.review_threshold > settings.auto_merge_threshold)
        throw new Error('Set the review score at or below the auto-merge score.');
      const ignoredWords = settings.boilerplate_tokens;
      if (ignoredWords.length > 40 || ignoredWords.some((word) => word.length > 40))
        throw new Error('In Advanced settings, enter up to 40 words to ignore, each at most 40 characters long.');
      const body: CleanerRequest = {
        mode,
        sample,
        options: settings,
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check the export format and try again.');
    } finally {
      setAnalyzing(false);
    }
  }
  function changeOption<K extends keyof CleanerOptions>(key: K, value: CleanerOptions[K]) {
    setError('');
    setConfigStatus('');
    setOptions((previous) => ({ ...previous, [key]: value }));
  }
  return (
    <section className="cleaner-section cleaner-workspace" id="cleaner-heading" aria-label="Clean references" tabIndex={-1}>
      <p>
        Upload your Scopus or Web of Science exports below. You can also use the sample files if you'd
        like to see how it works.
      </p>
      {sample === 'scopus' && !result && (
        <div className="review-tools">
          <button type="button" className="button button-primary" disabled={busy} onClick={() => {
            const preset = { ...defaults, auto_merge_threshold: 100, review_threshold: 90, verbose: true };
            applySettings(preset);
            setConfigStatus('');
            void analyze(preset);
          }}>Try the review sample</button>
          <span>Loads two Scopus pairs using scores of 100 and 90.</span>
        </div>
      )}
      {result && <p className="small-muted">
        Changing the source or files clears this run. You can inspect settings and come back to your decisions.
      </p>}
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
                if (mode === 'clean') return;
                reset();
                setMode('clean');
                setOptions({ ...options, doc_merge_threshold: defaults.doc_merge_threshold, deduplicate: false });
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
                if (mode === 'merge') return;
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
                  if (sample === item) return;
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
              {!!files.length && <ul className="cleaner-upload-list">
                {files.map((file, i) => <li key={i}>
                  {file.name} · {(file.size / 1024).toFixed(1)} KiB
                  {!file.size ? ' · Empty file' : !/\.(csv|txt)$/i.test(file.name) ? ' · Unsupported format' : ''}
                </li>)}
              </ul>}
              <p className="small-muted" id="cleaner-limits">
                Use UTF-8 text. Include the References column in Scopus or the cited references in Web of Science plain text.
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
                value={numericDraft(options.auto_merge_threshold)}
                onChange={(event) => changeOption('auto_merge_threshold', event.target.valueAsNumber)}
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
                value={numericDraft(options.review_threshold)}
                onChange={(event) => changeOption('review_threshold', event.target.valueAsNumber)}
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
                  value={numericDraft(options.doc_merge_threshold)}
                  onChange={(event) => changeOption('doc_merge_threshold', event.target.valueAsNumber)}
                />
              </label>
            )}
          </div>
          <p className="small-muted" id="reference-scores">
            Similarity scores range from 0 to 100.{' '}
            {Number.isNaN(autoMerge) || Number.isNaN(review)
              ? 'Enter both scores to set the review range.'
              : <>
                The cleaner merges references that score {autoMerge} or higher.
                {review === autoMerge
                  ? " With equal scores, there's no manual review. Lower the review score to check possible matches yourself."
                  : review < autoMerge
                    ? ' You can review pairs that score at least ' + review + ' but less than ' + autoMerge + '.'
                    : ' Set the review score at or below the auto-merge score.'}
              </>}
          </p>
          {mode === 'merge' && (
            <p className="small-muted" id="document-score">
              Documents with the same DOI merge automatically. If a DOI is missing, the titles must meet
              the document merge score (50–100) and the year and first author must match.
              A tie between different DOIs leaves the document separate.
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
              The cleaner sorts each group by citation text and compares each entry with up to
              {' '}{numericDraft(options.max_candidates_per_ref) || 'the specified number of'} entries that follow it. Identical DOIs score 100.
              Otherwise, it compares the words after removing differences like punctuation and capitalization.
              A different year or first author costs ten points each. A recognized journal can add a bonus.
              If one citation contains every word of another, the word comparison alone can score 100.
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
                  value={numericDraft(options.max_candidates_per_ref)}
                  onChange={(e) => changeOption('max_candidates_per_ref', e.target.valueAsNumber)}
                />
              </label>
              <label>
                Journal match bonus (0–10 points)
                <input
                  type="number"
                  required
                  min={0}
                  max={10}
                  value={numericDraft(options.journal_match_bonus)}
                  onChange={(e) => changeOption('journal_match_bonus', e.target.valueAsNumber)}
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
                maxLength={1680}
                value={tokens}
                onChange={(e) => {
                  setError('');
                  setConfigStatus('');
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
          <details>
            <summary>Save or reuse matching settings</summary>
            <p>Save the scores and options as JSON, or load them from an earlier summary. Your files stay selected.</p>
            <div className="review-tools">
              <button type="button" className="button" onClick={() => {
                try {
                  const settings = readSettings(JSON.stringify(current));
                  download('settings.json', JSON.stringify(settings, null, 2));
                  setConfigStatus('Settings saved without citations or decisions.');
                } catch {
                  setConfigStatus('Check the scores and words to ignore before saving.');
                }
              }}>Save settings</button>
              <button type="button" className="button" onClick={() => {
                applySettings({ ...defaults, deduplicate: mode === 'merge' });
                setConfigStatus('Default settings restored.');
              }}>Use defaults</button>
              <label>Import settings
                <input type="file" accept=".json,application/json" onChange={e => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void importSettings(file);
                }} />
              </label>
            </div>
            {configStatus && <p role="status">{configStatus}</p>}
          </details>
        </fieldset>
        {changed && submitted?.options && (
          <div className="review-tools">
            <p role="status">Settings changed. A new analysis replaces your current decisions and downloads.</p>
            <button type="button" className="button" disabled={busy} onClick={() => {
              applySettings(submitted.options!);
              setConfigStatus('');
            }}>Restore analyzed settings</button>
          </div>
        )}
        <button className="button button-primary" type="submit" disabled={busy}>
          {analyzing ? 'Processing…' : 'Analyze references'}
        </button>
        {result && !changed && <a href="#review-heading" className="text-link">Return to review</a>}
      </form>
      <RequestStatus error={error} busy={analyzing ? 'Processing references…' : ''} />
      {result && submitted && (
        <div hidden={changed}>
          <CleanerReview key={result.operation_id} result={result} submitted={submitted}
            files={files} busy={exporting} setBusy={setExporting} />
        </div>
      )}
    </section>
  );
}
