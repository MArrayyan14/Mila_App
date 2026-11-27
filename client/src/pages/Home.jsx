// Welcome page after login. The Browse page replaces the empty area in Sprint 3.
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Home() {
  const { user } = useAuth();

  return (
    <>
      <div className="page-header">
        <h1>Welcome, {user.fullName.split(' ')[0]}</h1>
        <p className="muted">Report what you lost or found, and check what others have posted.</p>
      </div>

      <section className="card empty-state">
        <h2>No listings yet</h2>
        <p className="muted">
          Reported items will show up here, newest first. Browsing and search arrive in Sprint 3.
        </p>
        <div className="actions-row actions-center">
          <Link className="btn btn-primary" to="/listings/new">+ New Listing</Link>
          <Link className="btn btn-ghost" to="/my-listings">My Listings</Link>
        </div>
      </section>
    </>
  );
}
