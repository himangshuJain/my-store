import { useEffect, useMemo, useState } from 'react';
import { api, imageUrl, money } from './api.js';
import { navigate } from './App.jsx';

const THEMES = [
  { id: 'midnight', name: 'Midnight', icon: '◐' },
  { id: 'light', name: 'Pure Light', icon: '☼' },
  { id: 'aurora', name: 'Aurora', icon: '✦' }
];

function Link({ to, children, ...rest }) {
  const onClick = (e) => {
    if (
      e.ctrlKey || e.metaKey || e.shiftKey ||
      e.altKey || e.button !== 0
    ) return;

    e.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={onClick} {...rest}>
      {children}
    </a>
  );
}

// Your number with country code. A 10 digit number is treated as Indian (+91).
function whatsappNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

// Opens a WhatsApp chat with you, with the product details already typed.
function whatsappLink(product, config) {
  const description = (product.description || '').trim();
  const message = [
    'Hi, I want to buy this product:',
    '',
    `*${product.name}*`,
    `Price: ${money(product.price, config.currency)}`,
    description &&
      `Description: ${description.length > 500 ? `${description.slice(0, 500)}...` : description}`,
    `Link: ${window.location.origin}/product/${product._id}`
  ].filter((line) => line !== false).join('\n');

  return `https://wa.me/${whatsappNumber(config.whatsapp)}?text=${encodeURIComponent(message)}`;
}

function Price({ product, currency }) {
  const off = product.mrp > product.price
    ? Math.round((1 - product.price / product.mrp) * 100)
    : 0;

  return (
    <div className="store-price">
      <strong>{money(product.price, currency)}</strong>
      {off > 0 && (
        <>
          <s>{money(product.mrp, currency)}</s>
          <span className="store-off">{off}% OFF</span>
        </>
      )}
    </div>
  );
}

function Photo({ id, alt }) {
  const [failed, setFailed] = useState(false);

  return id && !failed ? (
    <img
      src={imageUrl(id)}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  ) : (
    <div className="store-no-photo">
      <span>✦</span>
      <small>Image unavailable</small>
    </div>
  );
}

function ThemeSwitcher({ theme, setTheme }) {
  return (
    <div className="store-theme-picker" aria-label="Choose theme">
      {THEMES.map((item) => (
        <button
          key={item.id}
          type="button"
          title={item.name}
          aria-label={`Switch to ${item.name} theme`}
          aria-pressed={theme === item.id}
          className={theme === item.id ? 'selected' : ''}
          onClick={() => setTheme(item.id)}
        >
          {item.icon}
        </button>
      ))}
    </div>
  );
}

function Skeletons() {
  return (
    <div className="store-grid">
      {Array.from({ length: 8 }).map((_, i) => (
        <div className="store-skeleton" key={i}>
          <div className="store-skeleton-image" />
          <div className="store-skeleton-line" />
          <div className="store-skeleton-line short" />
        </div>
      ))}
    </div>
  );
}

export default function Store({ config, path }) {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('featured');
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('store-theme') || 'midnight';
    } catch {
      return 'midnight';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('store-theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    let active = true;

    api('/products')
      .then((data) => {
        if (active) setProducts(Array.isArray(data) ? data : []);
      })
      .catch((e) => {
        if (active) setError(e.message || 'Something went wrong');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.storeTheme = theme;
    return () => {
      delete document.documentElement.dataset.storeTheme;
    };
  }, [theme]);

  const id = path.startsWith('/product/')
    ? path.split('/')[2]
    : null;

  const categories = useMemo(() => [
    'All',
    ...new Set((products || []).map(p => p.category).filter(Boolean))
  ], [products]);

  const shown = useMemo(() => {
    let result = (products || []).filter((p) => {
      const matchesCategory =
        category === 'All' || p.category === category;

      const text =
        `${p.name} ${p.category || ''} ${p.description || ''}`
          .toLowerCase();

      return matchesCategory &&
        text.includes(search.trim().toLowerCase());
    });

    if (sort === 'low') {
      result.sort((a, b) => a.price - b.price);
    } else if (sort === 'high') {
      result.sort((a, b) => b.price - a.price);
    } else if (sort === 'name') {
      result.sort((a, b) => a.name.localeCompare(b.name));
    }

    return result;
  }, [products, category, search, sort]);

  const product = id
    ? (products || []).find(p => p._id === id)
    : null;

  return (
    <div className="store-shell" data-theme={theme}>
      <header className="store-header">
        <div className="store-header-inner">
          <Link to="/" className="store-brand">
            <span className="store-brand-icon">✦</span>
            <span>{config.storeName || 'THE STORE'}</span>
          </Link>

          <nav className="store-nav">
            <Link to="/" className="store-nav-link">Collection</Link>
            <a href="#store-products" className="store-nav-link">
              Discover
            </a>
          </nav>

          <div className="store-header-right">
            <ThemeSwitcher theme={theme} setTheme={setTheme} />
            <a href="#store-products" className="store-explore">
              Explore <span>↗</span>
            </a>
          </div>
        </div>
      </header>

      <main className="store-main">
        {error ? (
          <div className="store-state">
            <span className="store-state-icon">!</span>
            <h2>Something went wrong</h2>
            <p>{error}</p>
            <button
              className="store-primary-btn"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          </div>
        ) : !products ? (
          <Skeletons />
        ) : id ? (
          product ? (
            <Detail
              key={id}
              product={product}
              config={config}
              onBack={() => navigate('/')}
            />
          ) : (
            <div className="store-state">
              <span className="store-state-icon">✦</span>
              <h2>Product not found</h2>
              <p>This item may have been removed from our collection.</p>
              <Link to="/" className="store-primary-btn">
                Back to collection
              </Link>
            </div>
          )
        ) : (
          <>
            <section className="store-hero">
              <div className="store-hero-content">
                <span className="store-eyebrow">
                  <span className="store-eyebrow-line" />
                  CURATED FOR YOU
                </span>

                <h1>
                  Wear Your<br />
                  <span>Imagination</span><br />
                  Make It Yours<span className="store-dot">.</span>
                </h1>

                <p>
                  Explore a thoughtfully selected collection.
                  Find something you'll love.
                </p>

                <a href="#store-products" className="store-hero-btn">
                  Explore collection <span>↗</span>
                </a>

                <div className="store-hero-bottom">
                  <div>
                    <strong>{products.length.toString().padStart(2, '0')}</strong>
                    <span>CURATED PRODUCTS</span>
                  </div>
                  <div>
                    <strong>01</strong>
                    <span>YOUR NEXT FAVOURITE</span>
                  </div>
                </div>
              </div>

              <div className="store-hero-art" aria-hidden="true">
                <div className="store-art-circle circle-one" />
                <div className="store-art-circle circle-two" />
                <div className="store-art-center">✦</div>
                <span className="store-art-caption">THE ART OF DISCOVERY</span>
                <span className="store-art-number">01 / 03</span>
              </div>

              <div className="store-hero-decoration">S</div>
            </section>

            <section className="store-trust-strip">
              <span>✦ Carefully selected</span>
              <span>✦ Quality first</span>
              <span>✦ Easy WhatsApp ordering</span>
            </section>

            <section className="store-products-section" id="store-products">
              <div className="store-section-heading">
                <div>
                  <span className="store-eyebrow">THE COLLECTION</span>
                  <h2>Find your <span>favourite.</span></h2>
                </div>
                <span className="store-product-count">
                  {shown.length} PRODUCTS
                </span>
              </div>

              <div className="store-toolbar">
                <div className="store-search">
                  <span>⌕</span>
                  <input
                    type="search"
                    placeholder="Search the collection..."
                    aria-label="Search products"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                  {search && (
                    <button onClick={() => setSearch('')} aria-label="Clear search">
                      ×
                    </button>
                  )}
                </div>

                <select
                  className="store-sort"
                  value={sort}
                  onChange={e => setSort(e.target.value)}
                  aria-label="Sort products"
                >
                  <option value="featured">Featured</option>
                  <option value="low">Price: Low to High</option>
                  <option value="high">Price: High to Low</option>
                  <option value="name">Name: A to Z</option>
                </select>
              </div>

              {categories.length > 1 && (
                <div className="store-categories">
                  {categories.map(c => (
                    <button
                      key={c}
                      onClick={() => setCategory(c)}
                      className={category === c ? 'active' : ''}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}

              {shown.length === 0 ? (
                <div className="store-state">
                  <span className="store-state-icon">⌕</span>
                  <h2>Nothing found</h2>
                  <p>
                    {products.length
                      ? 'Try another search or category.'
                      : 'Our collection is being prepared. Check back soon.'}
                  </p>
                  <button
                    className="store-primary-btn"
                    onClick={() => {
                      setSearch('');
                      setCategory('All');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="store-grid">
                  {shown.map((p, i) => (
                    <div key={p._id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <Link
                      to={`/product/${p._id}`}
                      className="store-card"
                      style={{ '--card-index': i }}
                    >
                      <div className="store-card-image">
                        <Photo id={p.images?.[0]} alt={p.name} />

                        {p.mrp > p.price && (
                          <span className="store-sale-badge">
                            SALE
                          </span>
                        )}

                        {!p.inStock && (
                          <span className="store-sold-badge">
                            SOLD OUT
                          </span>
                        )}

                        <span className="store-card-arrow">↗</span>
                      </div>

                      <div className="store-card-info">
                        <span className="store-card-category">
                          {p.category || 'COLLECTION'}
                        </span>
                        <h3>{p.name}</h3>
                        <Price product={p} currency={config.currency} />
                      </div>
                    </Link>
                    {config.whatsapp && p.inStock && (
                      <a
                        className="store-order-btn"
                        href={whatsappLink(p, config)}
                        target="_blank"
                        rel="noreferrer"
                        style={{ justifyContent: 'center', gap: 8, textDecoration: 'none' }}
                      >
                        Buy on WhatsApp
                      </a>
                    )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="store-footer">
        <div className="store-footer-inner">
          <Link to="/" className="store-brand">
            <span className="store-brand-icon">✦</span>
            {config.storeName || 'THE STORE'}
          </Link>

          <p>Thoughtfully selected. Beautifully presented.</p>

          <span>© {new Date().getFullYear()} {config.storeName}</span>
        </div>
      </footer>

      <button
        className="store-back-top"
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      >
        ↑
      </button>
    </div>
  );
}

function Detail({ product, config, onBack }) {
  const images = product.images?.length ? product.images : [];
  const [index, setIndex] = useState(0);

  return (
    <section className="store-detail-page">
      <button className="store-back-link" onClick={onBack}>
        ← Back to collection
      </button>

      <article className="store-detail">
        <div className="store-detail-gallery">
          <div className="store-detail-image">
            <Photo id={images[index]} alt={product.name} />
            <span className="store-detail-image-count">
              {String(index + 1).padStart(2, '0')} / {String(images.length || 1).padStart(2, '0')}
            </span>
          </div>

          {images.length > 1 && (
            <div className="store-thumbnails">
              {images.map((img, i) => (
                <button
                  key={img}
                  className={index === i ? 'active' : ''}
                  onClick={() => setIndex(i)}
                  aria-label={`View image ${i + 1}`}
                >
                  <img src={imageUrl(img)} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="store-detail-info">
          <span className="store-eyebrow">
            {product.category || 'THE COLLECTION'}
          </span>

          <h1>{product.name}</h1>

          <Price product={product} currency={config.currency} />

          <div className={product.inStock ? 'store-stock' : 'store-stock out'}>
            <span />
            {product.inStock ? 'Available now' : 'Currently sold out'}
          </div>

          <div className="store-detail-divider" />

          <h3>Product description</h3>
          <p className="store-description">
            {product.description || 'Discover the details of this product.'}
          </p>

          <div className="store-detail-divider" />

          {config.whatsapp && product.inStock ? (
            <a
              className="store-order-btn"
              target="_blank"
              rel="noreferrer"
              href={whatsappLink(product, config)}
            >
              <span>Buy on WhatsApp</span>
              <span>↗</span>
            </a>
          ) : (
            <button className="store-order-btn disabled" disabled>
              {product.inStock ? 'Contact unavailable' : 'Currently unavailable'}
            </button>
          )}

          <p className="store-order-note">
            ✦ Contact us directly for ordering and availability.
            {config.whatsapp && ` WhatsApp: +${whatsappNumber(config.whatsapp)}`}
          </p>
        </div>
      </article>
    </section>
  );
}