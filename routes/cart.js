// routes/cart.js
// In-session cart: view, add, update, remove items.

const express = require('express');
const router = express.Router();

function getCart(req) {
  if (!req.session.cart) req.session.cart = [];
  return req.session.cart;
}

// View cart
router.get('/', (req, res) => {
  const db = req.app.locals.db;
  const cart = getCart(req);

  // Enrich cart items with current product info from the DB.
  let total = 0;
  const items = cart
    .map((c) => {
      const p = db.prepare('SELECT * FROM products WHERE id = ?').get(c.productId);
      if (!p) return null;
      const qty = c.quantity;
      const lineTotal = p.price * qty;
      total += lineTotal;
      return { product: p, quantity: qty, lineTotal };
    })
    .filter(Boolean);

  res.render('cart/view', { items, total, title: 'Shopping Cart' });
});

// Add to cart (supports both form POST and JSON)
router.post('/add', (req, res) => {
  const db = req.app.locals.db;
  const productId = parseInt(req.body.productId, 10);
  let quantity = parseInt(req.body.quantity, 10);

  if (!productId || !quantity || quantity < 1) {
    req.flash('error', 'Invalid product or quantity.');
    return res.redirect('/products');
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!product) {
    req.flash('error', 'Product not found.');
    return res.redirect('/products');
  }

  const cart = getCart(req);
  const existing = cart.find((c) => c.productId === productId);
  const currentInCart = existing ? existing.quantity : 0;
  const requested = currentInCart + quantity;

  if (requested > product.stock) {
    req.flash('error', `Only ${product.stock} item(s) of "${product.name}" are available.`);
    return res.redirect('/product/' + productId);
  }

  if (existing) {
    existing.quantity = requested;
  } else {
    cart.push({ productId, quantity });
  }
  req.session.cart = cart;
  req.flash('success', `${product.name} added to your cart.`);
  res.redirect('/cart');
});

// Update quantities
router.post('/update', (req, res) => {
  const db = req.app.locals.db;
  const updates = req.body.items; // [{ productId, quantity }]
  const cart = getCart(req);

  if (!Array.isArray(updates)) {
    req.flash('error', 'Invalid cart update.');
    return res.redirect('/cart');
  }

  for (const u of updates) {
    const productId = parseInt(u.productId, 10);
    let quantity = parseInt(u.quantity, 10);
    if (!productId || isNaN(quantity)) continue;

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    if (!product) continue;

    if (quantity < 1) {
      // remove if zero/negative
      const idx = cart.findIndex((c) => c.productId === productId);
      if (idx > -1) cart.splice(idx, 1);
      continue;
    }
    if (quantity > product.stock) quantity = product.stock;

    const existing = cart.find((c) => c.productId === productId);
    if (existing) existing.quantity = quantity;
  }
  req.session.cart = cart;
  req.flash('success', 'Cart updated.');
  res.redirect('/cart');
});

// Remove a single item
router.post('/remove', (req, res) => {
  const productId = parseInt(req.body.productId, 10);
  const cart = getCart(req);
  const idx = cart.findIndex((c) => c.productId === productId);
  if (idx > -1) cart.splice(idx, 1);
  req.session.cart = cart;
  req.flash('success', 'Item removed from cart.');
  res.redirect('/cart');
});

module.exports = router;
