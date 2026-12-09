import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './routes/ProtectedRoute'
import Landing from './pages/Landing'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import DonorDashboard from './pages/donor/Dashboard'
import NewDonation from './pages/donor/NewDonation'
import NgoBrowse from './pages/ngo/Browse'
import NgoRequests from './pages/ngo/Requests'
import VolunteerPickups from './pages/volunteer/Pickups'
import Admin from './pages/admin/Admin'
import AdminScrum from './pages/admin/Scrum'
import AdminLayout from './components/AdminLayout'
import Notifications from './pages/Notifications'
import Report from './pages/Report'

const guard = (roles, el) => <ProtectedRoute roles={roles}>{el}</ProtectedRoute>

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/donor" element={guard(['donor'], <DonorDashboard />)} />
        <Route path="/donor/new" element={guard(['donor'], <NewDonation />)} />
        <Route path="/ngo" element={guard(['ngo'], <NgoBrowse />)} />
        <Route path="/ngo/requests" element={guard(['ngo'], <NgoRequests />)} />
        <Route path="/volunteer" element={guard(['volunteer'], <VolunteerPickups />)} />
        <Route path="/notifications" element={guard(null, <Notifications />)} />
        <Route path="/report" element={guard(['donor', 'ngo', 'volunteer'], <Report />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      <Route element={guard(['admin'], <AdminLayout />)}>
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/scrum" element={<AdminScrum />} />
      </Route>
    </Routes>
  )
}
