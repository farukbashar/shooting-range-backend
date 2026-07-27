const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createClub,
  listClubs,
  getClub,
  renewClub,
  addToRoster,
  removeFromRoster,
  getMyClubs,
} = require('../controllers/clubController');

const managerRoles = ['super_admin', 'front_desk'];

router.post('/clubs', authenticate, requireRole(...managerRoles), createClub);
router.get('/clubs', authenticate, listClubs);
// NOTE: /clubs/mine must be registered before /clubs/:id, or "mine" would be
// captured as an :id param.
router.get('/clubs/mine', authenticate, getMyClubs);
router.get('/clubs/:id', authenticate, getClub);
router.patch('/clubs/:id/renew', authenticate, requireRole(...managerRoles), renewClub);
router.post('/clubs/:id/roster', authenticate, requireRole(...managerRoles), addToRoster);
router.delete('/clubs/:id/roster/:rosterId', authenticate, requireRole(...managerRoles), removeFromRoster);

module.exports = router;
