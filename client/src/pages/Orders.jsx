import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyOrders, cancelOrder, requestRefund, requestReplacement } from '../services/orderService.js';
import { errMsg } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Loading, ErrorBox, Empty, MockBanner } from '../components/Loading.jsx';
import { inr } from '../components/ProductCard.jsx';
export const Status = ({ s }) => <span className={`pill ${s.toLowerCase().replace(/ /g, '-')}`}>{s}</span>;
export default function Orders() {
  const { user } = useAuth(); const toast = useToast(); const [s, setS] = useState({ loading: true }); const [open, setOpen] = useState(null); const [busy, setBusy] = useState('');
  const load = () => { setS({ loading: true }); getMyOrders().then((r) => setS(r)).catch((e) => setS({ error: errMsg(e) })); }; useEffect(load, []);
  if (!user) return <Empty title="Log in to see your orders"><Link className="btn" to="/login">Log in</Link></Empty>;
  if (s.loading) return <Loading />; if (s.error) return <ErrorBox message={s.error} onRetry={load} />;
  const mine = s.mock ? s.data.filter((o) => o.customerId === 'c1') : s.data;
  const act = async (key, fn, ok) => { setBusy(key); try { await fn(); toast(ok); load(); } catch (e) { toast(errMsg(e), 'err'); } finally { setBusy(''); } };
  return (
    <>
      <h1 className="h1">My orders</h1><MockBanner show={s.mock} what="orders" />
      {!mine.length ? <Empty title="No orders yet" hint="Your orders will appear here after checkout."><Link className="btn" to="/products">Start shopping</Link></Empty> :
        <div className="list">{mine.map((o) => (
          <div className="card" key={o.id}>
            <div className="row"><div><strong>{o.id}</strong><small className="muted"> · {o.date || o.createdAt?.slice(0, 10)}</small></div><Status s={o.status} /></div>
            <div className="row"><span>{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</span><strong>{inr(o.total)}</strong></div>
            <div className="row g"><button className="btn ghost" onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? 'Hide details' : 'View details'}</button>
              {['Pending', 'Processing'].includes(o.status) && <button className="btn ghost danger" disabled={busy === o.id} onClick={() => act(o.id, () => cancelOrder(o.id), 'Cancellation requested')}>Cancel order</button>}
              {o.status === 'Delivered' && <><button className="btn ghost" onClick={() => act(o.id + 'r', () => requestRefund(o.id, { reason: 'Requested from My Orders' }), 'Refund requested')}>Request refund</button><button className="btn ghost" onClick={() => act(o.id + 'p', () => requestReplacement(o.id, { reason: 'Requested from My Orders' }), 'Replacement requested')}>Request replacement</button></>}</div>
            {open === o.id && <div className="detail-box">{o.items.map((i, k) => <div className="row sm" key={k}><span>{i.emoji} {i.name} × {i.qty}</span><span>{inr(i.price * i.qty)}</span></div>)}<p className="muted">Ship to: {typeof o.address === 'string' ? o.address : o.shippingAddress ? `${o.shippingAddress.line1}, ${o.shippingAddress.city}` : '—'}</p></div>}
          </div>))}</div>}
    </>
  );
}
