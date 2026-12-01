import { useEffect, useState } from 'react'
import { getMe, getToken, loginUser, registerUser, setToken } from '../api'
import { AuthContext } from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(() => Boolean(getToken()))

  useEffect(() => {
    const token = getToken()
    if (!token) return

    const controller = new AbortController()
    getMe(controller.signal)
      .then((me) => {
        setUser(me)
        setAuthLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setToken('')
        setUser(null)
        setAuthLoading(false)
      })

    return () => controller.abort()
  }, [])

  async function login(credentials) {
    const data = await loginUser(credentials)
    setToken(data.token)
    setUser(data.user)
    return data.user
  }

  async function register(payload) {
    const data = await registerUser(payload)
    setToken(data.token)
    setUser(data.user)
    return data.user
  }

  function logout() {
    setToken('')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        authLoading,
        login,
        register,
        logout,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'ADMIN',
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
