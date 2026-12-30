const router = require('express').Router();
const bookController = require('../controllers/bookController');
const requireLogin = require('../middleware/requireLogin');

router.get('/', requireLogin, bookController.list);
router.post('/ask', requireLogin, bookController.ask);

module.exports = router;
