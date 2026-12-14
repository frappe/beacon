<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

import { formatShortTime, useCall } from '@/api.ts'
import RegionCard from '@/components/RegionCard.vue'
import StatusVerdict from '@/components/StatusVerdict.vue'
import { shortDate, worstOf } from '@/status.ts'
import type { HistoryData, Region, StatusData } from '@/types.ts'

const { data, error } = useCall<StatusData>('get_status', () => ({}), 60)
const history = useCall<HistoryData>('get_history')

const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 1000)

onUnmounted(() => clearInterval(timer))

const groups = computed<Region[]>(() => {
  if (!data.value) return []

  const global = data.value.global_services

  if (!global.length) return data.value.regions

  const status = worstOf(global.map((service) => service.status))

  return [
    { region: 'global', title: 'Global services', status, services: global },
    ...data.value.regions,
  ]
})

const planned = computed(
  () => data.value?.maintenances.filter((item) => item.status === 'Scheduled') ?? [],
)
const past = computed(() => history.data.value?.incidents.slice(0, 4) ?? [])
</script>

<template>
  <p v-if="error" class="text-base text-ink-red-6">Could not load the status: {{ error }}</p>

  <div v-else-if="data" class="flex flex-col gap-6">
    <StatusVerdict :data="data" />

    <section class="flex flex-col gap-6">
      <RegionCard v-for="region in groups" :key="region.region" :region="region" :now="now" />
    </section>

    <div class="grid gap-6" :class="planned.length ? 'grid-cols-2 max-md:grid-cols-1' : ''">
      <section
        v-if="planned.length"
        class="flex flex-col overflow-hidden rounded-6 border border-outline-gray-1.5"
      >
        <h2
          class="flex h-11 items-center justify-between border-b border-outline-gray-1 bg-surface-gray-0 px-4 text-base-medium text-ink-gray-9"
        >
          Scheduled maintenance
        </h2>

        <div class="flex flex-col divide-y divide-outline-gray-1">
          <RouterLink
            v-for="item in planned"
            :key="item.id"
            :to="`/incidents/${item.id}`"
            class="flex items-baseline justify-between gap-3 px-4 py-3 text-base text-ink-gray-8 hover:text-ink-gray-9"
          >
            {{ item.title }}
            <span
              class="shrink-0 text-sm text-ink-gray-6"
              v-text="formatShortTime(item.scheduled_start)"
            />
          </RouterLink>
        </div>
      </section>

      <section class="flex flex-col overflow-hidden rounded-6 border border-outline-gray-1.5">
        <h2
          class="flex h-11 items-center justify-between border-b border-outline-gray-1 bg-surface-gray-0 px-4 text-base-medium text-ink-gray-9"
        >
          Past incidents
          <RouterLink to="/history" class="text-sm text-ink-gray-6 hover:text-ink-gray-9">
            View all
          </RouterLink>
        </h2>

        <div v-if="past.length" class="flex flex-col divide-y divide-outline-gray-1">
          <RouterLink
            v-for="item in past"
            :key="item.id"
            :to="`/incidents/${item.id}`"
            class="grid grid-cols-[4rem_1fr] items-baseline gap-3 px-4 py-3 text-base text-ink-gray-8 hover:text-ink-gray-9"
          >
            <span
              class="text-sm tabular-nums text-ink-gray-6"
              v-text="shortDate(item.started_at)"
            />
            {{ item.title }}
          </RouterLink>
        </div>

        <p v-else class="px-4 py-3 text-base text-ink-gray-6">No incidents in the past 90 days</p>
      </section>
    </div>
  </div>

  <p v-else class="text-base text-ink-gray-5">Loading…</p>
</template>
