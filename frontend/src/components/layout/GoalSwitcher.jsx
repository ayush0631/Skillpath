import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiPlus, FiTarget, FiChevronDown, FiCheck, FiTrash2 } from 'react-icons/fi'
import { useGoal } from '../../context/GoalContext'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import toast from 'react-hot-toast'

const GoalSwitcher = () => {
  const { roadmaps, activeRoadmapId, activeRoadmap, setActiveGoal, deleteGoal, isLoading } = useGoal()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [goalToDelete, setGoalToDelete] = useState(null) // holds the roadmap object pending confirmation
  const [deleting, setDeleting] = useState(false)
  const wrapperRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (isLoading) return null

  const handleDeleteClick = (e, roadmap) => {
    e.stopPropagation() // don't also select the goal
    setGoalToDelete(roadmap)
  }

  const handleConfirmDelete = async () => {
    if (!goalToDelete) return
    setDeleting(true)
    try {
      await deleteGoal(goalToDelete._id)
      toast.success(`"${goalToDelete.goal}" was deleted`)
      setGoalToDelete(null)
      setOpen(false)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete goal')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="goal-switcher">
      <FiTarget className="goal-switcher__icon" />

      {roadmaps.length > 0 && (
        <div className="goal-dropdown" ref={wrapperRef}>
          <button type="button" className="goal-dropdown__trigger" onClick={() => setOpen(o => !o)}>
            <span className="goal-dropdown__trigger-text">{activeRoadmap?.goal || 'Select a goal'}</span>
            {activeRoadmap && <span className="goal-dropdown__level">{activeRoadmap.level}</span>}
            <FiChevronDown className={`goal-dropdown__chevron ${open ? 'goal-dropdown__chevron--open' : ''}`} />
          </button>

          {open && (
            <div className="goal-dropdown__menu">
              {roadmaps.map(r => (
                <div
                  key={r._id}
                  role="button"
                  tabIndex={0}
                  className={`goal-dropdown__item ${r._id === activeRoadmapId ? 'goal-dropdown__item--active' : ''}`}
                  onClick={() => { setActiveGoal(r._id); setOpen(false) }}
                >
                  <span className="goal-dropdown__item-text">
                    <span className="goal-dropdown__item-goal">{r.goal}</span>
                    <span className="goal-dropdown__item-level">{r.level}</span>
                  </span>
                  <span className="goal-dropdown__item-actions">
                    {r._id === activeRoadmapId && <FiCheck className="goal-dropdown__item-check" />}
                    <button
                      type="button"
                      className="goal-dropdown__delete"
                      title="Delete this goal"
                      onClick={(e) => handleDeleteClick(e, r)}
                    >
                      <FiTrash2 />
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {roadmaps.length === 0 && (
        <span className="goal-switcher__empty-text">No goals yet</span>
      )}

      <button
        onClick={() => navigate('/onboarding')}
        className="btn btn--ghost btn--sm"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      >
        <FiPlus /> Add New Goal
      </button>

      <Modal isOpen={!!goalToDelete} onClose={() => setGoalToDelete(null)} title="Delete this goal?" maxWidth={420}>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', lineHeight: 1.6, marginBottom: 'var(--space-6)' }}>
          This will permanently delete <strong style={{ color: 'var(--color-text)' }}>"{goalToDelete?.goal}"</strong>, along
          with its entire roadmap and progress. This can't be undone.
        </p>
        <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={() => setGoalToDelete(null)} disabled={deleting}>No, keep it</Button>
          <Button variant="danger" onClick={handleConfirmDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Yes, delete'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}

export default GoalSwitcher