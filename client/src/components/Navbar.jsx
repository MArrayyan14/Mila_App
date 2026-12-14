// Top bar shown on every logged-in page: logo, search, + New Listing, notifications, Profile, Logout.
// The search box is the "persistent search bar" of Milestone 2: it always sends you to Browse
// with the words in the address, keeping any filters you already chose.
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import NotificationBell from './NotificationBell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  // On Browse the box shows the current search; everywhere else it starts empty.
  const onBrowse = location.pathname === '/';
  const currentSearch = params.get('search') || '';
  const [query, setQuery] = useState(onBrowse ? currentSearch : '');

  // Keeps the box in step when the address changes (for example "Clear all filters" or the Back button).
  useEffect(() => {
    setQuery(onBrowse ? currentSearch : '');
  }, [onBrowse, currentSearch]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const next = new URLSearchParams(onBrowse ? params : '');
    if (query.trim()) next.set('search', query.trim());
    else next.delete('search');
    next.delete('page'); // a new search starts on page 1
    navigate({ pathname: '/', search: next.toString() });
  };

  return (
    <header className="navbar">
      <Link to="/" className="logo">Mila?</Link>

      <form className="nav-search" onSubmit={handleSearch} role="search">
        <input
          type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search lost and found items" aria-label="Search listings"
        />
      </form>

      <nav className="nav-links">
        <Link to="/listings/new" className="btn btn-primary btn-small">+ New Listing</Link>
        <NavLink to="/my-listings" className="nav-link">My Listings</NavLink>
        {user && user.role === 'Admin' && <NavLink to="/admin" className="nav-link">Admin</NavLink>}
        <NotificationBell />
        <NavLink to="/profile" className="nav-link">{user ? user.fullName.split(' ')[0] : 'Profile'}</NavLink>
        <button type="button" className="btn btn-ghost btn-small" onClick={handleLogout}>Log out</button>
      </nav>
    </header>
  );
}
