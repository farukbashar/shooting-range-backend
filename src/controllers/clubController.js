const pool = require('../db/pool');

// POST /api/clubs
async function createClub(req, res) {
  const { name, primary_contact_user_id, category, expires_at } = req.body;
  if (!name || !primary_contact_user_id) {
    return res.status(400).json({ error: 'name and primary_contact_user_id are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO clubs (name, primary_contact_user_id, category, expires_at)
       VALUES ($1, $2, COALESCE($3::membership_category, 'recreational'), $4)
       RETURNING *`,
      [name, primary_contact_user_id, category || null, expires_at || null]
    );
    return res.status(201).json({ club: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create club' });
  }
}

// GET /api/clubs
async function listClubs(req, res) {
  try {
    const result = await pool.query(
      `SELECT c.*, u.full_name AS contact_name,
              (SELECT count(*) FROM club_rosters r WHERE r.club_id = c.id) AS roster_count
       FROM clubs c
       JOIN users u ON u.id = c.primary_contact_user_id
       ORDER BY c.joined_at DESC`
    );
    return res.json({ clubs: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list clubs' });
  }
}

// GET /api/clubs/:id
async function getClub(req, res) {
  const { id } = req.params;
  try {
    const clubResult = await pool.query(
      `SELECT c.*, u.full_name AS contact_name, u.email AS contact_email
       FROM clubs c
       JOIN users u ON u.id = c.primary_contact_user_id
       WHERE c.id = $1`,
      [id]
    );
    if (clubResult.rows.length === 0) {
      return res.status(404).json({ error: 'Club not found' });
    }
    const rosterResult = await pool.query(
      `SELECT r.id AS roster_id, r.added_at, u.id AS user_id, u.full_name, u.email
       FROM club_rosters r
       JOIN users u ON u.id = r.user_id
       WHERE r.club_id = $1
       ORDER BY r.added_at`,
      [id]
    );
    return res.json({ club: clubResult.rows[0], roster: rosterResult.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch club' });
  }
}

// PATCH /api/clubs/:id/renew
async function renewClub(req, res) {
  const { id } = req.params;
  const { expires_at } = req.body;
  if (!expires_at) {
    return res.status(400).json({ error: 'expires_at is required' });
  }
  try {
    const result = await pool.query(
      `UPDATE clubs SET status = 'active', expires_at = $2 WHERE id = $1 RETURNING *`,
      [id, expires_at]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Club not found' });
    }
    return res.json({ club: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to renew club' });
  }
}

// POST /api/clubs/:id/roster
async function addToRoster(req, res) {
  const { id } = req.params;
  const { user_id } = req.body;
  if (!user_id) {
    return res.status(400).json({ error: 'user_id is required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO club_rosters (club_id, user_id) VALUES ($1, $2) RETURNING *`,
      [id, user_id]
    );
    return res.status(201).json({ roster_entry: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This person is already on the club roster' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to add to roster' });
  }
}

// DELETE /api/clubs/:id/roster/:rosterId
async function removeFromRoster(req, res) {
  const { rosterId } = req.params;
  try {
    const result = await pool.query(`DELETE FROM club_rosters WHERE id = $1 RETURNING *`, [rosterId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Roster entry not found' });
    }
    return res.json({ removed: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to remove from roster' });
  }
}

// GET /api/clubs/mine — clubs the currently authenticated user is on the roster of
async function getMyClubs(req, res) {
  try {
    const result = await pool.query(
      `SELECT c.*, u.full_name AS contact_name
       FROM club_rosters r
       JOIN clubs c ON c.id = r.club_id
       JOIN users u ON u.id = c.primary_contact_user_id
       WHERE r.user_id = $1
       ORDER BY r.added_at DESC`,
      [req.user.id]
    );
    return res.json({ clubs: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch your clubs' });
  }
}

module.exports = { createClub, listClubs, getClub, renewClub, addToRoster, removeFromRoster, getMyClubs };
