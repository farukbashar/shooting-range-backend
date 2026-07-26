const pool = require('../db/pool');

// GET /api/inventory
async function listInventory(req, res) {
  try {
    const result = await pool.query(`SELECT * FROM inventory_items ORDER BY category, name`);
    return res.json({ items: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list inventory' });
  }
}

// POST /api/inventory — create a new tracked item
async function createInventoryItem(req, res) {
  const { name, category, quantity, unit, reorder_threshold } = req.body;
  if (!name || !category) {
    return res.status(400).json({ error: 'name and category are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO inventory_items (name, category, quantity, unit, reorder_threshold)
       VALUES ($1, $2, COALESCE($3, 0), COALESCE($4, 'unit'), COALESCE($5, 0))
       RETURNING *`,
      [name, category, quantity, unit, reorder_threshold]
    );
    return res.status(201).json({ item: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create inventory item' });
  }
}

// POST /api/inventory/:id/adjust — restock (+) or consume/sell (-)
async function adjustInventory(req, res) {
  const { id } = req.params;
  const { change_amount, reason, adjusted_by } = req.body;

  if (change_amount === undefined || change_amount === 0) {
    return res.status(400).json({ error: 'Non-zero change_amount is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const itemResult = await client.query(
      `SELECT quantity FROM inventory_items WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (itemResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Inventory item not found' });
    }

    const newQuantity = itemResult.rows[0].quantity + change_amount;
    if (newQuantity < 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Adjustment would result in negative stock' });
    }

    await client.query(
      `UPDATE inventory_items SET quantity = $2, updated_at = now() WHERE id = $1`,
      [id, newQuantity]
    );

    const adjResult = await client.query(
      `INSERT INTO inventory_adjustments (item_id, change_amount, reason, adjusted_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, change_amount, reason || null, adjusted_by || null]
    );

    await client.query('COMMIT');
    return res.status(201).json({ adjustment: adjResult.rows[0], new_quantity: newQuantity });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ error: 'Failed to adjust inventory' });
  } finally {
    client.release();
  }
}

module.exports = { listInventory, createInventoryItem, adjustInventory };
