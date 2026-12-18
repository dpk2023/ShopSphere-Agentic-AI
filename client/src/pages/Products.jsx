import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getProducts } from '../services/productService.js';
import ProductCard from '../components/ProductCard.jsx';
import { Loading, ErrorBox, Empty, MockBanner } from '../components/Loading.jsx';
export default function Products() {
  const [sp, setSp] = useSearchParams(); const [s, setS] = useState({ loading: true });
  const load = () => { setS({ loading: true }); getProducts().then((r) => setS(r)).catch((e) => setS({ error: e.message })); }; useEffect(load, []);
  const q = sp.get('q') || '', cat = sp.get('category') || '', sort = sp.get('sort') || '', inStock = sp.get('stock') === '1', offers = sp.get('offers') === '1';
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n); };
  const cats = useMemo(() => [...new Set((s.data || []).map((p) => p.category))], [s.data]);
  const list = useMemo(() => {
    let l = (s.data || []).filter((p) => (!q || (p.name + p.description).toLowerCase().includes(q.toLowerCase())) && (!cat || p.category === cat) && (!inStock || p.stock > 0) && (!offers || p.offer));
    if (sort === 'low') l = [...l].sort((a, b) => a.price - b.price); if (sort === 'high') l = [...l].sort((a, b) => b.price - a.price); if (sort === 'rating') l = [...l].sort((a, b) => b.rating - a.rating);
    return l;
  }, [s.data, q, cat, sort, inStock, offers]);
  if (s.loading) return <Loading />; if (s.error) return <ErrorBox message={s.error} onRetry={load} />;
  return (
    <>
      <MockBanner show={s.mock} what="products" />
      <h1 className="h1">{q ? `Results for “${q}”` : cat || (offers ? 'Special offers' : 'All products')}</h1>
      <div className="filters">
        <input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search products" aria-label="Search" />
        <select value={cat} onChange={(e) => set('category', e.target.value)} aria-label="Category"><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="Sort"><option value="">Sort: Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="rating">Rating</option></select>
        <label className="check"><input type="checkbox" checked={inStock} onChange={(e) => set('stock', e.target.checked ? '1' : '')} /> In stock only</label>
      </div>
      {list.length ? <div className="grid">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <Empty title="No products match" hint="Try removing a filter or searching for something else."><button className="btn" onClick={() => setSp({})}>Clear filters</button></Empty>}
    </>
  );
}
