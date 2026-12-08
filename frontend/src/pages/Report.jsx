import { useState } from 'react'
import { api, errMsg } from '../api/client'
import { Alert, Field } from '../components/ui'

export default function Report() {
  const [f, setF] = useState({ subject: '', description: '' })
  const [msg, setMsg] = useState({ kind: '', text: '' })
  const submit = async (e) => {
    e.preventDefault()
    try { await api.post('/reports', f); setMsg({ kind: 'ok', text: 'Report sent. An admin will review it.' }); setF({ subject: '', description: '' }) }
    catch (ex) { setMsg({ kind: 'error', text: errMsg(ex) }) }
  }
  return (
    <form onSubmit={submit} className="panel mx-auto max-w-lg space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl">Report an issue</h1>
      <p className="text-sm text-ink-500">Spoiled food, no-shows, wrong details or anything unsafe. Admins review every report.</p>
      <Alert kind={msg.kind}>{msg.text}</Alert>
      <Field label="Subject"><input className="input" required minLength={3} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
      <Field label="What happened?"><textarea className="input" rows={4} required minLength={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <button className="btn-primary w-full">Send report</button>
    </form>
  )
}
