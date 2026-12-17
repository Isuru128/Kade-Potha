import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TOKEN_STORAGE_KEY = '@kade_potha_token';

const resolveBaseUrl = () => {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

  // On physical devices in Expo Go / Dev Client, derive the PC's LAN IP automatically
  if (__DEV__ && Platform.OS !== 'web') {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      Constants.manifest2?.extra?.expoGo?.debuggerHost;

    if (hostUri) {
      const host = hostUri.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:5000/api/v1`;
      }
    }
  }

  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, '');
  }

  // Android emulator maps host machine loopback to 10.0.2.2
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000/api/v1';
  }

  return 'http://localhost:5000/api/v1';
};

export const API_BASE_URL = resolveBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';

    if (
      status === 401 &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/register') &&
      !url.includes('/auth/google') &&
      !url.includes('/auth/change-password') &&
      unauthorizedHandler
    ) {
      unauthorizedHandler();
    }

    const message =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED'
        ? 'The connection took too long. Please check your internet and try again.'
        : error.message === 'Network Error' || !error.response
        ? 'Cannot connect to Kade Potha right now. Please check your internet connection and try again.'
        : 'Something went wrong. Please try again.');

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.errors = error.response?.data?.errors || [];
    return Promise.reject(normalizedError);
  }
);

export const healthApi = {
  check: async () => {
    const { data } = await api.get('/health');
    return data;
  },
};

export const authApi = {
  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await api.post('/auth/login', payload);
    return data;
  },
  googleAuth: async (payload) => {
    const { data } = await api.post('/auth/google', payload);
    return data;
  },
  getMe: async () => {
    const { data } = await api.get('/auth/me');
    return data;
  },
  updateMe: async (payload) => {
    const { data } = await api.put('/auth/me', payload);
    return data;
  },
  changePassword: async (payload) => {
    const { data } = await api.put('/auth/change-password', payload);
    return data;
  },
};

export const googleDriveApi = {
  connect: async (payload) => {
    const { data } = await api.post('/auth/google/drive/connect', payload);
    return data;
  },
  getStatus: async () => {
    const { data } = await api.get('/auth/google/drive/status');
    return data;
  },
  backup: async (payload = {}) => {
    const { data } = await api.post('/auth/google/drive/backup', payload);
    return data;
  },
  disconnect: async () => {
    const { data } = await api.delete('/auth/google/drive/disconnect');
    return data;
  },
  dismissPrompt: async () => {
    const { data } = await api.post('/auth/google/drive/dismiss');
    return data;
  },
};

export const productApi = {
  list: async (params = {}) => {
    const { data } = await api.get('/products', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/products/${id}`);
    return data;
  },
  getByBarcode: async (barcode) => {
    const { data } = await api.get(`/products/barcode/${encodeURIComponent(barcode)}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/products', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/products/${id}`, payload);
    return data;
  },
  adjustStock: async (id, payload) => {
    const { data } = await api.patch(`/products/${id}/stock`, payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/products/${id}`);
    return data;
  },
};

export const billApi = {
  list: async (params = {}) => {
    const { data } = await api.get('/bills', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/bills/${id}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/bills', payload);
    return data;
  },
  voidBill: async (id) => {
    const { data } = await api.patch(`/bills/${id}/void`);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/bills/${id}`);
    return data;
  },
};

export const reportApi = {
  getOverview: async (params = {}) => {
    const { data } = await api.get('/reports/overview', { params });
    return data;
  },
  getTopProducts: async (params = {}) => {
    const { data } = await api.get('/reports/top-products', { params });
    return data;
  },
  getInventory: async () => {
    const { data } = await api.get('/reports/inventory');
    return data;
  },
};

export const catalogApi = {
  search: async (params = {}) => {
    const { data } = await api.get('/catalog', { params });
    return data;
  },
  getByBarcode: async (barcode) => {
    const { data } = await api.get(`/catalog/barcode/${encodeURIComponent(barcode)}`);
    return data;
  },
};

export const supplierApi = {
  list: async (params = {}) => {
    const { data } = await api.get('/suppliers', { params });
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/suppliers', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.put(`/suppliers/${id}`, payload);
    return data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/suppliers/${id}`);
    return data;
  },
};

export const inventoryApi = {
  listMovements: async (params = {}) => {
    const { data } = await api.get('/inventory/movements', { params });
    return data;
  },
  recordGrn: async (payload) => {
    const { data } = await api.post('/inventory/grn', payload);
    return data;
  },
  recordReturn: async (payload) => {
    const { data } = await api.post('/inventory/returns', payload);
    return data;
  },
  recordNote: async (payload) => {
    const { data } = await api.post('/inventory/notes', payload);
    return data;
  },
  recordVerification: async (payload) => {
    const { data } = await api.post('/inventory/verifications', payload);
    return data;
  },
  getBatches: async (productId) => {
    const { data } = await api.get(`/inventory/batches/${productId}`);
    return data;
  },
  listPriceChanges: async (params = {}) => {
    const { data } = await api.get('/inventory/price-changes', { params });
    return data;
  },
  applyPriceChange: async (payload) => {
    const { data } = await api.post('/inventory/price-changes', payload);
    return data;
  },
  assignBarcode: async (payload) => {
    const { data } = await api.post('/inventory/barcode-assign', payload);
    return data;
  },
};

export default api;
