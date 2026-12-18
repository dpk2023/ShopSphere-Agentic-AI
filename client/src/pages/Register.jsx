import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { errMsg } from '../services/api.js';
export default function Register() {
  const { register } = useAuth(); const toast = useToast(); const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); if (f.password !== f.confirm) return setErr('Passwords do not match.');
    setBusy(true); setErr('');
    try { const { confirm, ...body } = f; const s = await register(body); toast(s.demo ? 'Account created (demo session)' : 'Account created'); nav('/'); } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <form className="auth" onSubmit={submit}>
      <h1>Create your account</h1>
      <label>Full name<input required value={f.name} onChange={on('name')} /></label>
      <label>Email<input type="email" required value={f.email} onChange={on('email')} /></label>
      <label>Phone<input value={f.phone} onChange={on('phone')} /></label>
      <label>Password<input type="password" required minLength={6} value={f.password} onChange={on('password')} /></label>
      <label>Confirm password<input type="password" required value={f.confirm} onChange={on('confirm')} /></label>
      {err && <p className="form-err" role="alert">{err}</p>}
      <button className="btn lg block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      <p>Already registered? <Link to="/login">Log in</Link></p>
    </form>
  );
}
