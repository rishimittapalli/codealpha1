// routes/orders.js
// Logged-in users view their own orders + confirmation page. Ownership enforced.

const express = require('express');
const router = express.Router();
const { requireLogin } = require('../middleware/auth');

// My Orders list
router.get('/', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  // Only this user's orders (ownership enforced on the server).
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.session.userId);
  res.render('orders/list', { orders, title: 'My Orders' });
});

// Order confirmation page
router.get('/confirmation/:id', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  const orderId = parseInt(req.params.id, 10);
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.session.userId);
  if (!order) {
    req.flash('error', 'Order not found.');
    return res.redirect('/orders');
  }
  const items = db.prepare(`
    SELECT oi.*, p.name AS product_name, p.image AS product_image
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = ?
  `).all(orderId);

  res.render('orders/confirmation', { order, items, title: 'Order Confirmation' });
});

// Order details
router.get('/:id', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  const orderId = parseInt(req.params.id, 10);
  // Ownership enforced — user_id must match the logged-in user.
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.session.userId);
  if (!order) {
    req.flash('error', 'Order not found.');
    return res.redirect('/orders');
  }
  const items = db.prepare(`
    SELECT oi.*, p.name AS product_name, p.image AS product_image
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = ?
  `).all(orderId);

  res.render('orders/details', { order, items, title: `Order ${order.order_number}` });
});

module.exports = router;
