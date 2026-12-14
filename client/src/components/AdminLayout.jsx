// Wraps every /admin page: a small menu on top and the page below.
// The server checks the Admin role on every admin request. This screen only hides the pages
// from other users (they see a message instead of a broken page).
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const LINKS = [
  ['/admin', 'Dashboard', true],
  ['/admin/listings', 'Listings', false],
  ['/admin/flagged', 'Flagged', false],
  ['/admin/categories', 'Categories', false],
  ['/admin/locations', 'Locations', false],
  ['/admin/users', 'Users', false],
];

export default function AdminLayout() {
  const { user } = useAuth();

  if (!user || user.role !== 'Admin') {
    return (
      <section className="empty-state">
        <h1>Administrator access only</h1>
        <p className="muted">You need an administrator account to open this page.</p>
      </section>
    );
  }

  return (
    <>
      <nav className="admin-nav" aria-label="Administrator menu">
        {LINKS.map(([to, label, end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-link${isActive ? ' active' : ''}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
