// Pending / Accepted / Rejected / Closed / Withdrawn, in a colour that matches the meaning.
export default function ClaimStatusBadge({ status }) {
  return <span className={`status-badge claim-${status.toLowerCase()}`}>{status}</span>;
}
