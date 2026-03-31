export type StopKind = 'pickup' | 'delivery'

export interface Depot {
  lat: number
  lng: number
}

export interface Stop {
  id: string
  label: string
  address: string
  lat: number
  lng: number
  kind: StopKind
  /** Minutes spent at the stop (load/unload). */
  serviceMinutes: number
  /** If true, this stop is kept first in the optimized sequence. */
  pinFirst?: boolean
  refCode?: string
}

export interface OptimizedLeg {
  fromId: string | 'depot'
  toId: string
  distanceKm: number
  travelMinutes: number
}

export interface OptimizedStop {
  stop: Stop
  arrivalMinutes: number
  departureMinutes: number
  sequence: number
}

export interface RouteRecord {
  id: string
  name: string
  /** ISO date YYYY-MM-DD */
  date: string
  depot: Depot | null
  /** Minutes from midnight for first departure from depot. */
  startMinutes: number
  stops: Stop[]
  /** Optimized visit order (stop ids). Empty until user runs Refine. */
  optimizedOrder: string[]
  createdAt: string
}
