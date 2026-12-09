import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { api, errMsg } from '../../api/client'
import { Alert, Empty, ImpactStrip, Spinner, StatusBadge, Tracker, fmt } from '../../components/ui'

function Requests({ donation, onChange }) {
  const [reqs, setReqs] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api.get(`/donations/${donation.id}/requests`).then((r) => setReqs(r.data)).catch((e) => setErr(errMsg(e))) }, [donation.id, donation.status])
  const act = async (id, what) => {
    try { await api.post(`/donations/requests/${id}/${what}`); onChange() } catch (e) { setErr(errMsg(e)) }
  }
  if (!reqs) return <Spinner />
  return (
    <div className="mt-3 space-y-2 border-t border-ink-300/50 pt-3">
      <Alert>{err}</Alert>
      {reqs.length === 0 && <p className="text-sm text-ink-500">No NGO has requested this yet.</p>}
      {reqs.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-paper p-3 text-sm">
          <div>
            <p className="font-semibold">{r.ngo?.org_name || r.ngo?.full_name} <StatusBadge status={r.status} /></p>
            <p className="text-ink-500">{r.ngo?.address} · {r.ngo?.phone}</p>
            {r.message && <p className="mt-1">“{r.message}”</p>}
          </div>
          {r.status === 'pending' && ['available', 'requested'].includes(donation.status) && (
            <div className="flex gap-2">
              <button className="btn-primary" onClick={() => act(r.id, 'accept')}>Accept</button>
              <button className="btn-ghost" onClick={() => act(r.id, 'reject')}>Decline</button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default function DonorDashboard() {
  const [items, setItems] = useState(null)
  const [open, setOpen] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => api.get('/donations/mine').then((r) => setItems(r.data)).catch((e) => setErr(errMsg(e))), [])
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])

  const cancel = async (id) => {
    if (!confirm('Cancel this donation?')) return
    try { await api.post(`/donations/${id}/cancel`); load() } catch (e) { setErr(errMsg(e)) }
  }
  const confirmSent = async (id) => {
    setErr('')
    try { await api.post(`/donations/${id}/confirm-sent`); load() }
    catch (e) { setErr(errMsg(e)) }
  }
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">My donations</h1>
        <Link to="/donor/new" className="btn-accent">Add food</Link>
      </div>
      <ImpactStrip />
      <Alert>{err}</Alert>
      {!items ? <Spinner /> : items.length === 0 ? (
        <Empty title="You have not posted any food yet" hint="Post your first surplus donation and nearby NGOs are alerted."><Link to="/donor/new" className="btn-primary">Add food</Link></Empty>
      ) : (
        <ul className="space-y-4">
          {items.map((d) => (
            <li key={d.id} className="panel p-4">
              <div className="flex gap-3 sm:gap-4">
                {d.image_url ? <img src={d.image_url} alt={d.title} className="h-16 w-16 shrink-0 rounded-md object-cover sm:h-20 sm:w-20" /> : <div className="h-16 w-16 shrink-0 rounded-md bg-forest-100 sm:h-20 sm:w-20" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg">{d.title}</h2><StatusBadge status={d.status} />
                  </div>
                  <p className="text-sm text-ink-500">{d.quantity} {d.unit} · {d.category} · serves {d.servings} · pickup by {fmt(d.pickup_deadline)}</p>
                  <div className="mt-3"><Tracker status={d.status} /></div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-ghost" onClick={() => setOpen(open === d.id ? null : d.id)}>
                  Requests{d.request_count > 0 && ` (${d.request_count} new)`}
                </button>
                {['available', 'requested'].includes(d.status) && <button className="btn-danger" onClick={() => cancel(d.id)}>Cancel</button>}
                {d.status === 'picked_up' && <button className="btn-primary" onClick={() => confirmSent(d.id)}>Confirm food sent</button>}
                {d.status === 'sent' && <span className="self-center text-sm text-ink-500">Food sent; volunteer is taking it to the NGO.</span>}
              </div>
              {open === d.id && <Requests donation={d} onChange={load} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
