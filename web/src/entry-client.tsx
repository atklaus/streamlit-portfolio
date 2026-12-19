import { hydrateRoot, createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App, initialRoute } from './App';
import './styles/tokens.css';
import './styles/site.css';
import './styles/landscape.css';
import './styles/stack.css';
import './styles/platform.css';
import './styles/wnba.css';
import './styles/notes.css';
import './styles/cleaner.css';
import './styles/lab.css';

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
try {
  const route = await initialRoute(window.location.pathname);
  const app = <BrowserRouter><App initial={route}/></BrowserRouter>;
  if (root.hasChildNodes() && root.querySelector('header')) hydrateRoot(root, app);
  else createRoot(root).render(app);
} catch {
  // Keep the readable prerender if a cache miss or offline transition breaks a chunk.
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.className = 'shell cleaner-error';
  message.textContent = "I couldn't load the interactive controls. Check your connection and ";
  const retry = document.createElement('a');
  retry.className = 'text-link';
  retry.href = window.location.href;
  retry.textContent = 'reload this page';
  retry.onclick = event => { event.preventDefault(); location.reload(); };
  message.append(retry, '.');
  root.prepend(message);
}
