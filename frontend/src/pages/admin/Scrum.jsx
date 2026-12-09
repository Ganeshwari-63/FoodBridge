import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, errMsg } from '../../api/client'
import { Alert, Empty, Spinner, StatusBadge, fmt } from '../../components/ui'

const COLUMNS = [
  ['todo', 'To do'],
  ['in_progress', 'In progress'],
  ['review', 'Review'],
  ['done', 'Done'],
]

const blankTask = { title: '', description: '', module: 'Donor', priority: 'medium', story_points: '', assignee: '' }
const blankSprint = { name: '', goal: '', start_date: '', end_date: '' }

function TaskCard({ task, sprints, onUpdate, onRemoveFromSprint }) {
  return (
    <article className="rounded-lg border border-ink-300/70 bg-white p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-paper px-2 py-1 text-xs font-semibold">{task.module}</span>
        <span className={`text-xs font-bold uppercase ${task.priority === 'high' ? 'text-chili' : task.priority === 'low' ? 'text-ink-500' : 'text-forest'}`}>{task.priority}</span>
      </div>
      <h4 className="mt-2 font-semibold">{task.title}</h4>
      {task.description && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-500">{task.description}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
        <span>{task.story_points ? `${task.story_points} points` : 'Unestimated'}{task.assignee ? ` · ${task.assignee}` : ''}</span>
        {task.sprint_id ? (
          <button className="rounded px-2 py-1 font-semibold text-chili hover:bg-red-50" onClick={() => onRemoveFromSprint(task.id)}>Return to backlog</button>
        ) : (
          <select aria-label={`Plan ${task.title} into a sprint`} className="max-w-36 rounded border border-ink-300 bg-white px-2 py-1" defaultValue="" onChange={(e) => e.target.value && onUpdate(task.id, { sprint_id: e.target.value })}>
            <option value="">Add to sprint…</option>
            {sprints.filter((s) => s.status !== 'completed').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>
      {task.sprint_id && (
        <label className="mt-3 block text-xs font-semibold text-ink-500">Move task
          <select className="input mt-1 !min-h-10 !py-1" value={task.status} onChange={(e) => onUpdate(task.id, { status: e.target.value })}>
            {COLUMNS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
    </article>
  )
}

export default function AdminScrum() {
  const [board, setBoard] = useState(null)
  const [selectedSprint, setSelectedSprint] = useState('')
  const [task, setTask] = useState(blankTask)
  const [sprint, setSprint] = useState(blankSprint)
  const [ceremony, setCeremony] = useState({ sprint_id: '', ceremony: 'planning', outcome: '', action_items: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const result = await api.get('/admin/scrum/board')
      setBoard(result.data)
      setError('')
      setSelectedSprint((current) => current && result.data.sprints.some((s) => s.id === current)
        ? current
        : result.data.sprints.find((s) => s.status === 'active')?.id || result.data.sprints.find((s) => s.status === 'planned')?.id || '')
    } catch (e) { setError(errMsg(e)) }
  }, [])

  useEffect(() => { load() }, [load])

  const currentSprint = board?.sprints.find((s) => s.id === selectedSprint)
  const sprintTasks = useMemo(() => board?.tasks.filter((t) => t.sprint_id === selectedSprint) || [], [board, selectedSprint])
  const backlog = board?.tasks.filter((t) => !t.sprint_id) || []
  const progress = sprintTasks.length ? Math.round(sprintTasks.filter((t) => t.status === 'done').length / sprintTasks.length * 100) : 0

  const mutate = async (action, message) => {
    setBusy(true); setError(''); setNotice('')
    try { await action(); await load(); setNotice(message); return true }
    catch (e) { setError(errMsg(e)); return false }
    finally { setBusy(false) }
  }

  const createTask = async (e) => {
    e.preventDefault()
    const payload = { ...task, story_points: task.story_points ? Number(task.story_points) : null }
    if (await mutate(() => api.post('/admin/scrum/tasks', payload), 'Story added to the product backlog.')) setTask(blankTask)
  }

  const createSprint = async (e) => {
    e.preventDefault()
    if (await mutate(async () => {
      const { data } = await api.post('/admin/scrum/sprints', sprint)
      setSelectedSprint(data.id)
    }, 'Sprint planned.')) setSprint(blankSprint)
  }

  const updateTask = (id, changes) => mutate(() => api.patch(`/admin/scrum/tasks/${id}`, changes), 'Task board updated.')
  const removeTaskFromSprint = (id) => updateTask(id, { sprint_id: null })

  const setSprintStatus = (status) => mutate(() => api.patch(`/admin/scrum/sprints/${selectedSprint}`, { status }), `Sprint marked ${status}.`)

  const recordCeremony = async (e) => {
    e.preventDefault()
    if (await mutate(() => api.post('/admin/scrum/events', ceremony), 'Ceremony outcome recorded.')) setCeremony((current) => ({ ...current, outcome: '', action_items: '' }))
  }

  if (!board && !error) return <Spinner />

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-forest">Project delivery</p>
        <h1 className="mt-1 text-3xl">Team workflow</h1>
        <p className="mt-1 text-sm text-ink-500">Manage FoodBridge stories from the backlog through sprint delivery.</p>
      </div>
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>
      {busy && <p className="text-sm text-ink-500" role="status">Saving workflow changes…</p>}
      {!board ? <button onClick={load} className="btn-primary">Retry</button> : <>
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Sprint progress summary">
          <div className="panel p-4"><p className="text-sm text-ink-500">Product backlog</p><p className="mt-1 font-display text-3xl">{backlog.length}</p></div>
          <div className="panel p-4"><p className="text-sm text-ink-500">Current sprint stories</p><p className="mt-1 font-display text-3xl">{sprintTasks.length}</p></div>
          <div className="panel p-4"><p className="text-sm text-ink-500">Current sprint complete</p><p className="mt-1 font-display text-3xl">{progress}%</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-paper"><div className="h-full bg-forest transition-all" style={{ width: `${progress}%` }} /></div></div>
        </section>

        <section className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="min-w-48 flex-1 text-sm font-semibold">Sprint
              <select className="input mt-1" value={selectedSprint} onChange={(e) => { setSelectedSprint(e.target.value); setCeremony((c) => ({ ...c, sprint_id: e.target.value })) }}>
                <option value="">Choose a sprint</option>
                {board.sprints.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.status}</option>)}
              </select>
            </label>
            {currentSprint && <div className="flex flex-wrap gap-2">
              {currentSprint.status === 'planned' && <button disabled={busy} className="btn-primary" onClick={() => setSprintStatus('active')}>Start sprint</button>}
              {currentSprint.status === 'active' && <button disabled={busy} className="btn-primary" onClick={() => setSprintStatus('completed')}>Complete sprint</button>}
              {currentSprint.status === 'completed' && <span className="rounded-full bg-forest-50 px-3 py-2 text-sm font-semibold text-forest">Sprint completed</span>}
            </div>}
          </div>
          {currentSprint && <div className="mt-3 rounded-lg bg-paper p-3"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold">{currentSprint.name}</h2><StatusBadge status={currentSprint.status} /></div><p className="mt-1 text-sm">{currentSprint.goal}</p><p className="mt-1 text-xs text-ink-500">{currentSprint.start_date} → {currentSprint.end_date}</p></div>}
          {!currentSprint && <Empty title="No sprint selected" hint="Plan a sprint below, then add backlog stories to it." />}
          {currentSprint && <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map(([status, label]) => {
              const items = sprintTasks.filter((item) => item.status === status)
              return <section key={status} className="min-h-40 rounded-lg bg-paper p-3" aria-label={`${label} tasks`}>
                <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{label}</h3><span className="rounded-full bg-white px-2 py-0.5 text-xs">{items.length}</span></div>
                <div className="space-y-2">{items.map((item) => <TaskCard key={item.id} task={item} sprints={board.sprints} onUpdate={updateTask} onRemoveFromSprint={removeTaskFromSprint} />)}</div>
                {!items.length && <p className="text-xs text-ink-500">No stories here yet.</p>}
              </section>
            })}
          </div>}
        </section>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="panel p-4 sm:p-5">
            <h2 className="text-xl">Product backlog</h2>
            <p className="mb-3 text-sm text-ink-500">Capture and prioritize work before selecting it for a sprint.</p>
            {backlog.length ? <div className="space-y-2">{backlog.map((item) => <TaskCard key={item.id} task={item} sprints={board.sprints} onUpdate={updateTask} onRemoveFromSprint={removeTaskFromSprint} />)}</div> : <p className="mb-3 rounded-lg bg-paper p-3 text-sm text-ink-500">No backlog stories yet. Add the first one below.</p>}
            <form onSubmit={createTask} className="mt-4 space-y-3 border-t border-ink-300/60 pt-4">
              <h3 className="font-semibold">Add a story</h3>
              <input className="input" required minLength={3} maxLength={160} placeholder="Short story title" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />
              <textarea className="input min-h-20" maxLength={2000} placeholder="Details or acceptance notes" value={task.description} onChange={(e) => setTask({ ...task, description: e.target.value })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-semibold">FoodBridge module<select className="input mt-1" value={task.module} onChange={(e) => setTask({ ...task, module: e.target.value })}>{['Donor', 'NGO', 'Volunteer', 'Admin', 'Authentication', 'Platform'].map((m) => <option key={m}>{m}</option>)}</select></label>
                <label className="text-sm font-semibold">Priority<select className="input mt-1" value={task.priority} onChange={(e) => setTask({ ...task, priority: e.target.value })}>{['high', 'medium', 'low'].map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
                <label className="text-sm font-semibold">Story points<input className="input mt-1" type="number" min="1" max="21" placeholder="Optional" value={task.story_points} onChange={(e) => setTask({ ...task, story_points: e.target.value })} /></label>
                <label className="text-sm font-semibold">Assignee<input className="input mt-1" maxLength={100} placeholder="Team member" value={task.assignee} onChange={(e) => setTask({ ...task, assignee: e.target.value })} /></label>
              </div>
              <button className="btn-primary" disabled={busy}>Add to backlog</button>
            </form>
          </section>

          <div className="space-y-5">
            <section className="panel p-4 sm:p-5">
              <h2 className="text-xl">Plan a sprint</h2>
              <p className="mb-3 text-sm text-ink-500">Set a goal and timebox. Then pull backlog stories into the sprint.</p>
              <form onSubmit={createSprint} className="space-y-3">
                <input className="input" required minLength={2} maxLength={80} placeholder="Sprint name (e.g. Sprint 1)" value={sprint.name} onChange={(e) => setSprint({ ...sprint, name: e.target.value })} />
                <textarea className="input min-h-20" required minLength={3} maxLength={500} placeholder="Sprint goal" value={sprint.goal} onChange={(e) => setSprint({ ...sprint, goal: e.target.value })} />
                <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Start date<input className="input mt-1" type="date" required value={sprint.start_date} onChange={(e) => setSprint({ ...sprint, start_date: e.target.value })} /></label><label className="text-sm font-semibold">End date<input className="input mt-1" type="date" required min={sprint.start_date || undefined} value={sprint.end_date} onChange={(e) => setSprint({ ...sprint, end_date: e.target.value })} /></label></div>
                <button className="btn-primary" disabled={busy}>Create sprint</button>
              </form>
            </section>

            <section className="panel p-4 sm:p-5">
              <h2 className="text-xl">Sprint review & retrospective</h2>
              <p className="mb-3 text-sm text-ink-500">Record what was delivered, what was learned, and follow-up actions.</p>
              <form onSubmit={recordCeremony} className="space-y-3">
                <label className="text-sm font-semibold">Sprint<select className="input mt-1" required value={ceremony.sprint_id || selectedSprint} onChange={(e) => setCeremony({ ...ceremony, sprint_id: e.target.value })}><option value="">Choose a sprint</option>{board.sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                <label className="text-sm font-semibold">Event<select className="input mt-1" value={ceremony.ceremony} onChange={(e) => setCeremony({ ...ceremony, ceremony: e.target.value })}><option value="planning">Sprint planning</option><option value="review">Sprint review</option><option value="retrospective">Retrospective</option></select></label>
                <textarea className="input min-h-24" required minLength={3} maxLength={3000} placeholder="Outcome, demo feedback or team learning" value={ceremony.outcome} onChange={(e) => setCeremony({ ...ceremony, outcome: e.target.value })} />
                <textarea className="input min-h-16" maxLength={2000} placeholder="Action items for the next sprint (optional)" value={ceremony.action_items} onChange={(e) => setCeremony({ ...ceremony, action_items: e.target.value })} />
                <button className="btn-primary" disabled={busy || !board.sprints.length}>Record event</button>
              </form>
              <h3 className="mb-2 mt-5 font-semibold">Recorded outcomes</h3>
              {board.events.length ? <ol className="space-y-2">{board.events.map((event) => <li key={event.id} className="rounded-lg bg-paper p-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{event.ceremony} · {board.sprints.find((s) => s.id === event.sprint_id)?.name || 'Sprint'}</span><span className="text-xs text-ink-500">{fmt(event.created_at)}</span></div><p className="mt-1 whitespace-pre-wrap text-sm">{event.outcome}</p>{event.action_items && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-500"><strong>Next actions:</strong> {event.action_items}</p>}</li>)}</ol> : <p className="rounded-lg bg-paper p-3 text-sm text-ink-500">No sprint outcomes recorded yet.</p>}
            </section>
          </div>
        </div>
      </>}
    </div>
  )
}
