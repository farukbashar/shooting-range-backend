const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createRsoShift,
  listRsoShifts,
  endRsoShift,
  createStaffShift,
  listStaffShifts,
} = require('../controllers/shiftController');

const managerRoles = ['super_admin', 'front_desk'];

router.post('/rso-shifts', authenticate, requireRole(...managerRoles), createRsoShift);
router.get('/rso-shifts', authenticate, listRsoShifts);
router.patch('/rso-shifts/:id/end', authenticate, requireRole(...managerRoles, 'rso'), endRsoShift);

router.post('/staff-shifts', authenticate, requireRole(...managerRoles), createStaffShift);
router.get('/staff-shifts', authenticate, requireRole(...managerRoles), listStaffShifts);

module.exports = router;
