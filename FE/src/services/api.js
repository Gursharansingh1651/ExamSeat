/**
 * Axios instance with:
 *  - Base URL pointing to the Express API
 *  - Request interceptor that injects the JWT from localStorage
 *  - Response interceptor that redirects to /login on 401
 *
 * Covers: Axios, API Integration, Loading & Error States (Lecture 55)
 */

import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
})

/* ── Request interceptor — attach JWT ── */
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('examSeatToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/* ── Response interceptor — handle 401 ── */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('examSeatToken')
      localStorage.removeItem('examSeatSession')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api
