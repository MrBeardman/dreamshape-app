import { motion } from 'motion/react'
import type { UserProfile } from '../types'
import { spring } from '../lib/motion'
import Wordmark from './ui/Wordmark'
import Medallion from './ui/Medallion'
import { getRankForXp } from '../lib/xp'

type View = 'dashboard' | 'exercises' | 'start' | 'nutrition' | 'history' | 'profile'

interface SidebarNavProps {
  currentView: View
  onNavigate: (view: View) => void
  userName: string
  userProfile?: UserProfile
}

/** Active fill + gold edge: one shared element that glides between items (layoutId + spring). */
function SidebarPill() {
  return (
    <motion.span className="sidebar-pill" layoutId="sidebar-pill" transition={spring.nav} aria-hidden>
      <span className="sidebar-pill-edge" />
    </motion.span>
  )
}

export default function SidebarNav({ currentView, onNavigate, userName, userProfile }: SidebarNavProps) {
  // Rank is a ratchet stored on the profile (peakXp); good enough for the footer.
  const { rank } = getRankForXp(userProfile?.peakXp ?? 0)
  return (
    <nav className="sidebar-nav">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <Wordmark />
        </div>
      </div>

      <div className="sidebar-nav-items">
        <button className={`sidebar-nav-item ${currentView === 'dashboard' ? 'active' : ''}`} onClick={() => onNavigate('dashboard')}>
          {currentView === 'dashboard' && <SidebarPill />}
          <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          </svg>
          <span>Home</span>
        </button>

        <button className={`sidebar-nav-item ${currentView === 'exercises' ? 'active' : ''}`} onClick={() => onNavigate('exercises')}>
          {currentView === 'exercises' && <SidebarPill />}
          <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6.5 6.5h11"/>
            <path d="M6.5 17.5h11"/>
            <path d="M3 3v5"/>
            <path d="M21 3v5"/>
            <path d="M3 16v5"/>
            <path d="M21 16v5"/>
            <line x1="3" y1="8" x2="21" y2="8"/>
            <line x1="3" y1="16" x2="21" y2="16"/>
          </svg>
          <span>Exercises</span>
        </button>

        <button className={`sidebar-nav-item ${currentView === 'start' ? 'active' : ''}`} onClick={() => onNavigate('start')}>
          {currentView === 'start' && <SidebarPill />}
          <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
            <polyline points="17 21 17 13 7 13 7 21"/>
            <polyline points="7 3 7 8 15 8"/>
          </svg>
          <span>Templates</span>
        </button>

        <button className={`sidebar-nav-item ${currentView === 'nutrition' ? 'active' : ''}`} onClick={() => onNavigate('nutrition')}>
          {currentView === 'nutrition' && <SidebarPill />}
          <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 7c-1.5-2-4-2.5-5.5-1C4.5 8 5 12 7 15.5c1.3 2.3 2.8 4.5 5 4.5s3.7-2.2 5-4.5C19 12 19.5 8 17.5 6c-1.5-1.5-4-1-5.5 1z"/>
            <path d="M12 7c0-2 1-3.5 3-4"/>
          </svg>
          <span>Nutrition</span>
        </button>

        <button className={`sidebar-nav-item ${currentView === 'history' ? 'active' : ''}`} onClick={() => onNavigate('history')}>
          {currentView === 'history' && <SidebarPill />}
          <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          <span>History</span>
        </button>

        <button className={`sidebar-nav-item ${currentView === 'profile' ? 'active' : ''}`} onClick={() => onNavigate('profile')}>
          {currentView === 'profile' && <SidebarPill />}
          <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
          <span>Profile</span>
        </button>
      </div>

      <div className="sidebar-footer">
        <button className="sidebar-user" onClick={() => onNavigate('profile')}>
          <Medallion mark={rank.mark} medal={rank.medal} size={32} title={`${rank.name} rank`} />
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{userName}</div>
            <div className="sidebar-user-role">{rank.name} rank</div>
          </div>
        </button>
      </div>
    </nav>
  )
}
