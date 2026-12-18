import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './styles.css';
import './components/mini-cart.css';
import './components/price-typography.css';
// Convert legacy hash-router URLs without a reload; preserve query parameters.
if (window.location.pathname === '/' && /^#\/(?!\/)/.test(window.location.hash)) {
  const legacy = window.location.hash.slice(1);
  const target = new URL(legacy, window.location.origin);
  if (target.origin === window.location.origin) window.history.replaceState(window.history.state, '', target.pathname + (target.search || window.location.search) + target.hash);
}
createRoot(document.getElementById('root')!).render(<StrictMode><AppErrorBoundary><App/></AppErrorBoundary></StrictMode>);
