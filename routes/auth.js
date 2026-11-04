// routes/auth.js
// Registration, login, logout. Passwords hashed with bcrypt, session-based auth.

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');

// Register form
router.get('/register', (req, res) => {
  if (req.session.userId) return res.redirect('/');
  res.render('auth/register', { title: 'Register' });
});

// Register handler
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 50 }).withMessage('Name is too long.'),
    body('email').trim().isEmail().withMessage('A valid email is required.').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long.'),
  ],
  (req, res) => {
    const db = req.app.locals.db;
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      errors.array().forEach((e) => req.flash('error', e.msg));
      return res.render('auth/register', { title: 'Register', input: req.body });
    }

    const { name, email, password } = req.body;

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      req.flash('error', 'An account with that email already exists.');
      return res.render('auth/register', { title: 'Register', input: req.body });
    }

    const hash = bcrypt.hashSync(password, 10);
    const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hash);
    req.session.userId = info.lastInsertRowid;
    req.session.userName = name;
    req.session.userEmail = email;
    req.session.isAdmin = 0;
    req.flash('success', `Welcome, ${name}! Your account has been created.`);
    res.redirect('/');
  }
);

// Login form
router.get('/login', (req, res) => {
  if (req.session.userId) return res.redirect('/');
  res.render('auth/login', { title: 'Login' });
});

// Login handler
router.post(
  '/login',
  [body('email').trim().isEmail().withMessage('A valid email is required.').normalizeEmail(),
   body('password').notEmpty().withMessage('Password is required.')],
  (req, res) => {
    const db = req.app.locals.db;
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      errors.array().forEach((e) => req.flash('error', e.msg));
      return res.render('auth/login', { title: 'Login', input: req.body });
    }

    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      req.flash('error', 'Invalid email or password.');
      return res.render('auth/login', { title: 'Login', input: req.body });
    }

    req.session.userId = user.id;
    req.session.userName = user.name;
    req.session.userEmail = user.email;
    req.session.isAdmin = user.is_admin === 1;
    req.flash('success', `Welcome back, ${user.name}!`);
    res.redirect(user.is_admin === 1 ? '/admin' : '/');
  }
);

// Logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
});

module.exports = router;
