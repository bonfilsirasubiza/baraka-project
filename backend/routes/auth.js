const express = require('express');
const { z } = require('zod');
const { query } = require('../lib/db');
const { AppError, asyncHandler, validate } = require('../lib/http');
const { hashPassword, checkPassword, publicUser, issueCookie, clearCookie } = require('../lib/auth');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short.').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email.'),
  password: z.string().min(6, 'Use at least 6 characters.').max(120),
  phone: z.string().trim().max(30).optional().default('')
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email.'),
  password: z.string().min(1)
});

router.post('/register', validate(registerSchema), asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rowCount) throw new AppError(409, 'That email is already registered.');
  const { rows } = await query(
    'INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, phone, role, created_at',
    [name, email, phone, await hashPassword(password), 'customer']
  );
  issueCookie(res, rows[0]);
  res.status(201).json({ user: publicUser(rows[0]) });
}));

router.post('/login', validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await query(
    'SELECT id, name, email, phone, role, password_hash, created_at FROM users WHERE email = $1',
    [email]
  );
  const user = rows[0];
  if (!user || !(await checkPassword(password, user.password_hash))) {
    throw new AppError(401, 'Email or password is incorrect.');
  }
  issueCookie(res, user);
  res.json({ user: publicUser(user) });
}));

router.post('/logout', (req, res) => {
  clearCookie(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

module.exports = router;
