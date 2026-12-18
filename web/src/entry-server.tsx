import { renderToString } from 'react-dom/server';
import { Layout } from './components/Layout';
import { pages, NotFound } from './Pages';
import { normalizePath } from './content/projects';

export function render(pathname: string) {
  pathname = normalizePath(pathname);
  const Page = pages[pathname as keyof typeof pages] ?? NotFound;
  return renderToString(<Layout pathname={pathname}><Page/></Layout>);
}
