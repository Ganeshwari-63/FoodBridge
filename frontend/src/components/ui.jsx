import { useEffect, useState } from 'react'
import { api } from '../api/client'

export const fmt = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—')

const COLORS = {
  available: 'bg-forest-100 text-forest', requested: 'bg-marigold-100 text-marigold-700',
  accepted: 'bg-blue-100 text-blue-800', volunteer_assigned: 'bg-indigo-100 text-indigo-800',
  picked_up: 'bg-orange-100 text-orange-800', sent: 'bg-blue-100 text-blue-800', delivered: 'bg-forest text-white', received: 'bg-forest text-white',
  expired: 'bg-ink-300/40 text-ink-500', cancelled: 'bg-ink-300/40 text-ink-500',
  pending: 'bg-marigold-100 text-marigold-700', rejected: 'bg-red-100 text-chili',
  open: 'bg-marigold-100 text-marigold-700', assigned: 'bg-indigo-100 text-indigo-800', resolved: 'bg-forest-100 text-forest',
  planned: 'bg-blue-100 text-blue-800', active: 'bg-forest-100 text-forest', completed: 'bg-forest text-white',
  backlog: 'bg-ink-300/40 text-ink-500', todo: 'bg-blue-100 text-blue-800', in_progress: 'bg-indigo-100 text-indigo-800',
  review: 'bg-marigold-100 text-marigold-700', done: 'bg-forest text-white',
}
export const StatusBadge = ({ status }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORS[status] || 'bg-ink-300/40'}`}>
    {status?.replaceAll('_', ' ')}
  </span>
)

export const Spinner = () => (
  <div className="flex justify-center py-16" role="status" aria-label="Loading">
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-forest border-t-transparent" />
  </div>
)

export const Empty = ({ title, hint, children }) => (
  <div className="panel p-8 text-center">
    <p className="font-display text-lg">{title}</p>
    {hint && <p className="mt-1 text-sm text-ink-500">{hint}</p>}
    {children && <div className="mt-4">{children}</div>}
  </div>
)

export const Alert = ({ kind = 'error', children }) =>
  children ? (
    <div role="alert" className={`rounded-md px-3 py-2 text-sm ${kind === 'error' ? 'bg-red-50 text-chili' : 'bg-forest-50 text-forest'}`}>
      {children}
    </div>
  ) : null

export const Field = ({ label, children }) => (
  <label className="block"><span className="label">{label}</span>{children}</label>
)

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="mb-5 flex gap-1 overflow-x-auto border-b border-ink-300/60">
    {tabs.map(([k, label]) => (
      <button key={k} onClick={() => onChange(k)}
        className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold ${value === k ? 'border-forest text-forest' : 'border-transparent text-ink-500 hover:text-ink'}`}>
        {label}
      </button>
    ))}
  </div>
)

const STEPS = ['available', 'requested', 'accepted', 'volunteer_assigned', 'picked_up', 'sent', 'delivered', 'received']
export function Tracker({ status }) {
  if (['expired', 'cancelled'].includes(status)) return <StatusBadge status={status} />
  const idx = STEPS.indexOf(status)
  return (
    <ol className="flex items-center gap-1" aria-label={`Status: ${status}`}>
      {STEPS.map((s, i) => (
        <li key={s} title={s.replaceAll('_', ' ')} className="flex flex-1 flex-col gap-1">
          <span className={`h-1.5 rounded-full ${i <= idx ? 'bg-forest' : 'bg-ink-300/50'}`} />
          {i === idx && <span className="text-[11px] font-semibold text-forest">{s.replaceAll('_', ' ')}</span>}
        </li>
      ))}
    </ol>
  )
}

export function useImpact() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/impact').then((r) => setD(r.data)).catch(() => {}) }, [])
  return d
}

export function ImpactStrip() {
  const d = useImpact()
  const items = [
    ['Meals distributed', d?.meals_distributed], ['Kg of food rescued', d?.kg_rescued],
    ['Donations delivered', d?.donations_delivered], ['NGOs on the platform', d?.ngos],
  ]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
      {items.map(([k, v]) => (
        <div key={k} className="border-l-4 border-marigold pl-3">
          <dd className="font-display text-3xl font-bold">{v ?? '–'}</dd>
          <dt className="text-sm text-ink-500">{k}</dt>
        </div>
      ))}
    </dl>
  )
}
