// US-5.1 counters and US-5.2 weekly chart. Every counter card opens the matching list.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard } from '../services/adminApi.js';

const CARDS = [
  ['totalListings', 'Total Listings', '/admin/listings?status=All'],
  ['activeListings', 'Active', '/admin/listings?status=Active'],
  ['pendingClaims', 'Pending Claim', '/admin/listings?status=Pending%20Claim'],
  ['claimedListings', 'Claimed', '/admin/listings?status=Claimed'],
  ['recoveredItems', 'Recovered', '/admin/listings?status=Recovered'],
  ['flaggedItems', 'Flagged', '/admin/flagged'],
];

const DAY = 86400000;
const toKey = (ms) => new Date(ms).toISOString().slice(0, 10);

// The last 8 weeks as bars. Weeks with no listings are shown as 0.
export function buildWeeks(weeklyActivity, now = new Date()) {
  const counts = Object.fromEntries(weeklyActivity.map((w) => [w.week, w.listingsCreated]));
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let latest = todayUtc - ((new Date(todayUtc).getUTCDay() + 6) % 7) * DAY; // this week's Monday
  const reported = weeklyActivity.map((w) => Date.parse(`${w.week}T00:00:00Z`)).filter((n) => !Number.isNaN(n));
  if (reported.length) latest = Math.max(latest, ...reported);
  return Array.from({ length: 8 }, (_, i) => {
    const key = toKey(latest - (7 - i) * 7 * DAY);
    return { week: key, count: counts[key] || 0 };
  });
}

const weekLabel = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getDashboard().then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert-error" role="alert">{error}</div>;
  if (!data) return <div className="spinner" role="status" aria-label="Loading" />;

  const weeks = buildWeeks(data.weeklyActivity);
  const max = Math.max(1, ...weeks.map((w) => w.count));

  return (
    <>
      <div className="page-header">
        <h1>Dashboard</h1>
        <p className="muted">Select a number to see the listings behind it.</p>
      </div>

      <div className="stat-grid">
        {CARDS.map(([key, label, to]) => (
          <Link key={key} to={to} className="stat-card">
            <span className="stat-number">{data[key]}</span>
            <span className="stat-label">{label}</span>
          </Link>
        ))}
      </div>

      <section className="card">
        <h2>Listings created per week</h2>
        <div className="bar-chart" role="img" aria-label={`Listings created in each of the last 8 weeks: ${weeks.map((w) => `${weekLabel(w.week)}, ${w.count}`).join('; ')}`}>
          {weeks.map((w) => (
            <div key={w.week} className="bar-col">
              <span className="bar-value">{w.count}</span>
              <div className="bar" style={{ height: `${(w.count / max) * 100}%` }} />
              <span className="bar-label">{weekLabel(w.week)}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
