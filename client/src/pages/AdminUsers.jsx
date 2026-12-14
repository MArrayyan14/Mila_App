// US-5.7: find users, suspend or reactivate them. A suspended user is logged out and cannot log in.
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Pagination from '../components/Pagination.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getUsers, reactivateUser, suspendUser } from '../services/adminApi.js';
import { formatDate } from '../utils/time.js';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [toSuspend, setToSuspend] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getUsers({ search: submitted, page }).then((data) => { setResult(data); setError(''); }).catch((err) => setError(err.message));
  }, [submitted, page]);
  useEffect(() => { load(); }, [load]);

  const suspend = async () => {
    setBusy(true);
    try {
      await suspendUser(toSuspend.userId);
      toast(`${toSuspend.fullName} was suspended and logged out.`);
      setToSuspend(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
      setToSuspend(null);
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async (target) => {
    try {
      await reactivateUser(target.userId);
      toast(`${target.fullName} can log in again.`);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const statusOf = (u) => (u.isSuspended ? 'Suspended' : u.isVerified ? 'Active' : 'Not verified');

  return (
    <>
      <div className="page-header">
        <h1>Users</h1>
        <p className="muted">Search by name or email. You can suspend students and staff, but not administrators.</p>
      </div>

      <form className="inline-search" role="search"
            onSubmit={(e) => { e.preventDefault(); setPage(1); setSubmitted(search); }}>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
               placeholder="Name or email" aria-label="Search users" />
        <button type="submit" className="btn btn-ghost btn-small">Search</button>
      </form>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!result && !error && <div className="spinner" role="status" aria-label="Loading" />}

      {result && result.items.length === 0 && (
        <section className="card empty-state"><h2>No users found</h2></section>
      )}

      {result && result.items.length > 0 && (
        <>
          <p className="muted">{result.totalResults} {result.totalResults === 1 ? 'user' : 'users'}</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
              <tbody>
                {result.items.map((u) => {
                  const protectedUser = u.role === 'Admin' || (me && u.userId === me.userId);
                  return (
                    <tr key={u.userId} className={u.isSuspended ? 'row-retired' : ''}>
                      <td>{u.fullName}</td>
                      <td>{u.universityEmail}</td>
                      <td>{u.role}</td>
                      <td>{statusOf(u)}</td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td>
                        {protectedUser ? <span className="muted">Not available</span>
                          : u.isSuspended
                            ? <button type="button" className="btn btn-ghost btn-small" onClick={() => reactivate(u)}>Reactivate</button>
                            : <button type="button" className="btn btn-danger-ghost btn-small" onClick={() => setToSuspend(u)}>Suspend</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={result.page} totalPages={result.totalPages} onChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(toSuspend)} danger busy={busy} confirmLabel="Suspend"
        title={`Suspend ${toSuspend ? toSuspend.fullName : ''}?`}
        message="They will be logged out right away and cannot log in until you reactivate them."
        onCancel={() => setToSuspend(null)} onConfirm={suspend}
      />
    </>
  );
}
