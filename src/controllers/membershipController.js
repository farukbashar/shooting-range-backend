const pool = require('../db/pool');

const MEMBERSHIP_CATEGORIES = ['recreational', 'hunting', 'athlete'];

// POST /api/members  — create a member record for an existing user
async function createMember(req, res) {
  const { user_id, tier_id, category, expires_at } = req.body;
  if (!user_id) {
    return res.status(400).json({ error: 'user_id is required' });
  }
  if (category && !MEMBERSHIP_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `category must be one of: ${MEMBERSHIP_CATEGORIES.join(', ')}` });
  }
  try {
    const result = await pool.query(
      `INSERT INTO members (user_id, tier_id, category, expires_at)
       VALUES ($1, $2, COALESCE($3::membership_category, 'recreational'), $4)
       RETURNING *`,
      [user_id, tier_id || null, category || null, expires_at || null]
    );
    return res.status(201).json({ member: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This user already has a member record' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to create member' });
  }
}

// GET /api/members/:id
async function getMember(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT m.*, u.full_name, u.email, u.phone, t.name AS tier_name,
              coach.id AS coach_id, coach.full_name AS coach_name
       FROM members m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN membership_tiers t ON t.id = m.tier_id
       LEFT JOIN coach_assignments ca ON ca.member_id = m.id
       LEFT JOIN users coach ON coach.id = ca.coach_id
       WHERE m.id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Member not found' });
    }
    return res.json({ member: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch member' });
  }
}

// PATCH /api/members/:id/renew
async function renewMember(req, res) {
  const { id } = req.params;
  const { expires_at } = req.body;
  if (!expires_at) {
    return res.status(400).json({ error: 'expires_at is required' });
  }
  try {
    const result = await pool.query(
      `UPDATE members SET status = 'active', expires_at = $2 WHERE id = $1 RETURNING *`,
      [id, expires_at]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Member not found' });
    }
    return res.json({ member: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to renew membership' });
  }
}

const STAFF_ROLES = ['super_admin', 'front_desk'];

// POST /api/waivers — record a signed waiver and attach it to the caller's member
// record. Staff can sign on behalf of anyone (walk-in flow); everyone else can
// only sign their own waiver, regardless of what user_id is passed in.
async function signWaiver(req, res) {
  const { version, document_url, signature_data } = req.body;
  const isStaff = STAFF_ROLES.includes(req.user.role);
  const user_id = isStaff && req.body.user_id ? req.body.user_id : req.user.id;

  if (!version) {
    return res.status(400).json({ error: 'version is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const waiverResult = await client.query(
      `INSERT INTO waivers (user_id, version, document_url, signature_data)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [user_id, version, document_url || null, signature_data || null]
    );
    const waiver = waiverResult.rows[0];

    await client.query(
      `UPDATE members SET current_waiver_id = $1 WHERE user_id = $2`,
      [waiver.id, user_id]
    );

    await client.query('COMMIT');
    return res.status(201).json({ waiver });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ error: 'Failed to record waiver' });
  } finally {
    client.release();
  }
}

// GET /api/members/mine — membership record for the currently authenticated user
async function getMyMembership(req, res) {
  try {
    const result = await pool.query(
      `SELECT m.*, u.full_name, u.email, u.phone, t.name AS tier_name,
              coach.id AS coach_id, coach.full_name AS coach_name
       FROM members m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN membership_tiers t ON t.id = m.tier_id
       LEFT JOIN coach_assignments ca ON ca.member_id = m.id
       LEFT JOIN users coach ON coach.id = ca.coach_id
       WHERE m.user_id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No membership record found for this account' });
    }
    return res.json({ member: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch membership' });
  }
}

module.exports = { createMember, getMember, renewMember, signWaiver, getMyMembership };
