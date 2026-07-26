const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { listLanes, createLane, updateLaneStatus } = require('../controllers/laneController');

router.get('/lanes', authenticate, listLanes);
router.post('/lanes', authenticate, requireRole('super_admin'), createLane);
router.patch('/lanes/:id/status', authenticate, requireRole('super_admin', 'front_desk', 'rso'), updateLaneStatus);

module.exports = router;
