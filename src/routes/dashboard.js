const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { getSummary } = require('../controllers/dashboardController');

router.get('/dashboard/summary', authenticate, getSummary);

module.exports = router;
