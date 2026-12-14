// Date helpers for listings: "3 days ago", readable dates, and the date + time pickers.

// "just now", "5 minutes ago", "3 days ago" ...
export function relativeTime(value, now = new Date()) {
  const seconds = Math.round((now.getTime() - new Date(value).getTime()) / 1000);
  if (Number.isNaN(seconds)) return '';
  const steps = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [name, size] of steps) {
    if (seconds >= size) {
      const count = Math.floor(seconds / size);
      return `${count} ${name}${count === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
}

export const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

const pad = (n) => String(n).padStart(2, '0');

// Values for <input type="date"> and <input type="time"> use the user's local time.
export const toDateInputValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toTimeInputValue = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// Combines the date and the optional time into one Date. No time chosen means:
// the current time if the date is today (so it is not in the future), otherwise midnight.
export function composeDateTime(date, time, now = new Date()) {
  if (!date) return null;
  const clock = time || (date === toDateInputValue(now) ? toTimeInputValue(now) : '00:00');
  const result = new Date(`${date}T${clock}`);
  return Number.isNaN(result.getTime()) ? null : result;
}
