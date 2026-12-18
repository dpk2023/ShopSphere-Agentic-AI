import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { forgotPassword } from '../services/authService.js';
import { errMsg } from '../services/api.js';
export default function Login() {
  const { login } = useAuth(); const toast = useToast(); const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [forgot, setForgot] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (forgot) { await forgotPassword(f.email); toast('Reset link sent. Check your email.'); setForgot(false); }
      else { const s = await login(f.email, f.password); toast(s.demo ? 'Signed in with a demo session' : 'Signed in'); nav(s.user.role === 'admin' ? '/admin' : '/'); }
    } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <form className="auth" onSubmit={submit}>
      <h1>{forgot ? 'Reset your password' : 'Welcome back'}</h1>
      <label>Email<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      {!forgot && <label>Password<input type="password" required minLength={6} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>}
      {err && <p className="form-err" role="alert">{err}</p>}
      <button className="btn lg block" disabled={busy}>{busy ? 'Please wait…' : forgot ? 'Send reset link' : 'Log in'}</button>
      <button type="button" className="link-btn" onClick={() => { setForgot(!forgot); setErr(''); }}>{forgot ? 'Back to log in' : 'Forgot password?'}</button>
      <p>New here? <Link to="/register">Create an account</Link></p>
      <p className="hint">No auth API yet? A labelled demo session starts automatically. Use an email with “admin” for the admin area.</p>
    </form>
  );
}
