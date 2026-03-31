const express = require('express');
const path    = require('path');
const fs      = require('fs');
const jwt     = require('jsonwebtoken');
const db      = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { processSessionNotes, NOTES_DIR } = require('../lib/notes');

const router     = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'aria-dev-secret-change-in-production';

// ── POST /api/notes/generate  — manual (re)generation from dashboard ──

router.post('/generate', requireAuth, requireRole('therapist', 'admin'), async (req, res) => {
  const { session_id } = req.body;
  if (!session_id) return res.status(400).json({ error: 'session_id required' });

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(session_id);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  try {
    const filename = await processSessionNotes(session_id);
    if (!filename) return res.status(400).json({ error: 'Session too short to generate notes' });

    const note = db.prepare('SELECT * FROM session_notes WHERE session_id = ?').get(session_id);
    res.json({ success: true, filename, emailed: !!note?.emailed_at });
  } catch (err) {
    console.error('Notes generation error:', err.message);
    res.status(500).json({ error: 'Failed to generate notes: ' + err.message });
  }
});

// ── GET /api/notes/download/:filename ─────────────────────────
// Accepts Authorization header OR ?token= query param (for new-tab opens)

function downloadAuth(req, res, next) {
  let token = null;
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) token = auth.slice(7);
  else if (req.query.token)               token = req.query.token;

  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    if (!['therapist', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

router.get('/download/:filename', downloadAuth, (req, res) => {
  const filepath = path.join(NOTES_DIR, path.basename(req.params.filename));
  if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'File not found' });
  res.download(filepath);
});

// ── GET /api/notes/session/:session_id ────────────────────────

router.get('/session/:session_id', requireAuth, requireRole('therapist', 'admin'), (req, res) => {
  const note = db.prepare('SELECT * FROM session_notes WHERE session_id = ?').get(req.params.session_id);
  if (!note) return res.status(404).json({ error: 'No notes for this session' });
  res.json({ note });
});

module.exports = router;
