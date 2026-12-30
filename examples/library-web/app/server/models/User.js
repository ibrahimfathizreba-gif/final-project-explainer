const db = require('../db');

exports.findByEmail = (email) =>
  db.get('SELECT id, email, password_hash FROM users WHERE email = ?', [email]);
