
const API_BASE = '/api/v1';

const PUBLIC_ENDPOINTS = ['/auth/login', '/auth/register'];

export async function apiRequest(method, endpoint, body = null) {
  const token = localStorage.getItem('token');
  const isPublicEndpoint = PUBLIC_ENDPOINTS.includes(endpoint);

  const headers = {};
  const fetchOptions = {
    method,
    headers,
  };

  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  if (!isPublicEndpoint && token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE}${endpoint}`;

  try {
    const response = await fetch(url, fetchOptions);

    if (!response.ok) {
      const errorResponse = await response.json().catch(() => ({}));
      return { error: errorResponse.message || 'API request failed' };
    }

    const data = await response.json();
    return { data };
  } catch (error) {
    return { error: error.message };
  }
}
