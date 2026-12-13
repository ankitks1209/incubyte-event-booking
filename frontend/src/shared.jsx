import { useEffect, useState } from 'react'
import { useSession } from './session'

export function useResource(path) {
  const { api } = useSession()
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api.request(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, revision, data })
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ path, revision, error })
      },
    )
    return () => controller.abort()
  }, [api, path, revision])

  const ready = result?.path === path && result?.revision === revision
  return { ...(ready ? result : {}), loading: Boolean(path && !ready), reload: () => setRevision((n) => n + 1) }
}

export function useClock() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = setInterval(update, 15000)
    window.addEventListener('focus', update)
    return () => { clearInterval(timer); window.removeEventListener('focus', update) }
  }, [])
  return now
}

const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const priceFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

export const eventDate = (value) => dateFormat.format(new Date(value))
export const eventTime = (value) => timeFormat.format(new Date(value))
export const money = (value) => priceFormat.format(value)

export function estimatedTotal(unitPrice, tickets) {
  const cents = BigInt(unitPrice.replace('.', '')) * BigInt(tickets)
  return money(`${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`)
}
export const hasStarted = (event, now = Date.now()) => Date.parse(event.starts_at) <= now
export const isUncertain = (error) => !error.status || error.status >= 500

export function ErrorNotice({ error, retry }) {
  if (!error) return null
  return <div className="notice error" role="alert">
    <p>{error.message || error}</p>
    {retry && <button className="text-button" onClick={retry}>Try again</button>}
  </div>
}
