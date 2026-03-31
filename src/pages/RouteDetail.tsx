import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { RouteMap } from '../components/RouteMap'
import { useRoutes } from '../context/routesContextBase'
import {
  formatDurationMinutes,
  formatMinutesClock,
  formatRouteDate,
} from '../lib/format'
import { newStopId } from '../lib/id'
import {
  buildOptimizedOrder,
  computeSchedule,
} from '../lib/optimizeRoute'
import type { Stop, StopKind } from '../types/route'

function displayOrder(route: {
  stops: Stop[]
  optimizedOrder: string[]
}): string[] {
  if (route.optimizedOrder.length === route.stops.length && route.stops.length > 0) {
    return route.optimizedOrder
  }
  return route.stops.map((s) => s.id)
}

export function RouteDetail() {
  const { id } = useParams<{ id: string }>()
  const { routes, save } = useRoutes()
  const route = routes.find((r) => r.id === id)

  const [newLabel, setNewLabel] = useState('')
  const [newLat, setNewLat] = useState('50.85')
  const [newLng, setNewLng] = useState('4.35')
  const [newKind, setNewKind] = useState<StopKind>('pickup')
  const [newService, setNewService] = useState('10')

  const orderIds = useMemo(
    () => (route ? displayOrder(route) : []),
    [route]
  )

  const schedule = useMemo(() => {
    if (!route || !route.depot || route.stops.length === 0) return null
    if (route.optimizedOrder.length !== route.stops.length) return null
    return computeSchedule(
      route.stops,
      route.optimizedOrder,
      route.depot,
      route.startMinutes
    )
  }, [route])

  if (!route) {
    return (
      <div className="app-shell padded">
        <p>Route not found.</p>
        <Link to="/">Home</Link>
      </div>
    )
  }

  const r = route
  const stopsById = new Map(r.stops.map((s) => [s.id, s]))
  const orderedStops = orderIds
    .map((sid) => stopsById.get(sid))
    .filter(Boolean) as Stop[]

  const arrivalById = new Map(
    schedule?.perStop.map((p) => [p.stopId, p.arrivalMinutes]) ?? []
  )

  function refine() {
    if (!r.depot || r.stops.length === 0) return
    const nextOrder = buildOptimizedOrder(r.stops, r.depot)
    save({ ...r, optimizedOrder: nextOrder })
  }

  function addStop() {
    const lat = parseFloat(newLat)
    const lng = parseFloat(newLng)
    const sm = parseInt(newService, 10)
    if (!newLabel.trim() || Number.isNaN(lat) || Number.isNaN(lng)) return
    const stop: Stop = {
      id: newStopId(),
      label: newLabel.trim(),
      address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      lat,
      lng,
      kind: newKind,
      serviceMinutes: Number.isNaN(sm) ? 10 : Math.max(1, sm),
    }
    save({
      ...r,
      stops: [...r.stops, stop],
      optimizedOrder: [],
    })
    setNewLabel('')
  }

  const finishClock =
    schedule != null ? formatMinutesClock(schedule.finishMinutes) : '—'
  const stopCount = r.stops.length
  const totalKm =
    schedule != null ? schedule.totalDistanceKm.toFixed(1) : '—'

  return (
    <div className="route-detail">
      <div className="map-section">
        <RouteMap
          depot={r.depot}
          stops={r.stops}
          orderedStopIds={orderIds}
          className="route-map-wrap tall"
        />
        <Link to="/" className="map-back">
          ☰
        </Link>
      </div>

      <div className="detail-sheet">
        <div className="sheet-header">
          <div>
            <h1>{r.name || formatRouteDate(r.date)}</h1>
            <p className="muted small">{formatRouteDate(r.date)}</p>
          </div>
          <Link to={`/route/${r.id}/edit`} className="text-link">
            Edit
          </Link>
        </div>

        <p className="search-hint">
          Add stops below. Tap <strong>Refine</strong> to minimize drive time and
          compute arrival times (nearest-neighbor + 2-opt on travel time).
        </p>

        <div className="summary-bar">
          Finish {finishClock} · {stopCount} stops · {totalKm} km
        </div>

        <div className="break-row">
          <span className="coffee">☕</span>
          <span>No break. Tap to plan a break (demo)</span>
        </div>

        <ol className="timeline">
          {orderedStops.map((s, idx) => {
            const arrival = arrivalById.get(s.id)
            const timeStr =
              arrival != null ? formatMinutesClock(arrival) : '—'
            return (
              <li key={s.id} className="timeline-item">
                <div className="time-col">{timeStr}</div>
                <div className="line-col">
                  <span className="seq">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="vline" />
                </div>
                <div className="body-col">
                  <div className="stop-title">{s.label}</div>
                  <div className="muted small">{s.address}</div>
                  <div className="tags">
                    {s.pinFirst && <span className="tag tag-first">First</span>}
                    <span className={`tag tag-${s.kind}`}>
                      {s.kind === 'pickup' ? '↑ Pickup' : '↓ Delivery'}
                    </span>
                    {s.refCode && (
                      <span className="tag tag-ref">{s.refCode}</span>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="add-stop">
          <input
            className="text-input"
            placeholder="Stop name"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
          />
          <div className="add-grid">
            <input
              className="text-input"
              type="number"
              step="0.0001"
              title="Latitude"
              value={newLat}
              onChange={(e) => setNewLat(e.target.value)}
            />
            <input
              className="text-input"
              type="number"
              step="0.0001"
              title="Longitude"
              value={newLng}
              onChange={(e) => setNewLng(e.target.value)}
            />
            <select
              className="text-input"
              value={newKind}
              onChange={(e) => setNewKind(e.target.value as StopKind)}
            >
              <option value="pickup">Pickup</option>
              <option value="delivery">Delivery</option>
            </select>
            <input
              className="text-input"
              type="number"
              min={1}
              title="Service minutes"
              value={newService}
              onChange={(e) => setNewService(e.target.value)}
            />
          </div>
          <button type="button" className="btn-secondary full" onClick={addStop}>
            Add stop
          </button>
        </div>

        <div className="bottom-bar">
          <div className="duration">
            {schedule
              ? formatDurationMinutes(schedule.totalTravelMinutes)
              : '—'}
          </div>
          <div className="actions">
            <button type="button" className="btn-secondary" onClick={refine}>
              Refine
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => alert('Confirmed (demo)')}
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
