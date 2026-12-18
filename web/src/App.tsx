import { Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { pages, NotFound } from './Pages';
import { normalizePath } from './content/projects';

export function App() {
  const { pathname } = useLocation();
  return <Layout pathname={normalizePath(pathname)}><Routes>{Object.entries(pages).map(([path, Page]) => <Route key={path} caseSensitive path={path} element={<Page/>}/>)}<Route path="*" element={<NotFound/>}/></Routes></Layout>;
}
