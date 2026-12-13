export class ApiError extends Error {
  constructor(status, payload) {
    const details = payload?.detail || Object.entries(payload || {})
      .filter(([, value]) => Array.isArray(value))
      .map(([field, value]) => field === 'non_field_errors' ? value.join(' ') : `${field}: ${value.join(' ')}`)
      .join(' ')
    super(details || 'The request failed. Please try again.')
    this.status = status
    this.payload = payload
  }
}

async function send(fetcher, path, { method = 'GET', body, token, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetcher(path, {
    method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (response.status === 204) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, payload)
  if (payload === null) throw new Error('The server returned an unreadable response.')
  return payload
}

export function createClient({ fetcher = globalThis.fetch } = {}) {
  let tokens = null
  return {
    publicRequest: (path, options) => send(fetcher, path, options),
    start: (next) => { tokens = { ...next } },
    end: () => { tokens = null },
    request: (path, options) => send(fetcher, path, { ...options, token: tokens?.access }),
  }
}
