require('dotenv').config();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('./db');
const { AppError } = require('./http');

const COOKIE = 'baraka_token';
const SECRET = process.env.JWT_SECRET || 'dev-only-change-this-secret';
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const hashPassword = (password) => bcrypt.hash(password, 12);
const checkPassword = (password, hash) => bcrypt.compare(password, hash);
const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone || '',
  role: row.role,
  joined: row.created_at
});

function issueCookie(res, row) {
  const token = jwt.sign({ sub: row.id, role: row.role }, SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE,
    path: '/'
  });
}

function clearCookie(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

async function loadUser(req, res, next) {
  req.user = null;
  const token = req.cookies && req.cookies[COOKIE];
  if (!token) return next();
  try {
    const payload = jwt.verify(token, SECRET);
    const { rows } = await query(
      'SELECT id, name, email, phone, role, created_at FROM users WHERE id = $1',
      [payload.sub]
    );
    req.user = rows[0] || null;
  } catch (error) {
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return next(new AppError(401, 'Please log in.'));
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return next(new AppError(403, 'Admin access required.'));
  next();
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@baraka.shop').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rowCount) return;
  await query(
    'INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
    ['BARAKA Admin', email, '', await hashPassword(password), 'admin']
  );
  console.log('Admin account seeded:', email);
}

module.exports = {
  COOKIE,
  hashPassword,
  checkPassword,
  publicUser,
  issueCookie,
  clearCookie,
  loadUser,
  requireAuth,
  requireAdmin,
  seedAdmin
};
