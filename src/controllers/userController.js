const pool = require('../db/pool');

// GET /api/users/search?q=jane
async function searchUsers(req, res) {
  const { q } = req.query;
  if (!q || q.trim().length < 2) {
    return res.status(400).json({ error: 'q must be at least 2 characters' });
  }
  try {
    const result = await pool.query(
      `SELECT id, full_name, email, phone, role
       FROM users
       WHERE is_active = true
         AND (full_name ILIKE $1 OR email ILIKE $1)
       ORDER BY full_name
       LIMIT 10`,
      [`%${q.trim()}%`]
    );
    return res.json({ users: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to search users' });
  }
}

module.exports = { searchUsers };
