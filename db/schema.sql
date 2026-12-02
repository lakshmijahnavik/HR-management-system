-- =====================================================================
-- schema.sql  -  creates the HR database and its 5 tables
-- Run this FIRST, then seed.sql.   Safe to re-run (it drops old tables).
--
-- 3NF in plain words:
--   * every column holds one single value (no lists in a cell)
--   * every column depends only on its own table's primary key
--   * department / job details live in their own tables and employees
--     just point to them with a foreign key (no repeated text)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS hr_system
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hr_system;

-- Drop children first, parents last (foreign keys would block otherwise)
DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS leave_requests;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS jobs;
DROP TABLE IF EXISTS departments;

-- ---------------------------------------------------------------------
-- departments: one row per department
-- ---------------------------------------------------------------------
CREATE TABLE departments (
  department_id   INT AUTO_INCREMENT PRIMARY KEY,
  department_name VARCHAR(100) NOT NULL UNIQUE,
  location        VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- jobs: job titles and the salary range allowed for each
-- ---------------------------------------------------------------------
CREATE TABLE jobs (
  job_id     INT AUTO_INCREMENT PRIMARY KEY,
  job_title  VARCHAR(100) NOT NULL UNIQUE,
  min_salary DECIMAL(10,2) NOT NULL,
  max_salary DECIMAL(10,2) NOT NULL,
  CONSTRAINT chk_job_min_positive CHECK (min_salary > 0),
  CONSTRAINT chk_job_range        CHECK (max_salary >= min_salary)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- employees: manager_id points back to employees (self-reference).
-- A manager is just another employee, so the top boss has manager_id NULL.
-- ---------------------------------------------------------------------
CREATE TABLE employees (
  employee_id   INT AUTO_INCREMENT PRIMARY KEY,
  first_name    VARCHAR(50)  NOT NULL,
  last_name     VARCHAR(50)  NOT NULL,
  email         VARCHAR(100) NOT NULL UNIQUE,      -- no two employees share an email
  phone         VARCHAR(15),
  hire_date     DATE         NOT NULL,
  salary        DECIMAL(10,2) NOT NULL,
  job_id        INT NOT NULL,
  department_id INT NOT NULL,
  manager_id    INT NULL,
  CONSTRAINT chk_salary_positive CHECK (salary > 0),
  -- RESTRICT: you cannot delete a job/department that still has employees
  CONSTRAINT fk_emp_job  FOREIGN KEY (job_id)        REFERENCES jobs(job_id)               ON DELETE RESTRICT,
  CONSTRAINT fk_emp_dept FOREIGN KEY (department_id) REFERENCES departments(department_id) ON DELETE RESTRICT,
  -- SET NULL: if a manager is deleted, their team simply has no manager
  CONSTRAINT fk_emp_mgr  FOREIGN KEY (manager_id)    REFERENCES employees(employee_id)     ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- leave_requests: one row per leave application
-- ---------------------------------------------------------------------
CREATE TABLE leave_requests (
  leave_id    INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  reason      VARCHAR(255) NOT NULL,
  status      ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  applied_on  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_leave_dates CHECK (end_date >= start_date),
  -- CASCADE: deleting an employee also deletes their leave requests
  CONSTRAINT fk_leave_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON DELETE CASCADE,
  INDEX idx_leave_status (status)                  -- speeds up "all pending requests"
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- attendance: one row per employee per day
-- ---------------------------------------------------------------------
CREATE TABLE attendance (
  attendance_id   INT AUTO_INCREMENT PRIMARY KEY,
  employee_id     INT NOT NULL,
  attendance_date DATE NOT NULL,
  status          ENUM('present','absent','leave') NOT NULL,
  CONSTRAINT fk_att_emp FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON DELETE CASCADE,
  -- an employee can only have ONE attendance row per day
  CONSTRAINT uq_att_emp_date UNIQUE (employee_id, attendance_date)
) ENGINE=InnoDB;
