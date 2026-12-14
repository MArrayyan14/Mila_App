// Admin calls to the Express API (all of these need the Admin role).
import { api } from '../api.js';

export const getDashboard = () => api.get('/admin/dashboard');

// kind is 'categories' or 'locations'
export const getReference = (kind) => api.get(`/admin/${kind}`);
export const createReference = (kind, name) => api.post(`/admin/${kind}`, { name });
export const renameReference = (kind, id, name) => api.put(`/admin/${kind}/${id}`, { name });
export const retireReference = (kind, id) => api.put(`/admin/${kind}/${id}/retire`);

export const getFlagged = () => api.get('/admin/flagged');
export const dismissFlag = (id) => api.put(`/admin/flags/${id}/dismiss`);
export const removeListing = (id) => api.put(`/admin/listings/${id}/remove`);

export const getUsers = ({ search = '', page = 1 } = {}) => {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return api.get(`/admin/users${query ? `?${query}` : ''}`);
};
export const suspendUser = (id) => api.put(`/admin/users/${id}/suspend`);
export const reactivateUser = (id) => api.put(`/admin/users/${id}/reactivate`);
