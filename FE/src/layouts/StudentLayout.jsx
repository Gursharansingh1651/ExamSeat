/** Student Layout — simple nav with logout */
import {NavLink, Outlet, useNavigate} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'

const StudentLayout = () => {
  const {user, logout} = useAuth()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-indigo-600">Exam</span>
            <span className="text-xl font-bold text-gray-800">Seat</span>
            <span className="text-xs text-gray-400 ml-2">Student Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">👋 {user?.name}</span>
            <button
              onClick={() => { logout(); navigate('/login') }}
              className="text-sm text-gray-500 hover:text-red-600 transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
        <nav className="max-w-4xl mx-auto flex gap-4 mt-3">
          {[
            {to: '/student',        label: 'Home'},
            {to: '/student/find',   label: 'Find My Seat'},
          ].map(({to, label}) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/student'}
              className={({isActive}) =>
                `text-sm font-medium pb-1 border-b-2 transition-colors ${
                  isActive ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}

export default StudentLayout
