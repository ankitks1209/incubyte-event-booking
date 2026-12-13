import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { DiscoveryFilters } from './DiscoveryFilters'
import { ErrorNotice, eventDate, eventTime, hasStarted, money, useClock, useResource } from './shared'

import { CategoryArtwork } from './TicketArtwork'

const blank = { name: '', venue: '' }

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
    updateFilters({ name: draft.name.trim(), venue: draft.venue.trim() })
  }

  function updateFilters(fields) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(fields)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  function selectCategory(label) {
    updateFilters({ category: label })
  }

  function clear() {
    setDraft(blank)
    setParams({}, { replace: true })
  }

  return <>
    <form className="search wrap" aria-label="Search events" onSubmit={search}>
      <div className="search-row">
        <label>Event name<input placeholder="Search events" {...field('name')} /></label>
        <label>Venue<input placeholder="Search venues" {...field('venue')} /></label>
        <button className="button primary" type="submit">Search</button>
      </div>
    </form>
    <DiscoveryFilters params={params} now={now} onApply={updateFilters} onClear={clear} />

    <section id="results" className="wrap results" aria-labelledby="discovery-title">
      <h1 id="discovery-title">Discover events</h1>
      {categories.length > 0 && <nav className="categories" aria-label="Event categories">
        {['', ...categories].map((label) => <button key={label} type="button"
          aria-pressed={label.toLowerCase() === category.toLowerCase()} onClick={() => selectCategory(label)}>{label || 'All events'}</button>)}
      </nav>}
      <div className="section-heading">
        <h2 id="results-title">{params.size ? 'Search results' : 'Upcoming events'}</h2>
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
