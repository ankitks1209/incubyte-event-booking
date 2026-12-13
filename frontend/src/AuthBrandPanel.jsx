import { TicketArtwork, TicketBarcode } from './TicketArtwork'

export function AuthBrandPanel({ register }) {
  if (register) {
    return <div className="auth-brand auth-brand-register">
      <p className="auth-brand-mark">EVENTLY.</p>
      <p className="auth-brand-statement">
        <span>Good</span>{' '}
        <span>things</span>{' '}
        <em>happen</em>{' '}
        <span>live.</span>
      </p>
      <div className="auth-perforation" aria-hidden="true">
        <svg viewBox="0 0 80 14"><TicketBarcode fill="currentColor" /></svg>
      </div>
    </div>
  }

  return <div className="auth-brand auth-brand-login">
    <div className="auth-ticket-stack" aria-hidden="true">
      <div className="auth-ticket-culture"><TicketArtwork name="CULTURE" /></div>
      <div className="auth-ticket-live"><TicketArtwork name="LIVE" /></div>
    </div>
    <p>See you out there.</p>
  </div>
}
