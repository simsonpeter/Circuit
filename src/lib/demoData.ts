import type { Depot, RouteRecord, Stop } from '../types/route'
import { buildOptimizedOrder } from './optimizeRoute'

const today = new Date()
const iso = (d: Date) => d.toISOString().slice(0, 10)

function id() {
  return `s-${Math.random().toString(36).slice(2, 10)}`
}

/** Brussels–Antwerp corridor sample stops (approximate). */
export const defaultDepot: Depot = { lat: 50.8467, lng: 4.3525 }

export function sampleStops(): Stop[] {
  return [
    {
      id: id(),
      label: 'Bakkerij Boulot',
      address: '27 Sint-Marcusstraat, Borgerhout, 2140',
      lat: 51.194,
      lng: 4.433,
      kind: 'pickup',
      serviceMinutes: 8,
      pinFirst: true,
      refCode: 'A2',
    },
    {
      id: id(),
      label: 'Parcel hub North',
      address: 'N10 industrial zone',
      lat: 51.05,
      lng: 4.45,
      kind: 'pickup',
      serviceMinutes: 12,
      refCode: 'A5',
    },
    {
      id: id(),
      label: 'Customer — Mechelen',
      address: 'Mechelen center',
      lat: 51.0257,
      lng: 4.4776,
      kind: 'delivery',
      serviceMinutes: 10,
    },
    {
      id: id(),
      label: 'Shop Vilvoorde',
      address: 'Vilvoorde',
      lat: 50.9281,
      lng: 4.4244,
      kind: 'delivery',
      serviceMinutes: 7,
    },
    {
      id: id(),
      label: 'Warehouse Zaventem',
      address: 'Zaventem',
      lat: 50.8833,
      lng: 4.4833,
      kind: 'pickup',
      serviceMinutes: 15,
    },
    {
      id: id(),
      label: 'Final drop — Brussels',
      address: 'Ixelles',
      lat: 50.8245,
      lng: 4.3676,
      kind: 'delivery',
      serviceMinutes: 10,
    },
  ]
}

export function seedDemoRouteIfEmpty(existing: RouteRecord[]): RouteRecord[] {
  if (existing.length > 0) return existing
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const stops = sampleStops()
  const optimizedOrder =
    stops.length > 0 ? buildOptimizedOrder(stops, defaultDepot) : []
  const route: RouteRecord = {
    id: `r-${Math.random().toString(36).slice(2, 10)}`,
    name: 'woensdag',
    date: iso(tomorrow),
    depot: defaultDepot,
    startMinutes: 8 * 60,
    stops,
    optimizedOrder,
    createdAt: new Date().toISOString(),
  }
  return [route]
}
