import { Link } from 'react-router-dom';
export default function Footer() {
  return (
    <footer className="foot"><div className="wrap foot-in">
      <div><div className="logo light"><span className="dot" />ShopSphere</div><p>A demo store. No real payments are processed.</p></div>
      <div><h4>Shop</h4><Link to="/products">All products</Link><Link to="/products?category=Electronics">Electronics</Link><Link to="/products?category=Home">Home</Link></div>
      <div><h4>Account</h4><Link to="/orders">My orders</Link><Link to="/profile">Profile</Link><Link to="/cart">Cart</Link></div>
      <div><h4>Help</h4><span>Refund policy: 7 days after delivery</span><span>Use the chat button for support</span></div>
    </div></footer>
  );
}
