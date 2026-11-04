// routes/admin.js
// Protected admin area: add/edit/delete products, view orders, update order status.
// Only users with is_admin = 1 may enter (see middleware requireAdmin).

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { requireAdmin } = require('../middleware/auth');

// All admin routes require an admin session.
router.use(requireAdmin);

// Admin dashboard
router.get('/', (req, res) => {
  const db = req.app.locals.db;
  const productCount = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
  const orderCount = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const recentOrders = db.prepare(`
    SELECT o.*, u.name AS user_name
    FROM orders o JOIN users u ON u.id = o.user_id
    ORDER BY o.created_at DESC LIMIT 5
  `).all();
  res.render('admin/dashboard', { productCount, orderCount, userCount, recentOrders, title: 'Admin Dashboard' });
});

// Products management
router.get('/products', (req, res) => {
  const db = req.app.locals.db;
  const products = db.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
  res.render('admin/products', { products, title: 'Manage Products' });
});

// Add product form
router.get('/products/add', (req, res) => {
  res.render('admin/product-form', { product: null, title: 'Add Product' });
});

// Add product handler
router.post(
  '/products/add',
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body('description').trim().notEmpty().withMessage('Description is required.'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number.'),
    body('category').trim().notEmpty().withMessage('Category is required.'),
    body('stock').isInt({ min: 0 }).withMessage('Stock must be a whole number.'),
    body('image').trim().notEmpty().withMessage('Image URL is required.'),
  ],
  (req, res) => {
    const db = req.app.locals.db;
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      errors.array().forEach((e) => req.flash('error', e.msg));
      return res.render('admin/product-form', { product: req.body, title: 'Add Product' });
    }
    const { name, description, price, image, category, stock } = req.body;
    db.prepare('INSERT INTO products (name, description, price, image, category, stock) VALUES (?, ?, ?, ?, ?, ?)')
      .run(name, description, parseFloat(price), image, category, parseInt(stock, 10));
    req.flash('success', 'Product added.');
    res.redirect('/admin/products');
  }
);

// Edit product form
router.get('/products/edit/:id', (req, res) => {
  const db = req.app.locals.db;
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    req.flash('error', 'Product not found.');
    return res.redirect('/admin/products');
  }
  res.render('admin/product-form', { product, title: 'Edit Product' });
});

// Edit product handler
router.post(
  '/products/edit/:id',
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body('description').trim().notEmpty().withMessage('Description is required.'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number.'),
    body('category').trim().notEmpty().withMessage('Category is required.'),
    body('stock').isInt({ min: 0 }).withMessage('Stock must be a whole number.'),
    body('image').trim().notEmpty().withMessage('Image URL is required.'),
  ],
  (req, res) => {
    const db = req.app.locals.db;
    const id = parseInt(req.params.id, 10);
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      errors.array().forEach((e) => req.flash('error', e.msg));
      return res.render('admin/product-form', { product: { ...req.body, id }, title: 'Edit Product' });
    }
    const { name, description, price, image, category, stock } = req.body;
    db.prepare('UPDATE products SET name=?, description=?, price=?, image=?, category=?, stock=? WHERE id=?')
      .run(name, description, parseFloat(price), image, category, parseInt(stock, 10), id);
    req.flash('success', 'Product updated.');
    res.redirect('/admin/products');
  }
);

// Delete product
router.post('/products/delete/:id', (req, res) => {
  const db = req.app.locals.db;
  db.prepare('DELETE FROM products WHERE id = ?').run(parseInt(req.params.id, 10));
  req.flash('success', 'Product deleted.');
  res.redirect('/admin/products');
});

// View all orders
router.get('/orders', (req, res) => {
  const db = req.app.locals.db;
  const orders = db.prepare(`
    SELECT o.*, u.name AS user_name, u.email AS user_email
    FROM orders o JOIN users u ON u.id = o.user_id
    ORDER BY o.created_at DESC
  `).all();
  res.render('admin/orders', { orders, title: 'All Orders' });
});

// View order details (admin)
router.get('/orders/:id', (req, res) => {
  const db = req.app.locals.db;
  const order = db.prepare(`
    SELECT o.*, u.name AS user_name, u.email AS user_email
    FROM orders o JOIN users u ON u.id = o.user_id
    WHERE o.id = ?
  `).get(req.params.id);
  if (!order) {
    req.flash('error', 'Order not found.');
    return res.redirect('/admin/orders');
  }
  const items = db.prepare(`
    SELECT oi.*, p.name AS product_name
    FROM order_items oi JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = ?
  `).all(order.id);
  res.render('admin/order-details', { order, items, title: `Order ${order.order_number}` });
});

// Update order status
router.post('/orders/:id/status', (req, res) => {
  const db = req.app.locals.db;
  const allowed = ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  const status = req.body.status;
  if (!allowed.includes(status)) {
    req.flash('error', 'Invalid status.');
    return res.redirect('/admin/orders');
  }
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, parseInt(req.params.id, 10));
  req.flash('success', `Order status updated to ${status}.`);
  res.redirect('/admin/orders/' + req.params.id);
});

module.exports = router;
