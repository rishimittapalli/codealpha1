# MarketSquare

A complete, beginner-friendly e-commerce store. Browse products, build a cart, create an account, and place a simulated order end to end, plus a protected admin area for managing products and orders.

---

## Tech Stack

| Layer      | Technology                         |
|------------|------------------------------------|
| Frontend   | HTML, CSS, vanilla JavaScript, EJS |
| Backend    | Node.js + Express.js               |
| Database   | SQLite (via `sql.js`, pure-JS WASM) |
| Auth       | bcrypt + express-session           |
| Security   | CSRF protection, input validation  |

---

## Features

- **Home page** with hero, featured products, and category chips
- **Products page** with live search and category filter
- **Product details** with stock display, quantity selector, and Add to Cart
- **Shopping cart** — add, update, remove, live subtotal/total, empty-state message
- **Registration & login** with bcrypt-hashed passwords and secure sessions
- **Checkout** (simulated, no payments or address) — server recalculates the total
- **Order processing** in a SQLite transaction: validates stock, reduces stock, clears cart, generates a unique order ID
- **Order confirmation page** with order ID, items, total, date, and status
- **My Orders** — users see only their own orders; order ownership enforced server-side
- **Admin area** — add/edit/delete products, view all orders, update order statuses
- **Responsive design** for mobile and desktop

---

## Project Structure

```
.
├── server.js              # Express app setup + startup
├── database.js            # SQLite init, tables, seed data
├── package.json
├── .env.example           # Copy to .env and edit
├── routes/
│   ├── shop.js            # Home, products, product details
│   ├── cart.js            # Cart view/add/update/remove
│   ├── auth.js            # Register, login, logout
│   ├── checkout.js        # Checkout review + place order
│   ├── orders.js          # My orders, confirmation, details
│   └── admin.js           # Admin dashboard, products, orders
├── middleware/
│   └── auth.js            # requireLogin, requireAdmin, locals
├── views/                 # EJS templates (organized by area)
│   ├── partials/
│   ├── shop/
│   ├── cart/
│   ├── auth/
│   ├── checkout/
│   ├── orders/
│   ├── admin/
│   └── errors/
├── public/
│   ├── css/style.css
│   ├── js/main.js
│   └── images/
└── README.md
```

---

## Setup & Running

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy the example file and edit if needed:

```bash
cp .env.example .env
```

The defaults work out of the box for local development. The admin account is created automatically using the values in `.env`.

### 3. Run the server

```bash
npm start
```

The database (SQLite file) is created automatically on first run. Tables are created and sample products are seeded — no manual SQL needed.

### 4. Open the store

Visit **http://localhost:3000**

---

## Default Admin Account

The admin account is created on first startup from `.env`:

```
Email:    admin@store.com
Password: admin123
```

Use these to log in and access the admin area at **http://localhost:3000/admin**.

> Change these credentials in `.env` before any real deployment.

---

## How to Demo

1. **Browse** — Open the home page, click Products, try the search and category filter.
2. **Register** — Create a new customer account (or log in as admin).
3. **Add to cart** — From a product card or the details page. Try adding more than stock to see the validation message.
4. **Cart** — Update quantities, remove items, see the total recalculate.
5. **Checkout** — Click Checkout (requires login). Review the summary, then **Place Order**.
6. **Confirmation** — See the success page with a unique order ID and items.
7. **My Orders** — View past orders and open their details.
8. **Admin** — Log in as admin. Add/edit/delete a product. View all orders and change a status.

---

## Security Notes

- Passwords are hashed with **bcrypt** (10 rounds).
- **Session cookies** are httpOnly + sameSite=lax.
- **CSRF protection** on all state-changing forms via `csurf`.
- All inputs are validated with `express-validator` and parameterized queries are used everywhere (no SQL injection).
- **Prices and totals are never trusted from the browser** — the server re-fetches product prices and recalculates the total inside a database transaction.
- **Order ownership** is enforced on the server (`WHERE user_id = ?`), so users cannot view other customers' orders.
- **Admin routes** are protected by `requireAdmin` middleware — only `is_admin = 1` users reach them.

---

## Sample Products

Twelve sample products across Electronics, Home, Fashion, and Fitness categories are seeded automatically, with realistic prices in Indian Rupees (₹).

---

## License

MIT — built for the CodeAlpha internship.
