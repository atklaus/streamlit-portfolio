import { ReferenceCleaner } from './ReferenceCleaner';

export function Cleaner() {
  return (
    <>
      <div className="page-intro">
        <h1>Reference Cleaner</h1>
        <p className="intro">If you've ever combined research citations from multiple databases, you've probably dealt with duplicate references, inconsistent formatting and slightly different versions of the same publication.</p>
        <p className="intro">I built Reference Cleaner to make that process a little easier.</p>
      </div>
      <ReferenceCleaner/>
    </>
  );
}
