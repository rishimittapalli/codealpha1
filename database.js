// database.js
// Initializes the SQLite database (sql.js - pure JS, no native bindings),
// creates all tables, and seeds sample products + an admin user.
// Run automatically when the server starts (see server.js).

const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const DB_FILE = path.join(__dirname, 'data', 'store.db');
const UPLOAD_DIR = path.join(__dirname, 'public', 'images', 'products');

function ensureDirs() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Persist the in-memory sql.js database to disk.
function saveDb(db) {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_FILE, buffer);
}

// Thin wrapper that makes sql.js easier to use like better-sqlite3.
// Prepared statements reuse .prepare() and return an object with .get/.all/.run.
function wrap(db) {
  let inTransaction = false;
  const persist = () => {
    if (inTransaction) return; // don't save mid-transaction
    saveDb(db);
  };

  function prepare(sql) {
    return {
      get(...params) {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        const row = stmt.step() ? stmt.getAsObject() : undefined;
        stmt.free();
        return row;
      },
      all(...params) {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        const rows = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        stmt.free();
        return rows;
      },
      run(...params) {
        db.run(sql, params);
        const info = {
          lastInsertRowid: db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0],
          changes: db.getRowsModified(),
        };
        persist();
        return info;
      },
    };
  }

  function exec(sql) {
    db.run(sql);
    persist();
  }

  function transaction(fn) {
    return (...args) => {
      inTransaction = true;
      db.run('BEGIN');
      try {
        const result = fn(...args);
        db.run('COMMIT');
        inTransaction = false;
        saveDb(db);
        return result;
      } catch (err) {
        db.run('ROLLBACK');
        inTransaction = false;
        saveDb(db);
        throw err;
      }
    };
  }

  return { db, prepare, exec, transaction, save: persist };
}

async function openDb() {
  ensureDirs();
  const SQL = await initSqlJs();
  let db;
  if (fs.existsSync(DB_FILE)) {
    const buffer = fs.readFileSync(DB_FILE);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  db.run('PRAGMA foreign_keys = ON');
  return wrap(db);
}

function createTables(wrapped) {
  // Users
  wrapped.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Products
  wrapped.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL CHECK (price >= 0),
      image TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Orders
  wrapped.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      total REAL NOT NULL CHECK (total >= 0),
      status TEXT NOT NULL DEFAULT 'Confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Order items
  wrapped.exec(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);
}

function seedAdmin(wrapped) {
  const email = process.env.ADMIN_EMAIL || 'admin@store.com';
  const existing = wrapped.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return;

  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const hash = bcrypt.hashSync(password, 10);
  wrapped.prepare('INSERT INTO users (name, email, password_hash, is_admin) VALUES (?, ?, ?, 1)')
    .run('Store Admin', email, hash);
  console.log(`[database] Admin user created -> ${email} / ${password}`);
}

function seedProducts(wrapped) {
  const count = wrapped.prepare('SELECT COUNT(*) AS c FROM products').get().c;
  if (count > 0) return;

  const products = [
    { name: 'Wireless Bluetooth Headphones', description: 'Over-ear wireless headphones with active noise cancellation, 30-hour battery life, and deep bass. Comfortable memory-foam cushions for long listening sessions.', price: 2499, image: 'https://images.pexels.com/photos/3394650/pexels-photo-3394650.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Electronics', stock: 25 },
    { name: 'Smart Fitness Band', description: 'Track your steps, heart rate, sleep, and workouts. Water-resistant with a 7-day battery and a bright AMOLED display.', price: 1799, image: 'https://images.pexels.com/photos/437037/pexels-photo-437037.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Electronics', stock: 40 },
    { name: 'Stainless Steel Water Bottle', description: 'Insulated 1-litre bottle that keeps drinks cold for 24 hours and hot for 12 hours. Leak-proof and BPA-free.', price: 599, image: 'https://images.pexels.com/photos/1188649/pexels-photo-1188649.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Home', stock: 100 },
    { name: 'Cotton Crew T-Shirt', description: 'Soft 100% cotton t-shirt with a classic crew neckline. Pre-shrunk and machine washable. Available in multiple sizes.', price: 399, image: 'https://images.pexels.com/photos/996329/pexels-photo-996329.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Fashion', stock: 80 },
    { name: 'Yoga Mat Non-Slip', description: 'Eco-friendly 6mm thick yoga mat with excellent grip. Lightweight and comes with a carry strap.', price: 749, image: 'https://images.pexels.com/photos/3823039/pexels-photo-3823039.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Fitness', stock: 50 },
    { name: 'Ceramic Coffee Mug Set', description: 'Set of 4 handcrafted ceramic mugs, 350ml each. Microwave and dishwasher safe. Elegant matte finish.', price: 899, image: 'https://images.pexels.com/photos/302899/pexels-photo-302899.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Home', stock: 60 },
    { name: 'Mechanical Keyboard RGB', description: 'Hot-swappable mechanical keyboard with RGB backlight and blue switches. Full-size with a braided USB-C cable.', price: 3299, image: 'https://images.pexels.com/photos/2115256/pexels-photo-2115256.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Electronics', stock: 20 },
    { name: 'Leather Wallet for Men', description: 'Genuine leather bi-fold wallet with 8 card slots and a cash pocket. Slim design that fits in your front pocket.', price: 649, image: 'https://images.pexels.com/photos/2079246/pexels-photo-2079246.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Fashion', stock: 70 },
    { name: 'Running Shoes Lightweight', description: 'Breathable mesh running shoes with cushioned soles. Perfect for daily jogs and gym workouts. Unisex design.', price: 2199, image: 'https://images.pexels.com/photos/2529148/pexels-photo-2529148.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Fashion', stock: 35 },
    { name: 'Stainless Steel Lunch Box', description: '3-compartment insulated lunch box that keeps food warm. Includes a fork and spoon. Leak-resistant.', price: 699, image: 'https://images.pexels.com/photos/4226806/pexels-photo-4226806.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Home', stock: 90 },
    { name: 'Wireless Mouse Silent Click', description: 'Silent-click wireless mouse with a 10m range and 18-month battery. Ergonomic shape for both hands.', price: 549, image: 'https://images.pexels.com/photos/7151696/pexels-photo-7151696.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Electronics', stock: 55 },
    { name: 'Aroma Diffuser with LED', description: 'Ultrasonic essential oil diffuser with 7-color LED light and auto shut-off. 300ml capacity for up to 10 hours.', price: 999, image: 'https://images.pexels.com/photos/4202325/pexels-photo-4202325.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Home', stock: 45 },
    { name: 'Wireless Earbuds Pro', description: 'True wireless earbuds with noise cancellation, touch controls, and a compact charging case. Up to 24 hours of playtime.', price: 1899, image: 'https://images.pexels.com/photos/3921827/pexels-photo-3921827.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Electronics', stock: 48 },
    { name: 'Laptop Backpack Waterproof', description: 'Durable waterproof backpack with a padded 15.6-inch laptop compartment, anti-theft pockets, and a USB charging port.', price: 1499, image: 'https://images.pexels.com/photos/15059375/pexels-photo-15059375.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Fashion', stock: 65 },
    { name: 'Polarized Sunglasses', description: 'UV400-protected polarized sunglasses with a lightweight frame and a classic unisex design. Comes with a hard case.', price: 549, image: 'https://images.pexels.com/photos/704241/pexels-photo-704241.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Fashion', stock: 85 },
    { name: 'LED Desk Lamp Adjustable', description: 'Eye-care LED desk lamp with 3 color modes and 5 brightness levels. Foldable design with a USB charging port.', price: 1299, image: 'https://images.pexels.com/photos/7439754/pexels-photo-7439754.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Electronics', stock: 40 },
    { name: '20000mAh Power Bank', description: 'Fast-charging 20000mAh power bank with dual USB outputs and a digital battery display. Charges your phone up to 5 times.', price: 1299, image: 'https://images.pexels.com/photos/4072683/pexels-photo-4072683.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Electronics', stock: 50 },
    { name: 'Leather Journal Notebook', description: 'Handcrafted A5 leather-bound journal with 240 lined pages, a ribbon bookmark, and an elastic closure.', price: 449, image: 'https://images.pexels.com/photos/7657382/pexels-photo-7657382.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Stationery', stock: 120 },
    { name: 'Insulated Travel Tumbler', description: '500ml vacuum-insulated travel tumbler that keeps drinks hot or cold for 12 hours. Fits most car cup holders.', price: 699, image: 'https://images.pexels.com/photos/11240601/pexels-photo-11240601.jpeg?auto=compress&cs=tinysrgb&w=600', category: 'Home', stock: 75 },
  ];

  const insert = wrapped.prepare(`
    INSERT INTO products (name, description, price, image, category, stock)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const tx = wrapped.transaction((rows) => {
    rows.forEach((r) => insert.run(r.name, r.description, r.price, r.image, r.category, r.stock));
  });
  tx(products);
  console.log(`[database] Seeded ${products.length} sample products.`);
}

async function initDb() {
  const wrapped = await openDb();
  createTables(wrapped);
  seedAdmin(wrapped);
  seedProducts(wrapped);
  return wrapped;
}

module.exports = { initDb, openDb, DB_FILE };
