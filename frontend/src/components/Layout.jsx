import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth, homeFor } from '../context/AuthContext'

const LINKS = {
  donor: [['/donor', 'My donations'], ['/donor/new', 'Add food']],
  ngo: [['/ngo', 'Find food'], ['/ngo/requests', 'Requests & history']],
  volunteer: [['/volunteer', 'Pickups']],
  admin: [['/admin', 'Dashboard']],
}

export default function Layout() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const [unread, setUnread] = useState(0)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => { setMobileOpen(false) }, [location.pathname])

  useEffect(() => {
    if (!user) return
    const load = () => api.get('/notifications').then((r) => setUnread(r.data.unread)).catch(() => {})
    load()
    const t = setInterval(load, 30000) // simple polling keeps things free & reliable
    return () => clearInterval(t)
  }, [user])

  const needsVerify = user && ['donor', 'ngo'].includes(user.role) && !user.is_verified

  return (
    <div className="min-h-screen">
      <header className="border-b border-ink-300/60 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 md:flex md:items-center md:gap-x-4 lg:px-8">
          <div className="flex min-h-11 items-center justify-between gap-3 md:shrink-0">
            <Link to={user ? homeFor(user.role) : '/'} className="shrink-0 font-display text-xl font-bold text-forest">
              Food<span className="text-marigold-700">Bridge</span>
            </Link>
            <button
              type="button"
              className="btn-ghost !min-h-11 !px-3 md:hidden"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <span aria-hidden="true" className="text-xl leading-none">{mobileOpen ? '×' : '☰'}</span>
              <span className="text-sm">Menu</span>
            </button>
          </div>
          <nav className="hidden min-w-0 flex-1 flex-wrap gap-1 text-sm font-semibold md:flex" aria-label="Main">
            {(LINKS[user?.role] || []).map(([to, label]) => (
              <NavLink key={to} to={to} end
                className={({ isActive }) => `rounded-md px-3 py-1.5 ${isActive ? 'bg-forest-100 text-forest' : 'text-ink-500 hover:text-ink'}`}>
                {label}
              </NavLink>
            ))}
          </nav>
          {user ? (
            <div className="hidden shrink-0 items-center gap-2 text-sm md:flex">
              {user.role !== 'admin' && <Link to="/report" className="px-2 text-ink-500 hover:text-ink">Report issue</Link>}
              <Link to="/notifications" className="btn-ghost relative !py-1" aria-label={`Notifications, ${unread} unread`}>
                Alerts
                {unread > 0 && <span className="rounded-full bg-chili px-1.5 text-xs text-white">{unread}</span>}
              </Link>
              <span className="hidden text-ink-500 md:inline">{user.full_name} ({user.role})</span>
              <button className="btn-ghost !py-1" onClick={async () => { await logout(); nav('/') }}>Log out</button>
            </div>
          ) : (
            <div className="hidden gap-2 md:flex"><Link to="/login" className="btn-ghost">Log in</Link><Link to="/register" className="btn-primary">Join</Link></div>
          )}
          {mobileOpen && (
            <div id="mobile-navigation" className="mt-3 space-y-2 border-t border-ink-300/60 pt-3 md:hidden">
              <nav className="grid gap-1 text-sm font-semibold" aria-label="Mobile main">
                {(LINKS[user?.role] || []).map(([to, label]) => (
                  <NavLink key={to} to={to} end
                    className={({ isActive }) => `min-h-11 rounded-md px-3 py-3 ${isActive ? 'bg-forest-100 text-forest' : 'text-ink-500 hover:bg-paper hover:text-ink'}`}>
                    {label}
                  </NavLink>
                ))}
              </nav>
              {user ? (
                <div className="grid grid-cols-2 gap-2 border-t border-ink-300/40 pt-2 text-sm">
                  {user.role !== 'admin' && <Link to="/report" className="btn-ghost">Report issue</Link>}
                  <Link to="/notifications" className="btn-ghost" aria-label={`Notifications, ${unread} unread`}>
                    Alerts{unread > 0 && <span className="rounded-full bg-chili px-1.5 text-xs text-white">{unread}</span>}
                  </Link>
                  <span className="col-span-2 truncate self-center px-2 text-ink-500">{user.full_name} ({user.role})</span>
                  <button className="btn-ghost col-span-2" onClick={async () => { await logout(); nav('/') }}>Log out</button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 border-t border-ink-300/40 pt-2">
                  <Link to="/login" className="btn-ghost">Log in</Link>
                  <Link to="/register" className="btn-primary">Join</Link>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
      {needsVerify && (
        <div className="bg-marigold-100 px-4 py-2 text-center text-sm">
          Your account is waiting for admin verification. You can log in, but posting or requesting food unlocks after approval.
        </div>
      )}
      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8"><Outlet /></main>
    </div>
  )
}
