<script setup lang="ts">
import { Tooltip } from 'frappe-ui'
import { computed, onBeforeUnmount, ref } from 'vue'

import StatusIcon from '@/components/StatusIcon.vue'
import type { CombinedDay } from '@/status.ts'
import { DAY_LABEL, dayStats, daySummary, isCalm, longDate, TONES } from '@/status.ts'
import type { Day, Status } from '@/types.ts'

interface Props {
  days: (Day | CombinedDay)[]
  title?: string
  // A declared service lists only the days with a published impact. Every other day since it was added had none.
  declaredSince?: string
  length?: number
}

interface Slot {
  date: string
  status: Status
  sample?: Day | CombinedDay
}

const props = withDefaults(defineProps<Props>(), { title: '', declaredSince: '', length: 90 })

const NO_IMPACT = {
  status: 'Operational' as const,
  degraded_minutes: 0,
  outage_minutes: 0,
  partial_outage_minutes: 0,
  maintenance_minutes: 0,
}

const focused = ref(props.length - 1)
const active = ref<number | null>(null)

const slots = computed<Slot[]>(() => {
  const byDate = Object.fromEntries(props.days.map((day) => [day.date, day]))
  const today = new Date()

  return Array.from({ length: props.length }, (_, index) => {
    const date = new Date(today)

    date.setUTCDate(today.getUTCDate() - (props.length - 1 - index))

    const key = date.toISOString().slice(0, 10)
    const declared = Boolean(props.declaredSince) && key >= props.declaredSince
    const sample = byDate[key] ?? (declared ? { date: key, ...NO_IMPACT } : undefined)

    if (!sample || sample.status === 'Unknown') return { date: key, status: 'Unknown' }

    return { date: key, status: sample.status, sample }
  })
})

const detail = computed(() => (active.value === null ? null : slots.value[active.value]))

const rows = computed(() => {
  const sample = detail.value?.sample

  return sample && 'services' in sample ? sample.services : []
})

const isInside = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest('[data-bar], [data-day-card]'))

let timer: ReturnType<typeof setTimeout> | undefined

const enter = (index: number) => {
  clearTimeout(timer)

  if (active.value !== null) {
    active.value = index
    return
  }

  timer = setTimeout(() => {
    active.value = index
  }, 100)
}

const leave = (event: MouseEvent) => {
  if (isInside(event.relatedTarget)) return

  clearTimeout(timer)
  timer = setTimeout(() => {
    active.value = null
  }, 150)
}

const stay = () => clearTimeout(timer)

const pick = (index: number) => {
  focused.value = index
  active.value = index
}

onBeforeUnmount(() => clearTimeout(timer))

const move = (event: KeyboardEvent, index: number) => {
  const last = props.length - 1
  const keys: Record<string, number> = {
    ArrowLeft: Math.max(0, index - 1),
    ArrowRight: Math.min(last, index + 1),
    Home: 0,
    End: last,
  }

  const next = keys[event.key]
  const target = (event.currentTarget as HTMLElement).parentElement?.children[next]

  if (next === undefined) return

  event.preventDefault()
  pick(next)
  ;(target as HTMLElement | undefined)?.focus()
}
</script>

<template>
  <div class="relative flex h-7 gap-0.5">
    <button
      v-for="(slot, index) in slots"
      :key="slot.date"
      type="button"
      class="min-w-0 flex-1 rounded-[2px] transition-transform duration-150 hover:scale-y-[1.3] focus-visible:scale-y-[1.3] motion-reduce:transition-none"
      :class="slot.sample ? TONES[slot.status].fill : 'bg-surface-gray-3'"
      :aria-label="`${longDate(slot.date)}: ${DAY_LABEL[slot.status]}`"
      :tabindex="focused === index ? 0 : -1"
      data-bar
      @mouseenter="enter(index)"
      @mouseleave="leave"
      @focus="pick(index)"
      @blur="active = null"
      @keydown="move($event, index)"
    />

    <div
      v-if="detail && active !== null"
      class="absolute bottom-full z-10 -translate-x-1/2 pb-2.5"
      :style="{ left: `clamp(13rem, ${((active + 0.5) / length) * 100}%, calc(100% - 13rem))` }"
      data-day-card
      role="tooltip"
      @mouseenter="stay"
      @mouseleave="leave"
    >
      <div
        class="flex w-[26rem] flex-col rounded-6 border border-outline-gray-2 bg-surface-elevation-2 shadow-2xl"
      >
        <header
          class="flex items-baseline justify-between gap-3 border-b border-outline-gray-2 px-3.5 py-3"
        >
          <span class="flex items-center gap-2">
            <span class="text-sm-medium text-ink-gray-9">{{ longDate(detail.date) }}</span>

            <Tooltip
              v-for="incident in rows.length ? [] : (detail.sample?.incidents ?? [])"
              :key="incident.id"
              :text="incident.title"
            >
              <RouterLink
                :to="`/incidents/${incident.id}`"
                class="lucide-arrow-up-right size-3.5 shrink-0 text-ink-gray-5 hover:text-ink-gray-9"
                :aria-label="incident.title"
              />
            </Tooltip>
          </span>

          <span
            v-if="!rows.length"
            class="text-sm"
            :class="isCalm(detail.status) ? 'text-ink-gray-5' : TONES[detail.status].ink"
          >
            {{ DAY_LABEL[detail.status] }}
          </span>
        </header>

        <template v-if="detail.sample && rows.length">
          <ul class="flex flex-col gap-3 px-3.5 py-3">
            <li v-for="row in rows" :key="row.title" class="flex flex-col gap-2">
              <span class="flex items-center gap-2">
                <StatusIcon :status="row.status" class="size-3.5" />
                <span class="text-sm-medium text-ink-gray-9">{{ row.title }}</span>

                <Tooltip
                  v-for="incident in row.day?.incidents ?? []"
                  :key="incident.id"
                  :text="incident.title"
                >
                  <RouterLink
                    :to="`/incidents/${incident.id}`"
                    class="lucide-arrow-up-right size-3.5 shrink-0 text-ink-gray-5 hover:text-ink-gray-9"
                    :aria-label="incident.title"
                  />
                </Tooltip>

                <span
                  v-if="isCalm(row.status) && row.day && typeof row.day.uptime === 'number'"
                  class="ml-auto text-sm tabular-nums text-ink-gray-6"
                >
                  {{ row.day.uptime }}%
                </span>

                <span
                  v-else
                  class="ml-auto text-xs"
                  :class="isCalm(row.status) ? 'text-ink-gray-5' : TONES[row.status].ink"
                >
                  {{ DAY_LABEL[row.status] }}
                </span>
              </span>

              <dl v-if="row.day && !isCalm(row.status)" class="grid grid-cols-4 gap-2">
                <div
                  v-for="[ label, value ] in dayStats(row.day)"
                  :key="label"
                  class="flex flex-col gap-0.5"
                >
                  <dt class="text-xs text-ink-gray-5">{{ label }}</dt>
                  <dd class="text-sm tabular-nums text-ink-gray-8">{{ value }}</dd>
                </div>
              </dl>
            </li>
          </ul>
        </template>

        <div v-else-if="detail.sample" class="flex flex-col gap-3 px-3.5 py-3">
          <dl class="grid grid-cols-4 gap-2">
            <div
              v-for="[ label, value ] in dayStats(detail.sample)"
              :key="label"
              class="flex flex-col gap-0.5"
            >
              <dt class="text-xs text-ink-gray-5">{{ label }}</dt>
              <dd class="text-sm tabular-nums text-ink-gray-8">{{ value }}</dd>
            </div>
          </dl>

          <p class="text-sm text-ink-gray-6">{{ daySummary(detail.sample) }}</p>
        </div>

        <p v-else class="px-3.5 py-3 text-sm text-ink-gray-5">Not measured on this day</p>
      </div>
    </div>
  </div>
</template>
