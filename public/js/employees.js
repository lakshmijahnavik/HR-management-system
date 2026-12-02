// employees.js - the Employees page (index.html).
// Uses jQuery ($) for finding elements, reacting to typing/clicking, and the list request.
// "$(function () {...})" means: run this once the page's HTML has finished loading.

let editingId = null;     // null = the form ADDS an employee; a number = it EDITS that employee
let currentRows = [];     // the employees currently shown (so Edit can fill the form from them)
let searchTimer = null;   // used to wait until the user stops typing

$(function () {
  loadDropdowns().then(loadEmployees);

  // --- search box: reload the table shortly after the user stops typing ---
  // Without the 300 ms wait we would call the API on every single keystroke.
  $('#search').on('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadEmployees, 300);
  });

  // --- department filter: reload as soon as another option is chosen ---
  $('#departmentFilter').on('change', loadEmployees);

  // --- form buttons ---
  $('#employeeForm').on('submit', saveEmployee);
  $('#cancelEdit').on('click', resetForm);

  // --- Edit / Delete buttons are created later by JavaScript, so we listen on the
  //     <tbody> (which always exists) and check which button was clicked.
  //     This trick is called "event delegation".
  $('#employeeTable tbody').on('click', '.edit-btn', function () {
    startEdit(Number($(this).data('id')));
  });
  $('#employeeTable tbody').on('click', '.delete-btn', function () {
    deleteEmployee(Number($(this).data('id')));
  });
});

// ---------- Fill the department / job / manager dropdowns ----------
async function loadDropdowns() {
  const [depts, jobs, emps] = await Promise.all([
    api('GET', '/departments'),
    api('GET', '/jobs'),
    api('GET', '/employees')
  ]);
  if (!depts.ok || !jobs.ok || !emps.ok) {
    showMessage('error', 'Could not load dropdown data: ' + errorText(depts.data));
    return;
  }

  // Remember the current choices so reloading does not wipe them
  const keepFilter = $('#departmentFilter').val();
  const keepManager = $('#manager_id').val();

  $('#departmentFilter').empty().append($('<option>').val('').text('All departments'));
  $('#department_id').empty().append($('<option>').val('').text('-- choose --'));
  depts.data.forEach(function (d) {
    $('#departmentFilter').append($('<option>').val(d.department_id).text(d.department_name));
    $('#department_id').append($('<option>').val(d.department_id).text(d.department_name));
  });

  $('#job_id').empty().append($('<option>').val('').text('-- choose --'));
  jobs.data.forEach(function (j) {
    $('#job_id').append($('<option>').val(j.job_id).text(j.job_title));
  });

  $('#manager_id').empty().append($('<option>').val('').text('No manager'));
  emps.data.forEach(function (e) {
    $('#manager_id').append($('<option>').val(e.employee_id).text(e.first_name + ' ' + e.last_name));
  });

  $('#departmentFilter').val(keepFilter);
  $('#manager_id').val(keepManager);
}

// ---------- Load the table (this is the jQuery search + filter) ----------
function loadEmployees() {
  // Build the query string: /api/employees?search=...&department=...
  // jQuery adds the "?" and encodes special characters for us.
  const params = {
    search: $('#search').val().trim(),
    department: $('#departmentFilter').val()
  };

  $.getJSON('/api/employees', params)
    .done(function (rows) {
      currentRows = rows;
      renderTable(rows);
    })
    .fail(function () {
      showMessage('error', 'Could not load employees. Is the server running?');
    });
}

function renderTable(rows) {
  const $body = $('#employeeTable tbody').empty();
  $('#count').text(rows.length + (rows.length === 1 ? ' employee' : ' employees'));

  if (rows.length === 0) {
    $body.append($('<tr>').append($('<td colspan="8" class="empty">').text('No employees found')));
    return;
  }

  rows.forEach(function (e) {
    // .text() (not .html()) means a name like "<script>" is shown as text, never run
    const $tr = $('<tr>');
    $tr.append($('<td>').text(e.employee_id));
    $tr.append($('<td>').text(e.first_name + ' ' + e.last_name));
    $tr.append($('<td>').text(e.email));
    $tr.append($('<td>').text(e.department_name));
    $tr.append($('<td>').text(e.job_title));
    $tr.append($('<td>').text(formatMoney(e.salary)));
    $tr.append($('<td>').text(e.hire_date));

    const $actions = $('<td class="actions">');
    $actions.append($('<button type="button" class="small edit-btn">').data('id', e.employee_id).text('Edit'));
    $actions.append($('<button type="button" class="small danger delete-btn">').data('id', e.employee_id).text('Delete'));
    $tr.append($actions);

    $body.append($tr);
  });
}

// ---------- Validation (the server checks again - never trust only the browser) ----------
function validateForm(v) {
  const errors = [];
  if (!v.first_name) errors.push('First name is required');
  if (!v.last_name) errors.push('Last name is required');
  if (!v.email) errors.push('Email is required');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.push('Email format is invalid');
  if (v.phone && !/^\d{7,15}$/.test(v.phone)) errors.push('Phone must be 7 to 15 digits');
  if (!v.hire_date) errors.push('Hire date is required');
  if (v.salary === '' || isNaN(Number(v.salary)) || Number(v.salary) <= 0) errors.push('Salary must be greater than 0');
  if (!v.job_id) errors.push('Please choose a job');
  if (!v.department_id) errors.push('Please choose a department');
  return errors;
}

// ---------- Add or update ----------
async function saveEmployee(event) {
  event.preventDefault();                      // stop the browser's normal form submit/reload

  const values = {
    first_name: $('#first_name').val().trim(),
    last_name: $('#last_name').val().trim(),
    email: $('#email').val().trim(),
    phone: $('#phone').val().trim(),
    hire_date: $('#hire_date').val(),
    salary: $('#salary').val(),
    job_id: $('#job_id').val(),
    department_id: $('#department_id').val(),
    manager_id: $('#manager_id').val()
  };

  const errors = validateForm(values);
  if (errors.length > 0) {
    showMessage('error', errors.join('. '));
    return;
  }

  $('#saveBtn').prop('disabled', true);        // stop double-clicks
  const result = editingId === null
    ? await api('POST', '/employees', values)
    : await api('PUT', '/employees/' + editingId, values);
  $('#saveBtn').prop('disabled', false);

  if (!result.ok) {
    showMessage('error', errorText(result.data));   // e.g. "email already exists"
    return;
  }
  showMessage('success', result.data.message);
  resetForm();
  await loadDropdowns();     // the manager list may have changed
  loadEmployees();
}

// ---------- Edit: copy the row's values into the form ----------
function startEdit(id) {
  const e = currentRows.find(function (row) { return row.employee_id === id; });
  if (!e) return;
  editingId = id;
  $('#first_name').val(e.first_name);
  $('#last_name').val(e.last_name);
  $('#email').val(e.email);
  $('#phone').val(e.phone || '');
  $('#hire_date').val(e.hire_date);
  $('#salary').val(e.salary);
  $('#job_id').val(e.job_id);
  $('#department_id').val(e.department_id);
  $('#manager_id').val(e.manager_id || '');
  $('#formTitle').text('Edit Employee #' + id);
  $('#saveBtn').text('Save Changes');
  $('#cancelEdit').show();
  window.scrollTo({ top: 0, behavior: 'smooth' });   // bring the form into view
}

function resetForm() {
  editingId = null;
  $('#employeeForm')[0].reset();
  $('#formTitle').text('Add Employee');
  $('#saveBtn').text('Add Employee');
  $('#cancelEdit').hide();
}

// ---------- Delete ----------
async function deleteEmployee(id) {
  if (!confirm('Delete employee #' + id + '? Their leave and attendance records will be deleted too.')) return;
  const result = await api('DELETE', '/employees/' + id);
  if (!result.ok) {
    showMessage('error', errorText(result.data));
    return;
  }
  showMessage('success', result.data.message);
  if (editingId === id) resetForm();
  await loadDropdowns();
  loadEmployees();
}
