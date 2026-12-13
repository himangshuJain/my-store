import { useEffect, useState } from 'react';
import { api } from './api.js';
import Store from './Store.jsx';
import Admin from './Admin.jsx';

// A very small router: "/" is the shop, "/product/:id" a product, "/admin" your panel.
export function navigate(to) {
  window.history.pushState({}, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [config, setConfig] = useState({ storeName: '', whatsapp: '', currency: 'INR' });

  useEffect(() => {
    const onChange = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onChange);
    api('/config').then((c) => { setConfig(c); document.title = c.storeName; }).catch(() => {});
    return () => window.removeEventListener('popstate', onChange);
  }, []);

  return path.startsWith('/admin')
    ? <Admin config={config} />
    : <Store config={config} path={path} />;
}
