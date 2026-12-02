<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { call, formatShortTime } from '@/api.ts'
import StatusIcon from '@/components/StatusIcon.vue'
import { clock, TONES } from '@/status.ts'
import type { IncidentDetail, StatusData } from '@/types.ts'

const props = defineProps<{ data: StatusData }>()

const live = computed(
  () =>
    props.data.incidents[0] ??
    props.data.maintenances.find((item) => item.status === 'In progress'),
)

const message = ref('')

watch(
  () => live.value?.id,
  async (id) => {
    message.value = ''

    if (!id) return

    const detail = await call<IncidentDetail>('get_incident', { public_id: id })

    if (live.value?.id === id) message.value = detail.updates[0]?.message ?? ''
  },
  { immediate: true },
)

const tone = computed(() =>
  live.value?.type === 'Maintenance' ? 'Maintenance' : props.data.status,
)

const count = computed(() =>
  props.data.regions.reduce(
    (sum, region) => sum + region.services.length,
    props.data.global_services.length,
  ),
)

const when = computed(() => {
  const item = live.value

  if (!item) return ''
  if (item.type === 'Maintenance')
    return `${formatShortTime(item.scheduled_start)} to ${formatShortTime(item.scheduled_end)}`

  return `Started ${formatShortTime(item.started_at)}`
})
</script>

<template>
  <RouterLink
    v-if="live"
    :to="`/incidents/${live.id}`"
    class="overflow-hidden rounded-6 border"
    :class="TONES[tone].edge"
  >
    <span class="flex items-center gap-3 px-4 py-3.5" :class="TONES[tone].soft">
      <StatusIcon :status="tone" class="size-4" />
      <span class="text-base-medium text-ink-gray-9">{{ live.title }}</span>
      <span class="lucide-arrow-right ml-auto size-4 text-ink-gray-5" aria-hidden="true" />
    </span>

    <span class="flex flex-col gap-1.5 border-t border-outline-gray-1 px-4 py-3">
      <span v-if="message" class="text-p-base text-ink-gray-8">{{ message }}</span>

      <span class="flex items-baseline gap-2 text-sm">
        <span class="text-sm-medium" :class="TONES[tone].ink">{{ live.status }}</span>
        <span class="text-ink-gray-7">{{ when }}</span>
      </span>
    </span>
  </RouterLink>

  <section
    v-else
    class="flex items-center gap-3 rounded-6 border border-outline-gray-1.5 px-4 py-4"
  >
    <StatusIcon :status="data.status" class="size-4" />
    <h1 class="text-base-medium text-ink-gray-9">{{ TONES[data.status].summary }}</h1>

    <span class="ml-auto flex items-center gap-2 text-sm text-ink-gray-5">
      <span class="relative flex size-1.5">
        <span
          class="absolute inset-0 animate-ping rounded-full bg-surface-green-6 motion-reduce:hidden"
        />
        <span class="size-1.5 rounded-full bg-surface-green-6" />
      </span>

      {{ count }}
      services checked {{ clock(data.updated_at) }}
    </span>
  </section>
</template>
