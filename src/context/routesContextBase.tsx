import { createContext, useContext } from 'react'
import type { RouteRecord } from '../types/route'

export type RoutesCtx = {
  routes: RouteRecord[]
  setRoutes: (r: RouteRecord[]) => void
  save: (route: RouteRecord) => void
  remove: (id: string) => void
}

export const RoutesContext = createContext<RoutesCtx | null>(null)

export function useRoutes() {
  const c = useContext(RoutesContext)
  if (!c) throw new Error('useRoutes must be used within RoutesProvider')
  return c
}
