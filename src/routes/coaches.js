const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  listCoaches,
  listAssignments,
  assignCoach,
  unassignCoach,
} = require('../controllers/coachController');

const managerRoles = ['super_admin', 'front_desk'];

router.get('/coaches', authenticate, listCoaches);
router.get('/coach-assignments', authenticate, listAssignments);
router.post('/coach-assignments', authenticate, requireRole(...managerRoles), assignCoach);
router.delete('/coach-assignments/:memberId', authenticate, requireRole(...managerRoles), unassignCoach);

module.exports = router;
