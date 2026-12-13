import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { Admin, OrganizerHeader } from './Admin'
import { AuthBrandPanel } from './AuthBrandPanel'
import { BookEvent, MyBookings } from './Bookings'
import { Home } from './Home'
import { Landing, LandingFooter, LandingHeader } from './Landing'
import { SessionProvider, useSession } from './session'
import { ErrorNotice } from './shared'

const signInRoles = [
  ['customer', 'Customer'],
  ['organizer', 'Event Organizer'],
]

function AccountForm({ register = false, defaultRole = 'customer' }) {
  const { api, signIn, expired, user } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [role, setRole] = useState(defaultRole)
  const customerDestination = location.state?.from || '/discover'
  const next = role === 'customer' ? customerDestination : (location.state?.fromOrganizer || '/admin')

  if (user) return <Navigate to={next} replace />

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const credentials = { email: form.get('email'), password: form.get('password') }
    setError(null)
    setBusy(true)
    try {
      if (register) {
        await api.publicRequest('/api/auth/register', { method: 'POST', body: credentials })
        navigate('/login', { replace: true, state: { from: next, registered: true } })
      } else {
        await signIn(credentials, role)
        navigate(next, { replace: true })
      }
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <section className="auth-layout" aria-labelledby="auth-heading">
    <div className="auth-panel">
      <Link className="brand-wordmark" to="/" aria-label="Evently home">Evently<span>.</span></Link>
      <div className="auth-content">
        <h1 id="auth-heading">{register ? 'Make your next plan.' : 'Welcome back.'}</h1>
        {register && <p className="auth-description">Create an Evently account to explore events and book tickets.</p>}
        {!register && location.state?.registered && <p role="status">Account created. Sign in to continue.</p>}
        {!register && expired && <p role="status">Your session expired. Sign in to continue.</p>}
        <form className="stack" onSubmit={submit}>
          {!register && <fieldset className="auth-roles" disabled={busy}>
            <legend>Sign in as</legend>
            <div>
              {signInRoles.map(([value, label]) => <label key={value}>
                <input type="radio" name="role" value={value} checked={role === value}
                  onChange={() => { setRole(value); setError(null) }} />{label}
              </label>)}
            </div>
          </fieldset>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <div className="auth-password">
            <label htmlFor="account-password">Password</label>
            <div className="auth-password-row">
              <input id="account-password" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'} required />
              <button type="button" className="auth-password-toggle" aria-controls="account-password"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((visible) => !visible)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <ErrorNotice error={error} />
          <button className="button primary" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
        </form>
        {role === 'customer' && <Link className="text-button" to={register ? '/login' : '/register'} state={{ from: customerDestination }}>
            {register ? 'Already registered? Sign in' : 'Create an account'}
          </Link>}
      </div>
    </div>
    <AuthBrandPanel register={register} />
  </section>
}

function RequireAccount({ children, staff = false }) {
  const { user, signOut } = useSession()
  const { pathname, search, hash } = useLocation()
  const requested = pathname + search + hash
  if (!user) return <Navigate to={staff ? '/organizer/sign-in' : '/login'} replace
    state={staff ? { fromOrganizer: requested } : { from: requested }} />
  if (staff && !user.is_staff) return <section className="wrap page">
    <h1>Organizer access required</h1>
    <p>Sign out and use a staff account to manage events.</p>
    <div className="actions">
      <Link className="text-button" to="/discover">Browse events</Link>
      <button type="button" className="button" onClick={signOut}>Sign out</button>
    </div>
  </section>
  return children
}

function Shell() {
  const { user, signOut } = useSession()
  const { pathname } = useLocation()
  const isOrganizer = useMatch('/admin')
  const isLanding = pathname === '/'
  const isAuth = ['/login', '/register', '/organizer/sign-in'].includes(pathname)
  const main = useRef(null)
  useEffect(() => { main.current?.focus() }, [pathname])
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    {isLanding && <LandingHeader />}
    {isOrganizer && user?.is_staff && <OrganizerHeader />}
    {!isLanding && !isAuth && !isOrganizer && <header className="site-header">
      <div className="wrap header-inner">
        <Link to="/" className="wordmark" aria-label="Evently home">Evently<span>.</span></Link>
        {user && <div className="customer-controls">
          <nav aria-label="Primary">
            <NavLink to="/discover" end>Events</NavLink>
            <NavLink to="/bookings">My Bookings</NavLink>
            <button type="button" onClick={signOut}>Sign out</button>
          </nav>
          {user.is_staff && <Link className="text-button" to="/admin">Switch to Organizer</Link>}
        </div>}
      </div>
    </header>}
    <main id="main" ref={main} tabIndex={-1}>
      <Routes>
        <Route path="/login" element={<AccountForm key="login" />} />
        <Route path="/organizer/sign-in" element={<AccountForm key="organizer" defaultRole="organizer" />} />
        <Route path="/register" element={<AccountForm key="register" register />} />
        <Route path="/" element={<Landing />} />
        <Route path="/discover" element={<RequireAccount><Home /></RequireAccount>} />
        <Route path="/events/:id/book" element={<RequireAccount><BookEvent /></RequireAccount>} />
        <Route path="/bookings" element={<RequireAccount><MyBookings /></RequireAccount>} />
        <Route path="/admin" element={<RequireAccount staff><Admin /></RequireAccount>} />
        <Route path="*" element={<section className="wrap page"><h1>Page not found</h1><Link to="/discover">Browse events</Link></section>} />
      </Routes>
    </main>
    {isLanding && <LandingFooter />}
  </>
}

export function App() {
  return <SessionProvider><Shell /></SessionProvider>
}
