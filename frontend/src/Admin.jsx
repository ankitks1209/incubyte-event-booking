import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from './session'
import { ErrorNotice, eventDate, eventTime, money, useResource } from './shared'

const maxSeats = 2147483647

function localInput(value) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19)
}

function EventForm({ event, busy, save, close }) {
  const originalTime = localInput(event?.starts_at)
  function submit(submission) {
    submission.preventDefault()
    const data = Object.fromEntries(new FormData(submission.currentTarget))
    data.starts_at = event && data.starts_at === originalTime
      ? event.starts_at : new Date(data.starts_at).toISOString()
    if (!event) data.available_seats = Number(data.available_seats)
    save(data)
  }
  return <form className="stack" onSubmit={submit}>
    <h2>{event ? 'Edit event' : 'Create an event'}</h2>
    <div className="editor-fields">
      <label>Event code<input name="event_code" defaultValue={event?.event_code} required maxLength="100" /></label>
      <label>Name<input name="name" defaultValue={event?.name} required maxLength="255" /></label>
      <label>Venue<input name="venue" defaultValue={event?.venue} required maxLength="255" /></label>
      <label>Category<input name="category" defaultValue={event?.category} required maxLength="100" /></label>
      <label>Start time<input name="starts_at" type="datetime-local" step="1" defaultValue={originalTime} required /></label>
      <label>Ticket price<input name="ticket_price" type="number" min="0" max="9999999999.99" step="0.01" defaultValue={event?.ticket_price} required /></label>
      {!event && <label>Available seats<input name="available_seats" type="number" min="0" max={maxSeats} step="1" required /></label>}
    </div>
    <div className="actions">
      <button className="button primary" disabled={busy}>Save event</button>
      <button type="button" className="button" disabled={busy} onClick={close}>Close</button>
    </div>
  </form>
}

export function Admin() {
  const { api } = useSession()
  const events = useResource('/api/events')
  const [editor, setEditor] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const panel = useRef(null)
  useEffect(() => { if (editor) panel.current?.focus() }, [editor])
  const event = editor?.event
  const path = event ? `/api/events/${event.id}` : '/api/events'

  function open(mode, record) {
    setEditor({ mode, event: record })
    setError(null)
    setNotice('')
  }

  async function mutate(method, url, body, success) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api.request(url, { method, body })
      setEditor(null)
      setNotice(success)
      events.reload()
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <section className="wrap page organizer-workspace">
    <div className="section-heading">
      <div><h1>Manage events</h1><p>Create upcoming events and manage ticket availability.</p></div>
      <div className="actions">
        <Link className="text-button" to="/discover">Customer view</Link>
        <button className="button primary" disabled={busy} onClick={() => open('create')}>Create event</button>
      </div>
    </div>
    {notice && <p className="notice" role="status">{notice}</p>}
    {editor && <section ref={panel} className="editor" aria-label="Event editor" tabIndex={-1}>
      <ErrorNotice error={error} />
      {['create', 'edit'].includes(editor.mode) && <EventForm key={event?.id || 'create'} event={event} busy={busy}
        save={(body) => mutate(event ? 'PUT' : 'POST', path, body, event ? 'Event updated.' : 'Event created.')}
        close={() => setEditor(null)} />}
      {editor.mode === 'seats' && <form className="stack" onSubmit={(submission) => {
        submission.preventDefault()
        const seats = Number(new FormData(submission.currentTarget).get('seats'))
        mutate('POST', `${path}/add-seats`, { seats }, 'Seats added.')
      }}>
        <h2>Add seats to {event.name}</h2>
        <label>Seats to add<input name="seats" required type="number" step="1" min="1" max={maxSeats} /></label>
        <div className="actions">
          <button className="button primary" disabled={busy}>Save seats</button>
          <button className="button" type="button" disabled={busy} onClick={() => setEditor(null)}>Close</button>
        </div>
      </form>}
      {editor.mode === 'delete' && <div className="stack">
        <h2>Delete {event.name}?</h2>
        <p>The event will be removed from discovery. Events with confirmed bookings cannot be deleted.</p>
        <div className="actions">
          <button className="button primary" disabled={busy} onClick={() => mutate('DELETE', path, undefined, 'Event deleted.')}>Confirm deletion</button>
          <button className="button" disabled={busy} onClick={() => setEditor(null)}>Keep event</button>
        </div>
      </div>}
    </section>}
    <h2 className="inventory-heading">Upcoming events</h2>
    {events.loading && <p role="status">Loading events…</p>}
    <ErrorNotice error={events.error} retry={events.reload} />
    {events.data?.length === 0 && <p>No upcoming events to manage.</p>}
    <ul className="records">
      {events.data?.map((item) => <li key={item.id}>
        <article className="record admin-record" aria-label={item.name}>
          <div>
            <h3>{item.name}</h3>
            <p>{eventDate(item.starts_at)} · {eventTime(item.starts_at)} · {item.venue}</p>
            <p>{item.category} · {item.event_code}</p>
            <p>{money(item.ticket_price)} per ticket · <span>{item.available_seats} seats available</span>
              {item.available_seats === 0 && <strong> · Sold out</strong>}
            </p>
          </div>
          <div className="actions">
            <button className="button" disabled={busy} onClick={() => open('edit', item)}>Edit</button>
            <button className="button" disabled={busy} onClick={() => open('seats', item)}>Add seats</button>
            <button className="text-button" disabled={busy} onClick={() => open('delete', item)}>Delete</button>
          </div>
        </article>
      </li>)}
    </ul>
  </section>
}
