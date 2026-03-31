export function formatMinutesClock(m: number): string {
  const h = Math.floor(m / 60) % 24
  const min = Math.round(m % 60)
  return `${h}:${min.toString().padStart(2, '0')}`
}

export function formatDurationMinutes(total: number): string {
  const h = Math.floor(total / 60)
  const m = Math.round(total % 60)
  if (h <= 0) return `${m}m`
  return `${h}h ${m}m`
}

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function formatRouteDate(isoDate: string): string {
  const d = new Date(isoDate + 'T12:00:00')
  const day = weekdays[d.getDay()]
  const mon = d.toLocaleString('en', { month: 'short' })
  const date = d.getDate().toString().padStart(2, '0')
  return `${day} ${date} ${mon}`
}

export function isSameCalendarDay(isoDate: string, ref: Date): boolean {
  const d = new Date(isoDate + 'T12:00:00')
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  )
}
