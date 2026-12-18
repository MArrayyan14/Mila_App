// US-4.9: the owner of a Lost listing reads the "I found this" messages.
import { useEffect, useState } from 'react';
import { getFoundResponses } from '../services/claimApi.js';
import { relativeTime } from '../utils/time.js';

export default function FoundResponsesPanel({ listing }) {
  const [responses, setResponses] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getFoundResponses(listing.listingId).then(setResponses).catch((err) => setError(err.message));
  }, [listing.listingId]);

  if (error) return <div className="alert alert-error" role="alert">{error}</div>;
  if (!responses) return <div className="spinner" role="status" aria-label="Loading responses" />;
  if (responses.length === 0) {
    return <p className="muted">No one has said they found this yet. You will be notified when someone does.</p>;
  }

  return (
    <ul className="claim-list">
      {responses.map((r) => (
        <li key={r.responseId} className="claim-card">
          <div className="claim-head">
            <strong>{r.responderName}</strong>
            <span className="muted">{relativeTime(r.createdAt)}</span>
          </div>
          <p className="claim-proof">{r.message}</p>
          <div className="contact-box"><strong>Contact {r.responderName}:</strong> {r.preferredContact}</div>
        </li>
      ))}
    </ul>
  );
}
