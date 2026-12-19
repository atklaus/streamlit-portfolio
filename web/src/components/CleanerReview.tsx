import { memo, useEffect, useRef, useState } from 'react';
import { submit } from '../api/client';
import type { components } from '../api/openapi.generated';
import { RequestStatus } from './ModelTools';

type Models = components['schemas'];
type Result = Models['CleanerResult'];
type Pair = Result['pairs'][number];
type Choice = { action: 'merge' | 'keep' | 'unsure'; preferred?: 'a' | 'b' };
type Edit = { id: string; previous: Choice };
const pageSize = 8;

const reasons: Record<string, string> = {
  doi_exact: 'Same DOI',
  fuzzy_high: 'Automatic match',
  manual_merge: 'Merged after review',
  manual_needed: 'No automatic match',
  unique: 'No match',
};
const descriptions: Record<string, string> = {
  'references_cleaned.csv': 'Scopus records with standardized citations.',
  'references_cleaned.txt': 'Web of Science records in plain text.',
  'merged_cleaned.csv': 'One row per document after matching, with combined references.',
  'document_mapping.csv': 'Original document IDs, final IDs and matching rules. Repeated IDs get a #row suffix with the record number in the input or merged file.',
  'reference_mapping.csv': 'Each original citation and the version used in the cleaned file.',
  'review_pairs.csv': 'Each pair, its original score and your final decision.',
  'summary.json': 'Counts, matching settings and preferred versions by pair ID. Reuse this file in settings.',
};

export function download(filename: string, content: BlobPart) {
  const type = filename.endsWith('.csv') ? 'text/csv;charset=utf-8' :
    filename.endsWith('.zip') ? 'application/zip' :
      filename.endsWith('.json') ? 'application/json' : 'text/plain;charset=utf-8';
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadArchive(encoded: string) {
  const content = atob(encoded);
  const bytes = new Uint8Array(content.length);
  for (let i = 0; i < content.length; i++) bytes[i] = content.charCodeAt(i);
  download('cleaner-results.zip', bytes);
}

function count(value: number, noun: string) {
  return value.toLocaleString('en-US') + ' ' + noun + (value === 1 ? '' : 's');
}

function compareWords(text: string, other: string) {
  const words = new Set(other.split(' '));
  return text.split(' ').map((word, i) =>
    words.has(word) ? word + ' ' : <mark key={i}>{word} </mark>
  );
}

const fields = [
  ['first_author', 'First author token'], ['year', 'Year'], ['doi', 'DOI'],
  ['journal', 'Recognized journal'], ['volume', 'Volume'], ['page', 'Page or article'],
] as const;
const groups = {
  ya: 'Same first author token and year',
  tb: 'Same opening words after removing numbers',
  pref: 'Same normalized prefix',
  doi: 'Same DOI',
};

function CitationPair({ pair, number, choice, busy, change }: {
  pair: Pair; number: number; choice: Choice; busy: boolean; change: (choice: Choice) => void;
}) {
  const { a, b, token_score, adjustment, structured_floor, group } = pair.evidence;
  const title = 'pair-title-' + number;
  const [inspecting, setInspecting] = useState(false);
  return (
    <article className="citation-pair" aria-labelledby={title}>
      <div className="cleaner-options">
        <h3 id={title}>Pair {number} · Similarity {pair.confidence}/100</h3>
        <label>
          Decision for pair {number}
          <select disabled={busy} aria-label={'Decision for pair ' + number} aria-describedby={'references-' + number}
            value={choice.action} onChange={e => change({ action: e.target.value as Choice['action'] })}>
            <option value="unsure">Not sure</option>
            <option value="merge">Merge</option>
            <option value="keep">Keep separate</option>
          </select>
        </label>
      </div>
      <div className="citation-columns" id={'references-' + number}>
        <p data-chosen={choice.preferred === 'a'}><strong>A</strong> {pair.raw_reference_a}</p>
        <p data-chosen={choice.preferred === 'b'}><strong>B</strong> {pair.raw_reference_b}</p>
      </div>
      {choice.action === 'merge' && (
        <fieldset className="citation-version" disabled={busy}>
          <legend>Version to use for the whole group · Pair {number}</legend>
          {([undefined, 'a', 'b'] as const).map(side => (
            <label key={side ?? 'auto'}>
              <input type="radio" name={'preferred-' + number} checked={choice.preferred === side}
                onChange={() => change({ action: 'merge', preferred: side })} />
              {side === undefined ? 'Automatic' : 'Use ' + side.toUpperCase()}
            </label>
          ))}
        </fieldset>
      )}
      <details onToggle={event => setInspecting(event.currentTarget.open)}>
        <summary>{groups[group]} · Inspect the score</summary>
        {inspecting && (<>
          <div className="citation-columns">
            <p><strong>A</strong> {compareWords(a.normalized, b.normalized)}</p>
            <p><strong>B</strong> {compareWords(b.normalized, a.normalized)}</p>
          </div>
          <p className="small-muted">Highlighted words appear in just one normalized citation.</p>
          <dl className="citation-fields">
            {fields.map(([key, label]) => (
              <div key={key} data-mismatch={a[key] !== b[key]}>
                <dt>{label}{a[key] !== b[key] && ' (different)'}</dt>
                <dd>A · {a[key] ?? 'Unknown'}</dd>
                <dd>B · {b[key] ?? 'Unknown'}</dd>
              </div>
            ))}
          </dl>
          <p>
            RapidFuzz compared sets of words in the full citations and scored them {token_score.toFixed(2)}.
            {' '}{adjustment === 0 ? 'No net adjustment.' :
              'Author, year and journal rules changed the score by ' + (adjustment > 0 ? '+' : '') + adjustment + '.'}
            {structured_floor && ' Matching year, volume and page raised the score to 98.'}
            {' '}The cleaner rounds the score and caps it at 100. A score of 90 doesn't mean a 90% chance of a match.
          </p>
        </>)}
      </details>
    </article>
  );
}

// A decision updates the review queue. The full mapping changes only on a new
// analysis or export and can contain up to 1,500 citations.
const ReferenceMapping = memo(function ReferenceMapping({ mapping }: { mapping: Result['mapping'] }) {
  return (
    <div className="cleaner-review" tabIndex={0} role="region" aria-label="Original and cleaned references">
      {mapping.map(row => (
        <div className="cleaner-pair" key={row.raw_reference}>
          <span>
            <strong>Group {row.cluster_id} · {reasons[row.reason] ?? row.reason} · Score {row.confidence}/100</strong>
            <span>{row.raw_reference}</span><span>→ {row.canonical_reference}</span>
          </span>
        </div>
      ))}
    </div>
  );
});

export function CleanerReview({ result, submitted, files, busy, setBusy }: {
  result: Result;
  submitted: Models['CleanerRequest'];
  files: File[];
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const { summary, pairs } = result;
  const [decisions, setDecisions] = useState<Record<string, Choice>>({});
  const [history, setHistory] = useState<Edit[]>([]);
  const [search, setSearch] = useState('');
  const [minimum, setMinimum] = useState(0);
  const [pending, setPending] = useState(false);
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [prepared, setPrepared] = useState<Result>();
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const downloadHeading = useRef<HTMLHeadingElement>(null);
  const approved = Object.keys(decisions).filter(id => decisions[id].action === 'merge');
  const kept = Object.keys(decisions).filter(id => decisions[id].action === 'keep');
  const resolved = approved.length + kept.length;
  const mapping = prepared?.mapping ?? result.mapping;
  const query = search.trim().toLowerCase();
  const matching = pairs.map((pair, index) => ({ pair, number: index + 1 })).filter(({ pair }) =>
    pair.confidence >= minimum && (!query ||
      [pair.raw_reference_a, pair.raw_reference_b, pair.evidence.a.normalized, pair.evidence.b.normalized]
        .some(text => text.toLowerCase().includes(query)))
  );
  const unresolved = matching.filter(({ pair }) => !decisions[pair.id] || decisions[pair.id].action === 'unsure');
  const visible = pending ? unresolved : matching;
  const last = Math.max(0, Math.ceil(visible.length / pageSize) - 1);
  const current = Math.min(page, last);

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => { if (prepared) downloadHeading.current?.focus(); }, [prepared]);
  useEffect(() => {
    if (target) {
      document.querySelector<HTMLSelectElement>('#review-pair-' + target + ' select')?.focus();
      setTarget(0);
    }
  }, [target]);

  function edit(id: string, choice: Choice, undo = false) {
    setPrepared(undefined);
    setError('');
    const previous = decisions[id] ?? { action: 'unsure' };
    setHistory(undo ? history.slice(0, -1) : [...history.slice(-499), { id, previous }]);
    setDecisions({ ...decisions, [id]: choice });
  }
  function undoLast() {
    const last = history.at(-1);
    if (!last) return;
    edit(last.id, last.previous, true);
    const index = pairs.findIndex(pair => pair.id === last.id);
    setSearch('');
    setMinimum(0);
    setPending(false);
    setPage(Math.floor(index / pageSize));
    setTarget(index + 1);
  }
  function nextUnresolved() {
    const next = unresolved.find(item => item.number > cursor) ?? unresolved[0];
    if (next) {
      setPage(Math.floor(visible.indexOf(next) / pageSize));
      setTarget(next.number);
      setCursor(next.number);
    }
  }

  async function createExports() {
    if (busy) return;
    setBusy(true);
    setError('');
    const preferred: Record<string, 'a' | 'b'> = {};
    for (const id of approved) {
      const side = decisions[id].preferred;
      if (side) preferred[id] = side;
    }
    try {
      const data = await submit('/api/v1/cleaner/export', {
        ...submitted, operation_id: result.operation_id, approved, kept, preferred,
      });
      setPrepared(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't prepare the files. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="cleaner-panel cleaner-results" aria-labelledby="review-heading">
      <div className="review-tools">
        <h2 id="review-heading" ref={heading} tabIndex={-1}>Review results</h2>
        <a href="#cleaner-heading" className="text-link">Back to files and settings</a>
      </div>
      <p role="status">
        Found {count(summary.references, 'reference')} across {count(summary.documents, 'document')}.
        {submitted.mode === 'merge' && ' The combined file contains ' + count(summary.canonical_documents, 'document') + '.'}
      </p>
      {result.sources.map((item, i) => (
        <p className="small-muted" key={i}>
          {files[i]?.name ?? 'Sample'} · {item.format === 'scopus_csv' ? 'Scopus' : 'Web of Science'} ·{' '}
          {count(item.documents, 'document')} · {count(item.references, 'reference')}
        </p>
      ))}
      <dl className="cleaner-stats">
        <div><dt>Distinct citations</dt><dd>{summary.unique_references}</dd></div>
        <div><dt>Without a DOI</dt><dd>{summary.missing_doi}</dd></div>
        <div><dt>After auto-merge</dt><dd>{summary.clusters}</dd></div>
        <div><dt>Pairs to review</dt><dd>{summary.review_pairs}</dd></div>
      </dl>
      <p>
        The cleaner compared {summary.compared_pairs} pairs and combined references in {summary.merged_clusters} groups.
        {' '}{summary.doi_groups} of those groups shared a DOI.
      </p>
      {summary.ambiguous_documents > 0 && <p>
        {count(summary.ambiguous_documents, 'document')} matched different DOIs equally well.
        Look for <code>ambiguous_title</code> in the document mapping. Those records stayed separate.
      </p>}
      {pairs.length ? (
        <>
          <p>
            <strong>Merge</strong> joins a pair when you prepare exports. Choose A or B to use that version
            throughout the linked group. Automatic prefers a DOI, then the longest citation.
            {' '}<strong>Keep separate</strong> blocks conflicting merges.
            {' '}<strong>Not sure</strong> leaves other matches in place.
          </p>
          <div className="cleaner-options">
            <label>
              Search references
              <input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
            </label>
            <label>
              Minimum similarity score
              <input type="number" min={0} max={100} value={minimum}
                onChange={e => { setMinimum(Number(e.target.value)); setPage(0); }} />
            </label>
          </div>
          <div className="review-tools">
            <label><input type="checkbox" checked={pending} onChange={e => {
              setPending(e.target.checked); setPage(0);
            }} /> Unresolved only</label>
            <button className="button" disabled={!unresolved.length} onClick={nextUnresolved}>Next unresolved</button>
            <button className="button" disabled={busy || !history.length} onClick={undoLast}>Undo last change</button>
          </div>
          <progress value={resolved} max={pairs.length} aria-label="Pairs decided" />
          <p role="status">
            {visible.length} visible · {approved.length} approved · {kept.length} kept separate · {pairs.length - resolved} unresolved overall
          </p>
          {visible.length === 0 && <p>No matching pairs. Clear the search, lower the minimum score or show all decisions.</p>}
          {visible.slice(current * pageSize, (current + 1) * pageSize).map(({ pair, number }) => (
            <div key={pair.id} id={'review-pair-' + number}>
              <CitationPair pair={pair} number={number} choice={decisions[pair.id] ?? { action: 'unsure' }}
                busy={busy} change={choice => {
                  if (pending && choice.action === 'merge') {
                    // Keep the canonical choice available after resolving this pair.
                    setPending(false);
                    setPage(Math.floor(matching.findIndex(item => item.number === number) / pageSize));
                    setTarget(number);
                  }
                  setCursor(number);
                  edit(pair.id, choice);
                }} />
            </div>
          ))}
          {last > 0 && <div className="review-tools">
            <button className="button" disabled={!current} onClick={() => {
              setPage(current - 1); setTarget(visible[(current - 1) * pageSize].number);
            }}>Previous pairs</button>
            <span>Page {current + 1} of {last + 1}</span>
            <button className="button" disabled={current === last} onClick={() => {
              setPage(current + 1); setTarget(visible[(current + 1) * pageSize].number);
            }}>Next pairs</button>
          </div>}
        </>
      ) : (
        <p>
          {summary.references === 0
            ? 'No references found. Check that your export includes cited references.'
            : 'No pairs to review at these scores. You can prepare exports now.'}
          {submitted.sample === 'scopus' && ' To try manual review with this sample, set auto-merge to 100 and review to 90.'}
        </p>
      )}
      {!!mapping.length && (
        <details>
          <summary>Reference mapping · {count(mapping.length, 'reference')}</summary>
          <p>
            Each original citation points to the version used for its group. A score of 0 can also mean there was no other citation to compare.
            {prepared
              ? ' This mapping includes your approved merges. Scores come from the original analysis.'
              : ' Prepare exports to see your decisions reflected here.'}
          </p>
          <ReferenceMapping mapping={mapping}/>
        </details>
      )}
      <button type="button" className="button button-primary" disabled={busy} onClick={() => void createExports()}>
        {busy ? 'Preparing exports…' : 'Prepare exports'}
      </button>
      <RequestStatus error={error} busy={busy ? 'Applying review decisions…' : ''} />
      {prepared && (
        <div className="cleaner-downloads">
          <h3 ref={downloadHeading} tabIndex={-1}>Download results</h3>
          <p role="status">
            {count(summary.unique_references, 'distinct citation')} became {count(prepared.summary.final_clusters, 'canonical reference')}.
            {' '}Changing a decision clears these files until you prepare them again.
          </p>
          {prepared.summary.protected_cells > 0 && <p>
            The cleaner prefixed {count(prepared.summary.protected_cells, 'CSV cell')} with an apostrophe
            because the contents could be read as a spreadsheet formula.
          </p>}
          {prepared.archive && <button className="button" onClick={() =>
            downloadArchive(prepared.archive!)
          }>Download all files (ZIP)</button>}
          {prepared.exports.map(artifact => (
            <div key={artifact.filename} className="cleaner-file">
              <button className="button" onClick={() => download(artifact.filename, artifact.text)}>
                {artifact.filename}
              </button>
              <span>{descriptions[artifact.filename]}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
