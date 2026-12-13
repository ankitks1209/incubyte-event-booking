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

export function createClient({ fetcher = globalThis.fetch, onExpired = () => {} } = {}) {
  let session = null

  function expire(current) {
    if (session === current) {
      session = null
      onExpired()
    }
  }

  async function refresh(current) {
    if (!current.refreshing) {
      current.refreshing = send(fetcher, '/api/auth/refresh', {
        method: 'POST',
        body: { refresh: current.refresh },
      }).then(({ access }) => {
        current.access = access
      }).catch((error) => {
        if (error.status === 400 || error.status === 401) expire(current)
        throw error
      }).finally(() => {
        current.refreshing = null
      })
    }
    await current.refreshing
  }

  return {
    publicRequest: (path, options) => send(fetcher, path, options),
    start: (tokens) => { session = { ...tokens } },
    end: () => { session = null },
    async request(path, options = {}) {
      const current = session
      const token = current?.access
      try {
        return await send(fetcher, path, { ...options, token })
      } catch (error) {
        // JWT middleware rejects a 401 before the view can mutate anything.
        if (error.status !== 401 || !current || session !== current) throw error
        if (token === current.access) await refresh(current)
        if (session !== current) throw error
        options.signal?.throwIfAborted()
        try {
          return await send(fetcher, path, { ...options, token: current.access })
        } catch (retryError) {
          if (retryError.status === 401) expire(current)
          throw retryError
        }
      }
    },
  }
}
