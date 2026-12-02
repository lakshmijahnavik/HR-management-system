// routes/employees.js - everything under /api/employees
//   GET    /            list (optional ?search=...&department=...)
//   GET    /:id         one employee
//   POST   /            create
//   PUT    /:id         update
//   DELETE /:id         delete
//
// Every query uses "?" placeholders. mysql2 fills them in safely, which stops
// SQL injection (user input is never glued into the SQL text).

const express = require('express');
const pool = require('../db');
const { isValidDate, isPositiveInt, sendServerError } = require('../utils');
const router = express.Router();

// The SELECT part is the same for "list" and "one", so we write it once.
// JOINs let us show department and job NAMES instead of just their ids.
const SELECT_EMPLOYEE = `
  SELECT e.employee_id, e.first_name, e.last_name, e.email, e.phone,
         e.hire_date, e.salary, e.job_id, j.job_title,
         e.department_id, d.department_name, e.manager_id
  FROM employees e
  JOIN jobs j        ON e.job_id = j.job_id
  JOIN departments d ON e.department_id = d.department_id`;

// ---------- validation shared by POST and PUT ----------
// Returns { errors: [...], data: {...clean values...} }
// The errors list lets us tell the user EVERYTHING that is wrong at once.
async function validateEmployee(body) {
  const errors = [];
  const first_name = String(body.first_name || '').trim();
  const last_name = String(body.last_name || '').trim();
  const email = String(body.email || '').trim();
  const phone = String(body.phone || '').trim();
  const hire_date = body.hire_date;
  const salary = Number(body.salary);

  if (!first_name) errors.push('First name is required');
  if (!last_name) errors.push('Last name is required');
  if (!email) errors.push('Email is required');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Email format is invalid');
  if (phone && !/^\d{7,15}$/.test(phone)) errors.push('Phone must be 7 to 15 digits');
  if (!isValidDate(hire_date)) errors.push('Hire date must be a valid date (YYYY-MM-DD)');
  if (body.salary === undefined || body.salary === '' || isNaN(salary) || salary <= 0) {
    errors.push('Salary must be a number greater than 0');
  }
  if (!isPositiveInt(body.job_id)) errors.push('Job is required');
  if (!isPositiveInt(body.department_id)) errors.push('Department is required');

  const hasManager = body.manager_id !== undefined && body.manager_id !== null && body.manager_id !== '';
  if (hasManager && !isPositiveInt(body.manager_id)) errors.push('Manager id is invalid');

  // Only look in the database if the basic checks passed
  if (errors.length === 0) {
    const [jobs] = await pool.query('SELECT min_salary, max_salary FROM jobs WHERE job_id = ?', [body.job_id]);
    if (jobs.length === 0) errors.push('Job does not exist');
    else if (salary < Number(jobs[0].min_salary) || salary > Number(jobs[0].max_salary)) {
      errors.push(`Salary must be between ${jobs[0].min_salary} and ${jobs[0].max_salary} for this job`);
    }

    const [depts] = await pool.query('SELECT 1 FROM departments WHERE department_id = ?', [body.department_id]);
    if (depts.length === 0) errors.push('Department does not exist');

    if (hasManager) {
      const [mgrs] = await pool.query('SELECT 1 FROM employees WHERE employee_id = ?', [body.manager_id]);
      if (mgrs.length === 0) errors.push('Manager does not exist');
    }
  }

  const data = {
    first_name, last_name, email,
    phone: phone || null,                     // empty phone is stored as NULL
    hire_date, salary,
    job_id: Number(body.job_id),
    department_id: Number(body.department_id),
    manager_id: hasManager ? Number(body.manager_id) : null
  };
  return { errors, data };
}

// ---------- GET /api/employees ----------
router.get('/', async (req, res) => {
  try {
    let sql = SELECT_EMPLOYEE;
    const where = [];     // pieces like "e.first_name LIKE ?"
    const params = [];    // the values that go into the ? placeholders (same order)

    if (req.query.search) {
      const like = `%${req.query.search.trim()}%`;   // % means "anything before/after"
      where.push('(e.first_name LIKE ? OR e.last_name LIKE ? OR e.email LIKE ?)');
      params.push(like, like, like);
    }
    if (req.query.department) {
      if (!isPositiveInt(req.query.department)) {
        return res.status(400).json({ error: 'department must be a number' });
      }
      where.push('e.department_id = ?');
      params.push(Number(req.query.department));
    }
    if (where.length > 0) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY e.employee_id';

    const [rows] = await pool.query(sql, params);
    res.status(200).json(rows);
  } catch (err) {
    sendServerError(res, err);
  }
});

// ---------- GET /api/employees/:id ----------
router.get('/:id', async (req, res) => {
  try {
    if (!isPositiveInt(req.params.id)) return res.status(400).json({ error: 'Employee id must be a number' });
    const [rows] = await pool.query(SELECT_EMPLOYEE + ' WHERE e.employee_id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Employee not found' });
    res.status(200).json(rows[0]);
  } catch (err) {
    sendServerError(res, err);
  }
});

// ---------- POST /api/employees ----------
router.post('/', async (req, res) => {
  try {
    const { errors, data } = await validateEmployee(req.body);
    if (errors.length > 0) return res.status(400).json({ error: 'Validation failed', details: errors });

    const [dup] = await pool.query('SELECT 1 FROM employees WHERE email = ?', [data.email]);
    if (dup.length > 0) return res.status(409).json({ error: 'An employee with this email already exists' });

    const [result] = await pool.query(
      `INSERT INTO employees (first_name, last_name, email, phone, hire_date, salary, job_id, department_id, manager_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.first_name, data.last_name, data.email, data.phone, data.hire_date,
       data.salary, data.job_id, data.department_id, data.manager_id]
    );
    // 201 = Created
    res.status(201).json({ message: 'Employee created', employee_id: result.insertId });
  } catch (err) {
    // Safety net: if two people insert the same email at the same moment
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'An employee with this email already exists' });
    sendServerError(res, err);
  }
});

// ---------- PUT /api/employees/:id ----------
router.put('/:id', async (req, res) => {
  try {
    if (!isPositiveInt(req.params.id)) return res.status(400).json({ error: 'Employee id must be a number' });
    const id = Number(req.params.id);

    const [existing] = await pool.query('SELECT 1 FROM employees WHERE employee_id = ?', [id]);
    if (existing.length === 0) return res.status(404).json({ error: 'Employee not found' });

    const { errors, data } = await validateEmployee(req.body);
    if (data.manager_id === id) errors.push('An employee cannot be their own manager');
    if (errors.length > 0) return res.status(400).json({ error: 'Validation failed', details: errors });

    // Duplicate email check, ignoring this employee's own row
    const [dup] = await pool.query('SELECT 1 FROM employees WHERE email = ? AND employee_id <> ?', [data.email, id]);
    if (dup.length > 0) return res.status(409).json({ error: 'Another employee already uses this email' });

    await pool.query(
      `UPDATE employees SET first_name = ?, last_name = ?, email = ?, phone = ?, hire_date = ?,
              salary = ?, job_id = ?, department_id = ?, manager_id = ?
       WHERE employee_id = ?`,
      [data.first_name, data.last_name, data.email, data.phone, data.hire_date,
       data.salary, data.job_id, data.department_id, data.manager_id, id]
    );
    res.status(200).json({ message: 'Employee updated' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Another employee already uses this email' });
    sendServerError(res, err);
  }
});

// ---------- DELETE /api/employees/:id ----------
// Their leave and attendance rows are removed automatically (ON DELETE CASCADE),
// and people they managed get manager_id = NULL (ON DELETE SET NULL).
router.delete('/:id', async (req, res) => {
  try {
    if (!isPositiveInt(req.params.id)) return res.status(400).json({ error: 'Employee id must be a number' });
    const [result] = await pool.query('DELETE FROM employees WHERE employee_id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Employee not found' });
    res.status(200).json({ message: 'Employee deleted' });
  } catch (err) {
    sendServerError(res, err);
  }
});

module.exports = router;
