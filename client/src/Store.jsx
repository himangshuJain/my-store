import { useEffect, useState } from 'react';
import { api, imageUrl, money } from './api.js';
import { navigate } from './App.jsx';

function Link({ to, children, ...rest }) {
  const onClick = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={onClick} {...rest}>{children}</a>;
}

function Price({ product, currency }) {
  const off = product.mrp > product.price ? Math.round((1 - product.price / product.mrp) * 100) : 0;
  return (
    <p className="price">
      <strong>{money(product.price, currency)}</strong>
      {off > 0 && <><s>{money(product.mrp, currency)}</s><span className="off">{off}% off</span></>}
    </p>
  );
}

function Photo({ id, alt }) {
  return id
    ? <img src={imageUrl(id)} alt={alt} loading="lazy" />
    : <div className="no-photo">No photo</div>;
}

export default function Store({ config, path }) {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  useEffect(() => {
    api('/products').then(setProducts).catch((e) => setError(e.message));
  }, []);

  const id = path.startsWith('/product/') ? path.split('/')[2] : null;
  const categories = ['All', ...new Set((products || []).map((p) => p.category).filter(Boolean))];
  const shown = (products || []).filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  let content;
  if (error) content = <p className="empty">Could not load products: {error}. Please refresh.</p>;
  else if (!products) content = <p className="empty">Loading products…</p>;
  else if (id) {
    const product = products.find((p) => p._id === id);
    content = product
      ? <Detail key={id} product={product} config={config} />
      : <p className="empty">This product is no longer available. <Link to="/">See all products</Link></p>;
  } else {
    content = (
      <>
        <div className="filters">
          <input type="search" placeholder="Search products" aria-label="Search products"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          {categories.length > 1 && (
            <div className="chips">
              {categories.map((c) => (
                <button key={c} className={c === category ? 'chip active' : 'chip'} onClick={() => setCategory(c)}>{c}</button>
              ))}
            </div>
          )}
        </div>
        {shown.length === 0 ? (
          <p className="empty">{products.length ? 'No products match your search.' : 'New products are coming soon.'}</p>
        ) : (
          <div className="grid">
            {shown.map((p) => (
              <Link key={p._id} to={`/product/${p._id}`} className="card">
                <div className="frame">
                  <Photo id={p.images[0]} alt={p.name} />
                  {!p.inStock && <span className="badge">Sold out</span>}
                </div>
                <h2>{p.name}</h2>
                <Price product={p} currency={config.currency} />
              </Link>
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <header className="top"><Link to="/" className="brand">{config.storeName}</Link></header>
      <main>{content}</main>
      <footer>© {new Date().getFullYear()} {config.storeName}</footer>
    </>
  );
}

function Detail({ product, config }) {
  const [index, setIndex] = useState(0);
  const message = `Hi, I am interested in "${product.name}" (${money(product.price, config.currency)}).\n${window.location.href}`;

  return (
    <>
      <p><Link to="/">← All products</Link></p>
      <article className="detail">
        <div>
          <div className="frame large"><Photo id={product.images[index]} alt={product.name} /></div>
          {product.images.length > 1 && (
            <div className="thumbs">
              {product.images.map((img, i) => (
                <button key={img} className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`Photo ${i + 1}`}>
                  <img src={imageUrl(img)} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          {product.category && <p className="muted">{product.category}</p>}
          <h1>{product.name}</h1>
          <Price product={product} currency={config.currency} />
          <p className={product.inStock ? 'stock' : 'stock out'}>{product.inStock ? 'In stock' : 'Sold out'}</p>
          <p className="description">{product.description}</p>
          {config.whatsapp && product.inStock && (
            <a className="button whatsapp" target="_blank" rel="noreferrer"
              href={`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`}>
              Order on WhatsApp
            </a>
          )}
        </div>
      </article>
    </>
  );
}
