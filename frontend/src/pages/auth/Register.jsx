import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, errMsg, supabaseConfigured } from '../../api/client'
import { useAuth, homeFor } from '../../context/AuthContext'
import { Alert, Field } from '../../components/ui'
import { MapPicker } from '../../components/MapView'

const ROLES = [
  ['donor', 'Food donor', 'Restaurant, hotel, supermarket or event with surplus food'],
  ['ngo', 'NGO', 'Organisation that distributes food to people in need'],
  ['volunteer', 'Volunteer', 'Collect food from donors and deliver it to NGOs'],
]
const DONOR_TYPES = ['Restaurant', 'Hotel', 'Supermarket', 'College event', 'Caterer', 'Other']

export default function Register() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ role: 'donor', full_name: '', email: '', password: '', phone: '', donor_type: 'Restaurant', org_name: '', registration_no: '', address: '' })
  const [pos, setPos] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault(); setErr('')
    if (!supabaseConfigured) return setErr('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env, then restart the frontend.')
    if (f.role !== 'volunteer' && !pos) return setErr('Please click on the map to set your location.')
    setBusy(true)
    try {
      const body = { ...f, lat: pos?.lat ?? null, lng: pos?.lng ?? null }
      Object.keys(body).forEach((k) => body[k] === '' && delete body[k])
      await api.post('/auth/register', body)
      try {
        const p = await login(f.email, f.password)
        nav(homeFor(p.role))
      } catch {
        setErr('Your account was created. Please log in using the account you just registered.')
      }
    } catch (ex) { setErr(errMsg(ex)) }
    finally { setBusy(false) }
  }
  const isOrg = f.role === 'ngo' || f.role === 'donor'
  return (
    <form onSubmit={submit} className="panel mx-auto max-w-2xl space-y-5 p-4 sm:p-6">
      <h1 className="text-2xl">Create your account</h1>
      <fieldset>
        <legend className="label">I am joining as</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {ROLES.map(([k, t, d]) => (
            <label key={k} className={`cursor-pointer rounded-md border p-3 ${f.role === k ? 'border-forest bg-forest-50' : 'border-ink-300'}`}>
              <input type="radio" name="role" className="sr-only" checked={f.role === k} onChange={() => setF({ ...f, role: k })} />
              <span className="block font-semibold">{t}</span><span className="text-xs text-ink-500">{d}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Alert>{err}</Alert>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Your full name"><input className="input" required value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label="Phone"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Email"><input className="input" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Password (min 6 characters)"><input className="input" type="password" autoComplete="new-password" minLength={6} required value={f.password} onChange={set('password')} /></Field>
        {isOrg && <Field label={f.role === 'ngo' ? 'NGO name' : 'Business / event name'}><input className="input" required={f.role === 'ngo'} value={f.org_name} onChange={set('org_name')} /></Field>}
        {f.role === 'donor' && (
          <Field label="Donor type"><select className="input" value={f.donor_type} onChange={set('donor_type')}>{DONOR_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        )}
        {f.role === 'ngo' && <Field label="Registration number"><input className="input" required value={f.registration_no} onChange={set('registration_no')} /></Field>}
        {isOrg && <div className="md:col-span-2"><Field label="Address"><input className="input" required value={f.address} onChange={set('address')} /></Field></div>}
      </div>
      {f.role === 'volunteer'
        ? <details><summary className="cursor-pointer text-sm font-semibold">Add my area (optional, shows nearest pickups first)</summary><div className="mt-3"><MapPicker value={pos} onChange={setPos} /></div></details>
        : <div><span className="label">{f.role === 'ngo' ? 'NGO location' : 'Pickup location'}</span><MapPicker value={pos} onChange={setPos} /></div>}
      {isOrg && <p className="text-sm text-ink-500">An admin verifies donors and NGOs before they can post or request food.</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      <p className="text-sm text-ink-500">Already registered? <Link className="font-semibold text-forest underline" to="/login">Log in</Link></p>
    </form>
  )
}
