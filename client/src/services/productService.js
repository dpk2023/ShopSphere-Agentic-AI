
import api from './api.js';

const normalizeProduct = (p) => ({
  ...p,
  emoji: p.emoji || '📦',
  rating: p.rating || 0,
  stock: p.stock || 0,
  category: p.category || 'General',
  id: String(p._id || p.id)
});

export async function getProducts() {
  try {
    const { data } = await api.get('/products');

    const products = Array.isArray(data)
      ? data
      : data.products || [];

    return {
      data: products.map(normalizeProduct),
      mock: false
    };
  } catch (error) {
    throw new Error(
      error.response?.data?.message ||
      'Unable to fetch products. Please check the backend server.'
    );
  }
}

export async function getProduct(id) {
  const { data } = await api.get(`/products/${id}`);

  return {
    data: normalizeProduct(data.product || data),
    mock: false
  };
}

export const createProduct = (body) =>
  api.post('/products', body).then((r) => r.data);

export const updateProduct = (id, body) =>
  api.put(`/products/${id}`, body).then((r) => r.data);

export const deleteProduct = (id) =>
  api.delete(`/products/${id}`).then((r) => r.data);
