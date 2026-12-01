const API_BASE = import.meta.env.VITE_API_URL || ''
const TOKEN_KEY = 'shoplite_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

async function apiRequest(path, { method = 'GET', body, signal, auth = true } = {}) {
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (auth) {
    const token = getToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  })

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    const error = new Error(
      payload?.error?.message || `Request failed with status ${response.status}`
    )
    error.status = response.status
    error.code = payload?.error?.code
    error.details = payload?.error?.details
    throw error
  }

  return payload
}

// Health
export async function getBackendHealth(signal) {
  const res = await apiRequest('/api/health', { signal, auth: false })
  return res.data
}

// Auth
export async function registerUser(body) {
  const res = await apiRequest('/api/auth/register', { method: 'POST', body, auth: false })
  return res.data
}

export async function loginUser(body) {
  const res = await apiRequest('/api/auth/login', { method: 'POST', body, auth: false })
  return res.data
}

export async function getMe(signal) {
  const res = await apiRequest('/api/auth/me', { signal })
  return res.data.user
}

// Categories
export async function getCategories(signal) {
  const res = await apiRequest('/api/categories', { signal, auth: false })
  return res.data.categories
}

export async function createCategory(body) {
  const res = await apiRequest('/api/categories', { method: 'POST', body })
  return res.data.category
}

export async function updateCategory(id, body) {
  const res = await apiRequest(`/api/categories/${id}`, { method: 'PUT', body })
  return res.data.category
}

export async function deleteCategory(id) {
  return apiRequest(`/api/categories/${id}`, { method: 'DELETE' })
}

// Products / Books
export async function getProducts(params = {}, signal) {
  const query = new URLSearchParams()
  if (params.q) query.set('q', params.q)
  if (params.category && params.category !== 'All') query.set('category', params.category)
  if (params.sort) query.set('sort', params.sort)
  if (params.page) query.set('page', String(params.page))
  if (params.limit) query.set('limit', String(params.limit))

  const qs = query.toString()
  const res = await apiRequest(`/api/products${qs ? `?${qs}` : ''}`, { signal, auth: false })
  return {
    products: (res.data.products || []).map((book) => ({
      ...book,
      genre: book.genre || book.category?.name || 'Book',
    })),
    meta: res.meta,
  }
}

export async function getProductById(id, signal) {
  const res = await apiRequest(`/api/products/${id}`, { signal, auth: false })
  const book = res.data.product
  return {
    ...book,
    genre: book.genre || book.category?.name || 'Book',
  }
}

export async function createProduct(body) {
  const res = await apiRequest('/api/products', { method: 'POST', body })
  return res.data.product
}

export async function updateProduct(id, body) {
  const res = await apiRequest(`/api/products/${id}`, { method: 'PUT', body })
  return res.data.product
}

export async function updateProductStock(id, stock) {
  const res = await apiRequest(`/api/products/${id}/stock`, {
    method: 'PATCH',
    body: { stock },
  })
  return res.data.product
}

export async function deleteProduct(id) {
  return apiRequest(`/api/products/${id}`, { method: 'DELETE' })
}

// Cart
export async function getCart(signal) {
  const res = await apiRequest('/api/cart', { signal })
  return res.data.cart
}

export async function addCartItem(productId, quantity = 1) {
  const res = await apiRequest('/api/cart/items', {
    method: 'POST',
    body: { productId, quantity },
  })
  return res.data.cart
}

export async function updateCartItem(itemId, quantity) {
  const res = await apiRequest(`/api/cart/items/${itemId}`, {
    method: 'PATCH',
    body: { quantity },
  })
  return res.data.cart
}

export async function removeCartItem(itemId) {
  const res = await apiRequest(`/api/cart/items/${itemId}`, { method: 'DELETE' })
  return res.data.cart
}

export async function clearRemoteCart() {
  const res = await apiRequest('/api/cart', { method: 'DELETE' })
  return res.data.cart
}

// Orders
export async function createOrder(body) {
  const res = await apiRequest('/api/orders', { method: 'POST', body })
  return res.data.order
}

export async function getMyOrders(page = 1, limit = 10, signal) {
  const res = await apiRequest(`/api/orders?page=${page}&limit=${limit}`, { signal })
  return { orders: res.data.orders, meta: res.meta }
}

export async function getOrderById(id, signal) {
  const res = await apiRequest(`/api/orders/${id}`, { signal })
  return res.data.order
}

export async function cancelOrder(id) {
  const res = await apiRequest(`/api/orders/${id}/cancel`, { method: 'PATCH' })
  return res.data.order
}

// Profile & Addresses
export async function getProfile(signal) {
  const res = await apiRequest('/api/profile', { signal })
  return res.data.user
}

export async function updateProfile(body) {
  const res = await apiRequest('/api/profile', { method: 'PATCH', body })
  return res.data.user
}

export async function changePassword(body) {
  return apiRequest('/api/profile/password', { method: 'PATCH', body })
}

export async function getAddresses(signal) {
  const res = await apiRequest('/api/profile/addresses', { signal })
  return res.data.addresses
}

export async function createAddress(body) {
  const res = await apiRequest('/api/profile/addresses', { method: 'POST', body })
  return res.data.address
}

export async function updateAddress(id, body) {
  const res = await apiRequest(`/api/profile/addresses/${id}`, { method: 'PATCH', body })
  return res.data.address
}

export async function setDefaultAddress(id) {
  const res = await apiRequest(`/api/profile/addresses/${id}/default`, { method: 'PATCH' })
  return res.data.address
}

export async function deleteAddress(id) {
  return apiRequest(`/api/profile/addresses/${id}`, { method: 'DELETE' })
}

// Admin
export async function getAdminStats(signal) {
  const res = await apiRequest('/api/admin/stats', { signal })
  return res.data.stats
}

export async function getAdminOrders({ page = 1, limit = 15, status = 'ALL' } = {}, signal) {
  const res = await apiRequest(
    `/api/admin/orders?page=${page}&limit=${limit}&status=${encodeURIComponent(status)}`,
    { signal }
  )
  return { orders: res.data.orders, meta: res.meta }
}

export async function updateOrderStatus(id, status) {
  const res = await apiRequest(`/api/admin/orders/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
  return res.data.order
}

export async function getAdminCustomers(page = 1, limit = 15, signal) {
  const res = await apiRequest(`/api/admin/customers?page=${page}&limit=${limit}`, { signal })
  return { customers: res.data.customers, meta: res.meta }
}
