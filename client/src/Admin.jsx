import { useEffect, useState } from 'react';
import { api, imageUrl, money, shrinkImage } from './api.js';

const EMPTY = { name: '', price: '', mrp: '', category: '', description: '', images: [], inStock: true, visible: true };

export default function Admin({ config }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('token') || '');

  const saveToken = (value) => {
    if (value) sessionStorage.setItem('token', value);
    else sessionStorage.removeItem('token');
    setToken(value);
  };

  return token
    ? <Dashboard token={token} config={config} logout={() => saveToken('')} />
    : <Login onLogin={saveToken} />;
}

function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      onLogin((await api('/login', { method: 'POST', body: { password } })).token);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="login">
      <form className="panel" onSubmit={submit}>
        <h1>Admin login</h1>
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="button">Log in</button>
      </form>
    </main>
  );
}

function Dashboard({ token, config, logout }) {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]); // newly chosen photos, not yet uploaded
  const [fileKey, setFileKey] = useState(0); // changing it clears the file input
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const fail = (err) => {
    if (err.status === 401) return logout();
    setNote({ type: 'error', text: err.message });
  };
  const load = () => api('/admin/products', { token }).then(setProducts).catch(fail);
  useEffect(() => { load(); }, []);

  const set = (key) => (e) =>
    setForm({ ...form, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  function reset() {
    setForm(EMPTY);
    setFiles([]);
    setFileKey((k) => k + 1);
  }

  function choose(e) {
    const picked = [...e.target.files];
    if (form.images.length + picked.length > 5) {
      setNote({ type: 'error', text: 'A product can have at most 5 photos.' });
      setFileKey((k) => k + 1);
      return setFiles([]);
    }
    setNote(null);
    setFiles(picked);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    try {
      const uploaded = [];
      for (const file of files) {
        const blob = await shrinkImage(file);
        uploaded.push((await api('/admin/images', { method: 'POST', token, raw: blob })).id);
      }
      const body = { ...form, images: [...form.images, ...uploaded] };
      await api(form._id ? `/admin/products/${form._id}` : '/admin/products', {
        method: form._id ? 'PUT' : 'POST', token, body,
      });
      setNote({ type: 'ok', text: form._id ? 'Product updated.' : 'Product added. It is now on your website.' });
      reset();
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function edit(p) {
    reset();
    setNote(null);
    setForm({ ...EMPTY, ...p, mrp: p.mrp ?? '' });
    window.scrollTo(0, 0);
  }

  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await api(`/admin/products/${p._id}`, { method: 'DELETE', token });
      if (form._id === p._id) reset();
      await load();
    } catch (err) {
      fail(err);
    }
  }

  return (
    <>
      <header className="top">
        <span className="brand">{config.storeName} · Admin</span>
        <span className="actions">
          <a href="/" target="_blank" rel="noreferrer">View website</a>
          <button className="link" onClick={logout}>Log out</button>
        </span>
      </header>
      <main className="admin">
        <form className="panel" onSubmit={save}>
          <h1>{form._id ? 'Edit product' : 'Add product'}</h1>
          <label>Product name<input value={form.name} onChange={set('name')} required maxLength={120} /></label>
          <div className="row">
            <label>Selling price<input type="number" min="0" step="0.01" value={form.price} onChange={set('price')} required /></label>
            <label>MRP (optional)<input type="number" min="0" step="0.01" value={form.mrp} onChange={set('mrp')} /></label>
          </div>
          <label>Category
            <input value={form.category} onChange={set('category')} list="categories" maxLength={60} />
          </label>
          <datalist id="categories">
            {[...new Set(products.map((p) => p.category).filter(Boolean))].map((c) => <option key={c} value={c} />)}
          </datalist>
          <label>Description<textarea rows="5" value={form.description} onChange={set('description')} maxLength={3000} /></label>

          <label>Photos (up to 5, the first is the cover)
            <input key={fileKey} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={choose} />
          </label>
          {form.images.length > 0 && (
            <div className="thumbs">
              {form.images.map((id) => (
                <button type="button" key={id} className="removable" title="Remove photo"
                  onClick={() => setForm({ ...form, images: form.images.filter((x) => x !== id) })}>
                  <img src={imageUrl(id)} alt="Product" /><span>×</span>
                </button>
              ))}
            </div>
          )}

          <label className="check"><input type="checkbox" checked={form.inStock} onChange={set('inStock')} /> In stock</label>
          <label className="check"><input type="checkbox" checked={form.visible} onChange={set('visible')} /> Show on website</label>

          {note && <p className={note.type}>{note.text}</p>}
          <div className="actions">
            <button className="button" disabled={busy}>{busy ? 'Saving…' : form._id ? 'Save changes' : 'Add product'}</button>
            {form._id && <button type="button" className="link" onClick={reset}>Cancel</button>}
          </div>
        </form>

        <section>
          <h1>Your products ({products.length})</h1>
          {products.length === 0 && <p className="empty">Nothing yet. Add your first product.</p>}
          <ul className="list">
            {products.map((p) => (
              <li key={p._id}>
                {p.images[0] ? <img src={imageUrl(p.images[0])} alt="" /> : <div className="no-photo" />}
                <div>
                  <strong>{p.name}</strong>
                  <p className="muted">
                    {money(p.price, config.currency)}
                    {!p.inStock && ' · Sold out'}{!p.visible && ' · Hidden'}
                  </p>
                </div>
                <span className="actions">
                  <button className="link" onClick={() => edit(p)}>Edit</button>
                  <button className="link danger" onClick={() => remove(p)}>Delete</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
