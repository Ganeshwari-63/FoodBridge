import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, errMsg } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Alert, Field } from '../../components/ui'
import { MapPicker } from '../../components/MapView'

const CATEGORIES = ['Cooked meals', 'Bakery', 'Fruits & vegetables', 'Packaged food', 'Dairy', 'Beverages', 'Other']
const UNITS = ['kg', 'plates', 'packets', 'litres', 'pieces']

function localDateTimeValue(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

export default function NewDonation() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ title: '', description: '', category: CATEGORIES[0], quantity: '', unit: 'kg', servings: '', address: user.address || '', pickup_deadline: '' })
  const [pos, setPos] = useState(user.lat != null ? { lat: user.lat, lng: user.lng } : null)
  const [file, setFile] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [deadlineMin, setDeadlineMin] = useState(() => localDateTimeValue(new Date()))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault(); setErr('')
    if (!pos) return setErr('Click the map to set the pickup location.')
    const deadline = new Date(f.pickup_deadline)
    if (!f.pickup_deadline || Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
      setDeadlineMin(localDateTimeValue(new Date()))
      return setErr('Choose a safe pickup deadline later than the current time.')
    }
    setBusy(true)
    try {
      let image_url = null
      if (file) {
        const fd = new FormData(); fd.append('file', file)
        image_url = (await api.post('/donations/upload-image', fd)).data.url
      }
      await api.post('/donations', {
        ...f, quantity: Number(f.quantity), servings: Number(f.servings || 1), image_url,
        lat: pos.lat, lng: pos.lng, pickup_deadline: deadline.toISOString(),
      })
      nav('/donor')
    } catch (ex) { setErr(errMsg(ex)) }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="panel mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl">Add surplus food</h1>
      <Alert>{err}</Alert>
      <Field label="What is the food?"><input className="input" required value={f.title} onChange={set('title')} placeholder="e.g. Veg biryani from lunch buffet" /></Field>
      <div className="grid gap-4 md:grid-cols-4">
        <Field label="Category"><select className="input" value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Quantity"><input className="input" type="number" step="0.1" min="0.1" required value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Unit"><select className="input" value={f.unit} onChange={set('unit')}>{UNITS.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Meals it can serve"><input className="input" type="number" min="1" required value={f.servings} onChange={set('servings')} /></Field>
      </div>
      <Field label="Notes (ingredients, allergens, packaging)"><textarea className="input" rows={2} value={f.description} onChange={set('description')} /></Field>
      <Field label="Safe pickup deadline"><input className="input" type="datetime-local" min={deadlineMin} required value={f.pickup_deadline} onChange={set('pickup_deadline')} /></Field>
      <Field label="Photo (JPG, PNG or WEBP, max 5 MB)"><input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files[0])} /></Field>
      <Field label="Pickup address"><input className="input" required value={f.address} onChange={set('address')} /></Field>
      <MapPicker value={pos} onChange={setPos} />
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Posting…' : 'Post donation'}</button>
    </form>
  )
}
