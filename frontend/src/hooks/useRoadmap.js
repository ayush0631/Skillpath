import { useState, useEffect } from 'react'
import api from '../utils/axios'

// Pass a roadmapId to load a specific goal's roadmap (multi-goal support).
// Omit it to fall back to the user's most recently created roadmap.
const useRoadmap = (roadmapId) => {
  const [roadmap, setRoadmap] = useState(null)
  const [progress, setProgress] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchRoadmap = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const roadmapUrl = roadmapId ? `/roadmaps/${roadmapId}` : '/roadmaps/me'
      const progressUrl = roadmapId ? `/progress/${roadmapId}` : '/progress/me'
      const [roadmapRes, progressRes] = await Promise.all([
        api.get(roadmapUrl),
        api.get(progressUrl),
      ])
      setRoadmap(roadmapRes.data.roadmap)
      setProgress(progressRes.data.progress)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load roadmap')
      setRoadmap(null)
      setProgress(null)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { fetchRoadmap() }, [roadmapId])

  const markStep = async (stepNumber, completed) => {
    try {
      const payload = { stepNumber, completed }
      if (roadmap?._id) payload.roadmapId = roadmap._id
      const { data } = await api.put('/progress/step', payload)
      setProgress(data.progress)
      return data.progress
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Failed to update step')
    }
  }

  const regenerate = async (goal, level, weeklyHours) => {
    const payload = { goal, level, weeklyHours }
    if (roadmap?._id) payload.roadmapId = roadmap._id
    const { data } = await api.post('/roadmaps/regenerate', payload)
    setRoadmap(data.roadmap)
    setProgress(data.progress || null)
    return data.roadmap
  }

  const getLesson = async (topic, description) => {
    const { data } = await api.post('/learning/lesson', { topic, description })
    return data.lesson
  }

  const getQuiz = async (topic, description) => {
    const { data } = await api.post('/learning/quiz', { topic, description })
    return data.quiz
  }

  return { roadmap, progress, isLoading, error, markStep, regenerate, getLesson, getQuiz, refetch: fetchRoadmap }
}

export default useRoadmap
