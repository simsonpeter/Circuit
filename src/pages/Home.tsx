import { Link } from 'react-router-dom'
import { useRoutes } from '../context/routesContextBase'
import { formatRouteDate, isSameCalendarDay } from '../lib/format'

function groupRoutes(routes: ReturnType<typeof useRoutes>['routes']) {
  const now = new Date()
  const today = routes.filter((r) => isSameCalendarDay(r.date, now))
  const upcoming = routes.filter((r) => {
    const d = new Date(r.date + 'T12:00:00')
    return d > now && !isSameCalendarDay(r.date, now)
  })
  const past = routes.filter((r) => {
    const d = new Date(r.date + 'T12:00:00')
    return d < now && !isSameCalendarDay(r.date, now)
  })
  upcoming.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  )
  past.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  )
  return { upcoming, today, past }
}

export function Home() {
  const { routes } = useRoutes()
  const { upcoming, today, past } = groupRoutes(routes)

  return (
    <div className="app-shell">
      <header className="home-header">
        <div className="profile-row">
          <div className="avatar">S</div>
          <div>
            <div className="profile-name">Driver</div>
            <div className="profile-email">routes@local.app</div>
          </div>
          <div className="header-actions">
            <button type="button" className="icon-btn" aria-label="Help">
              ?
            </button>
            <button type="button" className="icon-btn" aria-label="Settings">
              ⚙
            </button>
          </div>
        </div>
        <div className="plan-card">
          <div>
            <strong>Standard plan</strong>
            <div className="muted small">Demo — routing runs in your browser</div>
          </div>
          <span className="chev">▾</span>
        </div>
      </header>

      <main className="home-main">
        {upcoming.length > 0 && (
          <section>
            <h2 className="section-title">Upcoming routes</h2>
            <ul className="route-list">
              {upcoming.map((r) => (
                <li key={r.id}>
                  <Link to={`/route/${r.id}`} className="route-row highlight">
                    <span>
                      {formatRouteDate(r.date)} {r.name ? `· ${r.name}` : ''}
                    </span>
                    <span className="menu-dots">⋮</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {today.length > 0 && (
          <section>
            <h2 className="section-title">Today</h2>
            <ul className="route-list">
              {today.map((r) => (
                <li key={r.id}>
                  <Link to={`/route/${r.id}`} className="route-row">
                    <span>
                      {formatRouteDate(r.date)} {r.name ? `· ${r.name}` : ''}
                    </span>
                    <span className="menu-dots">⋮</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {past.length > 0 && (
          <section>
            <h2 className="section-title">Earlier</h2>
            <ul className="route-list">
              {past.map((r) => (
                <li key={r.id}>
                  <Link to={`/route/${r.id}`} className="route-row muted-row">
                    <span>
                      {formatRouteDate(r.date)} {r.name ? `· ${r.name}` : ''}
                    </span>
                    <span className="menu-dots">⋮</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {routes.length === 0 && (
          <p className="empty-hint">No routes yet. Create one to plan pickups and deliveries.</p>
        )}
      </main>

      <Link to="/route/new" className="btn-primary btn-fab">
        + Create route
      </Link>
    </div>
  )
}
