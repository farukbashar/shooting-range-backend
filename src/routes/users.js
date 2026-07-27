const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { searchUsers } = require('../controllers/userController');

router.get('/users/search', authenticate, requireRole('super_admin', 'front_desk'), searchUsers);

module.exports = router;
