const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { submitChecklist, listChecklists } = require('../controllers/checklistController');

const staffRoles = ['super_admin', 'front_desk', 'rso'];

router.post('/safety-checklists', authenticate, requireRole(...staffRoles), submitChecklist);
router.get('/safety-checklists', authenticate, requireRole(...staffRoles), listChecklists);

module.exports = router;
