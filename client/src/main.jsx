import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import PublicEvent from './PublicEvent.jsx';

// /event/<slug> is public; everything else is the organization app
const slug = window.location.pathname.match(/^\/event\/([\w-]+)\/?$/)?.[1];

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {slug ? <PublicEvent slug={slug} /> : <App />}
  </StrictMode>
);
