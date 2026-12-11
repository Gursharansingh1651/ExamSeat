/**
 * StudentsPage — CRUD for students
 *
 * Covers: Lists & Keys, Conditional Rendering (Lecture 49)
 *         useEffect, API Calls (Lecture 50-51)
 *         Axios + Loading/Error States (Lecture 55)
 */

import {useState} from 'react'
import api from '../../services/api'
import useFetch from '../../hooks/useFetch'
import Spinner from '../../components/Spinner'
import Button from '../../components/Button'
import Card from '../../components/Card'
import Alert from '../../components/Alert'

const EMPTY = {name: '', studentId: '', subject: '', section: '', course: ''}

const StudentsPage = () => {
  const {data, loading, error, refetch} = useFetch('/students')
  const [form, setForm]     = useState(EMPTY)
  const [formErr, setFormErr] = useState({})
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [deleteId, setDeleteId] = useState(null)

  const students = data?.students || []

  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.studentId.toLowerCase().includes(search.toLowerCase())
  )

  const validate = () => {
    const e = {}
    if (!form.name.trim())      e.name      = 'Name is required.'
    if (!form.studentId.trim()) e.studentId = 'Student ID is required.'
    if (!form.subject.trim())   e.subject   = 'Subject is required.'
    if (!form.section.trim())   e.section   = 'Section is required.'
    if (!form.course.trim())    e.course    = 'Course is required.'
    return e
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setFormErr(errs); return }
    setSaving(true)
    try {
      await api.post('/students', form)
      setForm(EMPTY)
      setShowForm(false)
      setFormErr({})
      refetch()
    } catch (err) {
      setFormErr({general: err.response?.data?.message || 'Failed to save.'})
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    setDeleteId(id)
    try {
      await api.delete(`/students/${id}`)
      refetch()
    } catch {
      alert('Could not delete student.')
    } finally {
      setDeleteId(null)
    }
  }

  if (loading) return <Spinner />

  return (
    <div className="p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Students</h1>
          <p className="text-gray-500 text-sm mt-1">{students.length} registered</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Add Student'}
        </Button>
      </div>

      {error && <Alert message={error} />}

      {/* Add Student Form — conditional rendering */}
      {showForm && (
        <Card className="mb-6">
          <h2 className="text-lg font-semibold mb-4">New Student</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {formErr.general && <div className="col-span-2"><Alert message={formErr.general} /></div>}
            {[
              {name:'name',      label:'Full Name',    placeholder:'Student full name'},
              {name:'studentId', label:'Student ID',   placeholder:'e.g. ST001'},
              {name:'subject',   label:'Subject',      placeholder:'e.g. Mathematics'},
              {name:'section',   label:'Section',      placeholder:'e.g. A'},
              {name:'course',    label:'Course/Class', placeholder:'e.g. BSc Computer Science'},
            ].map(({name, label, placeholder}) => (
              <div key={name}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                <input
                  value={form[name]}
                  onChange={e => { setForm({...form, [name]: e.target.value}); setFormErr({...formErr, [name]: ''}) }}
                  placeholder={placeholder}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${formErr[name] ? 'border-red-400' : 'border-gray-300'} focus:ring-2 focus:ring-indigo-500 focus:border-transparent`}
                />
                {formErr[name] && <p className="text-red-500 text-xs mt-1">{formErr[name]}</p>}
              </div>
            ))}
            <div className="col-span-2 flex gap-3 mt-2">
              <Button type="submit" loading={saving}>Save Student</Button>
              <Button type="button" variant="secondary" onClick={() => { setShowForm(false); setForm(EMPTY); setFormErr({}) }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Search */}
      <div className="mb-4">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name or ID…"
          className="w-full sm:w-80 px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
      </div>

      {/* Student List — Lists & Keys */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          {students.length === 0 ? 'No students yet. Add one above.' : 'No students match your search.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(student => (
            <Card key={student._id}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-gray-800">{student.name}</p>
                  <p className="text-xs text-indigo-600 font-medium mt-0.5">ID: {student.studentId}</p>
                </div>
                <Button
                  variant="ghost"
                  className="text-red-500 hover:text-red-700 text-xs"
                  loading={deleteId === student._id}
                  onClick={() => handleDelete(student._id)}
                >
                  Delete
                </Button>
              </div>
              <div className="mt-3 space-y-1 text-sm text-gray-600">
                <p><span className="font-medium">Subject:</span> {student.subject}</p>
                <p><span className="font-medium">Section:</span> {student.section}</p>
                <p><span className="font-medium">Course:</span> {student.course}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default StudentsPage
