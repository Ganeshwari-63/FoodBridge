import { useEffect, useState, useCallback } from 'react'
import { api, errMsg } from '../../api/client'
import { Alert, Empty, Spinner, StatusBadge, Tabs, fmt } from '../../components/ui'
import { MapPicker } from '../../components/MapView'
import { useAuth } from '../../context/AuthContext'

export default function VolunteerPickups() {
  const { user, reload } = useAuth()
  const [tab, setTab] = useState('mine')
  const [open, setOpen] = useState(null)
  const [mine, setMine] = useState(null)
  const [err, setErr] = useState('')
  const [profileErr, setProfileErr] = useState('')
  const [location, setLocation] = useState(user?.lat != null && user?.lng != null ? { lat: user.lat, lng: user.lng } : null)
  const [saving, setSaving] = useState(false)
  const load = useCallback(() => {
    if (!user?.is_verified) { setOpen([]); setMine([]); return }
    if (user?.lat == null || user?.lng == null || user?.is_available === false) setOpen([])
    else api.get('/volunteer/open').then((r) => setOpen(r.data)).catch((e) => setErr(errMsg(e)))
    api.get('/volunteer/pickups').then((r) => setMine(r.data)).catch((e) => setErr(errMsg(e)))
  }, [user?.lat, user?.lng, user?.is_available, user?.is_verified])
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])

  const call = async (url, body) => {
    setErr('')
    try { await api.post(url, body); load() } catch (e) { setErr(errMsg(e)) }
  }
  const saveLocation = async () => {
    if (!location) return setProfileErr('Choose your pickup area on the map first.')
    setSaving(true); setProfileErr('')
    try { await api.put('/auth/me', location); await reload(); load() }
    catch (e) { setProfileErr(errMsg(e)) }
    finally { setSaving(false) }
  }
  const toggleAvailability = async () => {
    setSaving(true); setProfileErr('')
    try { await api.patch('/volunteer/availability', { is_available: user?.is_available === false }); await reload(); load() }
    catch (e) { setProfileErr(errMsg(e)) }
    finally { setSaving(false) }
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
      <section className="panel mb-5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Nearby pickup availability</h2><p className="text-sm text-ink-500">We alert available volunteers within 15 km of the donor. Alerts appear in FoodBridge on your phone.</p></div>
          {user?.is_verified && <button className={user?.is_available === false ? 'btn-ghost' : 'btn-primary'} disabled={saving} onClick={toggleAvailability}>{user?.is_available === false ? 'Go available' : 'Pause new requests'}</button>}
        </div>
        {!user?.is_verified && <p className="mt-2 text-sm font-semibold text-marigold-700">Pickup access unlocks after an admin approves your volunteer account.</p>}
        <Alert>{profileErr}</Alert>
        {user?.lat == null || user?.lng == null ? <div className="mt-3"><p className="mb-2 text-sm font-semibold">Choose your pickup area to see nearby requests</p><MapPicker value={location} onChange={setLocation} /><button className="btn-primary mt-3" disabled={saving || !location} onClick={saveLocation}>Save pickup area</button></div> : <p className="mt-2 text-xs text-ink-500">Saved area: {user.lat.toFixed(4)}, {user.lng.toFixed(4)}</p>}
      </section>
      <Tabs value={tab} onChange={setTab} tabs={[['mine', `My pickups${mine ? ` (${mine.filter((p) => p.status !== 'delivered').length})` : ''}`], ['open', `Open pickups${open ? ` (${open.length})` : ''}`]]} />
      {!open || !mine ? <Spinner /> : tab === 'open' ? (
        open.length === 0 ? <Empty title={!user?.is_verified ? 'Waiting for admin approval' : user?.is_available === false ? 'You are paused for new pickups' : 'No open pickups nearby'} hint={!user?.is_verified ? 'You will be able to see and accept nearby pickups after approval.' : user?.is_available === false ? 'Choose Go available to receive nearby pickup alerts.' : 'New pickup alerts for your 15 km area appear here and in Alerts.'} /> :
        <ul className="space-y-3">{open.map((p) => <Card key={p.id} p={p}><button className="btn-primary" onClick={() => call(`/volunteer/pickups/${p.id}/claim`)}>Claim this pickup</button></Card>)}</ul>
      ) : (
        mine.length === 0 ? <Empty title="You have no pickups yet" hint="Claim one from the open list." /> :
        <ul className="space-y-3">{mine.map((p) => (
          <Card key={p.id} p={p}>
            {p.status === 'assigned' && <button className="btn-accent" onClick={() => call(`/volunteer/pickups/${p.id}/status`, { status: 'picked_up' })}>Mark as picked up</button>}
            {p.status === 'picked_up' && <p className="text-sm text-ink-500">Waiting for the donor to confirm the food was sent.</p>}
            {p.status === 'sent' && <button className="btn-primary" onClick={() => call(`/volunteer/pickups/${p.id}/status`, { status: 'delivered' })}>Mark as delivered to NGO</button>}
            {['delivered', 'received'].includes(p.status) && <p className="text-sm font-semibold text-forest">{p.status === 'received' ? 'NGO confirmed receipt' : `Delivered ${fmt(p.delivered_at)}`}. Thank you!</p>}
          </Card>))}</ul>
      )}
    </div>
  )
}
