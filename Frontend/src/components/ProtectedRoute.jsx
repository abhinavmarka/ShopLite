import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/authContext'

export function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, authLoading } = useAuth()
  const location = useLocation()

  if (authLoading) {
    return (
      <div className="container page-section">
        <div className="state-box">Checking your session...</div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="container page-section">
        <div className="state-box error-box">
          Access denied. Administrator permissions are required to view this page.
        </div>
      </div>
    )
  }

  return children
}
