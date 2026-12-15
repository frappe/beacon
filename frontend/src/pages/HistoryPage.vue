<script setup lang="ts">
import { Badge, Button, Select, TabButtons, TextInput } from 'frappe-ui'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { formatShortTime, useCall } from '@/api.ts'
import RegionFlag from '@/components/RegionFlag.vue'
import Table from '@/components/Table.vue'
import { duration } from '@/status.ts'
import type { HistoryData } from '@/types.ts'

const COLUMNS = [
  { key: 'title', label: 'Incident', class: 'w-full' },
  { key: 'type', label: 'Type', class: 'max-sm:hidden' },
  { key: 'started_at', label: 'Started', cellClass: 'text-ink-gray-6' },
  { key: 'resolved_at', label: 'Resolved', class: 'max-md:hidden', cellClass: 'text-ink-gray-6' },
  { key: 'duration', label: 'Duration', class: 'max-md:hidden', cellClass: 'text-ink-gray-6' },
]

const TYPES = [
  { label: 'All', value: 'all' },
  { label: 'Incidents', value: 'Incident' },
  { label: 'Maintenance', value: 'Maintenance' },
]

const { data, error } = useCall<HistoryData>('get_history')

const route = useRoute()
const router = useRouter()

const query = ref('')
const type = ref<string | number>('all')

const regions = computed(() =>
  [...new Set((data.value?.incidents ?? []).flatMap((incident) => incident.regions ?? []))].sort(),
)

const regionOptions = computed(() => [
  { label: 'All regions', value: '' },
  ...regions.value.map((title) => ({ label: title, value: title.toLowerCase() })),
])

const region = computed({
  get: () => String(route.query.region ?? ''),
  set: (value: string | number | null | undefined) =>
    router.replace({ query: { ...route.query, region: value ? String(value) : undefined } }),
})

const shown = computed(() =>
  (data.value?.incidents ?? []).filter(
    (incident) =>
      (type.value === 'all' || incident.type === type.value) &&
      (!region.value || incident.regions?.some((title) => title.toLowerCase() === region.value)) &&
      incident.title.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
)

const reset = () => {
  query.value = ''
  type.value = 'all'
  region.value = ''
}
</script>

<template>
  <p v-if="error" class="text-base text-ink-red-6">Could not load the history: {{ error }}</p>

  <div v-else-if="data" class="flex flex-col gap-4">
    <h1 class="flex items-center gap-2 text-2xl-semibold text-ink-gray-9">
      Past 90 days
      <Badge :label="String(data.incidents.length)" />
    </h1>

    <div class="flex flex-wrap items-center gap-2">
      <TextInput
        v-model="query"
        class="w-full sm:w-64"
        type="search"
        placeholder="Search incidents"
      >
        <template #prefix>
          <span class="lucide-search size-4 text-ink-gray-5" aria-hidden="true" />
        </template>
      </TextInput>

      <Select
        v-if="regions.length"
        v-model="region"
        class="min-w-0 flex-1 sm:w-44 sm:flex-none"
        side="bottom"
        :options="regionOptions"
      >
        <template #item-prefix="{ item }">
          <RegionFlag v-if="item.value" :title="item.label" small />
          <span v-else class="lucide-globe size-4 text-ink-gray-5" aria-hidden="true" />
        </template>
      </Select>

      <TabButtons v-model="type" class="sm:ml-auto" :options="TYPES" />
    </div>

    <Table v-if="shown.length" :columns="COLUMNS" :rows="shown" :row-height="48">
      <template #title="{ row }">
        <RouterLink
          :to="`/incidents/${row.id}`"
          class="block whitespace-normal text-p-base text-ink-gray-8 after:absolute after:inset-0 hover:text-ink-gray-9"
        >
          {{ row.title }}
        </RouterLink>
      </template>

      <template #type="{ row }">
        <span class="flex items-center gap-2 text-ink-gray-6">
          <span
            class="size-1.5 rounded-full"
            :class="row.type === 'Maintenance' ? 'bg-surface-blue-6' : 'bg-surface-orange-6'"
          />
          {{ row.type }}
        </span>
      </template>

      <template #started_at="{ row }">{{ formatShortTime(row.started_at) }}</template>

      <template #resolved_at="{ row }">{{ formatShortTime(row.resolved_at) }}</template>

      <template #duration="{ row }">{{ duration(row.started_at, row.resolved_at) }}</template>
    </Table>

    <div v-else class="flex flex-col items-center gap-1.5 py-16 text-center">
      <span
        class="size-5 text-ink-gray-4"
        :class="data.incidents.length ? 'lucide-search' : 'lucide-history'"
        aria-hidden="true"
      />
      <p class="mt-1.5 text-base-medium text-ink-gray-8">
        {{ data.incidents.length ? 'No matches' : 'No incidents' }}
      </p>
      <p v-if="!data.incidents.length" class="text-p-sm text-ink-gray-6">
        Nothing went wrong in the past 90 days
      </p>
      <Button v-else class="mt-2" label="Clear filters" @click="reset" />
    </div>
  </div>

  <p v-else class="text-base text-ink-gray-5">Loading…</p>
</template>
