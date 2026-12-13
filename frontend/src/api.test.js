import { describe, expect, it, vi } from 'vitest'
import { createClient } from './api'

const response = (data, status = 200) => Response.json(data, { status })
const rejected = () => response({ detail: 'Expired' }, 401)

describe('in-memory session', () => {
  it('shares a refresh between concurrent access failures', async () => {
    const fetcher = vi.fn(async (url, { headers }) => {
      if (url === '/api/auth/refresh') return response({ access: 'fresh' })
      return headers.Authorization === 'Bearer fresh' ? response({ ok: true }) : rejected()
    })
    const client = createClient({ fetcher })
    client.start({ access: 'old', refresh: 'refresh' })
    await expect(Promise.all([client.request('/api/events'), client.request('/api/bookings/me')]))
      .resolves.toEqual([{ ok: true }, { ok: true }])
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1)
  })

  it('retries a definitive authentication rejection only once and ends an invalid session', async () => {
    const fetcher = vi.fn(async (url) => url === '/api/auth/refresh' ? response({ access: 'fresh' }) : rejected())
    const onExpired = vi.fn()
    const client = createClient({ fetcher, onExpired })
    client.start({ access: 'old', refresh: 'refresh' })
    await expect(client.request('/api/events')).rejects.toMatchObject({ status: 401 })
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(onExpired).toHaveBeenCalledOnce()
  })

  it.each(['/api/events/1/book', '/api/bookings/1/cancel'])('never replays an ambiguous write to %s', async (path) => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('Connection lost'))
    const client = createClient({ fetcher })
    client.start({ access: 'access', refresh: 'refresh' })
    await expect(client.request(path, { method: 'POST', body: { tickets: 1 } })).rejects.toThrow('Connection lost')
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it('does not revive a session when refresh completes after logout', async () => {
    let complete
    const refresh = new Promise((resolve) => { complete = resolve })
    const fetcher = vi.fn(async (url) => url === '/api/auth/refresh' ? refresh : rejected())
    const client = createClient({ fetcher })
    client.start({ access: 'access', refresh: 'refresh' })
    const request = client.request('/api/events')
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2))
    client.end()
    complete(response({ access: 'fresh' }))
    await expect(request).rejects.toMatchObject({ status: 401 })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
})
