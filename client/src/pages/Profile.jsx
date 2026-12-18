import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Empty } from '../components/Loading.jsx';
export default function Profile() {
  const { user, updateUser, demo } = useAuth(); const toast = useToast();
  const [f, setF] = useState({ name: user?.name || '', phone: user?.phone || '' }); const [a, setA] = useState({ label: 'Home', line: '' });
  if (!user) return <Empty title="You are not logged in"><Link className="btn" to="/login">Log in</Link></Empty>;
  const addrs = user.addresses || [];
  return (
    <>
      <h1 className="h1">Your profile</h1>
      {demo && <div className="banner">Demo session: profile changes are stored in this browser only.</div>}
      <div className="two">
        <form className="card" onSubmit={(e) => { e.preventDefault(); updateUser(f); toast('Profile saved'); }}><h3>Personal information</h3>
          <label>Full name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>Email<input value={user.email} disabled /></label>
          <label>Phone<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label><button className="btn">Save changes</button></form>
        <div className="card"><h3>Saved addresses</h3>
          {addrs.length ? addrs.map((x, i) => <div className="row" key={i}><span><strong>{x.label}</strong><br />{x.line}</span><button className="icon-btn" onClick={() => { updateUser({ addresses: addrs.filter((_, j) => j !== i) }); toast('Address removed'); }} aria-label="Remove address"><Trash2 size={16} /></button></div>) : <p className="hint">No addresses saved yet.</p>}
          <form onSubmit={(e) => { e.preventDefault(); updateUser({ addresses: [...addrs, a] }); setA({ label: 'Home', line: '' }); toast('Address added'); }}>
            <label>Label<input value={a.label} onChange={(e) => setA({ ...a, label: e.target.value })} required /></label><label>Full address<input value={a.line} onChange={(e) => setA({ ...a, line: e.target.value })} required /></label><button className="btn ghost">Add address</button></form></div>
      </div>
    </>
  );
}
