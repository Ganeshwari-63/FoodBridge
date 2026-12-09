import { useEffect, useState, useCallback } from 'react'
import { api, errMsg } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Alert, Empty, Spinner, fmt } from '../../components/ui'
import { DonationMap } from '../../components/MapView'
import NgoReceiptActions from '../../components/NgoReceiptActions'

export default function NgoBrowse() {
  const { user } = useAuth()
  const [radius, setRadius] = useState(10)
  const [items, setItems] = useState(null)
  const [msg, setMsg] = useState({})
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const load = useCallback(() => {
    api.get('/donations/nearby', { params: { radius_km: radius } }).then((r) => setItems(r.data)).catch((e) => { setErr(errMsg(e)); setItems([]) })
  }, [radius])
  useEffect(() => { setItems(null); load() }, [load])

  const request = async (id) => {
    setErr(''); setOk('')
    try { await api.post(`/donations/${id}/request`, { message: msg[id] || null }); setOk('Request sent. You will be notified when the donor responds.'); load() }
    catch (e) { setErr(errMsg(e)) }
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl">Food near you</h1>
        <label className="text-sm font-medium">Search radius
          <select className="input ml-2 !w-auto" value={radius} onChange={(e) => setRadius(+e.target.value)}>
            {[2, 5, 10, 25, 50].map((r) => <option key={r} value={r}>{r} km</option>)}
          </select>
        </label>
      </div>
      <NgoReceiptActions />
      <Alert>{err}</Alert><Alert kind="ok">{ok}</Alert>
      {!items ? <Spinner /> : items.length === 0 ? (
        <Empty title="No food available within this radius" hint="Try a larger radius. You will get an alert when a donor posts nearby." />
      ) : (
        <div className="grid gap-5 md:grid-cols-5">
          <ul className="space-y-3 md:col-span-3">
            {items.map((d) => (
              <li key={d.id} className="panel p-4">
                <div className="flex gap-4">
                  {d.image_url ? <img src={d.image_url} alt={d.title} className="h-16 w-16 shrink-0 rounded-md object-cover sm:h-20 sm:w-20" /> : <div className="h-16 w-16 shrink-0 rounded-md bg-forest-100 sm:h-20 sm:w-20" />}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg">{d.title}</h2>
                    <p className="text-sm text-ink-500">{d.quantity} {d.unit} · serves {d.servings} · {d.distance_km} km away</p>
                    <p className="text-sm text-ink-500">From {d.donor?.org_name || d.donor?.full_name} · pickup by {fmt(d.pickup_deadline)}</p>
                    <p className="text-sm">{d.address}</p>
                  </div>
                </div>
                {d.already_requested ? <p className="mt-3 text-sm font-semibold text-forest">You have requested this</p> : (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input className="input" placeholder="Message to donor (optional)" value={msg[d.id] || ''} onChange={(e) => setMsg({ ...msg, [d.id]: e.target.value })} />
                    <button className="btn-primary whitespace-nowrap sm:shrink-0" onClick={() => request(d.id)}>Request food</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="md:col-span-2"><div className="sticky top-4"><DonationMap items={items} center={user.lat != null ? [user.lat, user.lng] : null} /></div></div>
        </div>
      )}
    </div>
  )
}
