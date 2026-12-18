// MOCK DATA - used only when the backend endpoint is unreachable. The UI shows a "demo data" banner whenever it is used.
const P = (id, name, price, category, rating, stock, emoji, description, extra = {}) => ({ id: String(id), name, price, category, rating, stock, emoji, description, ...extra });
export const MOCK_PRODUCTS = [
  P(1, 'Aero Wireless Headphones', 4999, 'Electronics', 4.6, 24, '🎧', 'Over-ear noise cancelling headphones with 40-hour battery life.', { bestseller: true, featured: true }),
  P(2, 'Pulse Smartwatch S2', 7499, 'Electronics', 4.3, 0, '⌚', 'AMOLED display, heart-rate and sleep tracking, 7-day battery.', { featured: true }),
  P(3, 'Trail Runner Shoes', 3299, 'Fashion', 4.5, 58, '👟', 'Lightweight breathable running shoes with cushioned sole.', { bestseller: true, isNew: true }),
  P(4, 'Linen Overshirt', 1899, 'Fashion', 4.1, 12, '👕', 'Relaxed-fit linen overshirt in a washed finish.', { isNew: true, offer: 20 }),
  P(5, 'Stoneware Mug Set', 999, 'Home', 4.7, 80, '☕', 'Set of four hand-glazed stoneware mugs.', { bestseller: true, offer: 15 }),
  P(6, 'Brew Pour-Over Kettle', 2499, 'Home', 4.4, 9, '🫖', 'Gooseneck kettle with precision spout and temperature dial.', { featured: true }),
  P(7, 'Bamboo Desk Organiser', 799, 'Home', 3.9, 140, '🗂️', 'Modular desk organiser made from sustainable bamboo.', { isNew: true, offer: 10 }),
  P(8, 'Pocket Bluetooth Speaker', 2199, 'Electronics', 4.2, 31, '🔊', 'Water-resistant speaker with 12-hour playtime.', { featured: true, offer: 25 }),
];
const item = (p, qty = 1) => ({ productId: p.id, name: p.name, price: p.price, qty, emoji: p.emoji });
export const MOCK_ORDERS = [
  { id: 'SS-10234', customerId: 'c1', customerName: 'Aarav Mehta', date: '2026-12-01', status: 'Shipped', total: 8298, items: [item(MOCK_PRODUCTS[0]), item(MOCK_PRODUCTS[4], 3)], address: 'Baner, Pune 411045' },
  { id: 'SS-10198', customerId: 'c1', customerName: 'Aarav Mehta', date: '2026-11-20', status: 'Delivered', total: 3299, items: [item(MOCK_PRODUCTS[2])], address: 'Baner, Pune 411045' },
  { id: 'SS-10251', customerId: 'c2', customerName: 'Isha Kapoor', date: '2026-12-06', status: 'Processing', total: 2499, items: [item(MOCK_PRODUCTS[5])], address: 'Indiranagar, Bengaluru 560038' },
  { id: 'SS-10260', customerId: 'c3', customerName: 'Rohan Das', date: '2026-12-07', status: 'Pending', total: 1899, items: [item(MOCK_PRODUCTS[3])], address: 'Salt Lake, Kolkata 700091', cancelRequested: true },
];
export const MOCK_CUSTOMERS = [
  { id: 'c1', name: 'Aarav Mehta', email: 'aarav@example.com', phone: '+91 98200 11111', joined: '2026-03-12' },
  { id: 'c2', name: 'Isha Kapoor', email: 'isha@example.com', phone: '+91 98200 22222', joined: '2026-06-02' },
  { id: 'c3', name: 'Rohan Das', email: 'rohan@example.com', phone: '+91 98200 33333', joined: '2026-10-19' },
];
export const MOCK_TICKETS = [
  { id: 'T-301', subject: 'Order not received', customerName: 'Aarav Mehta', email: 'aarav@example.com', priority: 'High', status: 'Open', createdAt: '2026-12-05', message: 'Order SS-10234 shows shipped but has not arrived.' },
  { id: 'T-302', subject: 'Wrong size delivered', customerName: 'Isha Kapoor', email: 'isha@example.com', priority: 'Medium', status: 'In Progress', createdAt: '2026-12-03', message: 'I received size 8 instead of 9.' },
  { id: 'T-303', subject: 'Invoice request', customerName: 'Rohan Das', email: 'rohan@example.com', priority: 'Low', status: 'Resolved', createdAt: '2026-11-28', message: 'Need a GST invoice for my last order.' },
];
export const MOCK_REFUNDS = [
  { id: 'R-01', orderId: 'SS-10198', customerName: 'Aarav Mehta', type: 'Refund', reason: 'Product did not fit', amount: 3299, eligible: true, status: 'Pending' },
  { id: 'R-02', orderId: 'SS-10234', customerName: 'Aarav Mehta', type: 'Replacement', reason: 'Left ear cup crackling', amount: 4999, eligible: true, status: 'Pending' },
  { id: 'R-03', orderId: 'SS-09877', customerName: 'Isha Kapoor', type: 'Refund', reason: 'Changed my mind', amount: 999, eligible: false, status: 'Pending' },
];
