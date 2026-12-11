/**
 * TeacherLayout — Layout Component with sidebar navigation
 *
 * Covers: Layout Components, Nested Routes (Lecture 53)
 * The teacher dashboard uses nested routes rendered via <Outlet>
 */

import {Link, NavLink, Outlet, useNavigate} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'

const navLinks = [
  {to: '/teacher',          label: 'Dashboard',      icon: '🏠'},
  {to: '/teacher/exams',    label: 'Examinations',   icon: '📋'},
  {to: '/teacher/students', label: 'Students',       icon: '👥'},
  {to: '/teacher/rooms',    label: 'Rooms',          icon: '🚪'},
  {to: '/teacher/seating',  label: 'Seating Plans',  icon: '💺'},
]

const TeacherLayout = () => {
  const {user, logout} = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-6 border-b border-gray-100">
          <Link to="/teacher" className="flex items-center gap-2">
            <span className="text-2xl font-bold text-indigo-600">Exam</span>
            <span className="text-2xl font-bold text-gray-800">Seat</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1">Teacher Portal</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navLinks.map(({to, label, icon}) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/teacher'}
              className={({isActive}) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-600 hover:bg-gray-100'
                }`
              }
            >
              <span>{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-sm">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800 truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full text-left text-sm text-gray-500 hover:text-red-600 transition-colors px-2 py-1"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content area — nested routes render here (Outlet) */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}

export default TeacherLayout
