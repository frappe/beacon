<script setup lang="ts">
import { computed, ref } from 'vue'

import Collapsable from '@/components/Collapsable.vue'
import RegionFlag from '@/components/RegionFlag.vue'
import StatusIcon from '@/components/StatusIcon.vue'
import UptimeBars from '@/components/UptimeBars.vue'
import {
  checkedText,
  combineDays,
  isCalm,
  lastIssue,
  regionNote,
  shortDate,
  stateOf,
  TONES,
  uptimeOver,
} from '@/status.ts'
import type { Region, Service } from '@/types.ts'

const props = defineProps<{ region: Region; now: number }>()

const expanded = ref(false)

const combined = computed(() => combineDays(props.region.services))

const latest = computed(() => {
  const day = lastIssue(combined.value)

  return day && { date: day.date, names: day.impacts.map((impact) => impact.title).join(', ') }
})

const pastFill = (service: Service) => {
  const day = lastIssue(service.days)

  return day ? TONES[day.status].fill : ''
}
</script>

<template>
  <article class="flex flex-col rounded-6 border border-outline-gray-1.5">
    <Collapsable v-model:opened="expanded">
      <template #header="{ opened, toggle }">
        <button
          type="button"
          class="group flex items-center gap-2.5 rounded-t-6 border-b border-outline-gray-1 bg-surface-gray-0 px-4 py-3.5 text-left"
          :aria-expanded="opened"
          @click="toggle"
        >
          <RegionFlag :title="region.title" />
          <span class="text-base-medium text-ink-gray-9">{{ region.title }}</span>

          <span
            class="flex items-center gap-0.5 text-sm"
            :class="isCalm(region.status) ? 'text-ink-gray-6 group-hover:text-ink-gray-9' : `text-sm-medium ${TONES[region.status].ink}`"
          >
            {{ regionNote(region.services) }}
            <span
              class="lucide-chevron-right size-4 shrink-0 transition-transform duration-200"
              :class="opened && 'rotate-90'"
              aria-hidden="true"
            />
          </span>

          <span
            class="ml-auto text-sm text-ink-gray-5"
            v-text="checkedText(region.services, now)"
          />
        </button>

        <Collapsable :opened="!opened" headless>
          <div class="flex flex-col gap-4 px-4 py-4">
            <ul class="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-gray-6">
              <li
                v-for="service in region.services"
                :key="service.service"
                class="flex items-center gap-1.5"
                :title="service.description"
              >
                <StatusIcon :status="stateOf(service)" class="size-3.5" />

                <span
                  :class="!isCalm(stateOf(service)) && `text-sm-medium ${TONES[stateOf(service)].ink}`"
                >
                  {{ service.title }}
                </span>

                <span
                  v-if="isCalm(stateOf(service)) && pastFill(service)"
                  class="ml-1 size-1.5 rounded-full"
                  :class="pastFill(service)"
                />
              </li>
            </ul>

            <div class="flex flex-col gap-2">
              <UptimeBars :days="combined" />

              <p class="flex justify-between gap-4 text-p-xs text-ink-gray-5">
                <span>90 days ago</span>
                <span v-if="latest" class="truncate">
                  <span class="text-ink-gray-7" v-text="`Last issue ${shortDate(latest.date)}`" />
                  · {{ latest.names }}
                </span>
                <span v-else>No issues</span>
                <span>Today</span>
              </p>
            </div>
          </div>
        </Collapsable>
      </template>

      <ul class="flex flex-col gap-5 px-4 py-4">
        <li
          v-for="service in region.services"
          :key="service.service"
          class="grid grid-cols-[1rem_1fr_auto] items-center gap-x-2 gap-y-2.5"
          :title="service.description"
        >
          <StatusIcon :status="stateOf(service)" />

          <span
            class="flex items-center gap-1.5"
            :class="isCalm(stateOf(service)) ? 'text-ink-gray-8' : `text-base-medium ${TONES[stateOf(service)].ink}`"
          >
            {{ service.title }}

            <span
              v-if="isCalm(stateOf(service)) && pastFill(service)"
              class="ml-1 size-1.5 rounded-full"
              :class="pastFill(service)"
            />
          </span>

          <span
            class="text-sm"
            :class="isCalm(stateOf(service)) ? 'text-ink-gray-5' : `text-sm-medium ${TONES[stateOf(service)].ink}`"
          >
            {{ isCalm(stateOf(service)) ? uptimeOver(service, 90) : TONES[stateOf(service)].label }}
          </span>

          <UptimeBars
            class="col-span-3"
            :days="service.days"
            :title="service.title"
            :declared-since="service.declared_since"
          />
        </li>
      </ul>
    </Collapsable>
  </article>
</template>
