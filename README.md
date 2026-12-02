# HR Leave & Employee Management System

A small web app where HR can manage employees, staff can apply for leave, and managers can approve or reject requests. A reports page shows headcount, leave and salary summaries. It was built as a learning project, so the code is kept simple and heavily commented.

## Features

- **Employees:** list, add, edit and delete; search by name or email; filter by department; form validation in the browser and on the server.
- **Leave:** apply for leave (end date cannot be before start date, start date cannot be in the past, employee must exist); view an employee's leave history.
- **Manager page:** see all pending requests and approve or reject them (only pending requests can be decided).
- **Reports:** headcount per department, approved leave days per employee per month (with a month picker), employees with no leave, top earner per department, employees earning above their department average.
- **Safety:** parameterized SQL only (no SQL injection), HTML is never injected into the page (no XSS), correct HTTP status codes (200, 201, 400, 404, 409, 500, 503).

## Tech stack

| Part | Technology |
|------|------------|
| Front end | HTML, CSS (flexbox + grid), plain JavaScript (`fetch`), jQuery (employee search and filter) |
| Back end | Node.js, Express, cors, dotenv |
| Database | MySQL 8 using the `mysql2` package with a connection pool |
| Dev tool | nodemon (restarts the server when you save a file) |

## Database schema (text diagram)

```
departments                 jobs
-----------                 ----
PK department_id            PK job_id
   department_name (UNIQUE)    job_title (UNIQUE)
   location                    min_salary  (> 0)
        |                      max_salary  (>= min_salary)
        |  1                        |  1
        |                           |
        |  many                     |  many
        +-------------+  +----------+
                      v  v
                 employees
                 ---------
                 PK employee_id
                    first_name, last_name
                    email (UNIQUE)
                    phone, hire_date
                    salary (CHECK > 0)
                 FK job_id         -> jobs
                 FK department_id  -> departments
                 FK manager_id     -> employees   (self-reference, NULL for the top boss)
                      |  1                 |  1
                      |  many              |  many
                      v                    v
              leave_requests           attendance
              --------------           ----------
              PK leave_id              PK attendance_id
              FK employee_id           FK employee_id
                 start_date               attendance_date
                 end_date                 status: present | absent | leave
                 (CHECK end >= start)     UNIQUE (employee_id, attendance_date)
                 reason
                 status: pending | approved | rejected
                 applied_on
```

## Setup

You need **Node.js 18+** and **MySQL 8.0+** (window functions in the reports need MySQL 8; MariaDB 10.2+ also works).

1. **Install the packages**
   ```
   npm install
   ```
2. **Create the database and load the sample data.** From the project folder, run these two files in order (you will be asked for your MySQL password):
   ```
   mysql -u root -p < db/schema.sql
   mysql -u root -p < db/seed.sql
   ```
   (Or open each file in MySQL Workbench and run it.) `schema.sql` can be re-run any time to reset everything; always run `seed.sql` straight after it.
3. **Create your settings file.** Copy `.env.example` to a new file named `.env` and put your own MySQL password in it:
   ```
   PORT=3000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password_here
   DB_NAME=hr_system
   ```
   `.env` is listed in `.gitignore`, so your password is never committed.
4. **Start the app**
   ```
   npm start        # normal
   npm run dev      # auto-restart on file changes (nodemon)
   ```
5. Open **http://localhost:3000** in your browser. Check **http://localhost:3000/api/health** shows `{"status":"ok","database":"connected"}`.

**If something goes wrong**
- `Access denied for user` - the user/password in `.env` is wrong.
- `ECONNREFUSED` - MySQL is not running, or try `DB_HOST=127.0.0.1` instead of `localhost`.
- `Unknown database 'hr_system'` - you have not run `schema.sql` yet.
- `EADDRINUSE` - port 3000 is busy; change `PORT` in `.env`.

## Project structure

```
hr-system/
  db/        schema.sql, seed.sql
  server/    server.js (starts Express), db.js (connection pool), utils.js (helpers),
             routes/ health.js, employees.js, leave.js, lookups.js, reports.js
  public/    index.html (employees), leave.html, manager.html, reports.html,
             css/style.css, js/ common.js, employees.js, leave.js, manager.js, reports.js, jquery.min.js
  docs/      test-plan.md
```

## How a click reaches the database

`Browser click -> page JS (fetch/jQuery) -> Express route -> db.js pool -> MySQL -> rows -> JSON -> page JS updates the table`

Example: clicking **Approve** on the Manager page runs `decide()` in `manager.js`, which calls `PUT /api/leave/12/status`. `server.js` hands the request to `routes/leave.js`, which validates it, runs a parameterized `UPDATE` through the pool in `db.js`, and answers with JSON. `manager.js` shows the message and reloads the list.

## Example interview explanation

*"This is an HR system with an Express and MySQL back end and a plain HTML/CSS/JavaScript front end. Employees, jobs and departments are in separate tables joined by foreign keys (3NF), and a manager is just another employee row through a self-referencing `manager_id`. The browser never talks to MySQL directly: JavaScript calls my REST API with `fetch`, an Express route validates the input, runs a parameterized query through a connection pool, and returns JSON with the right status code. I used 400 for bad input, 404 for something that does not exist, and 409 for conflicts such as a duplicate email or approving a request that is already decided. Parameterized queries stop SQL injection, and I use `textContent` on the front end so user text can never inject HTML. For reports I used joins, `GROUP BY`, `LEFT JOIN ... IS NULL`, and window functions such as `RANK() OVER (PARTITION BY ...)` for the top earner in each department. I tested it with 15 written test cases and by running every route."*

**Questions you may be asked**
- *Why a connection pool?* Opening a connection for every request is slow, so the pool reuses a few open ones.
- *Why validate on both the browser and the server?* The browser check is for friendly messages; the server check is the one that really counts because anyone can call the API directly.
- *Why 409 for approving an already-approved request?* The request is valid, but it conflicts with the current state of the data.
- *Why does the approve query say `AND status = 'pending'`?* If two managers click at the same moment, only the first update changes a row.
- *Why a window function and not `GROUP BY`?* `GROUP BY` collapses rows, but I need to keep each employee's row while comparing them to their department.
- *What does `ON DELETE CASCADE` do here?* Deleting an employee also deletes their leave and attendance rows; deleting a manager just sets their team's `manager_id` to NULL.

## API

| Method | URL | Purpose | Success code |
|--------|-----|---------|--------------|
| GET | `/api/health` | Checks the server and the database connection | 200 (503 if the database is down) |
| GET | `/api/departments` | List departments (for dropdowns) | 200 |
| GET | `/api/jobs` | List jobs (for dropdowns) | 200 |
| GET | `/api/employees?search=&department=` | List employees; both filters optional | 200 |
| GET | `/api/employees/:id` | One employee | 200 / 404 |
| POST | `/api/employees` | Create an employee | 201 / 400 / 409 |
| PUT | `/api/employees/:id` | Update an employee | 200 / 400 / 404 / 409 |
| DELETE | `/api/employees/:id` | Delete an employee | 200 / 404 |
| POST | `/api/leave/apply` | Apply for leave | 201 / 400 / 404 |
| GET | `/api/leave/employee/:id` | An employee's leave history | 200 / 404 |
| GET | `/api/leave/pending` | All pending requests | 200 |
| PUT | `/api/leave/:id/status` | Body `{"status":"approved"}` or `"rejected"`; pending requests only | 200 / 400 / 404 / 409 |
| GET | `/api/reports/headcount` | Employees per department | 200 |
| GET | `/api/reports/leave-days?month=YYYY-MM` | Approved leave days per employee per month; `month` is optional (omit it for all months) | 200 / 400 |
| GET | `/api/reports/no-leave` | Employees with no leave requests | 200 |
| GET | `/api/reports/top-earners` | Highest-paid employee per department (window function) | 200 |
| GET | `/api/reports/above-average` | Employees paid above their department average (window function) | 200 |

Errors are always JSON like `{"error": "message"}`, with an optional `"details"` list for validation problems.

## Testing

See `docs/test-plan.md` for 15 manual test cases with blank result columns to fill in.

## What I learned / future improvements

**What I learned**
- Designing a normalized (3NF) schema with primary keys, foreign keys, a self-referencing manager column and CHECK/UNIQUE constraints.
- Building a REST API with Express: routing, validation, and using the right HTTP status codes.
- Why parameterized queries (`?` placeholders) prevent SQL injection, and why a connection pool is used.
- SQL joins, `GROUP BY`, `LEFT JOIN ... IS NULL`, and window functions (`RANK() OVER`, `AVG() OVER`).
- Calling an API from the browser with `fetch` and jQuery, and using `textContent`/`.text()` to avoid XSS.
- Validating on both the client (friendly) and the server (the one that really counts).

**Future improvements**
- Login and roles (employee, manager, HR) so only managers can approve leave and only the right manager sees the right requests.
- Leave balances (for example 20 days a year) and a check for overlapping requests.
- Count weekends and public holidays correctly, and split leave that crosses two months in the monthly report.
- Pagination for the employee table, and a department/job management page.
- Automated tests (for example Jest + Supertest) and password hashing once logins exist.
- Mark attendance automatically as `leave` when a request is approved.
