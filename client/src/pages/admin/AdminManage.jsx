import { useEffect, useState } from "react";
import { Pencil, Trash2, Plus, X } from "lucide-react";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../../services/productService.js";
import {
  getOrders,
  getCustomers,
  getRefunds,
  updateOrderStatus,
  updateRefund,
} from "../../services/orderService.js";
import { errMsg } from "../../services/api.js";
import { useToast } from "../../context/ToastContext.jsx";
import { Loading, Empty, MockBanner } from "../../components/Loading.jsx";
import { inr } from "../../components/ProductCard.jsx";
import { Status } from "../Orders.jsx";
const useData = (fn) => {
  const [s, setS] = useState(null);
  const load = () => fn().then(setS);
  useEffect(() => {
    load();
  }, []);
  return [s, load];
};
const ORDER_STATUS = [
  "Pending",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export function AdminProducts() {
  const toast = useToast();
  const [s, load] = useData(getProducts);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(null);
  if (!s) return <Loading />;
  const list = s.data.filter((p) =>
    p.name.toLowerCase().includes(q.toLowerCase()),
  );
  const save = async (e) => {
    e.preventDefault();
    const { id, ...body } = form;
    body.price = +body.price;
    body.stock = +body.stock;
    try {
      id ? await updateProduct(id, body) : await createProduct(body);
      toast(id ? "Product updated" : "Product added");
      setForm(null);
      load();
    } catch (x) {
      toast(errMsg(x), "err");
    }
  };
  const del = async (p) => {
    if (!confirm(`Delete ${p.name}?`)) return;
    try {
      await deleteProduct(p.id);
      toast("Product deleted");
      load();
    } catch (x) {
      toast(errMsg(x), "err");
    }
  };
  const stock = async (p, n) => {
    try {
      await updateProduct(p.id, { stock: Math.max(0, n) });
      load();
    } catch (x) {
      toast(errMsg(x), "err");
    }
  };
  return (
    <>
      <div className="row">
        <h1 className="h1">Products</h1>
        <button
          className="btn"
          onClick={() =>
            setForm({
              name: "",
              price: "",
              category: "Electronics",
              stock: 0,
              description: "",
            })
          }
        >
          <Plus size={16} /> Add product
        </button>
      </div>
      <MockBanner show={s.mock} what="products" />
      <input
        className="search-box"
        placeholder="Search products"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {!list.length ? (
        <Empty title="No products found" />
      ) : (
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.emoji} {p.name}
                  </td>
                  <td>{p.category}</td>
                  <td>{inr(p.price)}</td>
                  <td>
                    <span className="stepper">
                      <button onClick={() => stock(p, p.stock - 1)}>−</button>
                      {p.stock}
                      <button onClick={() => stock(p, p.stock + 1)}>+</button>
                    </span>
                  </td>
                  <td className="acts">
                    <button
                      className="icon-btn"
                      onClick={() => setForm(p)}
                      aria-label="Edit"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => del(p)}
                      aria-label="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {form && (
        <div className="modal" onClick={() => setForm(null)}>
          <form
            className="card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={save}
          >
            <div className="row">
              <h3>{form.id ? "Edit product" : "Add product"}</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setForm(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <div className="fgrid">
              <label>
                Price (₹)
                <input
                  required
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </label>
              <label>
                Stock
                <input
                  required
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </label>
            </div>
            <label>
              Category
              <input
                required
                list="cats"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
              <datalist id="cats">
                <option>Electronics</option>
                <option>Fashion</option>
                <option>Home</option>
              </datalist>
            </label>
            <label>
              Description
              <textarea
                rows="3"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </label>
            <button className="btn">Save product</button>
          </form>
        </div>
      )}
    </>
  );
}

export function AdminOrders() {
  const toast = useToast();
  const [s, load] = useData(getOrders);
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const [sel, setSel] = useState(null);
  if (!s) return <Loading />;
  const list = s.data.filter(
    (o) =>
      (o.id + (o.customerName || "")).toLowerCase().includes(q.toLowerCase()) &&
      (!st || o.status === st),
  );
  const change = async (o, status) => {
    try {
      await updateOrderStatus(o.id, status);
      toast("Order updated");
      setSel({ ...o, status });
      load();
    } catch (x) {
      toast(errMsg(x), "err");
    }
  };
  return (
    <>
      <h1 className="h1">Orders</h1>
      <MockBanner show={s.mock} what="orders" />
      <div className="filters">
        <input
          placeholder="Search by order ID or customer"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          value={st}
          onChange={(e) => setSt(e.target.value)}
          aria-label="Status"
        >
          <option value="">All statuses</option>
          {ORDER_STATUS.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {!list.length ? (
        <Empty title="No orders match" />
      ) : (
        <div className="two wide">
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((o) => (
                  <tr
                    key={o.id}
                    className={sel?.id === o.id ? "sel" : ""}
                    onClick={() => setSel(o)}
                  >
                    <td>
                      {o.id}
                      {o.cancelRequested && (
                        <em className="tag"> cancel requested</em>
                      )}
                    </td>
                    <td>{o.customerName}</td>
                    <td>{inr(o.total)}</td>
                    <td>
                      <Status s={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card">
            {sel ? (
              <>
                <h3>{sel.id}</h3>
                <p className="muted">
                  {sel.customerName} · {sel.date}
                </p>
                {sel.items.map((i, k) => (
                  <div className="row sm" key={k}>
                    <span>
                      {i.name} × {i.qty}
                    </span>
                    <span>{inr(i.price * i.qty)}</span>
                  </div>
                ))}
                {sel.cancelRequested && (
                  <div className="row g">
                    <button
                      className="btn danger"
                      onClick={() => change(sel, "Cancelled")}
                    >
                      Approve cancellation
                    </button>
                  </div>
                )}
                <label>
                  Update status
                  <select
                    value={sel.status}
                    onChange={(e) => change(sel, e.target.value)}
                  >
                    {ORDER_STATUS.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <p className="hint">Select an order to see details.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function AdminCustomers() {
  const [s] = useData(getCustomers);
  const [o] = useData(getOrders);
  const [sel, setSel] = useState(null);
  if (!s || !o) return <Loading />;
  const hist = sel ? o.data.filter((x) => x.customerId === sel.id) : [];
  return (
    <>
      <h1 className="h1">Customers</h1>
      <MockBanner show={s.mock} what="customers" />
      {!s.data.length ? (
        <Empty title="No customers yet" />
      ) : (
        <div className="two wide">
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {s.data.map((c) => (
                  <tr
                    key={c.id}
                    className={sel?.id === c.id ? "sel" : ""}
                    onClick={() => setSel(c)}
                  >
                    <td>{c.name}</td>
                    <td>{c.email}</td>
                    <td>{c.joined}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card">
            {sel ? (
              <>
                <h3>{sel.name}</h3>
                <p className="muted">
                  {sel.email} · {sel.phone}
                </p>
                <h4>Order history</h4>
                {hist.length ? (
                  hist.map((x) => (
                    <div className="row sm" key={x.id}>
                      <span>
                        {x.id} · {x.date}
                      </span>
                      <span>
                        {inr(x.total)} <Status s={x.status} />
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="hint">No orders.</p>
                )}
              </>
            ) : (
              <p className="hint">Select a customer to see details.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function AdminRefunds() {
  const toast = useToast();
  const [s, load] = useData(getRefunds);
  if (!s) return <Loading />;
  const act = async (r, status) => {
    try {
      await updateRefund(r.id, status);
      toast(`Request ${status.toLowerCase()}`);
      load();
    } catch (x) {
      toast(errMsg(x), "err");
    }
  };
  return (
    <>
      <h1 className="h1">Refunds & replacements</h1>
      <MockBanner show={s.mock} what="requests" />
      {!s.data.length ? (
        <Empty title="No requests" />
      ) : (
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Request</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Reason</th>
                <th>Amount</th>
                <th>Eligibility</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {s.data.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.id} · {r.type}
                  </td>
                  <td>{r.orderId}</td>
                  <td>{r.customerName}</td>
                  <td>{r.reason}</td>
                  <td>{inr(r.amount)}</td>
                  <td>
                    <Status s={r.eligible ? "Eligible" : "Not eligible"} />
                  </td>
                  <td>
                    <Status s={r.status} />
                  </td>
                  <td className="acts">
                    {r.status === "Pending" && (
                      <>
                        <button
                          className="btn sm"
                          onClick={() => act(r, "Approved")}
                        >
                          Approve
                        </button>
                        <button
                          className="btn sm ghost danger"
                          onClick={() => act(r, "Rejected")}
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {r.status === "Approved" && (
                      <button
                        className="btn sm"
                        onClick={() => act(r, "Completed")}
                      >
                        Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
