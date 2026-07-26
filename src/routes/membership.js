const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createMember,
  getMember,
  renewMember,
  signWaiver,
  getMyMembership,
} = require('../controllers/membershipController');

// NOTE: /members/mine must be registered before /members/:id, or "mine"
// would be captured as an :id param.
router.get('/members/mine', authenticate, getMyMembership);

router.post('/members', authenticate, requireRole('super_admin', 'front_desk'), createMember);
router.get('/members/:id', authenticate, getMember);
router.patch('/members/:id/renew', authenticate, requireRole('super_admin', 'front_desk'), renewMember);
router.post('/waivers', authenticate, signWaiver);

module.exports = router;
