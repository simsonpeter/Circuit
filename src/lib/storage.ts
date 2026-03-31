import type { RouteRecord } from '../types/route'

const KEY = 'delivery-routes-v1'

export function loadRoutes(): RouteRecord[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as RouteRecord[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveRoutes(routes: RouteRecord[]): void {
  localStorage.setItem(KEY, JSON.stringify(routes))
}

export function upsertRoute(route: RouteRecord, all: RouteRecord[]): RouteRecord[] {
  const i = all.findIndex((r) => r.id === route.id)
  const next = [...all]
  if (i >= 0) next[i] = route
  else next.push(route)
  saveRoutes(next)
  return next
}

export function deleteRoute(id: string, all: RouteRecord[]): RouteRecord[] {
  const next = all.filter((r) => r.id !== id)
  saveRoutes(next)
  return next
}
