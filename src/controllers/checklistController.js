const pool = require('../db/pool');

// POST /api/safety-checklists
// items: [{ item: "Check backstop", status: "ok" | "issue", notes: "" }, ...]
async function submitChecklist(req, res) {
  const { checklist_type, completed_by, items } = req.body;

  if (!checklist_type || !completed_by || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'checklist_type, completed_by, and a non-empty items array are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO safety_checklists (checklist_type, completed_by, items)
       VALUES ($1, $2, $3::jsonb)
       RETURNING *`,
      [checklist_type, completed_by, JSON.stringify(items)]
    );
    return res.status(201).json({ checklist: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to submit checklist' });
  }
}

// GET /api/safety-checklists?type=opening&date=YYYY-MM-DD
async function listChecklists(req, res) {
  const { type, date } = req.query;
  const conditions = [];
  const values = [];

  if (type) {
    values.push(type);
    conditions.push(`checklist_type = $${values.length}`);
  }
  if (date) {
    values.push(date);
    conditions.push(`completed_at::date = $${values.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT c.*, u.full_name AS completed_by_name
       FROM safety_checklists c
       JOIN users u ON u.id = c.completed_by
       ${whereClause}
       ORDER BY c.completed_at DESC
       LIMIT 100`,
      values
    );
    return res.json({ checklists: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list checklists' });
  }
}

module.exports = { submitChecklist, listChecklists };
