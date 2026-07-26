const pool = require('../db/pool');

// GET /api/lanes
async function listLanes(req, res) {
  try {
    const result = await pool.query(`SELECT * FROM lanes ORDER BY name`);
    return res.json({ lanes: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list lanes' });
  }
}

// POST /api/lanes
async function createLane(req, res) {
  const { name, type, capacity } = req.body;
  if (!name || !type) {
    return res.status(400).json({ error: 'name and type are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO lanes (name, type, capacity) VALUES ($1, $2, COALESCE($3, 1)) RETURNING *`,
      [name, type, capacity]
    );
    return res.status(201).json({ lane: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create lane' });
  }
}

// PATCH /api/lanes/:id/status
async function updateLaneStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;
  if (!status) {
    return res.status(400).json({ error: 'status is required' });
  }
  try {
    const result = await pool.query(
      `UPDATE lanes SET status = $2 WHERE id = $1 RETURNING *`,
      [id, status]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Lane not found' });
    }
    return res.json({ lane: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update lane status' });
  }
}

module.exports = { listLanes, createLane, updateLaneStatus };
