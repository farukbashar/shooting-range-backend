const pool = require('../db/pool');

// GET /api/dashboard/summary — aggregate counts for the admin dashboard
async function getSummary(req, res) {
  try {
    const [
      todaysBookings,
      activeMembers,
      laneStatus,
      openIncidents,
      lowStock,
      upcomingCourses,
      recentIncidents,
    ] = await Promise.all([
      pool.query(
        `SELECT count(*) FROM bookings
         WHERE start_time::date = CURRENT_DATE AND status NOT IN ('cancelled', 'no_show')`
      ),
      pool.query(`SELECT count(*) FROM members WHERE status = 'active'`),
      pool.query(`SELECT status, count(*) FROM lanes GROUP BY status`),
      pool.query(`SELECT count(*) FROM incidents WHERE resolved_at IS NULL`),
      pool.query(`SELECT count(*) FROM inventory_items WHERE quantity <= reorder_threshold`),
      pool.query(`SELECT count(*) FROM courses WHERE start_time > now()`),
      pool.query(
        `SELECT i.id, i.severity, i.description, i.occurred_at, i.resolved_at
         FROM incidents i ORDER BY i.occurred_at DESC LIMIT 5`
      ),
    ]);

    const laneStatusMap = { available: 0, occupied: 0, maintenance: 0, closed: 0 };
    laneStatus.rows.forEach((row) => { laneStatusMap[row.status] = parseInt(row.count, 10); });

    return res.json({
      todays_bookings: parseInt(todaysBookings.rows[0].count, 10),
      active_members: parseInt(activeMembers.rows[0].count, 10),
      lane_status: laneStatusMap,
      open_incidents: parseInt(openIncidents.rows[0].count, 10),
      low_stock_items: parseInt(lowStock.rows[0].count, 10),
      upcoming_courses: parseInt(upcomingCourses.rows[0].count, 10),
      recent_incidents: recentIncidents.rows,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load dashboard summary' });
  }
}

module.exports = { getSummary };
