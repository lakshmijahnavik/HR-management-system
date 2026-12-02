// routes/health.js - GET /api/health
// Quick way to check "is the server up AND can it reach MySQL?"

const express = require('express');
const pool = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    await pool.query('SELECT 1');   // the simplest possible query
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error(err);
    // 503 = Service Unavailable (server is fine, but a dependency is down)
    res.status(503).json({ status: 'error', database: 'not connected' });
  }
});

module.exports = router;
