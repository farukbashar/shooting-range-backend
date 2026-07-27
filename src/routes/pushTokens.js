const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { registerToken } = require('../controllers/pushTokenController');

router.post('/push-tokens', authenticate, registerToken);

module.exports = router;
