import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || '';
export const WS_BASE_URL =
  import.meta.env.VITE_WS_URL ||
  `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('krikbuzz_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.error ||
      error?.message ||
      'Network error. Please check your connection.';
    const enriched = new Error(message);
    enriched.status = error?.response?.status;
    enriched.code = error?.response?.data?.code;
    enriched.details = error?.response?.data?.details;
    return Promise.reject(enriched);
  }
);

export const authApi = {
  signup: (payload) => api.post('/auth/signup', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const matchApi = {
  listMatches: () => api.get('/matches').then((r) => r.data),
  getMatch: (matchId) => api.get(`/matches/${matchId}`).then((r) => r.data),
  getBallsSince: (matchId, since = 0) =>
    api.get(`/matches/${matchId}/balls`, { params: { since } }).then((r) => r.data),
  getLeaderboard: (matchId) => api.get(`/matches/${matchId}/leaderboard`).then((r) => r.data),
  getMyPredictions: (matchId) =>
    api.get(`/matches/${matchId}/predictions/me`).then((r) => r.data),
  submitPrediction: (matchId, payload) =>
    api.post(`/matches/${matchId}/predictions`, payload).then((r) => r.data),
  getChat: (matchId, limit = 60) =>
    api.get(`/matches/${matchId}/chat`, { params: { limit } }).then((r) => r.data),
  sendChat: (matchId, text) => api.post(`/matches/${matchId}/chat`, { text }).then((r) => r.data),
  askMatch: (matchId, question) =>
    api.post(`/matches/${matchId}/ask`, { question }).then((r) => r.data),
  getSummaries: (matchId) => api.get(`/matches/${matchId}/summaries`).then((r) => r.data),
  simulate: (matchId, payload = { count: 1 }) =>
    api.post(`/matches/${matchId}/simulate`, payload).then((r) => r.data),
};

export const adminApi = {
  getOverview: () => api.get('/admin/overview').then((r) => r.data),
  controlSimulator: (payload) => api.post('/admin/simulator/control', payload).then((r) => r.data),
};

export default api;
