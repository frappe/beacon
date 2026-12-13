export type Status =
  | 'Operational'
  | 'Maintenance'
  | 'Degraded'
  | 'Partial Outage'
  | 'Major Outage'
  | 'Unknown'

export interface Day {
  date: string
  status: Status
  uptime?: number | null
  degraded_minutes: number
  outage_minutes: number
  partial_outage_minutes: number
  maintenance_minutes: number
  incidents?: { id: string; title: string }[]
}

export interface Service {
  service: string
  title: string
  description: string
  group: string | null
  measurement: 'Measured' | 'Declared'
  history_days: number
  status: Status
  measurement_status?: Status
  stale?: boolean
  checked_at?: string | null
  coverage?: number
  uptime?: number | null
  declared_since?: string
  days: Day[]
}

export interface Region {
  region: string
  title: string
  status: Status
  services: Service[]
}

export interface IncidentSummary {
  id: string
  title: string
  type: 'Incident' | 'Maintenance'
  status: string
  started_at: string
  resolved_at: string | null
  scheduled_start: string | null
  scheduled_end: string | null
  regions?: string[]
}

export interface IncidentDetail extends IncidentSummary {
  affected_services: { title: string; region: string }[]
  updates: { status: string; posted_at: string; message: string }[]
  public_rca: string | null
}

export interface StatusData {
  title: string
  updated_at: string
  status: Status
  regions: Region[]
  global_services: Service[]
  incidents: IncidentSummary[]
  maintenances: IncidentSummary[]
}

export interface HistoryData {
  title: string
  updated_at: string
  incidents: IncidentSummary[]
}
