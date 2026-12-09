import { Link, Navigate } from 'react-router-dom'
import { useAuth, homeFor } from '../context/AuthContext'
import { ImpactStrip, useImpact } from '../components/ui'

const STEPS = [
  ['Donors post surplus food', 'Restaurants, hotels, supermarkets and college events add what is left, with a safe pickup deadline.'],
  ['Nearby NGOs request it', 'Verified NGOs see food within their radius, nearest first, and send a request.'],
  ['A volunteer delivers', 'Volunteers claim the pickup, collect the food and mark it delivered.'],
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
    </div>
  )
}
