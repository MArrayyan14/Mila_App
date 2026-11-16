// Top bar shown on every logged-in page: logo, search, + New Listing, Profile, Logout.
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Search is a placeholder until Sprint 3.
  const handleSearch = (event) => {
    event.preventDefault();
    toast('Search arrives in Sprint 3.', 'info');
  };

  return (
    <header className="navbar">
      <Link to="/" className="logo">Mila?</Link>

      <form className="nav-search" onSubmit={handleSearch} role="search">
        <input type="search" placeholder="Search lost and found items" aria-label="Search listings" />
      </form>

      <nav className="nav-links">
        <Link to="/listings/new" className="btn btn-primary btn-small">+ New Listing</Link>
        <NavLink to="/profile" className="nav-link">{user ? user.fullName.split(' ')[0] : 'Profile'}</NavLink>
        <button type="button" className="btn btn-ghost btn-small" onClick={handleLogout}>Log out</button>
      </nav>
    </header>
  );
}
