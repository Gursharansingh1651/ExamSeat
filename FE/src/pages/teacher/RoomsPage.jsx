/**
 * RoomsPage — CRUD for rooms
 *
 * Covers: Lists & Keys, Conditional Rendering (Lecture 49)
 *         Axios + Loading/Error States (Lecture 55)
 */

import {useState} from 'react'
import api from '../../services/api'
import useFetch from '../../hooks/useFetch'
import Spinner from '../../components/Spinner'
import Button from '../../components/Button'
import Card from '../../components/Card'
import Alert from '../../components/Alert'

const EMPTY = {name: '', type: 'standard', rows: '', columns: '', benchesPerRow: '', studentsPerBench: 2}

const RoomsPage = () => {
  const {data, loading, error, refetch} = useFetch('/rooms')
  const [form, setForm]     = useState(EMPTY)
  const [formErr, setFormErr] = useState({})
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [deleteId, setDeleteId] = useState(null)

  const rooms = data?.rooms || []

  const capacity = form.type === 'standard'
    ? (Number(form.rows) || 0) * (Number(form.columns) || 0)
    : (Number(form.rows) || 0) * (Number(form.benchesPerRow) || 0) * 2

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Room name is required.'
    if (!form.type)        e.type = 'Type is required.'
    if (form.type === 'standard') {
      if (!(Number(form.rows) > 0))    e.rows    = 'Enter rows.'
      if (!(Number(form.columns) > 0)) e.columns = 'Enter columns.'
    } else {
      if (!(Number(form.rows) > 0))           e.rows         = 'Enter rows.'
      if (!(Number(form.benchesPerRow) > 0))  e.benchesPerRow = 'Enter benches.'
    }
    return e
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setFormErr(errs); return }
    setSaving(true)
    try {
      await api.post('/rooms', {...form, rows: Number(form.rows), columns: Number(form.columns), benchesPerRow: Number(form.benchesPerRow)})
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
    try { await api.delete(`/rooms/${id}`); refetch() }
    catch { alert('Could not delete room.') }
    finally { setDeleteId(null) }
  }

  if (loading) return <Spinner />

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Rooms</h1>
          <p className="text-gray-500 text-sm mt-1">{rooms.length} rooms</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Add Room'}
        </Button>
      </div>

      {error && <Alert message={error} />}

      {/* Add Room Form */}
      {showForm && (
        <Card className="mb-6">
          <h2 className="text-lg font-semibold mb-4">New Room</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {formErr.general && <div className="col-span-2"><Alert message={formErr.general}/></div>}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Room Name</label>
              <input value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                className={`w-full px-3 py-2 border rounded-lg text-sm ${formErr.name ? 'border-red-400' : 'border-gray-300'} focus:ring-2 focus:ring-indigo-500`}
                placeholder="e.g. Hall A" />
              {formErr.name && <p className="text-red-500 text-xs mt-1">{formErr.name}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Room Type</label>
              <select value={form.type} onChange={e => setForm({...form, type: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500">
                <option value="standard">Standard Classroom</option>
                <option value="bench">Bench Classroom</option>
              </select>
            </div>

            {/* Conditional fields — standard vs bench */}
            {form.type === 'standard' ? (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rows</label>
                  <input type="number" min="1" value={form.rows} onChange={e => setForm({...form, rows: e.target.value})}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${formErr.rows ? 'border-red-400':'border-gray-300'} focus:ring-2 focus:ring-indigo-500`} />
                  {formErr.rows && <p className="text-red-500 text-xs mt-1">{formErr.rows}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Columns</label>
                  <input type="number" min="1" value={form.columns} onChange={e => setForm({...form, columns: e.target.value})}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${formErr.columns ? 'border-red-400':'border-gray-300'} focus:ring-2 focus:ring-indigo-500`} />
                  {formErr.columns && <p className="text-red-500 text-xs mt-1">{formErr.columns}</p>}
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rows</label>
                  <input type="number" min="1" value={form.rows} onChange={e => setForm({...form, rows: e.target.value})}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${formErr.rows ? 'border-red-400':'border-gray-300'} focus:ring-2 focus:ring-indigo-500`} />
                  {formErr.rows && <p className="text-red-500 text-xs mt-1">{formErr.rows}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Benches Per Row</label>
                  <input type="number" min="1" value={form.benchesPerRow} onChange={e => setForm({...form, benchesPerRow: e.target.value})}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${formErr.benchesPerRow ? 'border-red-400':'border-gray-300'} focus:ring-2 focus:ring-indigo-500`} />
                  {formErr.benchesPerRow && <p className="text-red-500 text-xs mt-1">{formErr.benchesPerRow}</p>}
                </div>
              </>
            )}

            {capacity > 0 && (
              <div className="col-span-2 bg-indigo-50 rounded-lg px-4 py-2 text-sm text-indigo-700">
                Capacity: <strong>{capacity} seats</strong>
              </div>
            )}

            <div className="col-span-2 flex gap-3">
              <Button type="submit" loading={saving}>Save Room</Button>
              <Button type="button" variant="secondary" onClick={() => { setShowForm(false); setForm(EMPTY); setFormErr({}) }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {rooms.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No rooms yet. Add one above.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map(room => (
            <Card key={room._id}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-gray-800">{room.name}</p>
                  <span className="inline-block text-xs bg-indigo-100 text-indigo-700 rounded px-2 py-0.5 mt-1">
                    {room.type === 'standard' ? 'Standard' : 'Bench'}
                  </span>
                </div>
                <Button variant="ghost" className="text-red-500 text-xs" loading={deleteId === room._id} onClick={() => handleDelete(room._id)}>
                  Delete
                </Button>
              </div>
              <div className="mt-3 text-sm text-gray-600 space-y-1">
                <p><span className="font-medium">Capacity:</span> {room.capacity} seats</p>
                {room.type === 'standard'
                  ? <p>{room.rows} rows × {room.columns} columns</p>
                  : <p>{room.rows} rows × {room.benchesPerRow} benches</p>
                }
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default RoomsPage
