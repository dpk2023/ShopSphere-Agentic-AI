import axios from 'axios';
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api', timeout: 6000 });
// Ready for JWT: token is attached when present.
api.interceptors.request.use((c) => { const t = localStorage.getItem('ss_token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
export const errMsg = (e) => e?.response?.data?.message || (e?.response ? `Request failed (${e.response.status})` : 'Cannot reach the server');
export default api;
