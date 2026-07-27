const pool = require('../db/pool');

// POST /api/push-tokens — register (or re-confirm) a device's push token
async function registerToken(req, res) {
  const { token } = req.body;
  if (!token) {
    return res.status(400).json({ error: 'token is required' });
  }
  try {
    // A token could theoretically move to a different user (e.g. device
    // shared/reset), so upsert on the token itself and reassign owner.
    await pool.query(
      `INSERT INTO push_tokens (user_id, token)
       VALUES ($1, $2)
       ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id`,
      [req.user.id, token]
    );
    return res.status(201).json({ registered: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to register push token' });
  }
}

module.exports = { registerToken };
