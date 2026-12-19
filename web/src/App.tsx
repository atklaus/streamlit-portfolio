import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { loadPage, pages, NotFound } from './Pages';
import { normalizePath } from './content/projects';

export async function initialRoute(path: string) {
  const pathname = normalizePath(path);
  return { pathname, Page: await loadPage(pathname) };
}

const routes = Object.entries(pages).map(([path, load]) => ({
  path, Page: lazy(async () => ({ default: await load() })),
}));

export function App({ initial }: { initial: Awaited<ReturnType<typeof initialRoute>> }) {
  const { pathname } = useLocation();
  return (
    <Layout pathname={normalizePath(pathname)}>
      <Routes>
        {routes.map(({ path, Page }) => (
          <Route key={path} caseSensitive path={path} element={path === initial.pathname
            ? <initial.Page/>
            : <Suspense fallback={<p role="status">Loading…</p>}><Page/></Suspense>} />
        ))}
        <Route path="*" element={<NotFound/>}/>
      </Routes>
    </Layout>
  );
}
