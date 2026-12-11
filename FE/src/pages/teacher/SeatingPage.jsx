/**
 * SeatingPage — view finalized seating plans
 *
 * Covers: useEffect, API calls, Conditional Rendering, Lists & Keys
 */

import {useEffect, useState} from 'react'
import api from '../../services/api'
import Spinner from '../../components/Spinner'
import Card from '../../components/Card'
import Alert from '../../components/Alert'

const SeatingPage = () => {
  const [plans, setPlans]       = useState([])
  const [exams, setExams]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [planRes, examRes] = await Promise.all([
          api.get('/seating-plans'),
          api.get('/examinations'),
        ])
        setPlans(planRes.data.seatingPlans || [])
        setExams(examRes.data.examinations || [])
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load data.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const getExamName = (examId) => {
    const exam = exams.find(e => e._id === examId || e.id === examId)
    return exam ? `${exam.name} · ${exam.subject}` : examId
  }

  if (loading) return <Spinner />

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Seating Plans</h1>
        <p className="text-gray-500 text-sm mt-1">
          Generated and finalized plans are listed here. Use the main app at{' '}
          <a href="http://localhost:3000" target="_blank" rel="noreferrer" className="text-indigo-600 underline">
            localhost:3000
          </a>{' '}
          to generate and finalize plans.
        </p>
      </div>

      {error && <Alert message={error} />}

      {plans.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No seating plans yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map(plan => (
            <Card key={plan._id}>
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 truncate">{getExamName(plan.examId)}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Generated {new Date(plan.generatedAt).toLocaleDateString()}
                  </p>
                </div>
                <span className={`ml-2 shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${
                  plan.status === 'Finalized'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-yellow-100 text-yellow-700'
                }`}>
                  {plan.status}
                </span>
              </div>
              <div className="mt-3 text-sm text-gray-600 space-y-1">
                <p><span className="font-medium">Students:</span> {plan.studentCount}</p>
                <p><span className="font-medium">Capacity:</span> {plan.capacity} seats</p>
                <p><span className="font-medium">Rooms used:</span> {plan.rooms?.length || 0}</p>
                {plan.unassignedStudentIds?.length > 0 && (
                  <p className="text-red-600"><span className="font-medium">Unassigned:</span> {plan.unassignedStudentIds.length}</p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default SeatingPage
