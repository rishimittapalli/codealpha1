// routes/checkout.js
// Simulated checkout: validate cart on the server, re-price from DB, place order in a transaction.

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { requireLogin } = require('../middleware/auth');

function generateOrderNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `ORD-${stamp}-${rand}`;
}

// Checkout review page (requires login)
router.get('/', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  const cart = req.session.cart || [];

  if (cart.length === 0) {
    req.flash('error', 'Your cart is empty.');
    return res.redirect('/cart');
  }

  let total = 0;
  const items = cart.map((c) => {
    const p = db.prepare('SELECT * FROM products WHERE id = ?').get(c.productId);
    if (!p) return null;
    const qty = c.quantity;
    const lineTotal = p.price * qty;
    total += lineTotal;
    return { product: p, quantity: qty, lineTotal };
  }).filter(Boolean);

  if (items.length === 0) {
    req.flash('error', 'Your cart is empty.');
    return res.redirect('/cart');
  }

  res.render('checkout/review', { items, total, csrfToken: req.csrfToken(), title: 'Checkout' });
});

// Place order
router.post('/place', requireLogin, (req, res) => {
  const db = req.app.locals.db;
  const cart = req.session.cart || [];

  if (cart.length === 0) {
    req.flash('error', 'Your cart is empty.');
    return res.redirect('/cart');
  }

  // 1. Re-fetch prices and stock from the DB inside a transaction.
  // 2. Re-calculate the total on the server (never trust the browser).
  // 3. Reduce stock only on success.
  // 4. Clear the cart only after the order is saved.
  const placeOrder = db.transaction(() => {
    let total = 0;
    const validated = [];

    for (const c of cart) {
      const p = db.prepare('SELECT * FROM products WHERE id = ?').get(c.productId);
      if (!p) throw new Error('One of your products no longer exists.');
      if (p.stock < c.quantity) throw new Error(`Not enough stock for "${p.name}". Only ${p.stock} left.`);
      const lineTotal = p.price * c.quantity;
      total += lineTotal;
      validated.push({ product: p, quantity: c.quantity, unitPrice: p.price, lineTotal });
    }

    const orderNumber = generateOrderNumber();
    const orderInfo = db.prepare(`
      INSERT INTO orders (order_number, user_id, total, status)
      VALUES (?, ?, ?, 'Confirmed')
    `).run(orderNumber, req.session.userId, total);
    const orderId = orderInfo.lastInsertRowid;

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, quantity, unit_price)
      VALUES (?, ?, ?, ?)
    `);
    const reduceStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

    for (const v of validated) {
      insertItem.run(orderId, v.product.id, v.quantity, v.unitPrice);
      reduceStock.run(v.quantity, v.product.id);
    }
    return { orderId, orderNumber, total };
  });

  try {
    const result = placeOrder();
    req.session.cart = [];
    res.redirect(`/orders/confirmation/${result.orderId}`);
  } catch (err) {
    req.flash('error', err.message || 'Could not place your order. Please try again.');
    res.redirect('/checkout');
  }
});

module.exports = router;
