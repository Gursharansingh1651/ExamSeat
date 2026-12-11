/**
 * useFetch — custom hook for API data fetching
 *
 * Covers: useEffect(), Side Effects, API Calls, Dependency Array (Lecture 50-51)
 *         Loading & Error States (Lecture 55)
 */

import {useEffect, useState} from 'react'
import api from '../services/api'

const useFetch = (url) => {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  const refetch = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(url)
      setData(res.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (url) refetch()
  }, [url])   // dependency array — re-runs only when url changes

  return {data, loading, error, refetch}
}

export default useFetch
