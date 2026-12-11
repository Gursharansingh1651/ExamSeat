/**
 * App.jsx — Root routing configuration
 *
 * Covers:
 *  - React Router, BrowserRouter, Routes, Navigation (Lecture 52)
 *  - Route Parameters, Nested Routes, Layout Components (Lecture 53)
 *  - Protected Routes, Authentication Flow (Lecture 60)
 */

import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom'
import {AuthProvider} from './context/AuthContext'
import ProtectedRoute from './layouts/ProtectedRoute'
import TeacherLayout from './layouts/TeacherLayout'
import StudentLayout from './layouts/StudentLayout'

/* Auth pages */
import LoginPage  from './pages/auth/LoginPage'
import SignupPage from './pages/auth/SignupPage'

/* Teacher pages */
import DashboardPage    from './pages/teacher/DashboardPage'
import ExaminationsPage from './pages/teacher/ExaminationsPage'
import StudentsPage     from './pages/teacher/StudentsPage'
import RoomsPage        from './pages/teacher/RoomsPage'
import SeatingPage      from './pages/teacher/SeatingPage'

/* Student pages */
import StudentHomePage from './pages/student/StudentHomePage'
import FindSeatPage    from './pages/student/FindSeatPage'

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login"  element={<LoginPage  />} />
        <Route path="/signup" element={<SignupPage />} />

        {/* Teacher nested routes — layout wraps all children */}
        <Route
          path="/teacher"
          element={
            <ProtectedRoute requireRole="teacher">
              <TeacherLayout />
            </ProtectedRoute>
          }
        >
          <Route index          element={<DashboardPage    />} />
          <Route path="exams"   element={<ExaminationsPage />} />
          <Route path="students" element={<StudentsPage   />} />
          <Route path="rooms"   element={<RoomsPage        />} />
          <Route path="seating" element={<SeatingPage      />} />
        </Route>

        {/* Student nested routes */}
        <Route
          path="/student"
          element={
            <ProtectedRoute requireRole="student">
              <StudentLayout />
            </ProtectedRoute>
          }
        >
          <Route index       element={<StudentHomePage />} />
          <Route path="find" element={<FindSeatPage    />} />
        </Route>

        {/* Root redirect */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* 404 */}
        <Route path="*" element={
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <h1 className="text-4xl font-bold text-gray-300 mb-2">404</h1>
              <p className="text-gray-500">Page not found</p>
            </div>
          </div>
        } />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
)

export default App
