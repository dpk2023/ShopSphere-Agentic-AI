import { useEffect, useState } from "react";
import {
  Package,
  Users,
  ClipboardList,
  IndianRupee,
  Clock,
  LifeBuoy,
} from "lucide-react";
import { getProducts } from "../services/productService.js";
import {
  getOrders,
  getCustomers,
  getTickets,
} from "../services/orderService.js";
import { Loading, MockBanner } from "../components/Loading.jsx";
import { inr } from "../components/ProductCard.jsx";
export default function AdminDashboard() {
  const [d, setD] = useState(null);
  useEffect(() => {
    Promise.all([
      getProducts(),
      getOrders(),
      getCustomers(),
      getTickets(),
    ]).then(([p, o, c, t]) => setD({ p, o, c, t }));
  }, []);
  if (!d) return <Loading />;
  const { p, o, c, t } = d;
  const mock = [p, o, c, t].some((x) => x.mock);
  const cards = [
    ["Products", p.data.length, Package],
    ["Customers", c.data.length, Users],
    ["Orders", o.data.length, ClipboardList],
    [
      "Revenue",
      inr(
        o.data
          .filter((x) => x.status !== "Cancelled")
          .reduce((s, x) => s + x.total, 0),
      ),
      IndianRupee,
    ],
    [
      "Pending orders",
     o.data.filter((x) =>
  ['Placed', 'Processing', 'Pending'].includes(x.status)
).length,
      Clock,
    ],
    [
      "Open tickets",
      t.data.filter((x) => x.status !== "Resolved").length,
      LifeBuoy,
    ],
  ];
  return (
    <>
      <h1 className="h1">Overview</h1>
      <MockBanner show={mock} />
      <div className="stats">
        {cards.map(([l, v, I]) => (
          <div className="stat" key={l}>
            <I size={20} />
            <strong>{v}</strong>
            <span>{l}</span>
          </div>
        ))}
      </div>
    </>
  );
}
