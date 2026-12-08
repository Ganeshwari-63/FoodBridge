import { useEffect, useState, useCallback } from 'react'
import { api, errMsg } from '../../api/client'
import { Alert, Empty, Spinner, StatusBadge, Tabs, fmt } from '../../components/ui'

export default function VolunteerPickups() {
  const [tab, setTab] = useState('mine')
  const [open, setOpen] = useState(null)
  const [mine, setMine] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => {
    api.get('/volunteer/open').then((r) => setOpen(r.data)).catch((e) => setErr(errMsg(e)))
    api.get('/volunteer/pickups').then((r) => setMine(r.data)).catch((e) => setErr(errMsg(e)))
  }, [])
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])

  const call = async (url, body) => {
    setErr('')
    try { await api.post(url, body); load() } catch (e) { setErr(errMsg(e)) }
  }
  const Card = ({ p, children }) => (
    <li className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg">{p.donation?.title}</h2><StatusBadge status={p.status} />
      </div>
      <div className="mt-2 grid gap-1 text-sm md:grid-cols-2">
        <p><span className="font-semibold">Pick up from:</span> {p.donor?.org_name || p.donor?.full_name}, {p.donation?.address} {p.donor?.phone && `(${p.donor.phone})`}</p>
        <p><span className="font-semibold">Deliver to:</span> {p.ngo?.org_name || p.ngo?.full_name}, {p.ngo?.address} {p.ngo?.phone && `(${p.ngo.phone})`}</p>
        <p className="text-ink-500">{p.donation?.quantity} {p.donation?.unit} · pickup by {fmt(p.donation?.pickup_deadline)}{p.distance_km != null && ` · ${p.distance_km} km from you`}</p>
      </div>
      <div className="mt-3">{children}</div>
    </li>
  )
  return (
    <div>
      <h1 className="mb-4 text-3xl">Pickups</h1>
      <Alert>{err}</Alert>
      <Tabs value={tab} onChange={setTab} tabs={[['mine', `My pickups${mine ? ` (${mine.filter((p) => p.status !== 'delivered').length})` : ''}`], ['open', `Open pickups${open ? ` (${open.length})` : ''}`]]} />
      {!open || !mine ? <Spinner /> : tab === 'open' ? (
        open.length === 0 ? <Empty title="No open pickups right now" hint="You will get an alert when a donor accepts an NGO request." /> :
        <ul className="space-y-3">{open.map((p) => <Card key={p.id} p={p}><button className="btn-primary" onClick={() => call(`/volunteer/pickups/${p.id}/claim`)}>Claim this pickup</button></Card>)}</ul>
      ) : (
        mine.length === 0 ? <Empty title="You have no pickups yet" hint="Claim one from the open list." /> :
        <ul className="space-y-3">{mine.map((p) => (
          <Card key={p.id} p={p}>
            {p.status === 'assigned' && <button className="btn-accent" onClick={() => call(`/volunteer/pickups/${p.id}/status`, { status: 'picked_up' })}>Mark as picked up</button>}
            {p.status === 'picked_up' && <button className="btn-primary" onClick={() => call(`/volunteer/pickups/${p.id}/status`, { status: 'delivered' })}>Mark as delivered</button>}
            {p.status === 'delivered' && <p className="text-sm font-semibold text-forest">Delivered {fmt(p.delivered_at)}. Thank you!</p>}
          </Card>))}</ul>
      )}
    </div>
  )
}
