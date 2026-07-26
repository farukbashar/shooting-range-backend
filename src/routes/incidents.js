const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createIncident,
  listIncidents,
  resolveIncident,
} = require('../controllers/incidentController');

const staffRoles = ['super_admin', 'front_desk', 'rso', 'instructor', 'armorer'];

router.post('/incidents', authenticate, requireRole(...staffRoles), createIncident);
router.get('/incidents', authenticate, requireRole('super_admin', 'rso'), listIncidents);
router.patch('/incidents/:id/resolve', authenticate, requireRole('super_admin', 'rso'), resolveIncident);

module.exports = router;
