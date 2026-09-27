import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isAuthCheck = error.config?.url?.includes('/auth/me')
      const publicPaths = ['/', '/about', '/login', '/register']
      const onPublicPage = publicPaths.includes(window.location.pathname)

      // The auth check (/auth/me) runs on every page load, including public
      // pages, and is *expected* to 401 when the visitor isn't logged in —
      // that alone should never force a redirect. Only bounce to /login when
      // an actual protected action fails while the user is on a private page.
      if (!isAuthCheck && !onPublicPage) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
