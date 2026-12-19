
export function Notes() {
  return (
    <>
      <div className="page-intro">
        <h1>Notes</h1>
        <p className="intro">Occasionally I find something interesting enough to write about. This is where I'll share some of those thoughts, along with things I've learned building the projects on this site.</p>
      </div>
      <article className="engineering-note essay" aria-labelledby="article-title">
        <h2 id="article-title">Better data. Better intelligence.</h2>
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

        <h3>Where I think this is going</h3>
        <p>As models continue to improve, I think one of the biggest opportunities for organizations will be getting more out of the information they already have.</p>
        <p>That means investing in how data is collected, structured, documented, connected and made available to the people and applications that need it.</p>
        <p>It's also a big part of why I'm excited to be a data engineer right now.</p>
        <footer>
          <a className="text-link" href="/work/platform">How this site works</a>
          <a className="text-link" href="/stack">The open-source data stack</a>
        </footer>
      </article>
    </>
  );
}
