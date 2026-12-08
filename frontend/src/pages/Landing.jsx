import { Link, Navigate } from 'react-router-dom'
import { useAuth, homeFor } from '../context/AuthContext'
import { ImpactStrip, useImpact } from '../components/ui'

const STEPS = [
  ['Donors post surplus food', 'Restaurants, hotels, supermarkets and college events add what is left, with a safe pickup deadline.'],
  ['Nearby NGOs request it', 'Verified NGOs see food within their radius, nearest first, and send a request.'],
  ['A volunteer delivers', 'Volunteers claim the pickup, collect the food and mark it delivered.'],
]

const SPRINTS = [
  ['Sprint 0', 'Week 1', 'Plan and design', 'Requirements, architecture, backlog and UML diagrams.'],
  ['Sprint 1', 'Weeks 2–3', 'Data and access', 'Supabase schema, authentication and user roles.'],
  ['Sprint 2', 'Weeks 4–5', 'Food matching', 'Donor listings, NGO requests and nearby-food matching.'],
  ['Sprint 3', 'Week 6', 'Pickup workflow', 'Volunteer pickups, notifications and deadline alerts.'],
  ['Sprint 4', 'Week 7', 'Admin and quality', 'Verification, impact dashboard, testing and fixes.'],
  ['Sprint 5', 'Week 8', 'Release and review', 'Deployment, documentation and viva preparation.'],
]

export default function Landing() {
  const { user } = useAuth()
  const impact = useImpact()
  if (user) return <Navigate to={homeFor(user.role)} replace />
  return (
    <div className="space-y-16">
      <section className="grid items-end gap-8 md:grid-cols-5">
        <div className="md:col-span-3">
          <h1 className="text-4xl leading-tight md:text-6xl">Good food should reach a plate, not a bin.</h1>
          <p className="mt-5 max-w-xl text-lg text-ink-500">
            FoodBridge connects kitchens with surplus to NGOs and volunteers nearby, and tracks every
            meal from the pickup counter to the people who eat it.
          </p>
          <div className="mt-6 flex gap-3">
            <Link to="/register" className="btn-primary">Start donating</Link>
            <Link to="/register" className="btn-ghost">Join as NGO or volunteer</Link>
          </div>
        </div>
        <p className="font-display text-2xl leading-snug md:col-span-2">
          So far, <span className="rounded bg-marigold px-1.5">{impact?.meals_distributed ?? 0} meals</span> have
          gone from surplus counters to people who needed them.
        </p>
      </section>
      <section aria-label="Platform impact"><ImpactStrip /></section>
      <section>
        <h2 className="mb-6 text-2xl">How a donation travels</h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="border-t-4 border-forest pt-3">
              <span className="font-display text-sm text-ink-500">Step {i + 1}</span>
              <h3 className="mt-1 text-lg">{t}</h3>
              <p className="mt-1 text-sm text-ink-500">{d}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="agile-heading" className="rounded-xl border border-forest-100 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-2 inline-flex rounded-full bg-forest-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-forest">Development approach · Scrum</p>
            <h2 id="agile-heading" className="text-2xl sm:text-3xl">Built in small, reviewable steps</h2>
          </div>
          <span className="rounded-md bg-marigold-100 px-3 py-2 text-sm font-semibold text-ink">8-week project plan</span>
        </div>
        <p className="mt-3 max-w-3xl text-ink-500">
          FoodBridge uses Scrum to deliver working parts incrementally. Each sprint has a clear goal; feedback from reviews helps prioritize the next work in the backlog.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            ['Plan', 'Choose a small sprint goal from the prioritized backlog.'],
            ['Build and check in', 'Implement features, share progress and address blockers.'],
            ['Review and improve', 'Demonstrate the increment, collect feedback and adjust the next sprint.'],
          ].map(([title, description], index) => (
            <div key={title} className="rounded-lg bg-paper p-4">
              <span className="text-xs font-bold uppercase tracking-wide text-forest">{index + 1} · Scrum cycle</span>
              <h3 className="mt-2 text-lg">{title}</h3>
              <p className="mt-1 text-sm text-ink-500">{description}</p>
            </div>
          ))}
        </div>
        <h3 className="mb-3 mt-6 text-lg">FoodBridge sprint roadmap</h3>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SPRINTS.map(([sprint, duration, goal, details]) => (
            <li key={sprint} className="rounded-lg border border-ink-300/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-forest">{sprint}</span>
                <span className="text-xs font-semibold text-ink-500">{duration}</span>
              </div>
              <h4 className="mt-2 font-semibold">{goal}</h4>
              <p className="mt-1 text-sm text-ink-500">{details}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-ink-500">Scrum artifacts: product backlog, sprint backlog and a working increment. Events: sprint planning, check-ins, review and retrospective.</p>
      </section>
    </div>
  )
}
