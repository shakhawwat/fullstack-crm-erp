const express = require('express');
const router = express.Router();
const { register, login, mistriLogin, me } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.post('/mistri-login', mistriLogin);
router.get('/me', protect, me);

module.exports = router;
