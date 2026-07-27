require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const bookingRoutes = require('./routes/bookings');
const membershipRoutes = require('./routes/membership');
const firearmRoutes = require('./routes/firearms');
const inventoryRoutes = require('./routes/inventory');
const incidentRoutes = require('./routes/incidents');
const courseRoutes = require('./routes/courses');
const shiftRoutes = require('./routes/shifts');
const checklistRoutes = require('./routes/checklists');
const laneRoutes = require('./routes/lanes');
const dashboardRoutes = require('./routes/dashboard');
const clubRoutes = require('./routes/clubs');
const coachRoutes = require('./routes/coaches');
const userRoutes = require('./routes/users');
const pushTokenRoutes = require('./routes/pushTokens');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api', laneRoutes);
app.use('/api', dashboardRoutes);
app.use('/api', clubRoutes);
app.use('/api', coachRoutes);
app.use('/api', userRoutes);
app.use('/api', pushTokenRoutes);
app.use('/api', bookingRoutes);
app.use('/api', membershipRoutes);
app.use('/api', firearmRoutes);
app.use('/api', inventoryRoutes);
app.use('/api', incidentRoutes);
app.use('/api', courseRoutes);
app.use('/api', shiftRoutes);
app.use('/api', checklistRoutes);

// Centralized error handler (catches anything thrown/passed via next(err))
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Shooting range API listening on port ${PORT}`);
});
