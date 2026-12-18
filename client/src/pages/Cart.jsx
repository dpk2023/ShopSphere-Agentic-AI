
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { Empty } from '../components/Loading.jsx';
import { inr } from '../components/ProductCard.jsx';

export const shipping = (sub) => (sub === 0 || sub >= 999 ? 0 : 79);

export default function Cart() {
  const { user } = useAuth();
  const { items, setQty, remove, subtotal } = useCart();
  const nav = useNavigate();

  if (!user) {
    return (
      <Empty
        title="Please login first"
        hint="You need to login to access your shopping cart."
      >
        <Link className="btn" to="/login">
          Login
        </Link>
      </Empty>
    );
  }

  if (!items.length) {
    return (
      <Empty
        title="Your cart is empty"
        hint="Add something you like and it will show up here."
      >
        <Link className="btn" to="/products">
          Browse products
        </Link>
      </Empty>
    );
  }

  return (
    <>
      <h1 className="h1">Your cart</h1>

      <div className="two">
        <div className="list">
          {items.map((i) => (
            <div className="line" key={i.id}>
              <span className="thumb">{i.emoji}</span>

              <div className="grow">
                <Link to={`/products/${i.id}`}>
                  <strong>{i.name}</strong>
                </Link>
                <span>{inr(i.price)}</span>
              </div>

              <div className="qty">
                <button onClick={() => setQty(i.id, i.qty - 1)}>
                  <Minus size={14} />
                </button>

                <span>{i.qty}</span>

                <button onClick={() => setQty(i.id, i.qty + 1)}>
                  <Plus size={14} />
                </button>
              </div>

              <strong className="lt">
                {inr(i.price * i.qty)}
              </strong>

              <button
                className="icon-btn"
                onClick={() => remove(i.id)}
                aria-label={`Remove ${i.name}`}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>

        <aside className="summary">
          <h3>Order summary</h3>

          <div className="row">
            <span>Subtotal</span>
            <span>{inr(subtotal)}</span>
          </div>

          <div className="row">
            <span>Shipping</span>
            <span>
              {shipping(subtotal) ? inr(shipping(subtotal)) : 'Free'}
            </span>
          </div>

          <div className="row tot">
            <span>Total</span>
            <span>{inr(subtotal + shipping(subtotal))}</span>
          </div>

          <button
            className="btn lg block"
            onClick={() => nav('/checkout')}
          >
            Proceed to checkout
          </button>
        </aside>
      </div>
    </>
  );
}
