import type { ReactNode } from 'react';
import { NoteQuery } from './NoteQuery';

type NoteMetadata = {
  slug: string;
  title: string;
  headingId?: string;
  example?: { label: string; anchor: string };
  published?: string;
  revised?: string;
  related: { label: string; href: string }[];
};

const betterData: NoteMetadata = {
  slug: 'better-data-better-intelligence',
  title: 'Better data. Better intelligence.',
  headingId: 'article-title',
  example: { label: 'Try the SQL example', anchor: 'count-projects' },
  related: [
    { label: 'How this site works', href: '/work/platform' },
    { label: 'The open-source data stack', href: '/stack' },
  ],
};

function Article({ note, children }: { note: NoteMetadata; children: ReactNode }) {
  const titleId = note.headingId ?? note.slug + '-title';
  return <article className="engineering-note essay" id={note.slug} tabIndex={-1} aria-labelledby={titleId}
    itemScope itemType="https://schema.org/BlogPosting">
    <h2 id={titleId} itemProp="headline"><a href={'/notes#' + note.slug} itemProp="url">{note.title}</a></h2>
    <div className="note-byline">
      <span>By <span itemProp="author" itemScope itemType="https://schema.org/Person"><span itemProp="name">Adam Klaus</span></span></span>
      {note.published && <time itemProp="datePublished" dateTime={note.published}>{note.published}</time>}
      {note.revised && <span>Updated <time itemProp="dateModified" dateTime={note.revised}>{note.revised}</time></span>}
      {note.example && <a className="text-link" href={'#' + note.example.anchor}>{note.example.label}</a>}
    </div>
    <div itemProp="articleBody">{children}</div>
    <footer>
      {note.related.map(link => <a className="text-link" key={link.href} href={link.href}>{link.label}</a>)}
    </footer>
  </article>;
}

export function Notes() {
  return (
    <>
      <div className="page-intro">
        <h1>Notes</h1>
        <p className="intro">Occasionally I find something interesting enough to write about. This is where I'll share some of those thoughts, along with things I've learned building the projects on this site.</p>
      </div>
      <Article note={betterData}>
        <p>I've spent a lot of time thinking about what the recent advancements in AI mean for data engineering.</p>
        <p>If anything, I think they've made good data engineering more important.</p>
        <p>We spend a tremendous amount of time talking about which model is the best, and understandably so. The progress has been pretty incredible. But I'm often more interested in what happens before you send a request to the model.</p>

        <h3>Finding the right information</h3>
        <p>Imagine having thousands of documents and wanting to find a handful that are relevant to a particular question.</p>
        <p>You could give a language model a collection of documents and ask it to summarize them. It would probably do a pretty good job. The more interesting problem, at least to me, is figuring out which documents to give it in the first place.</p>
        <p>How are those documents organized? What information do we know about them? Are there relationships between them? Can we narrow down the search using information we already have?</p>
        <p>A lot of these are fairly traditional data engineering problems.</p>

        <h3>Sometimes SQL is enough</h3>
        <p>One of the things I try to be intentional about is where AI actually adds value.</p>
        <p>If someone wants to know how many projects were completed in Chicago last year, and I have a well-structured dataset containing that information, I'm probably going to write a SQL query.</p>
        <p>If they want to understand what those projects had in common, why certain decisions were made or how those decisions influenced the outcome, that's where things start to get interesting.</p>

        <NoteQuery/>

        <h3>Where I think this is going</h3>
        <p>As models continue to improve, I think one of the biggest opportunities for organizations will be getting more out of the information they already have.</p>
        <p>That means investing in how data is collected, structured, documented, connected and made available to the people and applications that need it.</p>
        <p>It's also a big part of why I'm excited to be a data engineer right now.</p>
      </Article>
    </>
  );
}
