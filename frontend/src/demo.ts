import type {
  Day,
  HistoryData,
  IncidentDetail,
  IncidentSummary,
  Service,
  Status,
  StatusData,
} from '@/types.ts'

type State = 'healthy' | 'incident' | 'outage' | 'maintenance' | 'stale'

interface Catalog {
  key: string
  title: string
  description: string
  declared?: boolean
}

interface Planned {
  id: string
  title: string
  type: 'Incident' | 'Maintenance'
  status: string
  minutesAgo: number
  length?: number
}

const DAY = 86400000

const regionList = [
  { region: 'mumbai', title: 'Mumbai', days: 90 },
  { region: 'bahrain', title: 'Bahrain', days: 41 },
  { region: 'frankfurt', title: 'Frankfurt', days: 90 },
  { region: 'virginia', title: 'Virginia', days: 90 },
  { region: 'singapore', title: 'Singapore', days: 90 },
]

const regionalServices: Catalog[] = [
  { key: 'sites', title: 'Sites', description: 'Requests to your sites' },
  { key: 'jobs', title: 'Background jobs', description: 'Queued and scheduled work' },
  { key: 'proxy', title: 'Proxy', description: 'Routing to your sites' },
  { key: 'tls', title: 'TLS certificates', description: 'Certificate issue and renewal' },
  { key: 'deploys', title: 'Deploys', description: 'Builds and releases' },
  { key: 'backups', title: 'Backups', description: 'Scheduled and offsite backups' },
]

const globalList: Catalog[] = [
  {
    key: 'dashboard',
    title: 'Dashboard and API',
    description: 'cloud.frappe.io and the public API',
  },
  { key: 'actions', title: 'Server actions', description: 'Create, resize and restart servers' },
  { key: 'billing', title: 'Billing', description: 'Invoices and payments', declared: true },
]

const pastImpacts = [
  {
    place: 'mumbai',
    keys: ['sites', 'proxy'],
    ago: 6,
    status: 'Partial Outage',
    minutes: 42,
    incident: 'h1',
  },
  { place: 'mumbai', keys: ['jobs'], ago: 31, status: 'Degraded', minutes: 55, incident: 'h6' },
  {
    place: 'frankfurt',
    keys: ['proxy', 'sites', 'tls'],
    ago: 18,
    status: 'Major Outage',
    minutes: 27,
    incident: 'h4',
  },
  { place: 'virginia', keys: ['deploys'], ago: 47, status: 'Degraded', minutes: 90 },
  {
    place: 'virginia',
    keys: ['backups'],
    ago: 12,
    status: 'Maintenance',
    minutes: 60,
    incident: 'h3',
  },
  { place: 'singapore', keys: ['sites', 'jobs'], ago: 63, status: 'Partial Outage', minutes: 18 },
  { place: 'bahrain', keys: ['proxy'], ago: 22, status: 'Degraded', minutes: 14, incident: 'h5' },
  { place: 'global', keys: ['dashboard', 'actions'], ago: 39, status: 'Major Outage', minutes: 19 },
  {
    place: 'global',
    keys: ['billing'],
    ago: 9,
    status: 'Partial Outage',
    minutes: 35,
    incident: 'h2',
  },
] satisfies {
  place: string
  keys: string[]
  ago: number
  status: Status
  minutes: number
  incident?: string
}[]

const liveImpacts: Record<State, Record<string, Status>> = {
  healthy: {},
  incident: {
    'mumbai/sites': 'Partial Outage',
    'mumbai/jobs': 'Degraded',
    'mumbai/proxy': 'Degraded',
  },
  outage: {
    'frankfurt/sites': 'Major Outage',
    'frankfurt/proxy': 'Major Outage',
    'frankfurt/jobs': 'Major Outage',
    'frankfurt/tls': 'Partial Outage',
    'bahrain/sites': 'Partial Outage',
    'global/dashboard': 'Degraded',
  },
  maintenance: { 'singapore/deploys': 'Maintenance', 'singapore/backups': 'Maintenance' },
  stale: {},
}

const openIncidents: Partial<Record<State, Planned>> = {
  incident: {
    id: 'k3v9qa',
    title: 'Slow responses and errors on sites in Mumbai',
    type: 'Incident',
    status: 'Identified',
    minutesAgo: 114,
  },
  outage: {
    id: 'p7mz2c',
    title: 'Sites in Frankfurt are not reachable',
    type: 'Incident',
    status: 'Investigating',
    minutesAgo: 25,
  },
  maintenance: {
    id: 'w2hd8n',
    title: 'Database upgrade in Singapore',
    type: 'Maintenance',
    status: 'In progress',
    minutesAgo: 36,
    length: 120,
  },
}

const upcoming: Planned = {
  id: 'r5tq1x',
  title: 'Network maintenance in Virginia',
  type: 'Maintenance',
  status: 'Scheduled',
  minutesAgo: -3 * 1440,
  length: 60,
}

const history = [
  {
    id: 'h1',
    title: 'Errors on sites in Mumbai',
    type: 'Incident',
    ago: 6,
    minutes: 42,
    regions: ['Mumbai'],
  },
  { id: 'h2', title: 'Delayed invoices', type: 'Incident', ago: 9, minutes: 35, regions: [] },
  {
    id: 'h3',
    title: 'Backup storage upgrade in Virginia',
    type: 'Maintenance',
    ago: 12,
    minutes: 60,
    regions: ['Virginia'],
  },
  {
    id: 'h4',
    title: 'Network outage in Frankfurt',
    type: 'Incident',
    ago: 18,
    minutes: 27,
    regions: ['Frankfurt'],
  },
  {
    id: 'h5',
    title: 'Intermittent timeouts in Bahrain',
    type: 'Incident',
    ago: 22,
    minutes: 14,
    regions: ['Bahrain'],
  },
  {
    id: 'h6',
    title: 'Delayed background jobs in Mumbai',
    type: 'Incident',
    ago: 31,
    minutes: 55,
    regions: ['Mumbai'],
  },
] satisfies {
  id: string
  title: string
  type: 'Incident' | 'Maintenance'
  ago: number
  minutes: number
  regions: string[]
}[]

const severity: Status[] = [
  'Unknown',
  'Operational',
  'Maintenance',
  'Degraded',
  'Partial Outage',
  'Major Outage',
]

const noise = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453

  return value - Math.floor(value)
}

const iso = (time: number) => new Date(time).toISOString().replace('.000Z', '+00:00')
const dateAt = (ago: number) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10)

const minutesFor = (status: Status | undefined, minutes: number) => ({
  degraded_minutes: status === 'Degraded' ? minutes : 0,
  outage_minutes: status === 'Major Outage' || status === 'Partial Outage' ? minutes : 0,
  partial_outage_minutes: status === 'Partial Outage' ? minutes : 0,
  maintenance_minutes: status === 'Maintenance' ? minutes : 0,
})

const makeDays = (
  place: string,
  item: Catalog,
  seed: number,
  length: number,
  live?: Status,
  open?: Planned,
): Day[] =>
  Array.from({ length }, (_, index) => {
    const ago = length - 1 - index
    const past = pastImpacts.find(
      (impact) => impact.place === place && impact.keys.includes(item.key) && impact.ago === ago,
    )
    const status = ago === 0 && live ? live : past?.status
    const minutes = ago === 0 && live ? 74 : (past?.minutes ?? 0)
    const impact = minutesFor(status, minutes)
    const lost = impact.outage_minutes - 0.7 * impact.partial_outage_minutes
    const uptime = Number(
      Math.max(0, 100 - (lost / 1440) * 100 - (noise(seed * 97 + ago) > 0.8 ? 0.004 : 0)).toFixed(
        3,
      ),
    )

    const linked = history.find((entry) => past && 'incident' in past && entry.id === past.incident)

    return {
      date: dateAt(ago),
      status: status ?? 'Operational',
      ...(item.declared ? {} : { uptime }),
      ...impact,
      incidents:
        ago === 0 && open
          ? [{ id: open.id, title: open.title }]
          : linked
            ? [{ id: linked.id, title: linked.title }]
            : [],
      hit: Boolean(status),
    }
  })
    .filter((day) => !item.declared || day.hit)
    .map(({ hit, ...day }) => day)

const worst = (rows: { status: Status }[]) =>
  rows
    .map((row) => row.status)
    .reduce((a, b) => (severity.indexOf(b) > severity.indexOf(a) ? b : a), 'Unknown' as Status)

const buildService = (
  item: Catalog,
  place: string,
  seed: number,
  length: number,
  state: State,
): Service => {
  const live = liveImpacts[state][`${place}/${item.key}`]
  const stale = state === 'stale' && place === 'bahrain'
  const days = makeDays(place, item, seed, length, live, live && openIncidents[state])
  const row = {
    service: `${place}-${item.key}`,
    title: item.title,
    description: item.description,
    group: null,
    history_days: 90,
  }

  if (item.declared)
    return {
      ...row,
      measurement: 'Declared',
      status: live ?? 'Operational',
      declared_since: dateAt(length - 1),
      days,
    }

  const checked = stale ? Date.now() - 134 * 60000 : Date.now() - (seed % 9) * 1000
  const uptime = days.reduce((sum, day) => sum + (day.uptime ?? 0), 0) / days.length

  return {
    ...row,
    measurement: 'Measured',
    status: stale ? 'Unknown' : (live ?? 'Operational'),
    measurement_status: stale ? 'Unknown' : 'Operational',
    stale,
    checked_at: iso(checked),
    coverage: Number((length / 90).toFixed(4)),
    uptime: Number(uptime.toFixed(3)),
    days: stale ? days.slice(0, -1) : days,
  }
}

const summarize = (item: Planned): IncidentSummary => {
  const start = Date.now() - item.minutesAgo * 60000
  const maintenance = item.type === 'Maintenance'

  return {
    id: item.id,
    title: item.title,
    type: item.type,
    status: item.status,
    started_at: iso(maintenance && item.minutesAgo < 0 ? Date.now() - 2 * DAY : start),
    resolved_at: null,
    scheduled_start: maintenance ? iso(start) : null,
    scheduled_end: maintenance ? iso(start + (item.length ?? 0) * 60000) : null,
  }
}

const buildStatus = (state: State): StatusData => {
  const regions = regionList.map((entry, regionIndex) => {
    const services = regionalServices.map((item, index) =>
      buildService(item, entry.region, regionIndex * 10 + index + 1, entry.days, state),
    )

    return { region: entry.region, title: entry.title, status: worst(services), services }
  })

  const globalServices = globalList.map((item, index) =>
    buildService(item, 'global', 80 + index, 90, state),
  )
  const open = openIncidents[state]

  return {
    title: 'Frappe Cloud Status',
    updated_at: iso(Date.now()),
    status: worst([...regions, ...globalServices]),
    regions,
    global_services: globalServices,
    incidents: open?.type === 'Incident' ? [summarize(open)] : [],
    maintenances: [
      ...(open?.type === 'Maintenance' ? [summarize(open)] : []),
      ...(state === 'healthy' ? [summarize(upcoming)] : []),
    ],
  }
}

const buildHistory = (): HistoryData => ({
  title: 'Frappe Cloud Status',
  updated_at: iso(Date.now()),
  incidents: history.map((item) => {
    const start = Date.now() - item.ago * DAY

    return {
      id: item.id,
      title: item.title,
      type: item.type,
      status: item.type === 'Maintenance' ? 'Completed' : 'Resolved',
      started_at: iso(start),
      resolved_at: iso(start + item.minutes * 60000),
      scheduled_start: null,
      scheduled_end: null,
      regions: item.regions,
    }
  }),
})

const buildIncident = (state: State): IncidentDetail => {
  const item = summarize(openIncidents[state] ?? (openIncidents.incident as Planned))
  const catalog = [...regionalServices, ...globalList]

  return {
    ...item,
    affected_services: Object.keys(liveImpacts[state]).map((key) => {
      const [place, service] = key.split('/')

      return {
        title: catalog.find((entry) => entry.key === service)?.title ?? service,
        region: regionList.find((entry) => entry.region === place)?.title ?? '',
      }
    }),
    updates: [
      {
        status: item.status,
        posted_at: iso(Date.now() - 20 * 60000),
        message: 'We found the cause and are rolling out a fix.',
      },
      {
        status: 'Investigating',
        posted_at: item.started_at,
        message: 'We are looking into reports of errors.',
      },
    ],
    public_rca: null,
  }
}

const buildPastIncident = (item: IncidentSummary): IncidentDetail => {
  const maintenance = item.type === 'Maintenance'

  return {
    ...item,
    affected_services: [],
    updates: [
      {
        status: item.status,
        posted_at: item.resolved_at ?? item.started_at,
        message: maintenance ? 'The work is complete.' : 'Everything is back to normal.',
      },
      {
        status: maintenance ? 'In progress' : 'Investigating',
        posted_at: item.started_at,
        message: maintenance ? 'The work has started.' : 'We are looking into reports of errors.',
      },
    ],
    public_rca: maintenance
      ? null
      : '<p>A configuration change removed healthy servers from the pool. We reverted it and now stop a rollout when healthy capacity drops.</p>',
  }
}

const isState = (value: string): value is State => value in liveImpacts

export const demoState = () => {
  const state = new URLSearchParams(window.location.search).get('demo')

  if (state === 'off') sessionStorage.removeItem('beacon-demo')
  else if (state) sessionStorage.setItem('beacon-demo', state)

  return sessionStorage.getItem('beacon-demo')
}

export const demoCall = (method: string, value: string, params: Record<string, string>) => {
  const state = isState(value) ? value : 'healthy'

  if (method === 'get_status') return buildStatus(state)
  if (method === 'get_history') return buildHistory()
  if (method === 'get_incident') {
    const past = buildHistory().incidents.find((item) => item.id === params.public_id)

    return past ? buildPastIncident(past) : buildIncident(state)
  }

  throw new Error('Not found')
}
