const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

exports.login = async (email, password) => {
  const user = await User.findByEmail(email);
  if (!user) return null;
  const same = await bcrypt.compare(password, user.password_hash);
  if (!same) return null;
  return jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '2h' });
};
