# Test Plan - HR Leave & Employee Management System

**How to use this file:** run each test, then fill in the **Actual result** and **Status** (Pass / Fail) columns yourself.

**Before you start**
1. Reset the data so every test begins from the same state: run `db/schema.sql`, then `db/seed.sql`.
2. Start the app with `npm start` and open `http://localhost:3000`.
3. For dates marked *future date*, use any date after today (the examples assume today is 2026-11-18).
4. Tests marked **(API)** cannot be done in the browser because the form blocks the bad input first. Use the curl commands in the section below, or Postman.

| ID | Scenario | Input | Expected result | Actual result | Status |
|----|----------|-------|-----------------|---------------|--------|
| TC-01 | Health check with MySQL running | Open `http://localhost:3000/api/health` in the browser | HTTP 200 and `{"status":"ok","database":"connected"}`. | | |
| TC-02 | Add an employee with valid data | Employees page form: First name `Zed`, Last name `Tester`, Email `zed@company.com`, Phone `9822222222`, Hire date `2026-11-10`, Salary `60000`, Job `Software Engineer`, Department `Engineering`, Manager `Priya Nair` | Green message "Employee created". Table shows 21 employees and includes Zed Tester. | | |
| TC-03 | Add an employee with all fields empty | Leave every field blank, click **Add Employee** | Red message listing the missing fields (first name, last name, email, hire date, salary, job, department). No employee is added. | | |
| TC-04 | Duplicate email | Add an employee using email `rajesh.mehta@company.com` (already in the seed data), other fields valid | Red message "An employee with this email already exists" (HTTP 409). No employee is added. | | |
| TC-05 | Negative or zero salary | Valid form but Salary `-500` (then try `0`) | Red message "Salary must be greater than 0". No employee is added. | | |
| TC-06 | Salary outside the allowed range for the job | Valid form, Job `Software Engineer` (range 40000-120000), Salary `500000` | Red message "Salary must be between 40000.00 and 120000.00 for this job". No employee is added. | | |
| TC-07 | Invalid hire date **(API)** | `POST /api/employees` with `"hire_date":"2026-02-31"` and all other fields valid | HTTP 400 with "Hire date must be a valid date (YYYY-MM-DD)". | | |
| TC-08 | Search employees | Type `ana` in the search box, then type `zzzz` | `ana` shows only Ananya Iyer (1 employee). `zzzz` shows "No employees found" and "0 employees". | | |
| TC-09 | Filter by department | Choose `Sales` in the department filter | Exactly 4 employees: Vikram Singh, Deepak Gupta, Pooja Mishra, Rahul Khanna. Choosing "All departments" shows all 20 again. | | |
| TC-10 | Apply for leave with valid data | Leave page: Employee `Amit Patel`, Start *future date*, End = same or later date, Reason `Family trip` | Green message "Leave request submitted". The new request appears in Amit's history with status `pending`. | | |
| TC-11 | Leave end date before start date | Employee `Amit Patel`, Start `2026-12-20`, End `2026-12-10`, Reason `Trip` | Red message "End date cannot be before the start date". Nothing is saved. | | |
| TC-12 | Leave start date in the past | Employee `Amit Patel`, Start `2020-01-01`, End `2020-01-02`, Reason `Trip` | Red message "Start date cannot be in the past". Nothing is saved. | | |
| TC-13 | Approve a pending request | Manager page: click **Approve** on any pending request | Green message "Leave request approved". The row disappears from the pending list. | | |
| TC-14 | Approve a request that is already approved **(API)** | `PUT /api/leave/1/status` with `{"status":"approved"}` (request 1 is approved in the seed data) | HTTP 409 with "This request is already approved". The status does not change. | | |
| TC-15 | Reports page and month filter | Open the Reports page. In the leave-days report, pick month `2026-11` (use fresh seed data). Then click **Show all months**. Also open `/api/reports/leave-days?month=2026-13`. | All five report tables load. For `2026-11` only two rows appear: Ananya Iyer 2 days and Neha Verma 1 day (approved leave only; pending and rejected are not counted). "Show all months" lists every month again. The `2026-13` URL returns HTTP 400. | | |

## curl commands for the API tests

```bash
# TC-07  invalid hire date (expect HTTP 400)
curl -i -X POST http://localhost:3000/api/employees \
  -H "Content-Type: application/json" \
  -d '{"first_name":"A","last_name":"B","email":"a@b.com","hire_date":"2026-02-31","salary":50000,"job_id":2,"department_id":2}'

# TC-14  approving an already-approved request (expect HTTP 409)
curl -i -X PUT http://localhost:3000/api/leave/1/status \
  -H "Content-Type: application/json" \
  -d '{"status":"approved"}'
```

On Windows PowerShell, use `curl.exe` instead of `curl`, and put the JSON in a file (`-d "@body.json"`) to avoid quoting problems.
