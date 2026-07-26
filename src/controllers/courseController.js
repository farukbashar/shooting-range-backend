const pool = require('../db/pool');

// POST /api/courses
async function createCourse(req, res) {
  const { title, instructor_id, start_time, end_time, capacity, price } = req.body;
  if (!title || !instructor_id || !start_time || !end_time) {
    return res.status(400).json({ error: 'title, instructor_id, start_time, end_time are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO courses (title, instructor_id, start_time, end_time, capacity, price)
       VALUES ($1, $2, $3, $4, COALESCE($5, 10), COALESCE($6, 0))
       RETURNING *`,
      [title, instructor_id, start_time, end_time, capacity, price]
    );
    return res.status(201).json({ course: result.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create course' });
  }
}

// GET /api/courses
async function listCourses(req, res) {
  try {
    const result = await pool.query(
      `SELECT c.*, u.full_name AS instructor_name,
              (SELECT count(*) FROM course_enrollments e WHERE e.course_id = c.id) AS enrolled_count
       FROM courses c
       JOIN users u ON u.id = c.instructor_id
       ORDER BY c.start_time`
    );
    return res.json({ courses: result.rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list courses' });
  }
}

// POST /api/courses/:id/enroll
async function enrollInCourse(req, res) {
  const { id } = req.params;
  const { member_id } = req.body;
  if (!member_id) {
    return res.status(400).json({ error: 'member_id is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const courseResult = await client.query(
      `SELECT capacity FROM courses WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (courseResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Course not found' });
    }

    const countResult = await client.query(
      `SELECT count(*) FROM course_enrollments WHERE course_id = $1`,
      [id]
    );
    const currentCount = parseInt(countResult.rows[0].count, 10);
    if (currentCount >= courseResult.rows[0].capacity) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Course is at full capacity' });
    }

    const enrollResult = await client.query(
      `INSERT INTO course_enrollments (course_id, member_id) VALUES ($1, $2) RETURNING *`,
      [id, member_id]
    );

    await client.query('COMMIT');
    return res.status(201).json({ enrollment: enrollResult.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ error: 'Failed to enroll in course' });
  } finally {
    client.release();
  }
}

module.exports = { createCourse, listCourses, enrollInCourse };
