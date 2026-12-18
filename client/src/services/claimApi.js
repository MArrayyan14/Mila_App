// Sprint 4: claims, the two-person handover, and "I found this" (all calls to the Express API).
import { api } from '../api.js';

export const submitClaim = (listingId, payload) => api.post(`/listings/${listingId}/claims`, payload);
export const getListingClaims = (listingId) => api.get(`/listings/${listingId}/claims`);
export const acceptClaim = (claimId) => api.put(`/claims/${claimId}/accept`);
export const rejectClaim = (claimId, reason) => api.put(`/claims/${claimId}/reject`, { reason });
export const withdrawClaim = (claimId) => api.put(`/claims/${claimId}/withdraw`);
export const getMyClaims = () => api.get('/users/me/claims');

export const initiateRecovery = (listingId) => api.put(`/listings/${listingId}/recover/initiate`);
export const confirmRecovery = (listingId) => api.put(`/listings/${listingId}/recover/confirm`);
export const declineRecovery = (listingId) => api.put(`/listings/${listingId}/recover/decline`);

export const sendFoundResponse = (listingId, payload) => api.post(`/listings/${listingId}/found-response`, payload);
export const getFoundResponses = (listingId) => api.get(`/listings/${listingId}/responses`);
