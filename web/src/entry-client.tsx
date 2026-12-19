import { hydrateRoot, createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import './styles/tokens.css';
import './styles/site.css';
import './styles/landscape.css';

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
const app = <BrowserRouter><App/></BrowserRouter>;
if (root.hasChildNodes() && root.querySelector('header')) hydrateRoot(root, app);
else createRoot(root).render(app);
