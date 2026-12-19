const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}/api${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Permintaan gagal (${response.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),

  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  getDashboard: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(`/dashboard${q ? `?${q}` : ''}`);
  },

  getMaterials: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(`/materials${q ? `?${q}` : ''}`);
  },

  createMaterial: (payload) =>
    request('/materials', { method: 'POST', body: JSON.stringify(payload) }),

  updateMaterial: (id, payload) =>
    request(`/materials/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  getReferences: () => request('/transactions/references'),

  postGoodsReceipt: (payload) =>
    request('/transactions/goods-receipt', { method: 'POST', body: JSON.stringify(payload) }),

  postGoodsIssue: (payload) =>
    request('/transactions/goods-issue', { method: 'POST', body: JSON.stringify(payload) }),

  postBatchSpk: (payload) =>
    request('/movements/batch-spk', { method: 'POST', body: JSON.stringify(payload) }),

  getLots: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(`/lots${q ? `?${q}` : ''}`);
  },

  getLotBySerial: (serial) => request(`/lots/${encodeURIComponent(serial)}`),

  markLotSurveyed: (id, survey_notes) =>
    request(`/lots/${encodeURIComponent(id)}/survey`, {
      method: 'PATCH',
      body: JSON.stringify({ survey_notes }),
    }),

  getLotHistory: (serial) => request(`/lots/${encodeURIComponent(serial)}/history`),

  getMovements: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(`/movements${q ? `?${q}` : ''}`);
  },

  getSimilarityForecast: () => request('/analytics/similarity-forecast'),

  // === Sales Order Management (Integrated with MM) ===
  getSalesOverview: () => request('/sales/overview'),
  getSalesCatalog: () => request('/sales/catalog'),

  getSalesCustomers: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(`/sales/customers${q ? `?${q}` : ''}`);
  },
  createSalesCustomer: (payload) =>
    request('/sales/customers', { method: 'POST', body: JSON.stringify(payload) }),

  getSalesOrders: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(`/sales/orders${q ? `?${q}` : ''}`);
  },
  createSalesOrder: (payload) =>
    request('/sales/orders', { method: 'POST', body: JSON.stringify(payload) }),
  actionSalesOrder: (id, payload) =>
    request(`/sales/orders/${encodeURIComponent(id)}/action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  paySalesInvoice: (id, payload) =>
    request(`/sales/invoices/${encodeURIComponent(id)}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCashierSessions: () => request('/sales/sessions'),
  openCashierSession: (payload) =>
    request('/sales/sessions/open', { method: 'POST', body: JSON.stringify(payload) }),
  closeCashierSession: (id, payload) =>
    request(`/sales/sessions/${encodeURIComponent(id)}/close`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPosTransactions: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    ).toString();
    return request(`/sales/pos-transactions${q ? `?${q}` : ''}`);
  },
  postPosCheckout: (payload) =>
    request('/sales/pos-checkout', { method: 'POST', body: JSON.stringify(payload) }),

  getSalesAnalysis: () => request('/sales/analysis'),
};

export function formatNum(val, maxDec = 2) {
  const num = Number(val || 0);
  return num.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDec,
  });
}

export function formatFixed(val, decimals = 2) {
  const num = Number(val || 0);
  return num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatRp(val) {
  return 'Rp ' + Math.round(Number(val || 0)).toLocaleString('id-ID');
}

export function isPreciousMetal(karatSpec) {
  return /24K|22K|18K|17K|16K|Emas|Perak|925/i.test(karatSpec || '');
}
