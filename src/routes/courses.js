const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  createCourse,
  listCourses,
  enrollInCourse,
} = require('../controllers/courseController');

router.get('/courses', authenticate, listCourses);
router.post('/courses', authenticate, requireRole('super_admin', 'instructor'), createCourse);
router.post('/courses/:id/enroll', authenticate, enrollInCourse);

module.exports = router;
