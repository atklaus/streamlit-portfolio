import { useState } from 'react';

// Each row describes a document. The project ID is shared by related reports.
const documents = [
  { id: 'P01', project: 'Garden library', city: 'Chicago', year: 2025, title: 'Meeting notes', text: 'The branch needs to stay open during construction.' },
  { id: 'P01', project: 'Garden library', city: 'Chicago', year: 2025, title: 'Final report', text: 'We moved the reading room twice to keep the branch open.' },
  { id: 'P02', project: 'Lakefront pool', city: 'Chicago', year: 2025, title: 'Final report', text: 'Crews worked in sections so the swim team could keep practicing.' },
  { id: 'P03', project: 'West market', city: 'Chicago', year: 2024, title: 'Schedule', text: 'The market will close for two weeks while crews replace the roof.' },
  { id: 'P04', project: 'Canal path', city: 'Milwaukee', year: 2025, title: 'Design notes', text: 'The revised path avoids the nesting area.' },
];
const cities = [...new Set(documents.map(row => row.city))];
const years = [...new Set(documents.map(row => row.year))].sort((a, b) => b - a);

export function NoteQuery() {
  const [city, setCity] = useState(cities[0]);
  const [year, setYear] = useState(years[0]);
  const rows = documents.filter(row => row.city === city && row.year === year);
  const count = new Set(rows.map(row => row.id)).size;

  return <figure className="note-query" id="count-projects" tabIndex={-1}>
    <figcaption>How many projects were completed?</figcaption>
    <p>Try changing the city or year. These {documents.length} documents are fictional.</p>
    <div className="note-filters">
      <label>City
        <select value={city} onChange={event => setCity(event.target.value)}>
          {cities.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label>Completion year
        <select value={year} onChange={event => setYear(Number(event.target.value))}>
          {years.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
    </div>
    <pre><code><b>SELECT COUNT</b>(<b>DISTINCT</b> project_id){'\n'}
      <b>FROM</b> documents{'\n'}
      <b>WHERE</b> city = <span>'{city}'</span>{'\n'}
      {'  '}<b>AND</b> completed_year = <span>{year}</span></code></pre>
    <div role="status" aria-atomic="true">
      <strong>{count} {count === 1 ? 'project' : 'projects'} in {rows.length} {rows.length === 1 ? 'document' : 'documents'}</strong>
      {count < rows.length && <p>Two documents describe the same project. <code>DISTINCT</code> counts its ID once.</p>}
      {!count && <p>There are no matching documents in this example. Try another year.</p>}
    </div>
    {rows.length > 0 && <details>
      <summary>Which passages could I give a model?</summary>
      <ul>{rows.map(row => <li key={row.id + row.title}>
        <strong>{row.id} · {row.project}</strong> · {row.title}
        <p>{row.text}</p>
      </li>)}</ul>
    </details>}
    <small>The browser counts the matches. The SQL shows the equivalent query. No model runs here.</small>
  </figure>;
}
