import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Star, Minus, Plus } from 'lucide-react';
import { getProduct, getProducts } from '../services/productService.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProductCard, { inr } from '../components/ProductCard.jsx';
import { Loading, ErrorBox, MockBanner } from '../components/Loading.jsx';
export default function ProductDetails() {
  const { id } = useParams(); const nav = useNavigate(); const { add } = useCart(); const toast = useToast();
  const [s, setS] = useState({ loading: true }); const [rel, setRel] = useState([]); const [qty, setQty] = useState(1);
  const load = () => { setS({ loading: true }); setQty(1); getProduct(id).then((r) => { setS(r); getProducts().then((x) => setRel(x.data.filter((p) => p.category === r.data.category && p.id !== r.data.id).slice(0, 4))); }).catch((e) => setS({ error: e.response?.status === 404 ? 'This product no longer exists.' : e.message })); };
  useEffect(load, [id]);
  if (s.loading) return <Loading />; if (s.error) return <ErrorBox message={s.error} onRetry={load} />;
  const p = s.data; const out = p.stock <= 0;
  return (
    <>
      <MockBanner show={s.mock} what="product" />
      <p className="crumbs"><Link to="/products">Shop</Link> / <Link to={`/products?category=${p.category}`}>{p.category}</Link> / {p.name}</p>
      <div className="detail">
        <div className="big-img">{p.emoji}</div>
        <div>
          <h1 className="h1">{p.name}</h1>
          <div className="row g"><span className="rating"><Star size={16} fill="currentColor" /> {Number(p.rating).toFixed(1)}</span><span className={out ? 'stock out' : 'stock'}>{out ? 'Out of stock' : `${p.stock} in stock`}</span></div>
          <p className="price xl">{inr(p.price)}</p><p className="desc">{p.description}</p>
          <div className="row g"><div className="qty"><button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease"><Minus size={16} /></button><span>{qty}</span><button onClick={() => setQty(Math.min(p.stock || 1, qty + 1))} aria-label="Increase"><Plus size={16} /></button></div>
            <button className="btn lg" disabled={out} onClick={() => { add(p, qty); toast(`${p.name} added to cart`); }}>Add to cart</button>
            <button className="btn ghost lg" disabled={out} onClick={() => { add(p, qty); nav('/cart'); }}>Buy now</button></div>
          <dl className="info"><dt>Category</dt><dd>{p.category}</dd><dt>Product ID</dt><dd>{p.id}</dd><dt>Returns</dt><dd>7 days after delivery</dd><dt>Delivery</dt><dd>3–5 business days</dd></dl>
        </div>
      </div>
      {rel.length > 0 && <section className="sec"><div className="sec-h"><h2>Related products</h2></div><div className="grid">{rel.map((r) => <ProductCard key={r.id} p={r} />)}</div></section>}
    </>
  );
}
