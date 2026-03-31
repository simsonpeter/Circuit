export function newRouteId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `r-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
  }
  return `r-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

export function newStopId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `s-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
  }
  return `s-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}
