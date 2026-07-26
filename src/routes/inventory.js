const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  listInventory,
  createInventoryItem,
  adjustInventory,
} = require('../controllers/inventoryController');

const staffRoles = ['super_admin', 'front_desk', 'armorer'];

router.get('/inventory', authenticate, listInventory);
router.post('/inventory', authenticate, requireRole('super_admin', 'armorer'), createInventoryItem);
router.post('/inventory/:id/adjust', authenticate, requireRole(...staffRoles), adjustInventory);

module.exports = router;
