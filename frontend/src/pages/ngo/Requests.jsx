import { useEffect, useState } from 'react'
import { api, errMsg } from '../../api/client'
import { Alert, Empty, Spinner, StatusBadge, Tabs, Tracker, fmt } from '../../components/ui'

export default function NgoRequests() {
  const [tab, setTab] = useState('requests')
  const [reqs, setReqs] = useState(null)
  const [picks, setPicks] = useState(null)
  const [err, setErr] = useState('')
  const [receiving, setReceiving] = useState('')
  useEffect(() => {
    const load = () => {
      api.get('/ngo/requests').then((r) => setReqs(r.data)).catch((e) => setErr(errMsg(e)))
      api.get('/ngo/pickups').then((r) => setPicks(r.data)).catch((e) => setErr(errMsg(e)))
    }
    load(); const t = setInterval(load, 20000); return () => clearInterval(t)
  }, [])
  const active = picks?.filter((p) => p.status !== 'received')
  const history = picks?.filter((p) => p.status === 'received')
  const awaitingReceipt = picks?.filter((p) => p.status === 'delivered') || []
  const confirmReceived = async (pickupId) => {
    setErr(''); setReceiving(pickupId)
    try {
      await api.post(`/ngo/pickups/${pickupId}/receive`)
      const [r, p] = await Promise.all([api.get('/ngo/requests'), api.get('/ngo/pickups')])
      setReqs(r.data); setPicks(p.data)
    } catch (e) { setErr(errMsg(e)) }
    finally { setReceiving('') }
  }
  return (
    <div>
      <h1 className="mb-4 text-3xl">Requests & history</h1>
      <Alert>{err}</Alert>
      {awaitingReceipt.length > 0 && <section className="mb-5 rounded-xl border border-forest/20 bg-forest-50 p-4 sm:p-5" aria-labelledby="receipt-action-title">
        <p className="text-xs font-bold uppercase tracking-wide text-forest">Action needed</p>
        <h2 id="receipt-action-title" className="mt-1 text-lg font-semibold">Confirm food received</h2>
        <p className="mb-3 mt-1 text-sm text-ink-500">Only confirm after the food has physically arrived at your NGO.</p>
        <ul className="space-y-2">
          {awaitingReceipt.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-3">
            <div>
              <p className="font-semibold">{p.donation?.title || 'Food donation'}</p>
              <p className="text-sm text-ink-500">Delivered {fmt(p.delivered_at)}{p.volunteer?.full_name ? ` by ${p.volunteer.full_name}` : ''}</p>
            </div>
            <button className="btn-primary" disabled={receiving === p.id} onClick={() => confirmReceived(p.id)}>
              {receiving === p.id ? 'Confirming…' : 'Confirm food received'}
            </button>
          </li>)}
        </ul>
      </section>}
      <Tabs value={tab} onChange={setTab} tabs={[['requests', 'My requests'], ['active', 'Pickup tracking'], ['history', 'Donation history']]} />
      {!reqs || !picks ? <Spinner /> : tab === 'requests' ? (
        reqs.length === 0 ? <Empty title="No requests yet" hint="Browse nearby food and send your first request." /> :
        <ul className="space-y-3">{reqs.map((r) => (
          <li key={r.id} className="panel flex flex-wrap items-center justify-between gap-2 p-4">
            <div><p className="font-semibold">{r.donation?.title}</p><p className="text-sm text-ink-500">Requested {fmt(r.created_at)}</p></div>
            <StatusBadge status={r.status} />
          </li>))}</ul>
      ) : tab === 'active' ? (
        active.length === 0 ? <Empty title="No pickups in progress" hint="Accepted requests appear here with live status." /> :
        <ul className="space-y-3">{active.map((p) => (
          <li key={p.id} className="panel p-4">
            <p className="font-semibold">{p.donation?.title} <span className="font-normal text-ink-500">· {p.donation?.address}</span></p>
            <p className="mb-3 text-sm text-ink-500">{p.volunteer ? `Volunteer: ${p.volunteer.full_name} (${p.volunteer.phone || 'no phone'})` : 'Waiting for a nearby volunteer to claim this pickup'}</p>
            <Tracker status={p.donation?.status} />
          </li>))}</ul>
      ) : (
        history.length === 0 ? <Empty title="No completed donations yet" /> :
        <ul className="space-y-3">{history.map((p) => (
          <li key={p.id} className="panel flex flex-wrap justify-between gap-2 p-4">
            <div><p className="font-semibold">{p.donation?.title}</p><p className="text-sm text-ink-500">{p.donation?.quantity} {p.donation?.unit} · serves {p.donation?.servings}</p></div>
            <p className="text-sm text-ink-500">Delivered {fmt(p.delivered_at)} by {p.volunteer?.full_name}</p>
          </li>))}</ul>
      )}
    </div>
  )
}
