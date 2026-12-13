import { createContext, useContext, useState } from 'react'
import { createClient } from './api'

const SessionContext = createContext(null)

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null)
  const [expired, setExpired] = useState(false)
  const [api] = useState(() => createClient({
    onExpired: () => { setUser(null); setExpired(true) },
  }))

  async function signIn(credentials, role) {
    const tokens = await api.publicRequest('/api/auth/login', { method: 'POST', body: credentials })
    api.start(tokens)
    try {
      const identity = await api.request('/api/auth/me')
      if (role === 'organizer' && identity.is_staff !== true) {
        throw new Error('Event Organizer sign-in requires a staff account.')
      }
      if (role === 'administrator' && (identity.is_staff !== true || identity.is_superuser !== true)) {
        throw new Error('Administrator sign-in requires a superuser account with staff access.')
      }
      setUser(identity)
      setExpired(false)
    } catch (error) {
      api.end()
      throw error
    }
  }

  function signOut() {
    api.end()
    setUser(null)
    setExpired(false)
  }

  return <SessionContext.Provider value={{ user, expired, api, signIn, signOut }}>
    {children}
  </SessionContext.Provider>
}

export const useSession = () => useContext(SessionContext)
