import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errMsg } from '../api/client'
import { Alert, fmt } from './ui'

/** Show NGO receipt actions anywhere in the NGO workspace. */
export default function NgoReceiptActions() {
  const [pickups, setPickups] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [receiving, setReceiving] = useState('')

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/ngo/pickups')
      setPickups(data)
      setError('')
    } catch (e) {
      setError(errMsg(e))
    }
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 10000)
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [refresh])

  const pending = pickups?.filter((pickup) => pickup.status === 'delivered') || []

  const confirmReceived = async (pickupId) => {
    setError('')
    setMessage('')
    setReceiving(pickupId)
    try {
      await api.post(`/ngo/pickups/${pickupId}/receive`)
      setMessage('Receipt confirmed. The donor has been notified.')
      await refresh()
    } catch (e) {
      setError(errMsg(e))
      await refresh()
    } finally {
      setReceiving('')
    }
  }

  return (
    <section className="rounded-xl border border-forest/20 bg-forest-50 p-4 sm:p-5" aria-labelledby="receipt-action-title">
      <p className="text-xs font-bold uppercase tracking-wide text-forest">Delivery confirmation</p>
      <h2 id="receipt-action-title" className="mt-1 text-lg font-semibold">Confirm food received</h2>
      <p className="mb-3 mt-1 text-sm text-ink-500">Confirm after the volunteer has delivered the food to your NGO. The donor is notified automatically.</p>
      <Alert>{error}</Alert>
      <Alert kind="ok">{message}</Alert>
      {pending.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {pending.map((pickup) => (
            <li key={pickup.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-3">
              <div>
                <p className="font-semibold">{pickup.donation?.title || 'Food donation'}</p>
                <p className="text-sm text-ink-500">
                  Delivered {fmt(pickup.delivered_at)}{pickup.volunteer?.full_name ? ` by ${pickup.volunteer.full_name}` : ''}
                </p>
              </div>
              <button className="btn-primary" disabled={receiving === pickup.id} onClick={() => confirmReceived(pickup.id)}>
                {receiving === pickup.id ? 'Confirming…' : 'Confirm food received'}
              </button>
            </li>
          ))}
        </ul>
      ) : pickups ? (
        <p className="text-sm text-ink-500">No delivery is waiting for receipt confirmation. <Link className="font-semibold text-forest underline" to="/ngo/requests">View pickup tracking</Link>.</p>
      ) : !error ? (
        <p className="text-sm text-ink-500" role="status">Checking for delivered food…</p>
      ) : null}
    </section>
  )
}
