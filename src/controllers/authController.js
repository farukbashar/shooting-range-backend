const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

const SALT_ROUNDS = 12;

// POST /api/auth/register — PUBLIC. Always creates a 'member' account,
// regardless of what's passed in the body. Elevated roles must go through
// registerStaff below, which requires an authenticated super_admin caller.
async function register(req, res) {
  const { full_name, email, phone, password } = req.body;

  if (!full_name || !password || (!email && !phone)) {
    return res.status(400).json({ error: 'full_name, password, and email or phone are required' });
  }

  try {
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    const result = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'member')
       RETURNING id, full_name, email, phone, role, created_at`,
      [full_name, email || null, phone || null, password_hash]
    );

    return res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A user with that email already exists' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to register user' });
  }
}

// POST /api/auth/register-staff — requires an authenticated super_admin.
// This is the only way to create an account with an elevated role.
const STAFF_ROLES = ['front_desk', 'rso', 'instructor', 'armorer', 'coach', 'super_admin', 'member'];

async function registerStaff(req, res) {
  const { full_name, email, phone, password, role } = req.body;

  if (!full_name || !password || (!email && !phone) || !role) {
    return res.status(400).json({ error: 'full_name, password, role, and email or phone are required' });
  }
  if (!STAFF_ROLES.includes(role)) {
    return res.status(400).json({ error: `role must be one of: ${STAFF_ROLES.join(', ')}` });
  }

  try {
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    const result = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, phone, role, created_at`,
      [full_name, email || null, phone || null, password_hash, role]
    );

    return res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A user with that email already exists' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to register staff account' });
  }
}

async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  try {
    const result = await pool.query(
      `SELECT id, full_name, email, password_hash, role, is_active
       FROM users WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, full_name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.json({ token, user: { id: user.id, full_name: user.full_name, role: user.role } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to log in' });
  }
}

module.exports = { register, registerStaff, login };
