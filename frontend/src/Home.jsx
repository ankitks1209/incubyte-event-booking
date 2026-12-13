import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ErrorNotice, eventDate, eventTime, hasStarted, money, useClock, useResource } from './shared'

import { CategoryArtwork } from './TicketArtwork'

const blank = { name: '', venue: '', date_from: '', date_to: '', price_min: '', price_max: '' }

function EventListing({ event, now }) {
  const { pathname, search } = useLocation()
  const started = hasStarted(event, now)
  const soldOut = event.available_seats === 0
  const destination = `/events/${event.id}/book`
  const state = { returnTo: pathname + search }
  return <li>
    <article className="listing">
      <CategoryArtwork category={event.category} />
      <time className="event-date" dateTime={event.starts_at}>{eventDate(event.starts_at)} · {eventTime(event.starts_at)}</time>
      <h3>{event.name}</h3>
      <p>{event.venue} <span aria-hidden="true">·</span> {event.category}</p>
      <div className="listing-action">
        <span className="price">{money(event.ticket_price)}{!started && !soldOut && <small> · {event.available_seats} seats left</small>}</span>
        {started || soldOut
          ? <span className="listing-unavailable"><span>{started ? 'Started' : 'Sold out'}</span>
            {!started && <Link className="text-button" to={destination} state={state} aria-label={`View details for ${event.name}`}>View details</Link>}
          </span>
          : <Link className="text-button" to={destination} state={state} aria-label={`Book tickets for ${event.name}`}>Book tickets <span aria-hidden="true">→</span></Link>}
      </div>
    </article>
  </li>
}

export function Home() {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(() => Object.fromEntries(
    Object.keys(blank).map((key) => [key, params.get(key) || '']),
  ))
  const category = params.get('category') || ''
  const [validation, setValidation] = useState('')
  const base = useResource('/api/events')
  const filtered = useResource(params.size ? `/api/events/search?${params}` : null)
  const results = params.size ? filtered : base
  const now = useClock()
  const categories = [...new Map((base.data || []).map(({ category: name }) => [name.toLowerCase(), name])).values()]
    .sort((a, b) => a.localeCompare(b))

  function field(key) {
    return { value: draft[key], onChange: (event) => setDraft({ ...draft, [key]: event.target.value }) }
  }

  function search(event) {
    event.preventDefault()
    if (draft.date_from && draft.date_to && draft.date_from > draft.date_to) {
      setValidation('The end date must be on or after the start date.')
      return
    }
    if (draft.price_min && draft.price_max && Number(draft.price_min) > Number(draft.price_max)) {
      setValidation('The maximum price must be at least the minimum price.')
      return
    }
    setValidation('')
    const next = Object.entries({ ...draft, name: draft.name.trim(), venue: draft.venue.trim(), category })
    setParams(new URLSearchParams(next.filter(([, value]) => value)), { replace: true })
  }

  function selectCategory(label) {
    const next = new URLSearchParams(params)
    if (label) next.set('category', label)
    else next.delete('category')
    setParams(next, { replace: true })
  }

  function clear() {
    setDraft(blank)
    setParams({}, { replace: true })
    setValidation('')
  }

  return <>
    <form className="search wrap" aria-label="Search events" onSubmit={search}>
      <div className="search-row">
        <label>Event name<input placeholder="Search events" {...field('name')} /></label>
        <label>Venue<input placeholder="Search venues" {...field('venue')} /></label>
        <button className="button primary" type="submit">Search</button>
      </div>
      <details className="search-options">
        <summary>Date and price</summary>
        <p className="filter-note">Date ranges use UTC.</p>
        <div className="range-fields">
          <label>From date<input type="date" {...field('date_from')} /></label>
          <label>To date<input type="date" {...field('date_to')} /></label>
          <label>Minimum price<input type="number" min="0" step="0.01" {...field('price_min')} /></label>
          <label>Maximum price<input type="number" min="0" step="0.01" {...field('price_max')} /></label>
        </div>
      </details>
      <ErrorNotice error={validation} />
    </form>

    <section id="results" className="wrap results" aria-labelledby="discovery-title">
      <h1 id="discovery-title">Discover events</h1>
      {categories.length > 0 && <nav className="categories" aria-label="Event categories">
        {['', ...categories].map((label) => <button key={label} type="button"
          aria-pressed={label.toLowerCase() === category.toLowerCase()} onClick={() => selectCategory(label)}>{label || 'All events'}</button>)}
      </nav>}
      <div className="section-heading">
        <h2 id="results-title">{params.size ? 'Search results' : 'Upcoming events'}</h2>
        {params.size > 0 && <button className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <p className="result-count" role="status">{results.loading ? 'Loading events…' : results.data?.length > 0 && params.size
        ? `${results.data.length} ${results.data.length === 1 ? 'event' : 'events'} found` : ''}</p>
      <ErrorNotice error={results.error} retry={results.reload} />
      {results.data?.length === 0 && <div className="product-empty">
        <h3>{params.size ? 'No events match these filters.' : 'No upcoming events are listed yet.'}</h3>
        <p>{params.size ? 'Try a different venue, date range, or category.' : 'Check back when more events have been added.'}</p>
      </div>}
      <ul className="event-grid">
        {results.data?.map((event) => <EventListing key={event.id} event={event} now={now} />)}
      </ul>
    </section>
  </>
}
