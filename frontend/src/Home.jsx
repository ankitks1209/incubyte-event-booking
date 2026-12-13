import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorNotice, eventDate, eventTime, hasStarted, money, useClock, useResource } from './shared'

const blank = { name: '', venue: '', date_from: '', date_to: '', price_min: '', price_max: '' }

function EventListing({ event, now }) {
  const started = hasStarted(event, now)
  const soldOut = event.available_seats === 0
  return <li>
    <article className="listing">
      <time className="event-date" dateTime={event.starts_at}>{eventDate(event.starts_at)} · {eventTime(event.starts_at)}</time>
      <h3>{event.name}</h3>
      <p>{event.venue} <span aria-hidden="true">·</span> {event.category}</p>
      <div className="listing-action">
        <span className="price">{money(event.ticket_price)}</span>
        {started || soldOut
          ? <span>{started ? 'Started' : 'Sold out'}</span>
          : <Link className="text-button" to={`/events/${event.id}/book`} aria-label={`Book ${event.name}`}>Book tickets <span aria-hidden="true">→</span></Link>}
      </div>
    </article>
  </li>
}

export function Home() {
  const [draft, setDraft] = useState(blank)
  const [applied, setApplied] = useState(blank)
  const [category, setCategory] = useState('')
  const [validation, setValidation] = useState('')
  const base = useResource('/api/events')
  const params = new URLSearchParams(Object.entries({ ...applied, category }).filter(([, value]) => value))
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
    setApplied({ ...draft, name: draft.name.trim(), venue: draft.venue.trim() })
  }

  function clear() {
    setDraft(blank)
    setApplied(blank)
    setCategory('')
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
        <div className="range-fields">
          <label>From date<input type="date" {...field('date_from')} /></label>
          <label>To date<input type="date" {...field('date_to')} /></label>
          <label>Minimum price<input type="number" min="0" step="0.01" {...field('price_min')} /></label>
          <label>Maximum price<input type="number" min="0" step="0.01" {...field('price_max')} /></label>
        </div>
      </details>
      <ErrorNotice error={validation} />
    </form>

    <section className="editorial wrap" aria-labelledby="homepage-title">
      <h1 id="homepage-title">What’s on<span>.</span></h1>
      <img src="/concert-crowd.jpg" width="1200" height="800" alt="" fetchPriority="high" />
    </section>

    <section className="wrap results" aria-labelledby="results-title">
      {categories.length > 0 && <nav className="categories" aria-label="Event categories">
        {['', ...categories].map((label) => <button key={label} type="button"
          aria-pressed={label === category} onClick={() => setCategory(label)}>{label || 'All events'}</button>)}
      </nav>}
      <div className="section-heading">
        <h2 id="results-title">{params.size ? 'Search results' : 'Upcoming events'}</h2>
        {params.size > 0 && <button className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <p className="sr-only" role="status">{results.loading ? 'Loading events' : results.data ? `${results.data.length} events found` : ''}</p>
      {results.loading && <p>Loading events…</p>}
      <ErrorNotice error={results.error} retry={results.reload} />
      {results.data?.length === 0 && <p>{params.size ? 'No events match these filters.' : 'No upcoming events are listed yet.'}</p>}
      <ul className="event-grid">
        {results.data?.map((event) => <EventListing key={event.id} event={event} now={now} />)}
      </ul>
    </section>
  </>
}
