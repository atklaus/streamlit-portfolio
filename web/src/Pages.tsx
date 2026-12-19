import { Landscape } from './components/Landscape';
import { Wnba } from './components/Wnba';
import { Architecture, PlatformDrawing, ProjectDrawing } from './components/Architecture';
import { Life, Ellipses, HappyPrime } from './components/LabExperiments';
import { ReferenceCleaner } from './components/ReferenceCleaner';
import { Platform } from './components/PlatformExplorer';
import { Stack } from './components/StackExplorer';
import { experiments, labIntro, platform, projects } from './content/projects';

function ProjectList({ featured = false }: { featured?: boolean }) {
  const Title = featured ? 'h3' : 'h2';
  return (
    <section className="section" aria-labelledby={featured ? 'work-heading' : 'work-page-heading'}>
      {featured && (
        <div className="section-heading">
          <div>
            <p className="eyebrow">Featured projects</p>
            <h2 id="work-heading">Some things I've built</h2>
          </div>
        </div>
      )}
      <article className="featured-project">
        <div className="featured-copy">
          <p className="kicker">{platform.discipline}</p>
          <Title><a href={platform.href}>{platform.title}</a></Title>
          <p>{platform.description}</p>
          <a className="text-link" href={platform.href}>{platform.action}</a>
        </div>
        <div className="platform-preview">
          <div className="preview-heading">How the tables connect <span className="mono">Example</span></div>
          <PlatformDrawing/>
          <dl className="platform-stack">
            <div><dt>Queries</dt><dd>DuckDB</dd></div>
            <div><dt>Models</dt><dd>dbt</dd></div>
            <div><dt>Storage</dt><dd>Cloudflare R2</dd></div>
          </dl>
        </div>
      </article>
      <div className="project-grid">
        {projects.map(project => (
          <article key={project.slug} className="project">
            <div className="project-art"><ProjectDrawing kind={project.kind}/></div>
            <div className="project-copy">
              <p className="kicker">{project.discipline}</p>
              <Title><a href={project.href}>{project.title}</a></Title>
              <p>{project.description}</p>
              <a href={project.href} className="text-link">{project.action}</a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Experiments() {
  return (
    <section className="section" aria-labelledby="lab-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Lab</p>
          <h2 id="lab-heading">Just for fun</h2>
        </div>
        <p>{labIntro}</p>
      </div>
      <div className="lab-list">
        {experiments.map(experiment => (
          <a key={experiment.title} href={experiment.href} className="lab-row">
            <strong>{experiment.title}</strong>
            <span>{experiment.detail}</span>
            <span className="lab-action">Try it out</span>
          </a>
        ))}
      </div>
    </section>
  );
}

export function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <h1 id="hero-heading">Hi, I'm <span>Adam.</span></h1>
          <p className="intro">I'm a data engineer based in Chicago with a particular interest in data infrastructure, machine learning and AI.</p>
          <p className="intro">I put this site together as a place to share some of the things I've built, experiment with new technologies and write about what I'm learning along the way.</p>
          <p className="intro">Feel free to take a look around!</p>
          <div className="hero-actions">
            <a className="button button-primary" href="/work">View projects</a>
            <a className="quiet-link" href="/about">More about me</a>
          </div>
        </div>
        <Architecture/>
      </section>
      <ProjectList featured/>
      <section className="section" aria-labelledby="thoughts-heading">
        <div className="section-heading"><h2 id="thoughts-heading">Things I've been thinking about</h2></div>
        <div className="thought-links">
          <a href="/stack">
            <strong>The open-source data stack</strong>
            <span>How I'd approach building a data and AI platform without spending a fortune.</span>
          </a>
          <a href="/notes">
            <strong>Better data. Better intelligence.</strong>
            <span>Why I think AI has made good data engineering even more important.</span>
          </a>
        </div>
      </section>
      <Experiments/>
      <section className="about-strip">
        <h2>A little more about me</h2>
        <div>
          <p>I've worked with data in higher education, industrial distribution and, most recently, architecture and design.</p>
          <p>When I'm not at my computer, there's a good chance I'm playing ultimate frisbee or exploring Chicago.</p>
          <a className="text-link" href="/about">More about me</a>
        </div>
      </section>
    </>
  );
}

export function Work() {
  return (
    <>
      <div className="page-intro">
        <h1 id="work-page-heading">My projects</h1>
        <p className="intro">A collection of projects I've worked on over the years. Some started as a way to learn something new, others were built to solve a specific problem, and a few were just for fun.</p>
      </div>
      <ProjectList/>
    </>
  );
}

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

export function Lab() {
  return (
    <>
      <div className="page-intro">
        <h1>Just for fun.</h1>
        <p className="intro">{labIntro}</p>
      </div>
      <Life/>
      <Ellipses/>
      <HappyPrime/>
    </>
  );
}

export function About() {
  return (
    <>
      <div className="page-intro">
        <h1>Hi, I'm <span>Adam.</span></h1>
        <p className="intro">I'm a data engineer based in Chicago. I currently work at Skidmore, Owings &amp; Merrill, an architecture and engineering firm, where I'm helping build out the firm's data and AI capabilities.</p>
      </div>
      <div className="editorial-layout">
        <div>
          <section>
            <h2>A little about me</h2>
            <p>I started my career working with higher education data at Human Capital Research Corporation before moving into data engineering at Grainger. I'm now working in the architecture and design industry, which has introduced me to an entirely different set of interesting data problems.</p>
            <p>I've always enjoyed figuring out how things work and building things myself. One of the reasons I like data engineering so much is that it gives me the opportunity to work across a pretty wide range of disciplines, from infrastructure and software development to analytics and machine learning.</p>
            <p>Lately, I've been particularly interested in how we can use AI to make better use of the information organizations already have.</p>
          </section>
          <section>
            <h2>About this site</h2>
            <p>I originally put this website together as a place to share some of my personal projects. It's also become a pretty convenient excuse to experiment with new technologies and occasionally overengineer something that probably didn't need it.</p>
            <p>If you're interested in how the site itself works, I've documented <a className="text-link" href="/work/platform">the data platform behind it</a>.</p>
          </section>
          <section>
            <h2>Outside of work</h2>
            <p>When I'm away from my computer, there's a good chance I'm playing ultimate frisbee or spending time exploring Chicago.</p>
          </section>
        </div>
        <aside className="editorial-aside">
          <h2>Get in touch</h2>
          <p>If you're working on something interesting, have a question about one of my projects or just want to say hello, I'd love to hear from you.</p>
          <div className="contact-links">
            <a href="mailto:atk14219@gmail.com">Email</a>
            <a href="https://github.com/atklaus">GitHub</a>
            <a href="https://linkedin.com/in/adam-klaus">LinkedIn</a>
          </div>
        </aside>
      </div>
    </>
  );
}

export function NotFound() {
  return (
    <div className="page-intro not-found">
      <h1>Page not found</h1>
      <p className="intro">This page doesn't exist. You can <a className="text-link" href="/work">browse my projects</a> or go back to the homepage.</p>
      <a className="button button-primary" href="/">Back to home</a>
    </div>
  );
}

export const pages = {
  '/': Home,
  '/work': Work,
  '/work/platform': Platform,
  '/work/reference-cleaner': Cleaner,
  '/work/wnba-elite-impact': Wnba,
  '/work/landscape-intelligence': Landscape,
  '/stack': Stack,
  '/notes': Notes,
  '/lab': Lab,
  '/about': About,
};
