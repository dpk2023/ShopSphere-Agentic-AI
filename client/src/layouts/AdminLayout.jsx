
import { NavLink, Outlet, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  Users,
  RotateCcw,
  LifeBuoy,
  Store
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';

const items = [
  ['/admin', 'Overview', LayoutDashboard, true],
  ['/admin/products', 'Products', Package],
  ['/admin/orders', 'Orders', ClipboardList],
  ['/admin/customers', 'Customers', Users],
  ['/admin/refunds', 'Refunds & replacements', RotateCcw],
  ['/admin/tickets', 'Support tickets', LifeBuoy]
];

export default function AdminLayout() {
  const { user } = useAuth();

  const isAdmin = user?.role === 'admin';
  const isSupport = user?.role === 'support';

  if (!isAdmin && !isSupport) {
    return (
      <div className="wrap page">
        <div className="state">
          <h3>Access denied</h3>
          <p>Log in with an admin or support account to continue.</p>
          <Link className="btn" to="/login">Go to login</Link>
        </div>
      </div>
    );
  }

  const visibleItems = isAdmin
    ? items
    : items.filter(([to]) => to === '/admin/tickets');

  return (
    <div className="admin">
      <aside>
        <div className="logo light">
          <span className="dot" />
          ShopSphere
          <small>{isAdmin ? 'Admin' : 'Support'}</small>
        </div>

        <nav>
          {visibleItems.map(([to, label, Icon, end]) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <Link to="/" className="back">
          <Store size={16} />
          View storefront
        </Link>
      </aside>

      <section className="admin-main">
        <Outlet />
      </section>
    </div>
  );
}
