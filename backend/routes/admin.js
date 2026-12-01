const express = require('express');
const { z } = require('zod');
const { query, pool } = require('../lib/db');
const { AppError, asyncHandler, validate } = require('../lib/http');
const { requireAuth, requireAdmin, publicUser, hashPassword } = require('../lib/auth');

const router = express.Router();
router.use(requireAuth, requireAdmin);

const mapEnquiry = (row) => ({
  id: row.id,
  user_id: row.user_id,
  name: row.name,
  phone: row.phone,
  email: row.email,
  topic: row.topic,
  message: row.message,
  status: row.status,
  created_at: row.created_at
});

const mapProduct = (row) => ({
  id: row.id,
  name: row.name,
  category_index: row.category_index,
  art_key: row.art_key,
  description: row.description,
  image_url: row.image_url || '',
  price: Number(row.price || 0)
});

const productSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short.').max(120),
  categoryIndex: z.coerce.number().int().min(5).max(11),
  artKey: z.string().trim().min(1).max(40),
  description: z.string().trim().min(1).max(1000),
  imageUrl: z.string().trim().max(2000).optional().default(''),
  price: z.coerce.number().int().min(0).max(100000000).optional().default(0)
});

router.get('/overview', asyncHandler(async (req, res) => {
  const [users, customers, enquiries, newEnquiries, products, saved] = await Promise.all([
    query('SELECT count(*)::int AS n FROM users'),
    query("SELECT count(*)::int AS n FROM users WHERE role = 'customer'"),
    query('SELECT count(*)::int AS n FROM enquiries'),
    query("SELECT count(*)::int AS n FROM enquiries WHERE status = 'new'"),
    query('SELECT count(*)::int AS n FROM products'),
    query('SELECT count(*)::int AS n FROM saved_items')
  ]);
  res.json({
    users: users.rows[0].n,
    customers: customers.rows[0].n,
    enquiries: enquiries.rows[0].n,
    newEnquiries: newEnquiries.rows[0].n,
    products: products.rows[0].n,
    saved: saved.rows[0].n
  });
}));

router.get('/users', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT id, name, email, phone, role, created_at FROM users ORDER BY created_at DESC');
  res.json({ users: rows.map(publicUser) });
}));

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).optional().default(''),
  password: z.string().min(6).max(200),
  role: z.enum(['customer', 'admin']).optional().default('customer')
});

router.post('/users', validate(createUserSchema), asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const exists = await query('SELECT id FROM users WHERE lower(email) = $1', [email]);
  if (exists.rowCount) throw new AppError(409, 'That email is already registered.');
  const { rows } = await query(
    'INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, phone, role, created_at',
    [req.body.name, email, req.body.phone, await hashPassword(req.body.password), req.body.role]
  );
  res.status(201).json({ user: publicUser(rows[0]) });
}));

router.patch('/users/:id', validate(z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180).optional(),
  phone: z.string().trim().max(40).optional().default(''),
  password: z.string().min(6).max(200).optional(),
  role: z.enum(['customer', 'admin'])
})), asyncHandler(async (req, res) => {
  const target = await query('SELECT id, email, role FROM users WHERE id = $1', [req.params.id]);
  if (!target.rowCount) throw new AppError(404, 'User not found.');
  if (target.rows[0].role === 'admin' && req.body.role === 'customer') {
    const admins = await query("SELECT count(*)::int AS n FROM users WHERE role = 'admin'");
    if (admins.rows[0].n <= 1) throw new AppError(400, 'Keep at least one admin.');
  }
  const email = req.body.email ? req.body.email.toLowerCase() : target.rows[0].email;
  const duplicate = await query('SELECT id FROM users WHERE lower(email) = $1 AND id <> $2', [email, req.params.id]);
  if (duplicate.rowCount) throw new AppError(409, 'That email is already registered.');
  const changePassword = Boolean(req.body.password);
  const { rows } = await query(
    `UPDATE users SET name = $1, email = $2, phone = $3, role = $4${changePassword ? ', password_hash = $5' : ''} WHERE id = $${changePassword ? 6 : 5} RETURNING id, name, email, phone, role, created_at`,
    changePassword
      ? [req.body.name, email, req.body.phone, req.body.role, await hashPassword(req.body.password), req.params.id]
      : [req.body.name, email, req.body.phone, req.body.role, req.params.id]
  );
  res.json({ user: publicUser(rows[0]) });
}));

router.patch('/users/:id/role', validate(z.object({
  role: z.enum(['customer', 'admin'])
})), asyncHandler(async (req, res) => {
  const target = await query('SELECT id, role FROM users WHERE id = $1', [req.params.id]);
  if (!target.rowCount) throw new AppError(404, 'User not found.');
  if (target.rows[0].role === 'admin' && req.body.role === 'customer') {
    const admins = await query("SELECT count(*)::int AS n FROM users WHERE role = 'admin'");
    if (admins.rows[0].n <= 1) throw new AppError(400, 'Keep at least one admin.');
  }
  const { rows } = await query(
    'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, phone, role, created_at',
    [req.body.role, req.params.id]
  );
  res.json({ user: publicUser(rows[0]) });
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  const target = await query('SELECT id, role, email FROM users WHERE id = $1', [req.params.id]);
  if (!target.rowCount) throw new AppError(404, 'User not found.');
  if (target.rows[0].role === 'admin') {
    const admins = await query("SELECT count(*)::int AS n FROM users WHERE role = 'admin'");
    const seedEmail = (process.env.ADMIN_EMAIL || 'admin@baraka.shop').toLowerCase();
    if (admins.rows[0].n <= 1 || target.rows[0].email === seedEmail) {
      throw new AppError(400, 'The seeded admin cannot be removed.');
    }
  }
  await query('DELETE FROM users WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
}));

router.get('/enquiries', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM enquiries ORDER BY created_at DESC');
  res.json({ enquiries: rows.map(mapEnquiry) });
}));

router.post('/enquiries', validate(z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().default(''),
  email: z.union([z.literal(''), z.string().trim().email().max(180)]).optional().default(''),
  topic: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(4000),
  status: z.enum(['new', 'contacted', 'done']).optional().default('new')
})), asyncHandler(async (req, res) => {
  const v = req.body;
  const { rows } = await query(
    'INSERT INTO enquiries (user_id, name, phone, email, topic, message, status) VALUES (NULL, $1, $2, $3, $4, $5, $6) RETURNING *',
    [v.name, v.phone, v.email, v.topic, v.message, v.status]
  );
  res.status(201).json({ enquiry: mapEnquiry(rows[0]) });
}));

router.patch('/enquiries/:id', validate(z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().default(''),
  email: z.union([z.literal(''), z.string().trim().email().max(180)]).optional().default(''),
  topic: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(4000),
  status: z.enum(['new', 'contacted', 'done'])
})), asyncHandler(async (req, res) => {
  const v = req.body;
  const { rows } = await query(
    'UPDATE enquiries SET name = $1, phone = $2, email = $3, topic = $4, message = $5, status = $6 WHERE id = $7 RETURNING *',
    [v.name, v.phone, v.email, v.topic, v.message, v.status, req.params.id]
  );
  if (!rows.length) throw new AppError(404, 'Enquiry not found.');
  res.json({ enquiry: mapEnquiry(rows[0]) });
}));

router.patch('/enquiries/:id/status', validate(z.object({
  status: z.enum(['new', 'contacted', 'done'])
})), asyncHandler(async (req, res) => {
  const { rows } = await query(
    'UPDATE enquiries SET status = $1 WHERE id = $2 RETURNING *',
    [req.body.status, req.params.id]
  );
  if (!rows.length) throw new AppError(404, 'Enquiry not found.');
  res.json({ enquiry: mapEnquiry(rows[0]) });
}));

router.delete('/enquiries/:id', asyncHandler(async (req, res) => {
  const { rows } = await query('DELETE FROM enquiries WHERE id = $1 RETURNING id', [req.params.id]);
  if (!rows.length) throw new AppError(404, 'Enquiry not found.');
  res.json({ ok: true });
}));

router.get('/products', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM products ORDER BY category_index, id');
  res.json({ products: rows.map(mapProduct) });
}));

router.post('/products', validate(productSchema), asyncHandler(async (req, res) => {
  const v = req.body;
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const { rows } = await query(
    'INSERT INTO products (id, name, category_index, art_key, description, image_url, price) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
    [id, v.name, v.categoryIndex, v.artKey, v.description, v.imageUrl, v.price]
  );
  res.status(201).json({ product: mapProduct(rows[0]) });
}));

router.patch('/products/:id', validate(productSchema), asyncHandler(async (req, res) => {
  const v = req.body;
  const { rows } = await query(
    'UPDATE products SET name = $1, category_index = $2, art_key = $3, description = $4, image_url = $5, price = $6 WHERE id = $7 RETURNING *',
    [v.name, v.categoryIndex, v.artKey, v.description, v.imageUrl, v.price, req.params.id]
  );
  if (!rows.length) throw new AppError(404, 'Product not found.');
  res.json({ product: mapProduct(rows[0]) });
}));

router.delete('/products/:id', asyncHandler(async (req, res) => {
  const { rows } = await query('DELETE FROM products WHERE id = $1 RETURNING id', [req.params.id]);
  if (!rows.length) throw new AppError(404, 'Product not found.');
  res.json({ ok: true });
}));

router.get('/services', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT id, title, subtitle, description FROM services ORDER BY id');
  res.json({ services: rows });
}));

router.patch('/services', validate(z.object({
  services: z.array(z.object({
    id: z.number().int().min(1).max(5),
    title: z.string().trim().min(1).max(120),
    subtitle: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(500)
  })).length(5)
})), asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const service of req.body.services) {
      await client.query(
        'UPDATE services SET title = $1, subtitle = $2, description = $3 WHERE id = $4',
        [service.title, service.subtitle, service.description, service.id]
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  const { rows } = await query('SELECT id, title, subtitle, description FROM services ORDER BY id');
  res.json({ services: rows });
}));

router.get('/settings', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT phone, email, hours, maps_query, card_images FROM site_settings WHERE id = 1');
  const row = rows[0] || {};
  res.json({
    settings: {
      phone: row.phone || '',
      email: row.email || '',
      hours: row.hours || '',
      maps_query: row.maps_query || 'Mukuru, Rango, Huye District, Rwanda',
      card_images: Array.isArray(row.card_images) ? row.card_images : ['', '', '']
    }
  });
}));

router.patch('/settings', validate(z.object({
  phone: z.string().trim().max(40).optional().default(''),
  email: z.string().trim().max(120).optional().default(''),
  hours: z.string().trim().max(120).optional().default(''),
  mapsQuery: z.string().trim().max(200).optional().default('Mukuru, Rango, Huye District, Rwanda'),
  cardImages: z.array(z.string().trim().max(2000)).length(3).optional().default(['', '', ''])
})), asyncHandler(async (req, res) => {
  const v = req.body;
  await query(
    'UPDATE site_settings SET phone = $1, email = $2, hours = $3, maps_query = $4, card_images = $5 WHERE id = 1',
    [v.phone, v.email, v.hours, v.mapsQuery, JSON.stringify(v.cardImages)]
  );
  res.json({ ok: true });
}));

router.post('/demo', asyncHandler(async (req, res) => {
  const demo = [
    ['Demo Customer', 'demo1@baraka.shop', '0780000001'],
    ['Aline Uwimana', 'demo2@baraka.shop', '0780000002']
  ];
  const ids = [];
  for (const [name, email, phone] of demo) {
    await query(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING',
      [name, email, phone, await hashPassword('demo1234'), 'customer']
    );
    const row = await query('SELECT id FROM users WHERE email = $1', [email]);
    ids.push(row.rows[0].id);
  }
  const first = await query("SELECT id FROM enquiries WHERE email = 'demo1@baraka.shop'");
  if (!first.rowCount) {
    await query(
      'INSERT INTO enquiries (user_id, name, phone, email, topic, message, status) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [ids[0], 'Demo Customer', '0780000001', 'demo1@baraka.shop', 'Irembo Services', 'Hello, I need help applying for a document on Irembo.', 'new']
    );
    await query(
      'INSERT INTO enquiries (user_id, name, phone, email, topic, message, status) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [ids[1], 'Aline Uwimana', '0780000002', 'demo2@baraka.shop', 'Power Banks', 'Do you have a power bank for a small phone?', 'contacted']
    );
  }
  await query(
    'INSERT INTO saved_items (user_id, product_id) VALUES ($1, $2) ON CONFLICT (user_id, product_id) DO NOTHING',
    [ids[0], 'p17']
  );
  res.json({ ok: true });
}));

module.exports = router;
