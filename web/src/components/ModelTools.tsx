import type { ReactNode } from 'react';

export function ModelPage({
  category,
  title,
  description,
  children,
}: {
  category: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <>
      <div className="page-intro">
        <p className="eyebrow">Work / {category}</p>
        <h1>{title}.</h1>
        <p className="intro">{description}</p>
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
