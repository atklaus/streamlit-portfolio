import type { ComponentType } from 'react';
import type metadata from './content/routes.json';
import { Architecture, PlatformDrawing, ProjectDrawing } from './components/Architecture';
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
          <a href="/notes#better-data-better-intelligence">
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

// Native links and the prerenderer both use this registry. Resolve just the
// requested component before hydration so the article or form stays in place.
export const pages = {
  '/': async () => Home,
  '/work': async () => Work,
  '/work/platform': async () => (await import('./components/PlatformExplorer')).Platform,
  '/work/reference-cleaner': async () => (await import('./components/CleanerPage')).Cleaner,
  '/work/wnba-elite-impact': async () => (await import('./components/Wnba')).Wnba,
  '/work/landscape-intelligence': async () => (await import('./components/Landscape')).Landscape,
  '/stack': async () => (await import('./components/StackExplorer')).Stack,
  '/notes': async () => (await import('./components/NotesPage')).Notes,
  '/lab': async () => (await import('./components/LabPage')).Lab,
  '/about': async () => About,
} satisfies Record<keyof typeof metadata, () => Promise<ComponentType>>;

export async function loadPage(pathname: string) {
  return Object.hasOwn(pages, pathname) ? pages[pathname as keyof typeof pages]() : NotFound;
}
