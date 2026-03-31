import { useCallback, useMemo, useState } from 'react'
import type { RouteRecord } from '../types/route'
import { seedDemoRouteIfEmpty } from '../lib/demoData'
import {
  deleteRoute as del,
  loadRoutes,
  saveRoutes,
  upsertRoute,
} from '../lib/storage'
import { RoutesContext } from './routesContextBase'

export function RoutesProvider({ children }: { children: React.ReactNode }) {
  const [routes, setRoutesState] = useState<RouteRecord[]>(() => {
    const raw = loadRoutes()
    const seeded = seedDemoRouteIfEmpty(raw)
    if (seeded !== raw) saveRoutes(seeded)
    return seeded
  })

  const setRoutes = useCallback((next: RouteRecord[]) => {
    saveRoutes(next)
    setRoutesState(next)
  }, [])

  const save = useCallback((route: RouteRecord) => {
    setRoutesState((prev) => upsertRoute(route, prev))
  }, [])

  const remove = useCallback((id: string) => {
    setRoutesState((prev) => del(id, prev))
  }, [])

  const value = useMemo(
    () => ({ routes, setRoutes, save, remove }),
    [routes, setRoutes, save, remove]
  )

  return (
    <RoutesContext.Provider value={value}>{children}</RoutesContext.Provider>
  )
}
