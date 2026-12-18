
import { Link } from 'react-router-dom';
import { Star, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

export default function ProductCard({ p }) {
  const { add } = useCart();
  const { user } = useAuth();
  const toast = useToast();

  const out = p.stock <= 0;
  const was = p.offer
    ? Math.round(p.price / (1 - p.offer / 100))
    : null;

  const handleAdd = () => {
    if (!user) {
      toast('Please login to add products to cart');
      return;
    }

    const success = add(p);

    if (success) {
      toast(`${p.name} added to cart`);
    }
  };

  return (
    <article className="pcard">
      <Link to={`/products/${p.id}`} className="pimg" aria-label={p.name}>
        <span>{p.emoji}</span>
        {p.offer && <em className="tag">{p.offer}% off</em>}
      </Link>

      <div className="pbody">
        <small>{p.category}</small>

        <Link to={`/products/${p.id}`}>
          <h3>{p.name}</h3>
        </Link>

        <div className="row">
          <span className="rating">
            <Star size={14} fill="currentColor" />
            {Number(p.rating).toFixed(1)}
          </span>

          <span className={out ? 'stock out' : p.stock < 10 ? 'stock low' : 'stock'}>
            {out ? 'Out of stock' : p.stock < 10 ? `Only ${p.stock} left` : 'In stock'}
          </span>
        </div>

        <div className="row">
          <strong className="price">
            {inr(p.price)} {was && <s>{inr(was)}</s>}
          </strong>

          <button
            className="icon-btn"
            disabled={out}
            onClick={handleAdd}
            aria-label={`Add ${p.name} to cart`}
          >
            <ShoppingBag size={18} />
          </button>
        </div>
      </div>
    </article>
  );
}
