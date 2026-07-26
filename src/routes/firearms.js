const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  listFirearms,
  checkoutFirearm,
  checkinFirearm,
} = require('../controllers/firearmController');

const staffRoles = ['super_admin', 'front_desk', 'armorer', 'rso'];

router.get('/firearms', authenticate, listFirearms);
router.post('/firearms/:id/checkout', authenticate, requireRole(...staffRoles), checkoutFirearm);
router.post('/firearms/:id/checkin', authenticate, requireRole(...staffRoles), checkinFirearm);

module.exports = router;
