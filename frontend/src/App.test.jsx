// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'

const event = {
  id: 1, event_code: 'CONCERT', name: 'Friday Quartet', venue: 'Civic Hall',
  category: 'Music', starts_at: '2099-07-14T18:00:00Z', ticket_price: '10.00', available_seats: 5,
}
const booked = {
  id: 7, event, ticket_count: 2, total_price: '20.00',
  booked_at: '2099-07-12T18:00:00Z', status: 'confirmed', cancelled_at: null,
}
const email = 'customer@example.com'
const password = 'demo-passphrase'
const json = (body, status = 200) => ({
  ok: status < 400, status, json: async () => body,
})

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

function RouteProbe() {
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  return <>
    <output hidden data-testid="route">{pathname + search + hash}</output>
    <button onClick={() => navigate(-1)}>Browser back</button>
    <button onClick={() => navigate('/admin?mode=create')}>Open organizer URL</button>
  </>
}

function start({ staff = false, records = [event], failBooking = false, path = '/discover', initialBookings = [] } = {}) {
  let bookings = initialBookings
  let events = records
  const fetcher = vi.fn(async (url, { method, body }) => {
    const { pathname } = new URL(url, 'http://evently.local')
    if (pathname === '/api/auth/register') return json({ email }, 201)
    if (pathname === '/api/auth/login') return json({ access: 'access', refresh: 'refresh' })
    if (pathname === '/api/auth/me') return json({ email, is_staff: staff })
    if (pathname === '/api/events' && method === 'POST') {
      events = [...events, { ...JSON.parse(body), id: 2 }]
      return json(events[1], 201)
    }
    if (pathname === '/api/events/1' && method === 'PUT') {
      events = [{ ...events[0], ...JSON.parse(body) }]
      return json(events[0])
    }
    if (pathname === '/api/events/1' && method === 'DELETE') {
      events = []
      return { status: 204 }
    }
    if (pathname === '/api/events/1/add-seats') {
      events = [{ ...events[0], available_seats: events[0].available_seats + JSON.parse(body).seats }]
      return json(events[0])
    }
    if (pathname === '/api/events') return json(events)
    if (pathname === '/api/events/search') return json([])
    if (pathname === '/api/events/1/book') {
      if (failBooking) throw new TypeError('Connection lost')
      bookings = [booked]
      return json(booked, 201)
    }
    if (pathname === '/api/bookings/me') return json(bookings)
    if (pathname === '/api/bookings/7/cancel') {
      bookings = [{ ...booked, status: 'cancelled' }]
      return json(bookings[0])
    }
    throw new Error(`Unexpected ${method} ${url}`)
  })
  vi.stubGlobal('fetch', fetcher)
  render(<MemoryRouter initialEntries={[path]}><App /><RouteProbe /></MemoryRouter>)
  return { user: userEvent.setup(), fetcher }
}

async function fillCredentials(user) {
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
}

async function login(user) {
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Upcoming events' })
}

it('registers, signs in and sends all search fields without inventing event data', async () => {
  const { user, fetcher } = start()
  await user.click(screen.getByRole('link', { name: 'Create an account' }))
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await screen.findByText('Account created. Sign in to continue.')
  await login(user)
  await screen.findByRole('heading', { name: event.name })
  await user.type(screen.getByLabelText('Event name'), 'Quartet')
  await user.type(screen.getByLabelText('Venue'), 'Civic')
  await user.click(screen.getByRole('button', { name: 'Search', exact: true }))
  await user.click(screen.getByRole('button', { name: 'Any date' }))
  await user.click(screen.getByRole('radio', { name: 'Custom dates' }))
  await user.type(screen.getByLabelText('From date'), '2099-07-01')
  await user.type(screen.getByLabelText('To date'), '2099-07-31')
  await user.click(screen.getByRole('button', { name: 'Apply dates' }))
  await user.click(screen.getByRole('button', { name: 'Any price' }))
  await user.type(screen.getByLabelText('Minimum price'), '5')
  await user.type(screen.getByLabelText('Maximum price'), '15')
  await user.click(screen.getByRole('button', { name: 'Apply price' }))
  await user.click(screen.getByRole('button', { name: 'Music', exact: true }))
  await screen.findByText('No events match these filters.')
  const search = fetcher.mock.calls.map(([url]) => url).filter((url) => url.includes('/search')).at(-1)
  expect(Object.fromEntries(new URL(search, 'http://evently.local').searchParams)).toEqual({
    name: 'Quartet', venue: 'Civic', category: 'Music', date_from: '2099-07-01',
    date_to: '2099-07-31', price_min: '5', price_max: '15',
  })
  expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull()
})

it('reviews a booking, confirms once, then cancels through My Bookings', async () => {
  const { user, fetcher } = start()
  await login(user)
  await user.click(await screen.findByRole('link', { name: 'Book tickets for Friday Quartet' }))
  const quantity = await screen.findByLabelText('Tickets')
  await user.clear(quantity)
  await user.type(quantity, '2')
  await user.click(screen.getByRole('button', { name: 'Review booking' }))
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Review booking' }))
  await user.click(screen.getByRole('button', { name: 'Confirm booking' }))
  await screen.findByRole('heading', { name: 'Booking confirmed' })
  expect(JSON.parse(fetcher.mock.calls.find(([url]) => url.endsWith('/book'))[1].body)).toEqual({ tickets: 2 })
  await user.click(screen.getByRole('link', { name: 'View my bookings' }))
  await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
  await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }))
  const cancelled = await screen.findByRole('article', { name: event.name })
  await within(cancelled).findByText('Cancelled')
  expect(screen.queryByRole('button', { name: 'Cancel booking' })).toBeNull()
})

it('asks the customer to check history after an ambiguous booking response', async () => {
  const { user, fetcher } = start({ failBooking: true })
  await login(user)
  await user.click(await screen.findByRole('link', { name: 'Book tickets for Friday Quartet' }))
  await user.click(await screen.findByRole('button', { name: 'Review booking' }))
  await user.click(screen.getByRole('button', { name: 'Confirm booking' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(/check my bookings/i)
  expect(screen.queryByRole('button', { name: 'Confirm booking' })).toBeNull()
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/book'))).toHaveLength(1)
})

it('gives staff create, edit, inventory and delete controls', async () => {
  const { user, fetcher } = start({ staff: true })
  await login(user)
  await user.click(screen.getByRole('link', { name: 'Switch to Organizer' }))
  const table = await screen.findByRole('table', { name: 'Upcoming events' })
  const record = within(table).getByRole('row', { name: event.name })
  await user.click(within(record).getByRole('button', { name: `Edit ${event.name}` }))
  await user.clear(screen.getByLabelText('Name'))
  await user.type(screen.getByLabelText('Name'), 'Evening Quartet')
  await user.click(screen.getByRole('button', { name: 'Save event' }))
  const edited = await screen.findByRole('row', { name: 'Evening Quartet' })
  await user.click(within(edited).getByRole('button', { name: 'Add seats to Evening Quartet' }))
  await user.type(screen.getByLabelText('Seats to add'), '3')
  await user.click(screen.getByRole('button', { name: 'Save seats' }))
  await screen.findByText('8 seats available')
  await user.click(screen.getByRole('link', { name: 'Create event' }))
  for (const [label, value] of Object.entries({
    'Event code': 'NEW', Name: 'New Show', Venue: 'Studio', Category: 'Talks',
    'Start time': '2099-07-20T19:00', 'Ticket price': '30', 'Available seats': '6',
  })) await user.type(screen.getByLabelText(label), value)
  await user.click(screen.getByRole('button', { name: 'Save event' }))
  await screen.findByRole('row', { name: 'New Show' })
  const updated = await screen.findByRole('row', { name: 'Evening Quartet' })
  await user.click(within(updated).getByRole('button', { name: 'Delete Evening Quartet' }))
  await user.click(screen.getByRole('button', { name: 'Confirm deletion' }))
  await screen.findByText('Event deleted.')
  expect(fetcher.mock.calls.some(([url, options]) => url === '/api/events/1' && options.method === 'DELETE')).toBe(true)
})


it('serves the landing page to signed-out visitors without requesting private event data', async () => {
  const { fetcher } = start({ path: '/' })
  await screen.findByRole('heading', { level: 1 })
  expect(screen.getByTestId('route').textContent).toBe('/')
  expect(screen.queryByLabelText('Password')).toBeNull()
  expect(fetcher).not.toHaveBeenCalled()
})

it('restores the protected destination, query and fragment after login', async () => {
  const path = '/discover?name=Quartet#results'
  const { user, fetcher } = start({ path })
  await screen.findByRole('heading', { name: 'Welcome back.' })
  expect(fetcher).not.toHaveBeenCalled()
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Search results' })
  expect(screen.getByTestId('route').textContent).toBe(path)
  expect(screen.getByLabelText('Event name').value).toBe('Quartet')
})

it('retains a booking destination through registration and sign-in', async () => {
  const path = '/events/1/book'
  const { user } = start({ path })
  await user.click(screen.getByRole('link', { name: 'Create an account' }))
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await screen.findByText('Account created. Sign in to continue.')
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByLabelText('Tickets')
  expect(screen.getByTestId('route').textContent).toBe(path)
})

it('takes users who sign in directly to authenticated discovery', async () => {
  const { user } = start({ path: '/login' })
  await login(user)
  expect(screen.getByTestId('route').textContent).toBe('/discover')
})


it('offers the locked landing links without authenticating or fetching events', async () => {
  const { user, fetcher } = start({ path: '/' })
  expect(screen.getByRole('heading', { name: "Your ticket to what's next." })).toBeDefined()
  const posters = screen.getByRole('group', { name: 'Illustrations representing five event categories' })
  expect(within(posters).getAllByRole('img')).toHaveLength(5)
  await user.click(screen.getByRole('link', { name: /Explore events/ }))
  await screen.findByRole('heading', { name: 'Welcome back.' })
  expect(fetcher).not.toHaveBeenCalled()
  await login(user)
  expect(screen.getByTestId('route').textContent).toBe('/discover')
})

it.each(['/login', '/register'])('toggles password visibility without submitting on %s', async (path) => {
  const { user, fetcher } = start({ path })
  const input = screen.getByLabelText('Password', { exact: true })
  await user.type(input, password)
  await user.click(screen.getByRole('button', { name: 'Show password' }))
  expect(input.type).toBe('text')
  expect(input.value).toBe(password)
  await user.click(screen.getByRole('button', { name: 'Hide password' }))
  expect(input.type).toBe('password')
  expect(fetcher).not.toHaveBeenCalled()
})


it('links every landing ticket, category label and photograph to its approved filter', () => {
  start({ path: '/' })
  const gallery = screen.getByRole('group', { name: 'Illustrations representing five event categories' })
  const categories = screen.getByRole('navigation', { name: 'Event categories' })
  for (const [ticket, label, category] of [
    ['CULTURE', 'CULTURE', 'Culture'],
    ['SPORT', 'SPORT', 'Sports'],
    ['LIVE', 'MUSIC', 'Music'],
    ['TECH', 'TECH', 'Technology'],
    ['COMEDY', 'COMEDY', 'Comedy'],
  ]) {
    const href = `/discover?category=${category}`
    expect(within(gallery).getByRole('link', { name: new RegExp(`^${ticket} ticket`) }).getAttribute('href')).toBe(href)
    expect(within(categories).getByRole('link', { name: label }).getAttribute('href')).toBe(href)
  }
  for (const [title, category] of [['Listen.', 'Music'], ['Play.', 'Sports'], ['Discover.', 'Culture']]) {
    expect(screen.getByRole('link', { name: (name) => name.startsWith(title) }).getAttribute('href'))
      .toBe(`/discover?category=${category}`)
  }
})

it('preserves a keyboard-activated ticket filter through login', async () => {
  const { user, fetcher } = start({ path: '/', records: [{ ...event, category: 'music' }] })
  const ticket = screen.getByRole('link', { name: /^LIVE ticket/ })
  ticket.focus()
  await user.keyboard('{Enter}')
  await screen.findByRole('heading', { name: 'Welcome back.' })
  expect(fetcher).not.toHaveBeenCalled()
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Search results' })
  expect(screen.getByTestId('route').textContent).toBe('/discover?category=Music')
  expect((await screen.findByRole('button', { name: 'music' })).getAttribute('aria-pressed')).toBe('true')
  expect(fetcher.mock.calls.some(([url]) => url === '/api/events/search?category=Music')).toBe(true)
})

it('preserves the category from a photo shortcut through registration and login', async () => {
  const { user, fetcher } = start({ path: '/' })
  await user.click(screen.getByRole('link', { name: /Play\. Sport/ }))
  await user.click(screen.getByRole('link', { name: 'Create an account' }))
  await screen.findByRole('heading', { name: 'Make your next plan.' })
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await screen.findByText('Account created. Sign in to continue.')
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Search results' })
  expect(screen.getByTestId('route').textContent).toBe('/discover?category=Sports')
  expect(fetcher.mock.calls.some(([url]) => url === '/api/events/search?category=Sports')).toBe(true)
})


it('opens details for a sold-out event without offering booking', async () => {
  const { user } = start({ records: [{ ...event, available_seats: 0 }] })
  await login(user)
  expect(document.querySelector('img[src="/concert-crowd.jpg"]')).toBeNull()
  await user.click(await screen.findByRole('link', { name: 'View details for Friday Quartet' }))
  await screen.findByRole('heading', { name: 'Friday Quartet' })
  expect(screen.getByText('This event is sold out.')).toBeDefined()
  expect(screen.queryByLabelText('Tickets')).toBeNull()
})

it('groups bookings by eligibility and displays their stored totals', async () => {
  const { user } = start({
    initialBookings: [
      booked,
      { ...booked, id: 8, event: { ...event, name: 'Yesterday at the Hall', starts_at: '2020-01-01T12:00:00Z' } },
      { ...booked, id: 9, event: { ...event, name: 'Cancelled Matinee' }, status: 'cancelled' },
    ],
  })
  await login(user)
  await user.click(screen.getByRole('link', { name: 'My Bookings' }))
  const upcoming = await screen.findByRole('article', { name: event.name })
  expect(within(upcoming).getByText(/20\.00/)).toBeDefined()
  expect(within(upcoming).getByRole('button', { name: 'Cancel booking' })).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Past' }))
  const past = await screen.findByRole('article', { name: 'Yesterday at the Hall' })
  expect(within(past).queryByRole('button', { name: 'Cancel booking' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Cancelled' }))
  const cancelled = await screen.findByRole('article', { name: 'Cancelled Matinee' })
  expect(within(cancelled).getByText('Cancelled')).toBeDefined()
  expect(within(cancelled).queryByRole('button', { name: 'Cancel booking' })).toBeNull()
})

it('provides an Explore events action for empty booking history', async () => {
  const { user } = start()
  await login(user)
  await user.click(screen.getByRole('link', { name: 'My Bookings' }))
  const link = await screen.findByRole('link', { name: 'Explore events' })
  expect(link.getAttribute('href')).toBe('/discover')
})

it.each([true, false])('uses organizer sign-in and preserves role authorization for staff=%s', async (staff) => {
  const { user } = start({ staff, path: '/' })
  await user.click(screen.getByRole('link', { name: 'Organize an event' }))
  expect(screen.getByRole('radio', { name: 'Event Organizer' }).checked).toBe(true)
  expect(screen.queryByRole('link', { name: 'Create an account' })).toBeNull()
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  if (staff) {
    await screen.findByRole('heading', { name: 'Manage events' })
    expect(screen.getByRole('link', { name: 'Switch to customer view' }).getAttribute('href')).toBe('/discover')
  } else {
    expect((await screen.findByRole('alert')).textContent).toMatch(/staff account/i)
    expect(screen.queryByRole('button', { name: 'Create event' })).toBeNull()
    expect(screen.getByTestId('route').textContent).toBe('/organizer/sign-in')
    await user.click(screen.getByRole('radio', { name: 'Customer' }))
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Upcoming events' })
  }
})

it('keeps organizer and customer navigation separate through switching and browser history', async () => {
  const { user } = start({ staff: true, path: '/organizer/sign-in' })
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  const workspace = await screen.findByRole('navigation', { name: 'Organizer' })
  expect(screen.getByTestId('route').textContent).toBe('/admin')
  expect(within(workspace).getByRole('link', { name: 'Manage events' }).getAttribute('aria-current')).toBe('page')
  expect(screen.queryByRole('link', { name: 'My Bookings' })).toBeNull()
  await user.click(screen.getByRole('link', { name: 'Switch to customer view' }))
  const customer = screen.getByRole('navigation', { name: 'Primary' })
  expect(within(customer).getAllByRole('link').map((link) => link.textContent)).toEqual(['Events', 'My Bookings'])
  expect(screen.queryByRole('navigation', { name: 'Organizer' })).toBeNull()
  await user.click(screen.getByRole('link', { name: 'Switch to Organizer' }))
  await screen.findByRole('heading', { name: 'Manage events' })
  await user.click(screen.getByRole('button', { name: 'Browser back' }))
  expect(screen.getByRole('navigation', { name: 'Primary' })).toBeDefined()
  expect(screen.queryByRole('navigation', { name: 'Organizer' })).toBeNull()
})

it('restores a direct create URL after staff sign-in and allows catalog navigation', async () => {
  const { user } = start({ staff: true, path: '/admin?mode=create' })
  await screen.findByRole('heading', { name: 'Welcome back.' })
  expect(screen.getByRole('radio', { name: 'Event Organizer' }).checked).toBe(true)
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Create an event' })
  expect(screen.getByTestId('route').textContent).toBe('/admin?mode=create')
  await user.click(screen.getByRole('link', { name: 'Manage events' }))
  await screen.findByRole('table', { name: 'Upcoming events' })
  await user.click(screen.getByRole('button', { name: 'Browser back' }))
  await screen.findByRole('heading', { name: 'Create an event' })
})

it('blocks a customer opening the organizer URL without loading any organizer controls', async () => {
  const { user, fetcher } = start()
  await login(user)
  expect(screen.queryByRole('link', { name: 'Switch to Organizer' })).toBeNull()
  fetcher.mockClear()
  await user.click(screen.getByRole('button', { name: 'Open organizer URL' }))
  await screen.findByRole('heading', { name: 'Organizer access required' })
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Save event' })).toBeNull()
  expect(fetcher).not.toHaveBeenCalled()
})

it('offers exactly Customer and Event Organizer, with Customer selected by default', () => {
  start({ path: '/login' })
  const choices = within(screen.getByRole('group', { name: 'Sign in as' })).getAllByRole('radio')
  expect(choices).toEqual([
    screen.getByRole('radio', { name: 'Customer' }), screen.getByRole('radio', { name: 'Event Organizer' }),
  ])
  expect(choices[0].checked).toBe(true)
})

it.each([true, false])('verifies staff=%s before sending an organizer to the workspace', async (staff) => {
  const { user, fetcher } = start({ staff, path: '/discover?category=Music#events' })
  await user.click(screen.getByRole('radio', { name: 'Event Organizer' }))
  await fillCredentials(user)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  if (staff) {
    await screen.findByRole('heading', { name: 'Manage events' })
    expect(screen.getByTestId('route').textContent).toBe('/admin')
  } else {
    expect((await screen.findByRole('alert')).textContent).toMatch(/staff account/i)
    expect(screen.getByTestId('route').textContent).toBe('/login')
    expect(fetcher.mock.calls.some(([url]) => url.startsWith('/api/events'))).toBe(false)
    await user.click(screen.getByRole('radio', { name: 'Customer' }))
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByText('No events match these filters.')
    expect(screen.getByTestId('route').textContent).toBe('/discover?category=Music#events')
  }
  const [, request] = fetcher.mock.calls.find(([url]) => url === '/api/auth/login')
  expect(JSON.parse(request.body)).toEqual({ email, password })
})


it('applies UTC date presets and returns focus on Escape and apply', async () => {
  vi.setSystemTime(new Date('2026-12-13T23:30:00Z'))
  try {
    const { user, fetcher } = start()
    await login(user)
    const date = screen.getByRole('button', { name: 'Any date' })
    date.focus()
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Any date' }))
    expect(screen.queryByLabelText('From date')).toBeNull()
    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(date)
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(date)
    await user.click(screen.getByRole('radio', { name: 'Today' }))
    await user.click(screen.getByRole('button', { name: 'Apply dates' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Today' }))
    expect(fetcher.mock.calls.some(([url]) =>
      url === '/api/events/search?date_from=2026-12-13&date_to=2026-12-13')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Today' }))
    await user.click(screen.getByRole('button', { name: 'Clear dates' }))
    expect(screen.getByRole('button', { name: 'Any date' })).toBeDefined()
  } finally {
    vi.useRealTimers()
  }
})

it('validates price edits and clears them without losing the applied category', async () => {
  const { user } = start()
  await login(user)
  await user.click(await screen.findByRole('button', { name: 'Music' }))
  await user.click(screen.getByRole('button', { name: 'Any price' }))
  await user.type(screen.getByLabelText('Minimum price'), '20')
  await user.type(screen.getByLabelText('Maximum price'), '10')
  await user.click(screen.getByRole('button', { name: 'Apply price' }))
  expect(screen.getByRole('alert').textContent).toMatch(/maximum price/)
  expect(screen.getByTestId('route').textContent).toBe('/discover?category=Music')
  await user.clear(screen.getByLabelText('Maximum price'))
  await user.type(screen.getByLabelText('Maximum price'), '50')
  await user.click(screen.getByRole('button', { name: 'Apply price' }))
  expect(screen.getByTestId('route').textContent).toBe('/discover?category=Music&price_min=20&price_max=50')
  await user.click(screen.getByRole('button', { name: /20.*50/ }))
  await user.click(screen.getByRole('button', { name: 'Clear price' }))
  expect(screen.getByTestId('route').textContent).toBe('/discover?category=Music')
})
