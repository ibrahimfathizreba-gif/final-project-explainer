const sqlite3 = require('sqlite3');
const { promisify } = require('util');

const conn = new sqlite3.Database('library.db');

conn.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    copies INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS loans (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    book_id INTEGER NOT NULL REFERENCES books(id),
    due_date TEXT NOT NULL
  );
`);

exports.get = promisify(conn.get.bind(conn));
exports.all = promisify(conn.all.bind(conn));
