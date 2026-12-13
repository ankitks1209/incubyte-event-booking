import { createContext, useContext, useState } from 'react'
import { createClient } from './api'

const SessionContext = createContext(null)

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null)
  const [expired, setExpired] = useState(false)
  const [api] = useState(() => createClient({
    onExpired: () => { setUser(null); setExpired(true) },
  }))

  async function signIn(credentials) {
    const tokens = await api.publicRequest('/api/auth/login', { method: 'POST', body: credentials })
    api.start(tokens)
    try {
      setUser(await api.request('/api/auth/me'))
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
