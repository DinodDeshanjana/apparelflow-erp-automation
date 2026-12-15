import api from './api';

export const authApi = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

export const usersApi = {
  getAll: (params) => api.get('/users', { params }),
  updateApproval: (id, approvalStatus) =>
    api.patch(`/users/${id}/approval`, { approvalStatus }),
  updateRole: (id, data) => api.patch(`/users/${id}/role`, data),
  remove: (id) => api.delete(`/users/${id}`),
};

export const dashboardApi = {
  getSummary: (params) => api.get('/dashboard/summary', { params }),
};

export const materialsApi = {
  getAll: (params) => api.get('/materials', { params }),
  getById: (id) => api.get(`/materials/${id}`),
  create: (data) => api.post('/materials', data),
  update: (id, data) => api.put(`/materials/${id}`, data),
  remove: (id) => api.delete(`/materials/${id}`),
  stockIn: (id, data) => api.post(`/materials/${id}/stock-in`, data),
  stockOut: (id, data) => api.post(`/materials/${id}/stock-out`, data),
  getTransactions: (params) => api.get('/materials/transactions', { params }),
};

export const productionApi = {
  getAll: (params) => api.get('/production', { params }),
  getById: (id) => api.get(`/production/${id}`),
  create: (data) => api.post('/production', data),
  update: (id, data) => api.put(`/production/${id}`, data),
  updateStatus: (id, productionStatus) =>
    api.patch(`/production/${id}/status`, { productionStatus }),
  issueMaterials: (id, data) => api.post(`/production/${id}/issue-materials`, data),
  remove: (id) => api.delete(`/production/${id}`),
};

export const qualityApi = {
  getAll: (params) => api.get('/quality', { params }),
  getById: (id) => api.get(`/quality/${id}`),
  create: (data) => api.post('/quality', data),
  updateReview: (id, data) => api.patch(`/quality/${id}/review`, data),
};

export const finishedGoodsApi = {
  getAll: (params) => api.get('/finished-goods', { params }),
  getById: (id) => api.get(`/finished-goods/${id}`),
  create: (data) => api.post('/finished-goods', data),
  update: (id, data) => api.put(`/finished-goods/${id}`, data),
};

export const helpdeskApi = {
  getAll: (params) => api.get('/helpdesk', { params }),
  getById: (id) => api.get(`/helpdesk/${id}`),
  create: (data) => api.post('/helpdesk', data),
  update: (id, data) => api.put(`/helpdesk/${id}`, data),
  remove: (id) => api.delete(`/helpdesk/${id}`),
};
