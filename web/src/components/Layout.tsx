import { view } from '../api/telemetry';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { navigation, normalizePath, routeTitles } from '../content/projects';

type Theme = 'system' | 'light' | 'dark';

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
  return <details className="theme-picker" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus(); } }}>
    <summary aria-label="Choose color theme" title="Choose color theme"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4A8 8 0 0 0 12 20Z" className="theme-icon-fill"/></svg></summary>
    <fieldset><legend>Appearance</legend>{(['system', 'light', 'dark'] as const).map(theme => <label key={theme}><input type="radio" name="theme" value={theme} checked={preference === theme} onChange={() => choose(theme)} />{theme[0].toUpperCase() + theme.slice(1)}</label>)}</fieldset>
  </details>;
}

export function Layout({ children, pathname }: { children: ReactNode; pathname: string }) {
  pathname = normalizePath(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    document.title = `${routeTitles[pathname] ?? 'Page not found'} | DataBuilds`;
    setMenuOpen(false);
    const track = () => view(pathname);
    track();
    window.addEventListener('hashchange',track);
    return () => window.removeEventListener('hashchange',track);
  }, [pathname]);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header" onKeyDown={event => { if (menuOpen && event.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus(); } }}><div className="shell header-inner">
      <a href="/" className="brand" aria-label="DataBuilds home"><span className="brand-mark" aria-hidden="true"><i/><i/><i/><i/></span>databuilds<span className="brand-period">.</span></a>
      <div className="header-controls"><button ref={menuButton} type="button" className="menu-button" aria-expanded={menuOpen} aria-controls="main-navigation" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMenuOpen(!menuOpen)}><span/><span/></button><nav id="main-navigation" aria-label="Main navigation" className={menuOpen ? 'main-navigation is-open' : 'main-navigation'} onKeyDown={event => { if (event.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus(); } }}>
        {navigation.map(item => <a key={item.path} href={item.path} aria-current={pathname === item.path ? "page" : undefined} className={pathname === item.path || pathname.startsWith(item.path + "/") ? "active" : undefined} onClick={() => setMenuOpen(false)}>{item.label}</a>)}
      </nav><ThemePicker/></div>
    </div></header>
    <main id="main" className="shell" tabIndex={-1}>{children}</main>
    <footer className="shell site-footer"><span>© 2026 Adam Klaus · DataBuilds</span><div><a href="https://github.com/atklaus">GitHub</a><a href="https://linkedin.com/in/adam-klaus">LinkedIn</a><a href="mailto:atk14219@gmail.com">Email</a></div></footer>
  </>;
}
