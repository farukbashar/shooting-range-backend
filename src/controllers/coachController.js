const pool = require('../db/pool');

// GET /api/coaches — users with the coach role
async function listCoaches(req, res) {
  try {
    const result = await pool.query(
      `SELECT u.id, u.full_name, u.email,
              (SELECT count(*) FROM coach_assignments a WHERE a.coach_id = u.id) AS assigned_member_count
       FROM users u
       WHERE u.role = 'coach' AND u.is_active = true
       ORDER BY u.full_name`
    );
    return res.json({ coaches: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list coaches' });
  }
}

// GET /api/coach-assignments — all current assignments
async function listAssignments(req, res) {
  try {
    const result = await pool.query(
      `SELECT a.id, a.assigned_at, a.notes,
              c.id AS coach_id, c.full_name AS coach_name,
              m.id AS member_id, u.full_name AS member_name
       FROM coach_assignments a
       JOIN users c ON c.id = a.coach_id
       JOIN members m ON m.id = a.member_id
       JOIN users u ON u.id = m.user_id
       ORDER BY a.assigned_at DESC`
    );
    return res.json({ assignments: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list coach assignments' });
  }
}

// POST /api/coach-assignments — assign (or reassign) a coach to a member
async function assignCoach(req, res) {
  const { coach_id, member_id, notes } = req.body;
  if (!coach_id || !member_id) {
    return res.status(400).json({ error: 'coach_id and member_id are required' });
  }

  try {
    const coachCheck = await pool.query(`SELECT role FROM users WHERE id = $1`, [coach_id]);
    if (coachCheck.rows.length === 0 || coachCheck.rows[0].role !== 'coach') {
      return res.status(400).json({ error: 'coach_id must belong to a user with the coach role' });
    }

    // member_id has a UNIQUE constraint, so this upserts — reassigning
    // a member's coach replaces the previous assignment rather than
    // allowing more than one active coach per member.
    const result = await pool.query(
      `INSERT INTO coach_assignments (coach_id, member_id, notes)
       VALUES ($1, $2, $3)
       ON CONFLICT (member_id)
       DO UPDATE SET coach_id = EXCLUDED.coach_id, notes = EXCLUDED.notes, assigned_at = now()
       RETURNING *`,
      [coach_id, member_id, notes || null]
    );
    return res.status(201).json({ assignment: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to assign coach' });
  }
}

// DELETE /api/coach-assignments/:memberId
async function unassignCoach(req, res) {
  const { memberId } = req.params;
  try {
    const result = await pool.query(
      `DELETE FROM coach_assignments WHERE member_id = $1 RETURNING *`,
      [memberId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No coach assignment found for this member' });
    }
    return res.json({ removed: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to remove coach assignment' });
  }
}

module.exports = { listCoaches, listAssignments, assignCoach, unassignCoach };
