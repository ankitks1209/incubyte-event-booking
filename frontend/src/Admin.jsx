import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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
    {event && <h2>Edit event</h2>}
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

export function OrganizerHeader() {
  const { signOut } = useSession()
  return <header className="organizer-header">
    <div className="wrap organizer-header-inner">
      <div className="organizer-brand">
        <Link className="wordmark" to="/admin" aria-label="Evently organizer home">Evently<span>.</span></Link>
        <span>Organizer workspace</span>
      </div>
      <div className="organizer-account">
        <Link to="/discover">Switch to customer view</Link>
        <button type="button" onClick={signOut}>Sign out</button>
      </div>
    </div>
  </header>
}

function EventCatalog({ events, busy, open, creatingLink }) {
  if (events.loading) return <p role="status">Loading events…</p>
  if (events.error) return <ErrorNotice error={events.error} retry={events.reload} />
  const items = events.data || []
  return <>
    <dl className="organizer-summary">
      <div><dt>Upcoming events</dt><dd>{items.length}</dd></div>
      <div><dt>Sold-out events</dt><dd>{items.filter((item) => item.available_seats === 0).length}</dd></div>
    </dl>
    {items.length === 0 ? <div className="product-empty">
      <h2>No upcoming events</h2>
      <p>Create an event to add it to the catalogue.</p>
      <Link className="text-button" to={creatingLink}>Create your first event</Link>
    </div> : <table className="organizer-table" role="table">
      <caption className="sr-only">Upcoming events</caption>
      <thead role="rowgroup"><tr role="row">
        {['Event', 'Schedule & venue', 'Ticket price', 'Availability', 'Actions'].map((label) =>
          <th key={label} scope="col" role="columnheader">{label}</th>)}
      </tr></thead>
      <tbody role="rowgroup">{items.map((item) => <tr key={item.id} role="row" aria-label={item.name}>
        <th scope="row" role="rowheader">
          <span className="organizer-event-name">{item.name}</span>
          <span className="organizer-detail">{item.category} · {item.event_code}</span>
        </th>
        <td role="cell">
          <time dateTime={item.starts_at}>{eventDate(item.starts_at)} · {eventTime(item.starts_at)}</time>
          <span className="organizer-detail">{item.venue}</span>
        </td>
        <td role="cell" className="organizer-price">{money(item.ticket_price)}</td>
        <td role="cell">{item.available_seats === 0
          ? <strong className="organizer-sold-out">Sold out</strong> : `${item.available_seats} seats available`}</td>
        <td role="cell"><div className="organizer-actions">
          <button type="button" className="button" disabled={busy} aria-label={`Edit ${item.name}`} onClick={() => open('edit', item)}>Edit</button>
          <button type="button" className="button" disabled={busy} aria-label={`Add seats to ${item.name}`} onClick={() => open('seats', item)}>Add seats</button>
          <button type="button" className="text-button" disabled={busy} aria-label={`Delete ${item.name}`} onClick={() => open('delete', item)}>Delete</button>
        </div></td>
      </tr>)}</tbody>
    </table>}
  </>
}

export function Admin() {
  const { api } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const creatingLink = '/admin?mode=create'
  const creating = params.get('mode') === 'create'
  const events = useResource(creating ? null : '/api/events')
  const [editor, setEditor] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const panel = useRef(null)
  const heading = useRef(null)
  const mode = creating ? 'create' : editor?.mode
  useEffect(() => { if (mode) panel.current?.focus() }, [mode, editor])
  const event = creating ? null : editor?.event
  const path = event ? `/api/events/${event.id}` : '/api/events'

  function open(mode, record) {
    setEditor({ mode, event: record })
    setError(null)
    setNotice('')
  }

  function clearEditor() {
    setEditor(null)
    setError(null)
  }

  function changeView() {
    clearEditor()
    setNotice('')
  }

  function closeEditor() {
    clearEditor()
    if (creating) navigate('/admin', { replace: true })
    heading.current?.focus()
  }

  async function mutate(method, url, body, success) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api.request(url, { method, body })
      closeEditor()
      setNotice(success)
      events.reload()
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <div className="organizer-layout wrap">
    <aside className="organizer-sidebar">
      <nav aria-label="Organizer">
        <Link to="/admin" aria-current={!creating ? 'page' : undefined} onClick={changeView}>Manage events</Link>
        <Link to={creatingLink} className="button primary" aria-current={creating ? 'page' : undefined} onClick={changeView}>Create event</Link>
      </nav>
    </aside>
    <section className="organizer-workspace" aria-labelledby="organizer-heading">
      <h1 id="organizer-heading" ref={heading} tabIndex={-1}>{creating ? 'Create an event' : 'Manage events'}</h1>
      {notice && !creating && <p className="notice" role="status">{notice}</p>}
      {mode && <section ref={panel} className="editor" aria-label="Event editor" tabIndex={-1}>
        <ErrorNotice error={error} />
        {['create', 'edit'].includes(mode) && <EventForm key={event?.id || 'create'} event={event} busy={busy}
          save={(body) => mutate(event ? 'PUT' : 'POST', path, body, event ? 'Event updated.' : 'Event created.')}
          close={closeEditor} />}
        {mode === 'seats' && <form className="stack" onSubmit={(submission) => {
          submission.preventDefault()
          const seats = Number(new FormData(submission.currentTarget).get('seats'))
          mutate('POST', `${path}/add-seats`, { seats }, 'Seats added.')
        }}>
          <h2>Add seats to {event.name}</h2>
          <label>Seats to add<input name="seats" required type="number" step="1" min="1" max={maxSeats} /></label>
          <div className="actions">
            <button className="button primary" disabled={busy}>Save seats</button>
            <button className="button" type="button" disabled={busy} onClick={closeEditor}>Close</button>
          </div>
        </form>}
        {mode === 'delete' && <div className="stack">
          <h2>Delete {event.name}?</h2>
          <p>The event will be removed from discovery. Events with confirmed bookings cannot be deleted.</p>
          <div className="actions">
            <button className="button primary" disabled={busy} onClick={() => mutate('DELETE', path, undefined, 'Event deleted.')}>Confirm deletion</button>
            <button className="button" disabled={busy} onClick={closeEditor}>Keep event</button>
          </div>
        </div>}
      </section>}
      {!creating && <EventCatalog events={events} busy={busy} open={open} creatingLink={creatingLink} />}
    </section>
  </div>
}
