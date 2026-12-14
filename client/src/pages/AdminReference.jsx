// US-5.3: add, rename and retire categories or locations. One page, used twice (kind = 'categories' or 'locations').
// Retiring only hides an entry from new listings. Old listings keep showing it.
// The location "Other" is protected on the server and its buttons are disabled here.
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { ApiError } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import { createReference, getReference, renameReference, retireReference } from '../services/adminApi.js';

const NAMES = {
  categories: { title: 'Categories', one: 'category', idKey: 'categoryId', protectOther: false },
  locations: { title: 'Locations', one: 'location', idKey: 'locationId', protectOther: true },
};

export default function AdminReference({ kind }) {
  const { title, one, idKey, protectOther } = NAMES[kind];
  const toast = useToast();
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const [toRetire, setToRetire] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setEntries(null);
    getReference(kind).then(setEntries).catch((err) => setError(err.message));
  }, [kind]);
  useEffect(() => { load(); }, [load]);

  const messageFor = (err) => (err instanceof ApiError && err.data.errors && err.data.errors.name) || err.message;

  const add = async (event) => {
    event.preventDefault();
    setAddError('');
    try {
      await createReference(kind, newName);
      setNewName('');
      toast(`Added the ${one}.`);
      load();
    } catch (err) {
      setAddError(messageFor(err));
    }
  };

  const saveRename = async (entry) => {
    try {
      await renameReference(kind, entry[idKey], draft);
      setEditingId(null);
      toast(`Renamed. Listings that use it show the new name.`);
      load();
    } catch (err) {
      toast(messageFor(err), 'error');
    }
  };

  const retire = async () => {
    setBusy(true);
    try {
      await retireReference(kind, toRetire[idKey]);
      toast(`Retired. It can no longer be chosen for new listings.`);
      setToRetire(null);
      load();
    } catch (err) {
      toast(messageFor(err), 'error');
      setToRetire(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <h1>{title}</h1>
        <p className="muted">Changes apply straight away, with no code change. Retired entries stay on old listings.</p>
      </div>

      <form className="card add-form" onSubmit={add} noValidate>
        <div className="field">
          <label htmlFor="new-name">Add a {one}</label>
          <input id="new-name" type="text" maxLength={100} value={newName} onChange={(e) => setNewName(e.target.value)}
                 aria-invalid={addError ? 'true' : 'false'} />
          {addError && <p className="field-error" role="alert">{addError}</p>}
        </div>
        <button type="submit" className="btn btn-primary">Add {one}</button>
      </form>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!entries && !error && <div className="spinner" role="status" aria-label="Loading" />}

      {entries && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Status</th><th>Listings</th><th>Actions</th></tr></thead>
            <tbody>
              {entries.map((entry) => {
                const locked = protectOther && entry.name === 'Other';
                const editing = editingId === entry[idKey];
                return (
                  <tr key={entry[idKey]} className={entry.isActive ? '' : 'row-retired'}>
                    <td>
                      {editing ? (
                        <input type="text" maxLength={100} value={draft} onChange={(e) => setDraft(e.target.value)}
                               aria-label={`New name for ${entry.name}`} autoFocus />
                      ) : entry.name}
                    </td>
                    <td>{entry.isActive ? 'Active' : 'Retired'}</td>
                    <td>{entry.listingCount}</td>
                    <td>
                      {locked ? (
                        <span className="muted">Always available</span>
                      ) : editing ? (
                        <div className="actions-row tight">
                          <button type="button" className="btn btn-primary btn-small" onClick={() => saveRename(entry)}>Save</button>
                          <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditingId(null)}>Cancel</button>
                        </div>
                      ) : (
                        <div className="actions-row tight">
                          <button type="button" className="btn btn-ghost btn-small"
                                  onClick={() => { setEditingId(entry[idKey]); setDraft(entry.name); }}>Rename</button>
                          {entry.isActive && (
                            <button type="button" className="btn btn-danger-ghost btn-small" onClick={() => setToRetire(entry)}>Retire</button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toRetire)} danger busy={busy} confirmLabel="Retire"
        title={`Retire ${toRetire ? `"${toRetire.name}"` : ''}?`}
        message={`It will no longer appear when someone reports an item. Existing listings keep it.`}
        onCancel={() => setToRetire(null)} onConfirm={retire}
      />
    </>
  );
}
