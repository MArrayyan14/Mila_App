// The red "Lost" / green "Found" badge shown wherever a listing appears.
export default function TypeBadge({ type }) {
  return <span className={`badge ${type === 'Lost' ? 'badge-lost' : 'badge-found'}`}>{type}</span>;
}
