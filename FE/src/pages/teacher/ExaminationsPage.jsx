/**
 * ExaminationsPage — view and create examinations
 *
 * Covers: Lists, Conditional Rendering, useEffect, API calls
 */

import {useState} from 'react'
import api from '../../services/api'
import useFetch from '../../hooks/useFetch'
import Spinner from '../../components/Spinner'
import Button from '../../components/Button'
import Card from '../../components/Card'
import Alert from '../../components/Alert'

const EMPTY = {name: '', subject: '', date: '', startTime: '', duration: '', description: ''}

const ExaminationsPage = () => {
  const {data, loading, error, refetch} = useFetch('/examinations')
  const [form, setForm]     = useState(EMPTY)
  const [formErr, setFormErr] = useState({})
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [deleteId, setDeleteId] = useState(null)

  const exams = data?.examinations || []

  const validate = () => {
    const e = {}
    if (!form.name.trim())      e.name      = 'Name is required.'
    if (!form.subject.trim())   e.subject   = 'Subject is required.'
    if (!form.date)             e.date      = 'Date is required.'
    if (!form.startTime)        e.startTime = 'Start time is required.'
    if (!form.duration.trim())  e.duration  = 'Duration is required.'
    return e
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setFormErr(errs); return }
    setSaving(true)
    try {
      await api.post('/examinations', form)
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
    try { await api.delete(`/examinations/${id}`); refetch() }
    catch { alert('Could not delete.') }
    finally { setDeleteId(null) }
  }

  if (loading) return <Spinner />

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Examinations</h1>
          <p className="text-gray-500 text-sm mt-1">{exams.length} examinations</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Add Examination'}
        </Button>
      </div>

      {error && <Alert message={error} />}

      {showForm && (
        <Card className="mb-6">
          <h2 className="text-lg font-semibold mb-4">New Examination</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {formErr.general && <div className="col-span-2"><Alert message={formErr.general}/></div>}
            {[
              {name:'name',      label:'Examination Name', type:'text',   placeholder:'e.g. Mid-Term Exam'},
              {name:'subject',   label:'Subject',          type:'text',   placeholder:'e.g. Mathematics'},
              {name:'date',      label:'Date',             type:'date'},
              {name:'startTime', label:'Start Time',       type:'time'},
              {name:'duration',  label:'Duration',         type:'text',   placeholder:'e.g. 2 hours'},
            ].map(({name, label, type, placeholder}) => (
              <div key={name}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                <input type={type} value={form[name]} onChange={e => setForm({...form, [name]: e.target.value})} placeholder={placeholder}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${formErr[name] ? 'border-red-400':'border-gray-300'} focus:ring-2 focus:ring-indigo-500`} />
                {formErr[name] && <p className="text-red-500 text-xs mt-1">{formErr[name]}</p>}
              </div>
            ))}
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
              <textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows="2"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500" placeholder="Optional notes" />
            </div>
            <div className="col-span-2 flex gap-3">
              <Button type="submit" loading={saving}>Save Examination</Button>
              <Button type="button" variant="secondary" onClick={() => { setShowForm(false); setForm(EMPTY); setFormErr({}) }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {exams.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No examinations yet. Create one above.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map(exam => (
            <Card key={exam._id}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-gray-800">{exam.name}</p>
                  <p className="text-xs text-indigo-600 mt-0.5">{exam.subject}</p>
                </div>
                <Button variant="ghost" className="text-red-500 text-xs" loading={deleteId === exam._id} onClick={() => handleDelete(exam._id)}>Delete</Button>
              </div>
              <div className="mt-3 text-sm text-gray-600 space-y-1">
                <p><span className="font-medium">Date:</span> {new Date(exam.date).toLocaleDateString()}</p>
                <p><span className="font-medium">Time:</span> {exam.startTime}</p>
                <p><span className="font-medium">Duration:</span> {exam.duration}</p>
                <p><span className="font-medium">Students:</span> {exam.studentCount || 0}</p>
                <p><span className="font-medium">Rooms:</span> {exam.roomCount || 0}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default ExaminationsPage
