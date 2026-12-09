import { useEffect, useState, useCallback } from 'react'
import { api, errMsg } from '../../api/client'
import { Alert, Empty, ImpactStrip, Spinner, StatusBadge, Tabs, fmt } from '../../components/ui'

function Overview() {
  const [s, setS] = useState(null)
  useEffect(() => { api.get('/admin/stats').then((r) => setS(r.data)) }, [])
  if (!s) return <Spinner />
  const rows = [
    ['Donors', s.donors], ['NGOs', s.ngos], ['Volunteers', s.volunteers], ['Pending verifications', s.pending_verifications],
    ['Total donations', s.donations_total], ['Active donations', s.donations_active], ['Delivered', s.donations_delivered],
    ['Expired (wasted)', s.donations_expired], ['Open reports', s.open_reports],
  ]
  return (
    <div className="space-y-8">
      <ImpactStrip />
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {rows.map(([k, v]) => <div key={k} className="panel flex items-baseline justify-between p-4"><dt className="text-sm text-ink-500">{k}</dt><dd className="font-display text-2xl">{v}</dd></div>)}
      </dl>
    </div>
  )
}

function Users() {
  const [role, setRole] = useState('')
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => api.get('/admin/users', { params: role ? { role } : {} }).then((r) => setRows(r.data)).catch((e) => setErr(errMsg(e))), [role])
  useEffect(() => { setRows(null); load() }, [load])
  const patch = async (id, what, body) => { try { await api.patch(`/admin/users/${id}/${what}`, body); load() } catch (e) { setErr(errMsg(e)) } }
  return (
    <div>
      <div className="mb-3 flex gap-2">
        {['', 'donor', 'ngo', 'volunteer'].map((r) => <button key={r} onClick={() => setRole(r)} className={role === r ? 'btn-primary' : 'btn-ghost'}>{r || 'All'}</button>)}
      </div>
      <Alert>{err}</Alert>
      {!rows ? <Spinner /> : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink-300/60 bg-paper"><tr>{['Name', 'Role', 'Details', 'Joined', 'Verified', 'Active'].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{rows.map((u) => (
              <tr key={u.id} className="border-b border-ink-300/30 align-top">
                <td className="px-3 py-2"><p className="font-semibold">{u.full_name}</p><p className="text-ink-500">{u.email}</p></td>
                <td className="px-3 py-2">{u.role}</td>
                <td className="px-3 py-2 text-ink-500">{u.org_name}{u.registration_no && ` · Reg ${u.registration_no}`}<br />{u.address}</td>
                <td className="px-3 py-2">{fmt(u.created_at)}</td>
                <td className="px-3 py-2">{u.role === 'admin' ? '—' : <button className={u.is_verified ? 'btn-ghost' : 'btn-primary'} onClick={() => patch(u.id, 'verify', { is_verified: !u.is_verified })}>{u.is_verified ? 'Revoke' : 'Verify'}</button>}</td>
                <td className="px-3 py-2">{u.role === 'admin' ? '—' : <button className={u.is_active ? 'btn-danger' : 'btn-ghost'} onClick={() => patch(u.id, 'active', { is_active: !u.is_active })}>{u.is_active ? 'Deactivate' : 'Activate'}</button>}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Donations() {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => api.get('/admin/donations').then((r) => setRows(r.data)).catch((e) => setErr(errMsg(e))), [])
  useEffect(() => { load() }, [load])
  const cancel = async (id) => { if (confirm('Cancel this donation?')) { try { await api.post(`/admin/donations/${id}/cancel`); load() } catch (e) { setErr(errMsg(e)) } } }
  if (!rows) return <Spinner />
  return rows.length === 0 ? <Empty title="No donations yet" /> : (
    <div className="panel overflow-x-auto"><Alert>{err}</Alert>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-ink-300/60 bg-paper"><tr>{['Food', 'Donor', 'Quantity', 'Deadline', 'Status', ''].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((d) => (
          <tr key={d.id} className="border-b border-ink-300/30">
            <td className="px-3 py-2 font-semibold">{d.title}</td><td className="px-3 py-2">{d.donor?.org_name || d.donor?.full_name}</td>
            <td className="px-3 py-2">{d.quantity} {d.unit}</td><td className="px-3 py-2">{fmt(d.pickup_deadline)}</td>
            <td className="px-3 py-2"><StatusBadge status={d.status} /></td>
            <td className="px-3 py-2">{!['delivered', 'received', 'cancelled', 'expired'].includes(d.status) && <button className="btn-danger" onClick={() => cancel(d.id)}>Cancel</button>}</td>
          </tr>))}</tbody>
      </table>
    </div>
  )
}

function Reports() {
  const [rows, setRows] = useState(null)
  const load = useCallback(() => api.get('/admin/reports').then((r) => setRows(r.data)), [])
  useEffect(() => { load() }, [load])
  if (!rows) return <Spinner />
  return rows.length === 0 ? <Empty title="No reported issues" hint="Reports from donors, NGOs and volunteers show up here." /> : (
    <ul className="space-y-3">{rows.map((r) => (
      <li key={r.id} className="panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg">{r.subject}</h2><StatusBadge status={r.status} /></div>
        <p className="mt-1 text-sm">{r.description}</p>
        <p className="mt-1 text-sm text-ink-500">By {r.reporter?.full_name} ({r.reporter?.role}) · {fmt(r.created_at)}</p>
        {r.status === 'open' && <button className="btn-primary mt-3" onClick={async () => { await api.post(`/admin/reports/${r.id}/resolve`); load() }}>Mark resolved</button>}
      </li>))}</ul>
  )
}

export default function Admin() {
  const [tab, setTab] = useState('overview')
  return (
    <div>
      <h1 className="mb-4 text-3xl">Admin dashboard</h1>
      <Tabs value={tab} onChange={setTab} tabs={[['overview', 'Overview'], ['users', 'Users & verification'], ['donations', 'Donations'], ['reports', 'Reported issues']]} />
      {tab === 'overview' && <Overview />}{tab === 'users' && <Users />}{tab === 'donations' && <Donations />}{tab === 'reports' && <Reports />}
    </div>
  )
}
