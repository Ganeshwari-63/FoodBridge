import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const ADMIN_NAV = [
  ['/admin', 'Operations dashboard'],
  ['/admin/scrum', 'Team workflow'],
]

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const linkClass = ({ isActive }) => `flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-forest text-white' : 'text-ink-500 hover:bg-paper hover:text-ink'}`

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-ink-300/60 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/admin" className="font-display text-xl font-bold text-forest">FoodBridge <span className="text-sm font-semibold text-ink-500">Admin</span></Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink-500 sm:inline">{user?.full_name} · Administrator</span>
            <button className="btn-ghost !min-h-11" onClick={async () => { await logout(); navigate('/login', { replace: true }) }}>Log out</button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] lg:px-8">
        <aside className="h-fit rounded-xl border border-ink-300/60 bg-white p-3">
          <p className="px-3 pb-2 pt-1 text-xs font-bold uppercase tracking-wider text-ink-500">Administration</p>
          <nav className="grid gap-1" aria-label="Admin navigation">
            {ADMIN_NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/admin'} className={linkClass}>{label}</NavLink>)}
          </nav>
        </aside>
        <main className="min-w-0"><Outlet /></main>
      </div>
    </div>
  )
}
