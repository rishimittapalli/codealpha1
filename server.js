// server.js
// Entry point: initializes the database, configures Express + middleware + routes, starts listening.

const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const csrf = require('csurf');
const path = require('path');
require('dotenv').config();

const { initDb } = require('./database');

async function start() {
  // Initialize the database on startup.
  const db = await initDb();

const app = express();
app.locals.db = db;

// View engine (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Body parsing
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Sessions (secure settings)
app.use(
  session({
    name: 'sid',
    secret: process.env.SESSION_SECRET || 'fallback-dev-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false, // set true behind HTTPS in production
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 8, // 8 hours
    },
  })
);

// Flash messages
app.use(flash());

// CSRF protection
const csrfProtection = csrf({ cookie: false });
app.use(csrfProtection);

// Attach locals (user, cart count, csrf token) to every view.
const { attachLocals } = require('./middleware/auth');
app.use(attachLocals);

// Expose flash messages to views
app.use((req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  next();
});

// Routes
app.use('/', require('./routes/shop'));
app.use('/cart', require('./routes/cart'));
app.use('/', require('./routes/auth'));       // /login, /register, /logout
app.use('/checkout', require('./routes/checkout'));
app.use('/orders', require('./routes/orders'));
app.use('/admin', require('./routes/admin'));

// 404
app.use((req, res) => {
  res.status(404).render('errors/404', { title: 'Page Not Found' });
});

// Error handler
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    req.flash('error', 'Your session expired. Please try again.');
    return res.redirect('/');
  }
  console.error(err);
  res.status(500).render('errors/500', { title: 'Server Error' });
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`\n  MarketSquare running at: http://${HOST}:${PORT}`);
  console.log(`  Admin login: ${process.env.ADMIN_EMAIL || 'admin@store.com'} / ${process.env.ADMIN_PASSWORD || 'admin123'}\n`);
});
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
