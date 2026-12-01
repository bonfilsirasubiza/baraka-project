const express = require('express');
const { asyncHandler } = require('../lib/http');
const { query } = require('../lib/db');

const router = express.Router();

router.get('/bootstrap', asyncHandler(async (req, res) => {
  const [products, services, settings] = await Promise.all([
    query('SELECT id, name, category_index, art_key, description, image_url, price FROM products ORDER BY category_index, id'),
    query('SELECT id, title, subtitle, description FROM services ORDER BY id'),
    query('SELECT phone, email, hours, maps_query, card_images FROM site_settings WHERE id = 1')
  ]);
  const row = settings.rows[0] || {};
  res.json({
    products: products.rows,
    services: services.rows,
    settings: {
      phone: row.phone || '',
      email: row.email || '',
      hours: row.hours || '',
      maps_query: row.maps_query || 'Mukuru, Rango, Huye District, Rwanda',
      card_images: Array.isArray(row.card_images) ? row.card_images : ['', '', '']
    }
  });
}));

module.exports = router;
