const API_BASE = import.meta.env.VITE_API_URL || '/api';

const TOKEN_KEY = 'sweety_token';
const USER_KEY = 'sweety_user';

export function getStoredAuth() {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return { token: null, user: null };
  try {
    return { token, user: JSON.parse(rawUser) };
  } catch {
    return { token: null, user: null };
  }
}

export function setStoredAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, options = {}) {
  const { token } = getStoredAuth();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getReadings: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/readings${qs ? `?${qs}` : ''}`);
  },
  createReading: (payload) =>
    request('/readings', { method: 'POST', body: JSON.stringify(payload) }),
  updateReading: (id, payload) =>
    request(`/readings/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteReading: (id) =>
    request(`/readings/${id}`, { method: 'DELETE' }),
  getReports: (date) =>
    request(`/reports?date=${encodeURIComponent(date)}`),
};
