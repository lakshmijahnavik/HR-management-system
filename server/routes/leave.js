// routes/leave.js - everything under /api/leave
//   POST /apply                 employee applies for leave
//   GET  /employee/:id          one employee's leave history
//   GET  /pending               all pending requests (manager page)
//   PUT  /:id/status            approve or reject a pending request

const express = require('express');
const pool = require('../db');
const { isValidDate, todayString, isPositiveInt, sendServerError } = require('../utils');
const router = express.Router();

// ---------- POST /api/leave/apply ----------
router.post('/apply', async (req, res) => {
  try {
    const { employee_id, start_date, end_date } = req.body;
    const reason = String(req.body.reason || '').trim();
    const errors = [];

    if (!isPositiveInt(employee_id)) errors.push('Employee is required');
    if (!isValidDate(start_date)) errors.push('Start date must be a valid date (YYYY-MM-DD)');
    if (!isValidDate(end_date)) errors.push('End date must be a valid date (YYYY-MM-DD)');
    if (!reason) errors.push('Reason is required');
    else if (reason.length > 255) errors.push('Reason must be 255 characters or fewer');

    // Date rules only make sense when both dates are valid.
    // YYYY-MM-DD text sorts correctly, so we can compare the strings directly.
    if (isValidDate(start_date) && isValidDate(end_date)) {
      if (end_date < start_date) errors.push('End date cannot be before the start date');
      if (start_date < todayString()) errors.push('Start date cannot be in the past');
    }
    if (errors.length > 0) return res.status(400).json({ error: 'Validation failed', details: errors });

    // Does the employee exist?
    const [emp] = await pool.query('SELECT 1 FROM employees WHERE employee_id = ?', [employee_id]);
    if (emp.length === 0) return res.status(404).json({ error: 'Employee not found' });

    // New requests always start as 'pending' (the table default)
    const [result] = await pool.query(
      'INSERT INTO leave_requests (employee_id, start_date, end_date, reason) VALUES (?, ?, ?, ?)',
      [employee_id, start_date, end_date, reason]
    );
    res.status(201).json({ message: 'Leave request submitted', leave_id: result.insertId });
  } catch (err) {
    sendServerError(res, err);
  }
});

// ---------- GET /api/leave/employee/:id ----------
router.get('/employee/:id', async (req, res) => {
  try {
    if (!isPositiveInt(req.params.id)) return res.status(400).json({ error: 'Employee id must be a number' });

    const [emp] = await pool.query('SELECT 1 FROM employees WHERE employee_id = ?', [req.params.id]);
    if (emp.length === 0) return res.status(404).json({ error: 'Employee not found' });

    const [rows] = await pool.query(
      `SELECT leave_id, employee_id, start_date, end_date, reason, status, applied_on,
              DATEDIFF(end_date, start_date) + 1 AS days
       FROM leave_requests
       WHERE employee_id = ?
       ORDER BY start_date DESC`,
      [req.params.id]
    );
    res.status(200).json(rows);   // an employee with no leave gets an empty list, not an error
  } catch (err) {
    sendServerError(res, err);
  }
});

// ---------- GET /api/leave/pending ----------
router.get('/pending', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT l.leave_id, l.employee_id, e.first_name, e.last_name, d.department_name,
              l.start_date, l.end_date, l.reason, l.status, l.applied_on,
              DATEDIFF(l.end_date, l.start_date) + 1 AS days
       FROM leave_requests l
       JOIN employees e   ON l.employee_id = e.employee_id
       JOIN departments d ON e.department_id = d.department_id
       WHERE l.status = 'pending'
       ORDER BY l.start_date`
    );
    res.status(200).json(rows);
  } catch (err) {
    sendServerError(res, err);
  }
});

// ---------- PUT /api/leave/:id/status ----------
// Body: { "status": "approved" }  or  { "status": "rejected" }
router.put('/:id/status', async (req, res) => {
  try {
    if (!isPositiveInt(req.params.id)) return res.status(400).json({ error: 'Leave id must be a number' });
    const newStatus = req.body.status;
    if (newStatus !== 'approved' && newStatus !== 'rejected') {
      return res.status(400).json({ error: "Status must be 'approved' or 'rejected'" });
    }

    const [rows] = await pool.query('SELECT status FROM leave_requests WHERE leave_id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Leave request not found' });

    // Only pending requests can be decided. 409 = Conflict with current state.
    if (rows[0].status !== 'pending') {
      return res.status(409).json({ error: `This request is already ${rows[0].status}` });
    }

    // "AND status = 'pending'" protects us if two managers click at the same moment:
    // only the first UPDATE changes a row, the second one changes nothing.
    const [result] = await pool.query(
      "UPDATE leave_requests SET status = ? WHERE leave_id = ? AND status = 'pending'",
      [newStatus, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(409).json({ error: 'This request was already decided by someone else' });
    }
    res.status(200).json({ message: `Leave request ${newStatus}` });
  } catch (err) {
    sendServerError(res, err);
  }
});

module.exports = router;
