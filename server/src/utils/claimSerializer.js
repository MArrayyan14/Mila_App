// T-4.4: the only place that decides which claim details a person may see.
// Contact details stay hidden until the owner accepts a claim (Deliverable 3, section 3.2).
//   toOwnerClaim -> what the LISTING OWNER sees. The claimant's preferredContact only if Accepted.
//   toMyClaim    -> what the CLAIMANT sees. The owner's phone and email only if Accepted.
const iso = (value) => (value ? new Date(value).toISOString() : null);

function toOwnerClaim(row) {
  const claim = {
    claimId: row.claim_id,
    listingId: row.listing_id,
    claimantName: row.claimant_name,
    proofOfOwnership: row.proof_of_ownership,
    supportingPhoto: row.supporting_photo_url,
    status: row.status,
    rejectionReason: row.rejection_reason,
    systemMessage: row.system_message,
    createdAt: iso(row.created_at),
  };
  if (row.status === 'Accepted') claim.preferredContact = row.preferred_contact;
  return claim;
}

function toMyClaim(row) {
  const claim = {
    claimId: row.claim_id,
    status: row.status,
    proofOfOwnership: row.proof_of_ownership,
    supportingPhoto: row.supporting_photo_url,
    preferredContact: row.preferred_contact, // the claimant's own details
    rejectionReason: row.rejection_reason,
    systemMessage: row.system_message,
    createdAt: iso(row.created_at),
    listing: {
      listingId: row.listing_id,
      title: row.title,
      type: row.type,
      status: row.listing_status,
      imageUrl: row.image_url,
      isRemoved: Boolean(row.deleted_at),
      ownerName: row.owner_name,
    },
  };
  if (row.status === 'Accepted') {
    claim.ownerContactNumber = row.owner_contact_number;
    claim.ownerEmail = row.owner_email;
  }
  return claim;
}

module.exports = { toOwnerClaim, toMyClaim };
