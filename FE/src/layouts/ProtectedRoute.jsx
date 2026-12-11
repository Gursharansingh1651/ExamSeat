/**
 * ProtectedRoute — protects routes based on authentication
 *
 * Covers: Protected Routes, Authentication Flow (Lecture 60)
 */

import {Navigate} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import Spinner from '../components/Spinner'

const ProtectedRoute = ({children, requireRole}) => {
  const {user, loading} = useAuth()

  if (loading) return <Spinner size="lg" />

  if (!user) return <Navigate to="/login" replace />

  if (requireRole && user.role !== requireRole) {
    return <Navigate to="/" replace />
  }

  return children
}

export default ProtectedRoute
