const BASE_URL = 'http://localhost:8000'

// Reads the JWT token that Supabase Auth stores after login.
// We'll wire up the real Supabase auth later (Task 6) — for now this
// just checks a placeholder location so the rest of this file works.
function getToken() {
  return localStorage.getItem('supabase_token')
}

async function request(path, options = {}) {
  const token = getToken()

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    // Backend error shape from the API contract: { detail, code }
    const message = data?.detail || 'Something went wrong'
    const code = data?.code || 'UNKNOWN_ERROR'
    throw { message, code, status: response.status }
  }

  return data
}

export const api = {
  get: (path) => request(path, { method: 'GET' }),
  post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) }),
  put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (path) => request(path, { method: 'DELETE' }),
}