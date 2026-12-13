import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Admin } from './Admin'
import { BookEvent, MyBookings } from './Bookings'
import { Home } from './Home'
import { SessionProvider, useSession } from './session'
import { ErrorNotice } from './shared'

function AccountForm({ register = false }) {
  const { api, signIn, expired, user } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const next = location.state?.from || '/discover'

  if (user) return <Navigate to={next} replace />

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const credentials = Object.fromEntries(new FormData(event.currentTarget))
    setError(null)
    setBusy(true)
    try {
      if (register) {
        await api.publicRequest('/api/auth/register', { method: 'POST', body: credentials })
        navigate('/login', { replace: true, state: { from: next, registered: true } })
      } else {
        await signIn(credentials)
        navigate(next, { replace: true })
      }
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <section className="wrap account">
    <h1>{register ? 'Create an account' : 'Sign in'}</h1>
    {!register && location.state?.registered && <p role="status">Account created. Sign in to continue.</p>}
    {!register && expired && <p role="status">Your session expired. Sign in to continue.</p>}
    <form className="stack" onSubmit={submit}>
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required /></label>
      <ErrorNotice error={error} />
      <button className="button primary" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
    </form>
    <Link className="text-button" to={register ? '/login' : '/register'} state={{ from: next }}>
      {register ? 'Already registered? Sign in' : 'Create an account'}
    </Link>
  </section>
}

function RequireAccount({ children, staff = false }) {
  const { user } = useSession()
  const { pathname, search, hash } = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search + hash }} />
  if (staff && !user.is_staff) return <section className="wrap page">
    <h1>Staff access required</h1>
    <Link className="text-button" to="/discover">Browse events</Link>
  </section>
  return children
}

function Landing() {
  return <section className="wrap page">
    <h1>Evently</h1>
    <Link className="text-button" to="/discover">Browse events</Link>
  </section>
}

function Shell() {
  const { user, signOut } = useSession()
  const { pathname } = useLocation()
  const main = useRef(null)
  useEffect(() => { main.current?.focus() }, [pathname])
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <div className="wrap header-inner">
        <Link to="/" className="wordmark" aria-label="Evently home">Evently<span>.</span></Link>
        {user && <nav aria-label="Primary">
          <NavLink to="/discover" end>Events</NavLink>
          <NavLink to="/bookings">My Bookings</NavLink>
          {user.is_staff && <NavLink to="/admin">Admin</NavLink>}
          <button type="button" onClick={signOut}>Sign out</button>
        </nav>}
      </div>
    </header>
    <main id="main" ref={main} tabIndex={-1}>
      <Routes>
        <Route path="/login" element={<AccountForm key="login" />} />
        <Route path="/register" element={<AccountForm key="register" register />} />
        <Route path="/" element={<Landing />} />
        <Route path="/discover" element={<RequireAccount><Home /></RequireAccount>} />
        <Route path="/events/:id/book" element={<RequireAccount><BookEvent /></RequireAccount>} />
        <Route path="/bookings" element={<RequireAccount><MyBookings /></RequireAccount>} />
        <Route path="/admin" element={<RequireAccount staff><Admin /></RequireAccount>} />
        <Route path="*" element={<section className="wrap page"><h1>Page not found</h1><Link to="/discover">Browse events</Link></section>} />
      </Routes>
    </main>
  </>
}

export function App() {
  return <SessionProvider><Shell /></SessionProvider>
}
