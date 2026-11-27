// US-2.1: the "+ New Listing" page.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ListingForm from '../components/ListingForm.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getCategories, getLocations } from '../services/listingApi.js';

export default function NewListing() {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getCategories(), getLocations()])
      .then(([categories, locations]) => setRefs({ categories, locations }))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <>
      <div className="page-header">
        <h1>Report an item</h1>
        <p className="muted">Tell the campus what you lost or found. Details help the right person recognise it.</p>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!refs && !error && <div className="spinner" role="status" aria-label="Loading" />}
      {refs && (
        <ListingForm
          mode="create" categories={refs.categories} locations={refs.locations}
          onSaved={(saved) => {
            toast('Your listing is live.');
            navigate(`/listings/${saved.listingId}`);
          }}
        />
      )}
    </>
  );
}
