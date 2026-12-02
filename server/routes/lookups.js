// routes/lookups.js - small read-only lists used to fill the front-end dropdowns.
//   GET /api/departments
//   GET /api/jobs

const express = require('express');
const pool = require('../db');
const { sendServerError } = require('../utils');
const router = express.Router();

router.get('/departments', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT department_id, department_name, location FROM departments ORDER BY department_name');
    res.status(200).json(rows);
  } catch (err) {
    sendServerError(res, err);
  }
});

router.get('/jobs', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT job_id, job_title, min_salary, max_salary FROM jobs ORDER BY job_title');
    res.status(200).json(rows);
  } catch (err) {
    sendServerError(res, err);
  }
});

module.exports = router;
