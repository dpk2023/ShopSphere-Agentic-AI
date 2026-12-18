import api from './api.js';
// Auth endpoints are not in the backend spec yet. If the server is unreachable we start a clearly-labelled DEMO session
// (emails containing "admin" get the admin role). Real server errors (e.g. 401) are always surfaced.
const demo = (email, name) => ({ token: null, demo: true, user: { id: 'c1', name: name || email.split('@')[0], email, role: /admin/i.test(email) ? 'admin' : 'customer', phone: '', addresses: [] } });
export async function login(email, password) {
  try { const { data } = await api.post('/auth/login', { email, password }); return data; }
  catch (e) { if (e.response) throw e; return demo(email); }
}
export async function register(body) {
  try { const { data } = await api.post('/auth/register', body); return data; }
  catch (e) { if (e.response) throw e; return demo(body.email, body.name); }
}
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data);
