import { createContext, useContext, useState } from 'react';
import * as auth from '../services/authService.js';
const Ctx = createContext();
export const useAuth = () => useContext(Ctx);
const saved = () => { try { return JSON.parse(localStorage.getItem('ss_session')); } catch { return null; } };
export function AuthProvider({ children }) {
  const [session, setSession] = useState(saved);
  const persist = (s) => {
    setSession(s);
    if (s) { localStorage.setItem('ss_session', JSON.stringify(s)); s.token ? localStorage.setItem('ss_token', s.token) : localStorage.removeItem('ss_token'); }
    else { localStorage.removeItem('ss_session'); localStorage.removeItem('ss_token'); }
  };
  const login = async (e, p) => { const s = await auth.login(e, p); persist(s); return s; };
  const register = async (b) => { const s = await auth.register(b); persist(s); return s; };
  const updateUser = (patch) => persist({ ...session, user: { ...session.user, ...patch } });
  return <Ctx.Provider value={{ user: session?.user, demo: session?.demo, login, register, logout: () => persist(null), updateUser }}>{children}</Ctx.Provider>;
}
