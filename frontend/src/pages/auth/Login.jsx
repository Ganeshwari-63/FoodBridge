import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth, homeFor } from '../../context/AuthContext'
import { Alert, Field } from '../../components/ui'
import { errMsg, supabaseConfigured } from '../../api/client'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    if (!supabaseConfigured) {
      setErr('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env, then restart the frontend.')
      setBusy(false)
      return
    }
    try { const p = await login(f.email, f.password); nav(homeFor(p.role)) }
    catch (ex) {
      setErr(ex.message === 'Invalid login credentials'
        ? 'Wrong email or password.'
        : ex.response?.status === 403
          ? (ex.response.data?.detail || 'Your account is not allowed to sign in.')
          : ex.response
            ? errMsg(ex)
            : ex.isAxiosError
              ? errMsg(ex)
              : (ex.message || 'Login failed. Check your details and try again.'))
    } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="panel mx-auto max-w-md space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl">Log in</h1>
      <Alert>{err}</Alert>
      <Field label="Email"><input className="input" type="email" autoComplete="username" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="Password"><input className="input" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <p className="text-sm text-ink-500">New here? <Link className="font-semibold text-forest underline" to="/register">Create an account</Link></p>
    </form>
  )
}
