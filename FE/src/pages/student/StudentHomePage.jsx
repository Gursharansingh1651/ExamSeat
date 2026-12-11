import {useAuth} from '../../context/AuthContext'
import {Link} from 'react-router-dom'
import Card from '../../components/Card'

const StudentHomePage = () => {
  const {user} = useAuth()
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800">Welcome, {user?.name} 👋</h1>
        <p className="text-gray-500 mt-1">Use the portal to find your assigned seat.</p>
      </div>
      <Card className="max-w-sm">
        <div className="text-4xl mb-4">💺</div>
        <h2 className="text-lg font-semibold text-gray-800 mb-2">Find My Seat</h2>
        <p className="text-sm text-gray-600 mb-4">
          Enter your Student ID and name to find your assigned seat for a finalized examination.
        </p>
        <Link
          to="/student/find"
          className="inline-block bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Find My Seat →
        </Link>
      </Card>
    </div>
  )
}

export default StudentHomePage
