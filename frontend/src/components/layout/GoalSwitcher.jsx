import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiPlus, FiTarget, FiChevronDown, FiCheck } from 'react-icons/fi'
import { useGoal } from '../../context/GoalContext'

const GoalSwitcher = () => {
  const { roadmaps, activeRoadmapId, activeRoadmap, setActiveGoal, isLoading } = useGoal()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (isLoading || roadmaps.length === 0) return null

  return (
    <div className="goal-switcher">
      <FiTarget className="goal-switcher__icon" />

      <div className="goal-dropdown" ref={wrapperRef}>
        <button type="button" className="goal-dropdown__trigger" onClick={() => setOpen(o => !o)}>
          <span className="goal-dropdown__trigger-text">{activeRoadmap?.goal || 'Select a goal'}</span>
          {activeRoadmap && <span className="goal-dropdown__level">{activeRoadmap.level}</span>}
          <FiChevronDown className={`goal-dropdown__chevron ${open ? 'goal-dropdown__chevron--open' : ''}`} />
        </button>

        {open && (
          <div className="goal-dropdown__menu">
            {roadmaps.map(r => (
              <button
                key={r._id}
                type="button"
                className={`goal-dropdown__item ${r._id === activeRoadmapId ? 'goal-dropdown__item--active' : ''}`}
                onClick={() => { setActiveGoal(r._id); setOpen(false) }}
              >
                <span className="goal-dropdown__item-text">
                  <span className="goal-dropdown__item-goal">{r.goal}</span>
                  <span className="goal-dropdown__item-level">{r.level}</span>
                </span>
                {r._id === activeRoadmapId && <FiCheck className="goal-dropdown__item-check" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        onClick={() => navigate('/onboarding')}
        className="btn btn--ghost btn--sm"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      >
        <FiPlus /> Add New Goal
      </button>
    </div>
  )
}

export default GoalSwitcher
