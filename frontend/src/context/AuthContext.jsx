import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api, supabase, supabaseConfigured } from '../api/client'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)
export const homeFor = (role) => ({ donor: '/donor', ngo: '/ngo', volunteer: '/volunteer', admin: '/admin' }[role] || '/')

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null) // the profile row (includes role)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.getSession()
      if (error) throw error
      if (!data.session) { setUser(null); return }
      setUser((await api.get('/auth/me')).data)
    } catch {
      // A session without a valid server-side profile must not remain usable.
      await supabase.auth.signOut().catch(() => {})
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfile()
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setUser(null)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  // Admin verification and role changes happen on the server while users may
  // stay signed in. Refresh pending profiles automatically and on tab return.
  useEffect(() => {
    if (!user) return
    let active = true
    const refreshProfile = async () => {
      try {
        const profile = (await api.get('/auth/me')).data
        if (active) setUser(profile)
      } catch (error) {
        if (active && [401, 403].includes(error?.response?.status)) {
          await supabase.auth.signOut().catch(() => {})
          setUser(null)
        }
      }
    }
    window.addEventListener('focus', refreshProfile)
    const waitingForApproval = ['donor', 'ngo', 'volunteer'].includes(user.role) && !user.is_verified
    const timer = waitingForApproval ? window.setInterval(refreshProfile, 15000) : null
    return () => {
      active = false
      window.removeEventListener('focus', refreshProfile)
      if (timer) window.clearInterval(timer)
    }
  }, [user?.id, user?.role, user?.is_verified])

  const login = async (email, password) => {
    if (!supabaseConfigured) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env, then restart the frontend.')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (error) throw error
    try {
      const profile = (await api.get('/auth/me')).data
      setUser(profile)
      return profile
    } catch (error) {
      // Avoid leaving a valid Supabase token active when the API rejects the profile.
      await supabase.auth.signOut().catch(() => {})
      setUser(null)
      throw error
    }
  }
  const logout = async () => { await supabase.auth.signOut(); setUser(null) }

  return <AuthContext.Provider value={{ user, loading, login, logout, reload: loadProfile }}>{children}</AuthContext.Provider>
}
