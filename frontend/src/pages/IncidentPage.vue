<script setup lang="ts">
import { Badge } from 'frappe-ui'
import { computed } from 'vue'

import { formatShortTime, useCall } from '@/api.ts'
import IncidentSubscribe from '@/components/IncidentSubscribe.vue'
import RegionFlag from '@/components/RegionFlag.vue'
import type { IncidentDetail } from '@/types.ts'

const props = defineProps<{ publicId: string }>()

const { data, error } = useCall<IncidentDetail>(
  'get_incident',
  () => ({ public_id: props.publicId }),
  60,
)

const STAGE_ICONS: Record<string, string> = {
  Investigating: 'lucide-circle-dot-dashed',
  Identified: 'lucide-circle-dot',
  Monitoring: 'lucide-circle-dot',
  Resolved: 'lucide-circle-check',
  Scheduled: 'lucide-clock',
  'In progress': 'lucide-circle-dot-dashed',
  Completed: 'lucide-circle-check',
}

const times = computed(() => {
  const item = data.value

  if (!item) return []
  if (item.type === 'Maintenance')
    return [
      ['Starts', formatShortTime(item.scheduled_start)],
      ['Ends', formatShortTime(item.scheduled_end)],
    ]

  const rows = [['Started', formatShortTime(item.started_at)]]

  if (item.resolved_at) rows.push(['Resolved', formatShortTime(item.resolved_at)])

  return rows
})

const regions = computed(() => {
  const groups = new Map<string, string[]>()

  for (const row of data.value?.affected_services ?? [])
    groups.set(row.region, [...(groups.get(row.region) ?? []), row.title])

  return [...groups].map(([region, titles]) => ({ region, titles }))
})

const stageIcon = (status: string) => STAGE_ICONS[status] ?? 'lucide-circle-dashed'
const isDone = (status: string) => status === 'Resolved' || status === 'Completed'
</script>

<template>
  <p v-if="error" class="text-base text-ink-red-6">
    {{ error === 'Not found' ? 'This incident does not exist or is not published.' : error }}
  </p>

  <div v-else-if="data" class="flex flex-col gap-8">
    <Teleport v-if="!data.resolved_at" to="#header-actions">
      <IncidentSubscribe :public-id="publicId" />
    </Teleport>

    <header class="flex flex-col gap-3">
      <div class="flex items-center gap-3">
        <h1 class="flex items-center gap-3 text-base-semibold text-ink-gray-9">
          {{ data.title }}
          <Badge :label="data.status" :theme="data.resolved_at ? 'green' : 'amber'" />
        </h1>
      </div>

      <dl class="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1 text-p-base">
        <template v-for="[ label, value ] in times" :key="label">
          <dt class="text-ink-gray-6">{{ label }}</dt>
          <dd class="text-ink-gray-8">{{ value }}</dd>
        </template>
      </dl>
    </header>

    <section
      v-if="data.affected_services.length"
      class="overflow-hidden rounded-6 border border-outline-gray-1.5"
    >
      <h2
        class="flex items-center border-b border-outline-gray-1 bg-surface-gray-0 px-5 py-3.5 text-base-semibold text-ink-gray-9"
      >
        Affected Components
      </h2>

      <ul class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 px-5 py-4">
        <li v-for="group in regions" :key="group.region" class="contents">
          <span class="flex h-5 items-center gap-2 text-base-medium text-ink-gray-9">
            <RegionFlag v-if="group.region" :title="group.region" small />
            <span v-else class="lucide-earth size-4 shrink-0 text-ink-gray-9" aria-hidden="true" />
            {{ group.region || 'Global' }}
          </span>

          <span class="text-base leading-5 text-ink-gray-8">{{ group.titles.join(', ') }}</span>
        </li>
      </ul>
    </section>

    <section class="overflow-hidden rounded-6 border border-outline-gray-1.5">
      <h2
        class="flex items-center border-b py-3.5 border-outline-gray-1 bg-surface-gray-0 px-5 text-base-semibold text-ink-gray-9"
      >
        Timeline
      </h2>

      <ol v-if="data.updates.length" class="flex flex-col px-5 py-5">
        <li
          v-for="update in data.updates"
          :key="update.posted_at"
          class="group grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3"
        >
          <span class="flex flex-col items-center">
            <span
              class="size-5 shrink-0"
              :class="[
                stageIcon(update.status),
                isDone(update.status) ? 'text-ink-green-6' : 'text-ink-gray-5',
              ]"
              aria-hidden="true"
            />

            <svg class="my-1 min-h-0 w-0.5 flex-1 group-last:hidden" height="1" aria-hidden="true">
              <line
                x1="1"
                y1="1"
                x2="1"
                y2="100%"
                stroke="var(--outline-gray-3)"
                stroke-width="2"
                stroke-linecap="round"
                stroke-dasharray="2 6"
              />
            </svg>
          </span>

          <span class="flex flex-col gap-1 pb-6 group-last:pb-0">
            <span class="flex h-5 items-center gap-3">
              <span class="text-base-medium text-ink-gray-9" v-text="update.status" />

              <span
                class="ml-auto whitespace-nowrap text-sm tabular-nums text-ink-gray-6"
                v-text="formatShortTime(update.posted_at)"
              />
            </span>

            <span
              class="whitespace-pre-wrap break-words text-p-base text-ink-gray-7"
              v-text="update.message"
            />
          </span>
        </li>
      </ol>

      <p v-else class="px-5 py-5 text-sm text-ink-gray-6">No updates yet.</p>
    </section>

    <section v-if="data.public_rca" class="flex flex-col gap-2 rounded-5 bg-surface-gray-1 p-4">
      <h2 class="text-base-semibold text-ink-gray-9">Root cause</h2>

      <div
        class="prose prose-sm max-w-none text-ink-gray-7 prose-headings:text-base-medium prose-p:text-ink-gray-7"
        v-html="data.public_rca"
      />
    </section>
  </div>

  <p v-else class="text-base text-ink-gray-5">Loading…</p>
</template>
