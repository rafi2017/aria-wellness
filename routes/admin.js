const express = require('express');
const bcrypt  = require('bcrypt');
const db      = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /admin/users
router.get('/users', requireAuth, requireRole('admin'), (req, res) => {
  const users = db.prepare(
    `SELECT u.id, u.first_name, u.last_name, u.email, u.role, u.created_at,
            t.first_name AS therapist_first, t.last_name AS therapist_last
     FROM users u
     LEFT JOIN users t ON t.id = u.therapist_id
     ORDER BY u.role, u.last_name`
  ).all();
  res.json({ users });
});

// POST /admin/users  — create therapist or admin
router.post('/users', requireAuth, requireRole('admin'), async (req, res) => {
  const { first_name, last_name, email, password, role } = req.body;
  if (!first_name || !last_name || !email || !password || !role) {
    return res.status(400).json({ error: 'All fields required.' });
  }
  if (!['therapist', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Role must be therapist or admin.' });
  }
  try {
    const hash = await bcrypt.hash(password, 12);
    const result = db.prepare(
      `INSERT INTO users (first_name, last_name, email, password_hash, role) VALUES (?,?,?,?,?)`
    ).run(first_name.trim(), last_name.trim(), email.trim().toLowerCase(), hash, role);
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already exists.' });
    res.status(500).json({ error: 'Failed to create user.' });
  }
});

// PATCH /admin/users/:id/assign  — assign client to therapist
router.patch('/users/:id/assign', requireAuth, requireRole('admin'), (req, res) => {
  const { therapist_id } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user || user.role !== 'client') return res.status(404).json({ error: 'Client not found.' });
  db.prepare('UPDATE users SET therapist_id = ? WHERE id = ?').run(therapist_id || null, req.params.id);
  res.json({ success: true });
});

// DELETE /admin/users/:id
router.delete('/users/:id', requireAuth, requireRole('admin'), (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// GET /admin/sessions
router.get('/sessions', requireAuth, requireRole('admin'), (req, res) => {
  const sessions = db.prepare(
    `SELECT s.*, c.first_name AS client_first, c.last_name AS client_last,
            t.first_name AS therapist_first, t.last_name AS therapist_last
     FROM sessions s
     JOIN users c ON c.id = s.client_id
     LEFT JOIN users t ON t.id = s.therapist_id
     ORDER BY s.started_at DESC LIMIT 100`
  ).all();
  res.json({ sessions });
});

module.exports = router;
