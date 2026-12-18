
import api from './api.js';
import { MOCK_ORDERS, MOCK_CUSTOMERS, MOCK_TICKETS, MOCK_REFUNDS } from './mockData.js';

const norm = (o) => ({
  ...o,
  items: o.items || [],
  status: o.status || o.orderStatus || 'Pending',
  total: o.total ?? o.totalAmount ?? 0,
  id: String(o._id || o.id)
});

const arr = (d, k) => Array.isArray(d) ? d : d[k] || [];

const read = async (url, key, mock, mapper = (x) => x) => {
  try {
    const { data } = await api.get(url);
    return {
      data: arr(data, key).map(mapper),
      mock: false
    };
  } catch (error) {
    console.error(`API Failed: ${url}`, error.response?.data || error.message);
    return {
      data: mock,
      mock: true
    };
  }
};


// CUSTOMER ORDERS
export const getMyOrders = () =>
  read('/orders', 'orders', [], norm);

// ADMIN ORDERS
export const getOrders = () =>
  read('/admin/orders', 'orders', MOCK_ORDERS, norm);

export const getOrder = (id) =>
  api.get(`/orders/${id}`).then((r) => norm(r.data.order || r.data));

export const placeOrder = (body) =>
  api.post('/orders', body).then((r) => r.data);

export const cancelOrder = (id) =>
  api.put(`/orders/${id}/cancel`).then((r) => r.data);

// ADMIN CUSTOMERS
export const getCustomers = () =>
  read('/admin/customers', 'customers', MOCK_CUSTOMERS, (c) => ({
    ...c,
    id: String(c._id || c.id)
  }));

// SUPPORT TICKETS

export const getTickets = () =>
  read('/support/tickets', 'tickets', MOCK_TICKETS, (t) => ({
    ...t,
    id: String(t._id || t.id),
    customerName: t.user?.name || 'Unknown customer',
    email: t.user?.email || '',
    createdAt: t.createdAt
      ? new Date(t.createdAt).toLocaleDateString('en-IN')
      : ''
  }));


export const createTicket = (body) =>
  api.post('/support/tickets', body).then((r) => r.data);

// REFUNDS

 // REFUNDS & REPLACEMENTS

export const getRefunds = () =>
  read('/admin/returns', 'requests', MOCK_REFUNDS, (r) => ({
    ...r,
    id: String(r._id || r.id),
    orderId: r.order?._id
      ? String(r.order._id)
      : 'Unknown order',
    customerName: r.user?.name || 'Unknown customer',
    amount: r.order?.totalAmount ?? 0,
    eligible: r.order?.orderStatus === 'Delivered',
    type: r.type,
    status: r.status,
    reason: r.reason
  }));

export const requestRefund = (orderId, body) =>
  api.post(`/orders/${orderId}/return-request`, {
    ...body,
    type: 'Refund'
  }).then((r) => r.data);

export const requestReplacement = (orderId, body) =>
  api.post(`/orders/${orderId}/return-request`, {
    ...body,
    type: 'Replacement'
  }).then((r) => r.data);

export const updateRefund = (id, status, adminRemarks) =>
  api.put(`/admin/returns/${id}`, {
    status,
    ...(adminRemarks !== undefined ? { adminRemarks } : {})
  }).then((r) => r.data);

// ADMIN ORDER STATUS
export const updateOrderStatus = (id, status) =>
  api.put(`/admin/orders/${id}/status`, {
    orderStatus: status
  }).then((r) => r.data);

// TICKET STATUS
export const updateTicket = (id, status) =>
  api.put(`/support/tickets/${id}`, { status }).then((r) => r.data);

export const getMyTickets = () =>
  read('/support/tickets/my', 'tickets', [], (t) => ({
    ...t,
    id: String(t._id || t.id),
    createdAt: t.createdAt
      ? new Date(t.createdAt).toLocaleDateString('en-IN')
      : ''
  }));


export const getTicket = (id) =>
  api.get(`/support/tickets/${id}`).then((r) => r.data.ticket || r.data);

export const replyToTicket = (id, message) =>
  api.post(`/support/tickets/${id}/replies`, { message })
    .then((r) => r.data);
