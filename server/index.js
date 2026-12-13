const path = require('path');
const crypto = require('crypto');

// Load .env for local development (on Render you set these in the dashboard).
require('dotenv').config({
  path: path.resolve(__dirname, '../.env')
});
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { Product, Image } = require('./models');

const {
  MONGODB_URI, ADMIN_PASSWORD, JWT_SECRET,
  STORE_NAME = 'My Store', WHATSAPP_NUMBER = '', CURRENCY = 'INR', PORT = 5000,
} = process.env;

for (const key of ['MONGODB_URI', 'ADMIN_PASSWORD', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy
app.use(express.json({ limit: '100kb' }));

// Passes errors from async routes to the error handler.
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

/* ---------- Admin login ---------- */
const attempts = new Map(); // ip -> { count, until }
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();

app.post('/api/login', (req, res) => {
  const now = Date.now();
  let a = attempts.get(req.ip);
  if (!a || a.until < now) a = { count: 0, until: now + 15 * 60 * 1000 };
  if (a.count >= 10) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });

  if (!crypto.timingSafeEqual(sha(req.body?.password || ''), sha(ADMIN_PASSWORD))) {
    a.count += 1;
    attempts.set(req.ip, a);
    return res.status(401).json({ error: 'Wrong password' });
  }
  attempts.delete(req.ip);
  res.json({ token: jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' }) });
});

function requireAdmin(req, res, next) {
  try {
    jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Please log in again' });
  }
}

/* ---------- Public API ---------- */
app.get('/api/config', (req, res) => {
  res.json({ storeName: STORE_NAME, whatsapp: WHATSAPP_NUMBER.replace(/\D/g, ''), currency: CURRENCY });
});

app.get('/api/products', wrap(async (req, res) => {
  res.json(await Product.find({ visible: true }).sort({ createdAt: -1 }).lean());
}));

app.get('/api/images/:id', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(404);
  const image = await Image.findById(req.params.id);
  if (!image) return res.sendStatus(404);
  res.set({
    'Content-Type': image.type,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(image.data);
}));

/* ---------- Admin API ---------- */
const admin = express.Router();
admin.use(requireAdmin);

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

admin.post('/images', express.raw({ type: IMAGE_TYPES, limit: '2mb' }), wrap(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) {
    return res.status(400).json({ error: 'Send a JPG, PNG or WebP image' });
  }
  const image = await Image.create({ data: req.body, type: req.headers['content-type'] });
  res.status(201).json({ id: String(image._id) });
}));

// Keep only the fields an admin is allowed to set.
function readProduct(body = {}) {
  const images = Array.isArray(body.images)
    ? body.images.filter((id) => mongoose.isValidObjectId(id)).slice(0, 5)
    : [];
  return {
    name: String(body.name || '').trim(),
    price: body.price === '' || body.price == null ? undefined : Number(body.price),
    mrp: body.mrp === '' || body.mrp == null ? null : Number(body.mrp),
    category: String(body.category || '').trim(),
    description: String(body.description || '').trim(),
    images,
    inStock: body.inStock !== false,
    visible: body.visible !== false,
  };
}

admin.get('/products', wrap(async (req, res) => {
  res.json(await Product.find().sort({ createdAt: -1 }).lean());
}));

admin.post('/products', wrap(async (req, res) => {
  res.status(201).json(await Product.create(readProduct(req.body)));
}));

admin.put('/products/:id', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(404);
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const before = [...product.images];
  product.set(readProduct(req.body));
  await product.save();

  const removed = before.filter((id) => !product.images.includes(id));
  if (removed.length) await Image.deleteMany({ _id: { $in: removed } });
  res.json(product);
}));

admin.delete('/products/:id', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(404);
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  await Image.deleteMany({ _id: { $in: product.images } });
  res.json({ ok: true });
}));

app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* ---------- React app ---------- */
const dist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'File is too large' });
  console.error(err);
  res.status(err.status || 500).json({ error: 'Something went wrong' });
});

mongoose.connect(process.env.MONGODB_URI, {
  family: 4,
  serverSelectionTimeoutMS: 15000,
})
  .then(() => app.listen(PORT, () => console.log(`Store running on http://localhost:${PORT}`)))

.catch((err) => {
  console.error('MongoDB connection failed:', err);
});
// git remote add origin https://github.com/himangshuJain/my-store.git

// git add .
// git commit -m "describe your change"
// git push