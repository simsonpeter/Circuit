import { useMemo } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip } from 'react-leaflet'
import type { Depot, Stop } from '../types/route'
import { centroid } from '../lib/geo'
import 'leaflet/dist/leaflet.css'

type Props = {
  depot: Depot | null
  stops: Stop[]
  orderedStopIds: string[]
  className?: string
}

export function RouteMap({ depot, stops, orderedStopIds, className }: Props) {
  const byId = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops])

  const orderedStops = useMemo(() => {
    const list: Stop[] = []
    for (const id of orderedStopIds) {
      const s = byId.get(id)
      if (s) list.push(s)
    }
    if (list.length === 0) list.push(...stops)
    return list
  }, [orderedStopIds, byId, stops])

  const center = useMemo(() => {
    const pts = [
      ...(depot ? [depot] : []),
      ...orderedStops.map((s) => ({ lat: s.lat, lng: s.lng })),
    ]
    return centroid(pts.length ? pts : [{ lat: 50.85, lng: 4.35 }])
  }, [depot, orderedStops])

  const linePositions = useMemo(() => {
    const pts: [number, number][] = []
    if (depot) pts.push([depot.lat, depot.lng])
    for (const s of orderedStops) pts.push([s.lat, s.lng])
    return pts
  }, [depot, orderedStops])

  return (
    <div className={className ?? 'route-map-wrap'}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={10}
        className="route-map"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {linePositions.length > 1 && (
          <Polyline positions={linePositions} pathOptions={{ color: '#1a73e8', weight: 5 }} />
        )}
        {depot && (
          <CircleMarker
            center={[depot.lat, depot.lng]}
            radius={8}
            pathOptions={{ color: '#5f6368', fillColor: '#9aa0a6', fillOpacity: 1 }}
          >
            <Tooltip direction="top" offset={[0, -6]} opacity={1}>
              Start
            </Tooltip>
          </CircleMarker>
        )}
        {orderedStops.map((s, i) => {
          const seq = i + 1
          const isLast = i === orderedStops.length - 1
          return (
            <CircleMarker
              key={s.id}
              center={[s.lat, s.lng]}
              radius={isLast ? 11 : 9}
              pathOptions={{
                color: s.pinFirst ? '#7c3aed' : '#1a73e8',
                fillColor: s.pinFirst ? '#a78bfa' : '#4285f4',
                fillOpacity: 1,
                weight: 2,
              }}
            >
              <Tooltip direction="top" offset={[0, -8]} permanent={false}>
                {seq}. {s.label}
              </Tooltip>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
