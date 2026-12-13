
import { useEffect, useState } from 'react';
import { api, imageUrl, money, shrinkImage } from './api.js';

const EMPTY = {
  name: '',
  price: '',
  mrp: '',
  category: '',
  description: '',
  images: [],
  inStock: true,
  visible: true,
};

export default function Admin({ config }) {
  const [token, setToken] = useState(
    () => sessionStorage.getItem('token') || ''
  );

  const saveToken = (value) => {
    if (value) sessionStorage.setItem('token', value);
    else sessionStorage.removeItem('token');
    setToken(value);
  };

  return token
    ? <Dashboard token={token} config={config} logout={() => saveToken('')} />
    : <Login onLogin={saveToken} config={config} />;
}

function Login({ onLogin, config }) {  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      const result = await api('/login', {
        method: 'POST',
        body: { password },
      });
      onLogin(result.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="adm-login-page">
      <div className="adm-login-decoration adm-decoration-one" />
      <div className="adm-login-decoration adm-decoration-two" />

      <form className="adm-login-card" onSubmit={submit}>
        <div className="adm-login-logo">
          <span>✦</span>
        </div>

        <div className="adm-eyebrow">MANAGEMENT PORTAL</div>
        <h1>Welcome <span>Back.</span></h1>
        <p className="adm-login-subtitle">
          Sign in to manage your store, products and inventory.
        </p>

        <label className="adm-label">
          Administrator password
          <div className="adm-password-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </label>

        {error && <div className="adm-alert error">⚠ {error}</div>}

        <button className="adm-primary-btn adm-login-btn" disabled={busy}>
          {busy ? 'Authenticating...' : 'Access Dashboard'}
          <span>→</span>
        </button>

        <div className="adm-login-security">
          <span>◈</span> Secure administrator access
        </div>
      </form>

      <div className="adm-login-footer">
        © {new Date().getFullYear()} {config?.storeName || 'Store'} · Admin Portal
      </div>
    </div>
  );
}

function Dashboard({ token, config, logout }) {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const fail = (err) => {
    if (err.status === 401) return logout();
    setNote({ type: 'error', text: err.message });
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await api('/admin/products', { token });
      setProducts(data);
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox'
      ? e.target.checked
      : e.target.value;

    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const reset = () => {
    setForm(EMPTY);
    setFiles([]);
    setFileKey((k) => k + 1);
  };

  function choose(e) {
    const picked = [...e.target.files];

    if (form.images.length + picked.length > 5) {
      setNote({
        type: 'error',
        text: 'A product can have at most 5 photos.',
      });
      setFileKey((k) => k + 1);
      setFiles([]);
      return;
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
        const result = await api('/admin/images', {
          method: 'POST',
          token,
          raw: blob,
        });
        uploaded.push(result.id);
      }

      const body = {
        ...form,
        images: [...form.images, ...uploaded],
      };

      await api(
        form._id
          ? `/admin/products/${form._id}`
          : '/admin/products',
        {
          method: form._id ? 'PUT' : 'POST',
          token,
          body,
        }
      );

      setNote({
        type: 'ok',
        text: form._id
          ? 'Product updated successfully.'
          : 'Product added successfully.',
      });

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      await api(`/admin/products/${p._id}`, {
        method: 'DELETE',
        token,
      });

      if (form._id === p._id) reset();

      setNote({ type: 'ok', text: 'Product deleted successfully.' });
      await load();
    } catch (err) {
      fail(err);
    }
  }

  const published = products.filter((p) => p.visible).length;
  const outOfStock = products.filter((p) => !p.inStock).length;
  const hidden = products.filter((p) => !p.visible).length;

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      `${p.name} ${p.category || ''}`.toLowerCase()
        .includes(search.toLowerCase().trim());

    const matchesFilter =
      filter === 'all' ||
      (filter === 'published' && p.visible) ||
      (filter === 'hidden' && !p.visible) ||
      (filter === 'out' && !p.inStock);

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="adm-shell">
      <aside className="adm-sidebar">
        <div className="adm-sidebar-brand">
          <div className="adm-brand-icon">✦</div>
          <div>
            <strong>{config.storeName || 'MY STORE'}</strong>
            <span>CONTROL CENTER</span>
          </div>
        </div>

        <div className="adm-side-label">WORKSPACE</div>

        <a href="#overview" className="adm-side-link active">
          <span>◫</span> Overview
        </a>
        <a href="#products" className="adm-side-link">
          <span>▤</span> Products
          <small>{products.length}</small>
        </a>
        <a href="#product-form" className="adm-side-link">
          <span>＋</span> Add product
        </a>

        <div className="adm-sidebar-bottom">
          <div className="adm-admin-profile">
            <div className="adm-avatar">A</div>
            <div>
              <strong>Administrator</strong>
              <span>Store Manager</span>
            </div>
            <span className="adm-online-dot" />
          </div>

          <button className="adm-logout" onClick={logout}>
            <span>↪</span> Sign out
          </button>
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-topbar">
          <div>
            <span className="adm-breadcrumb">Workspace / Overview</span>
            <h2>Store Dashboard</h2>
          </div>

         <div className="adm-topbar-actions">
  <a
    href="/"
    target="_blank"
    rel="noreferrer"
    className="adm-outline-btn"
  >
    <span>↗</span> View storefront
  </a>

  <button className="adm-top-logout" onClick={logout}>
    ↪ Logout
  </button>

  <div className="adm-top-avatar">A</div>
</div>
        </header>

        <div className="adm-content" id="overview">
          <div className="adm-welcome">
            <div>
              <div className="adm-eyebrow">STORE MANAGEMENT</div>
              <h1>Good to see you <span>again.</span></h1>
              <p>Manage your products and keep your storefront up to date.</p>
            </div>
            <div className="adm-welcome-icon">✧</div>
          </div>

          {note && (
            <div className={`adm-alert ${note.type}`}>
              <span>{note.type === 'ok' ? '✓' : '⚠'}</span>
              {note.text}
              <button onClick={() => setNote(null)}>×</button>
            </div>
          )}

          <section className="adm-stats">
            <Stat
              icon="▤"
              label="Total products"
              value={products.length}
              detail="Products in inventory"
              color="gold"
            />
            <Stat
              icon="◈"
              label="Published"
              value={published}
              detail="Visible on storefront"
              color="green"
            />
            <Stat
              icon="◉"
              label="Out of stock"
              value={outOfStock}
              detail="Unavailable products"
              color="red"
            />
            <Stat
              icon="◌"
              label="Hidden products"
              value={hidden}
              detail="Not shown to customers"
              color="purple"
            />
          </section>

          <section className="adm-workspace">
            <div className="adm-form-column" id="product-form">
              <div className="adm-section-heading">
                <div>
                  <span className="adm-eyebrow">
                    PRODUCT MANAGEMENT
                  </span>
                  <h2>{form._id ? 'Edit product' : 'Create product'}</h2>
                </div>
                {form._id && (
                  <span className="adm-edit-tag">EDITING</span>
                )}
              </div>

              <form className="adm-form-card" onSubmit={save}>
                <div className="adm-form-heading">
                  <span className="adm-form-number">01</span>
                  <div>
                    <strong>Basic information</strong>
                    <p>Enter your product details.</p>
                  </div>
                </div>

                <label className="adm-label">
                  Product name <span>*</span>
                  <input
                    value={form.name}
                    onChange={set('name')}
                    placeholder="e.g. Premium Classic Watch"
                    required
                    maxLength={120}
                  />
                </label>

                <div className="adm-field-row">
                  <label className="adm-label">
                    Selling price <span>*</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={set('price')}
                      placeholder="0.00"
                      required
                    />
                  </label>

                  <label className="adm-label">
                    MRP
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.mrp}
                      onChange={set('mrp')}
                      placeholder="Optional"
                    />
                  </label>
                </div>

                <label className="adm-label">
                  Category
                  <input
                    value={form.category}
                    onChange={set('category')}
                    list="adm-categories"
                    placeholder="Select or enter a category"
                    maxLength={60}
                  />
                  <datalist id="adm-categories">
                    {[...new Set(
                      products.map((p) => p.category).filter(Boolean)
                    )].map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>

                <label className="adm-label">
                  Description
                  <textarea
                    rows="5"
                    value={form.description}
                    onChange={set('description')}
                    placeholder="Describe your product, its features and details..."
                    maxLength={3000}
                  />
                  <span className="adm-character-count">
                    {form.description.length}/3000
                  </span>
                </label>

                <div className="adm-form-divider" />

                <div className="adm-form-heading">
                  <span className="adm-form-number">02</span>
                  <div>
                    <strong>Product photography</strong>
                    <p>Upload up to 5 product images.</p>
                  </div>
                </div>

                <label className="adm-upload-zone">
                  <input
                    key={fileKey}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={choose}
                  />
                  <span className="adm-upload-icon">↑</span>
                  <strong>Click to upload photos</strong>
                  <span>JPG, PNG or WEBP · Maximum 5 images</span>
                  <small>First image will be your cover image.</small>
                </label>

                {(form.images.length > 0 || files.length > 0) && (
                  <div className="adm-image-preview">
                    {form.images.map((img, i) => (
                      <div className="adm-preview-item" key={img}>
                        <img src={imageUrl(img)} alt="Product" />
                        {i === 0 && <span>COVER</span>}
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((x) => x !== img),
                            }))
                          }
                        >
                          ×
                        </button>
                      </div>
                    ))}

                    {files.map((file, i) => (
                      <div className="adm-preview-item" key={`${file.name}-${i}`}>
                        <div className="adm-new-file">
                          <span>＋</span>
                          <small>{file.name}</small>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFiles((prev) => prev.filter((_, j) => j !== i))
                          }
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="adm-form-divider" />

                <div className="adm-form-heading">
                  <span className="adm-form-number">03</span>
                  <div>
                    <strong>Visibility & inventory</strong>
                    <p>Control how customers see this product.</p>
                  </div>
                </div>

                <label className="adm-toggle-row">
                  <div>
                    <strong>Product in stock</strong>
                    <span>Customers can order this product.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={set('inStock')}
                  />
                </label>

                <label className="adm-toggle-row">
                  <div>
                    <strong>Publish product</strong>
                    <span>Make this product visible in your store.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.visible}
                    onChange={set('visible')}
                  />
                </label>

                <div className="adm-form-actions">
                  <button
                    type="submit"
                    className="adm-primary-btn"
                    disabled={busy}
                  >
                    {busy
                      ? 'Saving product...'
                      : form._id
                        ? 'Save changes'
                        : 'Publish product'}
                    <span>→</span>
                  </button>

                  {(form._id || files.length > 0) && (
                    <button
                      type="button"
                      className="adm-cancel-btn"
                      onClick={reset}
                      disabled={busy}
                    >
                      Reset
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="adm-products-column" id="products">
              <div className="adm-section-heading">
                <div>
                  <span className="adm-eyebrow">YOUR INVENTORY</span>
                  <h2>Products <span>{products.length}</span></h2>
                </div>

                <button
                  className="adm-add-small"
                  onClick={() => {
                    reset();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  + New
                </button>
              </div>

              <div className="adm-inventory-card">
                <div className="adm-inventory-toolbar">
                  <div className="adm-search">
                    <span>⌕</span>
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search products..."
                    />
                  </div>

                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="all">All products</option>
                    <option value="published">Published</option>
                    <option value="hidden">Hidden</option>
                    <option value="out">Out of stock</option>
                  </select>
                </div>

                <div className="adm-inventory-labels">
                  <span>PRODUCT</span>
                  <span>PRICE</span>
                  <span>STATUS</span>
                  <span>ACTIONS</span>
                </div>

                {loading ? (
                  <div className="adm-empty">
                    <div className="adm-spinner" />
                    <p>Loading your inventory...</p>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="adm-empty">
                    <span>▤</span>
                    <strong>No products found</strong>
                    <p>Try another search or add a new product.</p>
                  </div>
                ) : (
                  <div className="adm-product-list">
                    {filteredProducts.map((p) => (
                      <div className="adm-product-row" key={p._id}>
                        <div className="adm-product-identity">
                          {p.images?.[0] ? (
                            <img src={imageUrl(p.images[0])} alt="" />
                          ) : (
                            <div className="adm-no-image">✧</div>
                          )}

                          <div>
                            <strong>{p.name}</strong>
                            <span>{p.category || 'Uncategorized'}</span>
                          </div>
                        </div>

                        <div className="adm-product-price">
                          {money(p.price, config.currency)}
                        </div>

                        <div>
                          <span className={`adm-status ${
                            !p.inStock ? 'out' : !p.visible ? 'hidden' : 'live'
                          }`}>
                            <i />
                            {!p.inStock
                              ? 'Out of stock'
                              : !p.visible
                                ? 'Hidden'
                                : 'Published'}
                          </span>
                        </div>

                        <div className="adm-product-actions">
                          <button
                            title="Edit product"
                            onClick={() => edit(p)}
                          >
                            ✎
                          </button>
                          <button
                            className="delete"
                            title="Delete product"
                            onClick={() => remove(p)}
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="adm-inventory-footer">
                  Showing {filteredProducts.length} of {products.length} products
                </div>
              </div>
            </div>
          </section>

          <footer className="adm-footer">
            <span>✦ {config.storeName || 'Store'} Management System</span>
            <span>Admin Control Center · {new Date().getFullYear()}</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function Stat({ icon, label, value, detail, color }) {
  return (
    <div className="adm-stat-card">
      <div className={`adm-stat-icon ${color}`}>{icon}</div>
      <div className="adm-stat-label">{label}</div>
      <div className="adm-stat-value">{value}</div>
      <div className="adm-stat-detail">{detail}</div>
    </div>
  );
}
