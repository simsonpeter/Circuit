import { useParams } from 'react-router-dom'
import { EditRouteMeta } from './EditRouteMeta'

/** Remount when editing a different route so form state stays in sync. */
export function EditRouteMetaRoute() {
  const { routeId } = useParams<{ routeId: string }>()
  return <EditRouteMeta key={routeId} routeId={routeId ?? 'new'} />
}
