// API Service Client for Kopi Ruang Kita
// Connects to Express Backend deployed on Render / localhost

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const getAuthToken = () => {
  return (
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    localStorage.getItem('krk_token') ||
    ''
  );
};

const getAuthHeaders = (extra = {}) => {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};

const handleResponse = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg = data.message || `Request failed with status ${response.status}`;
    throw new Error(errorMsg);
  }
  return data;
};

export const api = {
  // Health check
  checkHealth: async () => {
    const res = await fetch(`${API_BASE_URL}/health`);
    return handleResponse(res);
  },

  // Auth
  login: async (username, password) => {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    return handleResponse(res);
  },

  getManageableUsers: async () => {
    const res = await fetch(`${API_BASE_URL}/auth/users`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  changePassword: async ({ targetUserId, currentPassword, newPassword }) => {
    const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ targetUserId, currentPassword, newPassword }),
    });
    return handleResponse(res);
  },

  // Menus
  getMenus: async (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    const url = `${API_BASE_URL}/menus${queryString ? `?${queryString}` : ''}`;
    const res = await fetch(url);
    return handleResponse(res);
  },

  createMenu: async (menuPayload) => {
    const res = await fetch(`${API_BASE_URL}/menus`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(menuPayload),
    });
    return handleResponse(res);
  },

  updateMenu: async (id, menuPayload) => {
    const res = await fetch(`${API_BASE_URL}/menus/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(menuPayload),
    });
    return handleResponse(res);
  },

  deleteMenu: async (id) => {
    const res = await fetch(`${API_BASE_URL}/menus/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Orders
  createOrder: async (orderPayload) => {
    const res = await fetch(`${API_BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    return handleResponse(res);
  },

  getOrders: async (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    const url = `${API_BASE_URL}/orders${queryString ? `?${queryString}` : ''}`;
    const res = await fetch(url, { headers: getAuthHeaders() });
    return handleResponse(res);
  },

  getOrderPaymentProof: async (id) => {
    const res = await fetch(
      `${API_BASE_URL}/orders/${encodeURIComponent(id)}/payment-proof`,
      { headers: getAuthHeaders() }
    );
    return handleResponse(res);
  },

  updateOrderStatus: async (id, status) => {
    const res = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status }),
    });
    return handleResponse(res);
  },

  getOrderByCode: async (orderCode) => {
    const res = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderCode)}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Promos
  getPromos: async () => {
    const res = await fetch(`${API_BASE_URL}/promos`);
    return handleResponse(res);
  },

  // Contacts
  sendContactMessage: async ({ nama, noHp, pesan }) => {
    const res = await fetch(`${API_BASE_URL}/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama, noHp, pesan }),
    });
    return handleResponse(res);
  },
};

export default api;