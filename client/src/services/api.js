import axios from 'axios';

export const api = axios.create({ baseURL: '/api', timeout: 10000 });

api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error.response?.data?.error?.message || error.message || 'Unexpected API error')
);
