const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { register, registerStaff, login } = require('../controllers/authController');

// Public — always creates a 'member' account regardless of any role passed in.
router.post('/register', register);

// Staff/admin account creation — requires an authenticated super_admin.
router.post('/register-staff', authenticate, requireRole('super_admin'), registerStaff);

router.post('/login', login);

module.exports = router;
