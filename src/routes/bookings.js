const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  getLaneAvailability,
  createBooking,
  cancelBooking,
  getMyBookings,
} = require('../controllers/bookingController');

// Anyone authenticated can check availability
router.get('/lanes/:laneId/availability', authenticate, getLaneAvailability);

// Current user's own booking history
router.get('/bookings/mine', authenticate, getMyBookings);

// Members can book for themselves; staff can book on behalf of walk-ins
router.post('/bookings', authenticate, createBooking);

// Ownership check happens inside the controller: owner or staff role can cancel
router.patch('/bookings/:id/cancel', authenticate, cancelBooking);

module.exports = router;
