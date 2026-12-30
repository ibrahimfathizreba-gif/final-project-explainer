const db = require('../db');

exports.all = () => db.all('SELECT id, title, copies FROM books ORDER BY title');
