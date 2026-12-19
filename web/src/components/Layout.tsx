import { view } from '../api/telemetry';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { navigation, normalizePath, platform, projects, routeTitles } from '../content/projects';

type Theme = 'system' | 'light' | 'dark';

const projectPages = [platform, ...projects];

// Dismiss overlays on both pointer and keyboard exits. Only Escape should
// return focus to the trigger, so Tab can continue to the next control.
function useOutsideDismiss<T extends HTMLElement>(close: (element: T) => void, enabled = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!enabled) return;
    function dismiss(event: Event) {
      const element = ref.current;
      if (element && !element.contains(event.target as Node)) close(element);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [close, enabled]);
  return ref;
}

function closeDetails(details: HTMLDetailsElement) {
  if (details.open) details.open = false;
}

function Disclosure({ className, children }: { className: string; children: ReactNode }) {
  const ref = useOutsideDismiss(closeDetails);
  function escape(event: KeyboardEvent<HTMLDetailsElement>) {
    if (event.key === 'Escape' && event.currentTarget.open) {
      closeDetails(event.currentTarget);
      event.currentTarget.querySelector('summary')?.focus();
    }
  }
  return <details className={className} ref={ref} onKeyDown={escape}>{children}</details>;
}

function ProjectNavigation({ pathname }: { pathname: string }) {
  return <nav className="shell project-navigation" aria-label="Project navigation">
    <a href="/work"><span aria-hidden="true">←</span> All projects</a>
    <Disclosure className="project-picker">
      <summary>Switch project</summary>
      <div>
        {projectPages.filter(project => project.href !== pathname).map(project => (
          <a key={project.href} href={project.href}>{project.title}</a>
        ))}
      </div>
    </Disclosure>
  </nav>;
}

function ThemePicker() {
  const [preference, setPreference] = useState<Theme | null>(null);
  useEffect(() => {
    let initial: Theme = 'system';
    try {
      const stored = localStorage.getItem('databuilds-theme');
      if (stored === 'light' || stored === 'dark') initial = stored;
    } catch { /* Preferences still work in memory when storage is unavailable. */ }
    setPreference(initial);
  }, []);
  useEffect(() => {
    if (preference === null) return;
    const system = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = preference === 'system' ? system.matches ? 'dark' : 'light' : preference; };
    apply();
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [preference]);
  const choose = (theme: Theme) => {
    setPreference(theme);
    try { localStorage.setItem('databuilds-theme', theme); } catch { /* Optional persistence. */ }
  };
  return <Disclosure className="theme-picker">
    <summary aria-label="Choose color theme" title="Choose color theme"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4A8 8 0 0 0 12 20Z" className="theme-icon-fill"/></svg></summary>
    <fieldset><legend>Appearance</legend>{(['system', 'light', 'dark'] as const).map(theme => <label key={theme}><input type="radio" name="theme" value={theme} checked={preference === theme} onChange={() => choose(theme)} />{theme[0].toUpperCase() + theme.slice(1)}</label>)}</fieldset>
  </Disclosure>;
}

export function Layout({ children, pathname }: { children: ReactNode; pathname: string }) {
  pathname = normalizePath(pathname);
  const project = projectPages.some(item => item.href === pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const menu = useOutsideDismiss<HTMLDivElement>(closeMenu, menuOpen);
  useEffect(() => {
    document.title = `${routeTitles[pathname] ?? 'Page not found'} | DataBuilds`;
    closeMenu();
    const track = () => view(pathname);
    track();
    window.addEventListener('hashchange',track);
    return () => window.removeEventListener('hashchange',track);
  }, [pathname, closeMenu]);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <div className="shell header-inner">
        <a href="/" className="brand" aria-label="DataBuilds home">
          <span className="brand-mark" aria-hidden="true"><i/><i/><i/><i/></span>databuilds<span className="brand-period">.</span>
        </a>
        <div className="header-controls">
          <div ref={menu} onKeyDown={event => {
            if (menuOpen && event.key === 'Escape') {
              closeMenu();
              menuButton.current?.focus();
            }
          }}>
            <button ref={menuButton} type="button" className="menu-button" aria-expanded={menuOpen}
              aria-controls="main-navigation" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              onClick={() => setMenuOpen(!menuOpen)}><span/><span/></button>
            <nav id="main-navigation" aria-label="Main navigation" className={menuOpen ? 'main-navigation is-open' : 'main-navigation'}>
              {navigation.map(item => {
                const current = pathname === item.path ? 'page' : project && item.path === '/work' ? 'location' : undefined;
                return <a key={item.path} href={item.path} aria-current={current}
                  className={current && 'active'} onClick={closeMenu}>{item.label}</a>;
              })}
            </nav>
          </div>
          <ThemePicker/>
        </div>
      </div>
    </header>
    {project && <ProjectNavigation pathname={pathname} key={pathname}/>}
    <main id="main" className="shell" tabIndex={-1}>{children}</main>
    <footer className="shell site-footer"><span>© 2026 Adam Klaus · DataBuilds</span><div><a href="https://github.com/atklaus">GitHub</a><a href="https://linkedin.com/in/adam-klaus">LinkedIn</a><a href="mailto:atk14219@gmail.com">Email</a></div></footer>
  </>;
}
