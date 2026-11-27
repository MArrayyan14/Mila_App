// Shows where a listing is in its life: Active, Pending Claim, Claimed, ...
export default function StatusBadge({ status }) {
  const slug = status.toLowerCase().replace(/[^a-z]+/g, '-');
  return <span className={`status-badge status-${slug}`}>{status}</span>;
}
