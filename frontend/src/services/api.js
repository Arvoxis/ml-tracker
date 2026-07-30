import axios from 'axios'

const BASE_URL = 'http://localhost:8000'

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Called once from AuthContext whenever the token changes,
// so every future request automatically includes it.
export function setAuthToken(token) {
  if (token) {
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`
  } else {
    delete apiClient.defaults.headers.common['Authorization']
  }
}

// Normalizes errors into the { message, code } shape from the API contract
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const detail = error.response?.data?.detail || 'Something went wrong'
    const code = error.response?.data?.code || 'UNKNOWN_ERROR'
    return Promise.reject({ message: detail, code, status: error.response?.status })
  }
)