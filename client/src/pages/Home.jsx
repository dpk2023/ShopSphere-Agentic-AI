import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck, ShieldCheck, Headset } from 'lucide-react';
import { getProducts } from '../services/productService.js';
import ProductCard from '../components/ProductCard.jsx';
import { Loading, ErrorBox, MockBanner } from '../components/Loading.jsx';
import { CATEGORIES } from '../components/Navbar.jsx';
const Section = ({ title, to, items }) => items.length ? <section className="sec"><div className="sec-h"><h2>{title}</h2><Link to={to}>See all</Link></div><div className="grid">{items.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div></section> : null;
export default function Home() {
  const [s, setS] = useState({ loading: true }); const load = () => { setS({ loading: true }); getProducts().then((r) => setS({ ...r })).catch((e) => setS({ error: e.message })); }; useEffect(load, []);
  if (s.loading) return <Loading />; if (s.error) return <ErrorBox message={s.error} onRetry={load} />;
  const d = s.data;
  return (
    <>
      <MockBanner show={s.mock} what="products" />
      <section className="hero">
        <div><h1>Everyday things, picked well.</h1><p>Free delivery over ₹999 and a 7-day return window on every order.</p><div className="row g"><Link className="btn lg" to="/products">Shop all products</Link><Link className="btn ghost lg" to="/products?offers=1">See offers</Link></div></div>
        <div className="hero-art" aria-hidden>{['🎧', '👟', '☕', '🔊'].map((e, i) => <span key={i} style={{ '--i': i }}>{e}</span>)}</div>
      </section>
      <section className="cat-row">{CATEGORIES.map((c) => <Link key={c} to={`/products?category=${c}`}>{c}</Link>)}</section>
      <div className="perks"><span><Truck size={18} /> Free delivery over ₹999</span><span><ShieldCheck size={18} /> 7-day returns</span><span><Headset size={18} /> Chat support in 3 languages</span></div>
      <Section title="Featured" to="/products" items={d.filter((p) => p.featured)} />
      <Section title="Best sellers" to="/products?sort=rating" items={d.filter((p) => p.bestseller)} />
      <Section title="New arrivals" to="/products" items={d.filter((p) => p.isNew)} />
      <Section title="Special offers" to="/products?offers=1" items={d.filter((p) => p.offer)} />
    </>
  );
}
