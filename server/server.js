// server.js - the starting point. Run with "npm start".
// It creates the Express app, plugs in middleware and routes, then listens.

require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();

// ---------- middleware (runs on every request, top to bottom) ----------
app.use(cors());           // allows browsers to call the API from other origins
app.use(express.json());   // turns a JSON request body into req.body

// Serve the front end (HTML/CSS/JS files in /public)
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---------- routes ----------
app.use('/api/health', require('./routes/health'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/leave', require('./routes/leave'));
// Dropdown lists: gives us /api/departments and /api/jobs
app.use('/api', require('./routes/lookups'));
app.use('/api/reports', require('./routes/reports'));

// Any /api URL that matched nothing above -> JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// Error handler: catches bad JSON bodies and anything else that slipped through.
// Express recognises it as an error handler because it has 4 parameters.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`HR system running at http://localhost:${PORT}`);
});
