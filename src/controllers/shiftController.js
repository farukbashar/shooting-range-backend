const pool = require('../db/pool');

// ---------- RSO Shifts ----------

// POST /api/rso-shifts
async function createRsoShift(req, res) {
  const { rso_id, start_time, end_time, notes } = req.body;
  if (!rso_id || !start_time) {
    return res.status(400).json({ error: 'rso_id and start_time are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO rso_shifts (rso_id, start_time, end_time, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [rso_id, start_time, end_time || null, notes || null]
    );
    return res.status(201).json({ shift: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create RSO shift' });
  }
}

// GET /api/rso-shifts?date=YYYY-MM-DD
async function listRsoShifts(req, res) {
  const { date } = req.query;
  try {
    const result = date
      ? await pool.query(
          `SELECT s.*, u.full_name AS rso_name FROM rso_shifts s
           JOIN users u ON u.id = s.rso_id
           WHERE s.start_time::date = $1 ORDER BY s.start_time`,
          [date]
        )
      : await pool.query(
          `SELECT s.*, u.full_name AS rso_name FROM rso_shifts s
           JOIN users u ON u.id = s.rso_id
           ORDER BY s.start_time DESC LIMIT 100`
        );
    return res.json({ shifts: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list RSO shifts' });
  }
}

// PATCH /api/rso-shifts/:id/end
async function endRsoShift(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE rso_shifts SET end_time = now() WHERE id = $1 RETURNING *`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'RSO shift not found' });
    }
    return res.json({ shift: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to end RSO shift' });
  }
}

// ---------- Staff Shifts ----------

// POST /api/staff-shifts
async function createStaffShift(req, res) {
  const { user_id, role_at_shift, start_time, end_time } = req.body;
  if (!user_id || !role_at_shift || !start_time || !end_time) {
    return res.status(400).json({ error: 'user_id, role_at_shift, start_time, end_time are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO staff_shifts (user_id, role_at_shift, start_time, end_time)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [user_id, role_at_shift, start_time, end_time]
    );
    return res.status(201).json({ shift: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create staff shift' });
  }
}

// GET /api/staff-shifts?date=YYYY-MM-DD
async function listStaffShifts(req, res) {
  const { date } = req.query;
  try {
    const result = date
      ? await pool.query(
          `SELECT s.*, u.full_name FROM staff_shifts s
           JOIN users u ON u.id = s.user_id
           WHERE s.start_time::date = $1 ORDER BY s.start_time`,
          [date]
        )
      : await pool.query(
          `SELECT s.*, u.full_name FROM staff_shifts s
           JOIN users u ON u.id = s.user_id
           ORDER BY s.start_time DESC LIMIT 100`
        );
    return res.json({ shifts: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list staff shifts' });
  }
}

module.exports = {
  createRsoShift,
  listRsoShifts,
  endRsoShift,
  createStaffShift,
  listStaffShifts,
};
