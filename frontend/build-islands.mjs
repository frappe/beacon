// An entry name is the island name that a Vue Component field or a Frappe UI Page names.
import { buildIslands } from '@framework/ui/vite/island'

await buildIslands({
  app: 'beacon',
  root: import.meta.dirname,
  entries: {
    'beacon.metrics': 'src/islands/metrics.ts',
    'beacon.log_viewer': 'src/islands/log_viewer.ts',
    'beacon.incident_overview': 'src/islands/incident_overview.ts',
  },
  production: process.argv.includes('--production'),
  watch: process.argv.includes('--watch'),
})
