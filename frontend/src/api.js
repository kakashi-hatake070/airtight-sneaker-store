/**
 * Thin wrapper around fetch for the AIRTIGHT API.
 *
 * Every request goes to a relative /api path. In development Vite proxies
 * that to the FastAPI server; in production FastAPI serves the built files
 * itself, so the same code works in both cases with no configuration.
 */

const TOKEN_KEY = 'airtight.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY) || '',
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

/** Error type that carries the HTTP status alongside the message. */
export class ApiError extends Error {
  constructor(message, status, payload = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    // Kept so forms can list several validation problems at once.
    this.payload = payload
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    // fetch only rejects on network failure, which almost always means the
    // Python server is not running. Say so plainly instead of "Failed to fetch".
    throw new ApiError('Cannot reach the server. Is the Python backend running on port 8000?', 0)
  }

  if (response.status === 204) return null

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const detail = payload?.detail
    const message = Array.isArray(detail)
      ? detail.map((d) => d.msg || String(d)).join(', ')
      : detail || `Request failed (${response.status})`
    throw new ApiError(message, response.status, payload)
  }
  return payload
}

export const api = {
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: () => request('/auth/me'),

  products: ({ category = 'all', search = '' } = {}) =>
    request(`/products?category=${encodeURIComponent(category)}&search=${encodeURIComponent(search)}`),
  product: (slug) => request(`/products/${encodeURIComponent(slug)}`),

  cart: () => request('/cart'),
  addToCart: (data) => request('/cart', { method: 'POST', body: data }),
  setQty: (itemId, qty) => request(`/cart/${itemId}`, { method: 'PATCH', body: { qty } }),
  removeItem: (itemId) => request(`/cart/${itemId}`, { method: 'DELETE' }),

  checkoutIntent: (shipping) => request('/checkout/intent', { method: 'POST', body: shipping }),
  checkoutConfirm: (data) => request('/checkout/confirm', { method: 'POST', body: data }),

  orders: () => request('/orders'),
  order: (orderNo) => request(`/orders/${encodeURIComponent(orderNo)}`),
}
