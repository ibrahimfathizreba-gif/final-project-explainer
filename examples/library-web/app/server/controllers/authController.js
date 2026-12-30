const authService = require('../services/authService');

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'اكتب البريد وكلمة المرور' });
  }
  const token = await authService.login(email, password);
  if (!token) {
    return res.status(401).json({ message: 'البريد أو كلمة المرور غير صحيحة' });
  }
  res.json({ token });
};
