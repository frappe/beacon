import type { Day, Service, Status } from '@/types.ts'

interface Tone {
  label: string
  summary: string
  fill: string
  ink: string
  soft: string
  edge: string
}

export const TONES: Record<Status, Tone> = {
  Operational: {
    label: 'Operational',
    summary: 'All systems operational',
    fill: 'bg-surface-green-6 dark:bg-surface-green-8',
    ink: 'text-ink-green-6',
    soft: 'bg-surface-green-2 dark:bg-surface-green-1',
    edge: 'border-outline-green-3',
  },
  Maintenance: {
    label: 'Maintenance',
    summary: 'Maintenance in progress',
    fill: 'bg-surface-blue-6 dark:bg-surface-blue-8',
    ink: 'text-ink-blue-6 dark:text-ink-blue-7',
    soft: 'bg-surface-blue-2 dark:bg-surface-blue-1',
    edge: 'border-outline-blue-3',
  },
  Degraded: {
    label: 'Degraded',
    summary: 'Some systems are degraded',
    fill: 'bg-surface-amber-6 dark:bg-surface-amber-8',
    ink: 'text-ink-amber-6 dark:text-ink-amber-7',
    soft: 'bg-surface-amber-2 dark:bg-surface-amber-1',
    edge: 'border-outline-amber-3',
  },
  'Partial Outage': {
    label: 'Partial outage',
    summary: 'Partial outage',
    fill: 'bg-surface-orange-6 dark:bg-surface-orange-8',
    ink: 'text-ink-orange-6 dark:text-ink-orange-7',
    soft: 'bg-surface-orange-2 dark:bg-surface-orange-1',
    edge: 'border-outline-orange-3',
  },
  'Major Outage': {
    label: 'Major outage',
    summary: 'Major outage',
    fill: 'bg-surface-red-6 dark:bg-surface-red-8',
    ink: 'text-ink-red-6 dark:text-ink-red-7',
    soft: 'bg-surface-red-2 dark:bg-surface-red-1',
    edge: 'border-outline-red-3',
  },
  Unknown: {
    label: 'No data',
    summary: 'Status unknown',
    fill: 'bg-surface-gray-3',
    ink: 'text-ink-gray-4',
    soft: 'bg-surface-gray-1',
    edge: 'border-outline-gray-2',
  },
}

const SEVERITY: Status[] = [
  'Unknown',
  'Operational',
  'Maintenance',
  'Degraded',
  'Partial Outage',
  'Major Outage',
]

const PARTIAL_OUTAGE_WEIGHT = 0.3
const RED_DOWNTIME_MINUTES = 15

export const stateOf = (service: Service): Status => (service.stale ? 'Unknown' : service.status)

export const isCalm = (status: Status) => status === 'Operational' || status === 'Unknown'

export const worstOf = (statuses: Status[]) =>
  statuses.reduce<Status>(
    (a, b) => (SEVERITY.indexOf(b) > SEVERITY.indexOf(a) ? b : a),
    'Operational',
  )

export const dayStatus = (day: Day): Status => {
  const major = day.outage_minutes - day.partial_outage_minutes
  const downtime = major + PARTIAL_OUTAGE_WEIGHT * day.partial_outage_minutes

  if (downtime >= RED_DOWNTIME_MINUTES) return 'Major Outage'
  if (downtime > 0) return 'Partial Outage'
  if (day.degraded_minutes) return 'Degraded'
  if (day.maintenance_minutes) return 'Maintenance'

  return 'Operational'
}

export const impactText = (day: Day) => {
  const major = day.outage_minutes - day.partial_outage_minutes
  const parts = [
    major && `${major} min down`,
    day.partial_outage_minutes && `${day.partial_outage_minutes} min partial outage`,
    day.degraded_minutes && `${day.degraded_minutes} min degraded`,
    day.maintenance_minutes && `${day.maintenance_minutes} min maintenance`,
  ].filter(Boolean)

  return parts.length ? parts.join(' · ') : 'No downtime'
}

export interface Impact {
  title: string
  status: Status
  minutes: number
  day?: Day
}

export const DAY_LABEL: Record<Status, string> = {
  Operational: 'No downtime',
  Maintenance: 'Maintenance',
  Degraded: 'Degraded',
  'Partial Outage': 'Minor downtime',
  'Major Outage': 'Downtime',
  Unknown: 'No data',
}

export const minutesOf = (day: Day) =>
  day.outage_minutes + day.degraded_minutes + day.maintenance_minutes

export const dayStats = (day: Day) => [
  ...(typeof day.uptime === 'number' ? [['Uptime', `${day.uptime}%`]] : []),
  ['Major outage', `${day.outage_minutes - day.partial_outage_minutes} min`],
  ['Partial outage', `${day.partial_outage_minutes} min`],
  ['Degraded', `${day.degraded_minutes} min`],
]

export const daySummary = (day: Day) => {
  const downtime = day.outage_minutes

  const first = downtime ? `Downtime of ${downtime} min.` : 'No downtime.'
  const second = day.degraded_minutes ? ' Some minutes were degraded.' : ''
  const third = day.maintenance_minutes ? ` ${day.maintenance_minutes} min of maintenance.` : ''

  return first + second + third
}

export interface CombinedDay extends Day {
  impacts: Impact[]
  services: Impact[]
}

export const combineDays = (services: Service[]): CombinedDay[] => {
  const dates = [...new Set(services.flatMap((service) => service.days.map((day) => day.date)))]

  return dates.map((date) => {
    const entries = services.flatMap((service) => {
      const day = service.days.find((item) => item.date === date)

      return day ? [{ service, day }] : []
    })

    const impacts = entries
      .filter((entry) => dayStatus(entry.day) !== 'Operational')
      .map((entry) => ({
        title: entry.service.title,
        status: dayStatus(entry.day),
        minutes: minutesOf(entry.day),
      }))

    const rows = entries.map((entry) => ({
      title: entry.service.title,
      status: dayStatus(entry.day),
      minutes: minutesOf(entry.day),
      day: entry.day,
    }))

    const worst = entries.reduce((a, b) =>
      SEVERITY.indexOf(dayStatus(b.day)) > SEVERITY.indexOf(dayStatus(a.day)) ? b : a,
    )

    return { ...worst.day, date, impacts, services: rows }
  })
}

const today = () => new Date().toISOString().slice(0, 10)

export const lastIssue = <T extends Day>(days: T[]) => {
  const day = days.filter((item) => item.date < today() && dayStatus(item) !== 'Operational').at(-1)

  return day && { ...day, status: dayStatus(day) }
}

export const regionNote = (services: Service[]) => {
  const fine = services.filter((service) => stateOf(service) === 'Operational').length
  const total = services.length

  if (services.every((service) => service.stale)) return 'No data'
  if (fine === total) return `All ${total} services operational`
  if (services.every((service) => ['Operational', 'Maintenance'].includes(stateOf(service))))
    return `${total - fine} of ${total} in maintenance`

  return `${total - fine} of ${total} affected`
}

export const uptimeOver = (service: Service, length: number) => {
  if (service.measurement === 'Declared') return 'Set by incidents'

  const since = new Date(Date.now() - (length - 1) * 86400000).toISOString().slice(0, 10)
  const days = service.days.filter((day) => day.date >= since && typeof day.uptime === 'number')

  if (!days.length) return 'No data'

  const value = days.reduce((sum, day) => sum + (day.uptime ?? 0), 0) / days.length

  return `${value === 100 ? 100 : (Math.floor(value * 100) / 100).toFixed(2)}%`
}

const clockFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
})

export const clock = (value: string | number) => clockFormat.format(new Date(value))

export const checkedText = (services: Service[], now: number) => {
  const times = services.flatMap((service) =>
    service.checked_at ? [new Date(service.checked_at).getTime()] : [],
  )

  if (!times.length) return ''

  const latest = Math.max(...times)
  const seconds = Math.max(0, Math.round((now - latest) / 1000))

  if (services.every((service) => service.stale || service.measurement === 'Declared'))
    return `Last checked ${clock(latest)}`
  if (seconds < 5) return 'Checked just now'
  if (seconds < 60) return `Checked ${seconds}s ago`

  return `Checked ${Math.floor(seconds / 60)} min ago`
}

const dateOnly = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00Z`)

export const shortDate = (value: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    dateOnly(value),
  )

export const longDate = (value: string) =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dateOnly(value))

export const duration = (from: string, to: string | null) => {
  if (!to) return 'Ongoing'

  const minutes = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000)

  if (minutes < 60) return `${minutes} min`

  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`
}
