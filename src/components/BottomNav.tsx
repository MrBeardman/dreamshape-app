import { motion } from 'motion/react'
import { spring } from '../lib/motion'

type View = 'dashboard' | 'exercises' | 'start' | 'nutrition' | 'history' | 'profile'

interface BottomNavProps {
  currentView: View
  onNavigate: (view: View) => void
}


// Tens of taps a day: spring.nav is quick with only a hint of give.
const pillTransition = spring.nav

function NavPill() {
  return <motion.div className="nav-pill" layoutId="nav-pill" transition={pillTransition} />
}

export default function BottomNav({ currentView, onNavigate }: BottomNavProps) {
  return (
    <nav className="bottom-nav">
      <button
        className={`nav-item ${currentView === 'dashboard' ? 'active' : ''}`}
        onClick={() => onNavigate('dashboard')}
      >
        {currentView === 'dashboard' && <NavPill />}
        <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
        </svg>
        <span className="nav-label">Home</span>
      </button>

      <button
        className={`nav-item ${currentView === 'exercises' ? 'active' : ''}`}
        onClick={() => onNavigate('exercises')}
      >
        {currentView === 'exercises' && <NavPill />}
        <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 6.5h11"/>
          <path d="M6.5 17.5h11"/>
          <path d="M3 3v5"/>
          <path d="M21 3v5"/>
          <path d="M3 16v5"/>
          <path d="M21 16v5"/>
          <line x1="3" y1="8" x2="21" y2="8"/>
          <line x1="3" y1="16" x2="21" y2="16"/>
        </svg>
        <span className="nav-label">Exercises</span>
      </button>

      <button
        className={`nav-item nav-item-start ${currentView === 'start' ? 'active' : ''}`}
        onClick={() => onNavigate('start')}
      >
        <span className="nav-start-disc">
          <svg className="nav-icon" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="7 4.5 19 12 7 19.5 7 4.5"/>
          </svg>
        </span>
        <span className="nav-label">Start</span>
      </button>

      <button
        className={`nav-item ${currentView === 'nutrition' ? 'active' : ''}`}
        onClick={() => onNavigate('nutrition')}
      >
        {currentView === 'nutrition' && <NavPill />}
        <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 7c-1.5-2-4-2.5-5.5-1C4.5 8 5 12 7 15.5c1.3 2.3 2.8 4.5 5 4.5s3.7-2.2 5-4.5C19 12 19.5 8 17.5 6c-1.5-1.5-4-1-5.5 1z"/>
          <path d="M12 7c0-2 1-3.5 3-4"/>
        </svg>
        <span className="nav-label">Food</span>
      </button>

      <button
        className={`nav-item ${currentView === 'history' ? 'active' : ''}`}
        onClick={() => onNavigate('history')}
      >
        {currentView === 'history' && <NavPill />}
        <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        <span className="nav-label">History</span>
      </button>

      <button
        className={`nav-item ${currentView === 'profile' ? 'active' : ''}`}
        onClick={() => onNavigate('profile')}
      >
        {currentView === 'profile' && <NavPill />}
        <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
        <span className="nav-label">Profile</span>
      </button>
    </nav>
  )
}
