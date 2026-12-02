// common.js - helpers shared by every page. Loaded BEFORE the page's own script.

// ---------- 1. Navigation bar ----------
// We write the nav once here instead of copy-pasting it into every HTML file.
// To add a page to the menu, add one line to this list.
const NAV_LINKS = [
  { href: '/index.html',   label: 'Employees' },
  { href: '/leave.html',   label: 'Apply Leave' },
  { href: '/manager.html', label: 'Manager' },
  { href: '/reports.html', label: 'Reports' }
];

function buildNavbar() {
  const nav = document.getElementById('navbar');
  if (!nav) return;
  // "/" and "/index.html" are the same page
  const current = location.pathname === '/' ? '/index.html' : location.pathname;

  let html = '<span class="brand">HR System</span>';
  for (const link of NAV_LINKS) {
    const active = link.href === current ? ' class="active"' : '';
    html += `<a href="${link.href}"${active}>${link.label}</a>`;
  }
  nav.className = 'navbar';
  nav.innerHTML = html;
}
document.addEventListener('DOMContentLoaded', buildNavbar);

// ---------- 2. Talking to the API ----------
// api('POST', '/leave/apply', {...}) -> { ok: true/false, status: 201, data: {...} }
// Wrapping fetch() here means every page handles errors the same way.
async function api(method, url, body) {
  const options = { method: method, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);          // turn the JS object into JSON text
  }

  let response;
  try {
    response = await fetch('/api' + url, options);
  } catch (err) {
    // fetch only throws when the server cannot be reached at all
    return { ok: false, status: 0, data: { error: 'Cannot reach the server. Is it running?' } };
  }

  let data = {};
  try { data = await response.json(); } catch (err) { /* empty body is fine */ }
  return { ok: response.ok, status: response.status, data: data };
}

// Turns an API error object into one readable sentence.
function errorText(data) {
  if (data && data.details && data.details.length) {
    return data.error + ': ' + data.details.join('. ');
  }
  return (data && data.error) || 'Unknown error';
}

// ---------- 3. Success / error message box ----------
let messageTimer = null;
function showMessage(type, text) {                // type is 'success' or 'error'
  const box = document.getElementById('message');
  if (!box) return;
  box.textContent = text;                         // textContent is safe (no HTML injection)
  box.className = 'message ' + type;
  clearTimeout(messageTimer);
  if (type === 'success') {                       // success messages fade away, errors stay
    messageTimer = setTimeout(() => { box.className = 'message'; }, 5000);
  }
}

// ---------- 4. Small formatting helpers ----------
// Today as YYYY-MM-DD in the user's local time (used as the min date on forms)
function todayString() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + month + '-' + day;
}

function formatMoney(amount) {
  return Number(amount).toLocaleString('en-IN');
}
