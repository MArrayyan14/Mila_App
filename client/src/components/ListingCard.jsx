// One listing as a card: thumbnail (or icon), badges, title, category, location, time.
// Anything passed as children (for example action buttons) appears at the bottom.
import { Link } from 'react-router-dom';
import TypeBadge from './TypeBadge.jsx';
import StatusBadge from './StatusBadge.jsx';
import PlaceholderIcon from './PlaceholderIcon.jsx';
import { relativeTime } from '../utils/time.js';
import { locationLabel } from '../utils/listing.js';

export default function ListingCard({ listing, showStatus = false, layout = 'row', children }) {
  return (
    <article className={`listing-card${layout === 'grid' ? ' card-grid' : ''}`}>
      <Link to={`/listings/${listing.listingId}`} className="listing-thumb" aria-label={`Open ${listing.title}`}>
        {listing.imageUrl ? (
          <img src={listing.imageUrl} alt="" loading="lazy" />
        ) : (
          <PlaceholderIcon />
        )}
      </Link>

      <div className="listing-body">
        <div className="badge-row">
          <TypeBadge type={listing.type} />
          {showStatus && <StatusBadge status={listing.status} />}
        </div>
        <h3 className="listing-title">
          <Link to={`/listings/${listing.listingId}`}>{listing.title}</Link>
        </h3>
        <div className="listing-meta">
          <span className="tag">{listing.categoryName}</span>
          <span>{locationLabel(listing)}</span>
          <span>{relativeTime(listing.createdAt)}</span>
        </div>
        {children}
      </div>
    </article>
  );
}
