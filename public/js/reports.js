// reports.js - the Reports page (reports.html). Plain JavaScript.
// Each report is: which API URL to call, which table to fill, and which columns to show.

// A column is { key: name of the field in the JSON, label: heading shown, money: true for salaries }
const REPORTS = [
  { url: '/reports/headcount', table: 'headcountTable', columns: [
    { key: 'department_name', label: 'Department' },
    { key: 'headcount', label: 'Employees' }
  ]},
  // url can be a function, so the leave-days URL can include the month chosen on the page
  { url: leaveDaysUrl, table: 'leaveDaysTable', columns: [
    { key: 'month', label: 'Month' },
    { key: 'employee_name', label: 'Employee' },
    { key: 'leave_days', label: 'Approved leave days' }
  ]},
  { url: '/reports/no-leave', table: 'noLeaveTable', columns: [
    { key: 'employee_id', label: 'ID' },
    { key: 'employee_name', label: 'Employee' },
    { key: 'department_name', label: 'Department' },
    { key: 'hire_date', label: 'Hired' }
  ]},
  { url: '/reports/top-earners', table: 'topEarnersTable', columns: [
    { key: 'department_name', label: 'Department' },
    { key: 'employee_name', label: 'Employee' },
    { key: 'job_title', label: 'Job' },
    { key: 'salary', label: 'Salary', money: true }
  ]},
  { url: '/reports/above-average', table: 'aboveAverageTable', columns: [
    { key: 'department_name', label: 'Department' },
    { key: 'employee_name', label: 'Employee' },
    { key: 'salary', label: 'Salary', money: true },
    { key: 'department_average', label: 'Department average', money: true }
  ]}
];

const LEAVE_DAYS_REPORT = REPORTS[1];     // the second report in the list above

// Builds /reports/leave-days or /reports/leave-days?month=2026-11
function leaveDaysUrl() {
  const month = document.getElementById('monthPicker').value;   // "" when nothing is chosen
  return month ? '/reports/leave-days?month=' + encodeURIComponent(month) : '/reports/leave-days';
}

document.addEventListener('DOMContentLoaded', function () {
  REPORTS.forEach(loadReport);       // load all five reports

  // Choosing a month reloads only the leave-days table
  document.getElementById('monthPicker').addEventListener('change', function () {
    loadReport(LEAVE_DAYS_REPORT);
  });
  document.getElementById('allMonthsBtn').addEventListener('click', function () {
    document.getElementById('monthPicker').value = '';
    loadReport(LEAVE_DAYS_REPORT);
  });
});

async function loadReport(report) {
  const table = document.getElementById(report.table);
  const url = typeof report.url === 'function' ? report.url() : report.url;
  const result = await api('GET', url);
  if (!result.ok) {
    showMessage('error', errorText(result.data));
    return;
  }
  drawTable(table, report.columns, result.data);
}

// Builds a <table> from a list of columns and a list of rows.
function drawTable(table, columns, rows) {
  table.innerHTML = '';

  const head = table.createTHead().insertRow();       // header row
  columns.forEach(function (col) {
    const th = document.createElement('th');
    th.textContent = col.label;
    head.appendChild(th);
  });

  const body = table.createTBody();
  if (rows.length === 0) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = columns.length;
    cell.className = 'empty';
    cell.textContent = 'No data';
    return;
  }

  rows.forEach(function (row) {
    const tr = body.insertRow();
    columns.forEach(function (col) {
      const value = row[col.key];
      // textContent (not innerHTML) keeps the page safe from injected HTML
      tr.insertCell().textContent = col.money ? formatMoney(value) : value;
    });
  });
}
