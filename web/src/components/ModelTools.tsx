import type { ReactNode } from 'react';

export function ModelPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string[];
  children: ReactNode;
}) {
  return (
    <>
      <div className="page-intro">
        <h1>{title}</h1>
        {intro.map(paragraph => <p className="intro" key={paragraph}>{paragraph}</p>)}
      </div>
      <section className="cleaner-section model" aria-label={title}>
        {children}
      </section>
    </>
  );
}

export function RequestStatus({ busy, error }: { busy: string; error: string }) {
  return (
    <>
      {error && (
        <p className="cleaner-error" role="alert">
          {error}
        </p>
      )}
      <div role="status">{busy && <p className="small-muted">{busy}</p>}</div>
    </>
  );
}

export function percent(value: number) {
  return new Intl.NumberFormat('en', { style: 'percent', maximumSignificantDigits: 3 }).format(value);
}
