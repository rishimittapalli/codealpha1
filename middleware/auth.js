// middleware/auth.js
// Session-based authentication and authorization helpers.

function requireLogin(req, res, next) {
  if (!req.session.userId) {
    req.flash('error', 'Please log in to continue.');
    return res.redirect('/login');
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.userId) {
    req.flash('error', 'Please log in to continue.');
    return res.redirect('/login');
  }
  if (!req.session.isAdmin) {
    req.flash('error', 'You do not have permission to access that page.');
    return res.redirect('/');
  }
  next();
}

// Attaches the current logged-in user and cart count to res.locals for all views.
function attachLocals(req, res, next) {
  res.locals.user = null;
  res.locals.cartCount = 0;
  res.locals.csrfToken = req.csrfToken ? req.csrfToken() : '';
  res.locals.currentPage = req.path;

  if (req.session.userId) {
    res.locals.user = {
      id: req.session.userId,
      name: req.session.userName,
      email: req.session.userEmail,
      isAdmin: !!req.session.isAdmin,
    };
  }
  res.locals.cartCount = (req.session.cart || []).reduce((sum, item) => sum + item.quantity, 0);
  next();
}

module.exports = { requireLogin, requireAdmin, attachLocals };
