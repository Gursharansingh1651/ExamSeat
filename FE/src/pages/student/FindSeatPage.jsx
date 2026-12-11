/**
 * FindSeatPage — Student seat lookup
 *
 * Covers: useEffect, API Calls (Lecture 50-51)
 *         Conditional Rendering (Lecture 49)
 *         Axios + Loading/Error States (Lecture 55)
 */

import {useEffect, useState} from 'react'
import api from '../../services/api'
import Spinner from '../../components/Spinner'
import Button from '../../components/Button'
import Card from '../../components/Card'
import Alert from '../../components/Alert'

const FindSeatPage = () => {
  const [exams, setExams]     = useState([])
  const [plans, setPlans]     = useState([])
  const [students, setStudents] = useState([])
  const [loadingData, setLoadingData] = useState(true)

  const [form, setForm]       = useState({studentId: '', studentName: '', examId: ''})
  const [result, setResult]   = useState(null)
  const [error, setError]     = useState('')
  const [searching, setSearching] = useState(false)

  /* Load finalized exams on mount — useEffect with [] dependency array */
  useEffect(() => {
    const loadData = async () => {
      try {
        const [examRes, studentRes, planRes] = await Promise.all([
          api.get('/examinations'),
          api.get('/students'),
          api.get('/seating-plans'),
        ])
        const allPlans = planRes.data.seatingPlans || []
        const finalizedExamIds = new Set(
          allPlans.filter(p => p.status === 'Finalized').map(p => p.examId)
        )
        const allExams = examRes.data.examinations || []
        setExams(allExams.filter(e => finalizedExamIds.has(e._id) || finalizedExamIds.has(e.id)))
        setStudents(studentRes.data.students || [])
        setPlans(allPlans)
      } catch (err) {
        console.error(err)
      } finally {
        setLoadingData(false)
      }
    }
    loadData()
  }, [])

  const normalise = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ')

  const handleSearch = (e) => {
    e.preventDefault()
    setError('')
    setResult(null)
    setSearching(true)

    const {studentId, studentName, examId} = form

    if (!studentId || !studentName || !examId) {
      setError('Please fill in all fields.')
      setSearching(false)
      return
    }

    const plan = plans.find(p => (p.examId === examId) && p.status === 'Finalized')
    if (!plan) { setError('No finalized seating plan found for this exam.'); setSearching(false); return }

    const student = students.find(
      s => normalise(s.studentId) === normalise(studentId) &&
           normalise(s.name) === normalise(studentName)
    )
    if (!student) { setError('Student ID and name do not match our records.'); setSearching(false); return }

    const assignment = plan.assignments?.find(
      a => a.studentId === (student._id || student.id) || a.studentId === student.studentId
    )
    if (!assignment) { setError('No seat has been assigned to you for this exam.'); setSearching(false); return }

    const roomPlan = plan.rooms?.find(r => r.roomId === assignment.roomId)

    setResult({
      studentName: student.name,
      examName:    exams.find(e => e._id === examId || e.id === examId)?.name || 'Exam',
      room:        roomPlan?.roomName || assignment.roomName || 'TBD',
      seat:        assignment.seat,
    })
    setSearching(false)
  }

  if (loadingData) return <Spinner />

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Find My Seat</h1>

      <Card className="max-w-lg mb-6">
        <form onSubmit={handleSearch} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Student ID</label>
            <input value={form.studentId} onChange={e => setForm({...form, studentId: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
              placeholder="Your roll number / student ID" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input value={form.studentName} onChange={e => setForm({...form, studentName: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
              placeholder="Exactly as registered" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Examination</label>
            {exams.length === 0 ? (
              <p className="text-sm text-gray-400 py-2">No finalized examinations available.</p>
            ) : (
              <select value={form.examId} onChange={e => setForm({...form, examId: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500">
                <option value="">Select your examination</option>
                {exams.map(exam => (
                  <option key={exam._id} value={exam._id}>{exam.name} · {exam.subject}</option>
                ))}
              </select>
            )}
          </div>
          <Button type="submit" loading={searching} className="w-full">Find My Seat</Button>
        </form>
      </Card>

      {error && <Alert message={error} />}

      {/* Conditional result card */}
      {result && (
        <Card className="max-w-lg border-2 border-indigo-200 bg-indigo-50">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-3xl">🎉</span>
            <div>
              <p className="font-semibold text-gray-800">Seat Found!</p>
              <p className="text-sm text-gray-600">{result.studentName}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white rounded-lg p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">Examination</p>
              <p className="font-semibold text-gray-800 text-sm">{result.examName}</p>
            </div>
            <div className="bg-white rounded-lg p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">Room</p>
              <p className="font-semibold text-gray-800 text-sm">{result.room}</p>
            </div>
            <div className="bg-indigo-600 rounded-lg p-4 text-center col-span-2">
              <p className="text-xs text-indigo-200 mb-1">Your Seat</p>
              <p className="font-bold text-white text-2xl">{result.seat}</p>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}

export default FindSeatPage
