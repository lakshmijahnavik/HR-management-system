// manager.js - the Manager page (manager.html). Plain JavaScript.
// Lists pending leave requests with Approve / Reject buttons.

const tableBody = document.querySelector('#pendingTable tbody');

document.addEventListener('DOMContentLoaded', loadPending);

// One click listener on the <tbody> handles every button (event delegation).
tableBody.addEventListener('click', function (event) {
  const button = event.target.closest('button[data-id]');
  if (!button) return;                                   // the click was not on a button
  decide(button.dataset.id, button.dataset.action);      // data-id / data-action set below
});

async function loadPending() {
  const result = await api('GET', '/leave/pending');
  if (!result.ok) {
    showMessage('error', errorText(result.data));
    return;
  }

  tableBody.innerHTML = '';
  if (result.data.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="8" class="empty">No pending requests. All caught up!</td></tr>';
    return;
  }

  result.data.forEach(function (l) {
    const tr = document.createElement('tr');

    const cells = [
      l.first_name + ' ' + l.last_name, l.department_name,
      l.start_date, l.end_date, l.days
    ];
    cells.forEach(function (text) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.appendChild(td);
    });

    const reasonTd = document.createElement('td');
    reasonTd.className = 'wrap';
    reasonTd.textContent = l.reason;
    tr.appendChild(reasonTd);

    const appliedTd = document.createElement('td');
    appliedTd.textContent = l.applied_on.slice(0, 10);
    tr.appendChild(appliedTd);

    // The Approve and Reject buttons remember which request they belong to
    const actionTd = document.createElement('td');
    actionTd.className = 'actions';
    actionTd.appendChild(makeButton('Approve', 'approve', l.leave_id, 'approved'));
    actionTd.appendChild(makeButton('Reject', 'reject', l.leave_id, 'rejected'));
    tr.appendChild(actionTd);

    tableBody.appendChild(tr);
  });
}

function makeButton(label, cssClass, leaveId, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'small ' + cssClass;
  button.textContent = label;
  button.dataset.id = leaveId;          // becomes data-id="12" in the HTML
  button.dataset.action = action;       // "approved" or "rejected"
  return button;
}

async function decide(leaveId, newStatus) {
  const result = await api('PUT', '/leave/' + leaveId + '/status', { status: newStatus });

  if (!result.ok) {
    showMessage('error', errorText(result.data));   // e.g. "already approved"
  } else {
    showMessage('success', result.data.message);
  }
  loadPending();    // refresh either way so the list matches the database
}
