import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useSession } from './session'
import {
  ErrorNotice, estimatedTotal, eventDate, eventTime, hasStarted, isUncertain, money, useClock, useResource,
} from './shared'

function EventDetails({ event }) {
  return <p><time dateTime={event.starts_at}>{eventDate(event.starts_at)} · {eventTime(event.starts_at)}</time> · {event.venue}</p>
}

export function BookEvent() {
  const { id } = useParams()
  const { state } = useLocation()
  const { api } = useSession()
  const events = useResource('/api/events')
  const event = events.data?.find((item) => String(item.id) === id)
  const now = useClock()
  const [tickets, setTickets] = useState('1')
  const [step, setStep] = useState('select')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const reviewHeading = useRef(null)
  const confirmationHeading = useRef(null)
  useEffect(() => {
    if (result) confirmationHeading.current?.focus()
    else if (step === 'review') reviewHeading.current?.focus()
  }, [step, result])

  async function confirm() {
    if (busy || !event) return
    if (hasStarted(event)) {
      setError('This event has started.')
      events.reload()
      return
    }
    setBusy(true)
    setError(null)
    try {
      setResult(await api.request(`/api/events/${id}/book`, { method: 'POST', body: { tickets: Number(tickets) } }))
    } catch (failure) {
      if (isUncertain(failure)) {
        setStep('uncertain')
        setError('We could not confirm the outcome. Check My Bookings before trying again.')
      } else {
        setError(failure)
        setStep('select')
        events.reload()
      }
    } finally {
      setBusy(false)
    }
  }

  if (result) return <section className="wrap page flow">
    <h1 ref={confirmationHeading} tabIndex={-1}>Booking confirmed</h1>
    <h2>{result.event.name}</h2>
    <EventDetails event={result.event} />
    <p>{result.ticket_count} {result.ticket_count === 1 ? 'ticket' : 'tickets'} · {money(result.total_price)}</p>
    <Link className="button primary" to="/bookings">View my bookings</Link>
  </section>

  return <section className="wrap page flow">
    <Link className="text-button" to={state?.returnTo || "/discover"}>Back to events</Link>
    <h1>{event?.name || 'Book tickets'}</h1>
    <ErrorNotice error={error} />
    {step === 'uncertain' ? <Link className="button" to="/bookings">Check My Bookings</Link> : <>
      {events.loading && <p role="status">Loading event…</p>}
      <ErrorNotice error={events.error} retry={events.reload} />
      {events.data && !event && <p>This event is no longer available to book.</p>}
      {event && <EventDetails event={event} />}
      {event && (hasStarted(event, now) || event.available_seats === 0)
        ? <p>{hasStarted(event, now) ? 'This event has started.' : 'This event is sold out.'}</p>
        : event && (step === 'review' ? <div className="stack">
          <h2 ref={reviewHeading} tabIndex={-1}>Review booking</h2>
          <p>{tickets} {tickets === '1' ? 'ticket' : 'tickets'} · Estimated total {estimatedTotal(event.ticket_price, tickets)}</p>
          <div className="actions">
            <button className="button primary" disabled={busy} onClick={confirm}>{busy ? 'Confirming…' : 'Confirm booking'}</button>
            <button className="button" disabled={busy} onClick={() => setStep('select')}>Change quantity</button>
          </div>
        </div> : <form className="stack" onSubmit={(submission) => {
          submission.preventDefault()
          setStep('review')
        }}>
          <p>{money(event.ticket_price)} per ticket · {event.available_seats} seats available</p>
          <label>Tickets<input type="number" min="1" max={event.available_seats} step="1" required
            value={tickets} onChange={(change) => setTickets(change.target.value)} /></label>
          <button className="button primary">Review booking</button>
        </form>)}
    </>}
  </section>
}

export function MyBookings() {
  const { api } = useSession()
  const bookings = useResource('/api/bookings/me')
  const now = useClock()
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const cancelButton = useRef(null)
  useEffect(() => { if (selected !== null) cancelButton.current?.focus() }, [selected])

  async function cancel(booking) {
    if (busy || hasStarted(booking.event)) return
    setBusy(true)
    setError(null)
    setNotice('')
    try {
      await api.request(`/api/bookings/${booking.id}/cancel`, { method: 'POST' })
      setNotice('Booking cancelled.')
      bookings.reload()
    } catch (failure) {
      if (isUncertain(failure)) {
        setUncertain(booking.id)
        setError('We could not confirm the cancellation. Reload bookings to check its status before trying again.')
      } else {
        setError(failure)
        bookings.reload()
      }
    } finally {
      setSelected(null)
      setBusy(false)
    }
  }

  return <section className="wrap page">
    <h1>My Bookings</h1>
    <ErrorNotice error={error} />
    {uncertain !== null && <button className="button" onClick={() => {
      setUncertain(null); setError(null); bookings.reload()
    }}>Reload bookings</button>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {bookings.loading && <p role="status">Loading bookings…</p>}
    <ErrorNotice error={bookings.error} retry={bookings.reload} />
    {bookings.data?.length === 0 && <p>You have no bookings yet. <Link className="text-button" to="/discover">Browse events</Link></p>}
    <ul className="records">
      {bookings.data?.map((booking) => {
        const cancelled = booking.status === 'cancelled'
        const eligible = !cancelled && !hasStarted(booking.event, now)
        return <li key={booking.id}>
          <article className="record">
            <h2>{booking.event.name}</h2>
            <EventDetails event={booking.event} />
            <p>{booking.ticket_count} {booking.ticket_count === 1 ? 'ticket' : 'tickets'} · {money(booking.total_price)} · <strong>{cancelled ? 'Cancelled' : 'Confirmed'}</strong></p>
            {eligible && uncertain !== booking.id && (selected === booking.id ? <div className="actions">
              <button ref={cancelButton} className="button primary" disabled={busy} onClick={() => cancel(booking)}>Confirm cancellation</button>
              <button className="button" disabled={busy} onClick={() => setSelected(null)}>Keep booking</button>
            </div> : <button className="text-button" disabled={busy} onClick={() => setSelected(booking.id)}>Cancel booking</button>)}
          </article>
        </li>
      })}
    </ul>
  </section>
}
