import { useEffect, useState, useCallback } from 'react'
import { api } from '../api/client'
import { Empty, Spinner, fmt } from '../components/ui'

export default function Notifications() {
  const [data, setData] = useState(null)
  const load = useCallback(() => api.get('/notifications').then((r) => setData(r.data)), [])
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])
  const readAll = async () => { await api.post('/notifications/read-all'); load() }
  const readOne = async (id) => { await api.post(`/notifications/${id}/read`); load() }
  if (!data) return <Spinner />
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl">Alerts</h1>
        {data.unread > 0 && <button className="btn-ghost" onClick={readAll}>Mark all as read</button>}
      </div>
      {data.items.length === 0 ? <Empty title="Nothing here yet" hint="New food nearby, requests and deadline warnings appear here." /> : (
        <ul className="space-y-2">{data.items.map((n) => (
          <li key={n.id} className={`panel p-4 ${n.is_read ? 'opacity-60' : 'border-l-4 border-l-marigold'}`}>
            <div className="flex justify-between gap-2"><p className="font-semibold">{n.title}</p><span className="text-xs text-ink-500">{fmt(n.created_at)}</span></div>
            <p className="text-sm">{n.message}</p>
            {!n.is_read && <button className="mt-2 text-sm font-semibold text-forest underline" onClick={() => readOne(n.id)}>Mark as read</button>}
          </li>))}</ul>
      )}
    </div>
  )
}
