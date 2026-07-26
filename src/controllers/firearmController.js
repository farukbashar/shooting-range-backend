const pool = require('../db/pool');

// GET /api/firearms?status=in_stock
async function listFirearms(req, res) {
  const { status } = req.query;
  try {
    const result = status
      ? await pool.query(`SELECT * FROM firearms WHERE status = $1 ORDER BY serial_number`, [status])
      : await pool.query(`SELECT * FROM firearms ORDER BY serial_number`);
    return res.json({ firearms: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list firearms' });
  }
}

// POST /api/firearms/:id/checkout
async function checkoutFirearm(req, res) {
  const { id } = req.params;
  const { user_id, booking_id, condition_out, handled_by } = req.body;

  if (!user_id) {
    return res.status(400).json({ error: 'user_id is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const firearmResult = await client.query(
      `SELECT status FROM firearms WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (firearmResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Firearm not found' });
    }
    if (firearmResult.rows[0].status !== 'in_stock') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Firearm is not available (status: ${firearmResult.rows[0].status})` });
    }

    const txResult = await client.query(
      `INSERT INTO firearm_transactions (firearm_id, user_id, booking_id, condition_out, handled_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, user_id, booking_id || null, condition_out || null, handled_by || null]
    );

    await client.query(`UPDATE firearms SET status = 'rented_out' WHERE id = $1`, [id]);

    await client.query('COMMIT');
    return res.status(201).json({ transaction: txResult.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ error: 'Failed to check out firearm' });
  } finally {
    client.release();
  }
}

// POST /api/firearms/:id/checkin
async function checkinFirearm(req, res) {
  const { id } = req.params;
  const { transaction_id, condition_in } = req.body;

  if (!transaction_id) {
    return res.status(400).json({ error: 'transaction_id is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const txResult = await client.query(
      `UPDATE firearm_transactions
       SET checked_in_at = now(), condition_in = $2
       WHERE id = $1 AND firearm_id = $3
       RETURNING *`,
      [transaction_id, condition_in || null, id]
    );
    if (txResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Rental transaction not found for this firearm' });
    }

    // Flag for maintenance if condition notes suggest an issue; otherwise back to stock.
    const nextStatus = condition_in && /damage|issue|jam|crack/i.test(condition_in)
      ? 'maintenance'
      : 'in_stock';

    await client.query(`UPDATE firearms SET status = $2 WHERE id = $1`, [id, nextStatus]);

    await client.query('COMMIT');
    return res.json({ transaction: txResult.rows[0], firearm_status: nextStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ error: 'Failed to check in firearm' });
  } finally {
    client.release();
  }
}

module.exports = { listFirearms, checkoutFirearm, checkinFirearm };
