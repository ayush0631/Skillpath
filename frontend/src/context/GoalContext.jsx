import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../utils/axios'
import { useAuth } from './AuthContext'

const GoalContext = createContext()

const storageKey = (userId) => `skillpath_active_goal_${userId}`

export const GoalProvider = ({ children }) => {
  const { user } = useAuth()
  const [roadmaps, setRoadmaps] = useState([])
  const [activeRoadmapId, setActiveRoadmapId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  const fetchRoadmaps = useCallback(async () => {
    if (!user) {
      setRoadmaps([])
      setActiveRoadmapId(null)
      setIsLoading(false)
      return
    }
    try {
      setIsLoading(true)
      const { data } = await api.get('/roadmaps')
      const list = data.roadmaps || []
      setRoadmaps(list)

      // Restore the previously selected goal (per-user, from localStorage) if it
      // still exists; otherwise fall back to the most recently created goal.
      setActiveRoadmapId(prev => {
        const stored = prev || localStorage.getItem(storageKey(user._id))
        const validId = list.find(r => r._id === stored) ? stored : (list[0]?._id || null)
        if (validId) localStorage.setItem(storageKey(user._id), validId)
        return validId
      })
    } catch {
      setRoadmaps([])
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => { fetchRoadmaps() }, [fetchRoadmaps])

  const setActiveGoal = useCallback((roadmapId) => {
    setActiveRoadmapId(roadmapId)
    if (user && roadmapId) localStorage.setItem(storageKey(user._id), roadmapId)
  }, [user])

  const activeRoadmap = roadmaps.find(r => r._id === activeRoadmapId) || null

  return (
    <GoalContext.Provider value={{ roadmaps, activeRoadmapId, activeRoadmap, setActiveGoal, isLoading, refetch: fetchRoadmaps }}>
      {children}
    </GoalContext.Provider>
  )
}

export const useGoal = () => {
  const context = useContext(GoalContext)
  if (!context) throw new Error('useGoal must be used within GoalProvider')
  return context
}

export default GoalContext
