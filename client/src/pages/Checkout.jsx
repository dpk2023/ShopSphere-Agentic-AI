import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { placeOrder } from '../services/orderService.js';
import { errMsg } from '../services/api.js';
import { Empty } from '../components/Loading.jsx';
import { inr } from '../components/ProductCard.jsx';
import { shipping } from './Cart.jsx';
export default function Checkout() {
  const { items, subtotal, clear } = useCart(); const { user } = useAuth(); const toast = useToast(); const nav = useNavigate();
  const [f, setF] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', line1: '', city: '', state: '', pin: '', pay: 'cod' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (!items.length) return <Empty title="Nothing to check out" hint="Your cart is empty."><Link className="btn" to="/products">Browse products</Link></Empty>;
  if (!user) return <Empty title="Log in to place your order" hint="You need an account so we can track your order."><Link className="btn" to="/login">Log in</Link></Empty>;
  const total = subtotal + shipping(subtotal);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      await placeOrder({ customer: { name: f.name, email: f.email, phone: f.phone }, shippingAddress: { line1: f.line1, city: f.city, state: f.state, pin: f.pin }, paymentMethod: f.pay, items: items.map((i) => ({ productId: i.id, name: i.name, price: i.price, qty: i.qty })), total });
      clear(); toast('Order placed'); nav('/orders');
    } catch (x) { setErr(errMsg(x)); toast('Order was not placed', 'err'); } finally { setBusy(false); }
  };
  return (
    <>
      <h1 className="h1">Checkout</h1>
      <form className="two" onSubmit={submit}>
        <div className="list">
          <fieldset><legend>Customer details</legend><div className="fgrid"><label>Full name<input required value={f.name} onChange={on('name')} /></label><label>Email<input required type="email" value={f.email} onChange={on('email')} /></label><label>Phone<input required value={f.phone} onChange={on('phone')} /></label></div></fieldset>
          <fieldset><legend>Shipping address</legend><div className="fgrid"><label className="span">Address<input required value={f.line1} onChange={on('line1')} /></label><label>City<input required value={f.city} onChange={on('city')} /></label><label>State<input required value={f.state} onChange={on('state')} /></label><label>PIN code<input required pattern="[0-9]{6}" title="6-digit PIN" value={f.pin} onChange={on('pin')} /></label></div></fieldset>
          <fieldset><legend>Payment (demo, nothing is charged)</legend>{[['cod', 'Cash on delivery'], ['upi', 'UPI (dummy)'], ['card', 'Card (dummy)']].map(([v, l]) => <label key={v} className="radio"><input type="radio" name="pay" checked={f.pay === v} onChange={() => setF({ ...f, pay: v })} /> {l}</label>)}</fieldset>
        </div>
        <aside className="summary"><h3>Order summary</h3>{items.map((i) => <div className="row sm" key={i.id}><span>{i.name} × {i.qty}</span><span>{inr(i.price * i.qty)}</span></div>)}<div className="row"><span>Shipping</span><span>{shipping(subtotal) ? inr(shipping(subtotal)) : 'Free'}</span></div><div className="row tot"><span>Total</span><span>{inr(total)}</span></div>
          {err && <p className="form-err" role="alert">{err}. Your cart is unchanged.</p>}<button className="btn lg block" disabled={busy}>{busy ? 'Placing order…' : 'Place order'}</button></aside>
      </form>
    </>
  );
}
