// utils.js - small helper functions used by more than one route file.

// Returns true only for real dates written as YYYY-MM-DD (e.g. rejects 2026-02-31)
function isValidDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(text + 'T00:00:00Z');
  // If the date rolled over (Feb 31 -> Mar 3), converting back gives a different text
  return !isNaN(d) && d.toISOString().slice(0, 10) === text;
}

// Today's date as YYYY-MM-DD using the server's local time
function todayString() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// True if value is a whole number greater than 0 (works for "5" and 5)
function isPositiveInt(value) {
  return /^\d+$/.test(String(value)) && Number(value) > 0;
}

// One place to answer "something unexpected broke" with status 500.
// We log the real error for ourselves but do not leak details to the browser.
function sendServerError(res, err) {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
}

module.exports = { isValidDate, todayString, isPositiveInt, sendServerError };
