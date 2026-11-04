// routes/shop.js
// Public storefront: home, products, product details, search, category filter.

const express = require('express');
const router = express.Router();

// Home page: featured products + categories
router.get('/', (req, res) => {
  const db = req.app.locals.db;
  const products = db.prepare('SELECT * FROM products ORDER BY created_at DESC LIMIT 8').all();
  const categories = db.prepare('SELECT DISTINCT category FROM products ORDER BY category').all().map((r) => r.category);
  res.render('shop/home', { products, categories, title: 'Home' });
});

// All products with optional search + category filter
router.get('/products', (req, res) => {
  const db = req.app.locals.db;
  const { q, category } = req.query;

  let sql = 'SELECT * FROM products WHERE 1=1';
  const params = [];

  if (q && q.trim()) {
    sql += ' AND (name LIKE ? OR description LIKE ?)';
    params.push(`%${q.trim()}%`, `%${q.trim()}%`);
  }
  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }
  sql += ' ORDER BY created_at DESC';

  const products = db.prepare(sql).all(...params);
  const categories = db.prepare('SELECT DISTINCT category FROM products ORDER BY category').all().map((r) => r.category);

  res.render('shop/products', { products, categories, selectedCategory: category || 'All', searchQuery: q || '', title: 'Products' });
});

// Product details
router.get('/product/:id', (req, res) => {
  const db = req.app.locals.db;
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    req.flash('error', 'Product not found.');
    return res.redirect('/products');
  }
  res.render('shop/product-details', { product, title: product.name });
});

module.exports = router;
