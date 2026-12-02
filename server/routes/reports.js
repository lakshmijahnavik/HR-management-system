// routes/reports.js - read-only reports under /api/reports
//   GET /headcount        employees per department
//   GET /leave-days       approved leave days per employee per month (optional ?month=YYYY-MM)
//   GET /no-leave         employees who never applied for leave
//   GET /top-earners      highest-paid employee in each department
//   GET /above-average    employees earning more than their department's average
//
// All of these are SELECT queries. Only leave-days takes user input (month), and it
// goes in through a ? placeholder.

const express = require('express');
const pool = require('../db');
const { sendServerError } = require('../utils');
const router = express.Router();

// Small helper so every report route is just "run this SQL, send the rows".
function report(path, sql) {
  router.get(path, async (req, res) => {
    try {
      const [rows] = await pool.query(sql);
      res.status(200).json(rows);
    } catch (err) {
      sendServerError(res, err);
    }
  });
}

// 1. Headcount per department.
// LEFT JOIN keeps departments that have 0 employees (an INNER JOIN would hide them).
report('/headcount', `
  SELECT d.department_id, d.department_name, COUNT(e.employee_id) AS headcount
  FROM departments d
  LEFT JOIN employees e ON e.department_id = d.department_id
  GROUP BY d.department_id, d.department_name
  ORDER BY d.department_name`);

// 2. Leave days per employee per month - APPROVED requests only.
// Optional filter:  /api/reports/leave-days?month=2026-11   (no month = all months)
// DATEDIFF(end, start) + 1 counts both the first and last day.
// DATE_FORMAT(..., '%Y-%m') turns 2026-10-05 into "2026-10" so we can group by month.
// (A request is counted in the month it STARTS in.)
router.get('/leave-days', async (req, res) => {
  try {
    const month = req.query.month;
    const params = [];
    let monthFilter = '';

    if (month) {
      // YYYY-MM with a month from 01 to 12. Note the single backslash in \d (a digit).
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return res.status(400).json({ error: 'month must be in YYYY-MM format (for example 2026-11)' });
      }
      monthFilter = " AND DATE_FORMAT(l.start_date, '%Y-%m') = ?";
      params.push(month);
    }

    const [rows] = await pool.query(`
      SELECT e.employee_id,
             CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
             DATE_FORMAT(l.start_date, '%Y-%m') AS month,
             SUM(DATEDIFF(l.end_date, l.start_date) + 1) AS leave_days
      FROM leave_requests l
      JOIN employees e ON l.employee_id = e.employee_id
      WHERE l.status = 'approved'${monthFilter}
      GROUP BY e.employee_id, e.first_name, e.last_name, DATE_FORMAT(l.start_date, '%Y-%m')
      ORDER BY month, employee_name`, params);
    res.status(200).json(rows);
  } catch (err) {
    sendServerError(res, err);
  }
});

// 3. Employees with no leave requests at all (any status).
// LEFT JOIN + "WHERE l.leave_id IS NULL" = "has no matching row on the right side".
report('/no-leave', `
  SELECT e.employee_id,
         CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
         d.department_name, e.hire_date
  FROM employees e
  JOIN departments d ON e.department_id = d.department_id
  LEFT JOIN leave_requests l ON l.employee_id = e.employee_id
  WHERE l.leave_id IS NULL
  ORDER BY e.employee_id`);

// 4. Top earner per department - WINDOW FUNCTION.
// RANK() OVER (PARTITION BY department ORDER BY salary DESC) numbers the employees
// inside each department: 1 = highest paid. We keep only rank 1.
// (If two people tie for highest salary, both are shown.)
// We need the subquery because WHERE cannot use a window function directly.
report('/top-earners', `
  SELECT ranked.department_name, ranked.employee_name, ranked.job_title, ranked.salary
  FROM (
    SELECT d.department_name,
           CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
           j.job_title,
           e.salary,
           RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS salary_rank
    FROM employees e
    JOIN departments d ON e.department_id = d.department_id
    JOIN jobs j        ON e.job_id = j.job_id
  ) AS ranked
  WHERE ranked.salary_rank = 1
  ORDER BY ranked.department_name`);

// 5. Employees earning more than their department's average - WINDOW FUNCTION.
// AVG(salary) OVER (PARTITION BY department) puts the department average on every
// row WITHOUT collapsing rows (unlike GROUP BY), so we can compare each salary to it.
report('/above-average', `
  SELECT t.employee_id, t.employee_name, t.department_name, t.salary,
         ROUND(t.dept_avg, 2) AS department_average
  FROM (
    SELECT e.employee_id,
           CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
           d.department_name,
           e.salary,
           AVG(e.salary) OVER (PARTITION BY e.department_id) AS dept_avg
    FROM employees e
    JOIN departments d ON e.department_id = d.department_id
  ) AS t
  WHERE t.salary > t.dept_avg
  ORDER BY t.department_name, t.salary DESC`);

module.exports = router;
