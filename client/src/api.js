// Small wrapper around fetch for talking to the Express API.
// credentials: 'include' is what makes the browser send the session cookie.
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(status, data) {
    super((data && data.message) || 'Something went wrong. Please try again.');
    this.status = status;
    this.data = data || {};
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError(0, { message: 'Cannot reach the server. Check that the backend is running.' });
  }

  let data = null;
  try {
    data = await response.json();
  } catch (err) {
    // some responses have no body
  }

  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body: body || {} }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
};
