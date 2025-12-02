import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function RoleRoute({ allowed = [] }) {
  const { user } = useAuth()
  const role = (user?.role || '').toLowerCase()
  if (!user) return <Navigate to="/login" replace />
  if (allowed.length > 0 && !allowed.includes(role)) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
