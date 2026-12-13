import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useSession } from './session'
import { CategoryArtwork } from './TicketArtwork'
import {
  ErrorNotice, estimatedTotal, eventDate, eventTime, hasStarted, isUncertain, money, useClock, useResource,
} from './shared'

function EventDetails({ event }) {
  return <p><time dateTime={event.starts_at}>{eventDate(event.starts_at)} · {eventTime(event.starts_at)}</time>{event.venue && <> · {event.venue}</>}</p>
}

function BookingTicket({ booking, children }) {
  return <article className="booking-ticket" aria-label={booking.event.name}>
    <div className="ticket-main">
      <p className="event-date">Booking #{booking.id}</p>
      <h2>{booking.event.name}</h2>
      <EventDetails event={booking.event} />
      {children}
    </div>
    <dl className="ticket-stub">
      <div><dt>Status</dt><dd>{booking.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}</dd></div>
      <div><dt>Tickets</dt><dd>{booking.ticket_count}</dd></div>
      <div><dt>Booking total</dt><dd>{money(booking.total_price)}</dd></div>
    </dl>
  </article>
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
  const quantity = Number(tickets)
  const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= event?.available_seats

  const reviewHeading = useRef(null)
  const confirmationHeading = useRef(null)
  useEffect(() => {
    if (result) confirmationHeading.current?.focus()
    else if (step === 'review') reviewHeading.current?.focus()
  }, [step, result])

  async function confirm() {
    if (busy || !event || !validQuantity) return
    if (hasStarted(event)) {
      setError('This event has started.')
      events.reload()
      return
    }
    setBusy(true)
    setError(null)
    try {
      setResult(await api.request(`/api/events/${id}/book`, { method: 'POST', body: { tickets: quantity } }))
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

  if (result) return <section className="wrap page event-journey">
    <h1 ref={confirmationHeading} tabIndex={-1}>Booking confirmed</h1>
    <BookingTicket booking={{ ...result, event: { ...event, ...result.event } }} />
    <Link className="button primary" to="/bookings">View my bookings</Link>
  </section>

  return <section className="wrap page event-journey">
    <Link className="text-button" to={state?.returnTo || "/discover"}>Back to events</Link>
    <h1>{event?.name || 'Event details'}</h1>
    <ErrorNotice error={error} />
    {step === 'uncertain' ? <Link className="button" to="/bookings">Check My Bookings</Link> : <>
      {events.loading && <p role="status">Loading event…</p>}
      <ErrorNotice error={events.error} retry={events.reload} />
      {events.data && !event && <div className="product-empty"><p>This event is no longer available to book.</p></div>}
      {event && <div className="event-journey-grid">
        <div className="event-facts">
          <CategoryArtwork category={event.category} />
          <dl>
            <div><dt>Category</dt><dd>{event.category}</dd></div>
            <div><dt>Venue</dt><dd>{event.venue}</dd></div>
            <div><dt>Date and time</dt><dd><time dateTime={event.starts_at}>{eventDate(event.starts_at)} · {eventTime(event.starts_at)}</time></dd></div>
          </dl>
        </div>
        <div className="ticket-selection">
          {hasStarted(event, now) || event.available_seats === 0
            ? <><h2>Tickets</h2><p>{hasStarted(event, now) ? 'This event has started.' : 'This event is sold out.'}</p></>
            : step === 'review' ? <div className="stack">
              <h2 ref={reviewHeading} tabIndex={-1}>Review booking</h2>
              <p>{quantity} {quantity === 1 ? 'ticket' : 'tickets'} · Estimated total {estimatedTotal(event.ticket_price, quantity)}</p>
              <div className="actions">
                <button className="button primary" disabled={busy} onClick={confirm}>{busy ? 'Confirming…' : 'Confirm booking'}</button>
                <button className="button" disabled={busy} onClick={() => setStep('select')}>Change quantity</button>
              </div>
            </div> : <form className="stack" onSubmit={(submission) => {
              submission.preventDefault()
              if (validQuantity) setStep('review')
            }}>
              <h2>Tickets</h2>
              <p>{money(event.ticket_price)} per ticket · {event.available_seats} seats available</p>
              <label>Tickets<input type="number" min="1" max={event.available_seats} step="1" required
                value={tickets} onChange={(change) => setTickets(change.target.value)} /></label>
              {validQuantity && <p>Estimated total <strong>{estimatedTotal(event.ticket_price, quantity)}</strong></p>}
              <button className="button primary">Review booking</button>
            </form>}
        </div>
      </div>}
    </>}
  </section>
}

export function MyBookings() {
  const { api } = useSession()
  const bookings = useResource('/api/bookings/me')
  const now = useClock()
  const [view, setView] = useState('upcoming')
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
      setView('cancelled')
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

  const visibleBookings = bookings.data?.filter((booking) => {
    if (booking.status === 'cancelled') return view === 'cancelled'
    return view === (hasStarted(booking.event, now) ? 'past' : 'upcoming')
  })
  if (view === 'upcoming') {
    visibleBookings?.sort((a, b) => Date.parse(a.event.starts_at) - Date.parse(b.event.starts_at))
  }

  return <section className="wrap page booking-history">
    <h1>My Bookings</h1>
    <nav className="categories" aria-label="Booking views">
      {['Upcoming', 'Past', 'Cancelled'].map((label) => {
        const value = label.toLowerCase()
        return <button key={label} type="button" aria-pressed={value === view}
          onClick={() => { setView(value); setSelected(null) }}>{label}</button>
      })}
    </nav>
    <ErrorNotice error={error} />
    {uncertain !== null && <button className="button" onClick={() => {
      setUncertain(null); setError(null); bookings.reload()
    }}>Reload bookings</button>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {bookings.loading && <p role="status">Loading bookings…</p>}
    <ErrorNotice error={bookings.error} retry={bookings.reload} />
    {visibleBookings?.length === 0 && <div className="product-empty">
      <h2>{bookings.data.length === 0 ? 'Your tickets will appear here.' : `No ${view} bookings`}</h2>
      {view === 'upcoming' && <Link className="button primary" to="/discover">Explore events</Link>}
    </div>}
    <ul className="records history-records">
      {visibleBookings?.map((booking) => <li key={booking.id}>
        <BookingTicket booking={booking}>
          {view === 'upcoming' && uncertain !== booking.id && (selected === booking.id ? <div className="actions">
            <button ref={cancelButton} className="button primary" disabled={busy} onClick={() => cancel(booking)}>Confirm cancellation</button>
            <button className="button" disabled={busy} onClick={() => setSelected(null)}>Keep booking</button>
          </div> : <button className="text-button" disabled={busy} onClick={() => setSelected(booking.id)}>Cancel booking</button>)}
        </BookingTicket>
      </li>)}
    </ul>
  </section>
}
