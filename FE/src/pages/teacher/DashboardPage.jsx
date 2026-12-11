/**
 * Teacher Dashboard
 *
 * Covers: useEffect, API Calls (Lecture 50-51), Conditional Rendering (Lecture 49)
 */

import {useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import api from '../../services/api'
import {useAuth} from '../../context/AuthContext'
import Spinner from '../../components/Spinner'
import Card from '../../components/Card'

const StatCard = ({label, value, icon, to}) => (
  <Link to={to} className="block hover:scale-105 transition-transform">
    <Card>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-3xl font-bold text-gray-800 mt-1">{value ?? '—'}</p>
        </div>
        <span className="text-4xl">{icon}</span>
      </div>
    </Card>
  </Link>
)

const DashboardPage = () => {
  const {user} = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [examRes, studentRes, roomRes, planRes] = await Promise.all([
          api.get('/examinations'),
          api.get('/students'),
          api.get('/rooms'),
          api.get('/seating-plans'),
        ])
        const exams    = examRes.data.examinations   || []
        const students = studentRes.data.students    || []
        const rooms    = roomRes.data.rooms          || []
        const plans    = planRes.data.seatingPlans   || []

        const totalSeats = rooms.reduce((sum, r) => sum + (r.capacity || 0), 0)
        const finalized  = plans.filter(p => p.status === 'Finalized').length

        setStats({
          exams:     exams.length,
          students:  students.length,
          rooms:     rooms.length,
          seats:     totalSeats,
          finalized,
        })
      } catch {
        setStats({exams: 0, students: 0, rooms: 0, seats: 0, finalized: 0})
      } finally {
        setLoading(false)
      }
    }
    loadStats()
  }, [])

  if (loading) return <Spinner />

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800">Welcome, {user?.name} 👋</h1>
        <p className="text-gray-500 mt-1">Here's an overview of your exam portal.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatCard label="Examinations"    value={stats.exams}     icon="📋" to="/teacher/exams"    />
        <StatCard label="Students"        value={stats.students}  icon="👥" to="/teacher/students" />
        <StatCard label="Rooms"           value={stats.rooms}     icon="🚪" to="/teacher/rooms"    />
        <StatCard label="Total Seats"     value={stats.seats}     icon="💺" to="/teacher/rooms"    />
        <StatCard label="Finalized Plans" value={stats.finalized} icon="✅" to="/teacher/seating"  />
      </div>
    </div>
  )
}

export default DashboardPage
