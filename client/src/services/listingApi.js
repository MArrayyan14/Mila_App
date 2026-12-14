// Every listing-related call to the Express API in one place.
import { api } from '../api.js';
import { filtersToParams } from '../utils/browseParams.js';

export const getCategories = () => api.get('/categories');
export const getLocations = () => api.get('/locations');

export const createListing = (payload) => api.post('/listings', payload);
export const getListing = (id) => api.get(`/listings/${id}`);
export const updateListing = (id, payload) => api.put(`/listings/${id}`, payload);
export const deleteListing = (id) => api.delete(`/listings/${id}`);
export const renewListing = (id) => api.put(`/listings/${id}/renew`);
export const archiveListing = (id) => api.put(`/listings/${id}/archive`);

// status: 'All' or any listing status
export const getMyListings = (status) =>
  api.get(`/users/me/listings${status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : ''}`);

// Sprint 3: Browse and report. filters come from utils/browseParams.js.

export const browseListings = (filters) => {
  const query = filtersToParams(filters).toString();
  return api.get(`/listings${query ? `?${query}` : ''}`);
};

export const flagListing = (id, reason) => api.post(`/listings/${id}/flag`, { reason });
