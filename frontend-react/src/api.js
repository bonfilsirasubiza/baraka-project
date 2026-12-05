const TOKEN_KEY = 'baraka_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  products: () => request('/products'),
  services: () => request('/services'),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  me: () => request('/auth/me'),
  orders: () => request('/orders'),
  createOrder: (body) => request('/orders', { method: 'POST', body }),
  updateOrderStatus: (id, status) =>
    request(`/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),
  submitProof: (id, txn) =>
    request(`/orders/${encodeURIComponent(id)}/proof`, { method: 'PATCH', body: { txn } }),
  requests: () => request('/requests'),
  createRequest: (body) => request('/requests', { method: 'POST', body })
};

export const fmt = (n) => `${new Intl.NumberFormat('en-RW').format(Number(n) || 0)} FRw`;

export const PAY = {
  momo: {
    name: 'MTN Mobile Money',
    inst: 'Dial *182*8*1# and pay with the Merchant Code below. Use the Order Reference as reason.',
    account: '+250 788 123 456',
    code: 'BARAKA-MOMO-8842',
    extra: 'Name: BARAKA SHOP'
  },
  airtel: {
    name: 'Airtel Money',
    inst: 'Dial *182* or use the Airtel Money app. Pay to the merchant account below.',
    account: '+250 733 123 456',
    code: 'BARAKA-AIR-5521',
    extra: 'Name: BARAKA SHOP'
  },
  cash: {
    name: 'Cash on pickup',
    inst: 'Pay at the Baraka Shop counter in Kigali. Bring your Order Reference.',
    account: 'Baraka Shop Counter',
    code: 'PAY-AT-PICKUP',
    extra: 'Open: Mon–Sat 8:00–19:00'
  }
};

export const statuses = ['Awaiting Payment', 'Payment Submitted', 'Paid', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
