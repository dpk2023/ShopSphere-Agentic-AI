import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Search, ShoppingCart, User, Menu, X, LogOut } from "lucide-react";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
export const CATEGORIES = ["Electronics", "Fashion", "Home"];
export default function Navbar() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const { count } = useCart();
  const { user, logout } = useAuth();
  const go = (e) => {
    e.preventDefault();
    nav(`/products${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    setOpen(false);
  };
  return (
    <header className="nav">
      <div className="wrap nav-in">
        <Link to="/" className="logo">
          <span className="dot" />
          ShopSphere
        </Link>
        <form className="search" onSubmit={go} role="search">
          <Search size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products"
            aria-label="Search products"
          />
        </form>
        <button
          className="icon-btn burger"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav
          className={`links ${open ? "open" : ""}`}
          onClick={() => setOpen(false)}
        >
          <NavLink to="/products">Shop</NavLink>
          {user && <NavLink to="/orders">My orders</NavLink>}
          {user?.role === "admin" && <NavLink to="/admin">Admin</NavLink>}
          {user ? (
            <>
              <NavLink to="/profile">
                <User size={16} /> {user.name.split(" ")[0]}
              </NavLink>
              <button className="link-btn" onClick={logout}>
                <LogOut size={16} /> Log out
              </button>
            </>
          ) : (
            <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register" className="btn">Register</NavLink>
            </>
          )}
          <NavLink to="/cart" className="cartlink">
            <ShoppingCart size={18} /> Cart {count > 0 && <b>{count}</b>}
          </NavLink>
        </nav>
      </div>
      <div className="wrap cats">
        {CATEGORIES.map((c) => (
          <Link key={c} to={`/products?category=${c}`}>
            {c}
          </Link>
        ))}
        <Link to="/products?offers=1">Special offers</Link>
      </div>
    </header>
  );
}
