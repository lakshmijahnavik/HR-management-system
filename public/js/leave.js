// leave.js - the Apply Leave page (leave.html). Plain JavaScript, no jQuery.

const employeeSelect = document.getElementById('employee_id');
const startInput = document.getElementById('start_date');
const endInput = document.getElementById('end_date');
const reasonInput = document.getElementById('reason');

// Run when the page has loaded
document.addEventListener('DOMContentLoaded', async function () {
  // The date pickers cannot go before today (the server enforces this too)
  startInput.min = todayString();
  endInput.min = todayString();

  await loadEmployees();

  employeeSelect.addEventListener('change', loadHistory);   // show history of the chosen person
  document.getElementById('leaveForm').addEventListener('submit', submitLeave);
});

// Fill the employee dropdown
async function loadEmployees() {
  const result = await api('GET', '/employees');
  if (!result.ok) {
    showMessage('error', errorText(result.data));
    return;
  }
  employeeSelect.innerHTML = '<option value="">-- choose an employee --</option>';
  result.data.forEach(function (e) {
    const option = document.createElement('option');
    option.value = e.employee_id;
    option.textContent = e.first_name + ' ' + e.last_name + ' (' + e.department_name + ')';
    employeeSelect.appendChild(option);
  });
}

// Show the selected employee's past requests
async function loadHistory() {
  const body = document.querySelector('#historyTable tbody');
  body.innerHTML = '';

  if (!employeeSelect.value) return;

  const result = await api('GET', '/leave/employee/' + employeeSelect.value);
  if (!result.ok) {
    showMessage('error', errorText(result.data));
    return;
  }
  if (result.data.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="empty">No leave requests yet</td></tr>';
    return;
  }

  result.data.forEach(function (l) {
    const tr = document.createElement('tr');
    // Each cell is filled with textContent so nothing typed by a user can inject HTML
    const cells = [l.start_date, l.end_date, l.days, l.reason];
    cells.forEach(function (text) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.appendChild(td);
    });

    const statusTd = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'badge ' + l.status;      // colours come from the CSS class
    badge.textContent = l.status;
    statusTd.appendChild(badge);
    tr.appendChild(statusTd);

    const appliedTd = document.createElement('td');
    appliedTd.textContent = l.applied_on.slice(0, 10);
    tr.appendChild(appliedTd);

    body.appendChild(tr);
  });
}

// Submit the form
async function submitLeave(event) {
  event.preventDefault();

  const employee_id = employeeSelect.value;
  const start_date = startInput.value;
  const end_date = endInput.value;
  const reason = reasonInput.value.trim();

  // Quick checks in the browser (the server validates everything again)
  const errors = [];
  if (!employee_id) errors.push('Please choose an employee');
  if (!start_date) errors.push('Start date is required');
  if (!end_date) errors.push('End date is required');
  if (start_date && start_date < todayString()) errors.push('Start date cannot be in the past');
  if (start_date && end_date && end_date < start_date) errors.push('End date cannot be before the start date');
  if (!reason) errors.push('Reason is required');
  if (errors.length > 0) {
    showMessage('error', errors.join('. '));
    return;
  }

  const button = document.getElementById('submitBtn');
  button.disabled = true;
  const result = await api('POST', '/leave/apply', { employee_id, start_date, end_date, reason });
  button.disabled = false;

  if (!result.ok) {
    showMessage('error', errorText(result.data));
    return;
  }
  showMessage('success', result.data.message);

  // Clear everything except the chosen employee, then refresh their history
  startInput.value = '';
  endInput.value = '';
  reasonInput.value = '';
  loadHistory();
}
