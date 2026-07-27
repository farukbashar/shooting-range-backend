const pool = require('../db/pool');
const { sendPushToUser } = require('../utils/pushNotifications');

// GET /api/lanes/:laneId/availability?date=YYYY-MM-DD
async function getLaneAvailability(req, res) {
  const { laneId } = req.params;
  const { date } = req.query;

  if (!date) {
    return res.status(400).json({ error: 'date query param (YYYY-MM-DD) is required' });
  }

  try {
    const result = await pool.query(
      `SELECT id, start_time, end_time, status
       FROM bookings
       WHERE lane_id = $1
         AND start_time::date = $2
         AND status NOT IN ('cancelled', 'no_show')
       ORDER BY start_time`,
      [laneId, date]
    );
    return res.json({ lane_id: laneId, date, bookings: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch availability' });
  }
}

// POST /api/bookings
async function createBooking(req, res) {
  const { lane_id, user_id, start_time, end_time } = req.body;

  if (!lane_id || !user_id || !start_time || !end_time) {
    return res.status(400).json({ error: 'lane_id, user_id, start_time, end_time are required' });
  }

  if (new Date(end_time) <= new Date(start_time)) {
    return res.status(400).json({ error: 'end_time must be after start_time' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Lock and check for overlapping active bookings on this lane.
    // Note: for high-concurrency production use, add a PostgreSQL EXCLUDE
    // constraint (btree_gist) on (lane_id, tsrange(start_time, end_time))
    // to guarantee this at the database level instead of relying solely
    // on application-level locking.
    const overlapCheck = await client.query(
      `SELECT id FROM bookings
       WHERE lane_id = $1
         AND status NOT IN ('cancelled', 'no_show')
         AND tstzrange(start_time, end_time) && tstzrange($2::timestamptz, $3::timestamptz)
       FOR UPDATE`,
      [lane_id, start_time, end_time]
    );

    if (overlapCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Lane is already booked for that time range' });
    }

    const insertResult = await client.query(
      `INSERT INTO bookings (lane_id, user_id, start_time, end_time, status)
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING *`,
      [lane_id, user_id, start_time, end_time]
    );

    const laneResult = await client.query(`SELECT name FROM lanes WHERE id = $1`, [lane_id]);

    await client.query('COMMIT');

    const laneName = laneResult.rows[0]?.name || 'your lane';
    const startLabel = new Date(start_time).toLocaleString([], { hour: 'numeric', minute: '2-digit' });
    sendPushToUser(user_id, {
      title: 'Booking confirmed',
      body: `${laneName} at ${startLabel} is booked.`,
      data: { bookingId: insertResult.rows[0].id },
    });

    return res.status(201).json({ booking: insertResult.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ error: 'Failed to create booking' });
  } finally {
    client.release();
  }
}

// PATCH /api/bookings/:id/cancel
async function cancelBooking(req, res) {
  const { id } = req.params;
  const staffRoles = ['super_admin', 'front_desk', 'rso'];

  try {
    const existing = await pool.query(`SELECT user_id FROM bookings WHERE id = $1`, [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const isOwner = existing.rows[0].user_id === req.user.id;
    const isStaff = staffRoles.includes(req.user.role);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: 'You can only cancel your own bookings' });
    }

    const result = await pool.query(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [id]
    );

    sendPushToUser(result.rows[0].user_id, {
      title: 'Booking cancelled',
      body: 'One of your lane bookings was cancelled.',
      data: { bookingId: id },
    });

    return res.json({ booking: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to cancel booking' });
  }
}

// GET /api/bookings/mine — bookings for the currently authenticated user
async function getMyBookings(req, res) {
  try {
    const result = await pool.query(
      `SELECT b.*, l.name AS lane_name, l.type AS lane_type
       FROM bookings b
       JOIN lanes l ON l.id = b.lane_id
       WHERE b.user_id = $1
       ORDER BY b.start_time DESC
       LIMIT 50`,
      [req.user.id]
    );
    return res.json({ bookings: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch bookings' });
  }
}

module.exports = { getLaneAvailability, createBooking, cancelBooking, getMyBookings };
