import type { Depot, Stop } from '../types/route'
import { haversineKm } from './geo'

const DEFAULT_SPEED_KMH = 42
const ROAD_FACTOR = 1.22

export interface OptimizeOptions {
  avgSpeedKmh?: number
}

function effectiveDistanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  return haversineKm(a, b) * ROAD_FACTOR
}

function travelMinutes(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  speedKmh: number
): number {
  const km = effectiveDistanceKm(a, b)
  return (km / speedKmh) * 60
}

function byId(stops: Stop[]): Map<string, Stop> {
  return new Map(stops.map((s) => [s.id, s]))
}

/** Greedy nearest-neighbor from depot, optional single pinned-first stop. */
export function nearestNeighborOrder(
  stops: Stop[],
  depot: Depot,
  speedKmh: number,
  pinnedFirstId?: string
): string[] {
  if (stops.length === 0) return []
  const map = byId(stops)
  const remaining = new Set(stops.map((s) => s.id))

  let pinned: string | undefined
  if (pinnedFirstId && remaining.has(pinnedFirstId)) {
    pinned = pinnedFirstId
    remaining.delete(pinnedFirstId)
  } else {
    const firstPinned = stops.find((s) => s.pinFirst)
    if (firstPinned) {
      pinned = firstPinned.id
      remaining.delete(firstPinned.id)
    }
  }

  const order: string[] = []
  if (pinned) order.push(pinned)

  let current: { lat: number; lng: number } = pinned
    ? map.get(pinned)!
    : depot

  while (remaining.size > 0) {
    let best: string | null = null
    let bestT = Infinity
    for (const id of remaining) {
      const s = map.get(id)!
      const t = travelMinutes(current, s, speedKmh)
      const d = effectiveDistanceKm(current, s)
      if (t < bestT || (t === bestT && d < (best ? effectiveDistanceKm(current, map.get(best)!) : Infinity))) {
        bestT = t
        best = id
      }
    }
    if (!best) break
    order.push(best)
    remaining.delete(best)
    current = map.get(best)!
  }

  return order
}

/** 2-opt improvement on stop sequence (closed segment, depot unchanged). */
export function twoOptImprove(
  order: string[],
  stops: Stop[],
  depot: Depot,
  speedKmh: number
): string[] {
  if (order.length < 4) return order
  const map = byId(stops)

  function tourLength(seq: string[]): number {
    let prev: { lat: number; lng: number } = depot
    let total = 0
    for (const id of seq) {
      const s = map.get(id)!
      total += travelMinutes(prev, s, speedKmh)
      prev = s
    }
    return total
  }

  let best = [...order]
  let bestLen = tourLength(best)
  let improved = true
  while (improved) {
    improved = false
    for (let i = 0; i < best.length - 1; i++) {
      for (let k = i + 2; k < best.length; k++) {
        const next = [
          ...best.slice(0, i),
          ...best.slice(i, k + 1).reverse(),
          ...best.slice(k + 1),
        ]
        const len = tourLength(next)
        if (len + 1e-6 < bestLen) {
          best = next
          bestLen = len
          improved = true
        }
      }
    }
  }
  return best
}

export function buildOptimizedOrder(
  stops: Stop[],
  depot: Depot,
  options?: OptimizeOptions
): string[] {
  const speed = options?.avgSpeedKmh ?? DEFAULT_SPEED_KMH
  let order = nearestNeighborOrder(stops, depot, speed)
  order = twoOptImprove(order, stops, depot, speed)
  return order
}

export function computeSchedule(
  stops: Stop[],
  order: string[],
  depot: Depot,
  startMinutes: number,
  options?: OptimizeOptions
): {
  legs: { fromId: string | 'depot'; toId: string; distanceKm: number; travelMinutes: number }[]
  perStop: { stopId: string; arrivalMinutes: number; departureMinutes: number; seq: number }[]
  totalDistanceKm: number
  totalTravelMinutes: number
  finishMinutes: number
} {
  const speed = options?.avgSpeedKmh ?? DEFAULT_SPEED_KMH
  const map = byId(stops)
  const legs: {
    fromId: string | 'depot'
    toId: string
    distanceKm: number
    travelMinutes: number
  }[] = []
  const perStop: {
    stopId: string
    arrivalMinutes: number
    departureMinutes: number
    seq: number
  }[] = []

  let prev: { lat: number; lng: number } = depot
  let prevId: string | 'depot' = 'depot'
  let t = startMinutes
  let totalKm = 0
  let totalTravel = 0

  order.forEach((id, idx) => {
    const s = map.get(id)
    if (!s) return
    const km = effectiveDistanceKm(prev, s)
    const travel = (km / speed) * 60
    totalKm += km
    totalTravel += travel
    legs.push({ fromId: prevId, toId: id, distanceKm: km, travelMinutes: travel })
    t += travel
    const arrival = t
    t += s.serviceMinutes
    perStop.push({
      stopId: id,
      arrivalMinutes: arrival,
      departureMinutes: t,
      seq: idx + 1,
    })
    prev = s
    prevId = id
  })

  return {
    legs,
    perStop,
    totalDistanceKm: totalKm,
    totalTravelMinutes: totalTravel,
    finishMinutes: t,
  }
}
