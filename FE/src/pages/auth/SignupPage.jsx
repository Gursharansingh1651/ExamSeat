/**
 * SignupPage — Registration with client-side validation
 *
 * Covers: Authentication UI (Lecture 57)
 * Conditional Rendering — teacher code field shown only when role = teacher
 */

import {useState} from 'react'
import {Link, useNavigate} from 'react-router-dom'
import {useAuth} from '../../context/AuthContext'
import Button from '../../components/Button'
import Alert from '../../components/Alert'

const SignupPage = () => {
  const {signup} = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    name: '', identifier: '', password: '', confirmPassword: '',
    role: 'student', teacherCode: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    setForm({...form, [e.target.name]: e.target.value})
    setErrors({...errors, [e.target.name]: ''})
    setServerError('')
  }

  /* Client-side validation */
  const validate = () => {
    const errs = {}
    if (!form.name.trim())             errs.name            = 'Full name is required.'
    if (!form.identifier.trim())       errs.identifier      = 'Student ID or email is required.'
    if (!form.password)                errs.password        = 'Password is required.'
    if (form.password.length < 6)      errs.password        = 'Password must be at least 6 characters.'
    if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match.'
    if (!form.role)                    errs.role            = 'Please select a role.'
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    setLoading(true)
    setServerError('')
    try {
      await signup(form)
      setSuccess('Account created! Redirecting to login…')
      setTimeout(() => navigate('/login'), 1500)
    } catch (err) {
      setServerError(err.response?.data?.message || 'Signup failed.')
    } finally {
      setLoading(false)
    }
  }

  const Field = ({name, label, type = 'text', placeholder}) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <input
        type={type}
        name={name}
        value={form[name]}
        onChange={handleChange}
        placeholder={placeholder}
        className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition ${errors[name] ? 'border-red-400' : 'border-gray-300'}`}
      />
      {errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]}</p>}
    </div>
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            <span className="text-indigo-600">Exam</span>Seat
          </h1>
          <p className="text-gray-600">Create your account</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Alert type="error"   message={serverError} />
            <Alert type="success" message={success}     />

            <Field name="name"        label="Full Name"            placeholder="Your full name" />
            <Field name="identifier"  label="Student ID or Email"  placeholder="e.g. ST001 or email@example.com" />
            <Field name="password"    label="Password"             type="password" placeholder="Min 6 characters" />
            <Field name="confirmPassword" label="Confirm Password" type="password" placeholder="Repeat password" />

            {/* Role selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Account Type</label>
              <select
                name="role"
                value={form.role}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
              {errors.role && <p className="text-red-500 text-xs mt-1">{errors.role}</p>}
            </div>

            {/* Conditional rendering — only show if teacher selected (Lecture 49) */}
            {form.role === 'teacher' && (
              <Field name="teacherCode" label="Teacher Registration Code" placeholder="Enter your code" />
            )}

            <Button type="submit" variant="primary" className="w-full mt-2" loading={loading}>
              Create Account
            </Button>
          </form>

          <p className="text-center text-sm text-gray-600 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-indigo-600 hover:text-indigo-700 font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default SignupPage
