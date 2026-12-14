// US-2.4 (edit part): same form as "Report an item", filled in and with the type locked.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ListingForm from '../components/ListingForm.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ApiError } from '../api.js';
import { getCategories, getListing, getLocations } from '../services/listingApi.js';

export default function EditListing() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([getListing(id), getCategories(), getLocations()])
      .then(([listing, categories, locations]) => { if (!cancelled) setData({ listing, categories, locations }); })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError && err.status === 404 ? 'This listing does not exist.' : err.message);
      });
    return () => { cancelled = true; };
  }, [id]);

  if (error) {
    return (
      <section className="empty-state">
        <h1>Cannot edit this listing</h1>
        <p className="muted">{error}</p>
        <Link className="btn btn-primary" to="/my-listings">Back to My Listings</Link>
      </section>
    );
  }
  if (!data) return <div className="spinner" role="status" aria-label="Loading" />;

  if (!data.listing.isOwner) {
    return (
      <section className="empty-state">
        <h1>Cannot edit this listing</h1>
        <p className="muted">Only the person who created a listing can edit it.</p>
        <Link className="btn btn-primary" to={`/listings/${id}`}>Back to the listing</Link>
      </section>
    );
  }

  return (
    <>
      <div className="page-header">
        <h1>Edit listing</h1>
        <p className="muted">Update the details. The Lost or Found type stays as it is.</p>
      </div>
      <ListingForm
        mode="edit" listing={data.listing} categories={data.categories} locations={data.locations}
        onSaved={(saved) => {
          toast('Listing updated.');
          navigate(`/listings/${saved.listingId}`);
        }}
      />
    </>
  );
}
