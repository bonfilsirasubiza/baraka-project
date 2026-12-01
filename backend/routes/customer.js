const express = require('express');
const { z } = require('zod');
const { query } = require('../lib/db');
const { AppError, asyncHandler, validate } = require('../lib/http');
const { requireAuth, hashPassword, checkPassword } = require('../lib/auth');

const router = express.Router();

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

const mapSaved = (row) => ({
  id: row.id,
  user_id: row.user_id,
  product_id: row.product_id,
  created_at: row.created_at
});

router.get('/me/data', requireAuth, asyncHandler(async (req, res) => {
  const [enquiries, saved] = await Promise.all([
    query('SELECT * FROM enquiries WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]),
    query('SELECT * FROM saved_items WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id])
  ]);
  res.json({
    enquiries: enquiries.rows.map(mapEnquiry),
    saved: saved.rows.map(mapSaved)
  });
}));

router.post('/enquiries', validate(z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().default(''),
  email: z.string().trim().toLowerCase().max(120).optional().default(''),
  topic: z.string().trim().min(1).max(120),
  msg: z.string().trim().min(10).max(5000)
})), asyncHandler(async (req, res) => {
  const v = req.body;
  if (!v.phone && !v.email) throw new AppError(400, 'Add a phone number or an email.');
  const { rows } = await query(
    'INSERT INTO enquiries (user_id, name, phone, email, topic, message) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [req.user ? req.user.id : null, v.name, v.phone, v.email, v.topic, v.msg]
  );
  res.status(201).json({ enquiry: mapEnquiry(rows[0]) });
}));

router.delete('/enquiries/:id', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await query(
    'DELETE FROM enquiries WHERE id = $1 AND ($2 = $3 OR user_id = $4) RETURNING id',
    [req.params.id, req.user.role, 'admin', req.user.id]
  );
  if (!rows.length) throw new AppError(404, 'Enquiry not found.');
  res.json({ ok: true });
}));

router.post('/saved', requireAuth, validate(z.object({
  productId: z.string().trim().min(1)
})), asyncHandler(async (req, res) => {
  const product = await query('SELECT id FROM products WHERE id = $1', [req.body.productId]);
  if (!product.rowCount) throw new AppError(404, 'Product not found.');
  const { rows } = await query(
    'INSERT INTO saved_items (user_id, product_id) VALUES ($1, $2) ON CONFLICT (user_id, product_id) DO UPDATE SET created_at = saved_items.created_at RETURNING *',
    [req.user.id, req.body.productId]
  );
  res.status(201).json({ saved: mapSaved(rows[0]) });
}));

router.delete('/saved/:id', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await query(
    'DELETE FROM saved_items WHERE id = $1 AND user_id = $2 RETURNING id',
    [req.params.id, req.user.id]
  );
  if (!rows.length) throw new AppError(404, 'Saved item not found.');
  res.json({ ok: true });
}));

router.patch('/me', requireAuth, validate(z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().default('')
})), asyncHandler(async (req, res) => {
  const { rows } = await query(
    'UPDATE users SET name = $1, phone = $2 WHERE id = $3 RETURNING id, name, email, phone, role, created_at',
    [req.body.name, req.body.phone, req.user.id]
  );
  res.json({ user: rows[0] });
}));

router.post('/me/password', requireAuth, validate(z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(120)
})), asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!await checkPassword(req.body.currentPassword, rows[0].password_hash)) {
    throw new AppError(400, 'Current password is incorrect.');
  }
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [
    await hashPassword(req.body.newPassword),
    req.user.id
  ]);
  res.json({ ok: true });
}));

module.exports = router;
