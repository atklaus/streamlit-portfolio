import { renderToString } from 'react-dom/server';
import { Layout } from './components/Layout';
import { loadPage } from './Pages';
import { normalizePath } from './content/projects';

export async function render(pathname: string) {
  pathname = normalizePath(pathname);
  const Page = await loadPage(pathname);
  return renderToString(<Layout pathname={pathname}><Page/></Layout>);
}
