import { Link } from 'react-router-dom'
import './brand.css'

const tickets = [
  ['CULTURE', '#D8AC72', '#30251D', -15, 20, 120],
  ['SPORT', '#344B3E', '#F8F1E7', -8, 0, 200],
  ['LIVE', '#9E381D', '#F8F1E7', 0, -12, 280],
  ['TECH', '#343B53', '#F8F1E7', 8, 0, 360],
  ['COMEDY', '#D9B69D', '#30251D', 15, 20, 440],
]

// Shapes, coordinates and colours are from the locked Evently reference.
function Artwork({ name, fill }) {
  switch (name) {
    case 'CULTURE':
      return <>
        <circle cx="40" cy="63" r="23" fill={fill} />
        <rect x="17" y="62" width="46" height="35" fill="#9E381D" />
        <path d="M17 97 L63 35" stroke="#F8F1E7" strokeWidth="8" />
      </>
    case 'SPORT':
      return <>
        <rect x="14" y="31" width="52" height="76" fill="none" stroke={fill} strokeWidth="1.5" />
        <path d="M14 69 H66 M40 31 V107 M23 31 V107 M57 31 V107" stroke={fill} strokeWidth=".8" />
        <circle cx="48" cy="53" r="12" fill="#D4BC70" />
      </>
    case 'LIVE':
      return <>
        <circle cx="40" cy="67" r="29" fill="#262019" />
        {[23, 19, 15].map((radius) => <circle key={radius} cx="40" cy="67" r={radius}
          fill="none" stroke="#E7C5A0" strokeOpacity=".65" strokeWidth=".7" />)}
        <circle cx="40" cy="67" r="9" fill="#D8AC72" />
        <circle cx="40" cy="67" r="2" fill="#262019" />
      </>
    case 'TECH':
      return [0, 1, 2, 3].map((column) => <path key={column}
        d={`M${12 + column * 13} 34 V104 H${25 + column * 13} V48 Z`}
        fill={fill} opacity={.22 + column * .18} />)
    case 'COMEDY':
      return <>
        <path d="M15 33 H65 V101 H15Z" fill="#78311E" />
        <ellipse cx="40" cy="58" rx="8" ry="15" fill="#E7C5A0" />
        <path d="M28 60 Q28 82 40 82 Q52 82 52 60 M40 82 V98 M28 98 H52"
          stroke="#E7C5A0" fill="none" strokeWidth="2" />
      </>
  }
}

function TicketGallery() {
  return <div className="ticket-gallery" role="group" aria-label="Illustrations representing five event categories">
    {tickets.map(([name, background, fill, rotation, offset, delay], index) =>
      <div className="ticket-poster" key={name} style={{
        '--r': `${rotation}deg`, '--y': `${offset}px`, '--delay': `${delay}ms`,
      }}>
        <svg viewBox="0 0 80 176" role="img" aria-label={`${name} category illustration`}>
          <rect width="80" height="176" fill={background} rx="1" />
          <text x="8" y="13" fontSize="5.5" fontFamily="Arial,sans-serif" letterSpacing="1" fill={fill}>EVENTLY / 0{index + 1}</text>
          <path d="M7 20 H73" stroke={fill} strokeOpacity=".5" strokeWidth=".7" />
          <Artwork name={name} fill={fill} />
          <text x="40" y="122" fontFamily="Georgia,serif" fontSize={name === 'LIVE' ? 21 : 12}
            fontWeight="bold" textAnchor="middle" fill={fill}>{name}.</text>
          <path d="M0 133 H80" stroke={fill} strokeDasharray="3 2" strokeOpacity=".7" />
          <circle cx="0" cy="133" r="4" fill="#F8F1E7" />
          <circle cx="80" cy="133" r="4" fill="#F8F1E7" />
          <text x="8" y="145" fontSize="5" letterSpacing=".8" fill={fill}>EXPERIENCE MORE</text>
          {Array.from({ length: 29 }, (_, bar) => <rect key={bar} x={8 + bar * 2.2} y="151"
            width={bar % 3 === 0 ? 1.6 : .8} height="14" fill={fill} />)}
        </svg>
      </div>)}
  </div>
}

export function LandingHeader() {
  return <header className="landing-header">
    <Link to="/" className="brand-wordmark">Evently<span>.</span></Link>
    <nav aria-label="Primary">
      <Link to="/discover">Discover</Link>
      <Link to="/login">Sign in</Link>
      <Link className="brand-cta" to="/register">Get started <span aria-hidden="true">↗</span></Link>
    </nav>
  </header>
}

const editorial = [
  ['music', 'Listen.', 'Music & performances'],
  ['sport', 'Play.', 'Sport & activities'],
  ['culture', 'Discover.', 'Arts & culture'],
]

export function Landing() {
  return <div className="landing">
    <section className="landing-hero">
      <h1>Your ticket to<br />{' '}<em>what's next.</em></h1>
      <p>From live music to new discoveries. Find an event, book your tickets and be there.</p>
      <Link className="brand-cta" to="/discover">Explore events <span aria-hidden="true">↗</span></Link>
      <TicketGallery />
      <p className="landing-categories">MUSIC　/　SPORT　/　CULTURE　/　TECH　/　COMEDY</p>
    </section>
    <section className="landing-editorial">
      <h2>Make your next plan.</h2>
      <div className="landing-photo-grid">
        {editorial.map(([image, title, caption]) => <article key={image}>
          <div className="landing-photo"><img src={`/brand/${image}.jpg`} alt="" loading="lazy" /></div>
          <h3>{title}</h3>
          <p>{caption}</p>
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
