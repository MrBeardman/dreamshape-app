import Skeleton from './ui/Skeleton'
import BottomNav from './BottomNav'

const ROWS = ['62%', '48%', '55%', '40%', '52%']

/**
 * Home's shape while a new device waits for its first sync: same classes and
 * spacing as DashboardView, so when the data lands the real content
 * crossfades in on top of the same layout instead of popping or pushing.
 */
export default function HomeSkeleton() {
  return (
    <>
      <div className="dashboard-view boot-skel" aria-busy="true" aria-label="Loading your day">
        <header className="dashboard-header">
          <Skeleton w={150} h={12} style={{ marginBottom: 8 }} />
          <Skeleton w={230} h={26} />
        </header>
        <div className="home-grid">
          <div className="home-col home-col--main">
            <section className="today-panel">
              <div className="today-head"><Skeleton w={44} h={12} /></div>
              <Skeleton w="86%" h={20} style={{ marginTop: 6 }} />
              <Skeleton w="58%" h={20} style={{ marginTop: 8 }} />
              <ul className="today-habits">
                {ROWS.map((w, i) => (
                  <li key={i} className="today-habit">
                    <div className="today-habit-hit">
                      <Skeleton w={22} h={22} r={6} />
                      <Skeleton w={w} h={13} />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="today-actions">
                <Skeleton w={132} h={40} r={10} />
                <Skeleton w={92} h={36} r={10} />
              </div>
            </section>
            <section className="home-section">
              <div className="home-section-head"><Skeleton w={84} h={14} /></div>
              <div className="boot-skel-rows">
                {[0, 1, 2].map(i => <Skeleton key={i} h={52} r={12} />)}
              </div>
            </section>
          </div>
          <div className="home-col home-col--side">
            <section className="home-section">
              <div className="home-section-head"><Skeleton w={70} h={14} /></div>
              <Skeleton h={72} r={14} />
            </section>
          </div>
        </div>
      </div>
      <BottomNav currentView="dashboard" onNavigate={() => {}} />
    </>
  )
}
