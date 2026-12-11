/**
 * AuthContext — Global State Management for authentication
 *
 * Covers: Context API, useContext(), Global State Management (Lecture 54)
 *
 * Provides:
 *  - user (decoded from JWT)
 *  - loading state
 *  - login/logout/signup functions
 */

import {createContext, useContext, useEffect, useState} from 'react'
import api from '../services/api'

const AuthContext = createContext()

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}

export const AuthProvider = ({children}) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('examSeatToken')
      if (!token) {
        setLoading(false)
        return
      }

      try {
        const {data} = await api.get('/auth/me')
        setUser(data.account)
      } catch (error) {
        console.error('Auth check failed:', error)
        localStorage.removeItem('examSeatToken')
        localStorage.removeItem('examSeatSession')
      } finally {
        setLoading(false)
      }
    }

    checkAuth()
  }, [])

  const login = async (identifier, password) => {
    const {data} = await api.post('/auth/login', {identifier, password})
    localStorage.setItem('examSeatToken', data.token)
    localStorage.setItem('examSeatSession', JSON.stringify(data.account))
    setUser(data.account)
    return data.account
  }

  const signup = async (formData) => {
    const {data} = await api.post('/auth/signup', formData)
    return data
  }

  const logout = () => {
    localStorage.removeItem('examSeatToken')
    localStorage.removeItem('examSeatSession')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{user, loading, login, signup, logout}}>
      {children}
    </AuthContext.Provider>
  )
}
