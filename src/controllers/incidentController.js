const pool = require('../db/pool');

// POST /api/incidents
async function createIncident(req, res) {
  const { reported_by, severity, description, involved_user_ids, lane_id, occurred_at } = req.body;

  if (!reported_by || !description) {
    return res.status(400).json({ error: 'reported_by and description are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO incidents (reported_by, severity, description, involved_user_ids, lane_id, occurred_at)
       VALUES ($1, COALESCE($2::incident_severity, 'minor'), $3, COALESCE($4::uuid[], '{}'), $5, COALESCE($6, now()))
       RETURNING *`,
      [reported_by, severity, description, involved_user_ids || null, lane_id || null, occurred_at || null]
    );
    return res.status(201).json({ incident: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create incident report' });
  }
}

// GET /api/incidents?severity=severe
async function listIncidents(req, res) {
  const { severity } = req.query;
  try {
    const result = severity
      ? await pool.query(`SELECT * FROM incidents WHERE severity = $1 ORDER BY occurred_at DESC`, [severity])
      : await pool.query(`SELECT * FROM incidents ORDER BY occurred_at DESC`);
    return res.json({ incidents: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list incidents' });
  }
}

// PATCH /api/incidents/:id/resolve
async function resolveIncident(req, res) {
  const { id } = req.params;
  const { resolution } = req.body;
  if (!resolution) {
    return res.status(400).json({ error: 'resolution is required' });
  }
  try {
    const result = await pool.query(
      `UPDATE incidents SET resolution = $2, resolved_at = now() WHERE id = $1 RETURNING *`,
      [id, resolution]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    return res.json({ incident: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to resolve incident' });
  }
}

module.exports = { createIncident, listIncidents, resolveIncident };
