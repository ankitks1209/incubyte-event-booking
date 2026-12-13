import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { TicketArtwork, tickets } from './TicketArtwork'
import './brand.css'

function categoryPath(category) {
  return `/discover?${new URLSearchParams({ category })}`
}

function TicketGallery() {
  return <div className="ticket-gallery" role="group" aria-label="Illustrations representing five event categories">
    {tickets.map(({ name, category, rotation, offset, delay }) =>
      <Link to={categoryPath(category)} className="ticket-poster" key={name}
        style={{
          '--r': `${rotation}deg`, '--y': `${offset}px`, '--delay': `${delay}ms`,
        }}>
        <TicketArtwork name={name} />
        <span className="sr-only">Browse {category} events</span>
      </Link>)}
  </div>
}

const categoryLinks = [
  ['MUSIC', 'Music'], ['SPORT', 'Sports'], ['CULTURE', 'Culture'],
  ['TECH', 'Technology'], ['COMEDY', 'Comedy'],
]

function CategoryLinks() {
  return <nav className="landing-categories" aria-label="Event categories">
    {categoryLinks.map(([label, category], index) => <Fragment key={category}>
      {index > 0 && <span aria-hidden="true">　/　</span>}
      <Link to={categoryPath(category)}>{label}</Link>
    </Fragment>)}
  </nav>
}

export function LandingHeader() {
  return <header className="landing-header">
    <Link to="/" className="brand-wordmark">Evently<span>.</span></Link>
    <nav aria-label="Primary">
      <Link to="/discover">Discover</Link>
      <Link className="organizer-entry" to="/organizer/sign-in">Organize an event</Link>
      <Link to="/login">Sign in</Link>
      <Link className="brand-cta" to="/register">Get started <span aria-hidden="true">↗</span></Link>
    </nav>
  </header>
}

const editorial = [
  ['music', 'Listen.', 'Music & performances', 'Music'],
  ['sport', 'Play.', 'Sport & activities', 'Sports'],
  ['culture', 'Discover.', 'Arts & culture', 'Culture'],
]

export function Landing() {
  return <div className="landing">
    <section className="landing-hero">
      <h1>Your ticket to<br />{' '}<em>what's next.</em></h1>
      <p>From live music to new discoveries. Find an event, book your tickets and be there.</p>
      <Link className="brand-cta" to="/discover">Explore events <span aria-hidden="true">↗</span></Link>
      <TicketGallery />
      <CategoryLinks />
    </section>
    <section className="landing-editorial">
      <h2>Make your next plan.</h2>
      <div className="landing-photo-grid">
        {editorial.map(([image, title, caption, category]) => <article key={image}>
          <Link className="landing-photo-link" to={categoryPath(category)}>
            <div className="landing-photo"><img src={`/brand/${image}.jpg`} alt="" loading="lazy" /></div>
            <h3>{title}</h3>
            <p>{caption}</p>
          </Link>
        </article>)}
      </div>
    </section>
  </div>
}

export function LandingFooter() {
  return <footer className="landing-footer">
    <h2>Good plans start here.</h2>
    <Link className="brand-cta" to="/register">Create an account <span aria-hidden="true">↗</span></Link>
    <div className="landing-footerline"><strong>Evently.</strong><small>© 2026 Evently</small></div>
  </footer>
}
