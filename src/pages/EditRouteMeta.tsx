import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useRoutes } from '../context/routesContextBase'
import { defaultDepot } from '../lib/demoData'
import { formatRouteDate } from '../lib/format'
import { newRouteId } from '../lib/id'
import type { RouteRecord } from '../types/route'

type DateChoice = 'today' | 'tomorrow' | 'custom'

function iso(d: Date) {
  return d.toISOString().slice(0, 10)
}

function tomorrowFrom(now: Date) {
  const t = new Date(now)
  t.setDate(t.getDate() + 1)
  return t
}

function initialDateChoice(
  routeDate: string,
  todayStr: string,
  tomorrowStr: string
): DateChoice {
  if (routeDate === todayStr) return 'today'
  if (routeDate === tomorrowStr) return 'tomorrow'
  return 'custom'
}

type Props = {
  routeId: string
}

export function EditRouteMeta({ routeId }: Props) {
  const isNew = routeId === 'new'
  const navigate = useNavigate()
  const { routes, save } = useRoutes()

  const now = useMemo(() => new Date(), [])
  const todayIso = useMemo(() => iso(now), [now])
  const tomorrowIso = useMemo(() => iso(tomorrowFrom(now)), [now])

  const existing = useMemo(
    () => (isNew ? undefined : routes.find((r) => r.id === routeId)),
    [isNew, routeId, routes]
  )

  const [name, setName] = useState(() => existing?.name ?? '')
  const [dateChoice, setDateChoice] = useState<DateChoice>(() =>
    existing
      ? initialDateChoice(existing.date, todayIso, tomorrowIso)
      : 'tomorrow'
  )
  const [customDate, setCustomDate] = useState(() =>
    existing && initialDateChoice(existing.date, todayIso, tomorrowIso) === 'custom'
      ? existing.date
      : todayIso
  )

  if (!isNew && !existing) {
    return (
      <div className="app-shell padded">
        <p>Route not found.</p>
        <Link to="/">Back</Link>
      </div>
    )
  }

  const resolvedDate =
    dateChoice === 'today'
      ? todayIso
      : dateChoice === 'tomorrow'
        ? tomorrowIso
        : customDate

  const canSave =
    resolvedDate.length > 0 &&
    (dateChoice !== 'custom' || /^\d{4}-\d{2}-\d{2}$/.test(customDate))

  function handleSave() {
    if (!canSave) return
    if (isNew) {
      const rec: RouteRecord = {
        id: newRouteId(),
        name: name.trim(),
        date: resolvedDate,
        depot: defaultDepot,
        startMinutes: 8 * 60,
        stops: [],
        optimizedOrder: [],
        createdAt: new Date().toISOString(),
      }
      save(rec)
      navigate(`/route/${rec.id}`)
    } else if (existing) {
      save({
        ...existing,
        name: name.trim(),
        date: resolvedDate,
      })
      navigate(`/route/${existing.id}`)
    }
  }

  return (
    <div className="app-shell edit-route">
      <header className="edit-header">
        <Link
          to={isNew ? '/' : `/route/${routeId}`}
          className="close-btn"
          aria-label="Close"
        >
          ×
        </Link>
        <h1>{isNew ? 'New route' : 'Edit route'}</h1>
      </header>

      <div className="form-block">
        <label className="field-label" htmlFor="route-name">
          Route name (optional)
        </label>
        <input
          id="route-name"
          className="text-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Wednesday round"
        />
      </div>

      <div className="form-block">
        <span className="field-label">Select date</span>
        <div className="date-options">
          <button
            type="button"
            className={`date-option ${dateChoice === 'today' ? 'selected' : ''}`}
            onClick={() => setDateChoice('today')}
          >
            <span className="cal">📅</span>
            <span className="grow">
              <span className="date-line">Today</span>
              <span className="muted small">{formatRouteDate(todayIso)}</span>
            </span>
            <span className="radio" aria-hidden />
          </button>
          <button
            type="button"
            className={`date-option ${dateChoice === 'tomorrow' ? 'selected' : ''}`}
            onClick={() => setDateChoice('tomorrow')}
          >
            <span className="cal">📅</span>
            <span className="grow">
              <span className="date-line">Tomorrow</span>
              <span className="muted small">{formatRouteDate(tomorrowIso)}</span>
            </span>
            <span className="radio" aria-hidden />
          </button>
          <label className={`date-option pick ${dateChoice === 'custom' ? 'selected' : ''}`}>
            <span className="cal">📅</span>
            <span className="grow">
              <span className="date-line">Pick a date</span>
              <input
                type="date"
                className="date-native"
                value={customDate}
                onChange={(e) => {
                  setDateChoice('custom')
                  setCustomDate(e.target.value)
                }}
              />
            </span>
            <span className="chev">›</span>
          </label>
        </div>
      </div>

      <div className="edit-footer">
        <button
          type="button"
          className="btn-primary full"
          onClick={handleSave}
          disabled={!canSave}
        >
          Save changes
        </button>
      </div>
    </div>
  )
}
